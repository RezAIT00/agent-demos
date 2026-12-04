// do the two hand tools (oiler, pegwood) pass through any part?
//   node checks/tool-check.mjs
import * as THREE from 'three';
import * as K from '../src/kinematics.js';
import { addProps } from '../src/props.js';
import { buildMovement } from '../src/movement.js';
import { pointInRegion } from '../src/poly.js';

const built = buildMovement(); const reg = built.reg || built;
K.applyPhases(reg);
const props = [];
addProps({ setMotes() {}, addProp: (geo, mat, fin, pose) => props.push({ geo, mat, pose }) }, reg);
const tools = { oiler: props.filter((p) => ['steel', 'gilt', 'ebony'].includes(p.mat)), pegwood: props.filter((p) => p.mat === 'wood') };
const TOL = 0.012;

function inSolid(v, s) {
  if (v.z <= s.z0 + TOL || v.z >= s.z1 - TOL) return false;
  if (s.k === 'ann') { const r = Math.hypot(v.x - s.x, v.y - s.y); return r < s.r1 - TOL && (s.r0 <= 0 || r > s.r0 + TOL); }
  return pointInRegion([v.x, v.y], s.loops);
}

const out = {};
for (const [name, list] of Object.entries(tools)) {
  // surface points of the tool, from its own vertices
  const pts = [];
  for (const p of list) {
    const a = p.geo.attributes.position;
    const idx = p.geo.index;
    const get = (i) => new THREE.Vector3().fromBufferAttribute(a, i);
    const n = idx ? idx.count : a.count;
    for (let i = 0; i < n; i += 3) {
      const [A, B, C] = [0, 1, 2].map((k) => get(idx ? idx.getX(i + k) : i + k));
      const L = Math.max(A.distanceTo(B), B.distanceTo(C), C.distanceTo(A));
      const m = Math.min(40, Math.max(1, Math.ceil(L / 0.12)));
      for (let u = 0; u <= m; u += 1) for (let w = 0; u + w <= m; w += Math.max(1, Math.ceil(m / 4))) pts.push(A.clone().multiplyScalar(1 - (u + w) / m).addScaledVector(B, u / m).addScaledVector(C, w / m));
    }
  }
  const hits = new Map(); let times = 0;
  for (let t = 0; t < 40; t += 1 / 120) {
    const st = K.state(t);
    const m = new THREE.Matrix4();
    if (!list[0].pose(t, m, st)) continue;
    times++;
    const world = pts.map((q) => q.clone().applyMatrix4(m));
    const tbox = new THREE.Box3().setFromPoints(world);
    const g = K.groupMatrices(st);
    for (const p of reg.parts) {
      if (!p.solids.length) continue;
      const pm = K.partMatrix(p, t, g, reg, new THREE.Matrix4()); if (!pm) continue;
      const inv = pm.clone().invert();
      const lb = new THREE.Box3();
      for (const s of p.solids) {
        const bb = s.k === 'ann' ? [s.x - s.r1, s.y - s.r1, s.x + s.r1, s.y + s.r1] : s.loops[0].reduce((b, q) => [Math.min(b[0], q[0]), Math.min(b[1], q[1]), Math.max(b[2], q[0]), Math.max(b[3], q[1])], [1e9, 1e9, -1e9, -1e9]);
        lb.union(new THREE.Box3(new THREE.Vector3(bb[0], bb[1], s.z0), new THREE.Vector3(bb[2], bb[3], s.z1)));
      }
      if (!lb.clone().applyMatrix4(pm).intersectsBox(tbox)) continue;
      const v = new THREE.Vector3();
      let n = 0;
      for (const q of world) {
        v.copy(q).applyMatrix4(inv);
        if (!lb.containsPoint(v)) continue;
        if (p.solids.some((s) => inSolid(v, s))) n++;
      }
      if (n) { const h = hits.get(p.id) || { points: 0, t0: t, t1: t }; h.points = Math.max(h.points, n); h.t1 = t; hits.set(p.id, h); }
    }
  }
  out[name] = { instants: times, partsEntered: [...hits.entries()].map(([id, h]) => ({ id, from_s: +h.t0.toFixed(3), to_s: +h.t1.toFixed(3), points: h.points })) };
}
console.log(JSON.stringify(out, null, 1));
