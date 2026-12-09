export const money = (n) => {
  const v = Number(n || 0);
  return '₹' + v.toLocaleString('en-IN', { minimumFractionDigits: Number.isInteger(v) ? 0 : 2, maximumFractionDigits: 2 });
};
export const minsSince = (d) => Math.max(0, Math.floor((Date.now() - new Date(d).getTime()) / 60000));
export const ago = (d) => {
  const m = minsSince(d);
  if (m < 1) return 'Just now';
  if (m < 60) return `${m} min`;
  return `${Math.floor(m / 60)} h ${m % 60} min`;
};
export const initials = (name = '') => name.split(' ').map((p) => p[0]).slice(0, 2).join('').toUpperCase();
export const roleLabel = { admin: 'Admin', waiter: 'Waiter', cook: 'Kitchen cook' };
