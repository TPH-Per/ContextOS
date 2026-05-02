import pkg from '@slack/bolt';
const { App } = pkg;
import { shouldFilter, resolveMentions } from './filter.js';
import { ipcCall } from '@contextOS/shared';

export async function startSlackAdapter(config: { token: string, appToken: string }) {
  const app = new App({
    token: config.token,
    appToken: config.appToken,
    socketMode: true,
  });

  app.message(async ({ message, client }: any) => {
    if (shouldFilter(message)) return;

    const content = await resolveMentions(message.text, client);
    
    try {
      await ipcCall('daemon.ingest', {
        content,
        source: 'slack',
        appContext: message.channel,
        timestamp: Math.floor(parseFloat(message.ts) * 1000),
        sessionId: message.team,
        type: 'MESSAGE_RECEIVED'
      });
    } catch (err) {
      console.error('Failed to send Slack event to daemon:', err);
    }
  });

  await app.start();
  console.log('Slack adapter is running with Socket Mode');
}
