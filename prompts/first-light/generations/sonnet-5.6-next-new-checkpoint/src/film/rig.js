// Measures the world once so that every shot can be framed relative to it.
import * as THREE from 'three';
import { timeOfAssembly } from './timeline.js';
import { v3 } from './util.js';

export function measureWorld(world, applyWorld) {
  applyWorld(0);
  const a = world.anchors;
  const pos = (o) => new THREE.Vector3().setFromMatrixPosition(o.matrixWorld);

  const basis = new THREE.Matrix4().copy(a.weld.matrixWorld);
  const Ws = new THREE.Vector3(), Wn = new THREE.Vector3(), Ww = new THREE.Vector3();
  basis.extractBasis(Ws, Wn, Ww);
  Ws.normalize(); Wn.normalize(); Ww.normalize();
  const Wu = v3(0, 1, 0).addScaledVector(Wn, -Wn.y);
  if (Wu.lengthSq() < 1e-3) Wu.copy(Ww).negate();
  Wu.normalize();

  const C = pos(a.shipCenter), B = pos(a.bow), S = pos(a.stern);
  const engines = (a.engines || []).map((e) => ({ obj: e, p: pos(e), r: e.userData.radius || 8 }));
  const engineCenter = v3();
  let wsum = 0;
  for (const e of engines) { engineCenter.addScaledVector(e.p, e.r * e.r); wsum += e.r * e.r; }
  if (wsum) engineCenter.divideScalar(wsum); else engineCenter.copy(S);
  // framing size of the main cluster (outboard nacelle bells do not count)
  const bigR = Math.max(...engines.map((e) => e.r), 1);
  const engineSpread = Math.max(10, ...engines.filter((e) => e.r >= bigR * 0.75).map((e) => Math.hypot(e.p.y - engineCenter.y, e.p.z - engineCenter.z) + e.r));

  // ship extents with every plate in place
  world.setAssembly(1);
  world.root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(world.ship);
  world.setAssembly(0);
  world.root.updateMatrixWorld(true);
  if (world.info?.shipBounds?.isBox3) box.copy(world.info.shipBounds);

  // tallest structure inside a strip of deck, found by dropping rays (for low flights)
  const ray = new THREE.Raycaster();
  function deckHeight(x0, x1, z0, z1) {
    world.setAssembly(1);
    world.root.updateMatrixWorld(true);
    let best = -Infinity;
    for (let i = 0; i <= 14; i++) {
      for (let j = 0; j <= 4; j++) {
        ray.set(v3(x0 + ((x1 - x0) * i) / 14, 600, z0 + ((z1 - z0) * j) / 4), v3(0, -1, 0));
        const hit = ray.intersectObject(world.ship, true).find((h) => h.object.isMesh);
        if (hit) best = Math.max(best, hit.point.y);
      }
    }
    world.setAssembly(0);
    world.root.updateMatrixWorld(true);
    return Number.isFinite(best) ? best : box.max.y;
  }

  const clamps = (a.clamps || []).map(pos);
  const dock = a.dock ? pos(a.dock) : v3();

  const events = (world.assemblyEvents || []).map((e) => {
    const p = e.position?.isVector3 ? e.position.clone() : e.position ? pos(e.position) : C.clone();
    return { t: timeOfAssembly(e.p), p: e.p, pos: p, strength: e.strength ?? 0.6 };
  }).sort((x, y) => x.t - y.t);

  let flight = null;
  if (world.flightPath?.length >= 2) flight = new THREE.CatmullRomCurve3(world.flightPath.map((p) => p.clone()), false, 'centripetal');

  return {
    W: pos(a.weld), Wn, Ws, Wu, C, B, S, box, engines, engineCenter, engineSpread,
    clamps, dock, events, flight, deckHeight,
    length: Math.max(100, B.x - S.x),
    halfWidth: Math.max(Math.abs(box.max.z - C.z), Math.abs(box.min.z - C.z)),
    top: box.max.y, bottom: box.min.y,
  };
}
