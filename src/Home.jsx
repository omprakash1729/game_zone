import { useCallback, useEffect, useState } from 'react';
import { ParticleProvider } from './particles/ParticleStage.jsx';
import { api, DEMO_MODE, friendlyError } from './lib/api.js';
import { DEFAULT_SETTINGS } from './lib/booking.js';
import { Cursor, DemoBadge, Footer, MobileBookBar, Nav } from './components/Chrome.jsx';
import Hero from './sections/Hero.jsx';
import Games from './sections/Games.jsx';
import Pricing from './sections/Pricing.jsx';
import Booking from './sections/Booking.jsx';

export default function Home() {
  const [games, setGames] = useState(null);
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [error, setError] = useState(null);
  const [prefill, setPrefill] = useState(null);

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

  const onBook = useCallback((patch) => {
    setPrefill({ ...patch, t: Date.now() });
    document.getElementById('book')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  return (
    <ParticleProvider>
      <div className="grain relative">
        <Cursor />
        <Nav />
        {error && (
          <div role="alert" className="fixed inset-x-0 top-16 z-50 bg-blood px-4 py-2 text-center text-sm font-semibold md:top-20">
            Couldn't load games: {error}
          </div>
        )}
        <main>
          <Hero settings={settings} />
          <Games games={games} onBook={onBook} />
          <Pricing games={games} onBook={onBook} />
          <Booking games={games} settings={settings} prefill={prefill} />
        </main>
        <Footer settings={settings} />
        <MobileBookBar />
        {DEMO_MODE && <DemoBadge />}
      </div>
    </ParticleProvider>
  );
}
