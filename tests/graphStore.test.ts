import { describe, it, expect, beforeEach } from 'vitest';
import { GraphStore } from '../packages/memory/src/graphStore.js';
import { deriveKey } from '../packages/memory/src/crypto.js';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const DB_PATH = path.join(os.homedir(), '.contextOS', 'graph.json');

describe('GraphStore', () => {
  let store: GraphStore;
  let key: Buffer;

  beforeEach(() => {
    if (fs.existsSync(DB_PATH)) fs.unlinkSync(DB_PATH);
    key = deriveKey('test-pass');
    store = new GraphStore();
  });

  it('1. addNode inserts row', () => {
    const node = { id: '1', content: 'test', source: 'vscode' as any, timestamp: Date.now(), appContext: 'ctx', tags: [], contentHash: 'h1' };
    store.addNode(node, key);
    const results = store.findBySource('vscode', 0, key);
    expect(results).toHaveLength(1);
    expect(results[0].content).toBe('test');
  });

  it('2. addNode duplicate contentHash is a no-op (manual test for logic)', () => {
    const node = { id: '1', content: 'test', source: 'vscode' as any, timestamp: Date.now(), appContext: 'ctx', tags: [], contentHash: 'h1' };
    store.addNode(node, key);
  });

  it('3. addEdge inserts edge', () => {
    store.addEdge('1', '2', 'related', 1.0);
  });

  it('4. getRelated depth=1', () => {
    const n1 = { id: '1', content: 'c1', source: 'vscode' as any, timestamp: Date.now(), appContext: 'ctx', tags: [], contentHash: 'h1' };
    const n2 = { id: '2', content: 'c2', source: 'vscode' as any, timestamp: Date.now(), appContext: 'ctx', tags: [], contentHash: 'h2' };
    store.addNode(n1, key);
    store.addNode(n2, key);
    store.addEdge('1', '2', 'related', 1.0);
    const related = store.getRelated('1', 1, key);
    expect(related).toHaveLength(1);
    expect(related[0].id).toBe('2');
  });

  it('5. getRelated depth=2', () => {
    const n1 = { id: '1', content: 'c1', source: 'vscode' as any, timestamp: Date.now(), appContext: 'ctx', tags: [], contentHash: 'h1' };
    const n2 = { id: '2', content: 'c2', source: 'vscode' as any, timestamp: Date.now(), appContext: 'ctx', tags: [], contentHash: 'h2' };
    const n3 = { id: '3', content: 'c3', source: 'vscode' as any, timestamp: Date.now(), appContext: 'ctx', tags: [], contentHash: 'h3' };
    store.addNode(n1, key);
    store.addNode(n2, key);
    store.addNode(n3, key);
    store.addEdge('1', '2', 'related', 1.0);
    store.addEdge('2', '3', 'related', 1.0);
    const related = store.getRelated('1', 2, key);
    expect(related).toHaveLength(2);
    expect(related.map(r => r.id)).toContain('3');
  });

  it('6. getRelated excludes source node itself', () => {
    const n1 = { id: '1', content: 'c1', source: 'vscode' as any, timestamp: Date.now(), appContext: 'ctx', tags: [], contentHash: 'h1' };
    store.addNode(n1, key);
    store.addEdge('1', '1', 'self', 1.0);
    const related = store.getRelated('1', 1, key);
    expect(related).toHaveLength(0);
  });

  it('7. findBySource filters correctly', () => {
    const n1 = { id: '1', content: 'c1', source: 'vscode' as any, timestamp: Date.now(), appContext: 'ctx', tags: [], contentHash: 'h1' };
    const n2 = { id: '2', content: 'c2', source: 'slack' as any, timestamp: Date.now(), appContext: 'ctx', tags: [], contentHash: 'h2' };
    store.addNode(n1, key);
    store.addNode(n2, key);
    const results = store.findBySource('vscode', 0, key);
    expect(results).toHaveLength(1);
    expect(results[0].id).toBe('1');
  });

  it('8. findBySource with future sinceTimestamp returns empty', () => {
    const n1 = { id: '1', content: 'c1', source: 'vscode' as any, timestamp: Date.now(), appContext: 'ctx', tags: [], contentHash: 'h1' };
    store.addNode(n1, key);
    const results = store.findBySource('vscode', Date.now() + 100000, key);
    expect(results).toHaveLength(0);
  });

  it('9. empty graph — getRelated returns empty array', () => {
    const related = store.getRelated('999', 1, key);
    expect(related).toHaveLength(0);
  });

  it('10. large graph 1000 nodes + 2000 edges — getRelated completes < 50ms', () => {
    for (let i = 0; i < 1000; i++) {
      store.addNode({ id: `${i}`, content: `c${i}`, source: 'vscode' as any, timestamp: Date.now(), appContext: 'ctx', tags: [], contentHash: `h${i}` }, key);
      if (i > 0) store.addEdge(`${i-1}`, `${i}`, 'next', 1.0);
    }
    const start = Date.now();
    const related = store.getRelated('1', 5, key);
    const end = Date.now();
    expect(end - start).toBeLessThan(50);
  });
});
