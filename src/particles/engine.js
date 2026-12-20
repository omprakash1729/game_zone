import * as THREE from 'three';
import { fieldShape, paintImage, paintShape, sampleCanvas, DRAWERS } from './shapes.js';

const vertex = /* glsl */ `
  attribute vec3 aFrom;
  attribute vec3 aTo;
  attribute vec3 aCFrom;
  attribute vec3 aCTo;
  attribute vec4 aRand;
  uniform float uProgress;
  uniform float uTime;
  uniform float uScatter;
  uniform vec3  uMouse;
  uniform float uMouseStrength;
  uniform float uSize;
  uniform float uPixelRatio;
  varying vec3  vColor;
  varying float vAlpha;

  float easeInOut(float t) { return t < 0.5 ? 4.0 * t * t * t : 1.0 - pow(-2.0 * t + 2.0, 3.0) / 2.0; }

  void main() {
    float delay = aRand.x * 0.38;
    float t = clamp((uProgress - delay) / 0.62, 0.0, 1.0);
    float e = easeInOut(t);
    vec3 pos = mix(aFrom, aTo, e);

    // dissolve: particles burst outward and swirl while travelling to the next character
    float burst = sin(3.14159265 * e);
    vec3 dir = normalize(vec3(aRand.y - 0.5, aRand.z - 0.5, (aRand.w - 0.5) * 1.6) + 1e-4);
    float swirl = burst * 2.2 * (aRand.y - 0.5);
    pos.xy = mat2(cos(swirl), -sin(swirl), sin(swirl), cos(swirl)) * pos.xy;
    pos += dir * burst * uScatter * (0.5 + aRand.w);

    // idle float
    pos += vec3(
      sin(uTime * 0.7 + aRand.x * 40.0),
      cos(uTime * 0.55 + aRand.y * 40.0),
      sin(uTime * 0.45 + aRand.z * 40.0)) * 0.03;

    // cursor / touch repulsion
    vec2 d = pos.xy - uMouse.xy;
    float dist = length(d);
    float force = smoothstep(1.7, 0.0, dist) * uMouseStrength;
    pos.xy += normalize(d + 1e-4) * force * 0.85;
    pos.z += force * 0.9;

    vColor = mix(aCFrom, aCTo, e);
    vec4 mv = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = uSize * (0.55 + aRand.w * 0.9) * uPixelRatio * (19.0 / -mv.z);
    vAlpha = (0.55 + 0.45 * aRand.z) * (0.78 + 0.22 * sin(uTime * 2.2 + aRand.x * 60.0));
  }
`;

const fragment = /* glsl */ `
  uniform float uOpacity;
  varying vec3  vColor;
  varying float vAlpha;
  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float d = length(c);
    if (d > 0.5) discard;
    float a = smoothstep(0.5, 0.05, d);
    gl_FragColor = vec4(vColor, a * vAlpha * uOpacity);
  }
`;

const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const lerp = (a, b, t) => a + (b - a) * t;

export function pickParticleCount() {
  const w = window.innerWidth;
  const cores = navigator.hardwareConcurrency || 4;
  if (w < 640) return cores <= 4 ? 6500 : 9000;
  if (w < 1024) return 14000;
  return cores <= 4 ? 16000 : 26000;
}

async function loadOverrides() {
  try {
    const res = await fetch('/characters/manifest.json', { cache: 'no-cache' });
    if (!res.ok) return {};
    return await res.json();
  } catch {
    return {};
  }
}
function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

/** Builds the particle target for every shape (procedural, or from /public/characters overrides). */
export async function buildShapes(count) {
  const overrides = await loadOverrides();
  const shapes = { field: fieldShape(count) };
  let seed = 1;
  for (const key of Object.keys(DRAWERS)) {
    let canvas;
    if (overrides[key]) {
      try { canvas = paintImage(await loadImage(`/characters/${overrides[key]}`)); } catch { /* fall back */ }
    }
    shapes[key] = sampleCanvas(canvas || paintShape(key), count, seed++);
  }
  return shapes;
}

export class ParticleEngine {
  constructor(container, shapes, count, { reducedMotion = false, hud = null } = {}) {
    this.container = container;
    this.shapes = shapes;
    this.count = count;
    this.reduced = reducedMotion;
    this.hud = hud;
    this.mobile = window.innerWidth < 768;

    // throws when WebGL is unavailable — caller falls back to 2D
    this.renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, this.mobile ? 1.5 : 2));
    this.renderer.setClearColor(0x000000, 0);
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
    this.camera.position.z = 19;

    const g = new THREE.BufferGeometry();
    const field = shapes.field;
    const rand = new Float32Array(count * 4);
    for (let i = 0; i < rand.length; i++) rand[i] = Math.random();
    this.rand = rand;
    this.from = new Float32Array(field.pos);
    this.to = new Float32Array(field.pos);
    this.cFrom = new Float32Array(field.col);
    this.cTo = new Float32Array(field.col);
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(field.pos), 3));
    g.setAttribute('aFrom', new THREE.BufferAttribute(this.from, 3));
    g.setAttribute('aTo', new THREE.BufferAttribute(this.to, 3));
    g.setAttribute('aCFrom', new THREE.BufferAttribute(this.cFrom, 3));
    g.setAttribute('aCTo', new THREE.BufferAttribute(this.cTo, 3));
    g.setAttribute('aRand', new THREE.BufferAttribute(rand, 4));
    this.geometry = g;

    this.uniforms = {
      uProgress: { value: 1 },
      uTime: { value: 0 },
      uScatter: { value: 2.4 },
      uMouse: { value: new THREE.Vector3(99, 99, 0) },
      uMouseStrength: { value: 0 },
      uSize: { value: this.mobile ? 2.6 : 2.2 },
      uPixelRatio: { value: this.renderer.getPixelRatio() },
      uOpacity: { value: 0 },
    };
    this.material = new THREE.ShaderMaterial({
      vertexShader: vertex,
      fragmentShader: fragment,
      uniforms: this.uniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.points = new THREE.Points(g, this.material);
    this.points.frustumCulled = false;
    this.group = new THREE.Group();
    this.group.add(this.points);
    this.scene.add(this.group);

    this.current = 'field';
    this.progress = 1;
    this.duration = this.reduced ? 0.01 : 2.3;
    this.target = { side: 0, opacity: 1, scale: 1 };
    this.view = { x: 0, y: 0, scale: 1, opacity: 0 };
    this.pointer = { x: 0, y: 0, active: 0, last: 0 };
    this.hudIdx = Array.from({ length: hud ? hud.markers.length : 0 }, () => (Math.random() * count) | 0);
    this._v = new THREE.Vector3();

    this.onResize = this.onResize.bind(this);
    this.onPointer = this.onPointer.bind(this);
    this.onVisibility = this.onVisibility.bind(this);
    this.tick = this.tick.bind(this);
    window.addEventListener('resize', this.onResize);
    window.addEventListener('pointermove', this.onPointer, { passive: true });
    window.addEventListener('pointerdown', this.onPointer, { passive: true });
    document.addEventListener('visibilitychange', this.onVisibility);
    this.onResize();
    this.clock = new THREE.Clock();
    this.raf = requestAnimationFrame(this.tick);
  }

  /** Morph to a shape key and move/fade the formation. */
  setStage({ shape = 'field', side = 0, opacity = 1, scale = 1 }) {
    this.target = { side, opacity, scale };
    if (shape === this.current || !this.shapes[shape]) return;
    // snapshot the formation as it looks right now, so interrupted morphs continue smoothly
    const p = this.progress;
    if (p < 1) {
      for (let i = 0; i < this.count; i++) {
        const e = ease(Math.min(1, Math.max(0, (p - this.rand[i * 4] * 0.38) / 0.62)));
        for (let k = 0; k < 3; k++) {
          const j = i * 3 + k;
          this.from[j] = lerp(this.from[j], this.to[j], e);
          this.cFrom[j] = lerp(this.cFrom[j], this.cTo[j], e);
        }
      }
    } else {
      this.from.set(this.to);
      this.cFrom.set(this.cTo);
    }
    this.to.set(this.shapes[shape].pos);
    this.cTo.set(this.shapes[shape].col);
    for (const n of ['aFrom', 'aTo', 'aCFrom', 'aCTo']) this.geometry.attributes[n].needsUpdate = true;
    this.current = shape;
    this.progress = 0;
    this.rerollHud();
    if (!this.raf) this.raf = requestAnimationFrame(this.tick);
  }

  onResize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.renderer.setSize(w, h); // also sets CSS size, so high-DPI screens don't render oversized
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.visH = 2 * this.camera.position.z * Math.tan(THREE.MathUtils.degToRad(17.5));
    this.visW = this.visH * this.camera.aspect;
    this.mobile = w < 768;
  }

  onPointer(e) {
    this.pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
    this.pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;
    this.pointer.last = performance.now();
  }

  onVisibility() {
    if (document.hidden) {
      cancelAnimationFrame(this.raf);
      this.raf = 0;
    } else if (!this.raf) {
      this.clock.getDelta();
      this.raf = requestAnimationFrame(this.tick);
    }
  }

  layout() {
    const { side, scale } = this.target;
    if (this.current === 'field') return { x: 0, y: 0, s: 1 };
    if (this.mobile) {
      const s = Math.min(1, (this.visW * 0.92) / 7.5, (this.visH * 0.62) / 10) * scale;
      return { x: 0, y: this.visH * 0.12, s };
    }
    const s = Math.min(1.08, (this.visH * 0.86) / 10, (this.visW * 0.42) / 7.5) * scale;
    return { x: side * this.visW * 0.24, y: -this.visH * 0.02, s };
  }

  tick() {
    this.raf = requestAnimationFrame(this.tick);
    const raw = this.clock.getDelta();
    const dt = Math.min(raw, 0.05);
    if (!this.reduced) this.uniforms.uTime.value += dt;
    this.adaptQuality(raw);

    // morphs follow wall-clock time, so slow devices still finish in ~2.3s
    if (this.progress < 1) this.progress = Math.min(1, this.progress + Math.min(raw, 0.25) / this.duration);
    this.uniforms.uProgress.value = this.progress;

    const L = this.layout();
    const k = 1 - Math.pow(0.0015, dt);
    this.view.x = lerp(this.view.x, L.x, k);
    this.view.y = lerp(this.view.y, L.y, k);
    this.view.scale = lerp(this.view.scale, L.s, k);
    this.view.opacity = lerp(this.view.opacity, this.target.opacity, 1 - Math.pow(0.02, dt));
    this.uniforms.uOpacity.value = this.view.opacity;

    const g = this.group;
    g.position.set(this.view.x, this.view.y, 0);
    g.scale.setScalar(this.view.scale);
    const idle = performance.now() - this.pointer.last > 1400;
    const px = this.mobile ? 0 : this.pointer.x;
    const py = this.mobile ? 0 : this.pointer.y;
    g.rotation.y = lerp(g.rotation.y, px * 0.22 + (this.reduced ? 0 : Math.sin(this.uniforms.uTime.value * 0.25) * 0.05), k);
    g.rotation.x = lerp(g.rotation.x, -py * 0.08, k);

    // pointer → point on z=0 plane → group-local coordinates
    const v = this._v.set(this.pointer.x, this.pointer.y, 0.5).unproject(this.camera);
    v.sub(this.camera.position).normalize();
    const dist = -this.camera.position.z / v.z;
    const wx = this.camera.position.x + v.x * dist;
    const wy = this.camera.position.y + v.y * dist;
    this.uniforms.uMouse.value.set((wx - g.position.x) / g.scale.x, (wy - g.position.y) / g.scale.y, 0);
    this.uniforms.uMouseStrength.value = lerp(this.uniforms.uMouseStrength.value, idle || this.reduced ? 0 : 1, k * 0.6);

    if (this.view.opacity < 0.004 && this.target.opacity === 0) return; // fully hidden: skip GPU work
    this.renderer.render(this.scene, this.camera);
    this.updateHud();
  }

  /** Drops particles (and pixel ratio) if the device can't hold ~36fps. */
  adaptQuality(raw) {
    if (this.qualitySteps >= 2 || this.view.opacity < 0.05) return;
    this.frameTimes = this.frameTimes || [];
    this.frameTimes.push(raw);
    if (this.frameTimes.length < 90) return;
    const avg = this.frameTimes.slice(10).reduce((a, b) => a + b, 0) / (this.frameTimes.length - 10);
    this.frameTimes = [];
    if (avg < 1 / 36) { this.qualitySteps = 2; return; } // fast enough — stop measuring
    this.qualitySteps = (this.qualitySteps || 0) + 1;
    this.geometry.setDrawRange(0, Math.floor(this.count * (this.qualitySteps === 1 ? 0.55 : 0.35)));
    this.renderer.setPixelRatio(1);
    this.uniforms.uPixelRatio.value = 1;
    this.uniforms.uSize.value *= 1.2; // slightly larger dots keep the silhouette dense
    this.onResize();
  }

  updateHud() {
    if (!this.hud) return;
    const show = this.progress >= 1 && this.current !== 'field' && this.view.opacity > 0.3 && !this.mobile;
    this.hud.root.style.opacity = show ? '1' : '0';
    if (!show) return;
    this.points.updateMatrixWorld();
    const w = window.innerWidth, h = window.innerHeight;
    const pts = [];
    this.hudIdx.forEach((i, n) => {
      const v = this._v.set(this.to[i * 3], this.to[i * 3 + 1], this.to[i * 3 + 2]).applyMatrix4(this.points.matrixWorld).project(this.camera);
      const x = (v.x * 0.5 + 0.5) * w, y = (-v.y * 0.5 + 0.5) * h;
      pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
      const m = this.hud.markers[n];
      m.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      if ((this._hudFrame = (this._hudFrame || 0) + 1) % 12 === 0) {
        const f = (n2) => (n2 >= 0 ? '+' : '') + n2.toFixed(2);
        m.lastChild.textContent = `${f(this.to[i * 3] / 5)} ${f(this.to[i * 3 + 1] / 5)} ${f(this.to[i * 3 + 2])}`;
      }
    });
    this.hud.line.setAttribute('points', pts.join(' '));
  }

  rerollHud() {
    // pick bright, well-spread points of the current formation for the HUD markers
    this.hudIdx = this.hudIdx.map(() => (Math.random() * this.count) | 0);
  }

  dispose() {
    cancelAnimationFrame(this.raf);
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('pointermove', this.onPointer);
    window.removeEventListener('pointerdown', this.onPointer);
    document.removeEventListener('visibilitychange', this.onVisibility);
    this.geometry.dispose();
    this.material.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}

/** Static 2D fallback when WebGL is unavailable: draws each formation as dots, no animation. */
export class Fallback2D {
  constructor(container, shapes) {
    this.shapes = shapes;
    this.canvas = document.createElement('canvas');
    container.appendChild(this.canvas);
    this.stage = { shape: 'web', side: 1, opacity: 1 };
    this.onResize = () => this.draw();
    window.addEventListener('resize', this.onResize);
    this.draw();
  }
  setStage(stage) {
    this.stage = stage;
    this.draw();
  }
  draw() {
    const dpr = Math.min(window.devicePixelRatio, 2);
    const w = window.innerWidth, h = window.innerHeight;
    const c = this.canvas;
    c.width = w * dpr; c.height = h * dpr;
    c.style.width = `${w}px`; c.style.height = `${h}px`;
    const ctx = c.getContext('2d');
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, w, h);
    const sh = this.shapes[this.stage.shape];
    if (!sh || this.stage.shape === 'field') return;
    const mobile = w < 768;
    const s = (h * (mobile ? 0.55 : 0.82)) / 10;
    const cx = mobile ? w / 2 : w / 2 + (this.stage.side || 0) * w * 0.24;
    const cy = mobile ? h * 0.38 : h / 2;
    ctx.globalAlpha = this.stage.opacity ?? 1;
    const n = sh.pos.length / 3;
    for (let i = 0; i < n; i += 2) {
      const r = sh.col[i * 3] * 255, g = sh.col[i * 3 + 1] * 255, b = sh.col[i * 3 + 2] * 255;
      ctx.fillStyle = `rgb(${r | 0},${g | 0},${b | 0})`;
      ctx.fillRect(cx + sh.pos[i * 3] * s, cy - sh.pos[i * 3 + 1] * s, 1.4, 1.4);
    }
  }
  dispose() {
    window.removeEventListener('resize', this.onResize);
    this.canvas.remove();
  }
}
