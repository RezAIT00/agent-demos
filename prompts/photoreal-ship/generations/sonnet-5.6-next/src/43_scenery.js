// ---------------------------------------------------------------------------
// The world around her: a rocky headland with its lighthouse, gulls, an
// albatross soaring the swells and dolphins at the bow.
// ---------------------------------------------------------------------------
const LH_PERIOD = 9.0;     // two lenses, so a flash every four and a half seconds

function headlandHeight(x, z) {
  // a long spur, steep to seaward (+z), broken into buttresses and gullies
  const along = x / 210;
  const spine = Math.max(0, 1 - Math.pow(Math.abs(along), 2.6));
  const ridgeZ = -30 + 24 * vnoise2(x * 0.011, 0.3, 4) + 12 * vnoise2(x * 0.037, 1.7, 5);
  const dz = z - ridgeZ;
  const sea = dz > 0 ? Math.exp(-Math.pow(dz / (34 + 12 * vnoise2(x * 0.03, 2.2, 6)), 3.2)) : Math.exp(-Math.pow(dz / 95, 2.0));
  let h = (30 + 9 * vnoise2(x * 0.017, 0.9, 7)) * spine * sea;
  const rough = vnoise2(x * 0.071, z * 0.071, 8) * 3.6 + vnoise2(x * 0.19, z * 0.19, 9) * 1.5 + vnoise2(x * 0.47, z * 0.47, 10) * 0.55;
  h += rough * smooth(0.02, 0.3, spine * sea);
  // strata ledges
  h = lerp(h, Math.floor(h / 3.4) * 3.4 + 3.4 * smooth(0.55, 1.0, fract(h / 3.4)), 0.45);
  // the flat where the lighthouse stands, near the seaward point
  const pad = Math.exp(-Math.pow((x - 118) / 17, 4) - Math.pow((z - ridgeZ - 3) / 13, 4));
  h = lerp(h, 24.5, pad);
  return h - 4.5 + 3.0 * smooth(0.0, 0.12, spine * sea);
}

function buildLighthouse(G, base) {
  const M = (y) => mT(base.x, base.y + y, base.z);
  // tapering masonry tower on a battered plinth
  G.lathe([[5.4, -3], [5.1, 1.1], [4.55, 1.35], [4.5, 1.7]], 40, M(0), { mat: MAT.ROCK });
  G.lathe([[4.25, 1.7], [3.85, 6.0], [3.42, 12], [3.08, 18.4], [3.05, 19.2]], 48, M(0), { mat: MAT.MASONRY });
  for (const y of [1.72, 10.4, 19.2]) G.lathe([[0, -0.18], [lerp(4.4, 3.2, y / 19), -0.18], [lerp(4.55, 3.35, y / 19), 0], [lerp(4.4, 3.2, y / 19), 0.18]], 48, M(y), { mat: MAT.MASONRY, tint: [0.8, 0.78, 0.74] });
  // door and stair windows climbing round the tower
  G.box(0.25, 2.2, 1.2, M(2.9).multiply(mT(0, 0, 4.1)).multiply(new THREE.Matrix4().makeRotationY(Math.PI / 2)), { mat: MAT.VARNISH });
  for (let i = 0; i < 4; i++) {
    const a = 1.2 + i * 1.5, y = 5.5 + i * 3.7, r = lerp(4.2, 3.1, y / 19);
    const m = M(y).multiply(new THREE.Matrix4().makeRotationY(a)).multiply(mT(0, 0, r - 0.06));
    G.box(0.62, 0.95, 0.22, m, { mat: MAT.PLAIN, tint: [0.01, 0.012, 0.014], p1: 0.1 });
    for (const [sx, sy, dx, dy] of [[0.86, 0.13, 0, 0.54], [0.9, 0.16, 0, -0.56], [0.12, 0.98, -0.37, 0], [0.12, 0.98, 0.37, 0], [0.05, 0.95, 0, 0]]) G.box(sx, sy, 0.3, m.clone().multiply(mT(dx, dy, 0.03)), { mat: MAT.MASONRY, tint: [0.62, 0.6, 0.56] });
  }
  // corbelled gallery with its iron railing
  G.lathe([[3.05, 19.2], [3.1, 19.6], [3.75, 20.25], [4.25, 20.3], [4.25, 20.62], [3.9, 20.66], [0, 20.66]], 48, M(0), { mat: MAT.MASONRY, tint: [0.75, 0.73, 0.68] });
  for (let i = 0; i < 28; i++) { const a = i / 28 * TAU; const p = V3(base.x + Math.cos(a) * 4.05, base.y + 20.66, base.z + Math.sin(a) * 4.05); G.cyl(p, p.clone().add(V3(0, 1.12, 0)), 0.035, 0.03, 8, { mat: MAT.IRON }); G.add(new THREE.SphereGeometry(0.06, 8, 6), mT(p.x, p.y + 1.14, p.z), { mat: MAT.IRON }); G.add(new THREE.TorusGeometry(0.16, 0.017, 5, 14, Math.PI), mAt(V3(base.x + Math.cos(a) * 3.6, base.y + 19.93, base.z + Math.sin(a) * 3.6), 0, -a, -Math.PI / 2), { mat: MAT.IRON }); }
  for (const y of [21.78, 21.3, 20.92]) G.add(new THREE.TorusGeometry(4.05, y > 21.7 ? 0.045 : 0.022, 6, 80), mAt(V3(base.x, base.y + y, base.z), Math.PI / 2), { mat: MAT.IRON });
  // ---- the lantern room -------------------------------------------------
  G.lathe([[2.5, 20.66], [2.5, 21.55], [2.62, 21.62], [2.62, 21.72], [2.42, 21.75]], 32, M(0), { mat: MAT.PLAIN, tint: [0.04, 0.045, 0.05], p1: 0.45, p2: 0.6 });
  const gy0 = 21.75, gy1 = 24.35, gr = 2.4, N = 16;
  for (let i = 0; i < N; i++) {
    const a = i / N * TAU, b = (i + 1) / N * TAU;
    const P = (ang, y, r = gr) => V3(base.x + Math.cos(ang) * r, base.y + y, base.z + Math.sin(ang) * r);
    G.cyl(P(a, gy0), P(a, gy1), 0.055, 0.05, 8, { mat: MAT.BRASS, p1: 0.25 });
    // diagonal astragals crossing each pane
    G.cyl(P(a, gy0, gr + 0.01), P(b, gy1, gr + 0.01), 0.022, 0.022, 6, { mat: MAT.BRASS, p1: 0.18 });
    G.cyl(P(b, gy0, gr + 0.01), P(a, gy1, gr + 0.01), 0.022, 0.022, 6, { mat: MAT.BRASS, p1: 0.18 });
  }
  for (const y of [gy0, (gy0 + gy1) / 2, gy1]) G.add(new THREE.TorusGeometry(gr + 0.01, 0.05, 6, 64), mAt(V3(base.x, base.y + y, base.z), Math.PI / 2), { mat: MAT.BRASS, p1: 0.22 });
  // the Fresnel optic: stacked prism rings above and below the bull's-eye belt, on its pedestal
  G.lathe([[0.55, 20.66], [0.35, 21.3], [0.32, 21.95], [0.7, 22.05], [0, 22.07]], 24, M(0), { mat: MAT.BRASS, p1: 0.75 });
  for (let k = 0; k < 7; k++) { const y = 22.18 + k * 0.1, r = 0.55 + k * 0.058; G.add(new THREE.TorusGeometry(r, 0.032, 6, 40), mAt(V3(base.x, base.y + y, base.z), Math.PI / 2), { mat: MAT.LAMPGLASS, p1: EMIT.LIGHTHOUSE }); }
  G.lathe([[0.9, 22.9], [0.96, 23.05], [0.96, 23.35], [0.9, 23.5]], 40, M(0), { mat: MAT.LAMPGLASS, p1: EMIT.LIGHTHOUSE });
  for (let k = 0; k < 6; k++) { const y = 23.58 + k * 0.1, r = 0.9 - k * 0.07; G.add(new THREE.TorusGeometry(r, 0.032, 6, 40), mAt(V3(base.x, base.y + y, base.z), Math.PI / 2), { mat: MAT.LAMPGLASS, p1: EMIT.LIGHTHOUSE }); }
  for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; G.tube([V3(base.x + Math.cos(a) * 0.72, base.y + 22.08, base.z + Math.sin(a) * 0.72), V3(base.x + Math.cos(a) * 1.02, base.y + 23.2, base.z + Math.sin(a) * 1.02), V3(base.x + Math.cos(a) * 0.5, base.y + 24.2, base.z + Math.sin(a) * 0.5)], 0.028, 6, { mat: MAT.BRASS, p1: 0.85 }); }
  // copper dome, ventilator ball, vane and lightning conductor
  G.lathe([[2.78, 24.3], [2.82, 24.5], [2.5, 24.62], [2.2, 25.15], [1.55, 25.75], [0.8, 26.1], [0.28, 26.2], [0.26, 26.45]], 32, M(0), { mat: MAT.PLAIN, tint: [0.055, 0.135, 0.11], p1: 0.55, p2: 0.45 });
  for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; G.tube([[2.8, 24.48], [2.22, 25.17], [1.56, 25.77], [0.82, 26.12], [0.3, 26.22]].map(([r, y]) => V3(base.x + Math.cos(a) * r, base.y + y + 0.02, base.z + Math.sin(a) * r)), 0.035, 5, { mat: MAT.PLAIN, tint: [0.04, 0.1, 0.085], p1: 0.5, p2: 0.5 }); }
  G.add(new THREE.SphereGeometry(0.44, 20, 14), M(26.78), { mat: MAT.PLAIN, tint: [0.06, 0.14, 0.115], p1: 0.4, p2: 0.55 });
  G.cyl(V3(base.x, base.y + 27.1, base.z), V3(base.x, base.y + 28.9, base.z), 0.045, 0.02, 8, { mat: MAT.IRON });
  G.prism([V3(base.x - 0.1, base.y + 28.25, base.z), V3(base.x - 0.85, base.y + 28.45, base.z), V3(base.x - 0.85, base.y + 28.1, base.z)], V3(0, 0, 0.025), { mat: MAT.IRON });
  // keeper's cottage with a lit window
  const k = V3(base.x - 12.5, base.y - 0.4, base.z - 2.0);
  G.box(8.2, 3.3, 4.8, mT(k.x, k.y + 1.65, k.z), { mat: MAT.MASONRY, tint: [0.92, 0.9, 0.84], bevel: 0.08 });
  G.prism([V3(k.x - 4.35, k.y + 3.25, k.z - 2.65), V3(k.x - 4.35, k.y + 5.2, k.z), V3(k.x - 4.35, k.y + 3.25, k.z + 2.65)], V3(8.7, 0, 0), { mat: MAT.PLAIN, tint: [0.045, 0.043, 0.047], p1: 0.55 });
  G.box(0.6, 1.5, 0.6, mT(k.x + 2.6, k.y + 5.1, k.z), { mat: MAT.MASONRY, tint: [0.6, 0.45, 0.38] });
  for (const dx of [-2.3, 0.4, 2.7]) G.add(new THREE.PlaneGeometry(0.85, 1.05), mT(k.x + dx, k.y + 1.75, k.z + 2.43), { mat: MAT.WINDOWGLOW, p1: EMIT.WINDOW, uvScale: [0.85, 1.05] });
  // a low boundary wall along the cliff path
  for (let i = 0; i < 30; i++) { const x = base.x - 24 + i * 1.25; G.box(1.15, 0.75 + 0.15 * vnoise1(i * 0.9, 3), 0.55, mAt(V3(x, base.y + 0.05, base.z + 7.4 + 0.5 * vnoise1(i * 0.3, 5)), 0, 0.08 * vnoise1(i, 7)), { mat: MAT.ROCK, bevel: 0.14 }); }
}

function buildHeadland(mats) {
  const G = new Geo();
  const nx = 330, nz = 170, x0 = -235, x1 = 235, z0 = -150, z1 = 70;
  G.grid(nx, nz, (i, j) => {
    const x = lerp(x0, x1, i / nx), z = lerp(z0, z1, j / nz);
    const wob = vnoise2(x * 0.09, z * 0.09, 21) * 2.2;
    return { p: V3(x + wob, headlandHeight(x, z), z + vnoise2(x * 0.08, z * 0.08, 22) * 2.2), u: x, v: z };
  }, { mat: MAT.ROCK, flip: true });
  // fallen boulders and offshore rocks where the swell breaks
  const rnd = mulberry32(1203);
  const rock = (c, r, sq) => {
    const g = new THREE.IcosahedronGeometry(1, 4);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const v = V3().fromBufferAttribute(p, i);
      const n = 1 + 0.34 * vnoise3(v.x * 1.7 + c.x, v.y * 1.7, v.z * 1.7 + c.z, 31) + 0.14 * vnoise3(v.x * 4.6, v.y * 4.6 + c.x, v.z * 4.6, 32);
      v.multiplyScalar(n); v.y = Math.sign(v.y) * Math.pow(Math.abs(v.y), 0.8) * sq;
      p.setXYZ(i, v.x, v.y, v.z);
    }
    g.computeVertexNormals();
    G.add(g, new THREE.Matrix4().compose(c, new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd() * 0.4, rnd() * 6, rnd() * 0.4)), V3(r, r, r)), { mat: MAT.ROCK });
    g.dispose();
  };
  const surfPoints = [];
  for (let i = 0; i < 120; i++) {
    const x = -200 + rnd() * 400;
    let z = 65; while (z > -60 && headlandHeight(x, z) < 0.3) z -= 1.5;
    const r = 0.8 + Math.pow(rnd(), 2) * 5.2;
    const c = V3(x, -0.6 + rnd() * 1.6, z + rnd() * 9);
    rock(c, r, 0.55 + rnd() * 0.45);
    if (r > 1.6) surfPoints.push(V3(c.x, 0.3, c.z + r * 0.7));
  }
  for (const [x, z, r] of [[196, 44, 7.5], [212, 36, 4.4], [226, 22, 3.1], [150, 62, 3.6], [-120, 58, 4.8]]) { rock(V3(x, -0.4, z), r, 1.15); surfPoints.push(V3(x, 0.5, z + r * 0.9), V3(x + r * 0.9, 0.5, z)); }
  const padZ = -30 + 24 * vnoise2(118 * 0.011, 0.3, 4) + 12 * vnoise2(118 * 0.037, 1.7, 5) + 3;
  const lhBase = V3(118, 20.2, padZ);
  buildLighthouse(G, lhBase);
  return { G, lamp: V3(lhBase.x, lhBase.y + 23.2, lhBase.z), surfPoints };
}

// ---------------------------------------------------------------- creatures --
function loftBody(G, stations, seg, mat, colourFn, o = {}) {
  // stations: [x, halfW, halfH, yCentre]
  const xs = stations.map(s => s[0]);
  const c = [1, 2, 3].map(k => makeCurve(stations.map(s => [s[0], s[k]])));
  const n = 46;
  G.grid(seg, n, (i, j) => {
    const x = lerp(xs[0], xs[xs.length - 1], j / n), a = i / seg * TAU;
    const w = c[0](x), h = c[1](x), yc = c[2](x);
    const p = V3(x, yc + Math.sin(a) * h, Math.cos(a) * w);
    return { p, u: i * 0.05, v: j * 0.05, t: colourFn(Math.sin(a), x) };
  }, Object.assign({ mat, flip: true }, o));
}
// thin lifting surface through control sections [leading, trailing] with thickness
function blade(G, sections, thick, mat, topTint, botTint) {
  for (const [sgn, tint] of [[1, topTint], [-1, botTint]]) {
    G.grid(8, sections.length - 1, (i, j) => {
      const [le, te] = sections[j], v = i / 8;
      const p = V3().lerpVectors(le, te, v);
      const camber = Math.sin(Math.PI * Math.min(1, v * 1.25)) * thick * (1 - j / sections.length * 0.65);
      p.y += sgn * camber * (sgn > 0 ? 1 : 0.35);
      return { p, u: v, v: j * 0.1 };
    }, { mat, tint, flip: sgn < 0 });
  }
}

function albatrossGeos() {
  const white = [0.66, 0.65, 0.61], dark = [0.035, 0.03, 0.028];
  const body = new Geo();
  loftBody(body, [[-0.52, 0.012, 0.012, 0.02], [-0.36, 0.075, 0.055, 0.012], [-0.1, 0.125, 0.115, 0], [0.14, 0.115, 0.11, 0.004], [0.31, 0.062, 0.062, 0.03], [0.4, 0.064, 0.062, 0.045], [0.47, 0.035, 0.035, 0.036], [0.5, 0.018, 0.016, 0.03]], 20, MAT.FEATHER, (s, x) => (s > 0.62 && x < 0.22 && x > -0.25 ? [0.12, 0.1, 0.09] : x < -0.38 ? dark : white));
  body.tube([V3(0.48, 0.035, 0), V3(0.56, 0.024, 0), V3(0.615, 0.012, 0), V3(0.622, -0.012, 0)], t => 0.02 * (1 - t * 0.55), 10, { mat: MAT.PLAIN, tint: [0.62, 0.38, 0.22], p1: 0.4 });
  for (const s of [-1, 1]) body.add(new THREE.SphereGeometry(0.0095, 8, 6), mT(0.425, 0.068, s * 0.051), { mat: MAT.PLAIN, tint: [0.004, 0.003, 0.002], p1: 0.1 });
  blade(body, [[V3(-0.4, 0.02, -0.05), V3(-0.56, 0.015, -0.11)], [V3(-0.4, 0.022, 0), V3(-0.62, 0.018, 0)], [V3(-0.4, 0.02, 0.05), V3(-0.56, 0.015, 0.11)]], 0.006, MAT.FEATHER, dark, white);
  const wing = side => {
    const inner = new Geo(), outer = new Geo();
    blade(inner, [[V3(0.17, 0.03, side * 0.07), V3(-0.17, 0.02, side * 0.07)], [V3(0.16, 0.055, side * 0.42), V3(-0.1, 0.035, side * 0.42)], [V3(0.14, 0.06, side * 0.78), V3(-0.085, 0.04, side * 0.78)]], 0.022, MAT.FEATHER, dark, white);
    const st = [[V3(0.14, 0.0, 0), V3(-0.085, -0.02, 0)], [V3(0.07, 0.0, side * 0.35), V3(-0.12, -0.015, side * 0.35)], [V3(-0.02, -0.008, side * 0.65), V3(-0.18, -0.022, side * 0.65)], [V3(-0.13, -0.02, side * 0.9), V3(-0.215, -0.028, side * 0.9)], [V3(-0.25, -0.032, side * 1.02), V3(-0.262, -0.033, side * 1.02)]];
    blade(outer, st, 0.014, MAT.FEATHER, dark, [0.5, 0.49, 0.46]);
    return [inner.build(), outer.build()];
  };
  return { body: body.build(), L: wing(-1), R: wing(1) };
}

function dolphinGeo() {
  const back = [0.045, 0.055, 0.068], flank = [0.19, 0.2, 0.2], belly = [0.58, 0.58, 0.55];
  const colour = (s, x) => { const edge = s + 0.18 * Math.sin(x * 4.2 + 0.6) * (x > -0.6 ? 1 : 0); return edge > 0.22 ? back : edge > -0.35 ? flank : belly; };
  const parts = { fore: new Geo(), tail: new Geo() };
  loftBody(parts.fore, [[-0.24, 0.155, 0.19, 0], [0.12, 0.19, 0.215, 0.0], [0.5, 0.17, 0.19, 0.004], [0.78, 0.12, 0.14, 0.012], [0.93, 0.075, 0.082, 0.0], [1.02, 0.036, 0.034, -0.018], [1.16, 0.024, 0.02, -0.024], [1.2, 0.006, 0.005, -0.024]], 28, MAT.CREATURE, colour);
  blade(parts.fore, [[V3(0.2, 0.19, 0), V3(-0.18, 0.19, 0)], [V3(0.04, 0.34, 0), V3(-0.15, 0.31, 0)], [V3(-0.13, 0.43, 0), V3(-0.2, 0.415, 0)]], 0.0, MAT.CREATURE, back, back);
  for (const s of [-1, 1]) {
    blade(parts.fore, [[V3(0.52, -0.12, s * 0.12), V3(0.3, -0.13, s * 0.13)], [V3(0.36, -0.24, s * 0.3), V3(0.21, -0.23, s * 0.29)], [V3(0.18, -0.32, s * 0.43), V3(0.14, -0.31, s * 0.42)]], 0.012, MAT.CREATURE, back, flank);
    parts.fore.add(new THREE.SphereGeometry(0.014, 10, 8), mT(0.91, 0.012, s * 0.074), { mat: MAT.PLAIN, tint: [0.003, 0.003, 0.003], p1: 0.05 });
  }
  loftBody(parts.tail, [[-1.02, 0.016, 0.045, 0.0], [-0.86, 0.034, 0.068, 0], [-0.62, 0.072, 0.11, 0], [-0.4, 0.12, 0.16, 0], [-0.2, 0.157, 0.192, 0]], 24, MAT.CREATURE, colour);
  for (const s of [-1, 1]) blade(parts.tail, [[V3(-0.96, 0.0, 0), V3(-1.1, 0.0, 0)], [V3(-1.05, 0.004, s * 0.2), V3(-1.17, 0.002, s * 0.17)], [V3(-1.18, 0.008, s * 0.36), V3(-1.23, 0.006, s * 0.34)]], 0.014, MAT.CREATURE, back, flank);
  return { fore: parts.fore.build(), tail: parts.tail.build() };
}

class Scenery {
  constructor(app) { this.app = app; this.world = app.world; }
  build() {
    const world = this.world, mats = this.app.ship.mats;
    const hl = buildHeadland(mats);
    const mesh = new THREE.Mesh(hl.G.build(), mats.gbuf);
    mesh.matrixAutoUpdate = false;
    this.headland = world.add(mesh, { gbuf: mats.gbuf, shadow: null, cast: false, refl: false, parent: world.scene, cull: false });
    this.localLamp = hl.lamp; this.surfPoints = hl.surfPoints;
    const mk = geo => { const m = new THREE.Mesh(geo, mats.gbuf); m.matrixAutoUpdate = false; const item = world.add(m, { gbuf: mats.gbuf, shadow: mats.shadow, pshadow: null, parent: world.scene, cull: false, refl: false }); return item; };
    // two albatrosses
    const ag = albatrossGeos();
    this.albatross = [0, 1].map(() => ({ body: mk(ag.body), Li: mk(ag.L[0]), Lo: mk(ag.L[1]), Ri: mk(ag.R[0]), Ro: mk(ag.R[1]) }));
    // gulls reuse the bird at a smaller size with beating wings
    const gg = albatrossGeos();
    for (const g of [gg.body, gg.L[0], gg.L[1], gg.R[0], gg.R[1]]) { const t = g.attributes.tint; for (let i = 0; i < t.count; i++) { const v = t.getX(i); if (v < 0.2) t.setXYZ(i, 0.2, 0.21, 0.23); } }
    this.gulls = Array.from({ length: 14 }, () => ({ body: mk(gg.body), Li: mk(gg.L[0]), Lo: mk(gg.L[1]), Ri: mk(gg.R[0]), Ro: mk(gg.R[1]) }));
    const dg = dolphinGeo();
    this.dolphins = Array.from({ length: 4 }, () => ({ fore: mk(dg.fore), tail: mk(dg.tail) }));
  }

  // headland's place in the world: broad off the port side while she passes through the fog
  place(track) {
    const m = track.sample(31.0);
    this.origin = V3(m.x - 60, 0, m.z - 640);
    this.lampWorld = this.localLamp.clone().add(this.origin);
    // phase the optic so a beam crosses the ship as the camera finds her in the fog
    const sweepAt = t => { const s = track.sample(t); return Math.atan2(s.z - this.lampWorld.z, s.x - this.lampWorld.x); };
    this.phase = sweepAt(30.9) - 30.9 * TAU / LH_PERIOD;
  }
  beamDir(t) {
    const a = this.phase + t * TAU / LH_PERIOD;
    return V3(Math.cos(a), -0.028, Math.sin(a)).normalize();
  }

  poseBird(b, pos, vel, bank, flapIn, flapOut, scale, on) {
    for (const k in b) b[k].visible = on;
    if (!on) return;
    const fwd = vel.clone().normalize();
    const yaw = Math.atan2(-fwd.z, fwd.x), pitch = Math.asin(clamp(fwd.y, -1, 1));
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(bank, yaw, pitch, 'YZX'));
    const m = new THREE.Matrix4().compose(pos, q, V3(scale, scale, scale));
    b.body.mesh.matrix.copy(m);
    for (const [side, inner, outer] of [[-1, b.Li, b.Lo], [1, b.Ri, b.Ro]]) {
      const mi = m.clone().multiply(mT(0, 0.03, side * 0.07)).multiply(new THREE.Matrix4().makeRotationX(-side * flapIn)).multiply(mT(0, -0.03, -side * 0.07));
      inner.mesh.matrix.copy(mi);
      outer.mesh.matrix.copy(mi).multiply(mT(0, 0.06, side * 0.78)).multiply(new THREE.Matrix4().makeRotationX(-side * flapOut));
    }
  }

  update(t, W, d, m, cam, shipM) {
    if (!this.origin) this.place(this.app.director.track);
    const rel = V3(this.origin.x - m.x, 0, this.origin.z - m.z);
    const live = !d.film;
    // in the live view the land stays put at a believable distance
    const anchor = live ? V3(-330 + 130 * Math.sin(t * 0.006), 0, -740 + 90 * Math.cos(t * 0.0043)) : rel;
    this.headland.mesh.matrix.makeTranslation(anchor.x, 0, anchor.z);
    this.headland.visible = anchor.length() < 4200;
    this.lampPos = this.localLamp.clone().add(anchor);
    const dir = this.beamDir(t);
    this.dir = dir;
    // optic brightness: blinding when a beam points at the lens
    const toCam = cam.position.clone().sub(this.lampPos).normalize();
    const align = Math.max(Math.abs(toCam.x * dir.x + toCam.z * dir.z) / Math.max(Math.hypot(toCam.x, toCam.z) * Math.hypot(dir.x, dir.z), 1e-3), 0);
    const dark = Math.max(env.nightF, smooth(2200, 600, W.vis), smooth(0.5, 0.85, W.overcast));
    const on = (d.lights ? d.lights.lighthouse : true) ? 1 : 0;
    this.on = on * dark;
    U.uEmit.value[EMIT.LIGHTHOUSE].set(1.0, 0.9, 0.7).multiplyScalar(on * dark * (4.0 + 140 * Math.pow(align, 700)));
    // surf: tell the sea where the rocks are
    U.uSurfA.value.set(anchor.x, anchor.z, 1, 0);

    // ---- albatrosses: dynamic soaring ------------------------------------
    // climbing into the wind, wheeling at the top, then a long downwind dive into the next trough
    const fair = (1 - smooth(0.2, 0.55, W.overcast)) * smooth(800, 3000, W.vis) * (1 - env.nightF);
    const soar = (tt, c, R, T, ph) => {
      const a = (tt / T) * TAU + ph;
      const wx = Math.cos(W.windDir * DEG), wz = Math.sin(W.windDir * DEG);
      const alongW = Math.sin(a) * R, across = Math.sin(a * 0.5 + 0.7) * R * 1.7;
      const y = 2.2 + 5.5 * Math.pow(0.5 - 0.5 * Math.cos(a + 1.25), 1.3);
      return V3(c.x + wx * alongW - wz * across, y, c.z + wz * alongW + wx * across);
    };
    const paths = [
      { c: V3(-168, 0, -62), R: 17, T: 9.5, ph: 1.2, from: 0.0, to: 8.0 },
      { c: V3(31, 0, 31), R: 9, T: 10.5, ph: 3.7, from: 8.0, to: 12.2 },
    ];
    this.albatross.forEach((b, i) => {
      const p = paths[i];
      const on_ = d.film ? t >= p.from && t < p.to : fair > 0.5;
      const c = d.film ? p.c : V3(i ? 45 : -75, 0, i ? 38 : -50), T = d.film ? p.T : p.T * 2.1;
      const R = d.film ? p.R : p.R * 2.2;
      const a0 = soar(t, c, R, T, p.ph), a1 = soar(t + 0.12, c, R, T, p.ph), a2 = soar(t + 0.24, c, R, T, p.ph);
      const v0 = a1.clone().sub(a0), v1 = a2.clone().sub(a1);
      const turn = (v0.x * v1.z - v0.z * v1.x) / Math.max(v0.lengthSq(), 1e-4);
      const flex = 0.06 * Math.sin(t * 2.1 + i * 3) + 0.03 * fbm1(t * 3.3 + i, 91, 2);
      this.poseBird(b, a0, v0, clamp(turn * 6.5, -1.05, 1.05), flex + 0.05, -flex * 0.7 - 0.07, 1.55, on_);
    });
    // ---- gulls about the headland -------------------------------------------
    const near = anchor.length() < 1500 && (d.film ? t > 26 && t < 35.2 : true);
    this.gulls.forEach((g, i) => {
      const h1 = ihash(i * 17 + 3), h2 = ihash(i * 29 + 11), h3 = ihash(i * 41 + 5);
      const centre = i < 4 && d.film ? V3(14 + i * 7, 21 + i * 2.4, -30 - i * 9) : this.lampPos.clone().add(V3(-40 + h1 * 90, -8 + h2 * 14, 18 + h3 * 40));
      const rad = i < 4 ? 8 + h2 * 9 : 14 + h2 * 30, sp = (i % 2 ? 1 : -1) * (0.32 + h3 * 0.26);
      const at = tt => V3(centre.x + Math.cos(tt * sp + h1 * 9) * rad, centre.y + Math.sin(tt * 0.7 + h2 * 9) * 2.2, centre.z + Math.sin(tt * sp + h1 * 9) * rad * 0.7);
      const p0 = at(t), v = at(t + 0.1).sub(p0);
      const beat = smooth(-0.1, 0.5, Math.sin(t * 0.8 + i * 1.7));
      const f = Math.sin(t * 17 + i * 2.3) * 0.62 * beat + 0.08 * (1 - beat);
      this.poseBird(g, p0, v, -sp * 0.55, f, f * 0.55 - 0.14, 0.62, near && W.wind < 30);
    });
    // ---- dolphins riding the bow wave in the fair-weather run ---------------
    const dolOn = d.film ? t >= 8.0 && t < 13.9 : (fair > 0.6 && W.wind > 6 && W.wind < 15);
    this.splashes = [];
    this.dolphins.forEach((dl, i) => {
      dl.fore.visible = dl.tail.visible = dolOn;
      if (!dolOn) return;
      const per = 2.05 + i * 0.23, off = i * 0.71 + 0.35;
      const base = [[34.5, 8.6], [31.0, 11.4], [37.5, 5.9], [25.5, 12.8]][i];
      const phase = tt => fract((tt + off) / per);
      const path = tt => {
        const u = phase(tt);
        // out of the water for the first part of each cycle, then a shallow dive
        const air = u < 0.42 ? Math.sin(Math.PI * u / 0.42) : 0;
        const dive = u >= 0.42 ? -Math.sin(Math.PI * (u - 0.42) / 0.58) : 0;
        const y = -0.28 + air * (1.15 + 0.35 * ihash(i)) + dive * 0.75;
        return V3(base[0] + 1.7 * Math.sin(tt * 0.31 + i * 2) + u * 0.3, y, base[1] + 0.9 * Math.sin(tt * 0.43 + i));
      };
      const sea = this.app.waves.height(m.x + base[0], m.z + base[1], t, d.focus, 2);
      const p0 = path(t), p1 = path(t + 0.03);
      const vx = m.speed + (p1.x - p0.x) / 0.03, vy = (p1.y - p0.y) / 0.03;
      const pitch = Math.atan2(vy, Math.max(vx, 2.5));
      p0.y += sea;
      const q = new THREE.Quaternion().setFromAxisAngle(V3(0, 0, 1), pitch * 0.92);
      const M0 = new THREE.Matrix4().compose(p0, q, V3(1.08, 1.08, 1.08));
      const stroke = Math.sin(t * 11.5 + i * 2) * (phase(t) < 0.42 ? 0.1 : 0.24);
      dl.fore.mesh.matrix.copy(M0).multiply(new THREE.Matrix4().makeRotationZ(-stroke * 0.12));
      dl.tail.mesh.matrix.copy(M0).multiply(mT(-0.22, 0, 0)).multiply(new THREE.Matrix4().makeRotationZ(stroke)).multiply(mT(0.22, 0, 0));
      // note the latest exit and entry so the sea can break there
      const k = Math.floor((t + off) / per);
      for (const [u, s] of [[0.005, 0.20], [0.41, 0.34]]) {
        const te = (k + u) * per - off;
        for (const tt of [te, te - per]) { const age = t - tt; if (age >= 0 && age < 1.5) { const p = path(tt); this.splashes.push({ age, strength: s, x: p.x - m.speed * age * 0.9, y: sea + 0.05, z: p.z, seed: tt * 13.7 + i }); } }
      }
    });
    for (const it of [...this.albatross, ...this.gulls, ...this.dolphins]) for (const k in it) it[k].mesh.matrixWorldNeedsUpdate = true;
  }
}
