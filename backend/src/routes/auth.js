const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('../db');
const { sign, auth } = require('../auth');
const { notifyUsers } = require('../push');
const { getSettings } = require('../settings');

const router = express.Router();

router.post('/login', async (req, res) => {
  const { username, password } = req.body || {};
  if (!username || !password) return res.status(400).json({ error: 'Enter your username and password.' });
  const [[u]] = await db.query(
    'SELECT u.*, k.name AS kitchen_name FROM users u LEFT JOIN kitchens k ON k.id = u.kitchen_id WHERE u.username = ? AND u.active = 1',
    [String(username).trim().toLowerCase()]
  );
  if (!u || !(await bcrypt.compare(String(password), u.password_hash))) {
    return res.status(401).json({ error: 'Wrong username or password.' });
  }
  const s = await getSettings();
  res.json({
    token: sign(u),
    user: { id: u.id, name: u.name, username: u.username, role: u.role, kitchen_id: u.kitchen_id, kitchen_name: u.kitchen_name },
    restaurant: s.restaurant_name,
  });
});

router.post('/push-token', auth(), async (req, res) => {
  const token = req.body.token || null;
  if (token) await db.query('UPDATE users SET push_token = NULL WHERE push_token = ? AND id <> ?', [token, req.user.id]);
  await db.query('UPDATE users SET push_token = ? WHERE id = ?', [token, req.user.id]);
  res.json({ ok: true });
});

router.post('/test-push', auth(), async (req, res) => {
  await notifyUsers([req.user.id], { title: 'Notifications are working', body: 'You will get order alerts on this device.', data: { type: 'test' } });
  res.json({ ok: true });
});

module.exports = router;
