// One continuous camera move. Keys live in the frame of whatever they look at; the path is
// interpolated as a zoom (log distance) and low-pass filtered, so velocity never jumps.
import * as THREE from 'three';
import { FILM } from './timeline.js';
import { DEG } from './kinematics.js';
import { clamp } from './util.js';

// frame: 'W' the watch (first or last, they coincide), 'A' first watch, 'C' town (m), 'P' planet, 'B' last watch
// [t, frame, tx, ty, tz, distance, azimuth, elevation, fov, aperture(frame units), focusOffset]
export const KEYS = [];
export function setKeys(list) {
  KEYS.length = 0;
  for (const k of list) {
    const [t, f, x, y, z, d, az, el, fov, ap, fo = 0] = k;
    KEYS.push({ t, f, p: new THREE.Vector3(x, y, z), d, az: az * DEG, el: el * DEG, fov, ap, fo });
  }
}

const tmp = new THREE.Vector3();
function resolve(k, frames, late) {
  const name = k.f === 'W' ? (late ? 'B' : 'A') : k.f;
  const mw = frames[name].matrixWorld;
  const e = mw.elements;
  const scale = Math.hypot(e[0], e[1], e[2]);
  const T = k.p.clone().applyMatrix4(mw);
  const rot = new THREE.Matrix3().setFromMatrix4(mw).multiplyScalar(1 / scale);
  const ce = Math.cos(k.el), se = Math.sin(k.el), ca = Math.cos(k.az), sa = Math.sin(k.az);
  const dir = new THREE.Vector3(ce * sa, se, ce * ca).applyMatrix3(rot);
  const up = new THREE.Vector3(-se * sa, ce, -se * ca).applyMatrix3(rot);
  return { t: k.t, T, d: k.d * scale, dir, up, fov: k.fov, ap: k.ap * scale, fo: k.fo * scale };
}

// a single key as a camera, for the live page
export function resolveKey(k, frames, late) {
  const [t, f, x, y, z, d, az, el, fov, ap, fo = 0] = k;
  const r = resolve({ t, f, p: new THREE.Vector3(x, y, z), d, az: az * DEG, el: el * DEG, fov, ap, fo }, frames, late);
  return { T: r.T, d: r.d, dir: r.dir, up: r.up, fov: r.fov, aperture: r.ap, focus: r.d + r.fo };
}

// piecewise zoom interpolation (velocity jumps are removed by the filter in cameraAt)
function sampleKeys(R, t) {
  let i = 0;
  while (i < R.length - 2 && t >= R[i + 1].t) i++;
  const a = R[i], b = R[i + 1];
  const s = clamp((t - a.t) / (b.t - a.t));
  const r = b.d / a.d;
  const d = a.d * Math.pow(r, s);
  const w = Math.abs(Math.log(r)) < 0.02 ? s : (Math.pow(r, s) - 1) / (r - 1);
  const T = a.T.clone().lerp(b.T, w);
  const q = new THREE.Quaternion().setFromUnitVectors(a.dir, b.dir);
  const qs = new THREE.Quaternion().slerp(q, s);
  const dir = a.dir.clone().applyQuaternion(qs);
  const up = a.up.clone().lerp(b.up, s).normalize();
  return { T, d, dir, up, fov: a.fov + (b.fov - a.fov) * s, ap: a.ap * (1 - w) + b.ap * w, fo: a.fo * (1 - w) + b.fo * w };
}

export function cameraAt(t, frames, { sigma = 0.2 } = {}) {
  const late = t > FILM / 2;
  // unroll the keys around the loop point so the filter sees a periodic move
  const R = [];
  const margin = 1.6;
  if (t < margin) for (const k of KEYS) if (k.t >= FILM - margin - 1.5 && k.t < FILM) R.push({ ...resolve(k, frames, false), t: k.t - FILM });
  let lo = 0, hi = KEYS.length - 1;
  while (lo < KEYS.length - 1 && KEYS[lo + 1].t < t - margin - 0.01) lo++;
  while (hi > 0 && KEYS[hi - 1].t > t + margin + 0.01) hi--;
  for (let i = lo; i <= hi; i++) R.push(resolve(KEYS[i], frames, late));
  if (t > FILM - margin) for (const k of KEYS) if (k.t > 0 && k.t <= margin + 1.5) R.push({ ...resolve(k, frames, true), t: k.t + FILM });

  const out = { T: new THREE.Vector3(), lnd: 0, dir: new THREE.Vector3(), up: new THREE.Vector3(), fov: 0, ap: 0, fo: 0 };
  let ws = 0;
  const N = 24;
  for (let i = -N; i <= N; i++) {
    const u = (i / N) * 2.6;
    const w = Math.exp(-0.5 * u * u);
    const s = sampleKeys(R, t + u * sigma);
    ws += w;
    out.T.addScaledVector(s.T, w);
    out.lnd += Math.log(s.d) * w;
    out.dir.addScaledVector(s.dir, w);
    out.up.addScaledVector(s.up, w);
    out.fov += s.fov * w;
    out.ap += s.ap * w;
    out.fo += s.fo * w;
  }
  out.T.multiplyScalar(1 / ws);
  const d = Math.exp(out.lnd / ws);
  out.dir.normalize();
  out.up.addScaledVector(out.dir, -out.up.dot(out.dir)).normalize();
  return { T: out.T, d, dir: out.dir, up: out.up, fov: out.fov / ws, aperture: out.ap / ws, focus: d + out.fo / ws };
}
