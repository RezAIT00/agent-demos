// ===================== puppet heads: sculpt, face rig, hair =====================
// Head space: origin at the centre of the head, half-height 1, face towards +Z.
const HEAD_BASE = {
  skin: '#8a4a2b', lip: '#8e4238', seed: 1,
  cranium: { y: 0.18, z: -0.06, r: [0.8, 0.82, 0.84] },
  face: { y: -0.22, z: 0.12, r: [0.66, 0.66, 0.66] },
  jaw: { w: 0.5, y: -0.52, r: 0.2 },
  chin: { y: -0.76, z: 0.48, r: 0.2 },
  cheek: { x: 0.38, y: -0.22, z: 0.5, r: 0.25 },
  eye: { x: 0.31, y: 0.08, z: 0.63, r: 0.19, iris: '#3a1c0c' },
  nose: { y: -0.2, z: 0.86, tip: 0.135, wing: 0.1, wingX: 0.14, bridge: 0.07 },
  mouth: { y: -0.49, w: 0.28, z: 0.745, upper: 0.055, lower: 0.07, curve: 0.01 },
  brow: { y: 0.36, thick: 0.042, color: '#1c0e09', arch: 0.06, len: 0.17 },
  ear: { x: 0.82, y: -0.02, z: -0.1, size: 0.2, out: 0.3 },
  neck: { r: 0.33 },
  teeth: '#e9ddc8',
  res: 0.026,
};
// pull the sculpt colours towards a less saturated clay brown
function toneSkin(hex) {
  const c = new THREE.Color(hex), h = {};
  c.getHSL(h, THREE.SRGBColorSpace);
  c.setHSL(h.h + 0.016, h.s * 0.64, h.l * 1.12, THREE.SRGBColorSpace);
  return '#' + c.getHexString();
}
function headSpec(o) {
  const s = {};
  for (const k of Object.keys(HEAD_BASE)) {
    const b = HEAD_BASE[k];
    s[k] = typeof b === 'object' ? { ...b, ...(o[k] || {}) } : o[k] ?? b;
  }
  for (const k of Object.keys(o)) if (!(k in s)) s[k] = o[k];
  return s;
}

function headField(s) {
  const C = s.cranium, F = s.face, J = s.jaw, Ch = s.chin, K = s.cheek, E = s.eye, N = s.nose, M = s.mouth, Er = s.ear;
  const w = M.w;
  const upper = [[-w, M.y - 0.005, M.z - 0.11], [-w * 0.42, M.y + 0.048, M.z - 0.012], [0, M.y + 0.034, M.z + 0.004], [w * 0.42, M.y + 0.048, M.z - 0.012], [w, M.y - 0.005, M.z - 0.11]];
  const lower = [[-w, M.y - 0.012, M.z - 0.11], [-w * 0.5, M.y - 0.068, M.z - 0.03], [0, M.y - 0.078, M.z - 0.008], [w * 0.5, M.y - 0.068, M.z - 0.03], [w, M.y - 0.012, M.z - 0.11]];
  const chain = (x, y, z, pts, r) => {
    let d = 9;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      const ra = r * (i === 0 ? 0.45 : 1), rb = r * (i === pts.length - 2 ? 0.45 : 1);
      d = Math.min(d, sdC(x, y, z, a[0], a[1], a[2], b[0], b[1], b[2], ra, rb));
    }
    return d;
  };
  const lipU = (x, y, z) => chain(x, y, z, upper, M.upper);
  const lipL = (x, y, z) => chain(x, y, z, lower, M.lower);
  const cavity = (x, y, z) => sdE(x, y - M.curve * ((x * x) / (w * w)), z, 0, M.y - 0.008, M.z + 0.02, w * 0.9, 0.017, 0.27);
  const f = (x, y, z) => {
    const ax = Math.abs(x);
    let d = sdE(x, y, z, 0, C.y, C.z, C.r[0], C.r[1], C.r[2]);
    d = smin(d, sdE(x, y, z, 0, F.y, F.z, F.r[0], F.r[1], F.r[2]), 0.22);
    d = smin(d, sdC(ax, y, z, J.w, J.y, 0.06, 0.06, Ch.y + 0.06, Ch.z - 0.06, J.r, J.r * 0.9), 0.2);
    d = smin(d, sdS(x, y, z, 0, Ch.y, Ch.z, Ch.r), 0.14);
    d = smin(d, sdS(ax, y, z, K.x, K.y, K.z, K.r), 0.17);
    // brow ridge
    d = smin(d, sdC(ax, y, z, 0.03, s.brow.y - 0.07, E.z + 0.1, E.x + 0.18, s.brow.y - 0.08, E.z - 0.04, 0.085, 0.07), 0.12);
    // eye sockets
    d = smax(d, -sdS(ax, y, z, E.x, E.y, E.z, E.r * 1.1), 0.045);
    // nose
    let n = sdC(x, y, z, 0, E.y + 0.04, N.z - 0.2, 0, N.y + 0.04, N.z - 0.04, N.bridge, N.tip * 0.78);
    n = smin(n, sdS(x, y, z, 0, N.y, N.z - 0.01, N.tip), 0.05);
    n = smin(n, sdS(ax, y, z, N.wingX, N.y - 0.035, N.z - 0.11, N.wing), 0.05);
    d = smin(d, n, 0.075);
    d = smax(d, -sdE(ax, y, z, N.wingX * 0.62, N.y - N.tip * 0.92, N.z - 0.04, 0.045, 0.035, 0.06), 0.025);
    // lips and mouth slit
    if (z > 0.2 && y < M.y + 0.3 && y > M.y - 0.3) {
      d = smin(d, lipU(x, y, z), 0.035);
      d = smin(d, lipL(x, y, z), 0.035);
      d = smax(d, -cavity(x, y, z), 0.012);
    }
    // ears
    if (ax > 0.5 && Er.size > 0) {
      const ex = Er.x + (z - Er.z) * -Er.out * 0.5;
      let ear = sdE(ax, y, z, ex + 0.05, Er.y, Er.z, 0.075, Er.size * 1.1, Er.size * 0.8);
      ear = smax(ear, -sdE(ax, y, z, ex + 0.12, Er.y + 0.01, Er.z + 0.03, 0.07, Er.size * 0.62, Er.size * 0.42), 0.02);
      d = smin(d, ear, 0.035);
    }
    // neck
    d = smin(d, sdC(x, y, z, 0, -0.5, -0.1, 0, -1.4, -0.14, s.neck.r, s.neck.r * 1.02), 0.15);
    return d;
  };
  f.lips = (x, y, z) => Math.min(lipU(x, y, z), lipL(x, y, z));
  f.cavity = cavity;
  // front-most surface z at (x, y)
  f.front = (x, y) => {
    let z = 1.6;
    for (let i = 0; i < 80 && f(x, y, z) > 0.002; i++) z -= Math.max(0.004, f(x, y, z) * 0.8);
    return z;
  };
  return f;
}

// jaw-open and smile shapes
function faceMorphs(geo, s) {
  const M = s.mouth, Ch = s.chin;
  const pos = geo.attributes.position;
  const jaw = new Float32Array(pos.count * 3), smile = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const line = M.y - 0.008 + M.curve * ((x * x) / (M.w * M.w));
    const front = smooth(0.05, 0.42, z);
    const lateral = 1 - smooth(M.w * 0.85, M.w * 2.1, Math.abs(x));
    const below = smooth(0.014, -0.014, y - line);
    const neck = smooth(Ch.y - 0.42, Ch.y - 0.12, y);
    const wj = below * lateral * front * neck;
    const wu = (1 - below) * lateral * front * smooth(0.18, 0.0, y - line);
    jaw[i * 3 + 1] = -0.2 * wj + 0.03 * wu;
    jaw[i * 3 + 2] = -0.055 * wj;
    const gx = (Math.abs(x) - M.w) / 0.17, gy = (y - M.y) / 0.2;
    const g = Math.exp(-(gx * gx + gy * gy)) * front;
    const ck = Math.exp(-(((Math.abs(x) - 0.4) / 0.22) ** 2 + ((y + 0.24) / 0.2) ** 2)) * front;
    smile[i * 3] = Math.sign(x) * (0.075 * g + 0.012 * ck);
    smile[i * 3 + 1] = 0.12 * g + 0.04 * ck - 0.025 * wj * (1 - g);
    smile[i * 3 + 2] = -0.035 * g + 0.025 * ck;
  }
  geo.morphAttributes.position = [new THREE.BufferAttribute(jaw, 3), new THREE.BufferAttribute(smile, 3)];
  geo.morphTargetsRelative = true;
  return geo;
}

function taperTube(points, rFn, tubular = 24, radial = 8) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => (p.isVector3 ? p : V3(...p))), false, 'centripetal');
  const g = new THREE.TubeGeometry(curve, tubular, 1, radial, false);
  const pos = g.attributes.position;
  const c = V3(), v = V3();
  for (let i = 0; i <= tubular; i++) {
    curve.getPointAt(i / tubular, c);
    const r = rFn(i / tubular);
    for (let j = 0; j <= radial; j++) {
      const k = i * (radial + 1) + j;
      v.fromBufferAttribute(pos, k).sub(c).multiplyScalar(r).add(c);
      pos.setXYZ(k, v.x, v.y, v.z);
    }
  }
  return g;
}

// ---------- eyes ----------
function eyeMaterial(iris) {
  const m = new THREE.MeshPhysicalMaterial({ color: '#c9beb2', roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.06 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uIris = { value: new THREE.Color(iris) };
    sh.vertexShader = 'varying vec3 vObj;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vObj = position;');
    sh.fragmentShader = 'varying vec3 vObj; uniform vec3 uIris;\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      { float a = acos(clamp(normalize(vObj).z, -1.0, 1.0));
        vec3 ir = uIris * (0.8 + 1.1*smoothstep(0.2, 0.37, a));
        ir = mix(ir, uIris*0.35, smoothstep(0.36, 0.42, a));
        diffuseColor.rgb = mix(ir, diffuseColor.rgb*(1.0 - 0.3*smoothstep(0.8,1.5,a)), smoothstep(0.415, 0.445, a));
        diffuseColor.rgb = mix(vec3(0.004), diffuseColor.rgb, smoothstep(0.18, 0.21, a)); }`);
  };
  m.customProgramCacheKey = () => 'eye';
  return m;
}
function makeEye(s, skinMat, side) {
  const E = s.eye;
  const g = new THREE.Group();
  g.position.set(side * E.x, E.y, E.z);
  const ball = new THREE.Mesh(SPH(E.r, 40, 28), mcached('eye' + E.iris, () => eyeMaterial(E.iris)));
  g.add(ball);
  const lidR = E.r * 1.085;
  const mkLid = (t0, t1, edgeY) => {
    const lg = new THREE.Group();
    const cap = new THREE.Mesh(new THREE.SphereGeometry(lidR, 32, 14, 0, Math.PI * 2, t0, t1 - t0), skinMat);
    lg.add(cap);
    const th = edgeY;
    const rim = new THREE.Mesh(TOR(lidR * Math.sin(th), E.r * 0.085, 8, 40), skinMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = lidR * Math.cos(th);
    lg.add(rim);
    cap.castShadow = rim.castShadow = false;
    cap.receiveShadow = rim.receiveShadow = true;
    g.add(lg);
    return lg;
  };
  const upper = mkLid(0, Math.PI * 0.5, Math.PI * 0.5);
  const lower = mkLid(Math.PI * 0.5, Math.PI, Math.PI * 0.5);
  const cl = new THREE.Mesh(SPH(E.r * 0.062, 8, 6), mcached('catch', () => glow('#fff2dd', 1.5)));
  cl.position.set(-E.r * 0.28, E.r * 0.3, E.r * 0.94);
  cl.castShadow = false;
  g.add(cl);
  return { g, ball, upper, lower, catch: cl, side };
}

// ---------- hair ----------
function hairLine(front, side, back, temple = 0) {
  return (x, z) => {
    const a = Math.abs(Math.atan2(x, z));
    let y = a < Math.PI / 2 ? lerp(front, side, smooth(0.55, 1.45, a)) : lerp(side, back, smooth(1.7, 2.7, a));
    y += temple * Math.exp(-(((a - 0.62) / 0.2) ** 2));
    return y;
  };
}
function shellGeo(hf, region, { thick = 0.03, noise = 0, freq = 14, bounds = [[-1.2, -1.0, -1.15], [1.2, 1.5, 1.15]], res = 0.032, extra, color } = {}) {
  const f = (x, y, z) => {
    let d = hf(x, y, z) - thick;
    if (extra) d = smin(d, extra(x, y, z), 0.09);
    if (noise) d -= (noise3(x * freq, y * freq, z * freq) - 0.5) * noise * 2;
    return smax(d, region(x, y, z), 0.035);
  };
  return surfaceNets(f, bounds[0], bounds[1], res, color);
}

function earCut(s) {
  const Er = s.ear;
  return (x, y, z) => -sdE(Math.abs(x), y, z, Er.x + 0.02, Er.y - 0.02, Er.z + 0.02, 0.26, Er.size * 1.35, Er.size * 1.1);
}

function makeHair(g, s, hf, kind, color, o = {}) {
  const mat = o.mat || mcached('hair' + color + (o.rough ?? 0.62), () => patch(new THREE.MeshStandardMaterial({ color, roughness: o.rough ?? 0.62 }), { bump: 0.02, bumpScale: 22, rim: 0.9, mottle: 0.2, mottleScale: 12 }));
  const cut = earCut(s);
  const region = (line) => (x, y, z) => smax(line(x, z) - y, cut(x, y, z), 0.05);
  const add = (geo, m = mat) => mesh(geo, m, g);
  if (kind === 'buzz' || kind === 'cropped') {
    const line = kind === 'buzz' ? hairLine(0.6, 0.12, -0.45, 0.04) : hairLine(0.68, 0.14, -0.42, 0.1);
    add(shellGeo(hf, region(line), { thick: o.thick ?? 0.022, noise: 0.008, freq: 26 }));
  } else if (kind === 'flattop') {
    const line = hairLine(0.55, 0.12, -0.4);
    add(shellGeo(hf, region(line), { thick: 0.025, noise: 0.008, freq: 24 }));
    const top = (x, y, z) => sdRB(x, y, z, 0, 1.12, -0.02, 0.56, 0.34, 0.55, 0.14);
    const dark = lin('#170d0a'), dyed = lin(o.dye || '#a3481a');
    const tm = mcached('flattopTop', () => patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 }), { bump: 0.03, bumpScale: 18, rim: 1 }));
    add(surfaceNets((x, y, z) => top(x, y, z) - (noise3(x * 15, y * 15, z * 15) - 0.5) * 0.05, [-0.75, 0.65, -0.75], [0.75, 1.55, 0.75], 0.03,
      (x, y) => mixc(dark, dyed, smooth(1.1, 1.2, y))), tm);
  } else if (kind === 'bob') {
    const line = hairLine(0.6, -0.78, -0.82);
    const face = (x, y, z) => -sdE(x, y, z, 0, -0.18, 0.78, 0.63, 0.82, 0.62);
    const extra = (x, y, z) => Math.min(
      sdE(Math.abs(x), y, z, 0.7, -0.3, -0.12, 0.3, 0.55, 0.52),
      sdE(x, y, z, 0.12, 0.72, 0.36, 0.7, 0.32, 0.55));
    const d = (x, y, z) => {
      let v = smin(hf(x, y, z) - 0.12, extra(x, y, z), 0.12);
      v -= Math.sin(y * 13 + Math.sin(x * 6 + z * 4) * 2) * 0.028;
      return smax(smax(v, line(x, z) - y, 0.1), face(x, y, z), 0.07);
    };
    add(surfaceNets(d, [-1.25, -1.05, -1.2], [1.25, 1.4, 1.15], 0.032));
  } else if (kind === 'bun') {
    const line = hairLine(0.62, 0.08, -0.5, 0.05);
    add(shellGeo(hf, region(line), { thick: 0.06, noise: 0.006 }));
    const by = o.bunY ?? 1.08, bz = o.bunZ ?? -0.18, br = o.bunR ?? 0.42;
    add(surfaceNets((x, y, z) => sdE(x, y, z, 0, by, bz, br * 1.1, br * 0.8, br) - Math.sin(Math.atan2(y - by, x) * 7 + z * 12) * 0.018,
      [-br * 1.4, by - br, bz - br * 1.3], [br * 1.4, by + br, bz + br * 1.3], 0.03));
  } else if (kind === 'swoop') {
    const line = hairLine(0.56, 0.2, -0.35, 0.06);
    const extra = (x, y, z) => {
      const yy = y - x * 0.18;
      return sdE(x, yy, z, 0.1, 0.9, 0.18, 0.72, 0.34, 0.68);
    };
    const d = (x, y, z) => {
      let v = smin(hf(x, y, z) - 0.05, extra(x, y, z), 0.12);
      v -= Math.sin((y + x * 0.55) * 30) * 0.011;
      v = smax(v, -sdC(x, y, z, -0.38, 0.6, 0.85, -0.45, 1.25, -0.4, 0.045), 0.03);
      return smax(v, region(line)(x, y, z), 0.045);
    };
    add(surfaceNets(d, [-1.15, -0.6, -1.1], [1.15, 1.5, 1.15], 0.03));
  } else if (kind === 'short') {
    const line = hairLine(0.66, 0.05, -0.5, 0.06);
    const extra = (x, y, z) => sdE(x, y, z, -0.1, 0.9, 0.05, 0.55, 0.32, 0.58);
    const d = (x, y, z) => {
      let v = smin(hf(x, y, z) - 0.065, extra(x, y, z), 0.12);
      v -= (noise3(x * 9, y * 9, z * 9) - 0.5) * 0.09 + Math.sin(x * 24 + y * 9) * 0.008;
      return smax(v, region(line)(x, y, z), 0.045);
    };
    add(surfaceNets(d, [-1.15, -0.65, -1.15], [1.15, 1.5, 1.15], 0.03));
  } else if (kind === 'swept') {
    // grandma: grey hair swept up into ridged waves
    const line = hairLine(0.56, 0.05, -0.45);
    const extra = (x, y, z) => Math.min(
      sdE(x, y, z, 0.05, 0.92, 0.1, 0.7, 0.42, 0.68),
      sdS(x, y, z, 0.1, 1.05, -0.45, 0.44));
    const d = (x, y, z) => {
      let v = smin(hf(x, y, z) - 0.1, extra(x, y, z), 0.14);
      v -= Math.sin((y * 1.0 + x * 0.9 + z * 0.4) * 22) * 0.024;
      return smax(v, region(line)(x, y, z), 0.05);
    };
    add(surfaceNets(d, [-1.2, -0.65, -1.2], [1.2, 1.65, 1.15], 0.03));
  } else if (kind === 'twists') {
    // close fade at the sides, short coiled twists on top
    add(shellGeo(hf, region(hairLine(0.64, 0.14, -0.42, 0.04)), { thick: 0.02, noise: 0.008, freq: 28 }));
    const r = rng(s.seed + 7);
    const C = s.cranium;
    const geos = [];
    for (let i = 0; i < 150; i++) {
      const phi = Math.acos(1 - ((i + 0.5) / 150) * 0.46), th = i * 2.39996;
      const n = [Math.sin(phi) * Math.cos(th), Math.cos(phi), Math.sin(phi) * Math.sin(th)];
      const p0 = [n[0] * C.r[0], C.y + n[1] * C.r[1], C.z + n[2] * C.r[2]];
      if (p0[2] > 0.5 && p0[1] < 0.8) continue;
      const len = 0.14 + r() * 0.09 + (n[2] > 0.2 ? 0.05 : 0);
      const lean = [(r() - 0.5) * 0.09, (r() - 0.5) * 0.04, 0.05 + (r() - 0.5) * 0.08];
      const p1 = [p0[0] + n[0] * len * 0.6 + lean[0], p0[1] + n[1] * len * 0.6 + lean[1], p0[2] + n[2] * len * 0.6 + lean[2] * 0.5];
      const p2 = [p0[0] + n[0] * len + lean[0] * 1.8, p0[1] + n[1] * len + lean[1], p0[2] + n[2] * len + lean[2]];
      geos.push(taperTube([p0, p1, p2], (u) => (0.058 - u * 0.016) * (1 + 0.28 * Math.sin(u * 17 + i)), 10, 6));
      const tip = SPH(0.044, 6, 5);
      tip.translate(...p2);
      geos.push(tip);
    }
    add(mergeGeometries(geos));
  } else if (kind === 'locs') {
    const line = hairLine(0.55, 0.15, -0.5);
    add(shellGeo(hf, region(line), { thick: 0.05, noise: 0.02, freq: 12 }));
    const r = rng(s.seed + 3);
    const geos = [];
    const n = o.count ?? 34;
    for (let i = 0; i < n; i++) {
      const side = i % 2 ? 1 : -1;
      const t = (i >> 1) / (n >> 1);
      const a = 0.72 + t * 2.3; // from beside the face round to the back
      const x0 = Math.sin(a) * 0.72 * side, z0 = Math.cos(a) * 0.74 - 0.05;
      const y0 = 0.55 + r() * 0.2;
      const len = (o.len ?? 2.0) * (0.85 + r() * 0.3);
      const flare = 0.22 + r() * 0.16;
      const pts = [[x0, y0, z0], [x0 * (1.15 + flare * 0.4), y0 - 0.35, z0 * 1.1], [x0 * (1.2 + flare * 0.5), y0 - 1.0, z0 + 0.05 * r()], [x0 * (1.05 + flare) + (r() - 0.5) * 0.15, y0 - len, z0 + (t < 0.35 ? 0.2 : 0)]];
      const w = 0.075 + r() * 0.02;
      geos.push(taperTube(pts, (u) => w * (1 + 0.1 * Math.sin(u * 60 + i)) * (u > 0.94 ? 0.7 : 1), 40, 8));
      const tip = SPH(w * 0.7, 8, 6);
      tip.translate(...pts[3]);
      geos.push(tip);
    }
    add(mergeGeometries(geos));
  }
}

function makeBeard(g, s, hf, kind, color) {
  const M = s.mouth;
  const mat = mcached('beard' + color, () => patch(new THREE.MeshStandardMaterial({ color, roughness: 0.78 }), { bump: 0.03, bumpScale: 30, rim: 0.5, mottle: 0.3, mottleScale: 16 }));
  const lips = (x, y, z) => -(sdE(x, y, z, 0, M.y - 0.005, M.z, M.w * 1.13, 0.125, 0.3));
  let region;
  if (kind === 'full') {
    region = (x, y, z) => {
      const ax = Math.abs(x);
      // cheek line from the ear down to the mouth corner, then the moustache
      const top = ax > M.w * 1.05 ? lerp(M.y + 0.05, 0.12, smooth(M.w * 1.05, 0.82, ax)) : lerp(M.y + 0.14, M.y + 0.05, smooth(M.w * 0.6, M.w * 1.05, ax));
      let d = smax(y - top, -z + (ax > 0.55 ? -0.12 : 0.1), 0.05);
      d = smax(d, -1.12 - y, 0.05);
      return smax(d, lips(x, y, z), 0.025);
    };
  } else if (kind === 'goatee') {
    region = (x, y, z) => {
      const chin = sdE(x, y, z, 0, s.chin.y - 0.02, M.z - 0.08, M.w * 0.85, 0.2, 0.36);
      const stache = sdE(x, y, z, 0, M.y + 0.1, M.z + 0.05, M.w * 1.05, 0.055, 0.25);
      return smax(Math.min(chin, stache), lips(x, y, z), 0.02);
    };
  } else {
    region = (x, y, z) => sdE(x, y + Math.abs(x) * 0.28, z, 0, M.y + 0.11, M.z + 0.04, M.w * 1.2, 0.062, 0.24);
  }
  const geo = shellGeo(hf, region, { thick: kind === 'moustache' ? 0.045 : 0.03, noise: 0.011, freq: 24, res: 0.022, bounds: [[-1.0, -1.2, -0.3], [1.0, 0.25, 1.15]] });
  faceMorphs(geo, s);
  const m = mesh(geo, mat, g);
  return m;
}

// ---------- glasses ----------
function makeGlasses(s, kind) {
  const g = new THREE.Group();
  const E = s.eye;
  const z = E.z + E.r * 1.18;
  const frameMat = {
    cat: () => glossy('#8d77b8', { rough: 0.3 }),
    round: () => glossy('#221418', { rough: 0.3 }),
    grandma: () => glossy('#7c1f16', { rough: 0.25 }),
    snow: () => metal('#e8eaf2', 0.25),
    thin: () => metal('#a88a5a', 0.3),
  }[kind]();
  const lensMat = mcached('lens', () => new THREE.MeshPhysicalMaterial({ color: '#ffffff', transparent: true, opacity: 0.07, roughness: 0.02, metalness: 0, envMapIntensity: 2.5, depthWrite: false }));
  const lensShape = (w, h, kindS) => {
    const pts = [];
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * Math.PI * 2;
      let x = Math.cos(a) * w, y = Math.sin(a) * h;
      if (kindS === 'cat') { y = y > 0 ? y * 0.45 + Math.max(0, x / w) ** 3 * h * 0.55 : y * 1.05; }
      if (kindS === 'rect') { x = Math.sign(x) * Math.abs(x / w) ** 0.55 * w; y = Math.sign(y) * Math.abs(y / h) ** 0.55 * h; }
      pts.push([x, y, 0]);
    }
    return pts;
  };
  const dims = { cat: [0.27, 0.2, 'cat'], round: [0.23, 0.22, ''], grandma: [0.27, 0.15, 'rect'], snow: [0.28, 0.27, ''], thin: [0.24, 0.17, 'rect'] }[kind];
  const rad = { cat: 0.032, round: 0.03, grandma: 0.03, snow: 0.05, thin: 0.017 }[kind];
  const drop = kind === 'grandma' ? -0.2 : 0;
  for (const side of [-1, 1]) {
    const pts = lensShape(dims[0], dims[1], dims[2]).map((p) => [p[0] * side + side * (E.x + 0.04), p[1] + E.y + drop, z + (kind === 'grandma' ? 0.07 : 0) - (p[0] * side * side) * 0.06]);
    mesh(curveTube(pts, rad, 60, 8, true), frameMat, g, 0, 0, 0, { cast: false });
    const sh = new THREE.Shape(lensShape(dims[0], dims[1], dims[2]).map((p) => new THREE.Vector2(p[0] * side, p[1])));
    const lens = mesh(new THREE.ShapeGeometry(sh), lensMat, g, side * (E.x + 0.04), E.y + drop, z - 0.01, { cast: false, recv: false });
    if (side < 0) lens.material.side = THREE.DoubleSide;
    const ox = side * (E.x + 0.04 + dims[0]);
    mesh(curveTube([[ox, E.y + drop + dims[1] * (kind === 'cat' ? 0.55 : 0.15), z - 0.03], [side * 0.86, E.y + 0.08 + drop * 0.5, z - 0.34], [side * 0.92, E.y + 0.02, -0.12]], rad * 0.8, 16, 6), frameMat, g, 0, 0, 0, { cast: false });
    if (kind === 'snow') {
      // glittery snowflake clusters on the outer top corners
      const leaf = SPH(0.055, 8, 6);
      for (let i = 0; i < 9; i++) {
        const a = 0.25 + i * 0.26;
        const m = mesh(leaf, frameMat, g, side * (E.x + 0.04 + Math.cos(a) * dims[0] * 1.12), E.y + Math.sin(a) * dims[1] * 1.18, z, { s: [1.5, 0.55, 0.45], cast: false });
        m.rotation.z = side * (a + (i % 2) * 0.7);
      }
    }
  }
  mesh(curveTube([[-0.1, E.y + 0.06 + drop, z], [0, E.y + 0.11 + drop, z + 0.05], [0.1, E.y + 0.06 + drop, z]], rad * 0.8, 12, 6), frameMat, g, 0, 0, 0, { cast: false });
  return g;
}

// ---------- whole head ----------
const HEAD_CACHE = new Map();
function makeHead(o) {
  const s = headSpec(o);
  s.skin = toneSkin(s.skin);
  s.lip = toneSkin(s.lip);
  const g = new THREE.Group();
  const hf = headField(s);
  const skin = lin(s.skin), lipC = lin(s.lip);
  const dark = lin('#1a0605'), blush = mixc(skin, lin('#a33a22'), 0.55), shade = mixc(skin, lin('#2a0f08'), 0.35);
  const stubble = lin(s.stubble || '#1e100b');
  const line = s.paintHair ? hairLine(...s.paintHair) : null;
  const E = s.eye, M = s.mouth;
  const color = (x, y, z) => {
    let c = skin;
    const ax = Math.abs(x);
    const ck = Math.exp(-(((ax - 0.42) / 0.2) ** 2 + ((y + 0.2) / 0.17) ** 2));
    const nt = Math.exp(-(((x) / 0.13) ** 2 + ((y - s.nose.y) / 0.12) ** 2));
    c = mixc(c, blush, clamp(ck * 0.55 + nt * 0.35));
    if (Math.hypot(ax - E.x, y - E.y, z - E.z) < E.r * 1.16) c = shade;
    if (z > 0.3) {
      const dl = hf.lips(x, y, z);
      if (dl < 0.014) c = mixc(c, lipC, smooth(0.014, 0.0, dl));
      // paint the mouth line and everything inside the mouth black
      const ux = Math.abs(x) / (M.w * 0.93);
      if (ux < 1) {
        const dy = Math.abs(y - (M.y - 0.008 + M.curve * ux * ux * 0.86));
        const reach = (z < M.z - 0.07 - ux * ux * 0.08 ? 0.06 : 0.027) * (1 - ux * ux * ux * 0.55);
        if (dy < reach) c = mixc(c, dark, smooth(reach, reach * 0.4, dy));
      }
    }
    if (line && y > line(x, z) - 0.02) c = mixc(c, stubble, smooth(line(x, z) - 0.02, line(x, z) + 0.05, y) * 0.85);
    return c;
  };
  const key = JSON.stringify(s);
  if (!HEAD_CACHE.has(key)) HEAD_CACHE.set(key, faceMorphs(surfaceNets(hf, [-1.15, -1.45, -1.02], [1.15, 1.12, 1.18], s.res, color), s));
  const headMat = mcached('headMat' + s.seed, () => clay('#ffffff', { vertexColors: true }));
  const head = mesh(HEAD_CACHE.get(key), headMat, g);
  const lidMat = mcached('lid' + s.skin, () => clay(s.skin, { mottle: 0.06, bump: 0.004 }));
  const eyes = [makeEye(s, lidMat, -1), makeEye(s, lidMat, 1)];
  for (const e of eyes) g.add(e.g);
  // brows follow the sculpted surface
  const B = s.brow;
  const browMat = mcached('brow' + B.color, () => patch(new THREE.MeshStandardMaterial({ color: B.color, roughness: 0.7 }), { bump: 0.02, bumpScale: 26, rim: 0.3 }));
  const brows = [-1, 1].map((side) => {
    const cx = side * E.x;
    const pts = [-1, -0.5, 0, 0.55, 1].map((u) => {
      const x = cx + side * u * B.len;
      const y = B.y + B.arch * (1 - u * u) - Math.max(0, u) * 0.03;
      return V3(x, y, hf.front(x, y) + 0.008);
    });
    const centre = pts[2].clone();
    const bg = new THREE.Group();
    bg.position.copy(centre);
    mesh(taperTube(pts.map((p) => p.clone().sub(centre)), (u) => B.thick * (1.15 - u * 0.6) * (u < 0.06 ? 0.7 : 1), 20, 8), browMat, bg, 0, 0, 0, { cast: false });
    g.add(bg);
    return { g: bg, base: centre, side };
  });
  // inside of the mouth
  const mouthG = new THREE.Group();
  g.add(mouthG);
  const teethMat = mcached('teeth' + s.teeth, () => new THREE.MeshStandardMaterial({ color: s.teeth, roughness: 0.3 }));
  const band = (w, h, y, z) => {
    const geo = RBOX(w, h, 0.045, 0.018, 3);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setZ(i, p.getZ(i) - (x / (w / 2)) ** 2 * 0.09); p.setY(i, p.getY(i) + (x / (w / 2)) ** 2 * M.curve * 1.5); }
    geo.computeVertexNormals();
    const m = mesh(geo, teethMat, mouthG, 0, y, z, { cast: false });
    return m;
  };
  const upperT = band(M.w * 1.42, 0.07, M.y + 0.004, M.z - 0.075);
  const lowerT = band(M.w * 1.15, 0.05, M.y - 0.045, M.z - 0.11);
  const inner = mesh(SPH(1, 20, 14), mcached('mouthIn', () => new THREE.MeshStandardMaterial({ color: '#2a0705', roughness: 0.9 })), mouthG, 0, M.y - 0.07, M.z - 0.23, { s: [M.w * 0.88, 0.1, 0.1], cast: false });
  const tongue = mesh(SPH(1, 18, 12), mcached('tongue', () => new THREE.MeshStandardMaterial({ color: '#8a2c2a', roughness: 0.45 })), mouthG, 0, M.y - 0.09, M.z - 0.15, { s: [M.w * 0.55, 0.035, 0.09], cast: false });

  const morphed = [head];
  const api = {
    g, s, hf, eyes, brows, head,
    setFace(p = {}) {
      const { blink = 0, lookX = 0, lookY = 0, jaw = 0, smile = 0, brow = 0, browIn = 0, droop = 0, squint = 0, wide = 0 } = p;
      for (const m of morphed) { m.morphTargetInfluences[0] = jaw; m.morphTargetInfluences[1] = smile; }
      for (const e of eyes) {
        e.ball.rotation.set(-lookY * 0.42, lookX * 0.55, 0);
        const open = -0.56 + droop * 0.55 - wide * 0.3;
        const closed = 0.36;
        e.upper.rotation.x = lerp(open, closed, clamp(blink)) - lookY * 0.15;
        e.upper.rotation.z = e.side * (browIn * 0.14);
        e.lower.rotation.x = lerp(0.6 + wide * 0.18 - squint * 0.4 - smile * 0.15, -0.06, clamp(blink) * 0.5);
        e.catch.visible = blink < 0.5;
      }
      for (const b of brows) {
        b.g.position.set(b.base.x, b.base.y + brow * 0.09, b.base.z + brow * 0.01);
        b.g.rotation.z = -b.side * browIn * 0.35;
      }
      const open = jaw > 0.06 || smile > 0.35;
      upperT.visible = open;
      lowerT.visible = jaw > 0.12;
      inner.visible = jaw > 0.1;
      tongue.visible = jaw > 0.25;
      lowerT.position.y = M.y - 0.045 - jaw * 0.14;
      tongue.position.y = M.y - 0.09 - jaw * 0.12;
      upperT.position.z = M.z - 0.075 + smile * 0.008;
      inner.scale.y = 0.04 + jaw * 0.12;
      inner.position.y = M.y - 0.03 - jaw * 0.08;
    },
  };
  if (o.hair) makeHair(g, s, hf, o.hair.kind, o.hair.color, o.hair);
  if (o.beard) { const b = makeBeard(g, s, hf, o.beard.kind, o.beard.color); morphed.push(b); }
  if (o.glasses) g.add(makeGlasses(s, o.glasses));
  if (o.earring) {
    const gold = metal('#e0b25a', 0.22);
    for (const side of [-1, 1]) {
      const x = side * (s.ear.x + 0.09), y = s.ear.y - s.ear.size * 0.95, z = s.ear.z + 0.04;
      if (o.earring === 'hoop') mesh(TOR(0.18, 0.026, 8, 30), gold, g, x, y - 0.14, z, { r: [0, side * 0.5, 0] });
      else mesh(SPH(o.earring === 'pearl' ? 0.1 : 0.06, 12, 10), o.earring === 'pearl' ? glossy('#e8e2da') : gold, g, x, y + 0.02, z + 0.04);
    }
  }
  api.setFace({});
  return api;
}
