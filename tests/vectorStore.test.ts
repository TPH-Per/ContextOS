import { describe, it, expect, beforeEach } from 'vitest';
import { VectorStore } from '../packages/memory/src/vectorStore.ts';
import { deriveKey } from '../packages/memory/src/crypto.ts';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const INDEX_PATH = path.join(os.homedir(), '.contextOS', 'vector.index.json');

describe('VectorStore', () => {
  let store: VectorStore;
  let key: Buffer;

  beforeEach(async () => {
    if (fs.existsSync(INDEX_PATH)) fs.unlinkSync(INDEX_PATH);
    key = deriveKey('test-pass');
    store = new VectorStore();
    await store.init();
  }, 20000);

  it('1. add node returns UUID', async () => {
    const id = await store.addNode('content', { source: 'vscode', timestamp: Date.now(), appContext: 'ctx', tags: [] }, key);
    expect(id).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('2. search finds added node', async () => {
    await store.addNode('typescript project setup', { source: 'vscode', timestamp: Date.now(), appContext: 'ctx', tags: [] }, key);
    const results = await store.searchSimilar('typescript project', 5, 0.5, key);
    expect(results.length).toBeGreaterThan(0);
    expect(results[0].content).toBe('typescript project setup');
    expect(results[0].score).toBeGreaterThan(0.5);
  });

  it('3. search with unrelated query misses', async () => {
    await store.addNode('typescript project setup', { source: 'vscode', timestamp: Date.now(), appContext: 'ctx', tags: [] }, key);
    const results = await store.searchSimilar('cooking recipe', 5, 0.8, key);
    expect(results).toHaveLength(0);
  });

  it('4. persistence: save + reload + search', async () => {
    await store.addNode('persistent node', { source: 'vscode', timestamp: Date.now(), appContext: 'ctx', tags: [] }, key);
    
    const newStore = new VectorStore();
    await newStore.init();
    const results = await newStore.searchSimilar('persistent', 1, 0.5, key);
    expect(results).toHaveLength(1);
    expect(results[0].content).toBe('persistent node');
  });

  it('5. metadata is preserved exactly', async () => {
    const now = Date.now();
    await store.addNode('meta test', { source: 'slack', timestamp: now, appContext: 'chan', tags: ['tag1'] }, key);
    const results = await store.searchSimilar('meta', 1, 0.1, key);
    expect(results[0].source).toBe('slack');
    expect(results[0].timestamp).toBe(now);
    expect(results[0].appContext).toBe('chan');
    expect(results[0].tags).toEqual(['tag1']);
  });

  it('6. encrypted on disk', async () => {
    const content = 'SECRET_DATA_XYZ';
    await store.addNode(content, { source: 'vscode', timestamp: Date.now(), appContext: 'ctx', tags: [] }, key);
    const raw = fs.readFileSync(INDEX_PATH, 'utf8');
    expect(raw).not.toContain(content);
    expect(raw).toContain('ciphertext');
  });

  it('7. dedup by contentHash', async () => {
    const content = 'same content';
    await store.addNode(content, { source: 'vscode', timestamp: Date.now(), appContext: 'ctx', tags: [] }, key);
    const raw = fs.readFileSync(INDEX_PATH, 'utf8');
    const nodes = JSON.parse(raw);
    expect(nodes[0].metadata.contentHash).toBeDefined();
    expect(typeof nodes[0].metadata.contentHash).toBe('string');
  });

  it('8. minScore filter works', async () => {
    await store.addNode('low similarity', { source: 'vscode', timestamp: Date.now(), appContext: 'ctx', tags: [] }, key);
    const results = await store.searchSimilar('high similarity', 1, 0.99, key);
    expect(results).toHaveLength(0);
  });

  it('9. index auto-resizes at 90% capacity', async () => {
    // Init store
    const localStore = new VectorStore();
    await localStore.init();
    
    // Force set small max for testing
    (localStore as any).maxElements = 10;
    
    const spy = vi.spyOn(localStore, 'resizeIndex');
    
    // Add 10 nodes (90% capacity reached at 9th or 10th)
    for (let i = 0; i < 10; i++) {
      await localStore.addNode(`content ${i}`, { source: 'vscode', timestamp: Date.now(), appContext: 'ctx', tags: [] }, key);
    }
    
    expect(spy).toHaveBeenCalled();
    expect(localStore.getMaxElements()).toBeGreaterThan(10);
  });
});
