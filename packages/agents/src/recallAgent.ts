import jayson from 'jayson/promise/index.js';
import { createConnection } from 'node:net';
import { join } from 'node:path';
import { homedir } from 'node:os';
import { formatRecallSuggestion } from './llm.js';
import type { ContextNode } from 'memory/vectorStore';

const CONFIG_DIR = join(homedir(), '.contextOS');
const SOCKET_PATH = process.platform === 'win32' 
  ? join('\\\\.\\pipe\\', 'contextOS-daemon')
  : join(CONFIG_DIR, 'daemon.sock');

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
    const events = await this.callDaemon('getRecentEvents', { since: this.lastPollTime });
    this.lastPollTime = now;

    if (!events || events.length === 0) {
      console.log('No new events found.');
      return;
    }

    console.log(`Processing ${events.length} new events...`);
    for (const event of events) {
      let query: string | null = null;
      let payload: any = {};
      try {
        payload = JSON.parse(event.content);
      } catch {
        payload = { text: event.content };
      }

      if (event.source === 'vscode') {
        if (payload.filePath) {
          query = payload.content ? payload.content.slice(0, 500) : (payload.filePath + ' ' + (payload.language || ''));
        }
      } else if (event.source === 'slack') {
        query = payload.text;
      }

      if (query) {
        console.log(`Triggering recall for query: ${query}`);
        await this.triggerRecall(query);
      }
    }
  }

  private async triggerRecall(query: string) {
    const recallResult = await this.callDaemon('recall', { query, options: { topK: 5 } });
    
    if (recallResult && recallResult.nodes && recallResult.nodes.length > 0) {
      const nodes = recallResult.nodes.filter((n: ContextNode) => n.content !== query);
      console.log(`Found ${nodes.length} relevant nodes (excluding self).`);
      
      if (nodes.length > 0) {
        const suggestion = await formatRecallSuggestion(nodes);
        console.log('RecallAgent Suggestion:', suggestion);
      }
    } else {
      console.log('No relevant nodes found in recall.');
    }
  }

  private async callDaemon(method: string, params: any): Promise<any> {
    return new Promise((resolve, reject) => {
      try {
        const conn = createConnection(SOCKET_PATH);
        const request = JSON.stringify({
          jsonrpc: '2.0',
          method,
          params: [params],
          id: Date.now()
        }) + '\n';

        conn.write(request);
        conn.on('data', (data) => {
          try {
            const res = JSON.parse(data.toString());
            resolve(res.result);
          } catch {
            resolve(null);
          }
          conn.end();
        });
        conn.on('error', (err) => {
          reject(err);
        });
      } catch (err) {
        reject(err);
      }
    });
  }
}

if (process.argv[1] && (process.argv[1].endsWith('recallAgent.js') || process.argv[1].endsWith('recallAgent.ts'))) {
  const agent = new RecallAgent();
  agent.start().catch(console.error);
}
