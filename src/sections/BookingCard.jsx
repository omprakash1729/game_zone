import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { api, friendlyError, isSlotTaken } from '../lib/api.js';
import { useAvailability } from '../lib/useAvailability.js';
import SlotGrid from '../components/SlotGrid.jsx';
import { WaIcon } from '../components/Chrome.jsx';
import {
  addDays, buildWhatsAppMessage, clampPlayers, computeSlots, DURATIONS, fmtDate, fmtDuration, fmtMoney, fmtRange,
  hourlyRate, normalizePhone, nowInTZ, totalFor, whatsappUrl,
} from '../lib/booking.js';

export default function BookingCard({ games, settings, gameId, setGameId, players, setPlayers }) {
  const [now, setNow] = useState(() => nowInTZ(settings.timezone));
  useEffect(() => {
    const t = setInterval(() => setNow(nowInTZ(settings.timezone)), 30000);
    return () => clearInterval(t);
  }, [settings.timezone]);

  const [step, setStep] = useState(1);
  const [date, setDate] = useState(now.date);
  const [durationMin, setDuration] = useState(60);
  const [startMin, setStart] = useState(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [errors, setErrors] = useState({});
  const [notice, setNotice] = useState(null);
  const [formError, setFormError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(null);
  const nameRef = useRef(null);

  const game = games?.find((g) => g.id === gameId) || null;
  useEffect(() => {
    if (game && players > game.max_players) setPlayers(game.max_players);
  }, [game]); // eslint-disable-line react-hooks/exhaustive-deps

  const { booked, loading, error: availError, refresh } = useAvailability(date);
  const slots = useMemo(() => computeSlots({ settings, booked, date, durationMin, now }), [settings, booked, date, durationMin, now]);

  // drop a selected slot that stopped being available (someone booked it, time passed, duration changed)
  useEffect(() => {
    if (startMin === null) return;
    const s = slots.find((x) => x.start === startMin);
    if (!s || !s.available) {
      setStart(null);
      setNotice(s?.reason === 'booked' ? `${fmtRange(startMin, durationMin)} was just booked. Pick another time.` : 'That time no longer works for this duration. Pick another time.');
    }
  }, [slots]); // eslint-disable-line react-hooks/exhaustive-deps

  const dates = useMemo(() => Array.from({ length: 14 }, (_, i) => addDays(now.date, i)), [now.date]);
  const rate = hourlyRate(game, players);
  const total = game ? totalFor(game, players, durationMin) : 0;

  function next() {
    const e = {};
    if (!game) e.game = 'Choose a game';
    if (startMin === null) e.slot = 'Choose a start time';
    setErrors(e);
    if (Object.keys(e).length) return;
    setStep(2);
    setTimeout(() => nameRef.current?.focus(), 50);
  }

  async function submit(ev) {
    ev.preventDefault();
    const e = {};
    if (name.trim().length < 2) e.name = 'Enter your name';
    if (!normalizePhone(phone)) e.phone = 'Enter a valid 10-digit mobile number';
    setErrors(e);
    if (Object.keys(e).length) return;
    setSubmitting(true);
    setFormError(null);
    try {
      // 1) save first — the booking gets an ID and is held as "pending"
      const b = await api.createBooking({ name: name.trim(), phone, gameId, players, date, startMin, durationMin });
      // 2) then hand over to WhatsApp
      const url = whatsappUrl(settings.whatsapp_number, buildWhatsAppMessage(b));
      const win = window.open(url, '_blank');
      if (win) win.opener = null;
      setDone({ booking: b, url, opened: !!win });
      setStart(null);
      setNotice(null);
      refresh();
    } catch (err) {
      if (isSlotTaken(err)) {
        await refresh();
        setStart(null);
        setStep(1);
      }
      setFormError(friendlyError(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="card relative overflow-hidden p-4 shadow-2xl shadow-black/60 sm:p-5">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h2 className="font-display text-xl">Book a session</h2>
          <p className="text-xs text-mute">{step === 1 ? 'Pick your game and time' : 'Almost done — your details'}</p>
        </div>
        <div className="flex items-center gap-1.5" aria-label={`Step ${step} of 2`}>
          {[1, 2].map((s) => <span key={s} className={`h-1.5 rounded-full transition-all ${s === step ? 'w-6 bg-brand' : 'w-1.5 bg-line'}`} />)}
        </div>
      </div>

      {step === 1 ? (
        <div className="space-y-4">
          <Field label="Game" error={errors.game}>
            <select className="field" value={gameId || ''} aria-invalid={!!errors.game} onChange={(e) => { setGameId(e.target.value); setErrors({}); }}>
              <option value="" disabled>{games ? 'Choose a game' : 'Loading games…'}</option>
              {games?.map((g) => (
                <option key={g.id} value={g.id}>{g.title} — from {fmtMoney(g.price_1)}/hr</option>
              ))}
            </select>
          </Field>

          <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] gap-3">
            <Field label="Players">
              <div role="radiogroup" aria-label="Players" className="grid grid-cols-3 gap-1.5">
                {[1, 2, 3].map((p) => (
                  <button key={p} type="button" role="radio" aria-checked={players === p} disabled={game ? p > game.max_players : false}
                    onClick={() => setPlayers(p)} className="opt h-11 text-sm font-semibold">{p}</button>
                ))}
              </div>
            </Field>
            <Field label="Duration">
              <div role="radiogroup" aria-label="Duration" className="grid grid-cols-4 gap-1.5">
                {DURATIONS.map((d) => (
                  <button key={d} type="button" role="radio" aria-checked={durationMin === d} onClick={() => setDuration(d)} className="opt h-11 text-sm font-semibold">{d / 60}h</button>
                ))}
              </div>
            </Field>
          </div>

          <Field label="Date">
            <div role="radiogroup" aria-label="Date" className="no-scrollbar -mx-4 flex gap-1.5 overflow-x-auto px-4 sm:-mx-5 sm:px-5">
              {dates.map((d, i) => (
                <button key={d} type="button" role="radio" aria-checked={date === d} onClick={() => { setDate(d); setStart(null); }}
                  className="opt flex h-14 w-[52px] shrink-0 flex-col items-center justify-center">
                  <span className="text-[10px] font-semibold uppercase text-mute">{i === 0 ? 'Today' : fmtDate(d, { weekday: 'short' })}</span>
                  <span className="text-base font-bold">{Number(d.slice(8))}</span>
                </button>
              ))}
            </div>
          </Field>

          <Field
            label={<span className="flex items-center gap-2">Start time <span className="flex items-center gap-1.5 font-medium normal-case tracking-normal text-mute"><span className="live-dot" />{loading ? 'syncing' : 'live'}</span></span>}
            error={errors.slot}
          >
            {notice && <p role="status" className="mb-2 rounded-lg bg-blood/10 px-3 py-2 text-xs text-bone">{notice}</p>}
            {availError && <p className="mb-2 text-xs text-blood">{availError}</p>}
            <SlotGrid slots={slots} value={startMin} loading={loading} invalid={!!errors.slot} onChange={(s) => { setStart(s); setNotice(null); setErrors({}); }} />
          </Field>

          {formError && <p role="alert" className="rounded-lg bg-blood/10 px-3 py-2 text-sm">{formError}</p>}

          <div className="flex items-center justify-between gap-4 border-t border-line pt-4">
            <div>
              <p className="text-[11px] text-mute">{game ? `${fmtMoney(rate)}/hr · ${players} player${players > 1 ? 's' : ''} · ${durationMin / 60}h` : 'Total'}</p>
              <p className="font-display text-2xl">{fmtMoney(total)}</p>
            </div>
            <button type="button" onClick={next} className="btn min-w-[140px]">Continue</button>
          </div>
        </div>
      ) : (
        <form onSubmit={submit} noValidate className="space-y-4">
          <div className="rounded-xl bg-steel p-3 text-sm">
            <p className="font-semibold">{game?.title}</p>
            <p className="text-mute">{fmtDate(date)} · {fmtRange(startMin, durationMin)}</p>
            <p className="text-mute">{players} player{players > 1 ? 's' : ''} · {fmtDuration(durationMin)} · <span className="font-semibold text-bone">{fmtMoney(total)}</span></p>
            <button type="button" onClick={() => setStep(1)} className="mt-1 text-xs font-semibold text-brand hover:underline">Change</button>
          </div>
          <Field label="Your name" error={errors.name}>
            <input ref={nameRef} className="field" autoComplete="name" placeholder="Full name" maxLength={80} value={name} aria-invalid={!!errors.name} onChange={(e) => setName(e.target.value)} />
          </Field>
          <Field label="Mobile number" error={errors.phone}>
            <div className="flex gap-1.5">
              <span className="grid min-h-[48px] place-items-center rounded-[10px] border border-line bg-steel px-3 text-sm text-mute">+91</span>
              <input className="field" type="tel" inputMode="numeric" autoComplete="tel-national" placeholder="98765 43210" maxLength={14}
                value={phone} aria-invalid={!!errors.phone} onChange={(e) => setPhone(e.target.value.replace(/[^\d ]/g, ''))} />
            </div>
          </Field>
          {formError && <p role="alert" className="rounded-lg bg-blood/10 px-3 py-2 text-sm">{formError}</p>}
          <button type="submit" disabled={submitting} className="btn w-full">
            {submitting ? 'Saving booking…' : <>Confirm on WhatsApp · {fmtMoney(total)}</>}
          </button>
          <p className="text-center text-[11px] leading-relaxed text-mute">
            We save your slot first, then open WhatsApp with the details. It stays <span className="text-bone">pending</span> until we confirm it there.
          </p>
          <button type="button" onClick={() => setStep(1)} className="w-full text-xs text-mute hover:text-bone">← Back</button>
        </form>
      )}

      {createPortal(<AnimatePresence>{done && <SuccessModal done={done} onClose={() => { setDone(null); setStep(1); }} />}</AnimatePresence>, document.body)}
    </div>
  );
}

function Field({ label, error, children }) {
  return (
    <div>
      <div className="hud mb-1.5 text-mute">{label}</div>
      {children}
      {error && <p className="mt-1 text-xs text-blood">{error}</p>}
    </div>
  );
}

function SuccessModal({ done, onClose }) {
  const b = done.booking;
  const closeRef = useRef(null);
  useEffect(() => {
    closeRef.current?.focus();
    const k = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  const rows = [['Game', b.game_title], ['Date', fmtDate(b.booking_date)], ['Time', fmtRange(b.start_min, b.duration_min)], ['Players', String(b.players)], ['Total', fmtMoney(b.total_amount)]];
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="fixed inset-0 z-[80] grid place-items-end bg-black/75 p-0 backdrop-blur-sm sm:place-items-center sm:p-4"
      role="dialog" aria-modal="true" aria-labelledby="done-title">
      <motion.div initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 30, opacity: 0 }} transition={{ duration: 0.3 }}
        className="card w-full !rounded-b-none p-6 sm:max-w-md sm:!rounded-b-[18px]">
        <p className="hud text-acid">Booking saved</p>
        <h3 id="done-title" className="mt-2 font-display text-3xl">{b.booking_code}</h3>
        <p className="mt-3 inline-flex items-center gap-2 rounded-full bg-acid/10 px-3 py-1 text-xs font-semibold text-acid">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-acid" /> Pending WhatsApp confirmation
        </p>
        <p className="mt-3 text-sm text-mute">
          Send the pre-filled message on WhatsApp to finish. Your booking is confirmed once we reply.
          {!done.opened && ' Your browser blocked the pop-up — tap the button below.'}
        </p>
        <dl className="mt-4 divide-y divide-line rounded-xl bg-steel px-4 text-sm">
          {rows.map(([k, v]) => (
            <div key={k} className="flex justify-between py-2"><dt className="text-mute">{k}</dt><dd className="font-semibold">{v}</dd></div>
          ))}
        </dl>
        <div className="mt-5 flex flex-col gap-2 sm:flex-row">
          <a href={done.url} target="_blank" rel="noreferrer" className="btn btn-wa flex-1"><WaIcon /> Open WhatsApp</a>
          <button ref={closeRef} type="button" onClick={onClose} className="btn btn-ghost flex-1">Done</button>
        </div>
      </motion.div>
    </motion.div>
  );
}
