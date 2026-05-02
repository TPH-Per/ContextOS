import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

// Mock sharp to avoid native module issues on some environments
vi.mock('sharp', () => ({
  default: () => ({
    resize: () => ({
      toBuffer: () => Buffer.from([]),
    }),
  }),
}));

import { VectorStore } from '../packages/memory/src/vectorStore.js';
import { deriveKey, getOrCreateSalt } from '../packages/memory/src/crypto.js';
import { existsSync, rmSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { homedir } from 'node:os';

const CONFIG_DIR = join(homedir(), '.contextOS');

describe('VectorStore', () => {
  let vectorStore: VectorStore;
  const encryptionKey = deriveKey('test-passphrase', getOrCreateSalt());

  beforeEach(async () => {
    // Cleanup before each test to ensure isolation
    if (existsSync(CONFIG_DIR)) {
      // We keep the models dir to avoid re-downloading
      const items = ['vector.index', 'vector.index.json', 'vector.metadata.json'];
      items.forEach(item => {
        const p = join(CONFIG_DIR, item);
        if (existsSync(p)) rmSync(p);
      });
    }

    vectorStore = new VectorStore(encryptionKey);
    await vectorStore.init();
  }, 30000); // Higher timeout for model loading

  it('should add a node and return a UUID', async () => {
    const id = await vectorStore.addNode('This is a test document about TypeScript.', { source: 'vscode' });
    expect(id).toBeDefined();
    expect(typeof id).toBe('string');
  });

  it('should find similar nodes', async () => {
    await vectorStore.addNode('How to use React hooks.', { source: 'vscode' });
    await vectorStore.addNode('Cooking pasta recipe.', { source: 'slack' });
    
    const results = await vectorStore.searchSimilar('react functional components', 1);
    expect(results).toHaveLength(1);
    expect(results[0].content).toContain('React hooks');
  });

  it('should respect topK parameter', async () => {
    await vectorStore.addNode('Node 1', { source: 'vscode' });
    await vectorStore.addNode('Node 2', { source: 'vscode' });
    await vectorStore.addNode('Node 3', { source: 'vscode' });
    
    const results = await vectorStore.searchSimilar('Node', 2);
    expect(results).toHaveLength(2);
  });

  it('should preserve metadata', async () => {
    const metadata = { 
      source: 'slack' as const, 
      appContext: 'engineering', 
      tags: ['auth', 'urgent'] 
    };
    await vectorStore.addNode('Auth service is down', metadata);
    
    const results = await vectorStore.searchSimilar('service status', 1);
    expect(results[0].source).toBe('slack');
    expect(results[0].appContext).toBe('engineering');
    expect(results[0].tags).toContain('auth');
  });

  it('should persist and reload index', async () => {
    await vectorStore.addNode('Persistent context node', { id: 'test-id-1' });
    
    // Create a new instance and reload
    const newStore = new VectorStore(encryptionKey);
    await newStore.init();
    
    const results = await newStore.searchSimilar('Persistent', 1);
    expect(results).toHaveLength(1);
    expect(results[0].id).toBe('test-id-1');
    expect(results[0].content).toBe('Persistent context node');
  });

  it('should store encrypted content on disk', async () => {
    const sensitiveContent = 'Very sensitive secret information';
    await vectorStore.addNode(sensitiveContent, {});
    
    const indexPath = join(CONFIG_DIR, 'vector.index.json');
    const rawData = readFileSync(indexPath, 'utf8');
    
    expect(rawData).not.toContain(sensitiveContent);
    expect(rawData).toContain('ciphertext');
    expect(rawData).toContain('iv');
    expect(rawData).toContain('tag');
  });
});
