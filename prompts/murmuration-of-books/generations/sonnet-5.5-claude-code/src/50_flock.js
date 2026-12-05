/* =====================================================================
   The flock: 40 000 books whose pose is an analytic function of t,
   evaluated on the GPU into three float textures.
   ===================================================================== */
const FW = 200, FH = 200, NB = FW * FH;

/* ---------- whale surface (local: +x head, +y up, +z right; 300 m) ---------- */
const whProf = {
  W: spline([[0, 3.6], [0.03, 10.0], [0.08, 15.5], [0.15, 20.5], [0.25, 23.5], [0.36, 23], [0.48, 20], [0.6, 15.5], [0.72, 10.5], [0.84, 6], [0.92, 3.8], [1, 3.0]]),
  T: spline([[0, 1.0], [0.03, 4.2], [0.08, 7.5], [0.15, 11], [0.25, 15], [0.36, 19], [0.48, 18.5], [0.6, 15], [0.72, 10.5], [0.84, 6.8], [0.92, 5], [1, 3.2]]),
  B: spline([[0, 1.8], [0.03, 7.5], [0.08, 13], [0.15, 19], [0.25, 24.5], [0.36, 25.5], [0.48, 20.5], [0.6, 14.5], [0.72, 9.2], [0.84, 5.6], [0.92, 4.2], [1, 3.0]]),
};
const whX = (s) => 150 - 272 * s;
function whSurf(s, th, out) {
  const w = whProf.W(s)[0], c = Math.cos(th), sn = Math.sin(th);
  const flat = 1 - smooth(0.05, 0.3, s) * 0.0;
  const p = 0.62 + 0.38 * smooth(0.06, 0.34, s);
  const h = sn >= 0 ? whProf.T(s)[0] : whProf.B(s)[0];
  const pw = sn >= 0 ? p : 1;
  return (out || V3()).set(whX(s), h * Math.sign(sn) * Math.pow(Math.abs(sn), pw) * flat, w * Math.sign(c) * Math.pow(Math.abs(c), pw));
}
function whNormal(s, th) {
  const a = whSurf(clamp(s - 0.006, 0, 1), th), b = whSurf(clamp(s + 0.006, 0, 1), th);
  const c = whSurf(s, th - 0.02), d = whSurf(s, th + 0.02);
  const n = V3().crossVectors(b.sub(a), d.sub(c));
  const p = whSurf(s, th);
  if (n.y * p.y + n.z * p.z < 0) n.negate();
  return n.lengthSq() > 1e-8 ? n.normalize() : V3(1, 0, 0);
}
/* part: 0 back, 1 belly, 2 fluke, 3 flipper, 4 dorsal, 5 eye, 6 mouth line, 7 throat groove; +0.5 = luminous */
function sampleWhale() {
  const rnd = rand(30000);
  const out = [];
  const push = (p, n, part) => out.push({ p, n, part, s: sat((150 - p.x) / 300) });
  const cdf = []; let acc = 0;
  for (let i = 0; i < 200; i++) { const s = (i + 0.5) / 200; const w = whProf.W(s)[0], h = (whProf.T(s)[0] + whProf.B(s)[0]) / 2; acc += Math.sqrt((w * w + h * h) / 2) + 1.2; cdf.push(acc); }
  const sampleS = () => { const r = rnd() * acc; let lo = 0, hi = 199; while (lo < hi) { const m = (lo + hi) >> 1; if (cdf[m] < r) lo = m + 1; else hi = m; } return sat((lo + rnd()) / 200); };
  const mouthTh = (s) => -0.04 - 0.62 * Math.pow(sat(s / 0.235), 2.2);
  const NBODY = 26200;
  for (let i = 0; i < NBODY; i++) {
    const s = sampleS();
    let th = rnd() * TAU - PI;
    if (s < 0.32 && i % 5 === 0) {
      const pw = 0.62 + 0.38 * smooth(0.06, 0.34, s), u = rnd() * 2 - 1;
      th = Math.acos(Math.sign(u) * Math.pow(Math.abs(u), 1 / pw));
    }
    const p = whSurf(s, th), n = whNormal(s, th);
    const thR = Math.cos(th) >= 0 ? th : (th > 0 ? PI - th : -PI - th);   /* mirrored to the right flank */
    const edge = -0.30 + ((Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1) - 0.5) * 0.55 + 0.16 * Math.sin(s * 47);
    let part = thR > edge ? 0 : 1;
    if (part === 1 && s < 0.5 && Math.abs(th + PI / 2) < 1.15 && Math.sin((th + PI / 2) * 21) > 0.25) part = 7;
    if (s < 0.235) part = thR < mouthTh(s) ? (part === 7 ? 7 : 1) : 0;
    push(p, n, part);
  }
  /* fluke */
  const flukeAt = (u, v, side) => {
    const lead = -117 - 24 * Math.pow(u, 1.35);
    const notch = 7.0 * Math.exp(-Math.pow(u / 0.09, 2));
    const trail = -141 - 9.5 * Math.pow(u, 0.75) + notch;
    return V3(lerp(lead, trail, v), 0, side * (1.0 + 45 * u));
  };
  for (let i = 0; i < 4300; i++) {
    const u = Math.pow(rnd(), 0.85), side = rnd() < 0.5 ? -1 : 1;
    let v = rnd(); const edge = i < 1000;
    if (edge) v = rnd() < 0.62 ? 0.97 : 0.03;
    const p = flukeAt(u, v, side); const top = rnd() < 0.5 ? 1 : -1;
    p.y = top * 1.6 * (1 - u * 0.8) * Math.sin(PI * sat(v));
    push(p, V3(0, top, 0), (top > 0 ? 2 : 2) + (edge && v > 0.5 ? 0.5 : 0));
  }
  /* flippers */
  for (const side of [-1, 1]) {
    const root = V3(74, -15, side * 20);
    const dir = V3(-0.60, -0.40, side * 0.69).normalize();
    const cd = V3(1, 0, side * 0.55).normalize();
    const nn = V3().crossVectors(dir, cd).normalize(); if (nn.y < 0) nn.negate();
    for (let i = 0; i < 2200; i++) {
      const u = rnd(), edge = i < 450;
      let v = rnd(); if (edge) v = rnd() < 0.7 ? 0.98 : 0.02;
      const chord = 13.5 * (1 - 0.82 * Math.pow(u, 1.6)) * (0.7 + 0.3 * Math.sin(PI * Math.min(1, u * 1.4 + 0.15)));
      const top = rnd() < 0.5 ? 1 : -1;
      const p = root.clone().addScaledVector(dir, u * 54).addScaledVector(cd, chord * (v - 0.55)).addScaledVector(nn, top * 0.9 * (1 - u));
      push(p, nn.clone().multiplyScalar(top), 3 + (edge && v > 0.5 ? 0.5 : 0));
    }
  }
  /* dorsal fin */
  for (let i = 0; i < 520; i++) {
    const u = Math.pow(rnd(), 1.3), v = rnd(), side = rnd() < 0.5 ? -1 : 1;
    const base = whProf.T(0.73)[0] - 0.6;
    push(V3(whX(0.73) + 9 - u * 15 - v * 18 * (1 - u), base + u * 10, side * 0.7 * (1 - u)), V3(0, 0.15, side).normalize(), i < 130 ? 4.5 : 4);
  }
  /* eyes: a ring of gilt with a bright heart */
  for (const side of [-1, 1]) {
    const s = 0.208, th = side > 0 ? -0.17 : PI + 0.17;
    const c = whSurf(s, th), n = whNormal(s, th);
    for (let i = 0; i < 190; i++) {
      const a = rnd() * TAU, r = i < 60 ? rnd() * 0.8 : 2.3 + rnd() * 0.5;
      push(V3(c.x + 1.2 + Math.cos(a) * r * 1.3, c.y + Math.sin(a) * r * 0.8, c.z + n.z * 2.2), n.clone().add(V3(0.5, 0, 0)).normalize(), i < 60 ? 5.5 : 5);
    }
  }
  /* mouth line */
  for (const side of [-1, 1]) for (let i = 0; i < 420; i++) {
    const s = Math.pow(rnd(), 1.8) * 0.235, th0 = mouthTh(s) + (i % 2 ? 0.045 : -0.065) + (rnd() - 0.5) * 0.02;
    const th = side > 0 ? th0 : PI - th0;
    const n = whNormal(s, th);
    push(whSurf(s, th).addScaledVector(n, 0.9), n, 6.5);
  }
  /* luminous lateral line and ridge */
  for (let i = 0; i < 1500; i++) {
    const side = i % 2 ? -1 : 1, s = 0.24 + rnd() * 0.68;
    const th0 = 0.10 - 0.16 * Math.sin((s - 0.24) * 4.2) + (rnd() - 0.5) * 0.17;
    const th = side > 0 ? th0 : PI - th0;
    const n = whNormal(s, th);
    push(whSurf(s, th).addScaledVector(n, 0.15), n, 0.5);
  }
  /* the rest fills the interior so the body is never see-through */
  while (out.length < NB) {
    const s = sampleS(), th = rnd() * TAU - PI, k = 0.72 + rnd() * 0.22;
    const p = whSurf(s, th); p.y *= k; p.z *= k;
    push(p, whNormal(s, th), 8);
  }
  out.length = NB;
  return out;
}

/* ---------- static per-book data ---------- */
function floatTex(data, w, h) {
  const t = new THREE.DataTexture(data, w, h, THREE.RGBAFormat, THREE.FloatType);
  t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true;
  return t;
}
const GUIDE_N = 400;
let flockTex = {};
function buildFlockData() {
  const rnd = rand(90210);
  /* the rotunda shelves lose whole runs while the lens is outside the building */
  for (const chunk of bookChunks) for (const b of chunk) {
    if (b.z > -101 || b.z < -149) continue;
    const key = Math.floor(Math.atan2(b.x, b.z + 124) * 13) * 131 + Math.floor(b.y / 0.56);
    if (Math.abs(Math.sin(key * 12.9898) * 43758.5453) % 1 < 0.58) b.rel = 40.0;
  }
  /* choose which shelf books will wake: whole runs at a time so gaps are visible */
  const escortPool = releasable.filter((b) => b.z > 2.5 && b.z < 12.0 && b.y > 0.7 && b.y < 4.2 && Math.abs(b.x) > 8.8 && !(b.x > 0 && Math.abs(b.z - HERO_HOME.z) < 1.0));
  const escort = new Set();
  for (let i = 0; escort.size < 14 && i < 4000; i++) escort.add(escortPool[Math.floor(rnd() * escortPool.length)]);
  const pool = releasable.filter((b) => !escort.has(b) && b.z < 31 && b.z > -97);
  const scored = pool.map((b) => {
    const comp = Math.floor((b.z + 200) / 2.0) * 131 + b.row * 7 + (b.x > 0 ? 5000 : 0);
    const h = Math.abs(Math.sin(comp * 12.9898) * 43758.5453) % 1;
    return [h * 0.75 + rnd() * 0.45 - b.row * 0.006, b];
  });
  scored.sort((a, b) => b[0] - a[0]);
  const chosen = Array.from(escort).concat(scored.slice(0, NB - escort.size).map((e) => e[1]));
  while (chosen.length < NB) chosen.push(pool[Math.floor(rnd() * pool.length)]);

  const A = new Float32Array(NB * 4), B = new Float32Array(NB * 4), C = new Float32Array(NB * 4), D = new Float32Array(NB * 4);
  const E = new Float32Array(NB * 4), F = new Float32Array(NB * 4), Gd = new Float32Array(NB * 4);
  const whale = sampleWhale();
  /* the first books through the dome swim furthest and become the head */
  const rn = [];
  for (let i = 0; i < NB; i++) rn.push([rnd(), rnd(), rnd(), rnd()]);
  const bookOrder = Array.from({ length: NB }, (_, i) => i).sort((a, b) => (rn[a][1] - rn[b][1]));
  const whaleOrder = whale.map((w) => [w.s + (rnd() - 0.5) * 0.22, w]).sort((a, b) => a[0] - b[0]);
  const whaleFor = new Array(NB);
  for (let k = 0; k < NB; k++) whaleFor[bookOrder[k]] = whaleOrder[k][1];

  chosen.forEach((b, i) => {
    const isEscort = i < escort.size;
    const nx = Math.cos(b.yaw), nz = -Math.sin(b.yaw);
    let rel;
    if (isEscort) rel = T.dozen + (i / escort.size) * 0.55 + rnd() * 0.05;
    else {
      const front = b.z <= 14 ? (14 - b.z) / 17.0 : (b.z - 14) / 22.0;
      rel = T.wave + front + Math.pow(rnd(), 1.6) * 1.25 + (b.row || 0) * 0.022;
    }
    b.rel = rel;
    A.set([b.x, b.y + b.h / 2, b.z, rel], i * 4);
    B.set([nx, nz, b.h, b.t / b.h], i * 4);
    const r = rnd();
    const group = isEscort ? 3 : (r < 0.19 ? 0 : (r < 0.47 ? 1 : (r < 0.74 ? 2 : 4)));
    let a = rnd();
    if (group === 1 || group === 2 || group === 4) a = sat(0.55 * sat((28 - b.z) / 124) + 0.45 * rnd() + (rnd() - 0.5) * 0.15);
    C.set([group, group === 3 ? i : a, rnd(), rnd()], i * 4);
    D.set(rn[i], i * 4);
    const w = whaleFor[i];
    E.set([w.p.x, w.p.y, w.p.z, w.s], i * 4);
    F.set([w.n.x, w.n.y, w.n.z, w.part], i * 4);
    Gd.set([b.col, b.pat, b.seed, 0], i * 4);
  });
  flockTex = { A: floatTex(A, FW, FH), B: floatTex(B, FW, FH), C: floatTex(C, FW, FH), D: floatTex(D, FW, FH), E: floatTex(E, FW, FH), F: floatTex(F, FW, FH), G: floatTex(Gd, FW, FH) };

  /* guide path (row 0, t = 8 + i*0.1) and hero path (row 1, t = 12.5 + i*0.05) */
  const gd = new Float32Array(GUIDE_N * 2 * 4);
  const v = V3();
  for (let i = 0; i < GUIDE_N; i++) {
    guideAt(8 + i * 0.1, v); gd.set([v.x, v.y, v.z, 0], i * 4);
    heroFlightPos(12.5 + i * 0.05, v); gd.set([v.x, v.y, v.z, 0], (GUIDE_N + i) * 4);
  }
  flockTex.guide = floatTex(gd, GUIDE_N, 2);
}

/* ---------- compute pass ---------- */
const FLOCK_COMPUTE = /* glsl */`
precision highp float;
layout(location=0) out highp vec4 oPos;
layout(location=1) out highp vec4 oQuat;
layout(location=2) out highp vec4 oMisc;
uniform sampler2D tA, tB, tC, tD, tE, tF, tGuide;
uniform float uT;
uniform vec3 uCamPos;
uniform mat4 uWhale;

vec3 pathAt(int row, float u){
  u = clamp(u, 0.0, ${f(GUIDE_N - 2)});
  int i = int(floor(u)); float k = fract(u);
  vec3 a = texelFetch(tGuide, ivec2(i, row), 0).xyz, b = texelFetch(tGuide, ivec2(i+1, row), 0).xyz;
  return mix(a, b, k);
}
vec3 guide(float t){ return pathAt(0, (t - 8.0)*10.0); }
vec3 heroAt(float t){ return pathAt(1, (t - 12.5)*20.0); }

vec3 swirl(vec3 p){
  return vec3(sin(p.y*1.07 + 1.3) + sin(p.z*0.73 - p.y*0.41),
              sin(p.z*0.91 + 2.1) + sin(p.x*0.67 + p.z*0.37),
              sin(p.x*0.99 + 4.2) + sin(p.y*0.81 - p.x*0.29));
}
void frameAt(float tt, out vec3 c, out vec3 fw, out vec3 rt, out vec3 up){
  c = guide(tt);
  vec3 d = guide(tt+0.45) - guide(tt-0.45);
  fw = normalize(d + vec3(0.0, 0.0, -0.05));
  rt = normalize(cross(fw, vec3(0.0,1.0,0.0)));
  up = cross(rt, fw);
}
vec3 murm(float t, vec4 fl, vec4 rn){
  float grp = fl.x;
  vec3 p, c, fw, rt, up;
  if (grp > 2.5 && grp < 3.5) {
    /* the dozen that answer the first book */
    float i = fl.y;
    float lag = 0.16 + i*0.055;
    vec3 h = heroAt(t - lag);
    float ang = i*2.399 + t*(2.4 + rn.x);
    float rr = 0.45 + 0.65*rn.y + 0.4*smoothstep(15.0, 19.0, t);
    p = h + vec3(cos(ang)*rr, 0.25 + sin(ang*1.3)*rr*0.55, sin(ang)*rr);
    float j = smoothstep(18.0, 21.0, t);
    if (j > 0.0) { frameAt(t + 1.4, c, fw, rt, up); p = mix(p, c + rt*cos(ang)*3.0 + up*sin(ang)*2.0 + fw*(rn.z-0.5)*6.0, j); }
    return p;
  }
  if (grp < 0.5) {
    /* three strands wound around the flight path: the walls of the tunnel the lens flies through */
    float th = fl.y*6.2831853 + t*(0.20 + 0.10*rn.x);
    float lead = 1.7 + 3.2*cos(th);
    frameAt(t + lead, c, fw, rt, up);
    float strand = floor(fl.w*3.0), jit = fract(fl.w*3.0) - 0.5;
    float phi = strand*2.0943951 + t*0.55 + lead*1.25 + jit*0.30;
    float rad = 4.5 + 1.3*sin(lead*2.1 - t*1.7 + strand*2.0) + (fl.z - 0.5)*0.9;
    p = c + rt*(0.9*sin(th) + cos(phi)*rad) + up*(sin(phi)*rad*0.72 + 0.5);
  } else {
    /* three ribbons that weave, twist, pinch and bunch ahead of the lens */
    float k = grp > 3.5 ? 2.0 : grp - 1.0;
    float th = fl.y*6.2831853 + t*(0.15 + 0.025*k);
    float s = 3.1 + 3.9*cos(th);
    s += 0.16*sin(s*4.3 - t*2.2 + k*2.0);
    frameAt(t + s, c, fw, rt, up);
    float ang = k*2.0943951 + t*0.28 + s*0.46;
    vec2 off = vec2(cos(ang), sin(ang)*0.8)*5.0 + vec2(sin(s*1.3 - t*0.8 + k*2.1)*2.4, sin(s*0.95 - t*0.6 + k*4.0)*2.0) + vec2(sin(th)*1.1, 0.0);
    float tw = s*1.25 - t*0.9 + k*2.0;
    vec3 n1 = rt*cos(tw) + up*sin(tw), n2 = up*cos(tw) - rt*sin(tw);
    float v = fl.z*2.0 - 1.0; v = sign(v)*pow(abs(v), 1.25);
    float width = 0.22 + 1.7*pow(0.5 + 0.5*sin(s*2.1 - t*1.5 + k*1.7), 3.0);
    float thick = (fl.w - 0.5)*(0.48 + 0.36*sin(s*3.0 + t*1.3 + k));
    p = c + rt*off.x + up*(off.y + 0.9) + n1*v*width + n2*(thick + sin(v*3.0 + s*2.6 - t*1.6)*0.55);
  }
  p += swirl(p*0.20 + vec3(0.0, t*0.35, t*0.22))*0.50;
  p += swirl(p*0.55 - t*0.5 + rn.w)*0.15;
  p += (rn.xyz - 0.5)*0.45 + vec3(sin(t*3.1 + rn.w*40.0), cos(t*2.7 + rn.x*50.0), sin(t*2.3 + rn.y*30.0))*0.10;
  return p;
}
float softLim(float x, float a, float b){
  float ax = abs(x);
  if (ax <= a) return x;
  return sign(x)*(a + (b-a)*tanh((ax-a)/(b-a)));
}
float softY(float y, float lo, float hi){
  float m = 0.5*(lo+hi), h = 0.5*(hi-lo);
  return m + softLim(y - m, h*0.65, h);
}
vec3 contain(vec3 p){
  vec3 n = vec3(softLim(p.x, 5.9, 7.55), softY(p.y, 2.1, 15.9), min(p.z, 34.0));
  float k = smoothstep(-94.0, -105.0, p.z);
  if (k <= 0.0) return n;
  vec2 q = p.xz - vec2(0.0,-124.0);
  float r = length(q);
  float rr = softLim(r, 15.0, 20.0);
  q *= rr/max(r, 1e-3);
  vec3 o = vec3(q.x, softY(p.y, 2.1, 24.5), q.y - 124.0);
  return mix(n, o, k);
}
vec3 pillars(vec3 p){
  if (p.z < -102.0 || p.z > 36.0) return p;
  float zk = 32.0 - 8.0*clamp(floor((32.0 - p.z)/8.0 + 0.5), 0.0, 16.0);
  for (int i = 0; i < 2; i++) {
    vec2 c = vec2(i == 0 ? -5.4 : 5.4, zk);
    vec2 d = p.xz - c;
    float r = length(d);
    float push = 1.55*exp(-r*r/2.8);
    p.xz += d/max(r, 0.05)*push;
  }
  return p;
}
vec3 vortexPos(float t, vec4 rn, float tb){
  float c = pow(clamp((t - 35.0)/(tb - 35.0), 0.0, 1.0), 2.1);
  float arm = floor(rn.x*5.0);
  float th0 = arm*1.2566371 + (fract(rn.x*5.0) - 0.5)*0.46 + (rn.z - 0.5)*0.24;
  float y0 = 3.5 + 17.0*(1.0 - rn.y) + (rn.z - 0.5)*3.0;
  float r0 = 8.0 + 9.0*sqrt(rn.w);
  float r1 = 2.6 + 4.8*sqrt(rn.w);
  float y = mix(y0, 38.9, c);
  float r = mix(r0, r1, smoothstep(0.0, 1.0, c));
  float ts = t - 35.0;
  float th = th0 + ts*1.45 + max(ts,0.0)*max(ts,0.0)*0.20 - y*0.17;
  r *= 1.0 + 0.13*sin(y*0.55 - t*5.0 + arm);
  return vec3(cos(th)*r, y + sin(th*2.0 + rn.z*6.0)*0.5, sin(th)*r - 124.0);
}
float burstTime(vec4 rn){ return 38.50 + 1.50*pow(rn.y, 1.25); }
vec3 burstPos(float t, vec4 rn, float tb){
  vec3 E = vortexPos(tb, rn, tb);
  float tau = t - tb;
  vec3 radial = normalize(vec3(E.x, 0.0, E.z + 124.0) + vec3(rn.x - 0.5, 0.0, rn.z - 0.5)*2.0);
  vec3 tang = vec3(-radial.z, 0.0, radial.x);
  vec3 v = radial*(5.0 + 21.0*rn.w*rn.w) + tang*(5.0 + 6.0*rn.z) + vec3(0.0, 20.0 + 26.0*rn.x, 0.0);
  vec3 p = E + v*(1.0 - exp(-0.8*tau))/0.8 + vec3(0.0, 3.0*tau, 0.0);
  p += swirl(p*0.055 + t*0.25)*min(tau*2.5, 6.0);
  return p;
}
/* position without the whale */
vec3 freePos(float t, vec4 a, vec4 b, vec4 fl, vec4 rn){
  float tb = burstTime(rn);
  if (t > tb) return burstPos(t, rn, tb);
  float m = smoothstep(33.1 + rn.z*1.5, 35.3 + rn.z*1.5, t);
  vec3 p = vec3(0.0);
  float tau = t - a.w;
  if (m < 1.0) {
    vec3 n = vec3(b.x, 0.0, b.y);
    vec3 pl = a.xyz + n*(0.36*smoothstep(0.0, 0.34, tau) + 2.35*smoothstep(0.28, 1.75, tau));
    pl.y += -0.55*smoothstep(0.3, 0.95, tau) + 1.5*smoothstep(0.9, 2.5, tau);
    pl.y = max(pl.y, 0.35);
    pl.z -= max(tau - 0.3, 0.0)*max(tau - 0.3, 0.0)*0.5;
    float j = smoothstep(0.65, 2.9 + rn.x*1.3, tau);
    p = pl;
    if (j > 0.0) p = pillars(mix(pl, contain(murm(t, fl, rn)), j));
  }
  if (m > 0.0) {
    vec3 v = vortexPos(t, rn, tb);
    p = mix(p, v, m);
  }
  /* split around the lens */
  vec3 d = p - uCamPos;
  float r = length(d);
  float k = smoothstep(0.3, 1.2, tau);
  float clearR = rn.x > 0.992 ? 0.8 : mix(2.1, 3.1, smoothstep(19.0, 22.0, t)*(1.0 - smoothstep(34.0, 36.0, t)));
  p += d/max(r, 0.02)*clearR*exp(-r*r/(clearR*clearR*1.7))*k;
  return p;
}
vec3 whaleDeform(vec3 lp, float part, float t, out float slope){
  /* the jaw drops as it dives at the lens */
  float J = 0.17*smoothstep(51.0, 53.2, t);
  if (J > 0.0 && lp.x > 79.5) {
    float u = clamp((150.0 - lp.x)/70.5, 0.0, 1.0);
    float ym = -11.0*pow(u, 2.2);
    float a = lp.y < ym ? J : -J*0.16;
    vec2 hinge = vec2(79.5, -11.0), q = lp.xy - hinge;
    lp.xy = hinge + vec2(q.x*cos(a) + q.y*sin(a), -q.x*sin(a) + q.y*cos(a));
  }
  float s = clamp((150.0 - lp.x)/300.0, 0.0, 1.0);
  float ph = lp.x*0.0215 + t*1.85;
  float A = 1.0 + 15.0*pow(s, 2.6);
  lp.y += A*sin(ph) - 2.0*sin(t*1.85 + 1.0);
  slope = A*0.0215*cos(ph);
  float p = floor(part);
  if (p == 2.0) {
    float d = max(-118.0 - lp.x, 0.0);
    lp.y += d*0.42*cos(ph);
    slope += -0.42*cos(ph)*step(lp.x, -118.0);
  }
  if (p == 3.0) {
    float sd = sign(lp.z);
    float u = clamp((abs(lp.z) - 20.0)/38.0, 0.0, 1.0);
    lp.y += sin(t*1.25 - u*1.4)*u*13.0;
    lp.x += cos(t*1.25 - u*1.4)*u*5.0;
    lp.z -= sd*max(0.0, sin(t*1.25))*u*5.0;
  }
  return lp;
}
vec4 quatFrom(vec3 x, vec3 y, vec3 z){
  float tr = x.x + y.y + z.z;
  vec4 q;
  if (tr > 0.0) { float s = sqrt(tr+1.0)*2.0; q = vec4((y.z - z.y)/s, (z.x - x.z)/s, (x.y - y.x)/s, 0.25*s); }
  else if (x.x > y.y && x.x > z.z) { float s = sqrt(1.0 + x.x - y.y - z.z)*2.0; q = vec4(0.25*s, (y.x + x.y)/s, (z.x + x.z)/s, (y.z - z.y)/s); }
  else if (y.y > z.z) { float s = sqrt(1.0 + y.y - x.x - z.z)*2.0; q = vec4((y.x + x.y)/s, 0.25*s, (z.y + y.z)/s, (z.x - x.z)/s); }
  else { float s = sqrt(1.0 + z.z - x.x - y.y)*2.0; q = vec4((z.x + x.z)/s, (z.y + y.z)/s, 0.25*s, (x.y - y.x)/s); }
  return normalize(q);
}
void main(){
  ivec2 id = ivec2(gl_FragCoord.xy);
  vec4 a = texelFetch(tA, id, 0), b = texelFetch(tB, id, 0), fl = texelFetch(tC, id, 0), rn = texelFetch(tD, id, 0);
  float t = uT;
  float tau = t - a.w;
  if (tau < 0.0) { oPos = vec4(a.xyz, 0.0); oQuat = vec4(0,0,0,1); oMisc = vec4(0.0); return; }
  float H = b.z;
  vec3 p = freePos(t, a, b, fl, rn);
  vec3 p2 = freePos(t + 0.05, a, b, fl, rn);
  vec3 vel = p2 - p;
  vec3 fw = normalize(vel + vec3(1e-4, 2e-4, -3e-4));
  vec3 rt = normalize(cross(vec3(0.0,1.0,0.0), fw) + vec3(1e-4,0.0,0.0));
  vec3 up = cross(fw, rt);
  /* orientation waves: the dark bands that run through a murmuration */
  float wv = sin(dot(p, vec3(0.23, 0.31, 0.19)) - t*3.4);
  float roll = 1.05*smoothstep(0.35, 1.0, wv)*smoothstep(18.0, 21.0, t)*(1.0 - smoothstep(39.0, 40.5, t)) + 0.28*sin(t*1.4 + rn.w*6.3);
  up = up*cos(roll) + rt*sin(roll);
  /* leaving the shelf */
  vec3 n = vec3(b.x, 0.0, b.y);
  float lw = smoothstep(0.34, 1.45, tau);
  vec3 F = normalize(mix(vec3(0.0,1.0,0.0), fw, lw) + vec3(0.0, 1e-3, 1e-3));
  vec3 U = normalize(mix(-n, up, lw) + vec3(1e-3));

  float freq = 3.1 + 2.7*rn.z;
  float ph = rn.w*6.2831853 + dot(p, vec3(0.05, 0.08, 0.06))*(1.0 - step(39.0, t));
  float arg = t*freq*6.2831853 + ph;
  float theta = 0.24 + (0.72 + 0.20*smoothstep(38.45, 39.2, t))*sin(arg);
  float thetaP = theta + 0.08 + 0.24*(0.5 + 0.5*sin(arg - 1.4));
  float opened = smoothstep(0.30, 1.05, tau);
  H *= 1.0 - 0.30*smoothstep(1.2, 4.0, tau)*(1.0 - smoothstep(33.0, 35.5, t));
  /* in the open air they read as books from far off */
  H *= 1.0 + 1.7*smoothstep(38.45, 39.0, t);
  theta = mix(1.5708, theta, opened);
  thetaP = mix(1.5708, thetaP, opened);
  p.y -= 0.05*H*sin(arg)*opened;
  float glow = 0.0;
  float tratio = b.w;

  if (t > 40.0) {
    vec4 e = texelFetch(tE, id, 0), fn = texelFetch(tF, id, 0);
    float del = e.w*1.25 + rn.x*0.3;
    float w = smoothstep(40.05 + del, 42.65 + del, t);
    if (w > 0.0) {
      float part = fn.w, pi = floor(part), lum = step(0.25, fract(part));
      float slope;
      vec3 lp = whaleDeform(e.xyz, part, t, slope);
      vec3 wp = (uWhale*vec4(lp, 1.0)).xyz;
      mat3 R = mat3(uWhale);
      vec3 nl = normalize(fn.xyz + vec3(-slope*fn.y, 0.0, 0.0));
      vec3 nW = normalize(R*nl);
      vec3 fW = R*normalize(vec3(1.0, slope, 0.0));
      fW = normalize(fW - nW*dot(fW, nW) + vec3(1e-4));
      vec3 side = normalize(cross(wp - p, vec3(0.0,1.0,0.0)) + vec3(1e-3));
      float arc = sin(w*3.14159265);
      float strand = floor(rn.y*5.0);
      float sa = strand*1.2566 + w*6.5 + t*0.9;
      vec3 side2 = normalize(cross(side, normalize(wp - p + vec3(1e-3))));
      float srad = (30.0 + 9.0*sin(w*9.0 + strand*2.0))*arc;
      vec3 pm = mix(p, wp, w) + (side*cos(sa) + side2*sin(sa))*srad + (rn.xyz - 0.5)*9.0*arc;
      vec3 go = normalize(wp - p + vec3(1e-3));
      F = normalize(mix(F, go, smoothstep(0.0, 0.35, w)));
      F = normalize(mix(F, fW, smoothstep(0.62, 1.0, w)));
      float outerPages = ((pi == 1.0 && rn.x > 0.34) || pi == 6.0 || (pi == 8.0 && rn.z > 0.5)) ? 1.0 : -1.0;
      U = normalize(mix(U, nW*outerPages, smoothstep(0.55, 1.0, w)) + vec3(1e-4));
      /* each one sits like a scale: lifted at one edge and a little askew */
      float set = smoothstep(0.7, 1.0, w);
      float ta = (0.30 + (rn.z - 0.5)*0.36)*set*outerPages;
      vec3 F1 = normalize(F*cos(ta) + U*sin(ta));
      U = normalize(U*cos(ta) - F*sin(ta));
      F = F1;
      vec3 X1 = normalize(cross(U, F) + vec3(1e-5, 0.0, 0.0));
      F = normalize(F + X1*(rn.x - 0.5)*0.55*set);
      p = pm;
      /* covers ripple like scales */
      float s = e.w;
      float rip = pow(max(0.0, sin(s*34.0 - t*4.1 + e.y*0.09 + rn.x*0.8)), 3.0);
      float scaleTheta = (0.12 + 0.70*rip + 0.06*sin(t*5.0 + rn.w*6.0))*outerPages;
      float k = smoothstep(0.6, 1.0, w);
      theta = mix(theta, scaleTheta, k);
      thetaP = mix(thetaP, scaleTheta*0.7 + 0.08*outerPages, k);
      float big = pi == 5.0 ? 1.7 : (pi == 6.0 ? 2.7 : (pi == 8.0 ? 3.8 : 2.4 + 2.0*rn.y*rn.y));
      H = mix(H, big, smoothstep(0.1, 0.9, w));
      /* close to the lens they shrink back to readable books instead of becoming walls */
      float lens = (1.0 - smoothstep(18.0, 105.0, distance(wp, uCamPos)))*smoothstep(49.0, 50.0, t);
      H *= 1.0 - 0.68*lens;
      float beat = 0.42 + 0.62*sin(t*freq*6.2831853*0.6 + rn.w*6.2831853);
      theta = mix(theta, beat, lens);
      thetaP = mix(thetaP, beat + 0.2, lens);
      tratio = mix(tratio, 0.20, w);
      /* bioluminescence and gold */
      float pulse = pow(max(0.0, sin(s*17.0 - t*3.0)), 10.0);
      if (lum > 0.5) glow = (pi == 0.0 ? 0.04 + 1.1*pulse*step(0.5, rn.z) : 0.22 + 1.5*pulse);
      else glow = 0.30*pulse*step(0.68, rn.z);
      if (pi == 5.0) glow = lum > 0.5 ? 1.9 : 0.05;
      if (pi == 6.0) glow = (0.20 + 1.1*pulse)*step(0.45, rn.y);
      if (pi == 8.0) glow = (0.9*step(0.93, rn.z) + 0.02)*smoothstep(49.7, 51.5, t)*exp(-dot(e.yz, e.yz)/150.0);
      glow *= smoothstep(0.7, 1.0, w);

      if (t > 53.5) {
        float d = t - 53.5;
        vec3 dir = normalize(nW + (rn.xyz - 0.5)*1.7 + vec3(0.0, 0.2, 0.0));
        p += dir*(10.0 + 46.0*rn.w)*(1.0 - exp(-2.6*d))/2.6;
        float burst = smoothstep(0.0, 0.14, d);
        theta = mix(theta, -0.5 + 1.2*sin(d*19.0 + rn.z*6.0), burst);
        thetaP = mix(thetaP, 0.9*sin(d*23.0 + rn.x*6.0), burst);
        F = normalize(mix(F, normalize(swirl(rn.xyz*9.0 + d*3.0) + vec3(1e-3)), burst*0.8));
        H *= 1.0 - smoothstep(0.10 + 0.35*rn.x, 0.55 + 0.55*rn.x, d);
        glow *= 1.0 - burst;
      }
    }
    /* never let a book sit on the lens */
    vec3 dc = p - uCamPos;
    float rc = length(dc);
    float R0 = max(H, 0.4)*2.1;
    p += dc/max(rc, 0.02)*R0*exp(-rc*rc/(R0*R0*1.6));
  }
  vec3 X = normalize(cross(U, F) + vec3(1e-5, 0.0, 0.0));
  vec3 Y = cross(F, X);
  oPos = vec4(p, H);
  oQuat = quatFrom(X, Y, F);
  oMisc = vec4(theta, thetaP, tratio, glow);
}`;

let flockRT, flockMat, flockQuad, flockScene;
const orthoCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const FS_VERT = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const uWhaleM = { value: new THREE.Matrix4() };

function buildFlockCompute() {
  flockRT = new THREE.WebGLRenderTarget(FW, FH, { count: 3, type: THREE.FloatType, format: THREE.RGBAFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false });
  flockMat = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader: FS_VERT, fragmentShader: FLOCK_COMPUTE, depthTest: false, depthWrite: false,
    uniforms: {
      tA: { value: flockTex.A }, tB: { value: flockTex.B }, tC: { value: flockTex.C }, tD: { value: flockTex.D }, tE: { value: flockTex.E }, tF: { value: flockTex.F },
      tGuide: { value: flockTex.guide }, uT: { value: 0 }, uCamPos: { value: V3() }, uWhale: uWhaleM,
    },
  });
  flockScene = new THREE.Scene();
  const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), flockMat); q.frustumCulled = false;
  flockScene.add(q);
}
function computeFlock(t, camPos) {
  flockMat.uniforms.uT.value = t;
  flockMat.uniforms.uCamPos.value.copy(camPos);
  renderer.setRenderTarget(flockRT);
  renderer.render(flockScene, orthoCam);
}

/* ---------- the flying book mesh ---------- */
function flyingBookGeometry() {
  const P = [], N = [], K = [], UV = [], idx = [];
  const vert = (x, y, z, nx, ny, nz, kind, side, mid, u, v) => { P.push(x, y, z); N.push(nx, ny, nz); K.push(kind, side, mid); UV.push(u, v); return P.length / 3 - 1; };
  const quad = (c, n, kind, side, mid, uv) => {
    const i = c.map((p, k) => vert(p[0], p[1], p[2], n[0], n[1], n[2], kind, side, mid, uv[k][0], uv[k][1]));
    idx.push(i[0], i[1], i[2], i[0], i[2], i[3]);
  };
  const UQ = [[0, 0], [1, 0], [1, 1], [0, 1]];
  for (const side of [-1, 1]) {
    /* cover board: kind 1. x 0..1 across, y 0 = outer, 1 = inner */
    quad([[0, 1, -0.5], [1, 1, -0.5], [1, 1, 0.5], [0, 1, 0.5]], [0, 1, 0], 1, side, 1, UQ);
    quad([[0, 0, -0.5], [1, 0, -0.5], [1, 0, 0.5], [0, 0, 0.5]], [0, -1, 0], 1, side, 0, UQ);
    quad([[1, 0, -0.5], [1, 1, -0.5], [1, 1, 0.5], [1, 0, 0.5]], [1, 0, 0], 1, side, 6, UQ);
    quad([[0, 0, 0.5], [1, 0, 0.5], [1, 1, 0.5], [0, 1, 0.5]], [0, 0, 1], 1, side, 6, UQ);
    quad([[0, 0, -0.5], [1, 0, -0.5], [1, 1, -0.5], [0, 1, -0.5]], [0, 0, -1], 1, side, 6, UQ);
    /* page block half: kind 2 */
    quad([[0, 1, -0.47], [1, 1, -0.47], [1, 1, 0.47], [0, 1, 0.47]], [0, 1, 0], 2, side, 2, UQ);
    quad([[1, 0, -0.47], [1, 1, -0.47], [1, 1, 0.47], [1, 0, 0.47]], [1, 0, 0], 2, side, 3, [[0, 0], [0, 1], [1, 1], [1, 0]]);
    quad([[0, 0, 0.47], [1, 0, 0.47], [1, 1, 0.47], [0, 1, 0.47]], [0, 0, 1], 2, side, 3, UQ);
    quad([[0, 0, -0.47], [1, 0, -0.47], [1, 1, -0.47], [0, 1, -0.47]], [0, 0, -1], 2, side, 3, UQ);
  }
  /* loose leaves fanning between the halves: kind 3, side = fraction */
  for (const f2 of [0.14, 0.3, 0.46, 0.62, 0.8]) {
    const SEG = 3, rows = [];
    for (let s = 0; s <= SEG; s++) { const x = s / SEG; rows.push([vert(x, 0, -0.46, 0, 1, 0, 3, f2, 5, x, 0), vert(x, 0, 0.46, 0, 1, 0, 3, f2, 5, x, 1)]); }
    for (let s = 0; s < SEG; s++) idx.push(rows[s][0], rows[s + 1][0], rows[s + 1][1], rows[s][0], rows[s + 1][1], rows[s][1]);
  }
  /* rounded spine: kind 0, x = 0..1 around the curve */
  {
    const SEG = 5, rows = [];
    for (let s = 0; s <= SEG; s++) { const x = s / SEG; rows.push([vert(x, 0, -0.5, 0, -1, 0, 0, 0, 4, x, 0), vert(x, 0, 0.5, 0, -1, 0, 0, 0, 4, x, 1)]); }
    for (let s = 0; s < SEG; s++) idx.push(rows[s][0], rows[s + 1][0], rows[s + 1][1], rows[s][0], rows[s + 1][1], rows[s][1]);
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('aKind', new THREE.Float32BufferAttribute(K, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2));
  g.setIndex(idx);
  return g;
}

const GLSL_BOOKPOSE = /* glsl */`
vec3 qrot(vec4 q, vec3 v){ return v + 2.0*cross(q.xyz, cross(q.xyz, v) + q.w*v); }
/* H = 1 units: spine along z, covers hinge about z */
void bookPose(vec3 pos, vec3 nor, vec3 kind, float theta, float thetaP, float T, float seed, float time, out vec3 p, out vec3 n){
  float W = 0.70, cth = 0.030, h = max(T*0.5, 0.045);
  int k = int(kind.x + 0.5);
  if (k == 1 || k == 2) {
    float side = kind.y;
    float beta = k == 1 ? theta : max(thetaP, theta + 0.035);
    float x = pos.x*(k == 1 ? W : W*0.935);
    float y = k == 1 ? (pos.y - 1.0)*cth : pos.y*h*0.92;
    float cb = cos(beta), sb = sin(beta);
    float bend = -0.16*sin(2.0*theta)*pos.x*pos.x*step(theta, 1.4);
    p = vec3(side*(h + x*cb - y*sb), x*sb + y*cb + bend*W, pos.z);
    n = vec3(side*(nor.x*cb - nor.y*sb), nor.x*sb + nor.y*cb, nor.z);
  } else if (k == 3) {
    float fr = kind.y;
    float a0 = max(thetaP, theta + 0.035) + 0.09;
    float a1 = 3.14159265 - a0;
    float alpha = mix(a0, a1, fr) + 0.20*sin(time*21.0 + fr*17.0 + seed*40.0)*clamp((a1 - a0)*0.8, 0.0, 1.0);
    float curlk = (fr - 0.5)*0.9*clamp((a1 - a0), 0.0, 1.0);
    float r = pos.x*W*0.90;
    float al = alpha + curlk*pos.x*pos.x;
    p = vec3(cos(al)*r + h*(0.5 - fr)*1.4, sin(al)*r + h*0.35, pos.z);
    float dl = alpha + 2.0*curlk*pos.x;
    n = vec3(-sin(dl), cos(dl), 0.0);
  } else {
    float phi = pos.x*3.14159265;
    float hh = h + cth*0.8;
    p = vec3(cos(phi)*hh, -sin(phi)*hh*0.42 - cth*0.35, pos.z);
    n = normalize(vec3(cos(phi)*0.42, -sin(phi), 0.0));
  }
}`;

const BOOK_VERT = /* glsl */`
attribute vec3 aKind;
uniform sampler2D tPos, tQuat, tMisc, tD, tF, tG;
uniform float uTime;
uniform vec3 uCam;
uniform mat4 uWhale;
flat varying float vInner;
varying vec3 vP; varying vec3 vN; varying vec2 vUv; flat varying int vMid; flat varying vec4 vBook; flat varying vec2 vGlow;
${GLSL_BOOKPOSE}
void main(){
  ivec2 id = ivec2(gl_InstanceID % ${FW}, gl_InstanceID / ${FW});
  vec4 ps = texelFetch(tPos, id, 0);
  if (ps.w <= 0.0005) { gl_Position = vec4(2.0,2.0,2.0,1.0); return; }
  /* skip loose leaves when a book is only a few pixels wide */
  if (aKind.x > 2.5 && distance(ps.xyz, uCam) > ps.w*150.0) { gl_Position = vec4(2.0,2.0,2.0,1.0); return; }
  vec4 q = texelFetch(tQuat, id, 0), ms = texelFetch(tMisc, id, 0);
  vec4 rn = texelFetch(tD, id, 0), gd = texelFetch(tG, id, 0), fn = texelFetch(tF, id, 0);
  vec3 p, n;
  bookPose(position, normal, aKind, ms.x, ms.y, ms.z, rn.w, uTime, p, n);
  p = qrot(q, p*ps.w) + ps.xyz;
  n = qrot(q, n);
  vP = p; vN = n; vUv = uv; vMid = int(aKind.z + 0.5);
  vBook = vec4(gd.x, gd.y, gd.z, uTime > 40.5 ? fn.w : -1.0);
  vGlow = vec2(ms.w, clamp((uTime - 40.6)/2.2, 0.0, 1.0));
  vInner = 0.0;
  if (uTime > 48.0 && floor(fn.w) != 2.0 && floor(fn.w) != 3.0) {
    float facing = dot(normalize(mat3(uWhale)*fn.xyz), normalize(uCam - ps.xyz));
    vInner = floor(fn.w) == 8.0 ? 1.0 : smoothstep(0.05, -0.35, facing);
  }
  gl_Position = projectionMatrix*viewMatrix*vec4(p, 1.0);
}`;

const GLSL_BOOKSKIN = /* glsl */`
float lineCov(float d, float c, float w){
  float fw = max(fwidth(d), 1e-5);
  float cov = clamp((w - abs(d - c))/fw + 0.5, 0.0, 1.0);
  return cov*clamp(2.0*w/fw, 0.25, 1.0);
}
float coverTool(vec2 uv){
  float ex = min(uv.x, 1.0 - uv.x)*0.70, ez = min(uv.y, 1.0 - uv.y);
  float d = min(ex, ez);
  float g = lineCov(d, 0.055, 0.0075) + lineCov(d, 0.088, 0.0033);
  float dm = abs(uv.x - 0.5)*0.70 + abs(uv.y - 0.5);
  g += lineCov(dm, 0.155, 0.0065) + lineCov(dm, 0.118, 0.003);
  float cr = length(vec2((uv.x - 0.5)*0.70, uv.y - 0.5));
  g += clamp((0.036 - cr)/max(fwidth(cr),1e-5) + 0.5, 0.0, 1.0);
  float cc = length(vec2(ex - 0.12, ez - 0.12));
  g += clamp((0.022 - cc)/max(fwidth(cc),1e-5) + 0.5, 0.0, 1.0);
  return clamp(g, 0.0, 1.0);
}`;

const BOOK_FRAG = /* glsl */`
layout(location=0) out highp vec4 outColor;
uniform sampler2D uSpine;
varying vec3 vP; varying vec3 vN; varying vec2 vUv; flat varying int vMid; flat varying vec4 vBook; flat varying vec2 vGlow;
flat varying float vInner;
${GLSL_NOISE}
${GLSL_MOON}
${GLSL_LIGHT}
${GLSL_EXT}
${GLSL_PALETTE}
${GLSL_BOOKSKIN}
void main(){
  vec3 V = normalize(cameraPosition - vP);
  vec3 N = normalize(vN);
  if (dot(N, V) < 0.0) N = -N;
  float seed = vBook.z;
  vec3 leather = leatherColor(vBook.x)*(0.72 + 0.62*fract(seed*7.31))*1.35;
  float grain = texture(uNoise, vUv*vec2(1.3,1.8) + seed*7.0).g;
  vec3 alb = leather*(0.72 + 0.56*grain);
  float rough = 0.42, metal = 0.0, gilt = 0.0;
  vec3 paper = vec3(0.55, 0.44, 0.27)*(0.78 + 0.40*fract(seed*3.1));
  float trans = 0.0;
  if (vMid == 0) {
    gilt = coverTool(vUv)*(0.6 + 0.4*fract(seed*5.13));
    alb = mix(alb, vec3(0.30,0.18,0.085), clamp((texture(uNoise, vUv*0.8 + seed).a*1.8 - 1.05)*smoothstep(0.09, 0.0, min(min(vUv.x, 1.0-vUv.x), min(vUv.y, 1.0-vUv.y))), 0.0, 1.0));
  } else if (vMid == 1) {
    float m = texture(uNoise, vUv*1.7 + seed*3.0 + texture(uNoise, vUv*0.9).r).a;
    alb = mix(leather*1.2, mix(vec3(0.20,0.07,0.04), vec3(0.28,0.20,0.09), m), step(0.07, min(vUv.x, min(vUv.y, 1.0-vUv.y))));
    rough = 0.6;
  } else if (vMid == 2) {
    alb = paper*(0.60 + 0.40*smoothstep(0.0, 0.35, vUv.x))*(0.9 + 0.2*grain);
    rough = 0.85;
  } else if (vMid == 3) {
    float s = vUv.y*46.0;
    float str = 0.5 + 0.5*sin(s*6.2831853);
    str = mix(0.5, str, clamp(1.0 - fwidth(s)*1.8, 0.0, 1.0));
    alb = paper*(0.70 + 0.42*str);
    gilt = step(0.82, fract(seed*13.7))*0.8;
    rough = 0.7;
  } else if (vMid == 4) {
    vec2 auv = vec2((vBook.y + clamp(vUv.x, 0.03, 0.97))/16.0, vUv.y);
    vec3 a = texture(uSpine, auv).rgb;
    gilt = a.r*(0.5 + 0.5*fract(seed*5.13));
    alb = mix(alb, vec3(0.12,0.018,0.012), a.b*0.7);
    alb *= 0.65 + 0.7*a.g;
  } else if (vMid == 5) {
    alb = paper*1.08*(0.9 + 0.2*grain);
    rough = 0.9; trans = 1.0;
  } else {
    alb = leather*0.8;
    gilt = lineCov(vUv.y, 0.5, 0.12)*0.35;
  }
  alb = mix(alb, GOLD*0.85, gilt); metal = gilt; rough = mix(rough, 0.24, gilt);

  /* whale skin: slate-blue backs, pale grooved belly */
  float whaleK = 0.0;
  if (vBook.w >= 0.0) {
    whaleK = vGlow.y;
    float pi = floor(vBook.w);
    float lum = dot(alb, vec3(0.35,0.5,0.15));
    float vary = 0.45 + 1.15*fract(seed*5.7);
    if (pi == 8.0) {
      alb = mix(alb, leather*0.22, whaleK);
    } else if (pi != 1.0 && pi != 6.0 && pi != 5.0) {
      if (vMid == 0 || vMid == 4 || vMid == 6) {
        vec3 slate = mix(vec3(0.035,0.075,0.150), vec3(0.130,0.215,0.330), fract(seed*9.1)) + leather*0.22;
        slate = mix(slate, leather*vec3(0.85,0.9,1.15), step(0.74, fract(seed*11.3)));
        alb = mix(alb, mix(slate, GOLD*0.9, gilt), whaleK*0.92);
      } else alb = mix(alb, vec3(0.13,0.18,0.27)*vary, whaleK*0.8);
      if (pi == 7.0) alb *= mix(1.0, 0.30, whaleK);
    } else if (pi == 1.0 || pi == 6.0) {
      alb = mix(alb, vec3(0.30,0.37,0.50)*vary*(0.5 + 0.8*lum) + GOLD*gilt*0.4, whaleK*0.75);
    } else {
      alb = mix(alb, fract(vBook.w) > 0.25 ? GOLD : GOLD*0.22, whaleK); metal = whaleK; rough = 0.25;
    }
  }

  float ext = smoothstep(40.0, 50.0, vP.y);
  vec3 col = vec3(0.0);
  if (ext < 1.0) {
    vec3 c = shadeInterior(vP, N, V, alb, rough, metal, 1.0);
    /* leaves let candlelight through */
    if (trans > 0.0) { vec3 Ld; float dn; vec3 irr = candleField(vP, Ld, dn); c += alb*irr*0.28; }
    c += alb*vec3(0.018,0.016,0.020);
    /* candle glow rising from below, strobing over the flapping covers; moonlight from the vault */
    float strobe = 0.72 + 0.45*sin(uTime*9.0 + dot(vP, vec3(1.7,0.9,1.3)));
    float lowk = exp(-max(vP.y - 3.0, 0.0)/22.0);
    float flying = smoothstep(16.0, 20.5, uTime);
    c += alb*vec3(1.0,0.52,0.22)*(0.05 + 0.22*max(-N.y, 0.0) + 0.06*abs(N.x))*lowk*strobe*(0.35 + 0.65*flying);
    c += alb*MOONCOL*(0.03 + 0.22*max(dot(N,uMoon), 0.0))*smoothstep(3.0, 13.0, vP.y)*flying;
    c += vec3(0.030,0.055,0.125)*pow(1.0 - clamp(abs(dot(N,V)), 0.0, 1.0), 3.0)*flying;
    col += interiorFog(c, vP)*(1.0 - ext);
  }
  if (ext > 0.0) {
    vec3 c = shadeExterior(vP, N, V, alb*(whaleK > 0.5 ? 1.0 : 0.55), rough, metal);
    /* warm spill from the broken library below */
    vec2 rel = vP.xz - vec2(0.0,-124.0);
    float below = exp(-dot(rel,rel)/1800.0)*exp(-max(vP.y - 42.0, 0.0)/22.0);
    c += alb*vec3(1.0,0.50,0.18)*below*(0.65 + 0.85*max(-N.y, 0.0));
    if (trans > 0.0) c += alb*vec3(0.10,0.16,0.30)*0.5;
    col += exteriorFog(c, vP)*ext*(1.0 - 0.90*vInner);
  }
  if (vBook.w >= 0.0) {
    float wink = pow(max(0.0, sin(uTime*(1.6 + 2.2*fract(seed*17.0)) + seed*97.0)), 40.0)*step(0.87, fract(seed*29.0));
    col += vec3(1.0,0.70,0.28)*wink*3.0*whaleK*(1.0 - vInner);
  }
  if (vBook.w >= 8.0 && vBook.w < 9.0) {
    float k = whaleK*smoothstep(49.7, 52.0, uTime)*(0.35 + 0.65*abs(dot(N, V)));
    col += alb*vec3(1.0,0.52,0.20)*k*(vMid == 3 || vMid == 2 || vMid == 5 ? 0.9 : 2.4)*(0.25 + 0.75*fract(seed*19.0));
    if (vMid == 3 || vMid == 2 || vMid == 5) col += vec3(0.020,0.012,0.006)*k*fract(seed*23.0);
  }
  float g = vGlow.x;
  if (g > 0.0) {
    float pi = floor(vBook.w);
    vec3 gc = (pi == 5.0) ? vec3(1.0,0.80,0.42) : (pi == 8.0 ? vec3(1.0,0.48,0.14) : vec3(0.16,0.72,1.0));
    float where = vMid == 3 ? 1.0 : (vMid == 2 || vMid == 5 ? 0.55 : 0.22 + gilt);
    col += gc*g*where*0.95;
  }
  outColor = vec4(col, 1.0);
}`;

let flockMesh;
function buildFlockMesh(spineTex) {
  const g = flyingBookGeometry();
  g.instanceCount = NB;
  const m = mat({
    vertexShader: BOOK_VERT, fragmentShader: BOOK_FRAG, side: THREE.DoubleSide,
    uniforms: {
      tPos: { value: flockRT.textures[0] }, tQuat: { value: flockRT.textures[1] }, tMisc: { value: flockRT.textures[2] },
      tD: { value: flockTex.D }, tF: { value: flockTex.F }, tG: { value: flockTex.G }, uSpine: { value: spineTex }, uWhale: uWhaleM,
    },
  });
  flockMesh = new THREE.Mesh(g, m);
  flockMesh.frustumCulled = false;
  scene.add(flockMesh);
}

/* ---------- far-field flecks: "millions" ---------- */
let sprites;
function buildSprites() {
  const N = NB * 6;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
  const m = mat({
    uniforms: { tPos: { value: flockRT.textures[0] }, tF: { value: flockTex.F }, uAmt: { value: 0 }, uFov: { value: 1 } },
    vertexShader: /* glsl */`
      precision highp sampler3D;
      uniform sampler2D tPos, tF; uniform float uAmt, uFov, uPx, uTime; uniform vec3 uCam;
      uniform highp sampler3D uLF; uniform vec3 uLFMin, uLFInv;
      varying vec3 vC;
      ${GLSL_NOISE}
      void main(){
        int j = gl_VertexID; int b = j % ${NB};
        ivec2 id = ivec2(b % ${FW}, b / ${FW});
        vec4 ps = texelFetch(tPos, id, 0);
        vec3 h = hash33(vec3(float(j)*0.137, float(j/${NB})*7.1 + 1.0, float(b)*0.071));
        float keep = hash11(float(j)*0.0173);
        if (ps.w <= 0.0005 || keep > uAmt) { gl_Position = vec4(2.0,2.0,2.0,1.0); gl_PointSize = 0.0; return; }
        float outside = smoothstep(40.0, 52.0, ps.y);
        float whale = smoothstep(42.0, 44.0, uTime);
        float rad = mix(mix(2.2, 9.0, outside), 7.0, whale);
        vec3 off = (h - 0.5)*2.0*rad*(0.35 + 0.65*hash11(float(j)*0.31));
        off += vec3(sin(uTime*1.7 + h.x*30.0), cos(uTime*1.3 + h.y*30.0), sin(uTime*1.1 + h.z*30.0))*rad*0.18;
        vec3 p = ps.xyz + off;
        if (outside < 0.5) { p.x = clamp(p.x, -7.7, 7.7); if (p.z < -102.0) p.x = ps.x + off.x; p.y = clamp(p.y, 1.8, 40.0); }
        p += normalize(p - uCam)*rad*1.6*whale*outside;
        float d = distance(p, uCam);
        float near = smoothstep(13.0, 22.0, d);
        if (near < hash11(float(j)*0.77)) { gl_Position = vec4(2.0,2.0,2.0,1.0); gl_PointSize = 0.0; return; }
        vec3 uvw = (p - uLFMin)*uLFInv;
        vec3 irr = texture(uLF, uvw).rgb;
        vec3 cin = vec3(0.020,0.010,0.006) + irr*vec3(0.12,0.060,0.028)*(0.4 + h.x*1.4);
        vec3 cout = mix(vec3(0.030,0.052,0.100), vec3(0.18,0.30,0.55), pow(h.y, 4.0))*(1.0 - 0.45*whale);
        float glint = pow(max(0.0, sin(uTime*(2.0 + h.z*3.0) + h.x*50.0)), 30.0)*step(0.86, h.y);
        cout += glint*vec3(1.4,1.0,0.5)*whale;
        vC = mix(cin, cout, outside);
        gl_Position = projectionMatrix*viewMatrix*vec4(p, 1.0);
        float size = mix(0.16, mix(0.7, 0.6, whale), outside);
        gl_PointSize = clamp(size*uPx*uFov/d, 1.0, 5.0*uPx/1080.0);
      }`,
    fragmentShader: `layout(location=0) out highp vec4 outColor; varying vec3 vC; void main(){ vec2 c = gl_PointCoord - 0.5; if (abs(c.x) + abs(c.y)*1.4 > 0.55) discard; outColor = vec4(vC, 1.0); }`,
  });
  sprites = new THREE.Points(g, m);
  sprites.frustumCulled = false;
  scene.add(sprites);
}
