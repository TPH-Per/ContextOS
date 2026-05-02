import type { ContextNode } from './vectorStore.js';
export declare class GraphStore {
    private nodes;
    private edges;
    private encryptionKey;
    constructor(encryptionKey: Buffer);
    private load;
    private save;
    addNode(node: ContextNode): void;
    addEdge(fromId: string, toId: string, relation: string, weight: number): void;
    getRelated(nodeId: string, depth: number): ContextNode[];
    findBySource(source: string, since: number): ContextNode[];
    private mapRowToNode;
    close(): void;
}
