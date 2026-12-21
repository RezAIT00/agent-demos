import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
// Static world collision. world.colliders = [{ mesh | geometry+matrix, material:'steel'|'grate'|'concrete'|'rubber'|'glass'|'paint' }]
export const MATS = ['steel', 'grate', 'concrete', 'rubber', 'glass', 'paint', 'water'];
// A collider with playerOnly:true (invisible edge walls) stops the capsule but not bullets or raycasts.
export function buildPhysics(colliders) {
  const solid = colliders.some(c => c.playerOnly) ? buildPhysics(colliders.filter(c => !c.playerOnly)) : null;
  const pos = [], mat = [], v = new THREE.Vector3();
  for (const c of colliders) {
    const g0 = c.geometry || c.mesh.geometry; if (c.mesh) c.mesh.updateWorldMatrix(true, false);
    const m = c.matrix || (c.mesh && c.mesh.matrixWorld) || new THREE.Matrix4();
    const g = g0.index ? g0.toNonIndexed() : g0, p = g.attributes.position, id = Math.max(0, MATS.indexOf(c.material || 'steel'));
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m); pos.push(v.x, v.y, v.z); mat.push(id); }
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const idx = new Uint32Array(pos.length / 3); for (let i = 0; i < idx.length; i++) idx[i] = i; geo.setIndex(new THREE.BufferAttribute(idx, 1));
  const bvh = new MeshBVH(geo), ray = new THREE.Ray(), box = new THREE.Box3(), seg = new THREE.Line3(), tp = new THREE.Vector3(), cp = new THREE.Vector3(), d = new THREE.Vector3(), before = new THREE.Vector3(), step = new THREE.Vector3();
  return {
    geo, bvh, triangles: idx.length / 3,
    raycast(o, dir, max = 1e4) {
      if (solid) return solid.raycast(o, dir, max);
      ray.origin.copy(o); ray.direction.copy(dir).normalize();
      const h = bvh.raycastFirst(ray, THREE.DoubleSide, 0, max); if (!h || h.distance > max) return null;
      const n = h.face.normal.clone(); if (n.dot(ray.direction) > 0) n.negate();
      return { point: h.point.clone(), normal: n, distance: h.distance, material: MATS[mat[geo.index.getX(h.faceIndex * 3)]] };
    },
    // Moves a standing capsule (feet at pos) by delta, sliding on walls and climbing small steps. Mutates pos.
    moveCapsule(pos, radius, height, delta) {
      let grounded = false, wall = false; const n = Math.max(1, Math.ceil(delta.length() / (radius * 0.5)));
      step.copy(delta).divideScalar(n);
      for (let s = 0; s < n; s++) {
        pos.add(step); seg.start.set(pos.x, pos.y + radius, pos.z); seg.end.set(pos.x, pos.y + height - radius, pos.z); before.copy(seg.start);
        box.makeEmpty(); box.expandByPoint(seg.start); box.expandByPoint(seg.end); box.expandByScalar(radius);
        bvh.shapecast({ intersectsBounds: b => b.intersectsBox(box), intersectsTriangle: t => {
          const dist = t.closestPointToSegment(seg, tp, cp);
          if (dist < radius) { d.copy(cp).sub(tp); if (d.lengthSq() < 1e-12) return; d.normalize(); seg.start.addScaledVector(d, radius - dist); seg.end.addScaledVector(d, radius - dist); if (d.y > 0.55) grounded = true; else if (Math.abs(d.y) < 0.4) wall = true; }
        } });
        pos.add(d.copy(seg.start).sub(before));
      }
      return { grounded, wall };
    }
  };
}
