import type { ContextNode } from './vectorStore.js';
export declare class GraphStore {
    private nodes;
    private edges;
    constructor();
    private load;
    private save;
    addNode(node: ContextNode, encryptionKey: Buffer): void;
    addEdge(fromId: string, toId: string, relation: string, weight: number): void;
    getRelated(nodeId: string, depth: number, encryptionKey: Buffer): ContextNode[];
    findBySource(source: string, sinceTimestamp: number, encryptionKey: Buffer): ContextNode[];
    private mapRowToNode;
    close(): void;
}
//# sourceMappingURL=graphStore.d.ts.map