import { fmtTime } from '../lib/booking.js';

const REASON = { booked: 'Booked', past: 'Passed', closing: 'Too late' };

export default function SlotGrid({ slots, value, onChange, loading, invalid, labelledBy, cols = 'grid-cols-4' }) {
  const any = slots.some((s) => s.available);
  return (
    <div>
      <div role="radiogroup" aria-labelledby={labelledBy} aria-invalid={invalid || undefined} className={`grid gap-1.5 ${cols}`}>
        {slots.map((s) => (
          <button
            key={s.start}
            type="button"
            role="radio"
            aria-checked={value === s.start}
            disabled={!s.available}
            onClick={() => onChange(s.start)}
            className="opt flex h-11 flex-col items-center justify-center px-1 leading-tight"
            title={s.available ? `${fmtTime(s.start)} – ${fmtTime(s.end)}` : REASON[s.reason]}
          >
            <span className={`text-[13px] font-semibold ${s.reason === 'booked' ? 'line-through decoration-blood/80' : ''}`}>{fmtTime(s.start).replace(':00', '')}</span>
            {!s.available && <span className={`text-[9px] font-semibold uppercase ${s.reason === 'booked' ? 'text-blood' : 'text-mute'}`}>{REASON[s.reason]}</span>}
          </button>
        ))}
      </div>
      {!loading && slots.length > 0 && !any && (
        <p className="mt-2 text-xs text-blood">No free slots for this date and duration. Try a shorter session or another day.</p>
      )}
    </div>
  );
}
