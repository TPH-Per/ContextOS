export interface RawEvent {
  content: string;
  source: string;
  appContext: string;
  timestamp: number;
  sessionId: string;
}

export abstract class ContextOSAdapter {
  abstract connect(): Promise<void>;
  abstract onEvent(event: RawEvent): Promise<void>;
  
  protected async sendToDaemon(event: any, socketPath: string) {
    const { createConnection } = await import('node:net');
    return new Promise((resolve, reject) => {
      try {
        const conn = createConnection(socketPath);
        conn.write(JSON.stringify({
          jsonrpc: '2.0',
          method: 'ingest',
          params: [event],
          id: Date.now()
        }) + '\n');
        conn.on('data', () => {
          conn.end();
          resolve(true);
        });
        conn.on('error', reject);
      } catch (err) {
        reject(err);
      }
    });
  }
}
