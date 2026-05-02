"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const vitest_1 = require("vitest");
const index_js_1 = require("../packages/memory/src/index.js");
const crypto_js_1 = require("../packages/memory/src/crypto.js");
const node_fs_1 = require("node:fs");
const node_path_1 = require("node:path");
const node_os_1 = require("node:os");
const CONFIG_DIR = (0, node_path_1.join)((0, node_os_1.homedir)(), '.contextOS');
(0, vitest_1.describe)('MemoryCore', () => {
    let memoryCore;
    const encryptionKey = (0, crypto_js_1.deriveKey)('test-passphrase', (0, crypto_js_1.getOrCreateSalt)());
    (0, vitest_1.beforeEach)(async () => {
        if ((0, node_fs_1.existsSync)(CONFIG_DIR)) {
            ['vector.index.json', 'graph.json'].forEach(f => {
                const p = (0, node_path_1.join)(CONFIG_DIR, f);
                if ((0, node_fs_1.existsSync)(p))
                    (0, node_fs_1.rmSync)(p);
            });
        }
        memoryCore = new index_js_1.MemoryCore(encryptionKey);
        await memoryCore.init();
    }, 30000);
    (0, vitest_1.it)('should ingest an event and recall it', async () => {
        const event = {
            content: 'Important meeting notes about Project X.',
            source: 'slack',
            appContext: 'general',
            timestamp: Date.now(),
            sessionId: 'session-1'
        };
        const id = await memoryCore.ingest(event);
        (0, vitest_1.expect)(id).not.toBe('duplicate');
        const result = await memoryCore.recall('Project X meeting');
        (0, vitest_1.expect)(result.nodes).toHaveLength(1);
        (0, vitest_1.expect)(result.nodes[0].content).toBe(event.content);
    });
    (0, vitest_1.it)('should dedup duplicate content', async () => {
        const event = {
            content: 'Same content',
            source: 'vscode',
            appContext: 'file.ts',
            timestamp: Date.now(),
            sessionId: 'session-1'
        };
        await memoryCore.ingest(event);
        const id2 = await memoryCore.ingest(event);
        (0, vitest_1.expect)(id2).toBe('duplicate');
        const result = await memoryCore.recall('Same content');
        (0, vitest_1.expect)(result.nodes).toHaveLength(1);
    });
    (0, vitest_1.it)('should recall related nodes via graph traversal', async () => {
        const now = Date.now();
        const event1 = {
            content: 'Node A content',
            source: 'vscode',
            appContext: 'a.ts',
            timestamp: now,
            sessionId: 's1'
        };
        const event2 = {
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
        (0, vitest_1.expect)(result.nodes.length).toBeGreaterThanOrEqual(2);
        const ids = result.nodes.map(n => n.content);
        (0, vitest_1.expect)(ids).toContain('Node A content');
        (0, vitest_1.expect)(ids).toContain('Node B content');
    });
});
//# sourceMappingURL=memoryCore.test.js.map