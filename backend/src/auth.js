const jwt = require('jsonwebtoken');
const db = require('./db');

const sign = (u) =>
  jwt.sign({ id: u.id, role: u.role, kitchen_id: u.kitchen_id, name: u.name }, process.env.JWT_SECRET, { expiresIn: '12h' });

// auth(['admin','waiter']) -> only those roles. auth() -> any signed-in user.
const auth = (roles) => async (req, res, next) => {
  try {
    const token = (req.headers.authorization || '').replace(/^Bearer /, '');
    req.user = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return res.status(401).json({ error: 'Your session has expired. Sign in again.' });
  }
  const [[u]] = await db.query('SELECT active FROM users WHERE id = ?', [req.user.id]);
  if (!u || !u.active) return res.status(401).json({ error: 'This account is no longer active.' });
  if (roles && !roles.includes(req.user.role)) return res.status(403).json({ error: 'You do not have access to this.' });
  next();
};

module.exports = { sign, auth };
