// ---------------------------------------------------------------------------------------------
// THE TRAILER, SCENE BY SCENE: PRISMHOLD REALMS. Cuts fall on the beat of a 120 bpm grid (half a
// second; every cut also lands on a bar line). Each scene is a fixed starting state plus a camera
// path and a small script. The world is made of realms, so no scene chooses a Lens: the Lens of
// every pixel is the Lens of the realm it lies in, and sky, mood and music follow the camera's
// realm (worked out from the camera path itself, so renderAt(t) never depends on earlier frames).
// Locations come from the seed-1234 realm map (tools/plan_film*.js found them).
// ---------------------------------------------------------------------------------------------
function FILM_SCENES() {
  const ID = PH.ID, V = PH.V, HF = PH.hashF;
  const GEN = PH.makeGen(1234, 0), RM = GEN.realms;
  const LN = (x, z) => PH.LENS_IDS[RM.lensAt(x, z)];
  const norm = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
  const lerp3 = (a, b, u) => [filmLerp(a[0], b[0], u), filmLerp(a[1], b[1], u), filmLerp(a[2], b[2], u)];
  const gh = (x, z) => GEN.heightAt(Math.floor(x), Math.floor(z));
  const keys = (pk, lk, fk) => (tl) => ({ p: filmSpline(pk, tl), l: filmSpline(lk, tl), fov: fk ? filmSpline(fk, tl)[0] : 60 });
  const HEARTH = [-52, 73.5, 200];
  const spawnVillage = (sleeping) => {
    const v = G.world.gen.locate('structure', 'village', 0, 0), plan = v.plan;
    for (const rec of plan.ents) if (['village', 'villager', 'hearthguard', 'cat'].includes(rec.type)) G.spawnGenerated(JSON.parse(JSON.stringify(rec)));
    if (sleeping) for (const e of G.entities.list) if (e.type === 'villager' && e.bed) e.lieDown(e.bed);
    return plan;
  };
  // a route over the land: smooth through 2-D waypoints, riding `clear` blocks above the ground (and trees) ahead of it
  const makeRoute = (pts, clear, extra = 0, local = false) => {
    const spl = []; for (let i = 0; i < pts.length; i++) spl.push(pts[i]);
    const at2 = (u) => { const n = spl.length - 1, f = Math.max(0, Math.min(n, u * n)), i = Math.min(n - 1, Math.floor(f)), t = f - i, p0 = spl[Math.max(0, i - 1)], p1 = spl[i], p2 = spl[i + 1], p3 = spl[Math.min(n, i + 2)], t2 = t * t, t3 = t2 * t; return [0, 1].map(k => 0.5 * (2 * p1[k] + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3)); };
    const N = 600, xy = [], arc = [0]; for (let i = 0; i <= N; i++) { xy.push(at2(i / N)); if (i) arc.push(arc[i - 1] + Math.hypot(xy[i][0] - xy[i - 1][0], xy[i][1] - xy[i - 1][1])); }
    const len = arc[N], rr = local ? 4 : 14, hs = xy.map(([x, z]) => { let m = 0; for (let dx = -rr; dx <= rr; dx += rr / 2) for (let dz = -rr; dz <= rr; dz += rr / 2) m = Math.max(m, gh(x + dx, z + dz)); return m; });
    const win = Math.round((local ? 16 : 60) / (len / N)) + 1, ys = new Float32Array(N + 1);
    for (let i = 0; i <= N; i++) { let m = 0; for (let k = Math.max(0, i - win); k <= Math.min(N, i + win); k++) m = Math.max(m, hs[k]); ys[i] = m; }
    const sm = new Float32Array(N + 1); for (let i = 0; i <= N; i++) { let a = 0, c = 0; for (let k = Math.max(0, i - win); k <= Math.min(N, i + win); k++) { a += ys[k]; c++; } sm[i] = a / c + clear + extra; }
    const at = (s) => { s = Math.max(0, Math.min(len, s)); let lo = 0, hi = N; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (arc[m] <= s) lo = m; else hi = m; } const t = (s - arc[lo]) / Math.max(1e-6, arc[hi] - arc[lo]); return [xy[lo][0] + (xy[hi][0] - xy[lo][0]) * t, sm[lo] + (sm[hi] - sm[lo]) * t, xy[lo][1] + (xy[hi][1] - xy[lo][1]) * t]; };
    return { len, at, pts: xy };
  };
  // trapezoid speed profile: s(tl) for a flight of `dur` seconds over `len` blocks with `ramp` seconds of ease at each end
  const flightS = (len, dur, ramp) => (tl) => { const v = len / (dur - ramp); const t = Math.max(0, Math.min(dur, tl)); if (t < ramp) return 0.5 * v * t * t / ramp; if (t > dur - ramp) { const r = dur - t; return len - 0.5 * v * r * r / ramp; } return 0.5 * v * ramp + v * (t - ramp); };
  const routeCam = (route, dur, o = {}) => { const S = flightS(route.len, dur, o.ramp || 0.9); return (tl) => { const s = S(tl), p = route.at(s), q = route.at(s + (o.ahead || 70)), d = norm([q[0] - p[0], 0, q[2] - p[2]]); const sway = (o.sway || 0) * Math.sin(tl * 0.9); return { p: [p[0] - d[2] * sway, p[1], p[2] + d[0] * sway], l: [q[0], q[1] - (o.drop === undefined ? 20 : o.drop), q[2]], fov: o.fov || 64, roll: (o.roll || 0) * Math.sin(tl * 0.7) }; }; };
  const projectName = (c, W, H, x, y, z) => { const v = new THREE.Vector3(x, y, z).project(G.camera); if (v.z > 1 || v.z < -1 || Math.abs(v.x) > 1.1 || Math.abs(v.y) > 1.1) return null; return [(v.x * 0.5 + 0.5) * W, (1 - (v.y * 0.5 + 0.5)) * H]; };
  // realm names floating over the land, drawn in the game's own alphabet
  const nameOverlay = (alpha) => (c, W, H, tl, S) => {
    const cam = G.camera.position, u = H / 1080; let drawn = 0;
    const cells = RM.allCells().filter(k => Math.hypot(k.x - cam.x, k.z - cam.z) < 1500).sort((a, b) => Math.hypot(a.x - cam.x, a.z - cam.z) - Math.hypot(b.x - cam.x, b.z - cam.z));
    c.save(); const kept = [];
    for (const k of cells) {
      if (drawn >= 7) break; const info = RM.cellOfRealm(k); const d = Math.hypot(k.x - cam.x, k.z - cam.z); const q = projectName(c, W, H, k.x, gh(k.x, k.z) + 20, k.z); if (!q) continue;
      if (q[0] < W * 0.12 || q[0] > W * 0.88 || q[1] < H * 0.1 || q[1] > H * 0.9) continue;
      if (kept.some(o => Math.abs(o[0] - q[0]) < 380 * u && Math.abs(o[1] - q[1]) < 80 * u)) continue; kept.push(q);
      const a = alpha(tl) * (1 - filmSmooth(900, 1500, d)); if (a < 0.02) continue; c.globalAlpha = a; drawn++;
      FONTS.draw(c, info.name, q[0], q[1], 30 * u, { align: 'center', color: 'rgba(8,8,16,0.8)', weight: 8 * u });
      FONTS.draw(c, info.name, q[0], q[1], 30 * u, { align: 'center', color: PH.LENS_COLORS[info.lens], weight: 3.4 * u });
      FONTS.draw(c, PH.LENS_NAMES[info.lens].toUpperCase(), q[0], q[1] + 24 * u, 15 * u, { align: 'center', color: '#ffffff', weight: 2 * u });
    }
    c.restore();
  };
  const scenes = [];
  const add = (s) => { s.rd = s.rd || 9; scenes.push(s); return s; };

  // 1 ---- 0-8 s: dawn in the Classic Pixel home realm, in a plains village; the title assembles from blocks --------------------
  add({
    id: 'dawn_village', t0: 0, t1: 8, dim: 0, rd: 10, warm: 0,
    cam: keys(
      [[0, -50, 96, 276], [2.5, -52, 82, 246], [4, -52, 78.5, 238], [5.5, -52, 77, 232], [7, -52.5, 75.6, 226], [8, -52.5, 74.8, 222]],
      [[0, -52, 72, 206], [2.5, -52, 76, 204], [4, -52, 80, 200], [5.5, -52, 83, 198], [7, -56, 73.5, 214], [8, -58, 72.6, 212]], [[0, 62], [3, 58], [5.5, 56], [8, 58]]),
    pre: [[-52, 245], [-52, 200]], keepSpawn: () => false, clear: 1.2, musicAuto: { theme: 'trailer_a', intensity: 0.6 },
    env: (tl) => ({ day: 0.9985 + tl * 0.0045, wet: 0.15 }),
    setup: async () => { spawnVillage(true); },
    extra: (S, B, tl, a) => {
      if (tl < 1.4 || tl > 8) return;
      const T = FILM.title, bs = 0.9, cx = -52 - T.w * bs / 2, cy = 82.5, cz = 198;
      T.cells.forEach(([gx, gy, ch], i) => {
        const start = 1.5 + (gx / T.w) * 1.7, u = filmSmooth(0, 1, (tl - start) / 0.95), r = 1 - u;
        const ox = (HF(11, i, 0, 0) - 0.5) * 80, oy = (HF(12, i, 0, 0) - 0.2) * 55, oz = (HF(13, i, 0, 0) - 0.3) * 70;
        const x = cx + gx * bs + ox * r * r, y = cy + gy * bs + oy * r * r, z = cz + oz * r * r;
        const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(r * 5 * (HF(14, i, 0, 0) - 0.5), r * 7 * (HF(15, i, 0, 0) - 0.5), r * 4, 'YXZ')), new THREE.Vector3(bs, bs, bs));
        const hue = [1.0, 0.82 - gy * 0.05, 0.3 + gy * 0.04], hue2 = [1.0, 0.55, 0.15];
        B.boxes.push(m, [bs, bs, bs], hue, hue2, PAT.glow, BF.emissive | BF.noshadow, [1, 1, 1, 1], HF(16, i, 0, 0), null, 0, filmSmooth(7.0, 7.9, tl), 0);
      });
    },
    audio: [{ t: 0.2, name: 'wind_swell', lens: 'classic' }, ...Array.from({ length: 16 }, (_, i) => ({ t: 1.5 + i * 0.16, name: 'title_tick', lens: 'classic' })), { t: 3.2, name: 'riser', lens: 'classic' }, { t: 4.7, name: 'anvil_hit', gain: 0.5, lens: 'classic' }, { t: 5.5, name: 'villager_hello', gain: 0.5, lens: 'classic' }, { t: 7.4, name: 'riser', lens: 'classic' }],
    hit: 0.3,
  });

  // 2 ---- 8-22 s: one unbroken drone flight over five realms: Classic Pixel, Blueprint, Watercolor, Handheld, Neon -----------------
  const FJ = [-792, -40], FR = 110, FA0 = 20, FSWEEP = 150, FV0 = [-62, 240];
  const flightPts = (() => {
    const sx = FJ[0] + Math.cos(FA0 * Math.PI / 180) * FR, sz = FJ[1] + Math.sin(FA0 * Math.PI / 180) * FR, pts = [FV0];
    const segN = Math.max(2, Math.round(Math.hypot(sx - FV0[0], sz - FV0[1]) / 30)); for (let i = 1; i <= segN; i++) pts.push([FV0[0] + (sx - FV0[0]) * i / segN, FV0[1] + (sz - FV0[1]) * i / segN]);
    const arcN = Math.round(FSWEEP * Math.PI / 180 * FR / 30); for (let i = 1; i <= arcN; i++) { const a = (FA0 - FSWEEP * i / arcN) * Math.PI / 180; pts.push([FJ[0] + Math.cos(a) * FR, FJ[1] + Math.sin(a) * FR]); }
    return pts;
  })();
  const droneRoute = makeRoute(flightPts, 34);
  add({
    id: 'drone_flight', t0: 8, t1: 22, dim: 0, rd: 12, clear: 6, haze: 0.5,
    cam: routeCam(droneRoute, 14, { ahead: 80, drop: 18, fov: 66, sway: 3, roll: 0.02, ramp: 0.6 }),
    pre: droneRoute.pts.filter((_, i) => i % 40 === 0).map(p => [p[0], p[1]]).concat([[flightPts[flightPts.length - 1][0], flightPts[flightPts.length - 1][1]]]),
    musicAuto: { theme: 'trailer_b', intensity: 0.95 }, env: (tl) => ({ day: 0.3 + tl * 0.002 }),
    audio: [{ t: 0.2, name: 'wind_swell', lens: 'classic', gain: 0.8 }, { t: 5.6, name: 'wind_swell', lens: 'watercolor', gain: 0.6 }, { t: 10, name: 'wind_swell', lens: 'neon', gain: 0.6 }],
  });

  // 3 ---- 22-32 s: a high view where six realms lie at once like a patchwork; then the camera falls into one of them ----------------
  const AJ = [-1017.5, -620.5];
  add({
    id: 'patchwork_aerial', t0: 22, t1: 32, dim: 0, rd: 20, blendT: 1.5, haze: 0.35,
    cam: keys([[0, AJ[0] - 40, 205, AJ[1] - 195], [4, AJ[0] - 5, 185, AJ[1] - 155], [7, AJ[0] + 40, 150, AJ[1] - 115], [10, AJ[0] + 90, 115, AJ[1] - 80]],
      [[0, AJ[0], 60, AJ[1] + 60], [4, AJ[0], 60, AJ[1] + 80], [7, AJ[0] + 20, 62, AJ[1] + 100], [10, AJ[0] + 90, 70, AJ[1] + 60]], [[0, 66], [5, 70], [10, 74]]),
    pre: [[AJ[0] - 40, AJ[1] - 195], [AJ[0], AJ[1] - 100], [AJ[0], AJ[1] + 60], [AJ[0] + 200, AJ[1]], [AJ[0] - 250, AJ[1]], [AJ[0] + 90, AJ[1] - 80], [AJ[0] - 200, AJ[1] - 300], [AJ[0] + 200, AJ[1] - 300]],
    musicAuto: { theme: 'trailer_b', intensity: 1.0 }, env: (tl) => ({ day: 0.36 + tl * 0.004 }),
    overlay: nameOverlay((tl) => filmSmooth(0.8, 2.2, tl) * (1 - filmSmooth(5.5, 7.0, tl))),
    audio: [{ t: 0.2, name: 'wind_swell', lens: 'woodblock' }, { t: 6.4, name: 'riser', lens: 'woodblock' }, { t: 8.0, name: 'wind_swell', lens: 'woodblock', gain: 0.6 }],
  });

  // 4 ---- 32-44 s: life at a border: a walk along the line with the mosaic of blocks underfoot, rain over two realms, a sheep that changes style ----
  const BW = { x: 585.6, z: 38.2, nx: 0.6488, nz: 0.761 }; // Papercraft (behind the normal) | Woodblock: dry, flat and straight
  const BT = [-BW.nz, BW.nx];
  const BS = { x: BW.x + BT[0] * 30, z: BW.z + BT[1] * 30, nx: BW.nx, nz: BW.nz }; // the same border a little further along: Papercraft | Woodblock
  const BTS = BT;
  const borderRain = (tl) => ({ day: 0.34, rain: 0.9, storm: 0, wet: 1 });
  add({
    id: 'border_walk', t0: 32, t1: 38, dim: 0, rd: 9, scriptedPlayer: true, clear: 1.2,
    cam: (tl) => { const s = -26 + tl * 4.2, x = BW.x + BT[0] * s, z = BW.z + BT[1] * s, y = gh(x, z) + 2.15 + Math.abs(Math.sin(tl * 7.0)) * 0.05; const lx = x + BT[0] * 15 + BW.nx * 3.5, lz = z + BT[1] * 15 + BW.nz * 3.5; return { p: [x - BW.nx * 2.2, y + 1.4, z - BW.nz * 2.2], l: [lx, gh(lx, lz) + 1.0, lz], fov: 70, roll: 0.012 * Math.sin(tl * 3.5) }; },
    pre: [[BW.x - BT[0] * 30, BW.z - BT[1] * 30], [BW.x + BT[0] * 12, BW.z + BT[1] * 12], [BW.x + BT[0] * 30, BW.z + BT[1] * 30]],
    musicAuto: { theme: 'trailer_a', intensity: 0.8 }, env: borderRain,
    setup: async (S) => { const w = G.world; await w.waitReady(BW.x, BW.z, 8); },
    audio: Array.from({ length: 12 }, (_, i) => ({ t: 0.3 + i * 0.5, name: 'step', opts: { family: i % 3 ? 'grass' : 'sand', strength: 0.7 }, lens: i < 6 ? 'paper' : 'woodblock', gain: 0.6 })).concat([{ t: 0.1, name: 'wind_swell', lens: 'paper', gain: 0.5 }]),
  });
  add({
    id: 'border_creature', t0: 38, t1: 44, dim: 0, rd: 9, scriptedPlayer: true, warm: 0,
    cam: (tl, S) => { const e = S.sheep, a = G.tickAlpha || 0; const x = e ? e.px + (e.x - e.px) * a : BS.x, y = e ? e.py + (e.y - e.py) * a : 70, z = e ? e.pz + (e.z - e.pz) * a : BS.z; return { p: [x + BTS[0] * 9 - BS.nx * 1.5, y + 2.0 + Math.sin(tl * 0.7) * 0.15, z + BTS[1] * 9 - BS.nz * 1.5], l: [x, y + 0.9, z], fov: 56 }; },
    pre: [[BS.x, BS.z]], env: borderRain, musicAuto: null, ambience: [{ t0: 0, t1: 2.0, lens: 'paper' }, { t0: 2.0, t1: 6, lens: 'woodblock' }], crossings: [{ t: 2.0, bar: 4.0, to: 'woodblock' }],
    music: [{ t: 0, t1: 4, theme: 'trailer_a', lens: 'paper', intensity: 0.85 }, { t: 4, t1: 6, theme: 'trailer_a', lens: 'woodblock', intensity: 0.9 }],
    setup: async (S) => {
      const w = G.world; await w.waitReady(BS.x, BS.z, 8);
      FS.flatten(w, Math.round(BS.x), Math.round(BS.z), 26, gh(BS.x, BS.z) + 1); FS.done(w); await w.waitReady(BS.x, BS.z, 8);
      const x0 = BS.x - BS.nx * 10, z0 = BS.z - BS.nz * 10;
      S.sheep = G.entities.spawn('sheep', x0, gh(x0, z0) + 1, z0, { persistent: true }); S.sheep.noAI = true; S.sheep.yaw = S.sheep.pyaw = Math.atan2(BS.nx, BS.nz);
    },
    tick: (S, k) => { const e = S.sheep; if (!e) return; e.x += BS.nx * 0.19; e.z += BS.nz * 0.19; e.vx = BS.nx * 2.5; e.vz = BS.nz * 2.5; e.yaw = e.pyaw = Math.atan2(BS.nx, BS.nz); },
    audio: [{ t: 0.4, name: 'mob_idle', opts: { species: 'sheep' }, lens: 'paper', gain: 0.6 }, { t: 2.0, name: 'lens_switch', lens: 'woodblock', gain: 0.5, clean: true }, { t: 3.2, name: 'mob_idle', opts: { species: 'sheep' }, lens: 'woodblock', gain: 0.6 }, ...Array.from({ length: 10 }, (_, i) => ({ t: 0.2 + i * 0.55, name: 'step', opts: { family: 'grass', strength: 0.6 }, lens: i < 4 ? 'paper' : 'woodblock', gain: 0.4 }))],
  });

  // 5 ---- 44-56 s: underground. A cart ride that dips out of the Papercraft realm into the Neon Deep, then a canyon cut in Blueprint ----
  const MX = 280, MZ = -100, M0 = 30, MN = 27; // tunnel start x, z, rail height, steps down
  const buildDescent = () => {
    const w = G.world, S = FS, Z = MZ;
    // a 5-wide, 5-high rock-cut corridor along +x that flattens, drops one block per block, then runs on at the bottom
    const carve = (x, y) => S.fill(w, x, y, Z - 2, x, y + 4, Z + 2, 0);
    for (let x = MX - 6; x < MX + 10; x++) carve(x, M0);
    for (let i = 0; i < MN; i++) { carve(MX + 10 + i, M0 - 1 - i); carve(MX + 11 + i, M0 - 1 - i); }
    const by = M0 - MN, bx = MX + 10 + MN;
    for (let x = bx; x < bx + 18; x++) carve(x, by);
    // a cavern at the bottom with walls, ores and crystals
    for (let x = bx + 14; x <= bx + 52; x++) for (let z = Z - 20; z <= Z + 20; z++) for (let y = by; y <= by + 14; y++) { const a = (x - (bx + 33)) / 19, b = (z - Z) / 18, c = (y - by) / 12; if (a * a + b * b + c * c <= 1) S.bulk(w, x, y, z, 0); }
    // rails
    for (let x = MX - 6; x < MX + 10; x++) S.bulk(w, x, M0, Z, (x - MX) % 4 === 0 ? (ID.powered_rail | ((1 | 16) << 10)) : (ID.rail | (1 << 10)));
    for (let i = 0; i < MN; i++) S.bulk(w, MX + 10 + i, M0 - 1 - i, Z, ID.rail | (7 << 10));
    for (let x = bx; x < bx + 40; x++) S.bulk(w, x, by, Z, ID.rail | (1 << 10));
    // beams and lanterns
    for (let x = MX - 5; x < MX + 10; x += 4) { for (const z of [Z - 2, Z + 2]) S.fill(w, x, M0, z, x, M0 + 3, z, ID.oak_log); S.fill(w, x, M0 + 4, Z - 2, x, M0 + 4, Z + 2, ID.oak_planks); S.bulk(w, x, M0 + 3, Z, V('lantern', 8)); }
    for (let i = 3; i < MN; i += 6) { S.bulk(w, MX + 10 + i, M0 + 3 - 1 - i, Z + 2, V('lantern')); S.bulk(w, MX + 10 + i, M0 + 3 - 1 - i, Z - 2, V('lantern')); }
    for (let x = bx + 3; x < bx + 30; x += 6) S.bulk(w, x, by + 3, Z, V('lantern', 8));
    const ores = ['gold_ore', 'sapphire_ore', 'ruby_ore', 'amber_ore', 'quartz_ore', 'sparkdust_ore', 'silver_ore'];
    for (let x = bx - 2; x <= bx + 56; x++) for (let z = Z - 22; z <= Z + 22; z++) for (let y = by - 1; y <= by + 16; y++) {
      if (w.id(x, y, z) !== ID.stone) continue;
      let air = false; for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) if (w.id(x + dx, y + dy, z + dz) === 0) { air = true; break; }
      if (!air) continue; const hh = HF(77, x, y, z);
      if (hh < 0.08) S.bulk(w, x, y, z, ID[ores[Math.floor(HF(78, x, y, z) * ores.length)]]); else if (hh < 0.11 && y > by + 6) S.bulk(w, x, y, z, ID.amber_block);
    }
    for (let k = 0; k < 30; k++) { const x = bx + 20 + Math.floor(HF(80, k, 0, 0) * 32), z = Z - 12 + Math.floor(HF(81, k, 0, 0) * 24); if (w.id(x, by, z) === 0 && w.id(x, by - 1, z) === ID.stone && z !== Z) S.bulk(w, x, by, z, HF(82, k, 0, 0) < 0.5 ? ID.quartz_cluster : ID.geode_cluster); }
    FS.done(w);
  };
  const cartCam = (tl, S) => {
    const c = S.cart; if (!c) return { p: [MX, M0 + 1.2, MZ], l: [MX + 10, M0 + 1, MZ] };
    const a = G.tickAlpha || 0, x = c.px + (c.x - c.px) * a, y = c.py + (c.y - c.py) * a + 1.12, z = c.pz + (c.z - c.pz) * a;
    // the rail's own height ahead of the cart, so the view tilts down into the slope smoothly
    const trackY = (xx) => xx < MX + 10 ? M0 : xx < MX + 10 + MN ? M0 - (xx - (MX + 10)) : M0 - MN;
    const sw = Math.sin(tl * 7.1) * 0.012 + Math.sin(tl * 13.3) * 0.006, ax = x + 13;
    return { p: [x, y + sw, z + Math.sin(tl * 5.3) * 0.015], l: [ax, trackY(ax) + 1.25 + sw * 2, z], fov: 82 + Math.min(10, tl * 2), roll: sw * 0.5 };
  };
  add({
    id: 'mine_descent', t0: 44, t1: 50, dim: 0, rd: 7, scriptedPlayer: true,
    pre: [[MX + 4, MZ], [MX + 40, MZ], [MX + 70, MZ]], cam: cartCam, ambience: [{ t0: 0, t1: 2.6, lens: 'paper' }, { t0: 2.6, t1: 6, lens: 'neon' }],
    music: [{ t: 0, t1: 2.5, theme: 'trailer_b', lens: 'paper', intensity: 0.95 }, { t: 2.5, t1: 6, theme: 'trailer_b', lens: 'neon', intensity: 1.05 }],
    env: () => ({ day: 0.3 }),
    setup: async (S) => { const w = G.world; await w.waitReady(MX + 4, MZ, 7); await w.waitReady(MX + 40, MZ, 7); await w.waitReady(MX + 70, MZ, 7); buildDescent(); await w.waitReady(MX + 40, MZ, 7); S.cart = G.entities.spawn('minecart', MX - 2.5, M0 + 0.06, MZ + 0.5, { speed: 9.5, persistent: true }); S.cart.heading = Math.PI / 2; S.cart.sdir = 1; },
    tick: (S, k) => { if (S.cart && k > 0) { S.cart.speed = Math.max(S.cart.speed, 9); S.cart.sdir = 1; } },
    audio: [...Array.from({ length: 16 }, (_, i) => ({ t: 0.1 + i * 0.16, name: 'cart', opts: { speed: 9 }, gain: 0.7, lens: 'paper' })), ...Array.from({ length: 20 }, (_, i) => ({ t: 2.6 + i * 0.16, name: 'cart', opts: { speed: 11 }, gain: 0.7, lens: 'neon' })), { t: 1.9, name: 'riser', lens: 'paper' }, { t: 3.9, name: 'furnace', gain: 0.8, lens: 'neon' }],
  });
  // a canyon valley in a Blueprint realm
  // a survey cut: a canyon sliced through the alpine ridge of a Blueprint realm (nothing that deep exists there naturally), a V in section like a drawn cross-cut
  const CX0 = -380, CX1 = -210, CFL = 84, canZ = (x) => 340 + 8 * Math.sin((x + 380) / 26) + 4 * Math.sin((x + 380) / 11);
  const buildCanyon = () => {
    const w = G.world;
    for (let x = CX0 - 8; x <= CX1 + 8; x++) {
      const zc = Math.round(canZ(x)), top = Math.max(gh(x, zc), 110) + 2;
      for (let y = CFL; y <= top; y++) { const hw = 4.2 + (y - CFL) * 0.26 + HF(61, x, y >> 2, 0) * 0.6; for (let dz = -Math.ceil(hw); dz <= Math.ceil(hw); dz++) if (Math.abs(dz) <= hw) FS.bulk(w, x, y, zc + dz, 0); }
      FS.bulk(w, x, CFL - 1, zc, ID.stone); for (let dz = -3; dz <= 3; dz++) if (HF(62, x, dz, 0) < 0.25) FS.bulk(w, x, CFL - 1, zc + dz, ID.gravel);
    }
    FS.done(w);
  };
  const canyonCam = (tl) => { const S = flightS(CX1 - CX0, 6, 0.5), x = CX0 + S(tl), sway = 1.6 * Math.sin(tl * 1.1), y = CFL + 6.5 + 1.4 * Math.sin(tl * 0.8), ax = x + 34; return { p: [x, y, canZ(x) + sway], l: [ax, CFL + 11 + 3 * Math.sin(tl * 0.6), canZ(ax)], fov: 74, roll: 0.035 * Math.sin(tl * 0.9) }; };
  add({
    id: 'blueprint_canyon', t0: 50, t1: 56, dim: 0, rd: 10,
    cam: canyonCam, pre: [[-370, 340], [-330, 342], [-290, 340], [-250, 344], [-215, 340]], musicAuto: { theme: 'trailer_b', intensity: 1.0 }, env: () => ({ day: 0.4 }),
    setup: async () => { const w = G.world; for (const x of [-370, -330, -290, -250, -215]) await w.waitReady(x, 340, 9); buildCanyon(); await w.waitReady(-370, 340, 9); await w.waitReady(-215, 340, 9); },
    audio: [{ t: 0.3, name: 'ui_click', lens: 'blueprint' }, { t: 1.6, name: 'wind_swell', lens: 'blueprint', gain: 0.8 }, { t: 3.4, name: 'ui_click', lens: 'blueprint' }, { t: 4.4, name: 'rune', gain: 0.5, lens: 'blueprint' }],
  });

  // 6 ---- 56-68 s: guardians at the borders: the Bramble Matriarch charges out of the Papercraft jungle into the Woodblock realm; the Geode Colossus on a Classic | Woodblock line ----
  const bossAtBorder = (id, t0, b, boss, o) => add({
    id, t0, t1: t0 + 6, dim: 0, rd: 8, scriptedPlayer: true, warm: o.warm || 30, hit: 0.7, pre: [[b.x, b.z]], env: o.env || (() => ({ day: 0.33 })),
    cam: o.cam, music: o.music, ambience: o.ambience, crossings: o.crossings,
    setup: async (S) => {
      const w = G.world; await w.waitReady(b.x, b.z, 8);
      S.gy = gh(b.x, b.z) + 1; FS.flatten(w, Math.round(b.x), Math.round(b.z), 46, S.gy); FS.done(w); await w.waitReady(b.x, b.z, 8);
      const px = b.x - b.nx * o.bossOff, pz = b.z - b.nz * o.bossOff;
      S.a = { x: b.x, y: S.gy, z: b.z, r: 90, spires: [] };
      S.boss = G.bosses.summon(boss, px, S.gy + 0.2, pz, { arena: S.a }); G.bosses.endIntro(); S.b = b;
      S.boss.yaw = S.boss.pyaw = Math.atan2(b.nx, b.nz);
      if (o.setup) o.setup(S);
    },
    tick: (S, k, tl) => {
      const p = G.player, b = S.b; p.x = p.px = b.x + b.nx * o.playerOff; p.z = p.pz = b.z + b.nz * o.playerOff; p.y = p.py = S.gy; p.yaw = Math.atan2(-b.nx, -b.nz) + Math.PI;
      if (o.tick) o.tick(S, k, tl);
    },
    extra: (S, B, tl, a) => { G.drawAvatar(B.boxes, a, tl); },
    audio: o.audio,
  });
  const BM = { x: 492.1, z: 106.9, nx: 0.9758, nz: 0.2187 }; // Papercraft | Woodblock
  bossAtBorder('boss_matriarch', 56, BM, 'bramble_matriarch', {
    bossOff: 11, playerOff: 15, warm: 4, ambience: [{ t0: 0, t1: 2.7, lens: 'paper' }, { t0: 2.7, t1: 6, lens: 'woodblock' }], crossings: [{ t: 2.7, bar: 4.0, to: 'woodblock' }],
    cam: (tl, S) => { const b = BM, t = [-b.nz, b.nx], e = S.boss, a = G.tickAlpha || 0; const x = e ? e.px + (e.x - e.px) * a : b.x, z = e ? e.pz + (e.z - e.pz) * a : b.z; const gy = S.gy || 70; const cx = b.x + t[0] * 29, cz = b.z + t[1] * 29; return { p: [cx, gy + 7.5, cz], l: [filmLerp(b.x, x, 0.6), gy + 4.0, filmLerp(b.z, z, 0.6)], fov: 54 }; },
    music: [{ t: 0, t1: 4.0, theme: 'trailer_c', lens: 'paper', intensity: 1.1 }, { t: 4.0, t1: 6, theme: 'trailer_c', lens: 'woodblock', intensity: 1.15 }],
    tick: (S, k, tl) => { if (k === 2 && S.boss && !S.boss.dead) { S.boss.bs.move = charge; S.boss.bs.t = 0; S.boss.bs.cool = 400; } },
    audio: [{ t: 0.2, name: 'boss_roar', lens: 'paper' }, { t: 1.2, name: 'charge', lens: 'paper' }, { t: 2.7, name: 'lens_switch', gain: 0.45, lens: 'woodblock', clean: true }, { t: 3.5, name: 'boss_slam', lens: 'woodblock' }, { t: 4.4, name: 'crack', lens: 'woodblock' }],
  });
  const BC = { x: 466, z: 208.2, nx: 0.9726, nz: -0.2324 }; // Classic Pixel | Woodblock
  bossAtBorder('boss_colossus', 62, BC, 'geode_colossus', {
    bossOff: 5, playerOff: 16, warm: 6, ambience: [{ t0: 0, t1: 2.5, lens: 'classic' }, { t0: 2.5, t1: 6, lens: 'woodblock' }], crossings: [{ t: 2.5, bar: 4.0, to: 'woodblock' }],
    cam: (tl, S) => { const b = BC, t = [-b.nz, b.nx], gy = S.gy || 70; const ang = tl * 0.28; const r = 30; const cx = b.x + t[0] * r * Math.cos(ang) + b.nx * r * Math.sin(ang) * 0.6, cz = b.z + t[1] * r * Math.cos(ang) + b.nz * r * Math.sin(ang) * 0.6; return { p: [cx, gy + 7.5, cz], l: [b.x, gy + 4.8, b.z], fov: 60 }; },
    music: [{ t: 0, t1: 4.0, theme: 'trailer_c', lens: 'classic', intensity: 1.15 }, { t: 4.0, t1: 6, theme: 'trailer_c', lens: 'woodblock', intensity: 1.2 }],
    tick: (S, k, tl) => { if (k === 6 && S.boss && !S.boss.dead) { S.boss.bs.move = shockwave; S.boss.bs.t = 0; S.boss.bs.cool = 400; } if (k === 90 && S.boss && !S.boss.dead) { S.boss.bs.move = shockwave; S.boss.bs.t = 0; S.boss.bs.cool = 400; } },
    audio: [{ t: 0.3, name: 'boss_roar', lens: 'classic' }, { t: 1.6, name: 'boss_slam', lens: 'classic' }, { t: 2.1, name: 'crystal_hit', lens: 'classic' }, { t: 4.4, name: 'boss_slam', lens: 'woodblock' }, { t: 4.9, name: 'crystal_hit', lens: 'woodblock' }],
  });

  // 7 ---- 68-80 s: the Pale Reach: six Lantern Spires in six Lenses; the Pale Sovereign flies through them, changing style at every border ----
  const PA = (i) => i / 6 * Math.PI * 2 + 0.26;
  add({
    id: 'pale_spires', t0: 68, t1: 74, dim: 2, rd: 7, scriptedPlayer: true, hit: 0.7, warm: 10,
    pre: [[0, 0], [0, 30], [40, 20], [-40, -20]],
    cam: (tl, S) => { const top = S.top || 64, a = 0.5 + tl * 0.3, r = 15; return { p: [Math.cos(a) * r, top + 16 - tl * 0.4, Math.sin(a) * r], l: [Math.cos(a + 1.1 + tl * 0.18) * 50, top + 22, Math.sin(a + 1.1 + tl * 0.18) * 50], fov: 76 }; },
    env: () => ({ day: 0.5, dark: 0 }), musicAuto: null, ambience: [{ t0: 0, t1: 6, lens: 'photoreal' }],
    music: [{ t: 0, t1: 6, theme: 'trailer_c', lens: 'photoreal', intensity: 1.1 }],
    setup: async (S) => {
      const m = G.bosses.markers.find(q => q.type === 'pale_sovereign'); S.a = m.arena; await G.world.waitReady(0, 0, 7); S.top = (G.world.gen.paleShape(0, 0) || [64])[0]; S.spires = S.a.spires; S.lit = 0;
      G.player.x = G.player.px = 0; G.player.z = G.player.pz = 30; G.player.y = G.player.py = S.top + 1;
    },
    tick: (S, k, tl) => { const times = [0.5, 1.4, 2.3, 3.2, 4.1, 5.0]; while (S.lit < 6 && tl >= times[S.lit]) { const [x, y, z] = S.spires[S.lit]; G.world.set(x, y, z, ID.spire_core | (1 << 10)); G.state.spires[x + ',' + z] = true; G.fx.sparkle(x + 0.5, y + 1, z + 0.5, [1, 0.95, 0.6], 40); G.sound('spire_light', { x, y, z }); S.lit++; } },
    audio: [0.5, 1.4, 2.3, 3.2, 4.1, 5.0].map((t, i) => ({ t, name: 'spire_light', lens: PH.LENS_IDS[RM.lensAt(Math.cos(PA(i)) * 50, Math.sin(PA(i)) * 50)] })).concat([{ t: 0.2, name: 'riser', lens: 'photoreal' }]),
  });
  add({
    id: 'pale_sovereign', t0: 74, t1: 80, dim: 2, rd: 7, scriptedPlayer: true, hit: 0.7, warm: 10,
    pre: [[0, 0], [50, 0], [0, 50], [-50, 0], [0, -50]],
    cam: (tl, S) => { const top = S.top || 64, b = S.boss, a = G.tickAlpha || 0; const lx = b ? b.px + (b.x - b.px) * a : 0, ly = b ? b.py + (b.y - b.py) * a : top + 22, lz = b ? b.pz + (b.z - b.pz) * a : 0; const ang = Math.atan2(lz, lx) + 1.75; return { p: [lx + Math.cos(ang) * 19, ly + 3.5, lz + Math.sin(ang) * 19], l: [lx, ly + 0.4, lz], fov: 60 }; },
    env: () => ({ day: 0.5, dark: 0 }), ambience: [{ t0: 0, t1: 1.4, lens: 'neon' }, { t0: 1.4, t1: 3.2, lens: 'anime' }, { t0: 3.2, t1: 4.9, lens: 'watercolor' }, { t0: 4.9, t1: 6, lens: 'woodblock' }], crossings: [{ t: 1.4, bar: 2.0, to: 'anime' }, { t: 3.2, bar: 4.0, to: 'watercolor' }],
    music: [{ t: 0, t1: 2.0, theme: 'trailer_c', lens: 'neon', intensity: 1.2 }, { t: 2.0, t1: 4.0, theme: 'trailer_c', lens: 'anime', intensity: 1.25 }, { t: 4.0, t1: 6, theme: 'trailer_c', lens: 'watercolor', intensity: 1.3 }],
    setup: async (S) => {
      const m = G.bosses.markers.find(q => q.type === 'pale_sovereign'); S.a = m.arena; await G.world.waitReady(0, 0, 7); S.top = (G.world.gen.paleShape(0, 0) || [64])[0];
      for (const [x, y, z] of S.a.spires) { G.world.set(x, y, z, ID.spire_core | (1 << 10)); G.state.spires[x + ',' + z] = true; }
      S.boss = G.bosses.summon('pale_sovereign', 50, S.top + 24, 0, { arena: S.a }); G.bosses.endIntro(); S.boss.noAI = true; S.boss.noPhysics = true;
      G.player.x = G.player.px = 0; G.player.z = G.player.pz = 30; G.player.y = G.player.py = S.top + 1;
    },
    // the Sovereign sweeps a ring through the spires, one wedge after another
    tick: (S, k, tl) => { const b = S.boss; if (!b || b.dead) return; const t = (k + 0) / 20, ang = 0.26 - 0.2 + t * 0.62, r = 52 + Math.sin(t * 1.3) * 6; b.px = b.x; b.py = b.y; b.pz = b.z; b.x = Math.cos(ang) * r; b.z = Math.sin(ang) * r; b.y = S.top + 25 + Math.sin(t * 1.7) * 3; b.yaw = b.pyaw = -ang + Math.PI / 2 + Math.PI; b.anim.speed = 3; },
    extra: (S, B, tl, a) => { },
    audio: [{ t: 0.2, name: 'boss_roar', lens: 'neon' }, { t: 1.4, name: 'lens_switch', gain: 0.5, lens: 'anime', clean: true }, { t: 3.2, name: 'lens_switch', gain: 0.5, lens: 'watercolor', clean: true }, { t: 4.9, name: 'lens_switch', gain: 0.5, lens: 'woodblock', clean: true }, { t: 5.4, name: 'cut_hit', gain: 0.5, clean: true }],
  });

  // 8 ---- 80-90 s: a long pull-back at dusk over the realms to the horizon, then the end title -----------------------------------
  add({
    id: 'dusk_pullback', t0: 80, t1: 86, dim: 0, rd: 20, blendT: 1.5, clear: 2,
    cam: keys([[0, -58, 90, 262], [3, 70, 128, 322], [6, 150, 168, 384]], [[0, -330, 66, 100], [3, -420, 52, 70], [6, -520, 46, 40]], [[0, 62], [6, 68]]),
    pre: [[-58, 262], [70, 322], [150, 384], [-200, 150], [-400, 60], [-300, 330]],
    musicAuto: { theme: 'trailer_a', intensity: 0.9 }, env: (tl) => ({ day: 0.455 + tl * 0.005 }),
    overlay: nameOverlay((tl) => filmSmooth(1.2, 2.6, tl)),
    audio: [{ t: 0.2, name: 'wind_swell', lens: 'classic' }, { t: 3.4, name: 'milestone', lens: 'classic', gain: 0.6 }],
  });
  add({
    id: 'end_title', t0: 86, t1: 90, dim: 0, rd: 20, hit: 0.5, clear: 2,
    cam: keys([[0, 150, 168, 384], [4, 168, 184, 400]], [[0, -520, 46, 40], [4, -540, 44, 30]], [[0, 68], [4, 70]]),
    pre: [[150, 384]], musicAuto: { theme: 'trailer_a', intensity: 0.8 }, env: (tl) => ({ day: 0.485 + tl * 0.004 }),
    overlay: (c, W, H, tl) => {
      const a = filmSmooth(0.3, 1.2, tl), b = filmSmooth(1.4, 2.2, tl), d = filmSmooth(2.2, 3.0, tl), u = H / 1080;
      c.save(); c.globalAlpha = a; c.shadowColor = 'rgba(0,0,0,0.55)'; c.shadowBlur = 24 * u;
      FONTS.draw(c, 'PRISMHOLD', W / 2, H * 0.42, 150 * u, { align: 'center', color: '#fff0bf', weight: 15 * u });
      c.globalAlpha = b; FONTS.draw(c, 'REALMS', W / 2, H * 0.55, 70 * u, { align: 'center', color: '#d6c4ff', weight: 7 * u });
      c.globalAlpha = d * 0.9; FONTS.draw(c, 'TWELVE LENSES. ONE WORLD. ALL OF IT MADE BY CODE.', W / 2, H * 0.66, 26 * u, { align: 'center', color: '#bfa8ff', weight: 3.2 * u });
      c.restore();
      const fade = 1 - filmSmooth(3.3, 4.0, tl); if (fade < 1) { c.fillStyle = 'rgba(8,6,16,' + (1 - fade) + ')'; c.fillRect(0, 0, W, H); }
    },
    audio: [{ t: 0.4, name: 'bell', lens: 'classic', gain: 0.6 }, { t: 1.5, name: 'levelup', lens: 'classic', gain: 0.6 }, { t: 2.4, name: 'credits_start', lens: 'classic', gain: 0.8 }],
  });
  scenes.forEach((s, i) => { s.i = i; });
  return scenes;
}
