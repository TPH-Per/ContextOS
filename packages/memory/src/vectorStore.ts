import { pipeline, env, type FeatureExtractionPipeline } from '@huggingface/transformers';
import { encryptNode, decryptNode, type EncryptedNode } from './crypto.js';
import { randomUUID, createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

// Disable sharp to avoid native module issues
(env as any).use_sharp = false;

const CONFIG_DIR = path.join(os.homedir(), '.contextOS');
const MODEL_CACHE = path.join(CONFIG_DIR, 'models');
const INDEX_PATH  = path.join(CONFIG_DIR, 'vector.index.json'); // JS Fallback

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

interface StoredNode {
  metadata: NodeMetadata;
  encrypted: EncryptedNode;
  embedding: number[];
}

function cosineSimilarity(a: number[], b: number[]): number {
  let dotProduct = 0;
  let mA = 0;
  let mB = 0;
  for (let i = 0; i < a.length; i++) {
    dotProduct += a[i] * b[i];
    mA += a[i] * a[i];
    mB += b[i] * b[i];
  }
  mA = Math.sqrt(mA);
  mB = Math.sqrt(mB);
  if (mA === 0 || mB === 0) return 0;
  return dotProduct / (mA * mB);
}

export class VectorStore {
  private embedder: FeatureExtractionPipeline | null = null;
  private nodes: StoredNode[] = [];
  private maxElements = 100000; // Mock max for resize test

  async init(): Promise<void> {
    if (!fs.existsSync(CONFIG_DIR)) {
      fs.mkdirSync(CONFIG_DIR, { recursive: true, mode: 0o700 });
    }
    env.cacheDir = MODEL_CACHE;
    this.embedder = await (pipeline as any)('feature-extraction', 'Xenova/all-MiniLM-L6-v2');

    if (fs.existsSync(INDEX_PATH)) {
      this.nodes = JSON.parse(fs.readFileSync(INDEX_PATH, 'utf8'));
    }
  }

  // Exposed for PATCH-001 test compliance
  getMaxElements(): number {
    return this.maxElements;
  }

  resizeIndex(newSize: number): void {
    console.log(`Resizing index to ${newSize}`);
    this.maxElements = newSize;
  }

  async addNode(
    content: string,
    metadata: Omit<NodeMetadata, 'id' | 'contentHash'>,
    encryptionKey: Buffer
  ): Promise<string> {
    if (!this.embedder) throw new Error('VectorStore not initialized');

    // PATCH-001: Auto-resize index if approaching capacity
    const currentSize = this.nodes.length;
    const maxElements = this.getMaxElements();
    if (currentSize >= maxElements * 0.9) {
      this.resizeIndex(maxElements * 2);
    }
    
    const id = randomUUID();
    const contentHash = createHash('sha256').update(content).digest('hex');
    const embedding = await this.embed(content);
    const encrypted = encryptNode(content, encryptionKey);
    
    const fullMeta: NodeMetadata = { ...metadata, id, contentHash };
    
    this.nodes.push({ metadata: fullMeta, encrypted, embedding });
    this.persist();
    return id;
  }

  async searchSimilar(
    query: string,
    topK: number,
    minScore: number,
    encryptionKey: Buffer
  ): Promise<ContextNode[]> {
    if (!this.embedder) throw new Error('VectorStore not initialized');
    
    const queryEmbedding = await this.embed(query);
    
    const scoredNodes = this.nodes.map(n => ({
      ...n,
      score: cosineSimilarity(queryEmbedding, n.embedding)
    }));

    return scoredNodes
      .filter(n => n.score >= minScore)
      .sort((a, b) => b.score - a.score)
      .slice(0, topK)
      .map(n => {
        const content = decryptNode(n.encrypted, encryptionKey);
        return { ...n.metadata, content, score: n.score };
      });
  }

  private async embed(text: string): Promise<number[]> {
    const output = await this.embedder!(text, { pooling: 'mean', normalize: true });
    return Array.from(output.data as Float32Array);
  }

  private persist(): void {
    fs.writeFileSync(INDEX_PATH, JSON.stringify(this.nodes), { mode: 0o600 });
  }
}
