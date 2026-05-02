import { describe, it, expect, vi } from 'vitest';
import { shouldFilter } from '../adapters/slack/src/filter.js';

describe('Slack Adapter Filter', () => {
  it('1. bot message (bot_id present) → zero events ingested', () => {
    const msg = { bot_id: 'B123', text: 'hello world' };
    expect(shouldFilter(msg)).toBe(true);
  });

  it('2. message length < 15 → zero events', () => {
    const msg = { text: 'short' };
    expect(shouldFilter(msg)).toBe(true);
  });

  it('3. channel in blocklist → zero events', () => {
    const msg = { text: 'Valid message content but blocked channel', channel: 'random' };
    expect(shouldFilter(msg, ['random', 'general'])).toBe(true);
  });

  it('4. valid message → one event ingested', () => {
    const msg = { text: 'This is a sufficiently long message for context.' };
    expect(shouldFilter(msg)).toBe(false);
  });

  it('6. channel_join subtype → zero events', () => {
    const msg = { text: 'Joined the channel', subtype: 'channel_join' };
    expect(shouldFilter(msg)).toBe(true);
  });
});
