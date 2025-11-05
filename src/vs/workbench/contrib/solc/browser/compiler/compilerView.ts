import '../media/media.css';

import { Button } from '../../../../../base/browser/ui/button/button.js';
import { SelectBox } from '../../../../../base/browser/ui/selectBox/selectBox.js';
import { VSBuffer } from '../../../../../base/common/buffer.js';
import { DisposableStore } from '../../../../../base/common/lifecycle.js';
import { joinPath } from '../../../../../base/common/resources.js';
import Severity from '../../../../../base/common/severity.js';
import { IConfigurationService } from '../../../../../platform/configuration/common/configuration.js';
import { IContextKeyService } from '../../../../../platform/contextkey/common/contextkey.js';
import { IContextMenuService, IContextViewService } from '../../../../../platform/contextview/browser/contextView.js';
import { IFileService } from '../../../../../platform/files/common/files.js';
import { IHoverService } from '../../../../../platform/hover/browser/hover.js';
import { IInstantiationService } from '../../../../../platform/instantiation/common/instantiation.js';
import { IKeybindingService } from '../../../../../platform/keybinding/common/keybinding.js';
import { INotificationService } from '../../../../../platform/notification/common/notification.js';
import { IOpenerService } from '../../../../../platform/opener/common/opener.js';
import { defaultSelectBoxStyles } from '../../../../../platform/theme/browser/defaultStyles.js';
import { IThemeService } from '../../../../../platform/theme/common/themeService.js';
import { IWorkspaceContextService } from '../../../../../platform/workspace/common/workspace.js';
import { ViewPane } from '../../../../browser/parts/views/viewPane.js';
import { IViewletViewOptions } from '../../../../browser/parts/views/viewsViewlet.js';
import { IViewDescriptorService } from '../../../../common/views.js';
import { IAccessibleViewInformationService } from '../../../../services/accessibility/common/accessibleViewInformationService.js';
import { ISolCompilerService } from '../../common/compilerService.js';
import { IEditorService } from '../../../../services/editor/common/editorService.js';
import { compilerVersions } from './version.js';
import { basename, extname } from '../../../../../base/common/path.js';
import { IVMService } from '../../common/vmService.js';
import { CompileContract, CompilerStatus, Contract } from './contract.type.js';
import { IClipboardService } from '../../../../../platform/clipboard/common/clipboardService.js';
import { IOutputService, IOutputChannel } from '../../../../services/output/common/output.js';

export class CompilerView extends ViewPane {
	private disposables = this._register(new DisposableStore());
	private compilerVersion!: string;
	private outputChannel: IOutputChannel;

	private compileBtn!: Button;
	private versionBox!: SelectBox;
	private contracts: Contract[] = [];
	private selectedContract: Contract | null = null;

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
		@IWorkspaceContextService readonly workspaceContectService: IWorkspaceContextService,
		@IClipboardService readonly clipboardService: IClipboardService,
		@IOutputService readonly  outputService: IOutputService,
		@ISolCompilerService readonly solidityService: ISolCompilerService,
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

		this.outputChannel = this.outputService.getChannel('solidityCompiler')!;
		console.log(this.outputChannel);
	}

	override renderBody(container: HTMLElement): void {
		super.renderBody(container);
		container.style.overflowY = 'scroll';

		const wrapper = this.createWrapper();
		container.appendChild(wrapper);

		// Compiler version dropdown
		this.versionBox = new SelectBox(compilerVersions, 0, this.contextViewService, defaultSelectBoxStyles);
		wrapper.appendChild(this.createDropdown("Compiler Version", this.versionBox));

		// Compile button
		this.compileBtn = new Button(wrapper, {});
		this.compileBtn.label = 'Compile Contract';
		this.compileBtn.element.classList.add('solc-button');
		this.compileBtn.element.style.marginTop = '6px';
		this.updateButtonLabel();

		wrapper.appendChild(this.compileBtn.element);

		this.disposables.add(this.editorService.onDidActiveEditorChange(() => this.updateButtonLabel()));

		// Loader & Output
		const loader = this.createLoader();
		const outputSection = this.createOutputSection();
		wrapper.append(loader, outputSection);

		// Compile action
		this.compileBtn.onDidClick(async () => {
			const editor = this.editorService.activeEditor;
			if (!editor) {
				this.notify('No file open to compile.', Severity.Info);
				return;
			}

			const uri = editor.resource;
			if (!uri || extname(uri.fsPath) !== '.sol') {
				this.notify('Only .sol files can be compiled.', Severity.Warning);
				return;
			}

			const workspaceUri = this.workspaceContectService.getWorkspace().folders[0].uri;
			const artifactsUri = workspaceUri.with({ path: workspaceUri.path + '/.artifacts' });

			if (!(await this.fileService.exists(artifactsUri))) await this.fileService.createFolder(artifactsUri);

			this.compileBtn.enabled = false;
			loader.style.display = 'inline-block';


			try {
				this.outputChannel.append(`Compiling: ${uri}\n`);
				const source = await this.fileService.readFile(uri);
				const output = await this.solidityService.compile(this.compilerVersion, source.value.toString(), uri.fsPath);

				if (output.status === CompilerStatus.ERROR) {
					this.notify(`Compilation failed: ${output.error}`, Severity.Error);
					while (outputSection.firstChild) {
						outputSection.removeChild(outputSection.firstChild);
					}

					outputSection.appendChild(this.createError(output.error!));
					this.outputChannel.append(`Error Compiling:\n`);

					for (const e of output.error!) {
						this.outputChannel.append(`${e}\n`)
					}
				} else {
					this.contracts = [];

					for (const contract of output.output!) {
						await this.writeArtifacts(contract, artifactsUri);

						this.contracts.push({
							file: contract.file,
							name: contract.name,
							abi: contract.abi,
							bytecode: contract.bin,
							decodedBytecode: contract.deployBin,
							metadata: contract.metadata
						});

						this.notify(`Compiled successfully: ${output.output![0].name}`, Severity.Info);
						this.outputChannel.append(`Compiled successfully: ${output.output![0].name}\n`);
					}

					this.selectedContract = this.contracts[0];
					this.vmService.setCompileContracts(this.contracts);


					while (outputSection.firstChild) {
						outputSection.removeChild(outputSection.firstChild);
					}

					outputSection.appendChild(this.createCompiledCard());
				}
			} catch (err: any) {
				this.notify(`Error: ${err.message}`, Severity.Error);
			} finally {
				loader.style.display = 'none';
				this.compileBtn.enabled = true;
			}
		});

	}

	private notify(message: string, severity: Severity) {
		this.notificationService.notify({ severity, message });
	}

	private updateButtonLabel() {
		const editor = this.editorService.activeEditor;
		const uri = editor?.resource;

		if (uri && extname(uri.fsPath) === '.sol') {
			const file = basename(uri.fsPath);
			this.compileBtn.enabled = true;
			this.compileBtn.label = `Compile ${file}`;
		} else {
			this.compileBtn.enabled = false;
			this.compileBtn.label = 'Compile <no .sol files>';
		}
	}

	private createWrapper(): HTMLDivElement {
		const div = document.createElement('div');
		Object.assign(div.style, {
			display: 'flex',
			flexDirection: 'column',
			gap: '10px',
			padding: '10px',
			backgroundColor: 'var(--vscode-editor-background)',
			color: 'var(--vscode-editor-foreground)',
			fontFamily: 'var(--vscode-editor-font-family)',
			fontSize: '13px'
		});
		return div;
	}

	private createDropdown(labelText: string, select: SelectBox): HTMLDivElement {
		const container = document.createElement('div');
		container.style.display = 'flex';
		container.style.flexDirection = 'column';
		container.style.gap = '4px';

		const label = document.createElement('label');
		label.innerText = labelText;
		label.style.color = 'var(--vscode-editor-foreground)';

		const selectContainer = document.createElement('div');
		selectContainer.classList.add('vm-select-container');
		select.render(selectContainer);

		select.onDidSelect(e => (this.compilerVersion = e.selected));
		this.compilerVersion = compilerVersions[0].text;

		container.append(label, selectContainer);
		return container;
	}

	private createLoader(): HTMLDivElement {
		const loader = document.createElement('div');
		Object.assign(loader.style, {
			display: 'none',
			width: '16px',
			height: '16px',
			border: '2px solid var(--vscode-editorWidget-border)',
			borderTop: '2px solid var(--vscode-button-background)',
			borderRadius: '50%',
			animation: 'spin 1s linear infinite',
			alignSelf: 'center'
		});
		return loader;
	}

	private createOutputSection(): HTMLDivElement {
		const div = document.createElement('div');
		Object.assign(div.style, {
			display: 'flex',
			flexDirection: 'column',
			gap: '8px',
			marginTop: '10px'
		});
		return div;
	}

	private async writeArtifacts(output: CompileContract, artifactsUri: any) {
		const write = async (ext: string, data: string) => {
			const path = joinPath(artifactsUri, `${output.name}${ext}`);
			if (await this.fileService.exists(path)) await this.fileService.del(path);
			await this.fileService.createFile(path);
			await this.fileService.writeFile(path, VSBuffer.fromString(data));
		};
		await write('_metadata.json', output.metadata);
		await write('.abi', output.abi);
		await write('.bin', output.bin);
	}

	private createCompiledCard(): HTMLDivElement {
		const card = document.createElement('div');
		Object.assign(card.style, {
			border: '1px solid var(--vscode-editorWidget-border)',
			borderRadius: '6px',
			padding: '8px',
			backgroundColor: 'var(--vscode-editorWidget-background)',
			display: 'flex',
			flexDirection: 'column',
			gap: '6px'
		});

		const title = document.createElement('span');
		title.innerText = 'Contract';
		card.appendChild(title)

		const contract = new SelectBox(this.contracts.map(c => ({text: `${c.name} ( ${c.file} )`})), 0, this.contextViewService, defaultSelectBoxStyles);
		contract.onDidSelect(e => {
			this.selectedContract = this.contracts[e.index];
		});

		const selectContainer = document.createElement('div');
		selectContainer.classList.add('vm-select-container');
		contract.render(selectContainer);
		card.appendChild(selectContainer);

		const buttons = document.createElement('div');
		buttons.style.display = 'flex';
		buttons.style.flexDirection = 'column';
		buttons.style.gap = '6px';

		const copyAbi = new Button(buttons, {});
		copyAbi.label = 'Copy ABI';
		copyAbi.onDidClick(() => this.clipboardService.writeText(this.selectedContract!.abi));

		const copyByte = new Button(buttons, {});
		copyByte.label = 'Copy Bytecode';
		copyByte.onDidClick(() => this.clipboardService.writeText(this.selectedContract!.bytecode));

		card.appendChild(buttons);

		return card;
	}

	private createError(err: string[]): any {
		const card = document.createElement('div');
		Object.assign(card.style, {
			border: '1px solid #CC3531',
			borderRadius: '6px',
			padding: '8px',
			backgroundColor: 'rgba(204, 53, 49, 0.10)',
			display: 'flex',
			color: '#CC3531',
			flexDirection: 'column',
			gap: '6px'
		});

		for (const e of err) {
			const title = document.createElement('span');
			title.innerText = e;
			title.style.display = 'block';
			title.style.textWrap = 'wrap';
			title.style.color = '#CC3531';
			title.style.marginTop = '2px';
			title.style.marginBottom = '2px';
			title.style.wordBreak = 'break-all';
			card.appendChild(title)
		}

		return card;
	}
}
