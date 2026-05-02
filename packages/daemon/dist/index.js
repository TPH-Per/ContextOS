import jayson from 'jayson/promise/index.js';
import { MemoryCore } from 'memory/index.js';
import { deriveKey } from 'memory/crypto.js';
import { join } from 'node:path';
import { homedir } from 'node:os';
import { existsSync, unlinkSync, writeFileSync } from 'node:fs';
import readline from 'node:readline/promises';
const CONFIG_DIR = join(homedir(), '.contextOS');
const SOCKET_PATH = process.platform === 'win32'
    ? 49152
    : join(CONFIG_DIR, 'daemon.sock');
const PID_PATH = join(CONFIG_DIR, 'daemon.pid');
export class Daemon {
    memoryCore = null;
    server;
    startTime = Date.now();
    async start() {
        const passphrase = process.env.CONTEXTOS_PASSPHRASE || await this.promptPassphrase();
        const key = deriveKey(passphrase);
        this.memoryCore = new MemoryCore(key);
        await this.memoryCore.init();
        // GEMINI_API_KEY security check
        if (process.env.GEMINI_API_KEY) {
            console.log('Gemini: key present (env only)');
        }
        else {
            console.log('Gemini: offline mode — fallback active');
        }
        const methods = {
            'daemon.ping': async () => {
                return { pong: true, latencyMs: 0, uptime: Math.floor((Date.now() - this.startTime) / 1000) };
            },
            'daemon.status': async () => {
                return {
                    nodeCount: 'unknown',
                    activeSources: ['vscode', 'slack'],
                    uptimeSeconds: Math.floor((Date.now() - this.startTime) / 1000),
                    memoryMB: Math.floor(process.memoryUsage().rss / 1024 / 1024),
                    modelLoaded: true
                };
            },
            'daemon.ingest': async (params) => {
                try {
                    const event = params.content ? params : params[0];
                    console.log(`Daemon: ingesting event from ${event.source}...`);
                    const result = await this.memoryCore.ingest(event);
                    console.log(`Daemon: ingested node ${result.nodeId}`);
                    return { nodeId: result.nodeId, deduplicated: result.deduplicated };
                }
                catch (e) {
                    console.error('Ingest error:', e);
                    throw { code: -32001, message: 'MemoryStoreError', data: e?.message || String(e) };
                }
            },
            'daemon.recall': async (params) => {
                try {
                    const p = Array.isArray(params) ? params[0] : params;
                    const query = p.query || p;
                    const rawOptions = p.options || p || {};
                    const options = {
                        topK: rawOptions.topK || 5,
                        minScore: rawOptions.minScore !== undefined ? rawOptions.minScore : 0.75,
                        sinceTimestamp: rawOptions.sinceTimestamp
                    };
                    console.log(`Daemon: recall query="${query}" minScore=${options.minScore}`);
                    const result = await this.memoryCore.recall(query, options);
                    return result;
                }
                catch (e) {
                    console.error('Recall error:', e);
                    throw { code: -32001, message: 'MemoryStoreError', data: e?.message || String(e) };
                }
            },
            'daemon.suggest': async (params) => {
                console.log('RecallAgent Suggestion:', params.summary || params[0]?.summary);
                return { displayed: true };
            },
            'getRecentEvents': async (params) => {
                const since = params.since || params[0]?.since;
                return this.memoryCore.getRecentNodes(since);
            }
        };
        this.server = jayson.Server(methods);
        if (process.platform !== 'win32' && existsSync(SOCKET_PATH)) {
            unlinkSync(SOCKET_PATH);
        }
        this.server.tcp().listen(SOCKET_PATH, () => {
            console.log(`Daemon listening on ${SOCKET_PATH}`);
            writeFileSync(PID_PATH, process.pid.toString());
        });
    }
    async promptPassphrase() {
        const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
        const pass = await rl.question('Enter ContextOS passphrase: ');
        rl.close();
        return pass;
    }
}
// Run if this is the entry point
if (process.argv[1]?.includes('daemon')) {
    const daemon = new Daemon();
    daemon.start().catch(console.error);
}
//# sourceMappingURL=index.js.map