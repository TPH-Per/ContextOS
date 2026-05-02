import { type ContextNode, type AppSource } from './vectorStore.js';
import { type EventRecord } from './graphStore.js';
export type { AppSource, ContextNode, EventRecord };
export interface RawEvent {
    content: string;
    source: AppSource;
    appContext: string;
    timestamp: number;
    sessionId: string;
    type?: string;
}
export interface IngestResult {
    nodeId: string;
    deduplicated: boolean;
    autoLinkedTo: string[];
}
export interface RecallOptions {
    topK: number;
    minScore: number;
    sinceTimestamp?: number;
}
export interface RecallResult {
    nodes: ContextNode[];
    queryTimeMs: number;
}
export declare class MemoryCore {
    private vectorStore;
    private graphStore;
    private encryptionKey;
    private hashToId;
    constructor(encryptionKey: Buffer);
    init(): Promise<void>;
    ingest(event: RawEvent): Promise<IngestResult>;
    recall(query: string, options: RecallOptions): Promise<RecallResult>;
    getRecentNodes(since: number): ContextNode[];
    getEvents(since: number, sources: string[], limit: number): EventRecord[];
}
//# sourceMappingURL=index.d.ts.map