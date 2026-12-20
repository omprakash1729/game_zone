// Turns cut-out character art (transparent PNG/WebP in /public/characters) into particle targets.
// Sampling is a jittered grid weighted by opacity and brightness, which gives an even,
// halftone-like dot portrait instead of random clumps.

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Particle shapes available on the site: key → image in /public/characters. 'logo' is drawn from text. */
export const SHAPE_FILES = {
  vice: '/characters/vice.webp',
  warrior: '/characters/warrior.webp',
  ball: '/characters/ball.webp',
  ninja: '/characters/ninja.webp',
  car: '/characters/car.webp',
  samurai: '/characters/samurai.webp',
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
  const s = maxDim / Math.max(img.width, img.height);
  const c = document.createElement('canvas');
  c.width = Math.round(img.width * s);
  c.height = Math.round(img.height * s);
  c.getContext('2d', { willReadFrequently: true }).drawImage(img, 0, 0, c.width, c.height);
  return c;
}

async function logoCanvas(text) {
  try { await document.fonts.load('400 120px "Russo One"'); } catch { /* fall back to system font */ }
  const c = document.createElement('canvas');
  c.width = 420; c.height = 260;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.fillStyle = '#ffc400';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const [a, b] = text.split(' ');
  ctx.font = '400 118px "Russo One", Impact, sans-serif';
  ctx.fillText(a, 210, 72);
  ctx.fillText(b || '', 210, 190);
  return c;
}

/**
 * Samples `count` particles. Returns { pos, col, w, h } — positions in world units where the
 * longer side of the image is 10 units; w/h are the shape's world-space bounds.
 */
export function sampleCanvas(canvas, count, seed = 1) {
  const rnd = rng(seed);
  const { width: cw, height: ch } = canvas;
  const data = canvas.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, cw, ch).data;
  const weight = new Float32Array(cw * ch);
  let total = 0;
  for (let p = 0; p < cw * ch; p++) {
    const i = p * 4;
    const a = data[i + 3] / 255;
    if (a < 0.08) continue;
    const l = (0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]) / 255;
    const w = Math.pow(a, 0.7) * (0.2 + 0.8 * Math.pow(l, 0.8));
    weight[p] = w;
    total += w;
  }
  const g = Math.max(0.6, Math.sqrt(total / count)); // grid step so that ~count cells get accepted
  const pts = [];
  for (let y = 0; y < ch; y += g) {
    for (let x = 0; x < cw; x += g) {
      const px = Math.min(cw - 1, Math.floor(x + rnd() * g));
      const py = Math.min(ch - 1, Math.floor(y + rnd() * g));
      const p = py * cw + px;
      if (weight[p] > 0 && rnd() < weight[p]) pts.push(p, px + rnd(), py + rnd());
    }
  }
  const n = pts.length / 3;
  const pos = new Float32Array(count * 3);
  const col = new Float32Array(count * 3);
  const s = 10 / Math.max(cw, ch);
  for (let k = 0; k < count; k++) {
    // more points than needed → random subset; fewer → reuse with a tiny offset
    const j = n ? (k < n ? (n > count ? Math.floor(rnd() * n) : k) : Math.floor(rnd() * n)) : 0;
    const p = n ? pts[j * 3] : 0;
    const x = n ? pts[j * 3 + 1] + (k >= n ? (rnd() - 0.5) * g : 0) : rnd() * cw;
    const y = n ? pts[j * 3 + 2] + (k >= n ? (rnd() - 0.5) * g : 0) : rnd() * ch;
    const i = p * 4;
    const l = (data[i] + data[i + 1] + data[i + 2]) / 765;
    pos[k * 3] = (x - cw / 2) * s;
    pos[k * 3 + 1] = -(y - ch / 2) * s;
    pos[k * 3 + 2] = (l - 0.5) * 0.9 + (rnd() - 0.5) * 0.2;
    col[k * 3] = Math.min(1, (data[i] / 255) * 1.08 + 0.03);
    col[k * 3 + 1] = Math.min(1, (data[i + 1] / 255) * 1.08 + 0.03);
    col[k * 3 + 2] = Math.min(1, (data[i + 2] / 255) * 1.08 + 0.03);
  }
  return { pos, col, w: cw * s, h: ch * s };
}

export async function loadShape(key, count, brand = 'GAME ZONE') {
  const canvas = key === 'logo' ? await logoCanvas(brand) : canvasFromImage(await loadImage(SHAPE_FILES[key]));
  return sampleCanvas(canvas, count, key.length * 97 + 13);
}

/** Loose drifting dots used before the first formation assembles. */
export function fieldShape(count, seed = 7) {
  const rnd = rng(seed);
  const pos = new Float32Array(count * 3);
  const col = new Float32Array(count * 3);
  for (let k = 0; k < count; k++) {
    pos[k * 3] = (rnd() - 0.5) * 26;
    pos[k * 3 + 1] = (rnd() - 0.5) * 18;
    pos[k * 3 + 2] = (rnd() - 0.5) * 6;
    const v = 0.25 + rnd() * 0.3;
    col[k * 3] = v; col[k * 3 + 1] = v; col[k * 3 + 2] = v * 1.05;
  }
  return { pos, col, w: 10, h: 10 };
}
