import { createConnection } from 'node:net';
import { join } from 'node:path';
import { homedir } from 'node:os';
import { spawn } from 'node:child_process';

const SOCKET_PATH = process.platform === 'win32' 
  ? join('\\\\.\\pipe\\', 'contextOS-daemon')
  : join(homedir(), '.contextOS', 'daemon.sock');

async function runDemo() {
  console.log('--- STARTING CONTEXTOS DEMO ---');
  
  // 1. Seed VS Code memory
  console.log('Step 1: Seeding VS Code context (auth.ts)...');
  await sendIngest({
    content: JSON.stringify({ filePath: 'src/auth/auth.ts', content: 'export class AuthManager { ... }', language: 'typescript' }),
    source: 'vscode',
    appContext: 'src/auth/auth.ts',
    timestamp: Date.now() - 120000,
    sessionId: 'demo-s1'
  });

  await new Promise(resolve => setTimeout(resolve, 1000));

  // 2. Fire mock Slack event
  console.log('Step 2: Incoming Slack message: "JWT changes in auth"...');
  await sendIngest({
    content: 'Hey, I just updated the JWT handling in auth.ts. Make sure to check the new tokens.',
    source: 'slack',
    appContext: 'engineering',
    timestamp: Date.now(),
    sessionId: 'demo-s1'
  });

  console.log('Demo events sent. Check RecallAgent output or VS Code sidebar.');
  console.log('--- DEMO SCRIPT COMPLETED ---');
}

async function sendIngest(event: any) {
  return new Promise((resolve) => {
    try {
      const conn = createConnection(SOCKET_PATH);
      const request = JSON.stringify({
        jsonrpc: '2.0',
        method: 'ingest',
        params: [event],
        id: Date.now()
      }) + '\n';
      conn.write(request);
      conn.on('data', () => {
        conn.end();
        resolve(true);
      });
      conn.on('error', () => resolve(false));
    } catch {
      resolve(false);
    }
  });
}

runDemo().catch(console.error);
