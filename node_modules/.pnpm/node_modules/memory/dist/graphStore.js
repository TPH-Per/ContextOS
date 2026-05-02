import { encryptNode, decryptNode } from './crypto.js';
import { existsSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { homedir } from 'node:os';
const CONFIG_DIR = join(homedir(), '.contextOS');
const DB_PATH = join(CONFIG_DIR, 'graph.json'); // JS Fallback
export class GraphStore {
    nodes = new Map();
    edges = [];
    events = []; // PATCH-002: Metadata only, no content
    constructor() {
        if (!existsSync(CONFIG_DIR)) {
            mkdirSync(CONFIG_DIR, { recursive: true, mode: 0o700 });
        }
        this.load();
    }
    load() {
        if (existsSync(DB_PATH)) {
            try {
                const data = JSON.parse(readFileSync(DB_PATH, 'utf8'));
                this.nodes = new Map(data.nodes);
                this.edges = data.edges;
                this.events = data.events || [];
            }
            catch (e) {
                // Ignore
            }
        }
    }
    save() {
        const data = {
            nodes: Array.from(this.nodes.entries()),
            edges: this.edges,
            events: this.events
        };
        writeFileSync(DB_PATH, JSON.stringify(data), { mode: 0o600 });
    }
    addNode(node, encryptionKey) {
        const enc = encryptNode(node.content, encryptionKey);
        const storedNode = {
            id: node.id,
            encrypted_iv: enc.iv,
            encrypted_ct: enc.ciphertext,
            encrypted_tag: enc.tag,
            source: node.source,
            timestamp: node.timestamp,
            app_context: node.appContext,
            content_hash: node.contentHash,
            tags: JSON.stringify(node.tags)
        };
        this.nodes.set(node.id, storedNode);
        this.save();
    }
    addEdge(fromId, toId, relation, weight) {
        this.edges = this.edges.filter(e => !(e.fromId === fromId && e.toId === toId && e.relation === relation));
        this.edges.push({ fromId, toId, relation, weight });
        this.save();
    }
    // PATCH-002: Add event
    addEvent(event) {
        this.events.push(event);
        this.save();
    }
    // PATCH-002: Get events
    getEvents(since, sources, limit) {
        return this.events
            .filter(e => e.timestamp >= since && sources.includes(e.source))
            .sort((a, b) => b.timestamp - a.timestamp)
            .slice(0, limit);
    }
    getRelated(nodeId, depth, encryptionKey) {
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
        relatedIds.delete(nodeId);
        const results = [];
        for (const id of relatedIds) {
            const row = this.nodes.get(id);
            if (row) {
                results.push(this.mapRowToNode(row, encryptionKey));
            }
        }
        return results.sort((a, b) => b.timestamp - a.timestamp);
    }
    findBySource(source, sinceTimestamp, encryptionKey) {
        const results = [];
        for (const node of this.nodes.values()) {
            if (node.source === source && node.timestamp >= sinceTimestamp) {
                results.push(this.mapRowToNode(node, encryptionKey));
            }
        }
        return results.sort((a, b) => b.timestamp - a.timestamp);
    }
    mapRowToNode(row, key) {
        const content = decryptNode({ iv: row.encrypted_iv, ciphertext: row.encrypted_ct, tag: row.encrypted_tag }, key);
        return {
            id: row.id,
            content,
            source: row.source,
            timestamp: row.timestamp,
            appContext: row.app_context,
            contentHash: row.content_hash,
            tags: JSON.parse(row.tags)
        };
    }
    close() { }
}
//# sourceMappingURL=graphStore.js.map