import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { ipcCall } from '../packages/shared/src/ipc.js';
import net from 'node:net';

describe('Shared IPC', () => {
  let server: net.Server;
  const PORT = 49152;

  beforeEach(() => {
    server = net.createServer((socket) => {
      socket.on('data', (data) => {
        const req = JSON.parse(data.toString());
        if (req.method === 'test.echo') {
          socket.write(JSON.stringify({ jsonrpc: '2.0', id: req.id, result: req.params }) + '\n');
        } else if (req.method === 'test.error') {
          socket.write(JSON.stringify({ jsonrpc: '2.0', id: req.id, error: { code: -1, message: 'Test error' } }) + '\n');
        } else if (req.method === 'test.partial') {
          const res = JSON.stringify({ jsonrpc: '2.0', id: req.id, result: 'done' }) + '\n';
          socket.write(res.slice(0, 10));
          setTimeout(() => socket.write(res.slice(10)), 50);
        }
        // test.silent does nothing to trigger timeout
      });
    });
    
    if (process.platform === 'win32') {
      server.listen(PORT, '127.0.0.1');
    } else {
      // Mock Unix socket for tests if needed, or just use TCP for simplicity in test
    }
  });

  afterEach(() => {
    server.close();
  });

  it('1. ipcCall resolves on valid response', async () => {
    const res = await ipcCall('test.echo', { hello: 'world' });
    expect(res).toEqual({ hello: 'world' });
  });

  it('2. ipcCall rejects on daemon error response', async () => {
    await expect(ipcCall('test.error')).rejects.toThrow('Test error');
  });

  it('3. ipcCall times out after 500ms when daemon silent', async () => {
    await expect(ipcCall('test.silent', {}, 100)).rejects.toThrow('timeout');
  });

  it('4. ipcCall handles partial JSON chunks correctly', async () => {
    const res = await ipcCall('test.partial');
    expect(res).toBe('done');
  });
});
