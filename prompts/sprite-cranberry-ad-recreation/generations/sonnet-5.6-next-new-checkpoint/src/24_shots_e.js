// ===================== shot 16: the pour =====================
// clear glass: fresnel-driven coverage, reflections added on top (premultiplied)
function glassMat(key, { tint = '#dcece6', base = 0.025, edge = 0.72, rough = 0.035, env = 2.4, lift = 0.0 } = {}) {
  return mcached('glass' + key, () => {
    const m = new THREE.MeshStandardMaterial({ color: tint, roughness: rough, metalness: 0, envMapIntensity: env, side: THREE.DoubleSide, transparent: true, depthWrite: false });
    m.blending = THREE.CustomBlending;
    m.blendSrc = THREE.OneFactor;
    m.blendDst = THREE.OneMinusSrcAlphaFactor;
    m.blendSrcAlpha = THREE.OneFactor;
    m.blendDstAlpha = THREE.OneMinusSrcAlphaFactor;
    m.onBeforeCompile = (sh) => {
      sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', `
        float fr = 1.0 - clamp(abs(dot(normalize(vViewPosition), normal)), 0.0, 1.0);
        float a = clamp(${base.toFixed(3)} + ${edge.toFixed(3)} * pow(fr, 3.2), 0.0, 0.92);
        vec3 spec = totalSpecular * (0.12 + 1.1 * fr * fr);
        // vertical studio strips: the bright and dark bars that make glass read as glass
        float side = normal.x;
        float strip = smoothstep(0.045, 0.0, abs(side + 0.62)) * 0.9 + smoothstep(0.025, 0.0, abs(side - 0.5)) * 0.5 + smoothstep(0.02, 0.0, abs(side - 0.86)) * 0.8;
        spec += vec3(strip * ${(edge * 0.9).toFixed(3)});
        float sa = clamp(dot(spec, vec3(0.33)) * 0.35, 0.0, 0.6);
        vec3 body = diffuseColor.rgb * (0.16 + ${lift.toFixed(3)} + 0.5 * pow(1.0 - fr, 6.0)) * a;
        gl_FragColor = vec4(body + spec, clamp(a + sa, 0.0, 1.0));`);
    };
    m.customProgramCacheKey = () => 'glass' + key;
    return m;
  });
}
// crinkled normal map so ice and fizzing liquid glitter
function crinkleTex() {
  return cached('crinkle', () => {
    const n = 128;
    const [c, g] = canvas(n, n);
    const h = (x, y) => noise3(x / 9, y / 9, 3) + 0.5 * noise3(x / 4, y / 4, 7);
    const img = g.createImageData(n, n);
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const nx = (h(x, y) - h(x + 1, y)) * 3.2, ny = (h(x, y + 1) - h(x, y)) * 3.2;
        const l = Math.hypot(nx, ny, 1);
        const i = (y * n + x) * 4;
        img.data[i] = 128 + (nx / l) * 127;
        img.data[i + 1] = 128 + (ny / l) * 127;
        img.data[i + 2] = 128 + (1 / l) * 127;
        img.data[i + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
    return toTex(c, { srgb: false, repeat: [2, 2] });
  });
}
// a holly leaf wrapped round a cylinder of radius r
function hollyLeafGeo(r, ang, y, rot, len, wid) {
  const sh = new THREE.Shape();
  const pts = [[0, 0], [0.18, 0.3], [0.32, 0.2], [0.46, 0.46], [0.62, 0.24], [0.78, 0.34], [1.0, 0.02], [0.8, -0.3], [0.62, -0.2], [0.46, -0.46], [0.32, -0.22], [0.16, -0.3]];
  sh.moveTo(pts[0][0] * len, pts[0][1] * wid);
  for (let i = 1; i <= pts.length; i++) {
    const a = pts[i - 1], b = pts[i % pts.length];
    sh.quadraticCurveTo(((a[0] + b[0]) / 2 - 0.02) * len, ((a[1] + b[1]) / 2) * wid * 0.6, b[0] * len, b[1] * wid);
  }
  const geo = new THREE.ShapeGeometry(sh, 6);
  const p = geo.attributes.position;
  const c = Math.cos(rot), s = Math.sin(rot);
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) * c - p.getY(i) * s, v = p.getX(i) * s + p.getY(i) * c;
    const a = ang + u / r;
    p.setXYZ(i, Math.sin(a) * r, y + v, Math.cos(a) * r);
  }
  geo.computeVertexNormals();
  return geo;
}
// glass with holly decals; unit height, centred
function hollyGlass(seed, { fill = 0.5, rad = 0.285 } = {}) {
  const g = new THREE.Group();
  const rr = rng(seed + 400);
  const rt = rad, rb = rad * 0.86;
  const rAt = (y) => lerp(rb, rt, clamp(y + 0.5));
  const wall = new THREE.LatheGeometry([[rb * 0.95, -0.5], [rb, -0.47], [rAt(-0.3), -0.3], [rAt(0.2), 0.2], [rt, 0.485], [rt * 0.985, 0.503], [rt * 0.945, 0.497], [rt * 0.93, 0.47]].map((p) => new THREE.Vector2(...p)), 72);
  const w = mesh(wall, glassMat('wall'), g, 0, 0, 0, { cast: false });
  w.renderOrder = 6;
  const rim = mesh(TOR(rt * 0.968, 0.012, 8, 72), glassMat('rim', { base: 0.4, edge: 0.55, env: 3.4 }), g, 0, 0.497, 0, { r: [Math.PI / 2, 0, 0], cast: false });
  rim.renderOrder = 7;
  const base = mesh(CYL(rb * 0.99, rb * 0.94, 0.1, 48), glassMat('base', { base: 0.16, edge: 0.68, env: 3.2, tint: '#c4e4d4' }), g, 0, -0.455, 0, { cast: false });
  base.renderOrder = 2;
  const lip = mesh(TOR(rb * 0.955, 0.016, 8, 64), glassMat('rim', {}), g, 0, -0.405, 0, { r: [Math.PI / 2, 0, 0], cast: false });
  lip.renderOrder = 7;
  const liqG = group(g, 0, -0.4, 0);
  const liq = mesh(CYL(rAt(0.1) * 0.9, rb * 0.92, 1, 40, 1, true), glassMat('liquid', { base: 0.13, edge: 0.45, rough: 0.08, env: 1.8, tint: '#c8d8d0' }), liqG, 0, 0.5, 0, { cast: false });
  liq.renderOrder = 3;
  if (!liq.material.normalMap) { liq.material.normalMap = crinkleTex(); liq.material.normalScale.set(0.5, 0.5); }
  const surf = mesh(new THREE.CircleGeometry(rAt(0.1) * 0.9, 40), glassMat('surface', { base: 0.2, edge: 0.6, env: 3, tint: '#ffffff', lift: 0.2 }), liqG, 0, 1, 0, { r: [-Math.PI / 2, 0, 0], cast: false });
  surf.renderOrder = 4;
  const iceM = glassMat('ice', { base: 0.17, edge: 0.66, rough: 0.1, env: 3.0, tint: '#eaf4fa', lift: 0.2 });
  if (!iceM.normalMap) { iceM.normalMap = crinkleTex(); iceM.normalScale.set(0.9, 0.9); }
  const ice = [];
  for (let i = 0; i < 9; i++) {
    const s = rad * (0.56 + rr() * 0.3);
    const m = mesh(RBOX(s, s, s, s * 0.22, 3), iceM, g, (rr() - 0.5) * rad * 0.9, -0.34 + i * 0.07 + rr() * 0.05, (rr() - 0.5) * rad * 0.9, { cast: false });
    m.rotation.set(rr() * 3, rr() * 3, rr() * 3);
    m.renderOrder = 5;
    m.userData = { y: m.position.y, p: rr() * 6 };
    ice.push(m);
  }
  const bubM = glassMat('bubble', { base: 0.5, edge: 0.4, env: 3, tint: '#ffffff', lift: 0.4 });
  const bubbles = [];
  for (let i = 0; i < 46; i++) {
    const a = rr() * Math.PI * 2, q = Math.sqrt(rr()) * rb * 0.82;
    const m = mesh(SPH(0.006 + rr() * 0.009, 8, 6), bubM, g, Math.cos(a) * q, 0, Math.sin(a) * q, { cast: false });
    m.renderOrder = 5;
    m.userData = { p: rr(), v: 0.5 + rr() };
    bubbles.push(m);
  }
  const leafA = mcached('hollyDark', () => new THREE.MeshStandardMaterial({ color: '#2f7a24', roughness: 0.4, side: THREE.DoubleSide, emissive: '#06180a' }));
  const leafB = mcached('hollyLight', () => new THREE.MeshStandardMaterial({ color: '#62a832', roughness: 0.4, side: THREE.DoubleSide, emissive: '#0e2006' }));
  const berry = mcached('hollyBerry', () => glossy('#c0101c', { rough: 0.16 }));
  for (let k = 0; k < 7; k++) {
    const ang = (k / 7) * Math.PI * 2 + seed * 1.3;
    const y = [0.26, -0.18, 0.12, -0.27, 0.3, -0.06, -0.3][k];
    const r = rAt(y) + 0.004;
    const rot = (rr() - 0.5) * 0.7;
    mesh(hollyLeafGeo(r, ang + 0.1, y, 0.25 + rot, 0.15, 0.1), leafA, g, 0, 0, 0, { cast: false });
    mesh(hollyLeafGeo(r, ang - 0.1, y, Math.PI - 0.35 + rot, 0.15, 0.1), leafA, g, 0, 0, 0, { cast: false });
    mesh(hollyLeafGeo(r + 0.002, ang + 0.02, y - 0.02, -1.35 + rot, 0.12, 0.085), leafB, g, 0, 0, 0, { cast: false });
    for (const [da, dy] of [[-0.085, -0.004], [0.08, -0.012], [0.0, 0.052]]) {
      const a = ang + da, q = r + 0.008;
      const m = mesh(SPH(0.031, 16, 12), berry, g, Math.sin(a) * q, y + dy, Math.cos(a) * q, { cast: false });
      m.scale.set(1, 1, 0.6);
      m.rotation.y = a;
    }
  }
  const api = {
    g,
    setFill(f, t) {
      liqG.visible = f > 0.01;
      liqG.scale.y = Math.max(0.01, f * 0.9);
      ice.forEach((m, i) => {
        m.position.y = m.userData.y + (f > m.userData.y + 0.5 ? Math.sin(t * 3 + m.userData.p) * 0.008 : 0);
      });
      bubbles.forEach((m) => {
        const u = (m.userData.p + t * m.userData.v * 0.6) % 1;
        m.position.y = -0.38 + u * f * 0.86;
        m.visible = f > 0.12;
      });
    },
  };
  api.setFill(fill, 0);
  return api;
}
// a hand on its own, with forearm and sleeve cuff, for close-ups
function looseHand(parent, { skin = '#74443a', sleeve = '#7a4a8a', side = 'right', fuzz = '#c8a8d8' } = {}) {
  const g = group(parent);
  const sm = mcached('loosehand' + skin, () => clay(skin, { bump: 0.014, bumpScale: 11, mottle: 0.22, rim: 0.12 }));
  const slm = mcached('loose' + sleeve, () => knit(yarnTex(sleeve, { repeat: [5, 3], heather: 0.4 }), { nRepeat: [10, 6], nScale: 1.2, rim: 1.0, fuzz: 0.2 }));
  const hand = mesh(handGeo('hold')[side], sm, g);
  const fore = new Limb(sm, [[0, 0.15], [0.5, 0.23], [1, 0.34]], { seg: 20, radial: 16 });
  const cuff = new Limb(slm, [[0, 0.3], [0.12, 0.42], [1, 0.52]], { seg: 16, radial: 20 });
  g.add(fore.mesh, cuff.mesh);
  return {
    g,
    // wrist and elbow in world space; s = hand scale; dir = fingers, palm = palm normal
    set(wrist, elbow, s, pose, dir, palm) {
      hand.geometry = handGeo(pose)[side];
      hand.position.copy(wrist);
      hand.scale.setScalar(s);
      orientHand(hand, dir, palm);
      const L = (v) => v.clone().sub(wrist).divideScalar(s);
      fore.mesh.position.copy(wrist);
      cuff.mesh.position.copy(wrist);
      fore.mesh.scale.setScalar(s);
      cuff.mesh.scale.setScalar(s);
      const e = L(elbow);
      const y = V3(...dir).normalize();
      fore.set([y.clone().multiplyScalar(0.02), e.clone().multiplyScalar(0.4), e.clone().multiplyScalar(0.8)]);
      cuff.set([e.clone().multiplyScalar(0.66), e.clone().multiplyScalar(0.9), e.clone().multiplyScalar(1.4)]);
    },
  };
}
const onLayer1 = (o) => o.traverse((c) => c.layers.set(1));

shot('16  the pour', 590, 626, () => {
  const scene = newScene('bright', '#8a7c70', 0.65);
  const cam = makeCam(12);
  const base = makeCam(12);
  const L = lights(scene, { sky: '#fff0e4', ground: '#3a2018', amb: 0.55, key: '#ffeedc', keyI: 1.9, keyPos: [3, 6, 8], back: '#ffd8b0', backI: 1.8, backPos: [6, 4, -5], size: 9, fill: 0.35 });
  for (const l of [L.hemi, L.key, L.back, L.fill]) l.layers.enableAll();
  const p = (px, py, z) => P(base, px, py, z);
  const W = (px, py, z) => wp(base, px, py, z);
  const u = (px, z) => Sc(base, px, z);

  // ---- soft set behind: mantel, greenery, stockings, hoop ----
  wallPlane(scene, ...W(760, 300, -7), u(1900, -7), u(1200, -7), '#d6cfc8', { tex: false });
  const wood = mcached('mantelWood16', () => std('#a8561c', { roughness: 0.35 }));
  const cream = mcached('mantelCream16', () => std('#cfc6b8', { roughness: 0.45 }));
  const ledge = (px, py, z, wpx, hpx, mat, rz) => {
    const m = mesh(RBOX(u(wpx, z), u(hpx, z), 0.7, 0.12), mat, scene, ...W(px, py, z));
    m.rotation.z = rz;
    return m;
  };
  ledge(300, 285, -3.2, 1000, 62, cream, -0.17);
  ledge(285, 358, -3.35, 960, 82, wood, -0.17);
  ledge(270, 425, -3.7, 940, 55, mcached('mantelShadow16', () => std('#7a3a14', { roughness: 0.5 })), -0.17);
  mesh(RBOX(u(30, -5.5), u(330, -5.5), 0.3, 0.05), mcached('tvEdge16', () => std('#2a2422')), scene, ...W(785, 110, -5.5));
  mesh(RBOX(u(330, -5.8), u(290, -5.8), 0.3, 0.05), mcached('wallWarm16', () => std('#d8b878', { roughness: 0.8 })), scene, ...W(610, 80, -5.8));
  mesh(SPH(1, 24, 16), mcached('pinkTag16', () => std('#c8507c', { roughness: 0.7 })), scene, ...W(445, -8, -4.4)).scale.set(u(130, -4.4), u(52, -4.4), 0.3);

  const knitM = (col, rep = [8, 6]) => mcached('big' + col, () => knit(yarnTex(col, { repeat: rep, heather: 0.35 }), { nRepeat: [rep[0] * 2.4, rep[1] * 2.4], nScale: 1.9, rim: 1.0, fuzz: 0.25 }));
  const blob = (px, py, z, rx, ry, col, fz, rz = 0, seed = 1, count = 3200) => {
    const m = mesh(SPH(1, 48, 32), knitM(col), scene, ...W(px, py, z));
    m.scale.set(u(rx, z), u(ry, z), u(Math.min(rx, ry), z) * 0.8);
    m.rotation.z = rz;
    if (fz) addFuzz(m, { count, length: 0.07, color: fz, seed });
    return m;
  };
  // the sweater and joggers lying along the mantel
  blob(300, 60, -3.9, 160, 130, '#8a0e1c', '#c84850', -0.2, 3);
  blob(545, 190, -3.8, 200, 82, '#d4d0cc', '#ffffff', -0.2, 4);
  blob(430, 150, -4.2, 140, 80, '#c8c4c0', '#ffffff', -0.3, 5, 1600);
  mesh(BOX(u(70, -3.5), u(18, -3.5), 0.1), cream, scene, ...W(380, 95, -3.5));
  // stockings
  blob(60, 640, -2.2, 250, 170, '#5e8a14', '#a8d048', -0.5, 6, 6000);
  blob(505, 600, -2.8, 190, 150, '#4c0812', '#8c2c3c', -0.35, 7, 5200);
  blob(340, 690, -2.6, 90, 70, '#4c0812', '#8c2c3c', 0, 8, 1600);
  blob(700, 660, -3.0, 105, 120, '#8ab82a', '#d8f070', -0.3, 9);
  blob(990, 690, -2.6, 120, 110, '#50081a', '#8c2c48', 0.2, 10);
  // deep shade under the mantel and behind the greenery
  blob(250, 560, -4.6, 420, 190, '#2a0c08', null, 0, 11);
  blob(40, 40, -4.5, 240, 220, '#14240c', null, 0, 12);
  for (const x of [338, 354]) mesh(curveTube([W(x, 330, -2.9), W(x + 3, 400, -2.7), W(x - 4, 480, -2.7)], u(5, -2.8), 30, 6), knitM('#6a0c18'), scene);

  // greenery: big sculpted clay leaves close behind the glasses
  const clayLeaf = (px, py, z, len, ang, col, seed) => {
    const g2 = group(scene);
    g2.position.copy(p(px, py, z));
    g2.rotation.z = ang;
    const m = mcached('bigLeaf' + col, () => clay(col, { bump: 0.012, bumpScale: 6, mottle: 0.12 }));
    const l = u(len, z);
    const r = rng(seed);
    mesh(CAP(l * 0.055, l * 0.85, 6, 12), m, g2, l * 0.5, 0, 0, { r: [0, 0, Math.PI / 2] });
    for (let i = 0; i < 6; i++) {
      const x = l * (0.12 + i * 0.14), q = l * (0.3 - Math.abs(i - 2.2) * 0.035);
      for (const s of [-1, 1]) {
        const n = mesh(CAP(l * 0.06, q, 6, 12), m, g2, x + q * 0.2, s * q * 0.46, (r() - 0.5) * 0.08);
        n.rotation.z = s * -0.62;
      }
    }
  };
  clayLeaf(120, -40, -2.9, 330, -1.35, '#173a0c', 1);
  clayLeaf(150, -30, -2.7, 280, -0.95, '#102c0a', 2);
  clayLeaf(60, 150, -2.4, 230, -0.1, '#3a7410', 3);
  clayLeaf(230, 130, -2.5, 300, -0.52, '#2e660e', 4);
  clayLeaf(300, 190, -2.6, 260, -0.42, '#1f4c0c', 5);
  clayLeaf(150, 175, -2.2, 130, -1.15, '#468212', 6);
  for (const [x, y] of [[18, 115], [48, 150], [12, 162]]) mesh(SPH(u(26, -2.4), 24, 18), mcached('bigBerry', () => glossy('#a00c18', { rough: 0.3 })), scene, ...W(x, y, -2.4));
  garland(scene, [W(900, 560, -3.2), W(950, 420, -3.4), W(1020, 330, -3.8), W(1130, 300, -4.2)], { n: 90, size: u(130, -3.6), berries: 14, cones: 2, seed: 61, greens: ['#4a8a20', '#6aa82c', '#2f6a18', '#8ac040'] });
  garland(scene, [W(940, 640, -2.8), W(1100, 560, -3.0), W(1300, 540, -3.2)], { n: 60, size: u(120, -3.0), berries: 18, cones: 2, seed: 62 });

  const hoopG = group(scene);
  const hoop = miniHoop(hoopG, { red: '#c81420' });
  hoopG.position.copy(p(1085, 425, -4.6));
  hoopG.scale.setScalar(u(118, -4.6));
  hoop.rotation.x = 0.12;
  for (const [x, c] of [[1140, '#1c3a9a'], [1190, '#e8e4e0'], [1245, '#1c3a9a']]) mesh(RBOX(u(48, -3.3), u(100, -3.3), 0.2, 0.08), mcached('blueBits' + c, () => std(c)), scene, ...W(x, 665, -3.3));
  lightString(scene, [W(790, 60, -5.2), W(900, 130, -5.2), W(1010, 90, -5.2), W(1120, 55, -5.2), W(1210, 35, -5.2), W(1340, 100, -5.2)], 22, u(24, -5.2), { colors: ['#ffe8c0', '#b8d8ff', '#d0ffc0', '#ffb8d0'], k: 5, halo: 3.4, seed: 71, wire: '#a8a098' });
  point(scene, '#ffb060', 12, ...W(80, 420, -1.4), 8);

  // ---- pin-sharp foreground ----
  const fg = group(scene);
  const gA = hollyGlass(1, { rad: 0.272 }), gB = hollyGlass(2, { rad: 0.33 }), gC = hollyGlass(5, { rad: 0.315 });
  const can = sodaCan('cran');
  fg.add(gA.g, gB.g, gC.g, can);
  const hA = looseHand(fg, { sleeve: '#6a2430', side: 'left' });
  const hB = looseHand(fg, { sleeve: '#2a4a34', side: 'right' });
  const hC = looseHand(fg, { sleeve: '#7a5090', side: 'right' });
  const thumbM = mcached('loosehand#74443a', () => clay('#74443a', { bump: 0.014, bumpScale: 11, mottle: 0.22, rim: 0.12 }));
  const nailM = mcached('nail16', () => clay('#a06a5c', { rim: 0.1 }));
  const mkThumb = (r) => {
    const l = new Limb(thumbM, [[0, r * 1.5], [0.45, r * 1.05], [0.75, r * 1.12], [0.9, r], [1, r * 0.55]], { seg: 22, radial: 18 });
    fg.add(l.mesh);
    const nail = mesh(SPH(1, 18, 12), nailM, fg);
    return (pts, z, hpx = 1) => {
      const v = pts.map(([x, y, dz]) => p(x, y, z + (dz || 0)));
      l.set(v);
      l.mesh.visible = nail.visible = hpx > 0;
      const tip = v[v.length - 1], prev = v[v.length - 2];
      const d = tip.clone().sub(prev).normalize();
      nail.position.copy(tip).addScaledVector(d, -r * 1.2);
      nail.position.z += r * 0.82;
      nail.scale.set(r * 0.85, r * 0.55, r * 0.3);
      nail.rotation.z = Math.atan2(d.y, d.x);
    };
  };
  const thumbC = mkThumb(u(40, 2.9)), thumbB = mkThumb(u(22, 0.9));
  const water = glassMat('stream', { base: 0.4, edge: 0.55, rough: 0.12, env: 4.2, tint: '#f0f8ff', lift: 0.2 });
  const stream = new Limb(water, [[0, 0.17], [0.25, 0.13], [0.6, 0.16], [1, 0.23]], { seg: 40, radial: 18 });
  stream.mesh.renderOrder = 8;
  stream.mesh.castShadow = false;
  fg.add(stream.mesh);
  const drops = [];
  const dr = rng(77);
  for (let i = 0; i < 40; i++) {
    const m = mesh(SPH(1, 10, 8), water, fg, 0, 0, 0, { cast: false });
    m.userData = { p: dr(), vx: (dr() - 0.5) * 2, vy: dr(), s: 0.018 + dr() * 0.04, z: (dr() - 0.5) * 0.8 };
    m.renderOrder = 9;
    drops.push(m);
  }
  onLayer1(fg);

  const glassAt = (gl, px, py, z, hpx, rz, rx = 0.13) => {
    gl.g.position.copy(p(px, py, z));
    gl.g.scale.setScalar(u(hpx, z));
    gl.g.rotation.set(rx, 0, rz);
  };

  return (t) => {
    mood('bright');
    setRim('#fff0e0', 0.5, [0.55, 0.45, -0.3]);
    const s = onTwos(t);
    cam.position.set(wob(t * 0.8, 31) * 0.02, wob(t * 0.9, 32) * 0.015, 12 - smooth(24.6, 26.1, t) * 0.15);

    const ax = kf(t, [[24.58, 795], [24.67, 800], [24.84, 826], [25.0, 848], [25.25, 857], [25.96, 868]]);
    const ay = kf(t, [[24.58, 575], [24.67, 545], [24.84, 503], [25.0, 490], [25.25, 482], [25.5, 487], [25.96, 475]]);
    const arz = kf(t, [[24.58, 0.2], [24.67, 0.17], [24.84, 0.06], [25.0, 0.0], [25.96, -0.02]]);
    glassAt(gA, ax, ay, -0.2, kf(t, [[24.67, 335], [25.0, 345]]), arz);
    gA.setFill(kf(t, [[24.58, 0.12], [24.88, 0.2], [25.16, 0.56]]), t);
    hA.set(p(ax + 88, ay + 190, -0.5), p(ax + 270, ay + 480, -0.2), u(205, -0.45), 'hold', [-0.62, 0.78, 0], [-0.45, -0.1, 0.9]);

    const bk = kf(t, [[24.72, 0], [25.0, 1, 'out']]);
    const bx = kf(t, [[24.84, 620], [25.0, 592], [25.25, 633], [25.96, 640]]);
    const by = kf(t, [[24.72, 930], [24.84, 805, 'lin'], [25.0, 484, 'out'], [25.25, 447], [25.5, 425], [25.96, 418]]);
    glassAt(gB, bx, by, 0.15, kf(t, [[25.0, 376], [25.25, 392]]), kf(t, [[24.84, -0.18], [25.0, -0.07], [25.25, -0.02]]));
    gB.g.visible = bk > 0;
    gB.setFill(kf(t, [[25.1, 0.14], [25.55, 0.6]]), t);
    hB.g.visible = bk > 0;
    hB.set(p(bx - 90, by + 215, 0.4), p(bx - 380, by + 420, 0.2), u(245, 0.4), 'cup', [0.9, 0.42, 0], [0.05, 0.35, -0.93]);

    // third glass is thrust up to the lens
    const ck = kf(s, [[25.25, 0], [25.5, 1, 'out']]);
    const settle = kf(s, [[25.5, 0], [25.75, 1, 'io']]);
    const cx = lerp(lerp(-330, 240, ck), 250, settle), cy = lerp(lerp(560, 255, ck), 338, settle);
    const ch = lerp(lerp(470, 540, ck), 650, settle);
    glassAt(gC, cx, cy, 1.5, ch, lerp(-0.42, -0.1, ck) + settle * 0.05, 0.16);
    gC.setFill(kf(t, [[25.5, 0.5], [25.96, 0.64]]), t);
    gC.g.visible = ck > 0.02;
    hC.g.visible = ck > 0.02;
    const wx = cx + lerp(270, 262, settle), wy = cy + lerp(330, 275, settle);
    hC.set(p(wx, wy, 2.45), p(wx + 190, wy + 400, 2.3), u(405, 2.4), 'cup', [-0.8, 0.6, 0.0], [0.2, 0.16, -0.96]);

    thumbC([[cx + 215, cy + 190, -0.2], [cx + 100, cy + 100, 0.1], [cx - 20, cy + 82, 0.12], [cx - 135, cy + 80, -0.05]], 2.75, ck > 0.02 ? 1 : 0);
    thumbB([[bx + 20, by + 245, 0], [bx + 92, by + 215, 0.2], [bx + 112, by + 150, 0.05]], 0.8, bk > 0 ? 1 : 0);
    // the can tips, pours into one glass, then moves along to the next
    const kx = kf(t, [[24.58, 850], [24.67, 835], [24.84, 800], [25.0, 792], [25.12, 760], [25.25, 618], [25.5, 580], [25.75, 500], [25.96, 380]]);
    const ky = kf(t, [[24.58, -190], [24.67, -118], [24.84, -5], [25.0, 62], [25.12, 40], [25.25, 28], [25.5, -42], [25.75, -85], [25.96, -80]]);
    const krx = kf(t, [[24.67, 1.55], [24.84, 1.8], [25.0, 2.02], [25.5, 2.08]]);
    const krz = kf(t, [[24.84, 0.2], [25.0, 0.34], [25.25, 0.12], [25.75, -0.1]]);
    can.position.copy(p(kx, ky, 0.45));
    can.scale.setScalar(u(315, 0.45));
    can.rotation.set(krx, 0.15, krz, 'ZYX');
    can.updateMatrixWorld(true);

    // pouring: into A until 25.1, into B from 25.14 to 25.45, into C after 25.78
    const into = t < 25.12 ? gA : t < 25.7 ? gB : gC;
    const on = t > 24.93 && t < 25.1 ? 1 : t > 25.17 && t < 25.44 ? 1 : t > 25.8 ? 1 : 0;
    stream.mesh.visible = on > 0;
    into.g.updateMatrixWorld(true);
    const mouth = can.localToWorld(V3(0, 0.49, 0.13));
    const sink = into.g.localToWorld(V3(0.03, 0.12, 0.02));
    const mid = mouth.clone().lerp(sink, 0.42);
    mid.y += (mouth.y - sink.y) * 0.16;
    mid.z += 0.12;
    if (on) {
      const wig = (k) => V3(Math.sin(t * 47 + k) * 0.035, 0, Math.cos(t * 39 + k * 2) * 0.03);
      const q = mouth.clone().lerp(mid, 0.5).add(wig(1));
      const q2 = mid.clone().lerp(sink, 0.55).add(wig(3));
      stream.set([mouth, q, mid.add(wig(2)), q2, sink]);
    }
    drops.forEach((m, i) => {
      const life = (m.userData.p + t * 2.2) % 1;
      const from = i % 2 ? sink : mouth;
      const o = from.clone();
      o.y += i % 2 ? 0.7 : 0;
      m.position.set(o.x + m.userData.vx * life * 0.7, o.y + (m.userData.vy * 1.6 * life - 2.4 * life * life), o.z + m.userData.z);
      m.scale.setScalar(m.userData.s * (1 - life * 0.5));
      m.visible = on > 0;
    });

    return {
      scene, cam, over: true,
      dof: { focus: cam.position.z, aperture: 62, nearK: 0.4 },
      grade: { ...BRIGHT_GRADE, exposure: 0.84, tint: [1.02, 0.99, 0.98], bloom: 0.12, glow: 0.07, lift: [0.012, 0.008, 0.01], contrast: 1.14, vignette: 0.48, sat: 1.08 },
      shutter: (t > 24.72 && t < 25.0) || (t > 25.25 && t < 25.55) ? 0.7 : 0.4,
    };
  };
});

// ===================== shots 17-18: lounging on the mantel, then the whole family =====================
// camera that zooms out by factor k about the mantel (k = 1 close, 0.61 wide)
function pullBack(cam, k) {
  const A = (212 * (1 - k)) / 0.39, B = (-22 * (1 - k)) / 0.39;
  cam.position.set((640 * (1 - k) - A) / (100 * k), (B - 360 * (1 - k)) / (100 * k), 12 / k);
}

shot('17-18  on the mantel, then everyone', 626, 720, () => {
  const scene = newScene('bright', '#a8a6a8', 0.52);
  const cam = makeCam(12);
  const base = makeCam(12);
  const wide = makeCam(12);
  pullBack(wide, 0.61);
  const L = lights(scene, { sky: '#eef0ff', ground: '#4a2c20', amb: 0.78, key: '#fff0e6', keyI: 1.8, keyPos: [-5, 7, 9], back: '#ffc498', backI: 1.7, backPos: [6, 5, -3], size: 14, fill: 0.34 });
  const p = (px, py, z) => P(base, px, py, z);
  const W = (px, py, z) => wp(base, px, py, z);
  const u = (px, z) => Sc(base, px, z);
  const pw = (px, py, z) => P(wide, px, py, z);
  const WW = (px, py, z) => wp(wide, px, py, z);
  const uw = (px, z) => Sc(wide, px, z);

  // ---- walls, television ----
  wallPlane(scene, ...W(700, 300, -1.6), u(3400, -1.6), u(2600, -1.6), '#b8b8c2', { tex: false });
  const trim = mcached('trim17', () => std('#d4d0cc', { roughness: 0.5 }));
  for (const [x, wpx] of [[305, 46], [1158, 44]]) mesh(BOX(u(wpx, -1.45), u(1500, -1.45), 0.1), trim, scene, ...W(x, 60, -1.45));
  const tv = tvSet(scene, u(760, -1.25), u(450, -1.25), 'game', { gain: 0.5, soft: 5 });
  tv.g.position.copy(p(734, 170, -1.25));

  // ---- fireplace with its fire ----
  const fp = fireplace(scene, { cream: '#cdbc9e', fire: 1.2, pilasterX: 4.62, shelfY: 5.6, lift: 0 });
  fp.g.position.copy(p(722, 1004, -0.55));
  fp.g.scale.setScalar(0.78 * (12.55 / 12));
  point(scene, '#ff8a28', 26, ...W(722, 840, 0.7), 11);
  const hearthGlow = haloSprite('#ff7a1a', u(430, 0.2), 0.85, 0.7);
  hearthGlow.position.copy(p(722, 860, 0.2));
  scene.add(hearthGlow);
  const greens = ['#24560e', '#397416', '#163a0a', '#4a8418'];
  const g17 = (list, o) => garland(scene, list.map(([x, y, z]) => W(x, y, z)), o);
  g17([[255, 562, 0.35], [420, 550, 0.5], [600, 582, 0.55], [820, 588, 0.55], [1000, 563, 0.5], [1190, 534, 0.3]], { n: 150, size: 0.86, berries: 105, cones: 8, seed: 81, greens, berryR: 0.092, wide: 1.55, coneS: 1.35, coneL: 0.32 });
  g17([[270, 520, -0.2], [520, 500, -0.45], [800, 540, -0.35], [1060, 500, -0.3], [1200, 480, -0.4]], { n: 80, size: 0.72, berries: 36, cones: 4, seed: 82, greens, wide: 1.5, coneL: 0.32 });
  g17([[268, 540, 0.4], [250, 640, 0.55], [290, 720, 0.6], [270, 800, 0.5]], { n: 60, size: 0.74, berries: 36, cones: 3, seed: 83, greens, wide: 1.5, coneS: 1.5, coneL: 0.32 });
  g17([[1160, 530, 0.4], [1185, 630, 0.6], [1160, 730, 0.6], [1180, 820, 0.5]], { n: 70, size: 0.8, berries: 42, cones: 4, seed: 84, greens, wide: 1.5, coneS: 1.5, coneL: 0.32 });
  const stockX = [[558, 0, -0.1], [714, 1, 0.05], [872, 0, -0.04], [1036, 1, 0.08]];
  for (const [x, v, rz] of stockX) stocking(scene, ...W(x, 592, 0.6), v, { rz, s: u(94, 0.6), glowEdge: 0.45 });

  // ---- strings of coloured lights and the drone with its mistletoe ----
  const multi = ['#ff5a40', '#50e060', '#50a8ff', '#ffe060', '#ffffff'];
  lightString(scene, [W(-150, 40, -1.1), W(-20, 105, -1.1), W(100, 88, -1.1), W(250, 42, -1.1), W(330, -10, -1.1)], 20, 0.2, { colors: multi, k: 4.5, halo: 3.2, seed: 91, wire: '#8a9288' });
  lightString(scene, [W(1180, 20, -1.1), W(1260, 85, -1.1), W(1380, 100, -1.1), W(1520, 40, -1.1)], 14, 0.2, { colors: multi, k: 4.5, halo: 3.2, seed: 92, wire: '#8a9288' });
  const dr = drone();
  scene.add(dr.g);
  dr.g.scale.setScalar(u(62, 0.4));
  const fly = drone();
  dimmed(fly, 0.16);
  // silhouetted against the room as it passes the lens: no glare from its lamps
  fly.g.traverse((o) => {
    if (o.isSprite) o.visible = false;
    else if (o.material?.isMeshBasicMaterial) o.material.color.multiplyScalar(0.25);
  });
  scene.add(fly.g);

  // ---- the lounging hero's legs ----
  const joggers = mcached('joggers', () => knit(yarnTex('#b9b1ac', { repeat: [3, 6], heather: 0.55 }), { nRepeat: [9, 20], nScale: 1.1 }));
  const mkLeg = (pts, radii, fz) => {
    const l = new Limb(joggers, radii.map(([v, r]) => [v, u(r, 0.1)]), { seg: 48, radial: 24, uvLen: 3 });
    scene.add(l.mesh);
    l.set(pts.map(([x, y, z]) => p(x, y, z)));
    addFuzz(l.mesh, { count: 2600, length: 0.05, color: '#e8e2dc', seed: fz });
    return l;
  };
  mkLeg([[672, 398, 0.05], [790, 420, 0.1], [895, 456, 0.1], [990, 484, 0.1], [1085, 498, -0.2]], [[0, 56], [0.4, 40], [0.7, 38], [1, 26]], 4);
  mkLeg([[668, 408, 0.45], [668, 500, 0.9], [740, 556, 1.1], [840, 546, 1.1], [938, 518, 1.0]], [[0, 52], [0.3, 66], [0.65, 44], [1, 28]], 5);
  const upper = mcached('sneakUpper', () => knit(yarnTex('#3c0c16', { repeat: [6, 4], heather: 0.5 }), { nRepeat: [16, 12], nScale: 1.4, rim: 0.7 }));
  const soleM = mcached('sneakSole', () => std('#1a0c0e', { roughness: 0.65 }));
  const tanM = mcached('sneakTan', () => std('#b4702c', { roughness: 0.5 }));
  const redM = mcached('sneakRed', () => std('#8a1220', { roughness: 0.55 }));
  // a trainer lying on its side along the shelf, toe to the right
  const mkShoe = (px, py, z, rz) => {
    const sh = group(scene);
    mesh(SPH(1, 32, 20), upper, sh, 0.06, 0.02, 0, { s: [0.74, 0.37, 0.4] });
    mesh(SPH(1, 24, 16), upper, sh, -0.42, 0.16, 0, { s: [0.34, 0.36, 0.38] });
    mesh(SPH(1, 24, 16), soleM, sh, 0.5, -0.06, 0.03, { s: [0.34, 0.25, 0.38] });
    mesh(RBOX(1.58, 0.2, 0.84, 0.095), soleM, sh, 0.03, -0.3, 0);
    mesh(RBOX(1.5, 0.05, 0.86, 0.02), redM, sh, 0.03, -0.22, 0);
    mesh(RBOX(0.46, 0.17, 0.09, 0.04), tanM, sh, -0.3, -0.07, 0.4);
    mesh(TOR(0.2, 0.08, 10, 24), redM, sh, -0.44, 0.42, 0, { r: [Math.PI / 2, 0.2, 0] });
    for (let i = 0; i < 4; i++) mesh(curveTube([[-0.2 + i * 0.17, 0.34 - i * 0.035, 0.18], [-0.1 + i * 0.17, 0.4 - i * 0.04, 0.3], [-0.02 + i * 0.17, 0.2 - i * 0.03, 0.4]], 0.028, 10, 6), redM, sh);
    sh.position.copy(p(px, py, z));
    sh.scale.setScalar(u(112, z));
    sh.rotation.set(0.12, -0.12, rz);
    return sh;
  };
  mkShoe(972, 515, 1.0, 0.04);
  mkShoe(1184, 504, -0.2, -0.03);

  // ---- the family who appear in the wide view ----
  const wideOnly = group(scene);
  const tr = tree(wideOnly, { h: uw(900, -0.4), rad: uw(215, -0.4), seed: 97, branches: 300, lights: 60, ornaments: 34, mode: 'can', baubleR: uw(24, -0.4), bulbSize: uw(17, -0.4), front: true });
  tr.g.position.copy(pw(35, 790, -0.9));
  const hoopG = group(wideOnly);
  miniHoop(hoopG, { red: '#c4141c' });
  hoopG.position.copy(pw(1068, 322, -1.0));
  hoopG.scale.setScalar(uw(82, -1.0));
  const ball = basketball(0.5);
  wideOnly.add(ball);
  // the big red frame of the toy hoop the boy is perched on
  mesh(curveTube([[1002, 372], [998, 205], [1018, 146], [1084, 128], [1150, 146], [1172, 205], [1168, 372]].map(([x, y]) => pw(x, y, -1.1)), uw(8, -1.1), 90, 10), mcached('hoopArch', () => glossy('#c4141c', { rough: 0.3 })), wideOnly);
  const redKnit = mcached('couchRed', () => knit(yarnTex('#54070e', { repeat: [14, 6], heather: 0.4 }), { nRepeat: [34, 16], nScale: 1.8, rim: 1.2, fuzz: 0.3 }));
  const lumpy = (px, py, z, rx, ry, seed, count) => {
    const m = mesh(SPH(1, 64, 40), redKnit, wideOnly, ...WW(px, py, z));
    m.scale.set(uw(rx, z), uw(ry, z), uw(90, z));
    addFuzz(m, { count, length: 0.05, color: '#701820', seed });
    return m;
  };
  lumpy(470, 728, 4.6, 300, 165, 21, 7000);
  lumpy(765, 742, 4.5, 140, 150, 22, 2600);
  const couchArm = mcached('couchArm17', () => std('#b0a090', { roughness: 0.8 }));
  mesh(RBOX(uw(200, 4.4), uw(120, 4.4), 1, 0.35), couchArm, wideOnly, ...WW(1215, 715, 4.4));
  mesh(RBOX(uw(190, 4.2), uw(110, 4.2), 1, 0.35), couchArm, wideOnly, ...WW(40, 715, 4.2));
  const fgCan = sodaCan('cran'), fgCan2 = sodaCan('silver'), kidCan = sodaCan('green');
  wideOnly.add(fgCan, fgCan2, kidCan);
  const glassW = hollyGlass(9, { fill: 0.6 });
  wideOnly.add(glassW.g);
  holdCan(fgCan, wide, 296, 540, 3.0, 82, -0.04, 0.4);
  holdCan(fgCan2, wide, 245, 452, 1.4, 40, 0.1, 0.4);
  holdCan(kidCan, wide, 1020, 560, 2.4, 52, 0.12, 0.6);

  const hCan = sodaCan('cran'), gCan = sodaCan('cran');
  scene.add(hCan, gCan);
  const phone = smartphone();
  wideOnly.add(phone);
  const th = 1.22; // roll of the reclining torso
  // screen-space direction -> the rolled puppet's local frame
  const lr = (x, y, z) => [x * Math.cos(th) + y * Math.sin(th), -x * Math.sin(th) + y * Math.cos(th), z];

  return (t) => {
    mood('bright');
    setRim('#ffe4cc', 0.55, [0.55, 0.5, -0.3]);
    const s = onTwos(t);
    tv.draw(t);
    const q = kf(t, [[26.2, 0], [27.0, 1, 'io']]);
    tv.pan(lerp(0.085, 0.02, q), lerp(0.0, -0.035, q), 0.8);
    fp.tick(t);
    const k = kf(t, [[26.95, 1], [27.083, 0.964], [27.167, 0.928], [27.25, 0.882], [27.333, 0.836], [27.5, 0.715], [27.667, 0.645], [28.0, 0.61, 'out2'], [30, 0.6]]);
    pullBack(cam, k);
    cam.position.x += wob(t * 0.7, 41) * 0.018;
    cam.position.y += wob(t * 0.8, 42) * 0.014;
    wideOnly.visible = t > 27.22;

    // ---- hero ----
    const kiss = smooth(26.86, 27.0, s) * (1 - smooth(27.36, 27.55, s));
    const toast = smooth(27.55, 27.9, s);
    const h = at(scene, 'heroLie', base, 284 + kiss * 12, 296 + kiss * 2, 97, 0.5, 0, th);
    idle(h, t, 71, {
      lookX: kf(s, [[26.08, 0.1], [26.35, -0.55], [26.7, -0.5], [26.85, 0.15], [27.55, 0.1], [28.3, 0.35], [28.8, 0]]),
      lookY: 0,
      smile: kf(s, [[26.08, 0.8], [26.7, 0.65], [27.0, 0.95], [27.6, 0.85], [28.2, 1], [30, 0.9]]),
      jaw: kf(s, [[26.08, 0.14], [26.6, 0.05], [27.55, 0.02], [27.8, 0.2], [28.2, 0.28], [28.6, 0.12], [29.3, 0.26]]),
      brow: kf(s, [[26.08, 0.35], [26.9, 0.15], [27.0, 0.5], [28.0, 0.6]]),
      droop: kf(s, [[26.08, 0.28], [27.55, 0.28], [27.8, 0.08]]),
      squint: kiss * 0.5,
      blink: kiss > 0.6 ? 0.94 : undefined,
    }, [kf(s, [[26.08, 0.12], [26.4, -0.18], [26.9, 0.05], [27.6, 0.1]]), kiss * 0.05, -th + 0.1 + kiss * 0.1 + toast * 0.04]);
    // propped on one elbow
    arm(h, 'R', base, [292 + kiss * 8, 462, 0.55], [330 + kiss * 14, 372 + kiss * 4, 1.05], 'fist', lr(0.35, 0.94, 0), lr(0.25, 0, -0.97), L2(h, base, 405, 345, 0.1));
    // the other arm rests along the body holding a can, then raises it in a toast
    const cx = kf(t, [[26.08, 846], [27.55, 846], [28.0, 585, 'out'], [28.28, 440], [28.75, 560], [29.33, 690], [29.55, 740, 'out'], [30, 736]]);
    const cy = kf(t, [[26.08, 340], [26.6, 346], [27.55, 340], [28.0, 205, 'out'], [28.28, 258], [28.75, 240], [29.33, 200], [29.55, 128, 'out'], [30, 126]]);
    const crz = kf(t, [[27.55, 0.03], [28.0, -0.35], [28.28, 0.1], [29.55, 0.42]]);
    holdCan(hCan, base, cx, cy + Math.sin(s * 3) * 2, 0.8, 118, crz, 0.25);
    arm(h, 'L', base, [lerp(646, 590, toast), lerp(292, 300, toast), 0.5], [cx - 36, cy + 14, 0.95], 'hold', lr(0.92, -0.1, 0), lr(0.35, 0.05, -0.94), L2(h, base, 505, 268, 0.15));

    // ---- grandma: admires, leans in for a kiss on the cheek, settles back with her can ----
    const lean = kf(s, [[26.6, 0], [26.86, 0.45, 'io'], [27.0, 1, 'out']]);
    const back = kf(s, [[27.36, 0], [27.95, 1, 'io']]);
    const gx = lerp(lerp(kf(s, [[26.08, 126], [26.4, 142], [26.62, 138]]), 197, lean), 138, back);
    const gy = lerp(lerp(kf(s, [[26.08, 352], [26.4, 348], [26.62, 354]]), 322, lean), 398, back);
    const g = at(scene, 'grandma', base, gx, gy, 90, 0.35, lerp(lerp(0.35, 1.22, lean), 0.4, back), lerp(lerp(-0.05, -0.2, lean), 0.06, back));
    idle(g, t, 72, {
      lookX: lerp(0.4, 0, back), smile: lerp(lerp(0.8, 0.1, lean), 0.8, back), jaw: lerp(lerp(0.2, 0.05, lean), 0.18, back),
      brow: 0.3, blink: lean > 0.8 && back < 0.4 ? 1 : undefined,
    }, [lerp(0.1, 0, back), 0, lerp(lerp(0.06, -0.05, lean), 0.05, back)]);
    const gcx = lerp(kf(s, [[26.08, 140], [26.75, 120], [27.0, 190], [27.36, 182]]), 80, back);
    const gcy = lerp(kf(s, [[26.08, 606], [26.75, 618], [27.0, 560], [27.36, 555]]), 380, back);
    holdCan(gCan, base, gcx, gcy, 1.4, 108, lerp(-0.18, 0.12, back), 0.5);
    arm(g, 'L', base, [gcx + 80, gcy + 80, 0.8], [gcx + 26, gcy + 28, 1.5], 'hold', [-0.7, 0.55, 0.1], [0, 0.2, -1]);
    arm(g, 'R', base, [gx - 130, gy + 300, 0.3], [gx - 80, gy + 420, 0.8], 'relaxed', [0.2, -1, 0]);

    // ---- drones ----
    dr.g.visible = t < 28.4;
    flyDrone(dr, t, (tt) => {
      const v = p(326 + Math.sin(tt * 2.2) * 16 + wob(tt, 61) * 8, 48 + Math.sin(tt * 3.1) * 8, 0.4);
      return [v.x, v.y, v.z];
    }, { yaw: -0.3, lightI: 1.2 });
    fly.g.visible = t > 28.46 && t < 29.16;
    if (fly.g.visible) {
      fly.g.scale.setScalar(uw(245, 6.0));
      flyDrone(fly, t, (tt) => {
        const x = kf(tt, [[28.4, -300], [28.5, 40, 'lin'], [28.66, 300, 'lin'], [28.83, 600, 'lin'], [29.0, 910, 'lin'], [29.16, 1500, 'lin']]);
        const y = kf(tt, [[28.4, 130], [28.5, 125], [28.75, 165], [29.0, 115], [29.16, -90, 'in']]);
        const v = pw(x, y, 6.0);
        return [v.x, v.y, v.z];
      }, { yaw: 0.55, tiltK: 0.1, lightI: 0.4 });
    }

    // ---- everyone else ----
    if (wideOnly.visible) {
      const a = smooth(27.22, 28.0, t);
      const put2 = (name, px, py, hh, z, yaw, roll = 0) => {
        const c = C(name);
        use(scene, c.g);
        c.g.position.copy(pw(px, py, z));
        c.g.scale.setScalar(uw(hh, z));
        c.g.rotation.set(0, yaw, roll);
        c.g.visible = true;
        return c;
      };
      const bob = (i) => Math.sin(s * 5 + i * 2) * 2;
      const kid = put2('boy', 1086, 134 + bob(1), 50, -0.4, -0.2, 0.03);
      idle(kid, t, 73, { smile: 0.6, lookY: s > 29.2 ? 0 : -0.5, lookX: -0.3 }, [-0.1, s > 29.2 ? 0 : 0.2, 0.03]);
      for (const [side, d] of [['R', -1], ['L', 1]]) arm(kid, side, wide, [1088 + d * 56, 244, 0.4], [1088 + d * 20, 232, 1.3], 'hold', [-d * 0.8, 0.2, 0.4], [-d, 0, 0]);
      phone.position.copy(pw(1088, 218, 0.9));
      phone.scale.setScalar(uw(52, 0.9));
      phone.rotation.set(0.3, 0, Math.PI / 2);

      const tn = put2('teen', 918 + (1 - a) * 130, 350 + bob(2), 50, 0.5, -0.5);
      idle(tn, t, 74, { lookX: -0.6, lookY: 0.5, smile: 0.5, jaw: s > 28 && s < 28.6 ? 0.25 : 0.05 }, [-0.2, -0.15, 0.04]);
      arm(tn, 'R', wide, [845, 500, 0.6], [905, 466, 1.4], 'hold', [0.6, 0.6, 0], [0.3, 0, -1]);
      const bx = kf(t, [[27.25, 1060], [27.5, 1010], [27.75, 892], [28.0, 888], [28.28, 1000], [29.0, 988], [29.55, 980], [30, 984]]);
      const by = kf(t, [[27.25, 690], [27.5, 600], [27.75, 520], [28.0, 436], [28.28, 330], [29.0, 342], [29.55, 580], [30, 570]]);
      ball.position.copy(pw(bx, by, 1.1));
      ball.scale.setScalar(uw(54, 1.1));
      ball.rotation.set(t * 3, t * 1.3, 0);
      arm(tn, 'L', wide, [1010, 470 - (by < 400 ? 50 : 0), 0.4], [bx + 18, by + 30, 0.9], 'cup', [-0.4, 0.9, 0], [-0.3, 0.6, 0.6]);
      glassW.g.position.copy(pw(914, 455, 2.0));
      glassW.g.scale.setScalar(uw(62, 2.0));
      glassW.g.rotation.set(0.1, 0, -0.06);

      const au = put2('auntie', 1092 + (1 - a) * 90, 392 + bob(3), 53, 1.0, -0.65);
      idle(au, t, 75, { smile: 0.85, lookX: -0.5, lookY: 0.4, jaw: 0.2 + (s > 28.9 && s < 29.4 ? 0.2 : 0) }, [-0.15, -0.1, -0.05]);
      restArms(au, t, 75);
      const man = put2('cardigan', 1240 + (1 - a) * 100, 292 + bob(4), 52, -0.2, -0.45);
      idle(man, t, 76, { smile: 0.9, lookX: -0.5, lookY: 0.2, jaw: 0.28 }, [-0.1, -0.05, 0.05]);
      restArms(man, t, 76);
      const gl = put2('girl', 1050 + (1 - a) * 60, 466 + (1 - a) * 90 + bob(5), 46, 2.0, -0.8);
      idle(gl, t, 77, { smile: 0.8, lookX: -0.6, lookY: 0.5, jaw: 0.15 }, [-0.1, -0.2, 0]);
      arm(gl, 'R', wide, [985, 520, 0.8], [990, 462, 1.5], 'open', [-0.2, 1, 0], [0.2, 0, 1]);
      const sis = put2('sis', 172 - (1 - a) * 90, 418 + bob(6), 62, 1.2, 0.55, -0.04);
      idle(sis, t, 78, { smile: 0.7, lookX: 0.6, lookY: 0.5 }, [0.15, -0.1, 0.04]);
      restArms(sis, t, 78);
      // backs of heads across the front
      const b1 = put2('backA', 62, 512 + (1 - a) * 120, 118, 3.6, Math.PI - 0.3);
      b1.face({});
      restArms(b1, t, 79);
      const b2 = put2('backB', 548, 488 + (1 - a) * 160 + bob(7), 104, 3.9, Math.PI + 0.12);
      b2.face({});
      restArms(b2, t, 80);
      const b3 = put2('backC', 1196, 492 + (1 - a) * 130, 80, 3.2, Math.PI + 0.5);
      b3.face({});
      restArms(b3, t, 81);
    }
    for (const n of ['boy', 'teen', 'auntie', 'cardigan', 'girl', 'sis', 'backA', 'backB', 'backC']) {
      const c = CAST[n];
      if (c && c.g.parent === scene) c.g.visible = wideOnly.visible;
    }

    return {
      scene, cam,
      dof: { focus: cam.position.z - 0.15, aperture: lerp(46, 40, smooth(27.2, 28.0, t)), nearK: t > 28.5 && t < 29.16 ? 0.4 : 0.9 },
      grade: {
        ...BRIGHT_GRADE, exposure: lerp(0.86, 0.88, smooth(27.2, 28, t)), tint: [1.0, 1.0, 1.02], bloom: 0.26, glow: 0.1, sat: 0.98,
        lift: [lerp(0.032, 0.028, smooth(27.2, 28, t)), lerp(0.028, 0.024, smooth(27.2, 28, t)), lerp(0.038, 0.032, smooth(27.2, 28, t))], contrast: lerp(1.15, 1.16, smooth(27.2, 28, t)), vignette: lerp(0.26, 0.42, smooth(27.2, 28, t)),
      },
      shutter: t > 28.5 && t < 29.16 ? 0.55 : 0.2,
    };
  };
});
