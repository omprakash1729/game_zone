import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { SHAPE_FILES, SHAPE_KEYS } from './shapes.js';
import { BRAND } from '../components/Chrome.jsx';

const StageContext = createContext(null);

/**
 * One fixed, full-screen dot layer behind the page. Sections place <DotAnchor> boxes; the anchor
 * nearest the middle of the screen gets the formation, so the dots fly from section to section
 * as you scroll. With no anchor near the middle the dots drift as dust.
 */
export function ParticleStage({ children }) {
  const host = useRef(null);
  const engine = useRef(null);
  const anchors = useRef(new Map()); // element → { key, accent }
  const active = useRef({ el: undefined, key: undefined });
  const frame = useRef(0);
  const [failed, setFailed] = useState(false);

  const evaluate = useCallback(() => {
    frame.current = 0;
    const e = engine.current;
    if (!e) return;
    const vh = window.innerHeight;
    let best = null;
    let bestDist = Infinity;
    for (const [el, { key, accent }] of anchors.current) {
      if (!key) continue;
      const r = el.getBoundingClientRect();
      if (!r.height || r.bottom < vh * 0.28 || r.top > vh * 0.72) continue;
      const dist = Math.abs(r.top + r.height / 2 - vh / 2);
      if (dist < bestDist) { bestDist = dist; best = [el, key, accent]; }
    }
    const [el, key, accent] = best || [null, 'field', null];
    e.setTint(accent); // background dust glows in the active game's colour
    if (el === active.current.el && key === active.current.key) return;
    active.current = { el, key };
    e.setTarget(key, el);
  }, []);

  const request = useCallback(() => {
    if (!frame.current) frame.current = requestAnimationFrame(evaluate);
  }, [evaluate]);

  useEffect(() => {
    let e;
    let cancelled = false;
    let idle = 0;
    // three.js loads as its own chunk after the page is usable, so booking never waits for it
    import('./engine.js').then(({ ParticleEngine, pickParticleCount }) => {
      if (cancelled) return;
      try {
        e = new ParticleEngine(host.current, {
          count: pickParticleCount(),
          reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
          brand: BRAND,
        });
      } catch (err) {
        console.warn('WebGL unavailable — showing static artwork', err);
        setFailed(true);
        return;
      }
      engine.current = e;
      if (new URLSearchParams(window.location.search).has('debug')) window.__gzEngine = e;
      window.addEventListener('scroll', request, { passive: true });
      window.addEventListener('resize', request);
      request();
      // remaining formations are prepared when the browser is idle
      const later = window.requestIdleCallback || ((fn) => setTimeout(fn, 1500));
      idle = later(() => e.preload(SHAPE_KEYS), { timeout: 4000 });
    }).catch(() => setFailed(true));
    return () => {
      cancelled = true;
      (window.cancelIdleCallback || clearTimeout)(idle);
      if (!e) return;
      cancelAnimationFrame(frame.current);
      frame.current = 0;
      window.removeEventListener('scroll', request);
      window.removeEventListener('resize', request);
      e.dispose();
      engine.current = null;
      active.current = { el: undefined, key: undefined };
    };
  }, [request]);

  const ctx = useMemo(
    () => ({
      failed,
      register(el, key, accent) {
        anchors.current.set(el, { key, accent });
        // the same anchor changing shape (hero showcase) must re-trigger even if it stays active
        if (active.current.el === el) active.current.key = undefined;
        request();
        return () => {
          anchors.current.delete(el);
          request();
        };
      },
    }),
    [failed, request],
  );

  return (
    <StageContext.Provider value={ctx}>
      <div ref={host} aria-hidden="true" className="pointer-events-none fixed inset-0 z-0" />
      {children}
    </StageContext.Provider>
  );
}

/** A box where a section's character forms. Shows the plain cut-out when WebGL is unavailable. */
export function DotAnchor({ shape, accent = null, className = '' }) {
  const ref = useRef(null);
  const ctx = useContext(StageContext);
  useEffect(() => ctx?.register(ref.current, shape, accent), [ctx, shape, accent]);
  return (
    <div ref={ref} aria-hidden="true" className={`relative ${className}`}>
      {ctx?.failed && SHAPE_FILES[shape] && (
        <img src={SHAPE_FILES[shape]} alt="" className="absolute inset-0 m-auto max-h-full max-w-full object-contain opacity-90" />
      )}
    </div>
  );
}
