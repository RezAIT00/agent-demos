// ------------------------------------------------------------------ fallen log and bivouac geometry
const LOG_Y = 19.2, LOG_R = 5.1;
const logRadius = (x, phi) => LOG_R * (1 + 0.055 * fbm3(x * 0.19, Math.cos(phi) * 1.9, Math.sin(phi) * 1.9, 4) * 2 + 0.018 * noise3(x * 0.9, Math.cos(phi) * 6, Math.sin(phi) * 6));
// phi = 0 is the underside, positive phi turns toward the camera (+z)
function logPoint(x, phi, lift, out) {
  const r = logRadius(x, phi) + lift;
  out[0] = x; out[1] = LOG_Y - r * Math.cos(phi) + x * 0.012; out[2] = r * Math.sin(phi);
  return out;
}

const BIV_TOP = 14.75, BIV_BOT = 1.9, BIV_H = BIV_TOP - BIV_BOT;
const BIV_RX = [[0, 8.9], [0.08, 7.0], [0.19, 5.9], [0.34, 6.7], [0.52, 7.55], [0.70, 7.0], [0.84, 5.2], [0.94, 3.0], [1.0, 0.25]];
const BIV_RZ = [[0, 3.9], [0.08, 3.7], [0.19, 4.0], [0.34, 5.2], [0.52, 6.0], [0.70, 5.45], [0.84, 3.95], [0.94, 2.2], [1.0, 0.2]];
const GTH = 160, GV = 120;
const bivGrid = new Float32Array((GTH + 1) * (GV + 1) * 6); // position and normal
const bivCx = v => 0.55 * Math.sin(v * 3.4) - 0.15;
const bivY = v => BIV_TOP - v * BIV_H;
function bivLump(th, v) {
  const c = Math.cos(th), s = Math.sin(th);
  const ropes = Math.pow(Math.abs(Math.sin(th * 6.5 + 3.2 * noise3(c * 1.4, v * 2.6, s * 1.4))), 0.5) - 0.65;
  const folds = Math.sin(th * 11 + 4.0 * noise3(c * 2.1 + 9, v * 1.7, s * 2.1));
  return 1 + 0.17 * fbm3(c * 2.3 + 4, v * 6.1, s * 2.3, 4) * 1.6 + (0.17 * ropes + 0.045 * folds) * smooth(0.06, 0.35, v) + 0.035 * noise3(c * 9, v * 24, s * 9);
}
function bivSurfExact(th, v) {
  const l = bivLump(th, v);
  return [bivCx(v) + spline1(BIV_RX, v) * l * Math.cos(th), bivY(v) - 0.5 * noise3(Math.cos(th) * 3, v * 3, Math.sin(th) * 3) * smooth(0.5, 1, v), spline1(BIV_RZ, v) * l * Math.sin(th)];
}
(() => {
  const P = [];
  for (let j = 0; j <= GV; j++) for (let i = 0; i <= GTH; i++) P.push(bivSurfExact(i / GTH * TAU, j / GV));
  for (let j = 0; j <= GV; j++) for (let i = 0; i <= GTH; i++) {
    const at = (a, b) => P[clamp(b, 0, GV) * (GTH + 1) + ((a + GTH) % GTH)];
    const p = P[j * (GTH + 1) + i], a = at(i + 1, j), b = at(i - 1, j), c = at(i, j + 1), d = at(i, j - 1);
    const t1 = [a[0] - b[0], a[1] - b[1], a[2] - b[2]], t2 = [c[0] - d[0], c[1] - d[1], c[2] - d[2]];
    let n = [t1[1] * t2[2] - t1[2] * t2[1], t1[2] * t2[0] - t1[0] * t2[2], t1[0] * t2[1] - t1[1] * t2[0]];
    const th = i / GTH * TAU, out = [Math.cos(th), 0, Math.sin(th)];
    if (n[0] * out[0] + n[1] * 0 + n[2] * out[2] < 0) n = n.map(x => -x);
    const l = Math.hypot(...n) || 1;
    bivGrid.set([p[0], p[1], p[2], n[0] / l, n[1] / l, n[2] / l], (j * (GTH + 1) + i) * 6);
  }
})();
// fast lookup: writes position (0..2) and normal (3..5)
function bivSurf(th, v, out) {
  const u = fract(th / TAU) * GTH, w = clamp(v) * (GV - 0.0001);
  const i = u | 0, j = w | 0, a = u - i, b = w - j;
  const k00 = (j * (GTH + 1) + i) * 6, k10 = k00 + 6, k01 = k00 + (GTH + 1) * 6, k11 = k01 + 6;
  for (let d = 0; d < 6; d++) out[d] = lerp(lerp(bivGrid[k00 + d], bivGrid[k10 + d], a), lerp(bivGrid[k01 + d], bivGrid[k11 + d], a), b);
  return out;
}
// signed distance estimate to the bivouac (negative inside)
function sdBiv(x, y, z) {
  const v = (BIV_TOP - y) / BIV_H;
  if (v < 0) return (-v) * BIV_H + 0.02;
  if (v > 1) return (v - 1) * BIV_H + 0.02;
  const rx = spline1(BIV_RX, v), rz = spline1(BIV_RZ, v);
  const qx = (x - bivCx(v)) / rx, qz = z / rz, r = Math.hypot(qx, qz);
  const th = Math.atan2(qz, qx);
  return (r - bivLump(th, v)) * Math.min(rx, rz);
}
// front surface depth at (x, y)
function bivFrontZ(x, y) {
  const v = clamp((BIV_TOP - y) / BIV_H, 0.001, 0.999);
  const rx = spline1(BIV_RX, v), rz = spline1(BIV_RZ, v), c = clamp((x - bivCx(v)) / rx, -0.97, 0.97);
  const th = Math.acos(c);
  return rz * bivLump(th, v) * Math.sin(th);
}

// ---------------- the cut-away: a window in the front wall, with chambers and galleries behind it
const FACE_Z = 1.05;
const WIN = { x: 0.05, y: 7.35, rx: 6.05, ry: 4.75 };
const FLARE = 0.05; // window radius gained per unit of depth in front of the cut face
// positive once the window has swept past a point (same expression as the core shader's clip)
const opened = (open, rawE, z) => open * (1.045 + FLARE * Math.max(0, z - FACE_Z)) - rawE;
const winE = (x, y) => Math.hypot((x - WIN.x) / WIN.rx, (y - WIN.y) / WIN.ry) * (1 + 0.075 * noise2(Math.atan2(y - WIN.y, x - WIN.x) * 3.1, 2.7));
const CHAMBERS = [
  { c: [0.35, 6.35, FACE_Z - 0.5], r: [2.55, 1.66, 1.85], kind: 'queen' },
  { c: [-2.95, 9.15, FACE_Z - 0.42], r: [1.78, 1.12, 1.35], kind: 'brood' },
  { c: [1.35, 10.3, FACE_Z - 0.45], r: [1.08, 0.78, 1.1], kind: 'eggs' },
  { c: [3.05, 3.95, FACE_Z - 0.42], r: [1.76, 1.05, 1.42], kind: 'brood' },
  { c: [-3.95, 5.15, FACE_Z - 0.48], r: [1.2, 0.9, 1.2], kind: 'pupae' },
  { c: [3.95, 8.15, FACE_Z - 0.45], r: [1.02, 0.78, 1.05], kind: 'brood' },
];
const TUNNELS = [
  [[-1.55, 7.05], [-2.1, 7.9], [-2.55, 8.75]], [[0.85, 7.7], [0.55, 8.75], [1.1, 9.85]], [[1.95, 5.2], [2.35, 4.6], [2.7, 4.25]], [[-1.7, 5.85], [-2.55, 5.4], [-3.3, 5.2]],
  [[-4.0, 9.35], [-4.9, 9.95], [-5.4, 10.6], [-6.5, 10.8]], [[4.45, 8.25], [5.3, 9.0], [6.6, 9.1]], [[-4.55, 4.95], [-5.4, 5.8], [-6.6, 6.1]], [[0.0, 5.0], [-0.85, 3.95], [-0.05, 3.0], [-0.55, 2.05]],
  [[4.35, 3.95], [5.25, 5.0], [6.5, 5.25]], [[-0.35, 7.8], [-1.15, 9.0], [-0.55, 10.45], [-0.3, 11.5], [0.1, 12.9]], [[1.9, 10.05], [2.95, 9.55], [3.55, 8.65]], [[2.65, 6.65], [3.7, 6.25], [4.65, 6.85], [4.35, 7.7]],
  [[-3.6, 8.5], [-4.35, 7.45], [-3.75, 6.35], [-3.95, 5.7]],
].map((pts, i) => ({ pts: pts.map((p, k) => [p[0], p[1], FACE_Z - 0.26 - 0.22 * Math.sin((k + i) * 1.9)]), r: i === 9 || i === 11 || i === 12 ? 0.45 : 0.55 }));
function sdCavity(x, y, z) {
  let d = 1e9;
  for (const ch of CHAMBERS) {
    const qx = (x - ch.c[0]) / ch.r[0], qy = (y - ch.c[1]) / ch.r[1], qz = (z - ch.c[2]) / ch.r[2];
    const k = Math.hypot(qx, qy, qz);
    d = Math.min(d, (k - 1) * Math.min(ch.r[0], ch.r[1], ch.r[2]));
  }
  for (const t of TUNNELS) {
    for (let i = 0; i < t.pts.length - 1; i++) {
      const a = t.pts[i], b = t.pts[i + 1];
      const abx = b[0] - a[0], aby = b[1] - a[1], abz = b[2] - a[2];
      const h = clamp(((x - a[0]) * abx + (y - a[1]) * aby + (z - a[2]) * abz) / (abx * abx + aby * aby + abz * abz));
      d = Math.min(d, Math.hypot(x - a[0] - abx * h, y - a[1] - aby * h, z - a[2] - abz * h) - t.r);
    }
  }
  return d;
}
// solid part of the opened nest (negative = made of ants)
function sdOpened(x, y, z) {
  const wall = sdBiv(x, y, z);
  const e = winE(x, y);
  const removed = Math.max(FACE_Z + 0.1 * noise3(x * 1.3, y * 1.3, 0.5) - z, (e - 1 - FLARE * Math.max(0, z - FACE_Z)) * Math.min(WIN.rx, WIN.ry));
  const cav = sdCavity(x, y, z) + 0.13 * noise3(x * 1.9, y * 1.9, z * 1.9) + 0.05 * noise3(x * 5.2, y * 5.2, z * 5.2);
  return Math.max(wall, -removed, -cav);
}

// naive surface nets over a signed distance function
function surfaceNets(f, lo, hi, cell) {
  const nx = Math.ceil((hi[0] - lo[0]) / cell) + 1, ny = Math.ceil((hi[1] - lo[1]) / cell) + 1, nz = Math.ceil((hi[2] - lo[2]) / cell) + 1;
  const val = new Float32Array(nx * ny * nz);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) val[(k * ny + j) * nx + i] = f(lo[0] + i * cell, lo[1] + j * cell, lo[2] + k * cell);
  const vid = new Int32Array(nx * ny * nz).fill(-1), pos = [], idx = [];
  const corners = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]];
  const edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const cv = new Float64Array(8);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let mask = 0;
    for (let c = 0; c < 8; c++) { cv[c] = val[((k + corners[c][2]) * ny + j + corners[c][1]) * nx + i + corners[c][0]]; if (cv[c] < 0) mask |= 1 << c; }
    if (mask === 0 || mask === 255) continue;
    let sx = 0, sy = 0, sz = 0, n = 0;
    for (const [a, b] of edges) {
      if ((cv[a] < 0) === (cv[b] < 0)) continue;
      const t = cv[a] / (cv[a] - cv[b]);
      sx += corners[a][0] + (corners[b][0] - corners[a][0]) * t; sy += corners[a][1] + (corners[b][1] - corners[a][1]) * t; sz += corners[a][2] + (corners[b][2] - corners[a][2]) * t; n++;
    }
    vid[(k * ny + j) * nx + i] = pos.length / 3;
    pos.push(lo[0] + (i + sx / n) * cell, lo[1] + (j + sy / n) * cell, lo[2] + (k + sz / n) * cell);
  }
  const stride = [1, nx, nx * ny];
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const base = (k * ny + j) * nx + i;
    for (let axis = 0; axis < 3; axis++) {
      if ((axis === 0 && i >= nx - 2) || (axis === 1 && j >= ny - 2) || (axis === 2 && k >= nz - 2)) continue;
      const a = val[base] < 0, b = val[base + stride[axis]] < 0;
      if (a === b) continue;
      const u = stride[(axis + 1) % 3], v = stride[(axis + 2) % 3];
      const q = [vid[base - u - v], vid[base - v], vid[base], vid[base - u]];
      if (q.some(x => x < 0)) continue;
      if (a) idx.push(q[0], q[1], q[2], q[0], q[2], q[3]); else idx.push(q[0], q[2], q[1], q[0], q[3], q[2]);
    }
  }
  return { pos, idx };
}
const sdGrad = (f, x, y, z, e = 0.07) => {
  const g = [f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)];
  const l = Math.hypot(...g) || 1; return [g[0] / l, g[1] / l, g[2] / l];
};

// ---------------- the dark core that closes every gap behind the outermost ants
const CORE_VERT = /* glsl */`
attribute float aTime;
uniform vec2 uSquish;
varying vec3 vWorld; varying vec3 vNrm; varying vec3 vObj; varying float vT;
void main(){
  vec3 p = position*vec3(uSquish.x, 1.0, uSquish.y);
  vObj = position; vWorld = p; vNrm = normal/vec3(uSquish.x, 1.0, uSquish.y); vT = aTime;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`;
const CORE_FRAG = /* glsl */`
${GLSL_NOISE}
${GLSL_LIGHT}
uniform float uTau, uOpen, uClip, uShade;
varying vec3 vWorld; varying vec3 vNrm; varying vec3 vObj; varying float vT;
float winE(vec2 p){ return length((p - vec2(${WIN.x.toFixed(3)}, ${WIN.y.toFixed(3)}))/vec2(${WIN.rx.toFixed(3)}, ${WIN.ry.toFixed(3)})); }
void main(){
  if (vT > uTau) discard;
  if (uClip > 0.5 && vObj.z > ${(FACE_Z - 0.55).toFixed(3)} && winE(vObj.xy) < uOpen*(1.045 + ${FLARE.toFixed(3)}*max(0.0, vObj.z - ${FACE_Z.toFixed(3)})) + (vnoise3(vObj*2.3) - 0.5)*0.05 - 0.012) discard;
  vec3 N = normalize(vNrm); if (!gl_FrontFacing) N = -N;
  vec3 V = normalize(cameraPosition - vWorld);
  // reads as ants packed deeper in the mass: elongated lumps, dark crevices, small glints
  vec3 q = vObj*vec3(6.8, 4.6, 6.8);
  q += (vec3(vnoise3(vObj*3.1), vnoise3(vObj*3.1 + 7.0), vnoise3(vObj*3.1 + 13.0)) - 0.5)*2.2;
  float a = vnoise3(q), b = vnoise3(q*2.2 + 4.0);
  float lump = smoothstep(0.30, 0.78, a*0.68 + b*0.32);
  Surf s;
  s.albedo = mix(vec3(0.006, 0.002, 0.001), vec3(0.092, 0.029, 0.009), lump)*uShade;
  s.rough = 0.62; s.f0 = 0.022; s.ao = (0.25 + 0.75*lump)*0.42; s.trans = vec3(0.0); s.sheen = vec3(0.025, 0.012, 0.005)*lump; s.wrap = 0.1;
  vec3 g = vec3(vnoise3(q + vec3(0.35, 0.0, 0.0)) - a, vnoise3(q + vec3(0.0, 0.35, 0.0)) - a, vnoise3(q + vec3(0.0, 0.0, 0.35)) - a);
  vec3 Nb = normalize(N - (g - N*dot(g, N))*2.4);
  gl_FragColor = vec4(shadeSurf(s, vWorld, Nb, N, V, 1.0), 1.0);
}`;
const CORE_DEPTH_FRAG = /* glsl */`
uniform float uTau, uOpen, uClip; varying float vT; varying vec3 vObj;
float winE(vec2 p){ return length((p - vec2(${WIN.x.toFixed(3)}, ${WIN.y.toFixed(3)}))/vec2(${WIN.rx.toFixed(3)}, ${WIN.ry.toFixed(3)})); }
void main(){ if (vT > uTau) discard; if (uClip > 0.5 && vObj.z > ${(FACE_Z - 0.55).toFixed(3)} && winE(vObj.xy) < uOpen*(1.045 + ${FLARE.toFixed(3)}*max(0.0, vObj.z - ${FACE_Z.toFixed(3)})) - 0.012) discard; gl_FragColor = vec4(1.0); }`;
function coreMesh(scene, geo, uniforms) {
  const u = { uSquish: { value: new THREE.Vector2(1, 1) }, uTau: { value: 100 }, uOpen: { value: 0 }, uClip: { value: 0 }, uShade: { value: 1 }, ...uniforms };
  const mat = litMaterial({ vert: CORE_VERT, frag: CORE_FRAG, uniforms: u, side: THREE.DoubleSide });
  const depth = new THREE.ShaderMaterial({ vertexShader: CORE_VERT, fragmentShader: CORE_DEPTH_FRAG, uniforms: u, side: THREE.DoubleSide, colorWrite: false });
  const m = addMesh(scene, geo, { mat, depth });
  m.userData.u = u;
  return m;
}
