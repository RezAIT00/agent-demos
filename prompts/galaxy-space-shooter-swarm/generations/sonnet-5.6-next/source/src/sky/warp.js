// D2 warp tunnel: engine.warp = { start(), stop(), progress (0..1), active }. A camera-aligned far-pass sphere draws hyperspace streaks + a light tunnel
// over the far pass only (the ship in the mid/near passes stays crisp on top). Also drives engine.post.fx.warp (guarded - WP-A adds the hook).
import * as THREE from 'three';
import { LAYER_FAR_ONLY } from '../core/engine.js';
import { NOISE_GLSL } from './glsl.js';

const VS = /* glsl */ `
varying vec3 vDir;
void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

const FS = /* glsl */ `
precision highp float;
varying vec3 vDir;
uniform float uProg, uTime, uFlash;
uniform vec3 uTintA, uTintB;
${NOISE_GLSL}

vec3 streaks(vec2 xy, float r, float a, float tt) {
  vec3 acc = vec3(0.0);
  for (int L = 0; L < 3; L++) {
    float fl = float(L);
    float K = 52.0 + 48.0 * fl;
    float id = floor((a / 6.2831853 + 0.5) * K);
    float loc = fract((a / 6.2831853 + 0.5) * K);
    float h1 = sk_h12(vec2(id, fl * 7.0 + 1.0));
    float h2 = sk_h12(vec2(id + 13.0, fl * 3.0 + 5.0));
    float h3 = sk_h12(vec2(id + 29.0, fl * 5.0 + 2.0));
    float c = 0.25 + 0.5 * h1;
    float lateral = abs(loc - c) * (6.2831853 * r / K);
    float width = 0.0011 + 0.0007 * fl;
    float line = smoothstep(width, 0.0, lateral);
    float rho = 0.25 + 1.1 * h2;
    float z = rho / max(r, 1e-4);
    const float ZM = 26.0;
    float v = (2.2 + 2.0 * h3) * (0.6 + 1.8 * uProg);
    float zs = fract(h3 * 7.31 - tt * v / ZM) * ZM;
    float dz = (0.6 + 5.5 * uProg * uProg) * (0.7 + 0.6 * h1);
    float m = mod(z - zs + ZM, ZM);
    float u = m / dz;
    float head = (1.0 - smoothstep(0.0, 1.0, u)) * step(u, 1.0);
    float tail = pow(1.0 - clamp(u, 0.0, 1.0), 1.6);
    float amp = head * tail * line;
    float fade = smoothstep(0.03, 0.25, r);
    vec3 hue = mix(uTintA, uTintB, h2);
    vec3 col = mix(hue, vec3(1.0), 0.10 + 0.45 * (1.0 - clamp(u, 0.0, 1.0)));
    acc += col * amp * fade * (9.0 + 8.0 * h1);
  }
  return acc;
}

void main() {
  vec3 d = normalize(vDir);
  float zf = -d.z;
  if (zf < 0.015) discard;
  vec2 xy = d.xy / zf;
  float r = length(xy);
  float a = atan(xy.y, xy.x);
  float tt = uTime;
  vec3 col = streaks(xy, r, a, tt);
  // light tunnel: flowing noise walls, brighter toward the vanishing point
  float depth = 1.0 / (r + 0.12);
  float n1 = sk_fbm(vec3(cos(a) * 1.6, sin(a) * 1.6, depth * 1.7 - tt * (2.5 + 6.0 * uProg)), 3);
  float n2 = sk_fbm(vec3(cos(a + 1.3) * 3.2, sin(a + 1.3) * 3.2, depth * 3.4 - tt * 5.0 + 9.0), 2);
  float wall = smoothstep(0.35, 0.85, n1) * (0.5 + 0.8 * n2);
  vec3 wcol = mix(uTintA, uTintB, smoothstep(0.3, 0.8, n2));
  float core = exp(-r * 2.1);
  col += wcol * wall * (0.10 + 1.7 * core) * (0.6 + 1.4 * wall);
  col += mix(uTintA * 1.2, vec3(0.9, 0.95, 1.0), core) * core * core * (0.5 + 2.2 * uProg);
  vec3 flashC = vec3(1.0) * uFlash * (0.3 + 2.4 * core);
  float A = clamp(uProg * (0.68 + 0.30 * smoothstep(0.1, 1.0, r)) + uFlash * 0.7, 0.0, 0.98);
  gl_FragColor = vec4(col * uProg + flashC, A);
}`;

export class WarpTunnel {
  constructor(engine) {
    this.engine = engine; this.order = 88;
    this.progress = 0; this.target = 0; this.active = false;
    this.tIn = 1.1; this.tOut = 0.8; this.flash = 0; this._prev = 0;
    this.mat = new THREE.ShaderMaterial({
      vertexShader: VS, fragmentShader: FS,
      uniforms: { uProg: { value: 0 }, uTime: engine.shared.uTime, uFlash: { value: 0 }, uTintA: { value: new THREE.Vector3(0.25, 0.55, 1.0) }, uTintB: { value: new THREE.Vector3(0.75, 0.35, 1.0) } },
      side: THREE.BackSide, transparent: true, depthTest: false, depthWrite: false, toneMapped: false,
      blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
    });
    this.mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 2), this.mat);
    this.mesh.scale.setScalar(1e9);
    this.mesh.frustumCulled = false; this.mesh.layers.set(LAYER_FAR_ONLY); this.mesh.renderOrder = 1000; this.mesh.visible = false;
    engine.scene.add(this.mesh);
    engine.addSystem(this);
  }
  /** begin the jump: tunnel spools up over ~1.1 s. opts: { tintA:[r,g,b], tintB:[r,g,b], seconds } */
  start(opts = {}) {
    this.target = 1; this.active = true; this.flash = Math.max(this.flash, 0.5);
    if (opts.seconds) this.tIn = opts.seconds;
    if (opts.tintA) this.mat.uniforms.uTintA.value.set(...opts.tintA);
    if (opts.tintB) this.mat.uniforms.uTintB.value.set(...opts.tintB);
    this.engine.emit && this.engine.emit('warp:tunnel', { on: true });
  }
  /** end the jump (arrival): tunnel collapses over ~0.8 s with a flash */
  stop() { this.target = 0; this.flash = 1; this.engine.emit && this.engine.emit('warp:tunnel', { on: false }); }
  /** jump straight to a state (capture / tests) */
  set(p) { this.progress = p; this.target = p; this.active = p > 0; }

  update(dt) {
    const rate = this.target > this.progress ? 1 / Math.max(this.tIn, 0.05) : 1 / Math.max(this.tOut, 0.05);
    if (this.progress < this.target) this.progress = Math.min(this.target, this.progress + dt * rate);
    else if (this.progress > this.target) this.progress = Math.max(this.target, this.progress - dt * rate);
    this.flash = Math.max(0, this.flash - dt * 2.2);
    this.active = this.progress > 0.002 || this.target > 0;
    const fx = this.engine.post && this.engine.post.fx;
    if (fx) fx.warp = this.progress;
  }
  sync(engine) {
    this.mesh.visible = this.progress > 0.002 || this.flash > 0.01;
    this.mesh.quaternion.copy(engine.camQuat);       // object space == view space
    this.mat.uniforms.uProg.value = this.progress;
    this.mat.uniforms.uFlash.value = this.flash;
  }
  dispose() { this.engine.scene.remove(this.mesh); this.mat.dispose(); this.engine.removeSystem(this); }
}
