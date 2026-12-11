// ------------------------------------------------------------------ props -----
// Grass tufts and crops (instanced, GPU wind), blocky creatures (villagers, the
// fisher, an invented grazing herd, birds, fish) and drifting leaves.
// Every pose is a pure function of t.
const PROPS = {};

const BLADE_VERT = /* glsl */`
uniform float uTime; uniform float uWind;
in vec4 aBlade;   // angle offset, local x, local z, height
in vec2 aSeg;     // t along blade, side (-1/+1)
in vec4 iPos;     // base xyz, rotation
in vec4 iVar;     // scale, colour variation, dryness, kind (0 grass, 1 wheat, 2 leafy crop)
out vec3 vWorld; out vec3 vN; out vec4 vData; flat out float vKind; out float vViewZ;
${GLSL_NOISE}
void main(){
  float t = aSeg.x, sd = aSeg.y, sc = iVar.x, kind = iVar.w;
  float rot = iPos.w + aBlade.x;
  vec2 fw = vec2(cos(rot), sin(rot)), sv = vec2(-fw.y, fw.x);
  vec3 base = iPos.xyz + vec3(aBlade.y, 0.0, aBlade.z)*sc;
  float h = aBlade.w*sc;
  float r1 = fract(aBlade.x*5.37 + iPos.w*0.31);
  float lean = (kind > 0.5 ? 0.05 : 0.16 + 0.40*r1)*h;
  vec2 wd = normalize(vec2(-0.35, 1.0));
  float g = vnoise(base.xz*0.07 - wd*uTime*1.5);
  float wind = (0.25 + 1.0*g*g)*uWind*(kind > 0.5 ? 0.6 : 1.0);
  float fl = sin(uTime*(6.0 + 3.0*r1) + base.x*3.1 + base.z*2.3 + aBlade.x*4.0);
  vec2 bend = fw*lean + wd*h*0.42*wind + sv*fl*h*0.05 + wd*fl*h*0.04*wind;
  float bl = length(bend);
  float droop = min(bl/max(h, 1e-3), 0.9);
  float tt = t*t;
  vec3 spine = base + vec3(bend.x*tt, h*t*(1.0 - 0.3*droop*t), bend.y*tt);
  vec3 dsp = vec3(bend.x*2.0*t, h*(1.0 - 0.6*droop*t), bend.y*2.0*t);
  float w;
  if (kind < 0.5) w = 0.019*sc*pow(1.0 - t, 0.75) + 0.0012;
  else if (kind < 1.5) w = (t > 0.72 ? 0.024*sin((t - 0.72)/0.28*3.14159)*sc + 0.005 : 0.006*sc);
  else w = 0.06*sc*sin(t*3.14159)*(0.6 + 0.4*r1) + 0.002;
  vec3 side = vec3(sv.x, 0.0, sv.y);
  vec3 p = spine + side*sd*w;
  vec3 n = normalize(cross(side, normalize(dsp)));
  n = normalize(n + side*sd*0.5);
  vWorld = p; vN = n;
  vData = vec4(t, iVar.y, iVar.z, sd);
  vKind = kind;
  vec4 mv = viewMatrix*vec4(p, 1.0); vViewZ = -mv.z;
  gl_Position = projectionMatrix*mv;
}
`;
const BLADE_FRAG = /* glsl */`
${GLSL_COMMON}
in vec3 vWorld; in vec3 vN; in vec4 vData; flat in float vKind; in float vViewZ;
void main(){
  vec3 V = normalize(cameraPosition - vWorld);
  vec3 N = normalize(vN); if (dot(N, V) < 0.0) N = -N;
  float t = vData.x, cv = vData.y, dry = vData.z;
  vec3 alb;
  if (vKind < 0.5){
    alb = mix(vec3(0.030, 0.062, 0.014), vec3(0.080, 0.165, 0.030), smoothstep(0.0, 0.45, t));
    alb = mix(alb, vec3(0.23, 0.29, 0.07), smoothstep(0.55, 1.0, t)*0.7);
    alb *= 0.7 + 0.6*cv;
    alb = mix(alb, vec3(0.33, 0.26, 0.12)*(0.75 + 0.5*cv)*mix(0.6, 1.0, t), dry);
  } else if (vKind < 1.5){
    alb = mix(vec3(0.12, 0.16, 0.05), vec3(0.48, 0.37, 0.14), smoothstep(0.3, 0.8, t)*(0.6 + 0.4*cv));
    if (t > 0.72) alb = vec3(0.60, 0.44, 0.17)*(0.8 + 0.4*cv);
  } else {
    alb = mix(vec3(0.04, 0.11, 0.05), vec3(0.11, 0.24, 0.10), t)*(0.8 + 0.4*cv);
  }
  float ao = mix(0.18, 1.0, smoothstep(0.0, 0.75, t));
  float sh = sunShadow(vWorld, vec3(0.0, 1.0, 0.0), IGN(gl_FragCoord.xy)*6.2831, 0);
  vec3 trans = alb*vec3(1.3, 1.5, 0.6)*smoothstep(0.05, 0.9, t);
  Amb am;
  vec3 col = lighting(vWorld, N, vec3(0.0, 1.0, 0.0), V, alb, 0.5, 0.0, ao, sh, 0.5, trans, am);
  gl_FragColor = vec4(col, 1.0);
}
`;

function makeTuftGeometry(nBlades, segs, kind, seed) {
  const rnd = mulberry32(seed);
  const verts = nBlades * (segs + 1) * 2;
  const aBlade = new Float32Array(verts * 4), aSeg = new Float32Array(verts * 2), pos = new Float32Array(verts * 3);
  const idx = [];
  let v = 0;
  for (let b = 0; b < nBlades; b++) {
    const ang = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * (kind === 0 ? 0.17 : 0.07), a2 = rnd() * Math.PI * 2;
    const ox = Math.cos(a2) * r, oz = Math.sin(a2) * r;
    const hgt = kind === 0 ? 0.15 + rnd() * 0.27 : kind === 1 ? 0.72 + rnd() * 0.28 : 0.22 + rnd() * 0.14;
    for (let s = 0; s <= segs; s++) for (const sd of [-1, 1]) {
      aBlade[v * 4] = ang; aBlade[v * 4 + 1] = ox; aBlade[v * 4 + 2] = oz; aBlade[v * 4 + 3] = hgt;
      aSeg[v * 2] = s / segs; aSeg[v * 2 + 1] = sd; v++;
    }
    const b0 = b * (segs + 1) * 2;
    for (let s = 0; s < segs; s++) { const a = b0 + s * 2; idx.push(a, a + 1, a + 3, a, a + 3, a + 2); }
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aBlade', new THREE.BufferAttribute(aBlade, 4));
  g.setAttribute('aSeg', new THREE.BufferAttribute(aSeg, 2));
  g.setIndex(idx);
  return g;
}

function buildGrass() {
  const grass = [], crops = [];
  for (let i = 0; i < GRASS_TOPS.length; i += 3) {
    const x = GRASS_TOPS[i], y = GRASS_TOPS[i + 1], z = GRASS_TOPS[i + 2];
    const d = distToCamPath(x + 0.5, y, z + 0.5);
    if (d > 80) continue;
    const patch = fbm2(n2e, x * 0.11, z * 0.11, 2);
    if (patch < -0.38) continue;
    const dens = d < 12 ? 9 : d < 25 ? 6 : d < 45 ? 3 : 2;
    const fadeS = 1 - smoothstep(55, 80, d);
    const dryN = clamp(fbm2(n2d, x * 0.06, z * 0.06, 3) * 1.6 + (y > 60 ? 0.3 : 0), 0, 1);
    for (let k = 0; k < dens; k++) {
      const r1 = hash3i(x, y, z, 100 + k), r2 = hash3i(x, y, z, 200 + k), r3 = hash3i(x, y, z, 300 + k), r4 = hash3i(x, y, z, 400 + k), r5 = hash3i(x, y, z, 500 + k);
      const sc = (0.65 + 0.7 * r4) * fadeS * (patch < -0.2 ? 0.55 : 1);
      if (sc < 0.08) continue;
      grass.push(x + 0.1 + 0.8 * r1, y, z + 0.1 + 0.8 * r2, r3 * 6.2832, sc, r5, dryN * (0.4 + 0.6 * r5) * 0.8, 0);
    }
  }
  for (let i = 0; i < FARM_TOPS.length; i += 3) {
    const x = FARM_TOPS[i], y = FARM_TOPS[i + 1], z = FARM_TOPS[i + 2];
    const band = z < 50 ? 0 : z < 56 ? 1 : z < 62 ? 2 : 3;
    const kind = band === 1 ? 2 : 1;
    for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) {
      const r1 = hash3i(x, a, z, 600 + b), r2 = hash3i(x, b, z, 700 + a);
      crops.push(x + 0.25 + 0.5 * a + (r1 - 0.5) * 0.12, y - 0.02, z + 0.25 + 0.5 * b + (r2 - 0.5) * 0.12, r1 * 6.2832, 0.85 + 0.3 * r2, r1, 0, kind);
    }
  }
  const mat = new THREE.ShaderMaterial({ uniforms: { ...U }, vertexShader: BLADE_VERT, fragmentShader: BLADE_FRAG, side: THREE.DoubleSide });
  const mk = (arr, nBl, segs, kind, seed) => {
    const g = makeTuftGeometry(nBl, segs, kind, seed);
    const n = arr.length / 8, P = new Float32Array(n * 4), Vv = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) { for (let c = 0; c < 4; c++) { P[i * 4 + c] = arr[i * 8 + c]; Vv[i * 4 + c] = arr[i * 8 + 4 + c]; } }
    g.setAttribute('iPos', new THREE.InstancedBufferAttribute(P, 4));
    g.setAttribute('iVar', new THREE.InstancedBufferAttribute(Vv, 4));
    g.instanceCount = n;
    const m = new THREE.Mesh(g, mat); m.frustumCulled = false;
    return m;
  };
  PROPS.grass = mk(grass, 7, 4, 0, 5);
  PROPS.crops = mk(crops, 6, 5, 1, 9);
  PROPS.bladeMat = mat;
  logT(`grass tufts ${grass.length / 8}, crop tufts ${crops.length / 8}`);
}

// ------------------------------------------------------------ box creatures ---
const BOX_MAX = 900;
const BOX_VERT = /* glsl */`
in vec4 iCol;
out vec3 vWorld; out vec3 vLocal; flat out vec3 vSize; flat out vec4 vCol; out vec3 vN;
flat out vec3 vAx; flat out vec3 vAy; flat out vec3 vAz; out float vViewZ;
void main(){
  mat4 im = instanceMatrix;
  vec3 ax = im[0].xyz, ay = im[1].xyz, az = im[2].xyz;
  vSize = vec3(length(ax), length(ay), length(az));
  vAx = ax/vSize.x; vAy = ay/vSize.y; vAz = az/vSize.z;
  vec4 wp = modelMatrix*im*vec4(position, 1.0);
  vWorld = wp.xyz; vLocal = position; vCol = iCol;
  vN = normalize(vAx*normal.x + vAy*normal.y + vAz*normal.z);
  vec4 mv = viewMatrix*wp; vViewZ = -mv.z;
  gl_Position = projectionMatrix*mv;
}
`;
const BOX_FRAG = /* glsl */`
${GLSL_COMMON}
${GLSL_FACE}
in vec3 vWorld; in vec3 vLocal; flat in vec3 vSize; flat in vec4 vCol; in vec3 vN;
flat in vec3 vAx; flat in vec3 vAy; flat in vec3 vAz; in float vViewZ;
void main(){
  vec3 V = normalize(cameraPosition - vWorld);
  vec3 Ng = normalize(vN);
  vec3 nl = vec3(dot(Ng, vAx), dot(Ng, vAy), dot(Ng, vAz));
  vec3 q = vLocal*vSize, hs = vSize*0.5;
  int mat = int(vCol.a + 0.5);
  vec3 alb = vCol.rgb;
  float r = min(0.03, 0.22*min(vSize.x, min(vSize.y, vSize.z)));
  vec3 d = hs - abs(q);
  vec3 msk = vec3(1.0) - step(0.5, abs(nl));
  vec3 k = clamp(1.0 - d/r, 0.0, 1.0)*msk; k *= k;
  vec3 tl = sign(q)*k;
  vec3 N = normalize(Ng + (vAx*tl.x + vAy*tl.y + vAz*tl.z)*1.2);
  vec2 fuv = abs(nl.x) > 0.5 ? q.zy : (abs(nl.y) > 0.5 ? q.xz : q.xy);
  vec3 seedP = vCol.rgb*91.0;
  float rough = 0.6, metal = 0.0, wrap = 0.0, ao = 1.0;
  vec3 trans = vec3(0.0), emis = vec3(0.0);
  if (mat == 1){            // wool / shaggy coat
    float n1 = fbm(fuv*13.0 + seedP.xy, 4), n2 = vnoise(fuv*70.0 + seedP.yz);
    alb *= 0.78 + 0.32*n1 + 0.12*n2;
    N = normalize(N + 0.35*(vec3(vnoise(fuv*18.0), vnoise(fuv*18.0 + 7.0), vnoise(fuv*18.0 + 13.0)) - 0.5));
    rough = 0.95; wrap = 0.35; trans = alb*0.12; ao = 0.75 + 0.25*n1;
  } else if (mat == 2){     // cloth
    float n1 = vnoise(fuv*vec2(160.0, 40.0)), n2 = fbm(fuv*6.0 + seedP.xy, 3);
    alb *= 0.85 + 0.12*n1 + 0.15*n2; rough = 0.85; wrap = 0.1;
  } else if (mat == 3){     // wood
    float g = fbm(vec2(fuv.x*30.0, fuv.y*3.0) + seedP.xy, 4);
    alb *= 0.75 + 0.4*(g*0.5 + 0.5); rough = 0.7;
  } else if (mat == 4){     // hair / short fur
    float n1 = vnoise(fuv*vec2(25.0, 220.0) + seedP.xy);
    alb *= 0.8 + 0.35*n1; rough = 0.75; wrap = 0.15;
  } else if (mat == 5){     // horn / hoof
    alb *= 0.85 + 0.25*vnoise(fuv*vec2(8.0, 60.0)); rough = 0.38;
  } else if (mat == 6){     // eye
    rough = 0.08;
  } else if (mat == 7){     // feathers
    alb *= 0.85 + 0.25*vnoise(fuv*vec2(60.0, 12.0)); rough = 0.55;
  } else if (mat == 8){     // fish scales
    float sc = vnoise(fuv*vec2(90.0, 90.0));
    alb *= 0.85 + 0.2*sc; rough = 0.28; metal = 0.35;
  } else if (mat == 9){     // glowing (bobber light / lantern glass)
    emis = alb*18.0;
  } else if (mat == 10){    // straw
    float n1 = vnoise(fuv*vec2(14.0, 140.0));
    alb *= 0.75 + 0.45*n1; rough = 0.8;
  } else if (mat == 11){    // skin
    rough = 0.55; wrap = 0.25; trans = alb*vec3(0.25, 0.08, 0.04);
  }
  if (nl.y < -0.5) ao *= 0.55;
  float sh = sunShadow(vWorld, Ng, IGN(gl_FragCoord.xy)*6.2831, 1);
  // under water: caustics, darkening
  vec2 wmUV = (vWorld.xz - uWM.xy)/uWM.zw;
  vec4 wm = texture(uWorldMap, wmUV);
  if (vWorld.y < wm.g){ float c = caustic(vWorld.xz*1.25, uTime*1.4); sh *= (0.3 + c*2.4)*exp(-(wm.g - vWorld.y)*0.35); }
  Amb am;
  vec3 col = lighting(vWorld, N, Ng, V, alb, rough, metal, ao, sh, wrap, trans, am);
  gl_FragColor = vec4(col + emis, 1.0);
}
`;
const DEPTH_VERT_INST = /* glsl */`
void main(){
#ifdef USE_INSTANCING
  gl_Position = projectionMatrix*viewMatrix*modelMatrix*instanceMatrix*vec4(position, 1.0);
#else
  gl_Position = projectionMatrix*viewMatrix*modelMatrix*vec4(position, 1.0);
#endif
}
`;
const DEPTH_FRAG = /* glsl */`void main(){ gl_FragColor = vec4(1.0); }`;

const BOXES = { mesh: null, n: 0, col: null, attr: null };
const _vA = new THREE.Vector3(), _qA = new THREE.Quaternion(), _eA = new THREE.Euler(), _sA = new THREE.Vector3(), _mA = new THREE.Matrix4(), _mB = new THREE.Matrix4();
class Rig {
  constructor() { this.st = [new THREE.Matrix4()]; }
  reset(x, y, z, yaw = 0, pitch = 0, roll = 0, scale = 1) {
    this.st.length = 1;
    this.st[0].compose(_vA.set(x, y, z), _qA.setFromEuler(_eA.set(pitch, yaw, roll, 'YXZ')), _sA.set(scale, scale, scale));
    return this;
  }
  push(x, y, z, rx = 0, ry = 0, rz = 0) {
    const m = new THREE.Matrix4().compose(_vA.set(x, y, z), _qA.setFromEuler(_eA.set(rx, ry, rz, 'YXZ')), _sA.set(1, 1, 1));
    this.st.push(this.st[this.st.length - 1].clone().multiply(m));
    return this;
  }
  pop() { this.st.pop(); return this; }
  box(x, y, z, sx, sy, sz, col, mat) {
    if (BOXES.n >= BOX_MAX) return this;
    _mA.compose(_vA.set(x, y, z), _qA.identity(), _sA.set(sx, sy, sz));
    _mB.multiplyMatrices(this.st[this.st.length - 1], _mA);
    BOXES.mesh.setMatrixAt(BOXES.n, _mB);
    const o = BOXES.n * 4; BOXES.col[o] = col[0]; BOXES.col[o + 1] = col[1]; BOXES.col[o + 2] = col[2]; BOXES.col[o + 3] = mat;
    BOXES.n++;
    return this;
  }
  // box spanning from a to b (local), thickness th
  beam(a, b, th, col, mat) {
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
    const L = Math.hypot(dx, dy, dz);
    const yaw = Math.atan2(dx, dz), pitch = -Math.asin(dy / L);
    this.push((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, pitch, yaw, 0);
    this.box(0, 0, 0, th, th, L, col, mat);
    return this.pop();
  }
}
const RIG = new Rig();
const M_PLAIN = 0, M_WOOL = 1, M_CLOTH = 2, M_WOOD = 3, M_HAIR = 4, M_HORN = 5, M_EYE = 6, M_FEATHER = 7, M_SCALE = 8, M_GLOW = 9, M_STRAW = 10, M_SKIN = 11;

function groundAt(x, z) { return surfaceY(Math.floor(x), Math.floor(z), 80); }

// ---- villagers ---------------------------------------------------------------
const VILLAGER_LOOKS = [
  { shirt: [0.30, 0.07, 0.04], pants: [0.09, 0.08, 0.07], hair: [0.07, 0.04, 0.02], skin: [0.50, 0.32, 0.22], hat: 1 },
  { shirt: [0.08, 0.16, 0.30], pants: [0.20, 0.15, 0.09], hair: [0.25, 0.14, 0.05], skin: [0.42, 0.26, 0.17], hat: 0 },
  { shirt: [0.28, 0.24, 0.16], pants: [0.06, 0.07, 0.10], hair: [0.03, 0.025, 0.02], skin: [0.30, 0.18, 0.11], hat: 0 },
  { shirt: [0.14, 0.22, 0.08], pants: [0.16, 0.10, 0.06], hair: [0.40, 0.30, 0.14], skin: [0.55, 0.37, 0.27], hat: 1 },
  { shirt: [0.36, 0.18, 0.05], pants: [0.10, 0.06, 0.05], hair: [0.10, 0.06, 0.03], skin: [0.46, 0.29, 0.19], hat: 2 },
];
function drawVillager(x, y, z, yaw, look, walkPh, opts = {}) {
  const s = opts.scale || 1;
  const swing = opts.walk ? Math.sin(walkPh) * 0.55 : 0;
  const bob = opts.walk ? Math.abs(Math.cos(walkPh)) * 0.035 : 0;
  const R = RIG.reset(x, y + bob, z, yaw, 0, 0, s);
  const L = look;
  for (const sd of [-1, 1]) {
    R.push(sd * 0.12, 0.78, 0, swing * sd, 0, 0);
    R.box(0, -0.36, 0, 0.21, 0.74, 0.22, L.pants, M_CLOTH);
    R.box(0, -0.72, 0.025, 0.23, 0.13, 0.28, [0.07, 0.045, 0.03], M_PLAIN);
    R.pop();
  }
  const lean = opts.lean || 0;
  R.push(0, 0.80, 0, lean, 0, 0);
  R.box(0, 0.33, 0, 0.5, 0.66, 0.28, L.shirt, M_CLOTH);
  R.box(0, 0.03, 0, 0.53, 0.07, 0.31, [0.12, 0.07, 0.035], M_PLAIN);
  const armA = opts.arms || [-swing * 0.8, swing * 0.8];
  for (const [i, sd] of [[0, -1], [1, 1]]) {
    R.push(sd * 0.335, 0.6, 0, armA[i], 0, sd * 0.06);
    R.box(0, -0.29, 0, 0.17, 0.6, 0.18, L.shirt, M_CLOTH);
    R.box(0, -0.64, 0, 0.15, 0.12, 0.15, L.skin, M_SKIN);
    R.pop();
  }
  R.push(0, 0.66, 0, opts.nod || 0, opts.turn || 0, 0);
  R.box(0, 0.22, 0, 0.42, 0.42, 0.42, L.skin, M_SKIN);
  R.box(0, 0.42, -0.015, 0.445, 0.07, 0.45, L.hair, M_HAIR);
  R.box(0, 0.27, -0.205, 0.445, 0.26, 0.05, L.hair, M_HAIR);
  for (const sd of [-1, 1]) R.box(sd * 0.095, 0.24, 0.212, 0.075, 0.065, 0.012, [0.02, 0.015, 0.012], M_EYE);
  R.box(0, 0.15, 0.214, 0.06, 0.05, 0.014, [L.skin[0] * 0.8, L.skin[1] * 0.7, L.skin[2] * 0.65], M_SKIN);
  if (L.hat === 1) { R.box(0, 0.47, 0, 0.66, 0.035, 0.66, [0.52, 0.40, 0.17], M_STRAW); R.box(0, 0.53, 0, 0.40, 0.11, 0.40, [0.48, 0.36, 0.15], M_STRAW); R.box(0, 0.49, 0, 0.41, 0.035, 0.41, [0.25, 0.05, 0.03], M_CLOTH); }
  if (L.hat === 2) { R.box(0, 0.47, -0.02, 0.46, 0.09, 0.47, [0.40, 0.08, 0.05], M_CLOTH); }
  R.pop();
  R.pop();
  return R;
}
// a villager sitting on the bridge edge, fishing
function drawFisher(t) {
  const L = VILLAGER_LOOKS[3];
  const x = 6.6, y = 43.0, z = 31.82;   // deck top y=43, south edge z=32
  const R = RIG.reset(x, y, z, 0, 0, 0, 1);
  for (const sd of [-1, 1]) {
    R.box(sd * 0.12, 0.11, 0.2, 0.21, 0.22, 0.48, L.pants, M_CLOTH);          // thighs (forward)
    R.push(sd * 0.12, 0.11, 0.42, 0.12 + 0.12 * Math.sin(t * 1.3 + sd * 1.7) * sd, 0, 0);
    R.box(0, -0.30, 0, 0.2, 0.56, 0.21, L.pants, M_CLOTH);
    R.box(0, -0.62, 0.03, 0.22, 0.12, 0.27, [0.07, 0.045, 0.03], M_PLAIN);
    R.pop();
  }
  R.push(0, 0.02, 0, -0.08, 0, 0);
  R.box(0, 0.36, 0, 0.5, 0.66, 0.28, L.shirt, M_CLOTH);
  R.box(0, 0.06, 0, 0.53, 0.07, 0.31, [0.12, 0.07, 0.035], M_PLAIN);
  // arms forward holding the rod
  const twitch = Math.max(0, Math.sin(t * 0.9 - 1.0)) ** 8 * 0.12;
  for (const sd of [-1, 1]) {
    R.push(sd * 0.335, 0.62, 0, -1.05 - twitch, 0, -sd * 0.18);
    R.box(0, -0.29, 0, 0.17, 0.6, 0.18, L.shirt, M_CLOTH);
    R.box(0, -0.64, 0, 0.15, 0.12, 0.15, L.skin, M_SKIN);
    R.pop();
  }
  R.push(0, 0.68, 0, 0.32 + 0.04 * Math.sin(t * 0.7), 0.15 * Math.sin(t * 0.37), 0);
  R.box(0, 0.22, 0, 0.42, 0.42, 0.42, L.skin, M_SKIN);
  R.box(0, 0.42, -0.015, 0.445, 0.07, 0.45, L.hair, M_HAIR);
  R.box(0, 0.27, -0.205, 0.445, 0.26, 0.05, L.hair, M_HAIR);
  for (const sd of [-1, 1]) R.box(sd * 0.095, 0.24, 0.212, 0.075, 0.065, 0.012, [0.02, 0.015, 0.012], M_EYE);
  R.box(0, 0.47, 0, 0.66, 0.035, 0.66, [0.52, 0.40, 0.17], M_STRAW); R.box(0, 0.53, 0, 0.40, 0.11, 0.40, [0.48, 0.36, 0.15], M_STRAW);
  R.pop();
  R.pop();
  // rod (world space), line and bobber
  const hand = [x + 0.02, y + 0.5, z + 0.62];
  const tipBend = 0.08 * Math.sin(t * 2.1) + twitch * 2.0;
  const tip = [x + 0.25, y + 1.75 - tipBend, z + 2.55];
  RIG.reset(0, 0, 0);
  RIG.beam([hand[0] - 0.05, hand[1] - 0.25, hand[2] - 0.35], tip, 0.035, [0.20, 0.13, 0.06], M_WOOD);
  const bob = PROPS.bobber = [x + 0.5 + 0.06 * Math.sin(t * 0.5), 39.86 + 0.025 * Math.sin(t * 3.1) - (twitch > 0.02 ? 0.05 : 0), z + 4.6 + 0.08 * Math.sin(t * 0.43)];
  RIG.beam(tip, [bob[0], bob[1] + 0.06, bob[2]], 0.006, [0.6, 0.6, 0.55], M_PLAIN);
  RIG.box(bob[0], bob[1] + 0.03, bob[2], 0.07, 0.07, 0.07, [0.6, 0.05, 0.03], M_PLAIN);
  RIG.box(bob[0], bob[1] + 0.085, bob[2], 0.05, 0.04, 0.05, [0.85, 0.82, 0.75], M_PLAIN);
  // a basket and a little lantern beside him
  RIG.box(x - 0.7, 43.16, z - 0.1, 0.42, 0.32, 0.36, [0.36, 0.25, 0.11], M_STRAW);
}
const WALKERS = [
  { a: [25.4, -13], b: [25.4, 40], speed: 1.15, t0: 6, look: 0 },
  { a: [24.3, 36], b: [24.3, -16], speed: 1.0, t0: 3, look: 1 },
  { a: [14.5, 29.6], b: [-10, 29.4], speed: 0.95, t0: 0, look: 2 },
  { a: [26.6, 22], b: [26.6, -14], speed: 0.8, t0: 0, look: 4 },
];
const IDLERS = [
  { p: [21.2, 10.0], yaw: 1.4, look: 1, talk: 0 }, { p: [22.6, 10.3], yaw: -1.7, look: 4, talk: 1.7 },
  { p: [30.5, 57.5], yaw: 2.6, look: 3, farmer: true },
  { p: [-19.5, 56.0], yaw: -2.2, look: 0, herder: true },
];
function drawVillagers(t) {
  for (const w of WALKERS) {
    const L = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]);
    const s = Math.min((t + w.t0) * w.speed, L);
    const u = s / L;
    const x = lerp(w.a[0], w.b[0], u), z = lerp(w.a[1], w.b[1], u);
    const yaw = Math.atan2(w.b[0] - w.a[0], w.b[1] - w.a[1]);
    drawVillager(x, groundAt(x, z), z, yaw, VILLAGER_LOOKS[w.look], s / 0.62 * Math.PI * 0.5, { walk: true, turn: 0.25 * Math.sin(t * 0.6 + w.t0) });
  }
  for (const v of IDLERS) {
    const [x, z] = v.p;
    const y = groundAt(x, z);
    if (v.farmer) {
      const ph = t * 1.6;
      const lean = 0.35 + 0.25 * Math.sin(ph);
      drawVillager(x, y, z, v.yaw, VILLAGER_LOOKS[v.look], 0, { lean, arms: [-0.9 - 0.4 * Math.sin(ph), -0.7 - 0.4 * Math.sin(ph)], nod: 0.3 });
      // hoe
      const yawc = Math.cos(v.yaw), yaws = Math.sin(v.yaw);
      const hx = x + yaws * 0.55, hz = z + yawc * 0.55;
      RIG.reset(0, 0, 0).beam([x + yaws * 0.2, y + 1.25 - lean * 0.3, z + yawc * 0.2], [hx + yaws * 0.5, y + 0.05 + 0.2 * Math.max(0, Math.sin(ph + 1.0)), hz + yawc * 0.5], 0.04, [0.25, 0.17, 0.08], M_WOOD);
      continue;
    }
    if (v.herder) {
      drawVillager(x, y, z, v.yaw + 0.2 * Math.sin(t * 0.3), VILLAGER_LOOKS[v.look], 0, { arms: [-0.5, 0.05], turn: 0.4 * Math.sin(t * 0.45), nod: 0.05 });
      const yawc = Math.cos(v.yaw), yaws = Math.sin(v.yaw);
      RIG.reset(0, 0, 0).beam([x + yawc * -0.34 + yaws * 0.35, y + 0.02, z - yaws * -0.34 + yawc * 0.35], [x + yawc * -0.36 + yaws * 0.25, y + 1.9, z - yaws * -0.36 + yawc * 0.25], 0.05, [0.22, 0.15, 0.08], M_WOOD);
      continue;
    }
    const g = Math.sin(t * 2.3 + v.talk), g2 = Math.sin(t * 1.1 + v.talk * 2);
    drawVillager(x, y, z, v.yaw, VILLAGER_LOOKS[v.look], 0, { arms: [-0.15 - 0.5 * Math.max(0, g), 0.05 + 0.1 * g2], nod: 0.08 * g2, turn: 0.15 * Math.sin(t * 0.8 + v.talk) });
  }
  drawFisher(t);
}

// ---- the herd: "mossbacks" — shaggy cream grazers with moss-grown backs -------
const HERD = [];
function initHerd() {
  const spots = [[-24, 46, 0.6], [-20.5, 52, -0.4], [-28.5, 57, 2.2], [-21.5, 61, 1.0], [-27, 66.5, -2.6], [-30, 50, 1.6], [-24, 58.5, 2.9], [-30.5, 73, 0.2]];
  for (const [x, z, yaw] of spots) {
    let bx = x, bz = z;
    for (let k = 0; k < 8; k++) {
      const cx = bx + (k % 3) - 1, cz = bz + Math.floor(k / 3) - 1;
      if (getB(Math.floor(cx), groundAt(cx, cz) - 1, Math.floor(cz)) === B.GRASS) { bx = cx; bz = cz; break; }
    }
    HERD.push({ x: bx + 0.5, z: bz + 0.5, yaw, seed: HERD.length * 7.13 + 1.3, calf: HERD.length === 6 });
  }
}
function drawHerd(t) {
  const wool = [0.62, 0.56, 0.45], woolD = [0.48, 0.42, 0.33], dark = [0.06, 0.05, 0.045], moss = [0.10, 0.20, 0.04], horn = [0.42, 0.30, 0.16], hoof = [0.05, 0.04, 0.035];
  for (const a of HERD) {
    const s = a.calf ? 0.62 : 1.0;
    // grazing state machine (pure function of t)
    const cyc = (t * 0.11 + a.seed * 0.137) % 1;
    const grazing = smoothstep(0.08, 0.2, cyc) * (1 - smoothstep(0.62, 0.75, cyc));
    const walking = smoothstep(0.78, 0.82, cyc) * (1 - smoothstep(0.95, 0.99, cyc));
    const yaw = a.yaw + 0.25 * Math.sin(t * 0.13 + a.seed);
    const step = (t * 0.11 + a.seed * 0.137);
    const prog = Math.floor(step) * 0.6 + smoothstep(0.78, 0.99, step % 1) * 0.6;
    const x = a.x + Math.sin(yaw) * prog, z = a.z + Math.cos(yaw) * prog;
    const y = groundAt(x, z);
    const legPh = t * 5.0 + a.seed;
    const R = RIG.reset(x, y, z, yaw, 0, 0, s);
    R.push(0, 0, 0, 0, 0, 0.02 * Math.sin(t * 0.8 + a.seed));
    R.box(0, 0.98, 0, 0.98, 0.78, 1.42, wool, M_WOOL);
    R.box(0, 0.62, 0.02, 0.92, 0.16, 1.28, woolD, M_WOOL);
    R.box(0, 1.39, -0.06, 0.72, 0.07, 0.94, moss, M_WOOL);
    R.box(0.18, 1.44, 0.12, 0.26, 0.06, 0.3, [0.13, 0.25, 0.05], M_WOOL);
    R.box(-0.2, 1.43, -0.28, 0.3, 0.05, 0.26, [0.08, 0.16, 0.03], M_WOOL);
    for (const [lx, lz, ph] of [[-0.29, 0.5, 0], [0.29, 0.5, Math.PI], [-0.29, -0.5, Math.PI], [0.29, -0.5, 0]]) {
      R.push(lx, 0.66, lz, walking * 0.4 * Math.sin(legPh + ph), 0, 0);
      R.box(0, -0.31, 0, 0.2, 0.62, 0.2, dark, M_HAIR);
      R.box(0, -0.6, 0.01, 0.22, 0.08, 0.24, hoof, M_HORN);
      R.pop();
    }
    // head: grazing pitch, chewing
    const chew = grazing * 0.05 * Math.sin(t * 7.0 + a.seed);
    const pitch = lerp(-0.15, 1.05, grazing) + chew + 0.06 * Math.sin(t * 0.5 + a.seed);
    R.push(0, 1.12, 0.66, pitch, 0.25 * Math.sin(t * 0.23 + a.seed * 3) * (1 - grazing), 0);
    R.box(0, 0.02, 0.27, 0.42, 0.42, 0.56, dark, M_HAIR);
    R.box(0, -0.07, 0.58, 0.3, 0.25, 0.14, [0.035, 0.03, 0.028], M_HAIR);
    R.box(0, 0.2, 0.18, 0.46, 0.14, 0.34, wool, M_WOOL);
    for (const sd of [-1, 1]) {
      R.box(sd * 0.215, 0.06, 0.38, 0.012, 0.06, 0.08, [0.30, 0.18, 0.02], M_EYE);
      R.push(sd * 0.2, 0.2, 0.2, 0, 0, 0);
      R.box(sd * 0.13, 0.04, -0.02, 0.22, 0.09, 0.09, horn, M_HORN);
      R.box(sd * 0.23, -0.06, -0.08, 0.08, 0.2, 0.08, horn, M_HORN);
      R.box(sd * 0.21, -0.16, 0.0, 0.08, 0.06, 0.14, horn, M_HORN);
      R.pop();
      R.push(sd * 0.24, 0.1, 0.12, 0, 0, sd * (0.5 + 0.2 * Math.sin(t * 1.7 + a.seed + sd)));
      R.box(sd * 0.08, 0, 0, 0.16, 0.05, 0.1, dark, M_HAIR);
      R.pop();
    }
    R.pop();
    R.push(0, 1.2, -0.72, 0.3, 0, 0.35 * Math.sin(t * 2.2 + a.seed * 5));
    R.box(0, -0.22, -0.04, 0.14, 0.44, 0.12, woolD, M_WOOL);
    R.pop();
    R.pop();
  }
}

// ---- birds --------------------------------------------------------------------
const BIRDS = [];
for (let i = 0; i < 11; i++) {
  const r = mulberry32(900 + i);
  BIRDS.push({ off: [(r() - 0.5) * 9, (r() - 0.5) * 3.5, (r() - 0.5) * 8], ph: r() * 6.28, fr: 9 + r() * 3, sc: 0.85 + r() * 0.3, group: 0 });
}
for (let i = 0; i < 4; i++) BIRDS.push({ ph: i * 1.57, r: 9 + i * 3.5, h: 88 + i * 4, sp: 0.32 - i * 0.03, sc: 1.6, group: 1, fr: 4.5 + i * 0.5 });
function birdPose(b, t) {
  if (b.group === 0) {
    const u = t;
    const cx = 62 - 11.5 * u, cz = -6 - 2.6 * u + 3 * Math.sin(u * 0.4), cy = 52 + 0.55 * u + 1.2 * Math.sin(u * 0.7);
    const wob = [Math.sin(u * 0.9 + b.ph) * 1.2, Math.sin(u * 1.3 + b.ph * 2) * 0.6, Math.cos(u * 0.7 + b.ph) * 1.2];
    const p = [cx + b.off[0] + wob[0], cy + b.off[1] + wob[1], cz + b.off[2] + wob[2]];
    const yaw = Math.atan2(-11.5, -2.6) + 0.15 * Math.sin(u * 0.9 + b.ph);
    return { p, yaw, bank: 0.2 * Math.cos(u * 0.9 + b.ph), pitch: 0.05 * Math.sin(u + b.ph) };
  }
  const a = b.ph + t * b.sp;
  const p = [-12 + Math.cos(a) * b.r * 2.2, b.h + 2 * Math.sin(t * 0.3 + b.ph), -40 + Math.sin(a) * b.r * 2.2];
  return { p, yaw: Math.atan2(-Math.sin(a), Math.cos(a)), bank: -0.45, pitch: 0 };
}
function drawBirds(t) {
  const body = [0.05, 0.045, 0.04], wing = [0.07, 0.06, 0.05], belly = [0.45, 0.38, 0.30];
  for (const b of BIRDS) {
    const { p, yaw, bank, pitch } = birdPose(b, t);
    const flapCyc = (t * 0.35 + b.ph) % 2.0;
    const gliding = b.group === 1 ? 0.8 : smoothstep(1.2, 1.35, flapCyc) * (1 - smoothstep(1.8, 1.95, flapCyc));
    const flap = (1 - gliding) * Math.sin(t * b.fr + b.ph) * 0.75 + gliding * 0.08;
    const R = RIG.reset(p[0], p[1], p[2], yaw, pitch, bank, b.sc);
    R.box(0, 0, 0, 0.11, 0.1, 0.36, body, M_FEATHER);
    R.box(0, -0.035, 0.02, 0.09, 0.04, 0.26, belly, M_FEATHER);
    R.box(0, 0.035, 0.21, 0.09, 0.09, 0.1, body, M_FEATHER);
    R.box(0, 0.02, 0.28, 0.025, 0.025, 0.06, [0.25, 0.18, 0.05], M_HORN);
    R.box(0, 0.0, -0.25, 0.14, 0.02, 0.16, wing, M_FEATHER);
    for (const sd of [-1, 1]) {
      R.push(sd * 0.05, 0.03, 0.02, 0, 0, sd * flap);
      R.box(sd * 0.2, 0, 0, 0.38, 0.016, 0.17, wing, M_FEATHER);
      R.push(sd * 0.39, 0, 0, 0, 0, sd * flap * 0.6);
      R.box(sd * 0.14, 0, -0.03, 0.28, 0.012, 0.12, wing, M_FEATHER);
      R.pop();
      R.pop();
    }
  }
}

// ---- fish ----------------------------------------------------------------------
const FISH = [];
for (let i = 0; i < 12; i++) { const r = mulberry32(1300 + i); FISH.push({ z0: 58 + r() * 40, ox: (r() - 0.5) * 3.2, sp: 0.35 + r() * 0.35, ph: r() * 6.28, d: 0.55 + r() * 0.6, sc: 0.8 + r() * 0.5 }); }
const FISH_JUMP = { t0: 0.95, dur: 0.95, x: 1.4, z: 63.5, h: 1.15, len: 1.6 };
function drawFishBody(x, y, z, yaw, pitch, wig, sc) {
  const R = RIG.reset(x, y, z, yaw, pitch, 0, sc);
  R.box(0, 0, 0, 0.085, 0.11, 0.34, [0.30, 0.28, 0.22], M_SCALE);
  R.box(0, 0.045, 0.0, 0.07, 0.03, 0.3, [0.06, 0.08, 0.06], M_SCALE);
  R.box(0, -0.035, 0.03, 0.07, 0.03, 0.22, [0.55, 0.42, 0.36], M_SCALE);
  R.box(0, 0.01, 0.2, 0.075, 0.08, 0.07, [0.18, 0.18, 0.14], M_SCALE);
  R.box(0, 0.075, 0.0, 0.012, 0.05, 0.1, [0.08, 0.08, 0.06], M_SCALE);
  R.push(0, 0, -0.17, 0, wig, 0);
  R.box(0, 0, -0.07, 0.016, 0.11, 0.13, [0.14, 0.13, 0.10], M_SCALE);
  R.pop();
}
function drawFish(t) {
  for (const f of FISH) {
    const z = f.z0 - ((t * f.sp) % 40);
    const x = RC(z) + f.ox + 0.4 * Math.sin(t * 0.5 + f.ph);
    const y = WATER_TOP + 0.88 - f.d;
    const wig = Math.sin(t * 9 + f.ph) * 0.35;
    drawFishBody(x, y, z, Math.PI + 0.25 * Math.sin(t * 0.5 + f.ph), 0, wig, f.sc);
  }
  const J = FISH_JUMP;
  const u = (t - J.t0) / J.dur;
  if (u > -0.05 && u < 1.05) {
    const uu = clamp(u, 0, 1);
    const y = WATER_TOP + 0.88 - 0.2 + (J.h + 0.2) * 4 * uu * (1 - uu);
    const z = J.z - J.len * (uu - 0.5);
    const pitch = -Math.atan2((J.h + 0.2) * 4 * (1 - 2 * uu), J.len) * 0.9;
    drawFishBody(J.x, y, z, Math.PI, pitch, Math.sin(t * 22) * 0.5, 1.3);
  }
}

// ---- drifting leaves -----------------------------------------------------------
const LEAF_N = 260;
const LEAF_VERT = /* glsl */`
in vec4 iCol;
out vec2 vUv; out vec3 vWorld; out vec3 vN; flat out vec4 vCol; out float vViewZ;
void main(){
  vUv = uv; vCol = iCol;
  vec4 wp = modelMatrix*instanceMatrix*vec4(position, 1.0);
  vWorld = wp.xyz;
  vN = normalize(mat3(instanceMatrix)*vec3(0.0, 0.0, 1.0));
  vec4 mv = viewMatrix*wp; vViewZ = -mv.z;
  gl_Position = projectionMatrix*mv;
}
`;
const LEAF_FRAG = /* glsl */`
${GLSL_COMMON}
in vec2 vUv; in vec3 vWorld; in vec3 vN; flat in vec4 vCol; in float vViewZ;
void main(){
  vec2 p = vUv*2.0 - 1.0;
  float w = 0.62*pow(max(1.0 - p.y*p.y, 0.0), 0.75)*(1.0 + 0.18*p.y);
  float a = smoothstep(0.0, 0.12, w - abs(p.x));
  a = max(a, step(abs(p.x), 0.05)*step(-1.25, p.y)*step(p.y, -0.8));
  if (a < 0.5) discard;
  vec3 V = normalize(cameraPosition - vWorld);
  vec3 N = normalize(vN); if (dot(N, V) < 0.0) N = -N;
  vec3 alb = vCol.rgb*(0.85 + 0.2*vnoise(vUv*14.0 + vCol.a*13.0));
  alb *= 1.0 - 0.35*smoothstep(0.04, 0.0, abs(p.x));
  float sh = sunShadow(vWorld, N, IGN(gl_FragCoord.xy)*6.2831, 0);
  Amb am;
  vec3 col = lighting(vWorld, N, N, V, alb, 0.55, 0.0, 1.0, sh, 0.5, alb*vec3(1.4, 1.3, 0.6), am);
  gl_FragColor = vec4(col, 1.0);
}
`;
const LEAVES_FALL = [];
function initFallingLeaves() {
  const near = TREES.filter(tr => !tr.conifer && distToCamPath(tr.x, tr.y, tr.z) < 45);
  const rnd = mulberry32(4242);
  const cols = [[0.42, 0.30, 0.04], [0.45, 0.17, 0.03], [0.16, 0.24, 0.04], [0.36, 0.38, 0.06], [0.50, 0.22, 0.05]];
  if (!near.length) return;
  for (let i = 0; i < LEAF_N; i++) {
    const tr = near[Math.floor(rnd() * near.length)];
    const a = rnd() * 6.283, r = rnd() * tr.r;
    LEAVES_FALL.push({
      x: tr.x + Math.cos(a) * r, y: tr.y + 0.5 + rnd() * 1.5, z: tr.z + Math.sin(a) * r,
      ground: groundAt(tr.x + Math.cos(a) * r, tr.z + Math.sin(a) * r),
      per: 7 + rnd() * 6, ph: rnd() * 20, spin: [rnd() * 6, rnd() * 6, rnd() * 6], fr: 1.5 + rnd() * 1.5, col: cols[Math.floor(rnd() * cols.length)], sc: 0.07 + rnd() * 0.05, seed: rnd(),
    });
  }
}
function updateFallingLeaves(t) {
  const mesh = PROPS.leafMesh; if (!mesh) return;
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), s = new THREE.Vector3();
  let n = 0;
  for (const L of LEAVES_FALL) {
    const u = ((t + L.ph) % L.per) / L.per;
    const fallH = L.y - L.ground;
    const y = L.y - u * fallH;
    const drift = u * L.per;
    const x = L.x + drift * -0.28 + 0.45 * Math.sin(drift * L.fr + L.seed * 10);
    const z = L.z + drift * 0.8 + 0.35 * Math.cos(drift * L.fr * 0.8 + L.seed * 7);
    const sc = L.sc * smoothstep(0, 0.05, u) * (1 - smoothstep(0.93, 1.0, u));
    e.set(L.spin[0] + drift * 2.1, L.spin[1] + drift * 1.3, L.spin[2] + Math.sin(drift * L.fr) * 1.2);
    m.compose(v.set(x, Math.max(y, L.ground + 0.03), z), q.setFromEuler(e), s.set(sc, sc * 1.4, sc));
    mesh.setMatrixAt(n, m);
    PROPS.leafCol[n * 4] = L.col[0]; PROPS.leafCol[n * 4 + 1] = L.col[1]; PROPS.leafCol[n * 4 + 2] = L.col[2]; PROPS.leafCol[n * 4 + 3] = L.seed;
    n++;
  }
  mesh.count = n;
  mesh.instanceMatrix.needsUpdate = true;
  mesh.geometry.attributes.iCol.needsUpdate = true;
}

function buildProps() {
  buildGrass();
  // creatures
  const geo = new THREE.BoxGeometry(1, 1, 1);
  BOXES.col = new Float32Array(BOX_MAX * 4);
  BOXES.attr = new THREE.InstancedBufferAttribute(BOXES.col, 4); BOXES.attr.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('iCol', BOXES.attr);
  const mat = new THREE.ShaderMaterial({ uniforms: { ...U }, vertexShader: BOX_VERT, fragmentShader: BOX_FRAG });
  BOXES.mesh = new THREE.InstancedMesh(geo, mat, BOX_MAX);
  BOXES.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  BOXES.mesh.frustumCulled = false;
  BOXES.mesh.userData.depthMat = new THREE.ShaderMaterial({ vertexShader: DEPTH_VERT_INST, fragmentShader: DEPTH_FRAG });
  initHerd();
  // leaves
  initFallingLeaves();
  const lg = new THREE.PlaneGeometry(1, 1);
  PROPS.leafCol = new Float32Array(LEAF_N * 4);
  const la = new THREE.InstancedBufferAttribute(PROPS.leafCol, 4); la.setUsage(THREE.DynamicDrawUsage);
  lg.setAttribute('iCol', la);
  const lm = new THREE.ShaderMaterial({ uniforms: { ...U }, vertexShader: LEAF_VERT, fragmentShader: LEAF_FRAG, side: THREE.DoubleSide });
  PROPS.leafMesh = new THREE.InstancedMesh(lg, lm, LEAF_N);
  PROPS.leafMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  PROPS.leafMesh.frustumCulled = false;
}
function updateProps(t) {
  BOXES.n = 0;
  drawVillagers(t);
  drawHerd(t);
  drawBirds(t);
  drawFish(t);
  BOXES.mesh.count = BOXES.n;
  BOXES.mesh.instanceMatrix.needsUpdate = true;
  BOXES.attr.needsUpdate = true;
  updateFallingLeaves(t);
}
