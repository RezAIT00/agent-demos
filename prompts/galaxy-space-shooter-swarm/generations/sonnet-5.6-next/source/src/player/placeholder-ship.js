// WP-F private fallback ship (ShipModel interface, contract 4.5) used only when WP-E's builder is absent. Not art - just enough to fly with.
import * as THREE from 'three';

let _geo = null;
function geos() {
  if (_geo) return _geo;
  // fuselage: faceted dart (nose -Z), flat belly. Hand-built vertices -> flat shading.
  const P = [
    [0, 0.2, -13], [-1.6, 0.9, -3], [1.6, 0.9, -3], [-2.6, 0, 3], [2.6, 0, 3], [0, 2.0, 2], [-1.2, -0.7, 4.5], [1.2, -0.7, 4.5], [0, 0.6, 13 * 0.55],
    [0, -1.1, -2],
  ];
  const F = [[0, 1, 2], [1, 3, 5], [2, 5, 4], [1, 5, 2], [3, 6, 5], [4, 5, 7], [5, 6, 8], [5, 8, 7], [0, 9, 1], [0, 2, 9], [9, 3, 1], [9, 2, 4], [9, 6, 3], [9, 4, 7], [9, 7, 6], [6, 7, 8]];
  const pos = [];
  for (const f of F) for (const i of f) pos.push(...P[i]);
  const body = new THREE.BufferGeometry();
  body.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  body.computeVertexNormals();
  // swept wings
  const wp = [];
  for (const s of [1, -1]) {
    const rf = [1.4 * s, 0.3, -2], tip = [11 * s, 0, 6.5], rr = [2.2 * s, 0.3, 6];
    if (s > 0) wp.push(...rf, ...rr, ...tip); else wp.push(...rf, ...tip, ...rr);
  }
  const wings = new THREE.BufferGeometry();
  wings.setAttribute('position', new THREE.Float32BufferAttribute(wp, 3));
  wings.computeVertexNormals();
  _geo = { body, wings, glow: new THREE.CylinderGeometry(0.9, 0.5, 1, 14, 1, true), leg: new THREE.CylinderGeometry(0.12, 0.2, 1, 8) };
  _geo.glow.translate(0, -0.5, 0); // base at origin, extends to -Y (rotated later)
  _geo.leg.translate(0, -0.5, 0);
  return _geo;
}

export function buildPlaceholderShip({ tier = 1 } = {}) {
  const g = geos();
  const s = 1 + (tier - 1) * 0.12;
  const group = new THREE.Group();
  const hull = new THREE.MeshStandardMaterial({ color: 0x9aa7b8, metalness: 0.75, roughness: 0.32, flatShading: true, side: THREE.DoubleSide });
  const trim = new THREE.MeshStandardMaterial({ color: 0x2a3140, metalness: 0.6, roughness: 0.5, flatShading: true, side: THREE.DoubleSide });
  const body = new THREE.Mesh(g.body, hull);
  const wings = new THREE.Mesh(g.wings, trim);
  group.add(body, wings);
  const glowMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(8, 14, 40), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const flames = [];
  for (const x of [-0.9, 0.9]) {
    const f = new THREE.Mesh(g.glow, glowMat);
    f.rotation.x = -Math.PI / 2; // cylinder axis -Y -> +Z (behind the ship)
    f.position.set(x, 0.4, 7.2);
    group.add(f); flames.push(f);
  }
  const strip = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.1, 9), new THREE.MeshBasicMaterial({ color: new THREE.Color(2, 12, 30) }));
  strip.position.set(0, 1.45, 0.5); group.add(strip);
  const legs = [];
  for (const [x, z] of [[-2.2, 3], [2.2, 3], [0, -6]]) {
    const l = new THREE.Mesh(g.leg, trim); l.position.set(x, -0.4, z); l.scale.set(1, 0.001, 1); group.add(l); legs.push(l);
  }
  group.scale.setScalar(s);
  const model = {
    group, length: 26 * s, radius: 12 * s, hardpoints: [], engines: [{ pos: new THREE.Vector3(0.9, 0.4, 7), dir: new THREE.Vector3(0, 0, 1), size: 1 }],
    cockpitEye: new THREE.Vector3(0, 1.5 * s, -4.2 * s), chaseOffset: new THREE.Vector3(0, 5.2 * s, 17.5 * s), gearHeight: 3.6 * s,
    _t: 0, _boost: 0,
    setThrottle(t) { this._t = t; }, setBoost(b) { this._boost = b ? 1 : 0; }, setGear(v) { this._tg = v; },
    setShield() {}, hitShield() {}, setDamage() {}, setLights() {},
    _tg: 0, _g: 0,
    update(dt, engine) {
      this._g += Math.max(-dt * 0.6, Math.min(dt * 0.6, this._tg - this._g));
      for (const l of legs) l.scale.y = 0.001 + this._g * 3.2;
      const k = (0.2 + this._t * 1.6 + this._boost * 1.8);
      for (const f of flames) f.scale.set(1 + this._boost * 0.3, k * 2.2 + 0.1, 1 + this._boost * 0.3);
      glowMat.opacity = 0.35 + this._t * 0.5;
    },
    dispose() { group.removeFromParent(); glowMat.dispose(); hull.dispose(); trim.dispose(); },
  };
  return model;
}
