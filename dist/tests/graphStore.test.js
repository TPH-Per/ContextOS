"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const vitest_1 = require("vitest");
const graphStore_js_1 = require("../packages/memory/src/graphStore.js");
const crypto_js_1 = require("../packages/memory/src/crypto.js");
const node_fs_1 = require("node:fs");
const node_path_1 = require("node:path");
const node_os_1 = require("node:os");
const CONFIG_DIR = (0, node_path_1.join)((0, node_os_1.homedir)(), '.contextOS');
const DB_PATH = (0, node_path_1.join)(CONFIG_DIR, 'graph.json');
(0, vitest_1.describe)('GraphStore', () => {
    let graphStore;
    const encryptionKey = (0, crypto_js_1.deriveKey)('test-passphrase', (0, crypto_js_1.getOrCreateSalt)());
    (0, vitest_1.beforeEach)(() => {
        if ((0, node_fs_1.existsSync)(DB_PATH))
            (0, node_fs_1.rmSync)(DB_PATH);
        graphStore = new graphStore_js_1.GraphStore(encryptionKey);
    });
    (0, vitest_1.afterEach)(() => {
        graphStore.close();
    });
    (0, vitest_1.it)('should add and retrieve a node by source', () => {
        const node = { id: '1', content: 'test', source: 'vscode', timestamp: Date.now(), appContext: '', tags: [] };
        graphStore.addNode(node);
        const results = graphStore.findBySource('vscode', 0);
        (0, vitest_1.expect)(results).toHaveLength(1);
        (0, vitest_1.expect)(results[0].content).toBe('test');
    });
    (0, vitest_1.it)('should traverse edges (1-hop)', () => {
        const n1 = { id: '1', content: 'node1', source: 'vscode', timestamp: Date.now(), appContext: '', tags: [] };
        const n2 = { id: '2', content: 'node2', source: 'vscode', timestamp: Date.now(), appContext: '', tags: [] };
        graphStore.addNode(n1);
        graphStore.addNode(n2);
        graphStore.addEdge('1', '2', 'related', 1.0);
        const related = graphStore.getRelated('1', 1);
        (0, vitest_1.expect)(related).toHaveLength(1);
        (0, vitest_1.expect)(related[0].id).toBe('2');
    });
    (0, vitest_1.it)('should traverse edges (2-hop)', () => {
        const n1 = { id: '1', content: 'n1', source: 'vscode', timestamp: Date.now(), appContext: '', tags: [] };
        const n2 = { id: '2', content: 'n2', source: 'vscode', timestamp: Date.now(), appContext: '', tags: [] };
        const n3 = { id: '3', content: 'n3', source: 'vscode', timestamp: Date.now(), appContext: '', tags: [] };
        graphStore.addNode(n1);
        graphStore.addNode(n2);
        graphStore.addNode(n3);
        graphStore.addEdge('1', '2', 'related', 1.0);
        graphStore.addEdge('2', '3', 'related', 1.0);
        const relatedDepth1 = graphStore.getRelated('1', 1);
        (0, vitest_1.expect)(relatedDepth1).toHaveLength(1);
        (0, vitest_1.expect)(relatedDepth1[0].id).toBe('2');
        const relatedDepth2 = graphStore.getRelated('1', 2);
        (0, vitest_1.expect)(relatedDepth2).toHaveLength(2);
        (0, vitest_1.expect)(relatedDepth2.map(n => n.id)).toContain('2');
        (0, vitest_1.expect)(relatedDepth2.map(n => n.id)).toContain('3');
    });
    (0, vitest_1.it)('should filter by timestamp', () => {
        const now = Date.now();
        const oldNode = { id: 'old', content: 'old', source: 'vscode', timestamp: now - 10000, appContext: '', tags: [] };
        const newNode = { id: 'new', content: 'new', source: 'vscode', timestamp: now, appContext: '', tags: [] };
        graphStore.addNode(oldNode);
        graphStore.addNode(newNode);
        const results = graphStore.findBySource('vscode', now - 5000);
        (0, vitest_1.expect)(results).toHaveLength(1);
        (0, vitest_1.expect)(results[0].id).toBe('new');
    });
    (0, vitest_1.it)('should handle empty graph queries', () => {
        const results = graphStore.findBySource('slack', 0);
        (0, vitest_1.expect)(results).toHaveLength(0);
        const related = graphStore.getRelated('nonexistent', 1);
        (0, vitest_1.expect)(related).toHaveLength(0);
    });
    (0, vitest_1.it)('should handle updates (upsert)', () => {
        const node = { id: '1', content: 'v1', source: 'vscode', timestamp: Date.now(), appContext: '', tags: [] };
        graphStore.addNode(node);
        graphStore.addNode({ ...node, content: 'v2' });
        const results = graphStore.findBySource('vscode', 0);
        (0, vitest_1.expect)(results).toHaveLength(1);
        (0, vitest_1.expect)(results[0].content).toBe('v2');
    });
    (0, vitest_1.it)('should handle 1000 nodes', () => {
        for (let i = 0; i < 1000; i++) {
            graphStore.addNode({
                id: `node-${i}`,
                content: `content-${i}`,
                source: 'vscode',
                timestamp: Date.now(),
                appContext: '',
                tags: []
            });
        }
        const results = graphStore.findBySource('vscode', 0);
        (0, vitest_1.expect)(results).toHaveLength(1000);
    });
    (0, vitest_1.it)('should store encrypted content on disk', () => {
        const sensitive = 'TOP SECRET CONTENT';
        graphStore.addNode({ id: 'secret', content: sensitive, source: 'vscode', timestamp: Date.now(), appContext: '', tags: [] });
        graphStore.close();
        const rawDb = (0, node_fs_1.readFileSync)(DB_PATH);
        (0, vitest_1.expect)(rawDb.toString('binary')).not.toContain(sensitive);
        // Reopen for following tests (though afterEach closes it)
        graphStore = new graphStore_js_1.GraphStore(encryptionKey);
    });
});
//# sourceMappingURL=graphStore.test.js.map