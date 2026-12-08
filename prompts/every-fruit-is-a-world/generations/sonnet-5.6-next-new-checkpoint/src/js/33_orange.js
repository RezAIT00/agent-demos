// ---------------------------------------------------------------- BLOOD ORANGE (Citrus sinensis 'Moro'): sunset dunes and a white citadel
const ORANGE = { R: 35, H: 34, peel: 1.7, wall: 29.0, core: 6.8, n: 11 };
const OR_MEMB = (() => { const r = rng(1111); return Array.from({ length: ORANGE.n }, (_, i) => (i + r.range(-0.12, 0.12)) / ORANGE.n * TAU - Math.PI); })();
const orangeOutline = (a) => [Math.cos(a) * ORANGE.R * (1 + 0.007 * Math.sin(3 * a + 1)), Math.sin(a) * ORANGE.R * (1 + 0.007 * Math.cos(4 * a))];
const orMembAngle = (k, r) => OR_MEMB[k] + 0.035 * Math.sin(r * 0.23 + k * 2.1);
function orMemb(x, z) {
  const r = Math.hypot(x, z), a = Math.atan2(z, x);
  let d = 99;
  for (let k = 0; k < ORANGE.n; k++) d = Math.min(d, angDist(a, orMembAngle(k, r)) * Math.max(r, 3));
  return d;
}
// juice vesicles (~6 x 2 mm) pointing in from the segment wall: each becomes a dune
const OR_VES = (() => {
  const r = rng(808), out = [];
  for (let k = 0; k < ORANGE.n; k++) {
    const a0 = OR_MEMB[k], a1 = k + 1 < ORANGE.n ? OR_MEMB[k + 1] : OR_MEMB[0] + TAU;
    for (let ring = 0; ring < 7; ring++) {
      const rr = ORANGE.wall - 2.2 - ring * 3.0 + r.range(-0.5, 0.5);
      if (rr < ORANGE.core + 1.6) continue;
      const m = Math.max(1, Math.round(((a1 - a0) * rr - 1.6) / 2.2));
      for (let i = 0; i < m; i++) {
        const a = lerp(a0, a1, (i + 0.5 + r.range(-0.2, 0.2) + (ring % 2 ? 0.2 : -0.2)) / m);
        const x = Math.cos(a) * rr, z = Math.sin(a) * rr;
        const dir = a + r.range(-0.18, 0.18);
        out.push({ x, z, c: Math.cos(dir), s: Math.sin(dir), L: r.range(2.4, 3.6), W: r.range(0.95, 1.35), h: r.range(1.1, 2.3), red: sat(fbm2(x * 0.11 + 5, z * 0.11, 3) * 2.2 + 0.45 + r.range(-0.2, 0.2)) });
      }
    }
  }
  return out;
})();
const OR_GRID = (() => {
  const cell = 4, g = new Map();
  for (const v of OR_VES) {
    for (let j = Math.floor((v.z - 4) / cell); j <= Math.floor((v.z + 4) / cell); j++)
      for (let i = Math.floor((v.x - 4) / cell); i <= Math.floor((v.x + 4) / cell); i++) {
        const key = i * 1000 + j; if (!g.has(key)) g.set(key, []); g.get(key).push(v);
      }
  }
  return (x, z) => g.get(Math.floor(x / cell) * 1000 + Math.floor(z / cell)) || [];
})();
function orDune(x, z) {
  let best = 0, red = 0.5, second = 0;
  for (const v of OR_GRID(x, z)) {
    const dx = x - v.x, dz = z - v.z;
    const u = (dx * v.c + dz * v.s) / v.L;
    let w = (-dx * v.s + dz * v.c) / v.W;
    // dunes lean: gentle windward side, steep slip face
    w = w < 0.35 ? (w - 0.35) / 1.35 : (w - 0.35) / 0.65;
    const q = 1 - Math.abs(u) ** 2.4 - Math.abs(w) ** 1.35;
    const h = q > 0 ? v.h * Math.pow(q, 0.8) : 0;
    if (h > best) { second = best; best = h; red = v.red; } else if (h > second) second = h;
  }
  return [best, red, second];
}
const OR_POOLS = (() => {
  const out = [];
  for (let k = 0; k < ORANGE.n; k += 2) {
    const a0 = OR_MEMB[k], a1 = k + 1 < ORANGE.n ? OR_MEMB[k + 1] : OR_MEMB[0] + TAU;
    const a = (a0 + a1) / 2, rr = 12.6;
    out.push({ x: Math.cos(a) * rr, z: Math.sin(a) * rr, a, r: 2.2 });
  }
  return out;
})();
function orangeHeight(x, z) {
  const r = Math.hypot(x, z), a = Math.atan2(z, x);
  const dm = orMemb(x, z);
  const [d] = orDune(x, z);
  let h = -2.7 + d + 0.12 * noise2(x * 1.3, z * 1.3) + 0.35 * noise2(x * 0.19, z * 0.19);
  const ridge = 2.7 + 0.45 * noise2(x * 0.45, z * 0.45);
  for (const q of OR_POOLS) { const d2 = Math.hypot((x - q.x) * Math.cos(q.a) * 0.72 + (z - q.z) * Math.sin(q.a) * 0.72, -(x - q.x) * Math.sin(q.a) + (z - q.z) * Math.cos(q.a)); h = lerp(h, -2.55, smooth(q.r + 0.7, q.r - 0.4, d2)); }
  h = lerp(h, ridge - 0.25 * Math.min(1, dm / 0.5), smooth(1.55, 0.55, dm));
  const wallR = ORANGE.wall + 0.45 * noise2(a * 23, 4);
  h = lerp(h, 3.3 + 0.4 * noise2(x * 0.6, z * 0.6), smooth(wallR - 1.0, wallR + 0.5, r));
  h = lerp(h, 2.4, smooth(ORANGE.R - 2.2, ORANGE.R - 1.5, r));
  h = lerp(h, 0.0, smooth(ORANGE.R - 1.0, ORANGE.R - 0.05, r));
  const core = ORANGE.core + 0.35 * noise2(a * 7, 1);
  return lerp(h, 2.9 + 0.15 * noise2(x * 0.8, z * 0.8), smooth(core + 0.9, core - 0.5, r));
}

function orangeFaceMaterial(mask) {
  return makeMaterial({
    name: 'orangeFlesh',
    uniforms: { uMask: { value: mask } },
    fragmentPars: 'uniform sampler2D uMask;',
    surface: `
      vec2 p = vUv;
      float r = length(p), a = atan(p.y, p.x);
      vec4 m = texture(uMask, p / 72.0 + 0.5);
      float dune = m.r, red = m.g, dm = m.b, gap = m.a;
      vec3 sandA = vec3(0.98, 0.30, 0.004), sandB = vec3(0.45, 0.002, 0.012), sandC = vec3(0.85,0.055,0.008);
      float rd = sat(red + (fbm(vec3(p*0.5, 2.0))-0.5)*0.8 + smoothstep(3.5, 1.0, dm)*0.35);
      vec3 col = mix(sandA, sandC, smoothstep(0.15, 0.55, rd));
      col = mix(col, sandB, smoothstep(0.55, 0.9, rd));
      col *= 0.86 + 0.28*vnoise(vec3(p*3.5, 0.0));
      // wind ripples across the dunes
      float rip = sin(dot(p, vec2(0.82, 0.57))*9.0 + fbm3o(vec3(p*0.8, 1.0))*7.0);
      col = mix(col, col*vec3(1.35,1.5,1.2) + vec3(0.05,0.012,0.0), smoothstep(0.5, 1.0, dune/2.1)*0.55);
      col *= mix(0.62, 1.05, smoothstep(0.0, 1.1, dune));
      col = mix(col, col*vec3(0.45,0.2,0.3), gap*0.8);
      // grains and juice cells
      vec3 gr = voronoi2(p*7.5);
      col *= 0.9 + 0.2*gr.z;
      // white pith: the ridges between segments, the ring under the peel, and the hub
      float ridge = smoothstep(1.35, 0.8, dm + (vnoise(vec3(p*2.4,0.0))-0.5)*0.5);
      float ring = smoothstep(${(ORANGE.wall - 0.9).toFixed(1)}, ${(ORANGE.wall + 0.1).toFixed(1)}, r + (vnoise(vec3(p*1.7,3.0))-0.5)*0.9);
      float core = smoothstep(${(ORANGE.core + 0.7).toFixed(1)}, ${(ORANGE.core - 0.2).toFixed(1)}, r);
      float pith = max(max(ridge, ring), core);
      vec3 fib = voronoi3(vObj*2.2);
      vec3 white = mix(vec3(0.88,0.70,0.50), vec3(0.95,0.88,0.72), fbm(vObj*0.9)) * (0.82 + 0.3*smoothstep(0.05,0.3,fib.y-fib.x));
      white = mix(white, vec3(0.80,0.12,0.06), smoothstep(0.62,0.85,fbm(vec3(p*0.7,8.0)))*0.55*(1.0-core));
      // paving on top of the ridges
      float up = smoothstep(0.75, 0.95, s.Ng.y);
      float path = smoothstep(0.38, 0.22, dm) * up * (1.0 - core) * (1.0 - ring);
      white = mix(white, vec3(0.62,0.40,0.20) * (0.75 + 0.5*step(0.12, voronoi2(p*4.2).y - voronoi2(p*4.2).x)), path);
      col = mix(col, white, pith);
      // the peel in section, with oil glands
      float peel = smoothstep(${(ORANGE.R - ORANGE.peel - 0.5).toFixed(1)}, ${(ORANGE.R - ORANGE.peel + 0.1).toFixed(1)}, r + (vnoise(vec3(p*2.0,5.0))-0.5)*0.5);
      vec3 gl = voronoi2(vec2(a*38.0, r*0.95));
      vec3 pc = mix(vec3(0.98,0.27,0.004), vec3(0.55,0.015,0.004), smoothstep(0.45,0.8,fbm(vec3(a*5.0, r*0.2, 0.0))));
      pc = mix(pc, vec3(1.0,0.55,0.06), smoothstep(0.34,0.18,gl.x)*step(0.35,gl.z)*smoothstep(${(ORANGE.R - 1.6).toFixed(1)}, ${(ORANGE.R - 0.8).toFixed(1)}, r));
      col = mix(col, pc, peel);
      s.albedo = col;
      s.rough = mix(mix(0.40, 0.75, pith), 0.35, peel);
      float bh = rip*0.035*(1.0-pith)*(1.0-peel) + (1.0-gr.x)*0.03 + pith*(1.0-peel)*(fib.x*0.22 + vnoise(vObj*5.0)*0.07) - peel*smoothstep(0.3,0.1,gl.x)*0.1;
      s.N = bumpNormal(s.Ng, vWPos, bh, 1.0);
      float wet = (1.0 - pith)*(1.0 - peel);
      s.coat = 0.55*wet + 0.7*peel; s.coatRough = mix(0.16, 0.08, peel);
      s.coatN = bumpNormal(s.Ng, vWPos, (1.0-gr.x)*0.05, 1.0);
      s.trans = 0.65*wet + 0.2*pith; s.transColor = mix(col*vec3(1.6,0.9,0.5), vec3(0.8,0.6,0.35), pith);
      s.wrap = 0.35;
      // crystals of sugar glinting like sand
      s.emissive = col*0.045*wet + vec3(1.0,0.65,0.3)*step(0.965, gr.z)*smoothstep(0.3,0.08,gr.x)*wet*0.45;
    `,
  });
}
function bloodPeelMaterial() {
  return makeMaterial({
    name: 'bloodPeel',
    surface: `
      vec3 p = vObj;
      float blush = smoothstep(0.42, 0.72, fbm(p*0.055 + 3.0));
      vec3 col = mix(vec3(0.95,0.24,0.002), vec3(0.50,0.012,0.006), blush);
      col *= 0.9 + 0.2*fbm3o(p*0.4);
      vec3 gl = voronoi3(p*1.15);
      col = mix(col, col*0.62, smoothstep(0.32, 0.12, gl.x));
      s.albedo = col; s.rough = 0.4;
      float bh = smoothstep(0.05, 0.45, gl.x)*0.2 + vnoise(p*4.0)*0.02;
      s.N = bumpNormal(s.Ng, vWPos, bh, 1.0);
      s.coat = 0.55; s.coatRough = 0.12; s.coatN = s.N;
      s.trans = 0.12; s.transColor = col; s.wrap = 0.2;
    `,
  });
}

// ---------- buildings of white stone
function domeGeom(r, color, rough = 0.2, metal = 0) {
  const prof = [[r * 1.0, 0], [r * 1.07, r * 0.32], [r * 0.98, r * 0.66], [r * 0.72, r * 0.98], [r * 0.34, r * 1.22], [r * 0.1, r * 1.42], [r * 0.03, r * 1.62], [0.001, r * 1.66]];
  return merged([
    paintFn(latheGeom(prof, 28), (x, y, z) => C3(color).multiplyScalar(0.85 + 0.15 * Math.abs(Math.sin(Math.atan2(z, x) * 8))), [rough, 0, 0.8, 0.04]),
    paint(xform(cyl(r * 0.03, r * 0.015, r * 0.55, 6), { p: [0, r * 1.55, 0] }), C3('#ffc94a'), [0.2, 0, 1, 0.4]),
    paint(xform(sphereG(r * 0.09, 8, 6), { p: [0, r * 2.05, 0] }), C3('#ffc94a'), [0.2, 0, 1, 0.4]),
  ]);
}
function citadelTower(r, h, dome, { win = true } = {}) {
  const white = C3('#fbf3e4'), trim = C3('#e8b86a');
  const parts = [paint(cyl(r * 1.04, r, h, 16), white, [0.7, 0.1, 0.1, 0])];
  parts.push(paint(xform(cyl(r * 1.22, r * 1.22, h * 0.045, 16), { p: [0, h * 0.97, 0] }), trim, [0.6, 0, 0.2, 0]));
  parts.push(paint(xform(cyl(r * 1.1, r * 1.1, h * 0.03, 16), { p: [0, h * 0.6, 0] }), white, [0.6, 0, 0.2, 0]));
  if (win) for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU + r * 3;
    for (const y of [0.38, 0.76]) parts.push(paint(xform(new THREE.BoxGeometry(r * 0.3, h * 0.1, r * 0.12), { p: [Math.cos(a) * r * 0.99, h * y, Math.sin(a) * r * 0.99], r: [0, Math.PI / 2 - a, 0] }), C3('#ffb347'), [0.3, 0, 0.5, 2.2]));
  }
  parts.push(xform(domeGeom(r * 1.02, dome), { p: [0, h * 1.01, 0] }));
  return merged(parts);
}
function buildCitadel(root, baseY) {
  const r = rng(555), parts = [];
  const white = C3('#fbf1de');
  // curtain wall with merlons and gate towers
  const Rw = ORANGE.core - 0.55;
  for (let i = 0; i < 44; i++) {
    const a = (i / 44) * TAU;
    if (i % 22 === 5) continue;
    const x = Math.cos(a) * Rw, z = Math.sin(a) * Rw;
    parts.push(paint(xform(new THREE.BoxGeometry(0.3, 1.15, Rw * TAU / 44 * 1.04), { p: [x, 0.55, z], r: [0, -a, 0] }), white, [0.75, 0.1, 0, 0]));
    for (const o of [-0.22, 0.22]) parts.push(paint(xform(new THREE.BoxGeometry(0.32, 0.22, 0.2), { p: [x - Math.sin(a) * o, 1.22, z + Math.cos(a) * o], r: [0, -a, 0] }), white, [0.75, 0.1, 0, 0]));
  }
  const domes = ['#ffb81c', '#0aa8a4', '#1d5fd6', '#ffb81c', '#d6246a', '#0aa8a4'];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + 0.45;
    parts.push(xform(citadelTower(0.48, r.range(2.1, 2.9), domes[i]), { p: [Math.cos(a) * Rw, 0, Math.sin(a) * Rw] }));
  }
  // the palace
  parts.push(paint(xform(new THREE.BoxGeometry(3.4, 1.5, 3.4), { p: [0, 0.75, 0] }), white, [0.7, 0.1, 0.1, 0]));
  parts.push(paint(xform(new THREE.BoxGeometry(3.6, 0.14, 3.6), { p: [0, 1.52, 0] }), C3('#e8b86a'), [0.6, 0, 0.2, 0]));
  for (let s = 0; s < 4; s++) for (let i = -2; i <= 2; i++) {
    const g = merged([
      paint(xform(new THREE.BoxGeometry(0.3, 0.62, 0.06), { p: [i * 0.62, 0.52, 1.71] }), C3('#ffb347'), [0.3, 0, 0.5, i % 2 ? 1.6 : 2.6]),
      paint(xform(sphereG(0.15, 10, 6), { p: [i * 0.62, 0.83, 1.71], s: [1, 1, 0.2] }), C3('#ffb347'), [0.3, 0, 0.5, 2]),
    ]);
    parts.push(xform(g, { r: [0, (s * Math.PI) / 2, 0] }));
  }
  parts.push(paint(xform(cyl(1.35, 1.25, 1.5, 24), { p: [0, 1.55, 0] }), white, [0.7, 0.1, 0.1, 0]));
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; parts.push(paint(xform(new THREE.BoxGeometry(0.2, 0.5, 0.08), { p: [Math.cos(a) * 1.28, 2.3, Math.sin(a) * 1.28], r: [0, Math.PI / 2 - a, 0] }), C3('#ffa83a'), [0.3, 0, 0.5, 2.4])); }
  parts.push(xform(domeGeom(1.38, '#ffb81c', 0.18), { p: [0, 3.05, 0] }));
  for (const [sx, sz, c] of [[1, 1, '#0aa8a4'], [1, -1, '#1d5fd6'], [-1, 1, '#1d5fd6'], [-1, -1, '#0aa8a4']]) parts.push(xform(citadelTower(0.34, 3.7, c, { win: false }), { p: [sx * 1.95, 0, sz * 1.95] }));
  // lesser houses between palace and wall
  for (let i = 0; i < 34; i++) {
    const a = r.range(0, TAU), rr = r.range(2.9, Rw - 0.6);
    const x = Math.cos(a) * rr, z = Math.sin(a) * rr, w = r.range(0.55, 0.95), h = r.range(0.55, 1.25);
    parts.push(paint(xform(new THREE.BoxGeometry(w, h, w), { p: [x, h / 2, z], r: [0, -a, 0] }), C3(r.pick(['#fbf1de', '#f6dcc0', '#fde9d2'])), [0.75, 0.1, 0, 0]));
    if (r() < 0.55) parts.push(xform(domeGeom(w * 0.46, r.pick(['#ffffff', '#0aa8a4', '#ff7a1c', '#ffffff'])), { p: [x, h, z] }));
    else parts.push(paint(xform(new THREE.BoxGeometry(w * 1.12, 0.09, w * 1.12), { p: [x, h, z], r: [0, -a, 0] }), C3('#d9a45c'), [0.7, 0, 0, 0]));
    parts.push(paint(xform(new THREE.BoxGeometry(0.16, 0.3, 0.04), { p: [x + Math.cos(a) * (w / 2 + 0.01), h * 0.45, z + Math.sin(a) * (w / 2 + 0.01)], r: [0, Math.PI / 2 - a, 0] }), C3('#ff9a2e'), [0.3, 0, 0.4, 1.8]));
  }
  const m = new THREE.Mesh(merged(parts), propMaterial({ grain: 9, name: 'citadel', side: THREE.DoubleSide }));
  m.position.y = baseY;
  root.add(m);
}
function tentGeom(a, b) {
  const A = C3(a), B = C3(b);
  const cone = new THREE.ConeGeometry(1.15, 1.15, 12, 3, true);
  cone.translate(0, 0.95, 0);
  const wall = new THREE.CylinderGeometry(1.0, 1.05, 0.45, 12, 1, true, 0.5, TAU - 1.0);
  wall.translate(0, 0.2, 0);
  const stripe = (x, y, z) => (Math.floor((Math.atan2(z, x) / TAU + 1) * 12) % 2 ? A : B);
  return merged([
    paintFn(cone.toNonIndexed(), (x, y, z) => stripe(x * 0.999, y, z * 0.999), [0.8, 0.5, 0, 0.05]),
    paintFn(wall, stripe, [0.8, 0.5, 0, 0.12]),
    paint(xform(cyl(0.035, 0.035, 0.45, 5), { p: [0, 1.45, 0] }), C3('#5a3a20'), [0.8, 0, 0, 0]),
    paint(xform(new THREE.BoxGeometry(0.4, 0.22, 0.02), { p: [0.22, 1.76, 0] }), A, [0.8, 0.4, 0, 0.1]),
  ]);
}

function buildOrangeWorld(root, fx) {
  const r = rng(2121), H = orangeHeight;
  const ground = (x, z, l = 0) => V3(x, H(x, z) + l, z);
  buildCitadel(root, 2.65);

  // gardens: orange trees, palms and flower beds around the citadel foot
  const trees = [], fruitDots = [], palms = [], flowers = [];
  for (let i = 0; i < 46; i++) {
    const a = r.range(0, TAU), rr = i < 20 ? r.range(2.8, ORANGE.core - 1.0) : r.range(ORANGE.core + 0.1, ORANGE.core + 1.3);
    const x = Math.cos(a) * rr, z = Math.sin(a) * rr, s = r.range(0.38, 0.6);
    const y = (rr < ORANGE.core - 0.6 ? 2.75 : H(x, z)) + s * 0.9;
    trees.push({ p: V3(x, y, z), s, tint: C3(r.pick(['#1f7a22', '#3d9a1c', '#146a38'])), ph: r.range(0, 6) });
    for (let k = 0; k < 6; k++) fruitDots.push({ p: V3(x + r.range(-0.7, 0.7) * s, y + r.range(0.1, 0.75) * s, z + r.range(-0.7, 0.7) * s), s: 0.075, tint: C3('#ff8c00') });
    if (i % 5 === 0) palms.push({ p: V3(x + 0.5, y - s * 0.9 - 0.1, z + 0.3), q: orient(V3(r.range(-0.2, 0.2), 1, r.range(-0.2, 0.2)), r.range(0, 6)), s: r.range(2.2, 3.4), tint: WHITE, ph: r.range(0, 6) });
  }
  for (let i = 0; i < 260; i++) {
    const a = r.range(0, TAU), rr = r.range(ORANGE.core - 0.9, ORANGE.core + 0.5);
    flowers.push({ p: V3(Math.cos(a) * rr, 2.9 + r.range(-0.1, 0.1), Math.sin(a) * rr), r: [0, r.range(0, 6), 0], s: r.range(0.08, 0.15), tint: C3(r.pick(['#ff2f6d', '#b455ff', '#ffffff', '#ff4d3d', '#ffd21c'])), ph: 0 });
  }
  const leaf = leafPropMaterial({ name: 'orLeaf' });
  root.add(instanced(crownGeom(500, { leaves: 340, leaf: 0.24, lumps: 7 }), leaf, trees, { attrs: TINT_ATTR }));
  root.add(instanced(palmGeom(9), leaf, palms, { attrs: TINT_ATTR }));
  root.add(instanced(paint(sphereG(1, 8, 6), WHITE, [0.4, 0.3, 0.5, TINTED]), propMaterial({ grain: 9 }), fruitDots, { attrs: TINT_ATTR }));
  root.add(instanced(flowerGeom(5, 0.5), propMaterial({ side: THREE.DoubleSide, grain: 20, name: 'orFlower' }), flowers, { attrs: TINT_ATTR }));

  // turquoise oasis pools in the valleys and a canal ringing the white city
  const water = { deep: '#04597a', scatter: '#35e6d4', absorb: [0.7, 0.12, 0.08], depth: 0.8, waveAmp: 0.6, mirror: 0.12 };
  const pools = [];
  for (const q of OR_POOLS) {
    pools.push(gridSurface(40, 5, (u, v) => {
      const t = u * TAU, rr = v * q.r * (1 + 0.12 * noise2(Math.cos(t) * 2 + q.x, Math.sin(t) * 2 + q.z));
      const lx = Math.cos(t) * rr / 0.72, lz = Math.sin(t) * rr;
      return V3(q.x + lx * Math.cos(q.a) - lz * Math.sin(q.a), -2.15, q.z + lx * Math.sin(q.a) + lz * Math.cos(q.a));
    }));
  }
  pools.push(gridSurface(120, 3, (u, v) => { const t = u * TAU, rr = ORANGE.core - 1.55 + v * 1.15; return V3(Math.cos(t) * rr, 3.1, Math.sin(t) * rr); }, { closedU: true }));
  const pg = mergeGeoms(pools);
  addWaterAttrs(pg, () => 0.0, () => 0.7);
  const pm = new THREE.Mesh(pg, waterMaterial(Object.assign({ name: 'oasisWater' }, water)));
  pm.layers.set(1); root.add(pm);
  const banks = [], bankPalms = [];
  const oGreen = ['#2f9a1c', '#56b822', '#147a34', '#8cc41e'];
  for (const q of OR_POOLS) {
    for (let i = 0; i < 90; i++) {
      const t = r.range(0, TAU), rr = q.r * r.range(1.02, 1.62);
      const lx = Math.cos(t) * rr / 0.72, lz = Math.sin(t) * rr;
      const x = q.x + lx * Math.cos(q.a) - lz * Math.sin(q.a), z = q.z + lx * Math.sin(q.a) + lz * Math.cos(q.a);
      if (orMemb(x, z) < 0.9) continue;
      banks.push({ p: ground(x, z, -0.05), r: [0, r.range(0, 6), 0], s: r.range(0.45, 0.95), tint: C3(r.pick(oGreen)), ph: r.range(0, 6) });
      if (i % 9 === 0) bankPalms.push({ p: ground(x, z, -0.1), q: orient(V3(r.range(-0.3, 0.3), 1, r.range(-0.3, 0.3)), r.range(0, 6)), s: r.range(2.4, 3.8), tint: WHITE, ph: r.range(0, 6) });
    }
  }
  // palm groves marching along the foot of every pith ridge
  for (let k = 0; k < ORANGE.n; k++) {
    for (let rr = 9.5; rr < 27; rr += 1.25) {
      for (const side of [-1, 1]) {
        if (r() < 0.3) continue;
        const a = orMembAngle(k, rr) + side * r.range(1.45, 2.2) / rr;
        const x = Math.cos(a) * rr, z = Math.sin(a) * rr;
        if (r() < 0.22) bankPalms.push({ p: ground(x, z, -0.1), q: orient(V3(r.range(-0.3, 0.3), 1, r.range(-0.3, 0.3)), r.range(0, 6)), s: r.range(2.2, 3.4), tint: WHITE, ph: r.range(0, 6) });
        else banks.push({ p: ground(x, z, -0.05), r: [0, r.range(0, 6), 0], s: r.range(0.45, 0.95), tint: C3(r.pick(oGreen)), ph: r.range(0, 6) });
      }
    }
  }
  root.add(instanced(fernGeom(63, 11), leaf, banks, { attrs: TINT_ATTR }));
  root.add(instanced(palmGeom(14), leaf, bankPalms, { attrs: TINT_ATTR }));

  // tents, fires, caravans in the wedge valleys
  const tents = [0, 1, 2].map((i) => tentGeom(['#7a1fb0', '#0a8f96', '#d4145a'][i], ['#fff3da', '#ffd23a', '#ffe9c8'][i]));
  const tl = [[], [], []], glows = [], fires = [], people = [], camels = [], rest = [], lanterns = [], posts = [];
  const warm = new THREE.Color(1.0, 0.42, 0.1);
  const cloths = ['#1fb6ff', '#ffd23a', '#ffffff', '#8a2fc0', '#12a06a'];
  for (let k = 0; k < ORANGE.n; k++) {
    const a0 = orMembAngle(k, 20), a1 = k + 1 < ORANGE.n ? orMembAngle(k + 1, 20) : orMembAngle(0, 20) + TAU;
    const am = (a0 + a1) / 2;
    const at = (rr, off = 0) => { const a = am + off / rr; return ground(Math.cos(a) * rr, Math.sin(a) * rr); };
    if (k % 2 === 0) {
      const rr = r.range(18, 24.5);
      for (let i = 0; i < 3; i++) {
        const p = at(rr + (i - 1) * 2.6, r.range(-2.2, 2.2));
        tl[(k + i) % 3].push({ p: p.add(V3(0, -0.3, 0)), r: [0, r.range(0, 6), 0], s: r.range(0.78, 1.05), tint: WHITE });
        glows.push({ p: p.clone().add(V3(0, 0.55, 0)), r: 1.3, c: warm.clone().multiplyScalar(0.28) });
      }
      const f = at(rr + 1.2, r.range(-0.8, 0.8)).add(V3(0, 0.3, 0));
      fires.push({ p: f, s: [0.22, 0.5, 0.22], tint: WHITE });
      glows.push({ p: f.clone().add(V3(0, 0.2, 0)), r: 1.8, c: warm.clone().multiplyScalar(0.55) });
      for (let i = 0; i < 4; i++) { const an = i * 1.6 + k; const p = ground(f.x + Math.cos(an) * 1.0, f.z + Math.sin(an) * 1.0); people.push({ path: [p], speed: 0, phase: i, tint: C3(r.pick(cloths)), yaw: Math.atan2(Math.sin(an), -Math.cos(an)), s: 0.85 }); }
      for (let i = 0; i < 2; i++) rest.push({ path: [at(rr - 3.6 - i * 2, r.range(-1.6, 1.6)).add(V3(0, -0.25, 0))], speed: 0, phase: 0, tint: C3(r.pick(cloths)), yaw: r.range(0, 6), s: 0.8 });
    } else {
      // a caravan walking in toward the white city
      for (let i = 0; i < 5; i++) {
        const path = [];
        for (let q = 0; q <= 12; q++) { const rr = lerp(26.5, 11.5, q / 12) - 0 + i * 0.0; path.push(at(clamp(rr + (i - 2) * 2.4, 9.5, 27.5), 1.1 * Math.sin(q * 0.55 + k))); }
        camels.push({ path, speed: 1.15, phase: i * 0.0 + k, tint: C3(r.pick(cloths)), s: 0.78 });
      }
    }
  }
  const tentMat = propMaterial({ grain: 8, name: 'tent', side: THREE.DoubleSide });
  tents.forEach((g, i) => root.add(instanced(g, tentMat, tl[i], { attrs: TINT_ATTR })));
  root.add(instanced(paint(new THREE.ConeGeometry(1, 2, 8), C3('#ff8a14'), [0.5, 0.5, 0, 7]), propMaterial({ grain: 12, name: 'fire' }), fires, { attrs: TINT_ATTR, cast: false }));
  const cw = new Walkers(camelGeom({ rider: true, cloth: '#5a1f9a' }), peopleMaterial({ name: 'orCamel' }), camels);
  const cr = new Walkers(camelGeom({ rider: false, cloth: '#0a8f96' }), peopleMaterial({ name: 'orCamelR' }), rest);
  root.add(cw.mesh, cr.mesh); fx.updaters.push(cw);

  // people and lamps along the paved ridges
  for (let k = 0; k < ORANGE.n; k++) {
    const pt = (rr) => { const a = orMembAngle(k, rr); return ground(Math.cos(a) * rr, Math.sin(a) * rr, 0.02); };
    for (let i = 0; i < 3; i++) {
      const r0 = r.range(8.5, 22);
      people.push({ path: [pt(r0), pt(r0 + 2), pt(r0 + 4.2)], speed: r.range(0.7, 1.2), phase: r.range(0, 6), tint: C3(r.pick(cloths)), s: 0.82 });
    }
    for (let rr = 10; rr < 28; rr += 5.6) {
      const p = pt(rr);
      posts.push({ p, s: [0.7, 1.15, 0.7], tint: C3('#6a4a2a') });
      lanterns.push({ p: p.clone().add(V3(0, 1.28, 0)), tint: WHITE });
      glows.push({ p: p.clone().add(V3(0, 1.28, 0)), r: 0.75, c: warm.clone().multiplyScalar(0.4) });
    }
  }
  const pw = new Walkers(personGeom({ hat: 'turban' }), peopleMaterial(), people);
  root.add(pw.mesh); fx.updaters.push(pw);
  root.add(instanced(paint(cyl(0.07, 0.05, 1, 5), WHITE, [0.85, 0, 0, TINTED]), propMaterial({ grain: 6 }), posts, { attrs: TINT_ATTR }));
  root.add(instanced(lanternGeom('#ff9a2e', 0.14, 5), propMaterial({ grain: 20, name: 'orLantern' }), lanterns, { attrs: TINT_ATTR, cast: false }));
  root.add(glowSprites(glows, glowMaterial(1.0)));

  // beads of juice
  const dew = [];
  for (let i = 0; i < 620; i++) {
    const a = r.range(0, TAU), rr = r() < 0.35 ? r.range(29, 34.5) : r.range(ORANGE.core + 1, 28);
    const x = Math.cos(a) * rr, z = Math.sin(a) * rr;
    const size = Math.pow(r(), 2.4) * 0.42 + 0.06;
    dew.push({ p: V3(x, H(x, z) + size * 0.15, z), n: hfNormal(H, x, z), r: size });
  }
  root.add(dewDrops(dew, dewMaterial('#ffd2a0')));
}

function buildOrange(scene, opts) {
  const f = new SplitFruit(Object.assign({ name: 'orange', H: ORANGE.H, R: ORANGE.R }, opts));
  const mask = bakeMask(640, 36, 36, (x, z) => {
    const [d, red, second] = orDune(x, z);
    const gap = d < 0.35 ? 1 - d / 0.35 : smooth(0.5, 0.95, second / (d + 1e-3)) * 0.7;
    return [d, red, Math.min(6, orMemb(x, z)), gap];
  });
  const face = new THREE.Mesh(faceGeom(orangeOutline, orangeHeight, 300, 640), orangeFaceMaterial(mask));
  const peel = bloodPeelMaterial();
  const shell = [
    new THREE.Mesh(skinGeom(orangeOutline, ORANGE.H, { noise: 0.008, seed: 4, tipFlat: 0.93 }), peel),
    new THREE.Mesh(gridSurface(240, 3, (u, v) => { const [ox, oz] = orangeOutline(u * TAU); return V3(ox, lerp(orangeHeight(ox, oz), -0.05, v), oz); }, { closedU: true, flip: true }), peel),
  ];
  const fx = { updaters: [] };
  const world = new THREE.Group();
  buildOrangeWorld(world, fx);
  attachHalves(scene, f, { shell, face: [face], world });
  f.fx = fx;
  return f;
}
