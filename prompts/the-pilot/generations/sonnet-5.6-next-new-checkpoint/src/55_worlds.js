// ---------------------------------------------------------------------------
// special materials: canopy glass, holograms, coolant, lens glass
// ---------------------------------------------------------------------------
const GLASS_VERT = `
uniform mat4 uR2L;
out vec3 vP; out vec3 vL; out vec3 vN;
void main(){ vec4 wp = modelMatrix*vec4(position, 1.0); vP = wp.xyz; vL = (uR2L*wp).xyz; vN = mat3(modelMatrix)*normal; gl_Position = projectionMatrix*viewMatrix*wp; }
`;
const GLASS_FRAG = `
precision highp float; precision highp sampler3D;
${GLSL_COMMON}
${GLSL_CANOPY}
in vec3 vP; in vec3 vL; in vec3 vN; layout(location=0) out vec4 outColor;
uniform samplerCube uEnvIn, uEnvOut; uniform sampler3D uNoise;
uniform float uMer, uSeedT, uRibW, uMode, uGain, uCamR;
uniform vec3 uSunE, uSunJit;
void main(){
  vec3 q = normalize(vL);
  vec3 T = canopyT(q, uMer, uSeedT, uRibW*0.8, 0.0008);
  float open = clamp(max(T.r, max(T.g, T.b)), 0.0, 1.0);
  if (open < 0.02) discard;
  vec3 tint = T/open;
  float fade = smoothstep(0.15, 2.2, abs(uCamR - 10.03));
  vec3 V = normalize(cameraPosition - vP);
  float side = dot(V, q) > 0.0 ? 1.0 : -1.0;
  vec3 N = q*side;
  float nv = clamp(dot(N, V), 0.0, 1.0);
  vec4 sm = texture(uNoise, q*3.3);
  vec4 sm2 = texture(uNoise, q*17.0);
  float smudge = smoothstep(0.5, 0.85, sm.r*0.7 + sm2.a*0.4);
  if (uMode < 0.5) { // transmission tint
    outColor = vec4(mix(vec3(1.0), clamp(tint, 0.0, 1.0)*0.94 + 0.06, (0.17 + 0.2*(1.0 - nv))*fade), 1.0);
    return;
  }
  float fres = 0.025 + 0.975*pow(1.0 - nv, 5.0);
  vec3 R = reflect(-V, N);
  vec3 env = side > 0.0 ? textureLod(uEnvOut, R, 0.6 + smudge*2.0).rgb : textureLod(uEnvIn, R, 0.6 + smudge*2.0).rgb;
  float phase = (1.0 - nv)*1.9 + hash13(floor(q*3.0) + uSeedT)*0.35 + sm.a*0.3;
  vec3 irid = 0.5 + 0.5*cos(6.2831*(phase + vec3(0.02, 0.36, 0.70)));
  irid = mix(irid, clamp(tint, 0.0, 1.0), 0.45);
  float graze = pow(1.0 - nv, 2.0);
  vec3 col = env*(fres + 0.035)*mix(vec3(1.0), irid*1.7, 0.65);
  col += irid*(0.010 + 0.17*graze)*dot(env, vec3(0.2, 0.5, 0.3))*1.6 + irid*irid*graze*0.045;
  // sun glint and smear halo on the pane
  vec3 Rs = reflect(-V, N);
  float s = max(dot(Rs, uSunJit), 0.0);
  col += uSunE*irid*(pow(s, 900.0)*1.4 + pow(s, 60.0)*0.025*(0.3 + smudge*2.0));
  float fwd = max(dot(-V, uSunJit), 0.0);
  col += uSunE*tint*pow(fwd, 40.0)*0.012*smudge;
  outColor = vec4(col*open*fade*uGain, 1.0);
}
`;
function makeGlass(k, zoneUniforms) {
  const mk = (mode) => {
    const m = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, vertexShader: GLASS_VERT, fragmentShader: GLASS_FRAG,
      uniforms: {
        uR2L: zoneUniforms.uR2L, uEnvIn: { value: null }, uEnvOut: { value: null }, uNoise: G_UNI.uNoise,
        uMer: { value: CANOPY[k].mer }, uSeedT: { value: CANOPY[k].seedT }, uRibW: { value: CANOPY[k].ribW },
        uMode: { value: mode }, uGain: { value: 1 }, uCamR: { value: 20 }, uSunE: zoneUniforms.uSunE, uSunJit: G_UNI.uSunJit,
      },
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      blending: THREE.CustomBlending, blendEquation: THREE.AddEquation,
      blendSrc: mode ? THREE.OneFactor : THREE.ZeroFactor, blendDst: mode ? THREE.OneFactor : THREE.SrcColorFactor,
      blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    });
    return m;
  };
  const geo = new THREE.SphereGeometry(10.03, 192, 128);
  const g = new THREE.Group();
  const mats = [mk(0), mk(1)];
  mats.forEach((m, i) => {
    const mesh = new THREE.Mesh(geo, m);
    mesh.renderOrder = 10 + i;
    mesh.layers.set(1);
    g.add(mesh);
  });
  return { group: g, mats };
}

// lens glass: dome with anti-reflection coating colours and a sharp reflection
const CANOPY_LENS = '12.0';
function makeLensGlass() {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: `out vec3 vP; out vec3 vN; out vec3 vO; void main(){ vec4 wp = modelMatrix*vec4(position,1.0); vP = wp.xyz; vN = mat3(modelMatrix)*normal; vO = position; gl_Position = projectionMatrix*viewMatrix*wp; }`,
    fragmentShader: `
      precision highp float; precision highp sampler3D; in vec3 vP; in vec3 vN; in vec3 vO; layout(location=0) out vec4 outColor;
      uniform samplerCube uEnv; uniform sampler3D uNoise; uniform vec3 uSunE, uSunJit;
      ${GLSL_COMMON}
      ${GLSL_CANOPY}
      void main(){
        vec3 V = normalize(cameraPosition - vP); vec3 N = normalize(vN);
        float nv = clamp(dot(N, V), 0.0, 1.0);
        vec3 R = reflect(-V, N);
        vec3 env = textureLod(uEnv, R, 0.0).rgb;
        // multilayer coating: magenta and green reflections like a camera lens
        float ph = (1.0 - nv)*3.4 + length(vO.xy)*1.1;
        vec3 coat = mix(vec3(0.85, 0.18, 1.0), vec3(0.10, 1.0, 0.45), 0.5 + 0.5*sin(ph*6.0 + 0.6));
        coat = mix(coat, vec3(0.2, 0.45, 1.0), smoothstep(0.1, 0.4, 1.0 - nv)*0.6);
        float f = 0.035 + 0.965*pow(1.0 - nv, 5.0);
        vec3 col = env*f*0.9*coat;
        // the canopy mirrored on the front element: crisp coloured windows, dark between them
        vec3 pane = canopyT(R, ${CANOPY_LENS}, 3.0, 0.03, 0.006);
        float band = smoothstep(0.30, 0.36, R.y)*smoothstep(0.80, 0.70, R.y);
        col += pane*pane*band*0.16;
        // two soft strip lights and a small warm one
        vec2 q = R.xy;
        float s1 = smoothstep(0.035, 0.0, abs(length(q - vec2(0.18, -0.28)) - 0.78) - 0.02)*smoothstep(0.15, -0.25, q.x)*smoothstep(0.0, 0.3, q.y);
        float s2 = smoothstep(0.03, 0.0, abs(length(q + vec2(0.12, -0.2)) - 0.80) - 0.012)*smoothstep(0.1, 0.45, q.x)*smoothstep(0.05, -0.3, q.y);
        float s3 = smoothstep(0.075, 0.03, length((q - vec2(0.46, 0.34))*vec2(1.0, 1.6)));
        col += vec3(0.55, 0.30, 1.0)*s1*1.5 + vec3(1.0, 0.42, 0.62)*s2*1.2 + vec3(1.0, 0.72, 0.32)*s3*1.6;
        float s = max(dot(R, uSunJit), 0.0);
        col += uSunE*coat*(pow(s, 1800.0)*3.0 + pow(s, 120.0)*0.012);
        // dust specks and a faint wipe mark
        float d = texture(uNoise, vO*9.0).b; float w = texture(uNoise, vec3(vO.x*3.0 + vO.y*1.4, (vO.y - vO.x*0.5)*28.0, 0.3)).r;
        col += vec3(0.05, 0.06, 0.07)*smoothstep(0.86, 0.93, d) + coat*0.004*smoothstep(0.62, 0.8, w);
        outColor = vec4(col, 1.0);
      }`,
    uniforms: { uEnv: { value: null }, uNoise: G_UNI.uNoise, uSunE: { value: V3(9, 8, 7) }, uSunJit: G_UNI.uSunJit },
    transparent: true, depthWrite: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
  });
}

// holograms: soft additive light, abstract shapes only
const HOLO_MAT = () => new THREE.ShaderMaterial({
  glslVersion: THREE.GLSL3,
  vertexShader: `in vec4 aCol; in vec4 aPar; out vec3 vC; out float vK; out vec3 vO; out vec3 vP; out vec3 vN;
    void main(){ vec4 wp = modelMatrix*vec4(position,1.0); vP = wp.xyz; vN = mat3(modelMatrix)*normal; vC = pow(aCol.rgb, vec3(2.2)); float k = aPar.w/255.0; vK = k*k*40.0; vO = position; gl_Position = projectionMatrix*viewMatrix*wp; }`,
  fragmentShader: `precision highp float; in vec3 vC; in float vK; in vec3 vO; in vec3 vP; in vec3 vN; layout(location=0) out vec4 o; uniform float uTime, uGain;
    void main(){ float soft = 0.75 + 0.25*sin(length(vO.xy)*38.0 - uTime*6.2831*0.5); o = vec4(vC*vK*soft*uGain, 1.0); }`,
  uniforms: { uTime: G_UNI.uTime, uGain: { value: 1 } },
  transparent: true, depthWrite: false, side: THREE.DoubleSide,
  blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
});

// a floating instrument: rings, arcs, dots and polygons
function buildHolo(mat, size, cols, seed, hollow = false) {
  const g = new THREE.Group();
  const r = rng(seed);
  const layers = [];
  const flat = (b, ro, ri, a0, a1, col, k) => {
    const P = new Prim();
    const n = Math.max(4, Math.round((a1 - a0) / TAU * 96));
    for (let i = 0; i <= n; i++) {
      const a = lerp(a0, a1, i / n);
      P.v(Math.cos(a) * ri, Math.sin(a) * ri, 0, 0, 0, 1);
      P.v(Math.cos(a) * ro, Math.sin(a) * ro, 0, 0, 0, 1);
    }
    for (let i = 0; i < n; i++) P.quad(i * 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    b.add(P, null, emit(col, k));
  };
  for (let l = 0; l < (hollow ? 2 : 3); l++) {
    const b = new Builder(seed + l);
    const R = size * (1.0 - l * 0.26);
    const col = cols[l % cols.length];
    if (l === 0) {
      flat(b, R, R * 0.975, 0, TAU, col, 0.7);
      for (let i = 0; i < 60; i++) flat(b, R * 0.95, R * (i % 5 === 0 ? 0.87 : 0.91), (i / 60) * TAU, (i / 60) * TAU + 0.018, col, 0.9);
    } else if (l === 1) {
      let a = r() * TAU;
      for (let i = 0; i < 5; i++) { const w = 0.3 + r() * 0.8; flat(b, R, R * 0.88, a, a + w, col, 0.75); a += w + 0.18 + r() * 0.35; }
      flat(b, R * 0.8, R * 0.785, 0, TAU, col, 0.5);
    } else {
      for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; const x = Math.cos(a) * R * 0.78, y = Math.sin(a) * R * 0.78; const P = new Prim(); const c = P.v(x, y, 0, 0, 0, 1); for (let j = 0; j <= 12; j++) P.v(x + Math.cos((j / 12) * TAU) * R * 0.07, y + Math.sin((j / 12) * TAU) * R * 0.07, 0, 0, 0, 1); for (let j = 1; j <= 12; j++) P.tri(c, j, j + 1); b.add(P, null, emit(col, 0.9)); }
      for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU, a2 = ((i + 1) / 6) * TAU; const p = V3(Math.cos(a) * R * 0.5, Math.sin(a) * R * 0.5, 0), q = V3(Math.cos(a2) * R * 0.5, Math.sin(a2) * R * 0.5, 0); b.tube([p, q], R * 0.012, 5, 1, emit(col, 0.8)); b.tube([p, V3(0, 0, 0)], R * 0.006, 4, 1, emit(col, 0.5)); }
      flat(b, R * 0.16, R * 0.11, 0, TAU, col, 1.2);
    }
    const mesh = b.mesh(mat, 'holo');
    mesh.layers.set(1);
    mesh.renderOrder = 20;
    mesh.position.z = l * size * 0.07;
    g.add(mesh);
    layers.push(mesh);
  }
  g.userData.spin = (t) => {
    layers[0].rotation.z = (TAU * t) / 40;
    layers[1].rotation.z = (-TAU * 3 * t) / 40;
    if (layers[2]) layers[2].rotation.z = (TAU * 2 * t) / 40;
  };
  return g;
}

// coolant: glowing turquoise liquid with flowing foam (periodic in 40 s)
function makeLiquid(zoneUniforms, fall) {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: `out vec3 vP; out vec3 vN; out vec2 vU; void main(){ vec4 wp = modelMatrix*vec4(position,1.0); vP = wp.xyz; vN = mat3(modelMatrix)*normal; vU = uv; gl_Position = projectionMatrix*viewMatrix*wp; }`,
    fragmentShader: `
      precision highp float; precision highp sampler3D; in vec3 vP; in vec3 vN; in vec2 vU; layout(location=0) out vec4 outColor;
      uniform sampler3D uNoise; uniform samplerCube uEnv; uniform float uTime, uFall, uEnvGain; uniform vec3 uSunE, uSunJit; uniform float uGlow;
      void main(){
        vec3 V = normalize(cameraPosition - vP); vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N;
        float flow = uTime/40.0*(uFall > 0.5 ? 32.0 : 8.0);
        vec3 c1 = vec3(vU.x*1.9, (vU.y*(uFall > 0.5 ? 0.22 : 0.5) - flow*0.25), 0.37);
        vec3 c2 = vec3(vU.x*4.7 + 0.3, (vU.y*(uFall > 0.5 ? 0.6 : 1.4) - flow), 0.71);
        float a = texture(uNoise, c1).r, b = texture(uNoise, c2).r, d = texture(uNoise, c2*2.0).b;
        vec3 n2 = normalize(N + (vec3(a, b, d) - 0.5)*(uFall > 0.5 ? 0.9 : 0.35));
        float nv = clamp(dot(n2, V), 0.0, 1.0);
        float f = 0.02 + 0.98*pow(1.0 - nv, 5.0);
        vec3 R = reflect(-V, n2);
        vec3 col = textureLod(uEnv, R, 1.0).rgb*uEnvGain*f;
        float foam = smoothstep(0.56, 0.82, a*0.55 + b*0.45 + (uFall > 0.5 ? 0.04 : -0.04));
        float bank = uFall > 0.5 ? 1.0 : smoothstep(0.0, 0.18, vU.x)*smoothstep(1.0, 0.82, vU.x);
        vec3 deep = vec3(0.004, 0.18, 0.24), glow = vec3(0.02, 0.85, 0.86);
        col += mix(deep, glow, 0.25 + 0.75*b*b)*uGlow*(0.55 + 0.45*bank);
        col += vec3(0.75, 0.95, 1.0)*foam*(0.25 + 0.2*max(dot(n2, uSunJit), 0.0))*(uFall > 0.5 ? 2.2 : 1.0);
        col += uSunE*pow(max(dot(R, uSunJit), 0.0), 220.0)*0.3;
        float al = 1.0;
        if (uFall > 0.5) { float e = abs(vU.x - 0.5)*2.0; al = smoothstep(1.0, 0.45, e + (d - 0.5)*0.7)*clamp(0.55 + foam, 0.0, 1.0); }
        // pools are opaque and must store distance in alpha like every solid surface
        outColor = uFall > 0.5 ? vec4(col*al, 1.0 - al) : vec4(col, length(cameraPosition - vP));
      }`,
    uniforms: { uNoise: G_UNI.uNoise, uEnv: zoneUniforms.uEnv, uEnvGain: zoneUniforms.uEnvGain, uTime: G_UNI.uTime, uFall: { value: fall ? 1 : 0 }, uSunE: zoneUniforms.uSunE, uSunJit: G_UNI.uSunJit, uGlow: { value: 1 } },
    side: THREE.DoubleSide,
    transparent: fall, depthWrite: !fall,
    blending: fall ? THREE.CustomBlending : THREE.NormalBlending, blendSrc: THREE.OneFactor, blendDst: THREE.SrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
  });
}
// ribbon following a path; widthDir(u) gives the across direction
function ribbon(points, width, across, segs, nx = 6) {
  const c = new THREE.CatmullRomCurve3(points, false, 'centripetal');
  const len = c.getLength();
  const pos = [], uv = [], nrm = [], idx = [];
  for (let i = 0; i <= segs; i++) {
    const u = i / segs, p = c.getPointAt(u), t = c.getTangentAt(u);
    const a = across.clone().addScaledVector(t, -across.dot(t)).normalize();
    const n = new THREE.Vector3().crossVectors(a, t).normalize();
    const w = typeof width === 'function' ? width(u) : width;
    for (let j = 0; j <= nx; j++) {
      const v = j / nx;
      const q = p.clone().addScaledVector(a, (v - 0.5) * w).addScaledVector(n, Math.sin(v * PI) * w * 0.06);
      pos.push(q.x, q.y, q.z); uv.push(v, (u * len) / Math.max(w, 0.05)); nrm.push(n.x, n.y, n.z);
    }
  }
  for (let i = 0; i < segs; i++) for (let j = 0; j < nx; j++) {
    const a = i * (nx + 1) + j, b = a + nx + 1;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

// ---------------------------------------------------------------- the 400 m hall
function buildHallExtras(capsule, zm, mt, seed) {
  const group = new THREE.Group();
  const b = new Builder(seed), r = rng(seed);
  // bridge cranes spanning the hall
  for (const [y, z, tx] of [[5.6, -5.0, 0.3], [3.4, -7.0, -0.45]]) {
    const hw = Math.sqrt(Math.max(1, 100 - y * y - z * z)) - 0.3;
    lattice(b, V3(-hw, y, z), V3(hw, y, z), 0.26, 36, mt.trim);
    lattice(b, V3(-hw, y, z + 0.75), V3(hw, y, z + 0.75), 0.26, 36, mt.trim);
    b.box(hw * 2, 0.06, 0.4, 0.012, M(0, y + 0.3, z + 0.375), { c: [0.15, 0.16, 0.19], r: 0.45, m: MAT.DECK });
    const x = tx * hw;
    b.box(1.0, 0.45, 1.15, 0.1, M(x, y - 0.45, z + 0.375), mt.main);
    b.box(0.9, 0.1, 0.05, 0.02, M(x, y - 0.45, z + 0.97), mt.stripe);
    for (const dx of [-0.3, 0.3]) b.tube([V3(x + dx, y - 0.65, z + 0.375), V3(x + dx * 0.3, y - 3.1, z + 0.375)], 0.016, 6, 2, mt.dark);
    b.box(0.5, 0.3, 0.5, 0.07, M(x, y - 3.2, z + 0.375), mt.accent);
    b.torus(0.16, 0.045, 24, 8, M(x, y - 3.5, z + 0.375, PI / 2, 0, 0), mt.steel);
    for (let i = -8; i <= 8; i++) b.sphere(0.035, 8, 6, M((i / 8.5) * hw, y - 0.3, z + 1.05), emit(i % 4 === 0 ? [1, 0.45, 0.1] : [1, 0.82, 0.55], 7, i % 4 === 0 ? MAT.LAMP : MAT.EMIT));
  }
  // maintenance towers beside the pilot
  for (const [x, z, h] of [[-5.6, -3.0, 7.6], [5.7, -2.6, 6.4], [-4.4, 3.6, 3.2], [4.8, 3.0, 4.1], [-6.4, 1.0, 4.6]]) {
    const base = V3(x, FLOOR_Y, z);
    lattice(b, base, V3(x, FLOOR_Y + h, z), 0.32, Math.round(h * 3), mt.accentPlain);
    for (let y = FLOOR_Y + 1.1; y < FLOOR_Y + h; y += 1.35) {
      b.box(1.15, 0.05, 1.15, 0.012, M(x, y, z), mt.gun);
      b.ring(0.84, 0.82, 0.02, 4, 0.004, M(x, y + 0.2, z, 0, PI / 4, 0), mt.trim);
      for (let i = 0; i < 4; i++) b.box(0.09, 0.045, 0.045, 0.01, M(x + Math.cos((i * PI) / 2) * 0.55, y + 0.24, z + Math.sin((i * PI) / 2) * 0.55), emit([1, 0.75, 0.4], 8));
    }
    b.sphere(0.08, 10, 8, M(x, FLOOR_Y + h + 0.15, z), emit([1, 0.08, 0.05], 18, MAT.LAMP));
    const reach = V3(-Math.sign(x) * 1.6, 0, -0.3);
    lattice(b, V3(x, FLOOR_Y + h - 0.2, z), V3(x, FLOOR_Y + h - 0.2, z).add(reach), 0.14, 7, mt.trim);
  }
  // rail tracks
  const tracks = [];
  for (const [rx, rz, cz, n, speed] of [[6.3, 6.3, -0.2, 11, 1], [5.2, 5.0, 0.4, 8, -2], [2.6, 2.1, 3.9, 5, 3]]) {
    const at = (u) => V3(Math.cos(u * TAU) * rx, FLOOR_Y + 0.07, Math.sin(u * TAU) * rz + cz);
    for (const off of [-0.09, 0.09]) b.tube(arcPoints((u) => { const p = at(u); const d = at(u + 0.001).sub(p).normalize(); return p.add(V3(-d.z * off, 0, d.x * off)); }, 0, 1, 96), 0.018, 6, 300, mt.steel);
    for (let i = 0; i < 220; i++) { const u = i / 220, p = at(u), d = at(u + 0.001).sub(p).normalize(); b.box(0.28, 0.03, 0.07, 0.008, frameZ(p.add(V3(0, -0.04, 0)), d, V3(0, 1, 0)), mt.dark); }
    tracks.push({ at, n, speed });
  }
  group.add(b.mesh(zm, 'hallStatic'));
  // vehicles
  const car = new Builder(seed + 5);
  car.box(0.24, 0.17, 0.42, 0.04, M(0, 0.15, 0), mt.main);
  car.box(0.2, 0.08, 0.3, 0.025, M(0, 0.27, -0.02), mt.accent);
  car.box(0.18, 0.05, 0.015, 0.004, M(0, 0.17, 0.215), emit([1, 0.85, 0.55], 12));
  car.box(0.14, 0.04, 0.015, 0.004, M(0, 0.17, -0.215), emit([1, 0.08, 0.04], 9));
  for (const x of [-1, 1]) for (const z of [-0.13, 0.13]) car.cyl(0.05, 0.04, 12, 0.008, M(x * 0.11, 0.05, z, 0, 0, PI / 2), mt.dark);
  for (const x of [-1, 1]) car.box(0.012, 0.03, 0.26, 0.003, M(x * 0.123, 0.18, 0), emit([0.15, 0.8, 1], 4));
  const carGeo = car.geometry();
  const cars = [];
  for (const t of tracks) for (let i = 0; i < t.n; i++) { const m = new THREE.Mesh(carGeo, zm); group.add(m); cars.push({ m, t, i }); }
  // coolant waterfalls from the spine, and channels across the deck
  const fallMat = makeLiquid(capsule.zone.u, true), poolMat = makeLiquid(capsule.zone.u, false);
  const spouts = new Builder(seed + 9);
  for (const [az, el, w] of [[2.62, 0.35, 0.8], [-2.55, 0.12, 0.65], [-2.9, 0.55, 0.45]]) {
    const top = sph(az, el, 9.4), out = top.clone().setY(0).normalize().negate();
    const pts = [top.clone()];
    for (let i = 1; i <= 8; i++) { const s = i / 8; const drop = (top.y - FLOOR_Y) * s * s; pts.push(V3(top.x + out.x * 2.0 * s, top.y - drop, top.z + out.z * 2.0 * s)); }
    const mesh = new THREE.Mesh(ribbon(pts, (u) => w * (0.7 + u * 1.1), V3(-out.z, 0, out.x), 60, 8), fallMat);
    mesh.layers.set(1); mesh.renderOrder = 3;
    group.add(mesh);
    spouts.add(pCyl(w * 0.55, 1.4, 20, 0.08), frameY(top.clone().addScaledVector(out, -0.6), out), mt.gun);
    spouts.add(pRing(w * 0.72, w * 0.52, 0.2, 20, 0.04), frameY(top.clone().addScaledVector(out, 0.05), out), mt.accentPlain);
  }
  group.add(spouts.mesh(zm, 'spouts'));
  for (const x of [-3.4, 3.4]) {
    const mesh = new THREE.Mesh(ribbon([V3(x * 1.7, FLOOR_Y - 0.03, -5.5), V3(x, FLOOR_Y - 0.03, -3.0), V3(x, FLOOR_Y - 0.03, 2.0), V3(x * 0.8, FLOOR_Y - 0.03, 6.4)], 0.75, V3(1, 0, 0), 60, 4), poolMat);
    group.add(mesh);
  }
  capsule.update.push((t) => {
    for (const c of cars) {
      const u = fract((c.t.speed * t) / 40 - (c.i * 0.016) + (c.t.speed > 1 ? 0.37 : 0.0));
      const p = c.t.at(u), q = c.t.at(u + 0.002 * Math.sign(c.t.speed));
      c.m.position.copy(p);
      c.m.rotation.set(0, Math.atan2(q.x - p.x, q.z - p.z), 0);
    }
  });
  return group;
}

// ---------------------------------------------------------------- landscapes inside heads
function buildLandscape(capsule, zm, mt, k, seed) {
  const group = new THREE.Group();
  const b = new Builder(seed), r = rng(seed);
  const sc = k === 3 ? 1 : 0.62;
  const rivers = [];
  const R = 7.7;
  const riverPaths = k === 3 ? [[-5.0, -5.5], [4.4, -6.0], [-6.8, -1.0]] : [[-4.6, -5.8], [5.2, -5.0], [6.9, 0.5], [-6.6, 1.8]];
  for (let i = 0; i < riverPaths.length; i++) {
    const [sx, sz] = riverPaths[i];
    const pts = [V3(sx, FLOOR_Y + 0.05, sz)];
    let x = sx, z = sz;
    const tx = Math.sign(sx) * (1.6 + r() * 2.0), tz = 6.9;
    for (let j = 1; j <= 7; j++) {
      const s = j / 7;
      x = lerp(sx, tx, s) + Math.sin(s * 9 + i * 2) * 0.8 + (r() - 0.5) * 0.4;
      z = lerp(sz, tz, s);
      const l = Math.hypot(x, z);
      if (l > R - 0.2) { x *= (R - 0.2) / l; z *= (R - 0.2) / l; }
      pts.push(V3(x, FLOOR_Y + 0.05, z));
    }
    rivers.push(new THREE.CatmullRomCurve3(pts));
  }
  const riverSamples = [];
  for (const c of rivers) for (let i = 0; i <= 60; i++) riverSamples.push(c.getPointAt(i / 60));
  const clear = (x, z, s) => {
    if (Math.hypot(x, z + 1.8) < 2.7 + s) return false;
    if (Math.abs(x) < 3.1 && z > -2 && z < 2.2) return false;
    for (const p of riverSamples) if ((p.x - x) ** 2 + (p.z - z) ** 2 < (0.34 * sc + s) ** 2) return false;
    return true;
  };
  const warm = [[1, 0.72, 0.36], [1, 0.86, 0.62], [0.5, 0.82, 1], [1, 0.5, 0.18], [0.9, 0.3, 0.8]];
  const nStruct = k === 3 ? 760 : 1500;
  let placed = 0, guard = 0;
  while (placed < nStruct && guard++ < nStruct * 8) {
    const a = r() * TAU, rad = Math.sqrt(r()) * (R - 0.25);
    const x = Math.cos(a) * rad, z = Math.sin(a) * rad;
    const s = (0.05 + r() * r() * 0.26) * sc;
    if (!clear(x, z, s)) continue;
    placed++;
    const back = smooth(2, -6, z);
    const h = (0.06 + Math.pow(r(), 2.6) * (0.5 + back * 1.5)) * sc;
    const u = r();
    const mat = u < 0.34 ? mt.gun : u < 0.52 ? mt.main2 : u < 0.66 ? mt.main : u < 0.76 ? mt.alu : u < 0.84 ? mt.accent : u < 0.9 ? mt.foil : mt.dark;
    const y0 = FLOOR_Y;
    const type = r();
    if (type < 0.55) {
      let y = y0, w = s * 1.7, tiers = 1 + ((r() * 3) | 0);
      for (let t = 0; t < tiers; t++) {
        const hh = h / tiers * (1.2 - t * 0.2);
        b.box(w, hh, w * (0.7 + r() * 0.5), w * 0.06, M(x, y + hh / 2, z, 0, r() < 0.5 ? 0 : a, 0), t === 0 ? mat : mt.gun);
        b.box(w * 1.06, hh * 0.05, w * 0.9, w * 0.02, M(x, y + hh, z), mt.steel);
        // windows
        const rows = Math.min(4, 1 + ((hh / (0.05 * sc)) | 0));
        const col = warm[(r() * r() * 5) | 0];
        for (let q = 0; q < rows; q++) if (r() < 0.65) b.box(w * (0.3 + r() * 0.6), 0.008 * sc + 0.003, 0.006, 0.001, M(x, y + (q + 0.5) * hh / rows, z + w * 0.48), emit(col, 5 + r() * 6));
        for (let q = 0; q < rows; q++) if (r() < 0.4) b.box(0.006, 0.008 * sc + 0.003, w * (0.3 + r() * 0.5), 0.001, M(x + w * 0.51, y + (q + 0.5) * hh / rows, z), emit(col, 4 + r() * 5));
        y += hh; w *= 0.72;
      }
      if (r() < 0.2) { b.tube([V3(x, y, z), V3(x, y + h * 0.6, z)], 0.006 * sc + 0.002, 5, 1, mt.steel); b.sphere(0.014 * sc + 0.004, 6, 4, M(x, y + h * 0.6, z), emit([1, 0.1, 0.05], 20, MAT.LAMP)); }
    } else if (type < 0.74) {
      b.cyl(s * 0.8, h * 0.8, 24, s * 0.08, M(x, y0 + h * 0.4, z), mat);
      b.sphere(s * 0.8, 24, 8, M(x, y0 + h * 0.8, z, 0, 0, 0, 1, 0.45, 1), mt.alu, 0, PI / 2);
      b.ring(s * 0.84, s * 0.78, 0.012, 24, 0.002, M(x, y0 + h * 0.55, z), mt.trim);
      for (let q = 0; q < 6; q++) b.sphere(0.011 * sc + 0.003, 6, 4, M(x + Math.cos(q) * s * 0.85, y0 + h * 0.56, z + Math.sin(q) * s * 0.85), emit(warm[0], 8));
    } else if (type < 0.88) {
      lattice(b, V3(x, y0, z), V3(x, y0 + h * 1.5, z), s * 0.2, 6, mt.accentPlain);
      const tip = V3(x + Math.cos(a * 3) * h, y0 + h * 1.5, z + Math.sin(a * 3) * h);
      lattice(b, V3(x, y0 + h * 1.5, z), tip, s * 0.13, 6, mt.trim);
      b.sphere(0.016 * sc + 0.004, 6, 4, M(tip.x, tip.y, tip.z), emit([1, 0.3, 0.05], 18, MAT.LAMP));
    } else {
      const len = 0.4 + r() * 1.2, ang = r() * PI;
      const dx = Math.cos(ang) * len / 2, dz = Math.sin(ang) * len / 2;
      b.tube([V3(x - dx, y0 + h * 0.5, z - dz), V3(x + dx, y0 + h * 0.5, z + dz)], s * 0.18, 8, 1, r() < 0.5 ? mt.copper : mt.foil);
      for (let q = -2; q <= 2; q++) b.box(s * 0.1, h * 0.5, s * 0.1, s * 0.02, M(x + (dx * q) / 2.2, y0 + h * 0.25, z + (dz * q) / 2.2), mt.steel);
    }
  }
  // lit roads
  for (let i = 0; i < 26; i++) {
    const a0 = r() * TAU, a1 = a0 + (r() - 0.5) * 2.2, r0 = 2.8 + r() * 4.6, r1 = 2.8 + r() * 4.6;
    const col = r() < 0.7 ? [1, 0.62, 0.22] : [0.35, 0.8, 1];
    const n = 50;
    for (let j = 0; j <= n; j++) {
      const s = j / n, a = lerp(a0, a1, s), rr = lerp(r0, r1, s);
      const x = Math.cos(a) * rr, z = Math.sin(a) * rr;
      if (Math.hypot(x, z) > R - 0.1) continue;
      b.box(0.022 * sc, 0.01, 0.022 * sc, 0.002, M(x, FLOOR_Y + 0.012, z), emit(col, 6));
    }
  }
  // river banks
  for (const c of rivers) {
    for (const s of [-1, 1]) {
      const pts = [];
      for (let i = 0; i <= 40; i++) { const p = c.getPointAt(i / 40), t = c.getTangentAt(i / 40); pts.push(p.add(V3(-t.z, 0, t.x).multiplyScalar(s * 0.25 * sc))); }
      b.tube(pts, 0.06 * sc, 8, 120, mt.gun);
      for (let i = 0; i < pts.length; i += 2) b.sphere(0.014 * sc + 0.004, 6, 4, M(pts[i].x, pts[i].y + 0.08 * sc, pts[i].z), emit([0.2, 0.9, 1], 7));
    }
  }
  // great gantries arching behind the pilot
  for (const [z, y, rad] of [[-5.8, 3.6, 0.3], [-7.2, 5.2, 0.22]]) {
    const hw = Math.sqrt(Math.max(1, 100 - y * y - z * z)) - 0.2;
    lattice(b, V3(-hw, y, z), V3(hw, y, z), rad * sc, 40, mt.trim);
    for (let i = -10; i <= 10; i++) b.sphere(0.04 * sc, 8, 6, M((i / 10.5) * hw, y - rad * 1.2, z), emit([1, 0.8, 0.5], 9));
    for (const x of [-hw * 0.55, hw * 0.42]) {
      b.tube([V3(x, y, z), V3(x, y - 3.4, z)], 0.02 * sc, 6, 1, mt.dark);
      b.box(0.35 * sc, 0.25 * sc, 0.35 * sc, 0.05, M(x, y - 3.5, z), mt.stripe);
    }
  }
  group.add(b.mesh(zm, 'landscape'));
  const poolMat = makeLiquid(capsule.zone.u, false);
  poolMat.uniforms.uGlow.value = 1.35;
  for (const c of rivers) group.add(new THREE.Mesh(ribbon(c.points, 0.46 * sc, V3(1, 0, 0), 120, 4), poolMat));
  // coolant falls from the spine into the rivers
  const fallMat = makeLiquid(capsule.zone.u, true);
  for (let i = 0; i < 2; i++) {
    const start = rivers[i].points[0];
    const az = Math.atan2(start.x, start.z), top = sph(az, 0.2 - i * 0.25, 9.4);
    const pts = [];
    for (let j = 0; j <= 8; j++) { const s = j / 8; pts.push(V3(lerp(top.x, start.x, s), top.y - (top.y - FLOOR_Y) * s * s, lerp(top.z, start.z, s))); }
    const mesh = new THREE.Mesh(ribbon(pts, (u) => 0.18 + u * 0.4, V3(Math.cos(az), 0, -Math.sin(az)), 60, 6), fallMat);
    mesh.layers.set(1); mesh.renderOrder = 3;
    group.add(mesh);
  }
  return group;
}
