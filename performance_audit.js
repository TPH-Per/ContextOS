import { createConnection } from 'node:net';
import { join } from 'node:path';
import { homedir } from 'node:os';
import { spawn } from 'node:child_process';
import { performance } from 'node:perf_hooks';

const SOCKET_PATH = process.platform === 'win32' 
  ? join('\\\\.\\pipe\\', 'contextOS-daemon')
  : join(homedir(), '.contextOS', 'daemon.sock');

async function audit() {
  console.log('--- PERFORMANCE AUDIT ---');
  
  // 1. Daemon startup time
  const start = performance.now();
  const daemon = spawn('node', ['packages/daemon/dist/index.js'], {
    env: { ...process.env, CONTEXTOS_PASSPHRASE: 'bench-pass' }
  });
  
  await new Promise(resolve => {
    daemon.stdout.on('data', (d) => {
      if (d.toString().includes('listening')) resolve(true);
    });
  });
  const startupTime = performance.now() - start;
  console.log(`Daemon startup time: ${startupTime.toFixed(2)}ms`);

  // 2. ingest() latency
  const ingestStart = performance.now();
  await callDaemon('ingest', {
    content: 'Benchmark content ' + Math.random(),
    source: 'vscode',
    appContext: 'bench.ts',
    timestamp: Date.now(),
    sessionId: 'bench'
  });
  const ingestLatency = performance.now() - ingestStart;
  console.log(`ingest() latency: ${ingestLatency.toFixed(2)}ms`);

  // 3. recall() latency
  const recallStart = performance.now();
  await callDaemon('recall', { query: 'Benchmark content' });
  const recallLatency = performance.now() - recallStart;
  console.log(`recall() latency: ${recallLatency.toFixed(2)}ms`);

  daemon.kill();
  process.exit(0);
}

async function callDaemon(method, params) {
  return new Promise((resolve) => {
    const conn = createConnection(SOCKET_PATH);
    const request = JSON.stringify({
      jsonrpc: '2.0',
      method,
      params: [params],
      id: Date.now()
    }) + '\n';
    conn.write(request);
    conn.on('data', (data) => {
      conn.end();
      try {
        resolve(JSON.parse(data.toString()));
      } catch {
        resolve(null);
      }
    });
    conn.on('error', () => resolve(null));
  });
}

audit().catch(console.error);
