// @ts-ignore
import { ipcCall } from '@contextOS/shared';

async function sleep(ms: number) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function runDemo() {
  console.log('--- STARTING CONTEXTOS OFFLINE DEMO (V2.0) ---');
  
  // 1. Seed memory with 5 VS Code events
  console.log('Step 1: Seeding memory with 5 VS Code events...');
  const seedEvents = [
    { content: 'export function verifyJWT(token: string) { // JWT logic in auth.ts }', source: 'vscode', appContext: 'auth.ts', type: 'FILE_SAVE' },
    { content: 'const authService = new AuthService(config); // handles JWT tokens', source: 'vscode', appContext: 'authService.ts', type: 'FILE_SAVE' },
    { content: 'import { JWT_SECRET } from "./config"; // secret for JWT authentication', source: 'vscode', appContext: 'server.ts', type: 'FILE_SAVE' },
    { content: 'describe("auth", () => { it("should verify JWT token") });', source: 'vscode', appContext: 'auth.test.ts', type: 'FILE_SAVE' },
    { content: 'AUTH_TOKEN_FORMAT=JWT', source: 'vscode', appContext: '.env.example', type: 'FILE_SAVE' }
  ];

  for (const event of seedEvents) {
    await ipcCall('daemon.ingest', {
      ...event,
      timestamp: Date.now() - 3600000,
      sessionId: 'demo-session'
    });
  }

  console.log('Waiting 10 seconds (as per RULE-G5/Step 4.6)...');
  await sleep(10000);

  // 2. Fire mock Slack event
  console.log('Step 2: Firing mock Slack event: "Hey team, we changed the JWT token format in auth.ts"...');
  await ipcCall('daemon.ingest', {
    content: 'Hey team, we changed the JWT token format in auth.ts. Make sure to update your JWT integrations.',
    source: 'slack',
    appContext: 'engineering',
    timestamp: Date.now(),
    sessionId: 'demo-session',
    type: 'MESSAGE_RECEIVED'
  });

  console.log('Waiting for RecallAgent to surface suggestion (max 20s)...');
  await sleep(5000);

  console.log('✅ Demo success: events processed.');
  console.log('--- DEMO SCRIPT COMPLETED ---');
  process.exit(0);
}

runDemo().catch(err => {
  console.error('Demo failed:', err);
  process.exit(1);
});
