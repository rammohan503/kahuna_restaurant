const db = require('./db');

const DEFAULTS = {
  restaurant_name: 'My Restaurant',
  address: '',
  gstin: '',
  fssai: '',
  gst_enabled: '1',
  gst_rate: '5',            // suggested default for restaurants (no input tax credit). Confirm with your CA.
  price_mode: 'exclusive',  // 'exclusive' = GST added on top, 'inclusive' = GST inside menu price
  service_charge_pct: '0',
};

async function getSettings() {
  const [rows] = await db.query('SELECT k, v FROM settings');
  const s = { ...DEFAULTS };
  rows.forEach((r) => (s[r.k] = r.v));
  return s;
}

async function saveSettings(input) {
  for (const k of Object.keys(DEFAULTS)) {
    if (input[k] === undefined) continue;
    await db.query('INSERT INTO settings (k, v) VALUES (?, ?) ON DUPLICATE KEY UPDATE v = VALUES(v)', [k, String(input[k])]);
  }
}

module.exports = { getSettings, saveSettings, DEFAULTS };
