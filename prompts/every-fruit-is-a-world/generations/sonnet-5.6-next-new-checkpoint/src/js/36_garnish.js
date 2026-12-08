// ---------------------------------------------------------------- loose berries, mint and flowers waiting on the board
function strawberryGeom(seed) {
  const L = 32, R = 13.5;
  const prof = (v) => R * Math.pow(Math.sin(Math.PI * Math.min(1, v * 0.82 + 0.02)), 0.75) * (1 - 0.25 * Math.pow(Math.max(0, 0.45 - v), 2) * 4) * (v > 0.9 ? Math.sqrt(Math.max(0, (1 - v) / 0.1)) : 1);
  return gridSurface(72, 60, (u, v) => {
    const a = -u * TAU;
    // dimples where each achene sits
    const row = v * 15, col = u * 20 + (Math.floor(row) % 2) * 0.5;
    const d = Math.hypot((col % 1) - 0.5, (row % 1) - 0.5);
    const r = prof(v) * (1 - 0.055 * Math.max(0, 1 - d * 2.6)) * (1 + 0.04 * noise3(Math.cos(a) * 2 + seed, Math.sin(a) * 2, v * 3));
    return V3(Math.cos(a) * r, (v - 0.5) * L, Math.sin(a) * r);
  }, { closedU: true });
}
function buildGarnish(scene) {
  const root = new THREE.Group();
  const r = rng(321);
  const berry = makeMaterial({
    name: 'strawberry',
    surface: `
      float v = vUv.y*15.0; float col = vUv.x*20.0 + mod(floor(v), 2.0)*0.5;
      vec2 c = vec2(fract(col) - 0.5, fract(v) - 0.5);
      float seed = smoothstep(0.17, 0.11, length(c*vec2(1.0, 1.35)));
      vec3 red = mix(vec3(0.62,0.004,0.006), vec3(0.86,0.045,0.012), smoothstep(0.3,0.7,fbm(vObj*0.16)));
      red = mix(red, vec3(0.9,0.42,0.12), smoothstep(0.84, 0.98, vUv.y)*0.0 + smoothstep(0.14, 0.02, vUv.y)*0.6);
      float dim = length(c*vec2(1.0, 1.2));
      red *= 1.0 - 0.45*exp(-sq((dim - 0.22)/0.09));
      s.albedo = mix(red, mix(vec3(0.85,0.5,0.04), vec3(0.45,0.3,0.02), smoothstep(0.02,0.14,dim)), seed);
      s.rough = 0.22; s.coat = 0.9; s.coatRough = 0.045;
      s.N = bumpNormal(s.Ng, vWPos, smoothstep(0.0, 0.42, dim)*1.1 + seed*0.55 + vnoise(vObj*1.4)*0.12, 1.0); s.coatN = s.N;
      s.trans = 0.35; s.transColor = vec3(1.0,0.08,0.02); s.wrap = 0.3;
    `,
  });
  const leafMat = propMaterial({ side: THREE.DoubleSide, grain: 0.9, name: 'mint' });
  const calyx = [];
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU + r.range(-0.2, 0.2), len = r.range(8, 13);
    calyx.push(paintFn(gridSurface(8, 4, (u, v) => {
      const w = 4.2 * Math.sin(Math.PI * (0.1 + u * 0.88)) * (1 - u * 0.4);
      return V3(Math.cos(a) * u * len - Math.sin(a) * (v - 0.5) * w, 1.2 + u * u * 4 * Math.sin(i * 1.7) + Math.abs(v - 0.5) * 1.4, Math.sin(a) * u * len + Math.cos(a) * (v - 0.5) * w);
    }), (x, y) => C3('#3f8f18').lerp(C3('#79b928'), sat(y / 4)), [0.55, 0.5, 0.1, 0]));
  }
  calyx.push(paint(tubeGeom([V3(0, 0.5, 0), V3(0.5, 4, 0.2), V3(2, 7, 0.6)], () => 1.0, 7), C3('#7a9a2a'), [0.7, 0.2, 0, 0]));
  const cg = merged(calyx);
  const strawberry = (x, z, yaw, tilt, s = 1) => {
    const g = new THREE.Group();
    const body = new THREE.Mesh(strawberryGeom(x * 0.1), berry);
    const top = new THREE.Mesh(cg, leafMat); top.position.y = -15.6; top.rotation.x = Math.PI;
    g.add(body, top);
    g.position.set(x, 12.5 * s, z); g.rotation.set(0, yaw, Math.PI / 2 + tilt); g.scale.setScalar(s);
    root.add(g);
  };
  strawberry(-52, -62, 0.5, 0.12, 1.15);
  strawberry(-82, -42, 2.4, -0.1, 1.0);
  strawberry(22, -56, 3.8, 0.1, 1.05);
  strawberry(-58, 66, 1.2, -0.12, 0.95);

  // blueberries with their pale bloom
  const blue = makeMaterial({
    name: 'blueberry',
    surface: `
      float bloom = smoothstep(0.35, 0.72, fbm(vObj*0.35 + vWPos*0.05));
      s.albedo = mix(vec3(0.012,0.016,0.075), vec3(0.10,0.18,0.45), bloom);
      s.rough = mix(0.22, 0.7, bloom); s.coat = 0.5*(1.0-bloom); s.coatRough = 0.1; s.sheen = 0.8*bloom;
      s.N = bumpNormal(s.Ng, vWPos, vnoise(vObj*2.0)*0.08, 1.0); s.coatN = s.N;
    `,
  });
  const bg = new THREE.SphereGeometry(1, 40, 28);
  const crownB = [];
  for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; crownB.push(paint(xform(new THREE.ConeGeometry(0.1, 0.22, 5), { p: [Math.cos(a) * 0.2, 0.97, Math.sin(a) * 0.2], r: [Math.sin(a) * 0.7, 0, -Math.cos(a) * 0.7] }), C3('#141a30'), [0.7, 0, 0, 0])); }
  const bl = [];
  for (const [x, z, n] of [[-30, -48, 6], [38, -44, 7], [-92, 36, 4], [-10, -66, 5], [52, 52, 4], [6, -88, 8], [54, -84, 7], [-196, 38, 4], [-196, -76, 5], [-162, -112, 7], [-218, -52, 5]]) {
    for (let i = 0; i < n; i++) {
      const s = r.range(6.2, 7.8);
      bl.push({ p: V3(x + r.range(-13, 13), s * 0.96 + (i > 4 ? 9 : 0), z + r.range(-8, 8)), r: [r.range(-1.3, 1.3), r.range(0, 6), r.range(-1.3, 1.3)], s: [s, s * 0.92, s] });
    }
  }
  root.add(instanced(bg, blue, bl));
  root.add(instanced(merged(crownB), propMaterial({ grain: 9 }), bl, { attrs: { itint: [3, () => [1, 1, 1]], iph: [1, () => 0] } }));

  // mint sprigs
  const mint = gridSurface(20, 12, (u, v) => {
    const w = 0.62 * Math.pow(Math.sin(Math.PI * (0.04 + u * 0.95)), 0.8) * (1 + 0.09 * Math.sin(u * 38) * (Math.abs(v - 0.5) > 0.4 ? 1 : 0));
    const s = v - 0.5;
    return V3(u, 0.12 * Math.sin(u * 2.6) + Math.abs(s) * 0.16 + 0.03 * Math.sin(u * 17 + Math.abs(s) * 22), s * w);
  });
  const mg = paintFn(mint, (x, y, z) => {
    const vein = Math.exp(-((z / 0.012) ** 2)) + 0.6 * Math.exp(-(((Math.abs(z) * 2.2 - (x * 3.2 % 0.5)) / 0.035) ** 2));
    return C3('#2f9418').lerp(C3('#a6d84a'), sat(vein)).multiplyScalar(0.9 + 0.2 * noise3(x * 9, y * 9, z * 9));
  }, [0.45, 0.55, 0.15, 0]);
  const leaves = [];
  for (const [x, z, n] of [[-44, -46, 5], [30, -68, 5], [-100, -20, 4], [-40, 80, 3], [66, -40, 3], [-202, -48, 5], [-120, 34, 4], [-186, -116, 9], [-148, -124, 8], [-214, -66, 6], [-103, -68, 7], [-100, -6, 5], [-114, -38, 8]]) {
    for (let i = 0; i < n; i++) leaves.push({ p: V3(x + r.range(-8, 8), r.range(0.8, 7), z + r.range(-8, 8)), r: [r.range(-0.35, 0.35), (i / n) * TAU + r.range(-0.4, 0.4), r.range(0, 0.5)], s: r.range(14, 23), tint: WHITE });
  }
  root.add(instanced(mg, leafMat, leaves, { attrs: TINT_ATTR }));

  // violas and marigolds
  const petals = fineFlowerGeom(5, 0.3);
  const fl = [];
  const cols = ['#7b2ee0', '#ffb300', '#c026b8', '#ff6a00', '#4a4ae8', '#ffd800'];
  for (const [x, z, n] of [[-20, -52, 3], [48, -62, 3], [-70, -66, 3], [-74, 50, 2], [26, 56, 2], [-22, -90, 4], [28, -100, 4], [-122, -70, 3], [-170, -112, 5], [-105, -52, 9], [-108, 6, 6]]) {
    for (let i = 0; i < n; i++) fl.push({ p: V3(x + r.range(-10, 10), r.range(2, 6), z + r.range(-8, 8)), r: [r.range(-0.3, 0.5), r.range(0, 6), r.range(-0.3, 0.3)], s: r.range(7, 10) * (x < -95 && x > -112 ? 1.5 : 1), tint: C3(cols[(i + Math.abs(x | 0)) % 6]) });
  }
  root.add(instanced(petals, propMaterial({ side: THREE.DoubleSide, grain: 1.5, name: 'viola' }), fl, { attrs: TINT_ATTR }));
  scene.add(root);
  return root;
}
