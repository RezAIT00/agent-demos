// ============================================================================
//  THE ISLAND: outline, river, streets, rock
// ============================================================================
const WORLD = new Sink(400000), GY0 = 3.5;     // street level, water is y = 0
const SX = 77, SZ = 46;                    // Shibuya scramble
const RX = 121, RZ = 109;
function rimK(a) { const back = Math.exp(-Math.pow(mod(a + Math.PI * .5 + .32 + Math.PI, TAU) - Math.PI, 2) / .10) * .13; return 1 + .036 * Math.sin(3 * a + 1.3) + .030 * Math.sin(5 * a + .5) + .018 * Math.sin(9 * a + 2) + .010 * Math.sin(17 * a) + back + Math.exp(-Math.pow(mod(a - .79 + Math.PI, TAU) - Math.PI, 2) / .10) * .125; }   // a = atan2(z/RZ, x/RX)
const rimAt = (a, k = 1) => { const r = rimK(a) * k; return [Math.cos(a) * RX * r, Math.sin(a) * RZ * r]; };
const inside = (x, z) => { const u = x / RX, v = z / RZ; return Math.hypot(u, v) / rimK(Math.atan2(v, u)); };   // <1 on the island
const rcx = z => 3 + 11 * Math.sin(z * .0265) + 27 * sstep(-58, -112, z), rw = z => 44 + 20 * sstep(30, 80, z) - 24 * sstep(84, 108, z) - 4 * sstep(-50, -110, z);
const rl = z => rcx(z) - rw(z) / 2, rr = z => rcx(z) + rw(z) / 2;
const TW = 544, TD = 512, TX = -136, TZ = -128, HGT = new Int16Array(TW * TD).fill(-999), TOP = new Uint16Array(TW * TD), KIND = new Uint8Array(TW * TD), BUSY = new Uint8Array(TW * TD);
const K = { VOID: 0, GROUND: 1, RIVER: 2, ROAD: 3, PAVE: 4, TERR: 5, MOAT: 6, GRASS: 7, STEP: 8 };
const ti = (x, z) => { const i = Math.floor((x - TX) * 2), j = Math.floor((z - TZ) * 2); return i < 0 || j < 0 || i >= TW || j >= TD ? -1 : i + TW * j; };
const hAt = (x, z) => { const i = ti(x, z); return i < 0 || HGT[i] < -900 ? -99 : HGT[i] / 2; }, kAt = (x, z) => { const i = ti(x, z); return i < 0 ? 0 : KIND[i]; };
function eachCell(x0, z0, x1, z1, f) { const a = Math.max(0, Math.floor((x0 - TX) * 2)), b = Math.min(TW - 1, Math.ceil((x1 - TX) * 2) - 1), c = Math.max(0, Math.floor((z0 - TZ) * 2)), d = Math.min(TD - 1, Math.ceil((z1 - TZ) * 2) - 1); for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) { const q = i + TW * j; if (KIND[q]) f(q, TX + (i + .5) / 2, TZ + (j + .5) / 2, i, j); } }
const busy = (x0, z0, x1, z1) => eachCell(x0, z0, x1, z1, q => { BUSY[q] = 1; });
const free = (x0, z0, x1, z1) => { let ok = true, n = 0; const w = Math.round((x1 - x0) * 2) * Math.round((z1 - z0) * 2); eachCell(x0, z0, x1, z1, q => { n++; if (BUSY[q] || (KIND[q] !== K.GROUND && KIND[q] !== K.GRASS)) ok = false; }); return ok && n >= w * .98; };

const grassC = [0x3f7d46, 0x478a4a, 0x376f42, 0x529650].map(h => M(h)), paveC = [0x9a8f94, 0xa39aa0, 0x928a94].map(h => M(h)), stoneC = [0x8b8794, 0x7e7a89, 0x97929c].map(h => M(h)), roadC = [0x4a4b5e, 0x4e4f63].map(h => M(h, { g: .12 })), warmPave = [0xb09a88, 0xa8907e, 0xbaa593].map(h => M(h)), wht = M(0xe9e6f0), yel = M(0xe8b43a), curb = M(0xbdb8c2);
function paintRoad(pts, w, o = {}) { // axis-aligned or free polylines
  for (let s = 0; s < pts.length - 1; s++) { const [ax, az] = pts[s], [bx, bz] = pts[s + 1], L = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L; eachCell(Math.min(ax, bx) - w, Math.min(az, bz) - w, Math.max(ax, bx) + w, Math.max(az, bz) + w, (q, x, z) => { if (KIND[q] === K.RIVER || KIND[q] === K.TERR || KIND[q] === K.MOAT || KIND[q] === K.STEP) return; const t = (x - ax) * ux + (z - az) * uz, d = (x - ax) * -uz + (z - az) * ux, ad = Math.abs(d); if (t < -(o.cap ?? 0) || t > L + (o.cap ?? 0)) return; if (ad <= w / 2) { KIND[q] = K.ROAD; HGT[q] = 6; BUSY[q] = 1; TOP[q] = ad > w / 2 - .5 ? wht : ad < .27 && !o.noCenter ? (mod(t, 4) < 2.2 ? wht : roadC[0]) : roadC[hash2(q, 3) > .8 ? 1 : 0]; } else if (ad <= w / 2 + 2 && KIND[q] !== K.ROAD) { KIND[q] = K.PAVE; HGT[q] = 7; BUSY[q] = 1; TOP[q] = ad < w / 2 + .5 ? curb : warmPave[Math.floor(hash2(Math.floor(x), Math.floor(z)) * 3)]; } }); } }
function zebra(x0, z0, x1, z1, alongX) { eachCell(x0, z0, x1, z1, (q, x, z) => { if (KIND[q] !== K.ROAD) return; TOP[q] = mod(alongX ? x - x0 : z - z0, 2) < 1 ? wht : roadC[0]; }); }

function buildLand() {
  for (let j = 0; j < TD; j++) for (let i = 0; i < TW; i++) { const x = TX + (i + .5) / 2, z = TZ + (j + .5) / 2, q = i + TW * j; const r = inside(x, z); if (r > 1) continue; const e = Math.abs(x - rcx(z)) - rw(z) / 2;
    if (e < 0) { KIND[q] = K.RIVER; HGT[q] = -4; TOP[q] = M(0x2a4a6a); BUSY[q] = 1; continue; }
    const n = hash2(Math.floor(x), Math.floor(z));
    if (e < 6) { KIND[q] = K.TERR; HGT[q] = 3; BUSY[q] = 1; TOP[q] = e < .5 ? M(0xcfc9d2) : (Math.floor(x) + Math.floor(z)) % 6 === 0 ? stoneC[1] : warmPave[Math.floor(n * 3)]; continue; }
    if (e < 8) { KIND[q] = K.STEP; HGT[q] = 3 + Math.min(4, 1 + Math.floor((e - 6) * 2)); BUSY[q] = 1; TOP[q] = stoneC[Math.floor((e - 6) * 2) % 2 ? 0 : 2]; continue; }
    const f = fbm(x * .06 + 3, z * .06); const gr = r > .955 || f > .56; KIND[q] = gr ? K.GRASS : K.GROUND; HGT[q] = 7 + (r > .955 ? Math.floor((vnoise(x * .2, z * .2)) * 1.7) : 0); TOP[q] = gr ? grassC[Math.floor(fbm(x * .4, z * .4) * 3.99)] : paveC[Math.floor(n * 3)]; }
  // streets
  paintRoad([[-108, -14], [-31, -14]], 9); paintRoad([[31, -14], [110, -14]], 9);
  const av = []; for (let z = -10; z <= 66; z += 4) av.push([rl(z) - 14.5, z]); paintRoad(av, 7, { cap: .4 });
  paintRoad([[SX, -14], [SX, 86]], 10); paintRoad([[57, SZ], [113, SZ]], 10); paintRoad([[-106, 27], [-32, 27]], 6);
  // Shibuya scramble box
  eachCell(SX - 13, SZ - 12, SX + 13, SZ + 12, (q, x, z) => { if (Math.abs(x - SX) + Math.abs(z - SZ) > 22.5) return; KIND[q] = K.ROAD; HGT[q] = 6; BUSY[q] = 1; TOP[q] = roadC[hash2(q, 9) > .8 ? 1 : 0]; });
  eachCell(SX - 13, SZ - 13, SX + 13, SZ + 13, (q, x, z) => { if (KIND[q] !== K.ROAD) return; const ax = Math.abs(x - SX), az = Math.abs(z - SZ), i = mod(x, 2) < 1, k = mod(z, 2) < 1; let on = null; if (az > 7.8 && az < 11.8 && ax < 11) on = i; if (ax > 8.8 && ax < 12.8 && az < 7.8) on = k; const d = (x - SX) * .64 + (z - SZ) * .77, e = (x - SX) * .77 - (z - SZ) * .64; if (ax < 8.8 && az < 7.8) { on = null; if (Math.abs(d) < 2.0) on = mod(e, 2) < 1; } if (on !== null) TOP[q] = on ? M(0xf4f2fa) : roadC[0]; });
  // palace moat and stone island
  eachCell(-92, 29, -36, 67, (q, x, z) => { if (KIND[q] === K.TERR || KIND[q] === K.STEP || KIND[q] === K.RIVER) return; const inn = x > -85 && x < -45 && z > 36.5 && z < 57, out = x > -91 && x < -38.5 && z > 31 && z < 65.5; if (inn) { KIND[q] = K.GRASS; HGT[q] = 7; BUSY[q] = 1; TOP[q] = grassC[Math.floor(fbm(x * .3, z * .3) * 3.99)]; } else if (out && inside(x, z) < .93) { KIND[q] = K.MOAT; HGT[q] = -4; BUSY[q] = 1; TOP[q] = M(0x2a4a6a); } });
}
const curbTopY = 3.5;
// heightfield mesher, half-unit cells
function meshLand() {
  const seen = new Uint8Array(TW * TD), P = new Float64Array(12), L = new Float64Array(12), ao = [3, 3, 3, 3], inf = 1 / 90;
  const h = (i, j) => i < 0 || j < 0 || i >= TW || j >= TD ? -999 : HGT[i + TW * j]; const side = [M(0x8d8894), M(0x9b95a0), M(0x7d7886)], soil = [M(0x7a5a42), M(0x8a684a), M(0x6d5140)];
  for (let j = 0; j < TD; j++) for (let i = 0; i < TW; i++) { const q = i + TW * j; if (!KIND[q]) continue; const H = HGT[q]; const wx = TX + i / 2, wz = TZ + j / 2;
    for (let y = Math.max(H - 1, -6); y < H; y++) occSet(wx + .25, y / 2 + .25, wz + .25, 60); if ((i & 1) && (j & 1)) for (let y = -8; y < Math.floor(H / 2); y++) occSet(wx, y + .5, wz, 255);
    if (!seen[q]) { const c = TOP[q]; let w = 1, d = 1; while (i + w < TW && !seen[q + w] && TOP[q + w] === c && HGT[q + w] === H && KIND[q + w]) w++; g: for (; j + d < TD; d++) for (let k = 0; k < w; k++) { const r = q + k + d * TW; if (seen[r] || TOP[r] !== c || HGT[r] !== H || !KIND[r]) break g; } for (let b = 0; b < d; b++) for (let k = 0; k < w; k++) seen[q + k + b * TW] = 1;
      const x0 = wx - inf, x1 = wx + w / 2 + inf, z0 = wz - inf, z1 = wz + d / 2 + inf, y = H / 2; P.set([x0, y, z0, x0, y, z1, x1, y, z1, x1, y, z0]); L.set([i, H, j, i, H, j + d, i + w, H, j + d, i + w, H, j]); WORLD.quad(P, 0, 1, 0, PAL[c], ao, L, 5); }
    for (let s = 0; s < 4; s++) { const di = [1, -1, 0, 0][s], dj = [0, 0, 1, -1][s], n = Math.max(h(i + di, j + dj), h(i + di, j + dj) < -900 ? 2 : -99); if (n >= H) continue; const y0 = Math.max(n, -5) / 2, y1 = H / 2, rim = h(i + di, j + dj) < -900, c = PAL[rim ? soil[Math.floor(hash2(i, j) * 3)] : KIND[q] === K.GRASS && H > 8 ? soil[0] : side[Math.floor(hash2(i >> 1, j >> 1) * 3)]]; const a = [3, 3, 3, 3];
      if (di) { const x = wx + (di > 0 ? .5 : 0); const z0 = wz - inf, z1 = wz + .5 + inf; if (di > 0) { P.set([x, y0, z1, x, y0, z0, x, y1, z0, x, y1, z1]); L.set([i + 1, y0 * 2, j + 1, i + 1, y0 * 2, j, i + 1, H, j, i + 1, H, j + 1]); } else { P.set([x, y0, z0, x, y0, z1, x, y1, z1, x, y1, z0]); L.set([i, y0 * 2, j, i, y0 * 2, j + 1, i, H, j + 1, i, H, j]); } }
      else { const z = wz + (dj > 0 ? .5 : 0); const x0 = wx - inf, x1 = wx + .5 + inf; if (dj > 0) { P.set([x0, y0, z, x1, y0, z, x1, y1, z, x0, y1, z]); L.set([i, y0 * 2, j + 1, i + 1, y0 * 2, j + 1, i + 1, H, j + 1, i, H, j + 1]); } else { P.set([x1, y0, z, x0, y0, z, x0, y1, z, x1, y1, z]); L.set([i + 1, y0 * 2, j, i, y0 * 2, j, i, H, j, i + 1, H, j]); } }
      WORLD.quad(P, di, 0, dj, c, a, L, 6); } }
}
// layered cliffs, mossy ledges, hanging spikes
function buildRock() {
  const W = 288, H = 108, D = 272, v = new Vox(W, H, D), ox = -144, oy = -106, oz = -136; const R = RNG(77);
  const strata = [[0x8a5a3c, 0x7c4d36], [0xb07a4e, 0xa06c46], [0x6b6474, 0x5d5768], [0xc49a6c, 0xb58a5e], [0x9a4f34, 0x8a442f], [0x57536a, 0x4b475e], [0xa58068, 0x94715b], [0x6a5f78, 0x5c5269]].map(a => a.map(h => M(h)));
  const moss = [M(0x4c8a48), M(0x3d7540), M(0x64a052)]; const spikes = []; for (let i = 0; i < 74; i++) { const a = R() * TAU, r = Math.sqrt(R()) * .86; spikes.push([Math.cos(a) * RX * r, Math.sin(a) * RZ * r, R.r(6, 14), R.r(14, 40) * (1.15 - r * .35)]); }
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) { const wx = ox + x + .5, wz = oz + z + .5; const r0 = inside(wx, wz); if (r0 > 1.05) continue; const river = Math.abs(wx - rcx(wz)) < rw(wz) / 2 + 1;
    let sp = 0; for (const s of spikes) { const d = Math.hypot(wx - s[0], wz - s[1]); if (d < s[2]) sp = Math.max(sp, Math.pow(1 - d / s[2], 1.15) * s[3]); } const e = Math.max(0, 1 - r0), n = fbm(wx * .05 + 20, wz * .05); const body = 15 + 10 * vnoise(wx * .09, wz * .09) + 44 * Math.pow(e, .62) * (.62 + .8 * n) + sp + (river ? 0 : 0);
    for (let y = 0; y < H; y++) { const wy = oy + y + .5; const top = river ? -2 : 1.2; if (wy > top) break; const dep = -wy; if (dep > body) continue;
      const wav = .030 * Math.sin(wy * .55 + 4 * vnoise(wx * .05, wz * .05)) + .035 * (vnoise(wx * .13 + wy * .1, wz * .13 - wy * .13) - .5) + .02 * (hash3(wx, Math.floor(wy / 3), wz) - .5); const lim = 1 + wav - Math.max(0, dep - 9) * .0052 - (river && Math.abs(wz) > 60 ? .035 : 0); if (r0 > lim) continue;
      const b = Math.floor((wy + 3.2 * fbm(wx * .035, wz * .035) * 2.6 + 60) / 4.4); let c = strata[mod(b * 5 + (b >> 2), strata.length)][hash3(wx, wy, wz) > .55 ? 1 : 0]; const mz = vnoise(wx * .16, wz * .16 + wy * .05); if (dep < 3 + mz * 9 && mz > .45 && hash3(wx, wy, wz) < .85) c = moss[Math.floor(hash3(wz, wy, wx) * 3)]; else if (hash3(Math.floor(wx / 3), Math.floor(wy / 2), Math.floor(wz / 3)) > .965 && dep < 34) c = moss[1]; v.set(x, y, z, c); } }
  meshVox(v, WORLD, { x: ox, y: oy, z: oz, s: 1, px: 0, pz: 0, world: false }); for (let y = H - 20; y < H; y++) for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) if (v.a[x + W * (z + D * y)]) { const X = ox + x, Y = oy + y, Z = oz + z; occSet(X + .5, Y + .5, Z + .5); }
  // roots, vines and little warm lamps round the rim
  const vine = [M(0x3f8a45), M(0x57a350), M(0x2f6e3c)], root = [M(0x8a6a4e), M(0x73563f)], fl = [M(0xf08ab0), M(0xffd35a)];
  for (let i = 0; i < 230; i++) { const a = R() * TAU, k = 1.0 + R.r(.004, .02), [x, z] = rimAt(a, k); if (Math.abs(x - rcx(z)) < rw(z) / 2 + 2) continue; const L = Math.floor(R.r(8, 44)), vx = new Vox(5, L, 5), rt = R.chance(.35); let px = 2, pz = 2; for (let y = L - 1; y >= 0; y--) { if (R.chance(.22)) px = clamp(px + R.i(-1, 1), 0, 4); if (R.chance(.22)) pz = clamp(pz + R.i(-1, 1), 0, 4); vx.set(px, y, pz, rt ? root[y & 1] : vine[R.i(0, 2)]); if (!rt && R.chance(.35)) vx.set(clamp(px + R.i(-1, 1), 0, 4), y, clamp(pz + R.i(-1, 1), 0, 4), R.chance(.10) ? fl[R.i(0, 1)] : vine[R.i(0, 2)]); } meshVox(vx, WORLD, { x, y: 3 - L * .5 - R.r(0, 3), z, s: .5 }); }
  const N = 58; for (let i = 0; i < N; i++) { const a = i / N * TAU + .03, [x, z] = rimAt(a, .985); if (Math.abs(x - rcx(z)) < rw(z) / 2 + 3) continue; const lv = new Vox(3, 9, 3); lv.box(1, 0, 1, 1, 5, 1, M(0x5a4a44)); lv.box(0, 6, 0, 2, 7, 2, M(0xffb45e, { e: 3.6, fx: FX.LANTERN, w: 0 })); lv.box(0, 8, 0, 2, 8, 2, M(0x4a3a38)); meshVox(lv, WORLD, { x, y: Math.max(hAt(x, z), 2.5), z, s: .5, world: true }); const [lx, lz] = rimAt(a, 1.015); lamp(lx, 5.2, lz, 0xffa04a, 10); lamp(...((q => [q[0], -3, q[1]])(rimAt(a, 1.05))), 0xff9440, 8); }
}
