import { useEffect, useState } from 'react';
import { fmtTime } from '../lib/booking.js';
import { DEMO_MODE } from '../lib/api.js';

/** Shop name shown in the logo, the hero dot formation and the page. */
export const BRAND = 'GAME ZONE';

export function Logo({ className = '' }) {
  const [a, b] = BRAND.split(' ');
  return (
    <span className={`inline-flex items-center gap-1.5 font-display leading-none tracking-wide text-brand ${className}`}>
      <span className="text-[22px]">{a}</span>
      <span className="text-[22px] text-bone">{b}</span>
    </span>
  );
}

const LINKS = [
  ['Book', '#book'],
  ['Pricing', '#pricing'],
  ['Games', '#games'],
];

export function Nav({ settings }) {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 10);
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);
  const wa = String(settings.whatsapp_number || '').replace(/\D/g, '');
  return (
    <header className="fixed inset-x-3 top-3 z-50 sm:inset-x-5">
      <nav className={`glass mx-auto flex h-14 max-w-[1320px] items-center justify-between gap-4 rounded-2xl pl-4 pr-2 transition-[background-color] sm:pl-5 ${scrolled ? '!bg-ink/40' : ''}`}>
        <a href="#top" aria-label={`${BRAND} home`}><Logo /></a>
        <div className="flex items-center gap-1 sm:gap-2">
          {LINKS.map(([label, href]) => (
            <a key={href} href={href} className="hidden rounded-xl px-3 py-2 text-sm font-medium text-bone/70 transition-colors hover:bg-white/5 hover:text-bone sm:block">
              {label}
            </a>
          ))}
          <a href={`https://wa.me/${wa}`} target="_blank" rel="noreferrer" className="btn btn-ghost !min-h-[40px] !rounded-xl !px-3.5 !text-[13px]">
            <WaIcon /> <span className="hidden sm:inline">WhatsApp</span>
          </a>
        </div>
      </nav>
    </header>
  );
}

export function WaIcon({ className = 'h-4 w-4' }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.3-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6a2.7 2.7 0 0 0 1.8-1.3 2.2 2.2 0 0 0 .2-1.3c-.1-.1-.3-.2-.5-.3Z" />
    </svg>
  );
}

export function Footer({ settings }) {
  const wa = String(settings.whatsapp_number || '').replace(/\D/g, '');
  return (
    <footer className="border-t border-line">
      <div className="mx-auto flex max-w-[1320px] flex-col gap-6 px-5 py-10 sm:flex-row sm:items-center sm:justify-between lg:px-8">
        <div>
          <Logo />
          <p className="mt-2 text-sm text-mute">PS5 gaming sessions · open daily {fmtTime(settings.open_min)} – {fmtTime(settings.close_min)}</p>
        </div>
        <div className="flex flex-col gap-1 text-sm sm:items-end">
          <a href={`https://wa.me/${wa}`} target="_blank" rel="noreferrer" className="font-semibold hover:text-brand">+{wa.slice(0, 2)} {wa.slice(2, 7)} {wa.slice(7)}</a>
          <span className="text-xs text-mute/70">© {new Date().getFullYear()} {BRAND}. Game titles and artwork belong to their respective owners.</span>
        </div>
      </div>
    </footer>
  );
}

/** Small label on preview (test) deployments so nobody mistakes them for the live site. */
export function EnvBadge() {
  // eslint-disable-next-line no-undef
  const env = typeof __APP_ENV__ === 'string' ? __APP_ENV__ : 'local';
  if (env !== 'preview') return null;
  return (
    <div className="pointer-events-none fixed left-1/2 top-[76px] z-[56] -translate-x-1/2 rounded-full bg-neon px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-black shadow-lg">
      Test site
    </div>
  );
}

export function DemoBadge() {
  const [hide, setHide] = useState(false);
  if (!DEMO_MODE || hide) return null;
  return (
    <div className="fixed left-4 top-[72px] z-[55] flex sm:bottom-4 sm:top-auto items-center gap-2 rounded-full border border-acid/30 bg-ink/95 py-1.5 pl-3 pr-2 text-[11px]"
      title="Bookings are saved in this browser only until Supabase is connected.">
      <span className="font-semibold text-acid">Demo mode</span>
      <button type="button" onClick={() => setHide(true)} aria-label="Dismiss demo notice" className="px-1 text-mute hover:text-bone">✕</button>
    </div>
  );
}
