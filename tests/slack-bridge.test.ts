import { describe, it, expect, vi } from 'vitest';
import { shouldFilter } from '../adapters/slack/src/filter.js';

describe('Slack Adapter Filter', () => {
  it('should filter bot messages', () => {
    const msg = { bot_id: 'B123', text: 'hello world' };
    expect(shouldFilter(msg)).toBe(true);
  });

  it('should filter short messages', () => {
    const msg = { text: 'short' };
    expect(shouldFilter(msg)).toBe(true);
  });

  it('should allow valid messages', () => {
    const msg = { text: 'This is a sufficiently long message for context.' };
    expect(shouldFilter(msg)).toBe(false);
  });

  it('should filter system noise (subtypes)', () => {
    const msg = { text: 'Joined the channel', subtype: 'channel_join' };
    expect(shouldFilter(msg)).toBe(true);
  });
});
