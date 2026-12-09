export const API_URL = (process.env.EXPO_PUBLIC_API_URL || 'http://192.168.1.10:4000').replace(/\/$/, '');

let token = null;
let onAuthFail = () => {};
export const setToken = (t) => { token = t; };
export const setAuthFail = (fn) => { onAuthFail = fn; };

export async function api(path, { method = 'GET', body } = {}) {
  let res;
  try {
    res = await fetch(`${API_URL}/api${path}`, {
      method,
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error("Can't reach the server. Check your internet connection.");
  }
  let data = null;
  try { data = await res.json(); } catch {}
  if (res.status === 401 && token) onAuthFail();
  if (!res.ok) throw new Error((data && data.error) || 'Something went wrong. Try again.');
  return data;
}
