import { useEffect, useRef } from 'react';
import { io } from 'socket.io-client';
import { API_URL } from './api';

let socket = null;
const listeners = new Set();

export function connectSocket(token) {
  disconnectSocket();
  socket = io(API_URL, { auth: { token }, transports: ['websocket'], reconnection: true, reconnectionDelayMax: 5000 });
  socket.onAny((event, payload) => listeners.forEach((l) => l(event, payload)));
}
export function disconnectSocket() {
  if (socket) { socket.removeAllListeners(); socket.disconnect(); socket = null; }
}

// Run `cb` whenever one of `events` arrives from the server.
export function useLive(events, cb) {
  const ref = useRef(cb);
  ref.current = cb;
  useEffect(() => {
    const l = (ev, p) => { if (events.includes(ev)) ref.current(ev, p); };
    listeners.add(l);
    return () => listeners.delete(l);
  }, []); // eslint-disable-line
}
