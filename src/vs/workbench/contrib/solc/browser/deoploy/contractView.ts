import '../media/media.css';

import { DisposableStore } from '../../../../../base/common/lifecycle.js';
import { IConfigurationService } from '../../../../../platform/configuration/common/configuration.js';
import { IContextKeyService } from '../../../../../platform/contextkey/common/contextkey.js';
import { IContextMenuService, IContextViewService } from '../../../../../platform/contextview/browser/contextView.js';
import { IFileService } from '../../../../../platform/files/common/files.js';
import { IHoverService } from '../../../../../platform/hover/browser/hover.js';
import { IInstantiationService } from '../../../../../platform/instantiation/common/instantiation.js';
import { IKeybindingService } from '../../../../../platform/keybinding/common/keybinding.js';
import { INotificationService } from '../../../../../platform/notification/common/notification.js';
import { IOpenerService } from '../../../../../platform/opener/common/opener.js';
import { IThemeService } from '../../../../../platform/theme/common/themeService.js';
import { IWorkspaceContextService } from '../../../../../platform/workspace/common/workspace.js';
import { ViewPane } from '../../../../browser/parts/views/viewPane.js';
import { IViewletViewOptions } from '../../../../browser/parts/views/viewsViewlet.js';
import { IViewDescriptorService } from '../../../../common/views.js';
import { IAccessibleViewInformationService } from '../../../../services/accessibility/common/accessibleViewInformationService.js';
import { IEditorService } from '../../../../services/editor/common/editorService.js';
import { IVMService } from '../../common/vmService.js';
import { IClipboardService } from '../../../../../platform/clipboard/common/clipboardService.js';
import { TxResult } from '../../common/txResult.types.js';

export class ContractView extends ViewPane {
	private disposables = this._register(new DisposableStore());
	private wrapper = document.createElement('div');

	constructor(
		options: IViewletViewOptions,
		@IKeybindingService keybindingService: IKeybindingService,
		@IContextMenuService contextMenuService: IContextMenuService,
		@IConfigurationService configurationService: IConfigurationService,
		@IContextKeyService contextKeyService: IContextKeyService,
		@IViewDescriptorService viewDescriptorService: IViewDescriptorService,
		@IInstantiationService instantiationService: IInstantiationService,
		@IOpenerService openerService: IOpenerService,
		@IThemeService themeService: IThemeService,
		@IHoverService hoverService: IHoverService,
		@IAccessibleViewInformationService accessibleViewInformationService: IAccessibleViewInformationService,
		@IEditorService readonly editorService: IEditorService,
		@INotificationService readonly notificationService: INotificationService,
		@IContextViewService readonly contextViewService: IContextViewService,
		@IFileService readonly fileService: IFileService,
		@IClipboardService readonly clipboardService: IClipboardService,
		@IWorkspaceContextService readonly workspaceContectService: IWorkspaceContextService,
		@IVMService readonly hardhatService: IVMService
	) {
		super(
			options,
			keybindingService,
			contextMenuService,
			configurationService,
			contextKeyService,
			viewDescriptorService,
			instantiationService,
			openerService,
			themeService,
			hoverService,
			accessibleViewInformationService
		);

		// Listen for deployed contracts
		this._register(hardhatService.onContractDeploy(async (contract) => {
			if (contract) {
				await this.addContractCard(contract.name, contract.address, contract.abi);
			}
		}));
	}

	override renderBody(container: HTMLElement): void {
		super.renderBody(container);
		container.style.overflowY = 'scroll'

		this.wrapper.classList.add('contract-view-wrapper');
		this.wrapper.style.display = 'flex';
		this.wrapper.style.flexDirection = 'column';
		this.wrapper.style.gap = '8px';
		this.wrapper.style.padding = '8px';
		container.appendChild(this.wrapper);
	}

	private async addContractCard(name: string, address: string, _abi:string): Promise<void> {
		const card = document.createElement('div');
		card.className = 'contract-card';

		// === Header ===
		const header = document.createElement('div');
		header.className = 'contract-card-header';

		const nameEl = document.createElement('span');
		nameEl.className = 'contract-name';
		nameEl.textContent = name;

		const addressEl = document.createElement('span');
		addressEl.className = 'contract-address';
		addressEl.textContent = `${address.slice(0, 8)}...${address.slice(-6)}`;

		const copyBtn = document.createElement('span');
		copyBtn.className = 'copy-btn codicon codicon-copy';
		copyBtn.title = 'Copy Address';

		const deleteBtn = document.createElement('span');
		deleteBtn.className = 'codicon codicon-trash';
		deleteBtn.title = 'Delete Contract';

		const chevron = document.createElement('span');
		chevron.className = 'codicon codicon-chevron-down';
		chevron.style.marginRight = '1px'

		header.appendChild(nameEl);
		header.appendChild(addressEl);
		header.appendChild(copyBtn);
		header.appendChild(deleteBtn)
		header.appendChild(chevron);

		// === Copy address ===
		copyBtn.addEventListener('click', async (e) => {
			e.stopPropagation();
			await this.clipboardService.writeText(address);
			this.notificationService.info('Contract address copied!');
		});

		deleteBtn.addEventListener('click', async (e) => {
			this.wrapper.removeChild(card);
		})

		// === Body ===
		const body = document.createElement('div');
		body.className = 'contract-card-body';

		const bal = await this.hardhatService.getBalance(address);
		const balance = document.createElement('span');
		balance.innerText = 'Balance: ' + bal + 'ETH';
		balance.style.fontWeight = 'bold';
		balance.style.marginTop = '2px';
		balance.style.marginBottom = '2px';
		body.appendChild(balance);

		this.renderContractFunctions(body, _abi, address, balance);


		// === Collapse/Expand ===
		let expanded = true;
		header.addEventListener('click', (e) => {
			if ((e.target as HTMLElement).classList.contains('copy-btn')) return;
			expanded = !expanded;
			body.style.display = expanded ? 'block' : 'none';
		});

		card.appendChild(header);
		card.appendChild(body);
		this.wrapper.appendChild(card);
	}

  private renderContractFunctions(container: HTMLElement, _abi: string, address: string, balance: HTMLSpanElement) {
		const abi:any[] = JSON.parse(_abi);

		for (const item of abi) {
			if (item.type === 'function') {
				const fnContainer = document.createElement('div');
				fnContainer.className = 'contract-fn';

				// Function name
				const fnTitle = document.createElement('div');
				fnTitle.className = 'fn-title';
				fnTitle.textContent = item.name.toUpperCase();
				fnContainer.appendChild(fnTitle);

				// Inputs
				const inputsContainer = document.createElement('div');
				inputsContainer.className = 'fn-inputs';
				item.inputs?.forEach((input: any) => {
					const inputEl = document.createElement('input');
					inputEl.placeholder = `${input.name || 'param'} (${input.type})`;
					inputEl.className = 'fn-input';
					inputsContainer.appendChild(inputEl);
				});
				fnContainer.appendChild(inputsContainer);

				// Call button
				const callBtn = document.createElement('button');
				callBtn.className = 'fn-call-btn';
				callBtn.textContent = item.stateMutability === 'view' || item.stateMutability === 'pure'
					? 'call'
					: 'transact';
				if (item.stateMutability !== 'view' && item.stateMutability !== 'pure') {
					if (item.stateMutability === 'payable') {
						callBtn.classList.add('pay');
					} else{
						callBtn.classList.add('tx');
					}
				}
				fnContainer.appendChild(callBtn);

				container.appendChild(fnContainer);

				const result = document.createElement('span');
				result.style.marginTop = '2px';
				fnContainer.appendChild(result);

				callBtn.onclick = async () => {
					const args = Array.from(inputsContainer.querySelectorAll('input')).map(i => i.value);
					const res = await this.executeContractFunction(item, _abi, address, args);

					if (!res) {
						return;
					}
					balance.innerText = 'Balance: ' + res.balance + 'ETH';

					let str = '';
					for (let i = 0; i < res.txOutput.length; i++) {
						str += `${i}|${res.txOutput[i].type}: ${res.txOutput[i].value} `;
					}

					result.innerText = str;
				};
			}
		}
	}

	async executeContractFunction(fn: any, abi: string, address: string, args: string[]): Promise<TxResult | null> {
		try {
			if (fn.stateMutability === 'view' || fn.stateMutability === 'pure') {
				const result = await this.hardhatService.callTx(address, abi, fn.name, args);
				console.log('Result:', result);
				return result;

			} else {
				const result = await this.hardhatService.sendTx(address, abi, fn.name, args);
				console.log('Result:', result);
				return result;
			}
		} catch (err) {
			console.error(err);
			return null
		}
	}


	override dispose(): void {
		this.disposables.dispose();
		super.dispose();
	}
}
