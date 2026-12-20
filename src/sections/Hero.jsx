import { useEffect, useState } from 'react';
import { DotAnchor } from '../particles/Stage.jsx';
import BookingCard from './BookingCard.jsx';
import { fmtMoney, fmtTime, isFlatRate } from '../lib/booking.js';

export const priceLabel = (g) => (isFlatRate(g) ? `${fmtMoney(g.price_1)}/hr · any group` : `from ${fmtMoney(g.price_1)}/hr`);

export default function Hero({ games, settings, gameId, setGameId, players, setPlayers, focusKey }) {
  const list = games || [];
  const [auto, setAuto] = useState(-1); // -1 = brand logo, then cycles through the games

  // idle showcase: logo first, then each game, until the visitor picks one
  useEffect(() => {
    if (gameId || !list.length || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const t = setTimeout(() => setAuto((i) => (i + 1) % list.length), auto === -1 ? 3500 : 6500);
    return () => clearTimeout(t);
  }, [auto, gameId, list.length]);

  const shown = gameId ? list.find((g) => g.id === gameId) : auto >= 0 ? list[auto % list.length] : null;
  const accent = shown?.accent || '#ffc400';

  return (
    <section id="top" className="relative pt-20">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute inset-0 transition-[background] duration-1000" style={{ background: `radial-gradient(50% 55% at 28% 55%, ${accent}1c, transparent 70%)` }} />
        {/* colour behind the glass booking card, so the frosted panel has something to blur */}
        <div className="absolute inset-0 transition-[background] duration-1000" style={{ background: `radial-gradient(28% 40% at 82% 40%, ${accent}26, transparent 70%), radial-gradient(22% 30% at 92% 85%, #ffc40014, transparent 70%)` }} />
      </div>
      <div className="relative mx-auto grid max-w-[1320px] grid-cols-[minmax(0,1fr)] gap-6 px-5 pb-12 pt-6 lg:min-h-[calc(100svh-4rem)] lg:grid-cols-[minmax(0,1fr)_440px] lg:items-start lg:gap-12 lg:px-8 lg:py-8 [@media(min-height:860px)]:lg:items-center">
        <div className="flex min-w-0 flex-col">
          <p className="flex items-center gap-2 text-xs font-medium text-mute">
            <span className="live-dot" /> PS5 gaming lounge · open daily {fmtTime(settings.open_min)} – {fmtTime(settings.close_min)}
          </p>
          <h1 className="mt-3 font-display text-[34px] leading-[1.05] sm:text-5xl xl:text-[56px]">
            Your game. Your session. <span className="glow-text text-brand">Your zone.</span>
          </h1>
          <p className="mt-3 max-w-md text-sm text-mute sm:text-[15px]">Pick a game, choose a time and confirm on WhatsApp. That's it.</p>

          <DotAnchor shape={shown?.shape || 'logo'} accent={shown?.accent || '#ffc400'} className="mt-4 h-[34svh] min-h-[230px] lg:h-[clamp(240px,calc(100svh-23rem),540px)]" />

          <p className="mt-3 text-sm" aria-live="polite">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-mute">{gameId ? 'Your pick' : 'Now showing'}</span>
            <span className="ml-3 font-semibold">{shown?.title || 'Seven games, one lounge'}</span>
            {shown && <span className="ml-2 text-mute">{priceLabel(shown)}</span>}
          </p>
        </div>

        <div id="book" className="min-w-0 scroll-mt-20">
          <BookingCard games={games} settings={settings} gameId={gameId} setGameId={setGameId} players={players} setPlayers={setPlayers} focusKey={focusKey} />
        </div>
      </div>
    </section>
  );
}
