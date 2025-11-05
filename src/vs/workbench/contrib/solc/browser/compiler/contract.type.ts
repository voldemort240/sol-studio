export interface Contract  {
	file: string;
	name: string;
	abi: string;
	bytecode: string;
	decodedBytecode: string;
	metadata: string;
}

export interface DeployedContract {
	name: string;
	address: string;
	abi: string;
}

export interface CompileContract {
	file: string;
	name: string;
	abi: string;
	bin: string;
	deployBin: string;
	metadata: string;
}

export interface CompilerOutput {
	status: CompilerStatus;
	error?: string[];
	output?: CompileContract[];
};

export enum CompilerStatus {
	SUCCESS,
	ERROR
}
