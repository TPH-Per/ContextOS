import * as vscode from 'vscode';
import { join } from 'node:path';
import { homedir } from 'node:os';
import { ipcCall } from '@contextOS/shared';
import crypto from 'node:crypto';

const CONFIG_DIR = join(homedir(), '.contextOS');

export class SidebarPanel implements vscode.WebviewViewProvider {
  private _view?: vscode.WebviewView;

  constructor(private readonly _extensionUri: vscode.Uri) {}

  resolveWebviewView(
    webviewView: vscode.WebviewView,
    context: vscode.WebviewViewResolveContext,
    _token: vscode.CancellationToken
  ) {
    this._view = webviewView;

    webviewView.webview.options = {
      enableScripts: true,
      localResourceRoots: [this._extensionUri]
    };

    const nonce = this.getNonce();
    webviewView.webview.html = this._getHtmlForWebview(webviewView.webview, nonce);

    webviewView.webview.onDidReceiveMessage(async (data) => {
      switch (data.type) {
        case 'recall': {
          const results = await ipcCall<any>('daemon.recall', { query: data.content });
          webviewView.webview.postMessage({ type: 'results', results });
          break;
        }
        case 'dismiss': {
          // Handle dismiss logic if needed
          break;
        }
        case 'jumpToFile': {
          if (data.uri) {
            vscode.commands.executeCommand('vscode.open', vscode.Uri.file(data.uri));
          }
          break;
        }
      }
    });
  }

  private _getHtmlForWebview(webview: vscode.Webview, nonce: string) {
    const cspSource = webview.cspSource;
    return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta http-equiv="Content-Security-Policy"
      content="default-src 'none';
               style-src ${cspSource} 'unsafe-inline';
               script-src 'nonce-${nonce}';
               font-src ${cspSource};">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <style>
        body { font-family: var(--vscode-font-family); color: var(--vscode-foreground); background-color: var(--vscode-editor-background); padding: 10px; }
        .node-card { background: rgba(255,255,255,0.05); border-radius: 4px; padding: 10px; margin-bottom: 10px; border-left: 3px solid var(--vscode-button-background); }
        .node-header { font-size: 0.8em; opacity: 0.7; margin-bottom: 5px; }
        .node-content { font-size: 0.9em; white-space: pre-wrap; word-break: break-all; }
        .related-btn { margin-top: 8px; background: var(--vscode-button-background); color: var(--vscode-button-foreground); border: none; padding: 4px 8px; cursor: pointer; border-radius: 2px; }
        .related-btn:hover { background: var(--vscode-button-hoverBackground); }
    </style>
</head>
<body>
    <div id="recall-section"></div>
    <h3>Context Feed</h3>
    <div id="feed">
        <div class="node-card">
            <div class="node-header">vscode · Just now</div>
            <div class="node-content">Welcome to ContextOS. Open a file to start capturing context.</div>
            <button class="related-btn" data-action="related" data-content="Welcome">Related</button>
        </div>
    </div>
    <script nonce="${nonce}">
        const vscode = acquireVsCodeApi();

        document.addEventListener('click', (e) => {
          const target = e.target;
          const action = target.dataset.action;

          if (action === 'dismiss') {
            vscode.postMessage({ type: 'dismiss', nodeId: target.dataset.nodeId });
          }
          if (action === 'jumpToFile') {
            vscode.postMessage({ type: 'jumpToFile', uri: target.dataset.uri });
          }
          if (action === 'related') {
            vscode.postMessage({ type: 'recall', content: target.dataset.content });
          }
        });

        window.addEventListener('message', event => {
            const message = event.data;
            if (message.type === 'results') {
                // Render results logic
            }
        });
    </script>
</body>
</html>`;
  }

  private getNonce(): string {
    return crypto.randomBytes(16).toString('base64');
  }
}
