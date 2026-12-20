import { motion } from 'framer-motion';
import { useStage } from '../particles/ParticleStage.jsx';
import { fmtTime } from '../lib/booking.js';

const rise = (d = 0) => ({
  initial: { y: '110%' },
  animate: { y: '0%' },
  transition: { duration: 1.1, delay: d, ease: [0.16, 1, 0.3, 1] },
});
const fade = (d = 0) => ({
  initial: { opacity: 0, y: 14 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.8, delay: d, ease: [0.16, 1, 0.3, 1] },
});

export default function Hero({ settings }) {
  const stage = useStage({ shape: 'web', side: 1 });
  return (
    <section id="top" ref={stage} className="relative z-10 flex min-h-[100svh] items-end md:items-center">
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[55%] bg-gradient-to-t from-ink via-ink/70 to-transparent md:hidden" />
      <div className="relative mx-auto w-full max-w-[1400px] px-5 pb-20 pt-28 md:px-10 md:pb-10">
        <motion.p {...fade(0.1)} className="hud flex items-center gap-3 text-mute">
          <span className="live-dot" />
          PS5 sessions · open {fmtTime(settings.open_min)} – {fmtTime(settings.close_min)}
        </motion.p>

        <h1 className="mt-5 font-display uppercase leading-[0.82]">
          <span className="block overflow-hidden pb-1">
            <motion.span {...rise(0.15)} className="fill-text fill-hero block text-[27vw] sm:text-[22vw] md:text-[11.5rem] lg:text-[13.5rem]">Game</motion.span>
          </span>
          <span className="block overflow-hidden pb-1">
            <motion.span {...rise(0.3)} className="fill-text fill-hero block text-[27vw] sm:text-[22vw] md:text-[11.5rem] lg:text-[13.5rem]" style={{ animationDelay: '-2s' }}>
              Zone
            </motion.span>
          </span>
        </h1>

        <motion.p {...fade(0.6)} className="mt-6 font-hud text-[11px] font-bold tracking-[0.28em] sm:text-sm">
          YOUR GAME. <span className="neon-red text-blood">YOUR SESSION.</span> <span className="neon-blue text-volt">YOUR ZONE.</span>
        </motion.p>
        <motion.p {...fade(0.72)} className="mt-4 max-w-md text-[15px] leading-relaxed text-bone/70 md:text-base">
          Step into the ultimate gaming experience. Choose your favourite game, book your session and get ready to play.
        </motion.p>

        <motion.div {...fade(0.85)} className="mt-8 flex flex-col gap-3 sm:flex-row">
          <a href="#book" className="btn">Book your session <Arrow /></a>
          <a href="#games" className="btn btn-ghost">Explore games</a>
        </motion.div>
      </div>

      <a href="#games" aria-label="Scroll to games" className="absolute bottom-6 right-5 hidden items-center gap-3 md:right-10 md:flex">
        <span className="hud text-mute">Scroll</span>
        <span className="relative h-12 w-px overflow-hidden bg-line">
          <span className="absolute inset-x-0 top-0 h-1/2 bg-neon" style={{ animation: 'drop 1.8s cubic-bezier(.6,0,.2,1) infinite' }} />
        </span>
      </a>
      <p className="hud pointer-events-none absolute right-5 top-1/2 hidden -translate-y-1/2 rotate-90 origin-right text-mute/50 lg:block">
        particle.sys // form 01 // web
      </p>
    </section>
  );
}

export function Arrow() {
  return (
    <svg width="18" height="10" viewBox="0 0 18 10" fill="none" aria-hidden="true">
      <path d="M0 5h16M12 1l4 4-4 4" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}
