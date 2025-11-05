import { INotificationService } from '../../../../platform/notification/common/notification.js';
import { IWorkspaceContextService } from '../../../../platform/workspace/common/workspace.js';
import { registerWorkbenchContribution2, WorkbenchPhase } from '../../../common/contributions.js';
import { ILifecycleService, LifecyclePhase } from '../../../services/lifecycle/common/lifecycle.js';
import { IVMService } from '../common/vmService.js';

export class VMAutoStarter {
    constructor(
        @ILifecycleService private readonly lifecycleService: ILifecycleService,
        @INotificationService readonly notificationServie: INotificationService,
        @IWorkspaceContextService private readonly workspaceService: IWorkspaceContextService,
        @IVMService private readonly vmService: IVMService
    ) {
        this.lifecycleService.when(LifecyclePhase.Restored).then(() => this.startVMNode());
    }

    private async startVMNode() {
        const folders = this.workspaceService.getWorkspace().folders;
        if (!folders.length) return;
        await this.vmService.setup();
    }
}

registerWorkbenchContribution2('contribsolc-id', VMAutoStarter, WorkbenchPhase.AfterRestored);
