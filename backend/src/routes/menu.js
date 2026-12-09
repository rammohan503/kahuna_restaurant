const express = require('express');
const db = require('../db');
const { auth } = require('../auth');
const { getSettings } = require('../settings');

const router = express.Router();

router.get('/menu', auth(['waiter', 'admin']), async (req, res) => {
  const [categories] = await db.query('SELECT id, name FROM categories WHERE active = 1 ORDER BY sort_order, name');
  const [items] = await db.query(
    `SELECT m.id, m.name, m.price, m.is_veg, m.available, m.category_id, m.kitchen_id, k.name AS kitchen_name
       FROM menu_items m JOIN kitchens k ON k.id = m.kitchen_id
      WHERE m.active = 1 AND k.active = 1 ORDER BY m.name`
  );
  res.json({ categories, items });
});

router.get('/tables', auth(['waiter', 'admin']), async (req, res) => {
  const [blocks] = await db.query('SELECT id, name FROM blocks WHERE active = 1 ORDER BY id');
  const [tables] = await db.query(
    `SELECT t.id, t.block_id, t.number, t.capacity, o.id AS order_id, o.waiter_id, u.name AS waiter_name,
            (SELECT COUNT(*) FROM order_items i WHERE i.order_id = o.id AND i.status = 'ready') AS ready_count,
            (SELECT COUNT(*) FROM order_items i WHERE i.order_id = o.id AND i.status IN ('pending','preparing')) AS cooking_count
       FROM dining_tables t
       LEFT JOIN orders o ON o.table_id = t.id AND o.status = 'open'
       LEFT JOIN users u ON u.id = o.waiter_id
      WHERE t.active = 1 ORDER BY t.block_id, LENGTH(t.number), t.number`
  );
  res.json(blocks.map((b) => ({ ...b, tables: tables.filter((t) => t.block_id === b.id) })));
});

router.get('/settings', auth(), async (req, res) => {
  const s = await getSettings();
  res.json({ restaurant_name: s.restaurant_name });
});

module.exports = router;
