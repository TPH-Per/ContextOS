import { createConnection } from 'node:net';
import { join } from 'node:path';
import { homedir } from 'node:os';
const SOCKET_PATH = process.platform === 'win32'
    ? join('\\\\.\\pipe\\', 'contextOS-daemon')
    : join(homedir(), '.contextOS', 'daemon.sock');
export class SidebarPanel {
    _extensionUri;
    _view;
    constructor(_extensionUri) {
        this._extensionUri = _extensionUri;
    }
    resolveWebviewView(webviewView, context, _token) {
        this._view = webviewView;
        webviewView.webview.options = {
            enableScripts: true,
            localResourceRoots: [this._extensionUri]
        };
        webviewView.webview.html = this._getHtmlForWebview(webviewView.webview);
        webviewView.webview.onDidReceiveMessage(async (data) => {
            switch (data.type) {
                case 'recall': {
                    const results = await this.callDaemon('recall', { query: data.content });
                    webviewView.webview.postMessage({ type: 'results', results });
                    break;
                }
                case 'refresh': {
                    // In a real app, we'd fetch the latest 10 nodes
                    // For MVP, we'll just mock it or assume the daemon has them
                    break;
                }
            }
        });
        // Auto-refresh poll
        setInterval(async () => {
            if (this._view && this._view.visible) {
                // Fetch status or latest nodes
            }
        }, 30000);
    }
    _getHtmlForWebview(webview) {
        return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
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
        </div>
    </div>
    <script>
        const vscode = acquireVsCodeApi();
        window.addEventListener('message', event => {
            const message = event.data;
            if (message.type === 'results') {
                // Render results
            }
        });
    </script>
</body>
</html>`;
    }
    async callDaemon(method, params) {
        return new Promise((resolve) => {
            const conn = createConnection(SOCKET_PATH);
            const request = JSON.stringify({
                jsonrpc: '2.0',
                method,
                params,
                id: Date.now()
            }) + '\n';
            conn.write(request);
            conn.on('data', (data) => {
                try {
                    const res = JSON.parse(data.toString());
                    resolve(res.result);
                }
                catch {
                    resolve(null);
                }
                conn.end();
            });
            conn.on('error', () => resolve(null));
        });
    }
}
//# sourceMappingURL=sidebarPanel.js.map