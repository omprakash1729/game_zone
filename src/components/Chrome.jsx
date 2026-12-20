import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { fmtTime } from '../lib/booking.js';
import { DEMO_MODE } from '../lib/api.js';

const LINKS = [
  ['Games', '#games'],
  ['Pricing', '#pricing'],
  ['Book', '#book'],
];

export function Logo({ className = '' }) {
  return (
    <span className={`font-display text-[22px] leading-none tracking-[0.06em] ${className}`}>
      <span className="neon-red text-blood">GAME</span>
      <span className="ml-1.5 text-bone">ZONE</span>
    </span>
  );
}

export function Nav() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 40);
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);
  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [open]);

  return (
    <>
      <header
        className={`fixed inset-x-0 top-0 z-50 transition-[background,border-color] duration-300 ${
          scrolled ? 'border-b border-line/70 bg-ink/80 backdrop-blur-md' : 'border-b border-transparent'
        }`}
      >
        <nav className="mx-auto flex h-16 max-w-[1400px] items-center justify-between px-5 md:h-20 md:px-10">
          <a href="#top" aria-label="Game Zone home"><Logo /></a>
          <div className="hidden items-center gap-10 md:flex">
            {LINKS.map(([label, href], i) => (
              <a key={href} href={href} className="hud group flex items-center gap-2 text-mute transition-colors hover:text-bone">
                <span className="text-blood/70">0{i + 1}</span>
                {label}
              </a>
            ))}
          </div>
          <div className="flex items-center gap-3">
            <a href="#book" className="btn hidden min-h-[44px] px-5 text-[11px] sm:inline-flex">Book now</a>
            <button
              type="button"
              aria-label={open ? 'Close menu' : 'Open menu'}
              aria-expanded={open}
              onClick={() => setOpen((v) => !v)}
              className="grid h-11 w-11 place-items-center md:hidden"
            >
              <span className="relative block h-3 w-6">
                <span className={`absolute left-0 top-0 h-px w-6 bg-bone transition ${open ? 'translate-y-1.5 rotate-45' : ''}`} />
                <span className={`absolute bottom-0 left-0 h-px bg-bone transition-all ${open ? 'w-6 -translate-y-1.5 -rotate-45' : 'w-4'}`} />
              </span>
            </button>
          </div>
        </nav>
      </header>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ clipPath: 'inset(0 0 100% 0)' }}
            animate={{ clipPath: 'inset(0 0 0% 0)' }}
            exit={{ clipPath: 'inset(0 0 100% 0)' }}
            transition={{ duration: 0.45, ease: [0.7, 0, 0.2, 1] }}
            className="scan fixed inset-0 z-40 flex flex-col justify-end bg-ink px-6 pb-16 pt-24 md:hidden"
          >
            {LINKS.map(([label, href], i) => (
              <a
                key={href}
                href={href}
                onClick={() => setOpen(false)}
                className="flex items-baseline gap-4 border-b border-line py-4 font-display text-6xl uppercase"
              >
                <span className="hud text-blood">0{i + 1}</span>
                {label}
              </a>
            ))}
            <a href="#book" onClick={() => setOpen(false)} className="btn mt-8 w-full">Book your session</a>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

/** Thin neon ring that trails the cursor on devices with a fine pointer. */
export function Cursor() {
  const ref = useRef(null);
  useEffect(() => {
    if (!window.matchMedia('(pointer: fine)').matches || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const el = ref.current;
    el.style.display = 'block';
    let x = -100, y = -100, cx = -100, cy = -100, raf;
    const move = (e) => {
      x = e.clientX; y = e.clientY;
      el.classList.toggle('is-hot', !!e.target.closest?.('a,button,[role="radio"],label,select,input'));
    };
    const loop = () => {
      cx += (x - cx) * 0.2; cy += (y - cy) * 0.2;
      el.style.transform = `translate3d(${cx}px, ${cy}px, 0)`;
      raf = requestAnimationFrame(loop);
    };
    window.addEventListener('pointermove', move, { passive: true });
    raf = requestAnimationFrame(loop);
    return () => { window.removeEventListener('pointermove', move); cancelAnimationFrame(raf); };
  }, []);
  return <div ref={ref} className="cursor-ring" style={{ display: 'none' }} aria-hidden="true" />;
}

/** Sticky "Book" bar on phones, hidden on the hero and while the booking form is on screen. */
export function MobileBookBar() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const book = document.getElementById('book');
    let bookVisible = false;
    const update = () => setShow(window.scrollY > window.innerHeight * 0.7 && !bookVisible);
    const io = new IntersectionObserver(([e]) => { bookVisible = e.isIntersecting; update(); }, { rootMargin: '0px 0px -30% 0px' });
    if (book) io.observe(book);
    window.addEventListener('scroll', update, { passive: true });
    return () => { io.disconnect(); window.removeEventListener('scroll', update); };
  }, []);
  return (
    <div
      className={`fixed inset-x-0 bottom-0 z-40 border-t border-line bg-ink/90 p-3 pb-[max(12px,env(safe-area-inset-bottom))] backdrop-blur md:hidden transition-transform duration-300 ${
        show ? 'translate-y-0' : 'translate-y-full'
      }`}
    >
      <a href="#book" className="btn w-full">Book your session</a>
    </div>
  );
}

export function Footer({ settings }) {
  const wa = String(settings.whatsapp_number || '').replace(/\D/g, '');
  return (
    <footer className="relative z-10 overflow-hidden border-t border-line bg-ink pb-28 pt-16 md:pb-12">
      <div className="mx-auto grid max-w-[1400px] gap-10 px-5 md:grid-cols-[1.3fr_1fr_1fr] md:px-10">
        <div>
          <Logo className="text-4xl" />
          <p className="mt-4 max-w-sm text-sm text-mute">Your game. Your session. Your zone. PS5 sessions for one to three players, booked in under a minute.</p>
        </div>
        <div>
          <p className="hud text-mute">Open daily</p>
          <p className="mt-3 font-display text-3xl">{fmtTime(settings.open_min)} — {fmtTime(settings.close_min)}</p>
        </div>
        <div>
          <p className="hud text-mute">WhatsApp</p>
          <a href={`https://wa.me/${wa}`} target="_blank" rel="noreferrer" className="mt-3 block font-display text-3xl hover:text-neon">
            +{wa.slice(0, 2)} {wa.slice(2, 7)} {wa.slice(7)}
          </a>
        </div>
      </div>
      <p aria-hidden="true" className="text-outline pointer-events-none mt-14 select-none whitespace-nowrap text-center font-display text-[26vw] leading-[0.8]">GAME ZONE</p>
      <div className="mx-auto mt-6 flex max-w-[1400px] justify-between px-5 md:px-10">
        <span className="hud text-mute/60">© {new Date().getFullYear()} Game Zone</span>
        <span className="hud text-mute/60">All game titles are trademarks of their owners</span>
      </div>
    </footer>
  );
}

export function DemoBadge() {
  const [hide, setHide] = useState(false);
  if (!DEMO_MODE || hide) return null;
  return (
    <div className="fixed left-3 top-20 z-[55] max-w-[300px] border border-acid/40 bg-ink/95 p-3 text-xs text-bone md:left-auto md:right-4 md:top-24">
      <p className="hud text-acid">Demo mode</p>
      <p className="mt-1 text-mute">Supabase isn't connected yet, so bookings are saved in this browser only. Add your keys to <code className="text-bone">.env</code> to go live.</p>
      <button type="button" onClick={() => setHide(true)} className="hud mt-2 text-bone underline">Dismiss</button>
    </div>
  );
}
