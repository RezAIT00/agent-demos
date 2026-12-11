// The 88 keys: ivory-white tops notched round the ebony sharps, cranked key sticks that run back
// under the action, balance rail buttons, capstans and backchecks. All turn about the balance
// rail in the vertex shader.
import * as THREE from 'three';
import { createBins, slabXZ, extrudeXY, normalise, rbox, cyl, rod, lathe, sweep, roundRect, smooth, T } from './geom.js';
import { POSE_GLSL, BALANCE } from './pose.js';

export function keySpec(pose) {
  const piv = `vec3(0.0, ${BALANCE.y.toFixed(1)}, ${BALANCE.z.toFixed(1)})`;
  return {
    key: 'grand-keys',
    uniforms: pose.uniforms,
    pars: `${POSE_GLSL}\nattribute float aNote;`,
    normal: `objectNormal = grandRotX(objectNormal, grandPose(aNote, 0).x);`,
    position: `transformed = grandRotX(transformed - ${piv}, grandPose(aNote, 0).x) + ${piv};
      grandAnchor = position + vec3(aNote * 3.7, 0.0, aNote * 11.0);`,
  };
}

export function createKeyboard(ctx, pose) {
  const { materials: M, layout, quality } = ctx;
  const live = quality === 'live';
  const group = new THREE.Group();
  group.name = 'keyboard';
  const keys = layout.keys;
  const bins = createBins();
  const still = createBins();

  for (let i = 0; i < keys.length; i++) {
    const k = keys[i];
    const a = { aNote: i };
    const nt = layout.notes[i];
    const h = nt.hammer;
    if (k.white) {
      const L = k.x - k.width / 2, R = k.x + k.width / 2;
      const prev = keys[i - 1], next = keys[i + 1];
      const tl = prev && !prev.white ? Math.max(L, prev.x + prev.width / 2 + 0.55) : L;
      const tr = next && !next.white ? Math.min(R, next.x - next.width / 2 - 0.55) : R;
      const poly = (grow, front) => {
        const pts = [[L + grow, front], [R - grow, front]];
        if (tr < R - 0.1) pts.push([R - grow, -52.6], [tr - grow, -52.6]);
        pts.push([tr - grow, -153], [tl + grow, -153]);
        if (tl > L + 0.1) pts.push([tl + grow, -52.6], [L + grow, -52.6]);
        return pts;
      };
      const top = k.yTop;
      bins.add('ivory', slabXZ(poly(0, 0.7), top - 2.6, top, { bevel: 0.75, bevelSegments: 2 }), null, a);
      bins.add('wood', slabXZ(poly(0.12, -1.4), top - 21.5, top - 2.55, { bevel: 0.3, bevelSegments: 1 }), null, a);
      bins.add('ivory', rbox(k.width - 0.2, 20, 1.8, 0.6, 2), T(k.x, top - 12.4, -0.6), a);
    } else {
      const g = extrudeXY([[54.5, -163], [152, -163], [152, -148], [60, -148], [57.6, -149.4]], k.width, { bevel: 1.0, bevelSegments: 2 });
      g.rotateY(Math.PI / 2);
      // sharps are narrower on top than at the base
      const p = g.attributes.position;
      for (let v = 0; v < p.count; v++) p.setX(v, p.getX(v) * (1 - 0.17 * smooth(-162, -149, p.getY(v))));
      g.computeVertexNormals();
      g.translate(k.x, 0, 0);
      bins.add('ebony', g, null, a);
    }

    // the key stick, cranked so its far end lines up with the hammer
    const cos = Math.cos(h.yaw), sin = Math.sin(h.yaw);
    const at = (z) => [h.pivot[0] + z * sin, h.pivot[2] + z * cos];
    const [cx, cz] = at(10);
    const [bx, bz] = at(-146);
    const [ex, ez] = at(-163);
    const y = -174.5;
    const path = [[k.x, y, -150], [k.x, y, -268], [cx, y, cz + 20], [cx, y, cz - 14], [bx, y, bz], [ex, y, ez]];
    const dense = [];
    for (let s = 0; s < path.length - 1; s++) {
      const n = Math.max(1, Math.round(Math.abs(path[s + 1][2] - path[s][2]) / 30));
      for (let j = 0; j < n; j++) dense.push(path[s].map((v, d) => v + ((path[s + 1][d] - v) * j) / n));
    }
    dense.push(path[path.length - 1]);
    bins.add('stick', sweep(dense, roundRect(12.2, 22, 1.0, 0, 0, 1)), null, a);
    // balance rail button and pin
    bins.add('stick', rbox(12.4, 4.4, 17, 1.4, 1), T(k.x, y + 13, BALANCE.z), a);
    bins.add('nickel', cyl(1.2, 1.2, 8, 10), T(k.x, y + 17, BALANCE.z), a);
    bins.add('punch', cyl(2.8, 2.8, 1.4, 14), T(k.x, y + 15.8, BALANCE.z), a);
    // capstan on its block
    const capTop = h.pivot[1] - 113.4;
    const padTop = capTop - 10;
    bins.add('stick', rbox(9.6, padTop - (y + 11) + 1, 16, 1.2, 1), T(cx, (padTop + y + 11) / 2 - 0.5, cz, h.yaw), a);
    bins.add('brass', lathe([[0, 0], [2.4, 0], [2.4, 3.2], [3.9, 4.0], [3.9, 6.6], [3.2, 8.6], [1.8, 9.8], [0, 10.2]], live ? 10 : 16), T(cx, padTop, cz), a);
    // backcheck: wire, head and its leather face
    const checkY = h.pivot[1] - 48;
    bins.add('nickel', rod([ex + (bx - ex) * 0.5, y + 10, ez + (bz - ez) * 0.5], [bx - sin * 2, checkY - 8, bz - cos * 2], 1.1, 8), null, a);
    bins.add('beech', rbox(8.4, 20, 5.2, 2.2, 2), T(bx, checkY, bz, h.yaw, 0.1), a);
    bins.add('leather', rbox(8.6, 17, 1.8, 0.8, 1), T(bx + sin * 3.1, checkY + 1, bz + cos * 3.1, h.yaw, 0.1), a);
  }

  // balance rail, and the strip of red felt where the keys meet the fallboard
  still.add('rail', rbox(1236, 8, 30, 1.5, 1), T(0, -190, BALANCE.z));
  still.add('rail', rbox(1236, 8, 26, 1.5, 1), T(0, -190, -22));
  still.add('strip', rbox(1228, 2.4, 9, 1.0, 2), T(0, -159.2, -157));

  const materials = {
    ivory: M.get('ivory'),
    ebony: M.get('ivory', 'ebony'),
    wood: M.get('hardwood', 'bare', { uAxis: [0, 0, 1], color: [0.55, 0.37, 0.2] }),
    stick: M.get('hardwood', 'bare', { uAxis: [0, 0, 1] }),
    nickel: M.get('steel', 'nickel'),
    punch: M.get('felt', 'green'),
    brass: M.get('brass', 'polished'),
    beech: M.get('hardwood', 'beech', { uAxis: [0, 1, 0] }),
    leather: M.get('felt', { color: '#2d6b52' }),
  };
  const meshes = bins.flush(group, (key) => materials[key], { name: 'keys' });
  for (const mesh of meshes) {
    M.animate(mesh, keySpec(pose));
    mesh.frustumCulled = false;
  }
  const fixed = { rail: M.get('hardwood', 'beech', { uAxis: [1, 0, 0] }), strip: M.get('felt', 'red') };
  still.flush(group, (key) => fixed[key], { name: 'keyframe' });
  return { group };
}
