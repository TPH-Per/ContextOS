import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { GraphStore } from '../packages/memory/src/graphStore.js';
import { deriveKey, getOrCreateSalt } from '../packages/memory/src/crypto.js';
import { existsSync, rmSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { homedir } from 'node:os';

const CONFIG_DIR = join(homedir(), '.contextOS');
const DB_PATH = join(CONFIG_DIR, 'graph.json');

describe('GraphStore', () => {
  let graphStore: GraphStore;
  const encryptionKey = deriveKey('test-passphrase', getOrCreateSalt());

  beforeEach(() => {
    if (existsSync(DB_PATH)) rmSync(DB_PATH);
    graphStore = new GraphStore(encryptionKey);
  });

  afterEach(() => {
    graphStore.close();
  });

  it('should add and retrieve a node by source', () => {
    const node = { id: '1', content: 'test', source: 'vscode' as const, timestamp: Date.now(), appContext: '', tags: [] };
    graphStore.addNode(node);
    const results = graphStore.findBySource('vscode', 0);
    expect(results).toHaveLength(1);
    expect(results[0].content).toBe('test');
  });

  it('should traverse edges (1-hop)', () => {
    const n1 = { id: '1', content: 'node1', source: 'vscode' as const, timestamp: Date.now(), appContext: '', tags: [] };
    const n2 = { id: '2', content: 'node2', source: 'vscode' as const, timestamp: Date.now(), appContext: '', tags: [] };
    graphStore.addNode(n1);
    graphStore.addNode(n2);
    graphStore.addEdge('1', '2', 'related', 1.0);

    const related = graphStore.getRelated('1', 1);
    expect(related).toHaveLength(1);
    expect(related[0].id).toBe('2');
  });

  it('should traverse edges (2-hop)', () => {
    const n1 = { id: '1', content: 'n1', source: 'vscode' as const, timestamp: Date.now(), appContext: '', tags: [] };
    const n2 = { id: '2', content: 'n2', source: 'vscode' as const, timestamp: Date.now(), appContext: '', tags: [] };
    const n3 = { id: '3', content: 'n3', source: 'vscode' as const, timestamp: Date.now(), appContext: '', tags: [] };
    graphStore.addNode(n1);
    graphStore.addNode(n2);
    graphStore.addNode(n3);
    graphStore.addEdge('1', '2', 'related', 1.0);
    graphStore.addEdge('2', '3', 'related', 1.0);

    const relatedDepth1 = graphStore.getRelated('1', 1);
    expect(relatedDepth1).toHaveLength(1);
    expect(relatedDepth1[0].id).toBe('2');

    const relatedDepth2 = graphStore.getRelated('1', 2);
    expect(relatedDepth2).toHaveLength(2);
    expect(relatedDepth2.map(n => n.id)).toContain('2');
    expect(relatedDepth2.map(n => n.id)).toContain('3');
  });

  it('should filter by timestamp', () => {
    const now = Date.now();
    const oldNode = { id: 'old', content: 'old', source: 'vscode' as const, timestamp: now - 10000, appContext: '', tags: [] };
    const newNode = { id: 'new', content: 'new', source: 'vscode' as const, timestamp: now, appContext: '', tags: [] };
    graphStore.addNode(oldNode);
    graphStore.addNode(newNode);

    const results = graphStore.findBySource('vscode', now - 5000);
    expect(results).toHaveLength(1);
    expect(results[0].id).toBe('new');
  });

  it('should handle empty graph queries', () => {
    const results = graphStore.findBySource('slack', 0);
    expect(results).toHaveLength(0);
    const related = graphStore.getRelated('nonexistent', 1);
    expect(related).toHaveLength(0);
  });

  it('should handle updates (upsert)', () => {
    const node = { id: '1', content: 'v1', source: 'vscode' as const, timestamp: Date.now(), appContext: '', tags: [] };
    graphStore.addNode(node);
    graphStore.addNode({ ...node, content: 'v2' });
    const results = graphStore.findBySource('vscode', 0);
    expect(results).toHaveLength(1);
    expect(results[0].content).toBe('v2');
  });

  it('should handle 1000 nodes', () => {
    for (let i = 0; i < 1000; i++) {
      graphStore.addNode({ 
        id: `node-${i}`, 
        content: `content-${i}`, 
        source: 'vscode' as const, 
        timestamp: Date.now(), 
        appContext: '', 
        tags: [] 
      });
    }
    const results = graphStore.findBySource('vscode', 0);
    expect(results).toHaveLength(1000);
  });

  it('should store encrypted content on disk', () => {
    const sensitive = 'TOP SECRET CONTENT';
    graphStore.addNode({ id: 'secret', content: sensitive, source: 'vscode' as const, timestamp: Date.now(), appContext: '', tags: [] });
    graphStore.close();

    const rawDb = readFileSync(DB_PATH);
    expect(rawDb.toString('binary')).not.toContain(sensitive);
    
    // Reopen for following tests (though afterEach closes it)
    graphStore = new GraphStore(encryptionKey);
  });
});
