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

export class LogView extends ViewPane {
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

		// Listen for tx
		this._register(hardhatService.onTx((e) => {
			const log = document.createElement('span');
			log.innerText = e;

			this.wrapper.append(log);
		}));
	}

	override renderBody(container: HTMLElement): void {
		super.renderBody(container);
		this.wrapper.style.display = 'flex';
		this.wrapper.style.flexDirection = 'column';
		this.wrapper.style.gap = '2px';

		container.appendChild(this.wrapper);
	}


	override dispose(): void {
		this.disposables.dispose();
		super.dispose();
	}
}
