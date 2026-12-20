// DEMO MODE ONLY — used when Supabase environment variables are missing, so the site can be
// tried locally. Data lives in this browser's localStorage and is NOT shared between devices.
// Production uses Supabase (see src/lib/api.js and supabase/schema.sql).
import { SEED_GAMES } from './seed.js';
import {
  ACTIVE_STATUSES, DEFAULT_SETTINGS, freeStation, normalizePhone, nowInTZ, addDays, hourlyRate,
} from './booking.js';

const KEY = 'gz-demo-db-v1';
const SESSION_KEY = 'gz-demo-admin';
export const DEMO_ADMIN_EMAIL = 'admin@gamezone.local';
const DEMO_ADMIN_PASSWORD = import.meta.env?.VITE_DEMO_ADMIN_PASSWORD || 'gamezone';

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw);
  } catch { /* ignore */ }
  return { settings: { ...DEFAULT_SETTINGS }, games: SEED_GAMES.map((g) => ({ ...g })), customers: [], bookings: [] };
}
function save(db) {
  localStorage.setItem(KEY, JSON.stringify(db));
  window.dispatchEvent(new Event('gz-demo-change'));
}
const delay = (v) => new Promise((r) => setTimeout(() => r(v), 120));
const fail = (code) => { const e = new Error(code); e.code = code; throw e; };
const isAdmin = () => sessionStorage.getItem(SESSION_KEY) === '1';

export const demo = {
  async getSettings() { return delay(load().settings); },
  async updateSettings(patch) {
    if (!isAdmin()) fail('NOT_ADMIN');
    const db = load(); db.settings = { ...db.settings, ...patch }; save(db); return delay(db.settings);
  },
  async listGames({ includeInactive = false } = {}) {
    const g = load().games.filter((x) => includeInactive || x.active).sort((a, b) => a.sort_order - b.sort_order);
    return delay(g);
  },
  async upsertGame(game) {
    if (!isAdmin()) fail('NOT_ADMIN');
    const db = load();
    const i = db.games.findIndex((g) => g.id === game.id);
    if (i >= 0) db.games[i] = { ...db.games[i], ...game }; else db.games.push(game);
    save(db); return delay(game);
  },
  async getBookedRanges(date) {
    return delay(load().bookings
      .filter((b) => b.booking_date === date && ACTIVE_STATUSES.includes(b.status))
      .map(({ start_min, duration_min, station }) => ({ start_min, duration_min, station })));
  },
  async createBooking(p) {
    const db = load();
    const s = db.settings;
    const admin = isAdmin() && p.asAdmin;
    const name = String(p.name || '').trim();
    if (name.length < 2) fail('INVALID_NAME');
    const phone = normalizePhone(p.phone);
    if (!phone) fail('INVALID_PHONE');
    const g = db.games.find((x) => x.id === p.gameId);
    if (!g || (!g.active && !admin)) fail('INVALID_GAME');
    if (p.players < 1 || p.players > g.max_players) fail('INVALID_PLAYERS');
    if (p.startMin < s.open_min || p.startMin + p.durationMin > s.close_min) fail('OUTSIDE_HOURS');
    const now = nowInTZ(s.timezone);
    if (!admin) {
      if (p.date < now.date || (p.date === now.date && p.startMin <= now.minutes)) fail('SLOT_IN_PAST');
      if (p.date > addDays(now.date, s.max_days_ahead)) fail('TOO_FAR_AHEAD');
      const pend = db.bookings.filter((b) => b.phone === phone && b.status === 'pending' && b.booking_date >= now.date);
      if (pend.length >= 3) fail('TOO_MANY_PENDING');
    }
    const sameDay = db.bookings.filter((b) => b.booking_date === p.date && ACTIVE_STATUSES.includes(b.status));
    const station = freeStation(sameDay, s.stations, p.startMin, p.durationMin);
    if (!station) fail('SLOT_TAKEN');

    let cust = db.customers.find((c) => c.phone === phone);
    if (!cust) { cust = { id: crypto.randomUUID(), phone, created_at: new Date().toISOString() }; db.customers.push(cust); }
    cust.name = name; cust.last_booking_at = new Date().toISOString();

    let code;
    do {
      code = `GZ${p.date.slice(5, 7)}${p.date.slice(8, 10)}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
    } while (db.bookings.some((b) => b.booking_code === code));

    const rate = hourlyRate(g, p.players);
    const b = {
      id: crypto.randomUUID(), booking_code: code, customer_id: cust.id, customer_name: name, phone,
      game_id: g.id, game_title: g.title, players: p.players, booking_date: p.date, start_min: p.startMin,
      duration_min: p.durationMin, station, hourly_rate: rate, total_amount: Math.round((rate * p.durationMin) / 60),
      status: admin ? p.status || 'confirmed' : 'pending', source: admin ? p.source || 'walk_in' : 'web',
      notes: p.notes || null, created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
    };
    db.bookings.push(b); save(db);
    return delay(b);
  },
  // ---- admin ----
  async signIn(email, password) {
    if (password !== DEMO_ADMIN_PASSWORD) fail('INVALID_LOGIN');
    sessionStorage.setItem(SESSION_KEY, '1');
    return delay({ email: email || DEMO_ADMIN_EMAIL });
  },
  async signOut() { sessionStorage.removeItem(SESSION_KEY); },
  async getAdmin() { return isAdmin() ? { email: DEMO_ADMIN_EMAIL } : null; },
  async listBookings() {
    if (!isAdmin()) fail('NOT_ADMIN');
    return delay([...load().bookings].sort((a, b) => (b.booking_date + b.start_min).localeCompare(a.booking_date + a.start_min)));
  },
  async updateBooking(id, patch) {
    if (!isAdmin()) fail('NOT_ADMIN');
    const db = load();
    const b = db.bookings.find((x) => x.id === id);
    if (!b) fail('NOT_FOUND');
    const next = { ...b, ...patch };
    if (ACTIVE_STATUSES.includes(next.status) && !ACTIVE_STATUSES.includes(b.status)) {
      const others = db.bookings.filter((x) => x.id !== id && x.booking_date === b.booking_date && ACTIVE_STATUSES.includes(x.status) && x.station === b.station);
      if (others.some((x) => x.start_min < b.start_min + b.duration_min && b.start_min < x.start_min + x.duration_min)) fail('SLOT_TAKEN');
    }
    Object.assign(b, patch, { updated_at: new Date().toISOString() });
    save(db); return delay(b);
  },
  subscribe(cb) {
    const h = () => cb();
    window.addEventListener('gz-demo-change', h);
    window.addEventListener('storage', h);
    return () => { window.removeEventListener('gz-demo-change', h); window.removeEventListener('storage', h); };
  },
};
