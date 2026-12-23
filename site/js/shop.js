// Basket, likes, orders. Kept in this browser only.
import { SHOP, byId } from './catalog.js';
const KEY = 'odd-daily:v1';
const st = { cart: [], likes: [], orders: [], code: null, ship: 'standard', sound: true };
try { const s = JSON.parse(localStorage.getItem(KEY) || '{}'); for (const k in st) if (k in s) st[k] = s[k]; st.cart = st.cart.filter((l) => byId[l.pid]); st.likes = st.likes.filter((p) => byId[p]); } catch { /* private mode */ }
const subs = new Set(); let t;
const emit = (what, d) => { clearTimeout(t); t = setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch { /* full or blocked */ } }, 80); for (const f of subs) f(what, d); };
export const shop = {
  state: st, on: (f) => subs.add(f),
  key: (pid, v, size) => `${pid}/${v}/${size || ''}`,
  count: () => st.cart.reduce((n, l) => n + l.qty, 0),
  inCart: (pid) => st.cart.filter((l) => l.pid === pid).reduce((n, l) => n + l.qty, 0),
  add(pid, v = 0, size = null, qty = 1) { const p = byId[pid], room = p.stock - this.inCart(pid); qty = Math.min(qty, room); if (qty <= 0) return 0; const key = this.key(pid, v, size), l = st.cart.find((x) => x.key === key); l ? l.qty += qty : st.cart.push({ key, pid, v, size, qty }); emit('cart', { pid, added: qty }); return qty; },
  setQty(key, q) { const l = st.cart.find((x) => x.key === key); if (!l) return; const others = this.inCart(l.pid) - l.qty; l.qty = Math.max(0, Math.min(q, byId[l.pid].stock - others)); if (!l.qty) st.cart = st.cart.filter((x) => x !== l); emit('cart', { pid: l.pid }); },
  clear() { st.cart = []; st.code = null; emit('cart', {}); },
  liked: (pid) => st.likes.includes(pid),
  like(pid) { const on = !st.likes.includes(pid); st.likes = on ? [pid, ...st.likes] : st.likes.filter((x) => x !== pid); emit('likes', { pid, on }); return on; },
  code(c) { c = c.trim().toUpperCase(); if (!SHOP.codes[c]) return false; st.code = c; emit('cart', {}); return true; }, dropCode() { st.code = null; emit('cart', {}); },
  setShip(s) { st.ship = s; emit('cart', {}); }, setSound(v) { st.sound = v; emit('sound', v); },
  totals() { const r = (n) => Math.round(n * 100) / 100, sub = st.cart.reduce((n, l) => n + byId[l.pid].price * l.qty, 0), off = st.code ? r(sub * SHOP.codes[st.code].off) : 0, after = sub - off; const ship = !st.cart.length ? 0 : st.ship === 'pickup' ? 0 : st.ship === 'express' ? SHOP.express : after >= SHOP.freeOver ? 0 : SHOP.delivery; const tax = r(after * SHOP.tax); return { sub, off, ship, tax, total: r(after + ship + tax), toFree: Math.max(0, SHOP.freeOver - after) }; },
  place(name) { const n = 'OD-' + String(Date.now() % 1e6).padStart(6, '0'), o = { n, at: Date.now(), name, lines: st.cart.map((l) => ({ ...l, name: byId[l.pid].name, price: byId[l.pid].price })), way: st.ship, ...this.totals() }; st.orders = [o, ...st.orders].slice(0, 20); st.cart = []; st.code = null; emit('cart', { ordered: true }); return o; },
};
