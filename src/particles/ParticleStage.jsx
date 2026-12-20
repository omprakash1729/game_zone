import { createContext, useCallback, useContext, useEffect, useMemo, useRef } from 'react';
import { buildShapes, Fallback2D, ParticleEngine, pickParticleCount } from './engine.js';

const StageCtx = createContext(null);

/**
 * Fixed full-screen particle layer. Sections register a stage with `useStage({ shape, side })`;
 * whichever section crosses the middle of the viewport decides the character on screen.
 */
export function ParticleProvider({ children }) {
  const hostRef = useRef(null);
  const hudRef = useRef(null);
  const lineRef = useRef(null);
  const markerRefs = useRef([]);
  const engineRef = useRef(null);
  const stages = useRef(new Map());
  const latest = useRef({ shape: 'web', side: 1, opacity: 1 });

  useEffect(() => {
    let disposed = false;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const count = pickParticleCount();
    // let the page paint first, then build the formations
    const start = () =>
      buildShapes(count).then((shapes) => {
        if (disposed) return;
        let engine;
        try {
          engine = new ParticleEngine(hostRef.current, shapes, count, {
            reducedMotion: reduced,
            hud: { root: hudRef.current, line: lineRef.current, markers: markerRefs.current },
          });
        } catch (err) {
          console.warn('WebGL unavailable, using static particle fallback', err);
          engine = new Fallback2D(hostRef.current, shapes);
        }
        engineRef.current = engine;
        if (new URLSearchParams(window.location.search).has('debug')) window.__gzEngine = engine;
        engine.setStage(latest.current);
      });
    const id = 'requestIdleCallback' in window ? requestIdleCallback(start, { timeout: 600 }) : setTimeout(start, 60);
    return () => {
      disposed = true;
      if ('cancelIdleCallback' in window) cancelIdleCallback(id); else clearTimeout(id);
      engineRef.current?.dispose();
      engineRef.current = null;
    };
  }, []);

  const observer = useMemo(
    () =>
      new IntersectionObserver(
        (entries) => {
          for (const e of entries) {
            if (!e.isIntersecting) continue;
            const cfg = stages.current.get(e.target);
            if (!cfg) continue;
            latest.current = cfg;
            engineRef.current?.setStage(cfg);
          }
        },
        { rootMargin: '-48% 0px -48% 0px' },
      ),
    [],
  );
  useEffect(() => () => observer.disconnect(), [observer]);

  const register = useCallback(
    (el, cfg) => {
      stages.current.set(el, cfg);
      observer.observe(el);
      return () => {
        observer.unobserve(el);
        stages.current.delete(el);
      };
    },
    [observer],
  );

  return (
    <StageCtx.Provider value={register}>
      <div ref={hostRef} aria-hidden="true" className="particle-host pointer-events-none fixed inset-0 z-0" />
      <div ref={hudRef} aria-hidden="true" className="pointer-events-none fixed inset-0 z-[1] opacity-0 transition-opacity duration-700">
        <svg className="absolute inset-0 h-full w-full">
          <polyline ref={lineRef} fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="0.75" />
        </svg>
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} ref={(el) => (markerRefs.current[i] = el)} className="hud-marker">
            <span className="hud-box" />
            <span className="hud-num">+0.00 +0.00 +0.00</span>
          </div>
        ))}
      </div>
      <div aria-hidden="true" className="vignette pointer-events-none fixed inset-0 z-[2]" />
      {children}
    </StageCtx.Provider>
  );
}

/** Returns a ref callback that makes the element drive the particle formation while centred on screen. */
export function useStage(cfg) {
  const register = useContext(StageCtx);
  const cleanup = useRef(null);
  const key = JSON.stringify(cfg);
  return useCallback(
    (el) => {
      cleanup.current?.();
      cleanup.current = null;
      if (el && register) cleanup.current = register(el, JSON.parse(key));
    },
    [register, key],
  );
}
