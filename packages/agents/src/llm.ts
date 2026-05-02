import { GoogleGenerativeAI } from '@google/generative-ai';
import type { ContextNode } from 'memory/vectorStore.js';

export async function formatRecallSuggestion(nodes: ContextNode[]): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return `Related context from recent sessions: ${nodes[0].content.slice(0, 100)}...`;
  }

  const genAI = new GoogleGenerativeAI(apiKey);
  const model = genAI.getGenerativeModel({ 
    model: 'gemini-2.0-flash',
    generationConfig: {
      maxOutputTokens: 200,
      temperature: 0.3,
    }
  });

  const systemPrompt = `You are RecallAgent, part of ContextOS. Your job is to surface relevant past context to a developer without being noisy or verbose. Given a list of context nodes, write a 1–3 sentence plain-English summary of what's relevant and why it might matter right now. Be specific. Reference filenames, Slack channels, or timestamps if available. Never use bullet points. Never use headers. Output plain text only.`;

  const contextStr = JSON.stringify(nodes.map(n => ({
    source: n.source,
    content: n.content,
    timestamp: n.timestamp,
    appContext: n.appContext
  })));

  const userPrompt = `The developer just opened a file. Here are related context nodes:\n\n${contextStr}.\n\nWrite the recall summary.`;

  try {
    const result = await model.generateContent([systemPrompt, userPrompt]);
    return result.response.text().trim();
  } catch (error) {
    console.error('Gemini API error:', error);
    return `Related context found in ${nodes[0].source}: ${nodes[0].content.slice(0, 100)}...`;
  }
}
