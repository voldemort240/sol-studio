import vscode from "vscode";
import path from "path";
import fs from "fs";
import archiver from "archiver";
import axios from "axios";
import WebSocket from "ws";
import request from "request";

import { SolidityScanTreeViewProvider } from "./vulnerabilityTreeView";
import { RemediationWebviewProvider } from "./remediationView";
import { HomeWebviewProvider } from "./homeView";
import { DescriptionWebviewProvider } from "./descriptionView";

const collection = vscode.languages.createDiagnosticCollection("solidityScan");

// Get the root directory
const extensionRoot = vscode.extensions.getExtension(
  "SolidityScan.solidityscan"
).extensionPath;

// Read the configuration file
const configPath = path.join(extensionRoot, "media", "config.json");
const configContent = fs.readFileSync(configPath, "utf-8");
const config = JSON.parse(configContent);

let globalContext;
let homeWebviewProvider;
let treeDataProvider;
// Listen for changes in the window state
vscode.window.onDidChangeWindowState(async (e) => {
  isVsCodeActive = e.focused;
  const signinStatus = await getValueFromGlobalState(
    "solidityscan:signinStatus"
  );
  if (
    isVsCodeActive &&
    (signinStatus === "signingIn" || signinStatus === "getLoggedInUser")
  ) {
    await getUser();
  }
});

const getValueFromGlobalState = (key) => {
  if (globalContext) return globalContext.globalState.get(key);
  else return null;
};

const setAccessToken = async (context, key, value) => {
  await context.secrets.store(key, value);
};

const getAccessToken = async (context, key) => {
  const secreteValue = await context.secrets.get(key);
  return secreteValue;
};

/**
 * @param {vscode.ExtensionContext} context
 */
export async function activate(context) {
  console.log('Congratulations, your extension "solidityscan" is now active!');

  globalContext = context;

  homeWebviewProvider = new HomeWebviewProvider(context, config);
  context.subscriptions.push(
    vscode.window.registerWebviewViewProvider(
      "solidityscan-home",
      homeWebviewProvider
    )
  );

  treeDataProvider = new SolidityScanTreeViewProvider();
  vscode.window.createTreeView("solidityscan-analysis", { treeDataProvider });
  vscode.window.registerTreeDataProvider(
    "solidityscan-analysis",
    treeDataProvider
  );

  vscode.window.onDidChangeActiveColorTheme(() => {
    treeDataProvider.refresh();
    homeWebviewProvider.setLogo();
  });

  context.subscriptions.push(
    vscode.commands.registerCommand("solidityscan.connect", () => {
      homeWebviewProvider.openSolidityScanLogin();
    })
  );

  const remediationWebviewProvider = new RemediationWebviewProvider(context);
  context.subscriptions.push(
    vscode.window.registerWebviewViewProvider(
      "solidityscan-remediation",
      remediationWebviewProvider
    )
  );

  const descriptionWebviewProvider = new DescriptionWebviewProvider(context);
  context.subscriptions.push(
    vscode.window.registerWebviewViewProvider(
      "solidityscan-description",
      descriptionWebviewProvider
    )
  );

  context.subscriptions.push(
    vscode.commands.registerCommand("solidityscan.vulnerability", (bug) => {
      vscode.workspace
        .openTextDocument(vscode.Uri.parse(bug.resourceUri))
        .then((document) => {
          vscode.window.showTextDocument(document).then((editor) => {
            const range = editor.document.lineAt(bug.lineNumber - 1).range;
            editor.revealRange(range, vscode.TextEditorRevealType.InCenter);
            editor.selection = new vscode.Selection(range.start, range.start);
          });
        });

      const bugDescription = formatString(
        bug.description,
        {
          ...bug.description_details,
          current_file_name: bug.resourceUri,
        },
        false
      );
      descriptionWebviewProvider.setItem(bugDescription);

      const bugRemediation = formatString(
        bug.remediation,
        {
          ...bug.description_details,
          current_file_name: bug.resourceUri,
        },
        false
      );
      remediationWebviewProvider.setItem(bugRemediation);
    })
  );

  // Check if user is already signed in
  const isUserSignedIn =
    getValueFromGlobalState("solidityscan:signinStatus") === "signedIn";
  if (isUserSignedIn) {
    vscode.commands.executeCommand(
      "solidityscan.setContextAndUpdateState",
      "solidityscan:signinStatus",
      "signedIn"
    );
    const userDetails = getValueFromGlobalState("solidityscan:profileDetails");
    homeWebviewProvider.setUser(userDetails);
    homeWebviewProvider.setViewType("signedIn");
  }

  let setContext = vscode.commands.registerCommand(
    "solidityscan.setContextAndUpdateState",
    async (key, value) => {
      try {
        vscode.commands.executeCommand("setContext", key, value);
        await globalContext.globalState.update(key, value);
        if (
          key === "solidityscan:signinStatus" &&
          value === "getLoggedInUser"
        ) {
          await getUser();
        }
      } catch (error) {
        console.error(
          "Error setting context value and updating global state:",
          error
        );
      }
    }
  );

  let signOut = vscode.commands.registerCommand(
    "solidityscan.signOut",
    async () => {
      await logoutUser();
    }
  );

  let issueFalsePositive = vscode.commands.registerCommand(
    "solidityscan.issueFalsePositive",
    async (issue) => {
      const childNodes = issue.children || [];

      if (childNodes.length > 0) {
        const apiToken = await getAccessToken(
          globalContext,
          "solidityscan.apiToken"
        );
        const status = "false_positive";
        const bug_ids = childNodes.map((child) => child.bugDetails.bug_hash);
        const bug_status_update_payload = {
          type: "update_bug",
          body: {
            bug_ids: bug_ids,
            scan_id: childNodes[0].bugDetails.scan_id,
            project_id: childNodes[0].bugDetails.project_id,
            bug_status: status,
            scan_type: "project",
          },
        };
        initializeWebSocket(apiToken, bug_status_update_payload);
        childNodes.forEach((child) => {
          removeProblem(child);
          child.updateBugStatus(status);
          treeDataProvider.refreshNode(child);
        });
        issue.updateIssueStatus(status);
        treeDataProvider.refreshNode(issue);
        vscode.window.showInformationMessage(
          `Issue successfully marked as False Positive.`
        );
      }
    }
  );

  let issueWontFix = vscode.commands.registerCommand(
    "solidityscan.issueWontFix",
    async (issue) => {
      const childNodes = issue.children || [];

      if (childNodes.length > 0) {
        const apiToken = await getAccessToken(
          globalContext,
          "solidityscan.apiToken"
        );
        const status = "wont_fix";
        const bug_ids = childNodes.map((child) => child.bugDetails.bug_hash);
        const bug_status_update_payload = {
          type: "update_bug",
          body: {
            bug_ids: bug_ids,
            scan_id: childNodes[0].bugDetails.scan_id,
            project_id: childNodes[0].bugDetails.project_id,
            bug_status: status,
            comment: "",
            scan_type: "project",
          },
        };
        initializeWebSocket(apiToken, bug_status_update_payload);
        childNodes.forEach((child) => {
          removeProblem(child);
          child.updateBugStatus(status);
          treeDataProvider.refreshNode(child);
        });
        issue.updateIssueStatus(status);
        treeDataProvider.refreshNode(issue);
        vscode.window.showInformationMessage(
          `Issue successfully marked as Won't Fix.`
        );
      }
    }
  );

  let bugFalsePositive = vscode.commands.registerCommand(
    "solidityscan.bugFalsePositive",
    async (bug) => {
      if (bug.bugDetails) {
        const apiToken = await getAccessToken(
          globalContext,
          "solidityscan.apiToken"
        );
        const status = "false_positive";
        const bug_status_update_payload = {
          type: "update_bug",
          body: {
            bug_ids: [bug.bugDetails.bug_hash],
            scan_id: bug.bugDetails.scan_id,
            project_id: bug.bugDetails.project_id,
            bug_status: status,
            scan_type: "project",
          },
        };
        initializeWebSocket(apiToken, bug_status_update_payload);
        removeProblem(bug);
        bug.updateBugStatus(status);
        treeDataProvider.refreshNode(bug);
        vscode.window.showInformationMessage(
          `Bug successfully marked as False Positive`
        );
      }
    }
  );

  let bugWontFix = vscode.commands.registerCommand(
    "solidityscan.bugWontFix",
    async (bug) => {
      if (bug.bugDetails) {
        const apiToken = await getAccessToken(
          globalContext,
          "solidityscan.apiToken"
        );
        const status = "wont_fix";
        const bug_status_update_payload = {
          type: "update_bug",
          body: {
            bug_ids: [bug.bugDetails.bug_hash],
            scan_id: bug.bugDetails.scan_id,
            project_id: bug.bugDetails.project_id,
            bug_status: status,
            comment: "",
            scan_type: "project",
          },
        };
        initializeWebSocket(apiToken, bug_status_update_payload);
        removeProblem(bug);
        bug.updateBugStatus(status);
        treeDataProvider.refreshNode(bug);
        vscode.window.showInformationMessage(
          `Bug successfully marked as Won't Fix`
        );
      }
    }
  );

  let revertIssueStatus = vscode.commands.registerCommand(
    "solidityscan.revertIssueStatus",
    async (issue) => {
      const childNodes = issue.children || [];

      if (childNodes.length > 0) {
        const apiToken = await getAccessToken(
          globalContext,
          "solidityscan.apiToken"
        );
        const status = "pending_fix";
        const bug_ids = childNodes.map((child) => child.bugDetails.bug_hash);
        const bug_status_update_payload = {
          type: "update_bug",
          body: {
            bug_ids: bug_ids,
            scan_id: childNodes[0].bugDetails.scan_id,
            project_id: childNodes[0].bugDetails.project_id,
            bug_status: status,
            scan_type: "project",
          },
        };
        initializeWebSocket(apiToken, bug_status_update_payload);
        childNodes.forEach((child) => {
          addProblem(child);
          child.revertBugStatus();
          treeDataProvider.refreshNode(child);
        });
        issue.revertIssueStatus();
        treeDataProvider.refreshNode(issue);
        vscode.window.showInformationMessage(
          `Issue status successfully updated`
        );
      }
    }
  );

  let revertStatus = vscode.commands.registerCommand(
    "solidityscan.revertStatus",
    async (bug) => {
      if (bug.bugDetails) {
        const apiToken = await getAccessToken(
          globalContext,
          "solidityscan.apiToken"
        );
        const bug_status_update_payload = {
          type: "update_bug",
          body: {
            bug_ids: [bug.bugDetails.bug_hash],
            scan_id: bug.bugDetails.scan_id,
            project_id: bug.bugDetails.project_id,
            bug_status: "pending_fix",
            scan_type: "project",
          },
        };
        initializeWebSocket(apiToken, bug_status_update_payload);
        addProblem(bug);
        bug.revertBugStatus();
        treeDataProvider.refreshNode(bug);
        vscode.window.showInformationMessage(
          `Bug status successfully uppdated`
        );
      }
    }
  );

  let clearResults = vscode.commands.registerCommand(
    "solidityscan.deleteResults",
    function () {
      collection.clear();
      treeDataProvider.setIssues([]);
      treeDataProvider.setScanSummary(null);
      descriptionWebviewProvider.setItem("");
      remediationWebviewProvider.setItem("");
      homeWebviewProvider.setScanStatus("initial");
    }
  );

  let quickScan = vscode.commands.registerCommand(
    "solidityscan.runQuickScan",
    async function () {
      // Get user api token
      const apiToken = await getAccessToken(context, "solidityscan.apiToken");

      collection.clear();
      homeWebviewProvider.setScanStatus("loading");
      if (vscode.window.activeTextEditor) {
        treeDataProvider.setApiToken(apiToken);
        treeDataProvider.setIssues([]);
        treeDataProvider.setScanSummary(null);
        remediationWebviewProvider.setItem("");
        descriptionWebviewProvider.setItem("");
        scanSingleFile(
          vscode.window.activeTextEditor.document,
          collection,
          apiToken,
          treeDataProvider
        );
      }
    }
  );

  let workspaceScan = vscode.commands.registerCommand(
    "solidityscan.runWorkspaceScan",
    async (options) => {
      console.log(options);
      // Get user api token
      const apiToken = await getAccessToken(context, "solidityscan.apiToken");

      collection.clear();
      homeWebviewProvider.setScanStatus("loading");
      const workspaceFolders = vscode.workspace.workspaceFolders;

      if (!workspaceFolders || workspaceFolders.length === 0) {
        vscode.window.showErrorMessage("No workspace folders are open.");
      } else {
        treeDataProvider.setApiToken(apiToken);
        treeDataProvider.setIssues([]);
        treeDataProvider.setScanSummary(null);
        remediationWebviewProvider.setItem("");
        descriptionWebviewProvider.setItem("");
        scanWorkspace(
          workspaceFolders,
          collection,
          apiToken,
          treeDataProvider,
          options
        );
      }
    }
  );

  context.subscriptions.push(setContext);
  context.subscriptions.push(signOut);
  context.subscriptions.push(clearResults);
  context.subscriptions.push(issueFalsePositive);
  context.subscriptions.push(issueWontFix);
  context.subscriptions.push(bugFalsePositive);
  context.subscriptions.push(bugWontFix);
  context.subscriptions.push(revertIssueStatus);
  context.subscriptions.push(revertStatus);
  context.subscriptions.push(quickScan);
  context.subscriptions.push(workspaceScan);
}

const addProblem = (bug) => {
  const documentUri = vscode.window.activeTextEditor.document.uri;
  const existingDiagnostics = collection.get(documentUri) || [];
  const diagnostics = [...existingDiagnostics];

  const problem = {
    code: "",
    message: `${
      bug.bugDetails.issue_details.issue_name
    } (SEVERITY - ${bug.bugDetails.issue_details.issue_severity.toUpperCase()})`,
    range: new vscode.Range(
      new vscode.Position(
        Math.max(bug.bugDetails.findings[0].line_nos_start[0] - 1, 0),
        0
      ),
      new vscode.Position(bug.bugDetails.findings[0].line_nos_end[0], 0)
    ),
    severity: issueSeverity[bug.bugDetails.issue_details.issue_severity],
    source: "",
    relatedInformation: [
      new vscode.DiagnosticRelatedInformation(
        new vscode.Location(
          documentUri,
          new vscode.Range(
            new vscode.Position(
              Math.max(bug.bugDetails.findings[0].line_nos_start[0] - 1, 0),
              0
            ),
            new vscode.Position(bug.bugDetails.findings[0].line_nos_end[0], 0)
          )
        ),
        formatString(bug.bugDetails.issue_details.issue_description, {
          ...bug.bugDetails.description_details,
          current_file_name: bug.bugDetails.findings[0].file_path,
        })
      ),
    ],
  };
  diagnostics.push(problem);
  collection.set(documentUri, diagnostics);
};

const removeProblem = (bug) => {
  const documentUri = vscode.window.activeTextEditor.document.uri;
  const diagnostics = collection.get(documentUri) || [];
  const updatedDiagnostics = diagnostics.filter(
    (diag) =>
      diag.message !==
      `${
        bug.bugDetails.issue_details.issue_name
      } (SEVERITY - ${bug.bugDetails.issue_details.issue_severity.toUpperCase()})`
  );

  collection.set(documentUri, updatedDiagnostics);
};

const getApi = async () => {
  const apiToken = await getAccessToken(globalContext, "solidityscan.apiToken");
  const apiConfig = {
    baseURL: config.apiPath,
    headers: {
      "Content-Type": "application/json",
    },
  }

  if(apiToken){
    apiConfig.headers["Authorization"] = `Bearer ${apiToken}`;
  }

  if(config.CFAccessClientSecret && config.CFAccessClientId){
    apiConfig.headers["CF-Access-Client-Secret"] = config.CFAccessClientSecret;
    apiConfig.headers["CF-Access-Client-Id"] = config.CFAccessClientId;
  }

  return axios.create(apiConfig);
};

const getUser = async () => {
  const context = globalContext;
  try {
    const apiUrl = `api-get-plugin-user-details/`;
    const payload = {
      provider: "vscode",
      machine_id: vscode.env.machineId,
      signin_jwt: await getAccessToken(context, "solidityscan.signin_jwt"),
    };
    const API = await getApi();
    const response = await API.post(apiUrl, payload);
    if (response.status === 200 && response.data) {
      if (response.data.status && response.data.status === "pending") {
        console.log("Waiting for user to signin...");
      } else {
        vscode.commands.executeCommand(
          "solidityscan.setContextAndUpdateState",
          "solidityscan:signinStatus",
          "signedIn"
        );
        homeWebviewProvider.setUser(response.data);
        homeWebviewProvider.setViewType("signedIn");
        context.globalState.update(
          "solidityscan:profileDetails",
          response.data
        );
      }
    } else {
      vscode.window.showErrorMessage(
        `Error: ${response.data.detail || response.data.message}`
      );
      vscode.commands.executeCommand(
        "solidityscan.setContextAndUpdateState",
        "solidityscan:signinStatus",
        "signinFailed"
      );
      homeWebviewProvider.setViewType("initial");
      return null;
    }
  } catch (error) {
    if (axios.isAxiosError(error) && error.response) {
      vscode.window.showErrorMessage(
        `Error: ${
          error.response.data.detail ||
          error.response.data.message ||
          error.response.data.result
        }`
      );
    } else {
      vscode.window.showErrorMessage(`Error: ${error.message}`);
    }
    vscode.commands.executeCommand(
      "solidityscan.setContextAndUpdateState",
      "solidityscan:signinStatus",
      "signinFailed"
    );
    homeWebviewProvider.setViewType("initial");
  }
};

const logoutUser = async () => {
  const context = globalContext;
  try {
    homeWebviewProvider.setViewType("initial");
    homeWebviewProvider.setScanStatus("initial");
    vscode.commands.executeCommand(
      "solidityscan.setContextAndUpdateState",
      "solidityscan:signinStatus",
      "signedOut"
    );
    vscode.commands.executeCommand("solidityscan.deleteResults");
    globalContext.secrets.delete("solidityscan.apiToken");

    const apiUrl = `api-plugin-logout/`;
    const payload = {
      provider: "vscode",
      machine_id: vscode.env.machineId,
      signin_jwt: await getAccessToken(context, "solidityscan.signin_jwt"),
    };
    const API = await getApi();
    const response = await API.post(apiUrl, payload);
    if (response.status === 200 && response.data) {
      console.log("Logged out from SolidityScan!");
    } else {
      vscode.window.showErrorMessage(
        `Error: ${response.data.detail || response.data.message}`
      );
      homeWebviewProvider.setViewType("initial");
      return null;
    }
  } catch (error) {
    if (axios.isAxiosError(error) && error.response) {
      vscode.window.showErrorMessage(
        `Error: ${
          error.response.data.detail ||
          error.response.data.message ||
          error.response.data.result
        }`
      );
    } else {
      vscode.window.showErrorMessage(`Error: ${error.message}`);
    }
    homeWebviewProvider.setViewType("initial");
  }
};

const addFolderToZip = (zip, folderPath, baseFolder) => {
  const files = fs.readdirSync(folderPath);
  for (const file of files) {
    const filePath = path.join(folderPath, file);
    const relativePath = path.relative(baseFolder, filePath);

    if (fs.statSync(filePath).isDirectory()) {
      if (!["node_modules", "lib", "test"].includes(file)) {
        // Recursively add subfolders
        addFolderToZip(zip, filePath, baseFolder);
      }
    } else {
      // Add only .sol files
      if (path.extname(filePath) === ".sol") {
        zip.file(filePath, { name: relativePath });
      }
    }
  }
};

const addSelectedFilesToZip = (zip, selectedFiles, baseFolder) => {
  for (const filePath of selectedFiles) {
    // Determine the correct relative path
    const relativePath = path.relative(baseFolder, filePath);

    if (fs.statSync(filePath).isDirectory()) {
      // If it's a directory, walk through its contents
      const walkDirectory = (dirPath) => {
        const directoryFiles = fs.readdirSync(dirPath);
        directoryFiles.forEach((file) => {
          const fullSubPath = path.join(dirPath, file);
          const subRelativePath = path.relative(baseFolder, fullSubPath);

          if (fs.statSync(fullSubPath).isDirectory()) {
            // Recursively walk subdirectories
            if (
              !["node_modules", "test"].includes(path.basename(fullSubPath))
            ) {
              walkDirectory(fullSubPath);
            }
          } else {
            // Only add .sol files
            if (
              path.extname(fullSubPath) === ".sol" &&
              !subRelativePath.includes("node_modules") &&
              !subRelativePath.includes("test")
            ) {
              zip.file(fullSubPath, { name: subRelativePath });
            }
          }
        });
      };

      walkDirectory(filePath);
    } else {
      // For individual files, preserve the full relative path
      if (path.extname(filePath) === ".sol") {
        zip.file(filePath, { name: relativePath });
      }
    }
  }
};

const createZipArchive = async (selectedFiles, workspaceFolders) => {
  const zip = archiver("zip");

  // Determine base folder and files to zip
  const baseFolder = workspaceFolders[0].uri.fsPath;

  const workspaceName = `${workspaceFolders[0].name}_${Date.now()}.zip`;
  const zipStream = fs.createWriteStream(path.join(__dirname, workspaceName));

  return new Promise((resolve, reject) => {
    zipStream.on("close", () => {
      const zipBuffer = fs.readFileSync(path.join(__dirname, workspaceName));
      fs.unlinkSync(path.join(__dirname, workspaceName));
      resolve(zipBuffer);
    });

    zip.on("error", (error) => {
      reject(error);
    });

    zip.pipe(zipStream);

    if (selectedFiles && selectedFiles.length) {
      addSelectedFilesToZip(zip, selectedFiles, baseFolder);
    } else {
      for (const folder of workspaceFolders) {
        const folderPath = folder.uri.fsPath;
        addFolderToZip(zip, folderPath, folderPath);
      }
    }

    zip.finalize();
  });
};

const getScanResult = async (
  document,
  collection,
  treeDataProvider,
  apiToken,
  statusBarItem,
  type,
  selectedFiles
) => {
  try {
    let fileName = "";
    let fileData;

    if (type === "zip") {
      // Create zip from selected files or workspace
      fileData = await createZipArchive(selectedFiles, document);

      // Determine filename
      if (selectedFiles && selectedFiles.length > 0) {
        fileName = `${document[0].name}_${selectedFiles.length}`;
      } else if (document && document.length > 0) {
        fileName = document[0].name;
      } else {
        fileName = path.basename(document.fileName);
      }
    } else {
      fileData = document.getText();
      fileName = path.basename(document.fileName);
    }

    const apiUrl = `private/api-get-presigned-url/?file_name=${
      type === "zip" ? fileName + ".zip" : fileName
    }`;

    const API = await getApi();
    const response = await API.get(apiUrl);

    if (response.status === 200 && response.data && response.data.result) {
      const uploadUrl = response.data.result.url;
      const uploadSuccessful = await uploadToS3(
        type,
        fileData,
        uploadUrl,
        statusBarItem
      );

      if (uploadSuccessful) {
        await startScan(
          fileName,
          uploadUrl,
          apiToken,
          document,
          collection,
          treeDataProvider,
          statusBarItem,
          type
        );
      } else {
        homeWebviewProvider.setScanStatus("initial");
        vscode.window.showErrorMessage(`Error: Failed to Initialize scan`);
        statusBarItem.text = `$(x) Scan Failed`;
        setTimeout(() => {
          statusBarItem.hide();
        }, 5000);
      }
    } else {
      homeWebviewProvider.setScanStatus("initial");
      vscode.window.showErrorMessage(
        `Error: ${response.data.detail || response.data.message}`
      );
      statusBarItem.text = `$(x) Scan Failed`;
      setTimeout(() => {
        statusBarItem.hide();
      }, 5000);
      return null;
    }
  } catch (error) {
    // Error handling remains the same

    if (axios.isAxiosError(error) && error.response) {
      const isAuthError = error.response && error.response.status === 401;
      const isNetworkError = error.code === 'ERR_NETWORK' || !error.response;
      if (isAuthError || isNetworkError) {
        vscode.window.showErrorMessage(
          `Error: Authentication failed. Please login again to initiate a scan.`
        );
        await logoutUser();
      } else {
        vscode.window.showErrorMessage(
          `Error: ${
            error.response.data.detail ||
            error.response.data.message ||
            error.response.data.result
          }`
        );
      }
    } else {
      vscode.window.showErrorMessage(`Error: ${error.message}`);
    }
    homeWebviewProvider.setScanStatus("initial");
    statusBarItem.text = `$(x) Scan Failed`;
    setTimeout(() => {
      statusBarItem.hide();
    }, 15000);
  }
};

/**
 *
 * @param {string} type
 * @param {string} fileData
 * @param {string} uploadUrl
 * @param {vscode.StatusBarItem} statusBarItem
 * @returns This will return true if upload to s3 is successful else false
 */
const uploadToS3 = async (type, fileData, uploadUrl, statusBarItem) => {
  try {
    const response = await axios.put(uploadUrl, fileData, {
      headers: {
        "Content-Type":
          type === "zip" ? "application/zip" : "application/octet-stream",
      },
    });
    if (response.status === 200) {
      statusBarItem.text = `$(sync~spin) Scan in progress`;
      return true;
    } else {
      homeWebviewProvider.setScanStatus("initial");
      vscode.window.showErrorMessage(`Error: ${response.statusText}`);
      statusBarItem.text = `$(x) Scan Failed`;
      setTimeout(() => {
        statusBarItem.hide();
      }, 15000);
      return false;
    }
  } catch (error) {
    vscode.window.showErrorMessage(`Error: ${error.message}`);
    homeWebviewProvider.setScanStatus("initial");
    statusBarItem.text = `$(x) Scan Failed`;
    setTimeout(() => {
      statusBarItem.hide();
    }, 15000);
    return false;
  }
};

const initializeWebSocket = (
  apiToken,
  payload,
  document,
  collection,
  treeDataProvider,
  statusBarItem,
  type
) => {
  const wsUrl = `${config.wsUrl}`;
  const ws = new WebSocket(wsUrl);

  ws.on("open", () => {
    if (apiToken) {
      emitMessages(ws, {
        type: "auth_token_register",
        body: {
          auth_token: apiToken,
        },
      });
    } else {
      emitMessages(ws, payload);
    }
  });

  ws.on("message", (data) => {
    const receivedMessage = JSON.parse(data);
    if (receivedMessage.type === "auth_token_register") {
      emitMessages(ws, payload);
    }
    if (receivedMessage.type === "error") {
      if (receivedMessage.payload && receivedMessage.payload.payload) {
        const error_message = receivedMessage.payload.payload.error_message
          ? receivedMessage.payload.payload.error_message.message
          : receivedMessage.payload.payload.scan_status_err_message;
        vscode.window.showErrorMessage("Error: " + error_message);
      }
      if (statusBarItem) {
        statusBarItem.text = `$(x) Scan Failed`;
        setTimeout(() => {
          statusBarItem.hide();
        }, 15000);
      }
      ws.close();
    } else if (receivedMessage.type === "scan_status") {
      if (receivedMessage.payload.scan_status === "scan_done") {
        request.get(
          receivedMessage.payload.scan_details.link,
          (error, response, body) => {
            if (error) {
              homeWebviewProvider.setScanStatus("initial");
              vscode.window.showErrorMessage(`Error: ${error.message}`);
            } else if (response.statusCode !== 200) {
              homeWebviewProvider.setScanStatus("initial");
              vscode.window.showErrorMessage(
                `Error fetching file content. Status code: ${response.statusCode}`
              );
            } else {
              const scan_result = JSON.parse(body);
              if (type === "zip") {
                showWorkspaceScanResult(
                  document,
                  collection,
                  treeDataProvider,
                  statusBarItem,
                  apiToken,
                  scan_result.scan_report
                );
              } else {
                showFileScanResult(
                  document,
                  collection,
                  treeDataProvider,
                  statusBarItem,
                  apiToken,
                  scan_result.scan_report
                );
              }
            }
            ws.close();
          }
        );
      } else if (
        ["scan_failed", "download_failed"].includes(
          receivedMessage.payload.scan_status
        )
      ) {
        vscode.window.showErrorMessage(
          `Error: ${receivedMessage.payload.scan_status_err_message}`
        );
        statusBarItem.text = `$(x) Scan Failed`;
        homeWebviewProvider.setScanStatus("initial");
        setTimeout(() => {
          statusBarItem.hide();
        }, 15000);
        ws.close();
      }
    }
  });

  ws.on("error", (error) => {
    homeWebviewProvider.setScanStatus("initial");
    vscode.window.showErrorMessage("Error: " + error.message);
    if (statusBarItem) {
      statusBarItem.text = `$(x) Scan Failed`;
      setTimeout(() => {
        statusBarItem.hide();
      }, 15000);
    }
  });

  ws.on("close", () => {
    console.log("WebSocket connection closed");
    homeWebviewProvider.setScanStatus("initial");
    statusBarItem.hide();
  });
};

const emitMessages = (ws, payload) => {
  ws.send(
    JSON.stringify({
      action: "message",
      payload: payload,
    })
  );
};

/**
 *
 * @param {string} fileName
 * @param {string} fileUrl
 * @param {string} apiToken
 * @returns This will return scan_report if successful else null
 */
const startScan = async (
  fileName,
  fileUrl,
  apiToken,
  document,
  collection,
  treeDataProvider,
  statusBarItem,
  type
) => {
  try {
    const request_payload = {
      type: "private_project_scan_initiate",
      body: {
        file_urls: [fileUrl],
        project_name: fileName,
        project_visibility: "public",
        project_type: "new",
      },
    };

    initializeWebSocket(
      apiToken,
      request_payload,
      document,
      collection,
      treeDataProvider,
      statusBarItem,
      type
    );
  } catch (error) {
    if (axios.isAxiosError(error) && error.response) {
      vscode.window.showErrorMessage(
        `Error: ${error.response.data.detail || error.response.data.message}`
      );
    } else {
      vscode.window.showErrorMessage(`Error: ${error.message}`);
    }
    homeWebviewProvider.setScanStatus("initial");
    return null;
  }
};

/**
 *
 * @param {string} template
 * @param {any} options
 * @returns  This will replace all placeholders with corresponding values and return a formatted string
 */
const formatString = (template, options, parseHtml = true) => {
  if (template) {
    for (const keys in options) {
      template = template.replaceAll("${" + keys + "}", options[keys]);
    }
    return parseHtml
      ? template
          .replace(/<\/?p>/g, "")
          .replace(/<\/?code>/g, "`")
          .replace(/<\/?br>/g, "\n")
          .trim()
      : template;
  }
  return "";
};

const issueSeverity = {
  critical: vscode.DiagnosticSeverity.Error,
  high: vscode.DiagnosticSeverity.Error,
  medium: vscode.DiagnosticSeverity.Warning,
  low: vscode.DiagnosticSeverity.Warning,
  informational: vscode.DiagnosticSeverity.Information,
  gas: vscode.DiagnosticSeverity.Information,
};

const showFileScanResult = (
  document,
  collection,
  treeDataProvider,
  statusBarItem,
  apiToken,
  scanReport
) => {
  const issues = [];
  if (scanReport) {
    homeWebviewProvider.setScanStatus("initial");
    statusBarItem.text = `$(check) Scan completed successfully`;
    const problems = [];
    if (
      scanReport.multi_file_scan_details &&
      scanReport.multi_file_scan_details.length
    ) {
      scanReport.multi_file_scan_details.forEach((issue) => {
        let bugs = [];
        if (issue.metric_wise_aggregated_findings) {
          issue.metric_wise_aggregated_findings.forEach((bug) => {
            const problem = {
              code: "",
              message: `${
                issue.template_details.issue_name
              } (SEVERITY - ${issue.template_details.issue_severity.toUpperCase()})`,
              range: new vscode.Range(
                new vscode.Position(
                  Math.max(bug.findings[0].line_nos_start[0] - 1, 0),
                  0
                ),
                new vscode.Position(bug.findings[0].line_nos_end[0], 0)
              ),
              severity: issueSeverity[issue.template_details.issue_severity],
              source: "",
              relatedInformation: [
                new vscode.DiagnosticRelatedInformation(
                  new vscode.Location(
                    document.uri,
                    new vscode.Range(
                      new vscode.Position(
                        Math.max(bug.findings[0].line_nos_start[0] - 1, 0),
                        0
                      ),
                      new vscode.Position(bug.findings[0].line_nos_end[0], 0)
                    )
                  ),
                  formatString(issue.template_details.issue_description, {
                    ...bug.description_details,
                    current_file_name: bug.findings[0].file_path,
                  })
                ),
              ],
            };
            problems.push(problem);
            bugs.push({
              scan_id: scanReport.scan_id,
              project_id: scanReport.project_id,
              issue_details: issue.template_details,
              bug_hash: bug.bug_hash,
              bug_id: bug.bug_id,
              findings: bug.findings,
              file_path: document.uri,
              description_details: bug.description_details,
            });
          });
        }
        issues.push({
          label: issue.template_details.issue_name,
          severity: issue.template_details.issue_severity,
          remediation: issue.template_details.issue_remediation,
          description: issue.template_details.issue_description,
          bugs: bugs,
        });
      });
      const message = `Scan successful! ${problems.length} issues found. To view detailed results and generate a report navigate to solidityscan.com.`;
      const actionTitle = "Open SolidityScan";
      const navLink = `${config.navLink}/projects/${scanReport.project_id}/${scanReport.scan_id}`;
      vscode.window
        .showInformationMessage(message, actionTitle)
        .then((selection) => {
          if (selection === actionTitle) {
            vscode.env.openExternal(vscode.Uri.parse(navLink));
          }
        });
      collection.set(document.uri, problems);
      treeDataProvider.setIssues(issues);
      treeDataProvider.setScanSummary(scanReport.multi_file_scan_summary);
    } else {
      const message = `Scan successful! No issues found. To view detailed results and generate a report navigate to solidityscan.com.`;
      const actionTitle = "Open SolidityScan";
      const navLink = apiToken
        ? `${config.navLink}/projects/${scanReport.project_id}/${scanReport.scan_id}`
        : config.navLink;
      vscode.window
        .showInformationMessage(message, actionTitle)
        .then((selection) => {
          if (selection === actionTitle) {
            vscode.env.openExternal(vscode.Uri.parse(navLink));
          }
        });
    }
    setTimeout(() => {
      statusBarItem.hide();
    }, 15000);
  } else {
    homeWebviewProvider.setScanStatus("initial");
    statusBarItem.text = `$(x) Scan Failed`;
    setTimeout(() => {
      statusBarItem.hide();
    }, 15000);
  }
};

const showWorkspaceScanResult = (
  workspace,
  collection,
  treeDataProvider,
  statusBarItem,
  apiToken,
  scanReport
) => {
  if (scanReport) {
    homeWebviewProvider.setScanStatus("initial");
    statusBarItem.text = `$(check) Scan completed successfully`;
    let problems = {};
    let totalIssues = 0;
    const issues = [];
    try {
      if (
        scanReport.multi_file_scan_details &&
        scanReport.multi_file_scan_details.length
      ) {
        scanReport.multi_file_scan_details.forEach((issue) => {
          let bugs = [];
          if (issue.metric_wise_aggregated_findings) {
            issue.metric_wise_aggregated_findings.forEach((bug) => {
              // get relative file path
              let filePath = bug.findings[0].file_path.split("/");
              filePath.shift();
              filePath.shift();
              const folderPath = workspace[0].uri.fsPath;
              filePath = path.join(folderPath, filePath.join("/"));

              const problem = {
                code: "",
                message: `${
                  issue.template_details.issue_name
                } (SEVERITY - ${issue.template_details.issue_severity.toUpperCase()})`,
                range: new vscode.Range(
                  new vscode.Position(
                    Math.max(bug.findings[0].line_nos_start[0] - 1, 0),
                    0
                  ),
                  new vscode.Position(bug.findings[0].line_nos_end[0], 0)
                ),
                severity: issueSeverity[issue.template_details.issue_severity],
                source: "",
                relatedInformation: [
                  new vscode.DiagnosticRelatedInformation(
                    new vscode.Location(
                      vscode.Uri.file(filePath),
                      new vscode.Range(
                        new vscode.Position(
                          Math.max(bug.findings[0].line_nos_start[0] - 1, 0),
                          0
                        ),
                        new vscode.Position(bug.findings[0].line_nos_end[0], 0)
                      )
                    ),
                    formatString(issue.template_details.issue_description, {
                      ...bug.description_details,
                      current_file_name: bug.findings[0].file_path,
                    })
                  ),
                ],
              };
              problems[filePath] = problems[filePath]
                ? [...problems[filePath], problem]
                : [problem];
              totalIssues += 1;

              bugs.push({
                scan_id: scanReport.scan_id,
                project_id: scanReport.project_id,
                issue_details: issue.template_details,
                bug_hash: bug.bug_hash,
                bug_id: bug.bug_id,
                findings: bug.findings,
                file_path: vscode.Uri.file(filePath),
                description_details: bug.description_details,
              });
            });
          }
          issues.push({
            label: issue.template_details.issue_name,
            severity: issue.template_details.issue_severity,
            remediation: issue.template_details.issue_remediation,
            description: issue.template_details.issue_description,
            bugs: bugs,
          });
        });
        treeDataProvider.setIssues(issues);
        treeDataProvider.setScanSummary(scanReport.multi_file_scan_summary);

        Object.entries(problems).forEach(([key, value]) => {
          collection.set(vscode.Uri.file(key), value);
        });
        const message = `Scan successful! ${totalIssues} issues found. To view detailed results and generate a report navigate to solidityscan.com.`;
        const actionTitle = "Open SolidityScan";
        const navLink = apiToken
          ? `${config.navLink}/projects/${scanReport.project_id}/${scanReport.scan_id}`
          : config.navLink;
        vscode.window
          .showInformationMessage(message, actionTitle)
          .then((selection) => {
            if (selection === actionTitle) {
              vscode.env.openExternal(vscode.Uri.parse(navLink));
            }
          });
      } else {
        const message = `Scan successful! No issues found. To view detailed results and generate a report navigate to solidityscan.com.`;
        const actionTitle = "Open SolidityScan";
        const navLink = `${config.navLink}/projects/${scanReport.project_id}/${scanReport.scan_id}`;
        vscode.window
          .showInformationMessage(message, actionTitle)
          .then((selection) => {
            if (selection === actionTitle) {
              vscode.env.openExternal(vscode.Uri.parse(navLink));
            }
          });
      }
    } catch (error) {
      console.log(error);
    }
    setTimeout(() => {
      statusBarItem.hide();
    }, 15000);
  } else {
    statusBarItem.text = `$(x) Scan Failed`;
    setTimeout(() => {
      statusBarItem.hide();
    }, 15000);
  }
};

async function scanSingleFile(
  document,
  collection,
  apiToken,
  treeDataProvider
) {
  if (document) {
    let statusBarItem = vscode.window.createStatusBarItem(
      vscode.StatusBarAlignment.Left
    );
    statusBarItem.text = `$(sync~spin) Initializing Scan`;
    statusBarItem.show();
    await getScanResult(
      document,
      collection,
      treeDataProvider,
      apiToken,
      statusBarItem,
      "single"
    );
  } else {
    collection.clear();
    homeWebviewProvider.setScanStatus("initial");
  }
}

async function scanWorkspace(
  workspace,
  collection,
  apiToken,
  treeDataProvider,
  selectedFiles
) {
  if (workspace) {
    let statusBarItem = vscode.window.createStatusBarItem(
      vscode.StatusBarAlignment.Left
    );
    statusBarItem.text = `$(sync~spin) Initializing Scan`;
    statusBarItem.show();
    if (selectedFiles && selectedFiles.length) {
      vscode.window.showInformationMessage(`Scanning selected files.`);
    } else {
      vscode.window.showInformationMessage(`Scanning entire workspace.`);
    }
    await getScanResult(
      workspace,
      collection,
      treeDataProvider,
      apiToken,
      statusBarItem,
      "zip",
      selectedFiles
    );
  } else {
    collection.clear();
    homeWebviewProvider.setScanStatus("initial");
  }
}

// This method is called when your extension is deactivated
export function deactivate() {}
