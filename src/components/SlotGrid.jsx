import { fmtTime } from '../lib/booking.js';

const REASON = { booked: 'Booked', past: 'Passed', closing: 'Too late' };

export default function SlotGrid({ slots, value, onChange, loading, invalid, labelledBy }) {
  const any = slots.some((s) => s.available);
  return (
    <div>
      <div role="radiogroup" aria-labelledby={labelledBy} aria-invalid={invalid || undefined} className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-5">
        {slots.map((s) => {
          const on = value === s.start;
          return (
            <button
              key={s.start}
              type="button"
              role="radio"
              aria-checked={on}
              disabled={!s.available}
              onClick={() => onChange(s.start)}
              className="opt flex h-[62px] flex-col items-center justify-center px-1"
              title={s.available ? `${fmtTime(s.start)} – ${fmtTime(s.end)}` : REASON[s.reason]}
            >
              <span className={`text-[15px] font-bold ${!s.available && s.reason === 'booked' ? 'line-through decoration-blood' : ''}`}>
                {fmtTime(s.start)}
              </span>
              <span className={`hud mt-1 !text-[8px] !tracking-[0.18em] ${s.available ? 'text-mute' : s.reason === 'booked' ? 'text-blood' : 'text-mute/70'}`}>
                {s.available ? `to ${fmtTime(s.end)}` : REASON[s.reason]}
              </span>
            </button>
          );
        })}
      </div>
      {!loading && slots.length > 0 && !any && (
        <p className="mt-3 text-sm text-blood">No free slots for this date and duration. Try a shorter session or another day.</p>
      )}
    </div>
  );
}
