/* ============================ THE CRUCIBLE ============================ */

/* A box with bevelled edges: every surface in the game catches a highlight. */
function chamferBox(sx, sy, sz, b) {
  const hx = sx / 2, hy = sy / 2, hz = sz / 2;
  b = Math.min(b, hx * 0.45, hy * 0.45, hz * 0.45);
  const pos = [], nor = [], uv = [];
  const PX = (a, c, d) => [a * hx, c * (hy - b), d * (hz - b)];
  const PY = (a, c, d) => [a * (hx - b), c * hy, d * (hz - b)];
  const PZ = (a, c, d) => [a * (hx - b), c * (hy - b), d * hz];
  const face = (pts) => {
    const [p0, p1, p2] = pts;
    let ux = p1[0] - p0[0], uy = p1[1] - p0[1], uz = p1[2] - p0[2];
    const vx = p2[0] - p0[0], vy = p2[1] - p0[1], vz = p2[2] - p0[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    let cx = 0, cy = 0, cz = 0;
    for (const p of pts) { cx += p[0]; cy += p[1]; cz += p[2]; }
    if (nx * cx + ny * cy + nz * cz < 0) { pts.reverse(); nx = -nx; ny = -ny; nz = -nz; }
    for (let i = 1; i < pts.length - 1; i++) {
      for (const p of [pts[0], pts[i], pts[i + 1]]) {
        pos.push(p[0], p[1], p[2]); nor.push(nx, ny, nz);
        const ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz);
        if (ax >= ay && ax >= az) uv.push(p[2] * 0.25, p[1] * 0.25);
        else if (ay >= az) uv.push(p[0] * 0.25, p[2] * 0.25);
        else uv.push(p[0] * 0.25, p[1] * 0.25);
      }
    }
  };
  for (const s of [-1, 1]) {
    face([PX(s, -1, -1), PX(s, 1, -1), PX(s, 1, 1), PX(s, -1, 1)]);
    face([PY(-1, s, -1), PY(1, s, -1), PY(1, s, 1), PY(-1, s, 1)]);
    face([PZ(-1, -1, s), PZ(1, -1, s), PZ(1, 1, s), PZ(-1, 1, s)]);
  }
  for (const a of [-1, 1]) for (const c of [-1, 1]) {
    face([PX(a, c, -1), PY(a, c, -1), PY(a, c, 1), PX(a, c, 1)]);
    face([PY(-1, a, c), PZ(-1, a, c), PZ(1, a, c), PY(1, a, c)]);
    face([PX(a, -1, c), PZ(a, -1, c), PZ(a, 1, c), PX(a, 1, c)]);
  }
  for (const a of [-1, 1]) for (const c of [-1, 1]) for (const d of [-1, 1]) face([PX(a, c, d), PY(a, c, d), PZ(a, c, d)]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return g;
}

/* re-project UVs from world positions so textures run continuously across pieces */
function worldUV(g, scale = 0.25) {
  const p = g.attributes.position.array, n = g.attributes.normal.array;
  const uv = g.attributes.uv.array;
  for (let i = 0, j = 0; i < p.length; i += 3, j += 2) {
    const ax = Math.abs(n[i]), ay = Math.abs(n[i + 1]), az = Math.abs(n[i + 2]);
    if (ax >= ay && ax >= az) { uv[j] = p[i + 2] * scale; uv[j + 1] = p[i + 1] * scale; }
    else if (ay >= az) { uv[j] = p[i] * scale; uv[j + 1] = p[i + 2] * scale; }
    else { uv[j] = p[i] * scale; uv[j + 1] = p[i + 1] * scale; }
  }
}

const LAVA_BASE = -1.2;
const ARENA = {
  anchors: [], rails: [], pads: [], conveyors: [], covers: [], coverPoints: [], stations: [], cranes: [],
  rings: [], lavaMask: new Uint8Array(100), lavaY: LAVA_BASE, lavaTarget: LAVA_BASE,
  slabs: [], islands: [], roofBits: [], broken: 0, tearT: -1, wave: 1,
  groups: {}, buckets: {},
  _m: new Matrix4(), _q: new Quaternion(), _s: new Vector3(1, 1, 1), _v: new Vector3(), _e: new Euler(),

  /* ---------- geometry helpers ---------- */
  push(group, mat, geo, x, y, z, rx = 0, ry = 0, rz = 0) {
    this._q.setFromEuler(this._e.set(rx, ry, rz, 'YXZ'));
    this._m.compose(this._v.set(x, y, z), this._q, this._s);
    let g = geo.index ? geo.toNonIndexed() : geo;
    g.applyMatrix4(this._m);
    if (mat !== 'conveyor') worldUV(g, mat === 'hazard' ? 0.45 : mat === 'grate' ? 0.5 : 0.22);
    const key = group + '|' + mat;
    (this.buckets[key] || (this.buckets[key] = [])).push(g);
  },
  box(mat, x, y, z, sx, sy, sz, o = {}) {
    this.push(o.group || 'interior', mat, chamferBox(sx, sy, sz, o.bevel === undefined ? 0.12 : o.bevel), x, y, z, o.rx || 0, o.ry || 0, o.rz || 0);
  },
  solid(mat, x, y, z, sx, sy, sz, o = {}) {
    this.box(mat, x, y, z, sx, sy, sz, o);
    return W.add(x, y, z, sx, sy, sz, o);
  },
  cyl(mat, x, y, z, rt, rb, h, seg = 12, o = {}) {
    this.push(o.group || 'interior', mat, new THREE.CylinderGeometry(rt, rb, h, seg), x, y, z, o.rx || 0, o.ry || 0, o.rz || 0);
  },

  /* a walkable platform: deck, edge trim, light strip and under-braces */
  platform(x0, x1, z0, z1, top, thick = 0.8) {
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0;
    this.solid('grate', cx, top - thick / 2, cz, w, thick, d, { bevel: 0.08 });
    for (const s of [-1, 1]) {
      this.box('trim', cx, top - thick / 2, cz + s * (d / 2 - 0.12), w + 0.12, thick + 0.14, 0.3);
      this.box('trim', cx + s * (w / 2 - 0.12), top - thick / 2, cz, 0.3, thick + 0.14, d + 0.12);
      this.box('glowCyan', cx, top - thick - 0.06, cz + s * (d / 2 - 0.12), w - 0.6, 0.05, 0.08, { bevel: 0 });
    }
    const along = w > d;
    const n = Math.floor((along ? w : d) / 4);
    for (let i = 0; i <= n; i++) {
      const t = (i + 0.5) / (n + 1) - 0.5;
      if (along) this.box('dark', cx + t * w, top - thick - 0.22, cz, 0.35, 0.45, d - 0.4);
      else this.box('dark', cx, top - thick - 0.22, cz + t * d, w - 0.4, 0.45, 0.35);
    }
  },
  pylon(x, z, y0, y1, w = 1.6) {
    const h = y1 - y0, cy = (y0 + y1) / 2;
    W.add(x, cy, z, w, h, w);
    this.box('dark', x, cy, z, w * 0.72, h, w * 0.72, { bevel: 0.2 });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) this.box('trim', x + sx * w * 0.4, cy, z + sz * w * 0.4, 0.22, h, 0.22, { bevel: 0.05 });
    for (let y = Math.max(y0, 0) + 1.2; y < y1; y += 2.6) this.box('trim', x, y, z, w + 0.1, 0.24, w + 0.1, { bevel: 0.06 });
    this.box('glowOrange', x, Math.max(y0, 0) + 0.7, z, w * 0.76, 0.12, w * 0.76, { bevel: 0 });
  },
  /* free-standing wall-run panel with cyan guide strips */
  runWall(x0, x1, z0, z1, y0, y1) {
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, cy = (y0 + y1) / 2;
    const w = x1 - x0, d = z1 - z0, h = y1 - y0;
    this.solid('wall', cx, cy, cz, w, h, d, { bevel: 0.1 });
    const alongX = w > d;
    for (const face of [-1, 1]) {
      for (const y of [y0 + h * 0.32, y0 + h * 0.68]) {
        if (alongX) this.box('glowCyan', cx, y, cz + face * (d / 2 + 0.012), w - 1.2, 0.07, 0.02, { bevel: 0 });
        else this.box('glowCyan', cx + face * (w / 2 + 0.012), y, cz, 0.02, 0.07, d - 1.2, { bevel: 0 });
      }
    }
    for (const e of [-1, 1]) {
      if (alongX) { this.box('trim', cx + e * w / 2, cy, cz, 0.6, h + 0.5, d + 0.35); this.box('hazard', cx + e * (w / 2 + 0.32), cy, cz, 0.06, h - 1, d - 0.1, { bevel: 0 }); }
      else { this.box('trim', cx, cy, cz + e * d / 2, w + 0.35, h + 0.5, 0.6); this.box('hazard', cx, cy, cz + e * (d / 2 + 0.32), w - 0.1, h - 1, 0.06, { bevel: 0 }); }
    }
    this.box('trim', cx, y1 + 0.18, cz, w + 0.2, 0.36, d + 0.2);
    this.box('trim', cx, y0 - 0.18, cz, w + 0.2, 0.36, d + 0.2);
    // thruster pods hold the slab aloft
    for (const e of [-0.34, 0.34]) {
      const px = alongX ? cx + e * w : cx, pz = alongX ? cz : cz + e * d;
      this.cyl('dark', px, y0 - 0.7, pz, 0.42, 0.28, 0.8, 10);
      this.cyl('glowOrange', px, y0 - 1.12, pz, 0.2, 0.2, 0.06, 10);
    }
  },
  ramp(xLow, xHigh, z, width, yHigh) {
    const run = xHigh - xLow, ang = Math.atan2(yHigh, Math.abs(run)), len = Math.hypot(run, yHigh), s = Math.sign(run);
    const th = 0.8;
    const cx = (xLow + xHigh) / 2 + s * Math.sin(ang) * th / 2, cy = yHigh / 2 - Math.cos(ang) * th / 2;
    this.solid('floor', cx, cy, z, len, th, width, { rz: s * ang, bevel: 0.06 });
    for (const e of [-1, 1]) {
      this.box('trim', cx, cy + 0.12, z + e * (width / 2 - 0.1), len, th + 0.18, 0.25, { rz: s * ang });
      this.box('glowOrange', cx - s * Math.sin(ang) * 0.54, cy + Math.cos(ang) * 0.54, z + e * (width / 2 - 0.1), len - 1, 0.04, 0.1, { rz: s * ang, bevel: 0 });
    }
    for (let i = 1; i < 6; i++) {
      const t = i / 6 - 0.5;
      this.box('hazard', cx + Math.cos(ang) * s * 0 + t * run - s * Math.sin(ang) * 0.41, cy + t * s * s * yHigh + Math.cos(ang) * 0.41, z, 0.3, 0.02, width - 0.8, { rz: s * ang, bevel: 0 });
    }
  },

  /* ---------- build ---------- */
  build() {
    this.buckets = {};
    this.groups = { interior: new THREE.Group(), walls: new THREE.Group() };
    scene.add(this.groups.interior, this.groups.walls);
    this.buildFloor();
    this.buildStructures();
    this.buildWalls();
    this.buildRails();
    this.buildPads();
    this.buildConveyors();
    this.buildStations();
    this.finishMeshes();
    this.buildAnchors();
    this.buildCovers();
    this.buildCranes();
    this.buildRoof();
    this.buildIslands();
    this.buildSkyline();
    this.buildRings();
  },

  buildFloor() {
    const rng = mulberry32(1234);
    // a catch floor beneath the molten metal
    W.add(0, -5.5, 0, 150, 1, 150, { grapple: false, wallrun: false, kind: 'catch' });
    const lavaCell = (i, j) => ((j === 3 || j === 6) && i >= 1 && i <= 8) || ((i === 4 || i === 5) && (j === 4 || j === 5));
    const sink2 = [[1, 1], [8, 1], [2, 4], [7, 5], [1, 8], [8, 8], [3, 2], [6, 7]];
    const sink3 = [[2, 5], [7, 4], [3, 4], [6, 5], [2, 1], [7, 8], [3, 8], [6, 1], [1, 7], [8, 2]];
    const waveOf = new Map();
    for (const [i, j] of sink2) waveOf.set(j * 10 + i, 2);
    for (const [i, j] of sink3) waveOf.set(j * 10 + i, 3);
    this.slabs = [];
    this.lavaMask.fill(0);
    for (let j = 0; j < 10; j++) {
      for (let i = 0; i < 10; i++) {
        const cx = -54 + i * 12, cz = -54 + j * 12;
        if (lavaCell(i, j)) { this.lavaMask[j * 10 + i] = 1; continue; }
        const wv = waveOf.get(j * 10 + i);
        if (wv) {
          const box = W.add(cx, -1, cz, 12, 2, 12, { kind: 'floor' });
          this.slabs.push({ i, j, x: cx, z: cz, wave: wv, box, y: -1, target: -1, shake: 0, phase: rng() * 6 });
          continue;
        }
        this.solid('floor', cx, -1, cz, 12, 2, 12, { bevel: 0.1, kind: 'floor' });
        if (rng() < 0.55) this.box('trim', cx + (rng() - 0.5) * 5, 0.012, cz + (rng() - 0.5) * 5, 2 + rng() * 4, 0.05, 0.3, { ry: rng() < 0.5 ? 0 : PI / 2, bevel: 0.01 });
        if (rng() < 0.3) { const gx = cx + (rng() - 0.5) * 6, gz = cz + (rng() - 0.5) * 6; this.box('grate', gx, 0.015, gz, 2.4, 0.04, 2.4, { bevel: 0.01 }); this.box('trim', gx, 0.02, gz - 1.28, 2.7, 0.07, 0.16, { bevel: 0.02 }); this.box('trim', gx, 0.02, gz + 1.28, 2.7, 0.07, 0.16, { bevel: 0.02 }); }
      }
    }
    // hazard edging and pipes along every molten shore
    for (let j = 0; j < 10; j++) for (let i = 0; i < 10; i++) {
      if (!this.lavaMask[j * 10 + i]) continue;
      const cx = -54 + i * 12, cz = -54 + j * 12;
      for (const [di, dj] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
        const ni = i + di, nj = j + dj;
        if (ni < 0 || ni > 9 || nj < 0 || nj > 9 || this.lavaMask[nj * 10 + ni] || waveOf.has(nj * 10 + ni)) continue;
        const ex = cx + di * 6.3, ez = cz + dj * 6.3;
        const alongX = dj !== 0;
        this.box('hazard', ex, 0.02, ez, alongX ? 12 : 0.55, 0.05, alongX ? 0.55 : 12, { bevel: 0.01 });
        this.cyl('trim', cx + di * 5.82, -0.55, cz + dj * 5.82, 0.2, 0.2, 12, 8, alongX ? { rz: PI / 2 } : { rx: PI / 2 });
        for (let k = -1; k <= 1; k++) this.box('dark', cx + di * 5.85 + (alongX ? k * 4 : 0), -0.9, cz + dj * 5.85 + (alongX ? 0 : k * 4), 0.55, 2.1, 0.55);
      }
    }
    // bridges over the rivers
    for (const x of [-30, 0, 30]) for (const z of [-18, 18]) {
      this.solid('grate', x, -0.3, z, 5, 0.6, 12.4, { bevel: 0.06, kind: 'floor' });
      for (const e of [-1, 1]) { this.box('trim', x + e * 2.4, -0.2, z, 0.3, 0.65, 12.4); this.box('glowCyan', x + e * 2.4, 0.14, z, 0.07, 0.03, 12, { bevel: 0 }); }
    }
    // central dais, approached by short ramps from both bridges
    this.solid('floor', 0, 0, 0, 12, 3, 12, { bevel: 0.35 });
    this.box('trim', 0, 1.48, 0, 12.3, 0.16, 12.3, { bevel: 0.05 });
    for (const s of [-1, 1]) {
      const ang = Math.atan2(1.5, 6), len = Math.hypot(6, 1.5);
      const cz = s * 9, cy = 0.75 - Math.cos(ang) * 0.3;
      this.solid('grate', 0, cy, cz - s * Math.sin(ang) * 0.3, 5, 0.6, len, { rx: s * ang, bevel: 0.05 });
      for (const e of [-1, 1]) this.box('trim', e * 2.4, cy + 0.1, cz, 0.3, 0.65, len, { rx: s * ang });
    }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) this.box('glowOrange', sx * 5.4, 1.58, sz * 5.4, 0.7, 0.06, 0.7, { bevel: 0.02 });
  },

  buildStructures() {
    // middle layer: ring catwalk, corner towers, central ring and bridges
    this.platform(-35, 35, -47, -40, 9);
    this.platform(-35, 35, 40, 47, 9);
    this.platform(-47, -40, -35, 35, 9);
    this.platform(40, 47, -35, 35, 9);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const tx = sx * 41, tz = sz * 41;
      this.platform(tx - 6, tx + 6, tz - 6, tz + 6, 9, 1);
      this.pylon(tx + sx * 3.5, tz + sz * 3.5, -2, 8, 2.6);
      this.pylon(tx + sx * 3.9, tz + sz * 3.9, 9, 17.2, 1.7);
      this.platform(tx - 4, tx + 4, tz - 4, tz + 4, 18);
    }
    for (const x of [-22, 0, 22]) for (const z of [-44.5, 44.5]) if (x !== 0) this.pylon(x, z, -2, 8.2, 1.5);
    for (const z of [-29, -6, 6, 29]) for (const x of [-44.5, 44.5]) this.pylon(x, z, -5, 8.2, 1.5);
    this.pylon(0, -44.8, -2, 8.2, 1.5); this.pylon(0, 44.8, -2, 8.2, 1.5);

    this.platform(-2.5, 2.5, -40, -14, 9, 0.6);
    this.platform(-2.5, 2.5, 14, 40, 9, 0.6);
    this.platform(-14, 14, -14, -8, 9);
    this.platform(-14, 14, 8, 14, 9);
    this.platform(-14, -8, -8, 8, 9);
    this.platform(8, 14, -8, 8, 9);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) this.pylon(sx * 13, sz * 13, -5, 8.2, 1.4);

    // upper layer: side perches
    for (const s of [-1, 1]) {
      this.platform(-5, 5, s * 44 - 3, s * 44 + 3, 18);
      this.platform(s * 44 - 3, s * 44 + 3, -5, 5, 18);
      this.pylon(0, s * 46.2, 9, 17.2, 1.3);
      this.pylon(s * 46.2, 0, 9, 17.2, 1.3);
    }
    this.platform(-7, 7, -7, -2.5, 18);
    this.platform(-7, 7, 2.5, 7, 18);
    this.platform(-7, -2.5, -2.5, 2.5, 18);
    this.platform(2.5, 7, -2.5, 2.5, 18);

    // the spire
    this.solid('wall', 0, 15.75, 0, 5, 28.5, 5, { bevel: 0.45 });
    for (let y = 3; y < 30; y += 3.4) { this.box('trim', 0, y, 0, 5.5, 0.4, 5.5, { bevel: 0.1 }); this.box('glowOrange', 0, y + 0.3, 0, 5.12, 0.08, 5.12, { bevel: 0 }); }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) this.cyl('trim', sx * 2.75, 15.75, sz * 2.75, 0.22, 0.3, 28.5, 8);
    this.cyl('dark', 0, 30.6, 0, 1.4, 2.9, 1.4, 8);
    this.cyl('glowMagenta', 0, 31.5, 0, 0.35, 0.8, 0.5, 8);

    // wall-run lanes
    for (const s of [-1, 1]) {
      this.runWall(s * 24 - 0.4, s * 24 + 0.4, -10, 10, 2.2, 14);
      this.runWall(s * 31.5 - 0.4, s * 31.5 + 0.4, -10, 10, 2.2, 14);
      this.runWall(-18, -5, s * 26 - 0.4, s * 26 + 0.4, 2, 12.4);
      this.runWall(5, 18, s * 26 - 0.4, s * 26 + 0.4, 2, 12.4);
      this.runWall(-21, -6, s * 33.5 - 0.4, s * 33.5 + 0.4, 2, 12.4);
      this.runWall(6, 21, s * 33.5 - 0.4, s * 33.5 + 0.4, 2, 12.4);
    }
    // ramps for slides
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) this.ramp(sx * 26, sx * 40, sz * 30, 6, 9);

    // clutter with silhouettes: ledges to vault and mantle
    const crates = [[8, 0, -53, 3, 1.1], [34, 0, -53, 3, 2.1], [-34, 0, 53, 3, 2.1], [18, 0, -8, 2.4, 1.0], [-18, 0, 8, 2.4, 1.0],
      [38, 0, 40, 4, 1.8], [-38, 0, -40, 4, 1.8], [53, 0, 34, 3, 2.1], [-53, 0, -34, 3, 2.1], [3, 0, 53, 2.6, 1.1], [-3, 0, -53, 2.6, 1.1]];
    for (const [x, y, z, s, h] of crates) {
      this.solid('dark', x, y + h / 2, z, s, h, s, { bevel: 0.14 });
      this.box('trim', x, y + h - 0.06, z, s + 0.14, 0.16, s + 0.14);
      this.box('trim', x, y + 0.1, z, s + 0.14, 0.2, s + 0.14);
      this.box('hazard', x, y + h * 0.55, z, s + 0.03, 0.24, s + 0.03, { bevel: 0 });
      this.box('glowOrange', x, y + h + 0.025, z, s * 0.4, 0.04, 0.12, { bevel: 0 });
    }
    // crucible furnaces in the corners
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const x = sx * 52, z = sz * 52;
      W.add(x, 3, z, 7, 6, 7);
      this.cyl('dark', x, 3, z, 3.6, 4.1, 6, 10);
      this.cyl('trim', x, 6.15, z, 4.0, 4.0, 0.4, 10);
      this.cyl('glowOrange', x, 6.38, z, 2.7, 2.7, 0.06, 16);
      for (let k = 0; k < 10; k++) { const a = (k / 10) * TAU; this.box('trim', x + Math.cos(a) * 3.9, 3, z + Math.sin(a) * 3.9, 0.35, 6.2, 0.35, { ry: -a }); this.box('glowOrange', x + Math.cos(a + 0.31) * 3.78, 1.5, z + Math.sin(a + 0.31) * 3.78, 0.1, 1.3, 0.55, { ry: -a - 0.31, bevel: 0 }); }
    }
  },

  buildWalls() {
    const rng = mulberry32(4321);
    const G = { group: 'walls' };
    for (const side of [0, 1, 2, 3]) {
      const s = side < 2 ? -1 : 1, alongX = side % 2 === 0;
      const P = (u, y, depth) => alongX ? [u, y, s * depth] : [s * depth, y, u];
      const S = (len, h, th) => alongX ? [len, h, th] : [th, h, len];
      {
        const [x, y, z] = P(0, 11, 59), [sx, sy, sz] = S(120, 32, 2);
        W.add(x, y, z, sx, sy, sz);
        this.box('wall', x, y, z, sx, sy, sz, { group: 'walls', bevel: 0.2 });
      }
      for (let u = -56; u <= 56; u += 8) {
        let p = P(u, 12, 57.85); let d = S(1.0, 30, 0.45);
        this.box('trim', p[0], p[1], p[2], d[0], d[1], d[2], { group: 'walls', bevel: 0.15 });
        p = P(u, 26.6, 57.4); d = S(0.7, 0.7, 1.4); this.box('dark', p[0], p[1], p[2], d[0], d[1], d[2], G);
        p = P(u, 26.2, 56.9); d = S(0.3, 0.14, 0.3); this.box(rng() < 0.3 ? 'glowMagenta' : 'glowOrange', p[0], p[1], p[2], d[0], d[1], d[2], { group: 'walls', bevel: 0 });
      }
      for (let u = -52; u <= 52; u += 8) {
        if (rng() < 0.55) {                   // vent grills glowing from within
          let p = P(u, 3 + rng() * 2, 57.96), d = S(4.4, 2.2, 0.06);
          this.box('glowOrange', p[0], p[1], p[2], d[0], d[1], d[2], { group: 'walls', bevel: 0 });
          for (let k = -4; k <= 4; k++) { const q = P(u + k * 0.52, p[1], 57.88), e = S(0.24, 2.5, 0.16); this.box('dark', q[0], q[1], q[2], e[0], e[1], e[2], { group: 'walls', bevel: 0.03 }); }
        }
        if (rng() < 0.45) {                   // great wheel
          const p = P(u, 20 + rng() * 4, 57.7);
          const g = new THREE.TorusGeometry(1.6 + rng(), 0.28, 6, 18);
          this.push('walls', 'trim', g, p[0], p[1], p[2], 0, alongX ? 0 : PI / 2, 0);
          for (let k = 0; k < 3; k++) this.box('dark', p[0], p[1], p[2], alongX ? 3.4 : 0.2, 0.22, alongX ? 0.2 : 3.4, { group: 'walls', rz: alongX ? k * PI / 3 : 0, rx: alongX ? 0 : k * PI / 3 });
        }
      }
      for (const y of [1.2, 15.5, 24.5]) {
        const p = P(0, y, 57.7);
        this.cyl(y === 15.5 ? 'trim' : 'dark', p[0], p[1], p[2], 0.34, 0.34, 116, 8, { group: 'walls', rz: alongX ? PI / 2 : 0, rx: alongX ? 0 : PI / 2 });
      }
      // wall-run guide strips
      for (const y of [6.4, 11.8]) {
        for (let u = -48; u <= 48; u += 16) {
          const p = P(u, y, 57.58), d = S(11, 0.09, 0.05);
          this.box('glowCyan', p[0], p[1], p[2], d[0], d[1], d[2], { group: 'walls', bevel: 0 });
        }
      }
      { const p = P(0, 27.4, 58.6), d = S(118, 1.1, 3); this.box('trim', p[0], p[1], p[2], d[0], d[1], d[2], { group: 'walls', bevel: 0.3 }); }
      // smooth skin so wall runs never snag on the ribs
      const p = P(0, 12, 57.85), d = S(116, 28, 0.5);
      W.add(p[0], p[1], p[2], d[0], d[1], d[2]);
      // an unseen field above the wall: no momentum, however silly, leaves the foundry
      const q = P(0, 48, 58.6), e = S(124, 46, 2);
      W.add(q[0], q[1], q[2], e[0], e[1], e[2], { grapple: false, wallrun: false, kind: 'barrier' });
    }
    W.add(0, 62, 0, 124, 2, 124, { grapple: false, wallrun: false, kind: 'barrier' });
  },

  addRail(points, closed = false) {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new Vector3(p[0], p[1], p[2])), closed, 'catmullrom', 0.5);
    const len = curve.getLength();
    const n = Math.ceil(len / 0.9);
    const pts = curve.getSpacedPoints(n);
    if (closed) pts[n] = pts[0].clone();
    const cum = new Float32Array(pts.length);
    for (let i = 1; i < pts.length; i++) cum[i] = cum[i - 1] + pts[i].distanceTo(pts[i - 1]);
    const bb = new THREE.Box3().setFromPoints(pts).expandByScalar(2.5);
    this.rails.push({ pts, cum, len: cum[pts.length - 1], closed, bb });
    this.push('interior', 'trim', new THREE.TubeGeometry(curve, n, 0.14, 8, closed), 0, 0, 0);
    const up = new THREE.CatmullRomCurve3(pts.filter((_, i) => (i % 2 === 0 && !(closed && i === n)) || (!closed && i === n)).map((p) => p.clone().setY(p.y + 0.14)), closed, 'catmullrom', 0.5);
    this.push('interior', 'glowCyan', new THREE.TubeGeometry(up, n, 0.035, 5, closed), 0, 0, 0);
    for (let i = 4; i < pts.length - 3; i += 9) {
      const p = pts[i];
      this.box('dark', p.x, p.y - 0.34, p.z, 0.2, 0.45, 0.2, { bevel: 0.04 });
      this.cyl('glowOrange', p.x, p.y - 0.62, p.z, 0.1, 0.1, 0.07, 8);
    }
  },
  buildRails() {
    this.rails = [];
    const loop = [];
    for (let k = 0; k < 24; k++) { const a = (k / 24) * TAU; loop.push([Math.cos(a) * 21, 7.25 - 4.25 * Math.cos(2 * a), Math.sin(a) * 21]); }
    this.addRail(loop, true);
    for (const s of [-1, 1]) {
      this.addRail([[-40, 19.1, s * 39.4], [-31, 15, s * 36.6], [-22, 9.6, s * 37.2], [-12, 4.6, s * 38.4], [0, 3.2, s * 37], [12, 4.6, s * 38.4], [22, 9.6, s * 37.2], [31, 15, s * 36.6], [40, 19.1, s * 39.4]]);
      this.addRail([[s * 43, 19, s * 3], [s * 36, 22, s * 8], [s * 25, 24.5, s * 12], [s * 15, 22.5, s * 11], [s * 6.4, 19, s * 6.4]]);
    }
  },

  buildPads() {
    this.pads = [];
    const add = (x, y, z, vy, dx = 0, dz = 0, push = 0) => {
      this.pads.push({ pos: new Vector3(x, y, z), r: 1.7, vy, dx, dz, push, flash: 0 });
      this.cyl('dark', x, y + 0.07, z, 1.75, 2.0, 0.16, 20);
      this.cyl('glowCyan', x, y + 0.165, z, 1.25, 1.25, 0.02, 24);
      this.cyl('dark', x, y + 0.19, z, 0.95, 0.95, 0.03, 24);
      this.cyl('glowCyan', x, y + 0.215, z, 0.45, 0.45, 0.02, 20);
      for (let k = 0; k < 4; k++) { const a = (k / 4) * TAU + PI / 4; this.box('trim', x + Math.cos(a) * 1.65, y + 0.2, z + Math.sin(a) * 1.65, 0.6, 0.2, 0.3, { ry: -a }); }
    };
    for (const s of [-1, 1]) {
      add(s * 36, 0, 0, 24, s, 0, 6.5);
      add(s * 30, 0, s * 36.5, 24, 0, s, 6);
      add(-s * 30, 0, s * 36.5, 24, 0, s, 6);
      add(s * 11, 9, 0, 24.5, -s, 0, 5);
    }
    add(16, 0, -52, 23, 0, 1, 7); add(-16, 0, 52, 23, 0, -1, 7);
  },

  buildConveyors() {
    this.conveyors = [];
    const add = (x, z, len, dirx, dirz, speed) => {
      const sx = dirx ? len : 4, sz = dirx ? 4 : len;
      const box = W.add(x, -0.06, z, sx, 0.4, sz, { kind: 'floor', conveyor: new Vector3(dirx * speed, 0, dirz * speed) });
      this.conveyors.push({ box, x, z, sx, sz, vel: box.conveyor });
      const g = new THREE.PlaneGeometry(len, 3.4);
      g.rotateX(-PI / 2);
      const uv = g.attributes.uv.array;
      for (let i = 0; i < uv.length; i += 2) uv[i] *= len / 3.4;
      this.push('interior', 'conveyor', g, x, 0.155, z, 0, Math.atan2(-dirz, dirx), 0);
      for (const e of [-1, 1]) {
        const ox = dirx ? 0 : e * 1.95, oz = dirx ? e * 1.95 : 0;
        this.box('trim', x + ox, 0.1, z + oz, dirx ? len + 0.4 : 0.3, 0.34, dirx ? 0.3 : len + 0.4, { bevel: 0.07 });
      }
      for (let u = -len / 2; u <= len / 2; u += len / 4) {
        const ox = dirx ? u : 0, oz = dirx ? 0 : u;
        this.box('hazard', x + ox, 0.29, z + oz + (dirx ? 1.95 : 0), 0.3, 0.06, 0.3, { bevel: 0.01 });
      }
    };
    add(-33, -52, 22, 1, 0, 4.5);
    add(33, 52, 22, -1, 0, 4.5);
    add(52, -33, 22, 0, 1, 4.5);
    add(-52, 33, 22, 0, -1, 4.5);
    add(-36, 7.5, 14, 0, -1, 4);
    add(36, -7.5, 14, 0, 1, 4);
  },

  buildStations() {
    this.stations = [];
    const defs = [[-16, -52.5, 0, 1], [16, 52.5, 0, -1], [52.5, -16, -1, 0], [-52.5, 16, 1, 0]];
    for (const [x, z, dx, dz] of defs) {
      const st = { pos: new Vector3(x, 0, z), dir: new Vector3(dx, 0, dz), side: new Vector3(-dz, 0, dx), bot: null, t: 0, arms: [], hub: new Vector3() };
      this.cyl('dark', x, 0.06, z, 2.9, 3.3, 0.22, 8);
      this.cyl('glowOrange', x, 0.18, z, 2.3, 2.3, 0.02, 8);
      this.cyl('grate', x, 0.2, z, 2.05, 2.05, 0.03, 8);
      for (const e of [-1, 1]) {
        const bx = x + st.side.x * e * 4 - dx * 1.6, bz = z + st.side.z * e * 4 - dz * 1.6;
        W.add(bx, 2.6, bz, 1.5, 5.2, 1.5);
        this.box('dark', bx, 2.4, bz, 1.5, 4.8, 1.5, { bevel: 0.35 });
        this.box('hazard', bx, 1.1, bz, 1.55, 0.35, 1.55, { bevel: 0 });
        this.cyl('trim', bx, 5.05, bz, 0.6, 0.75, 0.55, 10);
        this.cyl('glowOrange', bx, 5.34, bz, 0.35, 0.35, 0.06, 10);
        st.arms.push({ base: new Vector3(bx, 5.4, bz), tip: new Vector3(x + st.side.x * e * 1.6, 3.4, z + st.side.z * e * 1.6), want: new Vector3(), e });
      }
      this.box('trim', x - dx * 3.4, 5.9, z - dz * 3.4, dx ? 1.2 : 9, 0.8, dx ? 9 : 1.2, { bevel: 0.25 });
      this.box('glowMagenta', x - dx * 2.75, 5.9, z - dz * 2.75, dx ? 0.06 : 4, 0.16, dx ? 4 : 0.06, { bevel: 0 });
      this.stations.push(st);
    }
    // arm segments are instanced: two boxes and a welding head per arm
    const upper = chamferBox(0.42, 0.42, 1, 0.12), lower = chamferBox(0.28, 0.28, 1, 0.08);
    const head = mergeGeometries([chamferBox(0.55, 0.55, 0.4, 0.14), new THREE.ConeGeometry(0.16, 0.6, 8).rotateX(PI / 2).translate(0, 0, 0.5).toNonIndexed()]);
    const n = this.stations.length * 2;
    this.armU = new THREE.InstancedMesh(upper, MAT.trim, n);
    this.armL = new THREE.InstancedMesh(lower, MAT.dark, n);
    this.armH = new THREE.InstancedMesh(head, MAT.hazard, n);
    for (const m of [this.armU, this.armL, this.armH]) { m.castShadow = true; m.frustumCulled = false; scene.add(m); }
  },

  finishMeshes() {
    const mats = Object.assign({ conveyor: new THREE.MeshStandardMaterial({ map: TEX.conveyor, metalness: 0.5, roughness: 0.6 }) }, MAT);
    this.conveyorMat = mats.conveyor;
    for (const key in this.buckets) {
      const [group, mat] = key.split('|');
      const merged = mergeGeometries(this.buckets[key], false);
      for (const g of this.buckets[key]) g.dispose();
      const mesh = new THREE.Mesh(merged, mats[mat]);
      const glow = mat.startsWith('glow');
      mesh.castShadow = !glow && group === 'interior' && mat !== 'floor';
      mesh.receiveShadow = !glow;
      mesh.matrixAutoUpdate = false;
      this.groups[group].add(mesh);
    }
    this.buckets = {};
    // sinking slabs share one instanced mesh
    const g = chamferBox(11.96, 2, 11.96, 0.2);
    this.slabMesh = new THREE.InstancedMesh(g, MAT.floor, Math.max(1, this.slabs.length));
    this.slabEdge = new THREE.InstancedMesh(mergeGeometries([chamferBox(12.02, 0.14, 0.34, 0.03).translate(0, 1, 5.8), chamferBox(12.02, 0.14, 0.34, 0.03).translate(0, 1, -5.8), chamferBox(0.34, 0.14, 12.02, 0.03).translate(5.8, 1, 0), chamferBox(0.34, 0.14, 12.02, 0.03).translate(-5.8, 1, 0)]), MAT.hazard, Math.max(1, this.slabs.length));
    for (const m of [this.slabMesh, this.slabEdge]) { m.receiveShadow = true; m.frustumCulled = false; scene.add(m); }
    this.syncSlabs();
  },
  syncSlabs() {
    for (let k = 0; k < this.slabs.length; k++) {
      const s = this.slabs[k];
      this._m.makeTranslation(s.x + (s.shake ? rand(-s.shake, s.shake) : 0), s.y, s.z);
      this.slabMesh.setMatrixAt(k, this._m);
      this.slabEdge.setMatrixAt(k, this._m);
    }
    this.slabMesh.instanceMatrix.needsUpdate = true;
    this.slabEdge.instanceMatrix.needsUpdate = true;
  },

  buildAnchors() {
    const list = [];
    for (const sx of [-1, 1]) {
      list.push([sx * 18, 15.5, 0], [sx * 36, 24, 0], [0, 25, sx * 36], [0, 16.5, sx * 30]);
      for (const sz of [-1, 1]) {
        list.push([sx * 36, 15, sz * 15], [sx * 16, 23.5, sz * 16], [sx * 32, 23, sz * 32], [sx * 24, 14.5, sz * 19], [sx * 51, 17, sz * 24], [sx * 24, 17, sz * 51], [sx * 12, 27.5, sz * 34], [sx * 44, 27, sz * 16]);
      }
      list.push([sx * 3.9, 26, 0], [0, 26, sx * 3.9]);
    }
    list.push([0, 32.4, 0]);
    this.anchors = list.map((a) => new Vector3(a[0], a[1], a[2]));
    const hub = mergeGeometries([new THREE.OctahedronGeometry(0.34, 0), chamferBox(0.14, 0.9, 0.14, 0.03), chamferBox(0.9, 0.14, 0.14, 0.03)].map((g) => { g.deleteAttribute('uv'); return g; }));
    const ring = mergeGeometries([new THREE.TorusGeometry(0.62, 0.055, 6, 28).toNonIndexed(), new THREE.OctahedronGeometry(0.17, 0).translate(0, 0, 0.26)].map((g) => { g.deleteAttribute('uv'); return g; }));
    this.anchorHub = new THREE.InstancedMesh(hub, new THREE.MeshStandardMaterial({ color: 0x8890a0, metalness: 0.9, roughness: 0.3 }), this.anchors.length);
    this.anchorRing = new THREE.InstancedMesh(ring, MAT.glowCyan, this.anchors.length);
    this.anchorHub.frustumCulled = this.anchorRing.frustumCulled = false;
    scene.add(this.anchorHub, this.anchorRing);
  },

  buildCovers() {
    const spots = [[-17, 0, -4, 0], [17, 0, 4, 0], [-40, 0, -12, 1], [40, 0, 12, 1], [-9, 0, -29.5, 0], [9, 0, 29.5, 1], [9, 0, -30, 0], [-11, 0, 30, 1],
      [-37, 0, -48, 1], [37, 0, 48, 1], [-8, 0, -47, 0], [8, 0, 47, 0], [-50, 0, -22, 0], [50, 0, 22, 0], [-18, 0, 4.5, 1], [18, 0, -4.5, 1],
      [-20, 9, -43.5, 1], [20, 9, -43.5, 1], [-20, 9, 43.5, 1], [20, 9, 43.5, 1], [-43.5, 9, -16, 0], [43.5, 9, -16, 0], [-43.5, 9, 16, 0], [43.5, 9, 16, 0],
      [-40, 0, 44, 0], [40, 0, -44, 0], [-26, 0, 44, 1], [26, 0, -44, 1]];
    const g = mergeGeometries([chamferBox(2.3, 1.35, 0.8, 0.16), chamferBox(2.45, 0.18, 0.95, 0.04).translate(0, 0.62, 0), chamferBox(0.28, 1.5, 0.95, 0.06).translate(-0.85, 0, 0), chamferBox(0.28, 1.5, 0.95, 0.06).translate(0.85, 0, 0)]);
    this.coverMesh = new THREE.InstancedMesh(g, MAT.trim, spots.length);
    this.coverMesh.castShadow = true; this.coverMesh.receiveShadow = true; this.coverMesh.frustumCulled = false;
    this.covers = [];
    spots.forEach(([x, y, z, r], i) => {
      const sx = r ? 0.9 : 2.4, sz = r ? 2.4 : 0.9;
      const box = W.add(x, y + 0.7, z, sx, 1.4, sz, { kind: 'cover', wallrun: false });
      this.covers.push({ i, pos: new Vector3(x, y + 0.7, z), floor: y, box, alive: true, ry: r ? PI / 2 : 0 });
    });
    scene.add(this.coverMesh);
    this.syncCovers();
    this.coverPoints = [];
    for (const c of this.covers) {
      const ox = c.ry ? 1.15 : 0, oz = c.ry ? 0 : 1.15;
      for (const s of [-1, 1]) this.coverPoints.push({ pos: new Vector3(c.pos.x + ox * s, c.floor, c.pos.z + oz * s), cover: c, owner: null });
    }
  },
  syncCovers() {
    for (const c of this.covers) {
      this._q.setFromAxisAngle(UP, c.ry);
      const s = c.alive ? 1 : 0;
      this._m.compose(c.pos, this._q, this._v.set(s, s, s));
      this.coverMesh.setMatrixAt(c.i, this._m);
    }
    this.coverMesh.instanceMatrix.needsUpdate = true;
  },
  smashCover(c, dir) {
    if (!c.alive) return;
    c.alive = false; c.box.enabled = false;
    this.syncCovers();
    SND.play('detonate', c.pos);
    FX.sparks(c.pos, 0, 1, 0, 30, 12);
    FX.smoke(c.pos, 8, 0.9, 2.5);
    const pieces = ['plate', 'plate', 'plateHeavy', 'piston', 'canister'];
    for (let k = 0; k < pieces.length; k++) {
      const v = new Vector3((dir ? dir.x * 9 : 0) + rand(-4, 4), rand(3, 9), (dir ? dir.z * 9 : 0) + rand(-4, 4));
      DEB.spawnLoose(pieces[k], this._v.set(c.pos.x + rand(-0.8, 0.8), c.pos.y + rand(-0.3, 0.5), c.pos.z + rand(-0.4, 0.4)), v, 1);
    }
  },

  buildCranes() {
    this.cranes = [];
    const defs = [[-20, 31.5, -18, 0.0, 14], [20, 31.5, 18, 2.1, 14], [-20, 31.5, 18, 4.0, 16], [20, 31.5, -18, 1.2, 16]];
    const cont = mergeGeometries([chamferBox(4.6, 2.2, 2.8, 0.25), chamferBox(4.8, 0.25, 3.0, 0.06).translate(0, 1.05, 0), chamferBox(4.8, 0.25, 3.0, 0.06).translate(0, -1.05, 0),
      ...[-1.9, -0.65, 0.65, 1.9].map((x) => chamferBox(0.22, 2.2, 2.95, 0.05).translate(x, 0, 0))]);
    this.craneBox = new THREE.InstancedMesh(cont, MAT.hazard, defs.length);
    this.craneCable = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.07, 0.07, 1, 6), MAT.trim, defs.length * 2);
    this.craneBox.castShadow = true;
    this.craneBox.frustumCulled = this.craneCable.frustumCulled = false;
    scene.add(this.craneBox, this.craneCable);
    for (const [x, y, z, phase, len] of defs) {
      const box = W.addDyn(x, y - len, z, 4.8, 2.35, 3.0, { kind: 'crane' });
      this.cranes.push({ pivot: new Vector3(x, y, z), phase, len, box, amp: 0.42, pos: new Vector3() });
    }
  },

  buildRoof() {
    const rng = mulberry32(555);
    const beam = mergeGeometries([chamferBox(12, 0.9, 0.55, 0.14), chamferBox(12, 0.18, 0.95, 0.04).translate(0, 0.5, 0), chamferBox(12, 0.18, 0.95, 0.04).translate(0, -0.5, 0),
      chamferBox(0.2, 1.2, 0.7, 0.04).translate(-3, 0, 0), chamferBox(0.2, 1.2, 0.7, 0.04).translate(3, 0, 0)]);
    const panel = mergeGeometries([chamferBox(11.4, 0.4, 11.4, 0.12), chamferBox(9, 0.2, 0.4, 0.05).translate(0, -0.28, 2.6), chamferBox(9, 0.2, 0.4, 0.05).translate(0, -0.28, -2.6), chamferBox(0.4, 0.2, 9, 0.05).translate(0, -0.3, 0)]);
    const beams = [];
    for (let k = -4; k <= 4; k += 2) for (let i = 0; i < 10; i++) {
      beams.push({ x: -54 + i * 12, y: 33.6, z: k * 12, ry: 0 });
      beams.push({ x: k * 12, y: 33.6, z: -54 + i * 12, ry: PI / 2 });
    }
    const panels = [];
    for (let j = 0; j < 10; j++) for (let i = 0; i < 10; i++) {
      const cx = -54 + i * 12, cz = -54 + j * 12;
      const edge = i === 0 || j === 0 || i === 9 || j === 9;
      const pod = i === 5 && j === 7;
      const open = Math.abs(cx) < 26 && Math.abs(cz + 18) < 26;     // great skylight toward the black hole
      if (pod || (!open && rng() < (edge ? 0.85 : 0.34))) panels.push({ x: cx, y: 34.5, z: cz, ry: 0, pod });
    }
    const mk = (geo, mat, list) => {
      const m = new THREE.InstancedMesh(geo, mat, list.length);
      m.frustumCulled = false; scene.add(m);
      for (const b of list) {
        b.home = new Vector3(b.x, b.y, b.z); b.pos = b.home.clone(); b.vel = new Vector3(); b.rot = new Euler(0, b.ry, 0); b.spin = new Vector3();
        b.flying = false; b.delay = 0;
        const isBeam = geo === beam;
        const sx = isBeam ? (b.ry ? 0.9 : 12) : 11.4, sz = isBeam ? (b.ry ? 12 : 0.9) : 11.4;
        b.box = W.add(b.x, b.y, b.z, sx, isBeam ? 1.2 : 0.5, sz, { kind: 'roof' });
      }
      return m;
    };
    this.roofBeams = beams; this.roofPanels = panels;
    this.roofBeamMesh = mk(beam, MAT.dark, beams);
    this.roofPanelMesh = mk(panel, MAT.wall, panels);
    this.syncRoof();
  },
  syncRoof() {
    const one = this._s;
    const upd = (mesh, list) => {
      for (let i = 0; i < list.length; i++) {
        const b = list[i];
        this._q.setFromEuler(b.rot);
        this._m.compose(b.pos, this._q, one);
        mesh.setMatrixAt(i, this._m);
      }
      mesh.instanceMatrix.needsUpdate = true;
    };
    upd(this.roofBeamMesh, this.roofBeams);
    upd(this.roofPanelMesh, this.roofPanels);
  },
  launchRoofBit(b, strength) {
    b.flying = true; b.box.enabled = false;
    const out = this._v.set(b.pos.x, 0, b.pos.z).normalize();
    b.vel.set(out.x * rand(2, 9) * strength, rand(6, 18) * strength, out.z * rand(2, 9) * strength);
    b.spin.set(rand(-1, 1), rand(-0.5, 0.5), rand(-1, 1));
  },
  tearRoof(instant = false) {
    if (this.tearT >= 0) return;
    this.tearT = 0;
    for (const list of [this.roofPanels, this.roofBeams]) for (const b of list) {
      b.delay = instant ? 0 : Math.hypot(b.x, b.z) * 0.025 + rand(0, 0.8) + (list === this.roofBeams ? 0.7 : 0);
    }
    if (!instant) SND.play('roofTear', null);
  },
  breakPodPanel() {
    for (const p of this.roofPanels) if (p.pod && !p.flying) { this.launchRoofBit(p, 0.6); p.vel.y = -9; p.delay = 0; }
  },

  /* phase three: the floor gives up and drifting islands take its place */
  buildIslands() {
    const geo = mergeGeometries([
      chamferBox(9, 1.6, 9, 0.5), chamferBox(9.4, 0.3, 9.4, 0.08).translate(0, 0.72, 0),
      chamferBox(6, 1.4, 6, 0.9).translate(0, -1.3, 0), chamferBox(3, 1.6, 3, 0.8).translate(0.6, -2.6, -0.4),
      chamferBox(0.5, 2.2, 0.5, 0.1).translate(3.8, -1.6, 3.6), chamferBox(0.5, 1.7, 0.5, 0.1).translate(-3.7, -1.4, -3.2),
    ]);
    const spots = [[0, 3, 49], [-18, 8, 26], [-31, 13, 8], [-27, 18, -16], [-9, 21, -29], [15, 17, -27], [30, 12, -11], [29, 9, 13],
      [14, 14, 27], [-15, 26, 4], [14, 29, -5], [0, 12, -17], [-38, 7, -32], [38, 22, 28], [0, 37, 19], [2, 9, 15]];
    this.islandMesh = new THREE.InstancedMesh(geo, MAT.floor, spots.length);
    this.islandGlow = new THREE.InstancedMesh(mergeGeometries([chamferBox(8, 0.08, 0.2, 0.02).translate(0, 0.9, 4.3), chamferBox(8, 0.08, 0.2, 0.02).translate(0, 0.9, -4.3), chamferBox(0.2, 0.08, 8, 0.02).translate(4.3, 0.9, 0), chamferBox(0.2, 0.08, 8, 0.02).translate(-4.3, 0.9, 0), chamferBox(2, 0.3, 2, 0.1).translate(0, -3.4, 0)]), MAT.glowCyan, spots.length);
    this.islandMesh.castShadow = true; this.islandMesh.receiveShadow = true;
    this.islandMesh.frustumCulled = this.islandGlow.frustumCulled = false;
    this.islandMesh.visible = this.islandGlow.visible = false;
    scene.add(this.islandMesh, this.islandGlow);
    this.islands = spots.map(([x, y, z], i) => {
      const box = W.addDyn(x, y, z, 9.2, 1.75, 9.2, { kind: 'island' });
      box.enabled = false;
      return { i, home: new Vector3(x, y, z), pos: new Vector3(x, -6, z), box, phase: i * 1.7, anchor: new Vector3(x, y + 9, z) };
    });
  },

  /* distant foundry mass below and around the arena, plus the ring and wrecks */
  buildSkyline() {
    const rng = mulberry32(808);
    const parts = [];
    const add = (sx, sy, sz, x, y, z, ry = 0) => parts.push(chamferBox(sx, sy, sz, Math.min(sx, sy, sz) * 0.2).rotateY(ry).translate(x, y, z));
    for (let i = 0; i < 90; i++) {
      const a = rng() * TAU, d = 80 + rng() * 90;
      add(6 + rng() * 22, 4 + rng() * 40, 6 + rng() * 22, Math.cos(a) * d, -30 - rng() * 20 + rng() * 14, Math.sin(a) * d, rng() * TAU);
    }
    for (let i = 0; i < 18; i++) { const a = (i / 18) * TAU; add(2.5, 70, 2.5, Math.cos(a) * 72, -8, Math.sin(a) * 72, -a); add(26, 1.5, 1.5, Math.cos(a) * 72, 24, Math.sin(a) * 72, -a - PI / 2); }
    add(150, 6, 150, 0, -12, 0);
    const far = new THREE.Mesh(mergeGeometries(parts), new THREE.MeshStandardMaterial({ color: 0x2a2630, metalness: 0.7, roughness: 0.55 }));
    far.matrixAutoUpdate = false; scene.add(far);

    /* the broken ring station. Its plane stands well off to one side of the foundry:
       seen from inside its own plane a ring is only a straight line, from here it arches */
    const R = 620;
    const segGeo = mergeGeometries([chamferBox(36, 12, 54, 3), chamferBox(32, 3, 66, 1).translate(0, -6, 0), chamferBox(6, 5, 70, 1).translate(14, 6, 0), chamferBox(6, 5, 70, 1).translate(-14, 6, 0)]);
    const winGeo = mergeGeometries([chamferBox(20, 0.5, 1.2, 0.1).translate(0, 6.4, 12), chamferBox(9, 0.5, 1.2, 0.1).translate(4, 6.4, -17)]);
    const N = 104;
    const ringMat = new THREE.MeshStandardMaterial({ color: 0x4a4452, metalness: 0.8, roughness: 0.5, fog: false });
    const ring = new THREE.InstancedMesh(segGeo, ringMat, N + 46);
    const winMat = new THREE.MeshBasicMaterial({ color: new Color(2.4, 0.9, 0.25), fog: false });
    const win = new THREE.InstancedMesh(winGeo, winMat, N);
    let n = 0, wn = 0;
    const tilt = new Quaternion().setFromAxisAngle(UP, 0.24).multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), 0.2));
    const center = new Vector3(-20, -70, -430);
    const place = (mesh, idx, ang, jitter, scale) => {
      const p = this._v.set(Math.sin(ang) * R, -Math.cos(ang) * R, 0).applyQuaternion(tilt).add(center);
      p.x += (rng() - 0.5) * jitter; p.y += (rng() - 0.5) * jitter; p.z += (rng() - 0.5) * jitter;
      this._q.setFromAxisAngle(new Vector3(0, 0, 1), ang);
      const q = tilt.clone().multiply(this._q);
      if (jitter) q.multiply(new Quaternion().setFromEuler(new Euler(rng() * 6, rng() * 6, rng() * 6)));
      this._m.compose(p, q, new Vector3(scale, scale, scale));
      mesh.setMatrixAt(idx, this._m);
    };
    for (let i = 0; i < N; i++) {
      const a = (i / N) * TAU;
      if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < 0.36) continue;
      const gap = (a > 2.5 && a < 2.95) || (a > 4.35 && a < 4.5);
      if (gap) continue;
      place(ring, n++, a, 0, 0.9 + rng() * 0.2);
      if (rng() < 0.8) place(win, wn++, a, 0, 1);
    }
    for (let i = 0; i < 46; i++) { const a = (rng() < 0.65 ? 2.5 + rng() * 0.5 : 4.3 + rng() * 0.25); place(ring, n++, a, 110, 0.08 + rng() * 0.25); }
    ring.count = n; win.count = wn;
    ring.frustumCulled = win.frustumCulled = false;
    scene.add(ring, win);

    // dead ships
    const hull = () => {
      const g = [chamferBox(9, 7, 44, 2.5), chamferBox(6, 5, 16, 1.5).translate(0, 4, 8), chamferBox(24, 1.2, 10, 0.4).translate(0, -1, 10),
        new THREE.CylinderGeometry(2.6, 3.6, 9, 10).rotateX(PI / 2).translate(3.5, 0, 25).toNonIndexed(), new THREE.CylinderGeometry(2.6, 3.6, 9, 10).rotateX(PI / 2).translate(-3.5, 0, 25).toNonIndexed(),
        chamferBox(3, 3, 14, 0.6).translate(0, 0, -27), chamferBox(0.6, 12, 0.6, 0.1).translate(0, 9, 6)];
      return mergeGeometries(g);
    };
    const hullGeo = hull();
    this.ships = [];
    const shipMat = new THREE.MeshStandardMaterial({ color: 0x57505e, metalness: 0.75, roughness: 0.5, fog: false });
    const lights = mergeGeometries([chamferBox(0.3, 0.3, 2, 0.05).translate(4.6, 1, -6), chamferBox(0.3, 0.3, 2, 0.05).translate(4.6, 1, 2), chamferBox(0.3, 0.3, 1, 0.05).translate(-4.6, -1, 12)]);
    for (const [x, y, z, s, ry] of [[-170, 130, -240, 1.4, 0.6], [240, 90, 80, 1.0, -1.2], [60, 210, 260, 2.1, 2.4], [-260, 60, 140, 0.8, 1.7]]) {
      const m = new THREE.Mesh(hullGeo, shipMat);
      m.add(new THREE.Mesh(lights, winMat));
      m.position.set(x, y, z); m.scale.setScalar(s); m.rotation.set(rng() - 0.5, ry, rng() - 0.5);
      scene.add(m); this.ships.push(m);
    }
  },

  buildRings() {
    const pts = [[0, 2.2, 24], [-12, 5.5, 29.7], [-27, 4.5, 30], [-41, 11.5, 28], [-43.5, 11.5, 6], [-44, 20.5, 0], [-27, 25.5, -11.5], [-7, 21, -7],
      [0, 13.5, -22], [18, 12, -6], [27.8, 7.5, 0], [33, 8, -22], [41, 19.8, -40], [24, 11.5, -37], [0, 5, -37.5], [-14, 3, -29.7],
      [-24, 8, -12], [-20, 21.5, 8], [-10, 11, 20], [0, 2.2, 38]];
    const g = new THREE.TorusGeometry(2.4, 0.13, 8, 40);
    this.rings = pts.map((p) => {
      const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95 });
      const mesh = new THREE.Mesh(g, mat);
      mesh.position.set(p[0], p[1], p[2]);
      mesh.visible = false;
      scene.add(mesh);
      return { pos: mesh.position, mesh };
    });
    for (let i = 0; i < this.rings.length; i++) {
      const next = this.rings[(i + 1) % this.rings.length].pos;
      this.rings[i].mesh.lookAt(next);
    }
  },

  lavaAt(x, z) {
    if (this.broken > 0.5) return -60;
    const i = Math.floor((x + 60) / 12), j = Math.floor((z + 60) / 12);
    if (i < 0 || i > 9 || j < 0 || j > 9) return -Infinity;
    if (this.lavaMask[j * 10 + i]) return this.lavaY;
    for (let k = 0; k < this.slabs.length; k++) { const s = this.slabs[k]; if (s.i === i && s.j === j) return s.y + 1 < this.lavaY ? this.lavaY : -Infinity; }
    return -Infinity;
  },

  /* run `fn` against the floor as it will be once sinking slabs and rising metal stop */
  asSettled(fn) {
    const lava = this.lavaY, ys = this.slabs.map((s) => s.y);
    const place = (s, y) => { s.y = y; s.box.cy = y; W.computeAABB(s.box); };
    this.lavaY = this.lavaTarget;
    for (const s of this.slabs) place(s, s.target);
    try { fn(); } finally {
      this.lavaY = lava;
      this.slabs.forEach((s, i) => place(s, ys[i]));
    }
  },

  setWave(n, instant = false) {
    this.wave = n;
    this.lavaTarget = n >= 3 ? -0.35 : n >= 2 ? -0.6 : LAVA_BASE;
    for (const s of this.slabs) {
      const t = n >= s.wave ? -3.6 : -1;
      if (t !== s.target && !instant && t < s.target) s.shake = 0.07;
      s.target = t;
      if (instant) { s.y = t; s.shake = 0; s.box.cy = t; W.computeAABB(s.box); }
    }
    if (instant) { this.lavaY = this.lavaTarget; }
    this.syncSlabs();
  },

  reset() {
    this.setWave(1, true);
    this.broken = 0; this.tearT = -1; this.breakT = -1;
    this.groups.interior.visible = true; this.groups.walls.visible = true;
    this.groups.interior.position.set(0, 0, 0); this.groups.interior.rotation.set(0, 0, 0);
    this.groups.walls.position.set(0, 0, 0);
    for (const b of W.boxes) b.enabled = true;
    for (const c of this.covers) c.alive = true;
    this.syncCovers();
    for (const list of [this.roofPanels, this.roofBeams]) for (const b of list) { b.flying = false; b.pos.copy(b.home); b.rot.set(0, b.ry, 0); b.box.enabled = true; }
    this.syncRoof();
    for (const m of [this.slabMesh, this.slabEdge, this.coverMesh, this.anchorHub, this.anchorRing, this.armU, this.armL, this.armH, this.craneBox, this.craneCable]) m.visible = true;
    for (const c of this.cranes) c.box.enabled = true;
    this.islandMesh.visible = this.islandGlow.visible = false;
    for (const is of this.islands) is.box.enabled = false;
    lavaMesh.position.y = this.lavaY;
    for (const cp of this.coverPoints) cp.owner = null;
  },

  breakApart() {
    if (this.broken > 0) return;
    this.broken = 1; this.breakT = 0;
    for (const b of W.boxes) if (b.kind !== 'catch' && b.kind !== 'barrier') b.enabled = false;
    W.boxes.find((b) => b.kind === 'catch').enabled = false;
    for (const c of this.cranes) c.box.enabled = false;
    this.islandMesh.visible = this.islandGlow.visible = true;
    for (const is of this.islands) { is.box.enabled = true; is.pos.set(is.home.x, Math.min(is.home.y, 0), is.home.z); }
    this.tearRoof(true);
  },

  update(dt, t) {
    // lava and sinking slabs
    this.lavaY += clamp(this.lavaTarget - this.lavaY, -dt * 0.22, dt * 0.22);
    lavaMesh.position.y = this.broken ? lavaMesh.position.y - dt * 7 * (lavaMesh.position.y > -55 ? 1 : 0) : this.lavaY;
    let slabsMoving = false;
    for (const s of this.slabs) {
      if (Math.abs(s.y - s.target) > 1e-3) {
        slabsMoving = true;
        if (s.shake > 0.001) { s.shake -= dt * 0.02; if (Math.random() < dt * 6) FX.smoke(this._v.set(s.x + rand(-6, 6), 0, s.z + rand(-6, 6)), 1, 0.9, 2); }
        const sp = s.shake > 0.025 ? 0 : 0.85;
        s.y += clamp(s.target - s.y, -dt * sp, dt * sp);
        s.box.cy = s.y; W.computeAABB(s.box);
        DEB.wakeBox(s.box);
      } else s.shake = 0;
    }
    if (slabsMoving) this.syncSlabs();

    // cranes swing like the pendulums they are
    for (let i = 0; i < this.cranes.length; i++) {
      const c = this.cranes[i];
      const a = Math.sin(t * Math.sqrt(MOVE.gravity / c.len) * 0.55 + c.phase) * c.amp;
      const x = c.pivot.x + Math.sin(a) * c.len, y = c.pivot.y - Math.cos(a) * c.len, z = c.pivot.z;
      c.pos.set(x, y, z);
      this._q.setFromAxisAngle(this._v.set(0, 0, 1), a);
      W.moveDyn(c.box, x, y, z, this._q, dt);
      this._m.compose(c.pos, this._q, this._s);
      this.craneBox.setMatrixAt(i, this._m);
      for (let k = 0; k < 2; k++) {
        const off = k ? 1.2 : -1.2;
        this._v.set((c.pivot.x + x) / 2 + off * Math.cos(a) * 0.5, (c.pivot.y + y) / 2 + off * Math.sin(a) * 0.5, z);
        this._m.compose(this._v, this._q, SCALE_TMP.set(1, c.len - 1, 1));
        this.craneCable.setMatrixAt(i * 2 + k, this._m);
      }
    }
    this.craneBox.instanceMatrix.needsUpdate = true;
    this.craneCable.instanceMatrix.needsUpdate = true;

    // anchors slowly rotate
    for (let i = 0; i < this.anchors.length; i++) {
      this._q.setFromAxisAngle(UP, t * 0.9 + i);
      this._m.compose(this.anchors[i], this._q, this._s);
      this.anchorHub.setMatrixAt(i, this._m);
      this.anchorRing.setMatrixAt(i, this._m);
    }
    this.anchorHub.instanceMatrix.needsUpdate = true;
    this.anchorRing.instanceMatrix.needsUpdate = true;

    this.updateArms(dt, t);
    this.conveyorMat.map.offset.x = (this.conveyorMat.map.offset.x - dt * 1.3) % 1;

    // roof debris drifting into space
    if (this.tearT >= 0) {
      this.tearT += dt;
      let any = false;
      for (const list of [this.roofPanels, this.roofBeams]) for (const b of list) {
        if (!b.flying && this.tearT >= b.delay) { this.launchRoofBit(b, 1); if (Math.random() < 0.15) FX.explosion(b.pos, 1.4); }
      }
      for (const list of [this.roofPanels, this.roofBeams]) for (const b of list) {
        if (!b.flying || b.pos.y > 420) continue;
        any = true;
        b.pos.addScaledVector(b.vel, dt); b.vel.y += dt * 1.8;
        b.rot.x += b.spin.x * dt; b.rot.y += b.spin.y * dt; b.rot.z += b.spin.z * dt;
      }
      if (any) this.syncRoof();
    } else {
      let any = false;
      for (const b of this.roofPanels) if (b.flying && b.pos.y > -2) { any = true; b.vel.y -= 14 * dt; b.pos.addScaledVector(b.vel, dt); b.rot.x += b.spin.x * dt * 3; b.rot.z += b.spin.z * dt * 3; if (b.pos.y < -1.5) b.pos.y = -60; }
      if (any) this.syncRoof();
    }

    if (this.broken > 0) {
      this.breakT += dt;
      const g = this.groups.interior;
      if (g.position.y > -90) { g.position.y -= dt * (3 + this.breakT * 6); g.rotation.z += dt * 0.012; this.groups.walls.position.y = g.position.y * 0.7; }
      else { g.visible = false; this.groups.walls.visible = false; }
      for (const m of [this.slabMesh, this.slabEdge, this.coverMesh, this.anchorHub, this.anchorRing, this.armU, this.armL, this.armH, this.craneBox, this.craneCable]) m.visible = false;
      const rise = smooth(clamp(this.breakT / 3.5, 0, 1));
      for (const is of this.islands) {
        const y = lerp(Math.min(is.home.y, 0), is.home.y, rise) + Math.sin(t * 0.5 + is.phase) * 0.9 * rise;
        const x = is.home.x + Math.sin(t * 0.21 + is.phase) * 2.2 * rise, z = is.home.z + Math.cos(t * 0.17 + is.phase * 1.3) * 2.2 * rise;
        is.pos.set(x, y, z);
        is.anchor.set(x, y + 9.5, z);
        W.moveDyn(is.box, x, y, z, null, dt);
        this._m.makeTranslation(x, y, z);
        this.islandMesh.setMatrixAt(is.i, this._m);
        this.islandGlow.setMatrixAt(is.i, this._m);
      }
      this.islandMesh.instanceMatrix.needsUpdate = true;
      this.islandGlow.instanceMatrix.needsUpdate = true;
    }
    for (const p of this.pads) p.flash = Math.max(0, p.flash - dt * 3);
    for (const s of this.ships) { s.position.x += dt * 0.7; s.rotation.z += dt * 0.004; if (s.position.x > 330) s.position.x = -330; }
  },

  updateArms(dt, t) {
    let k = 0;
    for (let i = 0; i < this.stations.length; i++) {
      const st = this.stations[i];
      for (const arm of st.arms) {
        const busy = st.bot && st.bot.building;
        if (busy && st.bot.lastPartPos) {
          arm.want.copy(st.bot.lastPartPos).addScaledVector(st.side, arm.e * 0.5);
          arm.want.x += Math.sin(t * 17 + arm.e) * 0.14; arm.want.y += Math.cos(t * 21 + i) * 0.14 + 0.35;
        } else {
          arm.want.set(st.pos.x + st.side.x * arm.e * 2.2 + st.dir.x * Math.sin(t * 0.7 + i + arm.e), 3.6 + Math.sin(t * 0.9 + i * 2 + arm.e) * 0.7, st.pos.z + st.side.z * arm.e * 2.2 + st.dir.z * Math.sin(t * 0.7 + i + arm.e));
        }
        arm.tip.lerp(arm.want, 1 - Math.exp(-dt * 9));
        const elbow = this._v.addVectors(arm.base, arm.tip).multiplyScalar(0.5);
        elbow.y += 2.1; elbow.addScaledVector(st.side, arm.e * 0.7);
        this.segment(this.armU, k, arm.base, elbow);
        this.segment(this.armL, k, elbow, arm.tip);
        this._m.lookAt(elbow, arm.tip, UP);
        this._q.setFromRotationMatrix(this._m);
        this._q.multiply(FLIP_Y);
        this._m.compose(arm.tip, this._q, this._s);
        this.armH.setMatrixAt(k, this._m);
        if (busy && Math.random() < dt * 14) {
          FX.sparks(arm.tip, 0, -0.5, 0, 4, 6, 3.5, 2.6, 1.0);
          if (Math.random() < 0.15) LIGHTS.flash(arm.tip, 0xffa040, 40, 0.09, 9);
        }
        k++;
      }
    }
    this.armU.instanceMatrix.needsUpdate = true; this.armL.instanceMatrix.needsUpdate = true; this.armH.instanceMatrix.needsUpdate = true;
  },
  segment(mesh, idx, a, b) {
    const len = a.distanceTo(b);
    this._m.lookAt(a, b, UP);
    this._q.setFromRotationMatrix(this._m);
    this._m.compose(SEG_MID.addVectors(a, b).multiplyScalar(0.5), this._q, SCALE_TMP.set(1, 1, len));
    mesh.setMatrixAt(idx, this._m);
  },
};
const SCALE_TMP = new Vector3(), SEG_MID = new Vector3();
const FLIP_Y = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI);
