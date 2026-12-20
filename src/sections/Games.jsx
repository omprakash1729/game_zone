import { motion } from 'framer-motion';
import { useStage } from '../particles/ParticleStage.jsx';
import { fmtMoney } from '../lib/booking.js';
import { Arrow } from './Hero.jsx';

const reveal = {
  initial: { opacity: 0, y: 40 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, amount: 0.35 },
  transition: { duration: 0.9, ease: [0.16, 1, 0.3, 1] },
};

export default function Games({ games, onBook }) {
  const intro = useStage({ shape: games?.[0]?.shape || 'web', side: -1, opacity: 0.35 });
  return (
    <section id="games" className="relative z-10">
      <div ref={intro} className="relative mx-auto max-w-[1400px] px-5 pb-10 pt-28 md:px-10 md:pt-40">
        <motion.p {...reveal} className="hud text-blood">// The lineup</motion.p>
        <motion.h2 {...reveal} className="mt-4 font-display text-[16vw] uppercase leading-[0.85] md:text-[9rem]">
          <span className="text-outline">{String(games?.length || 0).padStart(2, '0')}</span> titles
          <br />
          <span className="fill-text" style={{ '--fill': 'linear-gradient(90deg,#efeee9,#8d8d97)' }}>on deck</span>
        </motion.h2>
        <motion.p {...reveal} className="mt-6 max-w-md text-bone/65">
          Every title runs on PS5 with a big screen and pro controllers. Pick one, bring your crew, and pay one hourly price for the whole group.
        </motion.p>
      </div>

      <div className="relative overflow-hidden border-y border-line py-4" aria-hidden="true">
        <div className="flex w-max animate-marquee gap-10 whitespace-nowrap">
          {[...(games || []), ...(games || [])].map((g, i) => (
            <span key={i} className="font-display text-4xl uppercase md:text-6xl" style={{ color: i % 2 ? g.accent : 'transparent', WebkitTextStroke: i % 2 ? '0' : `1px ${g.accent}` }}>
              {g.title} <span className="text-mute">✦</span>
            </span>
          ))}
        </div>
      </div>

      {!games && <p className="hud py-24 text-center text-mute">Loading lineup<span className="blink">_</span></p>}
      {games?.map((g, i) => <GamePanel key={g.id} game={g} index={i} onBook={onBook} />)}
    </section>
  );
}

function GamePanel({ game, index, onBook }) {
  const side = index % 2 === 0 ? -1 : 1; // which side the particle character takes
  const stage = useStage({ shape: game.shape || 'controller', side });
  const words = game.title.split(' ');
  const flat = game.price_1 === game.price_2 && game.price_2 === game.price_3;
  const textRight = side === -1;

  return (
    <article
      ref={stage}
      id={`game-${game.id}`}
      className="relative flex min-h-[100svh] items-end overflow-hidden md:items-center"
      style={{ '--accent': game.accent }}
    >
      {game.image_url && (
        <img
          src={game.image_url}
          alt=""
          loading="lazy"
          className="absolute inset-0 h-full w-full object-cover opacity-30"
          style={{
            maskImage: `linear-gradient(${textRight ? '270deg' : '90deg'}, #000 0%, transparent 75%)`,
            WebkitMaskImage: `linear-gradient(${textRight ? '270deg' : '90deg'}, #000 0%, transparent 75%)`,
          }}
        />
      )}
      <div
        className="pointer-events-none absolute inset-0 opacity-50"
        style={{ background: `radial-gradient(60% 50% at ${textRight ? '22%' : '78%'} 50%, color-mix(in srgb, ${game.accent} 22%, transparent), transparent 70%)` }}
      />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[62%] bg-gradient-to-t from-ink via-ink/85 to-transparent md:hidden" />
      <span
        aria-hidden="true"
        className={`text-outline pointer-events-none absolute top-16 select-none font-display text-[38vw] leading-none md:top-1/2 md:-translate-y-1/2 md:text-[26rem] ${textRight ? 'right-2 md:right-8' : 'left-2 md:left-8'}`}
      >
        {String(index + 1).padStart(2, '0')}
      </span>

      <div className="relative mx-auto grid w-full max-w-[1400px] px-5 pb-16 pt-24 md:grid-cols-2 md:px-10 md:py-24">
        <motion.div {...reveal} className={textRight ? 'md:col-start-2' : ''}>
          <p className="hud flex items-center gap-3" style={{ color: game.accent }}>
            <span className="inline-block h-px w-8" style={{ background: game.accent }} />
            {String(index + 1).padStart(2, '0')} · {game.genre || 'PS5'}
          </p>
          <h3 className="mt-4 font-display uppercase leading-[0.86] text-[15vw] md:text-[5.6rem] lg:text-[6.6rem]">
            {words.map((w, k) => (
              <span
                key={k}
                className="fill-text block"
                style={{ '--fill': `linear-gradient(100deg, #ffffff 10%, ${game.accent} 60%, color-mix(in srgb, ${game.accent} 50%, #000) 100%)` }}
              >
                {w}
              </span>
            ))}
          </h3>
          {game.tagline && <p className="mt-5 text-lg font-semibold text-bone">{game.tagline}</p>}
          {game.description && <p className="mt-2 max-w-md text-[15px] leading-relaxed text-bone/60">{game.description}</p>}

          <dl className="mt-7 flex max-w-md border-y border-line">
            {flat ? (
              <div className="flex-1 py-3">
                <dt className="hud text-mute">Any group · per hour</dt>
                <dd className="mt-1 font-display text-3xl" style={{ color: game.accent }}>{fmtMoney(game.price_1)}</dd>
              </div>
            ) : (
              [1, 2, 3].filter((p) => p <= game.max_players).map((p) => (
                <div key={p} className="flex-1 border-r border-line py-3 pl-1 last:border-r-0 [&:not(:first-child)]:pl-4">
                  <dt className="hud text-mute">{p}P / hr</dt>
                  <dd className="mt-1 font-display text-3xl">{fmtMoney(game[`price_${p}`])}</dd>
                </div>
              ))
            )}
          </dl>

          <button type="button" onClick={() => onBook({ gameId: game.id })} className="btn mt-8" style={{ '--btn-bg': game.accent, '--glow': game.accent, color: '#050505' }}>
            Book session <Arrow />
          </button>
        </motion.div>
      </div>
    </article>
  );
}
