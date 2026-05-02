import { appendFileSync } from 'node:fs';
import { join } from 'node:path';
import { homedir } from 'node:os';
import { formatRecallSuggestion } from './llm.js';
import type { ContextNode } from 'memory/vectorStore.js';
import { ipcCall } from '@contextOS/shared';
import type { AgentEvent } from './types.js';

const CONFIG_DIR = join(homedir(), '.contextOS');
const ERROR_LOG = join(CONFIG_DIR, 'error.log');

export class RecallAgent {
  private lastPollTime = Date.now();
  private isRunning = true;

  async start() {
    console.log('RecallAgent started...');
    while (this.isRunning) {
      try {
        await this.poll();
      } catch (error) {
        console.error('RecallAgent poll error:', error);
      }
      await new Promise(resolve => setTimeout(resolve, 15000));
    }
  }

  private async poll() {
    const now = Date.now();
    console.log(`Polling daemon for events since ${this.lastPollTime}...`);
    
    // PATCH-003: Implement fetchNewEvents
    const events = await this.fetchNewEvents(this.lastPollTime);
    this.lastPollTime = now;

    if (!events || events.length === 0) {
      console.log('No new events found.');
      return;
    }

    console.log(`Processing ${events.length} new events...`);
    for (const event of events) {
      let query: string | null = null;

      if (event.source === 'vscode') {
        if (event.type === 'FILE_SWITCH' || event.type === 'FILE_SAVE') {
          query = event.payload.content ? event.payload.content.slice(0, 500) : (event.payload.filePath + ' ' + (event.payload.language || ''));
        }
      } else if (event.source === 'slack') {
        query = event.payload.text || null;
      }

      if (query) {
        console.log(`Triggering recall for query: ${query}`);
        await this.triggerRecall(query);
      }
    }
  }

  // PATCH-003: fetchNewEvents exact implementation
  private async fetchNewEvents(since: number): Promise<AgentEvent[]> {
    try {
      const response = await ipcCall<{ events: AgentEvent[], count: number }>('daemon.events', {
        since,
        sources: ['vscode', 'slack'],
        limit: 50
      });
      return response.events as AgentEvent[];
    } catch (err) {
      // Log but never throw — agent loop must be resilient
      appendFileSync(ERROR_LOG, `[RecallAgent] fetchNewEvents failed: ${String(err)}\n`);
      return [];
    }
  }

  private async triggerRecall(query: string) {
    try {
      const recallResult = await ipcCall<any>('daemon.recall', { query, options: { topK: 5, minScore: 0.6 } });
      
      if (recallResult && recallResult.nodes && recallResult.nodes.length > 0) {
        const nodes = recallResult.nodes.filter((n: ContextNode) => n.content !== query);
        console.log(`Found ${nodes.length} relevant nodes (excluding self).`);
        
        if (nodes.length > 0) {
          const suggestion = await formatRecallSuggestion(nodes);
          await ipcCall('daemon.suggest', { summary: suggestion });
        }
      } else {
        console.log('No relevant nodes found in recall.');
      }
    } catch (err) {
      appendFileSync(ERROR_LOG, `[RecallAgent] triggerRecall failed: ${String(err)}\n`);
    }
  }
}

if (process.argv[1]?.includes('recallAgent')) {
  const agent = new RecallAgent();
  agent.start().catch(console.error);
}
