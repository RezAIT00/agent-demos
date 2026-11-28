// WP-F: minimal spherical world implementing the slice of `engine.world` (contract 4.2) that the player needs.
// Used by dev scenes (engine.world = makeFakeWorld(bodies)) and as the player's private fallback when engine.world is absent.
// Body = { id, kind:'star'|'planet'|'moon', radius, centerUniv:Vector3, velUniv:Vector3, quat:Quaternion, desc:{ gravity, atmosphere, rotationPeriod? }, parts:{} }
import * as THREE from 'three';

const _d = new THREE.Vector3();

export function makeBody({ id = 'p0', kind = 'planet', radius = 2.4e6, center = [0, 0, 0], gravity = 9, atmosphere = null, rotationPeriod = 0, extra } = {}) {
  return {
    id, kind, radius,
    centerUniv: new THREE.Vector3(...center), velUniv: new THREE.Vector3(), quat: new THREE.Quaternion(),
    desc: { gravity, atmosphere, rotationPeriod, radius, ...(extra || {}) }, parts: {},
  };
}

/** Standard Earth-ish test atmosphere (matches contract 4.1 field names). */
export function testAtmosphere(height = 1.0e5, scaleH = 8000) {
  return { height, pressure: 1, rayleigh: [5.8e-6, 13.5e-6, 33.1e-6], mie: 2e-5, mieG: 0.76, scaleH: { r: scaleH, m: 1200 }, tint: [1, 1, 1] };
}

export function densityAt(body, altitude) {
  const atm = body.desc && body.desc.atmosphere;
  if (!atm || altitude < -50) return altitude < -50 && atm ? 1 : 0;
  const H = (atm.scaleH && atm.scaleH.r) || atm.height / 10;
  const top = atm.height || H * 12;
  let d = Math.exp(-Math.max(altitude, 0) / H) * Math.min(1, atm.pressure == null ? 1 : atm.pressure);
  if (altitude > top * 0.7) d *= Math.max(0, 1 - (altitude - top * 0.7) / (top * 0.3));
  return d;
}

export function makeFakeWorld(bodies) {
  return {
    _fake: true, bodies, system: null, galaxy: null,
    nearestBody(pos, out) {
      let best = null, bd = Infinity, bAlt = Infinity;
      for (let i = 0; i < bodies.length; i++) {
        const b = bodies[i];
        const dist = _d.copy(pos).sub(b.centerUniv).length();
        const alt = dist - b.radius;
        if (alt < bAlt) { bAlt = alt; bd = dist; best = b; }
      }
      if (!best) return null;
      const o = out || {};
      o.body = best; o.dist = bd; o.altitude = bAlt;
      return o;
    },
    gravityAt(pos, out) {
      out.set(0, 0, 0);
      for (let i = 0; i < bodies.length; i++) {
        const b = bodies[i];
        if (b.kind === 'star') continue;
        const g0 = b.desc && b.desc.gravity;
        if (!g0) continue;
        _d.copy(b.centerUniv).sub(pos);
        const dist = Math.max(_d.length(), b.radius * 0.5);
        const r = b.radius / dist;
        out.addScaledVector(_d, (g0 * r * r) / dist);
      }
      return out;
    },
    atmosphereAt(pos) {
      let best = null, bd = 0;
      for (let i = 0; i < bodies.length; i++) {
        const b = bodies[i];
        if (!b.desc || !b.desc.atmosphere) continue;
        const alt = _d.copy(pos).sub(b.centerUniv).length() - b.radius;
        const d = densityAt(b, alt);
        if (d > bd) { bd = d; best = b; }
      }
      return { density: bd, body: best };
    },
    sunDirAt(pos, out) { return out.set(0, 0, -1); },
  };
}
