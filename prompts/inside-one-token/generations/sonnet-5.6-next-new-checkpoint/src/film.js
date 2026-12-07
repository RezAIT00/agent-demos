// The film: sixty seconds, one continuous camera. Everything here is a pure function of
// time, so any frame can be rendered on its own and comes out the same every time.
import * as THREE from 'three';
import { AVENUE_END, BASE_Y, LAYER_H, MLP_FLOOR, layerY, lensY, SHAFT_R } from './world/constants.js';
import { beamCurve, bezier } from './world/beams.js';
import { strongestBeam } from './model/passdata.js';
import { SANS } from './world/text.js';
import { N_PARAMS } from './model/engine.js';
import { DURATION, FPS, CHOICE_T, FIRE_T, FOREST_T, LENS_T } from './times.js';

export { DURATION, FPS, CHOICE_T, FIRE_T, FOREST_T, LENS_T };

const clamp01 = (x) => Math.max(0, Math.min(1, x));
const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };

// ---------------------------------------------------------------- camera path
// helix helper: a point at radius r, azimuth a (degrees from +x toward +z) round the focus
const around = (r, a, y) => [AVENUE_END + r * Math.cos(a * Math.PI / 180), y, r * Math.sin(a * Math.PI / 180)];
const lensTarget = (a, l, dy = 0, off = SHAFT_R + 9.5) => around(off, a, lensY(l) + dy);

// keys: [t, position, target, fov, exposure, aperture, focusDistance]
function keys(data, towers, ctx) {
  const K = [];
  const key = (t, pos, target, fov, exposure, aperture = 0, focus = null) => K.push({ t, pos, target, fov, exposure, aperture, focus });
  const [mx, mz] = ctx.mono;
  const mh = ctx.monoH;

  // ---- 0-3 s: low over the Lexicon; " ever" has just split into its 256 numbers
  key(0.0, [mx + 18, mh + 3.5, mz + 25], [mx - 52, mh + 28, mz - 30], 62, 2.3, 0.09, 30);
  key(1.5, [mx + 13, mh + 7.0, mz + 21], [mx - 62, mh + 36, mz - 20], 62, 2.3, 0.08, 31);
  key(3.0, [mx + 0, mh + 18, mz + 17], [mx - 90, mh + 64, mz + 6], 62, 2.1, 0.05, 60);
  // ---- 3-12 s: ride the thread into the foot of the tower, then stand back from the whole machine
  key(4.7, [AVENUE_END + 56, 108, 58], [AVENUE_END - 14, 121, -4], 60, 1.9);
  key(6.2, [AVENUE_END + 210, 175, 330], [AVENUE_END - 230, 400, -30], 63, 1.75);
  // the reveal: eight storeys over the avenue, the plain running to the horizon
  key(8.0, [AVENUE_END + 480, 300, 720], [AVENUE_END - 760, 620, -90], 65, 1.8);
  key(9.8, [AVENUE_END + 900, 660, 830], [AVENUE_END - 900, 520, -110], 62, 1.85);
  key(11.2, [AVENUE_END + 450, 340, 450], [AVENUE_END - 230, 290, -20], 58, 1.75);
  key(11.9, [AVENUE_END + 200, 182, 236], [AVENUE_END - 40, 188, 0], 56, 1.8);

  // ---- 12-40 s: climb the eight layers: the attention hall, over the neuron forest, the lens
  const hall = (l, t, a, r = 97, dy = 44, exp = 1.75) => key(t, around(r, a, layerY(l) + dy), [AVENUE_END - 40, layerY(l) + 54, 0], 58, exp);
  const forest = (l, t, a, r = 97, exp = 1.9) => {
    // come up through the gap between two walkway rings, then glide in over the towers
    key(t - 0.17, around(r, a + 1.5, layerY(l) + MLP_FLOOR + 22), around(26, a - 6, layerY(l) + MLP_FLOOR + 5), 62, exp);
    key(t + 0.27, around(r - 15, a - 1.5, layerY(l) + MLP_FLOOR + 25), around(14, a - 9, layerY(l) + MLP_FLOOR + 12), 60, exp);
  };
  const lens = (l, t, r, a, dy = -2, fov = 48, exp = 1.65, ty = -3) => key(t, around(r, a, lensY(l) + dy), lensTarget(a, l, ty), fov, exp);

  // layer 1
  hall(0, 12.45, 48);
  forest(0, 13.35, 45);
  lens(0, 14.2, 56, 40);
  lens(0, 14.65, 53, 36);
  // layer 2: the floor where " after" first takes the lead; hold on it
  hall(1, 15.45, 22);
  forest(1, 16.25, 24);
  lens(1, 17.2, 60, 24, -3, 46, 1.55, -3.5);
  lens(1, 18.7, 55, 27, -2.5, 46, 1.55, -3.5);
  lens(1, 20.05, 52, 31, -2, 46, 1.55, -3.5);
  // layer 3
  hall(2, 20.95, 8);
  forest(2, 21.6, 1);
  lens(2, 22.35, 55, -6);
  lens(2, 22.95, 53, -11);
  // layer 4
  hall(3, 23.8, -41);
  forest(3, 24.5, -44);
  lens(3, 25.3, 55, -42);
  lens(3, 25.9, 53, -38);
  // layer 5
  hall(4, 26.65, -24);
  forest(4, 27.3, -21);
  lens(4, 28.0, 55, -14);
  lens(4, 28.55, 54, -6);

  // layer 6: fly the strongest attention beam from " ever" back to the token it reads most
  const b = strongestBeam(data);
  const curve = beamCurve(towers, b.l, b.h, b.k, b.q);
  const at = (u) => bezier(curve, u, [0, 0, 0]);
  const off = (u, side, up) => {
    const p = at(u);
    return [p[0], p[1] + up, p[2] + side];
  };
  const s = b.h % 2 === 0 ? 1 : -1;
  const q0 = at(1);
  key(29.45, [q0[0] + 26, q0[1] + 9, q0[2] + s * 24], off(0.72, 0, 0), 58, 1.6, 0.0);
  key(30.25, off(0.975, s * 4.2, 2.3), off(0.72, 0, 0.1), 60, 1.45, 0.018, 8);
  key(31.0, off(0.76, s * 2.8, 1.5), off(0.48, 0, 0.0), 62, 1.4, 0.02, 7);
  key(31.75, off(0.52, s * 2.6, 1.45), off(0.18, 0, 0.2), 62, 1.4, 0.02, 7);
  key(32.45, off(0.30, s * 3.4, 2.2), [towers[b.k].x - 4, at(0)[1] + 1, towers[b.k].z], 58, 1.5, 0.018, 16);
  key(33.2, around(97, 100 * s, layerY(b.l) + 60), [AVENUE_END - 40, layerY(b.l) + 52, 0], 60, 1.8);
  forest(5, 33.92, 72 * s);
  lens(5, 34.55, 56, 64 * s);
  lens(5, 35.0, 55, 60 * s);
  // layers 7 and 8
  hall(6, 35.55, 32);
  forest(6, 35.98, 24);
  lens(6, 36.58, 53, 22);
  lens(6, 36.95, 52, 26);
  hall(7, 37.66, 40);
  forest(7, 38.2, 45);
  lens(7, 38.95, 49, 46, -7, 50, 1.34, -3);
  lens(7, 39.5, 47, 50, -6, 50, 1.34, -3);

  // ---- 40-52 s: out through the roof into the Crown, then up the spire of the answer
  const [ax, az] = ctx.after;
  const top = ctx.afterTop;
  key(40.45, [AVENUE_END + 46, 1388, 44], [AVENUE_END - 30, 1440, -30], 60, 1.55);
  key(41.6, [AVENUE_END + 30, 1446, 90], [ax + 40, 1478, az], 62, 1.4);
  key(43.6, [ax + 96, 1458, az + 168], [ax + 30, 1516, az], 58, 1.35);
  key(46.2, [ax + 44, 1534, az + 176], [ax + 34, 1588, az], 55, 1.3);
  key(49.0, [ax + 18, 1646, az + 170], [ax + 16, 1668, az], 53, 1.3);
  key(51.4, [ax + 34, top - 4, az + 162], [ax + 6, top + 6, az], 52, 1.3);
  // ---- 52-60 s: " after" lifts off; draw back to the whole model, a city of light
  key(53.4, [ax + 120, top + 44, az + 262], [ax - 10, top + 36, az], 50, 1.35);
  key(55.7, [ax + 700, 1840, az + 1300], [ax - 450, 1095, az], 47, 1.55);
  key(58.4, [ax + 1470, 1765, az + 2790], [ax - 765, 678, az - 60], 44, 2.1);
  key(60.0, [ax + 1525, 1772, az + 2885], [ax - 778, 676, az - 60], 43.8, 2.1);
  return K;
}

// Hermite spline through the keys in time, then a Gaussian smoothing of the sampled path,
// so the camera flies like a drone: no corners, no jerks, never still.
const RATE = 120;
function sampleTrack(K, get, sigmaAt) {
  const n = DURATION * RATE + 1, dim = get(K[0]).length;
  const raw = new Float64Array(n * dim);
  const tan = K.map((k, i) => {
    const a = K[Math.max(0, i - 1)], b = K[Math.min(K.length - 1, i + 1)];
    const va = get(a), vb = get(b), vk = get(k);
    return vk.map((v, d) => {
      const left = i > 0 ? (v - va[d]) / (k.t - a.t) : 0, right = i < K.length - 1 ? (vb[d] - v) / (b.t - k.t) : 0;
      if (i === 0) return right;
      if (i === K.length - 1) return left * 0.2;
      return (vb[d] - va[d]) / (b.t - a.t);
    });
  });
  let j = 0;
  for (let s = 0; s < n; s++) {
    const t = s / RATE;
    while (j < K.length - 2 && t > K[j + 1].t) j++;
    const a = K[j], b = K[j + 1], h = b.t - a.t, u = clamp01((t - a.t) / h);
    const u2 = u * u, u3 = u2 * u;
    const va = get(a), vb = get(b);
    for (let d = 0; d < dim; d++) {
      raw[s * dim + d] = (2 * u3 - 3 * u2 + 1) * va[d] + (u3 - 2 * u2 + u) * h * tan[j][d]
        + (-2 * u3 + 3 * u2) * vb[d] + (u3 - u2) * h * tan[j + 1][d];
    }
  }
  const out = new Float64Array(n * dim);
  const first = (d, s) => raw[d] + (raw[d] - raw[(-s) * dim + d]);             // mirrored continuation
  for (let s = 0; s < n; s++) {
    const sg = sigmaAt(s / RATE) * RATE, R = Math.ceil(sg * 2.6);
    for (let d = 0; d < dim; d++) {
      let sum = 0, w = 0;
      for (let k = -R; k <= R; k++) {
        const g = Math.exp(-0.5 * (k / sg) * (k / sg));
        const i = s + k;
        const v = i < 0 ? first(d, i) : i >= n ? 2 * raw[(n - 1) * dim + d] - raw[(2 * (n - 1) - i) * dim + d] : raw[i * dim + d];
        sum += v * g; w += g;
      }
      out[s * dim + d] = sum / w;
    }
  }
  return (t, target) => {
    const x = clamp01(t / DURATION) * (n - 1), i = Math.min(n - 2, Math.floor(x)), f = x - i;
    for (let d = 0; d < dim; d++) target[d] = out[i * dim + d] * (1 - f) + out[(i + 1) * dim + d] * f;
    if (t < 0) for (let d = 0; d < dim; d++) target[d] += (out[RATE / 10 * dim + d] - out[d]) * t * 10;
    return target;
  };
}

// While climbing through a neuron forest the camera keeps to the open gap between two
// walkway rings (radius 96.7 m), easing off again above the towers.
const GAP_R = 36 + 13.4 * 4 + 7.07;
function clearForests(p, t) {
  if (t < 12 || t > 39.7) return p;
  const rel = (((p[1] - BASE_Y - MLP_FLOOR) % LAYER_H) + LAYER_H) % LAYER_H;
  const h = rel > LAYER_H / 2 ? rel - LAYER_H : rel;           // height above the nearest forest floor
  const dx = p[0] - AVENUE_END, dz = p[2];
  const r = Math.hypot(dx, dz);
  const w = smooth(-34, -8, h) * (1 - smooth(17, 30, h)) * smooth(40, 62, r) * (1 - smooth(128, 150, r))
    * smooth(12.0, 12.6, t) * (1 - smooth(39.2, 39.7, t));
  if (w <= 0) return p;
  const k = 1 + (GAP_R / r - 1) * w;
  p[0] = AVENUE_END + dx * k; p[2] = dz * k;
  return p;
}

// that correction, itself smoothed in time so it never reads as a jolt
function forestOffsets(track) {
  const n = DURATION * RATE + 1, raw = new Float64Array(n * 2), p = [0, 0, 0];
  for (let s = 0; s < n; s++) {
    track(s / RATE, p);
    const x = p[0], z = p[2];
    clearForests(p, s / RATE);
    raw[s * 2] = p[0] - x; raw[s * 2 + 1] = p[2] - z;
  }
  const out = new Float64Array(n * 2), sg = 0.085 * RATE, R = Math.ceil(sg * 2.6);
  for (let s = 0; s < n; s++) for (let d = 0; d < 2; d++) {
    let sum = 0, w = 0;
    for (let k = -R; k <= R; k++) {
      const g = Math.exp(-0.5 * (k / sg) * (k / sg));
      sum += g * raw[Math.max(0, Math.min(n - 1, s + k)) * 2 + d]; w += g;
    }
    out[s * 2 + d] = sum / w;
  }
  return out;
}

// ---------------------------------------------------------------- captions
const LINE_TYPING = '…and there was such joy in the house as had never been known before, and they lived happily ever';
const LINE_END = '…and they lived happily ever';
export const HOOK_LINE = 'This is a real AI model choosing one word.';

export class Captions {
  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = 1920; this.canvas.height = 1080;
    this.g = this.canvas.getContext('2d');
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.flipY = false;
    this.texture.premultiplyAlpha = true;
    this.texture.generateMipmaps = false;
    this.texture.minFilter = this.texture.magFilter = THREE.LinearFilter;
    this.texture.colorSpace = THREE.NoColorSpace;
    this.key = '';
    const million = (N_PARAMS / 1e6).toFixed(1);
    this.footer = `Every light in this film is a real number from one pass of a ${million}-million-parameter model.`;
  }

  // what is on screen at time t: a list of {text, x, y, size, weight, alpha, typed, cursor}
  items(t, chosen) {
    const out = [];
    if (t < 3.0) out.push({ text: HOOK_LINE, y: 300, size: 78, weight: 650, alpha: 1 - smooth(2.62, 2.98, t) });
    if (t > 3.7 && t < 12.9) {
      // at least one character from the start: a lone cursor reads as a stray rectangle
      const chars = Math.max(1, Math.floor(clamp01((t - 3.75) / 5.75) * LINE_TYPING.length));
      const blink = chars < LINE_TYPING.length || Math.floor(t * 2.2) % 2 === 0;
      out.push({ text: LINE_TYPING, typed: chars, cursor: blink, space: chars >= LINE_TYPING.length, y: 928, size: 36, weight: 450, alpha: smooth(3.7, 3.98, t) * (1 - smooth(12.3, 12.9, t)) });
    }
    if (t > 51.6) {
      const done = t >= CHOICE_T;
      const blink = Math.floor(t * 2.2) % 2 === 0;
      out.push({
        text: `${LINE_END} ${chosen}.`, typed: done ? undefined : LINE_END.length, cursor: !done && blink,
        space: true, y: 858, size: 62, weight: 550, alpha: smooth(51.6, 52.3, t),
      });
      if (t > 55.3) out.push({ text: this.footer, y: 956, size: 36, weight: 420, alpha: smooth(55.3, 56.4, t) });
    }
    return out;
  }

  draw(t, chosen) {
    const items = this.items(t, chosen);
    const key = JSON.stringify(items.map((i) => [i.text, i.typed, i.cursor, Math.round(i.alpha * 120)]));
    if (!items.length) return null;
    if (key === this.key) return this.texture;
    this.key = key;
    const g = this.g;
    g.clearRect(0, 0, 1920, 1080);
    for (const it of items) {
      if (it.alpha <= 0) continue;
      g.save();
      g.globalAlpha = it.alpha;
      g.font = `${it.weight} ${it.size}px ${SANS}`;
      g.textBaseline = 'middle';
      g.textAlign = 'left';
      const x = 960 - g.measureText(it.text).width / 2;
      let text = it.typed === undefined ? it.text : it.text.slice(0, it.typed);
      if (it.cursor) text += (it.space ? ' ' : '') + '▍';
      // soft shadow, no box
      g.fillStyle = '#fff';
      g.shadowColor = 'rgba(0,0,0,0.85)';
      g.shadowBlur = it.size * 0.5;
      g.shadowOffsetY = it.size * 0.04;
      g.fillText(text, x, it.y);
      g.shadowColor = 'rgba(0,0,0,0.6)';
      g.shadowBlur = it.size * 0.14;
      g.fillText(text, x, it.y);
      g.restore();
    }
    this.texture.needsUpdate = true;
    return this.texture;
  }
}

// ---------------------------------------------------------------- the film
export class Film {
  constructor(app) {
    const { city, labels, layout } = app;
    const data = city.data;
    this.data = data;
    this.city = city;
    const id = data.ids[data.focus], best = data.final.ids[0];
    const ctx = {
      mono: layout[id], monoH: city.monoH[id], after: layout[best],
      afterTop: city.lift.base.y - 24,
    };
    this.chosen = labels[best].trim();
    this.keys = keys(data, city.towers, ctx);
    const sigma = (t) => {
      // tighter along the beam flight, broader over the long pull-back
      let s = 0.34;
      s = s + (0.2 - s) * smooth(29.6, 30.4, t) * (1 - smooth(32.8, 33.6, t));
      s = s + (0.62 - s) * smooth(52.5, 54.5, t);
      s = s + (0.24 - s) * (1 - smooth(0.0, 2.0, t));
      return s;
    };
    const track = sampleTrack(this.keys, (k) => k.pos, sigma);
    const delta = forestOffsets(track);
    this.posAt = (t, out) => {
      track(t, out);
      const x = clamp01(t / DURATION) * (delta.length / 2 - 1), i = Math.min(delta.length / 2 - 2, Math.floor(x)), f = x - i;
      out[0] += delta[i * 2] * (1 - f) + delta[i * 2 + 2] * f;
      out[2] += delta[i * 2 + 1] * (1 - f) + delta[i * 2 + 3] * f;
      return out;
    };
    this.targetAt = sampleTrack(this.keys, (k) => k.target, (t) => sigma(t) * 1.1);
    this.lensAt = sampleTrack(this.keys, (k) => [k.fov, k.exposure, k.aperture], () => 0.4);
    this.focusAt = sampleTrack(this.keys, (k) => [k.focus ?? Math.hypot(k.pos[0] - k.target[0], k.pos[1] - k.target[1], k.pos[2] - k.target[2])], () => 0.3);
    this.captions = typeof document !== 'undefined' ? new Captions() : null;
    this._p = [0, 0, 0]; this._q = [0, 0, 0]; this._l = [0, 0, 0]; this._f = [0];
  }

  camera(t, camera) {
    const p = this.posAt(t, this._p), q = this.targetAt(t, this._q), l = this.lensAt(t, this._l);
    camera.position.set(p[0], p[1], p[2]);
    camera.fov = l[0];
    camera.up.set(0, 1, 0);
    camera.lookAt(q[0], q[1], q[2]);
    return { exposure: l[1], aperture: Math.max(0, l[2]), focus: this.focusAt(t, this._f)[0] };
  }

  // The air of the film: as the camera draws back, the haze thins and cools so the whole
  // building stands out of the dark plain (k = 0 is the air everywhere else).
  atmosphere(shared, k) {
    const a = (this.air ??= { dawn: shared.uDawn.value.clone(), horizon: shared.uSkyHorizon.value.clone(), fog: shared.uFog.value.clone() });
    shared.uDawn.value.copy(a.dawn).multiplyScalar(1 - 0.55 * k);
    shared.uSkyHorizon.value.copy(a.horizon).multiplyScalar(1 - 0.1 * k);
    shared.uFog.value.set(a.fog.x * (1 - 0.58 * k), a.fog.y, a.fog.z * (1 - 0.45 * k), a.fog.w);
  }

  // set everything that changes with time apart from the camera
  apply(t, shared) {
    const city = this.city, f = this.data.focus, n = this.data.n;
    this.atmosphere(shared, smooth(52.6, 57.0, t));
    // the stones give up their numbers: " ever" first, the rest of the sentence after
    city.setProgress((p) => (p === f ? 0.34 + 0.66 * smooth(-0.4, 3.0, t) : smooth(0.4 + (p / n) * 2.6, 3.2 + (p / n) * 3.2, t)));
    city.uHook.value = 1 + 0.55 * Math.exp(-Math.max(0, t) * 1.4) + 0.1 * Math.sin(t * 5.3);
    city.uCrown.value = 0.8 + 0.2 * smooth(39.5, 42.0, t);
    city.uLex.value.z = CHOICE_T + 0.1;
    for (let l = 0; l < 8; l++) {
      shared.uFire.value[l] = FIRE_T[l];
      shared.uForestFire.value[l] = FOREST_T[l];
    }
  }

  state(t) {
    const ignite = (l) => {
      const dt = t - LENS_T[l];
      const on = smooth(-0.35, 0.05, dt);
      const strong = l === 1 ? 2.6 : 0.8;
      const hold = l === 1 ? 3.4 : l === 7 ? 1.6 : 1.1;
      const away = t < 40.2 ? 1 - 0.72 * smooth(hold, hold + 0.7, dt) : 1;
      return on * away * (1 + (dt > 0 ? strong * Math.exp(-dt * (l === 1 ? 1.7 : 3.0)) : 0));
    };
    // The winner is not faded out and replaced: the lifting word takes over from the rooftop
    // label in the same place at the same letter size, and only then leaves it.
    const handover = smooth(51.9, 52.15, t);
    const liftK = handover * (0.34 + 0.66 * smooth(52.2, 53.3, t));
    return {
      lensGain: ignite,
      lensScale: (l) => (l === 1 ? 0.82 + 0.3 * smooth(-0.3, 0.9, t - LENS_T[1]) : 0.9 + 0.1 * smooth(-0.3, 0.5, t - LENS_T[l])),
      crownLabels: (k) => {
        // the lesser candidates resolve first, the answer last
        const when = 41.2 + (19 - k) * 0.36;
        // ...and the others step back as the sentence returns, leaving the sky to the answer
        return smooth(when, when + 0.7, t) * (1 - (k === 0 ? smooth(51.8, 52.5, t) : smooth(51.3, 52.0, t)));
      },
      answer: t > 51.7 ? { word: 1 - handover } : null,
      // a rooftop word the camera brushes past would fill the screen: it fades out first
      crownNear: true,
      lift: t > 51.9 ? {
        morph: smooth(52.05, CHOICE_T, t),
        gain: liftK * (1 + 1.5 * Math.exp(-Math.max(0, t - CHOICE_T) * 1.6) * smooth(CHOICE_T - 0.15, CHOICE_T, t)),
        rise: 20 * smooth(52.0, CHOICE_T, t) + 26 * smooth(CHOICE_T - 0.3, 58.5, t),
        scale: 0.55 + 0.45 * smooth(52.0, CHOICE_T, t) + 5.4 * smooth(53.6, 58.4, t),
      } : null,
      lodBias: 1.25,
      // the splitting stone lights its neighbours while we are beside it, not from a mile off
      hookLight: 1 - 0.9 * smooth(3.0, 5.2, t),
    };
  }
}

export { BASE_Y, LAYER_H, MLP_FLOOR };
