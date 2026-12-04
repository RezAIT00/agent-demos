// ===================================================================================
// 13 MAIN — scene assembly, deterministic film renderer (window.renderFrame), interactive mode
// ===================================================================================
const QS = new URLSearchParams(location.search);
const FILM_MODE = QS.get('render') === '1';
const APP = { ready: false, debug: false, help: true, camMode: 'orbit', keys: {}, frameIndex: 0 };
function status(msg) { const el = document.getElementById('status'); if (el) el.textContent = msg; }
const WORLD_BONE = boneId('world'); // identity bone for world-space dynamic geometry

// ---------------- terrain textures & clipmap-style grids ----------------
function makeTerrainTextures(T) {
  const N = TERR.nearN, FN = TERR.farN;
  return {
    hNear: makeTex(N, N, FMT.r32f, { filter: gl.NEAREST, data: T.near }), hFar: makeTex(FN, FN, FMT.r32f, { filter: gl.NEAREST, data: T.far }),
    nNear: makeTex(N, N, FMT.rgba8, { data: T.nearNrm, mips: true, aniso: true }), nFar: makeTex(FN, FN, FMT.rgba8, { data: T.farNrm, mips: true }),
    nearXf: [T.nx0, T.nz0, 1 / (T.nd * (N - 1)), N], farXf: [T.fx0, T.fz0, 1 / (T.fd * (FN - 1)), FN],
  };
}
function gridMesh(n) {
  const pos = new Float32Array((n + 1) * (n + 1) * 3); let k = 0;
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { pos[k++] = i; pos[k++] = 0; pos[k++] = j; }
  const idx = new Uint32Array(n * n * 6); k = 0;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + 1, c = a + n + 1, d = c + 1; idx[k++] = a; idx[k++] = c; idx[k++] = b; idx[k++] = b; idx[k++] = c; idx[k++] = d; }
  return makeVAO({ aPos: { data: pos, size: 3 } }, idx);
}
function makeTerrainLevels() {
  return [{ n: 512, step: 0.3 }, { n: 320, step: 1.6 }, { n: 256, step: 14 }, { n: 200, step: 130, far: true }].map((L, i) => ({ ...L, far: i >= 2, mesh: gridMesh(L.n), grid: [0, 0, L.step, 0], hole: [0, 0, 0, 0] }));
}
function updateTerrainLevels(levels, center) {
  let inner = null;
  for (const L of levels) {
    const snap = L.step * 2, half = L.n * L.step / 2;
    const x0 = Math.floor((center[0] - half) / snap) * snap, z0 = Math.floor((center[2] - half) / snap) * snap;
    L.grid = [x0, z0, L.step, 0];
    L.hole = inner ? [inner[0] + L.step * 0.5, inner[1] + L.step * 0.5, inner[2] - L.step * 0.5, inner[3] - L.step * 0.5] : [0, 0, 0, 0];
    inner = [x0, z0, x0 + L.n * L.step, z0 + L.n * L.step];
  }
}
// ---------------- rocks (instanced) ----------------
function instancedRockMesh(geo, cap) {
  return makeVAO({ aPos: { data: geo.pos, size: 3 }, aNrm: { data: geo.nrm, size: 3 },
    aIPos: { data: new Float32Array(cap * 4), size: 4, divisor: 1, dynamic: true }, aIRot: { data: new Float32Array(cap * 4), size: 4, divisor: 1, dynamic: true }, aIScl: { data: new Float32Array(cap * 4), size: 4, divisor: 1, dynamic: true } }, geo.idx);
}
function fillInstances(mesh, list) {
  const n = list.length, P = new Float32Array(n * 4), R = new Float32Array(n * 4), S = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { const r = list[i]; P.set([r.p[0], r.p[1], r.p[2], r.seed], i * 4); R.set(r.q, i * 4); S.set([r.s[0], r.s[1], r.s[2], r.dust], i * 4); }
  updateBuf(mesh.bufs.aIPos, P, n * 4); updateBuf(mesh.bufs.aIRot, R, n * 4); updateBuf(mesh.bufs.aIScl, S, n * 4);
}
function buildRocks(T, pre, dir) {
  const rng = new RNG(8080);
  // occupancy grids: footprint craters and the mech's walking corridor stay clear
  const cell = 2, gx0 = -320, gz0 = -250, GN = 340; const ffGrid = new Uint8Array(GN * GN), pathGrid = new Uint8Array(GN * GN);
  const mark = (grid, x, z, r) => { const i0 = Math.floor((x - r - gx0) / cell), i1 = Math.floor((x + r - gx0) / cell), j0 = Math.floor((z - r - gz0) / cell), j1 = Math.floor((z + r - gz0) / cell);
    for (let j = Math.max(0, j0); j <= Math.min(GN - 1, j1); j++) for (let i = Math.max(0, i0); i <= Math.min(GN - 1, i1); i++) { const cx = gx0 + (i + 0.5) * cell, cz = gz0 + (j + 0.5) * cell; if ((cx - x) ** 2 + (cz - z) ** 2 < r * r) grid[j * GN + i] = 1; } };
  for (const f of pre.footfalls) mark(ffGrid, f.pos[0] + Math.cos(f.yaw) * 1.5, f.pos[2] + Math.sin(f.yaw) * 1.5, 9.5);
  for (let W = 5; W < W_END; W += 0.25) { const r = pre.rootAt(W); mark(pathGrid, r[0], r[2], 14); }
  const at = (grid, x, z) => { const i = Math.floor((x - gx0) / cell), j = Math.floor((z - gz0) / cell); if (i < 0 || j < 0 || i >= GN || j >= GN) return 0; return grid[j * GN + i]; };
  const camPts = [dir.camB.pos, dir.camE.pos];
  const ok = (x, z, s) => { if (dockMask(x, z, 0) < 10 + s) return false; if (at(ffGrid, x, z)) return false; if (s > 0.8 && at(pathGrid, x, z)) return false; for (const c of camPts) if ((c[0] - x) ** 2 + (c[2] - z) ** 2 < (3 + s * 2) ** 2) return false; return true; };
  const quatR = (tilt) => { const yaw = rng.range(0, TAU); return Q.mul(Q.axis([0, 1, 0], yaw), Q.mul(Q.axis([1, 0, 0], rng.range(-tilt, tilt)), Q.axis([0, 0, 1], rng.range(-tilt, tilt)))); };
  const sets = [[], [], [], []];
  // boulders: clustered, more on slopes and ridges
  for (let k = 0; k < 60000 && sets[0].length + sets[1].length < 5200; k++) {
    const x = rng.range(-300, 280), z = rng.range(-230, 350);
    const cl = smoothstep(0.05, 0.55, fbm2(x / 45 + 3, z / 45 - 1, 2) + 0.2); const n = T.normal(x, z, 0, 1.5); const slope = 1 - n[1];
    if (rng.f() > cl * 0.6 + slope * 3) continue;
    const s = 0.35 + 2.6 * Math.pow(rng.f(), 3.2); if (!ok(x, z, s)) continue;
    sets[rng.f() < 0.5 ? 0 : 1].push({ p: [x, T.baseHeight(x, z) - s * 0.28, z], q: quatR(0.5), s: [s * rng.range(0.8, 1.3), s * rng.range(0.6, 1.0), s * rng.range(0.8, 1.3)], seed: rng.f() * 100, dust: rng.range(0.3, 1) });
  }
  // pebbles and gravel: dense along the walking corridor and around the cameras
  const centres = []; for (let W = 6; W < 16; W += 0.5) centres.push(pre.rootAt(W)); for (let W = 28; W < W_END; W += 0.5) centres.push(pre.rootAt(W)); centres.push(dir.camB.pos, dir.camE.pos);
  for (let k = 0; k < 120000 && sets[2].length < 42000; k++) {
    const c = centres[rng.int(0, centres.length - 1)]; const a = rng.range(0, TAU), r = Math.pow(rng.f(), 0.7) * 60;
    const x = c[0] + Math.cos(a) * r, z = c[2] + Math.sin(a) * r; const s = 0.05 + 0.3 * Math.pow(rng.f(), 2.2);
    if (dockMask(x, z, 0) < 4 || at(ffGrid, x, z)) continue;
    sets[2].push({ p: [x, T.baseHeight(x, z) - s * 0.2, z], q: quatR(1.2), s: [s, s * rng.range(0.5, 0.9), s * rng.range(0.7, 1.2)], seed: rng.f() * 100, dust: rng.range(0, 1) });
  }
  const geos = [rockGeometry(11, 2, 0.6), rockGeometry(23, 2, 0.35), rockGeometry(37, 1, 0.8)];
  const out = [];
  for (let i = 0; i < 3; i++) { const m = instancedRockMesh(geos[i], sets[i].length); fillInstances(m, sets[i]); out.push({ mesh: m, count: sets[i].length, castShadow: true }); }
  return out;
}
// ---------------- cables (dynamic tube mesh) ----------------
const CABLE_SIDES = 7;
function buildCableMesh(cableDefs) {
  let nv = 0, ni = 0; for (const cd of cableDefs) { nv += cd.n * CABLE_SIDES; ni += (cd.n - 1) * CABLE_SIDES * 6; }
  const pos = new Float32Array(nv * 3), nrm = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), ma = new Float32Array(nv * 4), mb = new Float32Array(nv * 4), bone = new Float32Array(nv), idx = new Uint32Array(ni);
  let v = 0, k = 0;
  for (const cd of cableDefs) { const base = v;
    for (let i = 0; i < cd.n; i++) for (let s = 0; s < CABLE_SIDES; s++) { uv.set([s / CABLE_SIDES, i * 0.7], v * 2); ma.set([0.03, 0.03, 0.03, MT.RUBBER], v * 4); mb.set([0.7, 0, 0, 3], v * 4); bone[v] = WORLD_BONE; v++; }
    for (let i = 0; i < cd.n - 1; i++) for (let s = 0; s < CABLE_SIDES; s++) { const a = base + i * CABLE_SIDES + s, b = base + i * CABLE_SIDES + (s + 1) % CABLE_SIDES, c = a + CABLE_SIDES, d = b + CABLE_SIDES; idx.set([a, b, c, b, d, c], k); k += 6; }
  }
  const mesh = makeVAO({ aPos: { data: pos, size: 3, dynamic: true }, aNrm: { data: nrm, size: 3, dynamic: true }, aUV: { data: uv, size: 2 }, aMatA: { data: ma, size: 4 }, aMatB: { data: mb, size: 4 }, aBone: { data: bone, size: 1 } }, idx);
  mesh.posArr = pos; mesh.nrmArr = nrm; mesh.nv = nv; return mesh;
}
function updateCableMesh(mesh, sim, a) {
  const P = mesh.posArr, N = mesh.nrmArr; let v = 0;
  for (let ci = 0; ci < sim.cables.length; ci++) {
    const c = sim.cables[ci], cd = c.cd, prev = sim.prevCables[ci]; const pts = c.pts.map((p, i) => V.lerp(prev[i] || p, p, a));
    let nPrev = null;
    for (let i = 0; i < cd.n; i++) {
      const tg = V.norm(V.sub(pts[Math.min(i + 1, cd.n - 1)], pts[Math.max(i - 1, 0)]));
      let nn = nPrev ? V.sub(nPrev, V.mul(tg, V.dot(nPrev, tg))) : V.cross(tg, Math.abs(tg[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]);
      nn = V.norm(nn); nPrev = nn; const bb = V.cross(tg, nn);
      for (let s = 0; s < CABLE_SIDES; s++) { const ang = s / CABLE_SIDES * TAU; const d = V.add(V.mul(nn, Math.cos(ang)), V.mul(bb, Math.sin(ang))); const r = c.vis ? cd.r : 0;
        const p = V.madd(pts[i], d, r); P[v * 3] = p[0]; P[v * 3 + 1] = p[1]; P[v * 3 + 2] = p[2]; N[v * 3] = d[0]; N[v * 3 + 1] = d[1]; N[v * 3 + 2] = d[2]; v++; }
    }
  }
  updateBuf(mesh.bufs.aPos, P, v * 3); updateBuf(mesh.bufs.aNrm, N, v * 3);
}
// ---------------- debris (dynamic instances) ----------------
function updateDebrisInstances(D, sim, a) {
  const list = [];
  for (const d of sim.debris) { if (!d.alive) continue; list.push({ p: V.lerp(d.pp, d.p, a), q: Q.slerp(d.pq, d.q, a), s: d.s, seed: d.seed * 13 + 5, dust: 0.6 }); }
  if (list.length) fillInstances(D.mesh, list); D.count = list.length;
}
// ---------------- lights ----------------
const LIGHT_DEF = {
  flood: { col: [1.0, 0.9, 0.74], I: 16000, range: 420, outer: 16, inner: 7 },
  hflood: { col: [0.9, 0.95, 1.0], I: 12000, range: 320, outer: 10, inner: 4 },
  run: { col: [1.0, 0.035, 0.015], I: 70, range: 16 },
  vent: { col: [1.0, 0.36, 0.08], I: 90, range: 14 },
  sodium: { col: [1.0, 0.6, 0.27], I: 420, range: 52 },
  ext: { col: [1.0, 0.72, 0.42], I: 9000, range: 170, outer: 38, inner: 18 },
};
function packLights(pose, sim, camPos, W) {
  const E = sim.emit; const L = [];
  const add = (p, def, k, dir, pri) => { if (k <= 0.002) return; L.push({ p, range: def.range, col: V.mul(def.col, def.I * k), dir, cosO: def.outer ? Math.cos(deg(def.outer)) : -2, cosI: def.inner ? Math.cos(deg(def.inner)) : 1, pri }); };
  for (const l of APP.mech.lights) {
    const B = pose[l.bone]; const p = T.apply(B, l.p); const dist = V.dist(p, camPos);
    if (APP.renderer.dbg.nofl && (l.type === 'flood' || l.type === 'hflood')) continue;
    if (APP.inCockpit && (l.type === 'run' || l.type === 'vent') && dist < 12) continue; // exterior lamps: no point shadows, keep them out of the cabin
    if (l.type === 'flood') add(p, LIGHT_DEF.flood, E.flood * (APP.floodK || 1), V.norm(T.applyDir(B, l.dir)), 1000);
    else if (l.type === 'hflood') add(p, LIGHT_DEF.hflood, E.flood * (APP.floodK || 1), V.norm(T.applyDir(B, l.dir)), 900);
    else if (l.type === 'run') add(p, LIGHT_DEF.run, E.run, null, 300 - dist);
    else if (l.type === 'vent') add(p, LIGHT_DEF.vent, E.vent, null, 400 - dist);
  }
  if (APP.inCockpit) { // cabin practicals: cool overhead fill, instrument bounce, red warning strobe
    const H = pose[BONES.idx.head]; const warn = sim.instr.warn && W - sim.instr.warnT < 1.2 && Math.sin(W * 18) > 0 ? 1 : 0;
    L.push({ p: T.apply(H, [1.9, 3.25, 0]), range: 6, col: V.mul([0.5, 0.72, 1.0], 9 * E.cabin + 2), dir: null, cosO: -2, cosI: 1, pri: 2000 });
    L.push({ p: T.apply(H, [2.4, 1.9, 0]), range: 3.5, col: V.mul([0.35, 0.95, 0.85], 3.5 * E.instr), dir: null, cosO: -2, cosI: 1, pri: 1999 });
    if (warn) L.push({ p: T.apply(H, [1.8, 3.2, 0.6]), range: 5, col: [14, 0.8, 0.3], dir: null, cosO: -2, cosI: 1, pri: 1998 });
  }
  const inDockView = V.dist(camPos, [-14, 20, 0]) < 260;
  for (const l of APP.dock.lights) {
    const dist = V.dist(l.p, camPos);
    if (l.type === 'sodium' && inDockView) add(l.p, LIGHT_DEF.sodium, 1, null, 200 - dist * 0.5);
    else if (l.type === 'ext') add(l.p, LIGHT_DEF.ext, 1, l.dir, 260 - dist * 0.3);
  }
  // transient flashes: clamps, slams, welding arcs
  for (let i = sim.events.length - 1; i >= 0; i--) { const e = sim.events[i]; const age = W - e.t; if (age > 0.4) { if (age > 3) break; continue; } if (age < 0) continue;
    if (e.type === 'clamp' || e.type === 'slam') L.push({ p: V.add(e.pos, [0, 0.5, 0]), range: 30, col: V.mul([1.0, 0.62, 0.32], 420 * (e.size || 1) * Math.exp(-age * 16)), dir: null, cosO: -2, cosI: 1, pri: 950 }); }
  if (W < 3.45) for (let i = 0; i < APP.dock.welders.length; i++) { if (Math.sin(W * 3.1 + i * 1.7) <= -0.2) continue; const fl = 0.55 + 0.45 * Math.abs(Math.sin(W * 97.0 + i * 13.0) * Math.sin(W * 41.0 + i)); L.push({ p: sim.welderTip(i, W), range: 18, col: V.mul([0.65, 0.8, 1.0], 220 * fl), dir: null, cosO: -2, cosI: 1, pri: 800 }); }
  L.sort((a, b) => b.pri - a.pri);
  const n = Math.min(40, L.length); const l0 = new Float32Array(160), l1 = new Float32Array(160), l2 = new Float32Array(160);
  for (let i = 0; i < n; i++) { const l = L[i]; l0.set([l.p[0], l.p[1], l.p[2], l.range], i * 4); l1.set([l.col[0], l.col[1], l.col[2], l.cosO], i * 4); l2.set([...(l.dir || [0, -1, 0]), l.cosI], i * 4); }
  return { l0, l1, l2, n };
}
function emitGroups(sim, W) {
  const E = sim.emit; const g = new Float32Array(48); const set = (i, I, c = [1, 1, 1]) => g.set([c[0], c[1], c[2], I], i * 4);
  const warn = sim.instr.warn && W - sim.instr.warnT < 1.2 && Math.sin(W * 18) > 0 ? 1 : 0.15;
  set(0, 26 * E.visor); set(1, 60 * E.run); set(2, 90 * E.flood); set(3, 40); set(4, 9 * E.instr); set(5, 22 * E.vent);
  set(6, 1.0 * E.instr); set(7, 5 * E.cabin); set(8, 14 * warn * E.instr); set(9, 45); set(10, W < 3.45 ? 70 * (0.5 + 0.5 * Math.abs(Math.sin(W * 83))) : 0); set(11, 40);
  return g;
}
// ---------------- cameras ----------------
function fovFromFocal(focalMM) { return 2 * Math.atan(FILM.SENSOR_H * 0.5 / (focalMM / 1000)); }
function buildCam(pos, fwd, up, fovY, aspect, near, far, jit) {
  fwd = V.norm(fwd); const right = V.norm(V.cross(fwd, up)); const u = V.cross(right, fwd);
  const view = M.lookAt(pos, V.add(pos, fwd), u); const proj = M.persp(fovY, aspect, near, far);
  if (jit) { proj[8] -= jit[0]; proj[9] -= jit[1]; }
  const viewProj = M.mul(proj, view); const th = Math.tan(fovY / 2);
  return { pos, fwd, right, up: u, view, proj, viewProj, invViewProj: M.inv(viewProj), viewInv: M.inv(view), tanHalf: [th * aspect, th], near, far, fovY };
}
function rotAround(v, axis, ang) { return Q.rot(Q.axis(axis, ang), v); }
function directorCamera(shotInfo, t, W, pose, sim, aspect, jit) {
  let pos, fwd, up = [0, 1, 0], near = 0.25;
  if (shotInfo.cockpit) {
    const H = pose[BONES.idx.head]; pos = T.apply(H, APP.mech.cockpitEye);
    const look = V.norm([1, -0.3 + 0.02 * Math.sin(t * 0.9), 0.04 * Math.sin(t * 0.6)]);
    fwd = T.applyDir(H, look); up = T.applyDir(H, [0, 1, 0]); near = 0.04;
  } else { pos = shotInfo.pos.slice(); fwd = V.norm(V.sub(shotInfo.target, pos)); }
  // handheld operator drift + delayed impact shake
  const hand = shotInfo.hand || 0; const sh = cameraShake(sim.events, pos, W); const shk = shotInfo.cockpit ? 2.2 : 1.0;
  let right = V.norm(V.cross(fwd, up));
  const yaw = hand * 0.0045 * opNoise(t * 1.2, 1.3) + sh.yaw * shk, pitch = hand * 0.0035 * opNoise(t * 1.05, 2.9) + sh.pitch * shk;
  fwd = rotAround(fwd, up, yaw); right = V.norm(V.cross(fwd, up)); fwd = rotAround(fwd, right, pitch);
  const roll = (shotInfo.roll || 0) + hand * 0.003 * opNoise(t * 0.8, 4.1) + sh.roll * shk; up = rotAround(up, fwd, roll);
  pos = V.add(pos, [0, sh.dy * (shotInfo.cockpit ? 0.3 : 1), 0]);
  return buildCam(pos, fwd, up, fovFromFocal(shotInfo.focal), aspect, near, 40000, jit);
}
// ---------------- look development per shot ----------------
function lookFor(shot, t) {
  const base = { exposure: 1.0, bloom: 0.055, bloomThresh: 1.4, grain: 0.045, vignette: 0.32, ca: 0.006, grade: [1.0, 1.0, 0.5, 0.45], lift: [0.010, 0.009, 0.011], gain: [1.03, 0.99, 0.94],
    sunI: 7.5, envI: 1.0, skyI: 1.0, interiorAmb: 0.55, dustK: 1.0, floodK: 1.0, fog: [0.0009, 0.0, 60.0, 700.0], ambFog: [0.06, 0.05, 0.055], dockHaze: 0.02, ambPart: [0.11, 0.09, 0.09], flash: 0 };
  if (shot === 'A') return { ...base, exposure: 1.15, fog: [0.0006, 0, 60, 260], dockHaze: 0.006, interiorAmb: 0.6, bloom: 0.065 };
  if (shot === 'B') return { ...base, exposure: 1.05, fog: [0.0011, 0, 50, 600] };
  if (shot === 'C') return { ...base, exposure: 1.0, fog: [0.0009, 0, 50, 700] };
  if (shot === 'D') return { ...base, exposure: 0.95, fog: [0.0008, 0, 60, 900], vignette: 0.5, bloom: 0.07 };
  return { ...base, exposure: 0.8, fog: [0.00035, 0, 40, 900], bloom: 0.08, bloomThresh: 1.6, dustK: 0.45, floodK: 3.0 };
}
// ---------------- scene packing ----------------
function packCraters(sim, focus) {
  const cr = APP.terrain.craters.slice().sort((a, b) => ((a.x - focus[0]) ** 2 + (a.z - focus[2]) ** 2) - ((b.x - focus[0]) ** 2 + (b.z - focus[2]) ** 2)).slice(0, 48);
  const a = new Float32Array(192), b = new Float32Array(192); cr.forEach((c, i) => { a.set([c.x, c.z, c.yaw, c.s], i * 4); b.set([c.e, c.t0, c.seed, 0], i * 4); });
  return { a, b, n: cr.length };
}
function packShocks(sim) { const s = new Float32Array(32); sim.shocks.forEach((k, i) => s.set([k.p[0], k.p[2], k.t0, k.e], i * 4)); return s; }
function packDust(sim) { const a = new Float32Array(48), b = new Float32Array(48); const d = sim.dusts.slice(-12); d.forEach((k, i) => { a.set([k.p[0], k.p[1], k.p[2], k.t0], i * 4); b.set([k.e, 1, 0, k.seed], i * 4); }); return { a, b, n: d.length }; }
function volcU() { const v = new Float32Array(24); WORLD.volcanoes.forEach((w, i) => v.set([w[0], w[1], w[3], w[4]], i * 4)); return v; }
const SUN_COL = [1.0, 0.5, 0.24];
function sceneFor(sim, cam, W, a, pose, look, shadowFocus, shadowR0, shadowR1, subShutter) {
  updateCableMesh(APP.cableMesh, sim, a); updateDebrisInstances(APP.debris, sim, a);
  updateTerrainLevels(APP.terrainLevels, V.add(cam.pos, V.mul([cam.fwd[0], 0, cam.fwd[2]], 40)));
  const dust = clamp((W - 5.5) / 4, 0, 1) * 0.8;
  return {
    cam, pose, env: APP.env, tex: APP.tex, terrainTex: APP.terrainTex,
    u: { sunDir: WORLD.sunDir, sunCol: SUN_COL, sunI: look.sunI, envI: look.envI, skyI: look.skyI, time: W, volc: APP.volc, doorOpen: sim.doorOpen || 0, interiorAmb: look.interiorAmb,
      fog: look.fog, ambFog: look.ambFog, dockHaze: look.dockHaze, dustK: look.dustK, ambPart: look.ambPart, shutterSub: subShutter, cabin: sim.emit.cabin },
    lights: packLights(pose, sim, cam.pos, W), craters: packCraters(sim, shadowFocus), shocks: packShocks(sim), dust: packDust(sim), emitG: emitGroups(sim, W),
    meshes: [{ mesh: APP.mech.mesh, dust }, { mesh: APP.cableMesh, dust: 0 }, { mesh: APP.dock.mesh, dust: 0 }],
    terrainMeshes: APP.terrainLevels.map(L => ({ mesh: L.mesh, grid: L.grid, hole: L.hole, far: L.far })),
    rocks: [...APP.rocks, APP.debris], glass: APP.mech.glassMesh, shadowFocus, shadowR0, shadowR1,
  };
}
// ---------------- simulation clock ----------------
function resetSim() { APP.sim.reset(); APP.renderer.resetParticles(); }
function advanceSim(W) {
  const sim = APP.sim; if (W < sim.t - SIM_DT * 1.5) resetSim();
  while (sim.t < W - 1e-9) sim.step(SIM_DT);
  // compact the particle pool in long interactive sessions
  if (!FILM_MODE && sim.parts.length > APP.renderer.partCap * 0.85) { sim.parts = sim.parts.filter(p => p.t0 + p.life > sim.t); APP.renderer.resetParticles(); }
  APP.renderer.uploadParticles(sim.parts);
  return clamp(1 - (sim.t - W) / SIM_DT, 0, 1);
}
// ---------------- film frame ----------------
const HALTON = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
function renderFilmFrame(t, opts = {}) {
  const R = APP.renderer, sim = APP.sim; const N = opts.sub || APP.subframes; const shutter = 0.5 / FILM.FPS; const fi = Math.round(t * FILM.FPS);
  const shotA = APP.director.shot(t); const look = { ...lookFor(shotA.shot, t), ...(opts.look || {}) };
  for (let k = 0; k < N; k++) {
    const ts = t + (k + 0.5) / N * shutter; const W = worldTime(ts);
    const a = advanceSim(W);
    if (k === 0) APP.instr.draw(sim, W);
    const sh = APP.director.shot(ts); APP.inCockpit = !!sh.cockpit; APP.floodK = look.floodK || 1;
    const jit = [(HALTON(k + 1 + fi * 7 % 13, 2) - 0.5) * 2 / R.W, (HALTON(k + 1 + fi * 7 % 13, 3) - 0.5) * 2 / R.H];
    const pose = sim.renderPose(a);
    const cam = directorCamera(sh, ts, W, pose, sim, R.W / R.H, jit);
    let focus, r0 = 70, r1 = 650;
    if (sh.shot === 'D') { focus = pose[BONES.idx.head].p; r0 = 30; r1 = 700; }
    else if (sh.shot === 'A') { focus = V.lerp(sh.target, [8, 20, 0], 0.4); r0 = 60; r1 = 260; }
    else if (sh.shot === 'E') { focus = pose[BONES.idx.pelvis].p; r0 = 55; r1 = 900; }
    else { focus = V.lerp(pose[BONES.idx.pelvis].p, cam.pos, 0.25); r0 = 75; r1 = 650; }
    R.frame = fi * N + k;
    const S = sceneFor(sim, cam, W, a, pose, look, focus, r0, r1, shutter / N);
    const lit = R.renderScene(S);
    R.accumulate(lit, 1 / N, k === 0);
  }
  // physical lens: thin-lens circle of confusion in half-res pixels
  const f = shotA.focal / 1000, s = Math.max(shotA.focus || 10, f * 2);
  const cocScale = f * f / ((shotA.fstop || 4) * (s - f)) / FILM.SENSOR_H * (R.H / 2);
  const flash = flashAt(t);
  const PP = { ...look, dof: !R.dbg.nodof, focus: s, cocScale, maxCoC: 14, frameIndex: fi, flash, ...(opts.pp || {}) };
  if (opts.view) { const src = { alb: R.gAlb, nrm: R.gNrm, emi: R.gEmi, ao: R.ao0, fog: R.fogT, lit: R.litA }[opts.view] || R.accum; R.post(src, { ...PP, dof: false, bloom: 0, ca: 0, grain: 0, vignette: 0, exposure: opts.pp && opts.pp.exposure || 1, flash: 0 }); }
  else R.post(R.accum, PP);
  APP.lastShot = shotA.shot;
}
function flashAt(t) { // brief exposure kick on the biggest local impacts (sensor bloom), never a cut-to-white
  const W = worldTime(t); let f = 0; for (const e of APP.sim.events) { if (e.type !== 'slam') continue; const age = W - e.t; if (age >= 0 && age < 0.25) f = Math.max(f, 0.25 * Math.exp(-age * 18)); } return f;
}
// ---------------- interactive ----------------
const ORBIT = { yaw: -2.3, pitch: 0.22, dist: 95, tgt: null, lookYaw: 0, lookPitch: -0.28 };
function interactiveDriver(sim) {
  const K = APP.keys; const d = { speed: 0, heading: sim.root.yaw, run: !!K.shift, headSweep: 0, headPitch: 0, ventBlast: false, accel: 0 };
  if (sim.t < ASM.done) return d;
  APP.ih = APP.ih === undefined ? sim.root.yaw : APP.ih; const dt = SIM_DT;
  if (K.a) APP.ih -= 0.38 * dt; if (K.d) APP.ih += 0.38 * dt;
  let sp = 0; if (K.w) sp = K.shift ? 11.5 : 7.4; else if (K.s) sp = -3.2;
  if (APP.walkTarget && !K.w && !K.s) { const dx = APP.walkTarget[0] - sim.root.p[0], dz = APP.walkTarget[2] - sim.root.p[2]; const dist = Math.hypot(dx, dz);
    if (dist > 9) { APP.ih = Math.atan2(dz, dx); sp = K.shift ? 11.5 : 7.4; if (Math.abs(wrapAngle(APP.ih - sim.root.yaw)) > 0.7) sp *= 0.4; } else APP.walkTarget = null; }
  // inside the hall: keep the mech lined up with the doors
  if (sim.root.p[0] < DOCK.x1 + 6) { APP.ih = clamp(wrapAngle(APP.ih), -0.25, 0.25); if (sim.t < ASM.doors + 1.2 && sp > 0 && sim.root.p[0] > 13) sp = 0; }
  d.heading = APP.ih; d.speed = sp; d.run = !!K.shift && sp > 0;
  return d;
}
function terrainRaycast(cam, ndcX, ndcY) {
  const dirV = V.norm(V.add(V.add(cam.fwd, V.mul(cam.right, ndcX * cam.tanHalf[0])), V.mul(cam.up, ndcY * cam.tanHalf[1])));
  let t = 0.5; for (let i = 0; i < 600; i++) { const p = V.madd(cam.pos, dirV, t); const h = APP.terrain.height(p[0], p[2], APP.sim.t); if (p[1] < h) return p; t += Math.max(0.5, t * 0.01); if (t > 3000) break; }
  return null;
}
function interactiveCamera(sim, pose, aspect) {
  if (APP.camMode === 'cockpit') {
    const H = pose[BONES.idx.head]; const pos = T.apply(H, APP.mech.cockpitEye);
    let fwd = T.applyDir(H, [1, 0, 0]); const up = T.applyDir(H, [0, 1, 0]);
    fwd = rotAround(fwd, up, -ORBIT.lookYaw); const right = V.norm(V.cross(fwd, up)); fwd = rotAround(fwd, right, ORBIT.lookPitch);
    const sh = cameraShake(sim.events, pos, sim.t); fwd = rotAround(fwd, right, sh.pitch * 2);
    return buildCam(pos, fwd, up, fovFromFocal(11), aspect, 0.04, 40000);
  }
  const pel = pose[BONES.idx.pelvis].p; const tgtW = V.add(pel, [0, 4, 0]); ORBIT.tgt = ORBIT.tgt ? V.lerp(ORBIT.tgt, tgtW, 0.08) : tgtW;
  const cp = V.add(ORBIT.tgt, [Math.cos(ORBIT.yaw) * Math.cos(ORBIT.pitch) * ORBIT.dist, Math.sin(ORBIT.pitch) * ORBIT.dist, Math.sin(ORBIT.yaw) * Math.cos(ORBIT.pitch) * ORBIT.dist]);
  // keep the orbit camera out of the hangar's walls: inside the hall while the mech is inside, in front of the facade once it is out
  if (ORBIT.tgt[0] < DOCK.x1 + 2) { cp[0] = clamp(cp[0], DOCK.x0 + 4, DOCK.x1 - 2); cp[2] = clamp(cp[2], -29, 29); cp[1] = clamp(cp[1], 2, 60); }
  else if (cp[0] < DOCK.x1 + 8) cp[0] = DOCK.x1 + 8;
  cp[1] = Math.max(cp[1], APP.terrain.height(cp[0], cp[2], sim.t) + 2.0);
  const sh = cameraShake(sim.events, cp, sim.t); let fwd = V.norm(V.sub(ORBIT.tgt, cp)); const right = V.norm(V.cross(fwd, [0, 1, 0])); fwd = rotAround(fwd, right, sh.pitch);
  return buildCam(cp, fwd, [0, 1, 0], fovFromFocal(24), aspect, 0.3, 40000);
}
function debugLines(sim, pose) {
  const v = [], c = []; const line = (a, b, col) => { v.push(...a, ...b); c.push(...col, ...col); };
  for (const f of sim.feet) {
    for (const r of f.rays) { const k = clamp(r[3] / 6, 0, 1); line([r[0], r[1], r[2]], [r[0], r[1] + 2.5, r[2]], [k, 1 - k, 0.2]); }
    if (f.swing) { const p = f.swing.to; line(V.add(p, [-2, 0.2, 0]), V.add(p, [2, 0.2, 0]), [1, 0.8, 0]); line(V.add(p, [0, 0.2, -2]), V.add(p, [0, 0.2, 2]), [1, 0.8, 0]); line(p, V.add(p, [0, 6, 0]), [1, 0.8, 0]); }
  }
  for (const s of ['L', 'R']) { const ik = sim['ik' + s]; if (!ik) continue; line(ik.hip, ik.knee, [0.2, 0.8, 1]); line(ik.knee, ik.hock, [0.2, 0.8, 1]); line(ik.hock, ik.ankle, [0.2, 0.8, 1]); }
  // centre of mass (weighted pelvis/torso) and its ground projection inside the support polygon
  const com = V.add(V.mul(pose[BONES.idx.pelvis].p, 0.55), V.mul(pose[BONES.idx.torso].p, 0.45)); const gy = APP.terrain.height(com[0], com[2], sim.t);
  line(com, [com[0], gy, com[2]], [1, 0.2, 1]); line(V.add(com, [-1.5, 0, 0]), V.add(com, [1.5, 0, 0]), [1, 0.2, 1]); line(V.add(com, [0, 0, -1.5]), V.add(com, [0, 0, 1.5]), [1, 0.2, 1]);
  const poly = []; for (const f of sim.feet) if (f.planted) for (const lp of [[6.2, 0, 2.6], [6.2, 0, -2.6], [-4.4, 0, -1.2], [-4.4, 0, 1.2]]) poly.push(V.add(T.apply({ p: f.p, q: f.q }, lp), [0, 0.3, 0]));
  if (poly.length >= 3) { const cx = poly.reduce((s, p) => s + p[0], 0) / poly.length, cz = poly.reduce((s, p) => s + p[2], 0) / poly.length; poly.sort((a, b) => Math.atan2(a[2] - cz, a[0] - cx) - Math.atan2(b[2] - cz, b[0] - cx)); for (let i = 0; i < poly.length; i++) line(poly[i], poly[(i + 1) % poly.length], [0.3, 1, 0.4]); }
  if (APP.walkTarget) { const p = APP.walkTarget; line(p, V.add(p, [0, 12, 0]), [0, 1, 1]); }
  return { v, c };
}
function interactiveFrame(now) {
  requestAnimationFrame(interactiveFrame);
  const R = APP.renderer, sim = APP.sim; const dtReal = Math.min(0.05, (now - (APP.lastNow || now)) / 1000); APP.lastNow = now;
  const W = sim.t + dtReal; const a = advanceSim(W);
  const pose = sim.renderPose(a); const cam = interactiveCamera(sim, pose, R.W / R.H); APP.lastCam = cam;
  const shot = APP.camMode === 'cockpit' ? 'D' : (sim.t < 5 ? 'A' : 'C'); const look = lookFor(shot, 0);
  if ((APP.frameN = (APP.frameN || 0) + 1) % 2 === 0) APP.instr.draw(sim, W);
  const focus = APP.camMode === 'cockpit' ? pose[BONES.idx.head].p : pose[BONES.idx.pelvis].p;
  APP.inCockpit = APP.camMode === 'cockpit'; APP.floodK = 1;
  R.frame = APP.frameN; const S = sceneFor(sim, cam, W, a, pose, look, focus, 70, 600, 1 / 120);
  const lit = R.renderScene(S);
  R.post(lit, { ...look, dof: false, focus: 50, cocScale: 0, maxCoC: 0, frameIndex: APP.frameN, flash: 0 });
  if (APP.debug) { const d = debugLines(sim, pose); R.drawLines(d.v, d.c, cam.viewProj); }
  const hud = document.getElementById('hud'); if (hud && APP.frameN % 10 === 0) hud.textContent = `t ${sim.t.toFixed(1)}s  speed ${Math.hypot(sim.root.v[0], sim.root.v[2]).toFixed(1)} m/s  slope ${((sim.slope || 0) * 100).toFixed(0)}%  ${APP.camMode}${sim.t < ASM.done ? '  [assembling]' : ''}`;
}
function setupInput() {
  const cv = APP.canvas;
  addEventListener('keydown', e => { const k = e.key.toLowerCase(); APP.keys[k] = true; if (e.shiftKey) APP.keys.shift = true;
    if (k === 'c') { APP.camMode = APP.camMode === 'orbit' ? 'cockpit' : 'orbit'; if (APP.camMode === 'cockpit') cv.requestPointerLock && cv.requestPointerLock(); else document.exitPointerLock && document.exitPointerLock(); }
    if (k === 'r') { APP.ih = undefined; APP.walkTarget = null; resetSim(); }
    if (k === 'g') APP.debug = !APP.debug;
    if (k === 'h') { APP.help = !APP.help; document.getElementById('help').style.display = APP.help ? 'block' : 'none'; } });
  addEventListener('keyup', e => { APP.keys[e.key.toLowerCase()] = false; if (!e.shiftKey) APP.keys.shift = false; });
  let drag = null;
  cv.addEventListener('mousedown', e => { drag = { x: e.clientX, y: e.clientY, moved: false }; });
  addEventListener('mouseup', e => { if (drag && !drag.moved && APP.camMode === 'orbit' && APP.lastCam) { const r = cv.getBoundingClientRect(); const nx = (e.clientX - r.left) / r.width * 2 - 1, ny = 1 - (e.clientY - r.top) / r.height * 2; const p = terrainRaycast(APP.lastCam, nx, ny); if (p) APP.walkTarget = p; } drag = null; });
  addEventListener('mousemove', e => {
    if (APP.camMode === 'cockpit' && document.pointerLockElement === cv) { ORBIT.lookYaw = clamp(ORBIT.lookYaw + e.movementX * 0.0025, -1.4, 1.4); ORBIT.lookPitch = clamp(ORBIT.lookPitch - e.movementY * 0.0025, -0.8, 0.6); return; }
    if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (Math.abs(dx) + Math.abs(dy) > 3) drag.moved = true; drag.x = e.clientX; drag.y = e.clientY;
    if (APP.camMode === 'orbit') { ORBIT.yaw += dx * 0.005; ORBIT.pitch = clamp(ORBIT.pitch + dy * 0.004, -0.05, 1.3); } else { ORBIT.lookYaw = clamp(ORBIT.lookYaw + dx * 0.004, -1.4, 1.4); ORBIT.lookPitch = clamp(ORBIT.lookPitch - dy * 0.004, -0.8, 0.6); } });
  cv.addEventListener('wheel', e => { ORBIT.dist = clamp(ORBIT.dist * Math.exp(e.deltaY * 0.001), 25, 400); e.preventDefault(); }, { passive: false });
}
// ---------------- boot ----------------
async function boot() {
  const T0 = performance.now(); const yieldUI = () => new Promise(r => setTimeout(r, 0));
  const cv = document.getElementById('cv'); APP.canvas = cv;
  let outW = 1920, outH = 1080, ss = 2;
  if (!FILM_MODE) { const dpr = Math.min(devicePixelRatio || 1, 1.5); outW = Math.round(innerWidth * dpr); outH = Math.round(innerHeight * dpr); const px = outW * outH, cap = 1920 * 1080; ss = px > cap ? Math.sqrt(cap / px) : 1; }
  cv.width = outW; cv.height = outH;
  initGL(cv, FILM_MODE); initFormats(); APP.gpu = rendererInfo();
  status('baking noise & environment…'); await yieldUI();
  APP.tex = { noise: bakeNoise2D(), noise3: bakeNoise3D(), decals: bakeDecalAtlas() };
  APP.volc = volcU();
  APP.env = bakeEnvironment({ uSunDir: WORLD.sunDir, uSunCol: SUN_COL, uSkyTime: 0, uVolc: APP.volc });
  status('generating terrain…'); await yieldUI();
  APP.terrain = new Terrain(); APP.terrain.generate(); APP.terrainTex = makeTerrainTextures(APP.terrain);
  status('building mech & dock…'); await yieldUI();
  APP.mech = new MechModel(); APP.dock = new DockModel();
  status('pre-simulating the walk…'); await yieldUI();
  APP.pre = new PreRun(APP.terrain, APP.mech, APP.dock); APP.director = new Director(APP.pre, APP.terrain);
  APP.sim = new Sim(APP.terrain, APP.mech, APP.dock, { film: FILM_MODE, driver: FILM_MODE ? filmDriver : interactiveDriver });
  APP.instr = new Instruments(); APP.tex.instr = APP.instr.tex;
  status('building world geometry…'); await yieldUI();
  APP.terrainLevels = makeTerrainLevels(); APP.rocks = buildRocks(APP.terrain, APP.pre, APP.director);
  APP.cableMesh = buildCableMesh(APP.mech.cableDefs);
  APP.debris = { mesh: instancedRockMesh(rockGeometry(51, 1, 0.8), 700), count: 0, castShadow: true };
  status('compiling shaders…'); await yieldUI();
  APP.renderer = new Renderer(outW, outH, ss); APP.subframes = +(QS.get('sub') || 8);
  APP.initMs = performance.now() - T0; APP.ready = true; status('');
  if (FILM_MODE) {
    document.body.classList.add('film');
    window.renderFrame = (t, opts) => { renderFilmFrame(t, opts || {}); gl.finish(); return true; };
    window.setDebug = (o) => { APP.renderer.dbg = o || {}; };
    window.grabFrame = () => { const px = new Uint8Array(outW * outH * 4); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, outW, outH, gl.RGBA, gl.UNSIGNED_BYTE, px);
      const rgb = new Uint8Array(outW * outH * 3); for (let i = 0, j = 0; i < px.length; i += 4, j += 3) { rgb[j] = px[i]; rgb[j + 1] = px[i + 1]; rgb[j + 2] = px[i + 2]; }
      let s = ''; const CH = 0x8000; for (let i = 0; i < rgb.length; i += CH) s += String.fromCharCode.apply(null, rgb.subarray(i, i + CH)); return btoa(s); };
    window.getEventLog = () => APP.pre.events.map(e => ({ type: e.type, t: e.t, film: filmTimeOf(e.t), pos: e.pos, kind: e.kind, side: e.side, energy: e.energy, concrete: e.concrete, size: e.size, part: e.part }));
    window.getInfo = () => ({ gpu: APP.gpu, initMs: APP.initMs, W: APP.renderer.W, H: APP.renderer.H, sub: APP.subframes, camB: APP.director.camB, camE: APP.director.camE, nearFF: APP.director.nearFF, finalPos: APP.director.finalPos, rocks: APP.rocks.map(r => r.count) });
    window.FILM_READY = true;
  } else {
    setupInput(); requestAnimationFrame(interactiveFrame); window.APP_READY = true;
  }
}
window.addEventListener('load', () => boot().catch(e => { console.error(e); status('Error: ' + e.message); window.FILM_ERROR = String(e.stack || e); }));
