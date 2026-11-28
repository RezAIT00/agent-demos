// D2 sky: HDR procedural background. Seeded by system.skySeed -> galactic band orientation, nebula palette/placement, distant galaxies, star field.
//   dome mesh (fragment shader: Milky Way + dust lanes + nebulae + galaxies)  +  THREE.Points star field (PSF-shaded, magnitude distribution, spikes).
import * as THREE from 'three';
import { LAYER_FAR_ONLY } from '../core/engine.js';
import { Rng, hash32 } from '../core/rng.js';
import { NOISE_GLSL } from './glsl.js';
import { blackbody, hueShift, randomUnit } from './state.js';

import { DOME_VS, DOME_FS, CUBE_FS } from './domeshader.js';
import { SkyBaker } from './skybake.js';

const STAR_VS = /* glsl */ `
attribute vec3 aColor;
attribute float aMag;
uniform float uScale;
varying vec3 vCol;
varying float vB;
varying float vSz;
void main() {
  vCol = aColor; vB = aMag;
  float sz = aMag > 2.5 ? 28.0 + 20.0 * log2(aMag) : 7.0 + 7.0 * aMag;
  sz = clamp(sz * uScale, 6.0, 200.0);
  vSz = sz;
  gl_PointSize = sz;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const STAR_FS = /* glsl */ `
precision highp float;
varying vec3 vCol;
varying float vB;
varying float vSz;
uniform float uScale, uGain;
void main() {
  vec2 q = (gl_PointCoord - 0.5) * vSz;
  float d2 = dot(q, q);
  float sg = max(0.66, 0.76 * uScale);
  float core = exp(-d2 / (2.0 * sg * sg));
  float rr = d2 / (4.0 * uScale * uScale + 1e-3);
  float halo = 0.055 * min(vB, 24.0) / pow(1.0 + rr, 1.7);
  float spk = 0.0;
  if (vB > 2.5) {
    vec2 a = abs(q) / uScale;
    float len = 7.0 + 8.0 * log2(vB);
    spk = 0.20 * min(vB, 40.0) * (exp(-a.y * 1.7) * exp(-a.x / len * 3.2) + exp(-a.x * 1.7) * exp(-a.y / len * 3.2));
  }
  float e = vB * core + halo + spk;
  gl_FragColor = vec4(vCol * e * uGain, 1.0);
}`;

// nebula palettes (linear emission colours A,B,C): [Hubble pillars, Orion, emerald veil, crimson, violet-ice]
const PALETTES = [
  [[0.95, 0.50, 0.10], [0.08, 0.70, 0.80], [0.85, 0.16, 0.34]],
  [[1.00, 0.16, 0.42], [0.20, 0.40, 1.00], [0.62, 0.30, 1.00]],
  [[0.08, 0.90, 0.48], [0.10, 0.45, 1.00], [0.90, 0.85, 0.25]],
  [[1.00, 0.10, 0.10], [1.00, 0.50, 0.16], [0.46, 0.10, 0.85]],
  [[0.46, 0.28, 1.00], [0.16, 0.80, 1.00], [1.00, 0.45, 0.78]],
];

/** All seeded parameters of a sky (pure data - Node-testable). */
export function skyParams(skySeed, starDesc) {
  const rng = new Rng(hash32(skySeed >>> 0, 'sky'));
  const N = randomUnit(rng);
  const hlp = Math.abs(N.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
  const C = new THREE.Vector3().crossVectors(hlp, N).normalize();
  C.applyAxisAngle(N, rng.range(0, Math.PI * 2));
  const Y = new THREE.Vector3().crossVectors(N, C).normalize();
  const pal = PALETTES[rng.int(0, PALETTES.length - 1)];
  const sh = rng.range(-0.045, 0.045);
  const nebCols = pal.map((c) => hueShift(c, sh));
  const warm = [1.0, 0.74 + rng.range(-0.06, 0.06), 0.46 + rng.range(-0.08, 0.10)];
  const cool = [0.52 + rng.range(-0.05, 0.1), 0.68 + rng.range(-0.04, 0.06), 1.0];
  const blobs = [];
  for (let i = 0; i < 3; i++) {
    const dir = i === 0 && rng.chance(0.6) ? new THREE.Vector3().copy(C).applyAxisAngle(N, rng.range(-1.2, 1.2)).multiplyScalar(0.7).addScaledVector(N, rng.range(-0.5, 0.5)).normalize() : randomUnit(rng);
    blobs.push({ dir, size: i === 0 ? rng.range(0.55, 0.95) : rng.range(0.25, 0.6) });
  }
  const galaxies = [];
  const gn = rng.int(3, 6);
  for (let i = 0; i < gn; i++) {
    let dir = randomUnit(rng), tries = 0;
    while (Math.abs(dir.dot(N)) < 0.45 && tries++ < 20) dir = randomUnit(rng);
    const spiral = rng.chance(0.65);
    const big = i === 0 && rng.chance(0.45);
    const col = spiral ? [0.75 + rng.range(-0.1, 0.2), 0.85, 1.0] : [1.0, 0.82 + rng.range(-0.1, 0.1), 0.6 + rng.range(-0.1, 0.1)];
    galaxies.push({
      dir, size: big ? rng.range(0.07, 0.11) : rng.range(0.012, 0.04), color: col, bright: big ? rng.range(0.10, 0.22) : rng.range(0.18, 0.8),
      tilt: rng.range(0, Math.PI), ell: spiral ? rng.range(0.18, 0.7) : rng.range(0.45, 0.9), arms: spiral ? rng.range(0.4, 0.85) : 0.0, twist: rng.range(1.5, 3.2) * (rng.chance(0.5) ? 1 : -1),
    });
  }
  return {
    seed: skySeed, N, C, Y, nebCols, warm, cool, blobs, galaxies,
    bandW: rng.range(0.075, 0.125), bandI: rng.range(0.075, 0.115), dust: rng.range(0.8, 1.0), nebI: rng.range(0.105, 0.165),
    nebOff: new THREE.Vector3(rng.range(0, 50), rng.range(0, 50), rng.range(0, 50)),
  };
}

/** Star field: Float32 buffers. B = peak radiance (HDR), Pareto distributed so there are a few brilliant stars and a deep faint field. */
export function makeStars(P, count = 60000) {
  const rng = new Rng(hash32(P.seed >>> 0, 'stars'));
  const perBlob = 260, extra = P.blobs.length * perBlob, total = count + extra;
  const pos = new Float32Array(total * 3), col = new Float32Array(total * 3), mag = new Float32Array(total);
  const v = new THREE.Vector3(), tmp = [1, 1, 1];
  // young blue clusters embedded in the nebulae (they make the gas look lit from within)
  const e1 = new THREE.Vector3(), e2 = new THREE.Vector3();
  for (let bI = 0; bI < P.blobs.length; bI++) {
    const bl = P.blobs[bI];
    e1.crossVectors(bl.dir, Math.abs(bl.dir.y) < 0.9 ? _UY : _UX).normalize(); e2.crossVectors(bl.dir, e1).normalize();
    for (let k = 0; k < perBlob; k++) {
      const i = count + bI * perBlob + k;
      const a = rng.range(0, Math.PI * 2), rad = Math.min(Math.abs(rng.gauss()) * bl.size * 0.32, bl.size * 0.95);
      v.copy(bl.dir).addScaledVector(e1, Math.cos(a) * Math.tan(rad)).addScaledVector(e2, Math.sin(a) * Math.tan(rad)).normalize();
      pos[i * 3] = v.x; pos[i * 3 + 1] = v.y; pos[i * 3 + 2] = v.z;
      mag[i] = 0.16 + 3.2 * Math.pow(rng.next(), 3.2);
      blackbody(rng.range(9000, 26000), tmp);
      col[i * 3] = tmp[0]; col[i * 3 + 1] = tmp[1]; col[i * 3 + 2] = tmp[2];
    }
  }
  for (let i = 0; i < count; i++) {
    if (rng.chance(0.58)) {                       // concentrated toward the galactic plane (stronger toward the bulge)
      let lon = rng.chance(0.4) ? rng.gauss() * 0.7 : rng.range(-Math.PI, Math.PI);
      const lat = rng.gauss() * 0.16 * (1 + 0.6 * Math.exp(-lon * lon));
      const cl = Math.cos(lat);
      v.set(0, 0, 0).addScaledVector(P.C, Math.cos(lon) * cl).addScaledVector(P.Y, Math.sin(lon) * cl).addScaledVector(P.N, Math.sin(lat));
    } else randomUnit(rng, v);
    pos[i * 3] = v.x; pos[i * 3 + 1] = v.y; pos[i * 3 + 2] = v.z;
    const u = rng.next();
    let B = 0.040 * Math.pow(1 - u * 0.99995, -0.62);
    B = Math.min(B, 34);
    mag[i] = B;
    // temperature: lots of K/M, fewer A/B/O; very bright ones skew hot or giant-red
    let T = 2600 + 9000 * Math.pow(rng.next(), 1.6) + (rng.chance(0.07) ? rng.range(5000, 24000) : 0);
    if (B > 1.0 && rng.chance(0.4)) T = rng.chance(0.55) ? rng.range(3000, 4300) : rng.range(9000, 22000);
    blackbody(T, tmp);
    const sat = 0.78;                             // keep a little colour but never garish
    const g = (tmp[0] + tmp[1] + tmp[2]) / 3;
    col[i * 3] = g + (tmp[0] - g) * sat; col[i * 3 + 1] = g + (tmp[1] - g) * sat; col[i * 3 + 2] = g + (tmp[2] - g) * sat;
  }
  return { pos, col, mag, count: total };
}
const _UX = new THREE.Vector3(1, 0, 0), _UY = new THREE.Vector3(0, 1, 0);

export class SkyDome {
  /** @param systemDesc SystemDesc (uses .skySeed, .star) - or any object with skySeed.
   *  The static sky (Milky Way, nebulae, galaxies, ~60k faint stars) is baked ONCE into a HalfFloat cubemap over a few frames (pending() > 0 meanwhile; the live
   *  shader is shown until it is ready). Runtime = one cubemap fetch + ~300 bright star sprites. opts: { gain, stars, bright, bake:false, size } */
  constructor(engine, systemDesc = {}, opts = {}) {
    if (systemDesc && systemDesc.skySeed == null && systemDesc.desc) systemDesc = systemDesc.desc;   // tolerate a SystemRuntime
    this.engine = engine; this.order = 47;
    const seed = systemDesc.skySeed != null ? systemDesc.skySeed : hash32(systemDesc.seed || 1, 'skyseed');
    this.desc = systemDesc;
    this.P = skyParams(seed, systemDesc.star);
    const P = this.P;
    this.gain = opts.gain != null ? opts.gain : 1;
    this.tilesPerStep = opts.tilesPerStep || 5;

    const gx = new Float32Array(24), gxc = new Float32Array(24), gxo = new Float32Array(24);   // flat typed arrays: no per-draw uniform garbage
    for (let i = 0; i < 6; i++) {
      const g = P.galaxies[i];
      gx.set(g ? [g.dir.x, g.dir.y, g.dir.z, g.size] : [0, 1, 0, 0.01], i * 4);
      gxc.set(g ? [g.color[0], g.color[1], g.color[2], g.bright] : [0, 0, 0, 0], i * 4);
      gxo.set(g ? [g.tilt, g.ell, g.arms, g.twist] : [0, 1, 0, 0], i * 4);
    }
    const nb = new Float32Array(12);
    P.blobs.forEach((b, i) => nb.set([b.dir.x, b.dir.y, b.dir.z, b.size], i * 4));
    this.domeUniforms = {
      uGalN: { value: P.N }, uGalC: { value: P.C }, uGalY: { value: P.Y },
      uBandW: { value: P.bandW }, uBandI: { value: P.bandI }, uGain: { value: this.gain }, uDustK: { value: P.dust }, uNebI: { value: P.nebI },
      uBandWarm: { value: new THREE.Vector3(...P.warm) }, uBandCool: { value: new THREE.Vector3(...P.cool) },
      uNebA: { value: new THREE.Vector3(...P.nebCols[0]) }, uNebB: { value: new THREE.Vector3(...P.nebCols[1]) }, uNebC: { value: new THREE.Vector3(...P.nebCols[2]) },
      uNebOff: { value: P.nebOff }, uNebBlob: { value: nb }, uGx: { value: gx }, uGxC: { value: gxc }, uGxO: { value: gxo }, uGxN: { value: P.galaxies.length },
    };
    this.liveMat = new THREE.ShaderMaterial({
      vertexShader: DOME_VS, fragmentShader: DOME_FS, uniforms: this.domeUniforms,
      side: THREE.BackSide, depthTest: false, depthWrite: false, toneMapped: false,
    });
    this.dome = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 4), this.liveMat);
    this.dome.scale.setScalar(1e9);
    this.dome.frustumCulled = false; this.dome.layers.set(LAYER_FAR_ONLY); this.dome.renderOrder = -1000;

    // star field split: the brightest ~300 stay live sprites (spikes, sharp at any resolution); the rest is baked
    const S = makeStars(P, opts.stars || 60000);
    const nB = Math.min(opts.bright || 300, S.count);
    const sorted = S.mag.slice().sort();
    const cut = sorted[S.count - nB];
    let nBright = 0; for (let i = 0; i < S.count; i++) if (S.mag[i] >= cut) nBright++;
    const bp = new Float32Array(nBright * 3), bc = new Float32Array(nBright * 3), bm = new Float32Array(nBright);
    const fp = new Float32Array((S.count - nBright) * 3), fc = new Float32Array((S.count - nBright) * 3), fm = new Float32Array(S.count - nBright);
    let bi = 0, fi = 0;
    for (let i = 0; i < S.count; i++) {
      if (S.mag[i] >= cut) { bp.set(S.pos.subarray(i * 3, i * 3 + 3), bi * 3); bc.set(S.col.subarray(i * 3, i * 3 + 3), bi * 3); bm[bi++] = S.mag[i]; }
      else { fp.set(S.pos.subarray(i * 3, i * 3 + 3), fi * 3); fc.set(S.col.subarray(i * 3, i * 3 + 3), fi * 3); fm[fi++] = S.mag[i]; }
    }
    const mkGeo = (p, c, m) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aColor', new THREE.BufferAttribute(c, 3)); g.setAttribute('aMag', new THREE.BufferAttribute(m, 1)); return g; };
    this.starMat = new THREE.ShaderMaterial({
      vertexShader: STAR_VS, fragmentShader: STAR_FS,
      uniforms: { uScale: { value: 1 }, uGain: { value: this.gain } },
      blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, toneMapped: false, transparent: false,
    });
    this.stars = new THREE.Points(mkGeo(bp, bc, bm), this.starMat);
    this.stars.scale.setScalar(1e9);
    this.stars.frustumCulled = false; this.stars.layers.set(LAYER_FAR_ONLY); this.stars.renderOrder = -999;
    this.faintGeo = mkGeo(fp, fc, fm);
    this.faint = new THREE.Points(this.faintGeo, this.starMat);          // live (shared material) until the bake finishes
    this.faint.scale.setScalar(1e9);
    this.faint.frustumCulled = false; this.faint.layers.set(LAYER_FAR_ONLY); this.faint.renderOrder = -999;
    engine.scene.add(this.dome, this.stars, this.faint);

    this.baker = null; this.cubeMat = null; this.baked = false;
    const si = engine.skyInfo;
    const canBake = opts.bake !== false && engine.renderer && !(si && si.noBake);
    if (canBake) {
      const q = engine.quality;
      const size = opts.size || (si && si.bakeSize) || (q === 'medium' || q === 'low' ? 1024 : q === 'ultra' ? 2048 : 1536);
      try { this.baker = new SkyBaker(engine.renderer, this.domeUniforms, this.faintGeo, size); } catch (e) { console.warn('[sky] bake unavailable, using live shader', e); this.baker = null; }
    }
    if (si) si.sky = this;
  }

  /** outstanding bake jobs (engine.pending() waits for 0 before a capture) */
  pending() { return this.baker && !this.baker.done ? this.baker.pending() : 0; }

  /** brightness multiplier of the whole sky (integrator can match it to the exposure curve) */
  setGain(g) { this.gain = g; }

  _finishBake() {
    this.cubeMat = new THREE.ShaderMaterial({
      vertexShader: DOME_VS, fragmentShader: CUBE_FS, uniforms: { tSky: { value: this.baker.texture }, uGain: { value: this.gain } },
      side: THREE.BackSide, depthTest: false, depthWrite: false, toneMapped: false,
    });
    this.dome.material = this.cubeMat;
    this.engine.scene.remove(this.faint);
    this.baker.starScene.clear();
    this.faintGeo.dispose(); this.faint = null;
    this.liveMat.dispose();
    this.baked = true;
  }

  update(dt, engine) {
    if (this.baker && !this.baker.done) { this.baker.step(this.tilesPerStep); if (this.baker.done) this._finishBake(); }
  }

  sync(engine) {
    this.dome.position.set(0, 0, 0); this.stars.position.set(0, 0, 0); if (this.faint) this.faint.position.set(0, 0, 0);
    this.starMat.uniforms.uScale.value = Math.max(0.5, (engine.height * engine.pixelRatio) / 1080);
    // atmosphere/world can dim the whole sky in daylight via engine.skyInfo.dim (0 = full space sky, 1 = hidden)
    const dim = engine.skyInfo ? Math.min(Math.max(engine.skyInfo.dim || 0, 0), 1) : 0;
    const g = this.gain * (1 - dim);
    this.domeUniforms.uGain.value = g; this.starMat.uniforms.uGain.value = g;
    if (this.cubeMat) this.cubeMat.uniforms.uGain.value = g;
    this.dome.visible = this.stars.visible = g > 0.002;
    if (this.faint) this.faint.visible = this.dome.visible;
  }

  dispose() {
    if (this._disposed) return; this._disposed = true;
    this.engine.scene.remove(this.dome, this.stars, this.faint || this.dome);
    this.dome.geometry.dispose(); this.liveMat.dispose(); if (this.cubeMat) this.cubeMat.dispose();
    this.stars.geometry.dispose(); this.starMat.dispose(); if (this.faint) this.faintGeo.dispose();
    if (this.baker) this.baker.dispose();
    if (this.engine.skyInfo && this.engine.skyInfo.sky === this) this.engine.skyInfo.sky = null;
  }
}
