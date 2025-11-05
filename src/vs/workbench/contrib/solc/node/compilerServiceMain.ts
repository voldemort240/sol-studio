import solc from 'solc';
import { ISolCompilerService } from '../common/compilerService.js';
import path, { basename } from 'node:path';
import fs from 'fs';
import { CompileContract, CompilerOutput, CompilerStatus } from '../browser/compiler/contract.type.js';

export class SolComplerServiceMain implements ISolCompilerService {
    _serviceBrand: undefined;

    async compile(version: string, sourceCode: string, filename: string): Promise<CompilerOutput> {
        version = 'v'+version;

        let solcInstance: any;
        try {
            solcInstance = await new Promise((resolve, reject) => {
                solc.loadRemoteVersion(version, (err: any, snapshot: any) => {
                    if (err) {
                        reject(err);
                    } else {
                        resolve(snapshot);
                    }
                });
            });

            console.log(solcInstance)
        } catch (err) {
            console.log(err);
            console.log("Using Solc: ", solc.version);
            
            solcInstance = solc
        }

        const input = {
            language: "Solidity",
            sources: { [filename]: { content: sourceCode } },
            settings: {
                evmVersion: "london",
                optimizer: { "enabled": false },
                outputSelection: { "*": { "*": [
                    "abi",
                    "evm.bytecode",
                    "evm.deployedBytecode",
                    "metadata"
                ] } }
            }
        };

         // Import resolver
        const findImports = (importPath:any) => {
            try {
                // Check if file exists relative to main file
                let localPath = path.resolve(path.dirname(filename), importPath);
                if (fs.existsSync(localPath)) {
                    return { contents: fs.readFileSync(localPath, 'utf8') };
                }

                // Check node_modules
                let nodePath = path.resolve('node_modules', importPath);
                if (fs.existsSync(nodePath)) {
                    return { contents: fs.readFileSync(nodePath, 'utf8') };
                }

                return { error: `File not found: ${importPath}` };
            } catch (e) {
                return { error: e.message };
            }
        };

        const output = JSON.parse(solcInstance.compile(JSON.stringify(input), {import: findImports}));

        if (output.errors) {
            const response: CompilerOutput = {
                status: CompilerStatus.ERROR,
                error: output.errors.map((err: any) => err.formattedMessage.toString())
            };

            return response;
        }


        const response: CompilerOutput = {
            status: CompilerStatus.SUCCESS,
            output: []
        };

        console.log(response);


        for (const file in output.contracts) {
            const fileContract = output.contracts[file];

            console.log(fileContract);

            for (const contractName in fileContract) {
                const contract =  fileContract[contractName];

                console.log(contract);

                const data: CompileContract = {
                    file: basename(file),
                    name: contractName,
                    abi: JSON.stringify(contract.abi),
                    bin: contract.evm.bytecode.object,
                    deployBin: contract.evm.deployedBytecode.object,
                    metadata: contract.metadata
                }

                response.output?.push(data);
            }
        }

        console.log(response);


        return response;
    }
}
