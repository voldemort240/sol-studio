import { ProxyChannel } from '../../../../base/parts/ipc/common/ipc.js';
import { InstantiationType, registerSingleton } from '../../../../platform/instantiation/common/extensions.js';
import { createDecorator } from '../../../../platform/instantiation/common/instantiation.js';
import { IMainProcessService } from '../../../../platform/ipc/common/mainProcessService.js';
import { CompilerOutput } from '../browser/compiler/contract.type.js';

export const ISolCompilerService = createDecorator<ISolCompilerService>('solidityService');

export interface ISolCompilerService {
    _serviceBrand: undefined;
    compile(version: string, source: string, filename: string): Promise<CompilerOutput>;
}


export class SolCompilerService implements ISolCompilerService {
    _serviceBrand: undefined;
    private solCompilerService: ISolCompilerService;

    constructor(@IMainProcessService private readonly processService: IMainProcessService) {
        this.solCompilerService = ProxyChannel.toService<ISolCompilerService>(this.processService.getChannel('solCompilerChannel'));
    }

    async compile(version: string, source: string, filename: string): Promise<CompilerOutput> {
        return await this.solCompilerService.compile(version, source, filename);
    }
}

registerSingleton(ISolCompilerService, SolCompilerService, InstantiationType.Eager);
