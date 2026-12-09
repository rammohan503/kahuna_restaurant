// Creates the database (if missing), tables, default settings and sample data.
// Safe to run again: it only seeds when the users table is empty.
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');

(async () => {
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || '127.0.0.1', port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER, password: process.env.DB_PASSWORD, multipleStatements: true, decimalNumbers: true,
    allowPublicKeyRetrieval: true
  });
  const db = process.env.DB_NAME;
  await conn.query(`CREATE DATABASE IF NOT EXISTS \`${db}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
  await conn.query(`USE \`${db}\``);
  await conn.query(fs.readFileSync(path.join(__dirname, '../db/schema.sql'), 'utf8'));
  console.log('Tables ready.');

  const [[{ n }]] = await conn.query('SELECT COUNT(*) AS n FROM users');
  if (n > 0) { console.log('Data already present, skipping sample data.'); return conn.end(); }

  const hash = (p) => bcrypt.hashSync(p, 10);
  const ins = async (sql, rows) => (await conn.query(sql, [rows]))[0];

  await conn.query("INSERT INTO settings (k, v) VALUES ('restaurant_name','My Restaurant'),('gst_enabled','1'),('gst_rate','5'),('price_mode','exclusive'),('service_charge_pct','0')");
  await ins('INSERT INTO kitchens (name) VALUES ?', [['Main Kitchen'], ['Tandoor Kitchen'], ['Chinese Kitchen'], ['Beverages & Desserts']]);
  await ins('INSERT INTO blocks (name) VALUES ?', [['Block A'], ['Block B'], ['Block C']]);

  const tables = [];
  [['A', 1, 10], ['B', 2, 10], ['C', 3, 8]].forEach(([L, blockId, count]) => {
    for (let i = 1; i <= count; i++) tables.push([blockId, `${L}${i}`, i % 3 === 0 ? 6 : i % 2 === 0 ? 4 : 2]);
  });
  await ins('INSERT INTO dining_tables (block_id, number, capacity) VALUES ?', tables);

  await ins('INSERT INTO users (name, username, password_hash, role, kitchen_id) VALUES ?', [
    ['Admin', 'admin', hash('Admin@123'), 'admin', null],
    ['Ravi Kumar', 'waiter1', hash('Welcome@123'), 'waiter', null],
    ['Anita Rao', 'waiter2', hash('Welcome@123'), 'waiter', null],
    ['Chef Main', 'cook_main', hash('Welcome@123'), 'cook', 1],
    ['Chef Tandoor', 'cook_tandoor', hash('Welcome@123'), 'cook', 2],
    ['Chef Chinese', 'cook_chinese', hash('Welcome@123'), 'cook', 3],
    ['Bar Counter', 'cook_bar', hash('Welcome@123'), 'cook', 4],
  ]);

  const cats = ['Starters', 'Tandoor', 'Main Course', 'Rice & Biryani', 'Breads', 'Chinese', 'Beverages', 'Desserts'];
  await ins('INSERT INTO categories (name, sort_order) VALUES ?', cats.map((c, i) => [c, i]));
  // [category, kitchen, name, price, veg]
  const menu = [
    [1, 1, 'Crispy Corn', 180, 1], [1, 3, 'Chilli Paneer', 240, 1], [1, 3, 'Chicken 65', 260, 0],
    [2, 2, 'Paneer Tikka', 280, 1], [2, 2, 'Tandoori Chicken (Half)', 320, 0], [2, 2, 'Malai Kebab', 300, 0],
    [3, 1, 'Paneer Butter Masala', 270, 1], [3, 1, 'Dal Makhani', 220, 1], [3, 1, 'Butter Chicken', 320, 0], [3, 1, 'Mutton Rogan Josh', 410, 0],
    [4, 1, 'Veg Biryani', 240, 1], [4, 1, 'Chicken Dum Biryani', 300, 0], [4, 1, 'Jeera Rice', 140, 1],
    [5, 2, 'Butter Naan', 50, 1], [5, 2, 'Garlic Naan', 60, 1], [5, 2, 'Tandoori Roti', 30, 1],
    [6, 3, 'Veg Hakka Noodles', 200, 1], [6, 3, 'Chicken Fried Rice', 240, 0], [6, 3, 'Veg Manchurian', 220, 1],
    [7, 4, 'Fresh Lime Soda', 80, 1], [7, 4, 'Mango Lassi', 110, 1], [7, 4, 'Cold Coffee', 130, 1],
    [8, 4, 'Gulab Jamun (2 pc)', 100, 1], [8, 4, 'Vanilla Ice Cream', 90, 1], [8, 4, 'Brownie with Ice Cream', 170, 1],
  ];
  await ins('INSERT INTO menu_items (category_id, kitchen_id, name, price, is_veg) VALUES ?', menu);

  console.log('\nSample data created. Sign in with:');
  console.log('  admin / Admin@123        waiter1, waiter2 / Welcome@123');
  console.log('  cook_main, cook_tandoor, cook_chinese, cook_bar / Welcome@123');
  console.log('CHANGE THESE PASSWORDS from the Manage > Users screen before going live.\n');
  await conn.end();
})().catch((e) => { console.error(e); process.exit(1); });
