import { useEffect, useRef, useState } from 'react';
import { ParticleEngine, pickParticleCount } from './engine.js';
import { SHAPE_KEYS } from './shapes.js';
import { BRAND } from '../components/Chrome.jsx';

/**
 * Dotted character formation for the hero. Morphs whenever `shape` changes.
 * Falls back to the plain cut-out image when WebGL is unavailable.
 */
export default function ParticleCanvas({ shape, fallbackSrc, className = '' }) {
  const host = useRef(null);
  const engine = useRef(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let e;
    try {
      e = new ParticleEngine(host.current, {
        count: pickParticleCount(),
        reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
        brand: BRAND,
      });
    } catch (err) {
      console.warn('WebGL unavailable — showing static artwork', err);
      setFailed(true);
      return undefined;
    }
    engine.current = e;
    if (new URLSearchParams(window.location.search).has('debug')) window.__gzEngine = e;
    return () => {
      e.dispose();
      engine.current = null;
    };
  }, []);

  useEffect(() => {
    const e = engine.current;
    if (!e || !shape) return;
    e.setShape(shape);
    const t = setTimeout(() => e.preload(SHAPE_KEYS), 1500);
    return () => clearTimeout(t);
  }, [shape]);

  return (
    <div ref={host} aria-hidden="true" className={`relative ${className}`}>
      {failed && fallbackSrc && <img src={fallbackSrc} alt="" className="absolute inset-0 m-auto max-h-full max-w-full object-contain opacity-80" />}
    </div>
  );
}
