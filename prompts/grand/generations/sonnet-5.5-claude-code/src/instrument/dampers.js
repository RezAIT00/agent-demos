// Dampers. The building is the felt: a thick fibrous wedge sitting on its strings by its own
// weight, grooved by them, with lobes hanging between the wires. On it sits a small black wooden
// head, and the wire rises from the underlever between the strings into both. The citizens have
// cut one modest gate and one window into the felt, with a step, a lantern and 1.1 m railings.
// Everything rides on the head and nothing reaches below the felt.
import * as THREE from 'three';
import { createBins, extrudeXY, normalise, rbox, cyl, rod, sweep, roundRect, T } from './geom.js';
import { POSE_GLSL, unisonSpacing } from './pose.js';

const LEVER = 62; // underlever pivot, this far toward the tail from the wire
export const FELT_H = 13; // felt above the strings
export const HEAD_H = 4.2; // the small wooden head on it

export function damperSpec(pose) {
  return {
    key: 'grand-dampers',
    uniforms: pose.uniforms,
    pars: `${POSE_GLSL}\nattribute float aNote;\nattribute float aLift;`,
    position: `transformed.y += grandPose(aNote, 0).z * aLift;
      grandAnchor = position + vec3(0.0, aNote * 13.0, 0.0);`,
  };
}

// the felt also knows where each point is on its own block (aFelt: local x, y, z, note)
function feltSpec(pose) {
  const base = damperSpec(pose);
  return {
    ...base,
    key: 'grand-damper-felt',
    pars: `${base.pars}\nattribute vec4 aFelt;\nvarying vec4 vBlock;`,
    position: `${base.position}\n      vBlock = aFelt;`,
    fragmentPars: 'varying vec4 vBlock;',
    fragment: /* glsl */ `
      // wool fibres run up the block, as it was cut; faint pressed layers lie across them
      float fib = gNoise(vec3(vBlock.x * 5.5, vBlock.y * 0.55, vBlock.z * 5.5 + vBlock.w));
      float tuft = gNoise(vec3(vBlock.x * 2.1, vBlock.y * 0.9, vBlock.z * 2.1 + 40.0 + vBlock.w));
      float layer = gNoise(vec3(vBlock.x * 0.3, vBlock.y * 2.4, vBlock.z * 0.3 + vBlock.w));
      fib *= 0.75 + 0.5 * gNoise(vBlock.xyz * 1.3 + 17.0);
      diffuseColor.rgb *= 1.0 + 0.24 * fib * gFade(4.0) + 0.17 * tuft * gFade(2.1) + 0.08 * layer * gFade(2.4);
      // the wool is darker where it has pressed the wires, and yellowed above them
      diffuseColor.rgb *= mix(vec3(0.5, 0.44, 0.38), vec3(1.0), smoothstep(-1.1, 1.3, vBlock.y));
      diffuseColor.rgb *= mix(vec3(1.0, 0.93, 0.82), vec3(1.0), smoothstep(0.5, 7.0, vBlock.y));
      // the nap stands in upright ridges, not in the grain of plaster
      gBumpH(normal, 0.065 * fib * gFade(4.0) + 0.07 * tuft * gFade(2.1));
      totalEmissiveRadiance += diffuseColor.rgb * vec3(0.03, 0.022, 0.018);`,
  };
}

// cross-section of the felt (x across the strings, y up from where it rests), counter-clockwise
function feltSection(width, offsets, r, flat) {
  const hw = width / 2;
  const deep = flat ? -1.8 : -2.7;
  const groove = (o) => {
    const rr = r + 0.12;
    return [[o - rr - 0.2, -r * 0.55], [o - rr * 0.7, -0.08], [o - rr * 0.3, 0.1], [o, 0.14], [o + rr * 0.3, 0.1], [o + rr * 0.7, -0.08], [o + rr + 0.2, -r * 0.55]];
  };
  const pts = [[-hw + 0.35, 0.5], [-hw + 0.55, deep + 0.65]];
  pts.push([Math.min(offsets[0] - r - 0.9, -hw + 1.4), deep]);
  offsets.forEach((o, i) => {
    pts.push(...groove(o));
    if (i < offsets.length - 1) {
      const m = (o + offsets[i + 1]) / 2;
      pts.push([m - 0.42, deep * 0.9], [m + 0.42, deep * 0.9]);
    }
  });
  pts.push([Math.max(offsets[offsets.length - 1] + r + 0.9, hw - 1.4), deep]);
  pts.push([hw - 0.55, deep + 0.65], [hw - 0.35, 0.5]);
  // the sides swell a little and draw in under the head
  pts.push([hw + 0.12, 3.2], [hw + 0.2, 6.0], [hw, 9.0], [hw - 0.35, FELT_H - 0.9], [hw - 1.15, FELT_H]);
  pts.push([-hw + 1.15, FELT_H], [-hw + 0.35, FELT_H - 0.9], [-hw, 9.0], [-hw - 0.2, 6.0], [-hw - 0.12, 3.2]);
  return pts;
}

// smooth value noise on the integer lattice, for the felt's lumps
const hash = (x, y, z) => {
  const h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return h - Math.floor(h);
};
function lump(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const f = (t) => t * t * (3 - 2 * t);
  const u = f(x - xi), v = f(y - yi), w = f(z - zi);
  const l = (a, b, t) => a + (b - a) * t;
  const at = (i, j, k) => hash(xi + i, yi + j, zi + k);
  return l(l(l(at(0, 0, 0), at(1, 0, 0), u), l(at(0, 1, 0), at(1, 1, 0), u), v),
    l(l(at(0, 0, 1), at(1, 0, 1), u), l(at(0, 1, 1), at(1, 1, 1), u), v), w) * 2 - 1;
}

/** The section swept along the strings, ends rounded, surface left a little uneven. */
function feltBlock(section, length, { step, slices, rings, seed }) {
  const loop = [];
  for (let i = 0; i < section.length; i++) {
    const a = section[i], b = section[(i + 1) % section.length];
    const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
    for (let k = 0; k < n; k++) loop.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
  }
  const N = loop.length;
  const normals = loop.map((p, i) => {
    const a = loop[(i + N - 1) % N], b = loop[(i + 1) % N];
    const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
    return [dy / l, -dx / l];
  });
  const bevel = 0.8;
  const zs = [];
  for (let k = 0; k <= 3; k++) {
    const t = (k / 3) * (Math.PI / 2);
    zs.push([-length / 2 + bevel * (1 - Math.cos(t)), bevel * (1 - Math.sin(t))]);
  }
  for (let k = 1; k < slices; k++) zs.push([-length / 2 + bevel + ((length - 2 * bevel) * k) / slices, 0]);
  for (let k = 3; k >= 0; k--) {
    const t = (k / 3) * (Math.PI / 2);
    zs.push([length / 2 - bevel * (1 - Math.cos(t)), bevel * (1 - Math.sin(t))]);
  }
  const pos = [], idx = [];
  for (const [z, inset] of zs) for (let i = 0; i < N; i++) pos.push(loop[i][0] - normals[i][0] * inset, loop[i][1] - normals[i][1] * inset, z);
  for (let k = 0; k < zs.length - 1; k++) {
    for (let i = 0; i < N; i++) {
      const a = k * N + i, b = k * N + ((i + 1) % N);
      idx.push(a, b, b + N, a, b + N, a + N);
    }
  }
  // the two end faces: rings closing on the middle
  const cx = 0, cy = FELT_H * 0.42;
  for (const [first, dir] of [[0, -1], [(zs.length - 1) * N, 1]]) {
    let prev = first;
    const z = (dir * length) / 2;
    for (let r = 1; r < rings; r++) {
      const s = 1 - r / rings;
      const base = pos.length / 3;
      for (let i = 0; i < N; i++) pos.push(cx + (pos[(first + i) * 3] - cx) * s, cy + (pos[(first + i) * 3 + 1] - cy) * s, z);
      for (let i = 0; i < N; i++) {
        const a = prev + i, b = prev + ((i + 1) % N), c = base + ((i + 1) % N), d = base + i;
        if (dir > 0) idx.push(a, b, c, a, c, d);
        else idx.push(a, c, b, a, d, c);
      }
      prev = base;
    }
    const centre = pos.length / 3;
    pos.push(cx, cy, z);
    for (let i = 0; i < N; i++) {
      const a = prev + i, b = prev + ((i + 1) % N);
      if (dir > 0) idx.push(a, b, centre);
      else idx.push(b, a, centre);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const p = g.attributes.position, n = g.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const grooved = y < 0.4 ? 0.35 : 1; // the contact stays true to the wires
    // ridges stand with the fibres: fine across, long up the block
    const d = grooved * (0.09 * lump(x * 0.75 + seed, y * 0.3, z * 0.75) + 0.055 * lump(x * 2.4, y * 0.45 + seed, z * 2.4));
    p.setXYZ(i, x + n.getX(i) * d, y + n.getY(i) * d, z + n.getZ(i) * d);
  }
  g.computeVertexNormals();
  return normalise(g);
}

/** Loose fibres standing off a felt block: thin bent slivers rooted on its triangles. */
function whiskers(felt, amount, rng) {
  const p = felt.attributes.position, nrm = felt.attributes.normal, index = felt.index;
  const areas = new Float64Array(index.count / 3);
  const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), e = new THREE.Vector3(), f = new THREE.Vector3();
  let total = 0;
  for (let t = 0; t < areas.length; t++) {
    A.fromBufferAttribute(p, index.getX(t * 3));
    B.fromBufferAttribute(p, index.getX(t * 3 + 1));
    C.fromBufferAttribute(p, index.getX(t * 3 + 2));
    total += e.subVectors(B, A).cross(f.subVectors(C, A)).length();
    areas[t] = total;
  }
  const pos = [], nor = [], idx = [];
  const n = new THREE.Vector3(), d = new THREE.Vector3(), side = new THREE.Vector3(), root = new THREE.Vector3();
  const push = (v) => { pos.push(v.x, v.y, v.z); nor.push(n.x, n.y, n.z); };
  for (let k = 0; k < amount; k++) {
    const want = rng() * total;
    let lo = 0, hi = areas.length - 1;
    while (lo < hi) {
      const m = (lo + hi) >> 1;
      if (areas[m] < want) lo = m + 1;
      else hi = m;
    }
    const a = index.getX(lo * 3), b = index.getX(lo * 3 + 1), c = index.getX(lo * 3 + 2);
    let u = rng(), v = rng();
    if (u + v > 1) { u = 1 - u; v = 1 - v; }
    A.fromBufferAttribute(p, a); B.fromBufferAttribute(p, b); C.fromBufferAttribute(p, c);
    root.copy(A).addScaledVector(e.subVectors(B, A), u).addScaledVector(f.subVectors(C, A), v);
    n.fromBufferAttribute(nrm, a);
    d.set(n.x + (rng() - 0.5) * 1.8, n.y + (rng() - 0.5) * 1.8, n.z + (rng() - 0.5) * 1.8).normalize();
    if (d.dot(n) < 0.15) d.addScaledVector(n, 0.9).normalize();
    const len = 0.15 + rng() ** 2.5 * 0.55;
    side.set(rng() - 0.5, rng() - 0.5, rng() - 0.5).cross(d).normalize().multiplyScalar(0.01 + rng() * 0.009);
    const base = pos.length / 3;
    push(e.copy(root).add(side));
    push(e.copy(root).sub(side));
    push(e.copy(root).addScaledVector(d, len));
    idx.push(base, base + 1, base + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  return normalise(g);
}

export function createDampers(ctx, pose) {
  const { materials: M, layout, lights, quality } = ctx;
  const live = quality === 'live';
  const group = new THREE.Group();
  group.name = 'dampers';
  const notes = layout.notes.filter((n) => n.damper);

  const body = createBins({ chunk: 300 });
  const soft = createBins({ chunk: 300 });
  const dress = createBins({ chunk: 300 });
  const small = createBins({ chunk: 300 });
  const still = createBins({ chunk: 300 });
  const fuzz = createBins({ chunk: 300 });
  const doors = ['coral', 'teal', 'saffron', 'lilac', 'mint', 'rose', 'sky', 'terracotta', 'indigo', 'butter'];
  const lanterns = ['amber', 'red', 'pink', 'teal', 'gold', 'white', 'green', 'violet'];
  const hero = ctx.score?.notes?.[0]?.note ?? 56;

  const box = (x, y, z) => new THREE.BoxGeometry(x, y, z);
  const post = new THREE.CylinderGeometry(0.065, 0.085, 1.1, 5, 1, true);
  for (const nt of notes) {
    const n = nt.note;
    const d = nt.damper;
    const r = ctx.rng(`damper${n}`);
    const i = n - 1;
    const a = { aNote: i, aLift: 1 };
    const count = nt.stringIds.length;
    const offsets = nt.stringIds.map((_, k) => (k - (count - 1) / 2) * unisonSpacing(count));
    const [cx, cy, cz] = d.center;
    const base = T(cx, d.restBottom, cz, d.yaw);
    const at = (x, y, z, ry = 0, rx = 0, rz = 0) => base.clone().multiply(T(x, y, z, ry, rx, rz));
    const w = d.width, len = d.length;
    const front = len / 2;

    // the felt
    const felt = feltBlock(feltSection(w, offsets, nt.radius, n > 52), len - 1.6,
      live ? { step: 1.6, slices: 4, rings: 3, seed: n * 7.3 } : { step: 0.55, slices: Math.round(len / 1.4), rings: 7, seed: n * 7.3 });
    const local = new Float32Array(felt.attributes.position.count * 4);
    for (let v = 0; v < felt.attributes.position.count; v++) {
      local.set([felt.attributes.position.getX(v), felt.attributes.position.getY(v), felt.attributes.position.getZ(v), i], v * 4);
    }
    felt.setAttribute('aFelt', new THREE.BufferAttribute(local, 4));
    soft.add('felt', felt, base, a);
    if (!live && Math.abs(n - hero) <= 4) fuzz.add('fuzz', whiskers(felt, n === hero ? 5200 : 2200, ctx.rng(`whisker${n}`)), base, a);

    // a line of red cloth and the small black head
    const headW = Math.min(w - 2.6, Math.max(3.6, w * 0.44)), headL = len * 0.58;
    body.add('cloth', rbox(headW + 1.1, 0.55, headL + 1.1, 0.25, 1), at(0, FELT_H + 0.15, 0), a);
    const hh = headW / 2;
    const crown = [[-hh, 0], [hh, 0], [hh, HEAD_H * 0.52], [hh * 0.82, HEAD_H * 0.8], [hh * 0.48, HEAD_H * 0.95], [0, HEAD_H], [-hh * 0.48, HEAD_H * 0.95], [-hh * 0.82, HEAD_H * 0.8], [-hh, HEAD_H * 0.52]];
    body.add('head', extrudeXY(crown, headL, { bevel: 0.35, bevelSegments: 2 }), at(0, FELT_H + 0.3, 0), a);

    // the wire up from the guide rail, between the strings, into felt and head
    const wx = d.wireTop[0], wz = d.wireTop[2];
    const crest = d.restBottom + FELT_H + 0.3 + HEAD_H;
    body.add('wire', rod([wx, -83, wz], [wx, crest - 0.5, wz], 0.7, 10), null, a);
    body.add('wire', rod([wx, crest - 0.5, wz], [wx, crest + 1.4, wz], 0.34, 8), null, a);
    body.add('brass', cyl(1.5, 1.7, 3, 12), T(wx, -81, wz), a);

    // underlever: pivot toward the tail, nose under the end of the key
    const pz = wz - LEVER;
    const nose = -586;
    const lever = sweep(
      [[wx, -88, pz], [wx, -85, pz + 20], [wx, -83, wz], [wx, -83.5, (wz + nose) / 2], [wx, -84, nose]],
      roundRect(5.4, 7.5, 1.4, 0, 0, 2),
    );
    const lp = lever.attributes.position;
    const weight = new Float32Array(lp.count);
    for (let v = 0; v < lp.count; v++) weight[v] = (lp.getZ(v) - pz) / LEVER;
    lever.setAttribute('aNote', new THREE.BufferAttribute(new Float32Array(lp.count).fill(i), 1));
    lever.setAttribute('aLift', new THREE.BufferAttribute(weight, 1));
    body.add('lever', lever);
    body.add('feltRed', rbox(5.6, 2.2, 7, 0.8, 1), T(wx, -88.5, nose + 3), { aNote: i, aLift: (nose + 3 - pz) / LEVER });

    // guide rail bushing and underlever flange (fixed)
    still.add('bush', new THREE.TorusGeometry(1.55, 0.85, 6, 12), T(wx, -22.4, wz, 0, Math.PI / 2));
    still.add('flange', rbox(7, 9, 9, 1.4, 1), T(wx, -91, pz - 3));
    still.add('nickel', cyl(0.8, 0.8, 8, 8), T(wx, -88, pz, 0, 0, Math.PI / 2));

    // ---------------------------------------------------------- what the citizens have added
    const door = doors[Math.floor(r() * doors.length)];
    const narrow = w < 9;
    const dx = narrow ? 0 : -w * 0.18 + (r() - 0.5) * 0.6;
    const y0 = 1.25; // the sill of the gate
    const face = front + 0.02;
    // one arched gate in a timber frame
    dress.add(`door:${door}`, box(1.5, 1.75, 0.34), at(dx, y0 + 0.88, face), a);
    dress.add(`door:${door}`, new THREE.CylinderGeometry(0.75, 0.75, 0.34, 18, 1, false, Math.PI / 2, Math.PI).rotateX(Math.PI / 2), at(dx, y0 + 1.75, face), a);
    for (const e of [-1, 1]) dress.add('timber', box(0.24, 1.85, 0.62), at(dx + e * 0.87, y0 + 0.9, face + 0.02), a);
    dress.add('timber', new THREE.TorusGeometry(0.87, 0.13, 6, 18, Math.PI), at(dx, y0 + 1.78, face + 0.2), a);
    small.add('trim', box(0.06, 2.4, 0.05), at(dx, y0 + 1.2, face + 0.2), a);
    small.add('trim', cyl(0.09, 0.09, 0.14, 8), at(dx + 0.24, y0 + 1.15, face + 0.22, 0, Math.PI / 2), a);

    // a step on two brackets with its 1.1 m rail, open in the middle
    const sw = narrow ? 3.0 : 3.8;
    dress.add('plank', box(sw, 0.22, 1.7), at(dx, y0 - 0.12, face + 0.75), a);
    for (const e of [-1, 1]) {
      small.add('trim', rod([dx + e * (sw / 2 - 0.3), y0 - 0.2, face + 1.4], [dx + e * (sw / 2 - 0.3), y0 - 1.0, face - 0.1], 0.08, 6), at(0, 0, 0), a);
      for (const z of [0.25, 1.5]) small.add('iron', post, at(dx + e * (sw / 2 - 0.1), y0 + 0.55, face + z), a);
      small.add('iron', post, at(dx + e * 0.9, y0 + 0.55, face + 1.5), a);
      small.add('trim', rod([dx + e * (sw / 2 - 0.1), y0 + 1.1, face], [dx + e * (sw / 2 - 0.1), y0 + 1.1, face + 1.5], 0.075, 6), at(0, 0, 0), a);
      small.add('trim', rod([dx + e * 0.9, y0 + 1.1, face + 1.5], [dx + e * (sw / 2 - 0.1), y0 + 1.1, face + 1.5], 0.075, 6), at(0, 0, 0), a);
    }

    // one lit window
    const wix = narrow ? 0 : w * 0.22 + (r() - 0.5) * 0.5;
    const wiy = narrow ? 7.4 : 5.6 + (r() - 0.5) * 1.4;
    dress.add('glass', new THREE.PlaneGeometry(1.15, 1.45), at(wix, wiy, face + 0.17), a);
    for (const e of [-1, 1]) {
      dress.add('timber', box(0.2, 1.75, 0.42), at(wix + e * 0.68, wiy, face), a);
      dress.add('timber', box(1.56, 0.2, 0.42), at(wix, wiy + e * 0.82, face), a);
    }
    small.add('trim', box(1.9, 0.14, 0.62), at(wix, wiy - 0.98, face + 0.12), a);

    // railing round the top of the head
    const ix = w / 2 - 1.5, iz = len / 2 - 1.9, top = FELT_H - 0.05;
    const corners = [[-ix, iz], [ix, iz], [ix, -iz], [-ix, -iz]];
    for (let e = 0; e < 4; e++) {
      const p = corners[e], q = corners[(e + 1) % 4];
      const L = Math.hypot(q[0] - p[0], q[1] - p[1]);
      const m = Math.max(1, Math.round(L / 1.3));
      for (let k = 0; k < m; k++) {
        const x = p[0] + ((q[0] - p[0]) * k) / m, z = p[1] + ((q[1] - p[1]) * k) / m;
        small.add('iron', post, at(x, top + 0.5, z), a);
      }
      small.add('trim', rod([p[0], top + 1.05, p[1]], [q[0], top + 1.05, q[1]], 0.085, 6), at(0, 0, 0), a);
    }

    // a lantern on a bracket beside the gate
    const hue = lanterns[Math.floor(r() * lanterns.length)];
    const lx = narrow ? 1.7 : dx + 1.75, ly = 4.3;
    small.add('iron', rod([lx, ly + 0.9, face], [lx, ly + 0.9, face + 0.9], 0.08, 6), at(0, 0, 0), a);
    dress.add(`lantern:${hue}`, new THREE.SphereGeometry(0.36, 12, 9).scale(1, 1.3, 1), at(lx, ly + 0.25, face + 0.9), a);
    dress.add('trim', cyl(0.1, 0.36, 0.22, 8), at(lx, ly + 0.82, face + 0.9), a);
    const p = new THREE.Vector3(lx, ly + 0.2, face + 1.2).applyMatrix4(base);
    const colour = { amber: '#ffa62e', red: '#ff4a1f', pink: '#ff5c8a', teal: '#2fd6c4', gold: '#ffc93c', white: '#ffe3b0', green: '#6fe070', violet: '#a77bff' }[hue];
    lights?.addGlow({ position: [p.x, p.y, p.z], color: colour, intensity: 1.1, radius: 11 });
    // light from the window spills on the wool and the string below
    const q = new THREE.Vector3(wix, wiy, face + 1.6).applyMatrix4(base);
    lights?.addGlow({ position: [q.x, q.y, q.z], color: '#ff9a3c', intensity: 0.7, radius: 9 });
  }

  // guide rail in lengths, under the strings
  const along = notes.map((nt) => [nt.damper.wireTop[0], -24.6, nt.damper.wireTop[2]]);
  const sections = [[1, 20], [21, 40], [41, 52], [53, notes.length]];
  for (const [from, to] of sections) {
    const path = along.slice(from - 1, to);
    const first = path[0], second = path[1], last = path[path.length - 1], pen = path[path.length - 2];
    path.unshift([2 * first[0] - second[0], first[1], 2 * first[2] - second[2]].map((v, k) => first[k] + (v - first[k]) * 0.6));
    path.push([2 * last[0] - pen[0], last[1], 2 * last[2] - pen[2]].map((v, k) => last[k] + (v - last[k]) * 0.6));
    still.add('guide', sweep(path, roundRect(10, 4.2, 1.2, 0, 0, 2)));
    still.add('flange', sweep(path.map((v) => [v[0], -96, v[2] - LEVER - 3]), roundRect(12, 8, 1.4, 0, 0, 2)));
    // the sostenuto rod runs past the underlever tabs
    still.add('brassRod', sweep(path.map((v) => [v[0], -76, v[2] - 18]), roundRect(2.6, 2.6, 1.2, 0, 0, 3)));
  }

  const materials = {
    felt: M.get('felt', 'white', { color: '#ded3bb', uNeedle: 0 }),
    cloth: M.get('redCloth'),
    // black-lacquered wood, as a real damper head is
    head: M.get('hardwood', 'walnut', { color: [0.016, 0.0085, 0.005], uDark: [0.003, 0.002, 0.0015], uAxis: [0, 0, 1], roughness: 0.24, clearcoat: 1.0, clearcoatRoughness: 0.06 }),
    timber: M.get('hardwood', 'walnut', { clearcoat: 0 }),
    wire: M.get('steel', 'nickel'),
    brass: M.get('brass', 'polished'),
    lever: M.get('hardwood', 'beech', { uAxis: [0, 0, 1] }),
    feltRed: M.get('felt', 'red'),
    trim: M.get('brass', 'polished'),
    plank: M.get('hardwood', 'maple', { uAxis: [1, 0, 0] }),
    glass: M.get('windowGlass', 'bright', { color: '#4a2c18' }),
    iron: M.get('steel', 'dark'),
    bush: M.get('redCloth'),
    flange: M.get('hardwood', 'beech', { uAxis: [1, 0, 0] }),
    nickel: M.get('steel', 'nickel'),
    guide: M.get('hardwood', 'maple', { uAxis: [1, 0, 0] }),
    brassRod: M.get('brass', 'polished'),
    fuzz: M.get('felt', { color: '#f4efe2' }, { side: 'double' }),
  };
  const make = (key) => {
    const [kind, v] = key.split(':');
    if (kind === 'door') return M.get('paint', v);
    if (kind === 'lantern') return M.get('lantern', v, { uGlow: 5.0 });
    return materials[kind];
  };
  const groups = { body: new THREE.Group(), soft: new THREE.Group(), dress: new THREE.Group(), small: new THREE.Group(), fuzz: new THREE.Group() };
  const moving = (bins, target, shadows, spec = damperSpec(pose)) => {
    for (const mesh of bins.flush(target, make, { name: 'damper' })) {
      M.animate(mesh, spec);
      mesh.userData.castShadow = shadows;
      mesh.geometry.boundingSphere.radius += 8;
    }
  };
  moving(body, groups.body, true);
  moving(soft, groups.soft, true, feltSpec(pose));
  moving(dress, groups.dress, true);
  moving(small, groups.small, !live);
  moving(fuzz, groups.fuzz, false);
  for (const m of groups.fuzz.children) m.userData.receiveShadow = false;
  group.add(groups.body, groups.soft, groups.dress, groups.small, groups.fuzz);
  still.flush(group, make, { name: 'damper-fixed' });

  function update(state) {
    // railings and sills are far below a pixel from the hall
    const c = state.camera.position;
    const d = Math.hypot(c.x, c.y, c.z + 620);
    groups.small.visible = d < (live ? 750 : 1300);
    groups.dress.visible = d < 4200 || !live;
    groups.fuzz.visible = d < 520;
  }
  return { group, update };
}
