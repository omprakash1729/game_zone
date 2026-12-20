import { useEffect, useState } from 'react';
import { api, friendlyError } from '../lib/api.js';
import { fmtMoney } from '../lib/booking.js';

const SHAPES = ['web', 'warrior', 'ball', 'ninja', 'assault', 'ghost', 'vice', 'controller'];
const int = (v) => Math.max(0, Math.round(Number(v) || 0));

export default function GamesAdmin({ games, reload }) {
  const [adding, setAdding] = useState(false);
  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-4xl uppercase">Games & pricing</h2>
          <p className="mt-1 max-w-xl text-sm text-mute">Prices are per hour for the whole group, by number of players. Turn a game off to hide it from the website and stop new bookings for it.</p>
        </div>
        <button type="button" onClick={() => setAdding(true)} className="btn !min-h-[44px] !text-[10px]">+ Add game</button>
      </div>
      <div className="mt-6 space-y-3">
        {adding && <GameRow isNew game={{ id: '', title: '', tagline: '', description: '', genre: '', price_1: 150, price_2: 200, price_3: 250, max_players: 3, active: true, sort_order: games.length + 1, accent: '#22f3ff', shape: 'controller', image_url: '' }} onSaved={() => { setAdding(false); reload(); }} onCancel={() => setAdding(false)} />}
        {games.map((g) => <GameRow key={g.id} game={g} onSaved={reload} />)}
      </div>
    </div>
  );
}

function GameRow({ game, isNew, onSaved, onCancel }) {
  const [g, setG] = useState(game);
  const [open, setOpen] = useState(!!isNew);
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => setG(game), [game]);
  const dirty = JSON.stringify(g) !== JSON.stringify(game);

  async function save(patch) {
    const next = { ...g, ...patch };
    if (!next.title.trim()) return setMsg({ ok: false, t: 'Title is required.' });
    if (isNew) next.id = next.id || next.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const row = {
      ...next,
      price_1: int(next.price_1), price_2: int(next.price_2), price_3: int(next.price_3),
      max_players: Math.min(3, Math.max(1, int(next.max_players))), sort_order: int(next.sort_order),
      image_url: next.image_url?.trim() || null,
    };
    delete row.updated_at;
    setBusy(true);
    try {
      await api.upsertGame(row);
      setMsg({ ok: true, t: 'Saved' });
      onSaved?.();
    } catch (e) {
      setMsg({ ok: false, t: friendlyError(e) });
    } finally {
      setBusy(false);
    }
  }

  const input = (k, props = {}) => (
    <input className="field !min-h-[44px]" value={g[k] ?? ''} onChange={(e) => setG({ ...g, [k]: e.target.value })} {...props} />
  );

  return (
    <div className={`border bg-coal ${g.active ? 'border-line' : 'border-line/50 opacity-70'}`}>
      <div className="flex flex-wrap items-center gap-4 p-4">
        <span className="h-10 w-1" style={{ background: g.accent }} />
        <button type="button" onClick={() => setOpen((v) => !v)} className="min-w-0 flex-1 text-left">
          <p className="truncate font-display text-2xl uppercase">{g.title || 'New game'}</p>
          <p className="text-sm text-mute">
            {g.price_1 === g.price_2 && g.price_2 === g.price_3
              ? `${fmtMoney(g.price_1)}/hr any group`
              : `${fmtMoney(g.price_1)} · ${fmtMoney(g.price_2)} · ${fmtMoney(g.price_3)} per hour (1·2·3 players)`}
          </p>
        </button>
        {!isNew && (
          <label className="flex cursor-pointer items-center gap-2">
            <span className="hud text-mute">{game.active ? 'Live' : 'Hidden'}</span>
            <input type="checkbox" className="h-5 w-5 accent-[#22f3ff]" checked={!!game.active} disabled={busy} onChange={(e) => save({ ...game, active: e.target.checked })} />
          </label>
        )}
        <button type="button" onClick={() => setOpen((v) => !v)} className="hud border border-line px-3 py-2 text-mute hover:text-bone">{open ? 'Close' : 'Edit'}</button>
      </div>
      {open && (
        <div className="grid gap-3 border-t border-line p-4 sm:grid-cols-2 lg:grid-cols-4">
          <label className="sm:col-span-2"><span className="hud mb-1 block text-mute">Title</span>{input('title')}</label>
          <label><span className="hud mb-1 block text-mute">Genre</span>{input('genre')}</label>
          <label><span className="hud mb-1 block text-mute">Order</span>{input('sort_order', { type: 'number', min: 0 })}</label>
          <label><span className="hud mb-1 block text-mute">1 player ₹/hr</span>{input('price_1', { type: 'number', min: 0, inputMode: 'numeric' })}</label>
          <label><span className="hud mb-1 block text-mute">2 players ₹/hr</span>{input('price_2', { type: 'number', min: 0, inputMode: 'numeric' })}</label>
          <label><span className="hud mb-1 block text-mute">3 players ₹/hr</span>{input('price_3', { type: 'number', min: 0, inputMode: 'numeric' })}</label>
          <label><span className="hud mb-1 block text-mute">Max players</span>
            <select className="field !min-h-[44px]" value={g.max_players} onChange={(e) => setG({ ...g, max_players: Number(e.target.value) })}>
              {[1, 2, 3].map((n) => <option key={n} value={n}>{n}</option>)}
            </select></label>
          <label className="sm:col-span-2"><span className="hud mb-1 block text-mute">Tagline</span>{input('tagline')}</label>
          <label><span className="hud mb-1 block text-mute">Accent colour</span>
            <input type="color" className="h-[44px] w-full cursor-pointer border border-line bg-transparent" value={g.accent || '#ff1f3d'} onChange={(e) => setG({ ...g, accent: e.target.value })} /></label>
          <label><span className="hud mb-1 block text-mute">Particle character</span>
            <select className="field !min-h-[44px]" value={g.shape || 'controller'} onChange={(e) => setG({ ...g, shape: e.target.value })}>
              {SHAPES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select></label>
          <label className="sm:col-span-2 lg:col-span-4"><span className="hud mb-1 block text-mute">Description</span>
            <textarea className="field min-h-[80px] py-2" value={g.description || ''} onChange={(e) => setG({ ...g, description: e.target.value })} /></label>
          <label className="sm:col-span-2 lg:col-span-4"><span className="hud mb-1 block text-mute">Artwork image URL (optional, e.g. /games/gta-vi.jpg)</span>{input('image_url', { placeholder: 'https://… or /games/file.jpg' })}</label>
          <div className="flex flex-wrap items-center gap-3 sm:col-span-2 lg:col-span-4">
            <button type="button" disabled={busy || (!dirty && !isNew)} onClick={() => save()} className="btn !min-h-[44px] !text-[10px]">{busy ? 'Saving…' : isNew ? 'Create game' : 'Save changes'}</button>
            {isNew && <button type="button" onClick={onCancel} className="hud text-mute hover:text-bone">Cancel</button>}
            {msg && <span className={`text-sm ${msg.ok ? 'text-neon' : 'text-blood'}`}>{msg.t}</span>}
          </div>
        </div>
      )}
    </div>
  );
}
