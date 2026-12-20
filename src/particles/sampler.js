// Pure dot sampling, shared by the main thread and the sampling worker. Cost is O(pixels + dots).

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Samples `count` particles. Returns { pos, col, w, h } — positions in world units where the
 * longer side of the image is 10 units; w/h are the shape's world-space bounds.
 */
export function sampleData(data, cw, ch, count, seed = 1) {
  const rnd = rng(seed);
  // Dark artwork (e.g. a samurai in black armour) would get very few dots, so brightness is
  // measured relative to the image itself: its bright end maps to 1.
  const lum = new Float32Array(cw * ch);
  const hist = new Uint32Array(64);
  let opaque = 0;
  for (let p = 0; p < cw * ch; p++) {
    const i = p * 4;
    if (data[i + 3] < 20) continue;
    const l = (0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]) / 255;
    lum[p] = l;
    hist[Math.min(63, Math.floor(l * 64))]++;
    opaque++;
  }
  let acc = 0;
  let p90 = 1;
  for (let b = 0; b < 64; b++) { acc += hist[b]; if (acc >= opaque * 0.9) { p90 = Math.max(0.15, (b + 1) / 64); break; } }
  const gain = Math.min(2.4, Math.max(1, 0.72 / p90)); // brightens dot colours of dark images

  const weight = new Float32Array(cw * ch);
  let total = 0;
  for (let p = 0; p < cw * ch; p++) {
    const a = data[p * 4 + 3] / 255;
    if (a < 0.08) continue;
    const l = Math.min(1, lum[p] / p90);
    const w = Math.pow(a, 0.7) * (0.3 + 0.7 * Math.pow(l, 0.8));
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
    col[k * 3] = Math.min(1, (data[i] / 255) * gain * 1.08 + 0.04);
    col[k * 3 + 1] = Math.min(1, (data[i + 1] / 255) * gain * 1.08 + 0.04);
    col[k * 3 + 2] = Math.min(1, (data[i + 2] / 255) * gain * 1.08 + 0.04);
  }
  return { pos, col, w: cw * s, h: ch * s };
}

