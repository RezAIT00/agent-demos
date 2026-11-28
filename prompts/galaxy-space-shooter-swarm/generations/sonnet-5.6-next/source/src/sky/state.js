// D2 shared sky state: where the star is, its colour/power, and helpers every D2 module uses (so planets are lit by the real star).
import * as THREE from 'three';

export function skyInfo(engine) {
  if (!engine.skyInfo) {
    engine.skyInfo = {
      hasStar: false,
      starPos: new THREE.Vector3(),          // universe position of the star centre (doubles)
      starColor: new THREE.Vector3(1, 0.96, 0.88),
      power: 3.0, refDist: 1.5e10, radius: 1e8,
      flare: 0,                              // 0..1 flare hook (corona boost)
      dim: 0,                                // 0..1: atmosphere/world sets this in daylight to fade the space sky (stars/Milky Way/nebulae)
      sunScreen: { x: 0, y: 0, on: false, vis: 0 }, // NDC position of the star for post effects (god rays / flares)
    };
  }
  return engine.skyInfo;
}

/** distance falloff of the star irradiance (compressed inverse-square so outer planets are not pitch black) */
export function starFalloff(si, d) {
  const f = Math.pow(si.refDist / Math.max(d, si.radius * 1.05), 1.4);
  return f < 0.12 ? 0.12 : f > 8 ? 8 : f;
}
export function irradianceAt(engine, pos, out) {
  const si = skyInfo(engine);
  if (!si.hasStar) return out.copy(engine.sunColor);
  const k = si.power * starFalloff(si, pos.distanceTo(si.starPos));
  return out.set(si.starColor.x * k, si.starColor.y * k, si.starColor.z * k);
}
/** unit direction from `pos` toward the star (universe frame) */
export function sunDirAt(engine, pos, out) {
  const si = skyInfo(engine);
  if (!si.hasStar) return out.copy(engine.sunDirUniv);
  out.copy(si.starPos).sub(pos);
  const l = out.length();
  return l > 1e-6 ? out.multiplyScalar(1 / l) : out.set(0, 0, -1);
}

const _m4 = new THREE.Matrix4();
const _q = new THREE.Quaternion();
/** view->universe rotation (3x3) from the camera quaternion */
export function viewToUniv(engine, out) { _m4.makeRotationFromQuaternion(engine.camQuat); return out.setFromMatrix4(_m4); }
/** universe vector (relative to camera) -> view space */
export function toView(engine, v, out) { _q.copy(engine.camQuat).invert(); return out.copy(v).applyQuaternion(_q); }

/** Planckian-ish colour (linear RGB, max channel = 1) for a temperature in K. */
export function blackbody(T, out = [1, 1, 1]) {
  const t = Math.min(Math.max(T, 1000), 40000) / 100;
  let r, g, b;
  if (t <= 66) { r = 255; g = 99.4708025861 * Math.log(t) - 161.1195681661; b = t <= 19 ? 0 : 138.5177312231 * Math.log(t - 10) - 305.0447927307; }
  else { r = 329.698727446 * Math.pow(t - 60, -0.1332047592); g = 288.1221695283 * Math.pow(t - 60, -0.0755148492); b = 255; }
  const c = (v) => Math.pow(Math.min(Math.max(v, 0), 255) / 255, 2.2);
  r = c(r); g = c(g); b = c(b);
  const m = Math.max(r, g, b) || 1;
  out[0] = r / m; out[1] = g / m; out[2] = b / m;
  return out;
}

export function hsv(h, s, v, out = [0, 0, 0]) {
  h = ((h % 1) + 1) % 1;
  const i = Math.floor(h * 6), f = h * 6 - i, p = v * (1 - s), q = v * (1 - f * s), t = v * (1 - (1 - f) * s);
  const m = i % 6;
  out[0] = [v, q, p, p, t, v][m]; out[1] = [t, v, v, q, p, p][m]; out[2] = [p, p, t, v, v, q][m];
  return out;
}
/** rotate the hue of a linear RGB triplet by `a` turns (YIQ rotation) */
export function hueShift(c, a) {
  const th = a * Math.PI * 2, cs = Math.cos(th), sn = Math.sin(th);
  const y = 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2];
  const i = 0.596 * c[0] - 0.274 * c[1] - 0.322 * c[2];
  const q = 0.211 * c[0] - 0.523 * c[1] + 0.312 * c[2];
  const i2 = i * cs - q * sn, q2 = i * sn + q * cs;
  return [Math.max(0, y + 0.956 * i2 + 0.621 * q2), Math.max(0, y - 0.272 * i2 - 0.647 * q2), Math.max(0, y - 1.106 * i2 + 1.703 * q2)];
}

export function randomUnit(rng, out = new THREE.Vector3()) {
  const z = rng.range(-1, 1), a = rng.range(0, Math.PI * 2), r = Math.sqrt(1 - z * z);
  return out.set(r * Math.cos(a), z, r * Math.sin(a));
}
