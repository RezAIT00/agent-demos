// WP-G ship adapter. Combat asks for enemy models here. Default = a small built-in fallback (4 silhouettes, 2 draw calls each, shared geometry/material);
// when WP-E's builder is available, call setEnemyBuilder(buildEnemyShip) (done in index.js if src/ship exists).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

import { buildEnemyShip } from '../ship/index.js';

let externalBuilder = buildEnemyShip;                // WP-E builder by default; setEnemyBuilder(null) forces the built-in fallback models
export function setEnemyBuilder(fn) { externalBuilder = fn; }
export function hasExternalBuilder() { return !!externalBuilder; }

/** kind: 'drone'|'fighter'|'gunship'|'cruiser' -> ShipModel (§4.5) */
export function makeEnemyModel(kind, seed) {
  if (externalBuilder) { try { const m = externalBuilder(kind, seed); if (m && m.group) return m; } catch (e) { console.warn('[combat] enemy builder failed, using fallback:', e); } }
  return buildFallbackEnemy(kind, seed);
}

// ---------------------------------------------------------------- fallback ---------------------------------------------------------
const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(1, 1, 1), _p = new THREE.Vector3();
class Parts {
  constructor() { this.hull = []; this.glow = []; this.dark = []; }
  add(list, geo, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
    _e.set(rx, ry, rz); _q.setFromEuler(_e); _p.set(x, y, z); _s.set(sx, sy, sz);
    _m4.compose(_p, _q, _s);
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    g.applyMatrix4(_m4);
    g.deleteAttribute('uv');
    list.push(g);
  }
  box(w, h, d, x, y, z, rx, ry, rz, list = this.hull) { this.add(list, new THREE.BoxGeometry(w, h, d), x, y, z, rx, ry, rz); }
  cyl(rt, rb, len, x, y, z, list = this.hull, seg = 8) { this.add(list, new THREE.CylinderGeometry(rt, rb, len, seg), x, y, z, Math.PI / 2, 0, 0); } // along Z
  cone(r, len, x, y, z, list = this.hull, seg = 6) { this.add(list, new THREE.ConeGeometry(r, len, seg), x, y, z, -Math.PI / 2, 0, 0); } // tip toward -Z
  sphere(r, x, y, z, list = this.hull, sx = 1, sy = 1, sz = 1) { this.add(list, new THREE.SphereGeometry(r, 10, 7), x, y, z, 0, 0, 0, sx, sy, sz); }
  dome(r, x, y, z, list = this.hull) { this.add(list, new THREE.SphereGeometry(r, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), x, y, z); }
  build() {
    const mk = (l) => { if (!l.length) return null; const g = mergeGeometries(l, false); g.computeBoundingSphere(); l.forEach((x) => x.dispose()); return g; };
    return { hull: mk(this.hull), glow: mk(this.glow), dark: mk(this.dark) };
  }
}

const MATS = {};
function mats() {
  if (MATS.hull) return MATS;
  MATS.hull = new THREE.MeshStandardMaterial({ color: 0x4a4f5a, metalness: 0.75, roughness: 0.38, flatShading: true });
  MATS.dark = new THREE.MeshStandardMaterial({ color: 0x15171c, metalness: 0.6, roughness: 0.55, flatShading: true });
  MATS.glow = new THREE.MeshBasicMaterial({ color: new THREE.Color(14, 2.2, 0.9), toneMapped: false });
  MATS.eng = new THREE.MeshBasicMaterial({ color: new THREE.Color(10, 5.5, 2.4), toneMapped: false });
  return MATS;
}

const DEFS = {
  drone(p) {
    p.add(p.hull, new THREE.OctahedronGeometry(1, 0), 0, 0, 0, 0, 0, 0, 1.7, 0.85, 3.3);
    p.box(0.25, 0.1, 3.6, 3.0, 0, 0.8, 0, -0.55, 0.35); p.box(0.25, 0.1, 3.6, -3.0, 0, 0.8, 0, 0.55, -0.35);
    p.box(3.4, 0.14, 0.9, 2.4, 0, 1.6, 0, 0.0, 0.0, p.dark); p.box(3.4, 0.14, 0.9, -2.4, 0, 1.6, 0, 0.0, 0.0, p.dark);
    p.sphere(0.8, 0, 0.45, -1.4, p.glow);                       // red eye
    p.box(0.2, 0.2, 2.0, 0, 0.55, 0.6, 0, 0, 0, p.glow);
    return { length: 8, radius: 5.5, hardpoints: [{ x: 1.3, y: -0.2, z: -3.4 }, { x: -1.3, y: -0.2, z: -3.4 }], engines: [{ x: 0, y: 0, z: 3.4, s: 1.5 }] };
  },
  fighter(p) {
    p.cone(1.5, 15, 0, 0, -0.5, p.hull, 7);                       // fuselage
    p.sphere(1.2, 0, 0.7, 1.0, p.dark, 0.9, 0.7, 2.0);           // canopy
    for (const s of [-1, 1]) {
      p.box(7.2, 0.28, 4.6, s * 4.6, -0.1, 3.0, 0, s * -0.55, s * 0.08);           // swept wings
      p.box(0.3, 2.4, 2.8, s * 8.0, 0.7, 4.3, 0, 0, s * 0.2, p.dark);               // wingtip fins
      p.box(0.2, 0.2, 5.2, s * 4.4, 0.08, 2.2, 0, s * -0.55, 0, p.glow);              // red leading-edge strip
      p.cyl(0.7, 0.9, 4, s * 1.5, 0, 5.4, p.dark);                                     // engine nacelles
      p.cyl(0.6, 0.6, 0.3, s * 1.5, 0, 7.4, p.glow);
      p.cyl(0.18, 0.18, 4.2, s * 3.3, -0.35, -1.2, p.dark);                            // guns
    }
    return { length: 16, radius: 9, hardpoints: [{ x: 3.3, y: -0.35, z: -3.4 }, { x: -3.3, y: -0.35, z: -3.4 }], engines: [{ x: 1.5, y: 0, z: 7.5, s: 2 }, { x: -1.5, y: 0, z: 7.5, s: 2 }] };
  },
  gunship(p) {
    p.cyl(4.2, 5.4, 30, 0, 0, 0, p.hull, 10);
    p.cone(4.2, 12, 0, 0, -21, p.hull, 10);
    p.sphere(3.1, 0, 3.6, -6, p.dark, 1, 0.65, 1.7);
    p.box(1.2, 0.5, 6, 0, 4.8, -6.5, 0, 0, 0, p.glow);
    for (const s of [-1, 1]) {
      p.cyl(2.5, 2.9, 22, s * 10.5, -0.6, 3, p.hull, 8); p.box(8, 1.0, 5, s * 6.2, -0.3, 2, 0, 0, s * 0.05, p.dark);
      p.cyl(0.55, 0.55, 18, s * 4.2, -2.0, -17, p.dark, 6); p.cyl(0.3, 0.3, 4, s * 4.2, -2.0, -28, p.glow, 6);
      p.box(0.5, 0.5, 14, s * 10.5, 2.0, 2, 0, 0, 0, p.glow);
      p.cyl(1.6, 1.8, 2, s * 10.5, -0.6, 15.2, p.glow, 8);
      p.cyl(1.4, 1.5, 2, s * 3.2, 1.0, 15.2, p.glow, 8);
    }
    p.box(12, 0.5, 3, 0, 5.6, 12, 0, 0, 0, p.dark);
    return { length: 40, radius: 22, hardpoints: [{ x: 4.2, y: -2, z: -26 }, { x: -4.2, y: -2, z: -26 }, { x: 10.5, y: -0.6, z: -8 }, { x: -10.5, y: -0.6, z: -8 }],
      engines: [{ x: 10.5, y: -0.6, z: 16, s: 3.8 }, { x: -10.5, y: -0.6, z: 16, s: 3.8 }, { x: 3.2, y: 1, z: 16, s: 3.2 }, { x: -3.2, y: 1, z: 16, s: 3.2 }] };
  },
  cruiser(p) {
    p.box(34, 15, 170, 0, 0, 0);
    p.box(26, 7, 120, 0, 11, 14, 0, 0, 0, p.dark);
    p.box(18, 22, 34, 0, 22, 44);                                // bridge tower
    p.box(14, 3, 20, 0, 34.5, 46, 0, 0, 0, p.dark);
    p.add(p.glow, new THREE.BoxGeometry(12, 1.0, 1.4), 0, 31.5, 36.8);        // bridge windows
    p.cone(17, 70, 0, -0.5, -118, p.hull, 4);                    // prow
    for (const s of [-1, 1]) {
      p.box(22, 10, 110, s * 28, -2, 22); p.box(16, 4, 70, s * 31, 5, 6, 0, 0, 0, p.dark);
      p.cone(11, 50, s * 28, -2, -58, p.hull, 4);
      for (let i = 0; i < 5; i++) p.dome(4.4, s * 28, 4.4, -14 + i * 22, p.dark);   // turrets
      p.box(0.8, 0.8, 110, s * 17.4, -2, 22, 0, 0, 0, p.glow);                      // hull stripe
      p.box(0.8, 0.8, 150, s * 17.2, 4, 0, 0, 0, 0, p.glow);
      for (let i = 0; i < 6; i++) p.box(1.0, 1.2, 8, s * 7.2, 7.5, -60 + i * 22, 0, 0, 0, p.glow);
      p.cyl(7.5, 8.5, 24, s * 22, -1, 96, p.dark, 10); p.cyl(6.4, 6.4, 1.6, s * 22, -1, 108.6, p.glow, 10);
    }
    p.cyl(8.5, 9.5, 26, 0, 0, 96, p.dark, 10); p.cyl(7.2, 7.2, 1.6, 0, 0, 109.4, p.glow, 10);
    p.box(10, 5, 150, 0, -10, 6, 0, 0, 0, p.dark);
    return { length: 260, radius: 100, hardpoints: [-14, 8, 30, 52, 74].flatMap((z) => [{ x: 28, y: 8.8, z, type: 'gun' }, { x: -28, y: 8.8, z, type: 'gun' }]).slice(0, 8),
      engines: [{ x: 0, y: 0, z: 110, s: 9 }, { x: 22, y: -1, z: 109, s: 7.5 }, { x: -22, y: -1, z: 109, s: 7.5 }] };
  },
};

const CACHE = {};
function geoFor(kind) {
  if (CACHE[kind]) return CACHE[kind];
  const p = new Parts();
  const info = DEFS[kind](p);
  const geos = p.build();
  return (CACHE[kind] = { geos, info });
}

class FallbackModel {
  constructor(kind) {
    const { geos, info } = geoFor(kind), M = mats();
    this.kind = kind; this.fallback = true;
    this.group = new THREE.Group(); this.group.name = 'enemy-' + kind;
    for (const [k, mat] of [['hull', M.hull], ['dark', M.dark], ['glow', M.glow]]) {
      if (!geos[k]) continue;
      const m = new THREE.Mesh(geos[k], mat); m.matrixAutoUpdate = false; m.updateMatrix(); this.group.add(m);
    }
    this.length = info.length; this.radius = info.radius;
    this.hardpoints = info.hardpoints.map((h) => ({ pos: new THREE.Vector3(h.x, h.y, h.z), dir: new THREE.Vector3(0, 0, -1), type: h.type || 'gun' }));
    this.engines = info.engines.map((e) => ({ pos: new THREE.Vector3(e.x, e.y, e.z), dir: new THREE.Vector3(0, 0, 1), size: e.s }));
    this.cockpitEye = new THREE.Vector3(0, 1, -2); this.chaseOffset = new THREE.Vector3(0, 6, this.length * 1.4); this.gearHeight = 0;
    this.throttle = 0.6; this.shield = 1; this.flash = 0; this.damage = 0;
  }
  setThrottle(t) { this.throttle = t; }
  setBoost() {} setGear() {} setLights() {}
  setShield(s) { this.shield = s; }
  hitShield() { this.flash = 1; }
  setDamage(d) { this.damage = d; }
  update(dt) { this.flash = Math.max(0, this.flash - dt * 4); }
  dispose() { this.group.removeFromParent(); } // geometry/material are shared & cached
}
function buildFallbackEnemy(kind) { return new FallbackModel(DEFS[kind] ? kind : 'fighter'); }

/** Fallback PLAYER-class ship for dev scenes (sleek blue scout). */
export function buildFallbackPlayer() {
  const p = new Parts();
  p.cone(1.9, 26, 0, 0, -3, p.hull, 8);
  p.sphere(1.5, 0, 1.0, -3.4, p.dark, 0.85, 0.7, 2.6);
  for (const s of [-1, 1]) {
    p.box(11, 0.35, 8, s * 6.4, -0.1, 4.5, 0, s * -0.42, s * 0.06);
    p.box(0.3, 3.2, 4.4, s * 11.4, 1.0, 6.6, 0, 0, s * 0.25, p.dark);
    p.cyl(1.0, 1.3, 7.5, s * 2.6, -0.1, 8.5, p.dark, 10);
    p.cyl(0.9, 0.9, 0.5, s * 2.6, -0.1, 12.5, p.glow, 10);
    p.box(0.25, 0.25, 9.0, s * 6.0, 0.1, 3.5, 0, s * -0.42, 0, p.glow);
    p.cyl(0.22, 0.22, 6, s * 4.4, -0.45, -4.8, p.dark, 6);
  }
  const geos = p.build(), M = mats();
  const blue = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.2, 5.5, 14), toneMapped: false });
  const hull = new THREE.MeshStandardMaterial({ color: 0x9aa3b4, metalness: 0.8, roughness: 0.3, flatShading: true });
  const g = new THREE.Group();
  g.add(new THREE.Mesh(geos.hull, hull), new THREE.Mesh(geos.dark, M.dark), new THREE.Mesh(geos.glow, blue));
  return {
    group: g, length: 26, radius: 14, fallback: true,
    hardpoints: [{ pos: new THREE.Vector3(4.4, -0.45, -8), dir: new THREE.Vector3(0, 0, -1), type: 'gun' }, { pos: new THREE.Vector3(-4.4, -0.45, -8), dir: new THREE.Vector3(0, 0, -1), type: 'gun' },
      { pos: new THREE.Vector3(8.4, -0.8, 1), dir: new THREE.Vector3(0, 0, -1), type: 'missile' }, { pos: new THREE.Vector3(-8.4, -0.8, 1), dir: new THREE.Vector3(0, 0, -1), type: 'missile' }],
    engines: [{ pos: new THREE.Vector3(2.6, -0.1, 12.6), dir: new THREE.Vector3(0, 0, 1), size: 3 }, { pos: new THREE.Vector3(-2.6, -0.1, 12.6), dir: new THREE.Vector3(0, 0, 1), size: 3 }],
    cockpitEye: new THREE.Vector3(0, 1.2, -4), chaseOffset: new THREE.Vector3(0, 6, 34), gearHeight: 2,
    setThrottle() {}, setBoost() {}, setGear() {}, setShield() {}, hitShield() {}, setDamage() {}, setLights() {}, update() {}, dispose() { g.removeFromParent(); },
  };
}
