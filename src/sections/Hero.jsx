import { useEffect, useState } from 'react';
import ParticleCanvas from '../particles/ParticleCanvas.jsx';
import BookingCard from './BookingCard.jsx';
import { BRAND } from '../components/Chrome.jsx';
import { fmtMoney, fmtTime } from '../lib/booking.js';

export default function Hero({ games, settings, gameId, setGameId, players, setPlayers }) {
  const list = games || [];
  const showcase = list.filter((g) => g.shape && g.shape !== 'logo');
  const [auto, setAuto] = useState(-1); // -1 = brand logo, then cycles through the games

  // idle showcase: logo first, then each game, until the visitor picks one
  useEffect(() => {
    if (gameId || !showcase.length || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const t = setTimeout(() => setAuto((i) => (i + 1) % showcase.length), auto === -1 ? 3200 : 6500);
    return () => clearTimeout(t);
  }, [auto, gameId, showcase.length]);

  const shown = gameId ? list.find((g) => g.id === gameId) : auto >= 0 ? showcase[auto % showcase.length] : null;
  const shape = shown?.shape || 'logo';
  const accent = shown?.accent || '#ffc400';

  return (
    <section id="top" className="relative overflow-hidden pt-16">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 transition-[background] duration-1000"
        style={{ background: `radial-gradient(55% 60% at 30% 50%, ${accent}1f, transparent 70%)` }}
      />
      <div className="relative mx-auto grid max-w-[1320px] grid-cols-[minmax(0,1fr)] gap-6 px-5 pb-12 pt-6 lg:min-h-[calc(100svh-4rem)] lg:grid-cols-[minmax(0,1fr)_420px] lg:items-center lg:gap-12 lg:px-8 lg:pb-8">
        <div className="flex min-w-0 flex-col lg:h-[calc(100svh-7rem)] lg:max-h-[860px]">
          <div>
            <p className="flex items-center gap-2 text-xs font-medium text-mute">
              <span className="live-dot" /> PS5 sessions · open {fmtTime(settings.open_min)} – {fmtTime(settings.close_min)}
            </p>
            <h1 className="mt-3 font-display text-[34px] leading-[1.05] sm:text-5xl xl:text-[56px]">
              Your game. Your session. <span className="glow-text text-brand">Your zone.</span>
            </h1>
            <p className="mt-3 max-w-md text-sm text-mute sm:text-[15px]">Pick a game, choose a slot and confirm on WhatsApp. Booking takes under a minute.</p>
          </div>

          <ParticleCanvas
            shape={shape}
            fallbackSrc={shown?.shape && shown.shape !== 'logo' ? `/characters/${shown.shape}.webp` : null}
            className="mt-2 h-[40svh] min-h-[280px] lg:h-auto lg:min-h-[380px] lg:flex-1"
          />

          <div className="mt-2 flex items-center gap-4">
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-mute">{gameId ? 'Your pick' : 'Now showing'}</p>
              <p className="truncate font-semibold">
                {shown?.title || BRAND}
                {shown && <span className="ml-2 text-sm font-normal text-mute">from {fmtMoney(shown.price_1)}/hr</span>}
              </p>
            </div>
            <div className="no-scrollbar ml-auto flex gap-1.5 overflow-x-auto" role="group" aria-label="Choose a game">
              {list.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  title={g.title}
                  aria-label={g.title}
                  aria-pressed={shown?.id === g.id}
                  onClick={() => setGameId(g.id)}
                  className={`h-10 w-10 shrink-0 overflow-hidden rounded-lg border-2 transition ${shown?.id === g.id ? 'border-brand' : 'border-transparent opacity-60 hover:opacity-100'}`}
                  style={{ background: g.accent }}
                >
                  {g.image_url ? <img src={g.image_url} alt="" className="h-full w-full object-cover" /> : <span className="text-[10px] font-bold text-black">{g.title.replace(/[^A-Z0-9]/g, '').slice(0, 3)}</span>}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div id="book" className="min-w-0 scroll-mt-20">
          <BookingCard games={games} settings={settings} gameId={gameId} setGameId={setGameId} players={players} setPlayers={setPlayers} />
        </div>
      </div>
    </section>
  );
}
