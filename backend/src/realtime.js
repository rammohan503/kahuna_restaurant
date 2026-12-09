const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');

let io;

function init(server) {
  io = new Server(server, { cors: { origin: '*' } });
  io.use((socket, next) => {
    try {
      socket.user = jwt.verify(socket.handshake.auth.token, process.env.JWT_SECRET);
      next();
    } catch {
      next(new Error('unauthorized'));
    }
  });
  io.on('connection', (socket) => {
    const u = socket.user;
    socket.join(`user:${u.id}`);
    if (u.role === 'cook' && u.kitchen_id) socket.join(`kitchen:${u.kitchen_id}`);
    if (u.role === 'waiter' || u.role === 'admin') socket.join('floor');
    if (u.role === 'admin') socket.join('admin');
  });
}

const emit = (rooms, event, payload = {}) => {
  if (!io) return;
  [].concat(rooms).forEach((r) => io.to(r).emit(event, payload));
};

module.exports = { init, emit };
