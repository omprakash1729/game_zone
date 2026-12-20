// Procedural character portraits for the particle engine.
// Each shape is painted on a 360×480 offscreen canvas. Bright pixels become dense particles,
// dark pixels stay empty — so dark strokes "carve" details (web lines, seams, teeth gaps).
// Drop your own art in /public/characters and list it in manifest.json to override any shape.

export const W = 360;
export const H = 480;

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function egg(ctx, cx, top, half, bottom) {
  const mid = top + (bottom - top) * 0.45;
  ctx.beginPath();
  ctx.moveTo(cx, top);
  ctx.bezierCurveTo(cx + half * 0.8, top, cx + half, mid - (mid - top) * 0.6, cx + half, mid);
  ctx.bezierCurveTo(cx + half, mid + (bottom - mid) * 0.55, cx + half * 0.55, bottom, cx, bottom);
  ctx.bezierCurveTo(cx - half * 0.55, bottom, cx - half, mid + (bottom - mid) * 0.55, cx - half, mid);
  ctx.bezierCurveTo(cx - half, mid - (mid - top) * 0.6, cx - half * 0.8, top, cx, top);
  ctx.closePath();
}

function torso(ctx, neckY, neckHalf, shoulderY, spread) {
  const c = W / 2;
  ctx.beginPath();
  ctx.moveTo(c - neckHalf, neckY);
  ctx.bezierCurveTo(c - neckHalf, shoulderY - 10, c - spread * 0.6, shoulderY - 18, c - spread, shoulderY + 30);
  ctx.lineTo(c - spread - 22, H);
  ctx.lineTo(c + spread + 22, H);
  ctx.lineTo(c + spread, shoulderY + 30);
  ctx.bezierCurveTo(c + spread * 0.6, shoulderY - 18, c + neckHalf, shoulderY - 10, c + neckHalf, neckY);
  ctx.closePath();
}

function radial(ctx, x0, y0, r0, x1, y1, r1, stops) {
  const g = ctx.createRadialGradient(x0, y0, r0, x1, y1, r1);
  stops.forEach(([o, c]) => g.addColorStop(o, c));
  return g;
}
function linear(ctx, x0, y0, x1, y1, stops) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  stops.forEach(([o, c]) => g.addColorStop(o, c));
  return g;
}

function webLines(ctx, cx, cy, R, color, lw, spokes, rings) {
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  const angs = Array.from({ length: spokes }, (_, i) => (i / spokes) * Math.PI * 2 + 0.12);
  for (const a of angs) {
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R);
    ctx.stroke();
  }
  for (const r of rings) {
    ctx.beginPath();
    for (let i = 0; i <= spokes; i++) {
      const a0 = angs[i % spokes] + (i === spokes ? Math.PI * 2 : 0);
      const a1 = angs[(i + 1) % spokes] + (i + 1 >= spokes ? Math.PI * 2 : 0);
      if (i === 0) ctx.moveTo(cx + Math.cos(a0) * r, cy + Math.sin(a0) * r);
      if (i === spokes) break;
      const am = (a0 + a1) / 2;
      ctx.quadraticCurveTo(cx + Math.cos(am) * r * 0.84, cy + Math.sin(am) * r * 0.84, cx + Math.cos(a1) * r, cy + Math.sin(a1) * r);
    }
    ctx.stroke();
  }
}

function strands(ctx, rnd, n, box, colors, len, lw, angle = Math.PI / 2, spread = 0.5) {
  for (let i = 0; i < n; i++) {
    const x = box[0] + rnd() * (box[2] - box[0]);
    const y = box[1] + rnd() * (box[3] - box[1]);
    const a = angle + (rnd() - 0.5) * spread;
    const l = len * (0.5 + rnd());
    ctx.strokeStyle = colors[(rnd() * colors.length) | 0];
    ctx.lineWidth = lw * (0.6 + rnd() * 0.8);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + Math.cos(a + 0.4) * l * 0.5, y + Math.sin(a + 0.4) * l * 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l);
    ctx.stroke();
  }
}

// ---------------------------------------------------------------- web-slinger
function web(ctx) {
  torso(ctx, 300, 42, 372, 150);
  ctx.fillStyle = linear(ctx, 0, 340, 0, 480, [[0, '#2f63ff'], [1, '#0b2590']]);
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.beginPath();
  ctx.moveTo(92, 338); ctx.lineTo(268, 338); ctx.lineTo(236, 480); ctx.lineTo(124, 480); ctx.closePath();
  ctx.fillStyle = '#ea1530';
  ctx.fill();
  webLines(ctx, 180, 300, 240, 'rgba(0,0,0,0.9)', 1.5, 12, [45, 90, 140, 190]);
  ctx.fillStyle = '#030303';
  ctx.beginPath(); ctx.ellipse(180, 414, 9, 17, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(180, 393, 6, 7, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#030303'; ctx.lineWidth = 3;
  for (const s of [-1, 1]) {
    for (let k = 0; k < 4; k++) {
      const y = 396 + k * 8;
      ctx.beginPath();
      ctx.moveTo(180 + s * 6, y);
      ctx.lineTo(180 + s * (26 + k * 2), y - 14 + k * 9);
      ctx.lineTo(180 + s * (34 + k), y + (k < 2 ? -26 : 22));
      ctx.stroke();
    }
  }
  ctx.restore();
  ctx.fillStyle = '#d0102a';
  ctx.fillRect(138, 286, 84, 64);
  egg(ctx, 180, 58, 102, 336);
  ctx.fillStyle = radial(ctx, 160, 160, 18, 180, 205, 175, [[0, '#ff5363'], [0.55, '#e3142c'], [1, '#6e0012']]);
  ctx.fill();
  ctx.save();
  ctx.clip();
  webLines(ctx, 180, 214, 280, 'rgba(0,0,0,0.95)', 3.4, 16, [28, 58, 92, 132, 178, 232]);
  ctx.restore();
  for (const side of [-1, 1]) {
    const X = (x) => (side < 0 ? x : W - x);
    ctx.beginPath();
    ctx.moveTo(X(167), 202);
    ctx.quadraticCurveTo(X(142), 146, X(88), 156);
    ctx.quadraticCurveTo(X(92), 218, X(128), 236);
    ctx.quadraticCurveTo(X(162), 240, X(167), 202);
    ctx.closePath();
    ctx.lineWidth = 13; ctx.strokeStyle = '#020202'; ctx.stroke();
    ctx.fillStyle = linear(ctx, X(90), 150, X(165), 235, [[0, '#ffffff'], [1, '#c9d8ff']]);
    ctx.fill();
  }
}

// ---------------------------------------------------------------- spartan warrior
function warrior(ctx) {
  const rnd = rng(7);
  ctx.save();
  ctx.translate(300, 250);
  ctx.rotate(0.32);
  ctx.fillStyle = '#6b4626';
  ctx.fillRect(-7, -150, 14, 360);
  ctx.strokeStyle = '#a77a4a'; ctx.lineWidth = 2;
  for (let y = -40; y < 60; y += 9) { ctx.beginPath(); ctx.moveTo(-7, y); ctx.lineTo(7, y + 5); ctx.stroke(); }
  ctx.beginPath();
  ctx.moveTo(4, -150);
  ctx.quadraticCurveTo(62, -178, 96, -120);
  ctx.quadraticCurveTo(66, -100, 62, -70);
  ctx.quadraticCurveTo(70, -34, 98, -18);
  ctx.quadraticCurveTo(52, 14, 4, -40);
  ctx.closePath();
  ctx.fillStyle = linear(ctx, 0, -170, 96, 0, [[0, '#f4fcff'], [0.5, '#a9e2ff'], [1, '#2f8ee0']]);
  ctx.fill();
  ctx.strokeStyle = '#1f5a8f'; ctx.lineWidth = 2.5;
  for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.moveTo(22 + k * 11, -118 + k * 6); ctx.lineTo(28 + k * 11, -96 + k * 6); ctx.lineTo(20 + k * 11, -84 + k * 6); ctx.stroke(); }
  ctx.restore();

  torso(ctx, 288, 52, 360, 162);
  ctx.fillStyle = '#5e4c3d';
  ctx.fill();
  ctx.save(); ctx.clip();
  strands(ctx, rnd, 1400, [0, 320, W, H], ['#a8937d', '#cdbca8', '#3f3329', '#7e6a58'], 16, 2.2, Math.PI / 2, 1.2);
  ctx.fillStyle = '#7a5532';
  ctx.beginPath(); ctx.ellipse(70, 395, 52, 30, -0.35, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#c9a777'; ctx.lineWidth = 3; ctx.stroke();
  ctx.restore();
  ctx.fillStyle = '#b8b0a5';
  ctx.fillRect(140, 268, 80, 60);

  for (const x of [95, 265]) {
    ctx.fillStyle = '#c9c1b6';
    ctx.beginPath(); ctx.ellipse(x, 200, 12, 22, 0, 0, Math.PI * 2); ctx.fill();
  }
  egg(ctx, 180, 66, 88, 302);
  ctx.fillStyle = radial(ctx, 160, 130, 10, 180, 180, 160, [[0, '#f6f1e8'], [0.6, '#cfc8bd'], [1, '#7f786f']]);
  ctx.fill();
  ctx.save(); ctx.clip();
  ctx.strokeStyle = '#e3101f'; ctx.lineWidth = 21; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(198, 50); ctx.quadraticCurveTo(212, 128, 214, 170); ctx.lineTo(219, 214); ctx.quadraticCurveTo(222, 238, 230, 256);
  ctx.stroke();
  ctx.lineCap = 'butt';
  ctx.strokeStyle = '#3a2e26'; ctx.lineWidth = 10;
  ctx.beginPath(); ctx.moveTo(126, 180); ctx.quadraticCurveTo(150, 172, 172, 190); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(188, 190); ctx.quadraticCurveTo(212, 172, 236, 180); ctx.stroke();
  ctx.fillStyle = '#2a211b';
  ctx.beginPath(); ctx.ellipse(151, 203, 17, 7, 0.05, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(210, 203, 17, 7, -0.05, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffd27a';
  ctx.beginPath(); ctx.arc(154, 202, 3, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(207, 202, 3, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#776f66'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(182, 196); ctx.lineTo(176, 238); ctx.quadraticCurveTo(180, 246, 192, 240); ctx.stroke();
  ctx.restore();

  ctx.beginPath();
  ctx.moveTo(102, 212);
  ctx.quadraticCurveTo(106, 272, 128, 302);
  ctx.lineTo(148, 350); ctx.lineTo(164, 332); ctx.lineTo(180, 366); ctx.lineTo(196, 332); ctx.lineTo(212, 350);
  ctx.lineTo(232, 302);
  ctx.quadraticCurveTo(254, 272, 258, 212);
  ctx.quadraticCurveTo(240, 252, 214, 248);
  ctx.quadraticCurveTo(180, 238, 146, 248);
  ctx.quadraticCurveTo(120, 252, 102, 212);
  ctx.closePath();
  ctx.fillStyle = '#5a493b';
  ctx.fill();
  ctx.save(); ctx.clip();
  strands(ctx, rnd, 700, [100, 220, 260, 370], ['#8f7a66', '#b7a28c', '#3a2f27', '#d2c2ad'], 22, 1.8, Math.PI / 2, 0.5);
  ctx.strokeStyle = '#150f0b'; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(160, 270); ctx.quadraticCurveTo(180, 276, 200, 270); ctx.stroke();
  ctx.restore();
}

// ---------------------------------------------------------------- ghost operator
function ghost(ctx) {
  torso(ctx, 296, 46, 366, 156);
  ctx.fillStyle = '#4f5643';
  ctx.fill();
  ctx.save(); ctx.clip();
  ctx.fillStyle = '#3c4233';
  ctx.fillRect(110, 360, 140, 120);
  ctx.strokeStyle = '#78806a'; ctx.lineWidth = 3;
  for (let y = 380; y < 480; y += 16) { ctx.beginPath(); ctx.moveTo(112, y); ctx.lineTo(248, y); ctx.stroke(); }
  ctx.fillStyle = '#6f7660';
  ctx.fillRect(68, 350, 22, 130); ctx.fillRect(270, 350, 22, 130);
  ctx.restore();
  ctx.fillStyle = '#4a4e53';
  ctx.fillRect(140, 280, 80, 60);

  egg(ctx, 180, 66, 90, 318);
  ctx.fillStyle = radial(ctx, 170, 120, 10, 180, 190, 170, [[0, '#8a8f96'], [0.6, '#61666c'], [1, '#33363a']]);
  ctx.fill();
  ctx.save(); ctx.clip();
  ctx.strokeStyle = 'rgba(240,240,236,0.55)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(180, 70); ctx.lineTo(180, 150); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(120, 140); ctx.quadraticCurveTo(180, 120, 240, 140); ctx.stroke();
  ctx.fillStyle = '#060606';
  ctx.beginPath();
  ctx.moveTo(92, 172); ctx.lineTo(268, 172); ctx.lineTo(262, 202);
  ctx.quadraticCurveTo(236, 226, 200, 210); ctx.lineTo(180, 200); ctx.lineTo(160, 210);
  ctx.quadraticCurveTo(124, 226, 98, 202); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(160,190,210,0.75)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(118, 182); ctx.lineTo(138, 198); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(222, 182); ctx.lineTo(242, 198); ctx.stroke();
  ctx.strokeStyle = '#f1f0ea'; ctx.lineWidth = 4;
  for (const s of [-1, 1]) {
    const X = (x) => (s < 0 ? x : W - x);
    ctx.beginPath(); ctx.moveTo(X(110), 222); ctx.quadraticCurveTo(X(128), 246, X(158), 250); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(X(112), 240); ctx.quadraticCurveTo(X(122), 300, X(180), 318); ctx.stroke();
  }
  ctx.fillStyle = '#f1f0ea';
  ctx.beginPath(); ctx.moveTo(180, 222); ctx.lineTo(194, 246); ctx.lineTo(180, 252); ctx.lineTo(166, 246); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#111';
  ctx.beginPath(); ctx.moveTo(180, 230); ctx.lineTo(188, 245); ctx.lineTo(172, 245); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f4f3ee';
  for (let i = 0; i < 8; i++) ctx.fillRect(136 + i * 11, 262, 9, 18);
  for (let i = 0; i < 7; i++) ctx.fillRect(142 + i * 11, 284, 9, 15);
  ctx.restore();
  ctx.strokeStyle = '#2c2f33'; ctx.lineWidth = 11;
  ctx.beginPath(); ctx.arc(180, 205, 98, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
  for (const x of [88, 272]) {
    ctx.fillStyle = '#3c4044';
    ctx.beginPath(); ctx.ellipse(x, 208, 22, 34, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#8b9198'; ctx.lineWidth = 2.5; ctx.stroke();
  }
  ctx.strokeStyle = '#8b9198'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(92, 236); ctx.quadraticCurveTo(110, 286, 150, 290); ctx.stroke();
  ctx.fillStyle = '#c7ccd2'; ctx.beginPath(); ctx.arc(152, 290, 6, 0, Math.PI * 2); ctx.fill();
}

// ---------------------------------------------------------------- vice city sunset
function palm(ctx, bx, by, tx, ty, color) {
  ctx.strokeStyle = color; ctx.lineCap = 'round';
  for (let i = 0; i < 12; i++) {
    const t0 = i / 12, t1 = (i + 1) / 12;
    const p = (t) => [bx + (tx - bx) * t + Math.sin(t * Math.PI) * 26, by + (ty - by) * t];
    const [x0, y0] = p(t0); const [x1, y1] = p(t1);
    ctx.lineWidth = 10 - t0 * 6;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
  }
  ctx.fillStyle = color;
  const fr = [[-1.3, 90], [-0.85, 100], [-0.4, 80], [0.1, 70], [0.6, 85], [1.05, 100], [1.5, 90], [2.6, 60], [3.4, 70]];
  for (const [a0, l] of fr) {
    const a = a0 - Math.PI / 2;
    const ex = tx + Math.cos(a) * l, ey = ty + Math.sin(a) * l + l * 0.45;
    const mx = tx + Math.cos(a) * l * 0.55, my = ty + Math.sin(a) * l * 0.55 - 14;
    ctx.beginPath(); ctx.moveTo(tx, ty);
    ctx.quadraticCurveTo(mx - 9, my - 9, ex, ey);
    ctx.quadraticCurveTo(mx + 9, my + 9, tx, ty + 4);
    ctx.fill();
  }
  ctx.lineCap = 'butt';
}

function vice(ctx) {
  const rnd = rng(11);
  ctx.beginPath(); ctx.arc(180, 182, 128, 0, Math.PI * 2);
  ctx.fillStyle = linear(ctx, 0, 54, 0, 310, [[0, '#ffe37a'], [0.45, '#ff8a3d'], [1, '#ff2f7a']]);
  ctx.fill();
  ctx.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 7; i++) ctx.fillRect(0, 188 + i * 19, W, 3 + i * 1.6);
  ctx.globalCompositeOperation = 'source-over';
  palm(ctx, 30, 480, 74, 112, '#18e2c6');
  palm(ctx, 340, 480, 290, 150, '#11b9a6');
  for (let x = 0; x < W; x += 26) {
    const h = 40 + rnd() * 70;
    ctx.fillStyle = '#3b1563';
    ctx.fillRect(x, 480 - h, 22, h);
    for (let wy = 480 - h + 6; wy < 476; wy += 9)
      for (let wx = x + 4; wx < x + 20; wx += 6)
        if (rnd() < 0.45) { ctx.fillStyle = rnd() < 0.5 ? '#ff5fc8' : '#53f3ff'; ctx.fillRect(wx, wy, 2.5, 3); }
  }
  torso(ctx, 340, 34, 398, 118);
  ctx.fillStyle = linear(ctx, 0, 360, 0, 480, [[0, '#5b1f8a'], [1, '#24093f']]);
  ctx.fill();
  ctx.strokeStyle = '#ff7ad9'; ctx.lineWidth = 3; ctx.stroke();
  egg(ctx, 180, 214, 60, 372);
  ctx.fillStyle = radial(ctx, 170, 270, 5, 180, 290, 90, [[0, '#7b2fb0'], [1, '#3a1060']]);
  ctx.fill();
  ctx.save(); ctx.clip();
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#ff6ccf'; ctx.beginPath(); ctx.arc(180, 300, 60, Math.PI * 0.55, Math.PI * 1.35); ctx.stroke();
  ctx.strokeStyle = '#53f3ff'; ctx.beginPath(); ctx.arc(180, 300, 60, Math.PI * 1.65, Math.PI * 2.45); ctx.stroke();
  ctx.restore();
  ctx.beginPath();
  ctx.moveTo(118, 252); ctx.quadraticCurveTo(122, 200, 180, 200); ctx.quadraticCurveTo(240, 200, 242, 252);
  ctx.closePath();
  ctx.fillStyle = '#ff2fa0'; ctx.fill();
  ctx.fillStyle = '#ff2fa0';
  ctx.beginPath(); ctx.moveTo(118, 248); ctx.quadraticCurveTo(80, 250, 72, 262); ctx.lineTo(126, 258); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffd0ee'; ctx.fillRect(176, 212, 8, 34);
  for (const s of [-1, 1]) {
    const cx = 180 + s * 27;
    ctx.beginPath();
    ctx.moveTo(cx - 22, 272); ctx.lineTo(cx + 22, 272); ctx.quadraticCurveTo(cx + 20, 300, cx, 302); ctx.quadraticCurveTo(cx - 20, 300, cx - 22, 272);
    ctx.fillStyle = linear(ctx, cx - 22, 272, cx + 22, 302, [[0, '#7ff6ff'], [1, '#ff59c7']]);
    ctx.fill();
  }
  ctx.strokeStyle = '#ffe1f4'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(131, 274); ctx.lineTo(229, 274); ctx.stroke();
}

// ---------------------------------------------------------------- shadow ninja
function ninja(ctx) {
  const rnd = rng(23);
  ctx.strokeStyle = '#ff7a1a'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(180, 205, 156, 0, Math.PI * 2); ctx.stroke();
  for (let i = 0; i < 70; i++) {
    const a = rnd() * Math.PI * 2;
    const r0 = 156, l = 14 + rnd() * 46;
    const x0 = 180 + Math.cos(a) * r0, y0 = 205 + Math.sin(a) * r0;
    const x1 = 180 + Math.cos(a) * (r0 + l) + (rnd() - 0.5) * 10, y1 = 205 + Math.sin(a) * (r0 + l) - l * 0.6;
    ctx.strokeStyle = rnd() < 0.5 ? '#ffb21a' : '#ff4a1a';
    ctx.lineWidth = 2 + rnd() * 4;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(x0 + (rnd() - 0.5) * 30, (y0 + y1) / 2, x1, y1); ctx.stroke();
  }
  torso(ctx, 296, 48, 364, 160);
  ctx.fillStyle = linear(ctx, 0, 330, 0, 480, [[0, '#f0bb10'], [1, '#8a6600']]);
  ctx.fill();
  ctx.save(); ctx.clip();
  ctx.fillStyle = '#121212';
  ctx.beginPath(); ctx.moveTo(110, 340); ctx.lineTo(140, 340); ctx.lineTo(250, 480); ctx.lineTo(220, 480); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(250, 340); ctx.lineTo(220, 340); ctx.lineTo(110, 480); ctx.lineTo(140, 480); ctx.closePath(); ctx.fill();
  for (const x of [58, 302]) {
    ctx.fillStyle = '#4a4232';
    ctx.beginPath(); ctx.ellipse(x, 390, 46, 30, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ffd34a'; ctx.lineWidth = 3; ctx.stroke();
  }
  ctx.setLineDash([6, 5]); ctx.strokeStyle = '#d8c28a'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(40, 350); ctx.quadraticCurveTo(170, 400, 330, 470); ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
  egg(ctx, 180, 58, 98, 322);
  ctx.fillStyle = radial(ctx, 165, 110, 10, 180, 190, 170, [[0, '#ffe066'], [0.55, '#f0b400'], [1, '#7a5a00']]);
  ctx.fill();
  ctx.save(); ctx.clip();
  ctx.strokeStyle = '#a77c00'; ctx.lineWidth = 3;
  for (let k = 0; k < 5; k++) { ctx.beginPath(); ctx.moveTo(110 + k * 8, 90 + k * 14); ctx.quadraticCurveTo(150, 140 + k * 6, 132 + k * 4, 300); ctx.stroke(); }
  ctx.fillStyle = '#262626';
  ctx.beginPath();
  ctx.moveTo(104, 168); ctx.quadraticCurveTo(180, 150, 256, 168); ctx.lineTo(250, 228); ctx.quadraticCurveTo(180, 238, 110, 228); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#3d3d3d';
  ctx.beginPath(); ctx.moveTo(110, 228); ctx.quadraticCurveTo(180, 238, 250, 228); ctx.lineTo(240, 322); ctx.lineTo(120, 322); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#6b6b6b'; ctx.lineWidth = 2;
  for (let y = 246; y < 320; y += 14) { ctx.beginPath(); ctx.moveTo(120, y); ctx.quadraticCurveTo(180, y + 8, 240, y); ctx.stroke(); }
  ctx.strokeStyle = '#ffcc33'; ctx.lineWidth = 2.5; ctx.setLineDash([4, 4]);
  ctx.beginPath(); ctx.moveTo(180, 236); ctx.lineTo(180, 320); ctx.stroke(); ctx.setLineDash([]);
  for (const s of [-1, 1]) {
    const X = (x) => (s < 0 ? x : W - x);
    ctx.beginPath();
    ctx.moveTo(X(124), 190); ctx.lineTo(X(170), 200); ctx.lineTo(X(164), 210); ctx.lineTo(X(130), 204); ctx.closePath();
    ctx.fillStyle = '#ffffff'; ctx.fill();
    ctx.shadowColor = '#fff6c4'; ctx.shadowBlur = 18; ctx.fill(); ctx.shadowBlur = 0;
  }
  ctx.restore();
}

// ---------------------------------------------------------------- basketball
function ball(ctx) {
  const rnd = rng(5);
  for (let i = 0; i < 16; i++) {
    const y = 108 + i * 14;
    ctx.strokeStyle = linear(ctx, 0, 0, 150, 0, [[0, 'rgba(255,122,26,0)'], [1, 'rgba(255,150,60,0.85)']]);
    ctx.lineWidth = 2 + (i % 3);
    ctx.beginPath(); ctx.moveTo(10 + rnd() * 40, y); ctx.lineTo(118 + rnd() * 30, y); ctx.stroke();
  }
  ctx.beginPath(); ctx.arc(205, 214, 128, 0, Math.PI * 2);
  ctx.fillStyle = radial(ctx, 160, 160, 8, 205, 214, 140, [[0, '#ffc48a'], [0.45, '#ff7a14'], [1, '#7a2600']]);
  ctx.fill();
  ctx.save(); ctx.clip();
  ctx.fillStyle = 'rgba(70,20,0,0.75)';
  for (let i = 0; i < 2600; i++) ctx.fillRect(77 + rnd() * 256, 86 + rnd() * 256, 1.4, 1.4);
  ctx.translate(205, 214); ctx.rotate(-0.42);
  ctx.strokeStyle = '#140700'; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(0, -130); ctx.lineTo(0, 130); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-130, 0); ctx.lineTo(130, 0); ctx.stroke();
  ctx.beginPath(); ctx.arc(-158, 0, 118, -0.95, 0.95); ctx.stroke();
  ctx.beginPath(); ctx.arc(158, 0, 118, Math.PI - 0.95, Math.PI + 0.95); ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(180, 640, 250, Math.PI * 1.18, Math.PI * 1.82); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(20, 452); ctx.lineTo(340, 452); ctx.stroke();
}

// ---------------------------------------------------------------- assault operator
function assault(ctx) {
  ctx.save();
  ctx.translate(180, 402); ctx.rotate(-0.42);
  ctx.fillStyle = '#4a4e52'; ctx.fillRect(-210, -12, 360, 26);
  ctx.fillRect(150, -5, 90, 9);
  ctx.fillRect(-40, 12, 26, 56);
  ctx.fillStyle = '#2d3033'; ctx.fillRect(-10, -34, 90, 22);
  ctx.fillStyle = '#4dfcff'; ctx.beginPath(); ctx.arc(78, -23, 7, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#a7adb3'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-210, -12); ctx.lineTo(150, -12); ctx.stroke();
  ctx.restore();
  torso(ctx, 298, 48, 364, 160);
  ctx.fillStyle = '#6e6950'; ctx.fill();
  ctx.save(); ctx.clip();
  ctx.fillStyle = '#58543f'; ctx.fillRect(112, 352, 136, 128);
  ctx.fillStyle = '#8a8262';
  for (let i = 0; i < 3; i++) ctx.fillRect(120 + i * 42, 410, 36, 54);
  ctx.strokeStyle = '#3b3828'; ctx.lineWidth = 2;
  for (let y = 362; y < 404; y += 10) { ctx.beginPath(); ctx.moveTo(114, y); ctx.lineTo(246, y); ctx.stroke(); }
  ctx.restore();
  ctx.fillStyle = '#45494d'; ctx.fillRect(140, 280, 80, 60);
  egg(ctx, 180, 110, 80, 318);
  ctx.fillStyle = radial(ctx, 175, 240, 10, 180, 250, 110, [[0, '#6a6e73'], [1, '#2f3236']]);
  ctx.fill();
  ctx.save(); ctx.clip();
  ctx.fillStyle = '#9aa0a6';
  for (let y = 252; y < 316; y += 8) for (let x = 126; x < 236; x += 8) ctx.fillRect(x, y, 2, 2);
  ctx.restore();
  ctx.beginPath();
  ctx.ellipse(180, 172, 100, 112, 0, Math.PI, 0);
  ctx.lineTo(280, 192); ctx.lineTo(80, 192); ctx.closePath();
  ctx.fillStyle = linear(ctx, 0, 60, 0, 192, [[0, '#9bab6c'], [1, '#46522c']]);
  ctx.fill();
  ctx.fillStyle = '#2f3524'; ctx.fillRect(78, 150, 14, 42); ctx.fillRect(268, 150, 14, 42);
  ctx.fillStyle = '#7c8a56'; ctx.fillRect(140, 92, 80, 26);
  ctx.fillStyle = '#262626'; ctx.fillRect(160, 140, 40, 34);
  ctx.fillStyle = '#1c1f21'; ctx.fillRect(110, 186, 140, 38);
  for (const x of [128, 161, 199, 232]) {
    ctx.fillStyle = '#25292b'; ctx.beginPath(); ctx.arc(x, 206, 21, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = radial(ctx, x - 4, 202, 1, x, 206, 16, [[0, '#d8ffe6'], [0.45, '#2bff7a'], [1, '#064d22']]);
    ctx.beginPath(); ctx.arc(x, 206, 16, 0, Math.PI * 2); ctx.fill();
  }
}

// ---------------------------------------------------------------- controller (pricing)
function controller(ctx) {
  ctx.translate(0, -30);
  ctx.beginPath();
  ctx.moveTo(100, 190); ctx.bezierCurveTo(130, 170, 230, 170, 260, 190);
  ctx.bezierCurveTo(300, 195, 330, 240, 345, 320);
  ctx.bezierCurveTo(355, 372, 320, 388, 298, 360);
  ctx.bezierCurveTo(280, 334, 262, 310, 230, 305);
  ctx.lineTo(130, 305);
  ctx.bezierCurveTo(98, 310, 80, 334, 62, 360);
  ctx.bezierCurveTo(40, 388, 5, 372, 15, 320);
  ctx.bezierCurveTo(30, 240, 60, 195, 100, 190);
  ctx.closePath();
  ctx.fillStyle = linear(ctx, 0, 170, 0, 390, [[0, '#4a4e5c'], [1, '#191a21']]);
  ctx.fill();
  ctx.strokeStyle = '#22f3ff'; ctx.lineWidth = 4; ctx.stroke();
  ctx.fillStyle = '#666c7a'; ctx.fillRect(140, 196, 80, 44);
  ctx.fillStyle = '#d5d9e2';
  ctx.fillRect(84, 240, 24, 10); ctx.fillRect(84, 262, 24, 10); ctx.fillRect(70, 252, 10, 8); ctx.fillRect(112, 252, 10, 8);
  ctx.fillRect(91, 238, 10, 36);
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#2bffb0'; ctx.beginPath(); ctx.moveTo(265, 218); ctx.lineTo(276, 236); ctx.lineTo(254, 236); ctx.closePath(); ctx.stroke();
  ctx.strokeStyle = '#ff2d55'; ctx.beginPath(); ctx.arc(295, 255, 10, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = '#3d9bff'; ctx.beginPath(); ctx.moveTo(257, 268); ctx.lineTo(273, 284); ctx.moveTo(273, 268); ctx.lineTo(257, 284); ctx.stroke();
  ctx.strokeStyle = '#ff5fd2'; ctx.strokeRect(226, 246, 18, 18);
  for (const x of [140, 220]) {
    ctx.fillStyle = '#2a2c33'; ctx.beginPath(); ctx.arc(x, 290, 22, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#a0a6b2'; ctx.lineWidth = 3; ctx.stroke();
  }
}

export const DRAWERS = { web, warrior, ghost, vice, ninja, ball, assault, controller };

export function paintShape(key) {
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  (DRAWERS[key] || controller)(ctx);
  return c;
}

export function paintImage(img) {
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  const s = Math.min(W / img.width, H / img.height);
  const w = img.width * s, h = img.height * s;
  ctx.drawImage(img, (W - w) / 2, (H - h) / 2, w, h);
  return c;
}

/**
 * Weighted sampling of `count` particles from a painted canvas.
 * Returns { pos: Float32Array(count*3), col: Float32Array(count*3) } in world units (height = 10).
 */
export function sampleCanvas(canvas, count, seed = 1) {
  const rnd = rng(seed);
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const { width: w, height: h } = canvas;
  const data = ctx.getImageData(0, 0, w, h).data;
  const idx = [];
  const cdf = [];
  let total = 0;
  for (let p = 0, n = w * h; p < n; p++) {
    const i = p * 4;
    const a = data[i + 3] / 255;
    if (a < 0.05) continue;
    const l = Math.max(data[i], data[i + 1], data[i + 2]) / 255;
    const wt = a * (0.06 + 0.94 * Math.pow(l, 1.35));
    if (wt < 0.035) continue;
    total += wt;
    idx.push(p);
    cdf.push(total);
  }
  const pos = new Float32Array(count * 3);
  const col = new Float32Array(count * 3);
  const s = 10 / h;
  for (let k = 0; k < count; k++) {
    let p;
    if (idx.length) {
      const r = rnd() * total;
      let lo = 0, hi = cdf.length - 1;
      while (lo < hi) { const mid = (lo + hi) >> 1; if (cdf[mid] < r) lo = mid + 1; else hi = mid; }
      p = idx[lo];
    } else p = ((rnd() * w * h) | 0);
    const px = p % w, py = (p / w) | 0, i = p * 4;
    const l = Math.max(data[i], data[i + 1], data[i + 2]) / 255;
    pos[k * 3] = (px + rnd() - w / 2) * s;
    pos[k * 3 + 1] = -(py + rnd() - h / 2) * s;
    pos[k * 3 + 2] = (l - 0.5) * 1.4 + (rnd() - 0.5) * 0.35;
    col[k * 3] = Math.min(1, (data[i] / 255) * 1.15 + 0.03);
    col[k * 3 + 1] = Math.min(1, (data[i + 1] / 255) * 1.15 + 0.03);
    col[k * 3 + 2] = Math.min(1, (data[i + 2] / 255) * 1.15 + 0.03);
  }
  return { pos, col };
}

/** A loose star-field used for the initial scatter and behind the booking form. */
export function fieldShape(count, seed = 99) {
  const rnd = rng(seed);
  const pos = new Float32Array(count * 3);
  const col = new Float32Array(count * 3);
  const palette = [[1, 0.12, 0.24], [0.12, 0.55, 1], [0.13, 0.95, 1], [0.6, 0.6, 0.66]];
  for (let k = 0; k < count; k++) {
    pos[k * 3] = (rnd() - 0.5) * 30;
    pos[k * 3 + 1] = (rnd() - 0.5) * 17;
    pos[k * 3 + 2] = -rnd() * 8 + 1;
    const c = palette[(rnd() * palette.length) | 0];
    const dim = 0.25 + rnd() * 0.35;
    col[k * 3] = c[0] * dim; col[k * 3 + 1] = c[1] * dim; col[k * 3 + 2] = c[2] * dim;
  }
  return { pos, col };
}
