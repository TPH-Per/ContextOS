import { describe, it, expect, beforeEach } from 'vitest';
import { MemoryCore, type RawEvent } from '../packages/memory/src/index.js';
import { deriveKey } from '../packages/memory/src/crypto.js';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const CONFIG_DIR = path.join(os.homedir(), '.contextOS');

describe('MemoryCore', () => {
  let memoryCore: MemoryCore;
  let key: Buffer;

  beforeEach(async () => {
    if (fs.existsSync(CONFIG_DIR)) {
      ['vector.index.json', 'graph.json'].forEach(f => {
        const p = path.join(CONFIG_DIR, f);
        if (fs.existsSync(p)) fs.unlinkSync(p);
      });
    }
    key = deriveKey('test-pass');
    memoryCore = new MemoryCore(key);
    await memoryCore.init();
  }, 20000);

  it('should ingest an event and recall it', async () => {
    const event: RawEvent = {
      content: 'Important meeting notes about Project X.',
      source: 'slack',
      appContext: 'general',
      timestamp: Date.now(),
      sessionId: 'session-1'
    };

    const res = await memoryCore.ingest(event);
    expect(res.nodeId).toBeDefined();

    const result = await memoryCore.recall('Project X meeting', { topK: 5, minScore: 0.1 });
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

    const res1 = await memoryCore.ingest(event);
    const res2 = await memoryCore.ingest(event);
    expect(res2.deduplicated).toBe(true);
    expect(res2.nodeId).toBe(res1.nodeId);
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

    // We need them to be "related" enough to auto-link, 
    // but our auto-link uses vector search which might not find them if content is too different.
    // Let's make them similar.
    event1.content = 'User login authentication logic';
    event2.content = 'User signup and authentication flow';

    await memoryCore.ingest(event1);
    await memoryCore.ingest(event2);

    const result = await memoryCore.recall('authentication', { topK: 1, minScore: 0.1 });
    // Vector finds 1, graph finds the other 2-hop related
    expect(result.nodes.length).toBeGreaterThanOrEqual(2);
  });
});
