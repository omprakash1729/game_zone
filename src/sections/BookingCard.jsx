import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { api, friendlyError, isSlotTaken } from '../lib/api.js';
import { useAvailability } from '../lib/useAvailability.js';
import { WaIcon } from '../components/Chrome.jsx';
import {
  addDays, buildWhatsAppMessage, computeSlots, DURATIONS, fmtDate, fmtDuration, fmtMoney, fmtRange, fmtTime,
  hourlyRate, isFlatRate, normalizePhone, nowInTZ, totalFor, whatsappUrl,
} from '../lib/booking.js';

const STEPS = ['Game', 'Time', 'Details'];
export const shortTitle = (g) => g.title.replace(/^Marvel's\s+/, '').replace(/:.*$/, '');
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const DAY = { weekday: 'short', day: 'numeric', month: 'short' };

/** Start times grouped by part of the day. Passed and too-late times are left out; booked ones stay, crossed out. */
function groupSlots(slots) {
  const groups = [
    { label: 'Day', test: (m) => m < 17 * 60, items: [] },
    { label: 'Evening', test: (m) => m >= 17 * 60 && m < 21 * 60, items: [] },
    { label: 'Night', test: (m) => m >= 21 * 60, items: [] },
  ];
  slots.filter((s) => s.available || s.reason === 'booked').forEach((s) => groups.find((g) => g.test(s.start)).items.push(s));
  return groups.filter((g) => g.items.length);
}

export default function BookingCard({ games, settings, gameId, setGameId, players, setPlayers, focusKey }) {
  const [now, setNow] = useState(() => nowInTZ(settings.timezone));
  useEffect(() => {
    const t = setInterval(() => setNow(nowInTZ(settings.timezone)), 30000);
    return () => clearInterval(t);
  }, [settings.timezone]);

  const [step, setStep] = useState(1);
  // after the last start time of the day, open on tomorrow
  const [date, setDate] = useState(() => (now.minutes >= settings.close_min - 60 ? addDays(now.date, 1) : now.date));
  const [durationMin, setDuration] = useState(60);
  const [startMin, setStart] = useState(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [errors, setErrors] = useState({});
  const [notice, setNotice] = useState(null);
  const [formError, setFormError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(null);
  const cardRef = useRef(null);
  const nameRef = useRef(null);

  const game = games?.find((g) => g.id === gameId) || null;
  const flat = isFlatRate(game);
  const refGame = game && !flat ? game : games?.find((g) => !isFlatRate(g)) || null; // prices shown before a game is picked
  const groupSize = flat ? 1 : players;
  useEffect(() => {
    if (game && players > game.max_players) setPlayers(game.max_players);
  }, [game]); // eslint-disable-line react-hooks/exhaustive-deps

  const { booked, loading, error: availError, refresh } = useAvailability(date);
  const slots = useMemo(() => computeSlots({ settings, booked, date, durationMin, now }), [settings, booked, date, durationMin, now]);
  const groups = useMemo(() => groupSlots(slots), [slots]);
  const anyFree = slots.some((s) => s.available);
  const passedSome = slots.some((s) => s.reason === 'past');

  // drop a selected time that stopped being available (someone booked it, time passed, duration changed)
  useEffect(() => {
    if (startMin === null) return;
    const s = slots.find((x) => x.start === startMin);
    if (!s || !s.available) {
      setStart(null);
      setNotice(s?.reason === 'booked'
        ? `${fmtRange(startMin, durationMin)} was just booked. Pick another time.`
        : `${fmtTime(startMin)} doesn't fit a ${fmtDuration(durationMin)} session before closing. Pick another time.`);
    }
  }, [slots]); // eslint-disable-line react-hooks/exhaustive-deps

  // "Book" buttons elsewhere on the page land here with the game already chosen
  useEffect(() => {
    if (!focusKey) return;
    const g = games?.find((x) => x.id === gameId);
    goTo(g && isFlatRate(g) ? 2 : 1, false);
  }, [focusKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const maxDays = Math.min(14, settings.max_days_ahead || 14);
  const dates = useMemo(() => Array.from({ length: maxDays }, (_, i) => addDays(now.date, i)), [now.date, maxDays]);
  const rate = hourlyRate(game, groupSize);
  const total = game ? totalFor(game, groupSize, durationMin) : 0;

  function goTo(n, scroll = true) {
    setStep(n);
    setErrors({});
    setFormError(null);
    if (n === 2) refresh();
    const top = cardRef.current?.getBoundingClientRect().top ?? 0;
    if (scroll && top < 64) cardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    if (n === 3) setTimeout(() => nameRef.current?.focus({ preventScroll: true }), 250);
  }

  function nextFromGame() {
    if (!game) return setErrors({ game: 'Choose a game to continue' });
    goTo(2);
  }

  function nextFromTime() {
    if (startMin === null) return setErrors({ slot: 'Choose a start time to continue' });
    goTo(3);
  }

  function pickDate(d) {
    setDate(d);
    setStart(null);
    setNotice(null);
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
      const b = await api.createBooking({ name: name.trim(), phone, gameId, players: groupSize, date, startMin, durationMin });
      // 2) then hand over to WhatsApp
      const url = whatsappUrl(settings.whatsapp_number, buildWhatsAppMessage(b, { anyGroup: flat }));
      const win = window.open(url, '_blank');
      if (win) win.opener = null;
      setDone({ booking: b, url, opened: !!win, anyGroup: flat });
      setStart(null);
      setNotice(null);
      refresh();
    } catch (err) {
      if (isSlotTaken(err)) {
        await refresh();
        setStart(null);
        setStep(2);
      }
      setFormError(friendlyError(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div ref={cardRef} className="glass glass-edge scroll-mt-24 overflow-hidden rounded-[24px] p-4 sm:p-5">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-display text-xl">Book a slot</h2>
        <p className="text-xs text-mute">Takes under a minute</p>
      </div>

      {/* step tracker */}
      <ol className="mt-4 grid grid-cols-3 gap-2" aria-label="Booking steps">
        {STEPS.map((label, i) => {
          const n = i + 1;
          return (
            <li key={label}>
              <button type="button" disabled={n >= step} onClick={() => goTo(n)} aria-current={n === step ? 'step' : undefined} className="w-full text-left disabled:cursor-default">
                <span className={`block h-1 rounded-full transition-colors ${n <= step ? 'bg-brand shadow-[0_0_10px_rgba(255,196,0,.7)]' : 'bg-white/10'}`} />
                <span className={`mt-1.5 block text-[11px] font-semibold ${n === step ? 'text-bone' : n < step ? 'text-brand' : 'text-mute'}`}>
                  {n}. {label}
                </span>
              </button>
            </li>
          );
        })}
      </ol>

      {formError && <p role="alert" className="mt-4 rounded-lg bg-blood/10 px-3 py-2 text-sm">{formError}</p>}

      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={step} initial={{ opacity: 0, x: 14 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -14 }} transition={{ duration: 0.18 }} className="mt-5">
          {step === 1 && (
            <div className="space-y-5">
              <Section title="Which game?" error={errors.game}>
                <div role="radiogroup" aria-label="Game" className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                  {games
                    ? games.map((g) => (
                      <button key={g.id} type="button" role="radio" aria-checked={gameId === g.id} onClick={() => { setGameId(g.id); setErrors({}); }}
                        className="opt group relative overflow-hidden p-0 text-left">
                        <div className="aspect-[4/3] w-full overflow-hidden" style={{ background: `linear-gradient(135deg, ${g.accent}66, #18181f)` }}>
                          {g.image_url
                            ? <img src={g.image_url} alt="" loading="lazy" className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105" />
                            : <span className="grid h-full place-items-center px-1 text-center font-display text-[13px] leading-tight">{shortTitle(g)}</span>}
                        </div>
                        <div className="px-2 py-1.5">
                          <p className="truncate text-[12px] font-semibold">{shortTitle(g)}</p>
                          <p className="text-[11px] text-mute">{isFlatRate(g) ? `${fmtMoney(g.price_1)}/hr` : `from ${fmtMoney(g.price_1)}/hr`}</p>
                        </div>
                        {gameId === g.id && (
                          <span className="absolute right-1.5 top-1.5 grid h-5 w-5 place-items-center rounded-full bg-brand text-black">
                            <svg viewBox="0 0 16 16" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true"><path d="m3.5 8.5 3 3 6-7" /></svg>
                          </span>
                        )}
                      </button>
                    ))
                    : Array.from({ length: 6 }, (_, i) => <div key={i} className="aspect-[4/3.9] animate-pulse rounded-[10px] bg-white/5" />)}
                </div>
              </Section>

              {flat ? (
                <div className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[.045] px-4 py-3">
                  <div>
                    <p className="text-sm font-semibold">Any number of players</p>
                    <p className="text-xs text-mute">One flat price for {game.title}</p>
                  </div>
                  <p className="font-display text-xl">{fmtMoney(game.price_1)}<span className="text-xs text-mute">/hr</span></p>
                </div>
              ) : (
                <Section title="How many players?">
                  <div role="radiogroup" aria-label="Players" className="grid grid-cols-3 gap-2">
                    {[1, 2, 3].map((p) => (
                      <button key={p} type="button" role="radio" aria-checked={players === p} disabled={game ? p > game.max_players : false}
                        onClick={() => setPlayers(p)} className="opt flex h-[60px] flex-col items-center justify-center">
                        <span className="text-sm font-semibold">{plural(p, 'player')}</span>
                        {refGame && <span className="text-xs text-mute">{fmtMoney(refGame[`price_${p}`])}/hr</span>}
                      </button>
                    ))}
                  </div>
                </Section>
              )}

              <Footer
                label={game ? `${shortTitle(game)} · ${flat ? 'any group' : plural(players, 'player')}` : 'Pick a game'}
                value={game ? <>{fmtMoney(rate)}<span className="text-sm text-mute"> /hr</span></> : '—'}
                action={<button type="button" onClick={nextFromGame} className="btn">Pick a time <Arrow /></button>}
              />
            </div>
          )}

          {step === 2 && (
            <div className="space-y-5">
              <Section title="Which day?">
                <div role="radiogroup" aria-label="Day" className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 sm:-mx-5 sm:px-5">
                  {dates.map((d, i) => (
                    <button key={d} type="button" role="radio" aria-checked={date === d} onClick={() => pickDate(d)}
                      className="opt flex h-[58px] w-[72px] shrink-0 flex-col items-center justify-center">
                      <span className="text-[11px] font-semibold text-mute">{i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : fmtDate(d, { weekday: 'short' })}</span>
                      <span className="text-sm font-bold">{fmtDate(d, { day: 'numeric', month: 'short' })}</span>
                    </button>
                  ))}
                </div>
              </Section>

              <Section title="How long?">
                <div role="radiogroup" aria-label="Duration" className="grid grid-cols-4 gap-2">
                  {DURATIONS.map((d) => (
                    <button key={d} type="button" role="radio" aria-checked={durationMin === d} onClick={() => setDuration(d)} className="opt flex h-[56px] flex-col items-center justify-center">
                      <span className="text-sm font-semibold">{d / 60} hr</span>
                      <span className="text-[11px] text-mute">{fmtMoney(totalFor(game, groupSize, d))}</span>
                    </button>
                  ))}
                </div>
              </Section>

              <Section
                title="Start time"
                aside={<span className="flex items-center gap-1.5 text-[11px] text-mute"><span className="live-dot" />{loading ? 'Checking…' : 'Live availability'}</span>}
                error={errors.slot}
              >
                {notice && <p role="status" className="mb-2 rounded-lg bg-blood/10 px-3 py-2 text-xs">{notice}</p>}
                {availError && <p className="mb-2 text-xs text-blood">{availError}</p>}
                {anyFree ? (
                  <div className="space-y-3" role="radiogroup" aria-label="Start time">
                    {groups.map((g) => (
                      <div key={g.label}>
                        <p className="mb-1.5 text-[11px] font-medium text-mute">{g.label}</p>
                        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                          {g.items.map((s) => (
                            <button key={s.start} type="button" role="radio" aria-checked={startMin === s.start} disabled={!s.available}
                              onClick={() => { setStart(s.start); setNotice(null); setErrors({}); }}
                              title={s.available ? fmtRange(s.start, durationMin) : 'Already booked'}
                              className="opt flex h-11 flex-col items-center justify-center leading-tight">
                              <span className={`text-[13px] font-semibold ${s.available ? '' : 'line-through'}`}>{fmtTime(s.start)}</span>
                              {!s.available && <span className="text-[9px] font-semibold uppercase text-blood">Booked</span>}
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                    {passedSome && <p className="text-[11px] text-mute">Earlier times today have already passed.</p>}
                  </div>
                ) : loading ? (
                  <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">{Array.from({ length: 8 }, (_, i) => <div key={i} className="h-11 animate-pulse rounded-[10px] bg-white/5" />)}</div>
                ) : (
                  <div className="rounded-xl border border-white/10 bg-white/[.045] px-4 py-4 text-sm">
                    <p className="font-semibold">No free times {date === now.date ? 'left today' : `on ${fmtDate(date, { weekday: 'long' })}`}{durationMin > 60 ? ` for a ${fmtDuration(durationMin)} session` : ''}.</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {durationMin > 60 && <button type="button" className="btn btn-ghost !min-h-[38px] !text-[13px]" onClick={() => setDuration(60)}>Try 1 hour</button>}
                      <button type="button" className="btn btn-ghost !min-h-[38px] !text-[13px]" onClick={() => pickDate(addDays(date, 1))}>See next day</button>
                    </div>
                  </div>
                )}
              </Section>

              <Footer
                label={startMin !== null ? `${fmtDate(date, DAY)} · ${fmtRange(startMin, durationMin)}` : `${fmtDuration(durationMin)} · pick a start time`}
                value={fmtMoney(total)}
                back={() => goTo(1)}
                action={<button type="button" onClick={nextFromTime} className="btn">Next <Arrow /></button>}
              />
            </div>
          )}

          {step === 3 && (
            <form onSubmit={submit} noValidate className="space-y-4">
              <div className="flex gap-3 rounded-xl border border-white/10 bg-white/[.045] p-3">
                <div className="h-16 w-16 shrink-0 overflow-hidden rounded-lg" style={{ background: `linear-gradient(135deg, ${game?.accent}66, #111116)` }}>
                  {game?.image_url && <img src={game.image_url} alt="" className="h-full w-full object-cover" />}
                </div>
                <div className="min-w-0 flex-1 text-sm">
                  <p className="truncate font-semibold">{game?.title}</p>
                  <p className="text-mute">{fmtDate(date, DAY)} · {fmtRange(startMin, durationMin)}</p>
                  <p className="text-mute">{flat ? 'Any group size' : plural(players, 'player')} · {fmtDuration(durationMin)}</p>
                </div>
                <button type="button" onClick={() => goTo(2)} className="self-start text-xs font-semibold text-brand hover:underline">Edit</button>
              </div>

              <Section title="Your name" error={errors.name}>
                <input ref={nameRef} className="field" autoComplete="name" placeholder="e.g. Arun Kumar" maxLength={80} value={name}
                  aria-label="Your name" aria-invalid={!!errors.name} onChange={(e) => setName(e.target.value)} />
              </Section>
              <Section title="Mobile number" error={errors.phone}>
                <div className="flex gap-2">
                  <span className="grid min-h-[48px] place-items-center rounded-[10px] border border-white/10 bg-white/[.045] px-3 text-sm text-mute">+91</span>
                  <input className="field" type="tel" inputMode="numeric" autoComplete="tel-national" placeholder="98765 43210" maxLength={14}
                    aria-label="Mobile number" value={phone} aria-invalid={!!errors.phone} onChange={(e) => setPhone(e.target.value.replace(/[^\d ]/g, ''))} />
                </div>
              </Section>

              <div className="border-t border-white/10 pt-4">
                <div className="mb-3 flex items-baseline justify-between">
                  <span className="text-sm text-mute">Total, pay at the shop</span>
                  <span className="font-display text-2xl">{fmtMoney(total)}</span>
                </div>
                <button type="submit" disabled={submitting} className="btn btn-wa w-full">
                  <WaIcon /> {submitting ? 'Holding your slot…' : 'Book & confirm on WhatsApp'}
                </button>
                <p className="mt-2 text-center text-[11px] leading-relaxed text-mute">
                  We hold your slot, then open WhatsApp with the details. It's confirmed once we reply.
                </p>
              </div>
            </form>
          )}
        </motion.div>
      </AnimatePresence>

      {createPortal(<AnimatePresence>{done && <SuccessModal done={done} onClose={() => { setDone(null); setStep(1); }} />}</AnimatePresence>, document.body)}
    </div>
  );
}

function Arrow() {
  return <svg viewBox="0 0 16 16" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M3 8h10m-4-4 4 4-4 4" /></svg>;
}

function Section({ title, aside, error, children }) {
  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold">{title}</h3>
        {aside}
      </div>
      {children}
      {error && <p role="alert" className="mt-1.5 text-xs text-blood">{error}</p>}
    </div>
  );
}

function Footer({ label, value, action, back }) {
  return (
    <div className="flex items-center justify-between gap-3 border-t border-white/10 pt-4">
      <div className="flex min-w-0 items-center gap-2">
        {back && (
          <button type="button" onClick={back} aria-label="Back" className="grid h-10 w-10 shrink-0 place-items-center rounded-[10px] border border-white/10 bg-white/[.045] text-mute hover:text-bone">
            <svg viewBox="0 0 16 16" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M13 8H3m4-4L3 8l4 4" /></svg>
          </button>
        )}
        <div className="min-w-0">
          <p className="truncate text-[11px] text-mute">{label}</p>
          <p className="font-display text-xl leading-tight">{value}</p>
        </div>
      </div>
      <div className="shrink-0">{action}</div>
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
  const rows = [
    ['Game', b.game_title],
    ['Date', fmtDate(b.booking_date)],
    ['Time', fmtRange(b.start_min, b.duration_min)],
    ['Players', done.anyGroup ? 'Any group size' : String(b.players)],
    ['Total', fmtMoney(b.total_amount)],
  ];
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="fixed inset-0 z-[80] grid place-items-end bg-black/75 p-0 backdrop-blur-sm sm:place-items-center sm:p-4"
      role="dialog" aria-modal="true" aria-labelledby="done-title">
      <motion.div initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 30, opacity: 0 }} transition={{ duration: 0.3 }}
        className="glass glass-edge w-full rounded-t-[24px] p-6 sm:max-w-md sm:rounded-[24px]">
        <p className="hud text-acid">Slot held</p>
        <h3 id="done-title" className="mt-2 font-display text-3xl">{b.booking_code}</h3>
        <p className="mt-3 inline-flex items-center gap-2 rounded-full bg-acid/10 px-3 py-1 text-xs font-semibold text-acid">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-acid" /> Pending WhatsApp confirmation
        </p>
        <p className="mt-3 text-sm text-mute">
          Send the pre-filled WhatsApp message to finish. Your booking is confirmed once we reply.
          {!done.opened && ' Your browser blocked the pop-up, so tap the button below.'}
        </p>
        <dl className="mt-4 divide-y divide-white/10 rounded-xl border border-white/10 bg-white/[.045] px-4 text-sm">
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
