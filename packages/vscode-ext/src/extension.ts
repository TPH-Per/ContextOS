import * as vscode from 'vscode';
import { join } from 'node:path';
import { homedir } from 'node:os';
import { VSCodeWatcher } from './bridge/vscodeWatcher.js';
import { SidebarPanel } from './ui/sidebarPanel.js';

export function activate(context: vscode.ExtensionContext) {
  console.log('ContextOS Bridge is now active!');

  const daemonServerPath = join(context.extensionPath, '..', 'daemon', 'dist', 'index.js');

  // Register MCP Server (as per plan Step 2)
  if ((vscode as any).lm && (vscode as any).lm.registerMcpServerDefinitionProvider) {
    (vscode as any).lm.registerMcpServerDefinitionProvider('contextOS', {
      provideMcpServerDefinitions: async () => [
        new (vscode as any).McpStdioServerDefinition(
          'ContextOS Daemon', 'node',
          [daemonServerPath], {}, '1.0.0'
        )
      ],
      resolveMcpServerDefinition: async (s: any) => s
    });
  }

  // Initialize Watcher
  const watcher = new VSCodeWatcher();
  watcher.start();

  // Initialize Sidebar
  const sidebarProvider = new SidebarPanel(context.extensionUri);
  context.subscriptions.push(
    vscode.window.registerWebviewViewProvider('contextOS.sidebar', sidebarProvider)
  );
}

export function deactivate() {}
