// DEV ONLY: fake engine.player / combat / world / galaxy so the UI can be built and screenshotted before the other WPs land.
import * as THREE from 'three';
import { mulberry32 } from '../core/rng.js';
import { createGalaxy } from '../world/galaxy.js';

const SYL = ['ka', 've', 'ar', 'ion', 'tau', 'sol', 'ner', 'xi', 'or', 'ha', 'lum', 'dra', 'kel', 'pha', 'zen', 'ty', 'ra', 'mir', 'cas', 'el', 'bo', 'ri', 'an', 'ul'];
const CLS = [['O', 0.003, [0.6, 0.7, 1.0], 38000], ['B', 0.02, [0.7, 0.8, 1.0], 20000], ['A', 0.06, [0.85, 0.9, 1.0], 9000], ['F', 0.12, [1, 0.97, 0.88], 6800],
  ['G', 0.2, [1, 0.92, 0.7], 5700], ['K', 0.28, [1, 0.75, 0.5], 4500], ['M', 0.317, [1, 0.55, 0.38], 3200]];

export function makeFakeGalaxy(n = 6000, seed = 7) {
  const rng = mulberry32(seed), gauss = () => { let u = 0, v = 0; while (u === 0) u = rng(); v = rng(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(6.2831853 * v); };
  const pos = new Float32Array(3 * n), color = new Float32Array(3 * n), id = new Uint32Array(n), cls = new Uint8Array(n), R = 520;
  for (let i = 0; i < n; i++) {
    let x, y, z;
    if (i < n * 0.16) { const r = Math.abs(gauss()) * R * 0.17; const a = rng() * 6.283, b = gauss() * 0.5; x = Math.cos(a) * r; z = Math.sin(a) * r; y = b * r * 0.35; }
    else {
      const r = Math.pow(rng(), 0.72) * R, arm = i % 4, a = r / R * 5.2 + arm * 1.5708 + gauss() * (0.2 + 0.18 * (r / R));
      x = Math.cos(a) * r; z = Math.sin(a) * r; y = gauss() * 20 * (1.1 - 0.7 * r / R);
    }
    pos[3 * i] = x; pos[3 * i + 1] = y; pos[3 * i + 2] = z; id[i] = i;
    let u = rng(), k = 0; for (; k < CLS.length - 1; k++) { u -= CLS[k][1]; if (u < 0) break; }
    cls[i] = k; const c = CLS[k][2], m = 0.55 + 0.45 * rng();
    color[3 * i] = c[0] * m; color[3 * i + 1] = c[1] * m; color[3 * i + 2] = c[2] * m;
  }
  const names = new Map();
  const nameOf = (i) => { let s = names.get(i); if (!s) { const r = mulberry32(i * 7919 + 13); s = ''; const k = 2 + ((r() * 2) | 0); for (let j = 0; j < k; j++) s += SYL[(r() * SYL.length) | 0]; s = s[0].toUpperCase() + s.slice(1) + (r() < 0.4 ? '-' + (1 + ((r() * 99) | 0)) : ''); names.set(i, s); } return s; };
  return { seed, count: n, stars: { pos, color, id }, nameOf,
    system(i) { const r = mulberry32(i * 31 + 5), k = cls[i]; return { id: i, name: nameOf(i), posLy: [pos[3 * i], pos[3 * i + 1], pos[3 * i + 2]], danger: r(), star: { cls: CLS[k][0], temperature: CLS[k][3] * (0.9 + 0.2 * r()) }, planets: new Array(1 + ((r() * 7) | 0)).fill(0) }; } };
}

export function installFake(engine, o = {}) {
  const V = THREE.Vector3, Q = THREE.Quaternion;
  const galaxy = o.real ? createGalaxy(+(o.seed || 1337), 6000) : makeFakeGalaxy(6000, +(o.seed || 7));   // ?real=1 -> D1's actual galaxy
  const curId = o.real ? galaxy.homeId : 1431;
  const planet = { id: 'p1', kind: 'planet', desc: { name: 'Aurelia III', type: 'terran' }, centerUniv: o.center ? o.center.clone() : new V(0, -6.52e6, -1.55e6), quat: new Q(), radius: 6.4e6 };
  const stats = { hull: 640, hullMax: 800, shield: 312, shieldMax: 400, energy: 780, energyMax: 1000, warpCharge: 0.35 };
  const ship = { pos: new V(), vel: new V(0, 0, -612), quat: new Q(), angVel: new V(), mode: o.mode || 'combat', throttle: 0.72, boosting: o.boost === '1', gearDown: false, speed: 612, altitude: 0, nearest: null, assist: true };
  engine.player = { ship, stats, model: {}, camera: { shake() {} }, setTier() {}, target: null };
  if (o.roll || o.pitch) { // roll/pitch in degrees: right-handed rotations about the ship's forward axis (-Z) / right axis (+X)
    const e = new THREE.Euler(+(o.pitch || 0) * Math.PI / 180, 0, -(+(o.roll || 0)) * Math.PI / 180, 'YXZ'); ship.quat.setFromEuler(e);
    engine.camQuat.copy(ship.quat);
  }
  // warning scenarios
  const w = o.warn;
  if (w === 'hull') { stats.hull = 120; } else if (w === 'shield') { stats.shield = 0; } else if (w === 'heat') { engine.post.fx = { heat: 0.6 }; ship.mode = 'atmo'; } else if (w === 'warp') { stats.warpCharge = 0.67; }
  if (w === 'pullup') { ship.vel.set(0, -140, -200); }
  let eid = 0;
  const E = (kind, x, y, z, hp, sh, r) => ({ id: ++eid, team: 'enemy', kind, pos: new V(x, y, z), base: new V(x, y, z), vel: new V(0, 0, 0), quat: new Q(), radius: r, hp, hpMax: hp * 1.0 + (kind === 'cruiser' ? 0 : 20), shield: sh, shieldMax: sh, dead: false });
  const ents = new Set([E('fighter', -150, 55, -820, 90, 60, 12), E('fighter', 420, -60, -1500, 120, 60, 12), E('drone', 70, 30, -520, 25, 0, 5), E('drone', 120, -20, -610, 30, 0, 5), E('drone', 20, -45, -700, 28, 0, 5),
    E('gunship', -760, 170, -2300, 420, 200, 30), E('cruiser', 1100, 380, -4100, 2400, 900, 90), E('drone', -480, -120, -380, 30, 0, 5)]);
  engine.combat = { entities: ents, projectileSpeed: 1800, ammo: { missiles: 5, missilesMax: 8, regen: 0 }, kills: 12, loadout: { primary: 'plasma', secondary: 'missile' }, lock: o.lock != null ? +o.lock : undefined, nearestHostile(p, d) { let b = null, bd = d * d; for (const e of ents) { const q = e.pos.distanceToSquared(p); if (q < bd) { bd = q; b = e; } } return b; } };
  engine.world = { galaxy, system: { desc: o.real ? galaxy.system(curId) : { id: curId, name: galaxy.nameOf(curId), star: { cls: 'G', temperature: 5700 }, danger: 0.62 }, bodies: [planet] }, bodies: [planet],
    gravityAt(p, out) { return out.set(0, -9.4, 0); } };
  if (o.missions === '1') engine.missions = { current: [{ text: 'Destroy the hostile wave', progress: 3, goal: 8 }, { text: 'Scan Aurelia III', progress: 0, goal: 1 }, { text: 'Collect ore', progress: 20, goal: 20 }] };
  const g = engine.game;
  if (g) {
    g.started = true; g.tier = 3; g.credits = +(o.credits ?? 12450); g.resources = { ore: 84, crystal: 41, salvage: 63, data: 22 };
    g.upgrades = { hull: 3, shield: 2, engines: 2, weapons: 3, warp: 1, scanner: 2, cargo: 1, reactor: 2 }; g._v++;
    for (const v of [curId, 1500, 988, 1203, 77, 2301, 4020]) g.visited.add(v);
  }
  engine.addSystem({ order: 20, update() {
    const t = engine.time; ship.altitude = 0;
    for (const e of ents) { e.pos.set(e.base.x + Math.sin(t * 0.7 + e.id) * 30, e.base.y + Math.cos(t * 0.5 + e.id * 2) * 12, e.base.z + Math.sin(t * 0.3 + e.id) * 40); }
    const d = ship.pos.distanceTo(planet.centerUniv); ship.nearest = { body: planet, dist: d, altitude: d - planet.radius };
    ship.altitude = d - planet.radius;
    if (w !== 'heat' && w !== 'warp' && w !== 'hull' && w !== 'shield' && o.static !== '1') { stats.shield = 312 + Math.sin(t * 2) * 12; }
  } }, 20);
  return { galaxy, planet, ship, stats, ents };
}
