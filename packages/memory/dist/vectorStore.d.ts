export interface NodeMetadata {
    id: string;
    source: 'vscode' | 'slack' | 'gmail' | 'notion' | 'github';
    timestamp: number;
    appContext: string;
    tags: string[];
}
export interface ContextNode extends NodeMetadata {
    content: string;
}
export declare class VectorStore {
    private extractor;
    private nodes;
    private encryptionKey;
    constructor(encryptionKey: Buffer);
    init(): Promise<void>;
    addNode(content: string, metadata: Partial<NodeMetadata>): Promise<string>;
    searchSimilar(query: string, topK: number): Promise<ContextNode[]>;
    private save;
}
