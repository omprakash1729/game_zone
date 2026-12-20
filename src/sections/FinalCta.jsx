import { DotAnchor } from '../particles/Stage.jsx';
import { WaIcon } from '../components/Chrome.jsx';
import { fmtTime } from '../lib/booking.js';

export default function FinalCta({ settings, onBook }) {
  const wa = String(settings.whatsapp_number || '').replace(/\D/g, '');
  return (
    <section id="play" className="mx-auto max-w-[1320px] px-5 pb-24 pt-10 text-center lg:px-8">
      <DotAnchor shape="logo" className="mx-auto h-[30svh] min-h-[200px] max-w-[640px]" />
      <h2 className="mt-6 font-display text-3xl sm:text-4xl">Your controller is waiting</h2>
      <p className="mx-auto mt-3 max-w-sm text-sm text-mute">Open daily {fmtTime(settings.open_min)} – {fmtTime(settings.close_min)}. Book online in under a minute, or message us.</p>
      <div className="mt-6 flex flex-col justify-center gap-2 sm:flex-row">
        <button type="button" onClick={() => onBook()} className="btn sm:min-w-[180px]">Book a slot</button>
        <a href={`https://wa.me/${wa}`} target="_blank" rel="noreferrer" className="btn btn-ghost sm:min-w-[180px]"><WaIcon /> Chat on WhatsApp</a>
      </div>
    </section>
  );
}
