import { motion } from 'framer-motion';
import { DotAnchor } from '../particles/Stage.jsx';
import { fmtMoney, isFlatRate } from '../lib/booking.js';
import { GAME_COPY } from '../lib/gameCopy.js';
import { shortTitle } from './BookingCard.jsx';

const pad = (n) => String(n).padStart(2, '0');
const INK = '8,8,11';

/** One full screen per game: the dots form the character big on one side, a gradient keeps the text readable. */
export default function Showcase({ games, onBook }) {
  if (!games?.length) return null;
  return (
    <section id="games" className="scroll-mt-16">
      <div className="mx-auto max-w-[1320px] px-5 pt-10 lg:px-8">
        <p className="hud text-brand">The library</p>
        <h2 className="mt-2 font-display text-3xl sm:text-4xl">{games.length} games, ready when you are</h2>
        <p className="mt-3 max-w-md text-sm text-mute">Scroll through the line-up. Every game runs on PS5 with a big screen and pro controllers.</p>
      </div>
      {games.map((g, i) => (
        <GameScene key={g.id} game={g} index={i} games={games} onBook={onBook} />
      ))}
    </section>
  );
}

function GameScene({ game: g, index, games, onBook }) {
  const flip = index % 2 === 1; // odd scenes put the character on the left
  const flat = isFlatRate(g);
  const copy = GAME_COPY[g.id] || {};
  const fade = flip ? 270 : 90;
  return (
    <article id={`game-${g.id}`} aria-labelledby={`title-${g.id}`} className="relative flex min-h-[100svh] scroll-mt-16 overflow-hidden">
      {/* the character: huge, bleeding off the side */}
      <DotAnchor
        shape={g.shape || 'logo'}
        className={`!absolute inset-x-0 top-[3%] h-[54%] lg:inset-x-auto lg:top-[4%] lg:h-[92%] lg:w-[66%] ${flip ? 'lg:left-[-5%]' : 'lg:right-[-5%]'}`}
      />

      {/* readable side: gradient over the dots (bottom-up on phones, side-on on desktop) */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 lg:hidden"
        style={{ background: `linear-gradient(0deg, rgb(${INK}) 0%, rgba(${INK},.94) 38%, rgba(${INK},.45) 54%, transparent 70%)` }} />
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 hidden lg:block"
        style={{ background: `linear-gradient(${fade}deg, rgb(${INK}) 0%, rgba(${INK},.92) 30%, rgba(${INK},.4) 46%, transparent 60%)` }} />
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-24" style={{ background: `linear-gradient(180deg, rgb(${INK}), transparent)` }} />

      {/* vertical genre label on the outer edge */}
      <p aria-hidden="true" className={`hud absolute top-1/2 hidden -translate-y-1/2 text-mute/50 [writing-mode:vertical-rl] lg:block ${flip ? 'right-6' : 'left-6 rotate-180'}`}>
        {g.genre} · PS5
      </p>

      {/* scene tracker */}
      <nav aria-label="Games" className={`absolute top-1/2 z-10 hidden -translate-y-1/2 flex-col gap-2 lg:flex ${flip ? 'left-6' : 'right-6'}`}>
        {games.map((x, j) => (
          <a key={x.id} href={`#game-${x.id}`} aria-label={x.title} aria-current={j === index ? 'true' : undefined}
            className={`block h-[3px] rounded-full transition-all ${j === index ? 'w-8 bg-brand' : 'w-4 bg-line hover:bg-mute'}`} />
        ))}
      </nav>

      <div className="relative z-10 mx-auto flex w-full max-w-[1320px] items-end px-5 pb-14 pt-[46svh] lg:items-center lg:px-16 lg:py-24">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: false, amount: 0.4 }}
          transition={{ duration: 0.7, ease: [0.2, 0.7, 0.2, 1] }}
          className={`relative w-full max-w-xl ${flip ? 'lg:ml-auto' : ''}`}
        >
          <span aria-hidden="true" className="pointer-events-none absolute -top-16 left-0 select-none font-display text-[150px] leading-none text-transparent sm:-top-24 sm:text-[220px]"
            style={{ WebkitTextStroke: '1px rgba(255,255,255,.08)' }}>
            {pad(index + 1)}
          </span>

          <p className="hud relative text-mute">
            <span style={{ color: g.accent }}>{pad(index + 1)}</span> / {pad(games.length)}
            <span className="mx-2 inline-block h-px w-6 bg-line align-middle" />
            {g.genre}
          </p>
          <h3 id={`title-${g.id}`} className="relative mt-3 font-display text-[42px] leading-[1.02] sm:text-6xl lg:text-7xl">{g.title}</h3>
          {g.tagline && <p className="relative mt-4 text-lg font-semibold sm:text-xl" style={{ color: g.accent === '#e8e2d4' ? '#f2f2f0' : g.accent }}>{g.tagline}</p>}
          {g.description && <p className="relative mt-3 text-base leading-relaxed text-bone/85 sm:text-[17px]">{g.description}</p>}
          {copy.story && <p className="relative mt-2 text-[15px] leading-relaxed text-mute sm:text-base">{copy.story}</p>}

          {copy.highlights && (
            <ul className="relative mt-5 flex flex-wrap gap-x-5 gap-y-2 text-sm text-bone/80">
              {copy.highlights.map((h) => (
                <li key={h} className="flex items-center gap-2"><span className="h-1.5 w-1.5 rounded-full" style={{ background: g.accent }} />{h}</li>
              ))}
            </ul>
          )}

          <div className="relative mt-6 flex flex-wrap items-center gap-2">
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

          <div className="relative mt-7 flex flex-wrap items-center gap-4">
            <button type="button" onClick={() => onBook(g.id)} className="btn">
              Book {shortTitle(g)}
              <svg viewBox="0 0 16 16" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M3 8h10m-4-4 4 4-4 4" /></svg>
            </button>
            {g.image_url && (
              <div className="hidden items-center gap-3 sm:flex">
                <img src={g.image_url} alt="" loading="lazy" className="h-12 w-[84px] rounded-lg border border-line object-cover" />
                <span className="text-xs leading-tight text-mute">On PS5<br />big screen</span>
              </div>
            )}
          </div>
        </motion.div>
      </div>
    </article>
  );
}
