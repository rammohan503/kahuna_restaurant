const express = require('express');
const db = require('../db');
const { auth } = require('../auth');
const rt = require('../realtime');
const { notifyUsers, adminIds } = require('../push');

const router = express.Router();
const cook = auth(['cook', 'admin']);

// Cooks see only their kitchen. Admin sees all, or one via ?kitchen_id=
const scope = (req) => (req.user.role === 'admin' ? Number(req.query.kitchen_id) || null : req.user.kitchen_id);

router.get('/tickets', cook, async (req, res) => {
  const kid = scope(req);
  const done = req.query.state === 'done';
  const open = "EXISTS (SELECT 1 FROM order_items i WHERE i.kot_id = k.id AND i.status IN ('pending','preparing'))";
  const [kots] = await db.query(
    `SELECT k.id, k.order_id, k.batch_no, k.kitchen_id, k.created_at, kt.name AS kitchen_name,
            t.number AS table_number, b.name AS block_name, u.name AS waiter_name
       FROM kots k JOIN kitchens kt ON kt.id = k.kitchen_id JOIN orders o ON o.id = k.order_id
       JOIN dining_tables t ON t.id = o.table_id JOIN blocks b ON b.id = t.block_id JOIN users u ON u.id = o.waiter_id
      WHERE ${done ? `NOT ${open} AND k.created_at >= NOW() - INTERVAL 1 DAY` : open} ${kid ? 'AND k.kitchen_id = ?' : ''}
      ORDER BY k.created_at ${done ? 'DESC' : 'ASC'} LIMIT 60`,
    kid ? [kid] : []);
  let items = [];
  if (kots.length) [items] = await db.query('SELECT id, kot_id, name, quantity, notes, status FROM order_items WHERE kot_id IN (?) ORDER BY id', [kots.map((k) => k.id)]);
  res.json(kots.map((k) => ({ ...k, items: items.filter((i) => i.kot_id === k.id) })));
});

async function setStatus(req, res, where, id) {
  const status = req.body.status;
  if (!['preparing', 'ready'].includes(status)) return res.status(400).json({ error: 'Invalid status.' });
  const [items] = await db.query(
    `SELECT i.*, o.waiter_id, o.table_id, t.number AS table_number, b.name AS block_name, k.name AS kitchen_name
       FROM order_items i JOIN orders o ON o.id = i.order_id JOIN dining_tables t ON t.id = o.table_id
       JOIN blocks b ON b.id = t.block_id JOIN kitchens k ON k.id = i.kitchen_id
      WHERE ${where} = ? AND o.status = 'open'`, [id]);
  if (!items.length) return res.status(404).json({ error: 'Ticket not found.' });
  if (req.user.role === 'cook' && items.some((i) => i.kitchen_id !== req.user.kitchen_id)) return res.status(403).json({ error: 'That ticket belongs to another kitchen.' });

  const allowed = status === 'preparing' ? ['pending'] : ['pending', 'preparing'];
  const target = items.filter((i) => allowed.includes(i.status));
  if (target.length) {
    await db.query('UPDATE order_items SET status = ? WHERE id IN (?)', [status, target.map((i) => i.id)]);
    rt.emit('floor', 'orders:changed');
    rt.emit(['admin', `kitchen:${items[0].kitchen_id}`], 'kitchen:changed');
    if (status === 'ready') {
      const first = target[0];
      const label = `${first.block_name} ${first.table_number}`;
      const text = target.map((i) => `${i.quantity}× ${i.name}`).join(', ');
      rt.emit(`user:${first.waiter_id}`, 'items:ready', { order_id: first.order_id, table: label });
      notifyUsers([first.waiter_id], {
        title: `${label} is ready to serve`,
        body: `${text} from ${first.kitchen_name}`,
        data: { type: 'items_ready', order_id: first.order_id, table_id: first.table_id, table_number: first.table_number, block_name: first.block_name },
      }).catch(() => {});
    }
  }
  res.json({ ok: true, updated: target.length });
}

router.post('/items/:id/status', cook, (req, res) => setStatus(req, res, 'i.id', req.params.id));
router.post('/tickets/:id/status', cook, (req, res) => setStatus(req, res, 'i.kot_id', req.params.id));

// Stock list for the cook's kitchen
router.get('/menu', cook, async (req, res) => {
  const kid = scope(req);
  const [rows] = await db.query(
    `SELECT m.id, m.name, m.available, c.name AS category FROM menu_items m JOIN categories c ON c.id = m.category_id
      WHERE m.active = 1 ${kid ? 'AND m.kitchen_id = ?' : ''} ORDER BY c.sort_order, m.name`, kid ? [kid] : []);
  res.json(rows);
});

router.post('/menu/:id/availability', cook, async (req, res) => {
  const [[m]] = await db.query('SELECT m.*, k.name AS kitchen_name FROM menu_items m JOIN kitchens k ON k.id = m.kitchen_id WHERE m.id = ?', [req.params.id]);
  if (!m) return res.status(404).json({ error: 'Item not found.' });
  if (req.user.role === 'cook' && m.kitchen_id !== req.user.kitchen_id) return res.status(403).json({ error: 'That item belongs to another kitchen.' });
  const available = req.body.available ? 1 : 0;
  await db.query('UPDATE menu_items SET available = ? WHERE id = ?', [available, m.id]);
  rt.emit('floor', 'menu:changed');
  if (!available) {
    adminIds().then((ids) => notifyUsers(ids, { title: `${m.name} is out of stock`, body: `Marked by ${m.kitchen_name}`, data: { type: 'stock' } })).catch(() => {});
  }
  res.json({ ok: true });
});

module.exports = router;
