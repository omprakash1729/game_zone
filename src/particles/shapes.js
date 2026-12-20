// Turns cut-out character art (transparent PNG/WebP in /public/characters) into particle targets.
// Sampling is a jittered grid weighted by opacity and brightness, which gives an even,
// halftone-like dot portrait instead of random clumps.

import { rng, sampleData } from './sampler.js';

/** Particle shapes available on the site: key → image in /public/characters. 'logo' is drawn from text. */
export const SHAPE_FILES = {
  vice: '/characters/vice.webp',
  warrior: '/characters/warrior.webp',
  ball: '/characters/ball.webp',
  ninja: '/characters/ninja.webp',
  car: '/characters/car.webp',
  samurai: '/characters/samurai.webp',
  spidey: '/characters/spidey.webp',
};
export const SHAPE_KEYS = [...Object.keys(SHAPE_FILES), 'logo'];

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Could not load ${src}`));
    img.src = src;
  });
}

function canvasFromImage(img, maxDim = 420) {
  const s = Math.min(1, maxDim / Math.max(img.width, img.height));
  const c = document.createElement('canvas');
  c.width = Math.round(img.width * s);
  c.height = Math.round(img.height * s);
  c.getContext('2d', { willReadFrequently: true }).drawImage(img, 0, 0, c.width, c.height);
  return c;
}

/** Text formations: key → lines and colour. 'logo' uses the shop name. */
const TEXT_SHAPES = {
  logo: (brand) => ({ lines: brand.split(' '), color: '#ffc400' }),
};

async function textCanvas(lines, color) {
  try { await document.fonts.load('400 120px "Russo One"'); } catch { /* fall back to system font */ }
  const c = document.createElement('canvas');
  c.width = 480; c.height = 300;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const longest = Math.max(...lines.map((l) => l.length));
  const size = Math.min(120, Math.floor(860 / Math.max(4, longest)));
  ctx.font = `400 ${size}px "Russo One", Impact, sans-serif`;
  const gap = size * 1.05;
  const top = 150 - ((lines.length - 1) * gap) / 2;
  lines.forEach((l, i) => ctx.fillText(l, 240, top + i * gap, 460));
  return c;
}

let worker = null;
let jobId = 0;
const pending = new Map();
function getWorker() {
  if (worker !== null) return worker;
  try {
    worker = new Worker(new URL('./sampler.worker.js', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data }) => { pending.get(data.id)?.resolve(data.shape); pending.delete(data.id); };
    worker.onerror = () => {
      // fall back to main-thread sampling from now on; in-flight jobs are retried by the caller
      worker = false;
      pending.forEach((p) => p.reject(new Error('sampler worker failed')));
      pending.clear();
    };
  } catch { worker = false; }
  return worker;
}

/** Samples a canvas into dots, off the main thread when workers are available. */
async function sampleCanvas(canvas, count, seed) {
  const { width: cw, height: ch } = canvas;
  const data = canvas.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, cw, ch).data;
  const w = getWorker();
  if (!w) return sampleData(data, cw, ch, count, seed);
  const id = ++jobId;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    w.postMessage({ id, data, cw, ch, count, seed }, [data.buffer]);
  });
}

/** `maxDim` is the sampling resolution: more dots need more source pixels to stay sharp. */
export async function loadShape(key, count, brand = 'GAME ZONE', maxDim = 720) {
  const text = TEXT_SHAPES[key]?.(brand);
  const canvas = text ? await textCanvas(text.lines, text.color) : canvasFromImage(await loadImage(SHAPE_FILES[key]), maxDim);
  return sampleCanvas(canvas, count, key.length * 97 + 13);
}

/** Loose dust that fills a w×h world-unit area, used between formations. */
export function fieldShape(count, w = 26, h = 18, seed = 7) {
  const rnd = rng(seed);
  const pos = new Float32Array(count * 3);
  const col = new Float32Array(count * 3);
  // most of the dust is dim so it never competes with the text on top
  for (let k = 0; k < count; k++) {
    pos[k * 3] = (rnd() - 0.5) * w;
    pos[k * 3 + 1] = (rnd() - 0.5) * h;
    pos[k * 3 + 2] = (rnd() - 0.5) * 4;
    const v = rnd() < 0.25 ? 0.35 + rnd() * 0.3 : 0.12 + rnd() * 0.1;
    col[k * 3] = v * 1.05; col[k * 3 + 1] = v * 0.95; col[k * 3 + 2] = v * 0.85;
  }
  return { pos, col, w, h };
}
