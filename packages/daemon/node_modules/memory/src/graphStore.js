import { existsSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { homedir } from 'node:os';
import { encryptNode, decryptNode } from './crypto.js';
const CONFIG_DIR = join(homedir(), '.contextOS');
const DB_PATH = join(CONFIG_DIR, 'graph.json'); // Use JSON for pure JS fallback
export class GraphStore {
    nodes = new Map();
    edges = [];
    encryptionKey;
    constructor(encryptionKey) {
        this.encryptionKey = encryptionKey;
        if (!existsSync(CONFIG_DIR)) {
            mkdirSync(CONFIG_DIR, { recursive: true });
        }
        this.load();
    }
    load() {
        if (existsSync(DB_PATH)) {
            try {
                const data = JSON.parse(readFileSync(DB_PATH, 'utf8'));
                this.nodes = new Map(data.nodes);
                this.edges = data.edges;
            }
            catch (e) {
                console.error('Failed to load graph data', e);
            }
        }
    }
    save() {
        const data = {
            nodes: Array.from(this.nodes.entries()),
            edges: this.edges
        };
        writeFileSync(DB_PATH, JSON.stringify(data));
    }
    addNode(node) {
        const encrypted = encryptNode(node.content, this.encryptionKey);
        const storedNode = {
            id: node.id,
            encrypted_content: JSON.stringify(encrypted),
            source: node.source,
            timestamp: node.timestamp,
            app_context: node.appContext,
            tags: JSON.stringify(node.tags)
        };
        this.nodes.set(node.id, storedNode);
        this.save();
    }
    addEdge(fromId, toId, relation, weight) {
        // Remove existing edge with same keys if any
        this.edges = this.edges.filter(e => !(e.fromId === fromId && e.toId === toId && e.relation === relation));
        this.edges.push({ fromId, toId, relation, weight });
        this.save();
    }
    getRelated(nodeId, depth) {
        const relatedIds = new Set();
        let currentLevel = new Set([nodeId]);
        for (let d = 0; d < depth; d++) {
            const nextLevel = new Set();
            for (const id of currentLevel) {
                for (const edge of this.edges) {
                    if (edge.fromId === id) {
                        nextLevel.add(edge.toId);
                        relatedIds.add(edge.toId);
                    }
                }
            }
            currentLevel = nextLevel;
            if (currentLevel.size === 0)
                break;
        }
        relatedIds.delete(nodeId); // Don't return self
        const results = [];
        for (const id of relatedIds) {
            const row = this.nodes.get(id);
            if (row) {
                results.push(this.mapRowToNode(row));
            }
        }
        return results;
    }
    findBySource(source, since) {
        const results = [];
        for (const node of this.nodes.values()) {
            if (node.source === source && node.timestamp >= since) {
                results.push(this.mapRowToNode(node));
            }
        }
        return results;
    }
    mapRowToNode(row) {
        const encrypted = JSON.parse(row.encrypted_content);
        const content = decryptNode(encrypted, this.encryptionKey);
        return {
            id: row.id,
            content,
            source: row.source,
            timestamp: row.timestamp,
            appContext: row.app_context,
            tags: JSON.parse(row.tags)
        };
    }
    close() {
        // No-op for JSON store
    }
}
//# sourceMappingURL=graphStore.js.map