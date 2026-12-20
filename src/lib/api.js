import { createClient } from '@supabase/supabase-js';
import { demo } from './demoStore.js';
import { DEFAULT_SETTINGS } from './booking.js';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;

/** True when Supabase is not configured: the app runs on a browser-only demo store. */
export const DEMO_MODE = !url || !key;
export const supabase = DEMO_MODE ? null : createClient(url, key);

const ERRORS = {
  SLOT_TAKEN: 'Sorry — that time slot was just booked. Please pick another slot.',
  SLOT_IN_PAST: 'That time has already passed. Please pick a later slot.',
  OUTSIDE_HOURS: 'That session runs past our opening hours. Pick an earlier slot or a shorter session.',
  INVALID_PHONE: 'Please enter a valid 10-digit mobile number.',
  INVALID_NAME: 'Please enter your name.',
  INVALID_GAME: 'That game is not available for booking right now.',
  INVALID_PLAYERS: 'That number of players is not supported for this game.',
  INVALID_DURATION: 'Please choose a valid session duration.',
  INVALID_SLOT: 'Please pick one of the listed time slots.',
  TOO_FAR_AHEAD: 'Bookings open a limited number of days in advance. Please choose an earlier date.',
  TOO_MANY_PENDING: 'You already have 3 bookings waiting for confirmation. Please confirm them on WhatsApp first.',
  INVALID_LOGIN: 'Wrong email or password.',
  NOT_ADMIN: 'This account does not have admin access.',
};

export function friendlyError(err) {
  const msg = String(err?.message || err || '');
  const code = Object.keys(ERRORS).find((k) => msg.includes(k));
  if (code) return ERRORS[code];
  if (/bookings_no_overlap|exclusion constraint/i.test(msg)) return 'That time is now taken by another booking on the same station, so this booking cannot be restored.';
  if (/Invalid login credentials/i.test(msg)) return ERRORS.INVALID_LOGIN;
  if (/Failed to fetch|NetworkError/i.test(msg)) return 'Network problem — check your connection and try again.';
  return msg || 'Something went wrong. Please try again.';
}
export const isSlotTaken = (err) => String(err?.message || '').includes('SLOT_TAKEN');

const unwrap = ({ data, error }) => {
  if (error) throw new Error(error.message);
  return data;
};

const real = {
  async getSettings() {
    const data = unwrap(await supabase.from('availability_settings').select('*').eq('id', 1).maybeSingle());
    return { ...DEFAULT_SETTINGS, ...(data || {}) };
  },
  async updateSettings(patch) {
    return unwrap(await supabase.from('availability_settings').update(patch).eq('id', 1).select().single());
  },
  async listGames({ includeInactive = false } = {}) {
    let q = supabase.from('games').select('*').order('sort_order');
    if (!includeInactive) q = q.eq('active', true);
    return unwrap(await q);
  },
  async upsertGame(game) {
    return unwrap(await supabase.from('games').upsert(game).select().single());
  },
  async getBookedRanges(date) {
    return unwrap(await supabase.rpc('get_booked_ranges', { p_date: date }));
  },
  async createBooking(p) {
    return unwrap(
      await supabase.rpc('create_booking', {
        p_name: p.name,
        p_phone: p.phone,
        p_game_id: p.gameId,
        p_players: p.players,
        p_date: p.date,
        p_start_min: p.startMin,
        p_duration_min: p.durationMin,
        p_status: p.asAdmin ? p.status : 'pending',
        p_source: p.asAdmin ? p.source || 'walk_in' : 'web',
        p_notes: p.notes || null,
      }),
    );
  },
  async signIn(login, password) {
    const { data, error } = await supabase.auth.signInWithPassword({ email: loginEmail(login), password });
    if (error) throw new Error(error.message === 'Invalid login credentials' ? 'Wrong username or password.' : error.message);
    const ok = unwrap(await supabase.rpc('is_admin'));
    if (!ok) {
      await supabase.auth.signOut();
      throw new Error('NOT_ADMIN');
    }
    return data.user;
  },
  async signOut() {
    await supabase.auth.signOut();
  },
  async getAdmin() {
    const { data } = await supabase.auth.getSession();
    if (!data?.session) return null;
    const ok = unwrap(await supabase.rpc('is_admin'));
    return ok ? data.session.user : null;
  },
  async listBookings() {
    return unwrap(
      await supabase
        .from('bookings')
        .select('*')
        .order('booking_date', { ascending: false })
        .order('start_min', { ascending: false })
        .limit(5000),
    );
  },
  async updateBooking(id, patch) {
    return unwrap(await supabase.from('bookings').update(patch).eq('id', id).select().single());
  },
  subscribe(cb) {
    const ch = supabase
      .channel(`gz-bookings-${Math.random().toString(36).slice(2)}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'bookings' }, () => cb())
      .subscribe();
    return () => supabase.removeChannel(ch);
  },
};

/**
 * Staff can sign in with a plain username ("Vijay Game Zone"); Supabase needs an email,
 * so usernames map to an internal address that never receives mail.
 */
export function loginEmail(login) {
  const v = String(login || '').trim();
  if (v.includes('@')) return v.toLowerCase();
  return `${v.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}@admin.gamezone.local`;
}

export const api = DEMO_MODE ? demo : real;
