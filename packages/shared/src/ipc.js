import net from 'node:net';
import path from 'node:path';
import os from 'node:os';
import { randomUUID } from 'node:crypto';
const CONFIG_DIR = path.join(os.homedir(), '.contextOS');
const SOCKET_PATH = process.platform === 'win32'
    ? 49152
    : path.join(CONFIG_DIR, 'daemon.sock');
const DEFAULT_TIMEOUT_MS = 500;
export async function ipcCall(method, params = {}, timeoutMs = DEFAULT_TIMEOUT_MS) {
    return new Promise((resolve, reject) => {
        const id = randomUUID();
        const request = JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n';
        const socket = process.platform === 'win32'
            ? net.createConnection({ port: SOCKET_PATH, host: '127.0.0.1' })
            : net.createConnection(SOCKET_PATH);
        let buffer = '';
        const timer = setTimeout(() => {
            socket.destroy();
            reject(new Error(`IPC timeout: ${method} did not respond in ${timeoutMs}ms`));
        }, timeoutMs);
        socket.on('connect', () => socket.write(request));
        socket.on('data', (chunk) => {
            buffer += chunk.toString();
            const lines = buffer.split('\n');
            for (const line of lines) {
                if (!line.trim())
                    continue;
                try {
                    const response = JSON.parse(line);
                    if (response.id === id) {
                        clearTimeout(timer);
                        socket.destroy();
                        if (response.error)
                            reject(new Error(response.error.message));
                        else
                            resolve(response.result);
                        return;
                    }
                }
                catch { /* incomplete JSON, wait for more data */ }
            }
            buffer = lines[lines.length - 1];
        });
        socket.on('error', (err) => { clearTimeout(timer); socket.destroy(); reject(err); });
    });
}
//# sourceMappingURL=ipc.js.map