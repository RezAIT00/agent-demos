// ===================== set pieces =====================
const C9 = ['#ff3326', '#35e04a', '#2f7bff', '#ffd21f', '#fff2d8'];
const WARM = '#ffb566';

function instanced(geo, mat, matrices, colors, { cast = true, recv = true } = {}) {
  const m = new THREE.InstancedMesh(geo, mat, matrices.length);
  matrices.forEach((mx, i) => m.setMatrixAt(i, mx));
  if (colors) colors.forEach((c, i) => m.setColorAt(i, c));
  m.castShadow = cast;
  m.receiveShadow = recv;
  m.computeBoundingSphere();
  return m;
}
const _q = new THREE.Quaternion(), _e = new THREE.Euler();
function mtx(x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
  return new THREE.Matrix4().compose(V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V3(sx, sy, sz));
}

// ---------- bulbs ----------
function bulbGeo() {
  return cached('bulbGeo', () => {
    const pts = [[0, -0.5], [0.16, -0.42], [0.25, -0.2], [0.22, 0.1], [0.12, 0.38], [0, 0.55]].map((p) => new THREE.Vector2(p[0], p[1]));
    return new THREE.LatheGeometry(pts, 12);
  });
}
const bulbMatFor = (color, k) => mcached('bulb' + color + k, () => glow(color, k));
function haloSprite(color, size, intensity = 1, opacity = 0.5) {
  const s = new THREE.Sprite(mcached('halo' + color + intensity + opacity, () => spriteMat(glowTex(), color, intensity, opacity)));
  s.scale.setScalar(size);
  return s;
}
function bulb(parent, x, y, z, color, size, { k = 7, halo = 3.2, rz = 0, rx = 0, socket = true } = {}) {
  const g = group(parent, x, y, z);
  g.rotation.set(rx, 0, rz);
  const m = new THREE.Mesh(bulbGeo(), bulbMatFor(color, k));
  m.scale.setScalar(size);
  g.add(m);
  if (socket) mesh(CYL(0.13, 0.15, 0.3, 8), mcached('socket', () => std('#1c3a1e', { roughness: 0.5 })), g, 0, -size * 0.55, 0, { s: size, cast: false });
  if (halo) g.add(haloSprite(color, size * halo, 0.9, 0.35));
  return g;
}
// a sagging string of bulbs through the given points
function lightString(parent, points, n, size, { colors = [WARM], k = 8, halo = 3.5, wire = '#1a2a18', jitter = 0.04, seed = 5, hang = true } = {}) {
  const g = group(parent);
  const curve = new THREE.CatmullRomCurve3(points.map((p) => V3(...p)));
  mesh(new THREE.TubeGeometry(curve, 120, size * 0.09, 5, false), mcached('wire' + wire, () => std(wire)), g, 0, 0, 0, { cast: false });
  const r = rng(seed);
  const bulbs = [];
  for (let i = 0; i < n; i++) {
    const p = curve.getPoint((i + 0.5) / n);
    const col = colors[i % colors.length];
    bulbs.push(bulb(g, p.x + (r() - 0.5) * jitter, p.y - (hang ? size * 0.75 : 0), p.z + (r() - 0.5) * jitter, col, size, { k, halo, rz: (hang ? Math.PI : 0) + (r() - 0.5) * 0.7 }));
  }
  return { g, bulbs };
}

// ---------- foliage ----------
function frondGeo(kind = 'fern') {
  return cached('frond' + kind, () => {
    const parts = [];
    const leaf = new THREE.SphereGeometry(1, 8, 6);
    const stem = new THREE.CylinderGeometry(0.018, 0.03, 1, 5);
    stem.translate(0, 0.5, 0);
    parts.push(stem.toNonIndexed());
    const n = kind === 'fern' ? 7 : 16;
    const r = rng(kind === 'fern' ? 3 : 4);
    for (let i = 0; i < n; i++) {
      const y = 0.12 + (i / n) * 0.82;
      for (const s of [-1, 1]) {
        const g = leaf.clone();
        const L = kind === 'fern' ? 0.19 * (1 - y * 0.45) : 0.17 * (1 - y * 0.35);
        g.scale(L, kind === 'fern' ? 0.055 : 0.02, kind === 'fern' ? 0.028 : 0.018);
        g.translate(L * 0.9, 0, 0);
        g.rotateZ(kind === 'fern' ? 0.55 : 0.8 + r() * 0.35);
        if (s < 0) g.scale(-1, 1, 1);
        if (kind !== 'fern') g.rotateY((i % 3) * 1.05);
        g.translate(0, y, 0);
        const ni = g.toNonIndexed();
        if (s < 0) { // keep winding outward after mirroring
          const p = ni.attributes.position.array;
          for (let k = 0; k < p.length; k += 9) for (let c = 0; c < 3; c++) { const t = p[k + 3 + c]; p[k + 3 + c] = p[k + 6 + c]; p[k + 6 + c] = t; }
          ni.computeVertexNormals();
        }
        parts.push(ni);
      }
    }
    const tip = leaf.clone();
    tip.scale(0.04, 0.12, 0.025);
    tip.translate(0, 1.0, 0);
    parts.push(tip.toNonIndexed());
    return mergeGeometries(parts);
  });
}
const leafMat = (name = 'garland') => mcached('leaf' + name, () => patch(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.58 }), { rim: 0.55, wrap: 0.5, wrapTint: [0.7, 1, 0.4] }));

function pineconeGeo(frost = false) {
  return cached('pinecone' + frost, () => {
    const parts = [];
    const scale = new THREE.SphereGeometry(0.2, 6, 5);
    for (let i = 0; i < 44; i++) {
      const t = i / 44;
      const a = i * 2.4;
      const rad = Math.sin(t * Math.PI * 0.92 + 0.15) * 0.38;
      const g = scale.clone();
      g.scale(1, 0.4, 0.75);
      g.rotateZ(-0.45);
      g.rotateY(-a);
      g.translate(Math.cos(a) * rad, t - 0.5, Math.sin(a) * rad);
      if (frost) {
        // white tips fading to brown at the root of every scale
        const p = g.attributes.position, c = new Float32Array(p.count * 3);
        for (let k = 0; k < p.count; k++) {
          const tip = smooth(-0.05, 0.1, Math.hypot(p.getX(k), p.getZ(k)) - rad);
          c.set([lerp(0.14, 1, tip), lerp(0.07, 0.94, tip), lerp(0.04, 0.84, tip)], k * 3);
        }
        g.setAttribute('color', new THREE.BufferAttribute(c, 3));
      }
      parts.push(g);
    }
    return mergeGeometries(parts);
  });
}

// garland following `points`; width = frond length
function garland(parent, points, { n = 130, size = 0.8, berries = 90, cones = 8, seed = 9, greens = ['#2f6a1e', '#3f7f27', '#1f4f1a', '#5a8f2c'], berryR = 0.075, wide = 1, coneS = 1, coneL = 1 } = {}) {
  const g = group(parent);
  const curve = new THREE.CatmullRomCurve3(points.map((p) => V3(...p)));
  const r = rng(seed);
  const ms = [], cs = [];
  const tan = V3();
  for (let i = 0; i < n; i++) {
    const u = (i + r() * 0.8) / n;
    const p = curve.getPoint(clamp(u));
    curve.getTangent(clamp(u), tan);
    const dir = (r() > 0.5 ? 1 : -1);
    const q = new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), tan.clone().multiplyScalar(dir).add(V3((r() - 0.5) * 1.1, (r() - 0.5) * 1.3, 0.1 + r() * 0.8)).normalize());
    q.multiply(new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), (r() - 0.5) * 1.4));
    const s = size * (0.65 + r() * 0.55);
    ms.push(new THREE.Matrix4().compose(p.add(V3((r() - 0.5) * size * 0.25, (r() - 0.5) * size * 0.25, (r() - 0.5) * size * 0.2)), q, V3(s * wide, s, s * wide)));
    cs.push(new THREE.Color(greens[(r() * greens.length) | 0]));
  }
  g.add(instanced(frondGeo('fern'), leafMat(), ms, cs));
  const bm = [];
  const berryMat = mcached('berry', () => glossy('#b0101c', { rough: 0.22 }));
  for (let i = 0; i < berries; i += 3) {
    const p = curve.getPoint(r());
    p.add(V3((r() - 0.5) * size * 0.5, (r() - 0.5) * size * 0.5, size * (0.18 + r() * 0.3)));
    for (let k = 0; k < 3; k++) bm.push(mtx(p.x + (r() - 0.5) * berryR * 3, p.y + (r() - 0.5) * berryR * 3, p.z + (r() - 0.5) * berryR * 2));
  }
  g.add(instanced(SPH(berryR, 10, 8), berryMat, bm, null, { cast: false }));
  if (cones) {
    const pm = [], pc = [];
    for (let i = 0; i < cones; i++) {
      const p = curve.getPoint((i + 0.3 + r() * 0.4) / cones);
      const s = size * (0.42 + r() * 0.15) * coneS;
      pm.push(mtx(p.x, p.y + (r() - 0.7) * size * 0.4, p.z + size * 0.35, r() * 1.2 - 0.3, r() * 3, r() * 2.4 - 1.2, s));
      pc.push(new THREE.Color().setHSL(0.06, 0.35, (0.18 + r() * 0.14) * coneL));
    }
    g.add(instanced(pineconeGeo(), mcached('coneMat', () => patch(new THREE.MeshStandardMaterial({ roughness: 0.75 }), { rim: 0.8 })), pm, pc));
  }
  return g;
}

// ---------- baubles ----------
function baubleTex(base, band) {
  return cached('bauble' + base + band, () => {
    const [c, g] = canvas(256, 128);
    g.fillStyle = base;
    g.fillRect(0, 0, 256, 128);
    if (band === 'stripe') {
      g.fillStyle = '#a80e18'; g.fillRect(0, 50, 256, 30);
      g.fillStyle = '#e8d9a0'; g.fillRect(0, 44, 256, 5); g.fillRect(0, 81, 256, 5);
    } else if (band === 'dots') {
      g.fillStyle = '#f4ead0';
      for (let x = 8; x < 256; x += 22) { g.beginPath(); g.arc(x, 40, 6, 0, 7); g.arc(x + 11, 78, 4, 0, 7); g.fill(); }
    } else if (band === 'flake') {
      g.strokeStyle = '#f0d68a'; g.lineWidth = 4;
      for (const cx of [32, 96, 160, 224]) { for (let a = 0; a < 6; a++) { g.beginPath(); g.moveTo(cx, 64); g.lineTo(cx + Math.cos(a * 1.047) * 26, 64 + Math.sin(a * 1.047) * 26); g.stroke(); } }
    }
    return toTex(c);
  });
}
const BAUBLES = [['#b8101c', 'flake'], ['#d29a22', 'stripe'], ['#237a24', 'dots'], ['#b8101c', ''], ['#d29a22', 'stripe'], ['#2c8a2c', '']];
function baubleMat(i) {
  const [base, band] = BAUBLES[i % BAUBLES.length];
  return mcached('baubleM' + base + band, () => new THREE.MeshPhysicalMaterial({ map: baubleTex(base, band), metalness: 0.65, roughness: 0.16, clearcoat: 1, envMapIntensity: 1.8 }));
}
function bauble(parent, x, y, z, r, i) {
  const g = group(parent, x, y, z);
  const b = mesh(SPH(r, 28, 20), baubleMat(i), g);
  b.rotation.set(0.15, i * 1.3, 0.1);
  mesh(CYL(r * 0.22, r * 0.22, r * 0.3, 12), mcached('capGold', () => metal('#e0bc60', 0.3)), g, 0, r * 1.08, 0, { cast: false });
  mesh(TOR(r * 0.13, r * 0.03, 6, 14), mcached('capGold', () => metal('#e0bc60', 0.3)), g, 0, r * 1.33, 0, { cast: false });
  return g;
}

// ---------- the Christmas tree ----------
// base at origin; height h, radius rad
function tree(parent, { h = 8, rad = 2.6, seed = 31, branches = 520, lights = 70, ornaments = 40, mode = 'bauble', lightColor = '#ffd890', lightK = 7, greens = ['#1c4a1a', '#27601f', '#163d18', '#35702a'], bulbSize = 0.16, baubleR = 0.22, star = null, front = false } = {}) {
  const g = group(parent);
  const r = rng(seed);
  const ms = [], cs = [];
  const up = V3(0, 1, 0);
  const radiusAt = (t) => rad * Math.pow(1 - t, 0.82) * (1 - 0.12 * Math.max(0, 0.15 - t) / 0.15) + 0.12;
  for (let i = 0; i < branches; i++) {
    const t = Math.pow((i + r()) / branches, 1.15) * 0.97;
    const a = i * 2.39996 + r() * 0.4;
    const R = radiusAt(t) * (0.82 + r() * 0.32);
    const dir = V3(Math.cos(a), -0.15 + r() * 0.5 + t * 0.5, Math.sin(a)).normalize();
    const base = V3(Math.cos(a) * R * 0.12, t * h + h * 0.04, Math.sin(a) * R * 0.12);
    const q = new THREE.Quaternion().setFromUnitVectors(up, dir);
    q.multiply(new THREE.Quaternion().setFromAxisAngle(up, r() * 6.28));
    const L = R * 1.02;
    const w = clamp(L * 0.9, 0.5, rad * 0.55);
    ms.push(new THREE.Matrix4().compose(base, q, V3(w, L, w)));
    cs.push(new THREE.Color(greens[(r() * greens.length) | 0]));
    // secondary sprigs near the tips
    for (let k = 0; k < 3; k++) {
      const s = base.clone().addScaledVector(dir, L * (0.35 + k * 0.2));
      const d2 = dir.clone().add(V3((r() - 0.5) * 1.6, (r() - 0.35) * 1.2, (r() - 0.5) * 1.6)).normalize();
      const q2 = new THREE.Quaternion().setFromUnitVectors(up, d2);
      q2.multiply(new THREE.Quaternion().setFromAxisAngle(up, r() * 6.28));
      const l2 = clamp(L * 0.42, 0.3, rad * 0.36);
      ms.push(new THREE.Matrix4().compose(s, q2, V3(l2 * 1.1, l2, l2 * 1.1)));
      cs.push(new THREE.Color(greens[(r() * greens.length) | 0]).multiplyScalar(1 + r() * 0.25));
    }
  }
  const needles = instanced(frondGeo('needle'), leafMat('needle'), ms, cs);
  g.add(needles);
  mesh(CYL(0.12, rad * 0.14, h * 0.95, 8), mcached('trunk', () => std('#3a2412')), g, 0, h * 0.48, 0);
  // inner mass so the tree reads as solid
  mesh(new THREE.ConeGeometry(rad * 0.55, h * 0.88, 14, 4), mcached('treeCore' + greens[0], () => std(new THREE.Color(greens[0]).multiplyScalar(0.45), { roughness: 0.95 })), g, 0, h * 0.5, 0);

  const bulbs = [];
  for (let i = 0; i < lights; i++) {
    const t = 0.04 + ((i + r() * 0.6) / lights) * 0.88;
    const a = front ? 1.5708 + Math.sin(i * 2.39996) * 1.7 : i * 2.39996 * 1.7;
    const R = radiusAt(t) * 0.98;
    bulbs.push(bulb(g, Math.cos(a) * R, t * h + h * 0.04, Math.sin(a) * R, lightColor, bulbSize, { k: lightK, halo: 2.6, rz: (r() - 0.5) * 1.6, rx: (r() - 0.5) * 1.2 }));
  }
  const orn = [];
  for (let i = 0; i < ornaments; i++) {
    const t = 0.05 + ((i + 0.5) / ornaments) * 0.8 + (r() - 0.5) * 0.04;
    const a = front ? 1.5708 + Math.sin(i * 2.39996 + 1) * 1.45 : i * 2.39996 + 1;
    const R = radiusAt(t) * 1.02;
    const x = Math.cos(a) * R, y = t * h + h * 0.04, z = Math.sin(a) * R;
    if (mode === 'bauble') orn.push(bauble(g, x, y, z, baubleR * (0.85 + r() * 0.35), i));
    else if (mode === 'can') {
      const c = sodaCan(['cran', 'green', 'silver', 'cran', 'green'][i % 5]);
      c.scale.setScalar(baubleR * 4.2);
      c.position.set(x * 1.04, y, z * 1.04);
      c.rotation.set((r() - 0.5) * 0.25, Math.PI / 2 - a + (r() - 0.5) * 0.5, (r() - 0.5) * 0.3);
      g.add(c);
      orn.push(c);
    }
  }
  let starG = null;
  if (star) {
    starG = starTopper(star);
    starG.position.set(0, h * 1.03, 0);
    starG.scale.setScalar(rad * 0.28);
    g.add(starG);
  }
  return { g, needles, bulbs, orn, star: starG, h, rad };
}
function starTopper(kind) {
  const g = new THREE.Group();
  const sh = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
    const R = i % 2 ? 0.45 : 1.1;
    i ? sh.lineTo(Math.cos(a) * R, Math.sin(a) * R) : sh.moveTo(Math.cos(a) * R, Math.sin(a) * R);
  }
  const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.18, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 2 });
  const mat = kind === 'silver' ? metal('#e8eef8', 0.28, { env: 2 }) : kind === 'gold' ? metal('#c8922c', 0.35) : glow('#fff6e0', 2.4);
  mesh(geo, mat, g, 0, 0, -0.09);
  const r = rng(12);
  const glitter = [];
  for (let i = 0; i < 160; i++) {
    const a = r() * Math.PI * 2, R = Math.sqrt(r()) * 0.85;
    glitter.push(mtx(Math.cos(a) * R * 0.8, Math.sin(a) * R * 0.8, 0.14 + r() * 0.05, r() * 3, r() * 3, r() * 3, 0.04 + r() * 0.04));
  }
  g.add(instanced(new THREE.TetrahedronGeometry(1), mat, glitter, null, { cast: false }));
  return g;
}

// ---------- gifts ----------
function present(parent, x, y, z, w, h, d, wrap, ribbon = '#2f8a28', ry = 0, { bow = true, rep = 1 } = {}) {
  const g = group(parent, x, y, z);
  g.rotation.y = ry;
  const tex = wrapTex(wrap).clone();
  tex.repeat.set(rep, rep);
  tex.needsUpdate = true;
  const m = patch(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45 }), { rim: 0.6 });
  mesh(RBOX(w, h, d, Math.min(w, h, d) * 0.05), m, g, 0, h / 2, 0);
  mesh(RBOX(w * 1.05, h * 0.16, d * 1.05, 0.03), m, g, 0, h * 0.93, 0);
  const rm = mcached('ribbon' + ribbon, () => knit(yarnTex(ribbon, { repeat: [1, 6] }), { nRepeat: [2, 12], nScale: 0.7, rim: 1 }));
  const rw = Math.min(w, d) * 0.12;
  mesh(RBOX(rw, h * 1.04, d * 1.08, 0.02), rm, g, 0, h / 2, 0);
  mesh(RBOX(w * 1.08, rw, rw, 0.02), rm, g, 0, h * 0.5, d / 2);
  if (bow) {
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.5;
      const loop = mesh(TOR(rw * 1.35, rw * 0.38, 8, 24), rm, g, Math.cos(a) * rw * 1.25, h + rw * 0.9, Math.sin(a) * rw * 1.25);
      loop.rotation.set(0, -a, 0.55);
      loop.scale.set(1.25, 0.75, 1.6);
    }
    mesh(SPH(rw * 0.7, 10, 8), rm, g, 0, h + rw * 0.55, 0);
  }
  return g;
}

// ---------- stockings ----------
// hangs from the origin; height about 2.4 units
function stocking(parent, x, y, z, variant, { rz = 0, s = 1, cuff, glowEdge = 0 } = {}) {
  const g = group(parent, x, y, z, s);
  g.rotation.z = rz;
  const sh = new THREE.Shape();
  sh.moveTo(-0.45, 0);
  sh.lineTo(0.45, 0);
  sh.lineTo(0.42, -1.25);
  sh.bezierCurveTo(0.42, -1.55, 0.5, -1.7, 0.62, -1.85);
  sh.bezierCurveTo(0.82, -2.15, 0.62, -2.45, 0.28, -2.4);
  sh.bezierCurveTo(-0.15, -2.3, -0.5, -1.95, -0.46, -1.45);
  sh.lineTo(-0.45, 0);
  const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.2, bevelEnabled: true, bevelSize: 0.1, bevelThickness: 0.12, bevelSegments: 5, curveSegments: 24 });
  const uv = geo.attributes.uv, pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) + 0.62) / 1.4, 1 + pos.getY(i) / 2.55);
  const body = mesh(geo, mcached('stockM' + variant + '_' + glowEdge, () => {
    const m = knit(stockingTex(variant), { nRepeat: [10, 22], nScale: 1.2, rim: 1.6 + glowEdge * 3, fuzz: 0.2 });
    if (glowEdge) { m.emissive.set('#ff8a30'); m.emissiveMap = stockingTex(variant); m.emissiveIntensity = 0.42 * glowEdge; }
    return m;
  }), g, 0, -0.35, -0.1);
  const lime = cuff ?? (variant % 2 === 0 ? '#79a81c' : '#7a0f1e');
  const cm = mcached('cuff' + lime, () => knit(yarnTex(lime, { repeat: [3, 1], heather: 0.3 }), { nRepeat: [8, 3], nScale: 1.4, rim: 1.4, fuzz: 0.3 }));
  const c = mesh(RBOX(1.16, 0.62, 0.62, 0.22, 4), cm, g, 0, -0.5, 0);
  addFuzz(c, { count: 1400, length: 0.07, color: variant % 2 === 0 ? '#a8d040' : '#a82a38', seed: 40 + variant });
  for (let i = 0; i < 5; i++) {
    const p = mesh(SPH(0.135, 14, 10), cm, g, -0.46 + i * 0.23, -0.84 + (i % 2) * 0.02, 0.3);
    addFuzz(p, { count: 130, length: 0.06, color: variant % 2 === 0 ? '#a8d040' : '#a82a38', seed: i });
  }
  mesh(TOR(0.14, 0.025, 6, 18), mcached('loopM', () => std('#7a0f1e')), g, 0, -0.1, 0);
  addFuzz(body, { count: 1800, length: 0.05, color: variant % 2 === 0 ? '#c8d878' : '#c85050', seed: 60 + variant });
  return g;
}

// ---------- candles ----------
function candle(parent, x, y, z, h = 0.8, r = 0.16, { holder = true } = {}) {
  const g = group(parent, x, y, z);
  mesh(CYL(r, r * 1.05, h, 18), mcached('wax', () => std('#d8c8a0', { roughness: 0.55, emissive: '#3a2410' })), g, 0, h / 2, 0);
  if (holder) mesh(CYL(r * 1.5, r * 1.7, r * 0.7, 18), mcached('capGold', () => metal('#e0bc60', 0.3)), g, 0, 0.02, 0);
  const f = new THREE.Mesh(bulbGeo(), bulbMatFor('#ffc060', 9));
  f.scale.set(r * 1.2, r * 2.0, r * 1.2);
  f.position.set(0, h + r * 1.1, 0);
  g.add(f);
  const hs = haloSprite('#ffb050', r * 9, 0.9, 0.4);
  hs.position.copy(f.position);
  g.add(hs);
  return g;
}

// ---------- bricks and fire ----------
function brickInstances(parent, list, seed, mat) {
  const r = rng(seed);
  const geo = cached('brickGeo', () => {
    const g = new RoundedBoxGeometry(1, 1, 1, 3, 0.09);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const n = 1 + (noise3(x * 5 + 3, y * 5, z * 5) - 0.5) * 0.09;
      p.setXYZ(i, x * n, y * n, z * n);
    }
    g.computeVertexNormals();
    return g;
  });
  const ms = [], cs = [];
  for (const [x, y, z, w, h, d, ry = 0, shade = 1] of list) {
    ms.push(mtx(x, y, z, (r() - 0.5) * 0.015, ry + (r() - 0.5) * 0.03, (r() - 0.5) * 0.015, w, h, d));
    cs.push(new THREE.Color().setHSL(0.03 + r() * 0.025, 0.12, 0.62 + r() * 0.38).multiplyScalar(shade));
  }
  const im = instanced(geo, mat, ms, cs);
  parent.add(im);
  return im;
}
const brickMat = () => mcached('brickMat', () => patch(new THREE.MeshStandardMaterial({ map: brickTex(), roughness: 0.82 }), { bump: 0.03, bumpScale: 11, rim: 0.4, mottle: 0.25, mottleScale: 5 }));

function flameMaterial(seed, intensity) {
  return new THREE.ShaderMaterial({
    uniforms: { uT: U.time, uSeed: { value: seed }, uK: { value: intensity } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform float uT, uSeed, uK; varying vec2 vUv; ${NOISE_GLSL}
      void main(){
        float t = floor(uT*12.0)/12.0*0.55 + uT*0.45;
        vec2 p = vUv; float x = p.x-0.5;
        float n = vn(vec3(p.x*3.2+uSeed, p.y*2.4 - t*3.4, t*0.9+uSeed))*0.72 + vn(vec3(p.x*7.0+uSeed*3.0, p.y*5.0 - t*6.0, t*1.7))*0.28;
        x += (n-0.5)*0.42*p.y;
        float w = 0.40*pow(max(0.0, 1.0-p.y), 0.72) + 0.02;
        float body = 1.0 - abs(x)/w;
        body += (n-0.52)*1.25*smoothstep(0.05, 0.6, p.y);
        body *= smoothstep(0.0, 0.09, p.y);
        float a = smoothstep(0.14, 0.23, body);
        if (a < 0.01) discard;
        float core = smoothstep(0.42, 0.72, body)*smoothstep(0.86, 0.42, p.y);
        // values are solved against the ACES curve: slightly negative blue keeps the yellow pure
        vec3 col = mix(vec3(0.72,0.07,-0.01), vec3(1.25,0.23,-0.04), smoothstep(0.2,0.42,body));
        col = mix(col, vec3(2.25,1.04,-0.2), core);
        gl_FragColor = vec4(col*uK, a);
      }`,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}
function flames(parent, list, intensity = 3.2) {
  for (const [x, y, z, w, h, seed, rz = 0] of list) {
    const geo = new THREE.PlaneGeometry(w, h);
    geo.translate(0, h / 2, 0);
    const m = new THREE.Mesh(geo, flameMaterial(seed, intensity));
    m.position.set(x, y, z);
    m.rotation.z = rz;
    parent.add(m);
  }
}
function log(parent, a, b, r) {
  const A = V3(...a), B = V3(...b);
  const len = A.distanceTo(B);
  const g = group(parent);
  g.position.copy(A).lerp(B, 0.5);
  g.quaternion.setFromUnitVectors(V3(0, 1, 0), B.clone().sub(A).normalize());
  const geo = new THREE.CylinderGeometry(r, r * 1.06, len, 22, 14, true);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const n = 1 + (noise3(x * 6, y * 3, z * 6) - 0.5) * 0.35 + 0.05 * Math.sin(y * 17);
    p.setXYZ(i, x * n, y, z * n);
  }
  geo.computeVertexNormals();
  const side = mcached('logSide', () => patch(new THREE.MeshStandardMaterial({ map: barkTex(), color: '#7a5844', roughness: 0.85, emissive: '#1c0600' }), { bump: 0.06, bumpScale: 9, rim: 0.7 }));
  const end = mcached('logEnd', () => std('#9a7660', { map: ringsTex(), roughness: 0.7, emissive: '#120500' }));
  mesh(geo, side, g);
  mesh(new THREE.CircleGeometry(r * 1.02, 22), end, g, 0, len / 2, 0, { r: [-Math.PI / 2, 0, 0] });
  mesh(new THREE.CircleGeometry(r * 1.08, 22), end, g, 0, -len / 2, 0, { r: [Math.PI / 2, 0, 0] });
  return g;
}
function embers(parent, { x = 0, y = 0, z = 0, w = 3, h = 3, n = 60, size = 0.045, seed = 91 } = {}) {
  const r = rng(seed);
  const list = [];
  const mat = bulbMatFor('#ffa028', 6);
  const geo = new THREE.TetrahedronGeometry(1);
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(geo, mat);
    parent.add(m);
    list.push({ m, x0: (r() - 0.5) * w * 0.6, z0: (r() - 0.5) * 0.7, ph: r(), sp: 0.25 + r() * 0.55, sw: r() * 6.28, s: size * (0.4 + r()) });
  }
  return (t) => {
    for (const e of list) {
      const u = (t * e.sp + e.ph) % 1;
      e.m.position.set(x + e.x0 + Math.sin(u * 9 + e.sw) * 0.18 * u + (u - 0.3) * 0.3 * Math.sin(e.sw), y + u * u * h * 0.4 + u * h * 0.6, z + e.z0);
      e.m.scale.setScalar(e.s * (1 - u) + 0.001);
      e.m.rotation.set(u * 11, u * 7, 0);
    }
  };
}

// firebox with logs, grate and flames. Opening is `w` wide, `h` high, floor at y = 0, front face at z = 0.
function firebox(parent, { w = 5.6, h = 3.2, d = 2.2, fire = 1, courses = true, lift = 0 } = {}) {
  const g = group(parent);
  const bm = brickMat();
  const list = [];
  const bh = 0.52;
  const rows = Math.ceil(h / bh) + 1;
  // splayed side walls and back wall
  for (let j = 0; j < rows; j++) {
    const y = bh * (j + 0.5);
    for (const s of [-1, 1]) {
      const long = (j % 2) ? 1.0 : 0.62;
      list.push([s * (w / 2 - 0.08), y, -long / 2 + 0.02, 0.62, bh * 0.93, long, 0]);
      list.push([s * (w / 2 - 0.34), y, -d * 0.55 - (j % 2) * 0.15, 0.4, bh * 0.93, d * 0.55, s * 0.28, 0.72]);
      list.push([s * (w / 2 - 0.55), y, -d * 0.95, 0.4, bh * 0.93, d * 0.4, s * 0.2, 0.45]);
    }
    const n = 6;
    for (let i = -1; i <= n; i++) list.push([-w * 0.4 + ((i + (j % 2) * 0.5) * w * 0.8) / (n - 0.5), y, -d - 0.12, (w * 0.8) / n, bh * 0.92, 0.3, 0, 0.36]);
  }
  // ceiling
  for (let i = 0; i < 7; i++) list.push([-w / 2 + (i + 0.5) * (w / 7), h + 0.2, -d * 0.55, (w / 7) * 0.93, 0.35, d, 0, 0.4]);
  // floor and front hearth course
  for (let i = 0; i < 6; i++) for (let k = 0; k < 3; k++) list.push([-w / 2 + (i + 0.5 + (k % 2) * 0.35) * (w / 6), -0.12, -0.35 - k * 0.72, (w / 6) * 0.95, 0.24, 0.68]);
  brickInstances(g, list, 3, bm);
  const front = [];
  for (let i = 0; i < 4; i++) front.push([-w / 2 - 0.1 + (i + 0.5) * ((w + 0.2) / 4), -0.38, 0.42, (w + 0.2) / 4 - 0.08, 0.55, 0.72]);
  brickInstances(g, front, 4, bm);
  // sooty mortar behind
  mesh(new THREE.PlaneGeometry(w + 0.4, h + 0.8), mcached('mortar', () => std('#2a0e04', { roughness: 1 })), g, 0, h / 2, -d - 0.3);
  for (const s of [-1, 1]) mesh(new THREE.PlaneGeometry(d, h + 0.4), mcached('mortar', () => std('#3a1408', { roughness: 1 })), g, s * (w / 2 + 0.16), h / 2, -d / 2, { r: [0, -s * Math.PI / 2, 0] });
  // grate
  const hot = group(g, 0, lift, 0);
  const iron = mcached('iron', () => patch(new THREE.MeshStandardMaterial({ color: '#241a12', metalness: 0.65, roughness: 0.5 }), { rim: 1 }));
  mesh(curveTube([[-1.55, 0.02, -0.3], [-1.4, 0.4, -0.32], [-1.05, 0.52, -0.34], [1.05, 0.52, -0.34], [1.4, 0.4, -0.32], [1.55, 0.02, -0.3]], 0.085, 60, 10), iron, hot);
  for (const x of [-1.05, -0.35, 0.42, 1.1]) {
    mesh(CYL(0.09, 0.1, 0.42, 10), iron, hot, x, 0.66, -0.36);
    mesh(CYL(0.05, 0.05, 1.1, 8), iron, hot, x, 0.5, -0.9, { r: [Math.PI / 2, 0, 0] });
  }
  // logs
  log(hot, [-0.98, 0.96, -0.36], [-0.62, 1.16, -1.45], 0.29);
  log(hot, [-0.62, 0.68, -0.52], [0.6, 1.68, -0.92], 0.17);
  log(hot, [1.34, 0.7, -0.56], [-0.16, 1.58, -0.98], 0.17);
  // ember bed
  const r = rng(17);
  const rock = new THREE.IcosahedronGeometry(1, 0);
  const em = [], ec = [];
  for (let i = 0; i < 380; i++) {
    em.push(mtx((r() - 0.5) * 2.5, 0.03 + r() * 0.15, -0.4 - r() * 0.85, r() * 3, r() * 3, r() * 3, 0.035 + r() * 0.06));
    const hot = r();
    ec.push(new THREE.Color(hot > 0.84 ? '#ff7a18' : hot > 0.55 ? '#7a1604' : '#140503').multiplyScalar(hot > 0.84 ? 2.2 : 1));
  }
  hot.add(instanced(rock, mcached('emberM', () => new THREE.MeshBasicMaterial()), em, ec, { cast: false }));
  let tick = () => {};
  if (fire) {
    flames(hot, [
      [0.12, 0.62, -1.12, 1.7, 1.45, 1.3], [0.72, 0.62, -1.05, 1.15, 1.85, 4.1, -0.14], [-0.34, 0.6, -1.02, 1.05, 1.65, 7.7, 0.12],
      [0.22, 0.55, -0.62, 1.6, 0.95, 2.9], [-0.72, 0.42, -0.7, 0.55, 0.7, 5.2], [0.95, 0.42, -0.72, 0.5, 0.75, 8.8],
    ], 1.55 * fire);
    const e = embers(hot, { y: 1.3, z: -0.75, w: 2.4, h: 2.1, n: 26 });
    const halo = haloSprite('#ff8a10', 3.0, 0.8, 0.45);
    halo.position.set(0.05, 1.0, -0.8);
    hot.add(halo);
    const l = new THREE.PointLight('#ffa030', 17 * fire, 14, 1.7);
    l.position.set(0, 1.3, -0.35);
    hot.add(l);
    tick = (t) => {
      e(t);
      const s = onTwos(t);
      l.intensity = (17 + wob(s * 9, 2) * 4) * fire;
    };
  }
  return { g, tick };
}

// ---------- mantelpiece ----------
function rosette(parent, x, y, z, r, mat) {
  const g = group(parent, x, y, z);
  mesh(RBOX(r * 2.5, r * 2.5, 0.12, 0.04), mat, g, 0, 0, -0.06);
  mesh(TOR(r, r * 0.13, 8, 32), mat, g, 0, 0, 0.02);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    mesh(SPH(r * 0.36, 10, 8), mat, g, Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5, 0.03, { s: [1.35, 0.6, 0.45], r: [0, 0, a] });
  }
  mesh(SPH(r * 0.24, 12, 10), mat, g, 0, 0, 0.08);
  return g;
}
// whole fireplace wall unit: floor at y = 0, centred on x = 0, front at z = 0
function fireplace(parent, { cream = '#d9c49a', fire = 1, pilasterX = 3.5, shelfY = 4.65, lift = 0 } = {}) {
  const g = group(parent);
  const mat = mcached('cream' + cream, () => patch(new THREE.MeshStandardMaterial({ map: paintTex(cream), roughness: 0.48 }), { rim: 0.7, bump: 0.008, bumpScale: 8 }));
  const box = firebox(g, { w: 5.6, h: 3.25, fire, lift });
  const oh = 3.25;
  for (const s of [-1, 1]) {
    const px = s * pilasterX;
    mesh(RBOX(0.95, oh + 0.1, 0.42, 0.04), mat, g, px, oh / 2, 0.08);
    for (let i = -2; i <= 2; i++) mesh(CAP(0.045, oh - 0.9, 4, 8), mat, g, px + i * 0.15, oh / 2 + 0.05, 0.3);
    mesh(RBOX(1.08, 0.3, 0.56, 0.05), mat, g, px, 0.05, 0.08);
    mesh(RBOX(1.08, 0.18, 0.56, 0.05), mat, g, px, oh + 0.02, 0.08);
    mesh(RBOX(1.0, shelfY - oh - 0.2, 0.46, 0.03), mat, g, px, (oh + shelfY - 0.1) / 2, 0.08);
    rosette(g, px, (oh + shelfY) / 2, 0.36, 0.3, mat);
    mesh(RBOX(0.16, oh + 0.3, 0.3, 0.03), mat, g, s * 2.92, oh / 2, 0.02);
  }
  mesh(RBOX(6.1, shelfY - oh - 0.28, 0.3, 0.03), mat, g, 0, (oh + shelfY) / 2 - 0.02, -0.02);
  mesh(RBOX(5.9, 0.14, 0.36, 0.04), mat, g, 0, oh + 0.12, 0.02);
  // shelf mouldings
  mesh(RBOX(2 * pilasterX + 1.25, 0.14, 0.7, 0.05), mat, g, 0, shelfY - 0.16, 0.12);
  mesh(RBOX(2 * pilasterX + 1.4, 0.1, 0.85, 0.04), mat, g, 0, shelfY - 0.04, 0.16);
  mesh(RBOX(2 * pilasterX + 1.65, 0.24, 1.2, 0.07), mat, g, 0, shelfY + 0.13, 0.24);
  return { g, tick: box.tick, mat, shelfTop: shelfY + 0.25 };
}

// ---------- TV with a basketball broadcast ----------
function drawCourt(g, W, H, t, mode) {
  // crowd
  g.fillStyle = mode === 'photo' ? '#cdbfa6' : '#241a1c';
  g.fillRect(0, 0, W, H);
  const r = rng(404);
  const cols = ['#a8323c', '#d8d0c4', '#3a6a48', '#8a8a92', '#b87a50', '#2c3a58', '#c8a438'];
  const horizon = mode === 'badge' ? H * 0.16 : mode === 'photo' ? H * 0.1 : mode === 'court' ? H * 0.2 : H * 0.64;
  for (let j = 0; j < 13; j++) {
    for (let i = 0; i < 52; i++) {
      const loose = mode === 'game' ? 1 : 0; // broadcast crowd: uneven rows, mixed sizes
      const x = (i + (j % 2) * 0.5) * (W / 50) + r() * 6 + loose * (r() - 0.5) * 22;
      const y = horizon - (13 - j) * (horizon / 14) + r() * 5 + loose * (r() - 0.5) * 18;
      const wobble = Math.sin(t * 5 + r() * 20) * 1.2;
      const k = 1 + loose * (r() - 0.35) * 0.9;
      g.fillStyle = cols[(r() * cols.length) | 0];
      g.fillRect(x - 6 * k, y + 4 * k + wobble, 12 * k, 15 * k);
      g.fillStyle = ['#c89070', '#7a4a30', '#e0b090'][(r() * 3) | 0];
      g.beginPath();
      g.arc(x, y + wobble, 4.6 * k, 0, 7);
      g.fill();
    }
  }
  if (mode === 'game') {
    // arena haze: the far stands sit back in grey
    const sh = g.createLinearGradient(0, 0, 0, horizon);
    sh.addColorStop(0, 'rgba(66,62,68,0.72)');
    sh.addColorStop(1, 'rgba(128,112,110,0.36)');
    g.fillStyle = sh;
    g.fillRect(0, 0, W, horizon);
  }
  // wooden floor
  const fl = g.createLinearGradient(0, horizon, 0, H);
  fl.addColorStop(0, '#c9985a');
  fl.addColorStop(1, '#e6c48c');
  g.fillStyle = fl;
  g.fillRect(0, horizon, W, H - horizon);
  g.strokeStyle = 'rgba(120,70,20,0.25)';
  for (let x = 0; x < W; x += 22) { g.beginPath(); g.moveTo(x, horizon); g.lineTo((x - W / 2) * 1.5 + W / 2, H); g.stroke(); }
  g.strokeStyle = '#f4efe2';
  g.lineWidth = 4;
  if (mode === 'court') {
    const fh = H - horizon;
    g.fillStyle = '#2f8a4c';
    g.beginPath(); g.moveTo(0, horizon + fh * 0.3); g.lineTo(W * 0.36, horizon + fh * 0.2); g.lineTo(W * 0.5, horizon + fh * 0.5); g.lineTo(0, horizon + fh * 0.68); g.fill();
    g.beginPath();
    g.moveTo(0, horizon + fh * 0.12); g.lineTo(W, horizon + fh * 0.02);
    g.moveTo(0, horizon + fh * 0.3); g.lineTo(W * 0.36, horizon + fh * 0.2); g.lineTo(W * 0.5, horizon + fh * 0.5); g.lineTo(0, horizon + fh * 0.68);
    g.moveTo(W * 0.04, horizon + fh * 0.1); g.bezierCurveTo(W * 0.78, horizon + fh * 0.08, W * 0.86, horizon + fh * 0.7, W * 0.06, horizon + fh * 0.92);
    g.moveTo(W * 0.86, horizon); g.lineTo(W * 0.99, H);
    g.stroke();
    g.beginPath(); g.ellipse(W * 0.43, horizon + fh * 0.36, W * 0.1, fh * 0.11, -0.12, 0, Math.PI * 2); g.stroke();
    return;
  }
  g.beginPath();
  g.ellipse(W * 0.5, horizon + (H - horizon) * 0.35, W * 0.28, (H - horizon) * 0.32, 0, 0, Math.PI * 2);
  g.moveTo(0, horizon + 5);
  g.lineTo(W, horizon + 5);
  g.moveTo(W * 0.12, horizon);
  g.quadraticCurveTo(W * 0.5, H * 1.35, W * 0.88, horizon);
  g.stroke();
  g.fillStyle = '#2f9a50';
  g.beginPath();
  g.moveTo(0, horizon);
  g.lineTo(W * 0.16, horizon);
  g.lineTo(0, horizon + (H - horizon) * 0.42);
  g.fill();
}
function player(g, x, y, s, jersey, skin, arms) {
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  g.strokeStyle = skin;
  g.lineCap = 'round';
  g.lineWidth = 9;
  g.beginPath();
  g.moveTo(-8, -28); g.lineTo(-13, 0);
  g.moveTo(8, -28); g.lineTo(14, 0);
  g.stroke();
  g.fillStyle = jersey;
  g.beginPath();
  g.moveTo(-16, -66); g.lineTo(16, -66); g.lineTo(13, -26); g.lineTo(-13, -26);
  g.fill();
  g.fillStyle = skin;
  g.beginPath();
  g.arc(0, -78, 10, 0, 7);
  g.fill();
  g.lineWidth = 7.5;
  g.beginPath();
  if (arms === 'shoot') { g.moveTo(-12, -62); g.lineTo(-14, -92); g.lineTo(-2, -106); g.moveTo(12, -62); g.lineTo(13, -90); g.lineTo(3, -108); }
  else if (arms === 'block') { g.moveTo(-14, -62); g.lineTo(-28, -88); g.moveTo(14, -62); g.lineTo(28, -88); }
  else { g.moveTo(-14, -62); g.lineTo(-26, -38); g.moveTo(14, -62); g.lineTo(26, -38); }
  g.stroke();
  g.restore();
}
function tvSet(parent, w, h, mode = 'game', { frame = '#17120f', gain = 1, soft = 0 } = {}) {
  const g = group(parent);
  const [c, ctx] = canvas(960, Math.round((960 * h) / w));
  const tex = toTex(c, { wrap: false });
  const W = c.width, H = c.height;
  const [small, sctx] = soft ? canvas(Math.round(W / soft), Math.round(H / soft)) : [null, null];
  mesh(RBOX(w + 0.36, h + 0.36, 0.22, 0.06), mcached('tvFrame' + frame, () => glossy(frame, { rough: 0.35, env: 0.5 })), g, 0, 0, -0.14);
  mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(gain, gain, gain) }), g, 0, 0, 0.0, { cast: false, recv: false });
  let last = -1;
  // crop window into the broadcast so the TV camera can pan: u,v of the top-left corner and size
  const pan = (u, v, size) => {
    tex.repeat.set(size, size);
    tex.offset.set(u, 1 - v - size);
  };
  const draw = (time) => {
    const t = Math.floor(time * 12) / 12;
    if (t === last) return;
    last = t;
    drawCourt(ctx, W, H, t, mode === 'photo' || mode === 'badge' || mode === 'court' ? mode : 'game');
    const hz = mode === 'badge' ? H * 0.16 : mode === 'photo' ? H * 0.1 : mode === 'court' ? H * 0.2 : H * 0.64;
    if (mode === 'game') {
      // backboard on a stanchion
      ctx.fillStyle = '#2a63a8';
      ctx.fillRect(W * 0.43, H * 0.38, W * 0.022, H * 0.3);
      ctx.fillStyle = 'rgba(235,240,245,0.8)';
      ctx.fillRect(W * 0.395, H * 0.21, W * 0.135, H * 0.15);
      ctx.strokeStyle = '#d8202a';
      ctx.lineWidth = 5;
      ctx.strokeRect(W * 0.395, H * 0.21, W * 0.135, H * 0.15);
      ctx.strokeRect(W * 0.443, H * 0.27, W * 0.04, H * 0.055);
      ctx.strokeStyle = '#e8661c';
      ctx.beginPath();
      ctx.ellipse(W * 0.462, H * 0.355, W * 0.022, H * 0.012, 0, 0, 7);
      ctx.stroke();
      const jump = Math.max(0, Math.sin((t - 25.9) * 2.6)) * H * 0.07;
      player(ctx, W * 0.55, H * 0.66 - jump, H / 320, '#c81c28', '#7a4026', 'shoot');
      player(ctx, W * 0.65, H * 0.79 - jump * 0.5, H / 300, '#f2eee2', '#a86a44', 'block');
      player(ctx, W * 0.81, H * 0.77, H / 310, '#c81c28', '#8a4a2a', 'run');
      player(ctx, W * 0.24 + Math.sin(t * 2) * 20, H * 0.82, H / 360, '#e8e4da', '#6a321c', 'run');
      const u = ((t - 26.0) % 2.4) / 2.4;
      ctx.fillStyle = '#e8741c';
      ctx.beginPath();
      ctx.arc(W * (0.545 - u * 0.085), H * (0.3 - Math.sin(u * Math.PI * 0.82) * 0.24), H * 0.027, 0, 7);
      ctx.fill();
      // sponsor strip along the baseline
      ctx.fillStyle = '#a81438';
      ctx.fillRect(0, H * 0.9, W, H * 0.1);
      ctx.fillStyle = '#35a53a';
      ctx.fillRect(W * 0.5, H * 0.9, W * 0.2, H * 0.05);
      drawWordmark(ctx, W * 0.66, H * 0.945, W * 0.13);
    } else if (mode === 'court') {
      const fh = H - hz;
      [[0.3, 0.46, 'block'], [0.43, 0.38, 'run'], [0.5, 0.58, 'shoot'], [0.68, 0.3, 'run'], [0.24, 0.66, 'run']].forEach(([px, py, pose], i) => {
        const x = W * px + Math.sin(t * 2.1 + i * 2.4) * 30, y = hz + fh * py + Math.cos(t * 1.7 + i) * 14;
        ctx.fillStyle = 'rgba(60,34,10,0.28)';
        ctx.beginPath(); ctx.ellipse(x + 14, y + 4, 26, 7, 0, 0, 7); ctx.fill();
        player(ctx, x, y, fh / 520, i % 2 ? '#f0ece2' : '#33242c', '#7a4026', pose);
      });
      ctx.fillStyle = '#e8741c';
      ctx.beginPath(); ctx.arc(W * (0.52 + Math.sin(t * 2.6) * 0.06), hz + fh * 0.22, 9, 0, 7); ctx.fill();
    } else {
      for (let i = 0; i < 4; i++) {
        const x = W * (0.18 + 0.21 * i) + Math.sin(t * 2.3 + i * 2) * 40;
        player(ctx, x, hz + (H - hz) * (0.5 + 0.2 * Math.sin(i * 3 + t)), (H - hz) / 300, i % 2 ? '#e8e4da' : '#3a2a30', '#7a4026', i === 1 ? 'block' : 'run');
      }
      if (mode === 'badge' || mode === 'side') {
        const bx = W * (mode === 'badge' ? 0.62 : 0.8), by = H * (mode === 'badge' ? 0.72 : 0.5), bw = W * (mode === 'badge' ? 0.215 : 0.2);
        ctx.fillStyle = '#c4105c';
        ctx.beginPath();
        ctx.ellipse(bx, by, bw, bw * 0.45, -0.06, 0, 7);
        ctx.fill();
        citrusSwoosh(ctx, bx + bw * 0.2, by - bw * 0.22, bw / 420);
        drawWordmark(ctx, bx - bw * 0.7, by, bw * 1.4);
        drawCranberryWord(ctx, bx - bw * 0.18, by + bw * 0.12, bw * 0.75);
      }
    }
    if (mode === 'side' || mode === 'court') {
      // courtside silhouettes, some with raised arms
      ctx.fillStyle = '#17100c';
      ctx.strokeStyle = '#17100c';
      ctx.lineWidth = 11;
      ctx.lineCap = 'round';
      const r = rng(5);
      for (let x = 20; x < W; x += 52) {
        const y = H * 0.9 + r() * 26;
        ctx.beginPath(); ctx.arc(x, y - 36, 16, 0, 7); ctx.fill();
        ctx.fillRect(x - 24, y - 20, 48, 100);
        if (r() > 0.62) { ctx.beginPath(); ctx.moveTo(x + 14, y - 14); ctx.lineTo(x + 34, y - 74 - r() * 24); ctx.stroke(); }
      }
    }
    if (soft) {
      sctx.drawImage(c, 0, 0, small.width, small.height);
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(small, 0, 0, W, H);
    }
    tex.needsUpdate = true;
  };
  draw(0);
  return { g, draw, pan };
}

// ---------- mini hoop: origin at the rim centre ----------
function miniHoop(parent, { red = '#c4141c', s = 1 } = {}) {
  const g = group(parent, 0, 0, 0, s);
  const rm = mcached('hoopRed' + red, () => glossy(red, { rough: 0.35 }));
  const bm = mcached('hoopBoard', () => glossy('#d8d4cc', { rough: 0.3 }));
  mesh(RBOX(2.5, 1.8, 0.12, 0.45), bm, g, 0, 0.95, -0.85);
  const outline = [];
  for (const [x, y] of [[-1.25, 0.25], [-1.25, 1.5], [-0.9, 1.86], [0.9, 1.86], [1.25, 1.5], [1.25, 0.25], [1.0, 0.03], [-1.0, 0.03]]) outline.push([x, y, -0.76]);
  mesh(curveTube(outline, 0.075, 90, 8, true), rm, g);
  mesh(curveTube([[-0.42, 0.18, -0.76], [-0.42, 0.78, -0.76], [0.42, 0.78, -0.76], [0.42, 0.18, -0.76]], 0.045, 40, 6), rm, g);
  mesh(TOR(0.78, 0.085, 10, 44), rm, g, 0, 0, 0, { r: [Math.PI / 2, 0, 0] });
  mesh(RBOX(0.5, 0.16, 0.3, 0.04), rm, g, 0, 0, -0.76);
  const nm = mcached('net', () => std('#e8e4dc', { roughness: 0.8 }));
  const blue = mcached('netBlue', () => std('#2438a0', { roughness: 0.8 }));
  for (let i = 0; i < 12; i++) {
    for (const dir of [-1, 1]) {
      const pts = [0, 1, 2, 3].map((k) => {
        const a = (i / 12) * Math.PI * 2 + dir * k * 0.26;
        const rr = 0.76 - k * 0.1;
        return [Math.cos(a) * rr, -k * 0.34, Math.sin(a) * rr];
      });
      mesh(curveTube(pts, 0.018, 16, 4), i % 3 === 0 ? blue : nm, g, 0, 0, 0, { cast: false });
    }
  }
  return g;
}

// ---------- soda can: height 1, centred ----------
function sodaCan(variant = 'cran') {
  const g = new THREE.Group();
  const R = 0.275;
  const prof = [[R * 0.8, -0.5], [R * 0.96, -0.47], [R, -0.43], [R, 0.4], [R * 0.97, 0.43], [R * 0.84, 0.485]].map((p) => new THREE.Vector2(p[0], p[1]));
  const label = mcached('canM' + variant, () => new THREE.MeshPhysicalMaterial({ map: canLabelTex(variant), roughness: 0.28, metalness: 0.35, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 1.1 }));
  const geo = new THREE.LatheGeometry(prof.slice(1, 5), 56);
  geo.rotateY(Math.PI);
  const uv = geo.attributes.uv, pos = geo.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setY(i, (pos.getY(i) + 0.47) / 0.9);
  mesh(geo, label, g);
  const alu = mcached('alu', () => metal('#d4d6da', 0.24, { env: 1.6 }));
  mesh(new THREE.LatheGeometry([[0, -0.46], [R * 0.55, -0.47], [R * 0.68, -0.5], [R * 0.82, -0.5], [R * 0.96, -0.47]].map((p) => new THREE.Vector2(...p)), 48), alu, g);
  mesh(new THREE.LatheGeometry([[R * 0.97, 0.43], [R * 0.84, 0.485], [R * 0.86, 0.505], [R * 0.78, 0.505], [R * 0.76, 0.48], [0, 0.478]].map((p) => new THREE.Vector2(...p)), 48), alu, g);
  mesh(TOR(R * 0.22, 0.016, 8, 24), alu, g, 0, 0.495, R * 0.12, { r: [Math.PI / 2, 0, 0], s: [0.85, 1.35, 1] });
  mesh(CYL(0.025, 0.025, 0.02, 10), alu, g, 0, 0.49, -R * 0.12);
  mesh(new THREE.CircleGeometry(R * 0.2, 20), mcached('canHole', () => std('#1a0c0c')), g, 0, 0.481, R * 0.45, { r: [-Math.PI / 2, 0, 0], s: [0.8, 1.1, 1] });
  return g;
}

// ---------- snow outside windows ----------
function frostTex() {
  return cached('frost', () => {
    const [c, g] = canvas(256, 512);
    const gr = g.createLinearGradient(0, 0, 0, 512);
    gr.addColorStop(0, '#31507e');
    gr.addColorStop(0.55, '#5b7cab');
    gr.addColorStop(1, '#a9bcd6');
    g.fillStyle = gr;
    g.fillRect(0, 0, 256, 512);
    const r = rng(55);
    for (let i = 0; i < 900; i++) {
      g.fillStyle = `rgba(235,244,255,${0.1 + r() * 0.5})`;
      g.beginPath();
      g.arc(r() * 256, r() * 512, 0.6 + r() * 2.2, 0, 7);
      g.fill();
    }
    for (let i = 0; i < 1600; i++) {
      const edge = r() > 0.5;
      const x = edge ? (r() > 0.5 ? r() * r() * 70 : 256 - r() * r() * 70) : r() * 256;
      const y = edge ? r() * 512 : 512 - r() * r() * 110;
      g.fillStyle = `rgba(230,240,252,${r() * 0.22})`;
      g.beginPath();
      g.arc(x, y, 2 + r() * 8, 0, 7);
      g.fill();
    }
    return toTex(c, { wrap: false });
  });
}
function windowPane(parent, x, y, z, w, h, { frame = '#e8e0d0', gain = 0.8, bars = [1, 2] } = {}) {
  const g = group(parent, x, y, z);
  mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: frostTex(), color: new THREE.Color(gain, gain, gain) }), g, 0, 0, 0, { cast: false });
  const fm = mcached('winFrame' + frame, () => std(frame, { roughness: 0.45 }));
  for (const s of [-1, 1]) {
    mesh(RBOX(0.2, h + 0.3, 0.16, 0.03), fm, g, s * (w / 2 + 0.05), 0, 0.06);
    mesh(RBOX(w + 0.3, 0.2, 0.16, 0.03), fm, g, 0, s * (h / 2 + 0.05), 0.06);
  }
  for (let i = 1; i <= bars[0]; i++) mesh(RBOX(0.09, h, 0.08, 0.02), fm, g, -w / 2 + (i * w) / (bars[0] + 1), 0, 0.04);
  for (let i = 1; i <= bars[1]; i++) mesh(RBOX(w, 0.09, 0.08, 0.02), fm, g, 0, -h / 2 + (i * h) / (bars[1] + 1), 0.04);
  return g;
}
// hanging curtain with folds; tie > 0 pinches it towards one side
function curtain(parent, x, y, z, w, h, color, { folds = 6, depth = 0.18, tie = 0, tieY = -0.15, side = 1, seed = 1 } = {}) {
  const geo = new THREE.PlaneGeometry(w, h, 80, 50);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const px = p.getX(i), py = p.getY(i);
    const u = px / w + 0.5, v = py / h;
    const pinch = tie * Math.exp(-(((v - tieY) / 0.22) ** 2));
    const nx = (u - (side > 0 ? 1 : 0)) * w * (1 - pinch) + (side > 0 ? w / 2 : -w / 2);
    p.setX(i, nx);
    p.setZ(i, Math.sin(u * folds * Math.PI * 2 + noise3(u * 3, v * 2, seed) * 1.6) * depth * (1 - pinch * 0.5) + noise3(u * 9, v * 3, seed + 3) * 0.04);
  }
  geo.computeVertexNormals();
  const m = mcached('curtain' + color, () => patch(new THREE.MeshStandardMaterial({ color, roughness: 0.85, side: THREE.DoubleSide, normalMap: knitNormalTex([14, 26]), normalScale: new THREE.Vector2(0.3, 0.3) }), { rim: 1.1, fuzz: 0.18, wrap: 0.4 }));
  return mesh(geo, m, parent, x, y, z);
}
function wallPlane(parent, x, y, z, w, h, color, { ry = 0, rx = 0, rough = 0.9, tex = true } = {}) {
  const m = mcached('wallM' + color + tex, () => {
    const shade = (k) => '#' + new THREE.Color(color).multiplyScalar(k).getHexString();
    const map = tex ? toTex(mottleCanvas(color, [color, shade(0.82), shade(1.16)], 70, 69), { repeat: [3, 3] }) : null;
    return patch(new THREE.MeshStandardMaterial({ color: map ? '#ffffff' : color, map, roughness: rough }), { rim: 0, bump: 0.006, bumpScale: 5 });
  });
  const p = mesh(new THREE.PlaneGeometry(w, h), m, parent, x, y, z, { cast: false });
  p.rotation.set(rx, ry, 0);
  return p;
}
function woodFloor(parent, y, { w = 40, d = 30, z = 0, base = '#9a5b2c', rough = 0.35, rep = 4 } = {}) {
  const t = woodTex(base).clone();
  t.repeat.set(rep, rep);
  t.needsUpdate = true;
  const m = new THREE.MeshStandardMaterial({ map: t, roughness: rough, metalness: 0.0, envMapIntensity: 0.6 });
  const f = mesh(new THREE.PlaneGeometry(w, d), m, parent, 0, y, z, { cast: false });
  f.rotation.x = -Math.PI / 2;
  return f;
}
function framedPicture(parent, x, y, z, w, h, seed, frame = '#8a6a30') {
  const [c, g] = canvas(256, 192);
  const r = rng(seed);
  g.fillStyle = ['#c9b48a', '#b8c4b0', '#d8c8a8'][seed % 3];
  g.fillRect(0, 0, 256, 192);
  for (let i = 0; i < 50; i++) {
    g.fillStyle = ['#7a3a2a', '#3a5a38', '#c88838', '#8a2a2a', '#d8d0b8'][(r() * 5) | 0];
    g.globalAlpha = 0.75;
    g.beginPath();
    g.ellipse(r() * 256, 90 + r() * 100, 8 + r() * 36, 5 + r() * 20, r() * 3, 0, 7);
    g.fill();
  }
  const p = group(parent, x, y, z);
  mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: toTex(c, { wrap: false }), roughness: 0.6 }), p, 0, 0, 0.04);
  const fm = mcached('picFrame' + frame, () => metal(frame, 0.42));
  for (const s of [-1, 1]) {
    mesh(RBOX(w + 0.2, 0.14, 0.14, 0.04), fm, p, 0, (s * h) / 2, 0.06);
    mesh(RBOX(0.14, h, 0.14, 0.04), fm, p, (s * w) / 2, 0, 0.06);
  }
  return p;
}

// soft upholstered seat pieces
function cushion(parent, x, y, z, w, h, d, color, { r = 0.35, ry = 0, rz = 0, fuzz = 0 } = {}) {
  const m = mcached('uph' + color, () => knit(yarnTex(color, { repeat: [3, 3], heather: 0.35 }), { nRepeat: [14, 14], nScale: 0.9, rim: 1.1 }));
  const c = mesh(RBOX(w, h, d, r, 5), m, parent, x, y, z, { r: [0, ry, rz] });
  if (fuzz) addFuzz(c, { count: fuzz, length: 0.09, color, seed: 3 });
  return c;
}

// arched, leaded front door unit. Opening centred on x = 0 with floor at y = 0.
function leaded(parent, w, h, mat, rad = 0.035) {
  const g = group(parent);
  const T = (pts, closed = false) => mesh(curveTube(pts.map((p) => [p[0], p[1], 0]), rad, pts.length * 8, 6, closed), mat, g, 0, 0, 0, { cast: false });
  const L = (a, b) => mesh(CYL(rad, rad, Math.hypot(b[0] - a[0], b[1] - a[1]), 6), mat, g, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0, { r: [0, 0, -Math.atan2(b[0] - a[0], b[1] - a[1])], cast: false });
  for (const x of [-0.3, 0.3]) L([x * w, -h / 2], [x * w, h / 2]);
  L([0, -h / 2], [0, h / 2]);
  for (const y of [-0.36, -0.18, 0.18, 0.36]) L([-w / 2, y * h], [w / 2, y * h]);
  T(Array.from({ length: 16 }, (_, i) => [Math.cos((i / 16) * 6.283) * w * 0.2, Math.sin((i / 16) * 6.283) * w * 0.2]), true);
  for (const [a, b] of [[-1, 1], [1, 1], [1, -1], [-1, -1]]) { L([(a * w) / 2, 0], [0, b * h * 0.18]); L([(a * w) / 2, b * h * 0.36], [0, b * h * 0.5]); }
  L([-w / 2, -h * 0.18], [0, 0]); L([w / 2, -h * 0.18], [0, 0]); L([-w / 2, h * 0.18], [0, 0]); L([w / 2, h * 0.18], [0, 0]);
  return g;
}
