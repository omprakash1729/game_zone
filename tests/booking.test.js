import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  bookingsToCSV, buildWhatsAppMessage, computeSlots, freeStation, hourlyRate, normalizePhone,
  isFlatRate, totalFor, validateBooking, whatsappUrl, nowInTZ, fmtRange,
} from '../src/lib/booking.js';
import { SEED_GAMES } from '../src/lib/seed.js';

const spidey = SEED_GAMES.find((g) => g.id === 'spider-man-2');
const gta = SEED_GAMES.find((g) => g.id === 'gta-vi');
const settings = { open_min: 600, close_min: 1380, slot_step_min: 60, stations: 1, timezone: 'Asia/Kolkata' };
const tomorrowish = { date: '2026-12-20', minutes: 9 * 60 };

test('price is per group per hour, by player count', () => {
  assert.equal(hourlyRate(spidey, 1), 150);
  assert.equal(hourlyRate(spidey, 2), 200);
  assert.equal(hourlyRate(spidey, 3), 250);
  assert.equal(totalFor(spidey, 2, 120), 400); // the example from the brief
  assert.equal(totalFor(gta, 3, 120), 280); // flat ₹140/hr for any group
  assert.equal(isFlatRate(gta), true);
  assert.equal(isFlatRate(spidey), false);
  assert.equal(totalFor(spidey, 1, 90), 225);
});

test('players are clamped to the game max', () => {
  assert.equal(hourlyRate({ ...spidey, max_players: 2 }, 3), 200);
});

test('slots: booked ranges disable every overlapping start', () => {
  const booked = [{ start_min: 840, duration_min: 120, station: 1 }]; // 2–4 PM
  const slots = computeSlots({ settings, booked, date: '2026-12-21', durationMin: 60, now: tomorrowish });
  const at = (h) => slots.find((s) => s.start === h * 60);
  assert.equal(at(13).available, true);
  assert.equal(at(14).reason, 'booked');
  assert.equal(at(15).reason, 'booked');
  assert.equal(at(16).available, true);
  // a 2h session starting at 1 PM would overlap 2 PM
  const two = computeSlots({ settings, booked, date: '2026-12-21', durationMin: 120, now: tomorrowish });
  assert.equal(two.find((s) => s.start === 780).reason, 'booked');
  assert.equal(two.find((s) => s.start === 720).available, true);
});

test('slots: sessions may not run past closing time', () => {
  const slots = computeSlots({ settings, booked: [], date: '2026-12-21', durationMin: 120, now: tomorrowish });
  assert.equal(slots.find((s) => s.start === 1320).reason, 'closing'); // 10 PM + 2h > 11 PM
  assert.equal(slots.find((s) => s.start === 1260).available, true);
});

test('slots: past times today are disabled', () => {
  const slots = computeSlots({ settings, booked: [], date: '2026-12-20', durationMin: 60, now: { date: '2026-12-20', minutes: 14 * 60 + 5 } });
  assert.equal(slots.find((s) => s.start === 840).reason, 'past');
  assert.equal(slots.find((s) => s.start === 900).available, true);
});

test('multi-station: a slot is only full when no single station is free for the whole session', () => {
  const s2 = { ...settings, stations: 2 };
  const booked = [
    { start_min: 600, duration_min: 60, station: 1 }, // st1 10–11
    { start_min: 660, duration_min: 60, station: 2 }, // st2 11–12
  ];
  // 10–12 needs one station free for both hours: st1 busy 10–11, st2 busy 11–12 → none
  assert.equal(freeStation(booked, 2, 600, 120), null);
  assert.equal(freeStation(booked, 2, 600, 60), 2);
  const slots = computeSlots({ settings: s2, booked, date: '2026-12-21', durationMin: 120, now: tomorrowish });
  assert.equal(slots.find((s) => s.start === 600).reason, 'booked');
});

test('back-to-back bookings do not count as overlapping', () => {
  const booked = [{ start_min: 600, duration_min: 60, station: 1 }];
  assert.equal(freeStation(booked, 1, 660, 60), 1);
});

test('phone normalisation', () => {
  assert.equal(normalizePhone('93453 86055'), '9345386055');
  assert.equal(normalizePhone('+91 93453-86055'), '9345386055');
  assert.equal(normalizePhone('09345386055'), '9345386055');
  assert.equal(normalizePhone('12345'), null);
  assert.equal(normalizePhone('5345386055'), null);
});

test('validation lists missing fields', () => {
  const e = validateBooking({ name: 'A', phone: '1', gameId: '', players: 1, date: '2026-12-21', durationMin: 60, startMin: null });
  assert.deepEqual(Object.keys(e).sort(), ['gameId', 'name', 'phone', 'startMin']);
  assert.deepEqual(validateBooking({ name: 'Arun', phone: '9345386055', gameId: 'x', players: 2, date: '2026-12-21', durationMin: 60, startMin: 600 }), {});
});

test('WhatsApp message and URL', () => {
  const b = {
    booking_code: 'GZ1221-AB12C', customer_name: 'Arun & Co', phone: '9876543210', game_title: "Marvel's Spider-Man 2",
    players: 2, booking_date: '2026-12-21', start_min: 840, duration_min: 120, total_amount: 400,
  };
  const msg = buildWhatsAppMessage(b);
  assert.match(msg, /Customer Name: Arun & Co/);
  assert.match(msg, /Time Slot: 2:00 PM – 4:00 PM/);
  assert.match(msg, /Duration: 2 hours/);
  assert.match(msg, /Total Amount: ₹400/);
  assert.match(msg, /Please confirm my booking\.$/);
  const url = whatsappUrl('9345386055', msg);
  assert.ok(url.startsWith('https://wa.me/919345386055?text='));
  assert.equal(decodeURIComponent(url.split('text=')[1]), msg);
  assert.ok(!url.includes('&Co')); // ampersand is encoded
});

test('CSV escapes quotes, commas and formula injection', () => {
  const csv = bookingsToCSV([{ booking_code: 'GZ1', customer_name: '=HYPERLINK("x")', phone: '9876543210', game_title: 'A, B', players: 1,
    booking_date: '2026-12-21', start_min: 600, duration_min: 60, station: 1, total_amount: 150, status: 'no_show', source: 'web' }]);
  assert.ok(csv.includes(`"'=HYPERLINK(""x"")"`));
  assert.ok(csv.includes('"A, B"'));
  assert.ok(csv.includes('No Show'));
});

test('timezone helper returns IST date and minutes', () => {
  const r = nowInTZ('Asia/Kolkata', new Date('2026-12-20T20:00:00Z')); // 01:30 IST next day
  assert.deepEqual(r, { date: '2026-12-21', minutes: 90 });
  assert.equal(fmtRange(1380, 60), '11:00 PM – 12:00 AM');
});
