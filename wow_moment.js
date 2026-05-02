import { createConnection } from 'node:net';
import { join } from 'node:path';
import { homedir } from 'node:os';
import { spawn } from 'node:child_process';

const SOCKET_PATH = process.platform === 'win32' 
  ? join('\\\\.\\pipe\\', 'contextOS-daemon')
  : join(homedir(), '.contextOS', 'daemon.sock');

async function wow_moment() {
  console.log('Starting daemon...');
  const daemon = spawn('node', ['packages/daemon/dist/index.js'], {
    env: { ...process.env, CONTEXTOS_PASSPHRASE: 'test-pass' }
  });

  daemon.stdout.on('data', (data) => console.log(`Daemon: ${data}`));
  daemon.stderr.on('data', (data) => console.error(`Daemon Error: ${data}`));

  await new Promise(resolve => setTimeout(resolve, 3000));

  console.log('Ingesting initial context...');
  const ingestReq = JSON.stringify({
    jsonrpc: '2.0',
    method: 'ingest',
    params: [{
      content: 'Important info about auth.ts tokens.',
      source: 'slack',
      appContext: 'engineering',
      timestamp: Date.now() - 60000,
      sessionId: 's1'
    }],
    id: 1
  }) + '\n';

  const conn1 = createConnection(SOCKET_PATH);
  conn1.write(ingestReq);
  conn1.on('data', (d) => console.log(`Daemon Response (Ingest 1): ${d}`));
  conn1.end();

  await new Promise(resolve => setTimeout(resolve, 2000));

  console.log('Starting RecallAgent...');
  const agent = spawn('node', ['packages/agents/dist/recallAgent.js'], {
    env: { ...process.env, CONTEXTOS_PASSPHRASE: 'test-pass' }
  });

  agent.stdout.on('data', (data) => {
    const output = data.toString();
    console.log(`Agent: ${output}`);
    if (output.includes('RecallAgent Suggestion:')) {
      console.log('WOW MOMENT ACHIEVED!');
      daemon.kill();
      agent.kill();
      process.exit(0);
    }
  });

  await new Promise(resolve => setTimeout(resolve, 5000));

  console.log('Simulating file switch in VS Code...');
  const content = JSON.stringify({ filePath: 'auth.ts', language: 'typescript' });
  const switchReq = JSON.stringify({
    jsonrpc: '2.0',
    method: 'ingest',
    params: [{
      content: content,
      source: 'vscode',
      appContext: 'auth.ts',
      timestamp: Date.now(),
      sessionId: 's1'
    }],
    id: 2
  }) + '\n';

  const conn2 = createConnection(SOCKET_PATH);
  conn2.write(switchReq);
  conn2.on('data', (d) => console.log(`Daemon Response (Ingest 2): ${d}`));
  conn2.end();

  setTimeout(() => {
    console.error('Wow moment timed out after 60 seconds');
    daemon.kill();
    agent.kill();
    process.exit(1);
  }, 60000);
}

wow_moment().catch(console.error);
