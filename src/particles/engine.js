import * as THREE from 'three';
import { fieldShape, loadShape } from './shapes.js';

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
    float t = clamp((uProgress - aRand.x * 0.35) / 0.65, 0.0, 1.0);
    float e = easeInOut(t);
    vec3 pos = mix(aFrom, aTo, e);

    // dissolve: a soft outward drift mid-transition
    float burst = sin(3.14159265 * e);
    vec3 dir = normalize(vec3(aRand.y - 0.5, aRand.z - 0.5, (aRand.w - 0.5) * 2.0) + 1e-4);
    pos += dir * burst * uScatter * (0.4 + aRand.w);

    // gentle idle breathing
    pos += vec3(sin(uTime * 0.6 + aRand.x * 40.0), cos(uTime * 0.5 + aRand.y * 40.0), 0.0) * 0.012;

    // cursor / touch push
    vec2 d = pos.xy - uMouse.xy;
    float force = smoothstep(1.3, 0.0, length(d)) * uMouseStrength;
    pos.xy += normalize(d + 1e-4) * force * 0.55;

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

const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const lerp = (a, b, t) => a + (b - a) * t;

export function pickParticleCount(width = window.innerWidth) {
  const cores = navigator.hardwareConcurrency || 4;
  if (width < 640) return cores <= 4 ? 7000 : 9000;
  if (width < 1024) return 14000;
  return cores <= 4 ? 16000 : 22000;
}

/** WebGL particle portrait that lives inside `container` and morphs between image-based shapes. */
export class ParticleEngine {
  constructor(container, { count, reducedMotion = false, brand }) {
    this.container = container;
    this.count = count;
    this.brand = brand;
    this.reduced = reducedMotion;
    this.shapes = { field: fieldShape(count) };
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

    const f = this.shapes.field;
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

    this.uniforms = {
      uProgress: { value: 1 },
      uTime: { value: 0 },
      uScatter: { value: 1.4 },
      uMouse: { value: new THREE.Vector3(99, 99, 0) },
      uMouseStrength: { value: 0 },
      uSize: { value: window.innerWidth < 768 ? 2.3 : 1.9 },
      uPixelRatio: { value: this.renderer.getPixelRatio() },
      uOpacity: { value: 1 },
    };
    this.material = new THREE.ShaderMaterial({
      vertexShader: vertex,
      fragmentShader: fragment,
      uniforms: this.uniforms,
      transparent: true,
      depthWrite: false,
    });
    this.points = new THREE.Points(g, this.material);
    this.points.frustumCulled = false;
    this.group = new THREE.Group();
    this.group.add(this.points);
    this.scene.add(this.group);

    this.current = 'field';
    this.wanted = null;
    this.progress = 1;
    this.duration = this.reduced ? 0.01 : 1.8;
    this.scale = 1;
    this.pointer = { x: 0, y: 0, inside: false };
    this.visible = true;
    this.clock = new THREE.Clock();

    this.onPointer = (e) => {
      const r = container.getBoundingClientRect();
      this.pointer.x = ((e.clientX - r.left) / r.width) * 2 - 1;
      this.pointer.y = -((e.clientY - r.top) / r.height) * 2 + 1;
      this.pointer.inside = Math.abs(this.pointer.x) <= 1 && Math.abs(this.pointer.y) <= 1;
    };
    this.onLeave = () => { this.pointer.inside = false; };
    window.addEventListener('pointermove', this.onPointer, { passive: true });
    container.addEventListener('pointerleave', this.onLeave);
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(container);
    // stop rendering entirely while the hero is scrolled away or the tab is hidden
    this.io = new IntersectionObserver(([e]) => { this.visible = e.isIntersecting; this.loop(); });
    this.io.observe(container);
    this.onVisibility = () => this.loop();
    document.addEventListener('visibilitychange', this.onVisibility);
    this.tick = this.tick.bind(this);
    this.resize();
    this.loop();
  }

  ensure(key) {
    if (this.shapes[key]) return Promise.resolve(this.shapes[key]);
    this.loading[key] ||= loadShape(key, this.count, this.brand).then((s) => (this.shapes[key] = s));
    return this.loading[key];
  }

  /** Loads remaining shapes one at a time in the background so later morphs are instant. */
  preload(keys) {
    keys.reduce((p, k) => p.then(() => this.ensure(k).catch(() => null)), Promise.resolve());
  }

  async setShape(key) {
    this.wanted = key;
    let shape;
    try { shape = await this.ensure(key); } catch (e) { console.warn(e); return; }
    if (this.wanted !== key || key === this.current || this.disposed) return;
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
    this.current = key;
    this.progress = 0;
    this.fitTarget = shape;
    this.loop();
  }

  resize() {
    const w = this.container.clientWidth || 1;
    const h = this.container.clientHeight || 1;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.visH = 2 * this.camera.position.z * Math.tan(THREE.MathUtils.degToRad(17.5));
    this.visW = this.visH * this.camera.aspect;
  }

  loop() {
    const run = this.visible && !document.hidden && !this.disposed;
    if (run && !this.raf) { this.clock.getDelta(); this.raf = requestAnimationFrame(this.tick); }
    if (!run && this.raf) { cancelAnimationFrame(this.raf); this.raf = 0; }
  }

  tick() {
    this.raf = requestAnimationFrame(this.tick);
    const raw = this.clock.getDelta();
    const dt = Math.min(raw, 0.05);
    if (!this.reduced) this.uniforms.uTime.value += dt;
    // morphs follow wall-clock time so slow devices still finish on time
    if (this.progress < 1) this.progress = Math.min(1, this.progress + Math.min(raw, 0.25) / this.duration);
    this.uniforms.uProgress.value = this.progress;

    const s = this.fitTarget ? Math.min((this.visW * 0.94) / this.fitTarget.w, (this.visH * 0.92) / this.fitTarget.h) : 1;
    const k = 1 - Math.pow(0.002, dt);
    this.scale = lerp(this.scale, s, k);
    const g = this.group;
    g.scale.setScalar(this.scale);
    const live = this.pointer.inside && !this.reduced;
    g.rotation.y = lerp(g.rotation.y, live ? this.pointer.x * 0.12 : 0, k);
    g.rotation.x = lerp(g.rotation.x, live ? -this.pointer.y * 0.06 : 0, k);

    this.uniforms.uMouse.value.set((this.pointer.x * this.visW) / 2 / this.scale, (this.pointer.y * this.visH) / 2 / this.scale, 0);
    this.uniforms.uMouseStrength.value = lerp(this.uniforms.uMouseStrength.value, live ? 1 : 0, k * 0.5);

    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    window.removeEventListener('pointermove', this.onPointer);
    this.container.removeEventListener('pointerleave', this.onLeave);
    document.removeEventListener('visibilitychange', this.onVisibility);
    this.ro.disconnect();
    this.io.disconnect();
    this.geometry.dispose();
    this.material.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
