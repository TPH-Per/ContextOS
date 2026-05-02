import { VectorStore, type ContextNode, type AppSource } from './vectorStore.js';
import { GraphStore, type EventRecord } from './graphStore.js';
import { createHash, randomUUID } from 'node:crypto';

export type { AppSource, ContextNode, EventRecord };

export interface RawEvent {
  content: string;
  source: AppSource;
  appContext: string;
  timestamp: number;
  sessionId: string;
  type?: string; // Optional type for metadata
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

export class MemoryCore {
  private vectorStore: VectorStore;
  private graphStore: GraphStore;
  private encryptionKey: Buffer;
  private hashToId: Map<string, string> = new Map();

  constructor(encryptionKey: Buffer) {
    this.encryptionKey = encryptionKey;
    this.vectorStore = new VectorStore();
    this.graphStore = new GraphStore();
  }

  async init(): Promise<void> {
    await this.vectorStore.init();
  }

  async ingest(event: RawEvent): Promise<IngestResult> {
    const hash = createHash('sha256').update(event.content).digest('hex');
    
    // PATCH-002: Always add to events table (metadata only)
    const eventId = randomUUID();
    this.graphStore.addEvent({
      id: eventId,
      source: event.source,
      type: event.type || 'UNKNOWN',
      payload: { appContext: event.appContext },
      timestamp: event.timestamp,
      sessionId: event.sessionId
    });

    if (this.hashToId.has(hash)) {
      return { nodeId: this.hashToId.get(hash)!, deduplicated: true, autoLinkedTo: [] };
    }

    const nodeId = await this.vectorStore.addNode(event.content, {
      source: event.source,
      timestamp: event.timestamp,
      appContext: event.appContext,
      tags: [],
    }, this.encryptionKey);

    const node: ContextNode = {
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

    // Auto-linking rule
    const similar = await this.vectorStore.searchSimilar(event.content, 5, 0.75, this.encryptionKey);
    const linkedIds: string[] = [];
    for (const sNode of similar) {
      if (sNode.id !== nodeId) {
        this.graphStore.addEdge(nodeId, sNode.id, 'related', sNode.score || 0.75);
        this.graphStore.addEdge(sNode.id, nodeId, 'related', sNode.score || 0.75);
        linkedIds.push(sNode.id);
      }
    }

    return { nodeId, deduplicated: false, autoLinkedTo: linkedIds };
  }

  async recall(query: string, options: RecallOptions): Promise<RecallResult> {
    const start = Date.now();
    const vectorNodes = await this.vectorStore.searchSimilar(query, options.topK, options.minScore, this.encryptionKey);
    
    const resultNodesMap = new Map<string, ContextNode>();
    vectorNodes.forEach(n => resultNodesMap.set(n.id, n));

    for (const vNode of vectorNodes) {
      const related = this.graphStore.getRelated(vNode.id, 2, this.encryptionKey);
      for (const rNode of related) {
        if (!resultNodesMap.has(rNode.id)) {
          resultNodesMap.set(rNode.id, rNode);
        }
      }
    }

    let nodes = Array.from(resultNodesMap.values());
    if (options.sinceTimestamp) {
      nodes = nodes.filter(n => n.timestamp >= options.sinceTimestamp!);
    }

    return {
      nodes: nodes.sort((a, b) => (b.score ?? 0) - (a.score ?? 0)).slice(0, 10),
      queryTimeMs: Date.now() - start
    };
  }

  getRecentNodes(since: number): ContextNode[] {
    const sources: AppSource[] = ['vscode', 'slack', 'gmail', 'notion', 'github'];
    let allRecent: ContextNode[] = [];
    for (const source of sources) {
      allRecent = allRecent.concat(this.graphStore.findBySource(source, since, this.encryptionKey));
    }
    return allRecent.sort((a, b) => b.timestamp - a.timestamp);
  }

  // PATCH-002: Exposed for daemon.events
  getEvents(since: number, sources: string[], limit: number): EventRecord[] {
    return this.graphStore.getEvents(since, sources, limit);
  }
}
