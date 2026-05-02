import { spawn } from 'node:child_process';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { dirname } from 'node:path';
import { createConnection } from 'node:net';
import { homedir } from 'node:os';
import { existsSync, readFileSync } from 'node:fs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const daemonPath = join(__dirname, 'packages/daemon/dist/index.js');
const CONFIG_DIR = join(homedir(), '.contextOS');
const SOCKET_PATH = process.platform === 'win32' 
  ? 49152
  : join(CONFIG_DIR, 'daemon.sock');
const PID_PATH = join(CONFIG_DIR, 'daemon.pid');

const action = process.argv[2];

if (action === 'start') {
  console.log('Starting ContextOS daemon...');
  const child = spawn('node', [daemonPath], {
    detached: true,
    stdio: 'ignore',
    env: { ...process.env, CONTEXTOS_PASSPHRASE: process.env.CONTEXTOS_PASSPHRASE || 'default-pass' }
  });
  child.unref();
  console.log('Daemon started in background.');
} else if (action === 'stop') {
  console.log('Stopping ContextOS daemon...');
  if (existsSync(PID_PATH)) {
    const pid = parseInt(readFileSync(PID_PATH, 'utf8'));
    try {
      process.kill(pid, 'SIGTERM');
      console.log(`Stopped daemon (PID ${pid}).`);
    } catch {
      console.log('Daemon process not found.');
    }
  }
} else if (action === 'ping') {
  callDaemon('daemon.ping', {}).then(res => {
    console.log(`PONG! Latency: ${res.result.latencyMs}ms, Uptime: ${res.result.uptime}s`);
    process.exit(0);
  }).catch(err => {
    console.error('Failed to ping daemon:', err.message);
    process.exit(1);
  });
} else if (action === 'status') {
  callDaemon('daemon.status', {}).then(res => {
    console.log('ContextOS Status:');
    console.log(JSON.stringify(res.result, null, 2));
    process.exit(0);
  }).catch(err => {
    console.error('Failed to get daemon status:', err.message);
    process.exit(1);
  });
} else {
  console.log('Usage: contextOS daemon [start|stop|ping|status]');
}

async function callDaemon(method, params) {
  return new Promise((resolve, reject) => {
    const conn = createConnection(SOCKET_PATH);
    const request = JSON.stringify({
      jsonrpc: '2.0',
      method,
      params,
      id: Date.now()
    }) + '\n';

    conn.write(request);
    conn.on('data', (data) => {
      conn.end();
      resolve(JSON.parse(data.toString()));
    });
    conn.on('error', (err) => {
      console.error('Connection error:', err);
      reject(err);
    });
    setTimeout(() => reject(new Error('Timeout')), 2000);
  });
}
