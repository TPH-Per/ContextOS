import { type ContextNode } from './vectorStore.js';
export type AppSource = 'vscode' | 'slack' | 'gmail' | 'notion' | 'github';
export interface RawEvent {
    content: string;
    source: AppSource;
    appContext: string;
    timestamp: number;
    sessionId: string;
}
export interface RecallOptions {
    topK?: number;
    minScore?: number;
}
export interface RecallResult {
    nodes: ContextNode[];
    query: string;
}
export declare class MemoryCore {
    private vectorStore;
    private graphStore;
    private seenHashes;
    constructor(encryptionKey: Buffer);
    init(): Promise<void>;
    ingest(event: RawEvent): Promise<string>;
    getRecentNodes(since: number): ContextNode[];
    recall(query: string, options?: RecallOptions): Promise<RecallResult>;
}
