import * as vscode from "vscode";
import { getStatus, runStage } from "./api";

export class SidebarProvider implements vscode.WebviewViewProvider {
  public static readonly viewType = "autodevAgentsSidebar";

  private view?: vscode.WebviewView;

  constructor(private readonly extensionUri: vscode.Uri) {
    this.extensionUri = extensionUri;
  }

  public resolveWebviewView(webviewView: vscode.WebviewView): void {
    this.view = webviewView;
    webviewView.webview.options = {
      enableScripts: true,
      localResourceRoots: [this.extensionUri]
    };

    webviewView.webview.html = this.getHtml(webviewView.webview);

    webviewView.webview.onDidReceiveMessage(async (message) => {
      try {
        const issueId = Number(message.issueId);
        if (!issueId || Number.isNaN(issueId)) {
          this.postMessage({ type: "error", text: "Enter a valid issue ID." });
          return;
        }

        if (message.command === "refresh") {
          const status = await getStatus(issueId);
          this.postMessage({ type: "status", status });
          return;
        }

        await runStage(issueId, message.command);
        const status = await getStatus(issueId);
        this.postMessage({ type: "status", status });
      } catch (error) {
        const text = (error as Error).message || "Unknown error";
        this.postMessage({ type: "error", text });
      }
    });
  }

  private postMessage(message: unknown): void {
    this.view?.webview.postMessage(message);
  }

  private getHtml(webview: vscode.Webview): string {
    const nonce = String(Date.now());

    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'nonce-${nonce}';">
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>AutoDev Agents</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; padding: 10px; color: #d4d4d4; }
    .panel { border: 1px solid #444; border-radius: 8px; padding: 10px; }
    input { width: 100%; box-sizing: border-box; margin-bottom: 8px; padding: 6px; background: #1e1e1e; color: #d4d4d4; border: 1px solid #555; }
    button { width: 100%; margin: 4px 0; padding: 7px; border: none; border-radius: 6px; background: #2e7d32; color: #fff; cursor: pointer; }
    button.secondary { background: #1565c0; }
    button.warn { background: #8d6e63; }
    .status { margin-top: 10px; font-size: 12px; white-space: pre-wrap; }
    h3 { margin: 0 0 8px; font-size: 14px; }
  </style>
</head>
<body>
  <div class="panel">
    <h3>AutoDev Agents</h3>
    <input id="issueId" type="number" placeholder="Current issue ID" />
    <button onclick="send('plan')">Plan</button>
    <button onclick="send('code')">Generate Code</button>
    <button onclick="send('test')">Run Tests</button>
    <button onclick="send('security')" class="warn">Security Scan</button>
    <button onclick="send('deploy')">Deploy</button>
    <button onclick="send('refresh')" class="secondary">Refresh Status</button>
    <div id="status" class="status">No status loaded.</div>
  </div>

  <script nonce="${nonce}">
    const vscode = acquireVsCodeApi();
    const statusEl = document.getElementById('status');

    function send(command) {
      const issueId = document.getElementById('issueId').value;
      vscode.postMessage({ command, issueId });
      statusEl.textContent = 'Running: ' + command + '...';
    }

    window.addEventListener('message', (event) => {
      const data = event.data;
      if (data.type === 'error') {
        statusEl.textContent = 'Error: ' + data.text;
        return;
      }

      if (data.type === 'status') {
        const s = data.status;
        statusEl.textContent =
          'Issue: ' + s.issueId + '\n' +
          'Stage: ' + s.stage + '\n' +
          'Risk Score: ' + s.riskScore + '\n' +
          'Pipeline: ' + s.pipelineStatus + '\n' +
          'Retries: ' + s.retries + '\n' +
          'MR: ' + (s.mergeRequestUrl || '-') + '\n' +
          'Updated: ' + s.updatedAt;
      }
    });
  </script>
</body>
</html>`;
  }
}
