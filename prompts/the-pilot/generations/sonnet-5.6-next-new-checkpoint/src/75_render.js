// ---------------------------------------------------------------------------
// renderer: accumulation rendering. Each film frame averages many samples that
// jitter time (shutter), sub-pixel position, lens aperture, sun disc and one
// sky-visibility direction, so depth of field, motion blur, soft shadows,
// ambient occlusion and anti-aliasing all come from the same real optics.
// ---------------------------------------------------------------------------
const FS_VERT = `out vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const FAR_D = 65000;
const ENV_GAIN = [0, 0.55, 0.46, 0.52, 0.66, 1.7];

const mkFS = (fragmentShader, uniforms, extra = {}) => new THREE.ShaderMaterial(Object.assign({
  glslVersion: THREE.GLSL3, vertexShader: FS_VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false,
}, extra));

const BG_FRAG = `
precision highp float;
layout(location=0) out vec4 outColor; in vec2 vUv;
uniform int uMode;
uniform sampler2D uTex;
uniform samplerCube uCube;
uniform vec3 uR, uU, uF, uR0, uU0, uF0, uRel;
uniform vec2 uTan, uShift, uTan0, uShift0;
void main(){
  vec2 ndc = vUv*2.0 - 1.0 + uShift;
  vec3 rd = normalize(uF + uR*ndc.x*uTan.x + uU*ndc.y*uTan.y);
  vec3 col = vec3(0.0);
  if (uMode == 0) {
    // the planet was drawn once for the frame; look it up through the central camera
    float z = max(dot(rd, uF0), 1e-4);
    vec2 s = vec2(dot(rd, uR0)/z/uTan0.x, dot(rd, uU0)/z/uTan0.y) - uShift0;
    col = texture(uTex, s*0.5 + 0.5).rgb;
  } else if (uMode == 1) {
    // parallax-corrected view of everything beyond the parent head
    vec3 q = uRel;
    float b = dot(q, rd), c = dot(q, q) - 1.0, disc = b*b - c;
    vec3 d = (c < 0.0 && disc > 0.0) ? q + rd*(-b + sqrt(disc)) : rd;
    col = textureLod(uCube, d, 0.0).rgb;
  }
  outColor = vec4(col, ${FAR_D}.0);
}
`;

const COPY_FRAG = `
precision highp float; layout(location=0) out vec4 o; in vec2 vUv;
uniform sampler2D uTex; uniform float uK;
void main(){ o = texture(uTex, vUv)*uK; }
`;

const DOWN_FRAG = `
precision highp float; layout(location=0) out vec4 o; in vec2 vUv;
uniform sampler2D uTex; uniform vec2 uTexel; uniform float uFirst;
vec3 s(vec2 d){ vec3 c = texture(uTex, vUv + d*uTexel).rgb; if (uFirst > 0.5) c = min(c, vec3(60.0)); return c; }
void main(){
  vec3 a = s(vec2(-2, -2)), b = s(vec2(0, -2)), c = s(vec2(2, -2));
  vec3 d = s(vec2(-2, 0)), e = s(vec2(0, 0)), f = s(vec2(2, 0));
  vec3 g = s(vec2(-2, 2)), h = s(vec2(0, 2)), i = s(vec2(2, 2));
  vec3 j = s(vec2(-1, -1)), k = s(vec2(1, -1)), l = s(vec2(-1, 1)), m = s(vec2(1, 1));
  vec3 r = e*0.125 + (a + c + g + i)*0.03125 + (b + d + f + h)*0.0625 + (j + k + l + m)*0.125;
  o = vec4(r, 1.0);
}
`;
const UP_FRAG = `
precision highp float; layout(location=0) out vec4 o; in vec2 vUv;
uniform sampler2D uTex, uLow; uniform vec2 uTexel; uniform float uR;
vec3 s(vec2 d){ return texture(uLow, vUv + d*uTexel).rgb; }
void main(){
  vec3 u = s(vec2(0))*4.0 + (s(vec2(1, 0)) + s(vec2(-1, 0)) + s(vec2(0, 1)) + s(vec2(0, -1)))*2.0 + s(vec2(1, 1)) + s(vec2(-1, 1)) + s(vec2(1, -1)) + s(vec2(-1, -1));
  o = vec4(texture(uTex, vUv).rgb + u/16.0*uR, 1.0);
}
`;

// lens + film: bloom, vignette, chromatic aberration, AgX with a punchy look, grain
const FINAL_FRAG = `
precision highp float; layout(location=0) out vec4 o; in vec2 vUv;
uniform sampler2D uTex, uBloom;
uniform vec2 uTexel;
uniform float uExposure, uBloomK, uSeed, uFade, uSat;
const mat3 S2R = mat3(vec3(0.6274, 0.0691, 0.0164), vec3(0.3293, 0.9195, 0.0880), vec3(0.0433, 0.0113, 0.8956));
const mat3 R2S = mat3(vec3(1.6605, -0.1246, -0.0182), vec3(-0.5876, 1.1329, -0.1006), vec3(-0.0728, -0.0083, 1.1187));
const mat3 INSET = mat3(vec3(0.856627153315983, 0.137318972929847, 0.11189821299995), vec3(0.0951212405381588, 0.761241990602591, 0.0767994186031903), vec3(0.0482516061458583, 0.101439036467562, 0.811302368396859));
const mat3 OUTSET = mat3(vec3(1.1271005818144368, -0.1413297634984383, -0.14132976349843826), vec3(-0.11060664309660323, 1.157823702216272, -0.11060664309660294), vec3(-0.016493938717834573, -0.016493938717834257, 1.2519364065950405));
vec3 contrastApprox(vec3 x){ vec3 x2 = x*x, x4 = x2*x2; return 15.5*x4*x2 - 40.14*x4*x + 31.96*x4 - 6.868*x2*x + 0.4298*x2 + 0.1191*x - 0.00232; }
vec3 agx(vec3 c){
  c = INSET*(S2R*c);
  c = clamp((log2(max(c, 1e-10)) + 12.47393)/16.5, 0.0, 1.0);
  c = contrastApprox(c);
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = pow(max(c, 0.0), vec3(1.30));
  float l2 = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = l2 + uSat*(c - l2);
  c = OUTSET*c;
  c = pow(max(c, 0.0), vec3(2.2));
  return clamp(R2S*c, 0.0, 1.0);
}
vec3 enc(vec3 c){ return mix(c*12.92, 1.055*pow(c, vec3(1.0/2.4)) - 0.055, step(0.0031308, c)); }
float h12(vec2 p){ vec3 p3 = fract(vec3(p.xyx)*0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y)*p3.z); }
void main(){
  vec2 c = vUv - 0.5;
  float r2 = dot(c*vec2(0.8, 1.0), c*vec2(0.8, 1.0));
  vec2 ca = c*r2*0.0052;
  vec3 bloom = texture(uBloom, vUv).rgb;
  vec3 acc = vec3(0.0);
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    float w = (i == 0 ? 0.56 : 0.22)*(j == 0 ? 0.56 : 0.22);
    vec2 uv = vUv + vec2(i, j)*uTexel*0.78;
    vec3 s = vec3(texture(uTex, uv + ca).r, texture(uTex, uv).g, texture(uTex, uv - ca).b);
    s = mix(s, bloom, uBloomK);
    float vig = 1.0 - 0.42*smoothstep(0.08, 0.55, r2);
    acc += agx(s*uExposure*vig)*w;
  }
  vec3 col = enc(acc*uFade);
  float lum = dot(col, vec3(0.3, 0.6, 0.1));
  float g = h12(gl_FragCoord.xy + uSeed*vec2(17.31, 41.77)) + h12(gl_FragCoord.xy*1.37 + uSeed*vec2(5.11, 9.73)) - 1.0;
  col += g*0.018*(1.0 - lum*0.7)*smoothstep(0.0, 0.08, lum + 0.02);
  col += (h12(gl_FragCoord.xy*0.71 + uSeed) - 0.5)/255.0;
  o = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`;

const TAA_FRAG = `
precision highp float; layout(location=0) out vec4 o; in vec2 vUv;
uniform sampler2D uCur, uHist, uDepth;
uniform vec3 uR, uU, uF, uR1, uU1, uF1, uDelta;
uniform vec2 uTan, uShift, uTan1, uShift1, uTexel;
uniform float uScaleR, uBlend;
void main(){
  ivec2 ip = ivec2(gl_FragCoord.xy);
  vec4 cur = texelFetch(uCur, ip, 0);
  float d = min(texelFetch(uDepth, ip, 0).a, 60000.0);
  vec2 ndc = vUv*2.0 - 1.0 + uShift;
  vec3 rd = normalize(uF + uR*ndc.x*uTan.x + uU*ndc.y*uTan.y);
  vec3 p = rd*d*uScaleR + uDelta;
  float z = max(dot(p, uF1), 1e-5);
  vec2 s = vec2(dot(p, uR1)/z/uTan1.x, dot(p, uU1)/z/uTan1.y) - uShift1;
  vec2 uv = s*0.5 + 0.5;
  vec3 mn = vec3(1e9), mx = vec3(-1e9);
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec3 c = texelFetch(uCur, ip + ivec2(i, j), 0).rgb;
    mn = min(mn, c); mx = max(mx, c);
  }
  float a = uBlend;
  vec3 h = texture(uHist, uv).rgb;
  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) a = 1.0;
  h = clamp(h, mn, mx);
  o = vec4(mix(h, cur.rgb, a), cur.a);
}
`;

const SHADOWP_VERT = `
uniform vec3 uC; uniform vec3 uDir; uniform float uRange; out float vD;
void main(){ vec4 wp = modelMatrix*vec4(position, 1.0); vD = 0.5 - dot(wp.xyz - uC, uDir)/uRange; gl_Position = projectionMatrix*viewMatrix*wp; }
`;
const SHADOWP_FRAG = `precision highp float; in float vD; layout(location=0) out vec4 o; void main(){ o = vec4(vD, 0.0, 0.0, 1.0); }`;

function makeEngine(renderer, opts) {
  const OUT_W = opts.width || 1080, OUT_H = opts.height || 1350;
  const E = { renderer, W: null, ss: 0, ready: false };
  renderer.autoClear = false;
  renderer.setPixelRatio(1);
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  const gl = renderer.getContext();
  const floatBlend = renderer.extensions.get('EXT_float_blend');

  const fsScene = new THREE.Scene();
  const fsQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  fsQuad.frustumCulled = false;
  fsScene.add(fsQuad);
  const fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const pass = (mat, target, face) => { fsQuad.material = mat; renderer.setRenderTarget(target, face || 0); renderer.render(fsScene, fsCam); };
  const syncGPU = () => { const px = new Uint8Array(4); renderer.setRenderTarget(null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); };

  const rtOpts = (type, extra = {}) => Object.assign({ type, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping }, extra);
  const shadowRT = (n) => new THREE.WebGLRenderTarget(n, n, { type: THREE.FloatType, format: THREE.RedFormat, depthBuffer: true, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  const nearRT = shadowRT(2048), wideRT = shadowRT(4096), skyRT = shadowRT(1536), keyRT = shadowRT(1024), planetShadowRT = shadowRT(2048);
  G_UNI.uNearTex.value = nearRT.texture; G_UNI.uWideTex.value = wideRT.texture; G_UNI.uSkyTex.value = skyRT.texture; G_UNI.uKeyTex.value = keyRT.texture;

  // ------------------------------------------------------------ size dependent targets
  let T = null;
  function resize(ss) {
    if (E.ss === ss) return;
    E.ss = ss;
    if (T) for (const k in T) [].concat(T[k]).forEach((r) => r.dispose());
    const w = Math.round(OUT_W * ss), h = Math.round(OUT_H * ss);
    const hw = Math.round(w / 2), hh = Math.round(h / 2);
    const sample = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: true, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    sample.depthTexture = new THREE.DepthTexture(w, h, THREE.FloatType);
    T = {
      sample,
      accum: new THREE.WebGLRenderTarget(w, h, rtOpts(THREE.FloatType, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter })),
      ref: new THREE.WebGLRenderTarget(w, h, rtOpts(THREE.HalfFloatType, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter })),
      comp: new THREE.WebGLRenderTarget(w, h, rtOpts(THREE.HalfFloatType)),
      hist: [new THREE.WebGLRenderTarget(w, h, rtOpts(THREE.HalfFloatType)), new THREE.WebGLRenderTarget(w, h, rtOpts(THREE.HalfFloatType))],
      planet: new THREE.WebGLRenderTarget(w, h, rtOpts(THREE.HalfFloatType)),
      vol: [0, 1, 2].map(() => new THREE.WebGLRenderTarget(hw, hh, rtOpts(THREE.HalfFloatType))),
      down: [], up: [],
    };
    let bw = w, bh = h;
    for (let i = 0; i < 6; i++) {
      bw = Math.max(2, Math.round(bw / 2)); bh = Math.max(2, Math.round(bh / 2));
      T.down.push(new THREE.WebGLRenderTarget(bw, bh, rtOpts(THREE.HalfFloatType)));
      if (i < 5) T.up.push(new THREE.WebGLRenderTarget(bw, bh, rtOpts(THREE.HalfFloatType)));
    }
    E.w = w; E.h = h;
  }

  // ------------------------------------------------------------ materials
  const bgMat = mkFS(BG_FRAG, {
    uMode: { value: 1 }, uTex: { value: null }, uCube: { value: null }, uR: { value: V3() }, uU: { value: V3() }, uF: { value: V3() }, uR0: { value: V3() }, uU0: { value: V3() }, uF0: { value: V3() }, uRel: { value: V3() },
    uTan: { value: new THREE.Vector2() }, uShift: { value: new THREE.Vector2() }, uTan0: { value: new THREE.Vector2() }, uShift0: { value: new THREE.Vector2() },
  });
  const addMat = mkFS(COPY_FRAG, { uTex: { value: null }, uK: { value: 1 } }, { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor });
  const copyMat = mkFS(COPY_FRAG, { uTex: { value: null }, uK: { value: 1 } });
  const downMat = mkFS(DOWN_FRAG, { uTex: { value: null }, uTexel: { value: new THREE.Vector2() }, uFirst: { value: 0 } });
  const upMat = mkFS(UP_FRAG, { uTex: { value: null }, uLow: { value: null }, uTexel: { value: new THREE.Vector2() }, uR: { value: 0.85 } });
  const finalMat = mkFS(FINAL_FRAG, { uTex: { value: null }, uBloom: { value: null }, uTexel: { value: new THREE.Vector2() }, uExposure: { value: 1 }, uBloomK: { value: 0.055 }, uSeed: { value: 0 }, uFade: { value: 1 }, uSat: { value: 1.38 } });
  const taaMat = mkFS(TAA_FRAG, {
    uCur: { value: null }, uHist: { value: null }, uDepth: { value: null }, uR: { value: V3() }, uU: { value: V3() }, uF: { value: V3() }, uR1: { value: V3() }, uU1: { value: V3() }, uF1: { value: V3() }, uDelta: { value: V3() },
    uTan: { value: new THREE.Vector2() }, uShift: { value: new THREE.Vector2() }, uTan1: { value: new THREE.Vector2() }, uShift1: { value: new THREE.Vector2() }, uTexel: { value: new THREE.Vector2() }, uScaleR: { value: 1 }, uBlend: { value: 0.12 },
  });
  const depthMat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: DEPTH_VERT, fragmentShader: DEPTH_FRAG, side: THREE.DoubleSide });

  // ------------------------------------------------------------ scene
  const scene = new THREE.Scene();
  scene.matrixWorldAutoUpdate = false;
  const camera = new THREE.PerspectiveCamera(40, 0.8, 0.02, 1e6);
  camera._reversedDepth = true;
  camera.layers.enable(1);
  camera.matrixAutoUpdate = false;
  camera.matrixWorldAutoUpdate = false;
  const shadowCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.001, 10);
  const keyCam = new THREE.PerspectiveCamera(128, 1, 0.01, 1000);

  let W, Z, planetPass, volPass, compPass, streaks, puffs, fxScene, textures, transLUT;
  let sparks1, sparks1b, sparks2, motes, debrisC3, debrisG, debrisGroup5;
  const envs = [], backs = [], sunBase = [];
  let volMats;

  const setCameraBasis = (cam, pos, right, up, fwd) => {
    const m = cam.matrixWorld;
    m.makeBasis(right, up, fwd.clone().negate());
    m.setPosition(pos);
    cam.matrix.copy(m);
    cam.matrixWorldInverse.copy(m).invert();
    cam.position.copy(pos);
    cam.quaternion.setFromRotationMatrix(m);
  };
  // off-axis thin-lens projection
  const setProjection = (cam, tanX, tanY, shiftY, ax, ay, focus, jx, jy, w, h) => {
    const n = 0.02;
    const cx = (jx * 2 / w) * tanX * n - (ax * n) / focus;
    const cy = -shiftY * tanY * n + (jy * 2 / h) * tanY * n - (ay * n) / focus;
    cam.projectionMatrix.makePerspective(cx - tanX * n, cx + tanX * n, cy + tanY * n, cy - tanY * n, n, 4e5, THREE.WebGLCoordinateSystem, true);
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
  };

  // ------------------------------------------------------------ shadows
  const _clear = new THREE.Color();
  function renderDepth(target, cam) {
    scene.overrideMaterial = depthMat;
    renderer.setRenderTarget(target);
    renderer.setClearColor(_clear.setRGB(FAR_D * 4, 0, 0), 1);
    renderer.clear(true, true, false);
    cam.layers.set(0);
    renderer.render(scene, cam);
    scene.overrideMaterial = null;
    renderer.setClearColor(_clear.setRGB(0, 0, 0), 1);
  }
  function fitOrtho(cam, center, dir, R, depth) {
    cam._reversedDepth = true;
    cam.left = -R; cam.right = R; cam.top = R; cam.bottom = -R; cam.near = depth * 0.001; cam.far = depth * 2;
    cam.position.copy(center).addScaledVector(dir, depth);
    cam.up.set(0, 1, 0);
    if (Math.abs(dir.y) > 0.96) cam.up.set(0, 0, 1);
    cam.lookAt(center);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld(true);
  }
  function sunMap(rt, uVP, uV, uTexel, center, dir, R, depth) {
    fitOrtho(shadowCam, center, dir, R, depth);
    uVP.value.multiplyMatrices(shadowCam.projectionMatrix, shadowCam.matrixWorldInverse);
    uV.value.copy(shadowCam.matrixWorldInverse);
    uTexel.value = (2 * R) / rt.width;
    renderDepth(rt, shadowCam);
  }

  // ------------------------------------------------------------ which worlds exist where
  const capO = (k, pod) => (pod && k === 1 ? POD_G : ORIGIN[k]);
  function levelState(camG, pod) {
    const chain = pod ? [1, 4, 5] : [1, 2, 3, 4, 5];
    for (let j = 0; j < chain.length - 1; j++) {
      const k = chain[j];
      const r = camG.distanceTo(capO(k, pod)) / SCALE[k];
      const w = smooth(9.0, 11.0, r);
      if (w < 1) return { j, w, chain };
    }
    return { j: chain.length - 1, w: 0, chain };
  }
  function levelSet(camG, pod, j, chain, focalPx) {
    const i = chain[j], parent = j + 1 < chain.length ? chain[j + 1] : 5;
    const caps = [];
    for (let m = 0; m <= Math.min(j + 1, chain.length - 1); m++) {
      const k = chain[m];
      if (k === 5) continue;
      const px = (10 * SCALE[k]) / Math.max(1, camG.distanceTo(capO(k, pod))) * focalPx;
      // the pod stays in the scene at any range: its guide rings are hundreds of times wider than it
      if (px > 1.5 || m >= j || (pod && k === 1)) caps.push({ k, px: m >= j && camG.distanceTo(capO(k, pod)) < 10.5 * SCALE[k] ? 1e6 : px });
    }
    return { i, parent, caps, giant: parent >= 4, bg: parent >= 4 ? 'planet' : 'cube', pod };
  }

  function place(camG, u, pod) {
    for (let k = 1; k <= 4; k++) {
      const s = SCALE[k], O = capO(k, pod), g = W.capsules[k].group;
      g.position.copy(O).sub(camG).divideScalar(u);
      g.scale.setScalar(s / u);
      Z[k].u.uR2L.value.makeScale(u / s, u / s, u / s).setPosition((camG.x - ORIGIN[k].x) / s, (camG.y - ORIGIN[k].y) / s, (camG.z - ORIGIN[k].z) / s);
    }
    const g = W.giant.root;
    g.position.copy(MECH4_ROOT).sub(camG).divideScalar(u);
    g.scale.setScalar(SCALE[5] / u);
    debrisGroup5.position.copy(g.position); debrisGroup5.scale.copy(g.scale);
    Z[5].u.uR2L.value.makeScale(u / SCALE[5], u / SCALE[5], u / SCALE[5]).setPosition((camG.x - MECH4_ROOT.x) / SCALE[5], (camG.y - MECH4_ROOT.y) / SCALE[5], (camG.z - MECH4_ROOT.z) / SCALE[5]);
  }
  // uR2L of capsule 1 when it is the pod follows the pod's position
  function placePodZone(camG, u, pod) {
    const O = capO(1, pod);
    Z[1].u.uR2L.value.makeScale(u, u, u).setPosition(camG.x - O.x, camG.y - O.y, camG.z - O.z);
  }

  function applyVisibility(set) {
    const { caps, giant, pod } = set;
    const vis = [false, false, false, false, false];
    for (const c of caps) vis[c.k] = true;
    for (let k = 1; k <= 4; k++) {
      const cap = W.capsules[k];
      cap.group.visible = vis[k];
      const c = caps.find((q) => q.k === k);
      cap.interior.visible = !c || c.px > 3;
    }
    W.capsules[1].shell.visible = !pod;
    W.podShell.visible = pod;
    W.capsules[4].pilot.root.visible = !pod;
    W.giant.root.visible = giant;
    if (E.hidePilot !== undefined) W.mechs[0].root.visible = !E.hidePilot;
    debrisGroup5.visible = giant && set.i === 5;
  }

  function updateGlass(camG, pod) {
    for (let k = 1; k <= 4; k++) {
      const r = camG.distanceTo(capO(k, pod)) / SCALE[k];
      for (const m of W.capsules[k].glass.mats) m.uniforms.uCamR.value = r;
    }
  }

  // ------------------------------------------------------------ cube captures
  function captureCube(size, point, unit, setup, bgSpec, withVol, mip) {
    const rt = new THREE.WebGLCubeRenderTarget(size, { type: THREE.HalfFloatType, generateMipmaps: mip, minFilter: mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false });
    const tmp = new THREE.WebGLRenderTarget(size, size, { type: THREE.HalfFloatType, depthBuffer: true, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    tmp.depthTexture = new THREE.DepthTexture(size, size, THREE.FloatType);
    const volRT = new THREE.WebGLRenderTarget(size >> 1, size >> 1, rtOpts(THREE.HalfFloatType));
    renderer.initRenderTarget(rt);
    rt.texture.generateMipmaps = false;
    const cube = new THREE.CubeCamera(0.01, 1e5, rt);
    cube.coordinateSystem = THREE.WebGLCoordinateSystem;
    cube.updateCoordinateSystem();
    cube.updateMatrixWorld(true);
    const u = unit;
    place(point, u, false);
    const set = setup(point, u);
    scene.updateMatrixWorld(true);
    // one sun map for the capture
    const wk = set.wide;
    sunMap(wideRT, G_UNI.uWideVP, G_UNI.uWideV, G_UNI.uWideTexel, wk.center.clone().sub(point).divideScalar(u), SUN, wk.R / u, (wk.R * 2.2) / u);
    G_UNI.uNearVP.value.copy(G_UNI.uWideVP.value); G_UNI.uNearV.value.copy(G_UNI.uWideV.value); G_UNI.uNearTexel.value = G_UNI.uWideTexel.value; G_UNI.uNearTex.value = wideRT.texture;
    G_UNI.uSunJit.value.copy(SUN); G_UNI.uSkyOn.value = 0; G_UNI.uShadowOn.value = 1;
    for (let k = 1; k <= 5; k++) Z[k].u.uKeyOn.value = 0;
    for (let f = 0; f < 6; f++) {
      const c = cube.children[f];
      c._reversedDepth = true;
      c.updateProjectionMatrix();
      c.layers.enable(1);
      const R = new THREE.Vector3(), U = new THREE.Vector3(), Zv = new THREE.Vector3();
      c.matrixWorld.extractBasis(R, U, Zv);
      const F = Zv.clone().negate();
      const tan = new THREE.Vector2(-1, -1);
      // background
      let bgMode = 2;
      if (bgSpec && bgSpec.planet) {
        const pu = planetPass.uniforms;
        pu.uCam.value.copy(point).sub(PLANET_C).divideScalar(R_PLANET);
        pu.uR.value.copy(R); pu.uU.value.copy(U); pu.uF.value.copy(F); pu.uTan.value.copy(tan); pu.uShift.value.set(0, 0);
        pass(planetPass.mat, tmp);
        syncGPU();
        renderer.setRenderTarget(tmp);
        renderer.clear(false, true, false);
      } else {
        const bu = bgMat.uniforms;
        if (bgSpec && bgSpec.cube) { bgMode = 1; bu.uCube.value = bgSpec.cube; bu.uRel.value.copy(point).sub(bgSpec.center).divideScalar(bgSpec.radius); }
        bu.uMode.value = bgMode; bu.uR.value.copy(R); bu.uU.value.copy(U); bu.uF.value.copy(F); bu.uTan.value.copy(tan); bu.uShift.value.set(0, 0);
        renderer.setRenderTarget(tmp);
        renderer.clear(true, true, false);
        pass(bgMat, tmp);
      }
      renderer.setRenderTarget(tmp);
      renderer.render(scene, c);
      // haze and clouds
      composite({ color: tmp.texture, depth: tmp.texture, R, U, F, tan, shift: new THREE.Vector2(), camG: point, u, set, volTargets: [volRT], volSteps: 96, volPasses: 1, time: 0, noDust: !withVol, noVol: !withVol, target: rt, face: f });
      syncGPU();
    }
    if (mip) {
      rt.texture.generateMipmaps = true;
      pass(addMatZero, rt, 5);
      rt.texture.generateMipmaps = false;
    }
    tmp.dispose(); volRT.dispose();
    G_UNI.uNearTex.value = nearRT.texture;
    return rt.texture;
  }
  // adds nothing; used to trigger mipmap generation on a finished cube face
  const addMatZero = mkFS(`precision highp float; layout(location=0) out vec4 o; void main(){ o = vec4(0.0); }`, {}, { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });

  // ------------------------------------------------------------ volumes + composite
  const DUST = [0, 0.0026, 0.0085, 0.0028, 0];
  function volumeLayers(set) {
    // largest first: parent, current, child
    const ks = set.caps.filter((c) => c.px > 30).map((c) => c.k).sort((a, b) => b - a);
    return ks.slice(0, 3);
  }
  function composite(o) {
    const { R, U, F, tan, shift, camG, u, set, time } = o;
    const cu = compPass.uniforms;
    const ks = volumeLayers(set);
    const has = [0, 0, 0], air = [0, 0, 0];
    const vu = volPass.uniforms;
    ks.forEach((k, n) => {
      const O = capO(k, set.pod), s = SCALE[k];
      cu['uCamL' + n].value.copy(camG).sub(O).divideScalar(s);
      cu.uS.value.setComponent(n, u / s);
      cu.uMPU.value.setComponent(n, s);
      air[n] = k >= 2 ? 1 : 0;
      const kind = k;
      const wantsVol = !o.noVol && (kind >= 3 || (!o.noDust && DUST[kind] > 0));
      if (!wantsVol) return;
      const vt = o.volTargets[Math.min(n, o.volTargets.length - 1)];
      has[n] = 1;
      vu.uDepth.value = o.depth;
      vu.uCamL.value.copy(cu['uCamL' + n].value);
      vu.uR.value.copy(R); vu.uU.value.copy(U); vu.uF.value.copy(F); vu.uTan.value.copy(tan); vu.uShift.value.copy(shift);
      vu.uScale.value = u / s;
      vu.uKind.value = kind;
      vu.uDustK.value = o.noDust ? 0 : DUST[kind];
      vu.uSunE.value.copy(Z[k].u.uSunE.value);
      const au = Z[k].u.uAmbUp.value, ad = Z[k].u.uAmbDn.value;
      vu.uAmbSky.value.copy(au).multiplyScalar(3.0);
      vu.uAmbGround.value.copy(ad).multiplyScalar(2.4);
      vu.uMer.value = CANOPY[k].mer; vu.uSeedT.value = CANOPY[k].seedT; vu.uRibW.value = CANOPY[k].ribW;
      const L = lightningState(time);
      if (kind === 4 && L.f) {
        vu.uFlashE.value = L.e; vu.uFlashPos.value.set(L.f.c[0], FLOOR_Y + 1.35, L.f.c[1]);
        boltPath(L.f).forEach((p, i) => vu.uBolt.value[i].copy(p));
      } else vu.uFlashE.value = 0;
      vu.uCloudT.value = time;
      if (o.clear && kind === 3) vu.uClear.value.set(o.clear[0], o.clear[1], o.clear[2], o.clear[3]); else vu.uClear.value.set(0, 0, 0, 0);
      vu.uSteps.value = o.volSteps;
      const passes = Math.max(1, o.volPasses);
      renderer.setRenderTarget(vt);
      renderer.setClearColor(_clear.setRGB(0, 0, 0), 0);
      renderer.clear(true, false, false);
      renderer.setClearColor(_clear.setRGB(0, 0, 0), 1);
      volPass.mat.transparent = true;
      volPass.mat.blending = THREE.CustomBlending;
      volPass.mat.blendSrc = THREE.ConstantAlphaFactor; volPass.mat.blendDst = THREE.OneFactor;
      volPass.mat.blendSrcAlpha = THREE.ConstantAlphaFactor; volPass.mat.blendDstAlpha = THREE.OneFactor;
      volPass.mat.blendAlpha = 1 / passes;
      for (let p = 0; p < passes; p++) {
        vu.uJit.value = fract(p / passes + 0.37 * (o.jitBase || 0));
        // tiles keep every submission short
        vt.scissorTest = true;
        for (let ty = 0; ty < 2; ty++) for (let tx = 0; tx < 2; tx++) {
          // tiles must not overlap: the passes are additive
          const x0 = Math.floor((tx * vt.width) / 2), x1 = Math.floor(((tx + 1) * vt.width) / 2), y0 = Math.floor((ty * vt.height) / 2), y1 = Math.floor(((ty + 1) * vt.height) / 2);
          vt.scissor.set(x0, y0, x1 - x0, y1 - y0);
          pass(volPass.mat, vt);
        }
        vt.scissorTest = false;
        if (o.sync) syncGPU();
      }
      cu['uVol' + n].value = vt.texture;
      cu.uVolTexel.value.set(1 / vt.width, 1 / vt.height);
    });
    cu.uColor.value = o.color; cu.uDepth.value = o.depth;
    cu.uHas.value.set(has[0], has[1], has[2]);
    cu.uAir.value.set(air[0], air[1], air[2]);
    cu.uR.value.copy(R); cu.uU.value.copy(U); cu.uF.value.copy(F); cu.uTan.value.copy(tan); cu.uShift.value.copy(shift);
    cu.uPlanet.value = set.i === 5 ? 1 : 0;
    cu.uKm.value = u / R_PLANET;
    cu.uCamP.value.copy(camG).sub(PLANET_C).divideScalar(R_PLANET);
    pass(compPass.mat, o.target, o.face);
  }

  // ------------------------------------------------------------ init
  E.init = async function (progress) {
    const t0 = performance.now(), marks = (E.timings = []);
    const mark = (n) => marks.push([n, Math.round(performance.now() - t0)]);
    const step = async (p) => { mark(p); progress(p); await new Promise((r) => setTimeout(r, 0)); };
    await step(0.02);
    G_UNI.uNoise.value = makeNoise3D(renderer);
    await step(0.06);
    W = E.W = buildWorld((p) => progress(0.06 + p * 0.5));
    Z = W.zones;
    for (let k = 1; k <= 5; k++) sunBase[k] = Z[k].u.uSunE.value.clone();
    await step(0.58);
    textures = makePlanetTextures(renderer);
    transLUT = makeTransmittanceLUT(renderer);
    await step(0.68);
    planetPass = makePlanetPass(textures, transLUT);
    volPass = makeVolumePass();
    compPass = makeCompositePass();
    compPass.uniforms.uExtra.value = textures.extra;
    compPass.uniforms.uTrans.value = transLUT;
    for (let k = 1; k <= 4; k++) scene.add(W.capsules[k].group);
    scene.add(W.giant.root);

    // effects
    streaks = makeStreaks(24000);
    puffs = makePuffs(900);
    fxScene = new THREE.Scene();
    fxScene.add(puffs.mesh, streaks.mesh);
    puffs.mesh.renderOrder = 1; streaks.mesh.renderOrder = 2;
    const planes1 = [{ y: 1.66, x0: -0.58, x1: 0.58, z0: -2.65, z1: -1.2 }, { y: -0.25, x0: -2.3, x1: -0.9, z0: -2.7, z1: -1.3 }, { y: -0.25, x0: 0.9, x1: 2.3, z0: -2.7, z1: -1.3 }, { y: FLOOR_Y, x0: -9, x1: 9, z0: -9, z1: 9 }];
    sparks1 = makeSparkSet(11, WELD_TIP, 9.81, 1000, weldOn, 2.1, 1.35, planes1);
    sparks1b = makeSparkSet(37, V3(-1.85, 1.7, -3.05), 9.81, 420, (t) => weldOn((t + 13) % LOOP), 2.0, 1.1, [{ y: FLOOR_Y, x0: -9, x1: 9, z0: -9, z1: 9 }]);
    sparks2 = makeSparkSet(23, V3(1.25, 3.2, -1.3), 9.81 / 20, 130, (t) => 1, 0.45, 0.25, [{ y: FLOOR_Y, x0: -9, x1: 9, z0: -9, z1: 9 }]);
    {
      const r = rng(77);
      motes = Array.from({ length: 1500 }, () => ({ p: V3((r() - 0.5) * 9, -2 + r() * 5.5, -4 + r() * 6.5), ph: r() * TAU, a: 1 + ((r() * 3) | 0), s: r(), c: r() }));
    }
    // debris shed by the raised hands
    {
      const r = rng(91);
      const geo3 = buildDebrisGeo(Z[3].material, 911);
      debrisC3 = Array.from({ length: 90 }, () => { const m = new THREE.Mesh(geo3, Z[3].material); W.capsules[3].interior.add(m); return { m, tau: r() * 22, ox: (r() - 0.5), oz: (r() - 0.5), s: 0.006 + r() * r() * 0.05, a: r() * TAU, w: (r() - 0.5) * 2 }; });
      const geo5 = buildDebrisGeo(Z[5].material, 912);
      debrisGroup5 = new THREE.Group();
      scene.add(debrisGroup5);
      debrisG = Array.from({ length: 150 }, () => { const m = new THREE.Mesh(geo5, Z[5].material); debrisGroup5.add(m); return { m, tau: 20 + Math.pow(r(), 0.8) * 500, ox: (r() - 0.5), oz: (r() - 0.5), s: 0.006 + r() * r() * r() * 0.07, a: r() * TAU, w: (r() - 0.5) * 2 }; });
    }
    await step(0.7);

    // the shadow the giant casts on the planet
    {
      W.animate(28);
      const g = W.giant.root;
      g.position.copy(MECH4_ROOT).sub(PLANET_C).divideScalar(R_PLANET);
      g.scale.setScalar(SCALE[5] / R_PLANET);
      const only = [];
      for (const c of scene.children) { only.push(c.visible); c.visible = c === g; }
      scene.updateMatrixWorld(true);
      const center = g.position.clone();
      const R = (11.0 * SCALE[5]) / R_PLANET, depth = R * 3;
      fitOrtho(shadowCam, center, SUN, R, depth);
      const smat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: SHADOWP_VERT, fragmentShader: SHADOWP_FRAG, side: THREE.DoubleSide, uniforms: { uC: { value: center }, uDir: { value: SUN }, uRange: { value: R * 8 } } });
      scene.overrideMaterial = smat;
      renderer.setRenderTarget(planetShadowRT);
      renderer.setClearColor(_clear.setRGB(1e6, 0, 0), 1);
      renderer.clear(true, true, false);
      shadowCam.layers.set(0);
      renderer.render(scene, shadowCam);
      renderer.setClearColor(_clear.setRGB(0, 0, 0), 1);
      scene.overrideMaterial = null;
      scene.children.forEach((c, i) => { c.visible = only[i]; });
      // planet point -> (shadow map ndc, linear depth along the sun)
      const vp = new THREE.Matrix4().multiplyMatrices(shadowCam.projectionMatrix, shadowCam.matrixWorldInverse);
      const e = vp.elements, range = R * 8;
      const m = new THREE.Matrix4().set(e[0], e[4], e[8], e[12], e[1], e[5], e[9], e[13], -SUN.x / range, -SUN.y / range, -SUN.z / range, 0.5 + SUN.dot(center) / range, 0, 0, 0, 1);
      planetPass.uniforms.uShadow.value = planetShadowRT.texture;
      planetPass.uniforms.uShadowM.value.copy(m);
      planetPass.uniforms.uShadowDepth.value = range / (2 * R);
      planetPass.uniforms.uShadowOnP.value = 1;
    }
    resize(opts.ss || 1.5);
    await step(0.72);

    // environment and backdrop cubes, from the outside in
    W.animate(0);
    const capsuleSet = (k) => (point, u) => {
      const set = { i: k, parent: k + 1, caps: [{ k, px: 1e6 }], giant: false, pod: false };
      applyVisibility(set);
      debrisGroup5.visible = false;
      updateGlass(point, false);
      set.wide = { center: ORIGIN[k], R: 11 * SCALE[k] };
      return set;
    };
    const outside = (point, u) => {
      const set = { i: 5, parent: 5, caps: [], giant: false, pod: false };
      applyVisibility(set);
      debrisGroup5.visible = false;
      set.wide = { center: MECH4_ROOT, R: 7 * SCALE[5] };
      return set;
    };
    const withGiant = (point, u) => { const s = outside(point, u); W.giant.root.visible = true; return s; };
    for (let k = 1; k <= 5; k++) { Z[k].u.uEnvGain.value = 0; Z[k].u.uEnv.value = null; }
    const blankRT = new THREE.WebGLCubeRenderTarget(4, { depthBuffer: false });
    renderer.initRenderTarget(blankRT);
    const blank = blankRT.texture;
    for (let k = 1; k <= 5; k++) Z[k].u.uEnv.value = blank;
    for (let k = 1; k <= 4; k++) for (const m of W.capsules[k].glass.mats) { m.uniforms.uEnvIn.value = blank; m.uniforms.uEnvOut.value = blank; }
    W.glassLens.uniforms.uEnv.value = blank;
    const setEnv = (k, tex, size) => { Z[k].u.uEnv.value = tex; Z[k].u.uEnvMax.value = Math.log2(size) - 2; Z[k].u.uEnvGain.value = ENV_GAIN[k]; };

    // 5: out in the open, planet only
    const p5 = MECH4_ROOT.clone().add(V3(0, 2.0 * SCALE[5], 3.0 * SCALE[5]));
    envs[5] = captureCube(256, p5, SCALE[5], outside, { planet: true }, false, true);
    setEnv(5, envs[5], 256);
    await step(0.75);
    backs[4] = captureCube(768, ORIGIN[4], SCALE[4], withGiant, { planet: true }, false, false);
    const order = [4, 3, 2, 1];
    for (const k of order) {
      const O = ORIGIN[k], s = SCALE[k];
      const pt = O.clone().add(V3(0.0, 0.8, 1.2).multiplyScalar(s));
      const bgSpec = { cube: backs[k], center: O, radius: 12 * s };
      envs[k] = captureCube(512, pt, s, capsuleSet(k), bgSpec, k >= 3, true);
      setEnv(k, envs[k], 512);
      // second bounce
      envs[k] = captureCube(512, pt, s, capsuleSet(k), bgSpec, k >= 3, true);
      setEnv(k, envs[k], 512);
      await step(0.76 + (4 - k) * 0.055);
      if (k > 1) {
        backs[k - 1] = captureCube(k - 1 === 1 ? 768 : 1024, ORIGIN[k - 1], SCALE[k - 1], capsuleSet(k), bgSpec, true, false);
      }
    }
    for (let k = 1; k <= 4; k++) {
      for (const m of W.capsules[k].glass.mats) { m.uniforms.uEnvIn.value = envs[k]; m.uniforms.uEnvOut.value = envs[k + 1]; }
    }
    W.glassLens.uniforms.uEnv.value = envs[1];
    E.ready = true;
    await step(1.0);
  };

  // ------------------------------------------------------------ effects
  const _v = V3(), _w = V3();
  function drawFX(t, set, camG, u, cam, quality) {
    streaks.reset(); puffs.reset();
    const has = (k) => set.caps.some((c) => c.k === k);
    const O1 = capO(1, set.pod);
    const toR = (k, O) => (p, out) => { const s = SCALE[k]; out[0] = (O.x + p[0] * s - camG.x) / u; out[1] = (O.y + p[1] * s - camG.y) / u; out[2] = (O.z + p[2] * s - camG.z) / u; return out; };
    const d1 = camG.distanceTo(O1);
    if (has(1) && d1 < 500) {
      const f = toR(1, O1);
      drawSparks(sparks1, t, streaks, f, 0.0013, 1.0, 1 / u);
      drawSparks(sparks1b, t, streaks, f, 0.0022, 0.8, 1 / u);
      // the arc itself
      const k = weldOn(t) * weldFlicker(t);
      if (k > 0.01) {
        const a = f([WELD_TIP.x, WELD_TIP.y, WELD_TIP.z], [0, 0, 0]);
        streaks.add(a[0], a[1], a[2], a[0], a[1], a[2], 260 * k, 200 * k, 150 * k, 0.011 / u);
        puffs.add(a[0], a[1], a[2], 0.2 / u, 1.4 * k, 0.9 * k, 0.55 * k, 0.12, 3.3);
      }
      if (d1 < 60) {
        const q = [0, 0, 0];
        for (const m of motes) {
          const ph = (TAU * m.a * t) / LOOP + m.ph;
          f([m.p.x + 0.12 * Math.sin(ph), m.p.y + 0.09 * Math.sin(ph * 2 + m.s * 9), m.p.z + 0.11 * Math.cos(ph)], q);
          const warm = m.c < 0.55, I = 0.10 + m.s * m.s * 0.75;
          const col = warm ? [1.0, 0.66, 0.34] : m.c < 0.75 ? [0.35, 0.8, 1.0] : m.c < 0.9 ? [0.8, 0.4, 1.0] : [0.9, 0.95, 1.0];
          streaks.add(q[0], q[1], q[2], q[0], q[1], q[2], col[0] * I, col[1] * I, col[2] * I, (0.0009 + m.s * 0.0016) / u);
        }
        // vented steam at the shoulders and neck of the pilot
        const vents = [[-1.35, -0.1, -2.75, -0.5, 0.9, -0.3], [1.5, -0.35, -2.85, 0.55, 0.8, -0.35], [-0.55, 0.05, -2.75, -0.2, 0.75, -0.6], [2.3, -4.6, -0.4, 0.4, 0.6, 0.3]];
        vents.forEach((v, vi) => {
          for (let i = 0; i < 26; i++) {
            const age = fract((t / LOOP) * 20 + i / 26 + vi * 0.29) * 2.0;
            const q = f([v[0] + v[3] * age * 0.7 + 0.06 * Math.sin(i * 7.1 + age * 3), v[1] + v[4] * age * 0.6, v[2] + v[5] * age * 0.7 + 0.06 * Math.cos(i * 3.7 + age * 2)], [0, 0, 0]);
            const al = 0.085 * smooth(0, 0.18, age) * (1 - age / 2.0);
            puffs.add(q[0], q[1], q[2], (0.08 + age * 0.27) / u, 0.55, 0.6, 0.78, al, i * 0.37 + vi);
          }
        });
      }
    }
    if (has(2) && !set.pod) {
      const dd = camG.distanceTo(ORIGIN[2]);
      if (dd < 3000) {
        drawSparks(sparks2, t, streaks, toR(2, ORIGIN[2]), 0.004, 0.8, SCALE[2] / u / 4);
        const a = toR(2, ORIGIN[2])([1.25, 3.2, -1.3], [0, 0, 0]);
        const k = 0.55 + 0.45 * weldFlicker(t + 3);
        streaks.add(a[0], a[1], a[2], a[0], a[1], a[2], 180 * k, 140 * k, 100 * k, 0.35 / u);
      }
    }
    // lightning in the great head
    // burning fragments of re-entry far below the giant's hand
    if (set.giant && set.i === 5) {
      for (const q of debrisG) {
        const p = q.m.position;
        _v.copy(p).multiplyScalar(SCALE[5]).add(MECH4_ROOT);
        const alt = _v.distanceTo(PLANET_C) - R_PLANET;
        if (alt > 130000 || alt < 20000) continue;
        const k = smooth(130000, 80000, alt) * smooth(20000, 45000, alt);
        const a = _v.clone().sub(camG).divideScalar(u);
        const b = _v.clone().add(V3(0, 42000, 0)).sub(camG).divideScalar(u);
        streaks.add(a.x, a.y, a.z, b.x, b.y, b.z, 7 * k, 2.6 * k, 0.7 * k, 1500 / u);
      }
    }
    streaks.commit(); puffs.commit();
  }

  function animateDebris(t) {
    const m2 = W.mechs[2], hand = m2.hands.L.position;
    for (const q of debrisC3) {
      const tau = (q.tau + t) % 22;
      const g = 9.81 / SCALE[3];
      q.m.position.set(PELVIS.x + hand.x + q.ox * (0.5 + tau * 0.05), PELVIS.y + hand.y - 0.25 - 0.5 * g * tau * tau, PELVIS.z + hand.z + q.oz * (0.5 + tau * 0.05));
      q.m.rotation.set(q.a + q.w * t * 0.2, q.a * 1.7 + q.w * t * 0.13, q.a * 0.3);
      q.m.scale.setScalar(q.s * smooth(0, 1.5, tau) * (q.m.position.y > FLOOR_Y ? 1 : 0.0001));
    }
    const h4 = W.giant.hands.L.position;
    for (const q of debrisG) {
      const tau = q.tau + t * 1.0;
      const drop = (0.5 * 7.3 * tau * tau) / SCALE[5];
      q.m.position.set(h4.x + q.ox * (0.7 + tau * 0.0022), h4.y - 0.2 - drop, h4.z + q.oz * (0.7 + tau * 0.0022));
      q.m.rotation.set(q.a + q.w * t * 0.05, q.a * 1.7 + q.w * t * 0.03, q.a * 0.3);
      const alt = MECH4_ROOT.y + q.m.position.y * SCALE[5] - MECH4_FEET_Y;
      q.m.scale.setScalar(alt > 30000 ? q.s : 0.00001);
    }
  }

  // ------------------------------------------------------------ one frame
  const R2 = (i) => 0.754877666 * i, G1 = (i) => 0.618033988 * i;
  let hist = null, histIdx = 0;
  E.invalidateHistory = () => { hist = null; };

  /**
   * t: film time. camFn(t) -> camera description. q: quality.
   * q = { samples, volPasses, volSteps, dof, shutter, taa, sky, sync, mix(t) -> pod weight, offsetAfter }
   */
  E.render = function (t, camFn, q) {
    E.hidePilot = !!q.hidePilot;
    resize(q.ss || 1.5);
    const w = E.w, h = E.h;
    const N = Math.max(1, q.samples | 0);
    const cam0 = camFn(t);
    const focalPx = h / 2 / cam0.tanY;
    const podW = q.film ? smooth(30.6, 31.8, t) * (1 - smooth(36.9, 37.7, t)) : 0;
    // late in the loop the camera path runs in pod coordinates; the home world sits at the origin.
    // Decide from the sample's own time so shutter samples that wrap past 40 s stay consistent.
    const camGlobal = (c, pod) => (q.film && !pod && c.t >= 35 ? c.pos.clone().sub(POD_G) : c.pos.clone());

    // dominant world at the centre of the shutter
    const podDom = q.taa ? fract(G1(q.frame || 0) + 0.31) < podW : podW > 0.5;
    const camG0 = camGlobal(cam0, podDom);
    const lv0 = levelState(camG0, podDom);
    const set0 = levelSet(camG0, podDom, lv0.j + (lv0.w > 0.5 ? 1 : 0), lv0.chain, focalPx);

    W.animate(t, q.st);
    animateDebris(t);
    for (let k = 1; k <= 5; k++) { Z[k].u.uEnvGain.value = ENV_GAIN[k] * (q.envMul === undefined ? 1 : q.envMul); Z[k].u.uSunE.value.copy(sunBase[k]).multiplyScalar(q.sunMul === undefined ? 1 : q.sunMul); }

    // planet background, once per frame
    const upJ = Math.min(lv0.j + (lv0.w > 0 ? 1 : 0), lv0.chain.length - 1);
    const needPlanet = podW > 0 || set0.parent >= 4 || levelSet(camG0, podDom, upJ, lv0.chain, focalPx).parent >= 4;
    const planetCamG = podW > 0.001 ? camGlobal(cam0, true) : camG0;
    if (needPlanet) {
      const pu = planetPass.uniforms;
      pu.uCam.value.copy(planetCamG).sub(PLANET_C).divideScalar(R_PLANET);
      pu.uR.value.copy(cam0.right); pu.uU.value.copy(cam0.up); pu.uF.value.copy(cam0.fwd);
      pu.uTan.value.set(cam0.tanX, cam0.tanY); pu.uShift.value.set(0, -cam0.shiftY);
      T.planet.scissorTest = true;
      for (let ty = 0; ty < 3; ty++) for (let tx = 0; tx < 2; tx++) {
        T.planet.scissor.set(Math.floor((tx * w) / 2), Math.floor((ty * h) / 3), Math.ceil(w / 2), Math.ceil(h / 3));
        pass(planetPass.mat, T.planet);
        if (q.sync) syncGPU();
      }
      T.planet.scissorTest = false;
    }

    renderer.setRenderTarget(T.accum);
    renderer.setClearColor(_clear.setRGB(0, 0, 0), 0);
    renderer.clear(true, false, false);
    renderer.setClearColor(_clear.setRGB(0, 0, 0), 1);

    const wideDone = new Map();
    const shutter = q.shutter === undefined ? 1 / 120 : q.shutter;
    const liveJit = q.taa ? [halton((q.frame % 16) + 1, 2) - 0.5, halton((q.frame % 16) + 1, 3) - 0.5] : null;

    for (let s = 0; s < N; s++) {
      const first = s === 0;
      const ts = first || N === 1 ? t : t + (halton(s, 7) - 0.5) * shutter;
      const cam = first || N === 1 ? cam0 : camFn(ts);
      const pod = first ? podDom : fract(G1(s) + 0.5) < podW;
      const camG = camGlobal(cam, pod);
      const base = camGlobal(cam0, pod);   // floating origin shared by all samples of this world
      const lv = levelState(camG, pod);
      const j = lv.j + ((first ? lv.w > 0.5 : fract(R2(s) + 0.25) < lv.w) ? 1 : 0);
      const set = levelSet(camG, pod, Math.min(j, lv.chain.length - 1), lv.chain, focalPx);
      const u = cam0.d / 8;
      if (N > 1) { W.animate(ts, q.st); animateDebris(ts); }
      place(base, u, pod);
      placePodZone(base, u, pod);
      applyVisibility(set);
      updateGlass(camG, pod);
      scene.updateMatrixWorld(true);

      const camR = camG.clone().sub(base).divideScalar(u);
      const focus = cam.focus / u;
      // lens aperture sample (Vogel disc)
      let ax = 0, ay = 0, jx = 0, jy = 0;
      if (!first) {
        const rr = Math.sqrt((s - 0.5) / (N - 1)), th = s * 2.39996323;
        const A = q.dof === false ? 0 : cam.aperture / u;
        ax = A * rr * Math.cos(th); ay = A * rr * Math.sin(th);
        jx = halton(s, 2) - 0.5; jy = halton(s, 3) - 0.5;
      }
      if (liveJit) { jx = liveJit[0]; jy = liveJit[1]; }
      const pos = camR.clone().addScaledVector(cam.right, ax).addScaledVector(cam.up, ay);

      // sun disc sample
      const sunJ = G_UNI.uSunJit.value.copy(SUN);
      if (!first) {
        const rr = Math.sqrt(halton(s, 5)) * 0.013, th = halton(s, 11) * TAU;
        const sx = new THREE.Vector3().crossVectors(SUN, V3(0, 1, 0)).normalize(), sy = new THREE.Vector3().crossVectors(sx, SUN);
        sunJ.addScaledVector(sx, rr * Math.cos(th)).addScaledVector(sy, rr * Math.sin(th)).normalize();
      }
      // shadow maps
      const i = set.i;
      const wideK = set.parent >= 5 ? (i === 5 ? 5 : 4) : set.parent;
      const wideC = wideK === 5 ? MECH4_ROOT : capO(wideK, pod);
      const wideR = wideK === 5 ? 7.5 * SCALE[5] : 11 * SCALE[wideK];
      const wkey = wideK + (pod ? 'p' : 'o');
      if (wideDone.get('last') !== wkey) {
        sunMap(wideRT, G_UNI.uWideVP, G_UNI.uWideV, G_UNI.uWideTexel, wideC.clone().sub(base).divideScalar(u), SUN, wideR / u, (wideR * 2.0) / u);
        wideDone.set('last', wkey);
      }
      const Ri = i === 5 ? 7.5 * SCALE[5] : 11 * SCALE[i];
      const focusG = camG.clone().addScaledVector(cam.fwd, cam.focus);
      const capC = i === 5 ? MECH4_ROOT : capO(i, pod);
      const nR = Math.min(1.5 * cam.d + 0.8, Ri);
      const nC = focusG.clone().lerp(capC, Math.pow(nR / Ri, 2)).sub(base).divideScalar(u);
      sunMap(nearRT, G_UNI.uNearVP, G_UNI.uNearV, G_UNI.uNearTexel, nC, sunJ, nR / u, (Ri * 1.6) / u);
      G_UNI.uRot.value = (q.taa ? (q.frame || 0) % 16 : s) * 2.399963;
      const useSky = q.sky !== false && N > 1;
      G_UNI.uSkyOn.value = useSky ? 1 : 0;
      if (useSky) {
        // directions over the sphere, biased upward
        const k = (s + 0.5) / N;
        const y = 1 - 1.55 * k, r = Math.sqrt(Math.max(0, 1 - y * y)), th = s * 2.39996323 + 1.3;
        const dir = G_UNI.uSkyDir.value.set(r * Math.cos(th), y, r * Math.sin(th)).normalize();
        const sR = Math.min(2.2 * cam.d + 1.5, Ri);
        const sC = focusG.clone().lerp(capC, Math.pow(sR / Ri, 2)).sub(base).divideScalar(u);
        sunMap(skyRT, G_UNI.uSkyVP, G_UNI.uSkyV, G_UNI.uSkyTexel, sC, dir, sR / u, (sR * 1.5) / u);
      }
      // welding arc shadow
      const O1 = capO(1, pod);
      const keyOn = set.caps.some((c) => c.k === 1) && camG.distanceTo(O1) < 120;
      Z[1].u.uKeyOn.value = keyOn ? 1 : 0;
      if (keyOn) {
        const jit = V3(halton(s + 1, 13) - 0.5, halton(s + 1, 17) - 0.5, halton(s + 1, 19) - 0.5).multiplyScalar(0.09);
        keyCam._reversedDepth = true;
        keyCam.position.copy(O1).add(WELD_TIP).add(jit).sub(base).divideScalar(u);
        keyCam.near = 0.03 / u; keyCam.far = 60 / u;
        keyCam.up.set(0, 0, 1);
        keyCam.lookAt(V3().copy(O1).add(V3(-0.15, -0.6, -1.7)).sub(base).divideScalar(u));
        keyCam.updateProjectionMatrix(); keyCam.updateMatrixWorld(true);
        G_UNI.uKeyVP.value.multiplyMatrices(keyCam.projectionMatrix, keyCam.matrixWorldInverse);
        G_UNI.uKeyV.value.copy(keyCam.matrixWorldInverse);
        // the drone arm itself sits at the light: skip what is closer than the nozzle
        renderDepth(keyRT, keyCam);
      }

      setCameraBasis(camera, pos, cam.right, cam.up, cam.fwd);
      setProjection(camera, cam.tanX, cam.tanY, cam.shiftY, ax, ay, focus, jx, jy, w, h);

      // background, then the world
      const bu = bgMat.uniforms;
      bu.uR.value.copy(cam.right); bu.uU.value.copy(cam.up); bu.uF.value.copy(cam.fwd);
      bu.uTan.value.set(cam.tanX, cam.tanY); bu.uShift.value.set((jx * 2) / w, -cam.shiftY + (jy * 2) / h);
      if (set.bg === 'planet' || set.i === 5) {
        bu.uMode.value = 0; bu.uTex.value = T.planet.texture;
        bu.uR0.value.copy(cam0.right); bu.uU0.value.copy(cam0.up); bu.uF0.value.copy(cam0.fwd);
        bu.uTan0.value.set(cam0.tanX, cam0.tanY); bu.uShift0.value.set(0, -cam0.shiftY);
      } else {
        const P = set.parent;
        bu.uMode.value = 1; bu.uCube.value = backs[P];
        bu.uRel.value.copy(camG).sub(ORIGIN[P]).divideScalar(12 * SCALE[P]);
      }
      renderer.setRenderTarget(T.sample);
      renderer.clear(false, true, false);
      pass(bgMat, T.sample);
      renderer.setRenderTarget(T.sample);
      renderer.render(scene, camera);

      if (first) { copyMat.uniforms.uTex.value = T.sample.texture; copyMat.uniforms.uK.value = 1; pass(copyMat, T.ref); }
      // the reference sample has no jitter; it only counts when it is the only one
      if (N === 1) { addMat.uniforms.uTex.value = T.sample.texture; addMat.uniforms.uK.value = 1; pass(addMat, T.accum); }
      else if (!first) { addMat.uniforms.uTex.value = T.sample.texture; addMat.uniforms.uK.value = 1 / (N - 1); pass(addMat, T.accum); }
      if (q.sync && (s % 3 === 2)) syncGPU();
    }

    // restore the centre of the shutter for effects and air
    W.animate(t, q.st); animateDebris(t);
    const u = cam0.d / 8;
    place(camG0, u, podDom); placePodZone(camG0, u, podDom);
    applyVisibility(set0);
    scene.updateMatrixWorld(true);
    const tan = new THREE.Vector2(cam0.tanX, cam0.tanY), shift = new THREE.Vector2(0, -cam0.shiftY);
    {
      const wideK = set0.parent >= 5 ? (set0.i === 5 ? 5 : 4) : set0.parent;
      const wkey = wideK + (podDom ? 'p' : 'o');
      if (wideDone.get('last') !== wkey) {
        const wideC = wideK === 5 ? MECH4_ROOT : capO(wideK, podDom);
        const wideR = wideK === 5 ? 7.5 * SCALE[5] : 11 * SCALE[wideK];
        sunMap(wideRT, G_UNI.uWideVP, G_UNI.uWideV, G_UNI.uWideTexel, wideC.clone().sub(camG0).divideScalar(u), SUN, wideR / u, (wideR * 2.0) / u);
      }
    }
    if (q.sync) syncGPU();
    composite({ noVol: q.noVol, clear: q.clear, color: T.accum.texture, depth: T.ref.texture, R: cam0.right, U: cam0.up, F: cam0.fwd, tan, shift, camG: camG0, u, set: set0, volTargets: T.vol, volSteps: q.volSteps || 96, volPasses: q.volPasses || 1, time: t, jitBase: q.taa ? q.frame % 8 : 0, target: T.comp, sync: q.sync });

    let src = T.comp;
    if (q.taa) {
      const out = T.hist[histIdx], prev = T.hist[1 - histIdx];
      const tu = taaMat.uniforms;
      tu.uCur.value = T.comp.texture; tu.uDepth.value = T.ref.texture; tu.uHist.value = prev.texture;
      tu.uR.value.copy(cam0.right); tu.uU.value.copy(cam0.up); tu.uF.value.copy(cam0.fwd); tu.uTan.value.copy(tan); tu.uShift.value.copy(shift);
      const rel = q.film && t >= 31.4 ? cam0.pos.clone().sub(POD_G) : cam0.pos.clone();
      if (hist) {
        tu.uR1.value.copy(hist.R); tu.uU1.value.copy(hist.U); tu.uF1.value.copy(hist.F); tu.uTan1.value.copy(hist.tan); tu.uShift1.value.copy(hist.shift);
        tu.uScaleR.value = u / hist.u;
        tu.uDelta.value.copy(rel).sub(hist.rel).divideScalar(hist.u);
        tu.uBlend.value = q.blend || 0.14;
      } else tu.uBlend.value = 1;
      pass(taaMat, out);
      hist = { R: cam0.right.clone(), U: cam0.up.clone(), F: cam0.fwd.clone(), tan, shift, u, rel };
      histIdx = 1 - histIdx;
      src = out;
    }

    // sparks, steam, lightning
    drawFX(t, set0, camG0, u, cam0, q);
    setCameraBasis(camera, V3(0, 0, 0), cam0.right, cam0.up, cam0.fwd);
    setProjection(camera, cam0.tanX, cam0.tanY, cam0.shiftY, 0, 0, 1, 0, 0, w, h);
    streaks.mat.uniforms.uRes.value.set(w, h);
    streaks.mat.uniforms.uDepth.value = T.ref.texture;
    streaks.mat.uniforms.uFocalPx.value = focalPx;
    const focus0 = cam0.focus / u;
    streaks.mat.uniforms.uFocus.value = focus0;
    streaks.mat.uniforms.uCocK.value = q.dof === false ? 0 : (2 * (cam0.aperture / u) * focalPx) / focus0;
    puffs.mat.uniforms.uDepth.value = T.ref.texture;
    fxScene.updateMatrixWorld(true);
    renderer.setRenderTarget(src);
    renderer.render(fxScene, camera);

    // bloom
    let prevTex = src.texture, pw = w, ph = h;
    for (let i = 0; i < T.down.length; i++) {
      downMat.uniforms.uTex.value = prevTex; downMat.uniforms.uTexel.value.set(1 / pw, 1 / ph); downMat.uniforms.uFirst.value = i === 0 ? 1 : 0;
      pass(downMat, T.down[i]);
      prevTex = T.down[i].texture; pw = T.down[i].width; ph = T.down[i].height;
    }
    let low = T.down[T.down.length - 1];
    for (let i = T.up.length - 1; i >= 0; i--) {
      upMat.uniforms.uTex.value = T.down[i].texture; upMat.uniforms.uLow.value = low.texture; upMat.uniforms.uTexel.value.set(1 / low.width, 1 / low.height);
      pass(upMat, T.up[i]);
      low = T.up[i];
    }
    if (q.show) src = T[q.show];
    const fu = finalMat.uniforms;
    fu.uTex.value = src.texture; fu.uBloom.value = T.up[0].texture;
    // up-chain sums six levels: normalise
    fu.uBloomK.value = q.show ? 0 : 0.052 / 3.7;
    fu.uTexel.value.set(1 / w, 1 / h);
    fu.uExposure.value = cam0.exposure * (q.expMul || 1);
    fu.uSeed.value = ((Math.round(t * 60) % 2400) + 2400) % 2400;
    fu.uFade.value = q.fade === undefined ? 1 : q.fade;
    {   // a touch more colour for the hook and the loop seam, and while the giant is on its planet
      const tf = ((t % 40) + 40) % 40;
      fu.uSat.value = 1.38 + 0.2 * ((1 - smooth(4.6, 6.2, tf)) + smooth(38.2, 40, tf)) + 0.12 * (smooth(27.2, 28.0, tf) - smooth(32.0, 33.0, tf))
        + 0.15 * (smooth(11.5, 12.0, tf) - smooth(13.2, 13.8, tf))
        + 0.34 * (smooth(26.7, 27.0, tf) - smooth(27.9, 28.4, tf)) + 0.2 * (smooth(31.9, 32.2, tf) - smooth(32.8, 33.2, tf));
    }
    pass(finalMat, null);
    renderer.setRenderTarget(null);
    E.last = { set: set0, camG: camG0, u, cam: cam0 };
  };
  return E;
}
