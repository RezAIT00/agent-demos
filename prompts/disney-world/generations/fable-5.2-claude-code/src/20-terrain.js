// ═════════ WORLD GRID + ISLAND LAYOUT ═════════
const X0 = -186, X1 = 186, Z0 = -152, Z1 = 170, Y0 = -206, Y1 = 130;
const W = new Vox(X0, Y0, Z0, X1, Y1, Z1);
const NX = X1 - X0, NZ = Z1 - Z0, NC = NX * NZ;
const mi = (x, z) => (x - X0) + (z - Z0) * NX;
const inMap = (x, z) => x > X0 && x < X1 - 1 && z > Z0 && z < Z1 - 1;
const G = 3;                      // land surface (top face) height; water surface is y = 1
const AX = 168, BZ = 140, BZF = 153, BZB = 137;
const INS = new Uint8Array(NC), HT = new Int16Array(NC), ZN = new Uint8Array(NC), GC = new Int32Array(NC).fill(-1), BRG = new Uint8Array(NC), OCC = new Uint8Array(NC);
const Z_OUT = 0, Z_GRASS = 1, Z_WATER = 2, Z_SAND = 3, Z_PATH = 4, Z_PLAZA = 5, Z_BLDG = 6, Z_SAV = 7, Z_DESERT = 8, Z_RAIL = 9, Z_BED = 10, Z_LAWN = 11, Z_STREET = 12;

// anchor positions used by every builder
const LAY = {
  castle: { x: 0, z: -20 }, hub: { x: 0, z: 20, r: 11 }, ms: { x0: -8, x1: 8, z0: 31, z1: 68 }, tsq: { x: 0, z: 73 }, station: { z0: 79, z1: 86 },
  lagoon: { x: -22, z: 124, rx: 60, rz: 28 }, lagIsle: { x: -36, z: 122, r: 7.5 },
  bay: { x: 122, z: 64, rx: 26, rz: 36 }, contemp: { x0: 60, x1: 90, z0: 42, z1: 98, x: 75 },
  sm: { x: 64, z: -48, r: 22 }, se: { x: 100, z: -84, r: 23 }, ws: { x: 124, z: -28, r: 16 },
  tree: { x: -116, z: 50 }, btm: { x: -78, z: -32 }, tower: { x: -112, z: -84 }, river: { x: -52, z: 28 },
  sky: { z: -93, xw: -90, xe: 66 },
};

function rimR(a) { return 1 + 0.03 * Math.sin(2 * a + 0.6) + 0.022 * Math.sin(3 * a - 1.2) + 0.018 * Math.sin(5 * a + 2.1) + 0.012 * Math.sin(8 * a + 0.5) + 0.008 * Math.sin(13 * a + 4.0); }
function insideF(x, z) { const n = 2.4, q = Math.pow(Math.pow(Math.abs(x) / AX, n) + Math.pow(Math.abs(z) / (z > 0 ? BZF : BZB), n), 1 / n); return q / (rimR(Math.atan2(z, x)) + 0.025 * (fbm2(x * 0.05 + 40, z * 0.05 + 7, 3) - 0.5)); }
for (let z = Z0 + 2; z < Z1 - 2; z++) for (let x = X0 + 2; x < X1 - 2; x++) if (insideF(x + 0.5, z + 0.5) < 1) INS[mi(x, z)] = 1;

// chamfer distance transform: distance (in voxels) from every mask cell to the nearest non-mask cell
function distT(mask) {
  const D = new Float32Array(NC), INF = 1e6, a = 1, b = 1.4142;
  for (let i = 0; i < NC; i++) D[i] = mask[i] ? INF : 0;
  for (let z = 1; z < NZ - 1; z++) for (let x = 1; x < NX - 1; x++) { const i = x + z * NX; if (D[i] > 0) D[i] = Math.min(D[i], D[i - 1] + a, D[i - NX] + a, D[i - NX - 1] + b, D[i - NX + 1] + b); }
  for (let z = NZ - 2; z > 0; z--) for (let x = NX - 2; x > 0; x--) { const i = x + z * NX; if (D[i] > 0) D[i] = Math.min(D[i], D[i + 1] + a, D[i + NX] + a, D[i + NX + 1] + b, D[i + NX - 1] + b); }
  return D;
}
const ED = distT(INS);            // distance to the rim (inside)
const edAt = (x, z) => inMap(x, z) ? ED[mi(x, z)] : 0;
// point on the ray at angle a where the rim distance equals `inset`
function rimPt(a, inset) { const c = Math.cos(a), s = Math.sin(a); let r = 200; while (r > 5 && edAt(Math.round(c * r), Math.round(s * r)) < inset) r -= 0.5; return [c * r, s * r]; }

// ───────── zone painting helpers ─────────
function zset(x, z, zone, col, force) { if (!inMap(x, z)) return; const i = mi(x, z); if (!INS[i]) return; if (!force && (ZN[i] === Z_WATER)) return; ZN[i] = zone; GC[i] = col === undefined ? -1 : col; }
function zDisc(cx, cz, r, zone, col, force) { for (let z = Math.floor(cz - r); z <= Math.ceil(cz + r); z++) for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) { const d2 = (x - cx) ** 2 + (z - cz) ** 2; if (d2 <= r * r) zset(x, z, zone, typeof col === 'function' ? col(x, z, Math.sqrt(d2)) : col, force); } }
function zRect(x0, z0, x1, z1, zone, col, force) { for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) zset(x, z, zone, typeof col === 'function' ? col(x, z) : col, force); }
function zPath(pts, w, zone, col, bridge) {
  for (let k = 0; k < pts.length - 1; k++) {
    const [ax, az] = pts[k], [bx, bz] = pts[k + 1], Ln = Math.hypot(bx - ax, bz - az), n = Math.ceil(Ln * 2);
    for (let s = 0; s <= n; s++) {
      const px = ax + (bx - ax) * s / n, pz = az + (bz - az) * s / n, r = w / 2;
      for (let z = Math.floor(pz - r); z <= Math.ceil(pz + r); z++) for (let x = Math.floor(px - r); x <= Math.ceil(px + r); x++) {
        if ((x - px) ** 2 + (z - pz) ** 2 > r * r || !inMap(x, z)) continue; const i = mi(x, z); if (!INS[i]) continue;
        if (ZN[i] === Z_WATER) { if (bridge) BRG[i] = bridge; continue; }
        if (ZN[i] === Z_BLDG || ZN[i] === Z_STREET || ZN[i] === Z_PLAZA || ZN[i] === Z_RAIL) continue;
        ZN[i] = zone; GC[i] = col === undefined ? -1 : (typeof col === 'function' ? col(x, z) : col);
      }
    }
  }
}
function sdRoundRect(px, pz, hx, hz, r) { const qx = Math.abs(px) - (hx - r), qz = Math.abs(pz) - (hz - r); return Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - r; }
function distSeg(px, pz, ax, az, bx, bz) { const vx = bx - ax, vz = bz - az, t = clamp(((px - ax) * vx + (pz - az) * vz) / (vx * vx + vz * vz), 0, 1); return Math.hypot(px - ax - vx * t, pz - az - vz * t); }
function distPoly(px, pz, pts) { let m = 1e9; for (let k = 0; k < pts.length - 1; k++) m = Math.min(m, distSeg(px, pz, pts[k][0], pts[k][1], pts[k + 1][0], pts[k + 1][1])); return m; }

// ───────── water bodies ─────────
const CHANNEL = [[30, 125], [52, 120], [72, 112], [90, 106], [102, 97]];
const CREEK_RIVER = [[-76, 22], [-90, 9], [-112, 5], [-142, -1], [-186, -8]];
const CREEK_WS = [[138, -28], [158, -31], [186, -34]];
const CREEK_SAV = [[-136, 84], [-135, 98], [-131, 130]];
const FALLS = [];   // { cells:[[x,z,nx,nz]], big }
function waterAt(x, z, ed) {
  const L = LAY, ang = Math.atan2(z, x);
  // Seven Seas Lagoon
  {
    const a = Math.atan2(z - L.lagoon.z, x - L.lagoon.x), wob = 1 + 0.07 * Math.sin(3 * a + 1) + 0.05 * Math.sin(5 * a - 2) + 0.04 * Math.sin(8 * a);
    const q = Math.hypot((x - L.lagoon.x) / L.lagoon.rx, (z - L.lagoon.z) / L.lagoon.rz) / wob;
    const mouth = x > -84 && x < -40 && z > 112, berm = 7.5 + 8 * Math.exp(-(((x - 8) / 13) ** 2));
    const qi = Math.hypot(x - L.lagIsle.x, z - L.lagIsle.z) / (L.lagIsle.r * (1 + 0.18 * Math.sin(3 * Math.atan2(z - L.lagIsle.z, x - L.lagIsle.x) + 2)));
    if ((q < 1 || (mouth && z > 122 && x > -80 && x < -44)) && qi > 1) { if (mouth ? ed > 0 : ed >= berm) return 1; }
    if (x >= 32 && x <= 35 && z > 122 && q < 1.7) return 1;                    // small spillway notch (small fall)
  }
  // channel + Bay Lake
  if (distPoly(x, z, CHANNEL) < 4.2 && ed >= 6) return 2;
  {
    const a = Math.atan2(z - L.bay.z, x - L.bay.x), wob = 1 + 0.06 * Math.sin(3 * a + 2) + 0.05 * Math.sin(4 * a - 1);
    const q = Math.hypot((x - L.bay.x) / L.bay.rx, (z - L.bay.z) / L.bay.rz) / wob;
    const mouth = a > 0.3 && a < 1.2;
    const qi = Math.hypot(x - 126, z - 52) / 5.2;
    if ((q < 1 || (mouth && q < 1.9)) && qi > 1 && (mouth ? ed > 0 : ed >= 8)) return 2;
  }
  // castle moat
  { const sd = sdRoundRect(x - L.castle.x, z - (L.castle.z + 1), 36, 20, 7); if (sd > 3 && sd <= 11.5 && z > L.castle.z - 12 - (sd - 3)) return 3; }
  // Rivers of America loop
  {
    const a = Math.atan2(z - L.river.z, x - L.river.x);
    const qo = Math.hypot((x - L.river.x) / 26, (z - L.river.z) / 22) / (1 + 0.07 * Math.sin(3 * a + 1));
    const qin = Math.hypot((x - L.river.x) / 14, (z - L.river.z) / 11) / (1 + 0.1 * Math.sin(4 * a + 0.5));
    if (qo < 1 && qin > 1) return 4;
  }
  if (distPoly(x, z, CREEK_RIVER) < 2.3) return 5;
  // World Showcase lagoon + creek
  if (Math.hypot(x - L.ws.x, z - L.ws.z) < L.ws.r) return 6;
  if (distPoly(x, z, CREEK_WS) < 2.1) return 7;
  // savanna watering hole + creek
  if (Math.hypot((x + 136) / 8, (z - 82) / 6) < 1 + 0.15 * Math.sin(4 * Math.atan2(z - 82, x + 136))) return 8;
  if (distPoly(x, z, CREEK_SAV) < 2.1) return 9;
  return 0;
}
const WID = new Uint8Array(NC);   // water body id
for (let z = Z0 + 2; z < Z1 - 2; z++) for (let x = X0 + 2; x < X1 - 2; x++) { const i = mi(x, z); if (!INS[i]) continue; ZN[i] = Z_GRASS; const w = waterAt(x, z, ED[i]); if (w) { ZN[i] = Z_WATER; WID[i] = w; } }

// ───────── land zones (pads, plazas, paths) ─────────
const PAV = [0xe9d5b0, 0xe3cca4, 0xeedcbb], PAV2 = [0xd9bd92, 0xd3b488];
(function layoutZones() {
  const L = LAY;
  // savanna (front-left) + desert (Big Thunder)
  for (let z = Z0 + 2; z < Z1 - 2; z++) for (let x = X0 + 2; x < X1 - 2; x++) {
    const i = mi(x, z); if (ZN[i] !== Z_GRASS) continue;
    const n = (fbm2(x * 0.06, z * 0.06, 3) - 0.5) * 16;
    if (x < -84 + n && z > -2 + n * 0.6 && z < 112 + n * 0.3) ZN[i] = Z_SAV;
    if (Math.hypot((x - L.btm.x) / 29, (z - L.btm.z) / 26) < 1 + n * 0.012) ZN[i] = Z_DESERT;
  }
  // castle terrace
  for (let z = -50; z <= 8; z++) for (let x = -44; x <= 44; x++) if (sdRoundRect(x - L.castle.x, z - (L.castle.z + 1), 36, 20, 7) <= 3) zset(x, z, Z_BLDG, 0xcfc8b8);
  // castle gate bridge (stone)
  for (let z = 2; z <= 13; z++) for (let x = -3; x <= 3; x++) { const i = mi(x, z); if (ZN[i] === Z_WATER) BRG[i] = 2; }
  // hub: ring plaza with garden centre + flower ring
  zDisc(L.hub.x, L.hub.z, L.hub.r, Z_PLAZA, (x, z, d) => d < 3.2 ? 0x6fc24a : d < 4.4 ? ((Math.atan2(z - L.hub.z, x - L.hub.x) * 6 / TAU + 6 | 0) % 2 ? 0xff4d6d : 0xffd23f) : d < 5.4 ? 0xcdb089 : ((Math.round(d) % 3 === 0) ? 0xd8bf95 : PAV[(x * 7 + z * 3 & 0xff) % 3]));
  // Main Street
  zRect(L.ms.x0 - 2, L.ms.z0, L.ms.x1 + 2, L.ms.z1, Z_STREET, (x, z) => (Math.abs(x) >= 9) ? 0xd8c7a6 : (Math.abs(x) === 2) ? 0x7b4038 : [0xb85a4d, 0xb05246, 0xbf6257][(hash2(x, z) * 3) | 0]);
  zRect(-22, L.ms.z0, -11, L.ms.z1, Z_BLDG, 0xcbbfa8); zRect(11, L.ms.z0, 22, L.ms.z1, Z_BLDG, 0xcbbfa8);
  // Town Square
  zDisc(L.tsq.x, L.tsq.z, 11.5, Z_STREET, (x, z, d) => d < 3.6 ? 0x62bd47 : d < 4.6 ? 0xf2e6c8 : [0xb85a4d, 0xb05246, 0xbf6257][(hash2(x, z) * 3) | 0]);
  zRect(-12, 68, 12, 78, Z_STREET, (x, z) => { const d = Math.hypot(x, z - 73); return d < 3.6 ? 0x62bd47 : d < 4.6 ? 0xf2e6c8 : [0xb85a4d, 0xb05246, 0xbf6257][(hash2(x, z) * 3) | 0]; });
  // station pad + lagoon promenade / ferry dock
  zRect(-27, 78, 27, 87, Z_BLDG, 0xc9b79a);
  zRect(-34, 92, 34, 95, Z_PATH, (x, z) => PAV[(hash2(x, z) * 3) | 0]);
  zRect(-4, 79, 4, 95, Z_PATH, 0xe3cca4, true);
  for (let z = 96; z <= 102; z++) for (let x = -3; x <= 3; x++) { const i = mi(x, z); if (ZN[i] === Z_WATER) BRG[i] = 1; }   // MK ferry pier
  for (let z = 96; z <= 100; z++) for (const x of [-22, -21, 21, 22]) { const i = mi(x, z); if (ZN[i] === Z_WATER) BRG[i] = 1; }
  // Contemporary pad
  zRect(L.contemp.x0 - 3, L.contemp.z0 - 3, L.contemp.x1 + 3, L.contemp.z1 + 3, Z_BLDG, 0xd9d2c4);
  // Space Mountain pad + Tomorrowland plaza
  zDisc(L.sm.x, L.sm.z, L.sm.r + 4.5, Z_BLDG, 0xd5dae2);
  zDisc(58, -10, 9.5, Z_PLAZA, (x, z, d) => (Math.round(d) % 4 === 0) ? 0x9fb6cc : 0xd9dfe6);
  // Spaceship Earth plaza (radial pattern)
  zDisc(L.se.x, L.se.z, 29, Z_PLAZA, (x, z, d) => { const a = Math.atan2(z - L.se.z, x - L.se.x); return (Math.round(d) % 6 === 0) ? 0xb9a6c9 : ((Math.floor(a * 24 / TAU + 24) + Math.floor(d / 6)) % 2 ? 0xe8dfe9 : 0xdccfe0); });
  // World Showcase promenade ring
  for (let z = L.ws.z - 24; z <= L.ws.z + 24; z++) for (let x = L.ws.x - 24; x <= L.ws.x + 24; x++) { const d = Math.hypot(x - L.ws.x, z - L.ws.z); if (d >= L.ws.r && d < L.ws.r + 5) zset(x, z, Z_PLAZA, d < L.ws.r + 1 ? 0xbfa98a : PAV[(hash2(x, z) * 3) | 0]); }
  // Hollywood Tower forecourt
  zRect(L.tower.x - 17, L.tower.z - 11, L.tower.x + 17, L.tower.z + 12, Z_BLDG, 0xc7ab8f);
  zRect(L.tower.x - 6, L.tower.z + 13, L.tower.x + 6, L.tower.z + 20, Z_PLAZA, (x, z) => ((x + z) & 1) ? 0xd7b99a : 0xcaa98a);
  // Tree of Life root zone
  zDisc(L.tree.x, L.tree.z, 17, Z_BLDG, undefined);
  // Skyliner stations
  zRect(L.sky.xw - 7, L.sky.z - 6, L.sky.xw + 6, L.sky.z + 6, Z_BLDG, 0xd6d0c4); zRect(L.sky.xe - 6, L.sky.z - 6, L.sky.xe + 7, L.sky.z + 6, Z_BLDG, 0xd6d0c4);
  // Frontierland plaza + Tom Sawyer island keeps grass
  zRect(-70, -7, -49, 2, Z_PATH, (x, z) => PAV2[(hash2(x, z) * 2) | 0]);
  // paths
  const P = (pts, w = 4, br = 1) => zPath(pts, w, Z_PATH, (x, z) => PAV[(hash2(x, z) * 3) | 0], br);
  P([[0, 10], [0, 3]], 7, 2);
  P([[-10, 18], [-22, 14], [-36, 5], [-48, -4]], 4.5);                                   // hub → Frontierland (wooden bridge)
  P([[10, 18], [28, 16], [42, 9], [50, -1], [58, -10]], 4.5);                             // hub → Tomorrowland
  P([[58, -10], [61, -22]], 5); P([[66, -8], [84, -4], [96, -6], [104, -14]], 4);       // → Space Mountain, → World Showcase
  P([[124, -49], [116, -52], [106, -58]], 5);                                           // World Showcase → Spaceship Earth
  P([[11, 73], [30, 72], [46, 70], [58, 68]], 4);                                       // Town Square → Contemporary
  P([[-11, 73], [-34, 76], [-60, 76], [-86, 70], [-98, 62]], 4);                         // Town Square → Tree of Life
  P([[-100, 62], [-106, 70], [-118, 72], [-132, 64], [-136, 50], [-130, 36], [-116, 30], [-102, 36], [-97, 50], [-100, 62]], 3.5); // ring path round the tree
  P([[-60, -4], [-72, -3], [-90, -4], [-100, -4]], 3.5); P([[-100, -4], [-118, -22], [-121, -48], [-114, -64], [-112, -70]], 3.5);                  // Frontierland → Hollywood Tower
  P([[-26, -55], [-42, -46], [-50, -24], [-50, -6]], 3.5); P([[26, -55], [38, -52], [44, -40]], 3.5);   // behind the castle
  P([[-26, -55], [0, -58], [26, -55]], 4); P([[0, -58], [0, -44]], 5);
  P([[0, -58], [0, -86]], 3.5); P([[-83, -93], [-60, -86], [-30, -84], [0, -86], [30, -84], [59, -92]], 3);  // Skyliner walk
  P([[66, -86], [76, -80]], 4);
  P([[88, 60], [92, 62]], 4); P([[-98, 62], [-112, 84], [-126, 88]], 3);
  // fantasy garden plaza behind the castle
  zDisc(0, -58, 7.5, Z_PLAZA, (x, z, d) => d < 2.6 ? -2 : (Math.round(d) % 3 === 0 ? 0xd8bf95 : PAV[(hash2(x, z) * 3) | 0]));
})();

// ───────── transport paths (needed for zones + voxels) ─────────
const MONO_Y = 14;
const monoPts = (() => {
  const p = [[75, 104], [75, 96], [75, 80], [75, 60], [75, 44], [75, 36], [77, 26], [86, 16], [102, 11], [122, 9], [140, 3], [153, -8]];
  for (let a = -8; a >= -180; a -= 9) p.push(rimPt(a * Math.PI / 180, 7.5));
  for (let a = 171; a >= 74; a -= 9) p.push(rimPt(a * Math.PI / 180, 7));
  p.push([62, 134], [72, 123], [75, 113]);
  return p.map(q => [q[0], MONO_Y, q[1]]);
})();
const monoPath = new Path(monoPts, true);
const railPts = [[0, 90], [-24, 90], [-50, 88], [-74, 76], [-86, 58], [-88, 34], [-96, 14], [-110, -8], [-113, -30], [-109, -52], [-93, -68], [-66, -77], [-30, -79], [0, -78], [30, -79], [58, -79], [79, -72], [91, -58], [92, -38], [91, -14], [83, 6], [67, 20], [53, 36], [45, 56], [36, 76], [22, 89]].map(q => [q[0], G, q[1]]);
const railPath = new Path(railPts, true);
// rasterise a path: for every cell within hw of the curve call cb(x, z, u(0..1), signed lateral distance, arc distance)
function rasterPath(path, hw, cb, step = 0.35) {
  const best = new Map(), n = Math.ceil(path.len / step), p = new THREE.Vector3(), tg = new THREE.Vector3();
  for (let k = 0; k < n; k++) {
    const u = k / n; path.at(u, p); path.tan(u, tg); const tl = Math.hypot(tg.x, tg.z) || 1, nxv = -tg.z / tl, nzv = tg.x / tl, R = Math.ceil(hw + 1);
    for (let z = Math.floor(p.z - R); z <= Math.ceil(p.z + R); z++) for (let x = Math.floor(p.x - R); x <= Math.ceil(p.x + R); x++) {
      const dx = x + 0.5 - p.x, dz = z + 0.5 - p.z, d = Math.hypot(dx, dz); if (d > hw) continue; const key = x * 4096 + z, b = best.get(key);
      if (!b || d < b[0]) best.set(key, [d, x, z, u, dx * nxv + dz * nzv, u * path.len, p.y]);
    }
  }
  for (const b of best.values()) cb(b[1], b[2], b[3], b[4], b[5], b[6]);
}
rasterPath(railPath, 2.1, (x, z) => { if (!inMap(x, z)) return; const i = mi(x, z); if (!INS[i]) return; if (ZN[i] === Z_WATER) { BRG[i] = 3; return; } ZN[i] = Z_RAIL; });

// distance fields
const waterMask = new Uint8Array(NC); for (let i = 0; i < NC; i++) waterMask[i] = ZN[i] === Z_WATER ? 1 : 0;
const WD = distT(waterMask);                                             // inside water: distance to shore
const landMask = new Uint8Array(NC); for (let i = 0; i < NC; i++) landMask[i] = (INS[i] && ZN[i] !== Z_WATER) ? 1 : 0;
const LD = distT(landMask);                                              // on land: distance to water or rim
const LDW = (() => { const m = new Uint8Array(NC); for (let i = 0; i < NC; i++) m[i] = ZN[i] === Z_WATER ? 0 : 1; return distT(m); })();   // distance to water only
// natural shores get a sand ring
for (let i = 0; i < NC; i++) if (INS[i] && (ZN[i] === Z_GRASS || ZN[i] === Z_SAV) && LDW[i] <= 2.3) { const b = nearWaterId(i); if (b !== 3 && b !== 6) ZN[i] = Z_SAND; }
function nearWaterId(i) { for (const o of [1, -1, NX, -NX, 2, -2, 2 * NX, -2 * NX, NX + 1, NX - 1, -NX + 1, -NX - 1]) if (WID[i + o]) return WID[i + o]; return 0; }
const wildMask = new Uint8Array(NC); for (let i = 0; i < NC; i++) wildMask[i] = (ZN[i] === Z_GRASS || ZN[i] === Z_SAV || ZN[i] === Z_DESERT) ? 1 : 0;
const WILD = distT(wildMask);

// ───────── underside: stalactite field ─────────
const SPIKES = (() => { const r = mulberry32(77), a = []; let guard = 0; while (a.length < 110 && guard++ < 5000) { const x = (r() * 2 - 1) * AX, z = (r() * 2 - 1) * BZ, e = edAt(Math.round(x), Math.round(z)); if (e < 5) continue; const big = r() < 0.25; a.push([x, z, big ? 9 + r() * 7 : 4 + r() * 5, (big ? 26 + r() * 24 : 10 + r() * 20) * Math.min(1, 0.45 + e / 60)]); } return a; })();
function spikeDepth(x, z) { let m = 0; for (const s of SPIKES) { const dx = x - s[0], dz = z - s[1], d2 = dx * dx + dz * dz; if (d2 < s[2] * s[2]) { const v = s[3] * Math.pow(1 - Math.sqrt(d2) / s[2], 1.35); if (v > m) m = v; } } return m; }

// ───────── strata colours ─────────
const STRATA = [[3, [0x4a3323, 0x3d2a1c, 0x55392a], 0], [4, [0xe2c58e, 0xd9b97c, 0xebd09b], 1], [4, [0xdb8c44, 0xd17d38, 0xe59a50], 0], [1, [0x3f2c1f, 0x4a3526], 1],
[7, [0xf3e9cf, 0xeadcb9, 0xf8f0dc, 0xe3d4ae], 0], [3, [0xd4813f, 0xc97436, 0xdd8d48], 1], [2, [0xdcbc80, 0xd2b072], 1], [1, [0x43301f, 0x392819], 2],
[8, [0xefe3c4, 0xe6d7b2, 0xf5ecd4, 0xdccb9f], 0], [4, [0xc96f3a, 0xbd6331, 0xd67c44], 0], [2, [0x3c2a1e, 0x4b3728], 1], [5, [0xe9dcbb, 0xdfd0a8, 0xf0e5c9], 0]];
const STR_LUT = []; for (const s of STRATA) for (let k = 0; k < s[0]; k++) STR_LUT.push(s);
function strata(x, y, z) {
  const d = Math.floor(G - y + 2.6 * Math.sin(x * 0.043 + z * 0.031) + 1.8 * Math.sin(z * 0.07 - x * 0.02 + 1.3) + 2.5);
  if (d < STR_LUT.length) { const s = STR_LUT[Math.max(0, d)]; return [s[1][(hash3(x, y, z) * s[1].length) | 0], s[2]]; }
  const t = Math.pow(clamp((d - STR_LUT.length) / 120, 0, 1), 0.75), m = d % 14;
  if (m === 0 || m === 1) return [mixc(0xc56f3c, 0x6e4a36, t), 1];
  if (d % 19 === 7) return [mixc(0x4a3526, 0x2e231d, t), 1];
  if (m >= 8 && m <= 10) return [mixc(0xdcc596, 0x7a6857, t), 1];
  return [mixc(hash3(x, y, z) < 0.5 ? 0xeadfc0 : 0xe0d2ae, hash3(x, y, z) < 0.5 ? 0x8c7964 : 0x7f6d5b, t), 0];
}
const GRASS = [0x55b73f, 0x62c446, 0x4aa83a, 0x70cf4e], GRASS_D = [0x3f9c38, 0x47a63c], SAV = [0xcdbd5c, 0xd6c66b, 0xbcae52, 0xc4b85c], SAV_G = [0x9fb04c, 0xa9b854];
const SANDC = [0xf3e2b3, 0xead6a0, 0xf7e9c2], DESERT = [0xd98649, 0xcf7a3f, 0xe0935a, 0xd58a52], BALLAST = [0x9c9082, 0x8f8478, 0xa69b8d];
const WAT = (wd) => { const t = clamp((wd - 1) / 8, 0, 1); return mixc(0x8cefdc, mixc(0x2cc4cb, 0x1aa3c4, clamp((wd - 9) / 14, 0, 1)), Math.pow(t, 0.7)) | WATER | NOJIT; };
const WATFALL = 0x74dfe6 | WATER | NOJIT;

// ───────── fill the island ─────────
(function fillIsland() {
  for (let z = Z0 + 2; z < Z1 - 2; z++) for (let x = X0 + 2; x < X1 - 2; x++) {
    const i = mi(x, z); if (!INS[i]) continue;
    const e = ED[i], zone = ZN[i];
    // top height
    let top = G;
    if (zone === Z_WATER) top = -2;
    else if (zone === Z_SAND) top = LDW[i] <= 1.3 ? G - 1 : G;
    else if (zone === Z_GRASS || zone === Z_SAV) { const h = Math.max(0, fbm2(x * 0.033 + 5, z * 0.033 + 9, 3) - 0.44) / 0.56; top = G + Math.floor(Math.min(1, Math.max(0, WILD[i] - 2) / 7) * (zone === Z_SAV ? 2.2 : 4.2) * h + 0.35); }
    else if (zone === Z_DESERT) top = G + Math.floor(Math.min(1, Math.max(0, WILD[i] - 1) / 6) * 2.4 * fbm2(x * 0.06, z * 0.06, 2));
    HT[i] = zone === Z_WATER ? 1 : top;
    // underside depth
    const depth = 22 + 150 * (1 - Math.exp(-e / 46)) + (9 * (fbm2(x * 0.045 + 3, z * 0.045, 3) - 0.5) + 7 * (vnoise2(x * 0.16, z * 0.16) - 0.5)) * Math.min(1, e / 8) + spikeDepth(x, z) * Math.min(1, e / 7);
    const yb = Math.max(Y0 + 2, -Math.round(depth));
    const lip = zone === Z_WATER && e < 2.6;
    for (let y = yb; y < top; y++) {
      let col;
      if (y < G - 2 || zone === Z_WATER) {
        const s = strata(x, y, z);
        if (e < 7 && y < 0) { const ins = s[1] + (hash3(x, y, z) < 0.1 ? 1 : 0) + Math.round((fbm3(x * 0.085, y * 0.13, z * 0.085, 2) - 0.5) * 6.5) + (y < yb + 4 ? 1 : 0); if (e < 1 + ins) continue; }
        col = s[0];
        if (zone === Z_WATER && y >= -5) col = [0xe8d9a8, 0xdfcf9a][(hash3(x, y, z) * 2) | 0];
      } else if (y >= top - 1) {
        if (GC[i] >= 0) col = GC[i];
        else if (zone === Z_GRASS || zone === Z_LAWN || zone === Z_BLDG || zone === Z_PLAZA) { const n = fbm2(x * 0.07, z * 0.07, 3); col = n < 0.4 ? GRASS_D[(hash2(x, z) * 2) | 0] : GRASS[(hash2(x, z) * 4) | 0]; if (n > 0.62) col = mixc(col, 0x8fe060, 0.35); }
        else if (zone === Z_SAV) { const n = fbm2(x * 0.09 + 30, z * 0.09, 3); col = n > 0.6 ? SAV_G[(hash2(x, z) * 2) | 0] : SAV[(hash2(x, z) * 4) | 0]; }
        else if (zone === Z_SAND) col = SANDC[(hash2(x, z) * 3) | 0];
        else if (zone === Z_DESERT) col = DESERT[(hash2(x, z) * 4) | 0];
        else if (zone === Z_RAIL) col = BALLAST[(hash2(x, z) * 3) | 0];
        else col = PAV[(hash2(x, z) * 3) | 0];
      } else col = [0x5a3d28, 0x4d3321, 0x644630][(hash3(x, y, z) * 3) | 0];
      W.d[W.i(x, y, z)] = col | SOLID;
    }
    if (zone === Z_WATER) {
      const wc = WAT(WD[i]);
      for (let y = lip ? 0 : -2; y <= 0; y++) W.d[W.i(x, y, z)] = wc | SOLID;
      if (lip) W.d[W.i(x, -1, z)] = 0xd8cfae | SOLID, W.d[W.i(x, -2, z)] = 0xcfc4a0 | SOLID;
      if (BRG[i] === 1) { W.set(x, G - 1, z, [0x9a6b3f, 0x8c5f37, 0xa5764a]); if (hash2(x, z) < 0.08) W.box(x, -2, z, x, G - 2, z, 0x6e4a2c); }
      else if (BRG[i] === 2) { W.set(x, G - 1, z, [0xd6cebd, 0xcbc2b0]); W.set(x, G - 2, z, 0xbdb4a2); }
      else if (BRG[i] === 3) { W.set(x, G - 1, z, [0x7a5232, 0x6b472b]); if ((x + z) % 3 === 0) W.box(x, -2, z, x, G - 2, z, 0x5e3f26); }
      if (BRG[i]) HT[i] = G;
    }
  }
})();
const groundY = (x, z) => { x = Math.floor(x); z = Math.floor(z); return inMap(x, z) ? HT[mi(x, z)] : G; };

// ───────── waterfalls: sheets of falling water just outside the rim ─────────
(function buildFalls() {
  const seen = new Uint8Array(NC), groups = new Map();
  for (let z = Z0 + 3; z < Z1 - 3; z++) for (let x = X0 + 3; x < X1 - 3; x++) {
    const i = mi(x, z); if (ZN[i] !== Z_WATER) continue;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const j = mi(x + dx, z + dz); if (INS[j] || seen[j]) continue; seen[j] = 1;
      const id = WID[i], big = id === 1 && x < -30 || id === 2;
      const key = id * 10 + (id === 1 && x > 0 ? 1 : 0); if (!groups.has(key)) groups.set(key, { big, cells: [] });
      // outward normal from the rim-distance gradient
      let gx = edAt(x - 2, z) - edAt(x + 2, z), gz = edAt(x, z - 2) - edAt(x, z + 2); const gl = Math.hypot(gx, gz) || 1; gx /= gl; gz /= gl;
      const Lf = (big ? 96 : 52) + Math.floor(hash2(x + dx, z + dz) * 14);
      groups.get(key).cells.push([x + dx, z + dz, gx, gz, Lf]);
      const hc = hash2(x + dx + 31, z + dz - 17); for (let y = 0; y >= -Lf; y--) { const f = -y / Lf; if (f > 0.7 && (Math.sin(y * (0.3 + hc * 0.4) + hc * 40) * 0.5 + 0.5) < sstep(0.7, 1.0, f) * 1.2) continue; W.d[W.i(x + dx, y, z + dz)] = (y > -2 ? 0xb9f3ee : WATFALL) | WATER | NOJIT | SOLID; }
      // second, thinner outer layer lower down (water fans out as it falls)
      if (big) { const ox = Math.round(x + dx + gx), oz = Math.round(z + dz + gz); if (!INS[mi(ox, oz)]) if (hash2(ox * 3 + 1, oz * 7 + 2) < 0.38) for (let y = -8 - Math.floor(hc * 20); y >= -Lf + 10 + Math.floor(hc * 14); y--) if (!W.get(ox, y, oz)) W.d[W.i(ox, y, oz)] = 0xa9ecea | WATER | NOJIT | SOLID; }
    }
  }
  for (const g of groups.values()) if (g.cells.length) FALLS.push(g);
})();
