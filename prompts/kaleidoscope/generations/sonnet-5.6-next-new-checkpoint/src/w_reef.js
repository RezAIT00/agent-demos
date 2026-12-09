// ---------- place 1: coral reef ----------
const REEF_SKY = /* glsl */`
vec3 reefWater(vec3 d, vec3 cam){
  float up=d.y;
  vec3 c=mix(vec3(0.012,0.17,0.30), vec3(0.002,0.035,0.085), smoothstep(0.0,-0.45,up));
  c=mix(c, vec3(0.09,0.55,0.74), smoothstep(0.0,0.45,up));
  c=mix(c, vec3(0.35,0.9,0.95), smoothstep(0.4,0.95,up));
  if(up>0.07){
    float t=(10.0-cam.y)/up; vec2 p=cam.xz+d.xz*t;
    float k=vnoise2(p*0.55+vec2(uTime*0.45,uTime*0.2))+0.6*vnoise2(p*1.5-vec2(uTime*0.3,uTime*0.55));
    c+=vec3(0.55,1.0,1.05)*smoothstep(0.88,1.28,k)*smoothstep(0.07,0.4,up)*exp(-t*0.045)*1.3;
  }
  float az=atan(d.x,-d.z);
  float r=vnoise2(vec2(az*13.0+uTime*0.12,uTime*0.11))*vnoise2(vec2(az*31.0-uTime*0.2,2.0));
  c+=vec3(0.16,0.55,0.6)*pow(r,1.6)*smoothstep(-0.12,0.35,up)*0.9;
  return c;
}
`;

function coralBranch(gb, p, dir, len, r, depth, col, tip, rnd) {
  const mid = [p[0] + dir[0] * len * 0.5 + (rnd() - 0.5) * len * 0.25, p[1] + dir[1] * len * 0.5 + (rnd() - 0.5) * len * 0.15, p[2] + dir[2] * len * 0.5 + (rnd() - 0.5) * len * 0.25];
  const end = [p[0] + dir[0] * len, p[1] + dir[1] * len, p[2] + dir[2] * len];
  const c = depth === 0 ? cmix(col, tip, 0.65) : col;
  gb.tube([p, mid, end], (t) => r * (1 - 0.28 * t), 7, (t) => ({ color: depth === 0 ? cmix(col, tip, t) : c, rough: 0.7, tex: 13, trans: 0.2, ao: depth === 0 ? 1 : 0.75 }), { cap: depth === 0 });
  if (depth === 0) { gb.sphere(end, r * 0.78, { color: tip, rough: 0.6, trans: 0.4, emit: 0.06 }, 7, 5); return; }
  const n = depth > 1 ? 3 : 2;
  for (let i = 0; i < n; i++) {
    const d = new THREE.Vector3(dir[0] + (rnd() - 0.5) * 1.5, dir[1] + (rnd() - 0.35) * 0.8, dir[2] + (rnd() - 0.5) * 1.5).normalize();
    coralBranch(gb, i === 0 ? end : mid, [d.x, Math.abs(d.y), d.z], len * (0.62 + rnd() * 0.22), r * 0.72, depth - 1, col, tip, rnd);
  }
}

function tableCoral(gb, p, R, col, rnd) {
  gb.tube([p, [p[0] + 0.1, p[1] + R * 0.45, p[2]]], R * 0.14, 9, { color: cmul(col, 0.5), rough: 0.8, tex: 13 });
  const off = rnd() * 9;
  gb.surface((u, v) => {
    const a = u * TAU, rr = R * v * (1 + 0.18 * noise2(Math.cos(a) * 2 + off, Math.sin(a) * 2));
    return [p[0] + 0.1 + Math.cos(a) * rr, p[1] + R * 0.45 + 0.14 * v * v * R * 0.5 + noise2(Math.cos(a) * rr * 4, Math.sin(a) * rr * 4) * 0.07, p[2] + Math.sin(a) * rr];
  }, 48, 14, (u, v) => ({ color: cmix(col, [0.85, 0.8, 0.65], v > 0.9 ? 0.3 : 0), rough: 0.75, tex: 13, trans: 0.3 }), { flip: true });
  for (let i = 0; i < 420; i++) {
    const a = rnd() * TAU, rr = Math.sqrt(rnd()) * R * 0.95;
    const x = p[0] + 0.1 + Math.cos(a) * rr, z = p[2] + Math.sin(a) * rr, y = p[1] + R * 0.45 + 0.07 * (rr / R) ** 2 * R + 0.01;
    gb.tube([[x, y, z], [x + Math.cos(a) * 0.04, y + 0.07 + rnd() * 0.06, z + Math.sin(a) * 0.04]], (t) => 0.022 * (1 - 0.5 * t), 5, { color: cjit(cmix(col, [0.9, 0.85, 0.7], 0.35), rnd, 0.15), rough: 0.7, trans: 0.4 }, { cap: false });
  }
}

function brainCoral(gb, c, r, col, rnd) {
  const off = rnd() * 31;
  const f = (x, y, z) => Math.abs(noise3(x * 4.2 + off, y * 4.2, z * 4.2) + 0.3 * noise3(x * 9, y * 9 + off, z * 9));
  gb.surface((u, v) => {
    const th = u * TAU, ph = (v - 0.42) * PI * 0.92;
    const x = Math.cos(ph) * Math.cos(th), y = Math.sin(ph), z = -Math.cos(ph) * Math.sin(th);
    const k = 1 + smooth(0.0, 0.18, f(x, y, z)) * 0.09;
    return [c[0] + x * r * k * 1.15, c[1] + y * r * k * 0.82, c[2] + z * r * k];
  }, 120, 70, (u, v, p) => {
    const x = (p[0] - c[0]) / (r * 1.15), y = (p[1] - c[1]) / (r * 0.82), z = (p[2] - c[2]) / r, l = Math.hypot(x, y, z);
    const g = smooth(0.0, 0.2, f(x / l, y / l, z / l));
    return { color: cmix(cmul(col, 0.28), col, g), rough: 0.7, trans: 0.2, ao: 0.55 + 0.45 * g };
  });
}

function seaFan(gb, p, h, yaw, col, rnd) {
  gb.push(M4(p, [0, yaw, (rnd() - 0.5) * 0.2]));
  const grow = (x, y, ang, len, r, depth) => {
    const x1 = x + Math.sin(ang) * len, y1 = y + Math.cos(ang) * len;
    gb.tube([[x, y, 0], [(x + x1) / 2 + (rnd() - 0.5) * len * 0.2, (y + y1) / 2, (rnd() - 0.5) * 0.03], [x1, y1, (rnd() - 0.5) * 0.04]], r, 4,
      { color: depth < 2 ? cmix(col, [1, 0.9, 0.8], 0.2) : col, rough: 0.7, trans: 0.4, wind: 0.05 * (y1 / h) }, { cap: false });
    if (depth <= 0) return;
    const n = depth > 3 ? 3 : 2;
    for (let i = 0; i < n; i++) grow(x1, y1, ang * 0.75 + (i - (n - 1) / 2) * 0.62 + (rnd() - 0.5) * 0.3, len * (0.7 + rnd() * 0.14), r * 0.72, depth - 1);
  };
  grow(0, 0, 0, h * 0.28, h * 0.028, 6);
  gb.pop();
}

function sponge(gb, p, col, rnd) {
  const n = 3 + Math.floor(rnd() * 4);
  for (let i = 0; i < n; i++) {
    const h = 0.5 + rnd() * 1.1, r = 0.11 + rnd() * 0.12;
    gb.push(M4([p[0] + (rnd() - 0.5) * 0.7, p[1], p[2] + (rnd() - 0.5) * 0.7], [(rnd() - 0.5) * 0.5, 0, (rnd() - 0.5) * 0.5]));
    gb.lathe([[0, 0], [r * 0.7, 0], [r, h * 0.4], [r * 0.85, h * 0.75], [r * 1.15, h], [r * 0.9, h * 1.02], [r * 0.7, h * 0.9], [0, h * 0.5]], 18,
      (u, k) => ({ color: k >= 5 ? cmul(col, 0.35) : cjit(col, rnd, 0.06), rough: 0.75, tex: 5, trans: 0.25 }));
    gb.pop();
  }
}

function anemone(gb, c, r, col, tip, rnd) {
  gb.ellipsoid([c[0], c[1], c[2]], [r * 0.75, r * 0.38, r * 0.75], { color: cmul(col, 0.45), rough: 0.6, tex: 13 }, 18, 10);
  for (let i = 0; i < 230; i++) {
    const a = rnd() * TAU, e = Math.sqrt(rnd());
    const b = [c[0] + Math.cos(a) * e * r * 0.66, c[1] + r * 0.3 * Math.sqrt(1 - e * e * 0.8), c[2] + Math.sin(a) * e * r * 0.66];
    const len = r * (0.45 + rnd() * 0.45), out = 0.25 + e * 0.75;
    const m = [b[0] + Math.cos(a) * out * len * 0.45, b[1] + len * 0.6, b[2] + Math.sin(a) * out * len * 0.45];
    const t = [m[0] + Math.cos(a) * out * len * 0.35 + (rnd() - 0.5) * len * 0.4, m[1] + len * 0.28, m[2] + Math.sin(a) * out * len * 0.35 + (rnd() - 0.5) * len * 0.4];
    const w = 0.07 * r;
    gb.tube([b, m, t], (s) => r * 0.045 * (1 - s * 0.4), 5, (s) => ({ color: cmix(col, tip, s * s), rough: 0.5, trans: 0.7, wind: w * s * s * 1.6, emit: s > 0.9 ? 0.12 : 0 }), { cap: false });
    gb.sphere(t, r * 0.036, { color: tip, rough: 0.5, trans: 0.6, wind: w * 1.6, emit: 0.15 }, 5, 4);
  }
}

// fish facing +z, about 1 unit long
function fishGeo(body, stripe, fin, stripes = 2) {
  const gb = new GB();
  gb.surface((u, v) => {
    const z = (v - 0.5) * 0.86, a = u * TAU;
    const prof = Math.pow(Math.max(0, Math.sin(PI * clamp(v * 0.92 + 0.04))), 0.75) * (0.55 + 0.45 * v) + 0.03;
    return [Math.cos(a) * prof * 0.1, Math.sin(a) * prof * 0.24, z];
  }, 16, 18, (u, v) => {
    const band = stripes > 0 && Math.abs(Math.sin(v * PI * (stripes + 0.6))) > 0.93;
    const belly = Math.sin(u * TAU) < -0.5;
    return { color: band ? stripe : belly ? cmix(body, [1, 1, 1], 0.35) : body, rough: 0.28, metal: 0.15, trans: 0.2 };
  });
  const f = { color: fin, rough: 0.35, trans: 0.7 };
  gb.poly([[0, 0, -0.4], [0, 0.22, -0.62], [0, 0.04, -0.54]], f, [1, 0, 0]);
  gb.poly([[0, 0, -0.4], [0, -0.04, -0.54], [0, -0.22, -0.62]], f, [1, 0, 0]);
  gb.poly([[0, 0.2, 0.12], [0, 0.36, -0.12], [0, 0.2, -0.22]], f, [1, 0, 0]);
  gb.poly([[0, -0.19, 0.0], [0, -0.31, -0.18], [0, -0.16, -0.2]], f, [1, 0, 0]);
  for (const s of [1, -1]) {
    gb.poly([[s * 0.09, -0.04, 0.14], [s * 0.2, -0.12, -0.02], [s * 0.09, -0.08, 0.03]], f, [s, 0, 0]);
    gb.sphere([s * 0.058, 0.06, 0.3], 0.036, { color: [0.9, 0.9, 0.85], rough: 0.2 }, 8, 6);
    gb.sphere([s * 0.083, 0.062, 0.308], 0.021, { color: [0.01, 0.01, 0.015], rough: 0.05 }, 8, 6);
  }
  return gb.build();
}

function turtleParts() {
  const rnd = rng(222);
  const shellC = lin(0x5a6b2a), seam = lin(0xd9c27a), skin = lin(0x6f8a55), spot = lin(0xe2d6a8);
  const shell = new GB();
  const scute = (x, z) => { // hexagonal-ish scutes
    const px = x * 2.6, pz = z * 2.2;
    let best = 9, second = 9;
    for (let i = -2; i <= 2; i++) for (let k = -3; k <= 3; k++) {
      const cx = i * 1.0, cz = k * 0.95 + (i & 1) * 0.48;
      const d = Math.hypot(px - cx, pz - cz);
      if (d < best) { second = best; best = d; } else if (d < second) second = d;
    }
    return [second - best, best];
  };
  shell.surface((u, v) => {
    const a = u * TAU, r = v;
    const x = Math.cos(a) * r * 0.82, z = Math.sin(a) * r * (1.0 - 0.12 * Math.max(0, -Math.sin(a)));
    return [x, 0.4 * Math.sqrt(Math.max(0, 1 - r * r * 0.96)) + (1 - smooth(0, 0.07, scute(x, z)[0])) * -0.012, z];
  }, 64, 28, (u, v, p) => {
    const [edge, d] = scute(p[0], p[2]);
    const c = cmix(seam, cmix(shellC, lin(0x8a5a22), clamp(d * 1.4 - 0.2) * (0.5 + noise2(p[0] * 9, p[2] * 9))), smooth(0.02, 0.1, edge));
    return { color: c, rough: 0.32, trans: 0.1 };
  }, { flip: true });
  shell.surface((u, v) => { const a = u * TAU; return [Math.cos(a) * v * 0.8, -0.13 * Math.sqrt(Math.max(0, 1 - v * v)), Math.sin(a) * v * 0.95]; }, 32, 8, { color: spot, rough: 0.5 });
  shell.ellipsoid([0, 0.02, 1.2], [0.2, 0.17, 0.27], (u, v) => ({ color: noise2(u * 40, v * 30) > 0.15 ? spot : skin, rough: 0.45 }), 24, 16);
  shell.tube([[0, 0, 0.82], [0, 0.0, 1.06]], 0.13, 10, { color: skin, rough: 0.6, tex: 5 });
  for (const s of [1, -1]) shell.sphere([s * 0.14, 0.08, 1.3], 0.042, { color: [0.01, 0.01, 0.01], rough: 0.05 }, 10, 8);
  const flipper = (s, len, wid) => {
    const g = new GB();
    g.surface((u, v) => {
      const x = s * v * len, w = wid * Math.sin(PI * clamp(v * 0.85 + 0.1)) * (1 - v * 0.35);
      return [x, -0.02 * v, -v * v * len * 0.55 + (u - 0.5) * w];
    }, 10, 16, (u, v) => ({ color: noise2(u * 14, v * 22) > 0.12 ? spot : skin, rough: 0.45, trans: 0.2 }));
    return g;
  };
  return { shell, front: [flipper(1, 1.25, 0.5), flipper(-1, 1.25, 0.5)], back: [flipper(1, 0.55, 0.34), flipper(-1, 0.55, 0.34)] };
}

function buildReef() {
  const w = new World({
    name: 'reef', sunDir: [0.25, 0.9, 0.36], sunColor: [3.5, 4.6, 4.7], zen: [0.1, 0.55, 0.7], hor: [0.02, 0.2, 0.33], skyGnd: [0.02, 0.09, 0.1],
    skyAmb: [0.16, 0.52, 0.78], gndAmb: [0.14, 0.2, 0.17], fogColor: [0.011, 0.15, 0.27], fogSun: [0, 0.02, 0.02], fog: [0.036, 0.0, 6, 0.97], caustic: 1, wind: [1.0, 0.5, 1.0, 1.4],
    skyExtra: REEF_SKY, skyMain: 'c=reefWater(d,uCamPos);',
  });
  const rnd = rng(2001);
  const floorH = (x, z) => 0.9 * fbm2(x * 0.09, z * 0.09, 4) + 2.4 * smooth(-4, -26, z) + 1.6 * smooth(6, 20, Math.abs(x)) * (0.6 + noise2(x * 0.2, z * 0.2)) - 0.2;
  w.add(terrain(-45, 45, -60, 18, 300, 260, floorH, (x, z, y) => {
    const rocky = smooth(0.05, 0.3, fbm2(x * 0.17 + 4, z * 0.17));
    return { color: cmix(lin(0xcdb98c), lin(0x6e5c5c), rocky), rough: 0.9, tex: rocky > 0.5 ? 5 : 3 };
  }), { shadow: false });

  const rocks = new GB(), corals = new GB();
  const palettes = [[0xff5a1f, 0xffd08a], [0xff2e7e, 0xffc0dc], [0x8e3cf0, 0xc9a8ff], [0xffc21a, 0xfff0a8], [0x00b89a, 0xaaffe6], [0xe8263c, 0xff9a8a], [0x2f7cf0, 0xa8d8ff]].map(([a, b]) => [lin(a), lin(b)]);
  const spots = [
    [-5.2, 2.5], [-2.6, -0.8], [0.4, -4.5], [3.9, -1.2], [5.6, 2.6], [-7.4, -4.5], [7.9, -4.8], [-0.9, -8.6], [4.4, -9], [-5.6, -10.5],
    [9.6, 0.4], [-10, 0.2], [1.8, 3.6], [-2.4, 5.2], [6.8, -12], [-9, -14], [0.5, -15], [11, -9], [-13, -7], [13.5, -3], [-12.5, 5], [12, 6],
  ];
  spots.forEach(([x, z], i) => {
    const y = floorH(x, z);
    const base = lin(rnd.pick([0x8a6a62, 0x9c7a50, 0x77707a]));
    const crustC = [lin(0xc2447a), lin(0xd8802a), lin(0x6a9a48), lin(0x9a5ac8)];
    const off = rnd() * 40;
    rocks.ellipsoid([x, y - 0.1, z], [1.1 + rnd(), 0.6 + rnd() * 0.5, 1.0 + rnd()], (u, v, p) => {
      const n = noise3(p[0] * 2.1 + off, p[1] * 2.1, p[2] * 2.1), m = noise3(p[0] * 1.3, p[1] * 1.3 + off, p[2] * 1.3);
      return { color: m > 0.12 ? crustC[Math.floor(fract(n * 3 + off) * 4)] : cmul(base, 0.8 + n * 0.8), rough: 0.9, tex: 5 };
    }, 48, 34, (a, b, c) => 1 + fbm3(a * 1.6 + off, b * 1.6, c * 1.6, 4) * 0.7 - Math.max(0, fbm3(a * 4 + off, b * 4, c * 4, 3)) * 0.4);
    const [col, tip] = palettes[(i * 3 + 1) % palettes.length];
    const kind = [0, 2, 1, 0, 3, 4, 0, 2, 1, 0, 3, 2, 4, 1, 0, 2, 0, 1, 3, 0, 4, 2][i];
    if (kind === 0) for (let k = 0; k < 5; k++) coralBranch(corals, [x + (rnd() - 0.5) * 0.8, y + 0.35, z + (rnd() - 0.5) * 0.8], [(rnd() - 0.5) * 0.9, 1, (rnd() - 0.5) * 0.9], 0.62 + rnd() * 0.3, 0.13, 3, col, tip, rnd);
    else if (kind === 1) { tableCoral(corals, [x, y + 0.4, z], 1.5 + rnd() * 0.5, col, rnd); tableCoral(corals, [x + 0.9, y + 0.1, z + 0.8], 0.8, col, rnd); }
    else if (kind === 2) { brainCoral(corals, [x, y + 0.7, z], 0.95 + rnd() * 0.35, col, rnd); sponge(corals, [x + 1.3, y + 0.1, z + 0.5], palettes[(i + 2) % 7][0], rnd); }
    else if (kind === 3) { for (let k = 0; k < 3; k++) seaFan(corals, [x + (k - 1) * 0.9, y + 0.2, z - 0.4 + rnd() * 0.5], 2.2 + rnd() * 1.2, (rnd() - 0.5) * 0.9, palettes[(i + k) % 7][0], rnd); sponge(corals, [x, y + 0.2, z + 0.9], col, rnd); }
    else { sponge(corals, [x, y + 0.3, z], col, rnd); sponge(corals, [x + 0.8, y + 0.2, z - 0.5], tip, rnd); for (let k = 0; k < 3; k++) coralBranch(corals, [x - 0.9, y + 0.3, z], [(rnd() - 0.5), 1, (rnd() - 0.5)], 0.45, 0.1, 3, palettes[(i + 3) % 7][0], tip, rnd); }
  });
  // anemones in front with their clownfish
  anemone(corals, [-0.6, floorH(-0.6, 2.2) + 0.25, 2.2], 1.35, lin(0xd0407a), lin(0xffe2a0), rnd);
  anemone(corals, [3.0, floorH(3, 3.4) + 0.15, 3.4], 0.8, lin(0x3aa86a), lin(0xd8ffb0), rnd);
  anemone(corals, [-6.8, floorH(-6.8, 3.6) + 0.15, 3.6], 0.85, lin(0x8a50d8), lin(0xf0c8ff), rnd);
  // starfish
  for (const [x, z, c] of [[1.4, 5.6, 0xff4a14], [-3.8, 4.4, 0xd81e5a], [5.0, 5.0, 0xffb000]]) {
    const y = floorH(x, z) + 0.07, a0 = rnd() * TAU;
    for (let k = 0; k < 5; k++) {
      const a = a0 + (k / 5) * TAU;
      corals.tube([[x, y, z], [x + Math.cos(a) * 0.3, y + 0.02, z + Math.sin(a) * 0.3], [x + Math.cos(a + 0.15) * 0.62, y - 0.03, z + Math.sin(a + 0.15) * 0.62]], (t) => 0.13 * (1 - t * 0.82), 8, { color: lin(c), rough: 0.7, tex: 13 }, { flat: 0.55 });
    }
  }
  // many small corals and pebbles to fill the floor
  for (let i = 0; i < 420; i++) {
    const c0 = rnd.pick(spots), near = i < 300;
    const x = near ? c0[0] + rnd.gauss() * 1.4 : rnd.range(-15, 15), z = near ? c0[1] + rnd.gauss() * 1.2 : rnd.range(-20, 8), y = floorH(x, z) + (near ? 0.12 : 0);
    const [col, tip] = rnd.pick(palettes);
    if (rnd() < 0.55) for (let k = 0; k < 3; k++) coralBranch(corals, [x, y, z], [(rnd() - 0.5) * 1.3, 1, (rnd() - 0.5) * 1.3], 0.22 + rnd() * 0.2, 0.055, 2, col, tip, rnd);
    else rockGeo(corals, [x, y + 0.05, z], [0.2 + rnd() * 0.25, 0.14 + rnd() * 0.12, 0.2 + rnd() * 0.2], rnd, { color: cmix(col, [0.2, 0.18, 0.2], 0.5), rough: 0.8, tex: 5 }, 10);
  }
  w.add(rocks.build());
  w.add(corals.build());
  // sea grass
  const tuft = grassTuftGeo(11, 1.1, 0.05, lin(0x3fa050), rng(23), 0.3);
  w.instances(tuft, scatter(420, rnd, (r) => {
    const x = r.range(-16, 16), z = r.range(-22, 9);
    if (noise2(x * 0.22, z * 0.22 + 9) < 0.08) return null;
    return { p: [x, floorH(x, z) - 0.05, z], q: r() * TAU, s: r.range(0.35, 1.1), c: cjit([1, 1, 1], r, 0.25) };
  }), { shadow: false });

  // ----- fish schools
  const wiggle = /* glsl */`
  void vertFn(inout vec3 p, inout vec3 n, float phase){
    float z=position.z; float k=smoothstep(0.25,-0.6,z);
    float off=sin(uTime*11.0+phase*6.2831+z*7.0)*k*0.085;
    p+=qrot(iRot, vec3(off*iScl.x*iPos.w,0.0,0.0));
  }`;
  const fishMat = w.material({ inst: true, vertFn: wiggle, key: 'fish' });
  const school = (geo, n, centre, R, spread, size, speed, seed) => {
    const r = rng(seed);
    const list = [];
    for (let i = 0; i < n; i++) {
      const a = r() * TAU * 0.62, rr = R + r.gauss() * spread * 0.5;
      const dirYaw = speed > 0 ? -a : PI - a;
      list.push({ p: [Math.cos(a) * rr, r.gauss() * spread * 0.4, Math.sin(a) * rr], q: dirYaw, s: size * r.range(0.75, 1.2), ph: r() });
    }
    const m = w.instances(geo, list, { material: fishMat, cull: false });
    m.position.set(...centre);
    w.animators.push((t) => { m.rotation.y = -speed * t + seed; m.position.y = centre[1] + Math.sin(t * 0.5 + seed) * 0.25; });
    return m;
  };
  school(fishGeo(lin(0xffd400), lin(0x1a1a22), lin(0xffe45a), 1), 55, [-2.5, 5.0, -4], 3.4, 1.1, 0.55, 0.32, 11);
  school(fishGeo(lin(0x1f6dff), lin(0xffe000), lin(0xffd000), 0), 38, [4.5, 3.8, -5], 2.8, 0.9, 0.62, -0.38, 12);
  school(fishGeo(lin(0x9fe8e0), lin(0x207080), lin(0xbff8ee), 0), 120, [0, 6.4, -12], 6.5, 1.8, 0.4, 0.22, 13);
  school(fishGeo(lin(0xff7a10), lin(0xffffff), lin(0xff8a20), 2), 4, [-0.6, floorH(-0.6, 2.2) + 1.65, 2.2], 0.85, 0.3, 0.55, 0.75, 14);
  school(fishGeo(lin(0xff8a1a), lin(0x6a1a00), lin(0xffb040), 0), 70, [2.5, 4.2, 1.0], 3.0, 1.0, 0.3, 0.27, 16);
  school(fishGeo(lin(0xf23a8a), lin(0x6a20a0), lin(0xff80c0), 1), 18, [-7, 3.4, -2], 1.8, 0.6, 0.45, -0.5, 15);

  // ----- turtle
  const tp = turtleParts();
  const turtle = new THREE.Group(); w.scene.add(turtle);
  w.add(tp.shell.build(), { parent: turtle, cull: false });
  const fl = tp.front.map((g, i) => { const m = w.add(g.build(), { parent: turtle, cull: false }); m.position.set(i ? -0.5 : 0.5, -0.04, 0.55); return m; });
  const bl = tp.back.map((g, i) => { const m = w.add(g.build(), { parent: turtle, cull: false }); m.position.set(i ? -0.45 : 0.45, -0.06, -0.72); return m; });
  turtle.scale.setScalar(1.45);
  w.animators.push((t) => {
    const s = ((t * 0.085 + 0.46) % 1.6);
    turtle.position.set(7.5 - s * 11.5, 5.0 + Math.sin(t * 0.8) * 0.25 - s * 0.35, 0.2 - s * 0.9);
    turtle.rotation.set(0.1 + Math.sin(t * 1.9) * 0.05, -PI * 0.5 + 0.55, -0.12);
    const f = Math.sin(t * 1.9);
    fl[0].rotation.set(0, 0.1 + 0.25 * Math.cos(t * 1.9), f * 0.55); fl[1].rotation.set(0, -0.1 - 0.25 * Math.cos(t * 1.9), -f * 0.55);
    bl[0].rotation.set(0, 0, -f * 0.2); bl[1].rotation.set(0, 0, f * 0.2);
  });

  // ----- bubbles and drifting motes
  w.particles(160, {
    seed: 31, attr: (i, r) => { const c = r.pick([[-5.2, 2.5], [4.4, -9], [9.6, 0.4], [0.4, -4.5]]); return [c[0], 1.4, c[1], 0]; },
    motion: `float k=fract(s.x+t*(0.09+0.05*s.y)); pos=a.xyz+vec3(sin(t*2.0+s.z*20.0)*0.18+ (s.z-0.5)*0.4, k*9.0, (s.w-0.5)*0.4); size=0.025+0.05*s.w*s.w; alpha=smoothstep(0.0,0.05,k)*(1.0-smoothstep(0.8,1.0,k));`,
    frag: `al*=smoothstep(1.0,0.8,r)*(0.12+0.88*smoothstep(0.45,0.95,r))+smoothstep(0.35,0.0,length(vQ-vec2(-0.3,0.35))); col=vec3(1.5,2.2,2.3);`,
  });
  w.particles(700, {
    seed: 32,
    motion: `pos=vec3((s.x-0.5)*30.0+sin(t*0.3+s.w*9.0)*0.4, s.y*9.0+sin(t*0.23+s.x*17.0)*0.3, 10.0-s.z*28.0); size=0.012+0.018*s.w; alpha=0.45;`,
    frag: `al*=smoothstep(1.0,0.2,r); col=vec3(0.45,0.85,0.9);`,
  });
  // sun shafts
  w.particles(26, {
    seed: 33, additive: true, order: 6,
    motion: `pos=vec3((s.x-0.5)*30.0+sin(t*0.25+s.y*30.0)*1.2, 6.5, -2.0-s.z*16.0); size=0.25+0.7*s.w; stretch=22.0/(1.0+s.w*2.0); axis=vec3(0.3,1.0,0.0); alpha=0.045*(0.55+0.45*sin(t*0.9+s.x*40.0));`,
    frag: `al*=smoothstep(1.0,0.0,abs(vQ.x))*smoothstep(1.0,0.1,abs(vQ.y)); col=vec3(0.45,0.95,1.0);`,
  });

  w.setShadow([0, 2, -3], 17, 2048, { soft: 2.2, bias: 0.06 });
  const cam = new THREE.PerspectiveCamera(48, 1, 0.3, 3000);
  return {
    world: w, aspect: 1, map: [0.5, 0.5, 0, 0], cam,
    camera(t, px, py) {
      cam.position.set(px * 3.5, 5.4 + py * 2.2, 14.2);
      cam.lookAt(0, 3.0, -2);
      return cam;
    },
  };
}
