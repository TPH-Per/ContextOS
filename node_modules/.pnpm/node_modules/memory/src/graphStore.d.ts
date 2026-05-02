import type { ContextNode } from './vectorStore.js';
export interface EventRecord {
    id: string;
    source: string;
    type: string;
    payload: any;
    timestamp: number;
    sessionId: string;
}
export declare class GraphStore {
    private nodes;
    private edges;
    private events;
    constructor();
    private load;
    private save;
    addNode(node: ContextNode, encryptionKey: Buffer): void;
    addEdge(fromId: string, toId: string, relation: string, weight: number): void;
    addEvent(event: EventRecord): void;
    getEvents(since: number, sources: string[], limit: number): EventRecord[];
    getRelated(nodeId: string, depth: number, encryptionKey: Buffer): ContextNode[];
    findBySource(source: string, sinceTimestamp: number, encryptionKey: Buffer): ContextNode[];
    private mapRowToNode;
    close(): void;
}
//# sourceMappingURL=graphStore.d.ts.map