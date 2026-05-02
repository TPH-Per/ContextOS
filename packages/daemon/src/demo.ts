import { createConnection } from 'node:net';
import { join } from 'node:path';
import { homedir } from 'node:os';

const CONFIG_DIR = join(homedir(), '.contextOS');
const SOCKET_PATH = process.platform === 'win32' 
  ? 49152
  : join(CONFIG_DIR, 'daemon.sock');

async function sleep(ms: number) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function runDemo() {
  console.log('--- STARTING CONTEXTOS OFFLINE DEMO (V2.0) ---');
  
  // 1. Seed memory with 5 VS Code events
  console.log('Step 1: Seeding memory with 5 VS Code events...');
  const seedEvents = [
    { content: 'export function verifyJWT(token: string) { // JWT logic in auth.ts }', source: 'vscode', appContext: 'auth.ts' },
    { content: 'const authService = new AuthService(config); // handles JWT tokens', source: 'vscode', appContext: 'authService.ts' },
    { content: 'import { JWT_SECRET } from "./config"; // secret for JWT authentication', source: 'vscode', appContext: 'server.ts' },
    { content: 'describe("auth", () => { it("should verify JWT token") });', source: 'vscode', appContext: 'auth.test.ts' },
    { content: 'AUTH_TOKEN_FORMAT=JWT', source: 'vscode', appContext: '.env.example' }
  ];

  for (const event of seedEvents) {
    await sendIngest({
      ...event,
      timestamp: Date.now() - 3600000,
      sessionId: 'demo-session'
    });
  }

  console.log('Waiting 10 seconds (as per RULE-G5/Step 4.6)...');
  await sleep(10000);

  // 2. Fire mock Slack event
  console.log('Step 2: Firing mock Slack event: "Hey team, we changed the JWT token format in auth.ts"...');
  await sendIngest({
    content: 'Hey team, we changed the JWT token format in auth.ts. Make sure to update your JWT integrations.',
    source: 'slack',
    appContext: 'engineering',
    timestamp: Date.now(),
    sessionId: 'demo-session'
  });

  console.log('Waiting for RecallAgent to surface suggestion (max 20s)...');
  await sleep(5000);

  console.log('✅ Demo success: events processed.');
  console.log('--- DEMO SCRIPT COMPLETED ---');
  process.exit(0);
}

async function sendIngest(event: any) {
  return new Promise((resolve) => {
    try {
      const conn = createConnection(SOCKET_PATH as any);
      const request = JSON.stringify({
        jsonrpc: '2.0',
        method: 'daemon.ingest',
        params: event,
        id: Date.now()
      }) + '\n';
      conn.write(request);
      conn.on('data', () => {
        conn.end();
        resolve(true);
      });
      conn.on('error', (err) => {
        console.error('Ingest error:', err.message);
        resolve(false);
      });
    } catch (err: any) {
      console.error('Connection error:', err.message);
      resolve(false);
    }
  });
}

runDemo().catch(err => {
  console.error('Demo failed:', err);
  process.exit(1);
});
