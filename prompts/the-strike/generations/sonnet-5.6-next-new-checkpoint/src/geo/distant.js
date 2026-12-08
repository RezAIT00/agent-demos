// Everything beyond the square: the rest of the town, the hills around it and the
// wet hillside the film ends on.
import { M, Mesh } from './mesh.js';
import { leafQuad } from './buildings.js';
import { v3, lin, TAU, Rand, smoothstep } from '../util.js';

export const HILL_CAMERA = [36, 0, 636];

function vnoise(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz;
  const h = (a, b) => { let n = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
  const u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
  return (h(ix, iz) * (1 - u) + h(ix + 1, iz) * u) * (1 - v) + (h(ix, iz + 1) * (1 - u) + h(ix + 1, iz + 1) * u) * v;
}

export function terrainHeight(x, z) {
  const south = 78 * Math.pow(smoothstep(185, 660, z), 1.35);
  const r = Math.hypot(x, z + 60);
  // two lines of hills: a lower wooded ridge in front of the high one
  const roll = vnoise(x / 420 + 3.1, z / 420 + 1.7) - 0.5, roll2 = vnoise(x / 150, z / 150 + 9) - 0.5;
  const near = (36 + roll * 52 + roll2 * 15) * Math.exp(-(((r - 930) / 175) ** 2));
  const far = 150 * smoothstep(1050, 2100, r) + roll * 64 * smoothstep(1300, 1900, r) + roll2 * 20 * smoothstep(1100, 1500, r);
  const around = (near + far) * (1 - 0.65 * smoothstep(120, 520, z));
  const bumps = (vnoise(x / 130, z / 130) - 0.5) * 16 + (vnoise(x / 37, z / 37) - 0.5) * 4;
  const flat = smoothstep(150, 330, Math.max(Math.abs(x) * 0.9, z > 0 ? z : -z * 0.8));
  let h = south + around + bumps * flat;
  // a level shoulder where the last camera stands
  const dc = Math.hypot(x - HILL_CAMERA[0], z - HILL_CAMERA[2]);
  const shoulder = 76.5 - Math.max(0, HILL_CAMERA[2] - z) * 0.16;
  h = h + (Math.min(h, shoulder) - h) * (1 - smoothstep(30, 90, dc));
  return h - 0.06;
}

function gridTerrain(mesh, x0, x1, z0, z1, nx, nz, hole) {
  const idx = [];
  for (let j = 0; j <= nz; j++) {
    const z = z0 + ((z1 - z0) * j) / nz;
    const row = [];
    for (let i = 0; i <= nx; i++) {
      const x = x0 + ((x1 - x0) * i) / nx;
      const y = terrainHeight(x, z);
      const e = 2;
      const n = v3.norm([terrainHeight(x - e, z) - terrainHeight(x + e, z), 2 * e, terrainHeight(x, z - e) - terrainHeight(x, z + e)]);
      row.push(mesh.vert([x, y, z], n, x, z));
    }
    idx.push(row);
  }
  for (let j = 0; j < nz; j++) {
    for (let i = 0; i < nx; i++) {
      const xa = x0 + ((x1 - x0) * i) / nx, xb = x0 + ((x1 - x0) * (i + 1)) / nx;
      const za = z0 + ((z1 - z0) * j) / nz, zb = z0 + ((z1 - z0) * (j + 1)) / nz;
      if (hole && xa >= hole[0] && xb <= hole[1] && za >= hole[2] && zb <= hole[3]) continue;
      mesh.quadI(idx[j][i], idx[j + 1][i], idx[j + 1][i + 1], idx[j][i + 1]);
    }
  }
}

const WIN_COLORS = [[1.0, 0.6, 0.26], [1.0, 0.68, 0.34], [1.0, 0.52, 0.2], [0.95, 0.76, 0.5], [0.7, 0.8, 0.95]];

function farHouse(mesh, R, x, z, yaw, w, d, h, lamps) {
  const walls = [0x6a6256, 0x74604a, 0x5e5a54, 0x6e5244, 0x585e62, 0x7a7262];
  const roofs = [0x38261f, 0x272c33, 0x432c22, 0x323236, 0x2c2a28, 0x24282e];
  const wall = lin(R.pick(walls)), roof = lin(R.pick(roofs));
  const y = terrainHeight(x, z);
  mesh.push().translate(x, y, z).rotateY(yaw);
  mesh.use(M.FARSOLID, wall, 0.8, 0, R.f());
  mesh.box(-w / 2, 0, -d / 2, w / 2, h, d / 2, 'yY');
  const rh = d * 0.42;
  mesh.use(M.FARSOLID, roof, 0.5, 1, R.f());
  mesh.quad([-w / 2 - 0.3, h - 0.2, d / 2 + 0.3], [w / 2 + 0.3, h - 0.2, d / 2 + 0.3], [w / 2 + 0.3, h + rh, 0], [-w / 2 - 0.3, h + rh, 0]);
  mesh.quad([w / 2 + 0.3, h - 0.2, -d / 2 - 0.3], [-w / 2 - 0.3, h - 0.2, -d / 2 - 0.3], [-w / 2 - 0.3, h + rh, 0], [w / 2 + 0.3, h + rh, 0]);
  mesh.use(M.FARSOLID, wall, 0.8, 0);
  mesh.triangle([w / 2, h, d / 2], [w / 2, h, -d / 2], [w / 2, h + rh, 0]);
  mesh.triangle([-w / 2, h, -d / 2], [-w / 2, h, d / 2], [-w / 2, h + rh, 0]);
  // ridge tiles, and on some roofs a pair of little dormers
  mesh.use(M.FARSOLID, lin(0x1c1a1a), 0.6, 0, 0.1);
  mesh.box(-w / 2 - 0.3, h + rh - 0.05, -0.14, w / 2 + 0.3, h + rh + 0.12, 0.14, 'y');
  if (R.chance(0.35)) {
    for (const sx of [-0.22, 0.22]) {
      const zc = d * 0.26, yc = h + rh * 0.34;
      mesh.use(M.FARSOLID, wall, 0.8, 0, 0.1);
      mesh.box(sx * w - 0.55, yc, zc - 0.5, sx * w + 0.55, yc + 0.9, zc + 0.55, 'y');
      mesh.use(M.FARSOLID, roof, 0.5, 1, 0.3);
      mesh.box(sx * w - 0.7, yc + 0.9, zc - 0.6, sx * w + 0.7, yc + 1.05, zc + 0.7, 'y');
    }
  }
  const nc = R.int(0, 2);
  for (let i = 0; i < nc; i++) {
    mesh.use(M.FARSOLID, lin(0x5a3426), 0.8, 0);
    const cx = (i ? 1 : -1) * (w / 2 - 0.8);
    mesh.box(cx - 0.35, h, -0.3, cx + 0.35, h + rh + 0.7, 0.3, 'y');
  }
  // lit windows on both long sides and the ends
  const rows = Math.max(1, Math.floor(h / 2.7));
  const cols = Math.max(2, Math.floor(w / 2.1));
  const homey = R.f();
  for (const side of [0, 1]) {
    mesh.push().rotateY(side * Math.PI);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const lit = R.chance(0.1 + homey * 0.3);
        const col = R.pick(WIN_COLORS);
        const k = lit ? R.range(0.25, 0.9) : 0;
        const wx = -w / 2 + (w * (c + 0.5)) / cols, wy = 1.0 + r * 2.7;
        mesh.use(M.FARWIN, [col[0] * k, col[1] * k, col[2] * k], 0.2, 0, R.f());
        mesh.quad([wx - 0.42, wy, d / 2 + 0.03], [wx + 0.42, wy, d / 2 + 0.03], [wx + 0.42, wy + 1.15, d / 2 + 0.03], [wx - 0.42, wy + 1.15, d / 2 + 0.03]);
      }
    }
    mesh.pop();
  }
  mesh.pop();
  void lamps;
}

function blobTree(mesh, R, x, z, s, blobs = 7) {
  const y = terrainHeight(x, z);
  mesh.use(M.BARK, lin(0x2c2016), 0.8, 0);
  mesh.push().translate(x, y, z);
  mesh.cylinder(s * 0.07, s * 0.05, 0, s * 0.45, 5, false);
  const col = lin(R.pick([0x16240e, 0x1c2c12, 0x12200e]));
  for (let i = 0; i < blobs; i++) {
    const p = [R.range(-0.28, 0.28) * s, s * (0.5 + R.f() * 0.4), R.range(-0.28, 0.28) * s];
    const r = s * R.range(0.18, 0.3);
    mesh.use(M.LEAF, col, 0.5, 2, i);
    const rows = [];
    for (let j = 0; j <= 4; j++) {
      const th = (Math.PI * j) / 4 - Math.PI / 2;
      const row = [];
      for (let k = 0; k <= 7; k++) {
        const ph = (TAU * k) / 7;
        const n = [Math.cos(th) * Math.sin(ph), Math.sin(th), Math.cos(th) * Math.cos(ph)];
        const q = r * (0.8 + R.f() * 0.45);
        row.push(mesh.vert([p[0] + n[0] * q, p[1] + n[1] * q, p[2] + n[2] * q], n, 0, 0));
      }
      rows.push(row);
    }
    for (let j = 0; j < 4; j++) for (let k = 0; k < 7; k++) mesh.quadI(rows[j][k], rows[j][k + 1], rows[j + 1][k + 1], rows[j + 1][k]);
  }
  mesh.pop();
}

export function buildDistant(lamps) {
  const R = new Rand(808);
  const ground = new Mesh(65536);
  ground.use(M.GRASS, lin(0x1c2614), 0.8, 0, 0);
  gridTerrain(ground, -2600, 2600, -2600, 1100, 208, 148, [-75, 75, -75, 125]);
  const hill = new Mesh(65536);
  hill.use(M.GRASS, lin(0x222e16), 0.7, 1, 0);
  gridTerrain(hill, -60, 140, 560, 700, 200, 140, null);
  for (let i = 0; i < hill.n; i++) hill.pos[i * 3 + 1] += 0.09;

  const town = new Mesh(65536);
  const farLamps = [];
  // streets of houses on a loose grid, thinning raggedly into the fields
  const CROSS = [-252, -189, -126, -63, 63, 126, 189, 252];
  const central = (x, z, m = 0) => x > -48 - m && x < 48 + m && z > -48 - m && z < 100 + m;
  for (let gz = -352; gz <= 258; gz += 17) {
    for (let gx = -396; gx <= 396; gx += 11) {
      const x = gx + R.range(-2.2, 2.2) + Math.sin(gz * 0.045) * 9;
      const z = gz + R.range(-2.5, 2.5) + Math.sin(gx * 0.031) * 7;
      // a lumpy outline rather than a disc
      const dense = Math.hypot(x / 230, (z + 30) / 200) * (1.35 - 0.7 * vnoise(x / 95 + 7, z / 95 + 3));
      const skip = dense * dense * 0.4 + Math.max(0, dense - 0.8) * 1.5;
      if (R.f() < Math.min(skip, 0.975) || dense > 1.9) continue;
      if (central(x, z) || (dense < 1.1 && CROSS.some((c) => Math.abs(gx - c) < 6))) continue;
      const yaw = (R.chance(0.2) ? Math.PI / 2 : 0) + R.range(-0.2, 0.2) + Math.sin(gx * 0.02) * 0.25;
      farHouse(town, R, x, z, yaw, R.range(5.5, 11), R.range(5.5, 9), R.range(4.2, 9.5), farLamps);
    }
  }
  const lampsAt = [];
  const lampPost = (x, z) => {
    const y = terrainHeight(x, z);
    town.use(M.IRON, lin(0x15120e), 0.4);
    town.box(x - 0.05, y, z - 0.05, x + 0.05, y + 3.4, z + 0.05, 'y');
    town.use(M.FARWIN, [1.0, 0.56, 0.2], 0.2, 1, R.f());
    town.sphere([x, y + 3.6, z], 0.24, 6, 4);
    farLamps.push([x, y + 3.6, z]);
    lampsAt.push([x, z]);
  };
  const inTown = (x, z) => Math.hypot(x / 235, (z + 30) / 205) < 1;
  // street lamps between the rows
  for (let gz = -240; gz <= 180; gz += 34) {
    for (let gx = -250; gx <= 250; gx += 21) {
      const x = gx + R.range(-6, 6) + Math.sin(gz * 0.045) * 9;
      const z = gz + 8.5 + R.range(-1, 1) + Math.sin(gx * 0.031) * 7;
      if (!inTown(x, z) || R.chance(0.2) || central(x, z, -2)) continue;
      lampPost(x, z);
    }
  }
  // lanes and the roads leading away over the fields
  const roads = [
    [[14, -48], [30, -170], [4, -330], [60, -520], [40, -760], [120, -1150]],
    [[-48, -12], [-170, -30], [-300, -14], [-470, -90], [-700, -80], [-1100, -210]],
    [[48, 4], [180, -4], [310, 40], [490, 20], [720, 90], [1150, 60]],
    [[-70, 108], [-170, 170], [-230, 280], [-380, 350], [-520, 520]],
    [[70, 112], [150, 190], [300, 230], [420, 330], [640, 380]],
  ];
  for (const road of roads) {
    let d = 18;
    for (let i = 0; i + 1 < road.length; i++) {
      const a = road[i], b = road[i + 1];
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const dir = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
      for (; d < L; d += 27) {
        const x = a[0] + dir[0] * d, z = a[1] + dir[1] * d;
        const far = Math.hypot(x, z + 30);
        if (R.f() < 0.9 - far / 640 && !central(x, z)) lampPost(x - dir[1] * 3.4, z + dir[0] * 3.4);
        if (far > 190 && far < 620 && R.chance(0.4)) {
          const side = R.chance(0.5) ? 1 : -1, off = R.range(9, 17) * side;
          farHouse(town, R, x - dir[1] * off, z + dir[0] * off, -Math.atan2(dir[1], dir[0]) + R.range(-0.2, 0.2), R.range(6, 13), R.range(5.5, 8), R.range(3.6, 7), farLamps);
        }
      }
      d -= L;
    }
  }
  // wet paving, with the warm pool under each lamp baked into it
  const ribbon = (pts, width) => {
    let prev = null;
    for (let i = 0; i + 1 < pts.length; i++) {
      const a = pts[i], b = pts[i + 1];
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const n = Math.max(1, Math.ceil(L / 3.5));
      const side = [(-(b[1] - a[1]) / L) * width * 0.5, ((b[0] - a[0]) / L) * width * 0.5];
      for (let k = i ? 1 : 0; k <= n; k++) {
        const x = a[0] + ((b[0] - a[0]) * k) / n, z = a[1] + ((b[1] - a[1]) * k) / n;
        let g = 0;
        for (const q of lampsAt) {
          const dx = q[0] - x, dz = q[1] - z;
          if (dx > -16 && dx < 16 && dz > -16 && dz < 16) g += Math.exp(-(dx * dx + dz * dz) / 42);
        }
        g = Math.min(g, 1.4);
        town.use(M.FARWIN, [0.0012 + 0.085 * g, 0.0014 + 0.045 * g, 0.002 + 0.015 * g], 0.5, 2, 0);
        const y = terrainHeight(x, z) + 0.12;
        const cur = [town.vert([x - side[0], y, z - side[1]], [0, 1, 0], 0, 0), town.vert([x + side[0], y, z + side[1]], [0, 1, 0], 1, 0)];
        const open = !central(x, z, -3);
        if (prev && open) town.quadI(prev[0], prev[1], cur[1], cur[0]);
        prev = open ? cur : null;
      }
    }
  };
  for (const road of roads) ribbon(road, 5.2);
  for (let gz = -240; gz <= 180; gz += 34) {
    const pts = [];
    for (let gx = -250; gx <= 250; gx += 14) {
      const x = gx + Math.sin(gz * 0.045) * 9, z = gz + 8.5 + Math.sin(gx * 0.031) * 7;
      if (inTown(x, z)) pts.push([x, z]);
    }
    if (pts.length > 1) ribbon(pts.filter((p) => !central(p[0], p[1])), 4.2);
  }
  for (const c of CROSS) {
    const pts = [];
    for (let z = -240; z <= 180; z += 14) {
      const x = c + Math.sin(z * 0.045) * 9;
      if (inTown(x, z)) pts.push([x, z]);
    }
    if (pts.length > 1) ribbon(pts, 4.2);
  }
  // gardens and orchards
  const keepOut = (x, z) => (x > -70 && x < 70 && z > -70 && z < 120) || Math.hypot(x - HILL_CAMERA[0], z - HILL_CAMERA[2]) < 55 || (z > 520 && Math.abs(x - 20) < 90);
  for (let i = 0; i < 1500; i++) {
    const a = R.f() * TAU, rr = Math.sqrt(R.f()) * 900;
    const x = Math.cos(a) * rr, z = Math.sin(a) * rr * 0.8 - 40;
    if (!keepOut(x, z)) blobTree(town, R, x, z, R.range(4, 9));
  }
  // hedgerows between the fields
  for (let i = 0; i < 110; i++) {
    const a = R.f() * TAU, rr = R.range(250, 900);
    const x = Math.cos(a) * rr, z = Math.sin(a) * rr * 0.85 - 40;
    const dir = 0.35 + (R.chance(0.5) ? Math.PI / 2 : 0) + R.range(-0.12, 0.12);
    const n = R.int(8, 22);
    for (let k = 0; k < n; k++) {
      const px = x + Math.cos(dir) * k * 5.5 + R.range(-1, 1), pz = z + Math.sin(dir) * k * 5.5 + R.range(-1, 1);
      if (!keepOut(px, pz) && !inTown(px, pz)) blobTree(town, R, px, pz, R.range(3, 5.5), 3);
    }
  }

  // woods along the ridges and farms in the folds between them (their own
  // random stream, so the near scenery does not move)
  const W = new Rand(4417);
  for (let i = 0; i < 9000; i++) {
    const a = W.f() * TAU, rr = W.range(780, 2000);
    const x = Math.cos(a) * rr, z = Math.sin(a) * rr - 60;
    if (z > 250 || vnoise(x / 190 + 5, z / 190 + 2) < 0.6) continue;
    blobTree(town, W, x, z, W.range(9, 15), 2);
  }
  const farms = [];
  for (let i = 0; i < 46; i++) {
    const a = W.f() * TAU, rr = W.range(430, 1250);
    const x = Math.cos(a) * rr, z = Math.sin(a) * rr * 0.9 - 60;
    if (keepOut(x, z) || (z > 300 && Math.abs(x - 20) < 220)) continue;
    const yaw = W.range(-0.5, 0.5);
    const n = W.int(1, 3);
    for (let k = 0; k < n; k++) farHouse(town, W, x + k * W.range(8, 13), z + W.range(-6, 6), yaw + (k ? Math.PI / 2 : 0), W.range(7, 13), W.range(5.5, 8), W.range(3.6, 6.5), farLamps);
    for (let k = 0; k < 6; k++) blobTree(town, W, x + W.range(-22, 28), z - W.range(8, 24), W.range(6, 11), 3);
    if (W.chance(0.55)) farms.push([x - 6, terrainHeight(x - 6, z) + 3.2, z + 7]);
  }

  // ---- the foreground on the hillside ----
  const fore = new Mesh(65536);
  const cx = HILL_CAMERA[0], cz = HILL_CAMERA[2];
  const camGround = terrainHeight(cx, cz);
  // wet grass
  for (let i = 0; i < 96000; i++) {
    const near = R.f();
    const rr = 1.2 + near * near * 58;
    const a = -Math.PI / 2 + R.range(-0.9, 0.9);
    const x = cx + Math.cos(a) * rr + R.range(-1, 1), z = cz + Math.sin(a) * rr;
    const y = terrainHeight(x, z) + 0.09;
    const h = R.range(0.1, 0.34) * (R.chance(0.04) ? 1.9 : 1);
    const lean = [R.range(-0.5, 0.5) - 0.15, 0, R.range(-0.5, 0.5)];
    const yaw = R.f() * TAU;
    const side = [Math.cos(yaw) * 0.006, 0, Math.sin(yaw) * 0.006];
    fore.use(M.GRASS, lin(R.pick([0x2e3e18, 0x3a4a1e, 0x24341a, 0x4a4a22])), 0.3, 2, R.f());
    const n = v3.norm([Math.sin(yaw), 0.6, -Math.cos(yaw)]);
    const p0 = [x - side[0], y, z - side[2]], p1 = [x + side[0], y, z + side[2]];
    const m = [x + lean[0] * h * 0.35, y + h * 0.65, z + lean[2] * h * 0.35];
    const t = [x + lean[0] * h * 0.95, y + h * 0.92, z + lean[2] * h * 0.95];
    const v0 = fore.vert(p0, n, 0, 0), v1 = fore.vert(p1, n, 1, 0);
    const v2 = fore.vert([m[0] + side[0] * 0.6, m[1], m[2] + side[2] * 0.6], n, 1, 0.65), v3b = fore.vert([m[0] - side[0] * 0.6, m[1], m[2] - side[2] * 0.6], n, 0, 0.65);
    const v4 = fore.vert(t, n, 0.5, 1);
    fore.quadI(v0, v1, v2, v3b);
    fore.tri(v3b, v2, v4);
  }
  // post-and-rail fence running down the slope on the left
  const posts = [];
  for (let i = 0; i < 12; i++) {
    const x = cx - 9.5 + i * 0.55 + Math.sin(i) * 0.15, z = cz - 3 - i * 2.1;
    const y = terrainHeight(x, z);
    posts.push([x, y, z]);
    fore.use(M.WOOD, lin(0x4a3822), 0.4, 0, i * 11);
    fore.push().translate(x, y, z).rotateY(R.range(-0.2, 0.2)).rotateZ(R.range(-0.05, 0.05));
    fore.cbox(-0.07, -0.1, -0.07, 0.07, 1.12 + R.range(-0.05, 0.05), 0.07, 0.025);
    fore.pop();
  }
  for (let i = 0; i + 1 < posts.length; i++) {
    for (const h of [0.52, 0.92]) {
      fore.use(M.WOOD, lin(0x54402a), 0.4, 0, i * 7 + h * 10);
      const a = posts[i], b = posts[i + 1];
      fore.tube([[a[0], a[1] + h + R.range(-0.03, 0.03), a[2]], [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + h - 0.015, (a[2] + b[2]) / 2], [b[0], b[1] + h + R.range(-0.03, 0.03), b[2]]], 0.045, 7);
    }
  }
  // a hawthorn leaning in from the right
  const tx = cx + 5.6, tz = cz - 17.5;
  const ty = terrainHeight(tx, tz);
  const limb = (p, d, len, r, depth) => {
    const q = v3.add(p, v3.mul(d, len));
    const mid = v3.add(v3.lerp(p, q, 0.5), [R.gauss() * len * 0.08, R.gauss() * len * 0.08, R.gauss() * len * 0.08]);
    fore.use(M.BARK, lin(0x241a12), 0.5, depth, R.f() * 20);
    fore.tube([p, mid, q], (t) => r * (1 - t * 0.45), depth < 2 ? 9 : 5, false);
    if (depth >= 4) {
      // sprigs: a short twig carrying overlapping leaves, so the crown reads as
      // clumps of foliage rather than loose specks
      for (let s = 0; s < 13; s++) {
        const tipAt = v3.add(q, [R.gauss() * 0.2, R.gauss() * 0.15, R.gauss() * 0.2]);
        fore.use(M.BARK, lin(0x241a12), 0.5, depth, R.f() * 20);
        fore.tube([q, v3.lerp(q, tipAt, 0.55), tipAt], 0.006, 4);
        for (let i = 0; i < 18; i++) {
          const u = R.range(0.35, 1.08);
          const at = v3.add(v3.lerp(q, tipAt, u), [R.gauss() * 0.04, R.gauss() * 0.032, R.gauss() * 0.04]);
          fore.use(M.LEAF, lin(R.pick([0x172a0e, 0x203412, 0x2a3a16])), 0.3, 0, R.f() * 30);
          leafQuad(fore, at, R, R.range(0.032, 0.052));
        }
      }
      return;
    }
    for (let i = 0; i < 3; i++) {
      const nd = v3.norm(v3.add(d, [R.gauss() * 0.6 - 0.12, R.gauss() * 0.45 + 0.12, R.gauss() * 0.6]));
      limb(i === 0 ? q : v3.lerp(mid, q, R.f()), nd, len * R.range(0.62, 0.8), r * 0.55, depth + 1);
    }
  };
  limb([tx, ty, tz], v3.norm([-0.12, 1, 0]), 2.3, 0.2, 0);
  // stones
  for (let i = 0; i < 40; i++) {
    const x = cx + R.range(-14, 14), z = cz - R.range(3, 30);
    const y = terrainHeight(x, z);
    fore.use(M.STONE, lin(0x34322c), 0.05, 0, i);
    fore.push().translate(x, y - 0.02, z).rotateY(R.f() * 6);
    fore.sphere([0, 0, 0], R.range(0.06, 0.18), 9, 6, 0.5);
    fore.pop();
  }
  void camGround;
  return { ground, hill, town, fore, farLamps, farms };
}
