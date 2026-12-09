const { Expo } = require('expo-server-sdk');
const db = require('./db');

const expo = new Expo({ accessToken: process.env.EXPO_ACCESS_TOKEN || undefined });

async function notifyUsers(userIds, { title, body, data = {} }) {
  if (!userIds || !userIds.length) return;
  const [rows] = await db.query('SELECT id, push_token FROM users WHERE id IN (?) AND push_token IS NOT NULL AND active = 1', [userIds]);
  const messages = rows
    .filter((r) => Expo.isExpoPushToken(r.push_token))
    .map((r) => ({ to: r.push_token, sound: 'default', title, body, data, channelId: 'orders', priority: 'high' }));

  for (const chunk of expo.chunkPushNotifications(messages)) {
    try {
      const tickets = await expo.sendPushNotificationsAsync(chunk);
      // Drop tokens Expo says are dead so we stop sending to them.
      tickets.forEach((t, i) => {
        if (t.status === 'error' && t.details && t.details.error === 'DeviceNotRegistered') {
          db.query('UPDATE users SET push_token = NULL WHERE push_token = ?', [chunk[i].to]).catch(() => {});
        }
      });
    } catch (e) {
      console.error('[push] send failed:', e.message);
    }
  }
}

const cooksOf = async (kitchenId) => (await db.query("SELECT id FROM users WHERE role='cook' AND kitchen_id=? AND active=1", [kitchenId]))[0].map((r) => r.id);
const adminIds = async () => (await db.query("SELECT id FROM users WHERE role='admin' AND active=1"))[0].map((r) => r.id);

module.exports = { notifyUsers, cooksOf, adminIds };
