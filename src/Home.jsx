import { useCallback, useEffect, useState } from 'react';
import { api, DEMO_MODE, friendlyError } from './lib/api.js';
import { clampPlayers, DEFAULT_SETTINGS } from './lib/booking.js';
import { DemoBadge, Footer, Nav } from './components/Chrome.jsx';
import Hero from './sections/Hero.jsx';
import Games from './sections/Games.jsx';
import Pricing from './sections/Pricing.jsx';

export default function Home() {
  const [games, setGames] = useState(null);
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [error, setError] = useState(null);
  const [gameId, setGameId] = useState('');
  const [players, setPlayers] = useState(1);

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

  // "Book" buttons below the hero pre-fill the booking card and scroll back to it
  const onBook = useCallback(
    (id, p) => {
      if (id) setGameId(id);
      if (p) {
        const g = games?.find((x) => x.id === (id || gameId));
        setPlayers(g ? clampPlayers(g, p) : p);
      }
      document.getElementById('book')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    },
    [games, gameId],
  );

  return (
    <>
      <Nav settings={settings} />
      {error && <div role="alert" className="fixed inset-x-0 top-16 z-50 bg-blood px-4 py-2 text-center text-sm font-semibold">Couldn't load games: {error}</div>}
      <main>
        <Hero games={games} settings={settings} gameId={gameId} setGameId={setGameId} players={players} setPlayers={setPlayers} />
        <Games games={games} onBook={onBook} />
        <Pricing games={games} onBook={onBook} />
      </main>
      <Footer settings={settings} />
      {DEMO_MODE && <DemoBadge />}
    </>
  );
}
