// ---------------------------------------------------------------- one scarlet macaw close enough to count its feathers
// model units match macawGeom: about 0.85 long, +x forward, feet at y = 0
function featherCard(len, wid, curl, colA, colB, shaft) {
  const g = gridSurface(7, 4, (u, v) => {
    const w = wid * Math.pow(Math.sin(Math.PI * (0.07 + u * 0.9)), 0.7) * (1 - u * u * 0.35);
    const s = v - 0.5;
    return V3(-u * len, -curl * u * u * len - s * s * wid * 0.35 + (Math.abs(s) < 0.1 ? wid * 0.04 : 0), s * w);
  });
  const col = new Float32Array(g.attributes.position.count * 3), p = g.attributes.position, c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const u = sat(-p.getX(i) / len), s = p.getZ(i) / wid;
    c.copy(colA).lerp(colB, smooth(0.45, 0.95, u));
    if (shaft && Math.abs(s) < 0.06) c.multiplyScalar(0.62);
    c.multiplyScalar(0.9 + 0.2 * noise2(u * 14 + s * 40, s * 25));
    col.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('acol', new THREE.BufferAttribute(col, 3));
  const m = new Float32Array(p.count * 4);
  for (let i = 0; i < p.count; i++) m.set([0.5, 0.35, 0.18, 0], i * 4);
  g.setAttribute('amat', new THREE.BufferAttribute(m, 4));
  return g;
}
// lay a feather with its quill at p, pointing along dir, its face toward nrm
function placeFeather(g, p, dir, nrm, lift = 0.1) {
  const X = dir.clone().normalize().negate();                    // card runs along -x
  const Y = nrm.clone().addScaledVector(X, -nrm.dot(X)).normalize();
  const Z = V3().crossVectors(X, Y);
  const m = new THREE.Matrix4().makeBasis(X, Y, Z).multiply(new THREE.Matrix4().makeRotationZ(-lift));
  m.setPosition(p);
  return g.applyMatrix4(m);
}
function heroMacaw() {
  const r = rng(909);
  const red = C3('#e50f08'), red2 = C3('#b80a10'), yellow = C3('#ffc805'), green = C3('#1f9a4a'), blue = C3('#0b55dd'), deep = C3('#06308f'), white = C3('#f4ece0');
  const group = new THREE.Group();
  const mat = propMaterial({ side: THREE.DoubleSide, grain: 70, name: 'heroBird' });
  const body = [];
  // torso: a tilted tapering form, upright as a perched parrot sits
  const A = V3(-0.1, 0.1, 0), B = V3(0.09, 0.27, 0), axis = B.clone().sub(A).normalize();
  const side = V3(0, 0, 1), up = V3().crossVectors(side, axis).normalize();      // up = dorsal
  const radius = (t) => 0.105 * Math.pow(Math.sin(Math.PI * (0.12 + t * 0.82)), 0.8);
  const surf = (t, a, k = 1) => {
    const c = A.clone().lerp(B, t);
    const n = up.clone().multiplyScalar(Math.cos(a)).addScaledVector(side, Math.sin(a));
    return [c.addScaledVector(n, radius(t) * k * (Math.cos(a) < 0 ? 1.08 : 0.95)), n];
  };
  const hull = gridSurface(40, 24, (u, v) => surf(v, -u * TAU, 0.94)[0], { closedU: true });
  body.push(paint(hull, red, [0.6, 0.2, 0, 0]));
  for (let i = 0; i < 620; i++) {
    const t = Math.pow(r(), 0.85), a = r.range(-Math.PI, Math.PI);
    const [p, n] = surf(t, a, 0.97);
    const flow = axis.clone().negate().addScaledVector(n, 0.12);
    body.push(placeFeather(featherCard(r.range(0.045, 0.075), 0.026, 0.2, r() < 0.8 ? red : red2, r() < 0.5 ? red : red2, false), p, flow, n, 0.06));
  }
  // folded wings: three overlapping tiers on each flank
  for (const s of [-1, 1]) {
    const tiers = [
      { n: 26, t: [0.86, 0.62], a: [0.55, 1.75], len: [0.075, 0.1], wid: 0.036, a0: red, a1: red, out: 1.1 },
      { n: 24, t: [0.62, 0.42], a: [0.55, 1.85], len: [0.11, 0.14], wid: 0.042, a0: yellow, a1: green, out: 1.14 },
      { n: 13, t: [0.46, 0.34], a: [0.5, 1.8], len: [0.2, 0.31], wid: 0.043, a0: blue, a1: deep, out: 1.17 },
      { n: 8, t: [0.3, 0.2], a: [0.45, 1.25], len: [0.27, 0.4], wid: 0.036, a0: blue, a1: deep, out: 1.12 },
    ];
    for (const T of tiers) {
      for (let i = 0; i < T.n; i++) {
        const k = i / Math.max(1, T.n - 1);
        const t = lerp(T.t[0], T.t[1], (i % 3) / 2) + r.range(-0.015, 0.015), a = s * lerp(T.a[0], T.a[1], k);
        const [p, n] = surf(t, a, T.out);
        const flow = axis.clone().negate().addScaledVector(up, -0.05 + 0.2 * (k - 0.5)).addScaledVector(side, -s * 0.07);
        body.push(placeFeather(featherCard(r.range(T.len[0], T.len[1]), T.wid, 0.06, T.a0, T.a1, true), p, flow, n, 0.02));
      }
    }
  }
  // the long tail, red with blue outer feathers
  for (let i = 0; i < 12; i++) {
    const k = (i - 5.5) / 5.5;
    const edge = Math.abs(k) > 0.6;
    const p = A.clone().add(V3(0.01, 0.01 - 0.008 * Math.abs(k), k * 0.032));
    const g = featherCard(0.52 - Math.abs(k) * 0.2 + r.range(-0.02, 0.02), 0.045, 0.08, edge ? blue : red, i % 3 === 0 ? blue : red2, true);
    body.push(placeFeather(g, p, V3(-0.83, -0.56 + r.range(-0.04, 0.04), k * 0.09), V3(-0.4, 0.9, k * 0.2), 0));
  }
  // feet: two toes forward, two back, wrapped over the stone
  const skin = C3('#5a4f4a');
  for (const s of [-1, 1]) {
    const hip = V3(-0.015, 0.085, s * 0.045);
    body.push(paint(tubeGeom([hip, V3(0.002, 0.035, s * 0.05), V3(0.004, 0.012, s * 0.05)], () => 0.016, 8), skin, [0.55, 0.1, 0.1, 0]));
    for (const [dx, dz] of [[0.055, 0.016], [0.048, -0.018], [-0.042, 0.02], [-0.038, -0.014]]) {
      const toe = [V3(0.004, 0.014, s * 0.05), V3(0.004 + dx * 0.6, 0.016, s * 0.05 + dz * 0.8), V3(0.004 + dx, 0.0, s * 0.05 + dz), V3(0.004 + dx * 1.12, -0.014, s * 0.05 + dz * 1.1)];
      body.push(paint(tubeGeom(new THREE.CatmullRomCurve3(toe).getPoints(10), (t) => 0.0095 * (1 - t * 0.55), 7), skin, [0.5, 0.1, 0.1, 0]));
      body.push(paint(tubeGeom([toe[3], toe[3].clone().add(V3(Math.sign(dx) * 0.004, -0.012, 0))], (t) => 0.004 * (1 - t), 5), C3('#16110d'), [0.2, 0, 0.8, 0]));
    }
  }
  group.add(new THREE.Mesh(mergeGeoms(body.map((g) => (g.attributes.uv ? withUv(g) : g))), mat));

  // head, pivoting at the neck
  const head = new THREE.Group();
  const neck = V3(0.085, 0.27, 0);
  head.position.copy(neck);
  const hp = [];
  const C = V3(0.062, 0.058, 0), R = 0.076;
  const skull = gridSurface(64, 48, (u, v) => {
    const a = -u * TAU, b = (v - 0.5) * Math.PI;
    return V3(Math.cos(b) * Math.cos(a) * R * 1.08, Math.sin(b) * R, Math.cos(b) * Math.sin(a) * R * 0.94).add(C);
  }, { closedU: true });
  hp.push(paintFn(skull, (x, y, z) => {
    // bare white cheek patch crossed by fine lines of tiny red feathers
    const dx = (x - C.x - 0.034) / 0.05, dy = (y - C.y + 0.004) / 0.042;
    const patch = smooth(1.15, 0.8, Math.hypot(dx, dy)) * smooth(0.022, 0.04, Math.abs(z));
    const line = Math.pow(sat(Math.sin((y - C.y + 0.35 * (x - C.x) * (x - C.x) * 8) * 560)), 6) * smooth(0.06, 0.1, x - C.x + 0.02);
    return red.clone().lerp(white, patch * (1 - 0.65 * line)).multiplyScalar(0.94 + 0.12 * noise3(x * 150, y * 150, z * 150));
  }, [0.55, 0.15, 0.05, 0]));
  hp.push(paint(tubeGeom([V3(-0.02, -0.02, 0), V3(0.03, 0.035, 0)], (t) => lerp(0.075, 0.07, t), 20), red, [0.6, 0.2, 0, 0]));
  for (let i = 0; i < 260; i++) {
    let d; do { d = V3(r.range(-1, 1), r.range(-1, 1), r.range(-1, 1)); } while (d.lengthSq() > 1 || d.lengthSq() < 0.1);
    d.normalize();
    if (d.x > 0.25 && d.y < 0.55) continue;
    const p = C.clone().add(V3(d.x * R * 1.08, d.y * R, d.z * R * 0.94));
    const flow = V3(-1, -0.35, 0).addScaledVector(d, d.x).normalize();
    hp.push(placeFeather(featherCard(r.range(0.024, 0.04), 0.014, 0.25, red, red, false), p, flow, d, 0.05));
  }
  for (const s of [-1, 1]) {
    hp.push(paint(xform(sphereG(0.0145, 20, 14), { p: [C.x + 0.036, C.y + 0.016, s * 0.0615] }), C3('#f2d98a'), [0.12, 0, 1, 0]));
    hp.push(paint(xform(sphereG(0.0092, 16, 12), { p: [C.x + 0.0385, C.y + 0.016, s * 0.0705] }), C3('#0b0705'), [0.05, 0, 1, 0]));
    hp.push(paint(xform(sphereG(0.0024, 8, 6), { p: [C.x + 0.0412, C.y + 0.0198, s * 0.079] }), C3('#ffffff'), [0.2, 0, 0, 1.2]));
  }
  // the great hooked bill: pale upper mandible, black lower
  const upper = new THREE.CatmullRomCurve3([V3(0.113, 0.093, 0), V3(0.155, 0.092, 0), V3(0.183, 0.058, 0), V3(0.178, 0.018, 0), V3(0.158, 0.0, 0)]);
  const ribbon = (curve, rad, flat, col, mt) => {
    const g = gridSurface(26, 40, (u, v) => {
      const p = curve.getPoint(v), t = curve.getTangent(v), n = V3(-t.y, t.x, 0);
      const a = -u * TAU, k = rad(v);
      return p.addScaledVector(n, Math.cos(a) * k).add(V3(0, 0, Math.sin(a) * k * flat));
    }, { closedU: true });
    return paintFn(g, col, mt);
  };
  hp.push(ribbon(upper, (v) => 0.037 * Math.pow(1 - v, 0.75) + 0.0015, 0.72, (x, y) => C3('#f1e4c6').lerp(C3('#2a2018'), smooth(0.04, 0.01, y)).lerp(C3('#8a7a62'), 0.25 * sat(noise2(x * 400, y * 90))), [0.2, 0.1, 0.8, 0]));
  const lower = new THREE.CatmullRomCurve3([V3(0.108, 0.036, 0), V3(0.14, 0.015, 0), V3(0.153, 0.024, 0)]);
  hp.push(ribbon(lower, (v) => 0.025 * (1 - v * 0.8), 0.8, () => C3('#17120f'), [0.3, 0, 0.6, 0]));
  head.add(new THREE.Mesh(mergeGeoms(hp.map((g) => (g.attributes.uv ? withUv(g) : g))), mat));
  group.add(head);
  head.userData.follow = true;
  group.head = head;
  return group;
}
