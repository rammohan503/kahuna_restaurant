const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('../db');
const { auth } = require('../auth');
const { getSettings, saveSettings } = require('../settings');

const router = express.Router();
router.use(auth(['admin']));

const clean = (body, cols) => {
  const d = {};
  cols.forEach((c) => { if (body[c] !== undefined) d[c] = body[c] === '' ? null : body[c]; });
  return d;
};

// Generic create / update / list for simple tables.
function crud(name, table, cols, listSql, required = []) {
  router.get(`/${name}`, async (req, res) => res.json((await db.query(listSql))[0]));
  router.post(`/${name}`, async (req, res) => {
    const d = clean(req.body, cols);
    const missing = required.find((r) => d[r] === undefined || d[r] === null);
    if (missing) return res.status(400).json({ error: `Fill in ${missing.replace('_id', '').replace('_', ' ')}.` });
    const [r] = await db.query(`INSERT INTO ${table} SET ?`, [d]);
    res.json({ id: r.insertId });
  });
  router.put(`/${name}/:id`, async (req, res) => {
    const d = clean(req.body, cols);
    if (!Object.keys(d).length) return res.status(400).json({ error: 'Nothing to update.' });
    await db.query(`UPDATE ${table} SET ? WHERE id = ?`, [d, req.params.id]);
    res.json({ ok: true });
  });
}

crud('blocks', 'blocks', ['name', 'active'],
  'SELECT b.*, (SELECT COUNT(*) FROM dining_tables t WHERE t.block_id = b.id AND t.active = 1) AS table_count FROM blocks b ORDER BY b.id', ['name']);
crud('tables', 'dining_tables', ['block_id', 'number', 'capacity', 'active'],
  'SELECT t.*, b.name AS block_name FROM dining_tables t JOIN blocks b ON b.id = t.block_id ORDER BY t.block_id, LENGTH(t.number), t.number', ['block_id', 'number']);
crud('kitchens', 'kitchens', ['name', 'active'], 'SELECT * FROM kitchens ORDER BY id', ['name']);
crud('categories', 'categories', ['name', 'sort_order', 'active'], 'SELECT * FROM categories ORDER BY sort_order, name', ['name']);
crud('items', 'menu_items', ['name', 'price', 'category_id', 'kitchen_id', 'is_veg', 'gst_rate', 'available', 'active'],
  `SELECT m.*, c.name AS category_name, k.name AS kitchen_name FROM menu_items m
     JOIN categories c ON c.id = m.category_id JOIN kitchens k ON k.id = m.kitchen_id ORDER BY c.sort_order, m.name`,
  ['name', 'price', 'category_id', 'kitchen_id']);

// ---- users (passwords are hashed, never returned) ----
router.get('/users', async (req, res) => {
  const [rows] = await db.query(
    `SELECT u.id, u.name, u.username, u.role, u.kitchen_id, u.active, k.name AS kitchen_name
       FROM users u LEFT JOIN kitchens k ON k.id = u.kitchen_id ORDER BY u.role, u.name`);
  res.json(rows);
});

function userData(body) {
  const d = clean(body, ['name', 'username', 'role', 'kitchen_id', 'active']);
  if (d.username) d.username = String(d.username).trim().toLowerCase();
  if (d.role && d.role !== 'cook') d.kitchen_id = null;
  return d;
}

router.post('/users', async (req, res) => {
  const d = userData(req.body);
  if (!d.name || !d.username || !d.role) return res.status(400).json({ error: 'Name, username and role are required.' });
  if (!req.body.password || String(req.body.password).length < 6) return res.status(400).json({ error: 'Password must be at least 6 characters.' });
  if (d.role === 'cook' && !d.kitchen_id) return res.status(400).json({ error: 'Choose the kitchen this cook works in.' });
  d.password_hash = await bcrypt.hash(String(req.body.password), 10);
  const [r] = await db.query('INSERT INTO users SET ?', [d]);
  res.json({ id: r.insertId });
});

router.put('/users/:id', async (req, res) => {
  const d = userData(req.body);
  if (Number(req.params.id) === req.user.id && (d.active === false || d.active === 0 || (d.role && d.role !== 'admin'))) {
    return res.status(409).json({ error: 'You cannot deactivate or demote your own account.' });
  }
  if (d.role === 'cook' && !d.kitchen_id) return res.status(400).json({ error: 'Choose the kitchen this cook works in.' });
  if (req.body.password) {
    if (String(req.body.password).length < 6) return res.status(400).json({ error: 'Password must be at least 6 characters.' });
    d.password_hash = await bcrypt.hash(String(req.body.password), 10);
  }
  if (d.active === false || d.active === 0) d.push_token = null;
  await db.query('UPDATE users SET ? WHERE id = ?', [d, req.params.id]);
  res.json({ ok: true });
});

// ---- settings (GST etc.) ----
router.get('/settings', async (req, res) => res.json(await getSettings()));
router.put('/settings', async (req, res) => {
  const b = req.body || {};
  const rate = Number(b.gst_rate), sc = Number(b.service_charge_pct);
  if (b.gst_rate !== undefined && (isNaN(rate) || rate < 0 || rate > 40)) return res.status(400).json({ error: 'GST rate must be between 0 and 40.' });
  if (b.service_charge_pct !== undefined && (isNaN(sc) || sc < 0 || sc > 30)) return res.status(400).json({ error: 'Service charge must be between 0 and 30.' });
  if (b.price_mode !== undefined && !['exclusive', 'inclusive'].includes(b.price_mode)) return res.status(400).json({ error: 'Invalid price mode.' });
  await saveSettings({ ...b, gst_enabled: b.gst_enabled === undefined ? undefined : b.gst_enabled ? '1' : '0' });
  res.json(await getSettings());
});

// ---- live dashboard ----
router.get('/dashboard', async (req, res) => {
  const [[sales]] = await db.query('SELECT COALESCE(SUM(total),0) AS sales, COUNT(*) AS bills FROM bills WHERE DATE(paid_at) = CURDATE()');
  const [[live]] = await db.query(
    `SELECT (SELECT COUNT(*) FROM orders WHERE status = 'open') AS active_tables,
            (SELECT COUNT(*) FROM order_items i JOIN orders o ON o.id=i.order_id WHERE o.status='open' AND i.status='ready') AS ready_items,
            (SELECT COUNT(*) FROM dining_tables WHERE active = 1) AS total_tables`);
  const [kitchens] = await db.query(
    `SELECT k.id, k.name,
            COALESCE(SUM(i.status = 'pending'), 0) AS pending, COALESCE(SUM(i.status = 'preparing'), 0) AS preparing
       FROM kitchens k LEFT JOIN order_items i ON i.kitchen_id = k.id AND i.status IN ('pending','preparing')
       LEFT JOIN orders o ON o.id = i.order_id AND o.status = 'open'
      WHERE k.active = 1 GROUP BY k.id, k.name ORDER BY k.id`);
  res.json({ ...sales, ...live, kitchens: kitchens.map((k) => ({ ...k, pending: Number(k.pending), preparing: Number(k.preparing) })) });
});

// ---- reports ----
router.get('/reports', async (req, res) => {
  const days = { today: 0, '7d': 6, '30d': 29 }[req.query.range] ?? 0;
  const from = 'DATE(b.paid_at) >= CURDATE() - INTERVAL ? DAY';
  const [[sum]] = await db.query(
    `SELECT COALESCE(SUM(total),0) AS revenue, COUNT(*) AS bills, COALESCE(SUM(cgst+sgst),0) AS gst, COALESCE(SUM(discount),0) AS discounts
       FROM bills b WHERE ${from}`, [days]);
  const [daily] = await db.query(`SELECT DATE_FORMAT(b.paid_at,'%Y-%m-%d') AS day, SUM(total) AS revenue FROM bills b WHERE ${from} GROUP BY day ORDER BY day`, [days]);
  const [topItems] = await db.query(
    `SELECT i.name, SUM(i.quantity) AS qty FROM bills b JOIN order_items i ON i.order_id = b.order_id
      WHERE ${from} AND i.status <> 'cancelled' GROUP BY i.name ORDER BY qty DESC LIMIT 8`, [days]);
  const [waiters] = await db.query(
    `SELECT u.name, COUNT(*) AS bills, SUM(b.total) AS revenue FROM bills b JOIN orders o ON o.id = b.order_id JOIN users u ON u.id = o.waiter_id
      WHERE ${from} GROUP BY u.id, u.name ORDER BY revenue DESC`, [days]);
  const [payments] = await db.query(`SELECT payment_mode AS mode, COUNT(*) AS bills, SUM(total) AS revenue FROM bills b WHERE ${from} GROUP BY payment_mode`, [days]);
  const n = (rows) => rows.map((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, typeof v === 'string' && v !== '' && !isNaN(v) && k !== 'day' && k !== 'name' && k !== 'mode' ? Number(v) : v])));
  res.json({ ...sum, avg_bill: sum.bills ? Math.round(sum.revenue / sum.bills) : 0, daily: n(daily), top_items: n(topItems), waiters: n(waiters), payments: n(payments) });
});

module.exports = router;
