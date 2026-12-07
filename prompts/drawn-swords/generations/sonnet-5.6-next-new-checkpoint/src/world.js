// The ridge above the sea of clouds, modelled once. Every style shades the same geometry its own way.

function groundY3(x, z) {
  const ax = Math.abs(x);
  const crest = (Math.sin(x * 0.13 + 1.2) * 0.7 + vnoise(x * 0.09, 5) * 0.9) * smooth((ax - 7) / 9);
  const dz = z - crest;
  const half = 5.6 + vnoise(x * 0.21, 9) * 1.5 + vnoise(x * 0.83, 3) * 0.4 - smooth((ax - 15) / 20) * 2.6;
  const clear = smooth((Math.hypot(x / 7, z / 2.2) - 0.8) / 1.2);
  let y = (fbm(x * 0.42, z * 0.42, 11, 3) * 0.34 + fbm(x * 1.7, z * 1.7, 23, 2) * 0.07) * (0.16 + 0.84 * clear);
  y -= (dz * dz) / 120;
  const over = Math.max(0, Math.abs(dz) - half);
  if (over > 0) {
    const rock = fbm(x * 0.6, z * 0.6, 31, 4);
    let drop = Math.pow(over, 1.35) * 1.3 + rock * Math.min(over, 3.2) * 1.5;
    // broken ledges down the face
    const t = drop / 1.9 + fbm(x * 0.3, z * 0.3, 41, 2) * 0.8;
    drop += (smooth(t - Math.floor(t)) - (t - Math.floor(t))) * 1.1 * Math.min(1, over);
    y -= drop;
  }
  const ex = Math.max(0, ax - 24);
  y -= Math.pow(ex, 1.3) * 0.5;
  return Math.max(y, -26);
}

const WORLD = { gate: {}, tree: {} };

// A weathered block: a subdivided box with eroded edges, written into a mesh builder.
function stoneBlock(mb, c, size, o = {}) {
  const [sx, sy, sz] = size;
  const id = o.id || 1, seed = o.seed || 0, amp = o.amp ?? 0.025;
  const round = o.round ?? 0.05;
  const seg = (s) => Math.max(2, Math.min(28, Math.round(s / 0.09)));
  const shape = (p) => {
    // pull the corners in, then roughen
    let [x, y, z] = p;
    const taper = o.taper ? 1 - o.taper * (y / sy + 0.5) : 1;
    const q = [x, y, z];
    const h = [sx / 2, sy / 2, sz / 2];
    const inner = [clamp(x, -h[0] + round, h[0] - round), clamp(y, -h[1] + round, h[1] - round), clamp(z, -h[2] + round, h[2] - round)];
    const d = V.sub(q, inner);
    const l = V.len(d);
    let out = l > 1e-5 ? V.mad(inner, d, round / l) : q;
    const n = noise3(x * 4.3 + seed, y * 4.3, z * 4.3) * amp + noise3(x * 13 + seed, y * 13, z * 13) * amp * 0.45;
    const nl = V.norm(l > 1e-5 ? d : [x / sx, y / sy, z / sz]);
    out = V.mad(out, nl, n);
    out[0] *= taper;
    out[2] *= taper;
    if (o.bend) out[1] += o.bend(out[2], out[0]);
    return V.add(out, c);
  };
  const face = (axis, sign) => {
    const u = (axis + 1) % 3, v = (axis + 2) % 3;
    const nu = seg(size[u]), nv = seg(size[v]);
    const grid = [];
    for (let i = 0; i <= nv; i++) {
      const row = [];
      for (let j = 0; j <= nu; j++) {
        const p = [0, 0, 0];
        p[axis] = (sign * size[axis]) / 2;
        p[u] = (j / nu - 0.5) * size[u];
        p[v] = (i / nv - 0.5) * size[v];
        row.push(shape(p));
      }
      grid.push(row);
    }
    mb.sheet(grid, { id, flip: sign < 0 });
  };
  for (let a = 0; a < 3; a++) { face(a, 1); face(a, -1); }
}

function meshOf(mb, mat, o = {}) {
  const m = new THREE.Mesh(mb.geometry(), mat);
  if (o.cast !== false) m.layers.enable(1);
  m.frustumCulled = o.cull ?? false;
  return m;
}

function buildTerrain(scene) {
  const NX = 300, NZ = 200;
  const mb = new MB();
  const grid = [];
  for (let i = 0; i <= NZ; i++) {
    const w = (i / NZ) * 2 - 1;
    const z = Math.sign(w) * Math.pow(Math.abs(w), 1.45) * 24;
    const row = [];
    for (let j = 0; j <= NX; j++) {
      const u = (j / NX) * 2 - 1;
      const x = Math.sign(u) * Math.pow(Math.abs(u), 1.45) * 50;
      row.push([x, groundY3(x, z), z]);
    }
    grid.push(row);
  }
  mb.sheet(grid, { id: 2, flip: true });
  const mat = surface('ground', { kind: 6, line: 0.85, fog: 0.6 });
  const mesh = meshOf(mb, mat, { cast: false });
  scene.add(mesh);
}

function buildGrass(scene) {
  const g = new THREE.InstancedBufferGeometry();
  const levels = [0, 0.34, 0.68, 1];
  const pos = [], idx = [];
  levels.forEach((t) => pos.push(-1, t, 0, 1, t, 0));
  for (let i = 0; i < levels.length - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  const root = [], blade = [];
  const r = RNG(404);
  const place = (x, z, tall) => {
    const y = groundY3(x, z);
    if (y < -0.9) return;
    if (Math.abs(x - 5.5) < 0.4 && Math.abs(z + 3) < 0.4) return;
    let h = 0.07 + 0.17 * r() + 0.34 * Math.max(0, fbm(x * 0.4, z * 0.4, 78, 3)) + (tall ? 0.22 : 0);
    h *= 0.5 + 0.5 * smooth((Math.abs(z) - 0.35) / 1.8);
    root.push(x, y - 0.015, z, r() * Math.PI);
    blade.push(h, (0.0055 + 0.0065 * r()) * (tall ? 0.7 : 1), r(), r());
  };
  // tufts: most blades grow in clumps, which reads as drawn grass rather than fur
  for (let i = 0; i < 9500; i++) {
    const near = r() < 0.55;
    const cx = (r() * 2 - 1) * (near ? 9 : 19), cz = (r() * 2 - 1) * (near ? 4.5 : 9);
    if (fbm(cx * 0.62, cz * 0.62, 77, 3) < -0.16 && r() < 0.85) continue;
    const n = 4 + Math.floor(r() * 8), spread = 0.05 + r() * 0.14;
    for (let k = 0; k < n; k++) place(cx + (r() - 0.5) * spread * 2, cz + (r() - 0.5) * spread * 2, k === 0 && r() < 0.12);
  }
  for (let i = 0; i < 16000; i++) place((r() * 2 - 1) * 15, (r() * 2 - 1) * 7.5, false);
  g.setAttribute('aRoot', new THREE.InstancedBufferAttribute(new Float32Array(root), 4));
  g.setAttribute('aBlade', new THREE.InstancedBufferAttribute(new Float32Array(blade), 4));
  g.instanceCount = root.length / 4;
  const m = new THREE.Mesh(g, GL.grass);
  m.frustumCulled = false;
  scene.add(m);
  WORLD.grass = m;
}

function rockMesh(mb, c, r, seed, id) {
  mb.ball(c, r, {
    id, lat: 16, lon: 22,
    bump: (d) => 1 + noise3(d[0] * 1.7 + seed, d[1] * 1.7, d[2] * 1.7) * 0.34 + noise3(d[0] * 4.4 + seed, d[1] * 4.4, d[2] * 4.4) * 0.13 + Math.max(0, noise3(d[0] * 2.8, d[1] * 2.8 + seed, d[2] * 2.8)) * 0.18,
  });
}

function buildRocks(scene) {
  const mb = new MB();
  const r = RNG(811);
  const put = (x, z, s, sink = 0.3) => {
    const y = groundY3(x, z);
    rockMesh(mb, [x, y + s * (0.5 - sink), z], [s * (0.9 + r() * 0.5), s * (0.55 + r() * 0.35), s * (0.8 + r() * 0.5)], r() * 50, 1 + Math.floor(r() * 6));
  };
  put(-6.4, -2.6, 0.9);
  put(-5.4, -3.2, 0.5);
  put(-8.5, 3.1, 0.7);
  put(7.4, 2.6, 0.55);
  put(8.2, -1.8, 0.8);
  put(-2.9, -4.4, 0.65);
  put(2.4, -4.9, 0.95);
  put(10.5, 0.6, 1.1);
  put(-11, -1.2, 1.25);
  for (let i = 0; i < 90; i++) {
    const x = (r() * 2 - 1) * 24;
    const edge = r() < 0.7;
    const z = (r() < 0.5 ? -1 : 1) * (edge ? 4.6 + r() * 3 : 1.8 + r() * 3);
    if (groundY3(x, z) < -6) continue;
    put(x, z, edge ? 0.2 + r() * r() * 1.1 : 0.06 + r() * 0.2, 0.34);
  }
  for (let i = 0; i < 70; i++) put((r() * 2 - 1) * 10, (r() * 2 - 1) * 2.4, 0.025 + r() * r() * 0.09, 0.3);
  const mat = surface('rock', { kind: 4, id: 8, moss: 0.65, line: 1 });
  scene.add(meshOf(mb, mat));
}

const GATE_AT = { x: 0.25, z: -2.15, yaw: 0.7 };
const GATE_CUT = { h: 1.92, k: 0.24 }; // y = h + k * z in gate space

function buildGate(scene) {
  const mb = new MB();
  for (const s of [-1, 1]) {
    stoneBlock(mb, [0, 0.16, s * 1.5], [0.74, 0.42, 0.74], { id: 2 + (s > 0), seed: 3 * s, round: 0.07 });
    stoneBlock(mb, [0, 1.78, s * 1.5], [0.46, 2.86, 0.46], { id: 4 + (s > 0), seed: 11 * s, taper: 0.14, round: 0.075, amp: 0.022 });
  }
  stoneBlock(mb, [0, 2.62, 0], [0.24, 0.24, 3.86], { id: 6, seed: 21, round: 0.04 });
  const bend = (z) => Math.pow(Math.abs(z) / 2.3, 4) * 0.22;
  stoneBlock(mb, [0, 3.3, 0], [0.54, 0.28, 4.5], { id: 7, seed: 31, round: 0.07, bend });
  stoneBlock(mb, [0, 3.53, 0], [0.72, 0.15, 4.85], { id: 8, seed: 37, round: 0.045, bend: (z) => Math.pow(Math.abs(z) / 2.4, 4) * 0.3 });
  const geo = mb.geometry();
  const group = new THREE.Group();
  group.position.set(GATE_AT.x, groundY3(GATE_AT.x, GATE_AT.z) - 0.05, GATE_AT.z);
  group.rotation.y = GATE_AT.yaw;
  const n = V.norm([0, 1, -GATE_CUT.k]);
  const w = n[1] * GATE_CUT.h;
  const mk = (side) => {
    const mat = surface('rock', { kind: 4, id: 30, moss: 0.45, line: 1 });
    mat.uniforms.uCutPlane.value.set(n[0], n[1], n[2], w);
    mat.uniforms.uCutSide.value = side;
    const m = new THREE.Mesh(geo, mat);
    m.layers.enable(1);
    m.frustumCulled = false;
    return m;
  };
  const lower = mk(-1), upper = mk(1);
  // pale fresh stone where the blade went through
  const capMat = surface('cutface', { kind: 9, id: 50, line: 1, side: THREE.DoubleSide });
  const caps = (off) => {
    const c = new MB();
    for (const s of [-1, 1]) {
      const z = s * 1.5, y = GATE_CUT.h + GATE_CUT.k * z;
      const t = 1 - 0.14 * ((y - 1.78) / 2.86 + 0.5);
      const a = 0.222 * t;
      const grid = [];
      for (let i = 0; i <= 4; i++) {
        const row = [];
        for (let j = 0; j <= 4; j++) {
          const qx = (j / 4 - 0.5) * 2 * a, qz = (i / 4 - 0.5) * 2 * a;
          row.push([qx, y + GATE_CUT.k * qz + off + noise3(qx * 9, qz * 9, s) * 0.006, z + qz]);
        }
        grid.push(row);
      }
      c.sheet(grid, { id: 1, flip: off < 0 });
    }
    return meshOf(c, capMat);
  };
  const lowerCap = caps(-0.004), upperCap = caps(0.004);
  const top = new THREE.Group();
  top.add(upper, upperCap);
  group.add(lower, lowerCap, top);
  scene.add(group);
  WORLD.gate = { group, top, lower, upper, lowerCap, upperCap, mats: [lower.material, upper.material] };
}

const LEAF_GEO = () => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.45, 0.04, 0.5, 0, 0, 1.2, -0.45, 0.04, 0.5], 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0.25, 0.97, 0, 0, 1, 0, -0.25, 0.97, 0], 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([0.5, 0, 1, 0.5, 0.5, 1, 0, 0.5], 2));
  g.setAttribute('aId', new THREE.Float32BufferAttribute([0, 0, 0, 0], 1));
  g.setAttribute('aFace', new THREE.Float32BufferAttribute([0, 0, 0, 0], 1));
  g.setIndex([0, 2, 1, 0, 3, 2]);
  return g;
};

function buildFoliage(pads, mat, matLeaf, seed) {
  const group = new THREE.Group();
  const core = new MB();
  const r = RNG(seed);
  pads.forEach((p, i) => {
    core.ball(p.c, [p.r[0] * 0.8, p.r[1] * 0.74, p.r[2] * 0.8], {
      id: 1 + i, lat: 12, lon: 20,
      bump: (d) => (1 + noise3(d[0] * 3 + i, d[1] * 3, d[2] * 3) * 0.28 + noise3(d[0] * 8, d[1] * 8 + i, d[2] * 8) * 0.16) * (d[1] < 0 ? 0.62 : 1),
    });
  });
  group.add(meshOf(core, mat));
  const total = pads.reduce((a, p) => a + Math.round(p.r[0] * p.r[2] * 1500), 0);
  const inst = new THREE.InstancedMesh(LEAF_GEO(), matLeaf, total);
  const order = [];
  const M4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p3 = new THREE.Vector3(), e = new THREE.Euler();
  for (const p of pads) {
    const n = Math.round(p.r[0] * p.r[2] * 1500);
    for (let k = 0; k < n; k++) {
      const a = r() * TAU, v = r() * 2 - 0.75;
      const cv = Math.sqrt(Math.max(0, 1 - clamp(v, -1, 1) ** 2));
      const d = [Math.cos(a) * cv, clamp(v, -0.62, 1), Math.sin(a) * cv];
      const k2 = 0.82 + r() * 0.3;
      p3.set(p.c[0] + d[0] * p.r[0] * k2, p.c[1] + d[1] * p.r[1] * k2, p.c[2] + d[2] * p.r[2] * k2);
      e.set((r() - 0.5) * 1.1, a + Math.PI / 2 + (r() - 0.5) * 1.6 - Math.PI, (r() - 0.5) * 0.9);
      q.setFromEuler(e);
      const sz = 0.075 + r() * 0.07;
      s.set(sz * 0.8, sz, sz);
      M4.compose(p3, q, s);
      order.push([r(), M4.clone()]);
    }
  }
  order.sort((a, b) => a[0] - b[0]);
  order.forEach((o, i) => inst.setMatrixAt(i, o[1]));
  inst.layers.enable(1);
  inst.frustumCulled = false;
  group.add(inst);
  group.userData = { inst, total };
  return group;
}

const TREE_AT = [5.6, 0, -3.1];

function gnarled(mb, pts, r0, r1, id, seed, sides = 14) {
  const path = curve3(pts, Math.max(10, pts.length * 7));
  mb.loft(path, (u, a) => {
    const r = lerp(r0, r1, Math.pow(u, 0.8));
    const k = 1 + noise3(u * 7 + seed, a * 1.6, 0) * 0.16 + Math.sin(a * 4 + u * 11 + seed) * 0.09 + (u < 0.12 ? (0.12 - u) * 4.5 * (0.5 + 0.5 * Math.sin(a * 5)) : 0);
    return [r * k, r * k];
  }, { id, sides, cap0: 0 });
}

function buildTree(scene) {
  const y0 = groundY3(TREE_AT[0], TREE_AT[2]) - 0.1;
  const group = new THREE.Group();
  group.position.set(TREE_AT[0], y0, TREE_AT[2]);
  const trunkMat = surface('trunk', { kind: 5, id: 60, line: 1 });
  const leafCore = surface('leaf', { kind: 7, id: 70, line: 0.55 });
  const leafMat = surface('leaf', { kind: 7, id: 84, line: 0.3, side: THREE.DoubleSide });
  const cutMat = surface('cutface', { kind: 9, id: 90, line: 1, side: THREE.DoubleSide });
  const disc = (c, axis, rad) => {
    const m = new MB();
    const a = V.norm(V.cross(axis, [0, 0, 1])), b = V.norm(V.cross(axis, a));
    const grid = [];
    for (let i = 0; i <= 3; i++) {
      const row = [];
      for (let j = 0; j <= 20; j++) {
        const th = (j / 20) * TAU, k = (i / 3) * rad;
        row.push(V.add(c, V.add(V.mul(a, Math.cos(th) * k), V.mul(b, Math.sin(th) * k))));
      }
      grid.push(row);
    }
    m.sheet(grid, { id: 1 });
    const mesh = meshOf(m, cutMat);
    mesh.visible = false;
    return mesh;
  };
  // trunk below the second cut
  const base = new MB();
  gnarled(base, [[0.1, 0, 0], [-0.04, 0.7, 0.05], [-0.36, 1.45, 0.12], [-0.52, 2.15, 0.06]], 0.3, 0.17, 1, 2, 18);
  for (let i = 0; i < 6; i++) {
    const a = i * 1.07 + 0.3;
    gnarled(base, [[0.05, 0.3, 0], [Math.cos(a) * 0.38, 0.08, Math.sin(a) * 0.38], [Math.cos(a) * 0.78, -0.12, Math.sin(a) * 0.72]], 0.14, 0.03, 2 + i, i, 8);
  }
  gnarled(base, [[-0.2, 1.1, 0.08], [0.35, 1.55, -0.15], [0.95, 1.75, -0.35], [1.35, 1.95, -0.4]], 0.11, 0.035, 8, 9);
  group.add(meshOf(base, trunkMat));
  group.add(buildFoliage([{ c: [1.4, 2.12, -0.4], r: [0.72, 0.25, 0.6] }, { c: [0.85, 1.92, -0.2], r: [0.42, 0.17, 0.4] }], leafCore, leafMat, 51));

  // the limb that comes off first
  const limb = new THREE.Group();
  const lw = new MB();
  const limbOrigin = [-0.38, 1.5, 0.14];
  const rel = (p) => V.sub(p, limbOrigin);
  gnarled(lw, [[-0.38, 1.5, 0.14], [-0.95, 1.92, 0.5], [-1.65, 2.02, 0.86], [-2.3, 2.24, 1.05]].map(rel), 0.11, 0.03, 1, 17);
  gnarled(lw, [[-1.3, 2.0, 0.7], [-1.5, 2.34, 0.45], [-1.62, 2.56, 0.36]].map(rel), 0.05, 0.02, 2, 23, 9);
  limb.add(meshOf(lw, trunkMat));
  limb.add(buildFoliage([{ c: rel([-2.35, 2.36, 1.08]), r: [0.68, 0.23, 0.56] }, { c: rel([-1.62, 2.68, 0.34]), r: [0.46, 0.19, 0.42] }, { c: rel([-1.6, 2.2, 0.92]), r: [0.36, 0.15, 0.34] }], leafCore, leafMat, 52));
  limb.position.set(...limbOrigin);
  group.add(limb);

  // the crown
  const crown = new THREE.Group();
  const crownOrigin = [-0.52, 2.15, 0.06];
  const rc = (p) => V.sub(p, crownOrigin);
  const cw = new MB();
  gnarled(cw, [[-0.52, 2.15, 0.06], [-0.66, 2.85, -0.06], [-1.18, 3.5, -0.02], [-1.9, 3.86, 0.1], [-2.55, 3.9, 0.14]].map(rc), 0.17, 0.045, 1, 29, 16);
  gnarled(cw, [[-0.66, 2.85, -0.06], [-0.15, 3.45, -0.3], [0.45, 3.7, -0.38]].map(rc), 0.09, 0.03, 2, 31);
  gnarled(cw, [[-1.1, 3.42, -0.02], [-1.15, 4.05, -0.45], [-1.45, 4.42, -0.62]].map(rc), 0.07, 0.025, 3, 33, 10);
  crown.add(meshOf(cw, trunkMat));
  crown.add(buildFoliage([
    { c: rc([-2.6, 4.0, 0.16]), r: [0.9, 0.3, 0.7] }, { c: rc([-1.5, 4.54, -0.62]), r: [0.8, 0.28, 0.66] },
    { c: rc([0.55, 3.84, -0.4]), r: [0.84, 0.29, 0.68] }, { c: rc([-0.55, 4.18, -0.2]), r: [0.62, 0.25, 0.55] },
    { c: rc([-1.9, 3.62, 0.42]), r: [0.46, 0.18, 0.4] },
  ], leafCore, leafMat, 53));
  crown.position.set(...crownOrigin);
  group.add(crown);

  const limbStump = disc([-0.42, 1.52, 0.17], V.norm([-0.6, 0.45, 0.4]), 0.105);
  const limbFace = disc([0.01, 0.02, 0.01], V.norm([-0.6, 0.45, 0.4]), 0.108);
  const crownStump = disc([-0.52, 2.16, 0.06], V.norm([-0.2, 1, 0]), 0.17);
  const crownFace = disc([0, 0.0, 0], V.norm([-0.2, 1, 0]), 0.17);
  group.add(limbStump, crownStump);
  limb.add(limbFace);
  crown.add(crownFace);
  scene.add(group);
  WORLD.tree = { group, limb, crown, limbOrigin, crownOrigin, limbStump, limbFace, crownStump, crownFace, base: [TREE_AT[0], y0, TREE_AT[2]] };
}

function buildPeaks(scene) {
  const mb = new MB();
  const r = RNG(1507);
  const peak = (cx, cz, h, rad, seed, id) => {
    const NA = 90, NR = 34;
    const grid = [], hs = [];
    for (let i = 0; i <= NR; i++) {
      const t = i / NR; // 0 summit
      const row = [];
      for (let j = 0; j <= NA; j++) {
        const a = (j / NA) * TAU;
        const ca = Math.cos(a), sa = Math.sin(a);
        const ridge = 1 - Math.abs(noise3(ca * 2.6 + seed, sa * 2.6, t * 1.4));
        const rr = rad * Math.pow(t, 1.05) * (0.62 + 0.62 * ridge + noise3(ca * 7 + seed, sa * 7, t * 6) * 0.16);
        const hh = h * (1 - Math.pow(t, 0.78)) + noise3(ca * 4 * t + seed, sa * 4 * t, t * 8) * h * 0.09 * Math.min(1, t * 5) + (ridge - 0.5) * h * 0.12 * Math.min(1, t * 4);
        row.push([cx + ca * rr, -30 + hh, cz + sa * rr]);
      }
      grid.push(row);
    }
    const start = mb.c;
    mb.sheet(grid, { id });
    // height fraction in uv.y drives the snow line
    for (let k = start; k < mb.c; k++) mb.uv[k * 2 + 1] = clamp((mb.p[k * 3 + 1] + 30) / h);
  };
  const spec = [
    [-0.46, 330, 96, 120], [-0.2, 520, 132, 190], [0.1, 250, 62, 78], [0.52, 420, 118, 150], [0.86, 300, 70, 100],
    [1.35, 380, 104, 130], [1.9, 270, 66, 90], [2.45, 460, 128, 170], [3.05, 340, 92, 118], [3.6, 300, 74, 96],
    [-1.05, 280, 70, 94], [-1.65, 440, 124, 160], [-2.3, 320, 86, 116], [-2.85, 520, 140, 200], [-0.75, 600, 150, 240],
  ];
  spec.forEach(([az, d, h, rad], i) => {
    const x = Math.sin(az) * d, z = -Math.cos(az) * d;
    peak(x, z, h, rad * 0.8, i * 7.3, 1 + (i % 5));
    if (r() < 0.7) peak(x + (r() - 0.5) * rad * 1.6, z + (r() - 0.5) * rad, h * (0.5 + r() * 0.25), rad * 0.55, i * 3.1 + 50, 6 + (i % 4));
  });
  // a few rock spires standing close by in the clouds
  for (const [x, z, h, rad] of [[-48, -62, 36, 13], [-57, -55, 27, 8], [66, -88, 40, 15], [34, -120, 33, 12], [-90, 30, 38, 18], [78, 52, 34, 14], [-24, 96, 36, 17]]) peak(x, z, h, rad, x * 0.31, 11);
  const mat = surface('peak', { kind: 10, id: 100, line: 0.7, fog: 0.74 });
  scene.add(meshOf(mb, mat, { cast: false }));
}

// ---------------------------------------------------------------- the painted wall of cloud on the horizon
function puffs(cx, base, w, h, n, seed) {
  const r = RNG(seed), out = [];
  for (let i = 0; i < n; i++) {
    const k = r() * 2 - 1;
    const x = cx + k * w * 0.5;
    const hump = 1 - k * k;
    const rad = h * (0.09 + 0.22 * r()) * (0.45 + 0.75 * hump);
    const y = base - rad * 0.55 - r() * h * 0.76 * hump;
    out.push([x, y, rad]);
  }
  out.push([cx - w * 0.1, base - h * 0.42, h * 0.38], [cx + w * 0.14, base - h * 0.3, h * 0.3], [cx - w * 0.32, base - h * 0.14, h * 0.2], [cx + w * 0.36, base - h * 0.12, h * 0.18]);
  return out.sort((a, b) => a[1] - b[1]);
}
function unionPath(circles, grow = 0) {
  const p = new Path2D();
  for (const [x, y, r] of circles) { p.moveTo(x + r + grow, y); p.arc(x, y, Math.max(0.5, r + grow), 0, TAU); }
  return p;
}
function cloud(g, style, P3, cx, base, w, h, seed, o = {}) {
  const c = puffs(cx, base, w, h, o.n || 40, seed);
  const lit = P3.cl[0], mid = P3.cl[1], sh = P3.cl[2];
  g.save();
  g.beginPath();
  g.rect(cx - w, base - h * 2.2, w * 2, h * 2.2);
  g.clip();
  if (style === 'paint') {
    const r = RNG(seed + 5);
    g.fillStyle = mid;
    g.fill(unionPath(c, -2));
    for (const [x, y, rad] of c) {
      g.fillStyle = radgrad(g, [x - rad * 0.4, y - rad * 0.5], rad * 0.1, rad * 1.5, [[0, lit], [0.42, cmix(lit, mid, 0.4)], [0.66, rgba(mid, 0.96)], [0.74, rgba(cmix(mid, sh, 0.35), 0.8)], [1, rgba(mid, 0)]], [x, y]);
      g.beginPath();
      g.arc(x, y, rad * 1.08, 0, TAU);
      g.fill();
      for (let i = 0; i < 3; i++) {
        const a = -2.5 + i * 0.6 + r() * 0.4;
        brush(g, ellipsePts([x, y], rad * (0.84 + r() * 0.14), rad * (0.84 + r() * 0.14), 0, 14, a - 0.45, a + 0.45), swell(rad * (0.05 + r() * 0.09)), lit, 0.5);
      }
    }
    g.save();
    g.clip(unionPath(c));
    g.fillStyle = lingrad(g, [0, base - h * 0.55], [0, base], [[0, rgba(sh, 0)], [1, rgba(sh, 0.8)]]);
    g.fillRect(cx - w, base - h * 0.55, w * 2, h * 0.6);
    g.restore();
  } else if (style === 'saku' || style === 'grim') {
    const u = unionPath(c);
    g.fillStyle = mid;
    g.fill(u);
    g.save();
    g.clip(u);
    for (const [x, y, rad] of c) {
      g.fillStyle = lit;
      g.beginPath();
      g.arc(x - rad * 0.2, y - rad * 0.26, rad * 0.76, 0, TAU);
      g.fill();
      g.fillStyle = mid;
      g.beginPath();
      g.arc(x + rad * 0.14, y + rad * 0.2, rad * 0.68, 0, TAU);
      g.fill();
    }
    g.fillStyle = lingrad(g, [0, base - h * 0.55], [0, base], [[0, rgba(sh, 0)], [0.55, rgba(sh, 0.75)], [1, sh]]);
    g.fillRect(cx - w, base - h * 2, w * 2, h * 2.1);
    if (style === 'grim') hatch(g, [cx - w * 0.6, base - h * 0.55, w * 1.2, h * 0.6], -0.5, 9, 1.6, '#140e16', seed, 0.5, 0.65);
    g.restore();
    if (style === 'grim') for (const [x, y, rad] of c) line(g, ellipsePts([x, y], rad, rad, 0, 18, -2.7, -1.2), 2.4, lit, false, 0.5);
  } else if (style === 'ink') {
    g.strokeStyle = '#0b0909';
    g.lineWidth = 6;
    g.stroke(unionPath(c));
    g.fillStyle = '#fbf9f4';
    g.fill(unionPath(c));
    g.save();
    g.clip(unionPath(c));
    for (const [x, y, rad] of c) line(g, ellipsePts([x, y], rad * 0.82, rad * 0.82, 0, 20, 0.15, 1.75), 2.2, '#0b0909', false, 0.8);
    g.fillStyle = tone(g, 0.22, 9, 25);
    g.beginPath();
    g.rect(cx - w, base - h * 0.34, w * 2, h * 0.4);
    g.fill();
    g.restore();
  } else if (style === 'toon') {
    const few = puffs(cx, base, w * 0.8, h * 0.8, 7, seed);
    g.strokeStyle = '#17101c';
    g.lineWidth = 13;
    g.stroke(unionPath(few));
    g.fillStyle = lit;
    g.fill(unionPath(few));
    g.save();
    g.clip(unionPath(few));
    g.fillStyle = sh;
    g.fillRect(cx - w, base - h * 0.2, w * 2, h * 0.3);
    g.restore();
  }
  g.restore();
}
function mistBand(g, x0, x1, y, th, c0, c1, keyline = '#2c4a6c') {
  const p = new Path2D();
  const r = th / 2;
  p.moveTo(x0, y - r);
  p.lineTo(x1, y - r);
  p.arc(x1, y, r, -Math.PI / 2, Math.PI / 2);
  p.lineTo(x0, y + r);
  p.arc(x0, y, r, Math.PI / 2, Math.PI * 1.5);
  p.closePath();
  g.fillStyle = lingrad(g, [0, y - r], [0, y + r], [[0, c0], [1, c1]]);
  g.fill(p);
  g.strokeStyle = keyline;
  g.lineWidth = 3;
  g.stroke(p);
}

const PANO_W = 8192, PANO_H = 1024, PANO_Y = 1.57;
function panoTex(style, light) {
  return cached(`pano:${style}:${light}`, () => {
    const cv = mkCanvas(PANO_W, PANO_H), g = cv.getContext('2d');
    const P3 = palOf(style, light);
    const r = RNG(2200);
    // draw in round-pixel units: y is stretched so circles stay circles on screen
    g.save();
    g.scale(1, PANO_Y);
    const horizon = (PANO_H * (1 - 0.07)) / PANO_Y;
    const wrap = (x, w, fn) => { fn(x); if (x - w < 0) fn(x + PANO_W); if (x + w > PANO_W) fn(x - PANO_W); };
    if (style === 'wood') {
      for (let i = 0; i < 30; i++) {
        const x = r() * PANO_W, y = horizon - r() * r() * 430, w = 220 + r() * 620, th = 20 + r() * 36;
        wrap(x, w, (xx) => mistBand(g, xx - w / 2, xx + w / 2, y, th, '#f6ecd0', r() < 0.5 ? '#e8b490' : '#a8c4c8'));
        wrap(x + w * 0.2, w * 0.5, (xx) => mistBand(g, xx - w * 0.28, xx + w * 0.2, y + th * 0.82, th * 0.55, '#f6ecd0', '#c8d4cc'));
      }
    } else if (style === 'dead') {
      g.strokeStyle = '#8a8894';
      g.lineWidth = 4;
      g.lineCap = 'round';
      for (let i = 0; i < 12; i++) {
        const x = (i + r() * 0.5) * (PANO_W / 12), y = horizon - 110 - r() * 260, w = 90 + r() * 90;
        const pts = [];
        for (let k = 0; k <= 4; k++) pts.push([x - w + k * w * 0.5, y + (r() - 0.5) * 8]);
        g.beginPath();
        g.moveTo(x - w, y + 18);
        for (let k = 0; k < 4; k++) g.quadraticCurveTo((pts[k][0] + pts[k + 1][0]) / 2, y - 55 - r() * 30, pts[k + 1][0], pts[k + 1][1]);
        g.quadraticCurveTo(x, y + 30, x - w, y + 18);
        g.stroke();
      }
    } else {
      const towers = style === 'toon' ? 9 : 11;
      for (let i = 0; i < towers; i++) {
        const x = ((i + 0.2 + r() * 0.6) / towers) * PANO_W;
        const big = i % 3 === 0;
        const w = big ? 760 + r() * 420 : 340 + r() * 420;
        const h = big ? 300 + r() * 160 : 110 + r() * 130;
        const base = horizon + 14 - (style === 'toon' && !big ? 150 + r() * 160 : 0);
        wrap(x, w, (xx) => cloud(g, style, P3, xx, base, w, h, 900 + i * 13, { n: big ? 62 : 30 }));
      }
      if (style !== 'toon') {
        for (let i = 0; i < 26; i++) {
          const x = r() * PANO_W, w = 220 + r() * 380, h = 36 + r() * 60;
          wrap(x, w, (xx) => cloud(g, style, P3, xx, horizon + 26, w, h, 1300 + i, { n: 22 }));
        }
      }
    }
    g.restore();
    // sink the foot of the wall into the haze of the horizon
    if (style !== 'ink' && style !== 'toon' && style !== 'dead') {
      g.globalCompositeOperation = 'source-atop';
      const hz = PANO_H * 0.93;
      g.fillStyle = lingrad(g, [0, hz - 150], [0, hz + 6], [[0, rgba(P3.sky[3], 0)], [1, rgba(P3.sky[3], 0.96)]]);
      g.fillRect(0, hz - 150, PANO_W, PANO_H);
      g.globalCompositeOperation = 'source-over';
    }
    const t = canvasTex(cv, { clamp: true, repeatS: true });
    t.generateMipmaps = true;
    return t;
  });
}

function buildWorld(scene) {
  buildTerrain(scene);
  buildGrass(scene);
  buildRocks(scene);
  buildGate(scene);
  buildTree(scene);
  buildPeaks(scene);
}

// The state the fight has left the world in. s: {crack, gateCut, gateT, limbT, crownT, strip}
function setWorldState(s, time) {
  const g = WORLD.gate;
  // before the cut the lower mesh is the whole gate
  for (const m of g.mats) { m.uniforms.uCrack.value = s.crack || 0; m.uniforms.uCutOn.value = s.gateCut ? 1 : 0; }
  g.upper.visible = g.lowerCap.visible = g.upperCap.visible = !!s.gateCut;
  const ft = s.gateT || 0; // seconds since the cut
  const slide = Math.min(1, ft / 0.9);
  const drop = Math.max(0, ft - 0.55);
  // it slides down its own cut, then topples
  g.top.position.set(0, -E.in2(slide) * 0.34 - drop * drop * 2.4, -E.in2(slide) * 1.15 - drop * 0.7);
  g.top.rotation.set(-drop * drop * 0.55, 0, drop * 0.1);
  if (ft > 1.9) g.top.position.y = Math.max(g.top.position.y, -2.3);
  const T = WORLD.tree;
  const fall = (grp, origin, t, face, stump, spin, vx, vz) => {
    const on = t > 0;
    stump.visible = face.visible = on;
    const k = Math.max(0, t);
    const y = origin[1] - (k * k * 4.2 - k * 0.5);
    const floor = origin === T.limbOrigin ? 0.45 : 0.75;
    const landed = y < floor;
    const tl = landed ? Math.sqrt(Math.max(0, (origin[1] - floor) / 4.2)) + 0.06 : k;
    grp.position.set(origin[0] + vx * tl, Math.max(floor, y), origin[2] + vz * tl);
    grp.rotation.set(spin[0] * tl, spin[1] * tl, spin[2] * tl);
  };
  fall(T.limb, T.limbOrigin, s.limbT || 0, T.limbFace, T.limbStump, [0.5, 0.35, 0.55], -0.5, 0.45);
  fall(T.crown, T.crownOrigin, s.crownT || 0, T.crownFace, T.crownStump, [0.18, 0.1, 0.78], -1.1, 0.35);
  const sway = Math.sin(time * 1.7) * 0.012 + Math.sin(time * 4.1) * 0.005;
  if (!(s.limbT > 0)) T.limb.rotation.z = sway * 1.4;
  if (!(s.crownT > 0)) T.crown.rotation.z = sway;
  const keep = 1 - (s.strip || 0) * 0.62;
  T.group.traverse((o) => { if (o.isInstancedMesh) o.count = Math.floor(o.instanceMatrix.count * keep); });
}
