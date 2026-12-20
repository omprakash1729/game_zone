import { useEffect, useMemo, useState } from 'react';
import { api, friendlyError } from '../lib/api.js';
import { useAvailability } from '../lib/useAvailability.js';
import SlotGrid from '../components/SlotGrid.jsx';
import {
  bookingsToCSV, clampPlayers, computeSlots, fmtDate, fmtDuration, fmtMoney, fmtRange, hourlyRate,
  nowInTZ, STATUS_LABEL, STATUSES, totalFor, normalizePhone,
} from '../lib/booking.js';

const TONE = {
  pending: 'text-acid border-acid/40',
  confirmed: 'text-volt border-volt/50',
  arrived: 'text-neon border-neon/50',
  completed: 'text-bone border-bone/30',
  no_show: 'text-blood border-blood/50',
  cancelled: 'text-mute border-line line-through',
};

/** One-click actions offered for each status. */
function actionsFor(status) {
  switch (status) {
    case 'pending': return [['confirmed', 'Confirm'], ['arrived', 'Mark as arrived'], ['no_show', 'Mark as no show'], ['cancelled', 'Cancel booking']];
    case 'confirmed': return [['arrived', 'Mark as arrived'], ['no_show', 'Mark as no show'], ['cancelled', 'Cancel booking']];
    case 'arrived': return [['completed', 'Mark as completed'], ['cancelled', 'Cancel booking']];
    case 'no_show':
    case 'cancelled': return [['confirmed', 'Restore booking']];
    default: return [];
  }
}
const ACTION_STYLE = {
  confirmed: 'border-volt/60 text-volt hover:bg-volt hover:text-ink',
  arrived: 'border-neon/60 text-neon hover:bg-neon hover:text-ink',
  completed: 'border-bone/40 text-bone hover:bg-bone hover:text-ink',
  no_show: 'border-blood/60 text-blood hover:bg-blood hover:text-white',
  cancelled: 'border-line text-mute hover:border-bone hover:text-bone',
};

export function StatusPill({ status }) {
  return <span className={`inline-block whitespace-nowrap border px-2 py-1 text-[10px] font-bold uppercase tracking-wider ${TONE[status]}`}>{STATUS_LABEL[status]}</span>;
}

export default function Bookings({ bookings, games, settings, reload, setBookings }) {
  const now = nowInTZ(settings.timezone);
  const [f, setF] = useState({ q: '', date: '', game: '', status: '', view: 'all' });
  const [selected, setSelected] = useState(null);
  const [walkIn, setWalkIn] = useState(false);
  const [toast, setToast] = useState(null);
  const [busyId, setBusyId] = useState(null);

  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  const isUpcoming = (b) => ['pending', 'confirmed'].includes(b.status) && (b.booking_date > now.date || (b.booking_date === now.date && b.start_min + b.duration_min > now.minutes));

  const stats = useMemo(() => {
    const all = bookings || [];
    return {
      total: all.length,
      today: all.filter((b) => b.booking_date === now.date && b.status !== 'cancelled').length,
      upcoming: all.filter(isUpcoming).length,
      pending: all.filter((b) => b.status === 'pending').length,
      completed: all.filter((b) => b.status === 'completed').length,
      no_show: all.filter((b) => b.status === 'no_show').length,
    };
  }, [bookings, now.date, now.minutes]); // eslint-disable-line react-hooks/exhaustive-deps

  const rows = useMemo(() => {
    let r = bookings || [];
    if (f.view === 'today') r = r.filter((b) => b.booking_date === now.date && b.status !== 'cancelled');
    if (f.view === 'upcoming') r = r.filter(isUpcoming);
    if (f.date) r = r.filter((b) => b.booking_date === f.date);
    if (f.game) r = r.filter((b) => b.game_id === f.game);
    if (f.status) r = r.filter((b) => b.status === f.status);
    const q = f.q.trim().toLowerCase();
    if (q) {
      const digits = q.replace(/\D/g, '');
      r = r.filter((b) =>
        b.customer_name.toLowerCase().includes(q) || b.booking_code.toLowerCase().includes(q) || (digits.length >= 3 && b.phone.includes(digits)));
    }
    const asc = f.view === 'today' || f.view === 'upcoming';
    return [...r].sort((a, b) => {
      const d = a.booking_date.localeCompare(b.booking_date);
      if (d) return asc ? d : -d;
      return a.start_min - b.start_min;
    });
  }, [bookings, f, now.date, now.minutes]); // eslint-disable-line react-hooks/exhaustive-deps

  async function setStatus(b, status) {
    if (status === 'cancelled' && !window.confirm(`Cancel booking ${b.booking_code} for ${b.customer_name}?`)) return;
    setBusyId(b.id);
    const prev = bookings;
    setBookings((list) => list.map((x) => (x.id === b.id ? { ...x, status } : x))); // optimistic
    try {
      const saved = await api.updateBooking(b.id, { status });
      setBookings((list) => list.map((x) => (x.id === b.id ? { ...x, ...saved } : x)));
      setSelected((s) => (s?.id === b.id ? { ...s, ...saved } : s));
      setToast({ ok: true, msg: `${b.booking_code} → ${STATUS_LABEL[status]}` });
    } catch (e) {
      setBookings(prev);
      setToast({ ok: false, msg: friendlyError(e) });
    } finally {
      setBusyId(null);
    }
  }

  function exportCSV() {
    const blob = new Blob([bookingsToCSV(rows)], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `gamezone-bookings-${now.date}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  const tiles = [
    ['Total bookings', stats.total, { view: 'all', status: '', date: '' }],
    ["Today's bookings", stats.today, { view: 'today', status: '', date: '' }],
    ['Upcoming', stats.upcoming, { view: 'upcoming', status: '', date: '' }],
    ['Pending confirmation', stats.pending, { view: 'all', status: 'pending', date: '' }, 'text-acid'],
    ['Completed sessions', stats.completed, { view: 'all', status: 'completed', date: '' }],
    ['No-shows', stats.no_show, { view: 'all', status: 'no_show', date: '' }, 'text-blood'],
  ];

  return (
    <div>
      <section className="grid grid-cols-2 gap-px border border-line bg-line sm:grid-cols-3 xl:grid-cols-6">
        {tiles.map(([label, n, preset, tone]) => (
          <button key={label} type="button" onClick={() => setF((x) => ({ ...x, ...preset }))} className="bg-ink p-4 text-left transition-colors hover:bg-steel">
            <span className="hud block text-mute !text-[9px]">{label}</span>
            <span className={`mt-2 block font-display text-4xl ${tone || ''}`}>{bookings ? n : '–'}</span>
          </button>
        ))}
      </section>

      <section className="mt-6 flex flex-wrap items-end gap-3">
        <label className="min-w-[220px] flex-1">
          <span className="hud mb-1.5 block text-mute">Search</span>
          <input className="field !min-h-[46px]" placeholder="Name, phone or booking ID" value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} />
        </label>
        <label>
          <span className="hud mb-1.5 block text-mute">Date</span>
          <input type="date" className="field !min-h-[46px]" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value, view: 'all' })} />
        </label>
        <label>
          <span className="hud mb-1.5 block text-mute">Game</span>
          <select className="field !min-h-[46px] min-w-[170px]" value={f.game} onChange={(e) => setF({ ...f, game: e.target.value })}>
            <option value="">All games</option>
            {games.map((g) => <option key={g.id} value={g.id}>{g.title}</option>)}
          </select>
        </label>
        <label>
          <span className="hud mb-1.5 block text-mute">Status</span>
          <select className="field !min-h-[46px] min-w-[170px]" value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })}>
            <option value="">All statuses</option>
            {STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
          </select>
        </label>
        <div className="flex gap-2">
          <button type="button" onClick={() => setF({ q: '', date: '', game: '', status: '', view: 'all' })} className="hud h-[46px] border border-line px-3 text-mute hover:text-bone">Clear</button>
          <button type="button" onClick={reload} className="hud h-[46px] border border-line px-3 text-mute hover:text-bone">Refresh</button>
        </div>
      </section>

      <section className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-mute">
          {f.view !== 'all' && <span className="mr-2 text-bone">{f.view === 'today' ? "Today's bookings" : 'Upcoming bookings'} ·</span>}
          Showing {rows.length} of {bookings?.length ?? 0}
        </p>
        <div className="flex gap-2">
          <button type="button" onClick={exportCSV} disabled={!rows.length} className="btn btn-ghost !min-h-[44px] !px-4 !text-[10px]">Export CSV</button>
          <button type="button" onClick={() => setWalkIn(true)} className="btn !min-h-[44px] !px-4 !text-[10px]">+ Walk-in booking</button>
        </div>
      </section>

      {/* desktop table */}
      <div className="mt-4 hidden overflow-x-auto border border-line lg:block">
        <table className="w-full min-w-[1100px] text-left text-sm">
          <thead className="hud sticky top-0 bg-steel text-mute">
            <tr>
              {['Booking ID', 'Customer', 'Phone', 'Game', 'Players', 'Date', 'Time', 'Duration', 'Amount', 'Status', 'Actions'].map((h) => (
                <th key={h} className="whitespace-nowrap px-3 py-3 font-normal">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {!bookings && <tr><td colSpan={11} className="p-8 text-center text-mute">Loading bookings…</td></tr>}
            {bookings && !rows.length && <tr><td colSpan={11} className="p-8 text-center text-mute">No bookings match these filters.</td></tr>}
            {rows.map((b) => (
              <tr key={b.id} onClick={() => setSelected(b)} className={`cursor-pointer border-t border-line hover:bg-white/[0.03] ${b.booking_date === now.date ? 'bg-white/[0.015]' : ''}`}>
                <td className="whitespace-nowrap px-3 py-3 font-mono text-xs">{b.booking_code}{b.source === 'walk_in' && <span className="ml-1 text-mute">· walk-in</span>}</td>
                <td className="px-3 py-3 font-semibold">{b.customer_name}</td>
                <td className="whitespace-nowrap px-3 py-3"><a href={`tel:+91${b.phone}`} onClick={(e) => e.stopPropagation()} className="hover:text-neon">{b.phone}</a></td>
                <td className="px-3 py-3">{b.game_title}</td>
                <td className="px-3 py-3 text-center">{b.players}</td>
                <td className="whitespace-nowrap px-3 py-3">{fmtDate(b.booking_date, { day: 'numeric', month: 'short', weekday: 'short' })}</td>
                <td className="whitespace-nowrap px-3 py-3">{fmtRange(b.start_min, b.duration_min)}</td>
                <td className="whitespace-nowrap px-3 py-3">{fmtDuration(b.duration_min)}</td>
                <td className="whitespace-nowrap px-3 py-3 font-semibold">{fmtMoney(b.total_amount)}</td>
                <td className="px-3 py-3"><StatusPill status={b.status} /></td>
                <td className="px-3 py-3" onClick={(e) => e.stopPropagation()}>
                  <Actions b={b} busy={busyId === b.id} onSet={setStatus} compact />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* mobile / tablet cards */}
      <div className="mt-4 space-y-2 lg:hidden">
        {!bookings && <p className="p-6 text-center text-mute">Loading bookings…</p>}
        {bookings && !rows.length && <p className="p-6 text-center text-mute">No bookings match these filters.</p>}
        {rows.map((b) => (
          <div key={b.id} className="border border-line bg-coal p-4">
            <button type="button" onClick={() => setSelected(b)} className="block w-full text-left">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate font-semibold">{b.customer_name}</p>
                  <p className="font-mono text-xs text-mute">{b.booking_code} · {b.phone}</p>
                </div>
                <StatusPill status={b.status} />
              </div>
              <p className="mt-2 text-sm">{b.game_title} · {b.players}P</p>
              <p className="text-sm text-mute">
                {fmtDate(b.booking_date, { day: 'numeric', month: 'short', weekday: 'short' })} · {fmtRange(b.start_min, b.duration_min)} · <span className="text-bone">{fmtMoney(b.total_amount)}</span>
              </p>
            </button>
            <div className="mt-3"><Actions b={b} busy={busyId === b.id} onSet={setStatus} /></div>
          </div>
        ))}
      </div>

      {selected && <Details b={(bookings || []).find((x) => x.id === selected.id) || selected} onClose={() => setSelected(null)} onSet={setStatus} busy={busyId === selected.id} setBookings={setBookings} setToast={setToast} />}
      {walkIn && (
        <WalkIn
          games={games}
          settings={settings}
          onClose={() => setWalkIn(false)}
          onCreated={(b) => {
            setWalkIn(false);
            setToast({ ok: true, msg: `Walk-in ${b.booking_code} added` });
            reload();
          }}
        />
      )}
      {toast && (
        <div role="status" className={`fixed bottom-4 left-1/2 z-[90] -translate-x-1/2 border px-4 py-3 text-sm font-semibold ${toast.ok ? 'border-neon/50 bg-ink text-neon' : 'border-blood bg-ink text-blood'}`}>
          {toast.msg}
        </div>
      )}
    </div>
  );
}

function Actions({ b, busy, onSet, compact }) {
  const list = actionsFor(b.status);
  if (!list.length) return <span className="text-xs text-mute">—</span>;
  return (
    <div className="flex flex-wrap gap-1.5">
      {list.map(([s, label]) => (
        <button
          key={s}
          type="button"
          disabled={busy}
          onClick={() => onSet(b, s)}
          className={`whitespace-nowrap border px-2.5 font-hud text-[9px] font-bold uppercase tracking-[0.12em] transition-colors disabled:opacity-40 ${compact ? 'py-1.5' : 'min-h-[40px] py-2'} ${ACTION_STYLE[s]}`}
        >
          {compact ? label.replace('Mark as ', '').replace(' booking', '') : label}
        </button>
      ))}
    </div>
  );
}

function Modal({ title, onClose, children, wide }) {
  useEffect(() => {
    const k = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', k); document.body.style.overflow = ''; };
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-[70] flex justify-end bg-black/70" onClick={onClose} role="dialog" aria-modal="true" aria-label={title}>
      <div onClick={(e) => e.stopPropagation()} className={`h-full w-full overflow-y-auto border-l border-line bg-coal ${wide ? 'max-w-2xl' : 'max-w-md'}`}>
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-line bg-coal px-5 py-4">
          <h2 className="font-display text-2xl uppercase">{title}</h2>
          <button type="button" onClick={onClose} className="hud border border-line px-3 py-2 hover:text-blood" aria-label="Close">Close</button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

function Details({ b, onClose, onSet, busy, setBookings, setToast }) {
  const [notes, setNotes] = useState(b.notes || '');
  const [saving, setSaving] = useState(false);
  const msg = `Hi ${b.customer_name}, your Game Zone booking ${b.booking_code} is confirmed ✅\n\nGame: ${b.game_title}\nPlayers: ${b.players}\nDate: ${fmtDate(b.booking_date)}\nTime: ${fmtRange(b.start_min, b.duration_min)}\nTotal: ${fmtMoney(b.total_amount)}\n\nSee you there!`;
  async function saveNotes() {
    setSaving(true);
    try {
      const saved = await api.updateBooking(b.id, { notes: notes.trim() || null });
      setBookings((l) => l.map((x) => (x.id === b.id ? { ...x, ...saved } : x)));
      setToast({ ok: true, msg: 'Notes saved' });
    } catch (e) {
      setToast({ ok: false, msg: friendlyError(e) });
    } finally {
      setSaving(false);
    }
  }
  const rows = [
    ['Booking ID', b.booking_code],
    ['Status', <StatusPill key="s" status={b.status} />],
    ['Customer', b.customer_name],
    ['Phone', <a key="p" className="text-neon" href={`tel:+91${b.phone}`}>+91 {b.phone}</a>],
    ['Game', b.game_title],
    ['Players', b.players],
    ['Date', fmtDate(b.booking_date)],
    ['Time', fmtRange(b.start_min, b.duration_min)],
    ['Duration', fmtDuration(b.duration_min)],
    ['Station', `#${b.station}`],
    ['Rate', `${fmtMoney(b.hourly_rate)} / hour`],
    ['Total amount', fmtMoney(b.total_amount)],
    ['Source', b.source === 'walk_in' ? 'Walk-in (admin)' : 'Website'],
    ['Created', b.created_at ? new Date(b.created_at).toLocaleString('en-IN') : '—'],
    ['Last updated', b.updated_at ? new Date(b.updated_at).toLocaleString('en-IN') : '—'],
  ];
  return (
    <Modal title="Booking details" onClose={onClose}>
      <dl className="divide-y divide-line border-y border-line text-sm">
        {rows.map(([k, v]) => (
          <div key={k} className="flex justify-between gap-4 py-2.5">
            <dt className="text-mute">{k}</dt>
            <dd className="text-right font-semibold">{v}</dd>
          </div>
        ))}
      </dl>
      <p className="hud mt-6 text-mute">Update attendance</p>
      <div className="mt-2"><Actions b={b} busy={busy} onSet={onSet} /></div>
      <a href={`https://wa.me/91${b.phone}?text=${encodeURIComponent(msg)}`} target="_blank" rel="noreferrer" className="btn btn-wa mt-5 w-full !text-[10px]">
        Send confirmation on WhatsApp
      </a>
      <label className="mt-6 block">
        <span className="hud mb-2 block text-mute">Staff notes</span>
        <textarea className="field min-h-[96px] py-3" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="e.g. paid cash, extended 30 min" />
      </label>
      <button type="button" onClick={saveNotes} disabled={saving} className="btn btn-ghost mt-3 !min-h-[44px] !text-[10px]">{saving ? 'Saving…' : 'Save notes'}</button>
    </Modal>
  );
}

const ADMIN_DURATIONS = [30, 60, 90, 120, 150, 180, 240, 300, 360];

function WalkIn({ games, settings, onClose, onCreated }) {
  const now = nowInTZ(settings.timezone);
  const active = games.filter((g) => g.active);
  const [form, setForm] = useState({ name: '', phone: '', gameId: active[0]?.id || '', players: 1, date: now.date, durationMin: 60, startMin: null, status: 'arrived', notes: '' });
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const game = games.find((g) => g.id === form.gameId);
  const { booked, loading } = useAvailability(form.date, { realtime: true, pollMs: 15000 });
  const slots = useMemo(
    () => computeSlots({ settings, booked, date: form.date, durationMin: form.durationMin, now, step: 30, allowPast: true }),
    [settings, booked, form.date, form.durationMin, now.date, now.minutes], // eslint-disable-line react-hooks/exhaustive-deps
  );
  useEffect(() => {
    if (form.startMin !== null && !slots.find((s) => s.start === form.startMin)?.available) setForm((f) => ({ ...f, startMin: null }));
  }, [slots]); // eslint-disable-line react-hooks/exhaustive-deps

  async function submit(e) {
    e.preventDefault();
    if (form.name.trim().length < 2) return setError('Enter the customer name.');
    if (!normalizePhone(form.phone)) return setError('Enter a valid 10-digit mobile number.');
    if (form.startMin === null) return setError('Pick a start time.');
    setBusy(true);
    setError(null);
    try {
      const b = await api.createBooking({ ...form, asAdmin: true, source: 'walk_in' });
      onCreated(b);
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal title="Walk-in booking" onClose={onClose} wide>
      <form onSubmit={submit} className="space-y-5">
        <div className="grid gap-3 sm:grid-cols-2">
          <label><span className="hud mb-1.5 block text-mute">Customer name</span>
            <input className="field" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
          <label><span className="hud mb-1.5 block text-mute">Mobile number</span>
            <input className="field" type="tel" inputMode="numeric" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></label>
          <label><span className="hud mb-1.5 block text-mute">Game</span>
            <select className="field" value={form.gameId} onChange={(e) => { const g = games.find((x) => x.id === e.target.value); setForm({ ...form, gameId: e.target.value, players: clampPlayers(g, form.players) }); }}>
              {active.map((g) => <option key={g.id} value={g.id}>{g.title}</option>)}
            </select></label>
          <label><span className="hud mb-1.5 block text-mute">Players</span>
            <select className="field" value={form.players} onChange={(e) => setForm({ ...form, players: Number(e.target.value) })}>
              {[1, 2, 3].filter((p) => !game || p <= game.max_players).map((p) => <option key={p} value={p}>{p} player{p > 1 ? 's' : ''} — {fmtMoney(hourlyRate(game, p))}/hr</option>)}
            </select></label>
          <label><span className="hud mb-1.5 block text-mute">Date</span>
            <input type="date" className="field" value={form.date} onChange={(e) => e.target.value && setForm({ ...form, date: e.target.value, startMin: null })} /></label>
          <label><span className="hud mb-1.5 block text-mute">Duration</span>
            <select className="field" value={form.durationMin} onChange={(e) => setForm({ ...form, durationMin: Number(e.target.value) })}>
              {ADMIN_DURATIONS.map((d) => <option key={d} value={d}>{fmtDuration(d)}</option>)}
            </select></label>
          <label><span className="hud mb-1.5 block text-mute">Status</span>
            <select className="field" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
              <option value="arrived">Arrived (playing now)</option>
              <option value="confirmed">Confirmed</option>
              <option value="pending">Pending</option>
            </select></label>
          <label><span className="hud mb-1.5 block text-mute">Notes</span>
            <input className="field" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></label>
        </div>
        <div>
          <p className="hud mb-2 text-mute" id="walkin-slot">Start time {loading && '· syncing'}</p>
          <SlotGrid slots={slots} value={form.startMin} loading={loading} labelledBy="walkin-slot" onChange={(s) => setForm({ ...form, startMin: s })} />
        </div>
        <div className="flex items-center justify-between border-t border-line pt-4">
          <span className="text-sm text-mute">Total <span className="ml-2 font-display text-3xl text-bone">{fmtMoney(game ? totalFor(game, form.players, form.durationMin) : 0)}</span></span>
          <button className="btn" disabled={busy}>{busy ? 'Saving…' : 'Add booking'}</button>
        </div>
        {error && <p role="alert" className="text-sm text-blood">{error}</p>}
      </form>
    </Modal>
  );
}
