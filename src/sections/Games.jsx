import { fmtMoney } from '../lib/booking.js';

export default function Games({ games, onBook }) {
  return (
    <section id="games" className="mx-auto max-w-[1320px] scroll-mt-16 px-5 py-16 lg:px-8 lg:py-24">
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="hud text-brand">Library</p>
          <h2 className="mt-2 font-display text-3xl sm:text-4xl">Games you can play</h2>
        </div>
        <p className="hidden max-w-xs text-right text-sm text-mute sm:block">All titles on PS5 with a big screen and pro controllers.</p>
      </div>

      {!games && <p className="mt-8 text-sm text-mute">Loading games…</p>}
      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {games?.map((g) => (
          <article key={g.id} className="group card overflow-hidden transition-colors hover:border-white/20">
            <div className="relative aspect-[16/9] overflow-hidden" style={{ background: `linear-gradient(135deg, ${g.accent}55, #111116 70%)` }}>
              {g.image_url ? (
                <img src={g.image_url} alt={g.title} loading="lazy" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]" />
              ) : (
                <span className="absolute inset-0 grid place-items-center px-6 text-center font-display text-2xl text-white/90">{g.title}</span>
              )}
              <span className="absolute left-3 top-3 rounded-full bg-black/60 px-2.5 py-1 text-[11px] font-semibold backdrop-blur">{g.genre}</span>
            </div>
            <div className="flex items-center justify-between gap-3 p-4">
              <div className="min-w-0">
                <h3 className="truncate font-semibold">{g.title}</h3>
                <p className="text-sm text-mute">
                  {g.price_1 === g.price_3 ? `${fmtMoney(g.price_1)}/hr any group` : `from ${fmtMoney(g.price_1)}/hr`}
                </p>
              </div>
              <button type="button" onClick={() => onBook(g.id)} className="btn !min-h-[40px] shrink-0 !px-4 !text-[13px]">Book</button>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
