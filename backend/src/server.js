require('dotenv').config();
require('express-async-errors');
const http = require('http');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const realtime = require('./realtime');

if (!process.env.JWT_SECRET || process.env.JWT_SECRET === 'change-me') {
  console.error('Set a strong JWT_SECRET in .env before starting the server.');
  process.exit(1);
}

const app = express();
app.set('trust proxy', 1); // behind Caddy / nginx
app.use(helmet());
app.use(cors());
app.use(express.json({ limit: '200kb' }));

app.get('/health', (_req, res) => res.json({ ok: true }));
app.use('/api/auth/login', rateLimit({ windowMs: 15 * 60 * 1000, max: 40, standardHeaders: true, message: { error: 'Too many sign-in attempts. Try again in a few minutes.' } }));
app.use('/api/auth', require('./routes/auth'));
app.use('/api', require('./routes/menu'));
app.use('/api/orders', require('./routes/orders'));
app.use('/api/kitchen', require('./routes/kitchen'));
app.use('/api/admin', require('./routes/admin'));

app.use((req, res) => res.status(404).json({ error: 'Not found.' }));
app.use((err, req, res, _next) => {
  if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'That name or username is already taken.' });
  console.error(err);
  res.status(500).json({ error: 'Something went wrong on the server. Try again.' });
});

const server = http.createServer(app);
realtime.init(server);
const port = Number(process.env.PORT || 4000);
server.listen(port, () => console.log(`Restaurant API listening on :${port}`));
