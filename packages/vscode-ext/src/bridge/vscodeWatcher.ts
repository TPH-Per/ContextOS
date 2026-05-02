import * as vscode from 'vscode';
import { ipcCall } from '@contextOS/shared';

export class VSCodeWatcher {
  private lastSaveTime: Map<string, number> = new Map();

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
      
      if (now - lastSave < 5000) return; // Debounce 5s
      this.lastSaveTime.set(doc.uri.fsPath, now);

      if (this.shouldFilter(doc)) return;

      this.sendEvent('FILE_SAVE', {
        filePath: doc.uri.fsPath,
        content: doc.getText().slice(0, 2000), // Truncate to 2000
        projectName: vscode.workspace.name || 'unknown'
      });
    });

    // TERMINAL_CMD
    (vscode.window as any).onDidExecuteTerminalCommand?.((event: any) => {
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

  private shouldFilter(doc: vscode.TextDocument): boolean {
    const path = doc.uri.fsPath;
    if (path.includes('node_modules') || path.includes('.git') || path.includes('dist')) return true;
    
    const lowerPath = path.toLowerCase();
    if (lowerPath.endsWith('.lock') || lowerPath.endsWith('.log') || lowerPath.includes('-lock.yaml') || lowerPath.includes('.lock.json')) return true;
    
    // Size check
    try {
      const text = doc.getText();
      if (text.length > 500000) return true; // Approx 500KB
      if (text.length < 20) return true; // Min 20 chars (RULE-G5/Phase 2 Step 2.4)
    } catch {
      return true;
    }

    return false;
  }

  private async sendEvent(type: string, payload: any) {
    try {
      await ipcCall('daemon.ingest', {
        content: JSON.stringify(payload),
        source: 'vscode',
        appContext: payload.filePath || '',
        timestamp: Date.now(),
        sessionId: vscode.env.sessionId,
        type
      });
    } catch {
      // Silently fail if daemon is not running
    }
  }
}
