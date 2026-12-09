import { useCallback, useEffect, useRef, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { useLive } from './live';

// Loads data when the screen is focused, when `deps` change, and whenever the server pushes one of `events`.
export function useData(loader, deps = [], events = []) {
  const ref = useRef(loader);
  ref.current = loader;
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try { setData(await ref.current()); setError(null); } catch (e) { setError(e.message); }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load, ...deps])); // eslint-disable-line
  useLive(events, load);
  useEffect(() => { const t = setInterval(load, 45000); return () => clearInterval(t); }, [load]); // safety net if the socket drops

  const refresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };
  return { data, error, refresh, refreshing, reload: load, setData };
}

export const useTick = (ms = 30000) => {
  const [, set] = useState(0);
  useEffect(() => { const t = setInterval(() => set((n) => n + 1), ms); return () => clearInterval(t); }, [ms]);
};
