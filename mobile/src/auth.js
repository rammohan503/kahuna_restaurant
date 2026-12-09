import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { api, setToken, setAuthFail } from './api';
import { connectSocket, disconnectSocket } from './live';
import { registerForPush } from './push';

// expo-secure-store has no web implementation; fall back to localStorage in browsers.
const storage = Platform.OS === 'web'
  ? {
      get: async (k) => (typeof localStorage !== 'undefined' ? localStorage.getItem(k) : null),
      set: async (k, v) => { if (typeof localStorage !== 'undefined') localStorage.setItem(k, v); },
      del: async (k) => { if (typeof localStorage !== 'undefined') localStorage.removeItem(k); },
    }
  : {
      get: (k) => SecureStore.getItemAsync(k),
      set: (k, v) => SecureStore.setItemAsync(k, v),
      del: (k) => SecureStore.deleteItemAsync(k),
    };

const Ctx = createContext(null);
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [restaurant, setRestaurant] = useState('');
  const [booting, setBooting] = useState(true);
  const loggingOut = useRef(false);

  const start = useCallback(async (token, u, name) => {
    setToken(token);
    connectSocket(token);
    setUser(u);
    setRestaurant(name || '');
    registerForPush().then((t) => t && api('/auth/push-token', { method: 'POST', body: { token: t } }).catch(() => {}));
  }, []);

  const logout = useCallback(async () => {
    if (loggingOut.current) return;
    loggingOut.current = true;
    try { await api('/auth/push-token', { method: 'POST', body: { token: null } }); } catch {}
    disconnectSocket();
    setToken(null);
    await storage.del('session').catch(() => {});
    setUser(null);
    loggingOut.current = false;
  }, []);

  useEffect(() => {
    setAuthFail(logout);
    (async () => {
      try {
        const raw = await storage.get('session');
        if (raw) { const s = JSON.parse(raw); await start(s.token, s.user, s.restaurant); }
      } catch {}
      setBooting(false);
    })();
  }, [logout, start]);

  const login = async (username, password) => {
    const r = await api('/auth/login', { method: 'POST', body: { username, password } });
    await storage.set('session', JSON.stringify({ token: r.token, user: r.user, restaurant: r.restaurant }));
    await start(r.token, r.user, r.restaurant);
  };

  return <Ctx.Provider value={{ user, restaurant, booting, login, logout }}>{children}</Ctx.Provider>;
}
