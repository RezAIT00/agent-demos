// ---- props.js : the bench, the watchmaker's tools and the dust (not watch parts)
import * as THREE from 'three';
import { DEG, prog, smooth, smoother, lerp, polar } from './math.js';
import * as L from './layout.js';
import * as TL from './timeline.js';
import { MeshBuilder, revolve } from './geometry.js';
import { OIL_TIMES } from './parts_plate.js';

const Z1 = new THREE.Vector3(0, 0, 1);
// place a tool built along +Z (tip at the origin) at `tip`, handle towards `dir`
function poseAlong(m, tip, dir) {
  const q = new THREE.Quaternion().setFromUnitVectors(Z1, dir);
  return m.compose(tip, q, new THREE.Vector3(1, 1, 1));
}
const lathe = (prof, seg = 40) => revolve(prof, { seg, sharp: 35 * DEG });

export function addProps(film, reg) {
  film.setMotes();

  // ---- the bench ------------------------------------------------------------
  const bench = new MeshBuilder();
  revolve([[0, L.SURFACE_Z - 0.06, 0], [420, L.SURFACE_Z - 0.06, 0]], { mb: bench, seg: 96 });
  const benchGeo = bench.build();
  const nrm = benchGeo.attributes.normal;
  for (let i = 0; i < nrm.count; i++) nrm.setXYZ(i, 0, 0, 1);
  film.addProp(benchGeo, 'table', 7, (t, m) => m.identity());

  // ---- oiler: a fine steel point in a brass ferrule and wooden handle -------
  const needle = lathe([[0, 0, 5], [0.032, 0.012, 5], [0.040, 0.09, 5], [0.022, 0.28, 5], [0.030, 0.7, 5], [0.085, 3.6, 5], [0.16, 6.4, 5], [0.16, 6.5, 1]], 28);
  const ferrule = lathe([[0.16, 6.5, 0], [0.40, 6.55, 1], [0.42, 6.9, 0], [0.34, 7.0, 1], [0.36, 8.2, 0], [0.50, 8.35, 1], [0.50, 9.2, 0], [0.42, 9.3, 1]], 48);
  const handle = lathe([[0.42, 9.3, 0], [0.62, 9.8, 0], [0.70, 14.0, 0], [0.58, 20.0, 0], [0.45, 24.0, 0], [0, 24.2, 0]], 48);
  // droplet positions, by the time each is placed
  const spots = [];
  const want = { 'jw.third.oil': OIL_TIMES['jw.third'], 'jw.centre.oil': OIL_TIMES['jw.centre'], 'jw.barrel.oil': OIL_TIMES['jw.barrel'], 'bb.jewel.oil': 13.2, 'cb.jewel.oil': 23.75, 'tb.jewel.oil': 25.6 };
  for (const [id, T] of Object.entries(want)) {
    const e = reg.extras.find((x) => x.id === id);
    // where a pivot already stands in the jewel, the point goes beside it
    const [beside, up] = { 'cb.jewel.oil': [0.31, 0], 'tb.jewel.oil': [0.18, 0.045] }[id] || [0, 0];
    spots.push({ T, p: new THREE.Vector3(e.x + beside * Math.cos(38 * DEG), e.y + beside * Math.sin(38 * DEG), e.z + e.h * 0.75 + up), steep: id.startsWith('jw.') });
  }
  const oilerPose = (t, m) => {
    const s = spots.find((q) => t > q.T - 0.62 && t < q.T + 0.72);
    if (!s) return null;
    const az = 38 * DEG, el = (s.steep ? 62 : 52) * DEG;
    const dir = new THREE.Vector3(Math.cos(el) * Math.cos(az), Math.cos(el) * Math.sin(az), Math.sin(el));
    let d = 0;
    if (t < s.T - 0.05) d = 13 * Math.pow(1 - prog(t, s.T - 0.62, s.T - 0.05), 2.6);
    else if (t > s.T + 0.17) { const u = prog(t, s.T + 0.17, s.T + 0.72); d = 13 * u * u * (2 - u * u * 0.4); }
    return poseAlong(m, s.p.clone().addScaledVector(dir, d), dir);
  };
  film.addProp(needle, 'steel', 5, oilerPose);
  film.addProp(ferrule, 'gilt', 3, oilerPose);
  film.addProp(handle, 'ebony', 10, oilerPose);

  // ---- pegwood: starts the balance by pushing one timing screw --------------
  const peg = lathe([[0, 0, 0], [0.05, 0.03, 0], [0.08, 0.35, 0], [0.14, 2.4, 0], [0.24, 6.0, 0], [0.30, 9.0, 0], [0.30, 24.0, 0], [0, 24.0, 0]], 14);
  const SCREW_LOCAL = 100 * DEG;       // the timing screw that is pushed
  const pegPose = (t, m, st) => {
    const t0 = 39.02, t1 = 39.992;      // gone before the first tick
    if (t < t0 || t > t1) return null;
    const touch = L.BAL_R + 0.17;
    let r = touch, lift = 0;
    const rel = TL.NUDGE_RELEASE;
    if (t < TL.NUDGE_T0) { const u = smoother(prog(t, t0, TL.NUDGE_T0)); r = lerp(9.5, touch, u); lift = (1 - u) * 2.5; }
    else if (t > rel) {
      // flicks clear of the screw head before the balance swings back
      const a = prog(t, rel, rel + 0.026), b = prog(t, rel + 0.026, t1);
      r = touch + 0.62 * a + 14.0 * b; lift = 0.7 * a + 14.0 * b;
    }
    const theta = TL.nudgeTheta(Math.min(t, rel));
    const alpha = st.cage + SCREW_LOCAL + theta + 3.4 * DEG;
    const tip = new THREE.Vector3(L.TOURB[0] + r * Math.cos(alpha), L.TOURB[1] + r * Math.sin(alpha), (L.Z.balance[0] + L.Z.balance[1]) / 2 + lift);
    const el = 46 * DEG, out = alpha + 8 * DEG;
    const dir = new THREE.Vector3(Math.cos(el) * Math.cos(out), Math.cos(el) * Math.sin(out), Math.sin(el));
    return poseAlong(m, tip, dir);
  };
  film.addProp(peg, 'wood', 10, pegPose);
}
