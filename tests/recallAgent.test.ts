import { describe, it, expect, vi, beforeEach } from 'vitest';
import { formatRecallSuggestion } from '../packages/agents/src/llm.js';

describe('RecallAgent LLM', () => {
  it('should return a fallback suggestion when API key is missing', async () => {
    const nodes = [
      { id: '1', content: 'Test content', source: 'vscode' as any, timestamp: Date.now(), appContext: '', tags: [] }
    ];
    const suggestion = await formatRecallSuggestion(nodes);
    expect(suggestion).toContain('Related context');
    expect(suggestion).toContain('Test content');
  });

  // Note: Testing actual Gemini API calls would require a real API key and is better suited for integration tests
});
