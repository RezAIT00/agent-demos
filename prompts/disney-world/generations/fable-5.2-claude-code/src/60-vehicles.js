// ═════════ MOVING THINGS, PART 1: VEHICLES ═════════
const dyn = new THREE.Group(); scene.add(dyn);
const BOX = new THREE.BoxGeometry(1, 1, 1);
const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _o = new THREE.Object3D();
const PH = (t) => TAU * t / LOOP;
// instanced boxes with per-instance colour
class Inst {
  constructor(n, mat, o = {}) { let geo = o.geo || BOX; if (o.seed) { geo = geo.clone(); const sd = new Float32Array(n); for (let k = 0; k < n; k++) sd[k] = hash3(k, 17, n); geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(sd, 1)); } this.m = new THREE.InstancedMesh(geo, mat, n); this.m.frustumCulled = false; this.m.castShadow = !!o.shadow; this.m.receiveShadow = !!o.receive; this.n = n; this.i = 0; this.c = new THREE.Color(); if (o.noAO) this.m.userData.noAO = true; this.m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); (o.parent || dyn).add(this.m); }
  begin() { this.i = 0; }
  put(x, y, z, sx, sy, sz, ry = 0, rx = 0, rz = 0) { if (this.i >= this.n) return -1; _o.position.set(x, y, z); _o.scale.set(sx, sy, sz); _o.rotation.set(rx, ry, rz); _o.updateMatrix(); this.m.setMatrixAt(this.i, _o.matrix); return this.i++; }
  col(i, hex, gain = 1) { this.c.setHex(hex); if (gain !== 1) this.c.multiplyScalar(gain); this.m.setColorAt(i, this.c); }
  end() { this.m.count = this.i; this.m.instanceMatrix.needsUpdate = true; if (this.m.instanceColor) this.m.instanceColor.needsUpdate = true; }
}
// "Translucent" mist / light beams are drawn as opaque screen-door stipple (no alpha blending): per-pixel noise threshold + per-instance seed.
// Overlapping puffs still build up density, the 2x supersample turns the stipple into soft transparency, and every re-render is bit-exact.
function stippleMat(color, coverage, o = {}) {
  const m = new THREE.MeshBasicMaterial(Object.assign({ color }, o));
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uStip = { value: coverage };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
      attribute float aSeed; varying float vSeed;`).replace('#include <begin_vertex>', `#include <begin_vertex>
      vSeed = aSeed;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      uniform float uStip; varying float vSeed;`).replace('#include <color_fragment>', `#include <color_fragment>
      { float n = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715)))); if (fract(n + vSeed) >= uStip) discard; }`);
  };
  return m;
}
const matLit = new THREE.MeshLambertMaterial({ color: 0xffffff });
const matGlow = new THREE.MeshBasicMaterial({ color: 0xffffff });
function place(obj, path, u, yOff = 0, flat = false) { path.at(u, _v); path.tan(u, _v2); if (flat) { _v2.y = 0; _v2.normalize(); } obj.position.set(_v.x, _v.y + yOff, _v.z); obj.lookAt(_v.x + _v2.x, _v.y + yOff + _v2.y, _v.z + _v2.z); }

// ───────── monorail ─────────
(function () {
  const WHT = 0xf7f7f5 | NOJIT, GL = 0x1f2e44 | NOJIT;
  const car = (stripe, nose) => model(3, 5, 9, (V) => {
    V.box(0, 0, 0, 2, 3, 8, WHT); V.box(0, 1, 0, 2, 1, 8, stripe | NOJIT);
    for (let z = 0; z <= 8; z++) { const c = (z % 3 === 1) ? E(0xffe2a6) : GL; V.set(0, 2, z, c); V.set(2, 2, z, c); }
    V.box(1, 4, 3, 1, 4, 5, 0xd9dde2 | NOJIT);
    if (nose) { const zf = nose > 0 ? 8 : 0, zn = nose > 0 ? 7 : 1; V.box(0, 3, zf, 2, 3, zf, 0); V.set(0, 0, zf, 0); V.set(2, 0, zf, 0); V.box(0, 2, zf, 2, 2, zf, GL); V.set(1, 1, zf, E2(nose > 0 ? 0xfff3c4 : 0xff4a3d)); V.box(0, 3, zn, 2, 3, zn, GL); }
  }, { jit: 0 });
  const stripes = [0xff5a4d, 0x18a8b0, 0xffb81c], NT = 6, NCAR = 4, GAP = 9.7, trains = [];
  const protos = stripes.map(s => [car(s, 1), car(s, 0), car(s, -1)]);
  for (let k = 0; k < NT; k++) { const cars = []; for (let c = 0; c < NCAR; c++) { const pr = protos[k % 3][c === 0 ? 0 : c === NCAR - 1 ? 2 : 1], m = cloneModel(pr); dyn.add(m); cars.push(m); } trains.push(cars); }
  updaters.push((t) => { const base = (t / LOOP) * 0.5; for (let k = 0; k < NT; k++) for (let c = 0; c < NCAR; c++) place(trains[k][c], monoPath, base + k / NT - c * GAP / monoPath.len, 0, true); });
})();

// ───────── red steam train ─────────
const SMOKE = [];   // registered smoke emitters: (t) => [x,y,z] sampled in the past
(function () {
  const RED = 0xd42b2b, BLK = 0x1e1e22, GD = 0xf2b632, GRN = 0x1f5a3f;
  const loco = model(3, 7, 10, (V) => {
    V.box(0, 0, 0, 2, 0, 9, BLK); for (const z of [1, 3, 5, 7]) { V.set(0, 0, z, 0xb3261f); V.set(2, 0, z, 0xb3261f); }
    V.box(0, 1, 3, 2, 3, 8, RED); V.box(0, 1, 8, 2, 3, 8, BLK); V.box(0, 1, 5, 2, 3, 5, GD); V.set(1, 2, 9, E2(0xffe9a8)); V.set(1, 0, 9, 0x8a8f96); V.set(0, 0, 9, 0x8a8f96); V.set(2, 0, 9, 0x8a8f96);
    V.box(1, 4, 7, 1, 5, 7, BLK); V.set(1, 6, 7, GD); V.set(1, 4, 4, GD); V.set(1, 4, 6, RED);
    V.box(0, 1, 0, 2, 4, 2, RED); V.box(0, 3, 0, 2, 3, 2, 0x26304f); V.set(1, 3, 1, RED); V.box(0, 5, 0, 2, 5, 3, GRN); V.box(0, 2, 0, 2, 2, 2, GD);
  });
  const tender = model(3, 4, 5, (V) => { V.box(0, 0, 0, 2, 0, 4, BLK); V.box(0, 1, 0, 2, 2, 4, RED); V.box(0, 2, 0, 2, 2, 4, GD); V.box(0, 3, 1, 2, 3, 3, 0x2b2b2e); V.set(1, 3, 2, 0x3a3a40); });
  const coach = (roof) => model(3, 6, 9, (V) => {
    V.box(0, 0, 0, 2, 0, 8, BLK); V.box(0, 1, 0, 2, 2, 8, RED); V.box(0, 2, 0, 2, 2, 8, GD);
    for (const z of [0, 4, 8]) { V.box(0, 3, z, 0, 4, z, 0xf5ead2); V.box(2, 3, z, 2, 4, z, 0xf5ead2); }
    for (let z = 1; z <= 7; z += 2) { V.set(0, 3, z, [0x3f7fd0, 0xffd23f, 0xff7ab8, 0x58c060][z % 4]); V.set(2, 3, z, [0xff8a1f, 0x9b5de5, 0xffffff, 0x3fa7ff][z % 4]); }
    for (let z = 0; z <= 8; z++) for (let x = 0; x <= 2; x++) V.set(x, 5, z, (z & 1) ? roof : 0xfff6e0);
  });
  const coaches = [coach(0xd42b2b), coach(0x1f8a5f), coach(0xf2b632)];
  const NT = 3, offs = [0, 8.2, 15.6, 25.4, 35.2], L = railPath.len, trains = [];
  for (let k = 0; k < NT; k++) { const parts = [loco, tender, coaches[0], coaches[1], coaches[2]].map(m => { const c = cloneModel(m); dyn.add(c); return c; }); trains.push(parts); }
  const uOf = (t, k) => (t / LOOP) / NT + k / NT;
  updaters.push((t) => { for (let k = 0; k < NT; k++) for (let c = 0; c < 5; c++) place(trains[k][c], railPath, uOf(t, k) - offs[c] / L, 0, true); });
  for (let k = 0; k < NT; k++) SMOKE.push({ n: 16, life: 1.5, rise: 9, size: 1.5, col: 0xf2f2f2, pos: (t, out) => { railPath.at(uOf(t, k) + 2.5 / L, out); out.y += 7; return out; } });
})();

// ───────── parade down Main Street ─────────
const paradePath = new Path([[0, -36, 2], [0, -22, 2], [0, -8, 2], [0, 1, 2], [0, 5.5, 0.4], [0, 11], [3.6, 14.6], [6.6, 20], [3.6, 25.6], [0, 30], [0, 44], [0, 58], [0, 66], [2, 70], [6, 73.5], [12, 75.5], [20, 76], [29, 76]].map(p => [p[0], G + (p[2] || 0), p[1]]), false);
(function () {
  // gates the floats roll out of / into
  for (const dz of [-4, 4]) { W.box(29, G, 76 + dz, 29, G + 12, 76 + dz, [0x19a7a8, 0x1594a0]); W.set(29, G + 13, 76 + dz, E2(0xffe08a)); OCC[mi(29, 76 + dz)] = 1; }
  for (let dz = -4; dz <= 4; dz++) { W.set(29, G + 13 + (Math.abs(dz) < 3 ? 1 : 0), 76 + dz, (dz & 1) ? 0xffd23f : 0x19a7a8); if (Math.abs(dz) < 4) W.box(30, G, 76 + dz, 35, G + 11, 76 + dz, (dz & 1) ? 0xff6fa0 : 0xfff3e6); }
  for (let k = 0; k < 5; k++) W.box(30, G + 12 + k, 72 + k, 35, G + 12 + k, 80 - k, k % 2 ? 0xfff3e6 : 0xff6fa0); W.set(32, G + 17, 76, GOLD);
  const bulbs = (V, pts) => { for (const [x, y, z] of pts) V.set(x, y, z, E2([0xffe08a, 0xff8ad0, 0x8ae0ff, 0xb0ff8a][(x + y + z) & 3])); };
  const base = (V, c1, c2) => { V.box(0, 0, 1, 4, 0, 8, 0x2b2b33); V.box(0, 1, 0, 4, 1, 9, c1); for (let z = 0; z <= 9; z++) { V.set(0, 1, z, (z & 1) ? c2 : c1); V.set(4, 1, z, (z & 1) ? c2 : c1); } };
  const floats = [
    model(5, 11, 10, (V) => { base(V, 0x7b3fe4, 0xffd23f); V.box(0, 2, 2, 4, 3, 7, 0xff5fa2); V.box(1, 4, 3, 3, 5, 6, 0xffd23f); V.box(1, 6, 4, 3, 7, 5, 0xff5fa2); V.box(2, 8, 4, 2, 9, 5, 0xffffff); V.set(2, 10, 4, E2(0xfff0a8)); bulbs(V, [[0, 4, 2], [4, 4, 2], [0, 4, 7], [4, 4, 7], [1, 6, 3], [3, 6, 6], [2, 8, 3], [2, 8, 6]]); }),                                   // tiered cake
    model(5, 10, 10, (V) => { base(V, 0x2e9c5c, 0xffffff); V.box(2, 2, 4, 2, 5, 5, 0x3fae49); for (const [x, y, z, c] of [[2, 7, 4, 0xffd23f], [2, 7, 5, 0xffd23f], [0, 6, 4, 0xff5fa2], [4, 6, 5, 0xff5fa2], [2, 6, 2, 0xff5fa2], [2, 6, 7, 0xff5fa2], [1, 8, 3, 0xff8ac4], [3, 8, 6, 0xff8ac4], [0, 8, 5, 0xff8ac4], [4, 8, 4, 0xff8ac4], [1, 6, 6, 0xff8ac4], [3, 6, 3, 0xff8ac4]]) V.box(x, y, z, x, y + 1, z, c); V.box(1, 6, 3, 3, 7, 6, 0xff5fa2); V.box(2, 8, 4, 2, 8, 5, E(0xffe08a)); bulbs(V, [[0, 2, 1], [4, 2, 1], [0, 2, 8], [4, 2, 8]]); V.box(0, 2, 1, 4, 2, 8, 0x58c060); V.box(1, 2, 2, 3, 2, 7, 0); }),   // giant flower
    model(5, 12, 10, (V) => { base(V, 0x2f7fd0, 0xffffff); V.box(1, 2, 1, 3, 3, 8, 0x1f5fb0); V.box(0, 3, 2, 4, 3, 7, 0xc98f4a); V.set(2, 3, 9, 0x1f5fb0); V.box(2, 4, 4, 2, 10, 4, 0x6b4a2f); V.box(0, 5, 5, 4, 8, 5, 0xffffff); V.box(1, 9, 5, 3, 9, 5, 0xffffff); V.box(2, 4, 7, 2, 7, 7, 0x6b4a2f); V.box(1, 5, 8, 3, 6, 8, 0xfff0e0); V.set(2, 11, 4, 0xff3b4e); V.set(3, 11, 4, 0xff3b4e); bulbs(V, [[0, 4, 2], [4, 4, 2], [0, 4, 7], [4, 4, 7]]); }),          // sailing ship
    model(5, 10, 10, (V) => { base(V, 0xe23b3b, 0xffffff); V.cyl(2, 4.5, 2.4, 2, 5, (x, y, z) => ((x + z) & 1) ? 0xe23b3b : 0xffffff); V.cyl(2, 4.5, 2.6, 6, 6, 0xffd23f); for (const [x, z, h] of [[1, 3, 3], [2, 3, 4], [3, 3, 3], [1, 6, 2], [2, 6, 3], [3, 6, 2]]) V.box(x, 7, z, x, 6 + h, z, 0xffd23f); bulbs(V, [[2, 9, 4], [2, 9, 5], [0, 2, 1], [4, 2, 1], [0, 2, 8], [4, 2, 8]]); }),                                                   // calliope drum
    model(5, 11, 10, (V) => { base(V, 0xffb81c, 0x19a7a8); V.box(1, 2, 2, 3, 2, 7, 0x19a7a8); const BC = [0xff3b4e, 0xffd91a, 0x3fa7ff, 0x58c060, 0xff7ab8, 0xa64dff, 0xff8a1f]; for (let k = 0; k <= 10; k++) { const a = Math.PI * k / 10, x = Math.round(2 - Math.cos(a) * 2), y = Math.round(3 + Math.sin(a) * 6); V.box(x, y, 4, x, y, 5, BC[k % 7]); V.set(x, y + 1, 4 + (k & 1), BC[(k + 3) % 7]); } bulbs(V, [[0, 2, 1], [4, 2, 1], [0, 2, 8], [4, 2, 8], [2, 3, 4]]); }),   // balloon arch
  ];
  const SLOTS = 10, objs = [];
  for (let k = 0; k < SLOTS + 1; k++) { const m = cloneModel(floats[k % 5]); dyn.add(m); objs.push(m); }
  updaters.push((t) => {
    const adv = (t / LOOP) * 5;                       // 5 slots per loop → identical layout at t = 12
    for (let k = 0; k <= SLOTS; k++) { const s = (k + adv) / SLOTS; if (s > 1) { objs[k].visible = false; objs[k].position.set(0, -500, 0); objs[k].rotation.set(0, 0, 0); objs[k].scale.setScalar(1); continue; } objs[k].visible = true; place(objs[k], paradePath, s, 0, true); const sc = Math.min(1, s / 0.06, (1 - s) / 0.06); objs[k].scale.setScalar(Math.max(0.001, sstep(0, 1, sc))); }
  });
})();

// ───────── Big Thunder mine trains ─────────
(function () {
  const loco = model(3, 5, 5, (V) => { V.box(0, 0, 0, 2, 0, 4, 0x2b2b2e); V.box(0, 1, 1, 2, 2, 4, 0x7a2b22); V.box(0, 1, 0, 2, 3, 1, 0x4a2a1c); V.set(1, 3, 3, 0x2b2b2e); V.set(1, 4, 3, 0xf2b632); V.set(1, 2, 4, E2(0xffe9a8)); V.box(0, 2, 2, 2, 2, 2, 0xf2b632); });
  const cart = model(3, 3, 4, (V) => { V.box(0, 0, 0, 2, 0, 3, 0x2b2b2e); V.box(0, 1, 0, 2, 1, 3, [0x9a5a2c, 0x8a4f26]); V.set(0, 2, 1, 0x3f7fd0); V.set(2, 2, 1, 0xffd23f); V.set(0, 2, 2, 0xff5fa2); V.set(2, 2, 2, 0x58c060); V.set(1, 2, 0, 0x9a5a2c); V.set(1, 2, 3, 0x9a5a2c); });
  const NT = 2, NC = 5, trains = [];
  for (let k = 0; k < NT; k++) { const parts = [cloneModel(loco)]; for (let c = 0; c < NC; c++) parts.push(cloneModel(cart)); parts.forEach(p => dyn.add(p)); trains.push(parts); }
  updaters.push((t) => { for (let k = 0; k < NT; k++) for (let c = 0; c <= NC; c++) place(trains[k][c], btmPath, t / LOOP + k / NT - (c === 0 ? 0 : (1.2 + c * 4.3)) / btmPath.len, 0, false); });
})();

// ───────── Hollywood Tower drop elevator ─────────
(function () {
  const cab = model(3, 4, 2, (V) => { V.box(0, 0, 0, 2, 3, 1, 0x3a2f2c); V.box(0, 1, 1, 2, 2, 1, E2(0xffd27a)); V.set(1, 3, 1, E(0xc9a6ff)); });
  dyn.add(cab); const S = TOWER_SHAFT;
  const prof = (p) => {   // 0..1 → height fraction: slow rise, hang, drop, bounce, drop
    if (p < 0.42) return sstep(0, 0.42, p); if (p < 0.5) return 1; if (p < 0.6) return 1 - 0.72 * ((p - 0.5) / 0.1) ** 2;
    if (p < 0.74) return 0.28 + 0.34 * Math.sin(((p - 0.6) / 0.14) * Math.PI); if (p < 0.84) return 0.28 * (1 - ((p - 0.74) / 0.1) ** 2); return 0;
  };
  updaters.push((t) => { const p = (t / 6) % 1; cab.position.set(S.x + 0.5, S.y0 + (S.y1 - S.y0) * prof(p), S.z - 0.5); });
})();

// ───────── Skyliner gondolas ─────────
const skyPath = (() => { const S = LAY.sky, pts = [], prof = [[S.xw, 9], [-77, 19], [-58, 27.5], [-39, 25], [-20, 27.5], [0, 25], [20, 27.5], [37, 24], [53, 18], [S.xe, 9]]; for (const [x, y] of prof) pts.push([x, G + y, S.z - 2.5]); pts.push([S.xe + 2.6, G + 9, S.z]); for (let k = prof.length - 1; k >= 0; k--) pts.push([prof[k][0], G + prof[k][1], S.z + 2.5]); pts.push([S.xw - 2.6, G + 9, S.z]); return new Path(pts, true, 0.5); })();
(function () {
  const cable = new THREE.Mesh(new THREE.TubeGeometry(skyPath.curve, 500, 0.16, 5, true), new THREE.MeshLambertMaterial({ color: 0x3a3f48 })); dyn.add(cable);
  const COLS = [0xff3b4e, 0xffc81a, 0x18a8b0, 0x9b5de5, 0xff8a1f, 0x3fa7ff, 0xff6fb0];
  const cabin = (c) => model(3, 6, 3, (V) => { V.box(0, 0, 0, 2, 3, 2, c); V.box(0, 2, 0, 2, 2, 2, 0x9fd8e8 | NOJIT); V.set(0, 2, 0, c); V.set(2, 2, 0, c); V.set(0, 2, 2, c); V.set(2, 2, 2, c); V.box(0, 3, 0, 2, 3, 2, shade(c, 0.8)); V.box(1, 4, 1, 1, 5, 1, 0x4a4f58); }, { oy: 6 });
  const protos = COLS.map(cabin), N = 28, cabs = [];
  for (let k = 0; k < N; k++) { const m = cloneModel(protos[k % 7]); dyn.add(m); cabs.push(m); }
  updaters.push((t) => { const adv = (t / LOOP) * 7 / N; for (let k = 0; k < N; k++) { const u = k / N + adv; skyPath.at(u, _v); skyPath.tan(u, _v2); cabs[k].position.set(_v.x, _v.y, _v.z); cabs[k].rotation.set(0, Math.atan2(_v2.x, _v2.z), 0.05 * Math.sin(PH(t) * 3 + k)); } });
})();

// ───────── boats: ferries, riverboat, motorboats (+ wakes) ─────────
const WAKES = [];    // { pos:(t,out)=>, n, dt, spread }
(function () {
  const WY = 1;
  // ferryboats shuttling around the lagoon island
  const ferry = model(5, 9, 12, (V) => {
    V.box(0, 0, 1, 4, 1, 10, 0xf7f7f2); V.box(1, 0, 0, 3, 1, 11, 0xf7f7f2); V.box(0, 0, 1, 4, 0, 10, 0xc9372c); V.box(1, 0, 0, 3, 0, 11, 0xc9372c);
    V.box(0, 2, 2, 4, 2, 9, 0xf7f7f2); for (let z = 2; z <= 9; z++) { V.set(0, 2, z, (z & 1) ? E(0xffdf9a) : 0x2a3d55); V.set(4, 2, z, (z & 1) ? E(0xffdf9a) : 0x2a3d55); }
    V.box(0, 3, 1, 4, 3, 10, 0xe9e6df); V.box(1, 4, 3, 3, 5, 8, 0xf7f7f2); for (let z = 3; z <= 8; z++) { V.set(1, 4, z, (z & 1) ? 0x2a3d55 : E(0xffdf9a)); V.set(3, 4, z, (z & 1) ? 0x2a3d55 : E(0xffdf9a)); }
    V.box(1, 6, 3, 3, 6, 8, 0x2f6b9c); V.box(2, 6, 5, 2, 8, 5, 0x1e1e22); V.set(2, 7, 5, 0xf2b632); V.set(2, 6, 9, 0xf2f2f2); V.set(2, 7, 9, 0xff3b4e);
    for (const z of [1, 10]) { V.set(0, 4, z, 0xf2f2f2); V.set(4, 4, z, 0xf2f2f2); }
  });
  const fPos = (t, k, out) => { const a = PH(t) * 0.5 + k * Math.PI; return out.set(-24 + Math.cos(a) * 35, WY, 122 - Math.sin(a) * 14.5 + 3 * Math.sin(2 * a)); };
  for (let k = 0; k < 2; k++) {
    const f = cloneModel(ferry); dyn.add(f);
    updaters.push((t) => { fPos(t, k, _v); fPos(t + 0.05, k, _v2); f.position.copy(_v); f.position.y += 0.15 * Math.sin(PH(t) * 4 + k); f.rotation.set(0, Math.atan2(_v2.x - _v.x, _v2.z - _v.z), 0); });
    WAKES.push({ n: 20, dt: 0.16, spread: 0.5, w0: 2.4, pos: (t, out) => fPos(t, k, out) });
  }
  // sternwheel riverboat on the Rivers of America
  const boat = model(5, 11, 15, (V) => {
    V.box(0, 0, 1, 4, 0, 14, 0xf4f1ea); V.box(1, 0, 0, 3, 0, 14, 0xf4f1ea); V.box(0, 0, 1, 4, 0, 14, (x, y, z) => (x === 0 || x === 4) ? 0xc9372c : 0xf4f1ea);
    for (let d = 0; d < 3; d++) { const y = 1 + d * 2, z0 = 3 + d, z1 = 12 - d; V.box(0, y, z0, 4, y, z1, 0xfbf8f1); for (let z = z0; z <= z1; z++) { V.set(0, y, z, (z & 1) ? E(0xffd98a) : 0xf4f1ea); V.set(4, y, z, (z & 1) ? E(0xffd98a) : 0xf4f1ea); } V.box(0, y + 1, z0 - 1, 4, y + 1, z1 + 1, d === 2 ? 0xc9372c : 0xe9e4d8); }
    V.box(1, 7, 7, 3, 8, 9, 0xfbf8f1); V.box(1, 8, 7, 3, 8, 9, E(0xffd98a)); V.box(1, 9, 7, 3, 9, 9, 0xc9372c);
    for (const x of [1, 3]) { V.box(x, 7, 12, x, 9, 12, 0x1e1e22); V.set(x, 10, 12, 0xc9372c); }
    V.set(2, 3, 14, 0xf2b632);
  });
  const wheel = model(5, 5, 5, (V) => { for (let k = 0; k < 8; k++) { const a = k * TAU / 8; V.box(0, Math.round(2 + Math.sin(a) * 2), Math.round(2 + Math.cos(a) * 2), 4, Math.round(2 + Math.sin(a) * 2), Math.round(2 + Math.cos(a) * 2), 0xc9372c); V.box(0, Math.round(2 + Math.sin(a) * 1), Math.round(2 + Math.cos(a) * 1), 0, Math.round(2 + Math.sin(a) * 1), Math.round(2 + Math.cos(a) * 1), 0x9c2a22); V.box(4, Math.round(2 + Math.sin(a) * 1), Math.round(2 + Math.cos(a) * 1), 4, Math.round(2 + Math.sin(a) * 1), Math.round(2 + Math.cos(a) * 1), 0x9c2a22); } V.box(0, 2, 2, 4, 2, 2, 0x5a3d26); }, { oy: 2.5 });
  const rb = cloneModel(boat), wh = cloneModel(wheel); const rbG = new THREE.Group(); rbG.add(rb); wh.position.set(0, 2.2, -9.4); rbG.add(wh); dyn.add(rbG);
  const R = LAY.river, rPos = (t, out) => { const a = -PH(t); return out.set(R.x + Math.cos(a) * 20.5 * (1 + 0.04 * Math.sin(3 * a + 1)), WY, R.z + Math.sin(a) * 16.6); };
  updaters.push((t) => { rPos(t, _v); rPos(t + 0.05, _v2); rbG.position.copy(_v); rbG.rotation.set(0, Math.atan2(_v2.x - _v.x, _v2.z - _v.z), 0); wh.rotation.x = PH(t) * 5; });
  WAKES.push({ n: 14, dt: 0.2, spread: 0.35, w0: 2.2, pos: rPos });
  for (const sx of [-1, 1]) SMOKE.push({ n: 14, life: 2.0, rise: 11, size: 1.7, col: 0xe6e2dc, pos: (t, out) => { rPos(t, out); rPos(t + 0.05, _v2); const yaw = Math.atan2(_v2.x - out.x, _v2.z - out.z); out.x += Math.sin(yaw) * 4.5 + Math.cos(yaw) * sx; out.z += Math.cos(yaw) * 4.5 - Math.sin(yaw) * sx; out.y += 11.5; return out; } });
  // small motorboats
  const mboat = (c) => model(3, 3, 6, (V) => { V.box(0, 0, 0, 2, 0, 4, c); V.set(1, 0, 5, c); V.box(0, 1, 0, 2, 1, 3, 0xf7f7f2); V.box(1, 1, 1, 1, 1, 2, 0x6b4a2f); V.box(0, 1, 3, 2, 1, 3, 0x2a3d55 | NOJIT); V.set(1, 2, 0, 0x3a3a40); V.set(1, 1, 2, [0xff7ab8, 0x3fa7ff, 0xffd23f][c % 3]); });
  const MB = [
    { c: 0xe23b3b, f: (t, o) => { const a = PH(t); return o.set(-52 + 22 * Math.sin(a), WY, 130 + 6.5 * Math.sin(2 * a)); } },
    { c: 0xffc81a, f: (t, o) => { const a = PH(t) + 2.1; return o.set(6 + 14 * Math.cos(a), WY, 116 + 5.5 * Math.sin(2 * a)); } },
    { c: 0x18a8b0, f: (t, o) => { const a = -PH(t) + 1; return o.set(123 + 15 * Math.cos(a), WY, 76 + 15 * Math.sin(a)); } },
    { c: 0xff8a1f, f: (t, o) => { const a = PH(t) * 2 + 0.5; return o.set(118 + 9 * Math.sin(a), WY, 40 + 6 * Math.sin(a) * Math.cos(a) * 2); } },
    { c: 0xffffff, f: (t, o) => { const a = PH(t) + 0.7; return o.set(LAY.ws.x + 9.5 * Math.cos(a), WY, LAY.ws.z + 9.5 * Math.sin(a)); } },
  ];
  for (const b of MB) { const m = cloneModel(mboat(b.c)); dyn.add(m); updaters.push((t) => { b.f(t, _v); b.f(t + 0.04, _v2); m.position.copy(_v); m.position.y += 0.2; m.rotation.set(-0.08, Math.atan2(_v2.x - _v.x, _v2.z - _v.z), 0); }); WAKES.push({ n: 18, dt: 0.07, spread: 0.45, w0: 1.0, pos: b.f }); }
  // moored sailboats bobbing on Bay Lake
  const sail = (c) => model(3, 9, 6, (V) => { V.box(0, 0, 1, 2, 0, 4, 0xf7f7f2); V.set(1, 0, 5, 0xf7f7f2); V.set(1, 0, 0, 0xf7f7f2); V.box(1, 1, 3, 1, 8, 3, 0x6b4a2f); for (let y = 2; y <= 7; y++) for (let z = 3 - Math.floor((8 - y) / 2); z <= 2; z++) V.set(1, y, z, c); V.set(1, 3, 4, 0xffffff); V.set(1, 4, 4, 0xffffff); });
  [[108, 58, 0xffffff, 0.4], [136, 48, 0xff5a4d, 2.2], [112, 84, 0xffd23f, 4.0], [-66, 112, 0xffffff, 1.2], [12, 130, 0x3fa7ff, 3.1]].forEach(([x, z, c, ph], k) => { const m = cloneModel(sail(c)); dyn.add(m); updaters.push((t) => { m.position.set(x, WY + 0.2 + 0.2 * Math.sin(PH(t) * 3 + ph), z); m.rotation.set(0.05 * Math.sin(PH(t) * 3 + ph), ph + 0.15 * Math.sin(PH(t) + ph), 0.06 * Math.sin(PH(t) * 2 + ph)); }); });
})();
