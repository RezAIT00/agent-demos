// WebGL2 plumbing: targets, shared light, materials, and one complete render of the world per style.

const STYLE_NUM = { paint: 0, saku: 1, ink: 2, toon: 3, dead: 4, grim: 5, wood: 6 };
const col3 = (hex) => new THREE.Color(hex);
const v3 = (a) => new THREE.Vector3(a[0], a[1], a[2]);

// extra world palettes for the two styles that barely use colour
PAL.dead = { gold: { sky: ['#f7f4ea', '#f7f4ea', '#f7f4ea', '#f7f4ea'], sun: '#f7f4ea', cl: ['#ffffff', '#eef0f6', '#cfd6e4'], peak: ['#e4e2dc', '#d6d4ce', '#f4f2ec'], sea: ['#fdfcf8', '#f2f0ea', '#e4e6ee', '#d8dce8'], ground: ['#dfe4c6', '#d0d6b4', '#c2c8a4'], blade: ['#3a3842', '#3a3842', '#3a3842', '#3a3842', '#3a3842'], rock: ['#dcdad4', '#c4c2bc', '#efede7'], leaf: ['#c4d2a4', '#b4c294', '#d4e2b4'], trunk: ['#bfae9e', '#a89888', '#d4c6b8'] } };
PAL.ink = { gold: { sky: ['#faf8f3', '#faf8f3', '#faf8f3', '#faf8f3'], sun: '#fdfcf8', cl: ['#ffffff', '#e8e6e0', '#a8a6a0'], peak: ['#f7f5ef', '#d8d6d0', '#ffffff'], sea: ['#faf8f3', '#d8d6d0', '#8a8884', '#201c1c'], ground: ['#f7f5ef', '#9a9894', '#ffffff'], blade: ['#0b0909', '#0b0909', '#0b0909', '#0b0909', '#0b0909'], rock: ['#f7f5ef', '#9a9894', '#ffffff'], leaf: ['#f7f5ef', '#201c1c', '#ffffff'], trunk: ['#f7f5ef', '#201c1c', '#ffffff'] } };

const LIGHTS = {
  gold: { key: [-0.55, 0.62, 0.52], rim: [-0.62, 0.3, -0.72], disc: [-0.5, 0.17, -0.85], size: 0.032 },
  dusk: { key: [-0.72, 0.36, 0.42], rim: [-0.5, 0.2, -0.84], disc: [-0.38, 0.045, -0.92], size: 0.052 },
  night: { key: [0.42, 0.58, 0.5], rim: [0.2, 0.34, -0.92], disc: [0.1, 0.2, -0.975], size: 0.055 },
};
// per style: [sun tint, shadow tint, rim colour] for gold, dusk, night
const TINT = {
  paint: { gold: ['#fff2d6', '#9aa4d8', '#ffdf9c'], dusk: ['#ffd8b0', '#8a80c0', '#ffb070'], night: ['#c4d6ff', '#6474b8', '#cfe2ff'] },
  saku: { gold: ['#fff7e8', '#a890d0', '#fff0b0'], dusk: ['#ffd9b8', '#8468b8', '#ff9a5c'], night: ['#d0dcff', '#6458b0', '#a8d4ff'] },
  ink: { gold: ['#ffffff', '#ffffff', '#ffffff'], dusk: ['#ffffff', '#ffffff', '#ffffff'], night: ['#ffffff', '#ffffff', '#ffffff'] },
  toon: { gold: ['#ffffff', '#c8c8ff', '#ffffff'], dusk: ['#ffffff', '#c8c8ff', '#ffffff'], night: ['#d8e0ff', '#a8a8e8', '#ffffff'] },
  dead: { gold: ['#ffffff', '#ffffff', '#ffffff'], dusk: ['#ffffff', '#ffffff', '#ffffff'], night: ['#ffffff', '#ffffff', '#ffffff'] },
  grim: { gold: ['#ffe4c0', '#6c5c80', '#ffb060'], dusk: ['#ffc8a0', '#5c4878', '#ff7840'], night: ['#c0d0ff', '#48486c', '#a8c8ff'] },
  wood: { gold: ['#ffffff', '#c8c0d8', '#ffffff'], dusk: ['#ffffff', '#c0b0d0', '#ffffff'], night: ['#d8e0ff', '#a0a0c8', '#ffffff'] },
};

const SHARED = {
  uStyle: { value: 0 }, uTime: { value: 0 }, uNight: { value: 0 },
  uSunDir: { value: new THREE.Vector3() }, uSunCol: { value: new THREE.Color() }, uAmbCol: { value: new THREE.Color() },
  uRimDir: { value: new THREE.Vector3() }, uRimCol: { value: new THREE.Color() }, uFogCol: { value: new THREE.Color() },
  uFog: { value: new THREE.Vector2(26, 420) },
  uShadowMap: { value: null }, uShadowMat: { value: new THREE.Matrix4() }, uShadowOn: { value: 1 },
  uImpact: { value: 0 }, uImpactCol: { value: new THREE.Color() }, uImpactCol2: { value: new THREE.Color() },
};

const GL = {};
const MATS = [];

function surface(role, o = {}) {
  const u = Object.assign({}, SHARED, {
    uBase: { value: new THREE.Color() }, uShade: { value: new THREE.Color() }, uLight: { value: new THREE.Color() }, uBack: { value: new THREE.Color() },
    uTone: { value: new THREE.Vector3(1, 0, 0.3) }, uKind: { value: o.kind ?? 0 }, uPattern: { value: o.pattern || 0 }, uPattern2: { value: new THREE.Vector3(...(o.pat2 || [10, 8, 0])) },
    uLineA: { value: o.line ?? 1 }, uIdBase: { value: o.id || 0 }, uHasBack: { value: o.back ? 1 : 0 },
    uCutOn: { value: 0 }, uCutSide: { value: 1 }, uCutPlane: { value: new THREE.Vector4() }, uCrack: { value: 0 },
    uFill: { value: o.fill || 0 }, uChar: { value: o.char || 0 }, uFaceOn: { value: o.face ? 1 : 0 }, uFaceTex: { value: null }, uFogMax: { value: o.fog ?? 0.55 }, uMoss: { value: o.moss ?? 0 },
  });
  // far peaks take their haze from higher, bluer sky than the near ground does
  if (role === 'peak') u.uFogCol = { value: new THREE.Color() };
  const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: UBER_VS, fragmentShader: UBER_FS, uniforms: u, side: o.side ?? THREE.FrontSide });
  m.userData = { role, o };
  MATS.push(m);
  if (GL.style) paintMaterial(m, GL.style, GL.light);
  return m;
}

function paintMaterial(m, style, light) {
  const { role, o } = m.userData;
  const u = m.uniforms;
  const pal = palOf(style, light);
  let c = COL[style === 'ink' ? 'paint' : style][role];
  let tone = INK[role] ? [rgb(INK[role][0])[0] > 128 ? 1 : 0, INK[role][1], INK[role][2]] : [1, 0, 0.3];
  if (!c) {
    if (role === 'ground') { c = [pal.ground[0], pal.ground[2], pal.blade[1]]; u.uPattern2.value.set(...rgb(pal.rock[0]).map((v) => v / 255)); }
    else if (role === 'rock') { c = pal.rock; u.uPattern2.value.set(...rgb(pal.leaf[0]).map((v) => v / 255)); }
    else if (role === 'trunk') c = pal.trunk;
    else if (role === 'leaf') c = pal.leaf;
    else if (role === 'peak') {
      c = style === 'ink' || style === 'dead' ? pal.peak : [cmix(pal.peak[0], pal.sky[0], 0.18), cmix(pal.peak[1], pal.sky[0], 0.15), cmix(pal.peak[2], '#ffffff', 0.35)];
      u.uFogCol.value.set(style === 'ink' || style === 'dead' ? '#faf8f2' : style === 'grim' ? pal.sky[2] : cmix(pal.sky[1], pal.sky[2], 0.55));
    }
    else if (role === 'dust') c = ({ paint: ['#e9ddc0', '#b9a88c', '#fff6dc'], saku: ['#f1e7d8', '#a99bb6', '#fffdf4'], ink: ['#faf8f3', '#8a8884', '#ffffff'], toon: ['#fff4d8', '#e0b98c', '#ffffff'], dead: ['#f8f6f0', '#f8f6f0', '#ffffff'], grim: ['#b8987a', '#43303c', '#f0d4ac'], wood: ['#efe6cc', '#b9b0a0', '#fbf6e4'] })[style];
    else if (role === 'cutface') c = style === 'ink' ? ['#faf8f3', '#c8c6c0', '#ffffff'] : style === 'dead' ? ['#f4f2ec', '#f4f2ec', '#f4f2ec'] : ['#e4d4b0', '#b8a484', '#fff2d4'];
    else c = ['#888888', '#555555', '#bbbbbb'];
  }
  u.uBase.value.set(c[0]);
  u.uShade.value.set(c[1]);
  u.uLight.value.set(c[2]);
  if (o.back) {
    const bc = COL[style === 'ink' ? 'paint' : style][o.back];
    u.uBack.value.set(bc ? bc[0] : '#888888');
  }
  u.uTone.value.set(...tone);
  if (o.patScale && o.pattern) u.uPattern2.value.set(o.patScale[0], o.patScale[1], 0);
}

// Put the light, sky and every surface into one style.
function applyStyle(style, phase, moon = 0) {
  const light = lightFor(style, phase);
  GL.style = style;
  GL.light = light;
  const LT = LIGHTS[phase] || LIGHTS.gold;
  const tint = TINT[style][phase];
  const pal = palOf(style, light);
  SHARED.uStyle.value = STYLE_NUM[style];
  SHARED.uSunDir.value.set(...LT.key).normalize();
  SHARED.uRimDir.value.set(...LT.rim).normalize();
  SHARED.uSunCol.value.set(tint[0]);
  SHARED.uAmbCol.value.set(tint[1]);
  SHARED.uRimCol.value.set(tint[2]);
  SHARED.uFogCol.value.set(style === 'ink' || style === 'dead' ? '#faf8f2' : pal.sky[3]);
  SHARED.uNight.value = phase === 'night' ? 1 : 0;
  for (const m of MATS) paintMaterial(m, style, light);
  const g = GL.grass.uniforms;
  g.uG0.value.set(pal.blade[0]);
  g.uG1.value.set(pal.blade[1]);
  g.uG2.value.set(style === 'toon' ? pal.blade[3] : pal.blade[3]);
  g.uG3.value.set(pal.blade[4]);
  g.uStride.value = style === 'dead' ? 31 : style === 'toon' ? 5 : style === 'wood' ? 2 : 1;
  g.uWidth.value = style === 'toon' ? 2.1 : style === 'ink' ? 0.62 : style === 'dead' ? 0.7 : style === 'wood' ? 0.9 : 1;
  const b = GL.bg.uniforms;
  b.uSky0.value.set(pal.sky[0]);
  b.uSky1.value.set(pal.sky[1]);
  b.uSky2.value.set(pal.sky[2]);
  b.uSky3.value.set(pal.sky[3]);
  b.uC0.value.set(pal.sea[0]);
  b.uC1.value.set(pal.sea[1]);
  b.uC2.value.set(pal.sea[2]);
  b.uC3.value.set(pal.sea[3]);
  const disc = [...LT.disc];
  if (phase === 'night') disc[1] = 0.03 + 0.27 * moon;
  b.uSunSky.value.set(...disc).normalize();
  b.uSunSize.value = phase === 'night' ? 0.05 : LT.size;
  b.uSunDisc.value.set(phase === 'night' ? '#eef3ff' : pal.sun);
  b.uCloudSun.value.set(LT.rim[0], Math.max(0.35, LT.rim[1] + 0.25), LT.rim[2] * -0.25).normalize();
  b.uPano.value = panoTex(style, light);
}

const mkShader = (fs, uniforms, extra = {}) => new THREE.ShaderMaterial(Object.assign({ glslVersion: THREE.GLSL3, vertexShader: FULL_VS, fragmentShader: fs, uniforms, depthTest: false, depthWrite: false }, extra));
const U = (v) => ({ value: v });

function canvasTex(cv, o = {}) {
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.NoColorSpace;
  t.wrapS = t.wrapT = o.clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  if (o.repeatS) t.wrapS = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

function initGL() {
  THREE.ColorManagement.enabled = false;
  const cv = document.createElement('canvas');
  const R = new THREE.WebGLRenderer({ canvas: cv, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  R.setPixelRatio(1);
  R.setSize(W, H, false);
  R.outputColorSpace = THREE.LinearSRGBColorSpace;
  R.autoClear = false;
  R.info.autoReset = false;
  GL.R = R;
  GL.cv = cv;
  GL.quadScene = new THREE.Scene();
  GL.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  GL.quad.frustumCulled = false;
  GL.quadScene.add(GL.quad);
  GL.quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  setQuality(2);
  const half = (w, h, o = {}) => new THREE.WebGLRenderTarget(w, h, Object.assign({ type: THREE.HalfFloatType, depthBuffer: false }, o));
  GL.bgRT = half(W, H, { count: 2 });
  GL.bgRT.textures[1].minFilter = GL.bgRT.textures[1].magFilter = THREE.NearestFilter;
  GL.targets = new Map();
  GL.half = half;
  const sd = new THREE.DepthTexture(4096, 4096, THREE.FloatType);
  GL.shadowRT = new THREE.WebGLRenderTarget(4096, 4096, { depthTexture: sd });
  sd.minFilter = sd.magFilter = THREE.NearestFilter;
  SHARED.uShadowMap.value = sd;
  GL.shadowCam = new THREE.OrthographicCamera(-9, 9, 9, -9, 1, 80);
  GL.shadowCam.layers.set(1);
  GL.depthMat = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, side: THREE.DoubleSide,
    vertexShader: 'void main(){ vec3 p = position;\n#ifdef USE_INSTANCING\n p = (instanceMatrix*vec4(p,1.)).xyz;\n#endif\n gl_Position = projectionMatrix*viewMatrix*modelMatrix*vec4(p,1.); }',
    fragmentShader: 'layout(location=0) out vec4 o; void main(){ o = vec4(1.); }',
  });
  // textures the pictures are made on
  const paper = canvasTex(paperTex()), gouache = canvasTex(gouacheTex()), wood = canvasTex(woodTex());
  GL.bg = mkShader(BG_FS, {
    uStyle: SHARED.uStyle, uInvViewProj: U(new THREE.Matrix4()), uCamPos: U(new THREE.Vector3()),
    uSky0: U(col3('#000')), uSky1: U(col3('#000')), uSky2: U(col3('#000')), uSky3: U(col3('#000')),
    uC0: U(col3('#000')), uC1: U(col3('#000')), uC2: U(col3('#000')), uC3: U(col3('#000')),
    uSunDisc: U(col3('#fff')), uSunSky: U(new THREE.Vector3()), uCloudSun: U(new THREE.Vector3()), uImpact: SHARED.uImpact, uImpactCol: SHARED.uImpactCol,
    uTime: SHARED.uTime, uMoon: U(0), uNight: SHARED.uNight, uCanyon: U(0), uCanyonW: U(1), uSunSize: U(0.03), uSea: U(1),
    uResBg: U(new THREE.Vector2(W, H)), uPano: U(null),
  });
  GL.pen = mkShader(STYLE_FS, {
    tColor: U(null), tInfo: U(null), tDepth: U(null), tBg: U(GL.bgRT.textures[0]), tBgInfo: U(GL.bgRT.textures[1]),
    tPaper: U(paper), tGouache: U(gouache), tWood: U(wood), uInvProj: U(new THREE.Matrix4()), uGres: U(new THREE.Vector2()),
    uBoil: U(0), uSS: U(2), uImpact: SHARED.uImpact, uLineScale: U(1), uHasBg: U(1), uBgFlat: U(col3('#000')), uStyle: SHARED.uStyle,
  });
  GL.dof = mkShader(DOF_FS, { tSrc: U(null), tBlur: U(null), uFocus: U(5), uAperture: U(0), uMaxR: U(18), uBloom: U(0), uRays: U(0), uSun: U(new THREE.Vector2()), uRayCol: U(col3('#fff0c8')) });
  GL.blur = mkShader(BLUR_FS, { tSrc: U(null), uDir: U(new THREE.Vector2()), uThresh: U(0) });
  GL.trans = mkShader(TRANS_FS, {
    tPrev: U(null), tNew: U(null), uInvViewProj: U(new THREE.Matrix4()), uCamPos: U(new THREE.Vector3()), uP0: U(new THREE.Vector3()), uN: U(new THREE.Vector3()),
    uInkCol: U(col3('#0c0810')), uMode: U(0), uRadius: U(0), uQ: U(0), uSeed: U(1), uLineAmt: U(1), uReach: U(9), uFlood: U(0), uDepthNew: U(0), uSlide: U(new THREE.Vector2()), uFrom: U(new THREE.Vector2(0.5, 0.5)),
  });
  GL.copy = mkShader(COPY_FS, { tSrc: U(null), uRings: U([0, 1, 2, 3].map(() => new THREE.Vector4())), uAmp: U([0, 0, 0, 0]), uAberr: U(0), uZoom: U(0), uExpose: U(1), uCentre: U(new THREE.Vector2(0.5, 0.5)) });
  GL.ovCanvas = mkCanvas(W, H);
  GL.ovCtx = GL.ovCanvas.getContext('2d', { willReadFrequently: false });
  GL.ovTex = canvasTex(GL.ovCanvas, { clamp: true });
  GL.ovTex.generateMipmaps = false;
  GL.ovTex.minFilter = THREE.LinearFilter;
  GL.overlay = mkShader(OVERLAY_FS, { tSrc: U(GL.ovTex) }, {
    transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
  });
  GL.grass = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader: GRASS_VS, fragmentShader: GRASS_FS, side: THREE.DoubleSide,
    uniforms: Object.assign({}, SHARED, {
      uStride: U(1), uWidth: U(1), uShock: U([0, 1, 2, 3, 4, 5].map(() => new THREE.Vector4(0, 0, -1, 0))), uPush: U([new THREE.Vector4(), new THREE.Vector4()]),
      uG0: U(col3('#000')), uG1: U(col3('#000')), uG2: U(col3('#000')), uG3: U(col3('#000')), uFogMax: U(0.6),
    }),
  });
}

function setQuality(ss) {
  GL.ss = ss;
  if (GL.gbuf) GL.gbuf.dispose();
  const w = Math.round(W * ss), h = Math.round(H * ss);
  const depth = new THREE.DepthTexture(w, h, THREE.FloatType);
  GL.gbuf = new THREE.WebGLRenderTarget(w, h, { count: 2, depthTexture: depth });
  GL.gbuf.textures[1].minFilter = GL.gbuf.textures[1].magFilter = THREE.NearestFilter;
  depth.minFilter = depth.magFilter = THREE.NearestFilter;
}

function target(name, w = W, h = H) {
  let t = GL.targets.get(name);
  if (!t) { t = GL.half(w, h); GL.targets.set(name, t); }
  return t;
}
function pass(mat, rt, clear = false) {
  GL.quad.material = mat;
  GL.R.setRenderTarget(rt);
  if (clear) { GL.R.setClearColor(0x000000, 0); GL.R.clear(); }
  GL.R.render(GL.quadScene, GL.quadCam);
}

// camera description {pos, look, fov, roll, shift:[x,y]} -> three camera
function setCamera(cam, d) {
  cam.fov = d.fov;
  cam.aspect = W / H;
  cam.near = 0.05;
  cam.far = 3000;
  cam.position.set(...d.pos);
  cam.up.set(0, 1, 0);
  cam.lookAt(...d.look);
  cam.rotateZ(d.roll || 0);
  if (d.shift) { cam.translateX(d.shift[0]); cam.translateY(d.shift[1]); }
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld(true);
  return cam;
}
function project(cam, p) {
  const v = v3(p).project(cam);
  return [(v.x * 0.5 + 0.5) * W, (0.5 - v.y * 0.5) * H, v.z];
}
function pxPerMetre(cam, p) {
  const d = v3(p).distanceTo(cam.position);
  return H / (2 * Math.tan((cam.fov * Math.PI) / 360) * Math.max(0.2, d));
}

// One complete render of a scene in one style, into rt.
// job: { scene, camera, phase, moon, style, bg: {canyon, canyonW, sea} | null, bgFlat, effects(THREE.Scene), overlay(g, style), lens, boil, time }
function renderStyle(job, rt) {
  const R = GL.R;
  applyStyle(job.style, job.phase, job.moon);
  SHARED.uTime.value = job.time;
  if (job.build) job.build(job.style);
  // shadows
  SHARED.uShadowOn.value = job.shadow ? 1 : 0;
  if (job.shadow) {
    const sc = GL.shadowCam, c = job.shadow.centre, k = job.shadow.size || 9;
    sc.left = -k; sc.right = k; sc.top = k; sc.bottom = -k;
    sc.position.copy(SHARED.uSunDir.value).multiplyScalar(30).add(v3(c));
    sc.lookAt(...c);
    sc.updateProjectionMatrix();
    sc.updateMatrixWorld(true);
    SHARED.uShadowMat.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(sc.projectionMatrix).multiply(sc.matrixWorldInverse);
    SHARED.uShadowMap.value = null;
    job.scene.overrideMaterial = GL.depthMat;
    R.setRenderTarget(GL.shadowRT);
    R.clear();
    R.render(job.scene, sc);
    job.scene.overrideMaterial = null;
    SHARED.uShadowMap.value = GL.shadowRT.depthTexture;
  }
  // geometry
  const cam = job.camera;
  cam.layers.enableAll();
  R.setRenderTarget(GL.gbuf);
  R.setClearColor(0x000000, 0);
  R.clear();
  R.render(job.scene, cam);
  // sky and sea of clouds
  if (job.bg) {
    const b = GL.bg.uniforms;
    b.uInvViewProj.value.multiplyMatrices(cam.matrixWorld, cam.projectionMatrixInverse);
    b.uCamPos.value.copy(cam.position);
    b.uCanyon.value = job.bg.canyon || 0;
    b.uCanyonW.value = job.bg.canyonW || 1;
    b.uSea.value = job.bg.sea ?? 1;
    pass(GL.bg, GL.bgRT);
  }
  const pu = GL.pen.uniforms;
  pu.tColor.value = GL.gbuf.textures[0];
  pu.tInfo.value = GL.gbuf.textures[1];
  pu.tDepth.value = GL.gbuf.depthTexture;
  pu.uInvProj.value.copy(cam.projectionMatrixInverse);
  pu.uGres.value.set(GL.gbuf.width, GL.gbuf.height);
  pu.uSS.value = GL.ss;
  pu.uBoil.value = job.boil || 0;
  pu.uLineScale.value = job.lineScale || 1;
  pu.uHasBg.value = job.bg ? 1 : 0;
  if (job.bgFlat) pu.uBgFlat.value.set(job.bgFlat);
  pass(GL.pen, rt);
  if (job.effects) {
    const fxs = job.effects(job.style);
    if (fxs) {
      setFxDepth(cam);
      R.setRenderTarget(rt);
      R.render(fxs, cam);
    }
  }
  if (job.overlay) drawOverlay(rt, (g) => job.overlay(g, job.style));
  // lens
  const L = job.lens && job.lens(job.style);
  if (L && (L.aperture > 0 || L.bloom > 0 || L.rays > 0)) {
    const tmp = target('lensTmp');
    const du = GL.dof.uniforms;
    if (L.bloom > 0) {
      const a = target('blurA', 480, 270), b = target('blurB', 480, 270);
      const bu = GL.blur.uniforms;
      bu.tSrc.value = rt.texture; bu.uDir.value.set(2.2 / 480, 0); bu.uThresh.value = L.thresh ?? 0.72; pass(GL.blur, a);
      bu.tSrc.value = a.texture; bu.uDir.value.set(0, 2.2 / 270); bu.uThresh.value = 0; pass(GL.blur, b);
      du.tBlur.value = b.texture;
    }
    du.tSrc.value = rt.texture;
    du.uFocus.value = L.focus || 5;
    du.uAperture.value = L.aperture || 0;
    du.uMaxR.value = L.maxR || 16;
    du.uBloom.value = L.bloom || 0;
    du.uRays.value = L.rays || 0;
    const sp = v3([0, 0, 0]).copy(GL.bg.uniforms.uSunSky.value).multiplyScalar(1000).add(cam.position).project(cam);
    du.uSun.value.set(sp.x * 0.5 + 0.5, sp.y * 0.5 + 0.5);
    if (sp.z > 1) du.uRays.value = 0;
    du.uRayCol.value.copy(SHARED.uRimCol.value);
    pass(GL.dof, tmp);
    GL.copy.uniforms.tSrc.value = tmp.texture;
    copyInto(tmp, rt);
  }
  return rt;
}
// plain copy preserving the depth carried in alpha
function copyInto(src, dst) {
  if (!GL.raw) GL.raw = mkShader(OVERLAY_FS, { tSrc: U(null) });
  GL.raw.uniforms.tSrc.value = src.texture;
  pass(GL.raw, dst);
}
function drawOverlay(rt, fn) {
  const g = GL.ovCtx;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, W, H);
  g.save();
  const dirty = fn(g);
  g.restore();
  if (dirty === false) return;
  GL.ovTex.needsUpdate = true;
  pass(GL.overlay, rt);
}
