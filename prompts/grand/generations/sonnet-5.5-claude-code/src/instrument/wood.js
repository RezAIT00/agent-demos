// Spruce and hardwood: the crowned soundboard with its ribs, the two bridges with graphite caps
// and chisel notches, the belly rail, the pinblock under the plate and the braces beneath.
import * as THREE from 'three';
import { createBins, slabXZ, normalise, sweep, roundRect, smoothPath, T } from './geom.js';
import { frontClip } from './plate.js';

/** Clip polygon [[x,z]] to the rectangle (Sutherland-Hodgman). */
function clipToCell(poly, x0, z0, x1, z1) {
  let out = poly;
  for (const [axis, limit, sign] of [[0, x0, 1], [0, x1, -1], [1, z0, 1], [1, z1, -1]]) {
    const input = out;
    out = [];
    for (let i = 0; i < input.length; i++) {
      const a = input[i], b = input[(i + 1) % input.length];
      const ia = (a[axis] - limit) * sign >= 0, ib = (b[axis] - limit) * sign >= 0;
      if (ia) out.push(a);
      if (ia !== ib) {
        const t = (limit - a[axis]) / (b[axis] - a[axis]);
        out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
      }
    }
    if (!out.length) break;
  }
  return out;
}

function boardGeometry(outline, height, cell, flip) {
  const pos = [], idx = [], index = new Map();
  const vertex = ([x, z]) => {
    const k = `${x.toFixed(2)},${z.toFixed(2)}`;
    let i = index.get(k);
    if (i === undefined) {
      i = pos.length / 3;
      index.set(k, i);
      pos.push(x, height(x, z), z);
    }
    return i;
  };
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const [x, z] of outline) {
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z);
  }
  for (let x = x0; x < x1; x += cell) {
    for (let z = z0; z < z1; z += cell) {
      const piece = clipToCell(outline, x, z, x + cell, z + cell);
      if (piece.length < 3) continue;
      const tris = THREE.ShapeUtils.triangulateShape(piece.map((p) => new THREE.Vector2(p[0], p[1])), []);
      for (const [a, b, c] of tris) {
        const A = piece[a], B = piece[b], C = piece[c];
        const area = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]);
        if (Math.abs(area) < 0.05) continue;
        // up-facing means clockwise in (x, z)
        const up = area < 0;
        const ids = [vertex(A), vertex(B), vertex(C)];
        if (up !== flip) idx.push(ids[0], ids[1], ids[2]);
        else idx.push(ids[0], ids[2], ids[1]);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return normalise(g);
}

export function createWood(ctx) {
  const { materials: M, layout, quality } = ctx;
  const live = quality === 'live';
  const group = new THREE.Group();
  group.name = 'wood';
  const S = layout.soundboard;
  const r = ctx.rng('wood');
  const bins = createBins({ chunk: 600 });

  // ------------------------------------------------------------ soundboard
  const top = (x, z) => S.y(x, z);
  const under = (x, z) => S.y(x, z) - S.thickness;
  bins.add('board', boardGeometry(S.outline, top, 38, false));
  bins.add('boardUnder', boardGeometry(S.outline, under, 90, true));

  for (const rib of S.ribs) {
    const n = 24;
    const path = [];
    for (let i = 0; i <= n; i++) {
      const x = rib.a[0] + ((rib.b[0] - rib.a[0]) * i) / n;
      const z = rib.a[2] + ((rib.b[2] - rib.a[2]) * i) / n;
      path.push([x, S.y(x, z) - S.thickness + 0.3, z]);
    }
    const d = rib.depth, w = rib.width / 2;
    bins.add('rib', sweep(path, [[-w * 0.55, -d], [w * 0.55, -d], [w, -d * 0.5], [w, 0], [-w, 0], [-w, -d * 0.5]], {
      scale: (i) => [1, 0.28 + 0.72 * Math.min(1, Math.min(i, n - i) / 3)],
    }));
  }

  // ------------------------------------------------------------ bridges
  for (const [name, b] of Object.entries(layout.bridges)) {
    const path = smoothPath(b.path, live ? 18 : 6);
    const w = b.width;
    const foot = -(b.path[Math.floor(b.path.length / 2)][1] - 1.5);
    const body = [[-w * 0.62, foot - 6], [w * 0.62, foot - 6], [w * 0.62, foot + 3.5], [w * 0.47, foot + 6.5], [w * 0.43, -4.2], [-w * 0.43, -4.2], [-w * 0.47, foot + 6.5], [-w * 0.62, foot + 3.5]];
    const cap = [[-w * 0.43, -4.2], [w * 0.43, -4.2], [w * 0.425, -1.0], [w * 0.36, 0], [-w * 0.36, 0], [-w * 0.425, -1.0]];
    for (let i = 0; i < path.length - 1; i += 40) {
      const piece = path.slice(i, i + 41);
      const ends = { caps: i === 0 || i + 41 >= path.length };
      bins.add(name === 'long' ? 'bridge' : 'bassBridge', sweep(piece, body, { ...ends, crease: 0.7 }));
      bins.add('cap', sweep(piece, cap, { ...ends, crease: 0.7 }));
    }
  }
  // chisel notches: a bright bevel of bare maple where each speaking length ends
  const wedge = (() => {
    const g = new THREE.CylinderGeometry(1, 1, 1, 3, 1);
    g.rotateY(Math.PI / 6);
    return normalise(g);
  })();
  for (const nt of layout.notes) {
    for (const id of nt.stringIds) {
      const s = layout.strings[id];
      const yaw = Math.atan2(s.dir[0], s.dir[2]);
      for (const [along, side] of [[-8.0, 1], [8.0, -1]]) {
        const x = s.bridge[0] + s.dir[0] * along, z = s.bridge[2] + s.dir[2] * along;
        bins.add('notch', wedge, T(x, s.bridge[1] - s.radius + 0.02, z, yaw + (side > 0 ? 0 : Math.PI), 0, 0, 1.5 + r.range(-0.2, 0.2), 0.12, 2.1 + r.range(-0.4, 0.4)));
      }
    }
  }

  // ------------------------------------------------------------ belly rail, pinblock, braces
  {
    const path = [];
    for (let x = -718; x <= 718.1; x += 35.9) path.push([x, -8.4, S.bellyZ(x) + 15]);
    for (let i = 0; i < path.length - 1; i += 10) {
      bins.add('beam', sweep(path.slice(i, i + 11), roundRect(30, 40, 4, 0, -20, 2)));
    }
  }
  bins.add('pinblock', slabXZ(frontClip(layout.plate.pinField), -3, 6, { bevel: 0.6, bevelSegments: 1, holes: layout.plate.holes.map((h) => ({ x: h.x, z: h.z, rx: h.r * 0.8, rz: h.r * 0.8 })) }));
  for (let k = 0; k < 3; k++) {
    bins.add('lamination', slabXZ(layout.plate.pinField, -12 + k * 3, -9.4 + k * 3, {}));
  }
  for (const [a, b] of [[[-420, -700], [-520, -2500]], [[-80, -700], [-320, -2480]], [[250, -660], [-140, -2180]], [[520, -620], [160, -1760]]]) {
    bins.add('beam', sweep([[a[0], -62, a[1]], [(a[0] + b[0]) / 2, -62, (a[1] + b[1]) / 2], [b[0], -62, b[1]]], roundRect(56, 70, 5, 0, 0, 2)));
  }

  const grain = S.grain;
  const materials = {
    board: M.get('spruce', 'soundboard', { uGrain: [grain[0], grain[1]], uSpacing: 2.1 }),
    boardUnder: M.get('spruce', 'rib', { uGrain: [grain[0], grain[1]] }),
    rib: M.get('spruce', 'rib', { uGrain: [0.804, -0.595] }),
    bridge: M.get('hardwood', 'maple', { uAxis: [0.6, 0, 0.8] }),
    bassBridge: M.get('hardwood', 'maple', { uAxis: [0.23, 0, -0.97] }),
    cap: M.get('graphite'),
    notch: M.get('hardwood', 'bare', { uAxis: [1, 0, 0] }),
    beam: M.get('hardwood', 'bare', { uAxis: [0.2, 0, -1] }),
    pinblock: M.get('hardwood', 'maple', { uAxis: [1, 0, 0] }),
    lamination: M.get('hardwood', 'beech', { uAxis: [0, 0, 1] }),
  };
  bins.flush(group, (k) => materials[k], { name: 'wood' });
  return { group };
}
