// ───────────────────────────── Spaceship Earth ─────────────────────────────
const SE = { x: 78, z: -78, r: 22.5, y: 35 };

function buildSpaceshipEarth() {
  // the geodesic skin is real geometry: every facet of a frequency-8 icosphere is raised into a 3-sided pyramid
  const base = new THREE.IcosahedronGeometry(1, 7);
  const bp = base.attributes.position;
  const pos = [], col = [], seed = [];
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), m = new THREE.Vector3(), g = new THREE.Vector3();
  const rng = makeRng(501);
  const tone = new THREE.Color();
  for (let i = 0; i < bp.count; i += 3) {
    a.fromBufferAttribute(bp, i); b.fromBufferAttribute(bp, i + 1); c.fromBufferAttribute(bp, i + 2);
    g.copy(a).add(b).add(c).divideScalar(3);
    m.copy(g).normalize().multiplyScalar(SE.r + 1.02);
    const verts = [a, b, c].map((p) => p.clone().lerp(g, 0.045).normalize().multiplyScalar(SE.r));
    const v = rng.range(-0.035, 0.035);
    const sd = rng();
    for (let k = 0; k < 3; k++) {
      const p = verts[k], q = verts[(k + 1) % 3];
      const f = [0.97, 0.84, 0.70][k] + v;
      tone.setRGB(f * 0.955, f * 0.99, f * 1.045, THREE.SRGBColorSpace);
      for (const t of [p, q, m]) { pos.push(t.x, t.y, t.z); col.push(tone.r, tone.g, tone.b); seed.push(sd + k * 0.01); }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setAttribute('aSeed', new THREE.Float32BufferAttribute(seed, 1));
  geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.74, roughness: 0.3, flatShading: true });
  mat.envMap = scene.environment;
  mat.envMapIntensity = 0.98;
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = U.uTime;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aSeed; varying float vSeed; varying vec3 vLocal;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSeed = aSeed; vLocal = position;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uTime; varying float vSeed; varying vec3 vLocal;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        {
          float hy = vLocal.y / ${SE.r.toFixed(2)};
          // violet-magenta uplighting climbing the lower hemisphere
          float up = smoothstep(0.15, -0.95, hy);
          vec3 hue = mix(vec3(0.55, 0.12, 0.95), vec3(1.0, 0.2, 0.55), 0.5 + 0.5 * sin(atan(vLocal.z, vLocal.x) * 2.0 + uTime * 0.5235988));
          totalEmissiveRadiance += hue * up * up * 0.25;
          // travelling glints on individual facets
          float tw = fract(vSeed * 7.31 + uTime / 12.0 * (1.0 + floor(fract(vSeed * 13.7) * 3.0)));
          float on = step(0.93, fract(vSeed * 91.7));
          totalEmissiveRadiance += vec3(1.7, 1.35, 1.1) * on * pow(max(0.0, 1.0 - abs(tw - 0.5) * 16.0), 2.0);
        }`);
  };
  const ball = new THREE.Mesh(geo, mat);
  ball.position.set(SE.x, SE.y, SE.z);
  ball.rotation.y = 0.35;
  ball.castShadow = true; ball.receiveShadow = true;
  scene.add(ball);
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(SE.r - 0.22, 7), new THREE.MeshStandardMaterial({ color: 0x4a5270, metalness: 0.5, roughness: 0.55 }));
  core.position.copy(ball.position); core.rotation.copy(ball.rotation);
  core.castShadow = true;
  scene.add(core);

  // ── legs, collar and entrance plaza (voxel) ──
  const v = new Vox(0.5);
  const WHITE = 0xe9ecf4, SHADE = 0xb9c0d4;
  const U2 = 2; // voxels per unit
  for (let k = 0; k < 3; k++) {
    const am = (k / 3) * TAU + Math.PI / 2;
    for (const s of [-1, 1]) {
      const af = am + s * 0.4, at = am + s * 0.2;
      const foot = [Math.cos(af) * 18.5 * U2, 0, Math.sin(af) * 18.5 * U2];
      const head = [Math.cos(at) * 12.2 * U2, (SE.y - SE.r * 0.83) * U2, Math.sin(at) * 12.2 * U2];
      v.capsule(foot, head, 3.7, 2.7, J(WHITE, 0.05));
      v.capsule([foot[0] * 1.0, 0, foot[2]], [foot[0] * 0.96, 3, foot[2] * 0.96], 5.2, 4.4, J(SHADE, 0.06));
    }
    // cross brace between the pair
    const y = 12;
    const p1 = [Math.cos(am - 0.33) * 16 * U2, y, Math.sin(am - 0.33) * 16 * U2], p2 = [Math.cos(am + 0.33) * 16 * U2, y, Math.sin(am + 0.33) * 16 * U2];
    v.capsule(p1, p2, 1.5, 1.5, SHADE);
  }
  const collarY = Math.round((SE.y - SE.r * 0.84) * U2);
  v.cyl(0, 0, collarY - 2, collarY + 1, 25.5, J(SHADE, 0.05), 0, 20.5);
  v.cyl(0, 0, collarY - 3, collarY - 2, 24.5, 0xb98cff, M.NEON, 22.8);
  // central pavilion under the sphere
  v.cyl(0, 0, 0, 2, 17, J(0xd9d4e4, 0.05));
  v.cyl(0, 0, 2, 9, 11, (x, y, z) => { const an = Math.atan2(z, x); return fract(an * 24 / TAU) < 0.3 ? 0xf2f2fa : jit(0x6a7fc8, 0.1, x, y, z); });
  v.cyl(0, 0, 3, 8, 11.2, (x, y, z) => { const an = Math.atan2(z, x); return fract(an * 24 / TAU) > 0.34 ? 0xa8e4ff : null; }, M.WINDOW, 10.2);
  v.cyl(0, 0, 9, 11, 13.5, WHITE);
  v.cyl(0, 0, 11, 12, 12, 0x7fd8ff, M.NEON, 10.5);
  v.cyl(0, 0, 11, 14, 9, SHADE);
  // entrance steps facing the front
  v.box(-7, 0, 14, 7, 2, 24, J(0xe3dde9, 0.05));
  v.box(-5, 2, 10, 5, 7, 12, 0xffd9a0, M.WINDOW);
  // ring of planters and flag masts
  for (let k = 0; k < 28; k++) {
    const an = (k / 28) * TAU;
    const x = Math.cos(an) * 49, z = Math.sin(an) * 49;
    const wx = SE.x + x * 0.5, wz = SE.z + z * 0.5;
    if (!isLandCell(Math.floor(wx), Math.floor(wz)) || isWaterCell(Math.floor(wx), Math.floor(wz))) continue;
    if (k % 2) {
      v.cyl(x, z, 0, 2, 3, 0xcfc4dc);
      v.ellipsoid(x, 3.5, z, 2.8, 2.4, 2.8, PAL([0x3f9a40, 0x2f8236, 0xff5aa8], 0.15), M.FOLIAGE);
    } else {
      v.box(Math.floor(x), 0, Math.floor(z), Math.floor(x) + 1, 10, Math.floor(z) + 1, 0xdfe3ee, M.METAL);
      v.box(Math.floor(x), 10, Math.floor(z), Math.floor(x) + 1, 12, Math.floor(z) + 1, [0xff6fb5, 0x6fd6ff, 0xffd45e, 0x9d7bff][k % 4], M.NEON);
    }
  }
  addStatic(v, [SE.x, 0, SE.z]);
  for (let k = 0; k < 6; k++) {
    const an = (k / 6) * TAU + 0.3;
    addLight(SE.x + Math.cos(an) * 14, 3, SE.z + Math.sin(an) * 14, k % 2 ? 0xa267ff : 0x5ec8ff, 17, 0.95);
  }
  addLight(SE.x, 9, SE.z + 10, 0xffc080, 13, 0.7);
}

// ───────────────────────────── World Showcase pavilions ─────────────────────────────
function buildShowcase() {
  const GOLD = 0xf3bf4a, LIT = 0xffc66a;
  const place = (x, z, fn, scale = 0.5) => { const v = new Vox(scale); fn(v); addStatic(v, [x, 0, z]); };

  // red five-storey pagoda
  place(146.5, -47, (v) => {
    v.box(-10, 0, -10, 10, 3, 10, J(0xb7aea2, 0.12));
    let y = 3;
    for (let i = 0; i < 5; i++) {
      const h = 7 - i;
      v.box(-h, y, -h, h, y + 5, h, J(0xd33a2e, 0.07));
      for (const [px, pz] of [[-h, -h], [h - 1, -h], [-h, h - 1], [h - 1, h - 1]]) v.box(px, y, pz, px + 1, y + 5, pz + 1, 0xf6e2c0);
      for (let q = -h + 2; q < h - 2; q += 3) { v.box(q, y + 1, h - 1, q + 2, y + 4, h, LIT, M.WINDOW); v.box(h - 1, y + 1, q, h, y + 4, q + 2, LIT, M.WINDOW); v.box(-h, y + 1, q, -h + 1, y + 4, q + 2, LIT, M.WINDOW); }
      y += 5;
      const e = h + 4;
      v.box(-e, y, -e, e, y + 1, e, J(0x24594c, 0.1));
      v.box(-e + 2, y + 1, -e + 2, e - 2, y + 2, e - 2, J(0x2f6f5e, 0.1));
      v.box(-h, y + 2, -h, h, y + 3, h, J(0x24594c, 0.1));
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        const cx = sx > 0 ? e - 1 : -e, cz = sz > 0 ? e - 1 : -e;
        v.set(cx, y + 1, cz, GOLD, M.GOLD);
        v.set(cx + sx, y + 1, cz + sz, 0x2f6f5e); v.set(cx + sx, y + 2, cz + sz, GOLD, M.GOLD);
        v.set(cx, y - 1, cz, 0xffa238, M.LAMP);
      }
      v.box(-e, y - 1, -e, e, y, e, (xx, yy, zz) => ((xx === -e || xx === e - 1 || zz === -e || zz === e - 1) && ((xx + zz) & 1) ? 0xf2c14e : null), M.GOLD);
      y += 3;
    }
    v.box(-1, y, -1, 1, y + 12, 1, GOLD, M.GOLD);
    for (let i = 0; i < 4; i++) v.box(-2, y + 2 + i * 2, -2, 2, y + 3 + i * 2, 2, GOLD, M.GOLD);
  });
  addLight(146.5, 5, -40, 0xff7a40, 12, 0.9);

  // stepped stone pyramid with summit temple
  place(137.5, -71, (v) => {
    const stone = (x, y, z) => jit(y % 5 === 4 ? 0xcdbb95 : hash3(x >> 1, y, z >> 1) < 0.22 ? 0x8f8368 : 0xab9d7e, 0.12, x, y, z);
    for (let i = 0; i < 6; i++) v.box(-17 + i * 2.3, i * 5, -15 + i * 2.1, 17 - i * 2.3, i * 5 + 5, 15 - i * 2.1, stone);
    for (let y = 0; y < 30; y++) {
      const z = Math.round(17 - (y / 30) * 13.5);
      v.box(-4, y, z - 3, 4, y + 1, z, J(y % 2 ? 0xe0d0aa : 0xc9b78f, 0.08));
      v.box(-6, y, z - 3, -4, y + 2, z + 1, J(0xb5a281, 0.08)); v.box(4, y, z - 3, 6, y + 2, z + 1, J(0xb5a281, 0.08));
    }
    v.box(-6, 30, -5, 6, 37, 4, J(0xc4ad84, 0.1));
    v.box(-2, 30, 3, 2, 35, 4, 0xffa23c, M.WINDOW);
    v.box(-7, 37, -6, 7, 38, 5, J(0xb4472f, 0.08));
    v.box(-5, 38, -3, 5, 39, 2, J(0xc4ad84, 0.1));
    for (let x = -4; x < 5; x += 2) v.box(x, 39, -1, x + 1, 42, 0, J(0x2e8f86, 0.1));
    for (const x of [-18, 17]) { v.box(x, 0, 14, x + 2, 4, 16, 0x6e6450); v.box(x, 4, 14, x + 2, 6, 16, 0xff9a30, M.FLICKER); }
  });
  addLight(137.5, 5, -60.5, 0xff9438, 12, 1.0);

  // Moorish gate with a horseshoe arch and tiled minaret
  place(115.5, -76, (v) => {
    const wall = (x, y, z) => jit(y % 6 === 0 ? 0xd49670 : 0xe5ab82, 0.07, x, y, z);
    v.box(-14, 0, -4, 8, 24, 4, wall);
    const cy = 12, r = 6.6;
    for (let y = 0; y < 24; y++)
      for (let x = -14; x < 8; x++) {
        const dx = x + 0.5 + 3, dy = y + 0.5 - cy, d = Math.hypot(dx, dy);
        const hole = d < r || (y < cy && Math.abs(dx) < r * 0.78);
        const ring = d < r + 2.1 || (y < cy && Math.abs(dx) < r * 0.78 + 2.1);
        if (hole) { for (let z = -4; z < 4; z++) v.del(x, y, z); v.set(x, y, -4, y < 5 ? 0xff9040 : 0xffbe6a, M.SOFT); }
        else if (ring) v.set(x, y, 3, ((x + y) & 1) ? 0x1fb4ae : (d < r + 1.1 ? 0xf7e7c4 : 0x2a62c4), M.SOFT);
      }
    v.box(-15, 19, 3, 9, 21, 5, (x, y) => (((x >> 1) + y) & 1 ? 0x21a89e : 0xf5e2ba));
    for (let x = -14; x < 8; x += 3) { v.box(x, 24, -4, x + 2, 26, 4, wall); v.box(x, 26, -3, x + 1, 27, 3, wall); }
    v.box(9, 0, -5, 19, 42, 5, wall);
    for (const y of [12, 24, 36]) v.box(8, y, -6, 20, y + 2, 6, (x, yy, z) => (((x + z) >> 1) & 1 ? 0x1f9f96 : 0xf3e3c0));
    for (const y of [16, 28]) { v.box(13, y, 4, 15, y + 6, 5, LIT, M.WINDOW); v.box(18, y, -1, 19, y + 6, 1, LIT, M.WINDOW); }
    v.box(11, 42, -3, 17, 49, 3, wall);
    v.box(13, 43, 2, 15, 47, 3, LIT, M.WINDOW);
    v.hip(10, 49, -4, 18, 4, 7, J(0x1e8a6e, 0.12));
    v.box(13, 56, -1, 15, 62, 1, GOLD, M.GOLD);
    for (const y of [57, 59, 61]) v.box(12, y, -2, 16, y + 1, 2, GOLD, M.GOLD);
  });
  addLight(113.5, 4, -70, 0xffa050, 13, 1.0);

  // half-timbered village with a little clock tower
  place(142, -27, (v) => {
    const BEAM = 0x4a2c1e;
    const house = (x0, z0, w, d, h, roofC, wallC) => {
      v.box(x0, 0, z0, x0 + w, h, z0 + d, J(wallC, 0.04));
      const zf = z0 + d;
      for (const y of [0, Math.floor(h / 2), h - 1]) v.box(x0, y, zf - 1, x0 + w, y + 1, zf, BEAM);
      for (let x = x0; x < x0 + w; x += 4) v.box(x, 0, zf - 1, x + 1, h, zf, BEAM);
      v.box(x0 + w - 1, 0, zf - 1, x0 + w, h, zf, BEAM);
      for (let x = x0; x + 4 <= x0 + w; x += 4) {
        if (hash3(x, z0, 1) < 0.5) v.line([x + 0.5, h / 2 + 0.5, zf - 0.5], [x + 3.5, h - 1.2, zf - 0.5], BEAM);
        else v.box(x + 1, Math.floor(h / 2) + 2, zf - 1, x + 3, h - 2, zf, LIT, M.WINDOW);
        v.box(x + 1, 2, zf - 1, x + 3, 5, zf, LIT, M.WINDOW);
        v.box(x + 1, 1, zf, x + 3, 2, zf + 1, PAL([0xff4a5e, 0x3f9a40], 0.2), M.FOLIAGE);
      }
      const rh = Math.ceil(w / 2) + 3;
      for (let i = 0; i < rh; i++) {
        const half = (w / 2 + 1.5) * (1 - i / rh), c = x0 + w / 2;
        const aa = Math.round(c - half), bb = Math.max(Math.round(c + half), aa + 1);
        v.box(aa, h + i, z0 - 1, bb, h + i + 1, z0 + d + 1, J(i % 2 ? shade(roofC, 0.86) : roofC, 0.1));
        if (bb - aa > 4) { v.box(aa + 2, h + i, zf - 1, bb - 2, h + i + 1, zf, J(wallC, 0.04)); if (i % 4 === 0) v.box(aa + 2, h + i, zf - 1, bb - 2, h + i + 1, zf, BEAM); }
      }
      v.box(x0 + 2, h + 2, z0 + 2, x0 + 4, h + rh, z0 + 4, J(0x9a4a36, 0.1));
    };
    house(-17, -6, 12, 11, 14, 0xb23b2e, 0xf6ead2);
    house(-4, -9, 10, 12, 18, 0x6a3a44, 0xf2dcb4);
    house(7, -3, 11, 10, 12, 0xc04a30, 0xfaf2e2);
    v.box(-8, 0, -14, 0, 30, -6, J(0xe9ddc6, 0.06));
    v.box(-8, 20, -7, 0, 21, -6, BEAM);
    for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) if (x * x + y * y <= 5) v.set(x - 4, 25 + y, -6, x === 0 && y >= 0 ? BEAM : 0xfff0c0, x === 0 && y >= 0 ? 0 : M.WINDOW);
    for (let i = 0; i < 16; i++) { const w = 5 * (1 - i / 16); v.box(Math.round(-4 - w), 30 + i, Math.round(-10 - w), Math.round(-4 + w) || -3, 31 + i, Math.round(-10 + w), J(0x365a74, 0.1)); }
    v.box(-4, 46, -10, -3, 51, -9, GOLD, M.GOLD);
  });
  addLight(142, 4, -20, 0xffb35c, 13, 0.9);

  // campanile
  place(108, -31.5, (v) => {
    v.box(-5, 0, -5, 5, 34, 5, (x, y, z) => jit(y % 4 === 0 ? 0xd9a58c : 0xbd5a3e, 0.09, x, y, z));
    for (const y of [8, 18]) v.box(-1, y, 4, 1, y + 6, 5, LIT, M.WINDOW);
    v.box(-6, 34, -6, 6, 36, 6, 0xf5ecdc);
    v.box(-5, 36, -5, 5, 43, 5, 0xf5ecdc);
    for (const x of [-4, -1, 2]) { v.box(x, 37, 4, x + 2, 41, 5, 0xffb054, M.WINDOW); v.box(4, 37, x, 5, 41, x + 2, 0xffb054, M.WINDOW); v.box(-5, 37, x, -4, 41, x + 2, 0xffb054, M.WINDOW); }
    v.box(-6, 43, -6, 6, 45, 6, 0xf5ecdc);
    v.hip(-5, 45, -5, 5, 5, 13, J(0x3f8f7a, 0.1));
    v.box(-1, 58, -1, 1, 63, 1, GOLD, M.GOLD);
  });

  // little iron lattice tower
  place(101.5, -56, (v) => {
    const IRON = 0x8a6248;
    const H = 44;
    const hw = (y) => 1 + 10 * Math.pow(1 - y / H, 2.1);
    for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]])
      for (let y = 0; y < H - 1; y++) v.capsule([sx * hw(y), y, sz * hw(y)], [sx * hw(y + 1), y + 1, sz * hw(y + 1)], 0.9, 0.9, J(IRON, 0.1));
    for (const y of [0, 5, 11, 17, 23, 29, 35]) {
      const a = hw(y), b = hw(y + 6);
      for (const s of [1, -1]) {
        v.line([-a, y, s * a], [b, y + 6, s * b], IRON); v.line([a, y, s * a], [-b, y + 6, s * b], IRON);
        v.line([s * a, y, -a], [s * b, y + 6, b], IRON); v.line([s * a, y, a], [s * b, y + 6, -b], IRON);
      }
    }
    for (const [y, e] of [[11, 2], [24, 1.5]]) { const w = Math.round(hw(y) + e); v.box(-w, y, -w, w, y + 1, w, 0xa57a58); for (let q = -w; q < w; q += 2) { v.set(q, y - 1, w - 1, 0xffd070, M.LAMP); v.set(w - 1, y - 1, q, 0xffd070, M.LAMP); } }
    v.box(-2, H - 1, -2, 2, H + 2, 2, IRON);
    v.box(-1, H + 2, -1, 0, H + 8, 0, IRON);
    v.set(-1, H + 8, -1, 0xfff4c0, M.HOT);
  });
  addLight(101.5, 3, -56, 0xffc060, 9, 0.9);

  // torii standing in the lagoon
  place(138, -49, (v) => {
    const RED = 0xe0402c;
    for (const x of [-6, 5]) v.box(x, -4, 0, x + 2, 15, 2, J(RED, 0.06));
    v.box(-8, 11, 0, 9, 13, 2, RED);
    v.box(-10, 15, -1, 11, 17, 3, RED);
    v.box(-11, 17, -1, 12, 18, 3, 0x2c2430);
    v.set(-11, 18, 0, 0x2c2430); v.set(11, 18, 0, 0x2c2430);
    v.box(-1, 13, 0, 1, 15, 2, GOLD, M.GOLD);
  });

  // promenade lamps and blossom trees around the water
  const lamps = new Vox(0.5);
  for (let k = 0; k < 22; k++) {
    const a = (k / 22) * TAU + 0.13;
    const x = WSL.x + Math.cos(a) * (WSL.rx + 2.1), z = WSL.z + Math.sin(a) * (WSL.rz + 2.1);
    if (isWaterCell(Math.floor(x), Math.floor(z)) || !isLandCell(Math.floor(x), Math.floor(z))) continue;
    const vx = Math.round(x * 2), vz = Math.round(z * 2);
    lamps.box(vx, 0, vz, vx + 1, 6, vz + 1, 0x35405c);
    lamps.box(vx, 6, vz, vx + 1, 8, vz + 1, k % 2 ? 0xffcf74 : 0xff9ad0, M.LAMP);
    addLight(x, 4, z, k % 2 ? 0xffb860 : 0xff80c0, 6, 0.8);
  }
  addStatic(lamps);
  maskCircle(146.5, -47, 7); maskCircle(137.5, -71, 11); maskRect(107, -81, 127, -71); maskRect(132, -35, 152, -20);
  maskCircle(108, -31.5, 5); maskCircle(101.5, -56, 7); maskCircle(WSL.x, WSL.z, WSL.rx + 4.5, 2);
}
BUILDERS.push(['spaceshipEarth', buildSpaceshipEarth], ['showcase', buildShowcase]);
