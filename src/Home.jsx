import { useCallback, useEffect, useState } from 'react';
import { api, DEMO_MODE, friendlyError } from './lib/api.js';
import { clampPlayers, DEFAULT_SETTINGS } from './lib/booking.js';
import { DemoBadge, EnvBadge, Footer, Nav } from './components/Chrome.jsx';
import { ParticleStage } from './particles/Stage.jsx';
import Hero from './sections/Hero.jsx';
import Pricing from './sections/Pricing.jsx';
import Showcase from './sections/Showcase.jsx';
import FinalCta from './sections/FinalCta.jsx';
import FloatingBook from './sections/FloatingBook.jsx';

export default function Home() {
  const [games, setGames] = useState(null);
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [error, setError] = useState(null);
  const [gameId, setGameId] = useState('');
  const [players, setPlayers] = useState(1);
  const [focusKey, setFocusKey] = useState(0);

  useEffect(() => {
    let alive = true;
    Promise.all([api.listGames(), api.getSettings()])
      .then(([g, s]) => {
        if (!alive) return;
        setGames(g);
        setSettings({ ...DEFAULT_SETTINGS, ...s });
      })
      .catch((e) => alive && setError(friendlyError(e)));
    return () => { alive = false; };
  }, []);

  // every "Book" button on the page pre-fills the booking card and brings it into view
  const onBook = useCallback(
    (id, p) => {
      if (id) setGameId(id);
      if (p) {
        const g = games?.find((x) => x.id === (id || gameId));
        setPlayers(g ? clampPlayers(g, p) : p);
      }
      setFocusKey((k) => k + 1);
      document.getElementById('book')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    },
    [games, gameId],
  );

  return (
    <ParticleStage>
      <Nav settings={settings} />
      {error && <div role="alert" className="fixed inset-x-0 top-16 z-50 bg-blood px-4 py-2 text-center text-sm font-semibold">Couldn't load games: {error}</div>}
      <main className="relative z-10">
        <Hero games={games} settings={settings} gameId={gameId} setGameId={setGameId} players={players} setPlayers={setPlayers} focusKey={focusKey} />
        <Pricing games={games} onBook={onBook} />
        <Showcase games={games} onBook={onBook} />
        <FinalCta settings={settings} onBook={onBook} />
      </main>
      <div className="relative z-10"><Footer settings={settings} /></div>
      <FloatingBook onBook={onBook} />
      {DEMO_MODE && <DemoBadge />}
      <EnvBadge />
    </ParticleStage>
  );
}
