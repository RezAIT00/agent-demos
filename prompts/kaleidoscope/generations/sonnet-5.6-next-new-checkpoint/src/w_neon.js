// ---------- place 3: neon street in the rain at blue hour ----------
const NEON = [0xff2a90, 0x18e0ff, 0xffc21a, 0xff3a28, 0x46ff8a, 0x9a4cff, 0xff7a10].map(lin);

// pictorial neon shapes only (no writing): each returns a list of polylines in a unit square
function neonShape(kind) {
  const ring = (cx, cy, r, a0 = 0, a1 = TAU, n = 36, sq = 1) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / n; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r * sq]; });
  switch (kind) {
    case 0: return [Array.from({ length: 49 }, (_, i) => { const t = (i / 48) * TAU; return [(16 * Math.sin(t) ** 3) / 36, (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 36]; })];
    case 1: return [Array.from({ length: 11 }, (_, i) => { const a = (i / 10) * TAU + PI / 2, r = i % 2 ? 0.2 : 0.48; return [Math.cos(a) * r, Math.sin(a) * r]; })];
    case 2: { // fish: closed pointed body, tail, eye
      const body = Array.from({ length: 41 }, (_, i) => { const up = i <= 20, k = up ? i / 20 : (40 - i) / 20; return [-0.42 + k * 0.64, (up ? 1 : -1) * 0.23 * Math.sin(k * PI)]; });
      return [body, [[0.22, 0], [0.48, 0.2], [0.48, -0.2], [0.22, 0]], ring(-0.22, 0.05, 0.035)];
    }
    case 3: return [ring(0, 0, 0.13), ...Array.from({ length: 6 }, (_, k) => ring(Math.cos((k / 6) * TAU) * 0.3, Math.sin((k / 6) * TAU) * 0.3, 0.15))];
    case 4: return [ring(0, 0.1, 0.25, 0, PI), [[-0.25, 0.1], [0.25, 0.1]], [[-0.2, 0.1], [0, -0.46], [0.2, 0.1]], ring(0, 0.42, 0.06)]; // ice cream cone
    case 5: { // cherries: two fruit, their stems and a leaf
      const leaf = Array.from({ length: 25 }, (_, i) => { const up = i <= 12, k = up ? i / 12 : (24 - i) / 12; return [0.06 + k * 0.36, 0.4 - k * 0.04 + (up ? 1 : -1) * 0.09 * Math.sin(k * PI)]; });
      return [ring(-0.2, -0.22, 0.17), ring(0.22, -0.27, 0.16), [[-0.2, -0.05], [-0.13, 0.18], [0.06, 0.4]], [[0.22, -0.11], [0.18, 0.15], [0.06, 0.4]], leaf];
    }
    case 6: return [ring(0, 0, 0.2), ...Array.from({ length: 8 }, (_, k) => { const a = (k / 8) * TAU; return [[Math.cos(a) * 0.29, Math.sin(a) * 0.29], [Math.cos(a) * 0.47, Math.sin(a) * 0.47]]; })]; // sun
    case 7: return [ring(0, 0, 0.45), ring(0, 0, 0.28), ring(0, 0, 0.11)];
    default: { // cat face: ears and chin in one line, eyes, nose
      const chin = Array.from({ length: 25 }, (_, i) => { const a = 0.22 - (i / 24) * (PI + 0.44); return [Math.cos(a) * 0.39, 0.02 + Math.sin(a) * 0.37]; });
      return [[[-0.34, 0.45], [-0.13, 0.28], [0, 0.31], [0.13, 0.28], [0.34, 0.45], ...chin, [-0.34, 0.45]], ring(-0.14, 0.05, 0.055), ring(0.14, 0.05, 0.055), [[-0.05, -0.09], [0.05, -0.09], [0, -0.15], [-0.05, -0.09]]];
    }
  }
}
function neonSign(gb, kind, p, size, col, yaw, board = true, col2 = null) {
  gb.push(M4(p, [0, yaw, 0]));
  if (board) {
    gb.box([0, 0, -0.08], [size * 1.16, size * 1.16, 0.08], { color: lin(0x0d0b14), rough: 0.35 });
    gb.box([0, size * 0.6, -0.05], [size * 1.2, 0.05, 0.12], { color: lin(0x2a2630), rough: 0.4, metal: 0.8 });
  }
  neonShape(kind).forEach((line, i) => {
    const c = col2 && i > 0 ? col2 : col;
    gb.tube(line.map(([x, y]) => [x * size, y * size, 0.02]), 0.024 + size * 0.011, 6, { color: cmix(c, [1, 1, 1], 0.12), emit: 3.6, rough: 0.2 });
  });
  gb.pop();
}

const FACADE_FRAG = /* glsl */`
void fragFn(inout vec3 alb, inout vec3 N, inout float rough, inout float metal, inout float trans, inout float emit, inout vec3 emitC, inout float ao){
  if(vE.z<0.5) return;
  vec2 q = abs(N.x)>abs(N.z) ? vec2(vW.z, vW.y) : vec2(vW.x, vW.y);
  vec2 cell=vec2(1.25,1.7);
  vec2 id=floor(q/cell); vec2 f=fract(q/cell);
  if(vW.y<3.1) return;
  float h=hash12(id+floor(vE.z*7.0)*13.0);
  float win=step(0.2,f.x)*step(f.x,0.82)*step(0.24,f.y)*step(f.y,0.8);
  float frame=win*(1.0-step(0.24,f.x)*step(f.x,0.78)*step(0.28,f.y)*step(f.y,0.76));
  float mull=win*(step(abs(f.x-0.51),0.018)+step(abs(f.y-0.52),0.012));
  if(win>0.5){
    alb=vec3(0.015,0.02,0.035); rough=0.08;
    if(h>0.52){
      vec3 c = h>0.9 ? vec3(0.45,0.75,1.0) : (h>0.8 ? vec3(1.0,0.45,0.55) : vec3(1.0,0.66,0.3));
      float curtain=0.45+0.55*smoothstep(0.1,0.7,vnoise2(q*vec2(3.0,1.1)+h*40.0));
      emitC += c*curtain*(0.35+1.0*fract(h*17.0))*(0.6+0.4*smoothstep(0.76,0.3,f.y));
    }
    if(frame+mull>0.5){ alb=vec3(0.08,0.07,0.08); emitC*=0.1; rough=0.6; }
  } else {
    float sill=step(0.18,f.x)*step(f.x,0.84)*step(0.18,f.y)*step(f.y,0.24);
    alb*=1.0+sill*1.6;
    alb*=0.85+0.3*vnoise2(q*vec2(2.0,6.0));
  }
}
`;

function umbrellaGeo(col, stripe) {
  const gb = new GB();
  gb.surface((u, v) => {
    const a = u * TAU, seg = Math.abs(Math.sin(a * 4));
    const r = Math.sin(v * PI * 0.47) * 0.68 * (1 - 0.06 * seg * v);
    return [Math.cos(a) * r, 2.22 - (1 - Math.cos(v * PI * 0.47)) * 0.42 + 0.04 * seg * v * v, Math.sin(a) * r];
  }, 32, 8, (u, v) => ({ color: stripe && Math.floor(u * 8) % 2 ? stripe : col, rough: 0.25, trans: 0.75, emit: 0.05 }), { flip: true });
  gb.tube([[0, 1.25, 0], [0, 2.25, 0]], 0.014, 5, { color: lin(0x777788), metal: 0.9, rough: 0.3 });
  return gb;
}

function tramGeo() {
  const gb = new GB();
  const cream = lin(0xf0d9a8), red = lin(0xb0202c), dark = lin(0x16141c);
  const body = (y0, y1, col, w, inset = 0) => gb.surface((u, v) => {
    const a = u * TAU, ca = Math.cos(a), sa = Math.sin(a);
    const sx = Math.sign(ca) * Math.pow(Math.abs(ca), 0.22) * (w - inset), sz = Math.sign(sa) * Math.pow(Math.abs(sa), 0.28) * (4.0 - inset);
    return [sx, y0 + (y1 - y0) * v, sz];
  }, 64, 2, { color: col, rough: 0.22, tex: 0 });
  body(0.45, 1.5, red, 1.12);
  body(1.5, 1.62, cream, 1.15);
  body(2.55, 2.95, cream, 1.12);
  gb.surface((u, v) => {
    const a = u * TAU, k = Math.cos(v * PI * 0.5), ca = Math.cos(a), sa = Math.sin(a);
    return [Math.sign(ca) * Math.pow(Math.abs(ca), 0.35) * 1.1 * k, 2.95 + Math.sin(v * PI * 0.5) * 0.3, Math.sign(sa) * Math.pow(Math.abs(sa), 0.35) * 3.95 * (0.9 + 0.1 * k)];
  }, 48, 6, { color: red, rough: 0.3 }, { flip: true });
  // lit interior: seat rail and a row of small ceiling lamps
  body(1.62, 2.55, [1.0, 0.62, 0.26], 1.08, 0.09);
  for (const sx of [1, -1]) {
    for (let i = -4; i <= 4; i++) {
      gb.box([sx * 1.1, 2.08, i * 0.86], [0.07, 0.95, 0.1], { color: cream, rough: 0.3 });
      if (i < 4) gb.sphere([sx * 1.04, 2.43, i * 0.86 + 0.43], 0.055, { color: [1.0, 0.85, 0.55], emit: 5 }, 8, 6);
    }
    gb.box([sx * 1.075, 1.74, 0], [0.05, 0.2, 7.2], { color: lin(0x6a2a1c), rough: 0.35 });
  }
  for (const sz of [1, -1]) {
    for (const x of [-0.45, 0.45]) gb.box([x, 2.08, sz * 3.95], [0.08, 0.95, 0.1], { color: cream, rough: 0.3 });
    gb.sphere([0, 1.15, sz * 4.0], 0.14, { color: sz > 0 ? [1.0, 0.92, 0.7] : [1.0, 0.08, 0.05], emit: sz > 0 ? 7 : 3 }, 12, 8);
    for (const x of [-0.65, 0.65]) gb.sphere([x, 0.75, sz * 3.97], 0.07, { color: [1, 0.55, 0.1], emit: 4 }, 8, 6);
    gb.box([0, 0.42, sz * 3.7], [2.0, 0.16, 0.5], { color: dark, rough: 0.5 });
  }
  gb.box([0, 0.38, 0], [1.9, 0.25, 6.8], { color: dark, rough: 0.5 });
  for (const z of [-2.7, -1.7, 1.7, 2.7]) for (const x of [-0.85, 0.85]) {
    gb.push(M4([x, 0.3, z], [0, 0, PI / 2])); gb.cylinder([0, -0.07, 0], 0.3, 0.3, 0.14, 20, { color: lin(0x222228), metal: 0.8, rough: 0.35 }); gb.pop();
  }
  const m = { color: lin(0x444450), metal: 0.8, rough: 0.35 };
  gb.tube([[0, 3.25, -1.0], [0, 3.8, -0.1], [0, 4.35, -0.9]], 0.035, 6, m);
  gb.tube([[-0.7, 4.38, -0.9], [0.7, 4.38, -0.9]], 0.04, 6, m);
  return gb;
}

function stallGeo(gb, p, yaw, c1, c2, rnd) {
  gb.push(M4(p, [0, yaw, 0]));
  const wood = { color: lin(0x7a4a26), rough: 0.6, tex: 1 };
  gb.box([0, 0.55, 0.2], [2.3, 1.1, 0.8], wood);
  gb.box([0, 1.13, 0.28], [2.5, 0.08, 1.05], { color: lin(0xb8884a), rough: 0.4, tex: 1 });
  for (const x of [-1.15, 1.15]) for (const z of [-0.55, 0.6]) gb.box([x, 1.35, z], [0.08, 2.7, 0.08], wood);
  for (let i = 0; i < 10; i++) {
    const x0 = -1.35 + i * 0.27, c = i % 2 ? c1 : c2;
    gb.poly([[x0, 2.82, -0.7], [x0 + 0.27, 2.82, -0.7], [x0 + 0.27, 2.45, 1.05], [x0, 2.45, 1.05]], { color: c, rough: 0.7, trans: 0.6, emit: 0.04 }, [0, 1, 0.2]);
    gb.poly([[x0, 2.45, 1.05], [x0 + 0.27, 2.45, 1.05], [x0 + 0.135, 2.23, 1.07]], { color: c, rough: 0.7, trans: 0.6 }, [0, 0, 1]);
  }
  // pots, bowls and food
  for (const x of [-0.7, 0.05]) { gb.cylinder([x, 1.17, 0.05], 0.24, 0.27, 0.3, 20, { color: lin(0x9aa0a8), metal: 0.9, rough: 0.25 }, false); gb.ellipsoid([x, 1.43, 0.05], [0.24, 0.02, 0.24], { color: lin(0xc87828), rough: 0.3 }, 20, 6); }
  for (let i = 0; i < 26; i++) gb.sphere([rnd.range(0.45, 1.1), 1.22 + rnd() * 0.08, rnd.range(0.2, 0.65)], 0.07, { color: lin(rnd.pick([0xffb020, 0xe04020, 0x78b030, 0xffe0a0])), rough: 0.35 }, 8, 6);
  for (let i = 0; i < 5; i++) gb.lathe([[0, 0], [0.05, 0], [0.1, 0.07], [0.095, 0.08]].map(([r, y]) => [r, y]), 14, { color: lin(0xe8f0f4), rough: 0.15 });
  for (const x of [-1.0, 1.0]) {
    gb.ellipsoid([x, 2.12, 1.0], [0.19, 0.22, 0.19], { color: [1.0, 0.25, 0.06], emit: 2.6 }, 16, 12);
    for (const y of [1.9, 2.34]) gb.cylinder([x, y - 0.02, 1.0], 0.08, 0.08, 0.05, 12, { color: lin(0x181014), rough: 0.5 });
  }
  gb.box([0, 2.38, -0.5], [2.1, 0.1, 0.06], { color: [1.0, 0.75, 0.4], emit: 3.2 });
  gb.push(M4([-0.3, 0, -0.35], [0, 0, 0])); personGeo({ gb, top: lin(0xf0ece0), legs: lin(0x28242c), hat: lin(0xd02828) }); gb.pop();
  for (const x of [-0.8, 0.3, 1.0]) { gb.cylinder([x, 0, 1.15], 0.05, 0.05, 0.62, 8, wood); gb.cylinder([x, 0.62, 1.15], 0.2, 0.2, 0.07, 16, { color: c1, rough: 0.5 }); }
  gb.push(M4([0.3, 0.05, 1.15], [0, PI, 0], 0.95)); personGeo({ gb, top: lin(0x2858b8), swing: 0.1 }); gb.pop();
  gb.pop();
}

function buildNeon() {
  const w = new World({
    name: 'neon', sunDir: [-0.2, 0.55, 0.8], sunColor: [0.22, 0.3, 0.55], zen: [0.012, 0.025, 0.13], hor: [0.16, 0.09, 0.3], skyGnd: [0.03, 0.02, 0.05],
    cloud: [0.5, 0.8, 0.012, 0.15], cloudLit: [0.3, 0.14, 0.38], cloudDark: [0.03, 0.035, 0.11],
    skyAmb: [0.1, 0.13, 0.36], gndAmb: [0.17, 0.08, 0.19], fogColor: [0.07, 0.045, 0.17], fogSun: [0, 0, 0], fog: [0.012, 0.015, 10, 0.88],
  });
  const rnd = rng(4001);

  // wet road with puddles and tiles
  w.water({
    size: [16.4, 200], pos: [0, 0, -80], planar: true, deep: [0.006, 0.007, 0.012], shallow: [0.03, 0.028, 0.036], scale: 1.4, ripple: 0.02, speed: 1.6, reflect: 1.0,
    surf: `void surfFn(vec2 p, inout vec3 N, inout float F, inout vec3 body, inout float blur){
      float puddle=smoothstep(0.46,0.62,fbm_(p*0.28+3.0));
      float grain=vnoise2(p*34.0);
      vec3 rippled=N;
      // raindrop rings in the puddles
      vec2 g=p*1.7; vec2 id=floor(g); float ph=fract(uTime*1.3+hash12(id)*7.0); vec2 c=fract(g)-0.5-(hash22(id)-0.5)*0.5;
      float d=length(c); float ring=sin((d-ph*0.55)*46.0)*exp(-abs(d-ph*0.55)*28.0)*(1.0-ph);
      rippled.xz+=normalize(c+1e-4)*ring*0.35;
      vec3 rough=normalize(vec3((grain-0.5)*0.22,1.0,(vnoise2(p*29.0+9.0)-0.5)*0.22));
      N=normalize(mix(rough, rippled, puddle));
      F=mix(0.13+0.4*pow(1.0-clamp(dot(N,normalize(cameraPosition-vW)),0.0,1.0),3.0), max(F,0.34), puddle);
      blur=mix(3.2,0.4,puddle);
      float side=step(5.2,abs(p.x));
      vec2 tl=abs(fract(p*vec2(1.2,1.2))-0.5);
      float joint=side*step(0.465,max(tl.x,tl.y));
      body=mix(vec3(0.02,0.02,0.026)*(0.5+grain), vec3(0.07,0.055,0.06)*(0.7+0.6*hash12(floor(p*1.2))), side);
      body*=1.0-joint*0.7; F*=1.0-joint*0.7;
      float lane=(1.0-side)*step(abs(abs(p.x)-5.0),0.07);
      body=mix(body, vec3(0.35,0.33,0.28), lane);
    }`,
  });
  const base = new GB();
  base.box([0, -0.6, -80], [60, 1.0, 220], { color: lin(0x141218), rough: 0.9 });
  for (const x of [-0.72 - 2.4, 0.72 - 2.4]) base.box([x, 0.012, -80], [0.07, 0.025, 200], { color: lin(0x9aa4b8), metal: 1, rough: 0.14 });
  for (const x of [-5.2, 5.2]) base.box([x, 0.02, -80], [0.22, 0.09, 200], { color: lin(0x6a6670), rough: 0.35 });
  w.add(base.build(), { shadow: false });

  // buildings
  const facade = w.material({ fragFn: FACADE_FRAG, key: 'facade' });
  const walls = [0x4a3a52, 0x5c3c3c, 0x2e3c58, 0x6a5444, 0x3c4a4c, 0x584a64].map(lin);
  const blds = new GB(), trim = new GB(), signs = new GB();
  for (const side of [-1, 1]) {
    let z = 16, i = 0;
    while (z > -105) {
      const len = rnd.range(5, 9.5), h = rnd.range(8.5, 17), depth = rnd.range(5, 8), x0 = side * (8.2 + rnd() * 0.5);
      const col = rnd.pick(walls);
      blds.box([x0 + side * depth / 2, h / 2, z - len / 2], [depth, h, len - 0.12], { color: col, rough: 0.7, aux: 1 + rnd() });
      trim.box([x0 + side * depth / 2, h + 0.15, z - len / 2], [depth + 0.4, 0.3, len + 0.1], { color: cmul(col, 0.5), rough: 0.6 });
      // ground floor shopfront
      const warm = rnd.pick([[1.0, 0.62, 0.28], [1.0, 0.35, 0.4], [0.4, 0.8, 1.0], [1.0, 0.75, 0.45]]);
      trim.box([x0 - side * 0.02, 1.45, z - len / 2], [0.1, 2.3, len - 1.1], { color: warm, emit: 0.85 });
      for (let k = 0; k <= 4; k++) trim.box([x0 - side * 0.1, 1.45, z - 0.55 - (k * (len - 1.1)) / 4], [0.14, 2.4, 0.1], { color: lin(0x1c1418), rough: 0.5 });
      trim.box([x0 - side * 0.1, 0.62, z - len / 2], [0.12, 0.9, len - 1.0], { color: lin(0x241a20), rough: 0.4 });
      // awning
      const ac = rnd.pick(NEON);
      trim.poly([[x0, 3.0, z - 0.4], [x0, 3.0, z - len + 0.4], [x0 - side * 1.15, 2.6, z - len + 0.4], [x0 - side * 1.15, 2.6, z - 0.4]], { color: cmul(ac, 0.35), rough: 0.6, trans: 0.6, emit: 0.1 }, [-side * 0.35, 1, 0]);
      for (let k = 0; k < Math.floor(len / 0.5) - 1; k++) trim.sphere([x0 - side * 1.14, 2.53, z - 0.6 - k * 0.5], 0.045, { color: [1.0, 0.75, 0.4], emit: 5 }, 6, 4);
      // goods and silhouettes in the window light
      for (let k = 0; k < 7; k++) trim.sphere([x0 - side * 0.18, 1.15 + rnd() * 0.15, z - 0.8 - rnd() * (len - 1.6)], 0.1 + rnd() * 0.09, { color: lin(rnd.pick([0x301820, 0x80502c, 0x28384c])), rough: 0.6 }, 8, 6);
      // balconies and drain pipes
      for (let y = 4.6; y < h - 1.5; y += 3.4) if (rnd() < 0.45) {
        const bz = z - len * rnd.range(0.25, 0.75);
        trim.box([x0 - side * 0.4, y, bz], [0.85, 0.1, 2.2], { color: cmul(col, 0.8), rough: 0.5 });
        for (let k = 0; k < 9; k++) trim.box([x0 - side * 0.8, y + 0.45, bz - 1.05 + k * 0.262], [0.04, 0.9, 0.04], { color: lin(0x18161c), metal: 0.6, rough: 0.4 });
        trim.box([x0 - side * 0.8, y + 0.9, bz], [0.07, 0.06, 2.2], { color: lin(0x18161c), metal: 0.6, rough: 0.4 });
        for (let k = 0; k < 4; k++) trim.sphere([x0 - side * 0.6, y + 0.22, bz - 0.8 + k * 0.5], 0.16, { color: lin(0x2c6a40), rough: 0.7, tex: 13 }, 9, 7);
      }
      trim.tube([[x0 - side * 0.12, 0, z - 0.1], [x0 - side * 0.12, h, z - 0.1]], 0.07, 6, { color: lin(0x2a2a34), metal: 0.7, rough: 0.35 });
      // projecting neon signs facing the street end
      const n = rnd() < 0.75 ? (rnd() < 0.4 ? 2 : 1) : 0;
      for (let k = 0; k < n; k++) {
        const s = rnd.range(1.15, 2.1), y = rnd.range(3.9, 7.2) + k * 2.4;
        const c = NEON[(i * 3 + k * 2 + (side > 0 ? 1 : 0)) % NEON.length], c2 = NEON[(i + k * 3 + 4) % NEON.length];
        neonSign(signs, (i * 2 + k + (side > 0 ? 3 : 0)) % 9, [x0 - side * (s * 0.62 + 0.2), y, z - len * 0.5 - k], s, c, -side * 0.12, true, c2);
        trim.box([x0 - side * 0.12, y + s * 0.5, z - len * 0.5 - k - 0.1], [0.3, 0.07, 0.07], { color: lin(0x222228), metal: 0.8 });
      }
      // no signs flat on the side walls: seen edge-on, their strokes squash into letter-like squiggles
      // (the draws are still consumed so the rest of the street keeps its layout)
      if (rnd() < 0.7) { rnd(); rnd(); rnd(); rnd(); }
      // vertical light strip up a corner
      if (rnd() < 0.5) trim.box([x0 - side * 0.08, h * 0.55, z - 0.25], [0.06, h * 0.7, 0.08], { color: rnd.pick(NEON), emit: 3 });
      z -= len; i++;
    }
  }
  // the far end of the street: towers
  for (let i = 0; i < 26; i++) {
    const x = rnd.range(-34, 34), h = rnd.range(10, 34), z = rnd.range(-150, -112);
    blds.box([x, h / 2, z], [rnd.range(4, 9), h, 5], { color: rnd.pick(walls), rough: 0.8, aux: 1 + rnd() });
    trim.sphere([x, h + 0.6, z], 0.22, { color: [1, 0.15, 0.1], emit: 6 }, 8, 6);
  }
  w.add(blds.build(), { material: facade, shadow: false });
  w.add(trim.build(), { shadow: false });
  w.add(signs.build(), { shadow: false });

  // lantern strings across the street
  const lanterns = new GB();
  [[6, 6.6], [-6, 7.2], [-19, 6.8], [-33, 7.4], [-50, 6.9], [-68, 7.2]].forEach(([z, y], j) => {
    const pts = [];
    for (let i = 0; i <= 20; i++) { const u = i / 20; pts.push([-8.2 + u * 16.4, y - Math.sin(u * PI) * 0.9, z + Math.sin(u * 3 + j) * 0.2]); }
    lanterns.tube(pts, 0.015, 4, { color: lin(0x101014), rough: 0.8 });
    for (let i = 2; i < 19; i += 2) {
      const p = pts[i];
      const c = (i / 2 + j) % 3 === 0 ? [1.0, 0.62, 0.12] : [1.0, 0.13, 0.07];
      lanterns.ellipsoid([p[0], p[1] - 0.3, p[2]], [0.2, 0.24, 0.2], (u, v) => ({ color: cmul(c, 0.75 + 0.25 * Math.abs(Math.sin(v * 22))), emit: 2.1 }), 14, 12);
      lanterns.cylinder([p[0], p[1] - 0.08, p[2]], 0.09, 0.09, 0.05, 10, { color: lin(0x181014) });
      lanterns.cylinder([p[0], p[1] - 0.58, p[2]], 0.08, 0.08, 0.05, 10, { color: lin(0x181014) });
      lanterns.tube([[p[0], p[1] - 0.56, p[2]], [p[0], p[1] - 0.82, p[2]]], 0.025, 5, { color: [1, 0.7, 0.2], emit: 0.8 });
    }
  });
  w.add(lanterns.build(), { shadow: false });

  // food stalls
  const stalls = new GB();
  stallGeo(stalls, [6.35, 0, 4.0], -PI / 2 + 0.2, lin(0xd82830), lin(0xf4ead0), rng(92));
  stallGeo(stalls, [-6.5, 0, -6.5], PI / 2 - 0.2, lin(0x1878c8), lin(0xf4ead0), rng(93));
  stallGeo(stalls, [6.5, 0, -15], -PI / 2, lin(0xf09018), lin(0xf4ead0), rng(94));
  w.add(stalls.build());

  // tram
  const tram = w.add(tramGeo().build(), { cull: false });
  w.animators.push((t) => {
    const z = ((((t * 2.6 + 44) % 90) + 90) % 90) - 70;
    tram.position.set(-2.4, 0.02 + Math.sin(t * 7) * 0.004, z);
    w.u.uLamp3.value.set(-2.4, 1.2, z + 6, 6); w.u.uLampC3.value.set(2.4, 1.9, 1.2);
  });

  // umbrella people
  const cols = [0xff2a60, 0x18b8ff, 0xffd01a, 0x9a30e0, 0xff7010, 0x20d070, 0xf4f0e8, 0xe01828, 0x2848ff].map(lin);
  const walkers = [];
  const pr = rng(95);
  for (let i = 0; i < 17; i++) {
    const grp = new THREE.Group(); w.scene.add(grp);
    const body = personGeo({ top: cmul(pr.pick(cols), 0.45), legs: lin(0x1c2030), swing: 0.22 });
    const body2 = personGeo({ top: cmul(pr.pick(cols), 0.45), legs: lin(0x1c2030), swing: -0.22 });
    const m1 = w.add(body.build(), { parent: grp, cull: false });
    const m2 = w.add(body2.build(), { parent: grp, cull: false });
    w.add(umbrellaGeo(cols[i % cols.length], i % 4 === 0 ? [0.8, 0.8, 0.85] : null).build(), { parent: grp, cull: false });
    const side = i % 2 ? 1 : -1;
    const crossing = i % 7 === 3;
    walkers.push({ grp, m1, m2, crossing, x: crossing ? -6 + pr() * 3 : side * pr.range(i < 8 ? 2.2 : 5.6, 7.2), z: pr.range(-42, 9), v: pr.range(0.7, 1.3) * pr.sign(), ph: pr() * 6 });
    if (side < 0 && Math.abs(walkers[i].x) < 4.4 && !crossing) walkers[i].x = 1.2 + pr() * 3.2;
  }
  w.animators.push((t) => {
    for (const p of walkers) {
      if (p.crossing) { p.grp.position.set(p.x + ((t * 0.9) % 14), 0.0, p.z * 0.4 - 6); p.grp.rotation.y = PI / 2; }
      else { const z = ((((p.z + p.v * t + 45) % 58) + 58) % 58) - 45; p.grp.position.set(p.x, 0, z); p.grp.rotation.y = p.v > 0 ? 0 : PI; }
      const step = Math.sin(t * 6.5 * Math.abs(p.v) + p.ph);
      p.m1.visible = step > 0; p.m2.visible = step <= 0;
      p.grp.position.y = Math.abs(step) * 0.025;
    }
  });

  // steam from the stalls and drifting haze
  w.particles(110, {
    seed: 51, attr: (i, r) => r.pick([[6.3, 1.6, 4.6, 1], [6.4, 1.6, 3.9, 1], [-6.4, 1.6, -6.0, 1], [6.5, 1.6, -15, 1]]),
    motion: `float k=fract(s.x+t*(0.22+0.1*s.y)); pos=a.xyz+vec3((s.z-0.5)*0.35+sin(t*1.3+s.w*30.0)*0.3*k, k*2.6, (s.w-0.5)*0.35); size=0.12+0.6*k; alpha=smoothstep(0.0,0.15,k)*(1.0-k)*0.45; spin=s.y*6.28;`,
    frag: `float n=fbm_(vQ*2.0+vSeed.xy*20.0); al*=smoothstep(1.0,0.1,r+(0.5-n)*0.8); col=vec3(0.9,0.62,0.55)*(0.6+0.6*n);`,
  });
  w.particles(2200, {
    seed: 52, order: 7,
    motion: `float k=fract(s.x-t*(1.15+0.3*s.w)); pos=vec3((s.y-0.5)*22.0+k*0.5, k*13.0, 15.0-s.z*55.0); size=0.007; stretch=34.0; axis=vec3(0.04,1.0,0.0); alpha=0.16+0.22*s.w;`,
    frag: `al*=smoothstep(1.0,0.0,abs(vQ.x))*smoothstep(1.0,0.2,abs(vQ.y)); col=vec3(0.65,0.72,1.15);`,
  });

  w.u.uLamp0.value.set(5.4, 2.4, 4.0, 7); w.u.uLampC0.value.set(2.6, 1.0, 0.35);
  w.u.uLamp1.value.set(-6, 5, 0, 9); w.u.uLampC1.value.set(2.0, 0.2, 1.1);
  w.u.uLamp2.value.set(6, 6, -14, 10); w.u.uLampC2.value.set(0.15, 1.5, 2.1);

  const cam = new THREE.PerspectiveCamera(54, 1, 0.3, 3000);
  return {
    world: w, aspect: 1, map: [0.5, 0.5, 0, 0], cam,
    camera(t, px, py) {
      cam.position.set(0.9 + px * 2.6, 4.6 + py * 2.0, 17);
      cam.lookAt(0.2, 3.6, -14);
      return cam;
    },
  };
}
