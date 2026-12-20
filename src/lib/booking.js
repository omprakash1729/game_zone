// Pure booking logic shared by the customer site, the admin panel, the demo store and tests.
// Times are stored as "minutes after midnight" in the shop's timezone, dates as YYYY-MM-DD.

export const STATUSES = ['pending', 'confirmed', 'arrived', 'completed', 'no_show', 'cancelled'];
// Statuses that occupy a station. Cancelled and no-show bookings free their slot.
export const ACTIVE_STATUSES = ['pending', 'confirmed', 'arrived', 'completed'];

export const STATUS_LABEL = {
  pending: 'Pending WhatsApp',
  confirmed: 'Confirmed',
  arrived: 'Arrived',
  completed: 'Completed',
  no_show: 'No Show',
  cancelled: 'Cancelled',
};

export const DEFAULT_SETTINGS = {
  open_min: 660, // 11:00 AM
  close_min: 1380, // 11:00 PM
  slot_step_min: 60,
  stations: 1,
  whatsapp_number: '919345386055',
  timezone: 'Asia/Kolkata',
  max_days_ahead: 30,
};

export const DURATIONS = [60, 120, 180, 240];

export function clampPlayers(game, players) {
  const max = Math.max(1, Math.min(3, Number(game?.max_players) || 3));
  return Math.max(1, Math.min(max, Number(players) || 1));
}

/** Hourly price for the whole group (not per person). */
export function hourlyRate(game, players) {
  if (!game) return 0;
  const p = clampPlayers(game, players);
  return Number(game[`price_${p}`] ?? game.price_1 ?? 0);
}

/** True when a game costs the same for any group size (e.g. GTA VI). */
export function isFlatRate(game) {
  return !!game && Number(game.price_1) === Number(game.price_2) && Number(game.price_2) === Number(game.price_3);
}

export function totalFor(game, players, durationMin) {
  return Math.round((hourlyRate(game, players) * durationMin) / 60);
}

export function fmtTime(min) {
  const h24 = Math.floor(min / 60) % 24;
  const m = min % 60;
  const ampm = h24 >= 12 ? 'PM' : 'AM';
  const h = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h}:${String(m).padStart(2, '0')} ${ampm}`;
}

export function fmtRange(start, duration) {
  return `${fmtTime(start)} – ${fmtTime(start + duration)}`;
}

export function fmtDuration(min) {
  const h = min / 60;
  if (h === 1) return '1 hour';
  return `${Number.isInteger(h) ? h : h.toFixed(1)} hours`;
}

export function fmtMoney(n) {
  return `₹${Number(n || 0).toLocaleString('en-IN')}`;
}

export function fmtDate(iso, opts = { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) {
  if (!iso) return '';
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-IN', { ...opts, timeZone: 'UTC' });
}

export function minToHHMM(min) {
  return `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
}

export function hhmmToMin(s) {
  const [h, m] = String(s).split(':').map(Number);
  return h * 60 + (m || 0);
}

/** Returns a 10-digit Indian mobile number, or null when invalid. */
export function normalizePhone(raw) {
  let d = String(raw || '').replace(/\D/g, '');
  if (d.length === 12 && d.startsWith('91')) d = d.slice(2);
  else if (d.length === 11 && d.startsWith('0')) d = d.slice(1);
  return /^[6-9]\d{9}$/.test(d) ? d : null;
}

/** Current date and minute-of-day in the shop's timezone. */
export function nowInTZ(tz = DEFAULT_SETTINGS.timezone, at = new Date()) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: tz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(at)
      .map((p) => [p.type, p.value]),
  );
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    minutes: Number(parts.hour) * 60 + Number(parts.minute),
  };
}

export function addDays(iso, n) {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + n));
  return dt.toISOString().slice(0, 10);
}

export const overlaps = (a0, a1, b0, b1) => a0 < b1 && b0 < a1;

/**
 * First station (1..stations) that is free for [start, start+duration), or null.
 * `booked` holds the active bookings of that date: { start_min, duration_min, station }.
 */
export function freeStation(booked, stations, start, duration) {
  for (let s = 1; s <= stations; s++) {
    const clash = booked.some(
      (b) => Number(b.station) === s && overlaps(start, start + duration, b.start_min, b.start_min + b.duration_min),
    );
    if (!clash) return s;
  }
  return null;
}

/**
 * Bookable start times for a date and duration.
 * Each slot: { start, end, available, reason } where reason is 'past' | 'closing' | 'booked' | null.
 */
export function computeSlots({ settings = DEFAULT_SETTINGS, booked = [], date, durationMin, now, step, allowPast = false }) {
  const s = { ...DEFAULT_SETTINGS, ...settings };
  const inc = step || s.slot_step_min;
  const today = now || nowInTZ(s.timezone);
  const slots = [];
  for (let start = s.open_min; start < s.close_min; start += inc) {
    const end = start + durationMin;
    let reason = null;
    if (!allowPast && date === today.date && start <= today.minutes) reason = 'past';
    else if (!allowPast && date < today.date) reason = 'past';
    else if (end > s.close_min) reason = 'closing';
    else if (freeStation(booked, s.stations, start, durationMin) === null) reason = 'booked';
    slots.push({ start, end, available: reason === null, reason });
  }
  return slots;
}

/** Field-level validation for the booking form. Returns {} when valid. */
export function validateBooking(f) {
  const e = {};
  if (!f.name || f.name.trim().length < 2) e.name = 'Enter your name';
  if (!normalizePhone(f.phone)) e.phone = 'Enter a valid 10-digit mobile number';
  if (!f.gameId) e.gameId = 'Pick a game';
  if (!f.players) e.players = 'Choose players';
  if (!f.date) e.date = 'Pick a date';
  if (!f.durationMin) e.durationMin = 'Choose a duration';
  if (f.startMin === null || f.startMin === undefined) e.startMin = 'Pick a time slot';
  return e;
}

export function buildWhatsAppMessage(b, { anyGroup = false } = {}) {
  return [
    'Hello Game Zone!',
    '',
    'I would like to book a gaming session.',
    '',
    `Booking ID: ${b.booking_code}`,
    '',
    `Customer Name: ${b.customer_name}`,
    '',
    `Mobile Number: ${b.phone}`,
    '',
    `Game: ${b.game_title}`,
    '',
    `Players: ${anyGroup ? 'Any group size (flat rate)' : b.players}`,
    '',
    `Booking Date: ${fmtDate(b.booking_date)}`,
    '',
    `Time Slot: ${fmtRange(b.start_min, b.duration_min)}`,
    '',
    `Duration: ${fmtDuration(b.duration_min)}`,
    '',
    `Total Amount: ${fmtMoney(b.total_amount)}`,
    '',
    'Please confirm my booking.',
  ].join('\n');
}

export function whatsappUrl(number, text) {
  const n = String(number || DEFAULT_SETTINGS.whatsapp_number).replace(/\D/g, '');
  const full = n.length === 10 ? `91${n}` : n;
  return `https://wa.me/${full}?text=${encodeURIComponent(text)}`;
}

const CSV_COLS = [
  ['Booking ID', (b) => b.booking_code],
  ['Customer', (b) => b.customer_name],
  ['Phone', (b) => b.phone],
  ['Game', (b) => b.game_title],
  ['Players', (b) => b.players],
  ['Date', (b) => b.booking_date],
  ['Time', (b) => fmtRange(b.start_min, b.duration_min)],
  ['Duration (min)', (b) => b.duration_min],
  ['Station', (b) => b.station],
  ['Amount (INR)', (b) => b.total_amount],
  ['Status', (b) => STATUS_LABEL[b.status] || b.status],
  ['Source', (b) => b.source],
  ['Notes', (b) => b.notes || ''],
  ['Created At', (b) => b.created_at],
];

export function bookingsToCSV(rows) {
  const esc = (v) => {
    let s = String(v ?? '');
    if (/^[=+\-@]/.test(s)) s = `'${s}`; // block spreadsheet formula injection
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [CSV_COLS.map((c) => c[0]).join(',')];
  for (const r of rows) lines.push(CSV_COLS.map(([, f]) => esc(f(r))).join(','));
  return '﻿' + lines.join('\r\n');
}
