import { describe, it, expect, vi } from 'vitest';
// Mocking vscode since we are running outside VS Code
vi.mock('vscode', () => ({
  window: {
    onDidChangeActiveTextEditor: vi.fn(),
    onDidExecuteTerminalCommand: vi.fn(),
  },
  workspace: {
    onDidSaveTextDocument: vi.fn(),
    name: 'test-project',
    onDidChangeConfiguration: vi.fn(),
  },
  env: {
    sessionId: 'test-session',
  },
}));

import { VSCodeWatcher } from '../packages/vscode-ext/src/bridge/vscodeWatcher.js';

describe('VSCodeWatcher', () => {
  it('should be instantiable', () => {
    const watcher = new VSCodeWatcher();
    expect(watcher).toBeDefined();
  });

  // More complex tests would require mocking the net.createConnection and verifying IPC messages
});
