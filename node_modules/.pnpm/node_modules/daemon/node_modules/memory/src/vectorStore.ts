import { pipeline, type FeatureExtractionPipeline, env } from '@xenova/transformers';
import { existsSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { homedir } from 'node:os';
import { encryptNode, decryptNode, type EncryptedNode } from './crypto.js';
import { v4 as uuidv4 } from 'uuid';

// Disable sharp to avoid native module issues
(env as any).use_sharp = false;

const CONFIG_DIR = join(homedir(), '.contextOS');
const MODELS_DIR = join(CONFIG_DIR, 'models');
const INDEX_PATH = join(CONFIG_DIR, 'vector.index.json'); // Use JSON for pure JS fallback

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

interface StoredNode {
  metadata: NodeMetadata;
  encryptedContent: EncryptedNode;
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
  return dotProduct / (mA * mB);
}

export class VectorStore {
  private extractor: FeatureExtractionPipeline | null = null;
  private nodes: StoredNode[] = [];
  private encryptionKey: Buffer;

  constructor(encryptionKey: Buffer) {
    this.encryptionKey = encryptionKey;
  }

  async init() {
    if (!existsSync(CONFIG_DIR)) {
      mkdirSync(CONFIG_DIR, { recursive: true });
    }
    if (!existsSync(MODELS_DIR)) {
      mkdirSync(MODELS_DIR, { recursive: true });
    }

    this.extractor = await pipeline('feature-extraction', 'Xenova/all-MiniLM-L6-v2', {
      cache_dir: MODELS_DIR
    });

    if (existsSync(INDEX_PATH)) {
      this.nodes = JSON.parse(readFileSync(INDEX_PATH, 'utf8'));
    }
  }

  async addNode(content: string, metadata: Partial<NodeMetadata>): Promise<string> {
    if (!this.extractor) throw new Error('VectorStore not initialized');

    const id = metadata.id || uuidv4();
    const fullMetadata: NodeMetadata = {
      id,
      source: metadata.source || 'vscode',
      timestamp: metadata.timestamp || Date.now(),
      appContext: metadata.appContext || '',
      tags: metadata.tags || [],
    };

    const output = await this.extractor(content, { pooling: 'mean', normalize: true });
    const embedding = Array.from(output.data as Float32Array);

    const encryptedContent = encryptNode(content, this.encryptionKey);
    
    this.nodes.push({ metadata: fullMetadata, encryptedContent, embedding });

    this.save();
    return id;
  }

  async searchSimilar(query: string, topK: number): Promise<ContextNode[]> {
    if (!this.extractor) throw new Error('VectorStore not initialized');

    const output = await this.extractor(query, { pooling: 'mean', normalize: true });
    const queryEmbedding = Array.from(output.data as Float32Array);

    const scoredNodes = this.nodes.map(node => ({
      node,
      score: cosineSimilarity(queryEmbedding, node.embedding)
    }));

    scoredNodes.sort((a, b) => b.score - a.score);

    return scoredNodes.slice(0, topK).map(({ node }) => {
      const content = decryptNode(node.encryptedContent, this.encryptionKey);
      return {
        ...node.metadata,
        content
      };
    });
  }

  private save() {
    writeFileSync(INDEX_PATH, JSON.stringify(this.nodes));
  }
}
