import { motion } from 'framer-motion';
import { DotAnchor } from '../particles/Stage.jsx';
import { fmtMoney, isFlatRate } from '../lib/booking.js';
import { GAME_COPY } from '../lib/gameCopy.js';
import { shortTitle } from './BookingCard.jsx';

const pad = (n) => String(n).padStart(2, '0');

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

/** "#ff4fa3" → "255,79,163" for rgba() */
const rgb = (hex) => {
  const h = (hex || '#ffc400').replace('#', '');
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)).join(',');
};

function GameScene({ game: g, index, games, onBook }) {
  const flip = index % 2 === 1; // odd scenes put the character on the left
  const flat = isFlatRate(g);
  const copy = GAME_COPY[g.id] || {};
  const neon = rgb(g.accent);
  return (
    <article id={`game-${g.id}`} aria-labelledby={`title-${g.id}`} className="relative scroll-mt-16">
      {/* Character and text share one centred column, so the gap never grows on wide screens and
          nothing leaves the screen. No full-width overlays here: they showed as lines between sections. */}
      <div className="relative mx-auto flex min-h-[100svh] max-w-[1320px] flex-col justify-end px-5 pb-14 pt-20 lg:flex-row lg:items-center lg:justify-start lg:px-8 lg:py-20">
        {/* mild neon glow in the game's colour, fading to nothing well inside the section */}
        <div aria-hidden="true"
          className={`pointer-events-none absolute top-[8%] h-[52%] w-full lg:top-[10%] lg:h-[80%] lg:w-[64%] ${flip ? 'left-0' : 'right-0'}`}
          style={{ background: `radial-gradient(closest-side, rgba(${neon},.16), rgba(${neon},.06) 55%, transparent)`, mixBlendMode: 'screen' }} />

        <DotAnchor
          shape={g.shape || 'logo'}
          accent={g.accent}
          className={`!absolute inset-x-5 top-[7%] h-[48%] lg:inset-x-auto lg:top-[6%] lg:h-[88%] lg:w-[60%] ${flip ? 'lg:left-6' : 'lg:right-6'}`}
        />

        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: false, amount: 0.35 }}
          transition={{ duration: 0.7, ease: [0.2, 0.7, 0.2, 1] }}
          className={`relative w-full max-w-[540px] ${flip ? 'lg:ml-auto' : ''}`}
        >
          {/* soft panel so text stays readable when dots drift behind it */}
          <div aria-hidden="true" className="absolute -inset-5 rounded-[28px] sm:-inset-8"
            style={{
              background: 'radial-gradient(120% 100% at 30% 40%, rgba(8,8,11,.82), rgba(8,8,11,.6) 70%, rgba(8,8,11,.35))',
              backdropFilter: 'blur(3px)',
              WebkitBackdropFilter: 'blur(3px)',
              boxShadow: `inset 0 1px 0 rgba(${neon},.22), 0 0 60px -20px rgba(${neon},.35)`,
            }} />

          <span aria-hidden="true" className="pointer-events-none absolute -top-14 right-0 select-none font-display text-[120px] leading-none text-transparent sm:-top-20 sm:text-[170px]"
            style={{ WebkitTextStroke: `1px rgba(${neon},.28)` }}>
            {pad(index + 1)}
          </span>

          <p className="hud relative text-mute">
            <span style={{ color: g.accent }}>{pad(index + 1)}</span> / {pad(games.length)}
            <span className="mx-2 inline-block h-px w-6 align-middle" style={{ background: `rgba(${neon},.6)` }} />
            {g.genre}
          </p>
          <h3 id={`title-${g.id}`} className="relative mt-3 font-display text-[40px] leading-[1.02] sm:text-6xl lg:text-[64px]">{g.title}</h3>
          {g.tagline && (
            <p className="relative mt-4 text-lg font-semibold sm:text-xl" style={{ color: `rgb(${neon})`, textShadow: `0 0 18px rgba(${neon},.45)` }}>{g.tagline}</p>
          )}
          {g.description && <p className="relative mt-3 text-base leading-relaxed text-bone/90 sm:text-[17px]">{g.description}</p>}
          {copy.story && <p className="relative mt-2 text-[15px] leading-relaxed text-bone/65 sm:text-base">{copy.story}</p>}

          {copy.highlights && (
            <ul className="relative mt-5 flex flex-wrap gap-x-5 gap-y-2 text-sm text-bone/85">
              {copy.highlights.map((h) => (
                <li key={h} className="flex items-center gap-2">
                  <span className="h-1.5 w-1.5 rounded-full" style={{ background: g.accent, boxShadow: `0 0 8px rgba(${neon},.9)` }} />{h}
                </li>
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
            <button type="button" onClick={() => onBook(g.id)} className="btn" style={{ boxShadow: `0 0 24px -6px rgba(${neon},.7)` }}>
              Book {shortTitle(g)}
              <svg viewBox="0 0 16 16" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M3 8h10m-4-4 4 4-4 4" /></svg>
            </button>
            {g.image_url && (
              <div className="hidden items-center gap-3 sm:flex">
                <img src={g.image_url} alt="" loading="lazy" className="h-12 w-[84px] rounded-lg object-cover" style={{ border: `1px solid rgba(${neon},.35)` }} />
                <span className="text-xs leading-tight text-mute">On PS5<br />big screen</span>
              </div>
            )}
          </div>
        </motion.div>

        {/* scene tracker on the character's side, clear of the text */}
        <nav aria-label="Games" className={`absolute top-1/2 z-10 hidden -translate-y-1/2 flex-col gap-2 lg:flex ${flip ? 'left-0' : 'right-0 items-end'}`}>
          {games.map((x, j) => (
            <a key={x.id} href={`#game-${x.id}`} aria-label={x.title} aria-current={j === index ? 'true' : undefined}
              className="block h-[3px] rounded-full transition-all"
              style={j === index ? { width: 28, background: g.accent, boxShadow: `0 0 10px rgba(${neon},.8)` } : { width: 14, background: '#26262e' }} />
          ))}
        </nav>
      </div>
    </article>
  );
}
