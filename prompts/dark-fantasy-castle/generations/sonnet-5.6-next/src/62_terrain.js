// ---------------------------------------------------------------- site layout (metres, -Z is north)
const SITE = {
  plateau: [[-24, 118], [24, 118], [54, 105], [96, 86], [128, 34], [136, -52], [123, -136], [86, -198], [16, -226], [-62, -216], [-128, -174], [-153, -86], [-136, 4], [-97, 75], [-53, 105]],
  bridge: { z0: 130, z1: 522, half: 7 },
  cathedral: { x: -12, z: 14, yaw: 33 * DEG },
  cloister: { lx: -44, lz: -45, half: 20 },       // in the cathedral's own frame
  cistern: { x: -108, z: -70, hx: 18, hz: 24, floor: -11, water: -10.25 },
  keep: { x: 8, z: -142, hx: 30, hz: 28, hall: 22 },
  spire: { x: 8, z: -200, top: 212 },
  king: { x: 205, y: -74, z: 150, scale: 8.7, yaw: -47 * DEG },
};
const cathedralFrame = () => new Frame(SITE.cathedral.x, 0, SITE.cathedral.z, SITE.cathedral.yaw);

// stair openings cut through the plateau floor (also used by collision)
const FLOOR_HOLES = [];
function floorHole(x, z, hx, hz, yaw = 0) { FLOOR_HOLES.push({ x, z, hx, hz, yaw }); }

function buildGround(W) {
  W.floorPoly = SITE.plateau;
  const shape = new THREE.Shape(SITE.plateau.map(([x, z]) => V2(x, -z)));
  for (const h of FLOOR_HOLES) {
    const c = Math.cos(h.yaw), s = Math.sin(h.yaw);
    const pts = [[-h.hx, -h.hz], [h.hx, -h.hz], [h.hx, h.hz], [-h.hx, h.hz]].map(([lx, lz]) => V2(h.x + c * lx + s * lz, -(h.z - s * lx + c * lz)));
    shape.holes.push(new THREE.Path(pts));
    W.hole(h.x, h.z, h.hx, h.hz, h.yaw);
  }
  const g = new THREE.ShapeGeometry(shape, 1);
  g.rotateX(-PI / 2);
  W.add(g, M(0, -0.02, 0), { layer: L.GROUND, tint: [0.92, 0.9, 0.86], group: 'ground' });
}

// paved strip along a polyline, laid just above the soil
function paving(W, pts, width, o = {}) {
  const T = new Tris();
  const rng = new RNG(Math.floor(Math.abs(pts[0][0] * 7 + pts[0][1] * 3)) + 51);
  const y = o.y ?? 0.012;
  const samples = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
    const len = Math.hypot(bx - ax, bz - az);
    const n = Math.max(1, Math.ceil(len / 1.6));
    for (let k = 0; k < n + (i === pts.length - 2 ? 1 : 0); k++) samples.push([lerp(ax, bx, k / n), lerp(az, bz, k / n)]);
  }
  const edge = samples.map((p, i) => {
    const a = samples[Math.max(i - 1, 0)], b = samples[Math.min(i + 1, samples.length - 1)];
    const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1;
    const wl = width / 2 + vnoise3(i * 0.7, rng.s % 97, 0.1) * (o.ragged ?? 0.7), wr = width / 2 + vnoise3(i * 0.7, 31, 5.1) * (o.ragged ?? 0.7);
    return [V3(p[0] - (-dz / l) * wl, y, p[1] - (dx / l) * wl), V3(p[0] + (-dz / l) * wr, y, p[1] + (dx / l) * wr)];
  });
  for (let i = 0; i < pts.length - 1; i++) W.pavingSegs.push([pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], width / 2]);
  const up = V3(0, 1, 0);
  for (let i = 0; i < edge.length - 1; i++) T.quad(edge[i][0], edge[i][1], edge[i + 1][1], edge[i + 1][0], up);
  W.add(T.geo(), IDENT, { layer: o.layer ?? L.COBBLE, tint: o.tint, group: 'paving', cast: false });
}

function buildCliffs(W) {
  const poly = SITE.plateau;
  const samples = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length], p = poly[(i - 1 + poly.length) % poly.length], q = poly[(i + 2) % poly.length];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const n = Math.max(1, Math.round(len / 2.6));
    for (let k = 0; k < n; k++) samples.push({ x: lerp(a[0], b[0], k / n), z: lerp(a[1], b[1], k / n), edge: i });
  }
  const cx = -8, cz = -50;
  for (let i = 0; i < samples.length; i++) {
    const a = samples[(i - 3 + samples.length) % samples.length], b = samples[(i + 3) % samples.length];
    let nx = b.z - a.z, nz = -(b.x - a.x);
    const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l;
    if (nx * (samples[i].x - cx) + nz * (samples[i].z - cz) < 0) { nx = -nx; nz = -nz; }
    samples[i].nx = nx; samples[i].nz = nz;
  }
  const rows = [0, -0.5, -1.4, -2.6, -4.2, -6.2, -8.6, -11.4];
  for (let y = -14.8; y > -236; y -= 3.4 + (-y) * 0.012) rows.push(y);
  const point = (si, ri) => {
    const s = samples[(si + samples.length) % samples.length], y = rows[ri];
    const f = sat(-y / 220);
    // keep the face sheer where the drawbridge spans the gap
    const gate = smooth(30, 12, Math.abs(s.x)) * smooth(96, 112, s.z);
    const col = ridged3(s.x * 0.055, y * 0.011, s.z * 0.055, 4);
    const big = fbm3(s.x * 0.021 + 3, y * 0.019, s.z * 0.021, 4);
    const fine = fbm3(s.x * 0.16, y * 0.13, s.z * 0.16, 3);
    const ledge = Math.pow(Math.abs(Math.sin(y * 0.13 + big * 4.0)), 8) * 2.6;
    let out = 0.7 + Math.pow(f, 1.7) * 46 + (col - 0.45) * (4 + 20 * f) + big * (5 + 15 * f) + fine * 1.7 + ledge * smooth(0, 0.05, f);
    out = Math.max(out, 0.5 + f * 8);
    const ramp = smooth(0.2, 9, -y);
    out = lerp(0.55, out, ramp);
    out = lerp(out, Math.min(out, 0.3 + f * 30 + Math.max(0, fine) * 0.8 * ramp), gate);
    const jy = ri === 0 ? -0.03 : fbm3(s.x * 0.09, y * 0.09, s.z * 0.09, 2) * 1.9;
    return V3(s.x + s.nx * out, y + jy, s.z + s.nz * out);
  };
  const chunk = 36;
  for (let c0 = 0; c0 < samples.length; c0 += chunk) {
    const T = new Tris();
    for (let i = c0; i < Math.min(c0 + chunk, samples.length); i++) {
      for (let r = 0; r < rows.length - 1; r++) {
        const a = point(i, r), b = point(i + 1, r), c = point(i + 1, r + 1), d = point(i, r + 1);
        const s = samples[i];
        const ref = V3(s.nx, 0.25, s.nz);
        T.tri(a, b, c, ref); T.tri(a, c, d, ref);
      }
    }
    W.add(T.geo(), IDENT, { layer: L.ROCK, group: 'cliff' + c0 });
  }
  // boulders break up the face and the rim
  const rng = new RNG(404);
  for (let i = 0; i < 520; i++) {
    const si = rng.int(0, samples.length - 1);
    const s = samples[si];
    if (Math.abs(s.x) < 22 && s.z > 104) continue;
    const r = Math.floor(Math.pow(rng.next(), 1.6) * (rows.length - 3)) + 1;
    const p = point(si, r);
    const sc = rng.range(1.2, 6.5) * (1 + (-rows[r] / 160));
    W.inst('boulder' + (i % 3), boulderGeo(i % 3), M(p.x - s.nx * sc * 0.45, p.y, p.z - s.nz * sc * 0.45, rng.range(0, TAU), rng.jitter(0.5), rng.jitter(0.5), sc * rng.range(0.7, 1.3), sc * rng.range(0.9, 2.1), sc * rng.range(0.7, 1.2)), { layer: L.ROCK, detail: 0, color: tintRand(rng, 0.95, 0.16) });
  }
  for (let i = 0; i < samples.length; i += 2) {
    const s = samples[i];
    if (Math.abs(s.x) < 22 && s.z > 104) continue;
    const sc = rng.range(0.6, 1.9);
    W.inst('boulder' + (i % 3), boulderGeo(i % 3), M(s.x - s.nx * 0.2, -sc * 0.75, s.z - s.nz * 0.2, rng.range(0, TAU), rng.jitter(0.3), rng.jitter(0.3), sc * 1.4, sc, sc), { layer: L.ROCK, detail: 1, color: tintRand(rng, 1.0, 0.18) });
    if (rng.chance(0.4)) grassTufts(W, s.x - s.nx * 2.2, 0, s.z - s.nz * 2.2, 1.6, 1.6, 7, { rng });
  }
}

// a free-standing pinnacle of rock; returns the height of its summit
function cragGeo(seed, radius, topY, baseY, o = {}) {
  const seg = o.seg ?? 56, rows = o.rows ?? 30;
  const P = (i, j) => {
    const a = (i / seg) * TAU, v = j / rows;
    const y = lerp(topY, baseY, Math.pow(v, 1.25));
    const spread = 1 + Math.pow(v, 1.6) * (o.flare ?? 1.5);
    const col = ridged3(Math.cos(a) * 3.1 + seed, y * 0.012, Math.sin(a) * 3.1, 4);
    const big = fbm3(Math.cos(a) * 1.3 + seed, y * 0.02, Math.sin(a) * 1.3, 3);
    const rr = radius * spread * (0.66 + col * 0.52 + big * 0.3) * (j === 0 ? 0.82 : 1);
    const jy = j === 0 ? fbm3(Math.cos(a) * 2 + seed, 0, Math.sin(a) * 2, 3) * radius * 0.14 : fbm3(a * 3, y * 0.05, seed, 2) * 4;
    return V3(Math.cos(a) * rr, y + jy, Math.sin(a) * rr);
  };
  const T = new Tris();
  for (let i = 0; i < seg; i++) {
    for (let j = 0; j < rows; j++) {
      const a = P(i, j), b = P(i + 1, j), c = P(i + 1, j + 1), d = P(i, j + 1);
      const ref = V3(a.x, radius * 0.15, a.z);
      T.tri(a, b, c, ref); T.tri(a, c, d, ref);
    }
    T.tri(V3(0, topY + radius * 0.05, 0), P(i, 0), P(i + 1, 0), V3(0, 1, 0));
  }
  return T.geo();
}

// silhouettes of other, older strongholds
function ruinedKeepSilhouette(W, x, y, z, s, rng) {
  const f = new Frame(x, y, z, rng.range(0, TAU));
  const stone = { layer: L.BLOCKS, tint: [0.62, 0.6, 0.6], group: 'vista' };
  const towers = rng.int(2, 4);
  for (let i = 0; i < towers; i++) {
    const tx = i === 0 ? 0 : rng.jitter(s * 1.5), tz = i === 0 ? 0 : rng.jitter(s * 1.2);
    const r = s * rng.range(0.16, 0.34) * (i === 0 ? 1.25 : 1);
    const h = s * rng.range(1.0, 2.6) * (i === 0 ? 1.35 : 0.85);
    W.add(lathe([[r * 1.35, -s * 0.5], [r * 1.05, h * 0.14], [r, h], [r * 1.18, h * 1.01], [r * 1.18, h * 1.06], [0, h * 1.06]], 10, { smooth: false }), f.mat(tx, 0, tz), stone);
    if (rng.chance(0.6)) W.add(prism(10, r * 1.1, 0.05, h * rng.range(0.4, 0.9)), f.mat(tx, h * 1.05, tz), { layer: L.SLATE, tint: [0.5, 0.52, 0.58], group: 'vista' });
    else for (let k = 0; k < 7; k++) { const a = rng.range(0, TAU); W.add(box(r * 0.5, r * rng.range(0.4, 2.2), r * 0.34, r * 0.05), f.mat(tx + Math.cos(a) * r * 0.9, h * 1.06 + r * 0.4, tz + Math.sin(a) * r * 0.9, -a), stone); }
    for (let k = 0; k < 4; k++) {
      const a = rng.range(0, TAU);
      W.add(box(r * 0.16, r * 0.62, r * 0.1, 0.05), f.mat(tx + Math.cos(a) * r * 1.0, h * rng.range(0.35, 0.9), tz + Math.sin(a) * r * 1.0, PI / 2 - a), { layer: L.IRON, tint: [0.04, 0.04, 0.045], group: 'vista' });
    }
  }
  // broken curtain wall with a run of arches
  const span = s * 2.6;
  const arches = [];
  for (let i = 0; i < 4; i++) arches.push({ x: -span / 2 + (i + 0.5) * (span / 4), y: 0, w: span / 7, jamb: s * 0.2, rise: span / 11 });
  const top = [[span / 2, s * 0.5]];
  for (let i = 8; i >= 0; i--) top.push([-span / 2 + (i / 8) * span, s * rng.range(0.42, 0.85)]);
  W.add(wallGeo(span, s * 0.6, s * 0.16, arches, { top }), f.mat(s * 0.4, 0, s * 0.7, rng.jitter(0.6)), stone);
}

function buildVistas(W) {
  const rng = new RNG(777);
  const crags = [
    [-470, -330, 62, 28], [-640, 170, 46, -22], [560, -420, 74, 44], [760, 90, 58, -8], [190, -820, 80, 60], [-260, -940, 66, 30],
    [980, -760, 96, 92], [-1020, -520, 105, 70], [-420, 620, 40, -38], [1100, 520, 88, 20], [-900, 820, 90, 8], [420, -1350, 120, 110], [-1450, -80, 130, 54],
  ];
  crags.forEach(([x, z, r, top], i) => {
    W.add(cragGeo(i * 3.7 + 1, r, top, -250, { seg: i < 4 ? 52 : 34, rows: i < 4 ? 24 : 16 }), M(x, 0, z), { layer: L.ROCK, tint: [0.85, 0.85, 0.9], group: 'vista' + i, cast: false });
    ruinedKeepSilhouette(W, x + rng.jitter(r * 0.2), top - 2, z + rng.jitter(r * 0.2), r * rng.range(0.42, 0.62), rng);
    for (let k = 0; k < 3; k++) {
      const a = rng.range(0, TAU), d = r * rng.range(1.1, 2.2);
      W.add(cragGeo(i + k * 11, r * rng.range(0.14, 0.3), top - rng.range(20, 90), -250, { seg: 20, rows: 12, flare: 0.9 }), M(x + Math.cos(a) * d, 0, z + Math.sin(a) * d), { layer: L.ROCK, tint: [0.8, 0.8, 0.86], group: 'vista' + i, cast: false });
    }
  });
  // needles of rock close to the crag, rising out of the cloud
  for (const [x, z, r, top] of [[-196, 214, 13, -18], [172, -262, 19, 6], [-228, -250, 16, -26], [96, 330, 9, -52], [-118, 356, 12, -40], [236, -20, 15, -30], [-262, 66, 10, -44]]) {
    W.add(cragGeo(x * 0.13, r, top, -250, { seg: 28, rows: 22, flare: 1.1 }), M(x, 0, z), { layer: L.ROCK, group: 'needle', cast: true });
    if (r > 12) { const f = new Frame(x, top - 1, z, x); roundTower(W, f, { r: r * 0.26, h: r * 1.3, roofH: rng.chance(0.4) ? r * 0.9 : 0, damage: 0.7, machic: false, crown: rng.chance(0.4), windows: true, lit: 0, collide: false, baseSkirt: false, below: 4 }); }
  }
  // the mountain wall at the edge of the world
  const NA = 960, NR = 34;
  const pos = new Float32Array(NA * (NR + 1) * 3);
  const idx = [];
  for (let i = 0; i < NA; i++) for (let j = 0; j <= NR; j++) {
    const a = (i / NA) * TAU, v = j / NR;
    const ca = Math.cos(a), sa = Math.sin(a);
    const r = 2500 + v * 1700 + fbm3(ca * 9, sa * 9, v * 3, 3) * 170;
    const prof = Math.pow(Math.max(0, Math.sin(Math.min(v * 1.3, 1) * PI * 0.74)), 0.8);
    const ridge = ridged3(ca * 7.5 + v * 2.1, sa * 7.5, v * 2.6, 6);
    const gully = ridged3(ca * 31 + v * 9, sa * 31, v * 11 + 3, 4);
    const massif = 0.45 + 0.85 * sat(fbm3(ca * 2.1 + 4, sa * 2.1, 0.3, 3) + 0.45);
    const h = -190 + prof * (Math.pow(ridge, 1.9) * 760 * massif + (gully - 0.5) * 85 + fbm3(ca * 90, sa * 90, v * 30, 3) * 22);
    pos.set([ca * r, h, sa * r - 80], (i * (NR + 1) + j) * 3);
  }
  for (let i = 0; i < NA; i++) for (let j = 0; j < NR; j++) {
    const a = i * (NR + 1) + j, b = ((i + 1) % NA) * (NR + 1) + j;
    idx.push(a, a + 1, b, b, a + 1, b + 1);
  }
  const mg = new THREE.BufferGeometry();
  mg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  mg.setIndex(idx);
  mg.computeVertexNormals();
  W.add(mg, IDENT, { layer: L.ROCK, tint: [0.52, 0.54, 0.63], group: 'mountains', cast: false });
}

function buildKing(W) {
  const k = SITE.king;
  const f = new Frame(k.x, k.y, k.z, k.yaw);
  const geo = statueGeo('king').clone();
  // streaks and staining at the scale of the colossus
  const pos = geo.attributes.position, nrm = geo.attributes.normal;
  const col = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const streak = fbm3(x * 2.4, y * 0.28, z * 2.4, 4);
    const big = fbm3(x * 0.42 + 9, y * 0.42, z * 0.42, 3);
    const mossUp = sat(nrm.getY(i) * 1.4 - 0.35) * sat(fbm3(x * 1.3, y * 1.3, z * 1.3, 3) * 2 + 0.5);
    const v = 0.98 + big * 0.42 - sat(streak * 2.2) * 0.38;
    col[i * 3] = v * (1 - mossUp * 0.42); col[i * 3 + 1] = v * (1 - mossUp * 0.18); col[i * 3 + 2] = v * (1 - mossUp * 0.55) * 0.97;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const m = f.mat(0, 0, 0, 0, -0.07, 0.065, k.scale);
  W.add(geo, m, { layer: L.STATUE, useColor: true, group: 'king' });
  // the cliff that has swallowed his lower half
  W.add(cragGeo(5.5, 44, -28, -250, { seg: 64, rows: 26, flare: 1.0 }), f.mat(4, -k.y, -30), { layer: L.ROCK, group: 'kingcrag' });
  const rng = new RNG(1212);
  for (let i = 0; i < 90; i++) {
    const a = rng.range(0, TAU), d = rng.range(26, 62);
    const sc = rng.range(4, 15);
    W.inst('boulder' + (i % 3), boulderGeo(i % 3), f.mat(Math.cos(a) * d, rng.range(-12, 16) - (d - 26) * 0.55, Math.sin(a) * d * 0.75 - 4, rng.range(0, TAU), rng.jitter(0.5), rng.jitter(0.5), sc), { layer: L.ROCK, detail: 0, color: tintRand(rng, 0.9, 0.18) });
  }
  // fallen shards of his crown
  for (let i = 0; i < 5; i++) W.add(prism(4, 2.4, 0.2, 15), f.mat(rng.range(-52, 52), rng.range(4, 24), rng.range(14, 40), rng.range(0, 6), rng.range(1.0, 1.8), rng.jitter(0.6)), { layer: L.STATUE, tint: [0.8, 0.8, 0.76], group: 'king' });
  W.kingPos = V3(k.x, k.y + 10.3 * k.scale, k.z);
}
