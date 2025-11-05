import { Chain, Common, Hardfork } from '@nomicfoundation/ethereumjs-common';
import { IVMService } from '../common/vmService.js';
import { VM } from '@nomicfoundation/ethereumjs-vm';
import { Account, Address } from '@nomicfoundation/ethereumjs-util';
import { Accounts } from '../common/account.types.js';
import { ethers } from 'ethers';
import { Emitter, Event } from '../../../../base/common/event.js';
import { TransactionFactory } from '@nomicfoundation/ethereumjs-tx';
import { Contract, DeployedContract } from '../browser/compiler/contract.type.js';
import { TxResult } from '../common/txResult.types.js';

export class VMServiceMain implements IVMService {
  compiledContracts: Contract[] = [];
  contract: Contract | null = null;

  deployedContract: any[] = [];
  operator: Accounts | null = null;;
  gasLimit: string = '3000000';
  value: string = '0';

  _serviceBrand: undefined;

  vm!: VM;
  INITIAL_BALANCE = ethers.parseEther("100"); // 100 ETH

  private accounts: Accounts[] = [];

  private readonly _onAccountsChanged = new Emitter<Accounts[]>();
  private readonly _onCompileContract = new Emitter<Contract[]>();
  private readonly _onContractDeploy = new Emitter<DeployedContract>();
  private readonly _onContractSet = new Emitter<Contract>();
  private readonly _onValueUsed = new Emitter<boolean>();
  private readonly _onTxLog = new Emitter<string>();

  public readonly onAccountsChanged: Event<Accounts[]> = (listener, thisArgs?, disposables?) => {
    if (this.accounts.length > 0) {
      listener.call(thisArgs, this.accounts);
    }
    return this._onAccountsChanged.event(listener, thisArgs, disposables);
  };

  public readonly onContractCompile: Event<Contract[]> = this._onCompileContract.event;
  public readonly onContractDeploy: Event<DeployedContract> = this._onContractDeploy.event;
  public readonly onContractSet: Event<Contract> = this._onContractSet.event;
  public readonly onValueUsed: Event<boolean> = this._onValueUsed.event;
  public readonly onTx: Event<string> = this._onTxLog.event;

  async setup(): Promise<any> {
    const common = new Common({ chain: Chain.Mainnet, hardfork: Hardfork.London });
    this.vm = await VM.create({ common });

    const tmp: Accounts[] = [];
    for (let i = 0; i < 10; i++) {
      const wallet = ethers.Wallet.createRandom();
      const address = Address.fromString(wallet.address);

      const account = Account.fromAccountData({
        nonce: 0,
        balance: this.INITIAL_BALANCE,
      });

      await this.vm.stateManager.putAccount(address, account);

      tmp.push({
        address: address.toString(),
        privateKey: wallet.privateKey,
        balance: ethers.formatEther(account.balance), // string in ETH
      });
    }

    this.accounts = tmp;

    console.log("EthereumJS VM started with accounts:", this.accounts);
    this.operator = this.accounts[0];
    console.log("VMService setup done, firing accounts:", this.accounts.length);
    this._onAccountsChanged.fire(this.accounts);
  }

  async getBalance(address: string): Promise<string> {
    const addr = Address.fromString(address);
    const account = await this.vm.stateManager.getAccount(addr);
    const balanceInWei = account!.balance;
    return ethers.formatEther(balanceInWei);
  }

  setGasLimit(gas: string): void {
    this.gasLimit = gas;
  }

  getAccounts(): Accounts[] {
    return this.accounts;
  }

  getCompileContracts(): Contract[] {
    return this.compiledContracts;
  }

  setOperator(account: Accounts): void {
    this.operator = account;
  }

  getOperator(): Accounts | null {
    return this.operator;
  }

  setValue(wei: string): void {
    this.value = wei;
  }

  setContract(contract: Contract): void {
    this.contract = contract;
    this._onContractSet.fire(contract);
  }

   getContract(): Contract | null {
    return this.contract;
  }

  async deployContract(args: any[]): Promise<DeployedContract | null> {
    if(!this.operator) {return null;}

    if (!this.contract || this.contract === null) {
      return null;
    }

    const bytecode = this.contract.bytecode;
    const senderAcc = await this.vm.stateManager.getAccount(Address.fromString(this.operator.address));

    const iface = new ethers.Interface(this.contract.abi);
    const encodedArgs = iface.encodeDeploy(args??[]); // ABI-encoded args

  // 2. Final deployment data = bytecode + encoded args
  let deployData =
    (bytecode.startsWith("0x") ? bytecode : "0x" + bytecode) +
    encodedArgs.slice(2);

    const block = await this.vm.blockchain.getCanonicalHeadBlock();
    const baseFee = block.header.baseFeePerGas ?? 0n;

    console.log(baseFee);


    const txData = {
      to: undefined,
      gasLimit: BigInt(this.gasLimit),
      gasPrice: 1000000000n,
      nonce: senderAcc?.nonce,
      data: deployData,
    };

    console.log("Deploying with bytecode:", txData.data.slice(0, 20));
    const tx = TransactionFactory.fromTxData(txData).sign(
      Buffer.from(this.operator.privateKey.replace(/^0x/, ""), "hex")
    );

    // Run transaction in the VM
    const result = await this.vm.runTx({ tx });


    const acc = await this.vm.stateManager.getAccount(Address.fromString(this.operator.address));
    console.log("Acc Balnce: ", acc?.balance);


    this.operator.balance = ethers.formatEther(acc!.balance);


    this.accounts = this.accounts.map(a =>
      a.address === this.operator!.address ? { ...this.operator! } : a
    );

    this._onAccountsChanged.fire([...this.accounts]);

    if (result.execResult.exceptionError) {
      console.log(result.execResult.exceptionError);
      throw result.execResult.exceptionError;
    }

    const createdAddress = result.createdAddress?.toString();
    console.log("Contract deployed at:", createdAddress);
    console.log("Balance: ", this.operator.balance);

    this._onContractDeploy.fire({
      name: this.contract.name,
      address: createdAddress!,
      abi: this.contract.abi
    })

    return {
      name: this.contract.name,
      address: createdAddress!,
      abi: this.contract.abi
    };
  }

  setCompileContracts(contracts: Contract[]): void {
    this.compiledContracts = contracts;
    this.contract = this.compiledContracts[0];
    this._onCompileContract.fire(this.compiledContracts);
    this._onContractSet.fire(this.contract);
  }

  async callTx(address: string, abi: string, fn: string, args: any[]): Promise<TxResult | null> {
    if (!this.operator || this.operator == null) {
      return null;
    }

    const iface = new ethers.Interface(abi);
    const data = iface.encodeFunctionData(fn, args);

    const txCall = await this.vm.evm.runCall({
      to: Address.fromString(address),
      caller: Address.fromString(this.operator.address),
      data: Buffer.from(data.replace(/^0x/, ''), 'hex'),
      gasLimit: BigInt(this.gasLimit)
    })



    const operator = await this.vm.stateManager.getAccount(Address.fromString(this.operator.address));;
    this.operator.balance = ethers.formatEther(operator!.balance);


    this.accounts = this.accounts.map(a =>
      a.address === this.operator!.address ? { ...this.operator! } : a
    );

    this._onAccountsChanged.fire([...this.accounts]);


    if (txCall.execResult.exceptionError) {
      console.log(txCall.execResult.exceptionError);
      return null;

    }

		// Decode result
    const balance = await this.getBalance(address);
		const decoded = iface.decodeFunctionResult(fn, txCall.execResult.returnValue);
    console.log(decoded);

    const outputs = iface.getFunction(fn)?.outputs;
    const txResult: TxResult = {
      txOutput: [],
      balance: balance
    }

    for (let i = 0; i < decoded.length; i++) {
      txResult.txOutput.push({type: outputs![i].type, value: decoded[i].toString()});
    }

    console.log(txResult);
		return txResult;
  }

  async sendTx(address: string, abi: string, fn: string, args: any[]): Promise<TxResult | null> {
    if (!this.operator || this.operator == null) {
      return null;
    }

    const iface = new ethers.Interface(abi);
    const data = iface.encodeFunctionData(fn, args);

    const senderAcc = await this.vm.stateManager.getAccount(Address.fromString(this.operator.address));

    const txData = {
      to: Address.fromString(address),
			gasLimit: BigInt(this.gasLimit),
			gasPrice: 1000000000n,
			nonce: senderAcc?.nonce,
			value: BigInt(this.value),
			data,
    }

    this.value = '0';
    this._onValueUsed.fire(true);

    const tx = TransactionFactory.fromTxData(txData).sign(
			Buffer.from(this.operator.privateKey.replace(/^0x/, ''), 'hex')
		);

    const txCall = await this.vm.runTx({tx})


    const operator = await this.vm.stateManager.getAccount(Address.fromString(this.operator.address));;
    this.operator.balance = ethers.formatEther(operator!.balance);


    this.accounts = this.accounts.map(a =>
      a.address === this.operator!.address ? { ...this.operator! } : a
    );

    this._onAccountsChanged.fire([...this.accounts]);


    if (txCall.execResult.exceptionError) {
      console.log(txCall.execResult.exceptionError);
      return null;

    }

		// Decode result
		const balance = await this.getBalance(address);
		const decoded = iface.decodeFunctionResult(fn, txCall.execResult.returnValue);
    console.log(decoded);

    const outputs = iface.getFunction(fn)?.outputs;
    const txResult: TxResult = {
      txOutput: [],
      balance: balance
    }

    for (let i = 0; i < decoded.length; i++) {
      txResult.txOutput.push({type: outputs![i].type, value: decoded[i].toString()});
    }

    console.log(txResult);
		return txResult;
  }
}
