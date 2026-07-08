const Pusher = require('pusher');

const PUSHER_CHANNEL = 'chat-channel';

let pusher = null;

function getPusherClient() {
  if (pusher) {
    return pusher;
  }

  const { PUSHER_APP_ID, PUSHER_KEY, PUSHER_SECRET, PUSHER_CLUSTER } = process.env;

  if (!PUSHER_APP_ID || !PUSHER_KEY || !PUSHER_SECRET || !PUSHER_CLUSTER) {
    return null;
  }

  pusher = new Pusher({
    appId: PUSHER_APP_ID,
    key: PUSHER_KEY,
    secret: PUSHER_SECRET,
    cluster: PUSHER_CLUSTER,
    useTLS: true,
  });

  return pusher;
}

async function triggerNewMessage(message) {
  const client = getPusherClient();
  if (!client) {
    return;
  }

  try {
    await client.trigger(PUSHER_CHANNEL, 'new-message', message);
  } catch (error) {
    console.error('Failed to trigger new-message event:', error);
  }
}

async function triggerMessageDeleted(id) {
  const client = getPusherClient();
  if (!client) {
    return;
  }

  try {
    await client.trigger(PUSHER_CHANNEL, 'message-deleted', { id });
  } catch (error) {
    console.error('Failed to trigger message-deleted event:', error);
  }
}

module.exports = {
  PUSHER_CHANNEL,
  triggerNewMessage,
  triggerMessageDeleted,
};
