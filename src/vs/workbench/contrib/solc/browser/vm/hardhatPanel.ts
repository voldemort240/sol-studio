import { Codicon } from '../../../../../base/common/codicons.js';
import { localize2 } from '../../../../../nls.js';
import { IConfigurationService } from '../../../../../platform/configuration/common/configuration.js';
import { IContextMenuService } from '../../../../../platform/contextview/browser/contextView.js';
import { SyncDescriptor } from '../../../../../platform/instantiation/common/descriptors.js';
import { IInstantiationService } from '../../../../../platform/instantiation/common/instantiation.js';
import { ILogService } from '../../../../../platform/log/common/log.js';
import { Registry } from '../../../../../platform/registry/common/platform.js';
import { IStorageService } from '../../../../../platform/storage/common/storage.js';
import { ITelemetryService } from '../../../../../platform/telemetry/common/telemetry.js';
import { IThemeService } from '../../../../../platform/theme/common/themeService.js';
import { IWorkspaceContextService } from '../../../../../platform/workspace/common/workspace.js';
import { IViewPaneContainerOptions, ViewPaneContainer } from '../../../../browser/parts/views/viewPaneContainer.js';
import { Extensions, IViewContainersRegistry, IViewDescriptorService, IViewsRegistry, ViewContainerLocation } from '../../../../common/views.js';
import { IExtensionService } from '../../../../services/extensions/common/extensions.js';
import { IWorkbenchLayoutService } from '../../../../services/layout/browser/layoutService.js';
import { LogView } from './hardhatView.js';

const HARDHAT_PANEL_ID = 'workbench.view.hardhat';

export class HardhatPanel extends ViewPaneContainer {
    constructor(
        @IInstantiationService instantiationService: IInstantiationService,
        @IConfigurationService configurationService: IConfigurationService,
        @IWorkbenchLayoutService layoutService: IWorkbenchLayoutService,
        @IContextMenuService contextMenuService: IContextMenuService,
        @ITelemetryService telemetryService: ITelemetryService,
        @IExtensionService extensionService: IExtensionService,
        @IThemeService themeService: IThemeService,
        @IStorageService storageService: IStorageService,
        @IWorkspaceContextService contextService: IWorkspaceContextService,
        @IViewDescriptorService viewDescriptorService: IViewDescriptorService,
        @ILogService logService: ILogService
    ) {
        const options: IViewPaneContainerOptions = {
            mergeViewWithContainerWhenSingleView: true
        };
        super(
            HARDHAT_PANEL_ID,
            options,
            instantiationService,
            configurationService,
            layoutService,
            contextMenuService,
            telemetryService,
            extensionService,
            themeService,
            storageService,
            contextService,
            viewDescriptorService,
            logService
        );
    }
}


const viewContainersRegistry = Registry.as<IViewContainersRegistry>(Extensions.ViewContainersRegistry);

const PANEL = viewContainersRegistry.registerViewContainer(
    {
        id: HARDHAT_PANEL_ID,
        title: localize2('hardhatLogs', 'Hardhat Logs'),
        icon: Codicon.tools,
        order: 1,
        ctorDescriptor: new SyncDescriptor(HardhatPanel, [], false)
    },
    ViewContainerLocation.Panel,
);


Registry.as<IViewsRegistry>(Extensions.ViewsRegistry).registerViews(
    [
        {
            id: 'solc.Log',
            name: localize2('solclog', "Log"),
            ctorDescriptor: new SyncDescriptor(LogView, [], false),
        },
    ],
    PANEL
);
