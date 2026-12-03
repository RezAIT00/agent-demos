// ------------------------------------------------------------------ clearing schedule (which era fells which ground)
const ZONES = [
  // cx, cz, rx, rz, start, spread (seconds across the zone, from the river outward)
  { name: 'waterfront', cx: -30, cz: -168, rx: 74, rz: 30, t: 7.85, spread: 1.1 },
  { name: 'village', cx: -30, cz: -208, rx: 70, rz: 54, t: 8.3, spread: 2.6 },
  { name: 'fieldsL', cx: -108, cz: -226, rx: 50, rz: 62, t: 9.0, spread: 2.2 },
  { name: 'fieldsR', cx: 34, cz: -240, rx: 40, rz: 62, t: 9.3, spread: 2.0 },
  { name: 'fieldsB', cx: -36, cz: -282, rx: 86, rz: 38, t: 9.6, spread: 2.0 },
  { name: 'mill1', cx: -118, cz: -452, rx: 17, rz: 28, t: 16.9, spread: 0.6 },
  { name: 'mill2', cx: -66, cz: -468, rx: 17, rz: 28, t: 17.4, spread: 0.6 },
  { name: 'mill3', cx: 60, cz: -440, rx: 17, rz: 28, t: 17.9, spread: 0.6 },
  { name: 'landing', cx: -13, cz: -103, rx: 14, rz: 12, t: 15.6, spread: 0.6, near: true },
  { name: 'nearRoad', cx: 14, cz: -97, rx: 46, rz: 16, t: 16.0, spread: 1.2, near: true },
  { name: 'medieval', cx: -32, cz: -232, rx: 124, rz: 88, t: 15.5, spread: 2.1 },
  { name: 'rightBank', cx: 112, cz: -158, rx: 74, rz: 46, t: 24.0, spread: 1.4, near: true },
  { name: 'industry', cx: -42, cz: -262, rx: 178, rz: 128, t: 23.8, spread: 2.4 },
  { name: 'modern', cx: -40, cz: -276, rx: 212, rz: 156, t: 31.8, spread: 1.8 },
  { name: 'rightMod', cx: 168, cz: -220, rx: 95, rz: 100, t: 32.0, spread: 1.8, near: true },
];
function clearTime(x, z, r) {
  if (r.e < 2.0) return 0;
  const wob = (vnoise(x * 0.07, z * 0.07) - 0.5) * 0.22;
  for (const Z of ZONES) {
    if (!!Z.near !== (r.side > 0)) continue;
    const q = Math.hypot((x - Z.cx) / Z.rx, (z - Z.cz) / Z.rz) + wob;
    if (q < 1) {
      const outward = clamp((r.e - 3) / (Z.near ? 40 : 110));
      return Z.t + Z.spread * clamp(outward * 0.72 + q * 0.28) + (vnoise(x * 0.19 + 5, z * 0.19) - 0.5) * 0.35;
    }
  }
  return 0;
}
function paintClearMask() {
  const step = 2;
  for (let j = 0; j < MASK.n; j += step) {
    const z = MASK.z0 + (j + 1) * MSZ;
    for (let i = 0; i < MASK.n; i += step) {
      const x = MASK.x0 + (i + 1) * MSX;
      const t = clearTime(x, z, riverInfo(x, z));
      if (t <= 0) continue;
      const v = Math.max(1, Math.min(255, Math.round((t - 7) / 40 * 255)));
      for (let b = 0; b < step; b++) for (let a = 0; a < step; a++) mask2[((j + b) * MASK.n + i + a) * 4] = v;
    }
  }
}

// ------------------------------------------------------------------ tree geometry
class TreeGeo {
  constructor() { this.p = []; this.n = []; this.a = []; } // a = (part, ao)
  tri(p0, p1, p2, n0, n1, n2, part, ao0, ao1, ao2) {
    this.p.push(p0.x, p0.y, p0.z, p1.x, p1.y, p1.z, p2.x, p2.y, p2.z);
    this.n.push(n0.x, n0.y, n0.z, n1.x, n1.y, n1.z, n2.x, n2.y, n2.z);
    this.a.push(part, ao0, part, ao1, part, ao2);
  }
  cylinder(a, b, r0, r1, segs) {
    const axis = b.clone().sub(a).normalize();
    const u = Math.abs(axis.y) < 0.9 ? V3(0, 1, 0).cross(axis).normalize() : V3(1, 0, 0).cross(axis).normalize();
    const w = axis.clone().cross(u);
    for (let i = 0; i < segs; i++) {
      const a0 = i / segs * TAU, a1 = (i + 1) / segs * TAU;
      const d0 = u.clone().multiplyScalar(Math.cos(a0)).addScaledVector(w, Math.sin(a0));
      const d1 = u.clone().multiplyScalar(Math.cos(a1)).addScaledVector(w, Math.sin(a1));
      const p0 = a.clone().addScaledVector(d0, r0), p1 = a.clone().addScaledVector(d1, r0);
      const q0 = b.clone().addScaledVector(d0, r1), q1 = b.clone().addScaledVector(d1, r1);
      this.tri(p0, p1, q0, d0, d1, d0, 0, 0.55, 0.55, 0.85);
      this.tri(p1, q1, q0, d1, d1, d0, 0, 0.55, 0.85, 0.85);
    }
  }
  skirt(y, r, h, segs, rng, aoBase) {
    const rim = [], nr = [];
    const rot = rng() * TAU;
    for (let i = 0; i < segs; i++) {
      const ang = rot + i / segs * TAU + (rng() - 0.5) * 0.25;
      const tip = i % 2 === 0;
      const rr = r * (tip ? 0.92 + rng() * 0.26 : 0.52 + rng() * 0.16);
      rim.push(V3(Math.cos(ang) * rr, y - (tip ? r * 0.16 + rng() * 0.2 : -r * 0.08), Math.sin(ang) * rr));
      nr.push(V3(Math.cos(ang), 0.62, Math.sin(ang)).normalize());
    }
    const apex = V3((rng() - 0.5) * 0.15, y + h, (rng() - 0.5) * 0.15);
    const under = V3(0, y + h * 0.18, 0);
    const up = V3(0, 1, 0), dn = V3(0, -0.6, 0.8);
    for (let i = 0; i < segs; i++) {
      const j = (i + 1) % segs;
      const nm = nr[i].clone().add(nr[j]).normalize().add(up).normalize();
      this.tri(apex, rim[j], rim[i], nm, nr[j], nr[i], 1, aoBase * 0.78, aoBase, aoBase);
      this.tri(under, rim[i], rim[j], dn, nr[i], nr[j], 1, aoBase * 0.25, aoBase * 0.55, aoBase * 0.55);
    }
  }
  clump(center, radius, detail, rng, crown, aoMin, squash = 0.82) {
    const ico = new THREE.IcosahedronGeometry(1, detail);
    const P = ico.attributes.position;
    const seed = rng() * 100;
    const verts = [], norms = [], aos = [];
    for (let i = 0; i < P.count; i++) {
      const d = V3(P.getX(i), P.getY(i), P.getZ(i)).normalize();
      const bump = 0.68 + 0.64 * vnoise(d.x * 2.3 + seed, (d.y + d.z * 1.7) * 2.3 - seed);
      const p = V3(d.x * radius * bump, d.y * radius * bump * squash, d.z * radius * bump).add(center);
      verts.push(p);
      const out = p.clone().sub(crown.c);
      out.x /= crown.rx; out.y /= crown.ry; out.z /= crown.rz;
      const len = out.length();
      norms.push(d.clone().multiplyScalar(0.55).addScaledVector(out.normalize(), 0.85).normalize());
      aos.push(clamp(aoMin + (1 - aoMin) * (len * 0.75 + d.y * 0.32), aoMin * 0.8, 1));
    }
    for (let i = 0; i < verts.length; i += 3) this.tri(verts[i], verts[i + 1], verts[i + 2], norms[i], norms[i + 1], norms[i + 2], 1, aos[i], aos[i + 1], aos[i + 2]);
    ico.dispose();
  }
  build() {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('aA', new THREE.Float32BufferAttribute(this.a, 2));
    return g;
  }
}

function makeConifer(lod) {
  const t = new TreeGeo(), rng = makeRng(101 + lod);
  if (lod === 0) {
    t.cylinder(V3(0, -0.4, 0), V3(0, 4.5, 0), 0.34, 0.2, 6);
    const tiers = 9;
    for (let i = 0; i < tiers; i++) {
      const k = i / (tiers - 1);
      t.skirt(2.1 + i * 1.28, 3.15 * (1 - k * 0.80) * (0.92 + rng() * 0.16), 2.35 - k * 0.55, 14, rng, 0.62 + 0.38 * k);
    }
    t.skirt(2.1 + tiers * 1.28 - 0.3, 0.42, 1.5, 8, rng, 1);
  } else if (lod === 1) {
    t.cylinder(V3(0, -0.4, 0), V3(0, 3, 0), 0.3, 0.2, 3);
    for (let i = 0; i < 4; i++) t.skirt(1.9 + i * 2.7, 3.1 * (1 - i * 0.21), 4.2 - i * 0.35, 8, rng, 0.7 + i * 0.1);
  } else {
    t.skirt(1.2, 3.1, 8.0, 6, rng, 0.75);
    t.skirt(6.0, 2.0, 7.8, 6, rng, 0.95);
  }
  return t.build();
}
function makeBroadleaf(lod, tall) {
  const t = new TreeGeo(), rng = makeRng(211 + lod + (tall ? 7 : 0));
  const crown = tall ? { c: V3(0, 8.4, 0), rx: 2.2, ry: 5.0, rz: 2.2 } : { c: V3(0, 8.0, 0), rx: 4.3, ry: 3.4, rz: 4.3 };
  if (lod === 0) {
    t.cylinder(V3(0, -0.4, 0), V3(0, 5.2, 0), 0.46, 0.24, 6);
    for (let i = 0; i < 4; i++) {
      const a = i / 4 * TAU + rng();
      t.cylinder(V3(0, 3.4 + i * 0.5, 0), V3(Math.cos(a) * crown.rx * 0.65, 6.8 + rng() * 2.4, Math.sin(a) * crown.rz * 0.65), 0.17, 0.07, 4);
    }
    t.cylinder(V3(0, 5.2, 0), V3(0.2, crown.c.y + crown.ry * 0.6, 0.1), 0.22, 0.06, 4);
    const n = 15;
    for (let i = 0; i < n; i++) {
      const y = 1 - 2 * (i + 0.5) / n, r = Math.sqrt(1 - y * y), a = i * 2.39996 + rng() * 0.5;
      const k = 0.52 + rng() * 0.33;
      const c = V3(crown.c.x + Math.cos(a) * r * crown.rx * k, crown.c.y + y * crown.ry * k, crown.c.z + Math.sin(a) * r * crown.rz * k);
      t.clump(c, (tall ? 1.25 : 1.6) + rng() * 0.55, 1, rng, crown, 0.38);
    }
    t.clump(crown.c.clone(), tall ? 1.7 : 2.5, 1, rng, crown, 0.42);
  } else if (lod === 1) {
    t.cylinder(V3(0, -0.4, 0), V3(0, 6, 0), 0.4, 0.2, 3);
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * TAU;
      const c = V3(Math.cos(a) * crown.rx * 0.48, crown.c.y + (i % 2 ? 0.28 : -0.22) * crown.ry, Math.sin(a) * crown.rz * 0.48);
      t.clump(c, tall ? 1.9 : 2.4, 0, rng, crown, 0.5);
    }
    t.clump(V3(0, crown.c.y + crown.ry * 0.5, 0), tall ? 1.8 : 2.4, 0, rng, crown, 0.65);
  } else {
    t.clump(crown.c.clone().setY(tall ? 7 : 6), tall ? 3.0 : 4.4, 0, rng, crown, 0.6, tall ? 2.0 : 1.05);
  }
  return t.build();
}

// ------------------------------------------------------------------ tree material
const TREE_VERT_COMMON = /* glsl */`
  attribute vec2 aA;
  attribute vec3 iPos;
  attribute vec4 iA;      // scale, rotation, hue, phase
  attribute vec4 iLife;   // fell, regrow, regrowDur, die2
  uniform float uTime;
  mat3 rotAxis(vec3 a, float ang) {
    float c = cos(ang), s = sin(ang), o = 1.0 - c;
    return mat3(c + a.x * a.x * o, a.y * a.x * o + a.z * s, a.z * a.x * o - a.y * s,
                a.x * a.y * o - a.z * s, c + a.y * a.y * o, a.z * a.y * o + a.x * s,
                a.x * a.z * o + a.y * s, a.y * a.z * o - a.x * s, c + a.z * a.z * o);
  }
  bool treeTransform(out vec3 wp, inout vec3 n, out float growth) {
    float t = uTime;
    vec3 p = position * iA.x;
    growth = 1.0;
    float topple = 0.0, sink = 0.0;
    bool vis = true;
    if (t >= iLife.x) {
      float a = clamp((t - iLife.x) / 0.62, 0.0, 1.0);
      topple = a * a * 1.52;
      sink = smoothstep(iLife.x + 0.55, iLife.x + 1.05, t);
      vis = t < iLife.x + 1.05;
    }
    if (iLife.y > 0.0 && t >= iLife.y) {
      float g = clamp((t - iLife.y) / iLife.z, 0.0, 1.0);
      g = g * g * (3.0 - 2.0 * g);
      growth = g;
      vis = g > 0.002;
      topple = 0.0; sink = 0.0;
    }
    if (iLife.w > 0.0 && t >= iLife.w) {
      float d = 1.0 - clamp((t - iLife.w) / 1.2, 0.0, 1.0);
      growth *= d; vis = vis && d > 0.01;
    }
    if (!vis) return false;
    if (growth < 1.0) {
      float gw = pow(growth, 1.25);
      p *= vec3(gw, pow(growth, 0.8), gw);
    }
    // rotate about trunk
    float c = cos(iA.y), s = sin(iA.y);
    p.xz = mat2(c, s, -s, c) * p.xz;
    n.xz = mat2(c, s, -s, c) * n.xz;
    // wind
    float h = max(p.y, 0.0);
    float gust = sin(t * 2.1 + iA.w + iPos.x * 0.045 + iPos.z * 0.03) * 0.6 + sin(t * 5.3 + iA.w * 2.7) * 0.25 + sin(t * 9.1 + position.y * 1.7 + position.x * 2.1 + iA.w) * 0.15;
    float bend = h * h * 0.00072 * (gust + 0.55);
    p.x += bend * 1.0; p.z += bend * 0.28;
    if (topple > 0.0) {
      float fa = fract(iA.w * 7.31) * 6.2831;
      mat3 R = rotAxis(vec3(cos(fa), 0.0, sin(fa)), topple);
      p = R * p; n = R * n;
      p.y -= sink * 4.0;
      p *= 1.0 - sink * 0.6;
    }
    wp = iPos + p;
    return true;
  }
`;

function treeMaterial(kind) {
  return shaderMat({
    uniforms: { ...G, uKind: { value: kind } },
    side: THREE.DoubleSide,
    vertexShader: TREE_VERT_COMMON + /* glsl */`
      varying vec3 vP; varying vec3 vN; varying vec3 vO; varying vec4 vD; // part, ao, hue, growth
      void main() {
        vec3 wp; vec3 n = normal; float g;
        if (!treeTransform(wp, n, g)) { gl_Position = vec4(0.0, 0.0, -2.0, 1.0); return; }
        vP = wp; vN = n; vO = position * iA.x; vD = vec4(aA.x, aA.y, iA.z, g);
        gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
      }`,
    fragmentShader: GLSL_COMMON + GLSL_LIGHT + /* glsl */`
      uniform float uKind;
      varying vec3 vP; varying vec3 vN; varying vec3 vO; varying vec4 vD;
      void main() {
        if (vP.y < uClipY) discard;
        float part = vD.x, ao = vD.y, hue = vD.z;
        vec3 V = normalize(uCamPos - vP);
        vec3 N = normalize(vN);
        vec3 col;
        float dist = length(uCamPos - vP);
        float trans = 0.0;
        if (part > 0.5) {
          float nA = noise3(vO * 2.3 + hue * 40.0);
          float nB = noise3(vO * 6.1 + hue * 90.0);
          float fine = 1.0 - smoothstep(180.0, 420.0, dist);
          // ragged leafy silhouettes
          float ndv = abs(dot(N, V));
          float nC = noise3(vO * 11.0 + hue * 7.0);
          if (ndv < 0.55 && nA + (nB - 0.5) * 0.7 * fine + (nC - 0.5) * 0.5 * fine > 0.43 + ndv * 0.68) discard;
          // bare season pulse: most of the foliage drops out
          if (uSeason.y > 0.01 && uKind > 0.5 && nB + (nA - 0.5) * 0.5 < uSeason.y * 0.72) discard;
          vec3 g1, g2;
          if (uKind < 0.5) { g1 = vec3(0.016, 0.046, 0.028); g2 = vec3(0.060, 0.092, 0.026); }
          else if (uKind < 1.5) { g1 = vec3(0.052, 0.098, 0.016); g2 = vec3(0.185, 0.170, 0.026); }
          else { g1 = vec3(0.105, 0.145, 0.026); g2 = vec3(0.255, 0.205, 0.035); }
          col = mix(g1, g2, smoothstep(0.1, 0.9, hue));
          if (uKind > 0.5 && hue > 0.90) col = vec3(0.30, 0.125, 0.020);
          col *= 0.80 + 0.75 * mix(0.5, nB, 0.35 + 0.65 * fine);
          col *= 1.0 + (smoothstep(0.52, 0.70, nC) * 0.55 - smoothstep(0.48, 0.30, nC) * 0.45) * fine;
          N = normalize(N + (vec3(nA, noise3(vO * 3.7 + 11.0), noise3(vO * 3.1 + 29.0)) - 0.5) * (1.5 * fine + 0.35));
          col = mix(col, col * vec3(2.7, 1.25, 0.28) + vec3(0.07, 0.025, 0.0), uSeason.x * (uKind < 0.5 ? 0.22 : 0.85));
          col = mix(col, vec3(0.11, 0.075, 0.05), uSeason.y * (uKind < 0.5 ? 0.18 : 0.55));
          float snowMask = smoothstep(0.1, 0.7, normalize(vN).y + (nB - 0.5) * 0.9);
          col = mix(col, vec3(0.74, 0.78, 0.90), uSeason.z * snowMask * 0.9);
          trans = 1.25;
          ao = mix(0.28, 1.0, ao * ao);
        } else {
          col = uKind > 1.5 ? vec3(0.17, 0.145, 0.11) : vec3(0.075, 0.048, 0.030);
          col *= 0.6 + 0.9 * noise3(vO * vec3(5.0, 1.0, 5.0));
        }
        col = mix(col * vec3(1.25, 1.45, 0.9), col, smoothstep(0.35, 1.0, vD.w));
        if (!gl_FrontFacing && part < 0.5) N = -N;
        float sh = sunShadow(vP, uSunDir * 0.9 + N * 0.3);
        vec3 c = litSurface(col, N, vP, V, 0.8, 0.0, ao, trans, part > 0.5 ? 0.38 : 0.1, mix(sh, 1.0, 0.04));
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
}
function treeDepthMaterial() {
  return shaderMat({
    uniforms: { uTime: G.uTime },
    side: THREE.DoubleSide,
    vertexShader: TREE_VERT_COMMON + /* glsl */`
      void main() {
        vec3 wp; vec3 n = normal; float g;
        if (!treeTransform(wp, n, g)) { gl_Position = vec4(0.0, 0.0, -2.0, 1.0); return; }
        gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
      }`,
    fragmentShader: `void main(){ gl_FragColor = vec4(1.0); }`,
  });
}

// ------------------------------------------------------------------ placement
function setInstances(geo, list) {
  const n = list.length;
  const iPos = new Float32Array(n * 3), iA = new Float32Array(n * 4), iLife = new Float32Array(n * 4);
  list.forEach((t, i) => {
    iPos.set([t.x, t.y, t.z], i * 3);
    iA.set([t.s, t.r, t.h, t.p], i * 4);
    iLife.set([t.fell, t.regrow, t.rdur, t.die2], i * 4);
  });
  geo.setAttribute('iPos', new THREE.InstancedBufferAttribute(iPos, 3));
  geo.setAttribute('iA', new THREE.InstancedBufferAttribute(iA, 4));
  geo.setAttribute('iLife', new THREE.InstancedBufferAttribute(iLife, 4));
  geo.instanceCount = n;
}

const FELL_EVENTS = []; // for the soundtrack and dust
const PARK_TREES = [];  // filled by the city eras before buildForest() runs

function buildForest() {
  const rng = makeRng(777);
  const buckets = {}; // `${kind}_${lod}` -> list
  const push = (kind, lod, t) => { (buckets[kind + '_' + lod] ||= []).push(t); };
  const camXZ = { x: 0, z: 0 };

  const addTree = (x, z, scaleMul, lodForce) => {
    const r = riverInfo(x, z);
    if (r.e < 3.2) return;
    if (r.side > 0) {
      if (z > -158 && x > -64 && x < 62) return;          // the meadow and the drinking place stay open
      if (z > -70) return;                                 // camera hill handled separately
      if (z > -112 && x > -86) return;
    }
    if (Math.hypot(x - DEER_POS.x, z - DEER_POS.z) < 16) return;
    const dens = FOREST_DENSITY(x, z);
    if (rng() > dens) return;
    const y = terrainHeight(x, z) - 0.25;
    if (y < 0.4) return;
    const conifNoise = fbm2(x * 0.0085 + 3, z * 0.0085 + 9, 3) + smooth(6, 30, y) * 0.16;
    let kind = conifNoise > 0.52 ? 0 : 1;
    if (kind === 1 && rng() < 0.16 + 0.35 * (1 - smooth(4, 26, r.e))) kind = 2;
    if (kind === 0 && rng() < 0.12) kind = 1;
    const dist = Math.hypot(x - camXZ.x, z - camXZ.z);
    const lod = lodForce ?? (dist < 430 ? 0 : dist < 1000 ? 1 : 2);
    let s = (0.55 + rng() * 0.5 + (rng() < 0.06 ? 0.22 : 0)) * scaleMul;
    if (r.e < 9) s *= 0.75;
    const t = { x, y, z, s, r: rng() * TAU, h: rng(), p: rng() * TAU, fell: 1e5, regrow: -1, rdur: 1.5, die2: -1 };
    const ct = clearTime(x, z, r);
    if (ct > 0) {
      t.fell = ct + (rng() - 0.5) * 0.2;
      t.regrow = 49.6 + Math.pow(rng(), 0.85) * 4.3 + (r.e < 14 ? -0.2 : 0);
      t.rdur = 1.1 + rng() * 0.9;
      if (t.fell < 16 && FELL_EVENTS.length < 400 && rng() < 0.15) FELL_EVENTS.push(t.fell + 0.5);
    }
    push(kind, lod, t);
  };

  const region = (x0, x1, z0, z1, sp, scaleMul, skip) => {
    for (let z = z0; z < z1; z += sp * 0.9) {
      for (let x = x0; x < x1; x += sp) {
        const px = x + (rng() - 0.5) * sp * 0.95, pz = z + (rng() - 0.5) * sp * 0.95;
        if (skip && skip(px, pz)) continue;
        addTree(px, pz, scaleMul);
      }
    }
  };
  const inA = (x, z) => x > -270 && x < 190 && z > -560 && z < -70;
  region(-270, 190, -560, -70, 4.9, 1.0);
  region(-950, 950, -1150, 20, 7.4, 1.05, inA);
  const inB = (x, z) => x > -950 && x < 950 && z > -1150 && z < 20;
  region(-2300, 2300, -2800, -200, 15.5, 1.5, (x, z) => inA(x, z) || inB(x, z));

  // framing copses low on the camera hill, well to the sides
  for (let i = 0; i < 60; i++) {
    const side = rng() < 0.5 ? -1 : 1;
    const x = side * (38 + rng() * 76), z = -(62 + rng() * 52);
    if (Math.abs(x) < 0.5 * -z + 4) continue;
    const kind = rng() < 0.65 ? 0 : 1;
    for (let k = 0; k < 5; k++) {
      const px = x + (rng() - 0.5) * 8, pz = z + (rng() - 0.5) * 7;
      const r = riverInfo(px, pz);
      if (r.e < 5 || r.side < 0) continue;
      push(rng() < 0.8 ? kind : 1 - kind, 0, { x: px, y: terrainHeight(px, pz) - 0.3, z: pz, s: 0.34 + rng() * 0.42, r: rng() * TAU, h: rng() * 0.8, p: rng() * TAU, fell: 1e5, regrow: -1, rdur: 1, die2: -1 });
    }
  }
  // park trees planted by the later eras
  for (const q of PARK_TREES) push(q.kind ?? 1, 0, { x: q.x, y: terrainHeight(q.x, q.z) - 0.2, z: q.z, s: q.s, r: rng() * TAU, h: rng() * 0.8, p: rng() * TAU, fell: -50, regrow: q.born, rdur: 1.2, die2: q.die });

  const geos = {
    '0_0': makeConifer(0), '0_1': makeConifer(1), '0_2': makeConifer(2),
    '1_0': makeBroadleaf(0, false), '1_1': makeBroadleaf(1, false), '1_2': makeBroadleaf(2, false),
    '2_0': makeBroadleaf(0, true), '2_1': makeBroadleaf(1, true), '2_2': makeBroadleaf(2, true),
  };
  const mats = [treeMaterial(0), treeMaterial(1), treeMaterial(2)];
  const depth = treeDepthMaterial();
  let total = 0;
  for (const key of Object.keys(buckets)) {
    const [kind, lod] = key.split('_').map(Number);
    const list = buckets[key];
    // near-to-far so the depth test rejects hidden foliage early
    list.sort((a, b) => b.z - a.z);
    total += list.length;
    const geo = geos[key];
    setInstances(geo, list);
    const mesh = new THREE.Mesh(geo, mats[kind]);
    registerMesh(mesh, { shadow: false });
    if (lod < 2) {
      // shadows come from the lighter silhouette mesh sharing the same instances
      const sg = (lod === 0 ? (kind === 0 ? makeConifer(1) : makeBroadleaf(1, kind === 2)) : geo);
      if (sg !== geo) setInstances(sg, list);
      const sm = new THREE.Mesh(sg, depth);
      sm.frustumCulled = false; sm.layers.set(1);
      scene.add(sm);
      MESHES.casters.push({ mesh: sm, main: depth, depth, shadowOnly: true });
    }
  }
  return total;
}

// ------------------------------------------------------------------ grass, flowers, reeds
function bladeGeometry(segs, width, bend) {
  const pos = [], tip = [], idx = [];
  for (let i = 0; i <= segs; i++) {
    const v = i / segs;
    const w = width * (1 - v * 0.86) * 0.5;
    const z = bend * v * v;
    pos.push(-w, v, z, w, v, z);
    tip.push(v, v);
  }
  for (let i = 0; i < segs; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aTip', new THREE.Float32BufferAttribute(tip, 1));
  g.setIndex(idx);
  return g;
}
function buildGrass() {
  const rng = makeRng(555);
  const list = []; // x,y,z, height, width, rot, hue, kind
  const add = (x, z, h, w, kind, hue) => {
    const y = terrainHeight(x, z);
    if (y < 0.12) return;
    list.push([x, y - 0.05, z, h, w, rng() * TAU, hue ?? rng(), kind]);
  };
  const clearOfAnchors = (x, z) => {
    const dx = x - DEER_POS.x, dz = z - DEER_POS.z;
    if (dx * dx + dz * dz < 20) return 0.25;
    if (Math.hypot(x - BOULDER_POS.x, z - BOULDER_POS.z) < 4.2) return 0;
    if (Math.hypot(x - CAPSTONE_POS.x, z - CAPSTONE_POS.z) < 2.3) return 0.2;
    // keep the sightline to the deer clean
    if (z > DEER_POS.z && z < DEER_POS.z + 30 && Math.abs(x - DEER_POS.x * (z / DEER_POS.z)) < 6) return 0.45;
    return 1;
  };
  // foreground crest: dense clumps
  for (let c = 0; c < 6200; c++) {
    const z = -(18 + Math.pow(rng(), 0.8) * 52);
    const x = -4 + (rng() - 0.5) * 2 * (6 - z * 0.6);
    const tall = 0.55 + rng() * 0.85 + smooth(9, 24, Math.abs(x + 4)) * 0.35;
    const hue = vnoise(x * 0.13, z * 0.13) * 0.8 + rng() * 0.2;
    for (let k = 0; k < 9; k++) add(x + (rng() - 0.5) * 0.9, z + (rng() - 0.5) * 0.9, tall * (0.5 + rng() * 0.6), 0.07 + rng() * 0.05, 0, hue);
  }
  // meadow on the near bank
  for (let c = 0; c < 9500; c++) {
    const x = -105 + rng() * 175, z = -(66 + rng() * 60);
    const r = riverInfo(x, z);
    if (r.side < 0 || r.e < 0.6) continue;
    const k = clearOfAnchors(x, z);
    if (k <= 0) continue;
    const hue = vnoise(x * 0.09 + 3, z * 0.09) * 0.8 + rng() * 0.2;
    const tall = (0.28 + rng() * 0.55 + (vnoise(x * 0.2, z * 0.2) > 0.62 ? 0.45 : 0)) * (k < 1 ? k : 1);
    for (let j = 0; j < 5; j++) add(x + (rng() - 0.5) * 0.8, z + (rng() - 0.5) * 0.8, tall * (0.6 + rng() * 0.6), 0.14 + rng() * 0.08, 0, hue);
  }
  // flowers
  for (let c = 0; c < 2600; c++) {
    const near = rng() < 0.45;
    const x = near ? -30 + rng() * 55 : -90 + rng() * 140;
    const z = near ? -(26 + rng() * 38) : -(72 + rng() * 48);
    const r = riverInfo(x, z);
    if (r.side < 0 || r.e < 1.2 || clearOfAnchors(x, z) < 0.5) continue;
    if (vnoise(x * 0.12 + 9, z * 0.12) < 0.52) continue;
    add(x, z, near ? 0.6 + rng() * 0.5 : 0.35 + rng() * 0.35, near ? 0.16 : 0.24, 1, rng());
  }
  // reeds along both banks
  for (let i = 20; i < RIVER.length - 20; i++) {
    const p = RIVER[i];
    if (p.x < -190 || p.x > 150) continue;
    for (const side of [1, -1]) {
      if (vnoise(i * 0.09 + side * 31, side * 7) < 0.5) continue;
      for (let k = 0; k < 7; k++) {
        const off = -0.2 + rng() * 1.5;
        const x = p.x - p.tz * side * (p.hw + off) + (rng() - 0.5) * 1.8, z = p.z + p.tx * side * (p.hw + off) + (rng() - 0.5) * 1.8;
        if (Math.hypot(x - DEER_POS.x, z - DEER_POS.z) < 8.5) continue;
        if (Math.hypot(x - BOULDER_POS.x, z - BOULDER_POS.z) < 5 || Math.hypot(x - CAPSTONE_POS.x, z - CAPSTONE_POS.z) < 3) continue;
        list.push([x, -0.1, z, 0.9 + rng() * 1.0, 0.10, rng() * TAU, rng(), 2]);
      }
    }
  }
  const geo = bladeGeometry(4, 1, 0.32);
  const n = list.length;
  const iPos = new Float32Array(n * 3), iA = new Float32Array(n * 4), iB = new Float32Array(n * 2);
  list.forEach((g, i) => {
    iPos.set([g[0], g[1], g[2]], i * 3);
    iA.set([g[3], g[4], g[5], g[6]], i * 4);
    const r = riverInfo(g[0], g[2]);
    // some near-bank grass is trodden away while the city stands
    const paved = r.side > 0 && g[2] < -88 && g[2] > -128 && g[0] > -16 && g[0] < 60 && g[7] !== 2;
    iB.set([g[7], paved ? 1 : 0], i * 2);
  });
  geo.setAttribute('iPos', new THREE.InstancedBufferAttribute(iPos, 3));
  geo.setAttribute('iA', new THREE.InstancedBufferAttribute(iA, 4));
  geo.setAttribute('iB', new THREE.InstancedBufferAttribute(iB, 2));
  geo.instanceCount = n;
  const mat = shaderMat({
    uniforms: { ...G },
    side: THREE.DoubleSide,
    vertexShader: /* glsl */`
      attribute float aTip; attribute vec3 iPos; attribute vec4 iA; attribute vec2 iB;
      uniform float uTime;
      varying vec3 vP; varying vec3 vN; varying vec4 vD;
      void main() {
        float h = iA.x, w = iA.y, rot = iA.z;
        if (iB.y > 0.5) h *= 1.0 - 0.92 * smoothstep(15.8, 17.6, uTime) * (1.0 - smoothstep(51.0, 55.0, uTime));
        vec3 p = vec3(position.x * w, position.y * h, position.z * h);
        if (iB.x > 0.5 && iB.x < 1.5) { // flower head on a thin stem
          p.x = position.x * w * (aTip > 0.7 ? 1.6 : 0.2);
        }
        float c = cos(rot), s = sin(rot);
        p.xz = mat2(c, s, -s, c) * p.xz;
        float gust = sin(uTime * 3.4 + iPos.x * 0.31 + iPos.z * 0.23) + 0.5 * sin(uTime * 7.9 + iPos.x * 1.3 + rot);
        float bend = aTip * aTip * h * 0.17 * (gust + 0.8);
        p.x += bend; p.z += bend * 0.35; p.y -= bend * bend * 0.4;
        vP = iPos + p;
        vec3 nn = vec3(-s, 0.55, c);
        vN = nn; vD = vec4(aTip, iA.w, iB.x, rot);
        gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0);
      }`,
    fragmentShader: GLSL_COMMON + GLSL_LIGHT + /* glsl */`
      varying vec3 vP; varying vec3 vN; varying vec4 vD;
      void main() {
        if (vP.y < uClipY) discard;
        // multisampling can extrapolate varyings far outside a thin blade, so clamp before using them
        float tip = clamp(vD.x, 0.0, 1.0), hue = clamp(vD.y, 0.0, 1.0), kind = vD.z;
        vec3 base = mix(vec3(0.032, 0.060, 0.012), vec3(0.110, 0.095, 0.022), smoothstep(0.3, 0.8, hue));
        vec3 top = mix(vec3(0.175, 0.225, 0.038), vec3(0.52, 0.335, 0.085), smoothstep(0.3, 0.8, hue));
        vec3 col = mix(base, top, tip);
        if (kind > 0.5 && kind < 1.5 && tip > 0.72) {
          col = hue < 0.35 ? vec3(0.80, 0.76, 0.62) : hue < 0.68 ? vec3(0.86, 0.56, 0.06) : vec3(0.36, 0.17, 0.55);
        }
        if (kind > 1.5) col = mix(vec3(0.06, 0.09, 0.025), tip > 0.82 ? vec3(0.20, 0.10, 0.04) : vec3(0.30, 0.25, 0.08), tip);
        col = mix(col, col * vec3(1.9, 1.05, 0.4), uSeason.x * 0.5);
        col = mix(col, vec3(0.30, 0.22, 0.11) * (0.5 + tip), uSeason.y * 0.55);
        col = mix(col, vec3(0.68, 0.72, 0.85), uSeason.z * smoothstep(0.45, 0.95, tip) * 0.75);
        vec3 V = normalize(uCamPos - vP);
        vec3 N = normalize(vN);
        if (!gl_FrontFacing) N.xz = -N.xz;
        float sh = sunShadow(vP, vec3(0.0, 1.0, 0.0));
        vec3 c = litSurface(col, N, vP, V, 0.7, 0.0, 0.35 + 0.65 * tip, 1.5 * tip, 0.5, sh);
        c += col * uSunCol * pow(sat(dot(-V, uSunDir)), 4.0) * tip * tip * 0.35 * sh;
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  registerMesh(new THREE.Mesh(geo, mat), { shadow: false, reflect: true });
  return n;
}
