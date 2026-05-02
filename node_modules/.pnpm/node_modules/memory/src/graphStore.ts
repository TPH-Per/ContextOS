import { encryptNode, decryptNode, type EncryptedNode } from './crypto.js';
import type { ContextNode, AppSource } from './vectorStore.js';
import { existsSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { homedir } from 'node:os';

const CONFIG_DIR = join(homedir(), '.contextOS');
const DB_PATH = join(CONFIG_DIR, 'graph.json'); // JS Fallback

interface Edge {
  fromId: string;
  toId: string;
  relation: string;
  weight: number;
}

export interface EventRecord {
  id: string;
  source: string;
  type: string;
  payload: any;
  timestamp: number;
  sessionId: string;
}

export class GraphStore {
  private nodes: Map<string, any> = new Map();
  private edges: Edge[] = [];
  private events: EventRecord[] = []; // PATCH-002: Metadata only, no content

  constructor() {
    if (!existsSync(CONFIG_DIR)) {
      mkdirSync(CONFIG_DIR, { recursive: true, mode: 0o700 });
    }
    this.load();
  }

  private load() {
    if (existsSync(DB_PATH)) {
      try {
        const data = JSON.parse(readFileSync(DB_PATH, 'utf8'));
        this.nodes = new Map(data.nodes);
        this.edges = data.edges;
        this.events = data.events || [];
      } catch (e) {
        // Ignore
      }
    }
  }

  private save() {
    const data = {
      nodes: Array.from(this.nodes.entries()),
      edges: this.edges,
      events: this.events
    };
    writeFileSync(DB_PATH, JSON.stringify(data), { mode: 0o600 });
  }

  addNode(node: ContextNode, encryptionKey: Buffer): void {
    const enc = encryptNode(node.content, encryptionKey);
    const storedNode = {
      id: node.id,
      encrypted_iv: enc.iv,
      encrypted_ct: enc.ciphertext,
      encrypted_tag: enc.tag,
      source: node.source,
      timestamp: node.timestamp,
      app_context: node.appContext,
      content_hash: node.contentHash,
      tags: JSON.stringify(node.tags)
    };
    this.nodes.set(node.id, storedNode);
    this.save();
  }

  addEdge(fromId: string, toId: string, relation: string, weight: number): void {
    this.edges = this.edges.filter(e => !(e.fromId === fromId && e.toId === toId && e.relation === relation));
    this.edges.push({ fromId, toId, relation, weight });
    this.save();
  }

  // PATCH-002: Add event
  addEvent(event: EventRecord): void {
    this.events.push(event);
    this.save();
  }

  // PATCH-002: Get events
  getEvents(since: number, sources: string[], limit: number): EventRecord[] {
    return this.events
      .filter(e => e.timestamp >= since && sources.includes(e.source))
      .sort((a, b) => b.timestamp - a.timestamp)
      .slice(0, limit);
  }

  getRelated(nodeId: string, depth: number, encryptionKey: Buffer): ContextNode[] {
    const relatedIds = new Set<string>();
    let currentLevel = new Set([nodeId]);

    for (let d = 0; d < depth; d++) {
      const nextLevel = new Set<string>();
      for (const id of currentLevel) {
        for (const edge of this.edges) {
          if (edge.fromId === id) {
            nextLevel.add(edge.toId);
            relatedIds.add(edge.toId);
          }
        }
      }
      currentLevel = nextLevel;
      if (currentLevel.size === 0) break;
    }

    relatedIds.delete(nodeId);

    const results: ContextNode[] = [];
    for (const id of relatedIds) {
      const row = this.nodes.get(id);
      if (row) {
        results.push(this.mapRowToNode(row, encryptionKey));
      }
    }
    return results.sort((a, b) => b.timestamp - a.timestamp);
  }

  findBySource(source: string, sinceTimestamp: number, encryptionKey: Buffer): ContextNode[] {
    const results: ContextNode[] = [];
    for (const node of this.nodes.values()) {
      if (node.source === source && node.timestamp >= sinceTimestamp) {
        results.push(this.mapRowToNode(node, encryptionKey));
      }
    }
    return results.sort((a, b) => b.timestamp - a.timestamp);
  }

  private mapRowToNode(row: any, key: Buffer): ContextNode {
    const content = decryptNode({ iv: row.encrypted_iv, ciphertext: row.encrypted_ct, tag: row.encrypted_tag }, key);
    return {
      id: row.id,
      content,
      source: row.source as AppSource,
      timestamp: row.timestamp,
      appContext: row.app_context,
      contentHash: row.content_hash,
      tags: JSON.parse(row.tags)
    };
  }

  close() {}
}
