export type AppSource = 'vscode' | 'slack' | 'gmail' | 'notion' | 'github';
export interface NodeMetadata {
    id: string;
    source: AppSource;
    timestamp: number;
    appContext: string;
    tags: string[];
    contentHash: string;
}
export interface ContextNode extends NodeMetadata {
    content: string;
    score?: number;
}
export declare class VectorStore {
    private embedder;
    private nodes;
    private maxElements;
    init(): Promise<void>;
    getMaxElements(): number;
    resizeIndex(newSize: number): void;
    addNode(content: string, metadata: Omit<NodeMetadata, 'id' | 'contentHash'>, encryptionKey: Buffer): Promise<string>;
    searchSimilar(query: string, topK: number, minScore: number, encryptionKey: Buffer): Promise<ContextNode[]>;
    private embed;
    private persist;
}
//# sourceMappingURL=vectorStore.d.ts.map