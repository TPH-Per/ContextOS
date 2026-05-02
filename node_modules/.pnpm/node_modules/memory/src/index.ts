import { VectorStore, type ContextNode, type NodeMetadata } from './vectorStore.js';
import { GraphStore } from './graphStore.js';
import { createHash } from 'node:crypto';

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

export class MemoryCore {
  private vectorStore: VectorStore;
  private graphStore: GraphStore;
  private seenHashes: Set<string> = new Set();

  constructor(encryptionKey: Buffer) {
    this.vectorStore = new VectorStore(encryptionKey);
    this.graphStore = new GraphStore(encryptionKey);
  }

  async init() {
    await this.vectorStore.init();
    // Seen hashes could be populated from existing nodes if needed
  }

  async ingest(event: RawEvent): Promise<string> {
    const hash = createHash('sha256').update(event.content).digest('hex');
    if (this.seenHashes.has(hash)) {
      // In a real system, we might want to find the existing node ID
      // For MVP, we just skip duplicate content
      return 'duplicate';
    }
    this.seenHashes.add(hash);

    const id = await this.vectorStore.addNode(event.content, {
      source: event.source,
      timestamp: event.timestamp,
      appContext: event.appContext,
    });

    const node: ContextNode = {
      id,
      content: event.content,
      source: event.source,
      timestamp: event.timestamp,
      appContext: event.appContext,
      tags: [],
    };

    this.graphStore.addNode(node);

    // Auto-link to recent nodes from same source
    const recentNodes = this.graphStore.findBySource(event.source, event.timestamp - 10 * 60 * 1000); // last 10 mins
    for (const recent of recentNodes) {
      if (recent.id !== id) {
        // Link based on temporal proximity for MVP
        this.graphStore.addEdge(id, recent.id, 'temporal', 0.8);
        this.graphStore.addEdge(recent.id, id, 'temporal', 0.8);
      }
    }

    return id;
  }

  getRecentNodes(since: number): ContextNode[] {
    // We'll use the graph store to find recent nodes from any source
    const sources: AppSource[] = ['vscode', 'slack', 'gmail', 'notion', 'github'];
    let allRecent: ContextNode[] = [];
    for (const source of sources) {
      allRecent = allRecent.concat(this.graphStore.findBySource(source, since));
    }
    return allRecent.sort((a, b) => b.timestamp - a.timestamp);
  }

  async recall(query: string, options: RecallOptions = {}): Promise<RecallResult> {
    const topK = options.topK || 5;
    
    // 1. Vector Search
    const vectorResults = await this.vectorStore.searchSimilar(query, topK);
    
    const resultNodesMap = new Map<string, ContextNode>();
    vectorResults.forEach(n => resultNodesMap.set(n.id, n));

    // 2. Graph Traversal from vector results
    for (const vNode of vectorResults) {
      const related = this.graphStore.getRelated(vNode.id, 2);
      related.forEach(n => {
        if (!resultNodesMap.has(n.id)) {
          resultNodesMap.set(n.id, n);
        }
      });
    }

    // Merge and return
    return {
      nodes: Array.from(resultNodesMap.values()).slice(0, 10), // Limit to top 10
      query
    };
  }
}
