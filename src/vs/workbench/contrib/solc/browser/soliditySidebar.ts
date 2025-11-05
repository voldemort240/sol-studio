import { FileAccess } from '../../../../base/common/network.js';
import { localize2 } from '../../../../nls.js';
import { IConfigurationService } from '../../../../platform/configuration/common/configuration.js';
import { IContextMenuService } from '../../../../platform/contextview/browser/contextView.js';
import { SyncDescriptor } from '../../../../platform/instantiation/common/descriptors.js';
import { IInstantiationService } from '../../../../platform/instantiation/common/instantiation.js';
import { ILogService } from '../../../../platform/log/common/log.js';
import { Registry } from '../../../../platform/registry/common/platform.js';
import { IStorageService } from '../../../../platform/storage/common/storage.js';
import { ITelemetryService } from '../../../../platform/telemetry/common/telemetry.js';
import { IThemeService } from '../../../../platform/theme/common/themeService.js';
import { IWorkspaceContextService } from '../../../../platform/workspace/common/workspace.js';
import { IViewPaneContainerOptions, ViewPaneContainer } from '../../../browser/parts/views/viewPaneContainer.js';
import { Extensions, IViewContainersRegistry, IViewDescriptorService, IViewsRegistry, ViewContainerLocation } from '../../../common/views.js';
import { IExtensionService } from '../../../services/extensions/common/extensions.js';
import { IWorkbenchLayoutService } from '../../../services/layout/browser/layoutService.js';
import { CompilerView } from './compiler/compilerView.js';
import { ContractView } from './deoploy/contractView.js';
import { VMView } from './vm/vmView.js';

const SOLIDITY_SIDEBAR_ID = 'workbench.view.solidity';

export class SoliditySidebar extends ViewPaneContainer {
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
        @ILogService logService: ILogService,
    ) {
        const options: IViewPaneContainerOptions = {
            mergeViewWithContainerWhenSingleView: true
        };
        super(
            SOLIDITY_SIDEBAR_ID,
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

const COMPILER_SIDEBAR = viewContainersRegistry.registerViewContainer(
    {
        id: SOLIDITY_SIDEBAR_ID,
        title: localize2('solc', "Solidity"),
        ctorDescriptor: new SyncDescriptor(SoliditySidebar, [], false),
        storageId: 'workbench.view.solidity.state',
        hideIfEmpty: true,
        order: 6,
        icon: FileAccess.asFileUri('vs/workbench/contrib/solc/browser/media/solc-dark.svg')
    },
    ViewContainerLocation.Sidebar,
);

Registry.as<IViewsRegistry>(Extensions.ViewsRegistry).registerViews(
    [
        {
            id: 'solc.compile',
            name: localize2('solcCompiler', "Compiler"),
            ctorDescriptor: new SyncDescriptor(CompilerView, [], false),
        },
        {
            id: 'solc.VM',
            name: localize2('solcVm', "VM"),
            ctorDescriptor: new SyncDescriptor(VMView, [], false),
        },
        {
            id: 'solc.Deploy',
            name: localize2('solcDeploy', "Deployed Contract"),
            ctorDescriptor: new SyncDescriptor(ContractView, [], false),
        }
    ],
    COMPILER_SIDEBAR
);
