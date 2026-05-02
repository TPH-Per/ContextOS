import pkg from '@slack/bolt';
const { App } = pkg;
import { createConnection } from 'node:net';
import { join } from 'node:path';
import { homedir } from 'node:os';
import { shouldFilter, resolveMentions } from './filter.js';

const CONFIG_DIR = join(homedir(), '.contextOS');
const SOCKET_PATH = process.platform === 'win32' 
  ? join('\\\\.\\pipe\\', 'contextOS-daemon')
  : join(CONFIG_DIR, 'daemon.sock');

export async function startSlackAdapter(config: { token: string, appToken: string }) {
  const app = new App({
    token: config.token,
    appToken: config.appToken,
    socketMode: true,
  });

  app.message(async ({ message, client }: any) => {
    if (shouldFilter(message)) return;

    const content = await resolveMentions(message.text, client);
    
    const event = {
      jsonrpc: '2.0',
      method: 'ingest',
      params: [{
        content,
        source: 'slack',
        appContext: message.channel,
        timestamp: Math.floor(parseFloat(message.ts) * 1000),
        sessionId: message.team
      }],
      id: Date.now()
    };

    sendToDaemon(event);
  });

  await app.start();
  console.log('Slack adapter is running with Socket Mode');
}

function sendToDaemon(event: any) {
  try {
    const conn = createConnection(SOCKET_PATH);
    conn.write(JSON.stringify(event) + '\n');
    conn.end();
  } catch (err) {
    console.error('Failed to send Slack event to daemon:', err);
  }
}
