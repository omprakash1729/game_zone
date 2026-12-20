import { useCallback, useEffect, useState } from 'react';
import { api, DEMO_MODE, friendlyError, supabase } from '../lib/api.js';
import { DEFAULT_SETTINGS } from '../lib/booking.js';
import { Logo } from '../components/Chrome.jsx';
import Bookings from './Bookings.jsx';
import GamesAdmin from './GamesAdmin.jsx';
import SettingsAdmin from './SettingsAdmin.jsx';

export default function Admin() {
  const [user, setUser] = useState(undefined); // undefined = checking, null = signed out

  useEffect(() => {
    document.title = 'Admin · GAME ZONE';
    const meta = document.createElement('meta');
    meta.name = 'robots';
    meta.content = 'noindex,nofollow';
    document.head.appendChild(meta);
    api.getAdmin().then(setUser).catch(() => setUser(null));
    const sub = supabase?.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') setUser(null);
    });
    return () => {
      meta.remove();
      sub?.data.subscription.unsubscribe();
    };
  }, []);

  if (user === undefined)
    return (
      <div className="grid min-h-svh place-items-center bg-ink">
        <span className="hud text-mute">Checking access<span className="blink">_</span></span>
      </div>
    );
  if (!user) return <Login onSignedIn={setUser} />;
  return <Dashboard user={user} onSignOut={async () => { await api.signOut(); setUser(null); }} />;
}

function Login({ onSignedIn }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      onSignedIn(await api.signIn(email.trim(), password.trim())); // stray spaces from copy-paste
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="scan grid min-h-svh place-items-center bg-ink px-5">
      <form onSubmit={submit} className="hud-frame w-full max-w-sm bg-coal p-8">
        <Logo className="text-3xl" />
        <p className="hud mt-2 text-mute">Control room · staff only</p>
        <label className="mt-8 block">
          <span className="hud mb-2 block text-mute">Username</span>
          <input className="field" type="text" autoComplete="username" autoCapitalize="off" spellCheck={false} required={!DEMO_MODE} value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label className="mt-4 block">
          <span className="hud mb-2 block text-mute">Password</span>
          <input className="field" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        {error && <p role="alert" className="mt-4 text-sm text-blood">{error}</p>}
        <button className="btn mt-6 w-full" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
        {DEMO_MODE && (
          <p className="mt-5 border-l-2 border-acid pl-3 text-xs text-mute">
            Demo mode: any username works, password is set by <code className="text-bone">VITE_DEMO_ADMIN_PASSWORD</code> (default <code className="text-bone">gamezone</code>). Connect Supabase for real accounts.
          </p>
        )}
      </form>
    </div>
  );
}

const TABS = [
  ['bookings', 'Bookings'],
  ['games', 'Games & pricing'],
  ['settings', 'Settings'],
];

function Dashboard({ user, onSignOut }) {
  const [tab, setTab] = useState('bookings');
  const [bookings, setBookings] = useState(null);
  const [games, setGames] = useState([]);
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [error, setError] = useState(null);

  const loadBookings = useCallback(async () => {
    try {
      setBookings(await api.listBookings());
      setError(null);
    } catch (e) {
      setError(friendlyError(e));
    }
  }, []);
  const loadMeta = useCallback(async () => {
    try {
      const [g, s] = await Promise.all([api.listGames({ includeInactive: true }), api.getSettings()]);
      setGames(g);
      setSettings({ ...DEFAULT_SETTINGS, ...s });
    } catch (e) {
      setError(friendlyError(e));
    }
  }, []);

  useEffect(() => {
    loadBookings();
    loadMeta();
    const unsub = api.subscribe(() => loadBookings());
    const t = setInterval(() => !document.hidden && loadBookings(), 60000);
    return () => { unsub?.(); clearInterval(t); };
  }, [loadBookings, loadMeta]);

  return (
    <div className="min-h-svh bg-ink text-bone">
      <header className="sticky top-0 z-30 border-b border-line bg-ink/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1500px] items-center justify-between gap-4 px-4 py-3 md:px-8">
          <div className="flex items-center gap-3">
            <Logo />
            <span className="hud hidden text-mute sm:inline">// Control</span>
            {DEMO_MODE && <span className="hud border border-acid/50 px-2 py-1 text-acid">Demo</span>}
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden text-xs text-mute md:inline">{user.user_metadata?.username || user.email}</span>
            <a href="/" className="hud hidden text-mute hover:text-bone sm:inline">View site</a>
            <button type="button" onClick={onSignOut} className="hud border border-line px-3 py-2 hover:border-blood hover:text-blood">Sign out</button>
          </div>
        </div>
        <nav className="no-scrollbar mx-auto flex max-w-[1500px] gap-1 overflow-x-auto px-4 md:px-8">
          {TABS.map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => setTab(k)}
              className={`hud whitespace-nowrap border-b-2 px-3 py-3 ${tab === k ? 'border-blood text-bone' : 'border-transparent text-mute hover:text-bone'}`}
            >
              {label}
            </button>
          ))}
        </nav>
      </header>
      {error && <p role="alert" className="mx-auto mt-4 max-w-[1500px] px-4 text-sm text-blood md:px-8">{error}</p>}
      <main className="mx-auto max-w-[1500px] px-4 py-6 md:px-8">
        {tab === 'bookings' && <Bookings bookings={bookings} games={games} settings={settings} reload={loadBookings} setBookings={setBookings} />}
        {tab === 'games' && <GamesAdmin games={games} reload={loadMeta} />}
        {tab === 'settings' && <SettingsAdmin settings={settings} reload={loadMeta} />}
      </main>
    </div>
  );
}
