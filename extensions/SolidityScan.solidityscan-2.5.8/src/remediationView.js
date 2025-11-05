import vscode from "vscode";

export class RemediationWebviewProvider {
  constructor(context) {
    this._onDidChangeWebviewView = new vscode.EventEmitter();
    this.onDidChangeWebviewView = this._onDidChangeWebviewView.event;

    this.context = context;
    this.panel = undefined;

    this.remediation = "";
  }

  resolveWebviewView(webviewView) {
    this.panel = webviewView;
    if (webviewView) {
      webviewView.webview.options = {
        enableScripts: true,
        localResourceRoots: [
          vscode.Uri.joinPath(this.context.extensionUri, "media"),
        ],
      };

      this.updateWebviewContent();

      webviewView.webview.onDidReceiveMessage(
        (message) => {},
        undefined,
        this.context.subscriptions
      );
    }
  }

  refresh() {
    this._onDidChangeWebviewView.fire(undefined);
    this.updateWebviewContent();
  }

  setItem(bug) {
    this.remediation = bug || "";
    this.refresh();
  }

  getWebviewContent() {
    const remediationText =
      this.remediation ||
      "<p>Check the Analysis tab for a detailed breakdown of potential vulnerabilities categorized by risk level. Click on a risk level to view specific issues, their descriptions, and recommended fixes.</p>";

    return `
            <!DOCTYPE html>
            <html lang="en">
            <head>
                <meta charset="UTF-8">
                <meta name="viewport" content="width=device-width, initial-scale=1.0">
                <title>Vulnerability Remediation</title>
            </head>
            <body>
                <div>${remediationText}</div>
            </body>
            </html>
        `;
  }

  updateWebviewContent() {
    const content = this.getWebviewContent();
    if (this.panel) this.panel.webview.html = content;
  }
}
