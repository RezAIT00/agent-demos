// ------------------------------------------------------------------ procedural Eciton anatomy
// Local frame: +Z forward, +Y up, +X left. A media worker is about 1 unit from mandible tip to gaster tip.
// aData = (part id, material id, coordinate along the part, random). Leg vertices store (s, u, v) in position
// and (ns, nu, nv) in normal; the vertex shader rebuilds them around the solved leg joints.
const P_THORAX = 0, P_HEAD = 1, P_MANDL = 2, P_MANDR = 3, P_ANTL0 = 4, P_ANTL1 = 5, P_ANTR0 = 6, P_ANTR1 = 7, P_GASTER = 8, P_WAIST = 9, P_LEG = 10;
const M_BODY = 0, M_GASTER = 1, M_LEG = 2, M_EYE = 3, M_MAND = 4, M_HAIR = 5, M_PALE = 6, M_ANT = 7, M_SMAND = 8;

const NECK = [0, 0.205, 0.255];

function casteSpec(caste) {
  const soldier = caste === 'soldier';
  const headScale = soldier ? [1.5, 1.42, 1.3] : [1, 1, 1];
  const H = p => [NECK[0] + (p[0] - NECK[0]) * headScale[0], NECK[1] + (p[1] - NECK[1]) * headScale[1], NECK[2] + (p[2] - NECK[2]) * headScale[2]];
  const legMul = soldier ? 1.06 : 1;
  // order: left front, mid, hind, then right front, mid, hind
  const half = [
    { hip: [0.040, 0.160, 0.185], foot: [0.34, 0, 0.47], len: [0.065, 0.22, 0.19, 0.185] },
    { hip: [0.046, 0.152, 0.095], foot: [0.52, 0, 0.07], len: [0.058, 0.25, 0.22, 0.215] },
    { hip: [0.040, 0.156, 0.008], foot: [0.45, 0, -0.43], len: [0.065, 0.31, 0.29, 0.255] },
  ];
  const legs = [];
  for (const sx of [1, -1]) for (const L of half) legs.push({
    hip: [sx * L.hip[0], L.hip[1], L.hip[2]],
    foot: [sx * L.foot[0] * legMul, 0, L.foot[2] * legMul],
    len: L.len.map(v => v * legMul),
  });
  const antBaseL = H([0.044, 0.248, 0.432]);
  const antElbowL = [antBaseL[0] + 0.112, antBaseL[1] + 0.072, antBaseL[2] + 0.118];
  const mandBaseL = H([0.056, 0.184, 0.452]);
  return { soldier, headScale, H, legs, antBaseL, antElbowL, mandBaseL, legRad: soldier ? 1.16 : 1 };
}

const LODS = [
  { bs: 40, ba: 28, legS: [6, 16, 16, 30], legA: 10, ant: [10, 36], antA: 7, mand: [16, 9], hairBody: 950, hairLeg: 720, claws: 8, clawA: 5, eyes: [10, 7], teeth: 5 },
  { bs: 18, ba: 14, legS: [2, 6, 6, 10], legA: 6, ant: [4, 12], antA: 5, mand: [8, 6], hairBody: 170, hairLeg: 150, claws: 4, clawA: 3, eyes: [6, 5], teeth: 3 },
  { bs: 9, ba: 8, legS: [1, 3, 3, 3], legA: 4, ant: [2, 5], antA: 3, mand: [5, 4], hairBody: 0, hairLeg: 0, claws: 2, clawA: 3, eyes: [4, 3], teeth: 0 },
  { bs: 5, ba: 5, legS: [1, 1, 1, 1], legA: 3, ant: [1, 2], antA: 3, mand: [3, 3], hairBody: 0, hairLeg: 0, claws: 0, clawA: 3, eyes: null, teeth: 0 },
];

class GeoBuild {
  constructor() { this.pos = []; this.nrm = []; this.data = []; this.idx = []; }
  vert(p, n, part, mat, along, rnd) {
    this.pos.push(p[0], p[1], p[2]); this.nrm.push(n[0], n[1], n[2]); this.data.push(part, mat, along, rnd);
    return this.pos.length / 3 - 1;
  }
  tri(a, b, c) { this.idx.push(a, b, c); }
  // Parametric surface f(s, a) with s in [0,1], a in [0, 2pi]; center(s) is used to orient normals outward.
  surface(ns, na, f, center, part, mat, alongFn, rnd, post) {
    const base = this.pos.length / 3, e = 0.0015;
    for (let i = 0; i <= ns; i++) {
      // cluster rings towards both caps so the silhouette stays round
      const u = i / ns, s = u - Math.sin(TAU * u) / TAU * 0.55;
      for (let j = 0; j <= na; j++) {
        const a = (j / na) * TAU;
        const p = f(s, a);
        const sc = clamp(s, 0.012, 0.988);
        const pa = f(sc + e, a), pb = f(sc - e, a), qa = f(sc, a + 0.01), qb = f(sc, a - 0.01);
        const t1 = [pa[0] - pb[0], pa[1] - pb[1], pa[2] - pb[2]], t2 = [qa[0] - qb[0], qa[1] - qb[1], qa[2] - qb[2]];
        let n = [t1[1] * t2[2] - t1[2] * t2[1], t1[2] * t2[0] - t1[0] * t2[2], t1[0] * t2[1] - t1[1] * t2[0]];
        const c = center(sc), pm = f(sc, a);
        const out = [pm[0] - c[0], pm[1] - c[1], pm[2] - c[2]];
        if (n[0] * out[0] + n[1] * out[1] + n[2] * out[2] < 0) n = [-n[0], -n[1], -n[2]];
        if (s < 0.01 || s > 0.99) { const cn = f(s < 0.5 ? 0.03 : 0.97, a), c2 = center(s); const ax = [c2[0] - center(0.5)[0], c2[1] - center(0.5)[1], c2[2] - center(0.5)[2]]; const al = Math.hypot(...ax) || 1; n = [ax[0] / al * 2 + (cn[0] - c2[0]), ax[1] / al * 2 + (cn[1] - c2[1]), ax[2] / al * 2 + (cn[2] - c2[2])]; }
        const nl = Math.hypot(n[0], n[1], n[2]) || 1; n = [n[0] / nl, n[1] / nl, n[2] / nl];
        let pp = p, nn = n;
        if (post) [pp, nn] = post(p, n);
        this.vert(pp, nn, part, mat, alongFn(s, a), rnd);
      }
    }
    for (let i = 0; i < ns; i++) for (let j = 0; j < na; j++) {
      const a = base + i * (na + 1) + j, b = a + na + 1;
      this.tri(a, b, a + 1); this.tri(b, b + 1, a + 1);
    }
  }
  // Tube around a path; radius(s) returns [rx, ry].
  tube(ns, na, path, radius, upRef, part, mat, alongFn, rnd, post) {
    const frame = s => {
      const a = path(Math.max(0, s - 0.002)), b = path(Math.min(1, s + 0.002));
      let T = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; const tl = Math.hypot(...T) || 1; T = T.map(v => v / tl);
      let S = [upRef[1] * T[2] - upRef[2] * T[1], upRef[2] * T[0] - upRef[0] * T[2], upRef[0] * T[1] - upRef[1] * T[0]];
      let sl = Math.hypot(...S); if (sl < 1e-5) { S = [1, 0, 0]; sl = 1; } S = S.map(v => v / sl);
      const U = [T[1] * S[2] - T[2] * S[1], T[2] * S[0] - T[0] * S[2], T[0] * S[1] - T[1] * S[0]];
      return { S, U };
    };
    this.surface(ns, na, (s, a) => {
      const c = path(clamp(s)), { S, U } = frame(clamp(s)), [rx, ry] = radius(clamp(s));
      const ca = Math.cos(a), sa = Math.sin(a);
      return [c[0] + S[0] * ca * rx + U[0] * sa * ry, c[1] + S[1] * ca * rx + U[1] * sa * ry, c[2] + S[2] * ca * rx + U[2] * sa * ry];
    }, s => path(clamp(s)), part, mat, alongFn, rnd, post);
  }
}

const bez = (p0, p1, p2, p3) => t => {
  const m = 1 - t, a = m * m * m, b = 3 * m * m * t, c = 3 * m * t * t, d = t * t * t;
  return [p0[0] * a + p1[0] * b + p2[0] * c + p3[0] * d, p0[1] * a + p1[1] * b + p2[1] * c + p3[1] * d, p0[2] * a + p1[2] * b + p2[2] * c + p3[2] * d];
};
const capR = (s, w = 0.05) => Math.sqrt(clamp(Math.min(s / w, (1 - s) / w, 1), 0, 1));

function lathePart(def) {
  const rx = s => Math.max(0.0008, spline1(def.rx, s)) * capR(s, 0.025);
  const ry = s => Math.max(0.0008, spline1(def.ry, s)) * capR(s, 0.025);
  const yc = s => spline1(def.y, s);
  const center = s => [0, yc(s), lerp(def.z0, def.z1, s)];
  const f = (s, a) => {
    const e = 2 / def.n, ca = Math.cos(a), sa = Math.sin(a);
    let k = 1;
    if (def.ridges) for (const b of def.ridges) k *= 1 - 0.06 * Math.exp(-(((s - b) / 0.013) ** 2)) + 0.028 * Math.exp(-(((s - b - 0.03) / 0.022) ** 2));
    const x = Math.sign(ca) * Math.pow(Math.abs(ca), e) * rx(s) * k;
    let y = Math.sign(sa) * Math.pow(Math.abs(sa), e) * ry(s) * k;
    if (def.groove) y -= def.groove(s, a);
    return [x, yc(s) + y, lerp(def.z0, def.z1, s)];
  };
  return { f, center };
}

const BODY_PARTS = [
  { name: 'head', part: P_HEAD, mat: M_BODY, z0: 0.250, z1: 0.474, n: 2.4,
    rx: [[0, 0.014], [0.06, 0.074], [0.18, 0.108], [0.38, 0.111], [0.6, 0.098], [0.8, 0.078], [0.93, 0.052], [1, 0.012]],
    ry: [[0, 0.012], [0.08, 0.052], [0.25, 0.073], [0.45, 0.075], [0.7, 0.058], [0.9, 0.035], [1, 0.007]],
    y: [[0, 0.205], [0.3, 0.215], [0.6, 0.212], [1, 0.188]],
    groove: (s, a) => 0.006 * Math.exp(-((Math.cos(a) / 0.1) ** 2)) * Math.max(0, Math.sin(a)) * smooth(0.1, 0.4, s) * smooth(0.8, 0.5, s) },
  { name: 'thorax', part: P_THORAX, mat: M_BODY, z0: -0.062, z1: 0.264, n: 2.2,
    rx: [[0, 0.012], [0.07, 0.040], [0.2, 0.054], [0.36, 0.049], [0.48, 0.037], [0.62, 0.054], [0.76, 0.068], [0.9, 0.050], [1, 0.018]],
    ry: [[0, 0.012], [0.07, 0.043], [0.2, 0.056], [0.36, 0.049], [0.48, 0.035], [0.62, 0.056], [0.76, 0.064], [0.9, 0.043], [1, 0.017]],
    y: [[0, 0.176], [0.2, 0.193], [0.5, 0.188], [0.76, 0.202], [1, 0.202]] },
  { name: 'petiole', part: P_WAIST, mat: M_BODY, z0: -0.112, z1: -0.046, n: 2,
    rx: [[0, 0.013], [0.3, 0.029], [0.6, 0.032], [1, 0.013]], ry: [[0, 0.013], [0.35, 0.041], [0.55, 0.046], [1, 0.013]], y: [[0, 0.176], [0.5, 0.190], [1, 0.176]] },
  { name: 'postpetiole', part: P_WAIST, mat: M_BODY, z0: -0.186, z1: -0.100, n: 2,
    rx: [[0, 0.015], [0.3, 0.043], [0.65, 0.047], [1, 0.016]], ry: [[0, 0.015], [0.3, 0.040], [0.65, 0.044], [1, 0.016]], y: [[0, 0.174], [0.5, 0.184], [1, 0.174]] },
  { name: 'gaster', part: P_GASTER, mat: M_GASTER, z0: -0.552, z1: -0.170, n: 2.05, ridges: [0.2, 0.37, 0.55, 0.73],
    rx: [[0, 0.004], [0.07, 0.034], [0.2, 0.073], [0.45, 0.101], [0.66, 0.098], [0.85, 0.068], [0.96, 0.035], [1, 0.015]],
    ry: [[0, 0.004], [0.07, 0.031], [0.2, 0.066], [0.45, 0.090], [0.66, 0.087], [0.85, 0.061], [0.96, 0.032], [1, 0.014]],
    y: [[0, 0.146], [0.3, 0.168], [0.7, 0.180], [1, 0.176]] },
];

function buildAntGeometry(caste, lodIndex) {
  const spec = casteSpec(caste), L = LODS[lodIndex], G = new GeoBuild(), R = rng(1000 + lodIndex * 7 + (spec.soldier ? 3 : 0));
  const hs = spec.headScale;
  const headXf = (p, n) => {
    const nn = [n[0] / hs[0], n[1] / hs[1], n[2] / hs[2]]; const l = Math.hypot(...nn) || 1;
    return [spec.H(p), [nn[0] / l, nn[1] / l, nn[2] / l]];
  };
  const hairSources = [];
  // body segments
  for (const def of BODY_PARTS) {
    const { f, center } = lathePart(def);
    const isHead = def.part === P_HEAD;
    const mat = isHead && spec.soldier ? M_PALE : def.mat;
    const small = def.part === P_WAIST;
    const ns = Math.max(4, Math.round(L.bs * (def.name === 'gaster' ? 1.35 : small ? 0.45 : 1)));
    const na = Math.max(5, Math.round(L.ba * (small ? 0.75 : 1)));
    G.surface(ns, na, f, center, def.part, mat, s => s, R(), isHead ? headXf : null);
    hairSources.push({ f, center, part: def.part, weight: def.name === 'gaster' ? 0.42 : def.name === 'head' ? 0.3 : def.name === 'thorax' ? 0.22 : 0.03, xf: isHead ? headXf : null });
  }
  // eyes: Eciton eyes are tiny single lenses
  if (L.eyes) for (const sx of [1, -1]) {
    const c = spec.H([sx * 0.099, 0.232, 0.382]), k = hs[0] * 0.95;
    G.surface(L.eyes[1], L.eyes[0], (s, a) => {
      const th = s * Math.PI, r = Math.sin(th);
      return [c[0] + sx * Math.cos(th) * 0.013 * k, c[1] + Math.sin(a) * r * 0.017 * k, c[2] + Math.cos(a) * r * 0.021 * k];
    }, () => c, P_HEAD, M_EYE, s => s, 0.5);
  }
  // mandibles
  for (const sx of [1, -1]) {
    const part = sx > 0 ? P_MANDL : P_MANDR;
    let path, radius;
    if (spec.soldier) {
      const b = spec.mandBaseL;
      const pts = [b, [0.215, 0.186, 0.655], [0.158, 0.150, 0.842], [-0.030, 0.082, 0.816]].map(p => [p[0] * sx, p[1], p[2]]);
      path = bez(...pts);
      radius = s => { const r = lerp(0.035, 0.004, Math.pow(s, 0.85)) * capR(s, 0.03); return [r, r * 0.74]; };
    } else {
      const pts = [spec.mandBaseL, [0.083, 0.176, 0.522], [0.052, 0.166, 0.566], [-0.008, 0.164, 0.570]].map(p => [p[0] * sx, p[1], p[2]]);
      path = bez(...pts);
      radius = s => { const k = capR(s, 0.05); return [lerp(0.025, 0.004, s) * k, lerp(0.0135, 0.0025, s) * k]; };
    }
    G.tube(L.mand[0] * (spec.soldier ? 2 : 1), L.mand[1], path, radius, [0, 1, 0], part, spec.soldier ? M_SMAND : M_MAND, s => s, R());
    const teeth = spec.soldier ? (L.teeth ? 1 : 0) : L.teeth;
    for (let i = 0; i < teeth; i++) {
      const t = spec.soldier ? 0.34 : 0.4 + (i / Math.max(1, teeth)) * 0.52;
      const c = path(t), len = spec.soldier ? 0.05 : 0.024 - i * 0.002;
      const tip = [c[0] - sx * len * 0.9, c[1] - 0.004, c[2] - len * 0.35];
      G.tube(3, 4, s => [lerp(c[0], tip[0], s), lerp(c[1], tip[1], s), lerp(c[2], tip[2], s)], s => { const r = lerp(0.0075, 0.0008, s); return [r, r * 0.7]; }, [0, 1, 0], part, M_MAND, () => 0.75, R());
    }
  }
  // antennae: scape, elbow, beaded funiculus
  for (const sx of [1, -1]) {
    const base = [sx * spec.antBaseL[0], spec.antBaseL[1], spec.antBaseL[2]];
    const elb = [sx * spec.antElbowL[0], spec.antElbowL[1], spec.antElbowL[2]];
    const mid = [(base[0] + elb[0]) / 2 + sx * 0.006, (base[1] + elb[1]) / 2 + 0.012, (base[2] + elb[2]) / 2];
    const scape = bez(base, mid, mid, elb);
    const kA = spec.soldier ? 1.12 : 1;
    G.tube(L.ant[0], L.antA, scape, s => { const r = (0.0095 + 0.0055 * s * s) * capR(s, 0.04) * kA; return [r, r]; }, [0, 1, 0], sx > 0 ? P_ANTL0 : P_ANTR0, M_ANT, s => s * 0.4, R());
    const fun = bez(elb, [elb[0] + sx * 0.052, elb[1] + 0.008, elb[2] + 0.105], [elb[0] + sx * 0.088, elb[1] - 0.050, elb[2] + 0.205], [elb[0] + sx * 0.084, elb[1] - 0.135, elb[2] + 0.262]);
    const beads = lodIndex < 2;
    G.tube(L.ant[1], L.antA, fun, s => {
      const bead = beads ? 1 - 0.24 * Math.pow(Math.abs(Math.cos(s * 11 * Math.PI)), 6) : 1;
      const r = (0.0115 - 0.0018 * s) * bead * capR(s, 0.02) * kA;
      return [r, r];
    }, [0, 1, 0], sx > 0 ? P_ANTL1 : P_ANTR1, M_ANT, s => 0.4 + s * 0.6, R());
  }
  // legs, built in joint-relative coordinates
  const legSources = [];
  for (let leg = 0; leg < 6; leg++) {
    const lens = spec.legs[leg].len, rk = spec.legRad;
    const profiles = [
      [[0, 0.030], [0.4, 0.029], [1, 0.0185]],
      [[0, 0.0125], [0.14, 0.0175], [0.62, 0.0255], [0.88, 0.0185], [1, 0.0165]],
      [[0, 0.0140], [0.2, 0.0152], [0.74, 0.0188], [1, 0.0128]],
      [[0, 0.0122], [0.5, 0.0100], [1, 0.0082]],
    ];
    for (let seg = 0; seg < 4; seg++) {
      const len = lens[seg], over = seg === 0 ? 0.012 : 0.007;
      const path = s => [lerp(-over, len + over * 0.6, s), 0, 0];
      const radius = s => {
        let r = spline1(profiles[seg], s) * rk * capR(s, seg === 3 ? 0.012 : 0.05);
        if (seg === 3 && lodIndex < 2) {
          let near = 1;
          for (const b of [0.42, 0.58, 0.71, 0.82]) near = Math.min(near, Math.abs(s - b) / 0.022);
          r *= 0.66 + 0.34 * clamp(near);
          for (const b of [0.40, 0.56, 0.69, 0.80, 0.985]) r *= 1 + 0.16 * Math.exp(-(((s - b) / 0.018) ** 2));
        }
        if (lodIndex === 3) r *= 1.18;
        return [r, r * (seg === 1 ? 0.86 : 1)];
      };
      const baseV = G.pos.length / 3;
      G.tube(L.legS[seg], L.legA, path, radius, [0, 0, 1], P_LEG + leg * 4 + seg, M_LEG, s => (seg + s) / 4, R());
      for (let v = baseV; v < G.pos.length / 3; v++) G.pos[v * 3] /= len;
      legSources.push({ leg, seg, len, radius });
    }
    const Ls = lens[3];
    if (L.claws) {
      for (const cu of [1, -1]) {
        const path = bez([Ls - 0.004, cu * 0.003, 0], [Ls + 0.020, cu * 0.013, 0.010], [Ls + 0.036, cu * 0.022, -0.004], [Ls + 0.027, cu * 0.021, -0.022]);
        const baseV = G.pos.length / 3;
        G.tube(L.claws, L.clawA, path, s => { const r = lerp(0.0062, 0.0007, s) * rk; return [r, r]; }, [0, 1, 0], P_LEG + leg * 4 + 3, M_MAND, () => 0.82, R());
        for (let v = baseV; v < G.pos.length / 3; v++) G.pos[v * 3] /= Ls;
      }
    }
    // tibial spur
    if (lodIndex < 2) {
      const Lt = lens[2], baseV = G.pos.length / 3;
      G.tube(3, 4, s => [Lt - 0.004 + s * 0.045, 0, -0.012 - s * 0.020], s => { const r = lerp(0.0045, 0.0005, s); return [r, r]; }, [0, 1, 0], P_LEG + leg * 4 + 2, M_MAND, () => 0.6, R());
      for (let v = baseV; v < G.pos.length / 3; v++) G.pos[v * 3] /= Lt;
    }
  }
  // fine hairs: thin tapered triangles
  const addHair = (p, n, dir, length, width, part, s) => {
    let side = [dir[1] * n[2] - dir[2] * n[1], dir[2] * n[0] - dir[0] * n[2], dir[0] * n[1] - dir[1] * n[0]];
    const sl = Math.hypot(...side) || 1; side = side.map(v => v / sl * width * 0.5);
    const tip = [p[0] + dir[0] * length, p[1] + dir[1] * length, p[2] + dir[2] * length];
    const rnd = R();
    const a = G.vert([p[0] - side[0], p[1] - side[1], p[2] - side[2]], n, part, M_HAIR, 0, rnd);
    const b = G.vert([p[0] + side[0], p[1] + side[1], p[2] + side[2]], n, part, M_HAIR, 0, rnd);
    const c = G.vert(tip, n, part, M_HAIR, 1, rnd);
    G.tri(a, b, c);
    return [a, b, c];
  };
  const norm3 = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); };
  if (L.hairBody) {
    const wsum = hairSources.reduce((a, h) => a + h.weight, 0);
    for (const hsrc of hairSources) {
      const count = Math.round(L.hairBody * hsrc.weight / wsum);
      for (let i = 0; i < count; i++) {
        const s = R.range(0.06, 0.94), a = R() * TAU;
        let p = hsrc.f(s, a);
        const e = 0.004;
        const d1 = hsrc.f(s + e, a).map((v, k) => v - hsrc.f(s - e, a)[k]);
        const d2 = hsrc.f(s, a + 0.03).map((v, k) => v - hsrc.f(s, a - 0.03)[k]);
        let n = norm3([d1[1] * d2[2] - d1[2] * d2[1], d1[2] * d2[0] - d1[0] * d2[2], d1[0] * d2[1] - d1[1] * d2[0]]);
        const c = hsrc.center(s);
        if (n[0] * (p[0] - c[0]) + n[1] * (p[1] - c[1]) + n[2] * (p[2] - c[2]) < 0) n = n.map(v => -v);
        if (hsrc.xf) [p, n] = hsrc.xf(p, n);
        const dir = norm3([n[0] * 0.8 + R.range(-0.35, 0.35), n[1] * 0.8 + R.range(-0.2, 0.4), n[2] * 0.8 - 0.65 + R.range(-0.2, 0.2)]);
        const len = R.range(0.016, 0.042) * (hsrc.part === P_GASTER ? 1.25 : 1) * (R() < 0.06 ? 1.8 : 1);
        addHair(p, n, dir, len, lodIndex === 0 ? 0.0027 : 0.0055, hsrc.part, s);
      }
    }
  }
  if (L.hairLeg) {
    const per = Math.round(L.hairLeg / 18);
    for (const src of legSources) {
      if (src.seg === 0) continue;
      for (let i = 0; i < per; i++) {
        const s = R.range(0.04, 0.97), a = R() * TAU, r = src.radius(s)[0] * 0.9;
        const n = [0, Math.cos(a), Math.sin(a)];
        const p = [s * src.len, n[1] * r, n[2] * r];
        const dir = norm3([0.75, n[1] * 0.75, n[2] * 0.75]);
        const ids = addHair(p, n, dir, R.range(0.012, 0.032), lodIndex === 0 ? 0.0022 : 0.0045, P_LEG + src.leg * 4 + src.seg, s);
        for (const v of ids) G.pos[v * 3] /= src.len;
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(G.pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(G.nrm, 3));
  geo.setAttribute('aData', new THREE.Float32BufferAttribute(G.data, 4));
  geo.setIndex(G.idx);
  geo.userData.tris = G.idx.length / 3;
  return geo;
}

const ANT_GEO = {
  worker: [0, 1, 2, 3].map(l => buildAntGeometry('worker', l)),
  soldier: [0, 1, 2, 3].map(l => buildAntGeometry('soldier', l)),
};
