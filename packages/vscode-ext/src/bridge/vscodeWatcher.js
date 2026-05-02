import * as vscode from 'vscode';
import { join } from 'node:path';
import { homedir } from 'node:os';
import { createConnection } from 'node:net';
const SOCKET_PATH = process.platform === 'win32'
    ? join('\\\\.\\pipe\\', 'contextOS-daemon')
    : join(homedir(), '.contextOS', 'daemon.sock');
export class VSCodeWatcher {
    lastSaveTime = new Map();
    start() {
        // FILE_SWITCH
        vscode.window.onDidChangeActiveTextEditor(editor => {
            if (editor) {
                this.sendEvent('FILE_SWITCH', {
                    filePath: editor.document.uri.fsPath,
                    language: editor.document.languageId,
                    projectName: vscode.workspace.name || 'unknown'
                });
            }
        });
        // FILE_SAVE (with debounce + filter)
        vscode.workspace.onDidSaveTextDocument(doc => {
            const now = Date.now();
            const lastSave = this.lastSaveTime.get(doc.uri.fsPath) || 0;
            if (now - lastSave < 5000)
                return; // Debounce 5s
            this.lastSaveTime.set(doc.uri.fsPath, now);
            if (this.shouldFilter(doc))
                return;
            this.sendEvent('FILE_SAVE', {
                filePath: doc.uri.fsPath,
                content: doc.getText().slice(0, 2000), // Truncate to 2000
                projectName: vscode.workspace.name || 'unknown'
            });
        });
        // TERMINAL_CMD
        vscode.window.onDidExecuteTerminalCommand?.((event) => {
            this.sendEvent('TERMINAL_CMD', {
                command: event.command,
                exitCode: event.exitCode,
                cwd: event.cwd
            });
        });
        // CONFIG_CHANGE
        vscode.workspace.onDidChangeConfiguration(e => {
            this.sendEvent('CONFIG_CHANGE', {
                timestamp: Date.now()
            });
        });
    }
    shouldFilter(doc) {
        const path = doc.uri.fsPath;
        if (path.includes('node_modules') || path.includes('.git') || path.includes('dist'))
            return true;
        if (path.endsWith('.lock') || path.endsWith('.log'))
            return true;
        // Size check
        try {
            // In a real extension, we'd use fs.statSync, but for MVP we just check text length
            if (doc.getText().length > 500000)
                return true; // Approx 500KB
        }
        catch {
            return true;
        }
        return false;
    }
    sendEvent(type, payload) {
        const event = {
            jsonrpc: '2.0',
            method: 'ingest',
            params: [{
                    content: JSON.stringify(payload), // Simplified for MVP
                    source: 'vscode',
                    appContext: payload.filePath || '',
                    timestamp: Date.now(),
                    sessionId: vscode.env.sessionId,
                    type // Custom field
                }],
            id: Date.now()
        };
        try {
            const conn = createConnection(SOCKET_PATH);
            conn.write(JSON.stringify(event) + '\n');
            conn.on('error', () => {
                // Silently fail if daemon is not running
            });
            conn.end();
        }
        catch {
            // Ignore
        }
    }
}
//# sourceMappingURL=vscodeWatcher.js.map