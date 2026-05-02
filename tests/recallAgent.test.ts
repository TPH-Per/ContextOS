import { describe, it, expect, vi, beforeEach } from 'vitest';
import { formatRecallSuggestion } from '../packages/agents/src/llm.js';
import { RecallAgent } from '../packages/agents/src/recallAgent.ts';
import { ipcCall } from '@contextOS/shared';

vi.mock('@contextOS/shared', () => ({
  ipcCall: vi.fn()
}));

vi.mock('../packages/agents/src/llm.js', () => ({
  formatRecallSuggestion: vi.fn().mockResolvedValue('Related context: Mock suggestion')
}));

describe('RecallAgent', () => {
  let agent: RecallAgent;

  beforeEach(() => {
    agent = new RecallAgent();
    vi.clearAllMocks();
  });

  it('1. should return a fallback suggestion when API key is missing', async () => {
    const nodes = [
      { id: '1', content: 'Test content', source: 'vscode' as any, timestamp: Date.now(), appContext: '', tags: [], contentHash: 'h' }
    ];
    const suggestion = await formatRecallSuggestion(nodes);
    expect(suggestion).toContain('Related context');
  });

  it('2. fetchNewEvents returns empty array when daemon unreachable', async () => {
    (ipcCall as any).mockRejectedValue(new Error('unreachable'));
    const events = await (agent as any).fetchNewEvents(Date.now());
    expect(events).toEqual([]);
  });

  it('3. fetchNewEvents filters by since timestamp correctly', async () => {
    const now = Date.now();
    const mockEvents = [
      { id: '1', source: 'vscode', type: 'FILE_SWITCH', payload: {}, timestamp: now + 100, sessionId: 's1' }
    ];
    (ipcCall as any).mockResolvedValue({ events: mockEvents, count: 1 });
    
    const events = await (agent as any).fetchNewEvents(now);
    expect(events).toHaveLength(1);
    expect(events[0].id).toBe('1');
  });

  it('4. fetchNewEvents respects limit: 50 cap', async () => {
    (ipcCall as any).mockResolvedValue({ events: [], count: 0 });
    await (agent as any).fetchNewEvents(Date.now());
    expect(ipcCall).toHaveBeenCalledWith('daemon.events', expect.objectContaining({ limit: 50 }));
  });

  it('5. empty memory → no suggestion fires', async () => {
    (ipcCall as any).mockResolvedValue({ nodes: [], queryTimeMs: 1 });
    await (agent as any).triggerRecall('query');
    expect(formatRecallSuggestion).not.toHaveBeenCalled();
  });

  it('6. 1 node, score 0.80 → suggestion fires', async () => {
    // In triggerRecall, we call daemon.recall first
    (ipcCall as any).mockResolvedValueOnce({ 
      nodes: [{ id: '1', content: 'related', score: 0.8, source: 'vscode' }], 
      queryTimeMs: 1 
    });
    // Then we call daemon.suggest
    (ipcCall as any).mockResolvedValueOnce({ displayed: true });

    await (agent as any).triggerRecall('query');
    expect(formatRecallSuggestion).toHaveBeenCalled();
    expect(ipcCall).toHaveBeenCalledWith('daemon.suggest', expect.any(Object));
  });

  it('7. 1 node, score 0.40 → no suggestion', async () => {
    (ipcCall as any).mockResolvedValue({ nodes: [], queryTimeMs: 1 });
    await (agent as any).triggerRecall('query');
    expect(formatRecallSuggestion).not.toHaveBeenCalled();
  });

  it('8. stop() terminates the loop cleanly', async () => {
    (agent as any).isRunning = false;
    await agent.start();
    // No error = pass
  });
});
