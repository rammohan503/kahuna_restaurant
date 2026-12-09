const express = require('express');
const db = require('../db');
const { auth } = require('../auth');
const rt = require('../realtime');
const { notifyUsers, cooksOf } = require('../push');
const { getSettings } = require('../settings');
const { compute } = require('../billing');

const router = express.Router();
const staff = auth(['waiter', 'admin']);

const ORDER_SQL = `SELECT o.*, t.number AS table_number, t.block_id, b.name AS block_name, u.name AS waiter_name
  FROM orders o JOIN dining_tables t ON t.id = o.table_id JOIN blocks b ON b.id = t.block_id JOIN users u ON u.id = o.waiter_id`;

async function loadOrder(id) {
  const [[o]] = await db.query(`${ORDER_SQL} WHERE o.id = ?`, [id]);
  if (!o) return null;
  const [items] = await db.query(
    'SELECT i.*, k.name AS kitchen_name FROM order_items i JOIN kitchens k ON k.id = i.kitchen_id WHERE i.order_id = ? ORDER BY i.id', [id]);
  o.items = items;
  return o;
}
const mayTouch = (user, o) => user.role === 'admin' || o.waiter_id === user.id;
const touched = (kitchenIds = []) => {
  rt.emit('floor', 'orders:changed');
  rt.emit(['admin', ...kitchenIds.map((k) => `kitchen:${k}`)], 'kitchen:changed');
};

// Active orders for the signed-in waiter (all of them for admin). Ready-to-serve first.
router.get('/mine', staff, async (req, res) => {
  const [rows] = await db.query(`${ORDER_SQL} WHERE o.status = 'open' AND (? = 'admin' OR o.waiter_id = ?) ORDER BY o.created_at`, [req.user.role, req.user.id]);
  const ids = rows.map((r) => r.id);
  let stats = [];
  if (ids.length) {
    [stats] = await db.query(
      `SELECT order_id, SUM(status <> 'cancelled') AS items, SUM(status = 'ready') AS ready,
              SUM(status IN ('pending','preparing')) AS cooking, SUM(status = 'served') AS served
         FROM order_items WHERE order_id IN (?) GROUP BY order_id`, [ids]);
  }
  const out = rows.map((r) => {
    const s = stats.find((x) => x.order_id === r.id) || {};
    return { ...r, items: Number(s.items || 0), ready: Number(s.ready || 0), cooking: Number(s.cooking || 0), served: Number(s.served || 0) };
  });
  out.sort((a, b) => (b.ready > 0) - (a.ready > 0) || new Date(a.created_at) - new Date(b.created_at));
  res.json(out);
});

router.get('/table/:tableId', staff, async (req, res) => {
  const [[o]] = await db.query("SELECT id FROM orders WHERE table_id = ? AND status = 'open'", [req.params.tableId]);
  res.json(o ? await loadOrder(o.id) : null);
});

// Create the order for a table, or add a new round of items to the running one.
router.post('/', staff, async (req, res) => {
  const { table_id, items } = req.body || {};
  if (!table_id || !Array.isArray(items) || !items.length) return res.status(400).json({ error: 'Add at least one item.' });
  for (const i of items) {
    if (!Number.isInteger(i.quantity) || i.quantity < 1 || i.quantity > 50) return res.status(400).json({ error: 'Quantity must be between 1 and 50.' });
  }

  const conn = await db.getConnection();
  let orderId, kitchenSummaries = [];
  try {
    await conn.beginTransaction();
    const [[table]] = await conn.query('SELECT t.*, b.name AS block_name FROM dining_tables t JOIN blocks b ON b.id=t.block_id WHERE t.id = ? AND t.active = 1', [table_id]);
    if (!table) { await conn.rollback(); return res.status(404).json({ error: 'Table not found.' }); }

    let [[order]] = await conn.query("SELECT * FROM orders WHERE table_id = ? AND status = 'open' FOR UPDATE", [table_id]);
    if (order && req.user.role === 'waiter' && order.waiter_id !== req.user.id) {
      const [[w]] = await conn.query('SELECT name FROM users WHERE id = ?', [order.waiter_id]);
      await conn.rollback();
      return res.status(409).json({ error: `${w.name} is already serving this table.` });
    }
    if (!order) {
      const [r] = await conn.query('INSERT INTO orders (table_id, waiter_id) VALUES (?, ?)', [table_id, req.user.id]);
      order = { id: r.insertId };
    }
    orderId = order.id;

    const [menu] = await conn.query('SELECT * FROM menu_items WHERE id IN (?) AND active = 1', [items.map((i) => i.menu_item_id)]);
    const byId = Object.fromEntries(menu.map((m) => [m.id, m]));
    for (const i of items) {
      const m = byId[i.menu_item_id];
      if (!m) { await conn.rollback(); return res.status(400).json({ error: 'An item on your list is no longer on the menu.' }); }
      if (!m.available) { await conn.rollback(); return res.status(409).json({ error: `${m.name} just sold out. Remove it and try again.` }); }
    }

    const groups = {};
    items.forEach((i) => { const m = byId[i.menu_item_id]; (groups[m.kitchen_id] = groups[m.kitchen_id] || []).push({ i, m }); });

    for (const kid of Object.keys(groups)) {
      const [[{ n }]] = await conn.query('SELECT COALESCE(MAX(batch_no), 0) + 1 AS n FROM kots WHERE order_id = ? AND kitchen_id = ?', [orderId, kid]);
      const [k] = await conn.query('INSERT INTO kots (order_id, kitchen_id, batch_no) VALUES (?, ?, ?)', [orderId, kid, n]);
      await conn.query(
        'INSERT INTO order_items (order_id, kot_id, kitchen_id, menu_item_id, name, price, gst_rate, quantity, notes) VALUES ?',
        [groups[kid].map(({ i, m }) => [orderId, k.insertId, kid, m.id, m.name, m.price, m.gst_rate, i.quantity, (i.notes || '').trim().slice(0, 200) || null])]
      );
      kitchenSummaries.push({ kitchen_id: Number(kid), text: groups[kid].map(({ i, m }) => `${i.quantity}× ${m.name}`).join(', ') });
    }
    await conn.commit();

    const tableLabel = `${table.block_name} ${table.number}`;
    touched(kitchenSummaries.map((k) => k.kitchen_id));
    for (const k of kitchenSummaries) {
      rt.emit(`kitchen:${k.kitchen_id}`, 'kot:new', { order_id: orderId, table: tableLabel });
      cooksOf(k.kitchen_id).then((ids) =>
        notifyUsers(ids, { title: `New order for ${tableLabel}`, body: k.text, data: { type: 'new_kot', order_id: orderId } })).catch(() => {});
    }
    res.json(await loadOrder(orderId));
  } catch (e) {
    await conn.rollback().catch(() => {});
    throw e;
  } finally {
    conn.release();
  }
});

async function itemWithOrder(id) {
  const [[it]] = await db.query(
    'SELECT i.*, o.waiter_id, o.status AS order_status FROM order_items i JOIN orders o ON o.id = i.order_id WHERE i.id = ?', [id]);
  return it;
}

router.post('/items/:id/served', staff, async (req, res) => {
  const it = await itemWithOrder(req.params.id);
  if (!it) return res.status(404).json({ error: 'Item not found.' });
  if (!mayTouch(req.user, it)) return res.status(403).json({ error: 'This table belongs to another waiter.' });
  if (it.status !== 'ready') return res.status(409).json({ error: 'This item is not ready yet.' });
  await db.query("UPDATE order_items SET status = 'served' WHERE id = ?", [it.id]);
  touched();
  res.json({ ok: true });
});

router.post('/items/:id/cancel', staff, async (req, res) => {
  const it = await itemWithOrder(req.params.id);
  if (!it || it.order_status !== 'open') return res.status(404).json({ error: 'Item not found.' });
  if (!mayTouch(req.user, it)) return res.status(403).json({ error: 'This table belongs to another waiter.' });
  if (req.user.role === 'waiter' && it.status !== 'pending') {
    return res.status(409).json({ error: 'The kitchen has already started this item. Ask an admin to remove it.' });
  }
  if (it.status === 'cancelled') return res.json({ ok: true });
  await db.query("UPDATE order_items SET status = 'cancelled' WHERE id = ?", [it.id]);
  touched([it.kitchen_id]);
  res.json({ ok: true });
});

router.post('/:id/serve-ready', staff, async (req, res) => {
  const o = await loadOrder(req.params.id);
  if (!o) return res.status(404).json({ error: 'Order not found.' });
  if (!mayTouch(req.user, o)) return res.status(403).json({ error: 'This table belongs to another waiter.' });
  await db.query("UPDATE order_items SET status = 'served' WHERE order_id = ? AND status = 'ready'", [o.id]);
  touched();
  res.json({ ok: true });
});

// Close an empty order (everything cancelled) and free the table.
router.post('/:id/cancel', staff, async (req, res) => {
  const o = await loadOrder(req.params.id);
  if (!o || o.status !== 'open') return res.status(404).json({ error: 'Order not found.' });
  if (!mayTouch(req.user, o)) return res.status(403).json({ error: 'This table belongs to another waiter.' });
  if (o.items.some((i) => i.status !== 'cancelled')) return res.status(409).json({ error: 'Remove every item before cancelling the order.' });
  await db.query("UPDATE orders SET status = 'cancelled', closed_at = NOW() WHERE id = ?", [o.id]);
  touched();
  res.json({ ok: true });
});

router.get('/:id/bill-preview', staff, async (req, res) => {
  const o = await loadOrder(req.params.id);
  if (!o) return res.status(404).json({ error: 'Order not found.' });
  if (!mayTouch(req.user, o)) return res.status(403).json({ error: 'This table belongs to another waiter.' });
  const s = await getSettings();
  res.json({
    order: { id: o.id, table_number: o.table_number, block_name: o.block_name, waiter_name: o.waiter_name, created_at: o.created_at, status: o.status },
    unfinished: o.items.filter((i) => ['pending', 'preparing'].includes(i.status)).length,
    bill: compute(o.items, s, Number(req.query.discount || 0) && req.user.role === 'admin' ? req.query.discount : 0),
    business: { name: s.restaurant_name, address: s.address, gstin: s.gstin, fssai: s.fssai },
  });
});

router.post('/:id/checkout', staff, async (req, res) => {
  const { payment_mode } = req.body || {};
  if (!['cash', 'card', 'upi'].includes(payment_mode)) return res.status(400).json({ error: 'Choose how the guest paid.' });
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    const [[o]] = await conn.query(`${ORDER_SQL} WHERE o.id = ? FOR UPDATE`, [req.params.id]);
    if (!o || o.status !== 'open') { await conn.rollback(); return res.status(409).json({ error: 'This order is already closed.' }); }
    if (!mayTouch(req.user, o)) { await conn.rollback(); return res.status(403).json({ error: 'This table belongs to another waiter.' }); }
    const [items] = await conn.query('SELECT * FROM order_items WHERE order_id = ?', [o.id]);
    if (!items.some((i) => i.status !== 'cancelled')) { await conn.rollback(); return res.status(400).json({ error: 'There are no items to bill.' }); }
    if (req.user.role !== 'admin' && items.some((i) => ['pending', 'preparing'].includes(i.status))) {
      await conn.rollback();
      return res.status(409).json({ error: 'Some items are still in the kitchen. Close the table once they are served.' });
    }
    const s = await getSettings();
    const discount = req.user.role === 'admin' ? Number(req.body.discount || 0) : 0;
    const b = compute(items, s, discount);
    const [r] = await conn.query(
      `INSERT INTO bills (order_id, subtotal, discount, service_charge, cgst, sgst, round_off, total, payment_mode, cashier_id)
       VALUES (?,?,?,?,?,?,?,?,?,?)`,
      [o.id, b.subtotal, b.discount, b.service_charge, b.cgst, b.sgst, b.round_off, b.total, payment_mode, req.user.id]);
    const billNo = `INV-${new Date().getFullYear()}-${String(r.insertId).padStart(6, '0')}`;
    await conn.query('UPDATE bills SET bill_no = ? WHERE id = ?', [billNo, r.insertId]);
    await conn.query("UPDATE order_items SET status = 'served' WHERE order_id = ? AND status IN ('ready','pending','preparing')", [o.id]);
    await conn.query("UPDATE orders SET status = 'closed', closed_at = NOW() WHERE id = ?", [o.id]);
    await conn.commit();
    touched();
    res.json({
      bill_no: billNo, payment_mode, bill: b,
      order: { table_number: o.table_number, block_name: o.block_name, waiter_name: o.waiter_name },
      business: { name: s.restaurant_name, address: s.address, gstin: s.gstin, fssai: s.fssai },
      paid_at: new Date().toISOString(),
    });
  } catch (e) {
    await conn.rollback().catch(() => {});
    throw e;
  } finally {
    conn.release();
  }
});

module.exports = router;
