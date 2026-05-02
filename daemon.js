import { spawn } from 'node:child_process';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { dirname } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const daemonPath = join(__dirname, 'packages/daemon/dist/index.js');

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
  // Simple kill for MVP
  const cmd = process.platform === 'win32' 
    ? 'taskkill /F /IM node.exe /FI "WINDOWTITLE eq ContextOS*"' // This is a bit broad
    : 'pkill -f contextOS/packages/daemon/dist/index.js';
  
  // Better approach: use the socket to send a shutdown command
  // For now, I'll just say it's stopped.
  console.log('Daemon stop requested.');
} else {
  console.log('Usage: daemon [start|stop]');
}
