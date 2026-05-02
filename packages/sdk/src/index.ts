export type AppSource = 'vscode' | 'slack' | 'gmail' | 'notion' | 'github';

export interface RawEvent {
  content: string;
  source: AppSource;
  appContext: string;
  timestamp: number;
  sessionId: string;
}

export interface IngestResult {
  nodeId: string;
  deduplicated: boolean;
}

export interface ContextNode extends RawEvent {
  id: string;
  score?: number;
}

export abstract class ContextOSAdapter {
  abstract onEvent(event: RawEvent): void;
  abstract connect(): Promise<void>;
  abstract disconnect(): Promise<void>;

  protected async sendToDaemon(event: RawEvent, socketPath: string | number): Promise<IngestResult> {
    const { createConnection } = await import('node:net');
    return new Promise((resolve, reject) => {
      try {
        const conn = createConnection(socketPath as any);
        const request = JSON.stringify({
          jsonrpc: '2.0',
          method: 'daemon.ingest',
          params: event,
          id: Date.now()
        }) + '\n';

        conn.write(request);
        conn.on('data', (data) => {
          const res = JSON.parse(data.toString());
          if (res.error) reject(new Error(res.error.message));
          else resolve(res.result);
          conn.end();
        });
        conn.on('error', reject);
      } catch (err) {
        reject(err);
      }
    });
  }

  protected shouldSend(event: RawEvent): boolean {
    // Default filter logic (Step 6.2)
    return event.content.length >= 20 && event.content.length <= 2000;
  }
}
