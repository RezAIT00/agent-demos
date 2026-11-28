// WP-D1 orbits.js - Kepler orbit maths. PURE (no three). Frame: ecliptic, +Y up (an orbit with inc=0 lies in the XZ plane, counter-clockwise seen from +Y).
// Moons: elements are expressed in the PARENT's equatorial frame (Y = parent's spin axis); World rotates them by the parent's axis quaternion.
export const TWO_PI = Math.PI * 2;
export const G = 6.674e-11;
/** Game star mass scale: real M_sun*G = 1.327e20; scaled down so the star's pull is mild at planetary distances (orbits are 5-10x closer than real). */
export const MU_SUN = 1.327e20 * 0.05;

export function solveKepler(M, e) {
  M = ((M % TWO_PI) + TWO_PI) % TWO_PI;
  let E = e < 0.8 ? M : Math.PI;
  for (let i = 0; i < 14; i++) {
    const d = (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
    E -= d;
    if (Math.abs(d) < 1e-12) break;
  }
  return E;
}

export function orbitalPeriod(a, mu) { return TWO_PI * Math.sqrt((a * a * a) / mu); }
export function hillRadius(aPlanet, muPlanet, muStar) { return aPlanet * Math.cbrt(muPlanet / (3 * muStar)); }
export function circularSpeed(mu, r) { return Math.sqrt(mu / r); }

const _out = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 };
/** Position + velocity (m, m/s) of an orbit {a,e,inc,node,peri,M0,period} at time t (s). Writes into `out` (default: shared scratch object - copy it!). */
export function orbitState(o, t, out = _out) {
  const n = TWO_PI / o.period;
  const E = solveKepler(o.M0 + n * t, o.e);
  const cE = Math.cos(E), sE = Math.sin(E), sq = Math.sqrt(1 - o.e * o.e), den = 1 - o.e * cE;
  const xp = o.a * (cE - o.e), yp = o.a * sq * sE;
  const vxp = (-o.a * n * sE) / den, vyp = (o.a * n * sq * cE) / den;
  const cw = Math.cos(o.peri), sw = Math.sin(o.peri), ci = Math.cos(o.inc), si = Math.sin(o.inc), cO = Math.cos(o.node), sO = Math.sin(o.node);
  const r11 = cO * cw - sO * sw * ci, r12 = -cO * sw - sO * cw * ci;
  const r21 = sO * cw + cO * sw * ci, r22 = -sO * sw + cO * cw * ci;
  const r31 = sw * si, r32 = cw * si;
  // astronomical (x,y,z=normal) -> Y-up: X=x, Y=z, Z=-y
  out.x = r11 * xp + r12 * yp; out.z = -(r21 * xp + r22 * yp); out.y = r31 * xp + r32 * yp;
  out.vx = r11 * vxp + r12 * vyp; out.vz = -(r21 * vxp + r22 * vyp); out.vy = r31 * vxp + r32 * vyp;
  return out;
}
