import * as THREE from 'three';
import { fieldShape, loadShape } from './shapes.js';

// One full-screen, fixed WebGL layer behind the page. Each section marks an "anchor" element;
// the dots assemble into that section's character inside the anchor's box, then fly and
// re-form when another section takes over. With no anchor in view they drift as loose dust.

const EASE_GLSL = /* glsl */ `
  float easeInOut(float t) { return t < 0.5 ? 4.0 * t * t * t : 1.0 - pow(-2.0 * t + 2.0, 3.0) / 2.0; }
`;

const vertex = /* glsl */ `
  attribute vec3 aFrom;
  attribute vec3 aTo;
  attribute vec3 aCFrom;
  attribute vec3 aCTo;
  attribute vec4 aRand;
  uniform float uProgress;
  uniform float uTime;
  uniform float uScatter;
  uniform float uWander;
  uniform float uScaleInv;
  uniform vec3  uMouse;
  uniform float uMouseStrength;
  uniform float uSize;
  uniform float uPixelRatio;
  varying vec3  vColor;
  varying float vAlpha;
  ${EASE_GLSL}

  void main() {
    float t = clamp((uProgress - aRand.x * 0.35) / 0.65, 0.0, 1.0);
    float e = easeInOut(t);
    vec3 pos = mix(aFrom, aTo, e);

    // dissolve: dots lift off and swirl mid-transition
    float burst = sin(3.14159265 * e);
    vec3 dir = normalize(vec3(aRand.y - 0.5, aRand.z - 0.5 + 0.35, (aRand.w - 0.5) * 2.0) + 1e-4);
    pos += dir * burst * uScatter * (0.4 + aRand.w) * uScaleInv;

    // always-on roaming; one dot in ten wanders much further from its spot
    float amp = (0.025 + step(0.9, aRand.w) * 0.2) * uWander * uScaleInv;
    pos += vec3(
      sin(uTime * (0.35 + aRand.y * 0.5) + aRand.x * 40.0),
      cos(uTime * (0.30 + aRand.z * 0.5) + aRand.y * 40.0),
      sin(uTime * 0.4 + aRand.z * 30.0) * 0.5
    ) * amp;

    // cursor / touch push
    vec2 d = pos.xy - uMouse.xy;
    float force = smoothstep(1.4 * uScaleInv, 0.0, length(d)) * uMouseStrength;
    pos.xy += normalize(d + 1e-4) * force * 0.6 * uScaleInv;

    vColor = mix(aCFrom, aCTo, e);
    vec4 mv = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = uSize * (0.75 + aRand.w * 0.5) * uPixelRatio * (19.0 / -mv.z);
    vAlpha = 0.85 + 0.15 * aRand.z;
  }
`;

const fragment = /* glsl */ `
  uniform float uOpacity;
  varying vec3  vColor;
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    if (d > 0.5) discard;
    gl_FragColor = vec4(vColor, smoothstep(0.5, 0.3, d) * vAlpha * uOpacity);
  }
`;

// Embers: sparks and ash that keep rising off the current formation.
const emberVertex = /* glsl */ `
  attribute vec3 aFrom;
  attribute vec3 aTo;
  attribute vec3 aCFrom;
  attribute vec3 aCTo;
  attribute vec4 aSeed;
  uniform float uProgress;
  uniform float uTime;
  uniform float uScaleInv;
  uniform float uSize;
  uniform float uPixelRatio;
  uniform float uEmber;
  varying vec3  vColor;
  varying float vAlpha;
  ${EASE_GLSL}

  void main() {
    float e = easeInOut(clamp((uProgress - aSeed.x * 0.35) / 0.65, 0.0, 1.0));
    vec3 base = mix(aFrom, aTo, e);
    float life = fract(uTime * (0.05 + aSeed.y * 0.09) + aSeed.z);
    float rise = life * (1.2 + aSeed.w * 3.2);
    float sway = sin(uTime * (0.5 + aSeed.x) + aSeed.y * 30.0) * 0.3 * life + (aSeed.w - 0.5) * life * 0.9;
    vec3 pos = base + vec3(sway, rise, (aSeed.x - 0.5) * life) * uScaleInv;

    vec3 c = mix(aCFrom, aCTo, e);
    vec3 ember = mix(vec3(1.0, 0.42, 0.1), vec3(1.0, 0.85, 0.4), aSeed.y);
    vColor = aSeed.w < 0.3 ? mix(c, vec3(0.6), 0.6) : mix(c, ember, 0.6);
    vAlpha = smoothstep(0.0, 0.12, life) * (1.0 - life) * uEmber;

    vec4 mv = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = uSize * (0.9 + aSeed.w * 1.8) * (1.0 - life * 0.45) * uPixelRatio * (19.0 / -mv.z);
  }
`;

const emberFragment = /* glsl */ `
  varying vec3  vColor;
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    if (d > 0.5) discard;
    gl_FragColor = vec4(vColor, smoothstep(0.5, 0.0, d) * vAlpha);
  }
`;

// Background dust: always on screen, behind every formation, slowly rising and twinkling.
const dustVertex = /* glsl */ `
  attribute vec4 aSeed;
  uniform float uTime;
  uniform vec2  uView;
  uniform float uSize;
  uniform float uPixelRatio;
  uniform float uDust;
  uniform vec3  uTint;
  uniform float uTintAmt;
  varying vec3  vColor;
  varying float vAlpha;
  void main() {
    float fy = fract(aSeed.y + uTime * (0.004 + aSeed.z * 0.008));
    float fx = fract(aSeed.x + uTime * 0.002 * (aSeed.w - 0.5));
    vec3 pos = vec3(
      (fx - 0.5) * uView.x + sin(uTime * 0.25 + aSeed.y * 20.0) * 0.25,
      (fy - 0.5) * uView.y,
      (aSeed.z - 0.5) * 3.0
    );
    float twinkle = 0.55 + 0.45 * sin(uTime * (0.6 + aSeed.z * 1.8) + aSeed.x * 50.0);
    float edge = smoothstep(0.0, 0.08, fy) * smoothstep(1.0, 0.9, fy);
    vAlpha = (0.25 + 0.55 * aSeed.w) * twinkle * edge * uDust;
    vColor = mix(vec3(0.78, 0.76, 0.72), vec3(1.0, 0.78, 0.35), step(0.86, aSeed.w));
    vColor = mix(vColor, uTint, uTintAmt * (0.35 + 0.65 * aSeed.x));
    vec4 mv = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = uSize * (0.6 + aSeed.w * 0.9) * uPixelRatio * (19.0 / -mv.z);
  }
`;

const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const lerp = (a, b, t) => a + (b - a) * t;

/** Dot budget per device: more dots = sharper characters, scaled down for phones and weak hardware. */
export function pickParticleCount(width = window.innerWidth) {
  const cores = navigator.hardwareConcurrency || 4;
  const weak = cores <= 4 || (navigator.deviceMemory || 8) <= 4;
  if (width < 640) return weak ? 11000 : 16000;
  if (width < 1024) return weak ? 18000 : 26000;
  return weak ? 28000 : 42000;
}

export class ParticleEngine {
  constructor(container, { count, reducedMotion = false, brand }) {
    this.container = container;
    this.count = count;
    this.brand = brand;
    this.reduced = reducedMotion;
    this.shapes = {};
    this.loading = {};

    // throws when WebGL is unavailable — the caller shows static artwork instead
    this.renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, window.innerWidth < 768 ? 1.5 : 2));
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.domElement.style.cssText = 'position:absolute;inset:0;display:block;width:100%;height:100%';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
    this.camera.position.z = 19;
    this.resize();

    const f = (this.shapes.field = fieldShape(count, this.visW * 1.1, this.visH * 1.1));
    this.rand = new Float32Array(count * 4).map(() => Math.random());
    this.from = new Float32Array(f.pos);
    this.to = new Float32Array(f.pos);
    this.cFrom = new Float32Array(f.col);
    this.cTo = new Float32Array(f.col);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(f.pos), 3));
    g.setAttribute('aFrom', new THREE.BufferAttribute(this.from, 3));
    g.setAttribute('aTo', new THREE.BufferAttribute(this.to, 3));
    g.setAttribute('aCFrom', new THREE.BufferAttribute(this.cFrom, 3));
    g.setAttribute('aCTo', new THREE.BufferAttribute(this.cTo, 3));
    g.setAttribute('aRand', new THREE.BufferAttribute(this.rand, 4));
    this.geometry = g;

    const mobile = window.innerWidth < 768;
    // shared uniforms: both layers morph and drift in step
    const shared = {
      uProgress: { value: 1 },
      uTime: { value: 0 },
      uScaleInv: { value: 1 },
      uPixelRatio: { value: this.renderer.getPixelRatio() },
    };
    this.uniforms = {
      ...shared,
      uScatter: { value: 1.6 },
      uWander: { value: 1 },
      uMouse: { value: new THREE.Vector3(99, 99, 0) },
      uMouseStrength: { value: 0 },
      uSize: { value: mobile ? 1.85 : 1.45 },
      uOpacity: { value: 1 },
    };
    this.material = new THREE.ShaderMaterial({ vertexShader: vertex, fragmentShader: fragment, uniforms: this.uniforms, transparent: true, depthWrite: false });
    this.points = new THREE.Points(g, this.material);
    this.points.frustumCulled = false;

    // ember layer: a subset of dots that endlessly float up and fade like ash from a fire
    const ne = (this.emberCount = mobile ? 700 : 1600);
    this.emberIdx = Uint32Array.from({ length: ne }, () => Math.floor(Math.random() * count));
    this.eFrom = new Float32Array(ne * 3);
    this.eTo = new Float32Array(ne * 3);
    this.eCFrom = new Float32Array(ne * 3);
    this.eCTo = new Float32Array(ne * 3);
    const eg = new THREE.BufferGeometry();
    eg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(ne * 3), 3));
    eg.setAttribute('aFrom', new THREE.BufferAttribute(this.eFrom, 3));
    eg.setAttribute('aTo', new THREE.BufferAttribute(this.eTo, 3));
    eg.setAttribute('aCFrom', new THREE.BufferAttribute(this.eCFrom, 3));
    eg.setAttribute('aCTo', new THREE.BufferAttribute(this.eCTo, 3));
    eg.setAttribute('aSeed', new THREE.BufferAttribute(new Float32Array(ne * 4).map(() => Math.random()), 4));
    this.emberGeometry = eg;
    this.emberUniforms = { ...shared, uSize: { value: mobile ? 2.6 : 2.2 }, uEmber: { value: 0 } };
    this.emberMaterial = new THREE.ShaderMaterial({
      vertexShader: emberVertex, fragmentShader: emberFragment, uniforms: this.emberUniforms,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    this.embers = new THREE.Points(eg, this.emberMaterial);
    this.embers.frustumCulled = false;
    this.syncEmbers();

    // dust layer lives in screen space (outside the group) so it never follows a formation
    const nd = mobile ? 650 : 1700;
    const dg = new THREE.BufferGeometry();
    dg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(nd * 3), 3));
    dg.setAttribute('aSeed', new THREE.BufferAttribute(new Float32Array(nd * 4).map(() => Math.random()), 4));
    this.dustGeometry = dg;
    this.dustUniforms = {
      uTime: shared.uTime,
      uPixelRatio: shared.uPixelRatio,
      uView: { value: new THREE.Vector2(this.visW * 1.1, this.visH * 1.1) },
      uSize: { value: mobile ? 2.2 : 1.8 },
      uDust: { value: 1 },
      uTint: { value: new THREE.Color('#ffc400') },
      uTintAmt: { value: 0 },
    };
    this.dustMaterial = new THREE.ShaderMaterial({ vertexShader: dustVertex, fragmentShader: emberFragment, uniforms: this.dustUniforms, transparent: true, depthWrite: false });
    this.dust = new THREE.Points(dg, this.dustMaterial);
    this.dust.frustumCulled = false;
    this.scene.add(this.dust);

    this.group = new THREE.Group();
    this.group.add(this.points, this.embers);
    this.scene.add(this.group);

    this.current = 'field';
    this.anchor = null;
    this.fitTarget = null;
    this.wanted = null;
    this.progress = 1;
    this.duration = this.reduced ? 0.01 : 1.9;
    this.scale = 1;
    this.flight = 0;
    this.pointer = { x: 0, y: 0, active: false };
    this.clock = new THREE.Clock();

    this.onPointer = (e) => {
      this.pointer.x = e.clientX;
      this.pointer.y = e.clientY;
      this.pointer.active = e.pointerType === 'mouse';
    };
    this.onLeave = () => { this.pointer.active = false; };
    window.addEventListener('pointermove', this.onPointer, { passive: true });
    document.documentElement.addEventListener('pointerleave', this.onLeave);
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(container);
    this.onVisibility = () => this.loop();
    document.addEventListener('visibilitychange', this.onVisibility);
    this.tick = this.tick.bind(this);
    this.loop();
  }

  ensure(key) {
    if (this.shapes[key]) return Promise.resolve(this.shapes[key]);
    const load = () => loadShape(key, this.count, this.brand, this.count > 24000 ? 820 : 600);
    // one retry covers a worker that failed mid-job (sampling then runs on the main thread)
    this.loading[key] ||= load().catch(load).then((s) => (this.shapes[key] = s));
    return this.loading[key];
  }

  /** Loads remaining shapes one at a time in the background so later morphs are instant. */
  preload(keys) {
    keys.reduce((p, k) => p.then(() => this.ensure(k).catch(() => null)), Promise.resolve());
  }

  syncEmbers() {
    const idx = this.emberIdx;
    for (let i = 0; i < idx.length; i++) {
      for (let k = 0; k < 3; k++) {
        const j = idx[i] * 3 + k;
        this.eFrom[i * 3 + k] = this.from[j];
        this.eTo[i * 3 + k] = this.to[j];
        this.eCFrom[i * 3 + k] = this.cFrom[j];
        this.eCTo[i * 3 + k] = this.cTo[j];
      }
    }
    for (const n of ['aFrom', 'aTo', 'aCFrom', 'aCTo']) this.emberGeometry.attributes[n].needsUpdate = true;
  }

  /** Form `key` inside `anchor` (an element); `'field'` with no anchor scatters the dots as dust. */
  async setTarget(key, anchor = null) {
    this.wanted = key;
    let shape;
    try { shape = await this.ensure(key); } catch (e) { console.warn(e); return; }
    if (this.wanted !== key || this.disposed) return;
    if (anchor !== this.anchor) this.flight = 1.4;
    this.anchor = anchor;
    if (key === this.current) return;

    // snapshot the formation as it looks now, so an interrupted morph continues smoothly
    const p = this.progress;
    if (p < 1) {
      for (let i = 0; i < this.count; i++) {
        const e = ease(Math.min(1, Math.max(0, (p - this.rand[i * 4] * 0.35) / 0.65)));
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
    this.to.set(shape.pos);
    this.cTo.set(shape.col);
    for (const n of ['aFrom', 'aTo', 'aCFrom', 'aCTo']) this.geometry.attributes[n].needsUpdate = true;
    this.syncEmbers();
    this.current = key;
    this.fitTarget = key === 'field' ? null : shape;
    this.progress = 0;
  }

  resize() {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.vw = w;
    this.vh = h;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.visH = 2 * this.camera.position.z * Math.tan(THREE.MathUtils.degToRad(17.5));
    this.visW = this.visH * this.camera.aspect;
    this.dustUniforms?.uView.value.set(this.visW * 1.1, this.visH * 1.1);
    if (this.shapes?.field) this.shapes.field = fieldShape(this.count, this.visW * 1.1, this.visH * 1.1);
  }

  loop() {
    const run = !document.hidden && !this.disposed;
    if (run && !this.raf) { this.clock.getDelta(); this.raf = requestAnimationFrame(this.tick); }
    if (!run && this.raf) { cancelAnimationFrame(this.raf); this.raf = 0; }
  }

  /** Mild neon tint for the background dust; `null` returns it to neutral. */
  setTint(hex) {
    this.tintTarget = hex ? new THREE.Color(hex) : null;
  }

  /** If the device can't keep ~35fps, render at a lower pixel ratio (once). */
  adapt(raw) {
    if (this.adapted || document.hidden) return;
    this.frames = (this.frames || 0) + 1;
    this.slow = (this.slow || 0) + (raw > 0.028 ? 1 : 0);
    if (this.frames < 120) return;
    if (this.slow > 60 && this.renderer.getPixelRatio() > 1) {
      this.renderer.setPixelRatio(1);
      this.uniforms.uPixelRatio.value = 1;
      this.resize();
    }
    this.adapted = true;
  }

  /** Where the formation should sit, in world units, for the current anchor. */
  target() {
    const fit = this.fitTarget;
    if (!fit || !this.anchor) return { x: 0, y: 0, s: 1 };
    const r = this.anchor.getBoundingClientRect();
    if (!r.width || !r.height) return { x: 0, y: 0, s: 1 };
    const bw = (r.width / this.vw) * this.visW;
    const bh = (r.height / this.vh) * this.visH;
    return {
      x: ((r.left + r.width / 2) / this.vw - 0.5) * this.visW,
      y: -((r.top + r.height / 2) / this.vh - 0.5) * this.visH,
      s: Math.min((bw * 0.95) / fit.w, (bh * 0.95) / fit.h),
    };
  }

  tick() {
    this.raf = requestAnimationFrame(this.tick);
    const raw = this.clock.getDelta();
    const dt = Math.min(raw, 0.05);
    this.adapt(raw);
    if (!this.reduced) this.uniforms.uTime.value += dt;
    // morphs follow wall-clock time so slow devices still finish on time
    if (this.progress < 1) this.progress = Math.min(1, this.progress + Math.min(raw, 0.25) / this.duration);
    this.uniforms.uProgress.value = this.progress;
    this.flight = Math.max(0, this.flight - dt);

    // glide toward the anchor: slower while flying to a new section, snappier while just scrolling
    const t = this.target();
    const k = 1 - Math.pow(this.flight > 0 ? 0.02 : 0.00002, dt);
    const g = this.group;
    g.position.x = lerp(g.position.x, t.x, k);
    g.position.y = lerp(g.position.y, t.y, k);
    this.scale = lerp(this.scale, t.s, k);
    g.scale.setScalar(this.scale);
    const inv = 1 / Math.max(this.scale, 0.05);
    this.uniforms.uScaleInv.value = inv;

    const field = this.current === 'field';
    const kk = 1 - Math.pow(0.05, dt);
    this.uniforms.uWander.value = lerp(this.uniforms.uWander.value, field ? 9 : 1, kk);
    const tint = this.dustUniforms.uTint.value;
    if (this.tintTarget) tint.lerp(this.tintTarget, kk * 0.6);
    this.dustUniforms.uTintAmt.value = lerp(this.dustUniforms.uTintAmt.value, this.tintTarget ? 0.75 : 0, kk * 0.6);
    this.emberUniforms.uEmber.value = lerp(this.emberUniforms.uEmber.value, this.reduced ? 0 : field ? 0.35 : 1, kk);

    // pointer in the group's local space
    const live = this.pointer.active && !this.reduced;
    const mx = (this.pointer.x / this.vw - 0.5) * this.visW;
    const my = -(this.pointer.y / this.vh - 0.5) * this.visH;
    this.uniforms.uMouse.value.set((mx - g.position.x) * inv, (my - g.position.y) * inv, 0);
    this.uniforms.uMouseStrength.value = lerp(this.uniforms.uMouseStrength.value, live && !field ? 1 : 0, kk);
    g.rotation.y = lerp(g.rotation.y, live ? ((mx - g.position.x) / this.visW) * 0.25 : 0, kk);

    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    window.removeEventListener('pointermove', this.onPointer);
    document.documentElement.removeEventListener('pointerleave', this.onLeave);
    document.removeEventListener('visibilitychange', this.onVisibility);
    this.ro.disconnect();
    this.geometry.dispose();
    this.material.dispose();
    this.emberGeometry.dispose();
    this.emberMaterial.dispose();
    this.dustGeometry.dispose();
    this.dustMaterial.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
