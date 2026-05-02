export function shouldFilter(message: any, blocklist: string[] = []): boolean {
  // Skip bot messages
  if (message.bot_id) return true;
  
  // Skip short messages
  if (!message.text || message.text.length < 15) return true;
  
  // Skip messages that look like system noise
  if (message.subtype && !['message_changed', 'thread_broadcast'].includes(message.subtype)) return true;

  // Skip blocked channels
  if (message.channel && blocklist.includes(message.channel)) return true;

  return false;
}

export async function resolveMentions(text: string, client: any): Promise<string> {
  const mentionRegex = /<@([A-Z0-9]+)>/g;
  let resolvedText = text;
  let match;

  let count = 0;
  while ((match = mentionRegex.exec(text)) !== null && count < 3) {
    const userId = match[1];
    try {
      const info = await client.users.info({ user: userId });
      if (info.ok && info.user.real_name) {
        resolvedText = resolvedText.replace(`<@${userId}>`, `@${info.user.real_name}`);
      }
    } catch (err) {
      // Ignore
    }
    count++;
  }

  return resolvedText.slice(0, 1000);
}
