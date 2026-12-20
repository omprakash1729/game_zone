import { motion } from 'framer-motion';
import { DotAnchor } from '../particles/Stage.jsx';
import { fmtMoney, isFlatRate } from '../lib/booking.js';
import { shortTitle } from './BookingCard.jsx';

const pad = (n) => String(n).padStart(2, '0');

/** One screen per game: the dots re-form into that game's character as it scrolls into view. */
export default function Showcase({ games, onBook }) {
  if (!games?.length) return null;
  return (
    <section id="games" className="scroll-mt-16">
      <div className="mx-auto max-w-[1320px] px-5 pt-8 lg:px-8">
        <p className="hud text-brand">The library</p>
        <h2 className="mt-2 font-display text-3xl sm:text-4xl">{games.length} games, ready when you are</h2>
        <p className="mt-3 max-w-md text-sm text-mute">Scroll through the line-up. Every game runs on PS5 with a big screen and pro controllers.</p>
      </div>
      {games.map((g, i) => (
        <GameScene key={g.id} game={g} index={i} total={games.length} onBook={onBook} />
      ))}
    </section>
  );
}

function GameScene({ game: g, index, total, onBook }) {
  const flip = index % 2 === 1;
  const flat = isFlatRate(g);
  return (
    <article className="mx-auto grid min-h-[92svh] max-w-[1320px] grid-cols-[minmax(0,1fr)] items-center gap-4 px-5 py-10 lg:grid-cols-2 lg:gap-16 lg:px-8">
      <DotAnchor shape={g.shape || 'logo'} className={`h-[44svh] min-h-[260px] lg:h-[72svh] ${flip ? 'lg:order-2' : ''}`} />
      <motion.div
        initial={{ opacity: 0, y: 28 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: false, amount: 0.5 }}
        transition={{ duration: 0.6, ease: [0.2, 0.7, 0.2, 1] }}
        className="max-w-md lg:justify-self-center"
      >
        <p className="hud text-mute">
          <span style={{ color: g.accent }}>{pad(index + 1)}</span> / {pad(total)} · {g.genre}
        </p>
        <h3 className="mt-3 font-display text-4xl leading-[1.05] sm:text-5xl">{g.title}</h3>
        {g.tagline && <p className="mt-4 text-lg font-medium">{g.tagline}</p>}
        {g.description && <p className="mt-2 text-[15px] leading-relaxed text-mute">{g.description}</p>}

        <div className="mt-6 flex flex-wrap gap-2">
          {flat ? (
            <span className="rounded-full border border-line bg-coal/80 px-3.5 py-1.5 text-sm">
              <span className="font-semibold">{fmtMoney(g.price_1)}/hr</span> <span className="text-mute">· any number of players</span>
            </span>
          ) : (
            [1, 2, 3].filter((p) => p <= g.max_players).map((p) => (
              <span key={p} className="rounded-full border border-line bg-coal/80 px-3.5 py-1.5 text-sm">
                <span className="text-mute">{p}P</span> <span className="font-semibold">{fmtMoney(g[`price_${p}`])}/hr</span>
              </span>
            ))
          )}
        </div>

        <button type="button" onClick={() => onBook(g.id)} className="btn mt-6">
          Book {shortTitle(g)}
          <svg viewBox="0 0 16 16" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M3 8h10m-4-4 4 4-4 4" /></svg>
        </button>
      </motion.div>
    </article>
  );
}
