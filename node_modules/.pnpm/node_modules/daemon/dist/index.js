import jayson from 'jayson/promise/index.js';
import { MemoryCore } from 'memory';
import { getOrCreateSalt, deriveKey } from 'memory/crypto';
import { join } from 'node:path';
import { homedir } from 'node:os';
import { existsSync, unlinkSync } from 'node:fs';
import readline from 'node:readline/promises';
const CONFIG_DIR = join(homedir(), '.contextOS');
const SOCKET_PATH = process.platform === 'win32'
    ? join('\\\\.\\pipe\\', 'contextOS-daemon') // Use named pipe on Windows
    : join(CONFIG_DIR, 'daemon.sock');
export class Daemon {
    memoryCore = null;
    server;
    startTime = Date.now();
    async start() {
        console.log('ContextOS Daemon starting...');
        const passphrase = await this.getPassphrase();
        const salt = getOrCreateSalt();
        const key = deriveKey(passphrase, salt);
        this.memoryCore = new MemoryCore(key);
        await this.memoryCore.init();
        const methods = {
            ingest: async (args) => {
                try {
                    const event = args.content ? args : args[0];
                    console.log(`Daemon: ingesting from ${event.source}`);
                    const id = await this.memoryCore.ingest(event);
                    console.log(`Daemon: ingested node ${id}`);
                    return id;
                }
                catch (error) {
                    console.error('Daemon ingest error:', error);
                    throw error;
                }
            },
            recall: async (args) => {
                try {
                    const query = args.query || args[0]?.query || args[0];
                    const options = args.options || args[1] || {};
                    console.log(`Daemon: recall query "${query}"`);
                    const result = await this.memoryCore.recall(query, options);
                    console.log(`Daemon: recall found ${result.nodes.length} nodes`);
                    return result;
                }
                catch (error) {
                    console.error('Daemon recall error:', error);
                    throw error;
                }
            },
            status: async () => {
                return {
                    uptime: Math.floor((Date.now() - this.startTime) / 1000),
                    nodeCount: 'unknown',
                    activeSources: ['vscode', 'slack']
                };
            },
            getRecentEvents: async (args) => {
                const since = args.since || args[0]?.since;
                console.log(`Daemon: getRecentEvents since ${since}`);
                const nodes = this.memoryCore.getRecentNodes(since);
                console.log(`Daemon: found ${nodes.length} nodes`);
                return nodes;
            }
        };
        // Use regular jayson (non-promise version) for easier TCP server setup if needed
        // but I'll stick to promise version and use the correct factory
        const jaysonServer = jayson.Server(methods);
        if (process.platform !== 'win32' && existsSync(SOCKET_PATH)) {
            unlinkSync(SOCKET_PATH);
        }
        jaysonServer.tcp().listen(SOCKET_PATH, () => {
            console.log(`Daemon listening on ${SOCKET_PATH}`);
        });
    }
    async getPassphrase() {
        if (process.env.CONTEXTOS_PASSPHRASE) {
            return process.env.CONTEXTOS_PASSPHRASE;
        }
        const rl = readline.createInterface({
            input: process.stdin,
            output: process.stdout
        });
        const pass = await rl.question('Enter ContextOS passphrase: ');
        rl.close();
        return pass;
    }
}
// Run if this is the main module
if (process.argv[1] && (process.argv[1].endsWith('index.js') || process.argv[1].endsWith('index.ts'))) {
    const daemon = new Daemon();
    daemon.start().catch(console.error);
}
//# sourceMappingURL=index.js.map