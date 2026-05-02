import { describe, it, expect, vi, beforeEach } from 'vitest';
import { VSCodeWatcher } from '../packages/vscode-ext/src/bridge/vscodeWatcher.ts';
import * as vscode from 'vscode';
import { ipcCall } from '@contextOS/shared';

vi.mock('vscode', () => {
  const listeners = new Map();
  return {
    window: {
      onDidChangeActiveTextEditor: (cb) => { listeners.set('active', cb); return { dispose: vi.fn() }; },
    },
    workspace: {
      onDidSaveTextDocument: (cb) => { listeners.set('save', cb); return { dispose: vi.fn() }; },
      name: 'test-project',
      onDidChangeConfiguration: (cb) => { listeners.set('config', cb); return { dispose: vi.fn() }; },
    },
    env: { sessionId: 'test-session' },
    // Helper for test to trigger events
    _trigger: (name, data) => listeners.get(name)?.(data),
  };
});

vi.mock('@contextOS/shared', () => ({
  ipcCall: vi.fn().mockResolvedValue({ nodeId: '123', deduplicated: false })
}));

describe('VSCodeWatcher Integration', () => {
  let watcher: VSCodeWatcher;

  beforeEach(() => {
    vi.clearAllMocks();
    watcher = new VSCodeWatcher();
    watcher.start();
  });

  it('1. opening a .ts file → one FILE_SWITCH event', async () => {
    (vscode as any)._trigger('active', { document: { uri: { fsPath: 'test.ts' }, languageId: 'typescript' } });
    expect(ipcCall).toHaveBeenCalledWith('daemon.ingest', expect.objectContaining({ type: 'FILE_SWITCH' }));
  });

  it('2. saving a file in node_modules/ → zero events', async () => {
    (vscode as any)._trigger('save', { uri: { fsPath: 'node_modules/pkg/index.js' }, getText: () => 'content' });
    expect(ipcCall).not.toHaveBeenCalled();
  });

  it('3. saving a file > 500KB → zero events', async () => {
    (vscode as any)._trigger('save', { uri: { fsPath: 'large.ts' }, getText: () => 'a'.repeat(600000) });
    expect(ipcCall).not.toHaveBeenCalled();
  });

  it('4. saving a file twice within 5 seconds → one event (debounce)', async () => {
    const doc = { uri: { fsPath: 'debounce.ts' }, getText: () => 'content_longer_than_20' };
    (vscode as any)._trigger('save', doc);
    (vscode as any)._trigger('save', doc);
    expect(ipcCall).toHaveBeenCalledTimes(1);
  });

  it('5. saving a file with content > 2000 chars → content truncated', async () => {
    const longContent = 'A'.repeat(3000);
    (vscode as any)._trigger('save', { uri: { fsPath: 'truncate.ts' }, getText: () => longContent });
    
    expect(ipcCall).toHaveBeenCalledWith('daemon.ingest', expect.objectContaining({
      content: expect.any(String)
    }));
    
    const callArgs = (ipcCall as any).mock.calls[0][1];
    const payload = JSON.parse(callArgs.content);
    expect(payload.content).toHaveLength(2000);
  });

  it('6. saving a .lock file → zero events', async () => {
    (vscode as any)._trigger('save', { uri: { fsPath: 'pnpm-lock.yaml' }, getText: () => 'lock content longer than 20' });
    expect(ipcCall).not.toHaveBeenCalled();
  });

  it('7. saving with content < 20 chars → zero events', async () => {
    (vscode as any)._trigger('save', { uri: { fsPath: 'short.ts' }, getText: () => 'short' });
    expect(ipcCall).not.toHaveBeenCalled();
  });

  it('8. IPC call timeout → no exception thrown', async () => {
    (ipcCall as any).mockRejectedValue(new Error('timeout'));
    await (vscode as any)._trigger('active', { document: { uri: { fsPath: 'test.ts' }, languageId: 'typescript' } });
    expect(ipcCall).toHaveBeenCalled();
  });
});
