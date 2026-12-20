import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useStage } from '../particles/ParticleStage.jsx';
import { fmtMoney } from '../lib/booking.js';
import { Arrow } from './Hero.jsx';

const triple = (g) => `${g.price_1}/${g.price_2}/${g.price_3}`;

/** The most common price set among active games is the "standard" rate; the rest are specials. */
export function splitPricing(games = []) {
  if (!games.length) return { standard: null, specials: [] };
  const freq = {};
  games.forEach((g) => (freq[triple(g)] = (freq[triple(g)] || 0) + 1));
  const top = Object.entries(freq).sort((a, b) => b[1] - a[1])[0][0];
  const standard = games.find((g) => triple(g) === top);
  return { standard, specials: games.filter((g) => triple(g) !== top), standardGames: games.filter((g) => triple(g) === top) };
}

export default function Pricing({ games, onBook }) {
  const stage = useStage({ shape: 'controller', side: 1, opacity: 0.85, scale: 0.9 });
  const [players, setPlayers] = useState(2);
  const { standard, specials } = useMemo(() => splitPricing(games || []), [games]);
  const price = standard ? standard[`price_${players}`] : 0;

  return (
    <section id="pricing" ref={stage} className="relative z-10 border-t border-line bg-gradient-to-b from-ink/40 to-ink">
      <div className="mx-auto max-w-[1400px] px-5 py-24 md:px-10 md:py-36">
        <p className="hud text-volt">// Pricing</p>
        <h2 className="mt-4 max-w-3xl font-display text-[13vw] uppercase leading-[0.86] md:text-[7rem]">
          Pay per hour.
          <br />
          <span className="neon-red text-blood">Not per head.</span>
        </h2>
        <p className="mt-6 max-w-lg text-bone/65">
          One price for your whole group, based on how many players are on the controllers. Two friends playing for an hour pay {standard ? fmtMoney(standard.price_2) : '—'} in total — not {standard ? fmtMoney(standard.price_1) : '—'} each.
        </p>

        {standard && (
          <div className="mt-12 grid gap-10 md:grid-cols-[minmax(0,560px)_1fr]">
            <div>
              <p className="hud text-mute" id="players-label">How many players?</p>
              <div role="radiogroup" aria-labelledby="players-label" className="mt-3 grid grid-cols-3 gap-2">
                {[1, 2, 3].map((p) => (
                  <button
                    key={p}
                    type="button"
                    role="radio"
                    aria-checked={players === p}
                    onClick={() => setPlayers(p)}
                    className="opt flex h-24 flex-col items-center justify-center gap-2"
                    style={{ '--accent': 'var(--color-blood)' }}
                  >
                    <span className="flex gap-1">
                      {[1, 2, 3].map((d) => (
                        <span key={d} className={`h-2 w-2 rotate-45 ${d <= p ? 'bg-blood' : 'bg-line'}`} />
                      ))}
                    </span>
                    <span className="font-display text-2xl">{p} Player{p > 1 ? 's' : ''}</span>
                  </button>
                ))}
              </div>

              <div className="hud-frame relative mt-6 overflow-hidden p-6 md:p-8">
                <p className="hud text-mute">Group price · {players} player{players > 1 ? 's' : ''}</p>
                <div className="mt-2 flex items-end gap-3">
                  <AnimatePresence mode="popLayout" initial={false}>
                    <motion.span
                      key={price}
                      initial={{ y: 40, opacity: 0 }}
                      animate={{ y: 0, opacity: 1 }}
                      exit={{ y: -40, opacity: 0 }}
                      transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                      className="fill-text font-display text-[22vw] leading-none md:text-[9rem]"
                      style={{ '--fill': 'linear-gradient(180deg,#fff 20%,#ff1f3d 100%)' }}
                    >
                      {fmtMoney(price)}
                    </motion.span>
                  </AnimatePresence>
                  <span className="mb-3 font-hud text-sm text-mute md:mb-6">/ hour</span>
                </div>
                <p className="text-sm text-bone/60">
                  {players > 1 ? `That's for all ${players} players together.` : 'Solo session on your own station.'}
                </p>
              </div>
              <button type="button" onClick={() => onBook({ players })} className="btn mt-6 w-full sm:w-auto">
                Book for {players} player{players > 1 ? 's' : ''} <Arrow />
              </button>
            </div>

            <div className="self-end">
              <table className="w-full max-w-md text-left">
                <caption className="hud mb-3 text-left text-mute">Standard titles</caption>
                <thead>
                  <tr className="hud border-b border-line text-mute">
                    <th className="py-3 font-normal">Players</th>
                    <th className="py-3 text-right font-normal">Price per hour</th>
                  </tr>
                </thead>
                <tbody>
                  {[1, 2, 3].map((p) => (
                    <tr key={p} className={`border-b border-line transition-colors ${p === players ? 'text-bone' : 'text-bone/45'}`}>
                      <td className="py-4 font-display text-2xl">
                        {p === players && <span className="mr-2 text-blood">▸</span>}
                        {p} Player{p > 1 ? 's' : ''}
                      </td>
                      <td className="py-4 text-right font-display text-2xl">{fmtMoney(standard[`price_${p}`])}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {specials.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => onBook({ gameId: g.id })}
                  className="group mt-8 flex w-full max-w-md items-center justify-between gap-4 border-l-2 py-2 pl-5 text-left"
                  style={{ borderColor: g.accent }}
                >
                  <span>
                    <span className="hud" style={{ color: g.accent }}>Special rate</span>
                    <span className="mt-1 block font-display text-3xl uppercase">{g.title}</span>
                    <span className="text-sm text-bone/55">
                      {g.price_1 === g.price_3 ? 'Same price for any group size' : `${fmtMoney(g.price_1)} · ${fmtMoney(g.price_2)} · ${fmtMoney(g.price_3)} for 1 · 2 · 3 players`}
                    </span>
                  </span>
                  <span className="font-display text-4xl transition-transform group-hover:-translate-x-1" style={{ color: g.accent, textShadow: `0 0 22px ${g.accent}` }}>
                    {fmtMoney(g[`price_${Math.min(players, g.max_players)}`])}
                    <span className="font-hud text-xs text-mute">/hr</span>
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
