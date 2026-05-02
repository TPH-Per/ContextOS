"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const vitest_1 = require("vitest");
// Mock sharp to avoid native module issues on some environments
vitest_1.vi.mock('sharp', () => ({
    default: () => ({
        resize: () => ({
            toBuffer: () => Buffer.from([]),
        }),
    }),
}));
const vectorStore_js_1 = require("../packages/memory/src/vectorStore.js");
const crypto_js_1 = require("../packages/memory/src/crypto.js");
const node_fs_1 = require("node:fs");
const node_path_1 = require("node:path");
const node_os_1 = require("node:os");
const CONFIG_DIR = (0, node_path_1.join)((0, node_os_1.homedir)(), '.contextOS');
(0, vitest_1.describe)('VectorStore', () => {
    let vectorStore;
    const encryptionKey = (0, crypto_js_1.deriveKey)('test-passphrase', (0, crypto_js_1.getOrCreateSalt)());
    (0, vitest_1.beforeEach)(async () => {
        // Cleanup before each test to ensure isolation
        if ((0, node_fs_1.existsSync)(CONFIG_DIR)) {
            // We keep the models dir to avoid re-downloading
            const items = ['vector.index', 'vector.index.json', 'vector.metadata.json'];
            items.forEach(item => {
                const p = (0, node_path_1.join)(CONFIG_DIR, item);
                if ((0, node_fs_1.existsSync)(p))
                    (0, node_fs_1.rmSync)(p);
            });
        }
        vectorStore = new vectorStore_js_1.VectorStore(encryptionKey);
        await vectorStore.init();
    }, 30000); // Higher timeout for model loading
    (0, vitest_1.it)('should add a node and return a UUID', async () => {
        const id = await vectorStore.addNode('This is a test document about TypeScript.', { source: 'vscode' });
        (0, vitest_1.expect)(id).toBeDefined();
        (0, vitest_1.expect)(typeof id).toBe('string');
    });
    (0, vitest_1.it)('should find similar nodes', async () => {
        await vectorStore.addNode('How to use React hooks.', { source: 'vscode' });
        await vectorStore.addNode('Cooking pasta recipe.', { source: 'slack' });
        const results = await vectorStore.searchSimilar('react functional components', 1);
        (0, vitest_1.expect)(results).toHaveLength(1);
        (0, vitest_1.expect)(results[0].content).toContain('React hooks');
    });
    (0, vitest_1.it)('should respect topK parameter', async () => {
        await vectorStore.addNode('Node 1', { source: 'vscode' });
        await vectorStore.addNode('Node 2', { source: 'vscode' });
        await vectorStore.addNode('Node 3', { source: 'vscode' });
        const results = await vectorStore.searchSimilar('Node', 2);
        (0, vitest_1.expect)(results).toHaveLength(2);
    });
    (0, vitest_1.it)('should preserve metadata', async () => {
        const metadata = {
            source: 'slack',
            appContext: 'engineering',
            tags: ['auth', 'urgent']
        };
        await vectorStore.addNode('Auth service is down', metadata);
        const results = await vectorStore.searchSimilar('service status', 1);
        (0, vitest_1.expect)(results[0].source).toBe('slack');
        (0, vitest_1.expect)(results[0].appContext).toBe('engineering');
        (0, vitest_1.expect)(results[0].tags).toContain('auth');
    });
    (0, vitest_1.it)('should persist and reload index', async () => {
        await vectorStore.addNode('Persistent context node', { id: 'test-id-1' });
        // Create a new instance and reload
        const newStore = new vectorStore_js_1.VectorStore(encryptionKey);
        await newStore.init();
        const results = await newStore.searchSimilar('Persistent', 1);
        (0, vitest_1.expect)(results).toHaveLength(1);
        (0, vitest_1.expect)(results[0].id).toBe('test-id-1');
        (0, vitest_1.expect)(results[0].content).toBe('Persistent context node');
    });
    (0, vitest_1.it)('should store encrypted content on disk', async () => {
        const sensitiveContent = 'Very sensitive secret information';
        await vectorStore.addNode(sensitiveContent, {});
        const indexPath = (0, node_path_1.join)(CONFIG_DIR, 'vector.index.json');
        const rawData = (0, node_fs_1.readFileSync)(indexPath, 'utf8');
        (0, vitest_1.expect)(rawData).not.toContain(sensitiveContent);
        (0, vitest_1.expect)(rawData).toContain('ciphertext');
        (0, vitest_1.expect)(rawData).toContain('iv');
        (0, vitest_1.expect)(rawData).toContain('tag');
    });
});
//# sourceMappingURL=vectorStore.test.js.map