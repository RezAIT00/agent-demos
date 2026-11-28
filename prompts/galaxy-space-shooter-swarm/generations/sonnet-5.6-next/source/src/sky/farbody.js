// D2 farbody: cheap, exact, procedurally coloured sphere impostor for distant rocky planets / moons, with atmosphere limb glow, clouds, ocean glint,
// ice caps, lava glow, rings shadow. It hands over to the real Planet by cross-fading (shell sits just above the terrain, so no z-fight / pop).
import * as THREE from 'three';
import { Rng, hash32 } from '../core/rng.js';
import { PlanetImpostor } from './impostor.js';
import makeBakeWorker from './bake.worker.js?worker';

const SURFACE = /* glsl */ `
uniform vec3 uLandA, uLandB, uLandC, uSeaA, uSeaB, uIceCol, uCloudCol, uEmis, uOff;
uniform float uSeaLevel, uIceAmt, uCloudCov, uCrater, uCloudSpeed, uEmisAmt, uFreq, uSpec, uCrack;
uniform sampler2D tMap, tEmis;
uniform float uMapMix, uHasEmis, uSeaN;

vec3 asc_surface(vec3 n, vec3 pl, vec3 Prel, vec3 rd, vec3 L, vec3 E) {
  vec3 p = pl * uFreq + uOff;
  float h = sk_fbm(p, 6);
  float mnt = sk_fbm(p * 3.1 + 7.0, 4);
  float lat = abs(pl.y);
  float sea = uSeaLevel;
  float landM = sea > 0.0 ? smoothstep(sea - 0.012, sea + 0.014, h) : 1.0;
  float el = clamp((h - sea) / max(1.0 - sea, 0.05), 0.0, 1.0);
  float moist = sk_fbm(p * 1.7 + 13.0, 4);
  vec3 lowc = mix(uLandA, uLandB, smoothstep(0.25, 0.75, moist));
  vec3 land = mix(lowc, uLandC, smoothstep(0.5, 0.95, el + (mnt - 0.5) * 0.55));
  land *= 0.78 + 0.44 * sk_fbm(p * 8.0, 3);
  if (uCrater > 0.0) {
    float cr = sk_cell(pl * 9.0 + uOff * 0.3);
    float cr2 = sk_cell(pl * 24.0 + uOff * 0.7);
    float fl = smoothstep(0.32, 0.20, cr) * 0.5 + smoothstep(0.30, 0.18, cr2) * 0.3;
    float rim = smoothstep(0.30, 0.34, cr) * smoothstep(0.44, 0.34, cr);
    land *= 1.0 - uCrater * fl * 0.55;
    land += uCrater * rim * 0.05;
  }
  float dep = smoothstep(sea - 0.20, sea, h);
  vec3 seaC = mix(uSeaB, uSeaA, dep * dep);
  vec3 alb = mix(seaC, land, landM);
  float seaMask = (1.0 - landM) * step(0.001, sea);
  float cap = 1.0 - uIceAmt * 0.62 - 0.07 * (sk_noise(p * 5.0) - 0.5);
  float ice = smoothstep(cap, cap + 0.06, lat + 0.05 * (mnt - 0.5)) * step(0.001, uIceAmt);
  vec3 iceC = uIceCol * (0.82 + 0.3 * mnt);
  if (uCrack > 0.0) {
    float rg = 1.0 - abs(2.0 * sk_fbm(p * 3.0 + 2.0, 5) - 1.0);
    iceC = mix(iceC, iceC * vec3(0.35, 0.55, 0.95), smoothstep(0.86, 0.97, rg) * uCrack);
  }
  alb = mix(alb, iceC, ice);
  seaMask *= 1.0 - ice;
  // baked terrain map (WP-B's terrain function): real continents / oceans / poles / biomes -> seamless hand-over
  vec2 muv = vec2(atan(pl.z, pl.x) * 0.15915494 + 0.5, asin(clamp(pl.y, -1.0, 1.0)) * 0.31830989 + 0.5);
  float mapEm = 0.0;
  if (uMapMix > 0.001) {
    vec2 mdx = dFdx(muv), mdy = dFdy(muv);
    mdx.x -= floor(mdx.x + 0.5); mdy.x -= floor(mdy.x + 0.5);
    vec2 wuv = muv + (vec2(sk_noise(pl * 55.0), sk_noise(pl * 55.0 + 9.0)) - 0.5) * vec2(0.0034, 0.0030);   // break up texel blockiness\n    vec4 mp = textureGrad(tMap, wuv, mdx, mdy);
    vec3 mA = mp.rgb * mp.rgb;
    float under = uSeaN >= 0.0 ? smoothstep(uSeaN + 0.006, uSeaN - 0.006, mp.a) : 0.0;
    float dep = clamp((uSeaN - mp.a) / 0.10, 0.0, 1.0);
    mA = mix(mA, mix(uSeaA, uSeaB, dep * dep), under);
    mA *= 0.88 + 0.24 * sk_fbm(pl * uFreq * 8.0 + uOff, 3);
    alb = mix(alb, mA, uMapMix);
    seaMask = mix(seaMask, under, uMapMix);
    if (uHasEmis > 0.5) mapEm = uMapMix;
  }
  float ndl = dot(n, L);
  float diff = clamp((ndl + 0.06) / 1.06, 0.0, 1.0);
  float rs = asc_ringShadow(Prel, L);
  vec3 col = alb * E * diff * rs;
  vec3 H = normalize(L - rd);
  float spc = pow(max(dot(n, H), 0.0), 260.0) * seaMask * step(0.0, ndl) * uSpec;
  col += E * spc * 7.0 * rs;
  if (uCloudCov > 0.0) {
    vec3 cp = pl * 2.3 + uOff * 0.7 + vec3(uTime * uCloudSpeed, uTime * uCloudSpeed * 0.3, 0.0);
    vec3 w = vec3(sk_fbm(cp + 3.7, 3), sk_fbm(cp + 9.1, 3), sk_fbm(cp + 1.3, 3));
    float cl = sk_fbm(cp * 1.6 + (w - 0.5) * 1.6, 5);
    float thr = 1.0 - uCloudCov * 0.75;
    float ca = smoothstep(thr - 0.18, thr + 0.12, cl);
    vec3 cc = uCloudCol * E * clamp((ndl + 0.1) / 1.1, 0.0, 1.0) * rs;
    col = mix(col, cc, ca * 0.94);
    seaMask *= 1.0 - ca;
  }
  if (uEmisAmt > 0.0) {
    float ridge = 1.0 - abs(2.0 * sk_fbm(p * 2.6 + 5.0, 5) - 1.0);
    float cr = smoothstep(0.84, 0.97, ridge) * (1.0 - ice);
    col += uEmis * cr * uEmisAmt * (1.0 - mapEm);
  }
  if (mapEm > 0.001) col += texture2D(tEmis, muv + (vec2(sk_noise(pl * 55.0), sk_noise(pl * 55.0 + 9.0)) - 0.5) * vec2(0.0034, 0.0030)).rgb * 32.0 * mapEm * (0.7 + 0.6 * sk_noise(pl * 80.0));
  col += alb * E * 0.0035;
  return col;
}
`;

// linear-ish albedos
export const ROCKY_STYLE = {
  terran: { A: [0.05, 0.15, 0.04], B: [0.26, 0.22, 0.10], C: [0.50, 0.46, 0.40], seaA: [0.03, 0.20, 0.30], seaB: [0.004, 0.032, 0.11], ice: [0.85, 0.9, 0.95], sea: 0.52, iceAmt: 0.5, cloud: 0.45, cloudCol: [0.95, 0.95, 0.97], spec: 1 },
  ocean: { A: [0.07, 0.2, 0.06], B: [0.22, 0.2, 0.1], C: [0.45, 0.42, 0.38], seaA: [0.03, 0.26, 0.36], seaB: [0.004, 0.04, 0.14], ice: [0.85, 0.9, 0.95], sea: 0.72, iceAmt: 0.3, cloud: 0.55, cloudCol: [0.95, 0.96, 0.98], spec: 1 },
  desert: { A: [0.45, 0.24, 0.09], B: [0.62, 0.40, 0.17], C: [0.28, 0.14, 0.07], seaA: [0, 0, 0], seaB: [0, 0, 0], ice: [0.9, 0.85, 0.8], sea: 0, iceAmt: 0.05, cloud: 0.12, cloudCol: [0.85, 0.68, 0.52], spec: 0 },
  ice: { A: [0.55, 0.7, 0.85], B: [0.7, 0.8, 0.9], C: [0.9, 0.95, 1.0], seaA: [0, 0, 0], seaB: [0, 0, 0], ice: [0.78, 0.88, 0.97], sea: 0, iceAmt: 1.7, crack: 1, cloud: 0.18, cloudCol: [0.9, 0.95, 1.0], spec: 0 },
  lava: { A: [0.035, 0.028, 0.026], B: [0.08, 0.055, 0.045], C: [0.18, 0.12, 0.10], seaA: [0, 0, 0], seaB: [0, 0, 0], ice: [0.1, 0.1, 0.1], sea: 0, iceAmt: 0, emis: [1.0, 0.22, 0.04], emisAmt: 9, cloud: 0.35, cloudCol: [0.13, 0.1, 0.09], spec: 0 },
  jungle: { A: [0.02, 0.14, 0.05], B: [0.05, 0.22, 0.07], C: [0.10, 0.30, 0.12], seaA: [0.02, 0.30, 0.30], seaB: [0.004, 0.07, 0.12], ice: [0.8, 0.9, 0.9], sea: 0.45, iceAmt: 0.15, cloud: 0.62, cloudCol: [0.95, 0.97, 0.95], spec: 1 },
  crystal: { A: [0.22, 0.10, 0.46], B: [0.07, 0.42, 0.58], C: [0.70, 0.60, 0.90], seaA: [0, 0, 0], seaB: [0, 0, 0], ice: [0.85, 0.8, 1.0], sea: 0, iceAmt: 0.2, emis: [0.3, 0.6, 1.0], emisAmt: 2.5, cloud: 0.15, cloudCol: [0.8, 0.75, 1.0], spec: 0 },
  toxic: { A: [0.24, 0.30, 0.04], B: [0.48, 0.48, 0.08], C: [0.14, 0.20, 0.05], seaA: [0.20, 0.5, 0.05], seaB: [0.04, 0.16, 0.03], ice: [0.8, 0.85, 0.5], sea: 0.4, iceAmt: 0.1, cloud: 0.55, cloudCol: [0.82, 0.86, 0.34], spec: 0.5 },
  barren: { A: [0.28, 0.26, 0.24], B: [0.2, 0.19, 0.18], C: [0.42, 0.4, 0.38], seaA: [0, 0, 0], seaB: [0, 0, 0], ice: [0.8, 0.8, 0.8], sea: 0, iceAmt: 0, cloud: 0, cloudCol: [1, 1, 1], spec: 0, crater: 1 },
};

let _dummy = null;
function dummyTex() { if (!_dummy) { _dummy = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1, THREE.RGBAFormat); _dummy.needsUpdate = true; } return _dummy; }

// one shared worker; jobs are answered in order
const _workers = []; let _wi = 0, _jobId = 1; const _jobs = new Map();
function bakeMap(desc, w, h) {
  return new Promise((res, rej) => {
    try {
      if (_workers.length < 2) {
        const wk = makeBakeWorker();
        wk.onmessage = (e) => { const j = _jobs.get(e.data.id); if (!j) return; _jobs.delete(e.data.id); if (e.data.error) j.rej(new Error(e.data.error)); else j.res(e.data); };
        wk.onerror = (e) => { for (const j of _jobs.values()) j.rej(new Error(String(e.message || e))); _jobs.clear(); };
        _workers.push(wk);
      }
      const id = _jobId++; _jobs.set(id, { res, rej });
      _workers[_wi++ % _workers.length].postMessage({ id, desc: JSON.parse(JSON.stringify(desc)), w, h });
    } catch (e) { rej(e); }
  });
}

const sstep = (a, b, x) => { const t = Math.min(Math.max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); };

export class FarBody extends PlanetImpostor {
  constructor(engine, body, opts = {}) {
    const desc = (body && body.desc) || {};
    const st = ROCKY_STYLE[desc.type] || ROCKY_STYLE.barren;
    const rng = new Rng(hash32((desc.seed || 1) >>> 0, 'farbody'));
    const c3 = (c) => new THREE.Vector3(c[0], c[1], c[2]);
    const pal = Array.isArray(desc.palette) && desc.palette.length >= 3 ? desc.palette : null;
    const seaCol = desc.ocean && desc.ocean.color ? desc.ocean.color : st.seaA;
    const seaDeep = desc.ocean && desc.ocean.deep ? desc.ocean.deep : st.seaB;
    let sea = st.sea;
    if (desc.ocean) sea = Math.max(sea, 0.4); else if (!st.sea) sea = 0;
    if (desc.ocean && desc.terrain && desc.terrain.continents != null) sea = Math.min(0.8, Math.max(0.3, 0.75 - desc.terrain.continents * 0.4));
    const cl = desc.clouds;
    const cloudCov = cl ? Math.min(1, Math.max(0, cl.coverage)) : (desc.atmosphere ? st.cloud * 0.6 : 0);
    const iceAmt = desc.climate && desc.climate.ice != null && st.iceAmt < 1 ? Math.max(st.iceAmt * 0.4, desc.climate.ice * 0.9) : st.iceAmt;
    const extra = {
      uLandA: { value: c3(pal ? pal[0] : st.A) }, uLandB: { value: c3(pal ? pal[1] : st.B) }, uLandC: { value: c3(pal ? pal[2] : st.C) },
      uSeaA: { value: c3(seaCol) }, uSeaB: { value: c3(seaDeep) }, uIceCol: { value: c3(st.ice) },
      uCloudCol: { value: c3(cl && cl.color ? cl.color : st.cloudCol) }, uEmis: { value: c3(st.emis || [0, 0, 0]) }, uOff: { value: new THREE.Vector3(rng.range(0, 80), rng.range(0, 80), rng.range(0, 80)) },
      uSeaLevel: { value: sea }, uIceAmt: { value: iceAmt }, uCloudCov: { value: cloudCov }, uCrater: { value: st.crater || 0 },
      uCloudSpeed: { value: (cl && cl.speed ? cl.speed : 1) * 0.0006 }, uEmisAmt: { value: st.emisAmt || 0 }, uFreq: { value: rng.range(1.5, 2.4) },
      uSpec: { value: st.spec }, uCrack: { value: st.crack || 0 },
      tMap: { value: dummyTex() }, tEmis: { value: dummyTex() }, uMapMix: { value: 0 }, uHasEmis: { value: 0 }, uSeaN: { value: -1 },
    };
    super(engine, body, SURFACE, extra, false);
    // shell just above the highest terrain: the real Planet is always BELOW it, so the cross-fade needs no depth tricks
    const amp = (desc.terrain && desc.terrain.amplitude) || 8000;
    this.bias = amp * 1.15 + 40;
    this.u.uRp.value = this.R + this.bias; this.u.uRa.value = this.R + this.bias + this.atm.H;
    this.mesh.scale.setScalar((this.R + this.bias + this.atm.H) * 1.07);
    this.u.uAtmGain.value = 2.0;
    this.mesh.renderOrder = 30;                    // after C's ocean (10) / clouds (20): the real planet is already drawn underneath while we cross-fade out
    this._dynDepth = false; this._hiddenFrames = 0;                  // keep depth writes ON: the star / sun glow behind the planet must stay occluded by it at any alpha
    // in planet radii: opaque beyond 15R, gone below 8.5R (only when a real Planet part exists). The window is deliberately LATE: C's cloud/atmosphere layers switch on around 13.8R and are drawn
    // UNDER the farbody (renderOrder 30), so they are still hidden when they appear and are then revealed by a smooth cross-fade instead of popping in. (world.farbodyFade can override.)
    this.fadeStart = 15; this.fadeEnd = 8.5;
    this.done = false;
    this.mapTarget = 0; this._bakeP = 0; this._maps = [];
    // the terrain-map bake starts lazily, only once the camera is within ~90 radii (far planets are a few pixels; no need to bake them)
    this._wantBake = opts.bake !== false && desc.seed != null && typeof Worker !== 'undefined' && !(engine.skyInfo && engine.skyInfo.noFarBake); this._bakeStarted = false; this._desc = desc;
  }

  /** outstanding async work (terrain-map bake) - engine.pending() waits for it before a capture */
  pending() { return this._bakeP; }

  _startBake(desc, w) {
    this._bakeP = 1;
    bakeMap(desc, w, w >> 1).then((r) => {
      this._bakeP = 0;
      if (this._disposed) return;
      const mk = (data) => { const tx = new THREE.DataTexture(data, r.w, r.h, THREE.RGBAFormat); tx.wrapS = THREE.RepeatWrapping; tx.wrapT = THREE.ClampToEdgeWrapping; tx.minFilter = THREE.LinearMipmapLinearFilter; tx.magFilter = THREE.LinearFilter; tx.generateMipmaps = true; tx.needsUpdate = true; this._maps.push(tx); return tx; };
      this.u.tMap.value = mk(r.alb);
      if (r.emis) { this.u.tEmis.value = mk(r.emis); this.u.uHasEmis.value = 1; }
      this.u.uSeaN.value = r.sea != null ? (r.sea - r.minH) / r.span : -1;
      this.mapTarget = 1;
    }).catch((e) => { this._bakeP = 0; console.warn('[farbody] terrain map bake failed - keeping procedural surface', e && e.message); });
  }

  update(dt, engine) {
    if (this._wantBake && !this._bakeStarted && this.body && this.body.centerUniv) {
      const dR = engine.camPos.distanceTo(this.body.centerUniv) / this.R;
      if (dR < 90) { this._bakeStarted = true; this._startBake(this._desc, dR < 45 ? 1024 : 512); }
    }
    this.u.uMapMix.value += (this.mapTarget - this.u.uMapMix.value) * Math.min(1, dt * 3);        // time-based only (no dt=0 jump: capture settle steps must not pop the baked map in)
    // Rate-limited, TIME-based cross-fade: never jumps (a dt=0 settle step - capture / stepAsync - must not collapse the fade into one frame, and a hold released late
    // must still fade out over ~0.7 s instead of popping the real planet in).
    let want = 1;
    if (!this.autoFade) want = this.fadeTarget;
    else {
      const parts = this.body && this.body.parts, pl = parts && parts.planet;
      if (pl) {
        const d = engine.camPos.distanceTo(this.body.centerUniv) / this.R;
        want = sstep(this.fadeEnd, this.fadeStart, d);
        if (pl.pending && pl.pending() > 0 && want < 1) want = Math.max(want, this.alpha);       // never fade out while the real planet is still loading
      }
    }
    if (want > this.alpha) this.alpha = Math.min(want, this.alpha + 3.0 * dt); else this.alpha = Math.max(want, this.alpha - 1.5 * dt);    this.done = this.alpha < 0.004 && this._hiddenFrames >= 2 && (!this.autoFade ? this.fadeTarget <= 0 : !!(this.body.parts && this.body.parts.planet));   // only after alpha==0 has actually been rendered
  }

  /** Graceful hand-over: if the World disposes us while the camera is still near and a real Planet part exists, keep rendering (as our own little system)
   *  until the Planet has finished loading, cross-fade out, THEN free everything. Far away / no planet -> immediate. Safe to call twice. */
  dispose() {
    if (this._disposed || this._fading) return;
    const parts = this.body && this.body.parts, pl = parts && parts.planet;
    const near = this.body && this.body.centerUniv && this.engine.camPos.distanceTo(this.body.centerUniv) < this.R * 60;
    if (pl && near && this.alpha > 0.03 && !this._forceDispose) {
      this._fading = true; this._wait = 0;
      const self = this;
      this._fadeSys = {
        order: 55,
        update(dt) {
          const p = self.body.parts && self.body.parts.planet;
          if (p && p.pending && p.pending() > 0 && self._wait < 5) { self._wait += dt; return; }   // real planet still streaming in: hold the impostor
          self.alpha -= Math.max(dt, 1 / 60) * 2.2;
          if (self.alpha <= 0.004) self._finalize();
        },
        sync(e) { if (!self._disposed) self.sync(e); },
      };
      this.engine.addSystem(this._fadeSys);
      return;
    }
    this._finalize();
  }
  _finalize() {
    if (this._fadeSys) { this.engine.removeSystem(this._fadeSys); this._fadeSys = null; }
    super.dispose();
    for (const m of this._maps) m.dispose();
    this._maps.length = 0;
  }
}
