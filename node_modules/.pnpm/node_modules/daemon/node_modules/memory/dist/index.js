import { VectorStore } from './vectorStore.js';
import { GraphStore } from './graphStore.js';
import { createHash } from 'node:crypto';
export class MemoryCore {
    vectorStore;
    graphStore;
    encryptionKey;
    hashToId = new Map();
    constructor(encryptionKey) {
        this.encryptionKey = encryptionKey;
        this.vectorStore = new VectorStore();
        this.graphStore = new GraphStore();
    }
    async init() {
        await this.vectorStore.init();
        // In real app, populate hashToId from GraphStore
    }
    async ingest(event) {
        const hash = createHash('sha256').update(event.content).digest('hex');
        if (this.hashToId.has(hash)) {
            return { nodeId: this.hashToId.get(hash), deduplicated: true, autoLinkedTo: [] };
        }
        const nodeId = await this.vectorStore.addNode(event.content, {
            source: event.source,
            timestamp: event.timestamp,
            appContext: event.appContext,
            tags: [],
        }, this.encryptionKey);
        const node = {
            id: nodeId,
            content: event.content,
            source: event.source,
            timestamp: event.timestamp,
            appContext: event.appContext,
            tags: [],
            contentHash: hash
        };
        this.graphStore.addNode(node, this.encryptionKey);
        this.hashToId.set(hash, nodeId);
        // Auto-linking rule (Step 1.6 V2)
        const similar = await this.vectorStore.searchSimilar(event.content, 5, 0.75, this.encryptionKey);
        const linkedIds = [];
        for (const sNode of similar) {
            if (sNode.id !== nodeId) {
                this.graphStore.addEdge(nodeId, sNode.id, 'related', sNode.score || 0.75);
                this.graphStore.addEdge(sNode.id, nodeId, 'related', sNode.score || 0.75);
                linkedIds.push(sNode.id);
            }
        }
        return { nodeId, deduplicated: false, autoLinkedTo: linkedIds };
    }
    async recall(query, options) {
        const start = Date.now();
        // 1. Vector Search
        const vectorNodes = await this.vectorStore.searchSimilar(query, options.topK, options.minScore, this.encryptionKey);
        console.log(`MemoryCore: vector search found ${vectorNodes.length} nodes for query "${query}"`);
        const resultNodesMap = new Map();
        vectorNodes.forEach(n => resultNodesMap.set(n.id, n));
        // 2. Graph Traversal from top results (Step 1.6/Recall Spec)
        for (const vNode of vectorNodes) {
            const related = this.graphStore.getRelated(vNode.id, 2, this.encryptionKey);
            for (const rNode of related) {
                if (!resultNodesMap.has(rNode.id)) {
                    // If node from graph is not in vector results, we add it
                    // We can assign a slightly lower score or keep it as is
                    resultNodesMap.set(rNode.id, rNode);
                }
            }
        }
        let nodes = Array.from(resultNodesMap.values());
        if (options.sinceTimestamp) {
            nodes = nodes.filter(n => n.timestamp >= options.sinceTimestamp);
        }
        return {
            nodes: nodes.sort((a, b) => (b.score ?? 0) - (a.score ?? 0)).slice(0, 10),
            queryTimeMs: Date.now() - start
        };
    }
    getRecentNodes(since) {
        const sources = ['vscode', 'slack', 'gmail', 'notion', 'github'];
        let allRecent = [];
        for (const source of sources) {
            allRecent = allRecent.concat(this.graphStore.findBySource(source, since, this.encryptionKey));
        }
        return allRecent.sort((a, b) => b.timestamp - a.timestamp);
    }
}
//# sourceMappingURL=index.js.map