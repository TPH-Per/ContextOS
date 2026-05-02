import { describe, it, expect, beforeEach, vi } from 'vitest';
import { MemoryCore, type RawEvent } from '../packages/memory/src/index.js';
import { deriveKey, getOrCreateSalt } from '../packages/memory/src/crypto.js';
import { existsSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { homedir } from 'node:os';

const CONFIG_DIR = join(homedir(), '.contextOS');

describe('MemoryCore', () => {
  let memoryCore: MemoryCore;
  const encryptionKey = deriveKey('test-passphrase', getOrCreateSalt());

  beforeEach(async () => {
    if (existsSync(CONFIG_DIR)) {
      ['vector.index.json', 'graph.json'].forEach(f => {
        const p = join(CONFIG_DIR, f);
        if (existsSync(p)) rmSync(p);
      });
    }
    memoryCore = new MemoryCore(encryptionKey);
    await memoryCore.init();
  }, 30000);

  it('should ingest an event and recall it', async () => {
    const event: RawEvent = {
      content: 'Important meeting notes about Project X.',
      source: 'slack',
      appContext: 'general',
      timestamp: Date.now(),
      sessionId: 'session-1'
    };

    const id = await memoryCore.ingest(event);
    expect(id).not.toBe('duplicate');

    const result = await memoryCore.recall('Project X meeting');
    expect(result.nodes).toHaveLength(1);
    expect(result.nodes[0].content).toBe(event.content);
  });

  it('should dedup duplicate content', async () => {
    const event: RawEvent = {
      content: 'Same content',
      source: 'vscode',
      appContext: 'file.ts',
      timestamp: Date.now(),
      sessionId: 'session-1'
    };

    await memoryCore.ingest(event);
    const id2 = await memoryCore.ingest(event);
    expect(id2).toBe('duplicate');

    const result = await memoryCore.recall('Same content');
    expect(result.nodes).toHaveLength(1);
  });

  it('should recall related nodes via graph traversal', async () => {
    const now = Date.now();
    const event1: RawEvent = {
      content: 'Node A content',
      source: 'vscode',
      appContext: 'a.ts',
      timestamp: now,
      sessionId: 's1'
    };
    const event2: RawEvent = {
      content: 'Node B content',
      source: 'vscode',
      appContext: 'b.ts',
      timestamp: now + 1000,
      sessionId: 's1'
    };

    await memoryCore.ingest(event1);
    await memoryCore.ingest(event2);

    // Searching for A should also return B because of auto-linking (temporal)
    const result = await memoryCore.recall('Node A');
    expect(result.nodes.length).toBeGreaterThanOrEqual(2);
    const ids = result.nodes.map(n => n.content);
    expect(ids).toContain('Node A content');
    expect(ids).toContain('Node B content');
  });
});
