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
import { SelectBox } from '../../../../../base/browser/ui/selectBox/selectBox.js';
import { defaultInputBoxStyles, defaultSelectBoxStyles } from '../../../../../platform/theme/browser/defaultStyles.js';
import { Button } from '../../../../../base/browser/ui/button/button.js';
import { Accounts } from '../../common/account.types.js';
import { Contract } from '../compiler/contract.type.js';
import { InputBox } from '../../../../../base/browser/ui/inputbox/inputBox.js';
import { IClipboardService } from '../../../../../platform/clipboard/common/clipboardService.js';

export class VMView extends ViewPane {
	private disposables = this._register(new DisposableStore());

	private _gaslimit = '3000000';
	private value = '0';

	private accounts: Accounts[] = [];
	private contracts: Contract[] = [];
	private contract: Contract | null = null;

	private contractSelect!: SelectBox;
	private select!: SelectBox;
	private button!: Button;
	private constructorWrapper: HTMLDivElement = document.createElement('div');
	private constructorInputs: Record<string, InputBox> = {};
	private valueInput!: InputBox;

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
		@IVMService readonly vmService: IVMService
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

		this.contract = vmService.getContract();
		this.contracts = vmService.getCompileContracts();
		this.accounts = this.vmService.getAccounts();

				// Listen for account changes
		this._register(vmService.onAccountsChanged((accounts) => {
			console.log("VMView got accounts event:", accounts.length);
			this.accounts = accounts;
			this.updateAccountDropdown();
		}));

		// Listen for compiled contracts
		this._register(vmService.onContractCompile((compiled) => {
			this.contracts = compiled;
			this.contract = this.contracts[0];
			this.updateContracts();

			if (compiled) {
				this.renderConstructorInputs(this.contract);
			}
		}));

		this._register(vmService.onValueUsed((e) => {
			this.valueInput.value = '0';
		}))

		this._register(vmService.onContractSet(e => {
			this.contract = e;
			this.renderConstructorInputs(this.contract);
		}))
	}

	override renderBody(container: HTMLElement): void {
		super.renderBody(container);
		container.style.overflowY = 'scroll'

		const wrapper = this.initWrapper();
		wrapper.classList.add('vm-view-wrapper');
		container.appendChild(wrapper);

		// Accounts
		this.select = new SelectBox(
			this.accounts.length > 0?
			this.accounts.map(a => ({
				text: `${a.address.substring(0, 5)}...${a.address.slice(-6)} (${a.balance} ETH)`
			})) :
			[{ text: 'Loading accounts...' }],
			0,
			this.contextViewService,
			defaultSelectBoxStyles
		);

		if (this.accounts.length > 0) {
			this.updateAccountDropdown();
			this.vmService.setOperator(this.accounts[0]);
		} else {
			this.select.setOptions([{ text: 'Loading accounts...' }]);
		}

		this.select.onDidSelect((e) => {
			this.vmService.setOperator(this.accounts[e.index]);
		})

		// Accounts if available
    if (this.accounts.length > 0) {
      this.updateAccountDropdown();
      this.vmService.setOperator(this.accounts[0]);
    }

		const accountSection = this.initDropdown(this.select);
		wrapper.appendChild(accountSection);

		// Gas Limit
		const gasContainer = document.createElement('div');
        gasContainer.style.display = 'flex';
        gasContainer.style.flexDirection = 'column';
        gasContainer.style.marginTop = '4px';

		const gasLabel = document.createElement('label');
		gasLabel.textContent = 'Gas Limit';
		gasLabel.className = 'vm-label';
		gasContainer.appendChild(gasLabel);

		const gasInput = new InputBox(gasContainer, this.contextViewService, {
			inputBoxStyles: defaultInputBoxStyles,
			placeholder: 'Gas Limit'
		});

		gasInput.value = this._gaslimit;
		gasInput.onDidChange(v => {
			this._gaslimit = v;
			this.vmService.setGasLimit(v);
		});
		gasContainer.appendChild(gasInput.element);
		wrapper.appendChild(gasContainer);

		// Value
		const valueContainer = document.createElement('div');
        valueContainer.style.display = 'flex';
        valueContainer.style.flexDirection = 'column';
        valueContainer.style.marginTop = '4px';

		const valueLabel = document.createElement('label');
		valueLabel.textContent = 'Value (Wei)';
		valueLabel.className = 'vm-label';
		valueContainer.appendChild(valueLabel);

		this.valueInput = new InputBox(valueContainer, this.contextViewService, {
			inputBoxStyles: defaultInputBoxStyles,
			placeholder: '0'
		});

		this.valueInput.value = this.value;
		this.valueInput.onDidChange(v => {
			this.value = v;
			this.vmService.setValue(v);
		});
		valueContainer.appendChild(this.valueInput.element);
		wrapper.appendChild(valueContainer);

		// Contract
		const text = document.createElement('span');
		text.innerText = 'Contract';
		text.style.marginTop = '4px';
		wrapper.appendChild(text);

		const selectContainer = document.createElement('div');
		selectContainer.classList.add('vm-select-container');
		this.contractSelect = new SelectBox(
			this.contracts.length > 0?
			this.contracts.map(c => ({text: `${c.name}`})): [{text: '<no compile contracts>'}],
			0, this.contextViewService,
			defaultSelectBoxStyles
		);

		this.contractSelect.onDidSelect((e)=> {
			this.contract = this.contracts[e.index]
			this.vmService.setContract(this.contract);
		})

		this.contractSelect.render(selectContainer);

		wrapper.appendChild(selectContainer);

		// Constructor
		this.constructorWrapper.className = 'vm-constructor-wrapper';
		wrapper.appendChild(this.constructorWrapper);

		// Deploy Button
		this.button = new Button(wrapper, {});
		this.button.label = 'Deploy Contract';
		this.button.element.classList.add('solc-button');
		this.button.onDidClick(async () => {
			const args = Object.values(this.constructorInputs).map(i => i.value);
			console.log(await this.vmService.deployContract(args));
		});
		this._register(this.button);
	}

	override dispose(): void {
		this.disposables.dispose();
		super.dispose();
	}

	private initWrapper(): HTMLDivElement {
		const wrapper = document.createElement('div');
		wrapper.style.display = 'flex';
		wrapper.style.flexDirection = 'column';
		wrapper.style.gap = '8px';
		wrapper.style.padding = '8px';
		return wrapper;
	}

	private initDropdown(select: SelectBox) {
		const container = document.createElement('div');
		container.style.display = 'flex';
		container.style.flexDirection = 'column';
		container.style.gap = '4px';

		const label = document.createElement('label');
		label.textContent = 'Accounts';
		label.className = 'vm-section-title';
		container.appendChild(label);

		const selectContainer = document.createElement('div');
		selectContainer.className = 'vm-select-container';
		select.render(selectContainer);
		container.appendChild(selectContainer);

		const copyBtn = new Button(container, {});
		copyBtn.label = 'Copy Address';
		copyBtn.element.classList.add('copy-address-btn', 'solc-button');
		copyBtn.onDidClick(() => {
			const account = this.vmService.getOperator();

			if (account) {
				this.clipboardService.writeText(account.address);
				this.notificationService.info('Address copied to clipboard.');
			}
		});

		return container;
	}

	private updateAccountDropdown() {
		for (const a of this.accounts) {
			console.log("in func");

      console.log(a.balance);
    }
		if (!this.select) return;
		this.select.setOptions(
			this.accounts.map(a => ({
				text: `${a.address.substring(0, 5)}...${a.address.slice(-6)} (${a.balance} ETH)`
			}))
		);
	}

	private updateContracts() {
		if (!this.select) return;
		this.contractSelect.setOptions(
			this.contracts.map(c => ({
				text: `${c.name}`
			}))
		);
	}

	private renderConstructorInputs(contract: Contract) {
		while (this.constructorWrapper.firstChild) {
  		this.constructorWrapper.removeChild(this.constructorWrapper.firstChild);
		}

		console.log(this.constructorWrapper.childElementCount)

		this.constructorInputs = {};

		const abi: any[] = JSON.parse(contract.abi!);
		const constructor = abi.find(c => c.type === 'constructor');

		if (constructor?.inputs.length) {
			const title = document.createElement('div');
			title.textContent = 'Constructor Parameters';
			title.className = 'vm-section-title';
			this.constructorWrapper.appendChild(title);

			constructor.inputs.forEach((param: any) => {
				const row = document.createElement('div');
				row.className = 'vm-input-row';

				const label = document.createElement('label');
				label.textContent = `${param.name} (${param.type})`;
				label.className = 'vm-label';
				row.appendChild(label);

				const inputBox = new InputBox(row, this.contextViewService, {
					inputBoxStyles: defaultInputBoxStyles,
					placeholder: param.name
				});

				this.constructorWrapper.appendChild(row);
				this.constructorInputs[param.name] = inputBox;
			});
		}
	}
}
