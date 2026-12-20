import { useEffect, useState } from 'react';
import { api, friendlyError } from '../lib/api.js';
import { hhmmToMin, minToHHMM } from '../lib/booking.js';

export default function SettingsAdmin({ settings, reload }) {
  const [s, setS] = useState(settings);
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => setS(settings), [settings]);

  async function save(e) {
    e.preventDefault();
    const open_min = hhmmToMin(s.open);
    const close_min = s.close === '00:00' ? 1440 : hhmmToMin(s.close);
    if (close_min <= open_min) return setMsg({ ok: false, t: 'Closing time must be after opening time (same day).' });
    const wa = String(s.whatsapp_number).replace(/\D/g, '');
    if (wa.length < 10) return setMsg({ ok: false, t: 'Enter the WhatsApp number with country code, e.g. 919345386055.' });
    setBusy(true);
    try {
      await api.updateSettings({
        open_min, close_min, slot_step_min: Number(s.slot_step_min), stations: Math.max(1, Number(s.stations) || 1),
        max_days_ahead: Math.max(1, Number(s.max_days_ahead) || 30), whatsapp_number: wa.length === 10 ? `91${wa}` : wa,
      });
      setMsg({ ok: true, t: 'Settings saved' });
      reload();
    } catch (err) {
      setMsg({ ok: false, t: friendlyError(err) });
    } finally {
      setBusy(false);
    }
  }

  const v = { ...s, open: s.open ?? minToHHMM(s.open_min), close: s.close ?? minToHHMM(s.close_min % 1440) };
  return (
    <form onSubmit={save} className="max-w-2xl">
      <h2 className="font-display text-4xl uppercase">Booking settings</h2>
      <p className="mt-1 text-sm text-mute">Controls which time slots customers can book.</p>
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <label><span className="hud mb-1.5 block text-mute">Opening time</span>
          <input type="time" className="field" value={v.open} onChange={(e) => setS({ ...s, open: e.target.value })} /></label>
        <label><span className="hud mb-1.5 block text-mute">Closing time</span>
          <input type="time" className="field" value={v.close} onChange={(e) => setS({ ...s, close: e.target.value })} /></label>
        <label><span className="hud mb-1.5 block text-mute">Slot interval</span>
          <select className="field" value={s.slot_step_min} onChange={(e) => setS({ ...s, slot_step_min: Number(e.target.value) })}>
            <option value={60}>Every hour</option>
            <option value={30}>Every 30 minutes</option>
          </select></label>
        <label><span className="hud mb-1.5 block text-mute">Stations (consoles running at once)</span>
          <input type="number" min={1} max={50} className="field" value={s.stations} onChange={(e) => setS({ ...s, stations: e.target.value })} /></label>
        <label><span className="hud mb-1.5 block text-mute">Bookable days ahead</span>
          <input type="number" min={1} max={365} className="field" value={s.max_days_ahead} onChange={(e) => setS({ ...s, max_days_ahead: e.target.value })} /></label>
        <label><span className="hud mb-1.5 block text-mute">WhatsApp number (with country code)</span>
          <input className="field" inputMode="numeric" value={s.whatsapp_number} onChange={(e) => setS({ ...s, whatsapp_number: e.target.value })} /></label>
      </div>
      <p className="mt-4 text-xs text-mute">
        Stations = how many sessions can run at the same time. With 1 station, a booked slot is blocked for everyone; with 3, a slot is only shown as booked once all 3 are taken.
      </p>
      <div className="mt-6 flex items-center gap-4">
        <button className="btn" disabled={busy}>{busy ? 'Saving…' : 'Save settings'}</button>
        {msg && <span className={`text-sm ${msg.ok ? 'text-neon' : 'text-blood'}`}>{msg.t}</span>}
      </div>
    </form>
  );
}
