import { Emitter, Event } from '../../../../base/common/event.js';
import { ProxyChannel } from '../../../../base/parts/ipc/common/ipc.js';
import { registerSingleton, InstantiationType } from '../../../../platform/instantiation/common/extensions.js';
import { createDecorator } from '../../../../platform/instantiation/common/instantiation.js';
import { IMainProcessService } from '../../../../platform/ipc/common/mainProcessService.js';
import { Contract, DeployedContract } from '../browser/compiler/contract.type.js';
import { Accounts } from './account.types.js';
import { TxResult } from './txResult.types.js';

export const IVMService = createDecorator<IVMService>('vmService');

export interface IVMService {
    _serviceBrand: undefined;

    compiledContracts: Contract[];
    deployedContract: any[];

    operator: Accounts | null;

    gasLimit: string;
    value: string;

    getAccounts(): Accounts[];
    setOperator(account: Accounts): void;
    getOperator(): Accounts | null;

    getBalance(address: string): Promise<string>;

    setCompileContracts(contract: Contract[]): void;
    getCompileContracts(): Contract[];
    setContract(contract: Contract): void;
    getContract(): Contract | null;

    setGasLimit(gas: string): void;
    setValue(wei: string): void;


    setup(): Promise<any>;
    deployContract(args: any[]): Promise<DeployedContract | null>;

    // 👇 add event to interface
    onAccountsChanged: Event<Accounts[]>;
    onContractCompile: Event<Contract[]>;
    onContractDeploy: Event<DeployedContract>;
    onContractSet: Event<Contract>;
    onValueUsed: Event<boolean>;
    onTx: Event<string>;

    callTx(address: string, abi: string, fn: string, args: any[]): Promise<TxResult | null>;
    sendTx(address: string, abi: string, fn: string, args: any[]): Promise<TxResult | null>;

}

export class VMService implements IVMService {
    _serviceBrand: undefined;
    private vmService: IVMService;

    private readonly _onAccountsChanged = new Emitter<Accounts[]>();
    private readonly _onCompileContract = new Emitter<Contract[]>();
    private readonly _onContractDeployed = new Emitter<DeployedContract>();
    private readonly _onValueUsed = new Emitter<boolean>();
    private readonly _onContractSet = new Emitter<Contract>();
    private readonly _onTxLog = new Emitter<string>();

    public readonly onAccountsChanged: Event<Accounts[]> = (listener, thisArgs?, disposables?) => {
        if (this.vmService.getAccounts().length > 0) {
            listener.call(thisArgs, this.vmService.getAccounts());
        }
        return this._onAccountsChanged.event(listener, thisArgs, disposables);
    };
    public readonly onContractCompile: Event<Contract[]> = this._onCompileContract.event;
    public readonly onContractDeploy: Event<DeployedContract> = this._onContractDeployed.event;
    public readonly onValueUsed: Event<boolean> = this._onValueUsed.event;
    public readonly onContractSet: Event<Contract> = this._onContractSet.event;
    public readonly onTx: Event<string> = this._onTxLog.event;

    compiledContracts: Contract[] = [];
    deployedContract: any[] = [];
    operator: Accounts | null = null;
    gasLimit: string = '3000000';
    value: string = '0';

    constructor(@IMainProcessService private readonly processService: IMainProcessService) {
        this.vmService = ProxyChannel.toService<IVMService>(
            this.processService.getChannel('vmChannel')
        );
    }

    getContract(): Contract | null {
        return this.vmService.getContract();
    }

    setContract(contract: Contract): void {
        this.vmService.setContract(contract);
        this._onContractSet.fire(contract);
    }

    async getBalance(address: string): Promise<string> {
        return await this.vmService.getBalance(address);
    }

    setValue(wei: string): void {
        this.vmService.setValue(wei);
    }

    setGasLimit(gas: string): void {
        this.vmService.setGasLimit(gas);
    }

    async sendTx(address: string, abi: string, fn: string, args: any[]): Promise<TxResult | null> {
        const result = await this.vmService.sendTx(address, abi, fn, args);

        if (!result) {
            return null;
        }

        this._onValueUsed.fire(true);
        this._onAccountsChanged.fire(await this.vmService.getAccounts())
        return result;
    }

    async callTx(address: string, abi: string, fn: string, args: any[]): Promise<TxResult | null> {
        const result = await this.vmService.callTx(address, abi, fn, args);

        if (!result) {
            return null;
        }

        this._onValueUsed.fire(true);
        console.log("VMService setup done, firing accounts Node:", await this.vmService.getAccounts().length);
        this._onAccountsChanged.fire(await this.vmService.getAccounts())
        return result;
    }

    getOperator(): Accounts | null {
        return this.vmService.getOperator();
    }

    setOperator(account: Accounts): void {
        this.vmService.setOperator(account);
    }

    getCompileContracts(): Contract[] {
        return this.vmService.getCompileContracts();
    }

    setCompileContracts(contracts: Contract[]): void {
        this.vmService.setCompileContracts(contracts);
        this.compiledContracts = contracts;
        this._onCompileContract.fire(contracts);
        this._onContractSet.fire(contracts[0]);
    }

    async deployContract(args: any): Promise<DeployedContract | null> {
        const contract = await this.vmService.deployContract(args);
        if (!contract) {
            return null;
        }
        this._onAccountsChanged.fire(await this.vmService.getAccounts())
        this._onContractDeployed.fire(contract)
        return contract;
    }

    getAccounts(): Accounts[] {
        return this.vmService.getAccounts();
    }

    async setup(): Promise<any> {
        const result = await this.vmService.setup();

        // After setup, trigger event with fresh accounts
        const accounts = await this.vmService.getAccounts();
        console.log(accounts)
        this._onAccountsChanged.fire(accounts);

        return result;
    }

    // Optional helper if accounts can change later (e.g. add/remove accounts)
    async refreshAccounts(): Promise<void> {
        const accounts = this.vmService.getAccounts();
        this._onAccountsChanged.fire(accounts);
    }
}

registerSingleton(IVMService, VMService, InstantiationType.Eager);
