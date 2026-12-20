import { useMemo } from 'react';
import { fmtMoney } from '../lib/booking.js';

const triple = (g) => `${g.price_1}/${g.price_2}/${g.price_3}`;

/** The most common price set among active games is the "standard" rate; the rest are specials. */
export function splitPricing(games = []) {
  if (!games.length) return { standard: null, specials: [] };
  const freq = {};
  games.forEach((g) => (freq[triple(g)] = (freq[triple(g)] || 0) + 1));
  const top = Object.entries(freq).sort((a, b) => b[1] - a[1])[0][0];
  return { standard: games.find((g) => triple(g) === top), specials: games.filter((g) => triple(g) !== top) };
}

export default function Pricing({ games, onBook }) {
  const { standard, specials } = useMemo(() => splitPricing(games || []), [games]);
  if (!standard) return null;
  return (
    <section id="pricing" className="mx-auto max-w-[1320px] scroll-mt-20 px-5 py-12 lg:px-8 lg:py-20">
      <div className="card grid gap-8 p-6 sm:p-8 lg:grid-cols-[1fr_1.4fr] lg:items-center">
        <div>
          <p className="hud text-brand">Pricing</p>
          <h2 className="mt-2 font-display text-3xl sm:text-4xl">Pay per hour, not per head</h2>
          <p className="mt-3 max-w-sm text-sm text-mute">
            One price for the whole group, based on how many players are on the controllers. Two friends for one hour pay {fmtMoney(standard.price_2)} in total.
          </p>
          <button type="button" onClick={() => onBook()} className="btn mt-6">Book a slot</button>
        </div>
        <div>
          <div className="grid grid-cols-3 gap-3">
            {[1, 2, 3].map((p) => (
              <button key={p} type="button" onClick={() => onBook(null, p)} className="rounded-2xl border border-line bg-steel p-4 text-left transition-colors hover:border-brand/60">
                <p className="text-xs font-semibold text-mute">{p} player{p > 1 ? 's' : ''}</p>
                <p className="mt-1 font-display text-2xl sm:text-3xl">{fmtMoney(standard[`price_${p}`])}</p>
                <p className="text-xs text-mute">per hour</p>
              </button>
            ))}
          </div>
          {specials.map((g) => (
            <button key={g.id} type="button" onClick={() => onBook(g.id)} className="mt-3 flex w-full items-center justify-between rounded-2xl border border-line bg-steel px-4 py-3 text-left transition-colors hover:border-brand/60">
              <span className="text-sm"><span className="font-semibold">{g.title}</span> <span className="text-mute">· {g.price_1 === g.price_3 ? 'any number of players' : 'special rate'}</span></span>
              <span className="font-display text-xl" style={{ color: g.accent }}>{fmtMoney(g.price_1)}<span className="text-xs text-mute">/hr</span></span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
