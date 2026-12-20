import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useStage } from '../particles/ParticleStage.jsx';
import { api, friendlyError, isSlotTaken } from '../lib/api.js';
import { useAvailability } from '../lib/useAvailability.js';
import SlotGrid from '../components/SlotGrid.jsx';
import {
  addDays, buildWhatsAppMessage, clampPlayers, computeSlots, DURATIONS, fmtDate, fmtDuration, fmtMoney, fmtRange,
  hourlyRate, normalizePhone, nowInTZ, totalFor, validateBooking, whatsappUrl,
} from '../lib/booking.js';
import { Arrow } from './Hero.jsx';

const FIELD_ORDER = ['name', 'phone', 'gameId', 'players', 'date', 'durationMin', 'startMin'];

export default function Booking({ games, settings, prefill }) {
  const stage = useStage({ shape: 'field', side: 0, opacity: 0.55 });
  const [now, setNow] = useState(() => nowInTZ(settings.timezone));
  useEffect(() => {
    const t = setInterval(() => setNow(nowInTZ(settings.timezone)), 30000);
    return () => clearInterval(t);
  }, [settings.timezone]);

  const [form, setForm] = useState({ name: '', phone: '', gameId: '', players: 1, date: now.date, durationMin: 60, startMin: null });
  const [errors, setErrors] = useState({});
  const [notice, setNotice] = useState(null);
  const [formError, setFormError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(null);
  const refs = useRef({});

  const game = games?.find((g) => g.id === form.gameId) || null;
  const set = (patch) => {
    setForm((f) => ({ ...f, ...patch }));
    setErrors((e) => {
      const n = { ...e };
      Object.keys(patch).forEach((k) => delete n[k]);
      return n;
    });
    setFormError(null);
  };

  // prefill from "Book session" buttons elsewhere on the page
  useEffect(() => {
    if (!prefill) return;
    setForm((f) => {
      const next = { ...f };
      if (prefill.gameId) next.gameId = prefill.gameId;
      if (prefill.players) next.players = prefill.players;
      const g = games?.find((x) => x.id === next.gameId);
      if (g) next.players = clampPlayers(g, next.players);
      return next;
    });
  }, [prefill, games]);

  // keep players within the selected game's limit
  useEffect(() => {
    if (game && form.players > game.max_players) set({ players: game.max_players });
  }, [game]); // eslint-disable-line react-hooks/exhaustive-deps

  const { booked, loading, error: availError, updatedAt, refresh } = useAvailability(form.date);
  const slots = useMemo(
    () => computeSlots({ settings, booked, date: form.date, durationMin: form.durationMin, now }),
    [settings, booked, form.date, form.durationMin, now],
  );

  // drop a selected slot that is no longer available (booked by someone else, time passed, duration changed)
  useEffect(() => {
    if (form.startMin === null) return;
    const s = slots.find((x) => x.start === form.startMin);
    if (!s || !s.available) {
      setForm((f) => ({ ...f, startMin: null }));
      setNotice(
        s?.reason === 'booked'
          ? `${fmtRange(form.startMin, form.durationMin)} was just taken. Please choose another slot.`
          : s?.reason === 'closing'
            ? 'That start time no longer fits this duration before closing. Please pick another slot.'
            : 'Your selected slot is no longer available. Please choose another.',
      );
    }
  }, [slots]); // eslint-disable-line react-hooks/exhaustive-deps

  const dates = useMemo(() => Array.from({ length: 14 }, (_, i) => addDays(now.date, i)), [now.date]);
  const rate = hourlyRate(game, form.players);
  const total = game ? totalFor(game, form.players, form.durationMin) : 0;
  const ready = game && form.startMin !== null && form.name.trim().length > 1 && normalizePhone(form.phone);

  async function submit(e) {
    e.preventDefault();
    const errs = validateBooking(form);
    setErrors(errs);
    if (Object.keys(errs).length) {
      const first = FIELD_ORDER.find((k) => errs[k]);
      refs.current[first]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      refs.current[first]?.focus?.({ preventScroll: true });
      return;
    }
    setSubmitting(true);
    setFormError(null);
    try {
      // 1) save the booking first — it gets an ID and is held as "pending"
      const b = await api.createBooking({
        name: form.name.trim(),
        phone: form.phone,
        gameId: form.gameId,
        players: form.players,
        date: form.date,
        startMin: form.startMin,
        durationMin: form.durationMin,
      });
      // 2) only then hand over to WhatsApp
      const url = whatsappUrl(settings.whatsapp_number, buildWhatsAppMessage(b));
      const win = window.open(url, '_blank');
      if (win) win.opener = null;
      setDone({ booking: b, url, opened: !!win });
      setForm((f) => ({ ...f, startMin: null }));
      setNotice(null);
      refresh();
    } catch (err) {
      if (isSlotTaken(err)) {
        await refresh();
        setForm((f) => ({ ...f, startMin: null }));
        refs.current.startMin?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      setFormError(friendlyError(err));
    } finally {
      setSubmitting(false);
    }
  }

  function reset() {
    setDone(null);
    setForm((f) => ({ ...f, startMin: null }));
  }

  return (
    <section id="book" ref={stage} className="relative z-10 scroll-mt-16 border-t border-line bg-ink/85">
      <div className="mx-auto max-w-[1400px] px-5 pb-10 pt-24 md:px-10 md:pb-32 md:pt-32">
        <p className="hud text-neon">// Booking</p>
        <h2 className="mt-4 font-display text-[13vw] uppercase leading-[0.86] md:text-[7rem]">
          Lock in <span className="neon-cyan text-neon">your slot</span>
        </h2>
        <p className="mt-5 max-w-lg text-bone/65">Seven quick steps. Your slot is held the moment you confirm, then we finalise it with you on WhatsApp.</p>

        <form onSubmit={submit} noValidate className="mt-12">
          <div className="grid grid-cols-[minmax(0,1fr)] gap-12 lg:grid-cols-[minmax(0,1fr)_380px]">
          <div className="min-w-0 space-y-12">
            <Step n="01" title="Your details" id="s-details">
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="hud mb-2 block text-mute">Name</span>
                  <input
                    ref={(el) => (refs.current.name = el)}
                    className="field"
                    autoComplete="name"
                    placeholder="Your full name"
                    value={form.name}
                    maxLength={80}
                    aria-invalid={!!errors.name}
                    onChange={(e) => set({ name: e.target.value })}
                  />
                  <Err msg={errors.name} />
                </label>
                <label className="block">
                  <span className="hud mb-2 block text-mute">Mobile number</span>
                  <div className="flex">
                    <span className="grid min-h-[54px] place-items-center border border-r-0 border-line bg-white/[0.03] px-3 text-mute">+91</span>
                    <input
                      ref={(el) => (refs.current.phone = el)}
                      className="field"
                      type="tel"
                      inputMode="numeric"
                      autoComplete="tel-national"
                      placeholder="98765 43210"
                      maxLength={14}
                      value={form.phone}
                      aria-invalid={!!errors.phone}
                      onChange={(e) => set({ phone: e.target.value.replace(/[^\d ]/g, '') })}
                    />
                  </div>
                  <Err msg={errors.phone} />
                </label>
              </div>
            </Step>

            <Step n="02" title="Choose your game" id="s-game">
              <div ref={(el) => (refs.current.gameId = el)} tabIndex={-1} role="radiogroup" aria-labelledby="s-game" className="grid gap-2 sm:grid-cols-2">
                {!games && <p className="hud text-mute">Loading games…</p>}
                {games?.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    role="radio"
                    aria-checked={form.gameId === g.id}
                    onClick={() => set({ gameId: g.id, players: clampPlayers(g, form.players) })}
                    className="opt flex min-h-[64px] items-center gap-4 px-4 py-3 text-left"
                    style={{ '--accent': g.accent }}
                  >
                    <span className="h-9 w-1 shrink-0" style={{ background: g.accent, boxShadow: `0 0 12px ${g.accent}` }} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-display text-xl uppercase tracking-wide">{g.title}</span>
                      <span className="hud !text-[8px] text-mute">{g.genre}</span>
                    </span>
                    <span className="shrink-0 text-right text-sm font-bold">
                      {fmtMoney(g.price_1)}
                      <span className="block text-[10px] font-normal text-mute">from / hr</span>
                    </span>
                  </button>
                ))}
              </div>
              <Err msg={errors.gameId} />
            </Step>

            <Step n="03" title="Number of players" id="s-players">
              <div ref={(el) => (refs.current.players = el)} role="radiogroup" aria-labelledby="s-players" className="grid grid-cols-3 gap-2">
                {[1, 2, 3].map((p) => (
                  <button
                    key={p}
                    type="button"
                    role="radio"
                    aria-checked={form.players === p}
                    disabled={game ? p > game.max_players : false}
                    onClick={() => set({ players: p })}
                    className="opt flex h-[72px] flex-col items-center justify-center"
                  >
                    <span className="font-display text-2xl">{p}P</span>
                    <span className="text-xs text-mute">{game ? `${fmtMoney(hourlyRate(game, p))}/hr` : `${p} player${p > 1 ? 's' : ''}`}</span>
                  </button>
                ))}
              </div>
              <p className="mt-2 text-xs text-mute">Price is for the whole group per hour — not per person.</p>
            </Step>

            <Step n="04" title="Pick a date" id="s-date">
              <div ref={(el) => (refs.current.date = el)} role="radiogroup" aria-labelledby="s-date" className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5 pb-1 md:mx-0 md:flex-wrap md:px-0">
                {dates.map((d, i) => {
                  const label = i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : fmtDate(d, { weekday: 'short' });
                  return (
                    <button
                      key={d}
                      type="button"
                      role="radio"
                      aria-checked={form.date === d}
                      onClick={() => set({ date: d, startMin: null })}
                      className="opt flex h-[72px] w-[78px] shrink-0 flex-col items-center justify-center"
                    >
                      <span className="hud !text-[8px] !tracking-[0.15em] text-mute">{label}</span>
                      <span className="font-display text-2xl">{d.slice(8)}</span>
                      <span className="text-[10px] text-mute">{fmtDate(d, { month: 'short' })}</span>
                    </button>
                  );
                })}
              </div>
              <label className="mt-3 flex items-center gap-3 text-sm text-mute">
                <span className="hud">Or another date</span>
                <input
                  type="date"
                  className="field !min-h-[44px] max-w-[200px]"
                  min={now.date}
                  max={addDays(now.date, settings.max_days_ahead || 30)}
                  value={form.date}
                  onChange={(e) => e.target.value && set({ date: e.target.value, startMin: null })}
                />
              </label>
            </Step>

            <Step n="05" title="Session duration" id="s-duration">
              <div ref={(el) => (refs.current.durationMin = el)} role="radiogroup" aria-labelledby="s-duration" className="grid grid-cols-4 gap-2">
                {DURATIONS.map((d) => (
                  <button
                    key={d}
                    type="button"
                    role="radio"
                    aria-checked={form.durationMin === d}
                    onClick={() => set({ durationMin: d })}
                    className="opt flex h-[72px] flex-col items-center justify-center"
                  >
                    <span className="font-display text-2xl">{d / 60}H</span>
                    <span className="text-xs text-mute">{game ? fmtMoney(totalFor(game, form.players, d)) : fmtDuration(d)}</span>
                  </button>
                ))}
              </div>
            </Step>

            <Step
              n="06"
              title="Available time slots"
              id="s-slot"
              aside={
                <span className="hud flex items-center gap-2 text-mute">
                  <span className="live-dot" /> {loading ? 'Syncing' : updatedAt ? 'Live' : '—'}
                  <button type="button" onClick={refresh} className="ml-2 underline hover:text-bone">Refresh</button>
                </span>
              }
            >
              <p className="mb-3 text-sm text-mute">
                {fmtDate(form.date)} · {fmtDuration(form.durationMin)} session
              </p>
              {notice && (
                <p role="status" className="mb-3 border-l-2 border-blood bg-blood/10 px-3 py-2 text-sm">
                  {notice}
                  <button type="button" className="ml-2 underline" onClick={() => setNotice(null)}>OK</button>
                </p>
              )}
              {availError && <p className="mb-3 text-sm text-blood">{availError}</p>}
              <div ref={(el) => (refs.current.startMin = el)} tabIndex={-1}>
                <SlotGrid
                  slots={slots}
                  value={form.startMin}
                  loading={loading}
                  invalid={!!errors.startMin}
                  labelledBy="s-slot"
                  onChange={(start) => {
                    set({ startMin: start });
                    setNotice(null);
                  }}
                />
              </div>
              <Err msg={errors.startMin} />
            </Step>
          </div>

          {/* summary */}
          <aside className="lg:sticky lg:top-24 lg:self-start">
            <div className="hud-frame relative bg-coal/90 p-6">
              <p className="hud text-mute">07 · Booking summary</p>
              <dl className="mt-5 space-y-3 text-sm">
                <Row k="Game" v={game?.title} />
                <Row k="Players" v={`${form.players}`} />
                <Row k="Date" v={fmtDate(form.date)} />
                <Row k="Time" v={form.startMin !== null ? fmtRange(form.startMin, form.durationMin) : null} />
                <Row k="Duration" v={fmtDuration(form.durationMin)} />
                <Row k="Rate" v={game ? `${fmtMoney(rate)} / hour` : null} />
              </dl>
              <div className="mt-6 flex items-end justify-between border-t border-line pt-5">
                <span className="hud text-mute">Total</span>
                <span className="font-display text-5xl text-bone">{fmtMoney(total)}</span>
              </div>
              {game && (
                <p className="mt-1 text-right text-xs text-mute">
                  {fmtMoney(rate)} × {form.durationMin / 60}h
                </p>
              )}
              {formError && <p role="alert" className="mt-4 border-l-2 border-blood bg-blood/10 px-3 py-2 text-sm">{formError}</p>}
              <button type="submit" disabled={submitting} className="btn mt-6 hidden w-full lg:inline-flex">
                {submitting ? 'Saving booking…' : 'Confirm booking'} {!submitting && <Arrow />}
              </button>
              <p className="mt-4 text-xs leading-relaxed text-mute">
                We save your booking, then open WhatsApp with the details filled in. It stays <span className="text-bone">pending</span> until Game Zone confirms it there.
              </p>
            </div>
          </aside>
          </div>

          {/* phone/tablet sticky confirm bar */}
          <div className="sticky bottom-0 z-20 -mx-5 mt-8 border-t border-line bg-ink/95 px-5 pb-[max(12px,env(safe-area-inset-bottom))] pt-3 backdrop-blur lg:hidden">
            <div className="flex items-center gap-4">
              <div className="min-w-0">
                <p className="hud !text-[8px] text-mute">{ready ? 'Total' : 'Complete all steps'}</p>
                <p className="font-display text-3xl leading-none">{fmtMoney(total)}</p>
              </div>
              <button type="submit" disabled={submitting} className="btn flex-1 !px-3 !tracking-[0.14em]">
                {submitting ? 'Saving…' : 'Confirm booking'}
              </button>
            </div>
          </div>
        </form>
      </div>

      <AnimatePresence>{done && <SuccessModal done={done} onClose={reset} />}</AnimatePresence>
    </section>
  );
}

function Step({ n, title, id, aside, children }) {
  return (
    <fieldset className="min-w-0" aria-labelledby={id}>
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2 border-b border-line pb-3">
        <h3 id={id} className="flex items-baseline gap-3">
          <span className="font-hud text-xs text-blood">{n}</span>
          <span className="font-display text-2xl uppercase tracking-wide md:text-3xl">{title}</span>
        </h3>
        {aside}
      </div>
      {children}
    </fieldset>
  );
}

function Err({ msg }) {
  return msg ? <span className="mt-1.5 block text-sm text-blood">{msg}</span> : null;
}

function Row({ k, v }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-mute">{k}</dt>
      <dd className={`text-right font-semibold ${v ? 'text-bone' : 'text-mute/50'}`}>{v || '—'}</dd>
    </div>
  );
}

function SuccessModal({ done, onClose }) {
  const b = done.booking;
  const closeRef = useRef(null);
  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[80] grid place-items-end bg-black/80 backdrop-blur-sm sm:place-items-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="done-title"
    >
      <motion.div
        initial={{ y: 40, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 40, opacity: 0 }}
        transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
        className="hud-frame max-h-[92svh] w-full overflow-y-auto border-t border-line bg-coal p-6 sm:max-w-lg sm:border sm:p-8"
      >
        <p className="hud text-acid">Booking saved</p>
        <h3 id="done-title" className="mt-3 font-display text-4xl uppercase leading-none md:text-5xl">{b.booking_code}</h3>
        <p className="mt-3 inline-flex items-center gap-2 border border-acid/40 px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-acid">
          <span className="h-1.5 w-1.5 animate-pulse bg-acid" /> Pending WhatsApp confirmation
        </p>
        <p className="mt-4 text-sm text-bone/70">
          Your slot is held. To finish, send the pre-filled message on WhatsApp — the booking is confirmed once Game Zone replies.
          {!done.opened && ' Your browser blocked the pop-up, so tap the button below.'}
        </p>
        <dl className="mt-5 space-y-2 border-y border-line py-4 text-sm">
          <Row k="Game" v={b.game_title} />
          <Row k="Players" v={String(b.players)} />
          <Row k="Date" v={fmtDate(b.booking_date)} />
          <Row k="Time" v={fmtRange(b.start_min, b.duration_min)} />
          <Row k="Total" v={fmtMoney(b.total_amount)} />
        </dl>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <a href={done.url} target="_blank" rel="noreferrer" className="btn btn-wa flex-1">Open WhatsApp</a>
          <button ref={closeRef} type="button" onClick={onClose} className="btn btn-ghost flex-1">Done</button>
        </div>
      </motion.div>
    </motion.div>
  );
}
