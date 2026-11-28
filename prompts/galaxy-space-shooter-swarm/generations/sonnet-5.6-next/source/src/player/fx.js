// WP-F visuals owned by the player: (1) speed dust (camera-anchored streaks that make velocity readable in empty space),
// (2) reentry: plasma shell (bow shock halo) + wing-tip heat trails + ember streak field, all additive HDR driven by ship.heat.
// Camera-relative maths only; no per-frame allocations. Trails are analytic (straight, along -velocity) so they stay tidy at any speed.
import * as THREE from 'three';
import { mulberry32 } from '../core/rng.js';
import { clamp, sat, smooth } from './player.js';

const V3 = THREE.Vector3, Q4 = THREE.Quaternion;
const _a = new V3(), _b = new V3(), _c = new V3(), _d = new V3(), _e1 = new V3(), _e2 = new V3(), _q = new Q4();
const NEG_Z = new V3(0, 0, -1);

const SHELL_VS = /* glsl */ `
varying vec3 vP; varying vec3 vN; varying vec3 vV;
void main() {
  vP = position; vN = normalize(normalMatrix * normal);
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vV = -mv.xyz;
  gl_Position = projectionMatrix * mv;
}`;
const SHELL_FS = /* glsl */ `
precision highp float;
uniform float uTime; uniform float uHeat;
varying vec3 vP; varying vec3 vN; varying vec3 vV;
float h31(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float vnoise(vec3 x) {
  vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm(vec3 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++) { s += a * vnoise(p); p = p * 2.07 + 11.3; a *= 0.5; } return s; }
void main() {
  vec3 N = normalize(vN), V = normalize(vV);
  float ndv = abs(dot(N, V));
  float rim = pow(1.0 - ndv, 2.6);
  // turbulence streams backwards (+z in shell space; shell -Z = direction of travel)
  vec3 q = vec3(vP.x * 4.0, vP.y * 4.0, vP.z * 1.1 - uTime * 6.5);
  float flow = 0.55 * fbm(q) + 0.45 * fbm(q * vec3(2.1, 2.1, 0.5) + vec3(3.1, 7.7, -uTime * 10.0));
  float front = smoothstep(0.7, -0.9, vP.z);               // the bow side is the hottest
  float tail = 1.0 - smoothstep(0.2, 1.0, vP.z);
  float sheath = rim * (0.25 + 1.6 * flow) * (0.35 + 1.1 * front);
  float nose = smoothstep(-0.25, -0.95, vP.z) * (0.35 + 0.9 * flow) * pow(ndv, 0.6);
  float e = (sheath + 0.6 * nose) * tail;
  vec3 hot = vec3(22.0, 12.0, 4.5), mid = vec3(9.0, 3.0, 0.7), edge = vec3(2.6, 0.55, 0.12);
  vec3 col = mix(edge, mid, smoothstep(0.05, 0.5, e));
  col = mix(col, hot, smoothstep(0.5, 1.3, e));
  float a = e * (0.30 * uHeat + 1.5 * uHeat * uHeat);
  gl_FragColor = vec4(col * a, 1.0);
}`;

const N_DUST = 640, DUST_L = 560;
const N_TRAIL = 36, N_RIB = 3;
const N_EMBER = 260, EMBER_LZ = 300;

export class PlayerFx {
  constructor(player) {
    this.p = player; this.engine = player.engine; this.t = 0;
    const scene = this.engine.scene;
    // ---- dust ----
    const rng = mulberry32(0xd057);
    this.dustBase = new Float64Array(N_DUST * 3);
    for (let i = 0; i < N_DUST * 3; i++) this.dustBase[i] = rng() * DUST_L;
    this.dustPos = new Float32Array(N_DUST * 2 * 3);
    this.dustCol = new Float32Array(N_DUST * 2 * 3);
    const dg = new THREE.BufferGeometry();
    dg.setAttribute('position', new THREE.BufferAttribute(this.dustPos, 3).setUsage(THREE.DynamicDrawUsage));
    dg.setAttribute('color', new THREE.BufferAttribute(this.dustCol, 3).setUsage(THREE.DynamicDrawUsage));
    dg.boundingSphere = new THREE.Sphere(new V3(), DUST_L);
    this.dustMat = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    this.dust = new THREE.LineSegments(dg, this.dustMat);
    this.dust.frustumCulled = true; this.dust.renderOrder = 5;
    scene.add(this.dust);
    // ---- plasma shell ----
    this.shellMat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uHeat: { value: 0 } }, vertexShader: SHELL_VS, fragmentShader: SHELL_FS,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false,
    });
    this.shell = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 28), this.shellMat);
    this.shell.visible = false; this.shell.renderOrder = 6;
    scene.add(this.shell);
    // ---- heat trails (3 ribbons from the wing tips / nose) ----
    this.ribOff = [new V3(0, 0.4, -3), new V3(-8, 0.2, 3), new V3(8, 0.2, 3)];
    const verts = N_RIB * N_TRAIL * 2;
    this.ribPos = new Float32Array(verts * 3); this.ribCol = new Float32Array(verts * 4);
    const idx = [];
    for (let r = 0; r < N_RIB; r++) for (let i = 0; i < N_TRAIL - 1; i++) { const a = (r * N_TRAIL + i) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    const rg = new THREE.BufferGeometry();
    rg.setAttribute('position', new THREE.BufferAttribute(this.ribPos, 3).setUsage(THREE.DynamicDrawUsage));
    rg.setAttribute('color', new THREE.BufferAttribute(this.ribCol, 4).setUsage(THREE.DynamicDrawUsage));
    rg.setIndex(idx);
    rg.boundingSphere = new THREE.Sphere(new V3(), 1200);
    this.ribMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
    this.ribbon = new THREE.Mesh(rg, this.ribMat);
    this.ribbon.visible = false; this.ribbon.renderOrder = 6; this.ribbon.frustumCulled = true;
    scene.add(this.ribbon);
    // ---- embers (streak particles streaming past the ship) ----
    const r2 = mulberry32(0xe3be7);
    this.emA = new Float32Array(N_EMBER * 4); // angle, radius, z0, speed-variation
    for (let i = 0; i < N_EMBER; i++) { const u = r2(); this.emA[i * 4] = r2() * Math.PI * 2; this.emA[i * 4 + 1] = 5 + 26 * u * u; this.emA[i * 4 + 2] = r2() * EMBER_LZ; this.emA[i * 4 + 3] = 0.6 + 0.8 * r2(); }
    this.emPos = new Float32Array(N_EMBER * 6); this.emCol = new Float32Array(N_EMBER * 6);
    const eg = new THREE.BufferGeometry();
    eg.setAttribute('position', new THREE.BufferAttribute(this.emPos, 3).setUsage(THREE.DynamicDrawUsage));
    eg.setAttribute('color', new THREE.BufferAttribute(this.emCol, 3).setUsage(THREE.DynamicDrawUsage));
    eg.boundingSphere = new THREE.Sphere(new V3(), 400);
    this.emMat = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    this.embers = new THREE.LineSegments(eg, this.emMat);
    this.embers.visible = false; this.embers.renderOrder = 7;
    scene.add(this.embers);
  }

  dispose() {
    for (const o of [this.dust, this.shell, this.ribbon, this.embers]) { o.removeFromParent(); o.geometry.dispose(); }
    this.dustMat.dispose(); this.shellMat.dispose(); this.ribMat.dispose(); this.emMat.dispose();
  }

  update(dt) { if (dt > 0) this.t += dt; }

  /** Velocity of the CAMERA through the dust (universe frame minus the reference-body carry). Dust streaks show the camera's own motion: a camera that does not
   *  ride with the ship (flythrough, kill cam, flyby...) sees none; a chase camera sees the ship's velocity. Camera cuts (huge jumps) are ignored. */
  _camVelocity(engine, s, cam) {
    if (!this.camVel) { this.camVel = new V3(); this.prevCam = new V3().copy(cam); }
    const dt = engine.dt;
    if (dt > 1e-6) {
      _a.copy(cam).sub(this.prevCam).sub(this.p.carry).multiplyScalar(1 / dt);
      if (_a.length() < Math.max(s.speed * 2.5, 300) + 600) this.camVel.lerp(_a, 0.5); else this.camVel.multiplyScalar(0.7);
    }
    this.prevCam.copy(cam);
  }

  sync(engine) {
    const s = this.p.ship, cam = engine.camPos;
    this._camVelocity(engine, s, cam);
    this._syncDust(engine, s, cam);
    this._syncReentry(engine, s, cam);
  }

  _syncDust(engine, s, cam) {
    const spd = this.camVel.length();
    let vis = smooth(25, 160, spd) * (1 - smooth(1200, 4000, spd)) * (1 - sat(s.density * 5)) * (s.mode === 'landed' || s.mode === 'dead' ? 0 : 1);
    if (this.p.camera && this.p.camera.mode === 'cinematic') vis *= 0.6;
    this.dust.visible = vis > 0.01;
    if (!this.dust.visible) return;
    const L = DUST_L, hl = L * 0.5, B = this.dustBase, P = this.dustPos, C = this.dustCol;
    const len = clamp(spd * 0.011, 0.4, 18);
    _b.copy(this.camVel); if (spd > 1e-3) _b.multiplyScalar(-1 / spd);   // streak direction = opposite of the camera's velocity
    const bright = 1.3 * vis;
    for (let i = 0; i < N_DUST; i++) {
      let dx = B[i * 3] - cam.x, dy = B[i * 3 + 1] - cam.y, dz = B[i * 3 + 2] - cam.z;
      dx -= L * Math.floor(dx / L + 0.5); dy -= L * Math.floor(dy / L + 0.5); dz -= L * Math.floor(dz / L + 0.5);
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      const f = smooth(4, 40, d) * (1 - smooth(hl * 0.62, hl, d));
      const o = i * 6, b = bright * f;
      P[o] = dx; P[o + 1] = dy; P[o + 2] = dz;
      P[o + 3] = dx + _b.x * len; P[o + 4] = dy + _b.y * len; P[o + 5] = dz + _b.z * len;
      C[o] = 0.55 * b; C[o + 1] = 0.75 * b; C[o + 2] = 1.0 * b; C[o + 3] = 0; C[o + 4] = 0; C[o + 5] = 0;
    }
    this.dust.geometry.attributes.position.needsUpdate = true;
    this.dust.geometry.attributes.color.needsUpdate = true;
  }

  _syncReentry(engine, s, cam) {
    const heat = s.heat;
    const on = heat > 0.02 && s.mode !== 'landed';
    this.shell.visible = on; this.ribbon.visible = on; this.embers.visible = on;
    this.shellMat.uniforms.uTime.value = engine.time;
    this.shellMat.uniforms.uHeat.value = heat;
    if (!on) return;
    const m = this.p.model, L = (m && m.length) || 26, spd = s.speed;
    const vdir = _c;
    if (spd > 1) vdir.copy(s.vel).multiplyScalar(1 / spd); else vdir.set(0, 0, -1).applyQuaternion(s.quat);
    // ---- shell: ellipsoid around the ship, long axis along the flow ----
    _q.setFromUnitVectors(NEG_Z, vdir);
    this.shell.quaternion.copy(_q);
    const k = 0.9 + 0.3 * heat;
    this.shell.scale.set(L * 0.62 * k, L * 0.40 * k, L * 0.78 * k);
    _d.copy(s.pos).addScaledVector(vdir, -L * 0.04);
    engine.rel(_d, this.shell.position);
    // ---- ribbons ----
    const P = this.ribPos, C = this.ribCol;
    const Lt = clamp(50 + 0.012 * spd, 50, 380) * (0.55 + 0.45 * heat);
    const w0 = L * 0.05 * (0.5 + heat);
    for (let r = 0; r < N_RIB; r++) {
      _a.copy(this.ribOff[r]).multiplyScalar(L / 26).applyQuaternion(s.quat).add(s.pos);
      const sx = _a.x - cam.x, sy = _a.y - cam.y, sz = _a.z - cam.z;
      for (let i = 0; i < N_TRAIL; i++) {
        const u = i / (N_TRAIL - 1), dd = Lt * Math.pow(u, 1.5);
        const wob = Math.sin(this.t * 13 + u * 11 + r * 2.1) * 0.8 * u * L * 0.03;
        const px = sx - vdir.x * dd, py = sy - vdir.y * dd, pz = sz - vdir.z * dd;
        _b.set(px, py, pz);
        _e1.crossVectors(vdir, _b).normalize();               // side axis facing the camera
        const w = w0 * Math.pow(1 - u, 0.8) + wob * 0.2;
        const fade = Math.pow(1 - u, 1.4) * sat(i / 2) * heat;
        const base = (r * N_TRAIL + i) * 2;
        for (let side = 0; side < 2; side++) {
          const o = (base + side) * 3, sg = side ? -1 : 1;
          P[o] = px + _e1.x * w * sg; P[o + 1] = py + _e1.y * w * sg; P[o + 2] = pz + _e1.z * w * sg;
          const co = (base + side) * 4;
          C[co] = 10 * fade * (0.55 + 0.45 * (1 - u)); C[co + 1] = 3.4 * fade * (1 - 0.6 * u); C[co + 2] = 0.8 * fade * (1 - u); C[co + 3] = Math.min(1, fade * 1.6);
        }
      }
    }
    this.ribbon.geometry.attributes.position.needsUpdate = true;
    this.ribbon.geometry.attributes.color.needsUpdate = true;
    // ---- embers ----
    const EP = this.emPos, EC = this.emCol, A = this.emA;
    _e1.crossVectors(vdir, Math.abs(vdir.y) < 0.95 ? _a.set(0, 1, 0) : _a.set(1, 0, 0)).normalize();
    _e2.crossVectors(vdir, _e1);
    const vis = Math.min(spd, 320), slen = 5 + 20 * heat + 0.004 * Math.min(spd, 4000);
    const ox = s.pos.x - cam.x, oy = s.pos.y - cam.y, oz = s.pos.z - cam.z;
    for (let i = 0; i < N_EMBER; i++) {
      const ang = A[i * 4], rad = A[i * 4 + 1] * (L / 26), z0 = A[i * 4 + 2], sv = A[i * 4 + 3];
      let along = (z0 + this.t * vis * sv) % EMBER_LZ;                  // 0..EMBER_LZ streaming backwards
      const zc = along - EMBER_LZ * 0.28;                                // from 28% ahead of the ship to 72% behind
      const ca = Math.cos(ang) * rad, sa = Math.sin(ang) * rad;
      const hx = ox + _e1.x * ca + _e2.x * sa - vdir.x * zc, hy = oy + _e1.y * ca + _e2.y * sa - vdir.y * zc, hz = oz + _e1.z * ca + _e2.z * sa - vdir.z * zc;
      const o = i * 6, fadeIn = smooth(0, 25, along) * (1 - smooth(EMBER_LZ * 0.6, EMBER_LZ, along));
      const dc = Math.sqrt(hx * hx + hy * hy + hz * hz);
      const b = heat * fadeIn * (0.35 + 0.6 * sv) * smooth(5, 22, dc);   // never streak across the lens
      EP[o] = hx; EP[o + 1] = hy; EP[o + 2] = hz;
      EP[o + 3] = hx + vdir.x * slen * sv; EP[o + 4] = hy + vdir.y * slen * sv; EP[o + 5] = hz + vdir.z * slen * sv;
      EC[o] = 7 * b; EC[o + 1] = 2.6 * b; EC[o + 2] = 0.6 * b; EC[o + 3] = 0; EC[o + 4] = 0; EC[o + 5] = 0;
    }
    this.embers.geometry.attributes.position.needsUpdate = true;
    this.embers.geometry.attributes.color.needsUpdate = true;
  }
}
