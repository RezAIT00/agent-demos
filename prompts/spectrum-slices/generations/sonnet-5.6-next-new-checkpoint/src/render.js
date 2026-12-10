// ───────────────────────── the render pipeline ─────────────────────────
const SENSOR_H = 0.070;   // a 56 x 70 mm frame (6x7 medium format, exactly 4:5), for the depth of field

const BLOOM_DOWN = /* glsl */`
precision highp float;
uniform sampler2D uTex;
uniform vec2 uTexel;
uniform float uFirst;
in vec2 vUv;
out vec4 o;
vec3 tap(vec2 d){
  vec3 c = textureLod(uTex, vUv + d * uTexel, 0.0).rgb;
  if (uFirst > 0.5) {
    c = min(c, vec3(60.0));
    float l = max(c.r, max(c.g, c.b));
    float soft = clamp(l - 0.85, 0.0, 1.0);
    soft = soft * soft / 2.0;
    c *= max(soft, l - 1.35) / max(l, 1e-4);
  }
  return c;
}
void main(){
  vec3 c = tap(vec2(0.0)) * 0.125;
  c += (tap(vec2(-2, -2)) + tap(vec2(2, -2)) + tap(vec2(-2, 2)) + tap(vec2(2, 2))) * 0.03125;
  c += (tap(vec2(0, -2)) + tap(vec2(-2, 0)) + tap(vec2(2, 0)) + tap(vec2(0, 2))) * 0.0625;
  c += (tap(vec2(-1, -1)) + tap(vec2(1, -1)) + tap(vec2(-1, 1)) + tap(vec2(1, 1))) * 0.125;
  o = vec4(c, 1.0);
}
`;
const BLOOM_UP = /* glsl */`
precision highp float;
uniform sampler2D uTex;
uniform vec2 uTexel;
uniform float uWeight;
in vec2 vUv;
out vec4 o;
void main(){
  vec3 c = textureLod(uTex, vUv, 0.0).rgb * 4.0;
  c += (textureLod(uTex, vUv + vec2(uTexel.x, 0), 0.0).rgb + textureLod(uTex, vUv - vec2(uTexel.x, 0), 0.0).rgb + textureLod(uTex, vUv + vec2(0, uTexel.y), 0.0).rgb + textureLod(uTex, vUv - vec2(0, uTexel.y), 0.0).rgb) * 2.0;
  c += textureLod(uTex, vUv + uTexel, 0.0).rgb + textureLod(uTex, vUv - uTexel, 0.0).rgb + textureLod(uTex, vUv + vec2(uTexel.x, -uTexel.y), 0.0).rgb + textureLod(uTex, vUv - vec2(uTexel.x, -uTexel.y), 0.0).rgb;
  o = vec4(c / 16.0 * uWeight, 1.0);
}
`;
const GRADE_FRAG = /* glsl */`
precision highp float;
uniform sampler2D uTex;
uniform sampler2D uBloom;
uniform float uExposure;
uniform vec3 uFlare;      // screen position and strength of the sun's glint
uniform float uSat;
uniform float uAspect;
uniform float uVeil;      // light splitting around the lens while it is at the glass
uniform float uVeilT;
in vec2 vUv;
out vec4 o;
vec3 agxCurve(vec3 x){
  vec3 x2 = x * x, x4 = x2 * x2;
  return 15.5 * x4 * x2 - 40.14 * x4 * x + 31.96 * x4 - 6.868 * x2 * x + 0.4298 * x2 + 0.1191 * x - 0.00232;
}
vec3 agx(vec3 v){
  const mat3 m = mat3(0.842479062253094, 0.0423282422610123, 0.0423756549057051,
                      0.0784335999999992, 0.878468636469772, 0.0784336,
                      0.0792237451477643, 0.0791661274605434, 0.879142973793104);
  const float lo = -12.47393, hi = 4.026069;
  v = m * max(v, vec3(1e-10));
  v = clamp(log2(v), lo, hi);
  v = (v - lo) / (hi - lo);
  return agxCurve(v);
}
vec3 agxEnd(vec3 v){
  const mat3 mi = mat3(1.19687900512017, -0.0528968517574562, -0.0529716355144438,
                       -0.0980208811401368, 1.15190312990417, -0.0980434501171241,
                       -0.0990297440797205, -0.0989611768448433, 1.15107367264116);
  return clamp(mi * v, 0.0, 1.0);
}
vec3 flare(vec2 uv){
  vec2 asp = vec2(uAspect, 1.0);
  vec2 s = uFlare.xy;
  vec2 d = (uv - s) * asp;
  float r = length(d);
  vec3 c = vec3(1.0, 0.86, 0.62) * (exp(-r * 22.0) * 1.5 + exp(-r * 5.5) * 0.28);
  c += vec3(1.0, 0.8, 0.5) * exp(-abs(d.y) * 130.0) * exp(-abs(d.x) * 3.6) * 0.55;
  float ang = atan(d.y, d.x);
  c += vec3(1.0, 0.9, 0.7) * pow(abs(cos(ang * 3.0 + 0.4)), 90.0) * exp(-r * 9.0) * 0.5;
  vec2 axis = vec2(0.5) - s;
  for (int i = 0; i < 4; i++) {
    float k = 0.55 + float(i) * 0.42;
    vec2 g = s + axis * k * 1.6;
    float rad = 0.028 + 0.022 * float(3 - i) * (i == 2 ? 1.8 : 1.0);
    float q = length((uv - g) * asp) / rad;
    vec3 tint = i == 0 ? vec3(0.35, 0.65, 1.0) : i == 1 ? vec3(1.0, 0.45, 0.2) : i == 2 ? vec3(0.4, 1.0, 0.6) : vec3(0.8, 0.45, 1.0);
    c += tint * smoothstep(1.0, 0.82, q) * (0.045 + 0.05 * smoothstep(0.5, 1.0, q));
  }
  float halo = length((uv - s) * asp);
  c += vec3(smoothstep(0.34, 0.30, halo) * smoothstep(0.27, 0.30, halo), smoothstep(0.36, 0.32, halo) * smoothstep(0.29, 0.32, halo), smoothstep(0.38, 0.34, halo) * smoothstep(0.31, 0.34, halo)) * 0.05;
  return c * uFlare.z;
}
const vec3 RING[7] = vec3[7](vec3(0.95,0.10,0.12), vec3(1.0,0.48,0.04), vec3(1.0,0.84,0.08), vec3(0.10,0.84,0.28), vec3(0.06,0.56,1.0), vec3(0.26,0.20,0.95), vec3(0.74,0.14,0.90));
vec3 lensSplit(vec3 c){
  vec2 p = (vUv - vec2(0.5, 0.52)) * vec2(uAspect, 1.0);
  float r = length(p), a = atan(p.y, p.x);
  // one turn of the spectrum round the glass, slowly rotating, broken into soft rays
  float u = fract(a / 6.2831853 + 0.22 * r - 0.16 * uVeilT) * 7.0;
  int i = int(floor(u)) % 7;
  vec3 hue = mix(RING[i], RING[(i + 1) % 7], smoothstep(0.25, 0.75, fract(u)));
  float rays = 0.5 + 0.5 * sin(a * 23.0 + 3.0 * sin(a * 6.0 + uVeilT * 2.0)) * sin(a * 11.0 - uVeilT * 1.3);
  float w = uVeil * smoothstep(0.08, 0.56, r) * (0.70 + 0.55 * rays);
  float lum = dot(c, vec3(0.2126, 0.7152, 0.0722));
  return mix(c, hue * (0.36 + 0.72 * lum), clamp(w, 0.0, 0.85));
}
void main(){
  vec3 col = textureLod(uTex, vUv, 0.0).rgb;
  vec3 bloom = textureLod(uBloom, vUv, 0.0).rgb;
  col += bloom * 0.075;
  if (uFlare.z > 0.001) col += flare(vUv);
  vec2 q = (vUv - 0.5) * vec2(uAspect, 1.0);
  col *= 1.0 - 0.22 * smoothstep(0.22, 0.78, dot(q, q) * 1.35);
  col *= uExposure;
  vec3 v = agx(col);
  // a bright, saturated grade on top of the filmic curve
  v = pow(max(v, 0.0), vec3(1.30));
  float l = dot(v, vec3(0.2126, 0.7152, 0.0722));
  v = max(l + (v - l) * uSat, 0.0);
  vec3 shown = agxEnd(v);
  if (uVeil > 0.001) shown = lensSplit(shown);
  o = vec4(shown, 1.0);
}
`;
const FINAL_FRAG = /* glsl */`
precision highp float;
uniform sampler2D uTex;
uniform vec2 uSrcSize;
uniform vec2 uOutSize;
uniform float uGrainSeed;
uniform float uFxaa;
in vec2 vUv;
out vec4 o;
float hash(vec3 p){ p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
vec3 down(vec2 uv){
  vec2 r = uSrcSize / uOutSize;
  if (r.x < 1.2) return textureLod(uTex, uv, 0.0).rgb;
  vec2 d = r * 0.25 / uSrcSize;
  return 0.25 * (textureLod(uTex, uv + vec2(-d.x, -d.y), 0.0).rgb + textureLod(uTex, uv + vec2(d.x, -d.y), 0.0).rgb
              + textureLod(uTex, uv + vec2(-d.x, d.y), 0.0).rgb + textureLod(uTex, uv + vec2(d.x, d.y), 0.0).rgb);
}
float lum(vec3 c){ return dot(c, vec3(0.299, 0.587, 0.114)); }
vec3 fxaa(vec2 uv){
  vec2 t = 1.0 / uSrcSize;
  vec3 m = textureLod(uTex, uv, 0.0).rgb;
  float lm = lum(m);
  float a = lum(textureLod(uTex, uv + vec2(-t.x, -t.y), 0.0).rgb), b = lum(textureLod(uTex, uv + vec2(t.x, -t.y), 0.0).rgb);
  float c = lum(textureLod(uTex, uv + vec2(-t.x, t.y), 0.0).rgb), d = lum(textureLod(uTex, uv + vec2(t.x, t.y), 0.0).rgb);
  float mn = min(lm, min(min(a, b), min(c, d))), mx = max(lm, max(max(a, b), max(c, d)));
  vec2 dir = vec2(-((a + b) - (c + d)), (a + c) - (b + d));
  float rd = 1.0 / (min(abs(dir.x), abs(dir.y)) + max((a + b + c + d) * 0.03125, 0.0078));
  dir = clamp(dir * rd, -8.0, 8.0) * t;
  vec3 A = 0.5 * (textureLod(uTex, uv + dir * (1.0 / 3.0 - 0.5), 0.0).rgb + textureLod(uTex, uv + dir * (2.0 / 3.0 - 0.5), 0.0).rgb);
  vec3 B = A * 0.5 + 0.25 * (textureLod(uTex, uv - dir * 0.5, 0.0).rgb + textureLod(uTex, uv + dir * 0.5, 0.0).rgb);
  float lb = lum(B);
  return (lb < mn || lb > mx) ? A : B;
}
void main(){
  // a trace of lateral chromatic aberration toward the corners
  vec2 d = vUv - 0.5;
  float k = dot(d, d) * 0.0026;
  vec3 col;
  if (uFxaa > 0.5) col = fxaa(vUv);
  else col = vec3(down(0.5 + d * (1.0 + k)).r, down(vUv).g, down(0.5 + d * (1.0 - k)).b);
  vec2 px = floor(vUv * uOutSize);
  float n = hash(vec3(px, uGrainSeed)) + hash(vec3(px + 37.0, uGrainSeed + 11.0)) - 1.0;
  float l = lum(col);
  col += n * mix(0.020, 0.009, l);
  o = vec4(col, 1.0);
}
`;

function halton(i, b) { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; }

class Film {
  constructor(canvas) {
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    renderer.setPixelRatio(1);
    renderer.autoClear = false;
    renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    renderer.toneMapping = THREE.NoToneMapping;
    this.renderer = renderer;
    this.camera = new THREE.PerspectiveCamera(40, 0.8, 1, 90000);
    this.cullCam = new THREE.PerspectiveCamera(80, 1, 1, 90000);
    this.frustum = new THREE.Frustum();
    this.glassIndex = FILM_GLASS;
    this.turn = 0;
  }

  // build the whole world. step() yields to the browser so the loading ring can move.
  async build(step) {
    const R = this.renderer;
    U.uNoise.value = makeNoiseTexture(); await step(0.04);
    U.uAtlas.value = makeAtlasTexture(); await step(0.12);
    U.uBandTex.value = makeBandTexture(); await step(0.18);
    this.scene = new THREE.Scene();
    this.scene.matrixWorldAutoUpdate = true;
    const uber = makeUberMaterial(), depth = makeDepthMaterial();
    const tm = makeTerrainMaterials();
    this.terrain = buildTerrain(tm.mat, tm.depth, this.scene); await step(0.36);
    defineAssets(); await step(0.5);
    const S = this.scatter = new Scatter(this.scene, uber, depth);
    placeRed(S); await step(0.54);
    placeOrange(S); await step(0.58);
    placeYellow(S); await step(0.6);
    placeGreen(S); await step(0.66);
    placeBlue(S); await step(0.68);
    placeIndigo(S); await step(0.71);
    placeViolet(S); await step(0.75);
    this.actors = new Actors(this.scene, uber, depth);
    buildActors(this.actors); await step(0.8);
    this.water = makeWater(); await step(0.84);
    this.particles = makeParticles(this.actors.splashes);
    buildTraffic(this.actors, this.particles.cars);
    this.water.scene.add(this.particles.mesh); await step(0.86);
    this.sky = makeSkyPass(R); await step(0.89);
    this.prism = makePrism(R);
    this.makeShadows();
    this.makePost();
    await step(0.9);
    this.captureEnv(); await step(0.97);
  }

  makeShadows() {
    this.shadows = [0, 1, 2].map(() => {
      const rt = new THREE.WebGLRenderTarget(2048, 2048, { depthBuffer: true });
      rt.depthTexture = new THREE.DepthTexture(2048, 2048, THREE.UnsignedIntType);
      rt.depthTexture.compareFunction = THREE.LessEqualCompare;
      rt.depthTexture.minFilter = THREE.LinearFilter; rt.depthTexture.magFilter = THREE.LinearFilter;
      return { rt, cam: new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 4000) };
    });
    U.uShadow0.value = this.shadows[0].rt.depthTexture;
    U.uShadow1.value = this.shadows[1].rt.depthTexture;
    U.uShadow2.value = this.shadows[2].rt.depthTexture;
    // clear once, so the depth textures exist before anything samples them
    for (const sh of this.shadows) { this.renderer.setRenderTarget(sh.rt); this.renderer.clear(true, true, false); }
  }

  renderShadows(eye, fwdH, focusDist, which = [0, 1, 2]) {
    const R = this.renderer;
    const L = U.uKeyDir.value;
    const casters = [], hidden = [];
    this.scene.traverse((m) => {
      if (!m.isMesh) return;
      if (m.userData.shadow === false || !m.userData.depthMat) { if (m.visible) { hidden.push(m); m.visible = false; } return; }
      casters.push([m, m.material]);
      m.material = m.userData.depthMat;
    });
    const low = clamp(eye.y / 60, 0.55, 4);
    const sizes = [34 * low, 140 * low, 680 * Math.max(1, low * 0.6)];
    const dists = [clamp(focusDist * 0.55, 14, 90) * Math.min(low, 2), 140 * low * 0.9, 560 * low * 0.8];
    const up = new THREE.Vector3(0, 1, 0);
    const bias = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
    for (const i of which) {
      const { rt, cam } = this.shadows[i];
      const s = sizes[i];
      const center = new THREE.Vector3(eye.x + fwdH.x * dists[i], 0, eye.z + fwdH.z * dists[i]);
      center.y = Math.max(-5, groundAt(center.x, center.z));
      if (center.y === CLOUD_TOP) center.y = 0;
      // snap to the shadow texel grid so edges do not crawl
      const x = new THREE.Vector3().crossVectors(up, L).normalize(), y = new THREE.Vector3().crossVectors(L, x);
      const texel = 2 * s / 2048;
      const cx = Math.round(center.dot(x) / texel) * texel, cy = Math.round(center.dot(y) / texel) * texel, cz = center.dot(L);
      center.set(0, 0, 0).addScaledVector(x, cx).addScaledVector(y, cy).addScaledVector(L, cz);
      cam.left = -s; cam.right = s; cam.top = s; cam.bottom = -s; cam.near = 1; cam.far = 3200;
      cam.position.copy(center).addScaledVector(L, 1500);
      cam.up.copy(up);
      cam.lookAt(center);
      cam.updateProjectionMatrix();
      cam.updateMatrixWorld();
      U.uShadowMat.value[i].copy(bias).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
      U.uShadowTexel.value.setComponent(i, texel);
      R.setRenderTarget(rt);
      R.clear(true, true, false);
      R.render(this.scene, cam);
    }
    for (const [m, mat] of casters) m.material = mat;
    for (const m of hidden) m.visible = true;
  }

  setSize(outW, outH, scale) {
    const w = Math.round(outW * scale), h = Math.round(outH * scale);
    this.outW = outW; this.outH = outH;
    if (this.w === w && this.h === h) return;
    this.w = w; this.h = h;
    const rt = (W, H, type, depth) => new THREE.WebGLRenderTarget(W, H, { type, depthBuffer: !!depth, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false });
    for (const k of ['rtA', 'rtB', 'rtC', 'accum', 'ldr']) if (this[k]) this[k].dispose();
    this.rtA = rt(w, h, THREE.FloatType, true);
    this.rtB = rt(w, h, THREE.HalfFloatType, true);
    this.rtC = rt(w, h, THREE.HalfFloatType, false);
    this.accum = rt(w, h, THREE.HalfFloatType, false);
    this.ldr = rt(w, h, THREE.UnsignedByteType, false);
    if (this.bloom) for (const b of this.bloom) b.dispose();
    this.bloom = [];
    let bw = w, bh = h;
    for (let i = 0; i < 6; i++) { bw = Math.max(2, bw >> 1); bh = Math.max(2, bh >> 1); this.bloom.push(rt(bw, bh, THREE.HalfFloatType, false)); }
    this.renderer.setSize(outW, outH, false);
  }

  makePost() {
    this.mDown = fsqMaterial(BLOOM_DOWN, { uTex: { value: null }, uTexel: { value: new THREE.Vector2() }, uFirst: { value: 0 } });
    this.mUp = fsqMaterial(BLOOM_UP, { uTex: { value: null }, uTexel: { value: new THREE.Vector2() }, uWeight: { value: 1 } }, { transparent: true, blending: THREE.AdditiveBlending });
    this.mCopy = fsqMaterial(`precision highp float; uniform sampler2D uTex; uniform float uWeight; in vec2 vUv; out vec4 o; void main(){ o = vec4(textureLod(uTex, vUv, 0.0).rgb * uWeight, 1.0); }`,
      { uTex: { value: null }, uWeight: { value: 1 } }, { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor });
    this.mGrade = fsqMaterial(GRADE_FRAG, { uTex: { value: null }, uBloom: { value: null }, uExposure: { value: 1.0 }, uFlare: { value: new THREE.Vector3() }, uAspect: { value: 0.8 }, uSat: { value: 1.42 }, uVeil: { value: 0 }, uVeilT: { value: 0 } });
    this.mFinal = fsqMaterial(FINAL_FRAG, { uTex: { value: null }, uSrcSize: { value: new THREE.Vector2() }, uOutSize: { value: new THREE.Vector2() }, uGrainSeed: { value: 0 }, uFxaa: { value: 0 } });
  }

  // light seen from the heart of the prism, for its reflections and refractions
  captureEnv() {
    const R = this.renderer;
    const cube = new THREE.WebGLCubeRenderTarget(512, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false, depthBuffer: false });
    const cc = new THREE.CubeCamera(2, 90000, cube);
    cc.position.set(...PRISM.c);
    cc.coordinateSystem = R.coordinateSystem;
    cc.updateCoordinateSystem();
    cc.updateMatrixWorld(true);
    const tmp = new THREE.WebGLRenderTarget(512, 512, { type: THREE.FloatType });
    U.uTime.value = 0;
    U.uKeyDir.value.set(0, Math.sin(SUN_ELEV), Math.cos(SUN_ELEV));
    const far = U.uShadowMat.value;
    for (const m of far) m.set(0, 0, 0, 9, 0, 0, 0, 9, 0, 0, 0, 9, 0, 0, 0, 1);
    this.actors.update(0);
    this.sky.uniforms.uCloudSteps.value = 72;
    cc.children.forEach((cam, i) => {
      const fr = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
      this.scatter.update(cc.position, fr, 0.5, 1);
      R.setRenderTarget(tmp);
      R.setClearColor(0x000000, 60000);
      R.clear(true, true, false);
      R.render(this.scene, cam);
      cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
      this.sky.uniforms.uScene.value = tmp.texture;
      this.sky.uniforms.uProjInv.value.copy(cam.projectionMatrixInverse);
      this.sky.uniforms.uViewInv.value.copy(cam.matrixWorld);
      this.sky.uniforms.uCam.value.copy(cc.position);
      this.sky.draw(cube, i);
    });
    this.prism.glassU.uEnv.value = cube.texture;
    this.envCube = cube;
    tmp.dispose();
    R.setRenderTarget(null);
  }

  setOptics(glassIndex, turn) {
    this.glassIndex = glassIndex; this.turn = turn;
    this.prism.setOptics(glassIndex, turn);
    const tex = U.uBandTex.value;
    makeBandLUT(glassIndex, turn, tex.image.data, turn || glassIndex !== FILM_GLASS ? 1.0 : 0.5);
    tex.needsUpdate = true;
  }

  // soft glint when the lens passes through the mirror direction of the entry face
  // sunlight catching the rounded edge of the glass as the lens dives past it
  edgeGlint(camera, t) {
    const env = smooth(0.38, 0.72, t) * smooth(1.55, 0.98, t);
    if (env <= 0) return null;
    const f = this.prism.frame, c = PRISM.c, eye = CAM(0.8).pos;
    let best = null, bd = 1e9;
    for (let i = 0; i < 3; i++) {
      const a = f.normals[i], b = f.normals[(i + 1) % 3];
      const det = a[0] * b[2] - a[2] * b[0];
      const x = c[0] + PRISM.rin * (b[2] - a[2]) / det, z = c[2] + PRISM.rin * (a[0] - b[0]) / det;
      const d = Math.hypot(x - eye[0], z - eye[2]);
      if (d < bd) { bd = d; best = [x, z]; }
    }
    const y = c[1] + clamp(CAM(0.8).pos[1] - c[1], -PRISM.half, PRISM.half) * 0.8;
    const v = new THREE.Vector3(best[0], y, best[1]);
    const fwd = new THREE.Vector3(); camera.getWorldDirection(fwd);
    const rel = v.clone().sub(camera.position);
    // as the edge leaves the frame the glow stays pinned just inside the right-hand side
    const front = rel.dot(fwd) > 1;
    v.project(camera);
    const sx = front ? clamp(v.x * 0.5 + 0.5, 0.04, 1.02) : 1.02;
    const sy = front ? clamp(v.y * 0.5 + 0.5, 0.2, 0.85) : 0.55;
    return [sx, sy, env * 1.3];
  }

  glint(camera) {
    const f = this.prism.frame;
    const n = f.normals[0], s = f.toSun;
    const ns = n[0] * s[0] + n[1] * s[1] + n[2] * s[2];
    const d = [2 * ns * n[0] - s[0], 2 * ns * n[1] - s[1], 2 * ns * n[2] - s[2]];
    // direction from the eye to the glint is the mirror image of the sun
    const view = [s[0] - 2 * ns * n[0], s[1] - 2 * ns * n[1], s[2] - 2 * ns * n[2]];
    const p = camera.position, c = PRISM.c;
    const D = PRISM.rin + n[0] * c[0] + n[1] * c[1] + n[2] * c[2];
    const nv = n[0] * view[0] + n[1] * view[1] + n[2] * view[2];
    const t = (D - (n[0] * p.x + n[1] * p.y + n[2] * p.z)) / nv;
    let strength = 0, sx = 0, sy = 0;
    if (t > 0 && nv < 0) {
      const q = [p.x + view[0] * t, p.y + view[1] * t, p.z + view[2] * t];
      const lat = -(q[0] - c[0]) * n[2] + (q[2] - c[2]) * n[0];
      strength = smooth(52, 18, Math.abs(lat)) * smooth(PRISM.half + 22, PRISM.half - 12, Math.abs(q[1] - c[1])) * smooth(700, 250, t);
      const v = new THREE.Vector3(p.x + view[0] * 100, p.y + view[1] * 100, p.z + view[2] * 100).project(camera);
      sx = v.x * 0.5 + 0.5; sy = v.y * 0.5 + 0.5;
      const fwd = new THREE.Vector3(); camera.getWorldDirection(fwd);
      if (fwd.x * view[0] + fwd.y * view[1] + fwd.z * view[2] < 0.35) strength = 0;
      strength *= smooth(0.55, 0.05, Math.max(0, -sx, sx - 1, -sy, sy - 1));
    }
    return [sx, sy, strength];
  }

  placeCamera(pose, jx, jy, lx, ly) {
    const cam = this.camera;
    const b = camBasis(pose);
    const fovy = pose.fov * DEG;
    const focal = SENSOR_H / 2 / Math.tan(fovy / 2);
    const aperture = pose.fnum > 0 ? focal / pose.fnum : 0;
    const ox = lx * aperture / 2, oy = ly * aperture / 2;
    const r = new THREE.Vector3(...b.r), u = new THREE.Vector3(...b.u), f = new THREE.Vector3(...b.f);
    cam.position.set(...pose.pos).addScaledVector(r, ox).addScaledVector(u, oy);
    cam.matrix.makeBasis(r, u, f.clone().negate());
    cam.quaternion.setFromRotationMatrix(cam.matrix);
    cam.fov = pose.fov; cam.aspect = this.outW / this.outH;
    const ground = Math.max(CLOUD_TOP, groundAt(pose.pos[0], pose.pos[2]));
    // far near-plane up high for depth precision, short when anything is close
    const toPrism = Math.max(0, Math.hypot(pose.pos[0] - PRISM.c[0], pose.pos[2] - PRISM.c[2]) - 50);
    cam.near = pose.near || clamp(Math.min((pose.pos[1] - ground) * 0.09, 0.5 + toPrism * 0.06), 0.5, 22);
    cam.far = 90000;
    cam.updateProjectionMatrix();
    const thy = Math.tan(fovy / 2), thx = thy * cam.aspect;
    const e = cam.projectionMatrix.elements;
    e[8] -= ox / (pose.focus * thx) + 2 * jx / this.w;
    e[9] -= oy / (pose.focus * thy) + 2 * jy / this.h;
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    cam.updateMatrixWorld(true);
    return b;
  }

  // set the world to time t and point the camera
  sample(t, pose, jx, jy, lx, ly, lodJitter, lazy) {
    const R = this.renderer, cam = this.camera;
    U.uTime.value = t;
    this.placeCamera(pose, jx, jy, lx, ly);
    U.uCombineV.value = combineV(t) - 1.0;
    this.actors.update(t, cam.position);
    this.particles.update(t);
    this.particles.uniforms.uNear.value.set(lazy ? 2.5 : 0.2, lazy ? 7.0 : 0.9);
    this.particles.uniforms.uPixel.value = 2 * Math.tan(pose.fov * DEG / 2) / this.h;
    this.water.update(t, cam, this.actors.splashes);
    this.scatter.lod = lazy ? 0.62 : 1;
    if (lazy) {
      // the live view re-culls only once the lens has moved enough to matter
      const m = cam.matrixWorld.elements, c = this.culled;
      if (c && (this.liveCount - c.at < 4 || (this.liveCount - c.at < 10 && Math.hypot(m[12] - c.x, m[13] - c.y, m[14] - c.z) < Math.max(3, m[13] * 0.03)
        && m[8] * c.fx + m[9] * c.fy + m[10] * c.fz > 0.998 && Math.abs(pose.fov - c.fov) < 3))) return;
      this.culled = { at: this.liveCount, x: m[12], y: m[13], z: m[14], fx: m[8], fy: m[9], fz: m[10], fov: pose.fov };
    } else this.culled = null;
    // keep casters just outside the frame so their long shadows do not pop
    const cull = this.cullCam;
    cull.position.copy(cam.position);
    cull.quaternion.copy(cam.quaternion);
    cull.translateZ(26);
    cull.fov = Math.min(128, pose.fov * 1.45 + 8); cull.aspect = 1;
    cull.updateProjectionMatrix(); cull.updateMatrixWorld(true);
    this.frustum.setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cull.projectionMatrix, cull.matrixWorldInverse));
    this.scatter.update(cam.position, this.frustum, lodJitter, pose.far || 1);
  }

  draw() {
    const R = this.renderer, cam = this.camera;
    R.setRenderTarget(this.rtA);
    R.setClearColor(0x000000, 60000);
    R.clear(true, true, false);
    R.render(this.scene, cam);
    this.sky.render(cam, this.rtA.texture, this.rtB);
    const wu = this.water.uniforms;
    wu.uScene.value = this.rtA.texture;
    wu.uRes.value.set(this.w, this.h);
    this.particles.uniforms.uScene.value = this.rtA.texture;
    R.setRenderTarget(this.rtB);
    R.clear(false, true, false);
    R.render(this.water.scene, cam);
    this.prism.render(cam, this.rtA.texture, this.rtB.texture, this.rtB, this.rtC);
  }

  lightAt(pose) {
    const b = camBasis(pose);
    const d = clamp(pose.focus, 20, 400);
    let x = pose.pos[0] + b.f[0] * d, z = pose.pos[2] + b.f[2] * d;
    const rr = Math.hypot(x, z);
    // the band light comes from the prism, 12 degrees above the horizon
    let ax = x, az = z;
    const w = smooth(500, 1300, rr) * smooth(0.35, 0.0, Math.abs(Math.atan2(x, -z)));
    ax = lerp(0, x / (rr || 1), w); az = lerp(-1, z / (rr || 1), w);
    const l = Math.hypot(ax, az) || 1;
    const ce = Math.cos(SUN_ELEV);
    U.uKeyDir.value.set(-ax / l * ce, Math.sin(SUN_ELEV), -az / l * ce).normalize();
  }

  // Render one complete frame. Everything drawn depends only on (t, pose, samples).
  frame(t, opts = {}) {
    const R = this.renderer;
    const pose = opts.pose || CAM(t);
    let N = opts.samples || 1;
    if (N === 1) { this.liveFrame(t, pose, opts); return; }
    const live = false;
    // Inside the glass the lens turns so fast that the rays would strobe across the frame: hold
    // the shutter open longer there, with more sub-samples, so they draw into smooth streaks.
    const calm = opts.pose ? 0 : CALM(t);
    const shutter = (pose.shutter + 10.5 * calm) / 60;
    if (calm > 0.02) N *= Math.round(1 + 5 * calm);
    this.prism.glassU.uCalm.value = calm;
    U.uHaze.value = 1 / 60000;
    this.prism.beamU.uFanGain.value = FAN_GAIN(t);
    this.prism.beamU.uBeamGain.value = BEAM_GAIN(t);
    this.prism.glassU.uBurstWide.value = BURST_WIDE(t);
    this.prism.glassU.uTransitR.value = TRANSIT_R(t);
    this.lightAt(pose);
    // shadows once per frame
    this.sample(t, pose, 0, 0, 0, 0, 0.5);
    const b = camBasis(pose);
    const fl = Math.hypot(b.f[0], b.f[2]) || 1;
    U.uSeed.value = 0;
    this.renderShadows(this.camera.position, new THREE.Vector3(b.f[0] / fl, 0, b.f[2] / fl), pose.focus);
    this.sky.uniforms.uCloudSteps.value = 76;
    R.setRenderTarget(this.accum);
    R.setClearColor(0x000000, 1);
    R.clear(true, false, false);
    for (let i = 0; i < N; i++) {
      const ti = t + (((i * 7 + 3) % N + 0.5) / N - 0.5) * shutter;
      const p = opts.pose || CAM(ti);
      const jx = halton(i + 1, 2) - 0.5, jy = halton(i + 1, 3) - 0.5;
      const rad = Math.sqrt((i + 0.5) / N), a = i * 2.39996323;
      U.uSeed.value = (i * 0.6180339887) % 1;
      this.sample(ti, p, jx, jy, Math.cos(a) * rad, Math.sin(a) * rad, ((i * 5 + 1) % N + 0.5) / N);
      this.draw();
      this.mCopy.uniforms.uTex.value = this.rtC.texture;
      this.mCopy.uniforms.uWeight.value = 1 / N;
      drawFullscreen(R, this.mCopy, this.accum);
      // wait for the card, so no single submission grows long
      R.readRenderTargetPixels(this.accum, 0, 0, 1, 1, this._probe || (this._probe = new Uint16Array(4)));
    }
    // the camera is left at the centre of the exposure
    this.placeCamera(pose, 0, 0, 0, 0);
    this.post(t, pose, live, opts);
  }

  // One interactive frame: single sample, shadows refreshed one cascade at a time.
  liveFrame(t, pose, opts) {
    const R = this.renderer;
    this.liveCount = (this.liveCount || 0) + 1;
    U.uHaze.value = (opts.haze === undefined ? 1 : opts.haze) / 60000;
    this.prism.beamU.uFanGain.value = opts.fanGain || (opts.pose ? 1 : FAN_GAIN(t));
    this.prism.beamU.uBeamGain.value = opts.pose ? 1 : BEAM_GAIN(t);
    this.prism.glassU.uBurstWide.value = opts.pose ? 1 : BURST_WIDE(t);
    this.prism.glassU.uTransitR.value = opts.pose ? 9 : TRANSIT_R(t);
    this.prism.glassU.uCalm.value = opts.pose ? 0 : CALM(t);
    this.lightAt(pose);
    U.uSeed.value = 0;
    this.sample(t, pose, 0, 0, 0, 0, 0.5, true);
    const b = camBasis(pose);
    const fl = Math.hypot(b.f[0], b.f[2]) || 1;
    const p = this.camera.position, last = this.shadowEye;
    const jumped = !last || Math.hypot(p.x - last[0], p.y - last[1], p.z - last[2]) > 25 || opts.freshShadows;
    this.shadowEye = [p.x, p.y, p.z];
    this.renderShadows(p, new THREE.Vector3(b.f[0] / fl, 0, b.f[2] / fl), pose.focus, jumped ? [0, 1, 2] : [[0], [1], [0], [2]][this.liveCount % 4]);
    this.sky.uniforms.uCloudSteps.value = opts.cloudSteps || 48;
    this.draw();
    R.setRenderTarget(this.accum);
    R.setClearColor(0x000000, 1);
    R.clear(true, false, false);
    this.mCopy.uniforms.uTex.value = this.rtC.texture;
    this.mCopy.uniforms.uWeight.value = 1;
    drawFullscreen(R, this.mCopy, this.accum);
    this.post(t, pose, true, opts);
  }

  post(t, pose, live, opts) {
    const R = this.renderer;
    // bloom pyramid
    let src = this.accum;
    for (let i = 0; i < this.bloom.length; i++) {
      const dst = this.bloom[i];
      this.mDown.uniforms.uTex.value = src.texture;
      this.mDown.uniforms.uTexel.value.set(1 / src.width, 1 / src.height);
      this.mDown.uniforms.uFirst.value = i === 0 ? 1 : 0;
      drawFullscreen(R, this.mDown, dst);
      src = dst;
    }
    for (let i = this.bloom.length - 1; i > 0; i--) {
      this.mUp.uniforms.uTex.value = this.bloom[i].texture;
      this.mUp.uniforms.uTexel.value.set(1 / this.bloom[i].width, 1 / this.bloom[i].height);
      this.mUp.uniforms.uWeight.value = 0.85;
      drawFullscreen(R, this.mUp, this.bloom[i - 1]);
    }
    const g = this.mGrade.uniforms;
    g.uTex.value = this.accum.texture;
    g.uBloom.value = this.bloom[0].texture;
    g.uExposure.value = (opts.exposure || EXPOSURE(t)) * (opts.pose ? 1 : 1 - 0.10 * OPENING(t));
    const edge = opts.pose ? null : this.edgeGlint(this.camera, t);   // film camera only
    const mirror = this.glint(this.camera);
    g.uFlare.value.set(...(edge && edge[2] > mirror[2] ? edge : mirror));
    g.uAspect.value = this.outW / this.outH;
    g.uVeil.value = opts.pose ? 0 : VEIL(t);
    g.uVeilT.value = t;
    // the high views of the fan get a richer print, matched at both ends of the loop
    g.uSat.value = 1.42 + (opts.pose ? 0 : Math.max(0.50 - 0.20 * smooth(1.2, 2.2, t) - 0.30 * smooth(2.8, 5.2, t), 0.50 * smooth(38.4, 39.4, t), 0.46 * smooth(34.8, 35.8, t) * smooth(38.2, 37.4, t)))
      + (opts.pose ? 0 : 0.14 * smooth(22.1, 22.45, t) * smooth(23.1, 22.75, t))   // the breach, spray and all
      + (opts.pose ? 0 : 0.16 * OPENING(t));   // the dive past the glass
    drawFullscreen(R, this.mGrade, this.ldr);
    const f = this.mFinal.uniforms;
    f.uTex.value = this.ldr.texture;
    f.uSrcSize.value.set(this.w, this.h);
    f.uOutSize.value.set(this.outW, this.outH);
    f.uGrainSeed.value = Math.round(t * 60) % 2400;
    f.uFxaa.value = live ? 1 : 0;
    drawFullscreen(R, this.mFinal, null);
  }
}

// the lit haze is a little thicker while the lens dives through the fan
const FAN_GAIN = (t) => (1 + 0.8 * smooth(0.0, 0.4, t) * smooth(1.7, 1.0, t) + 0.8 * smooth(38.5, 38.9, t) * smooth(39.95, 39.4, t) + 2.2 * smooth(35.0, 36.1, t) * smooth(36.9, 36.55, t))
  // ...and thinned right in front of the glass, so the spectrum on the crystal reads
  * (1 - 0.72 * smooth(36.6, 36.9, t) * smooth(37.5, 37.1, t));
// colours spill round the lens as it brushes the edge, flies at the glass and bursts out of it
// a touch darker and richer while the lens dives past the glass; zero at the loop seam
const OPENING = (t) => smooth(0.05, 0.45, t) * smooth(1.4, 0.9, t);
const VEIL = (t) => 0.11 * smooth(0.2, 0.55, t) * smooth(1.3, 0.85, t)
  + 0.62 * smooth(36.3, 36.68, t) * smooth(37.2, 36.88, t)
  + Math.max(0.62 * smooth(37.75, 38.08, t) * smooth(38.9, 38.5, t), 0.52 * smooth(37.95, 38.35, t) * smooth(39.75, 38.9, t),
    0.46 * smooth(37.42, 37.62, t) * smooth(38.05, 37.88, t));
const CALM = (t) => smooth(37.35, 37.65, t) * smooth(38.4, 38.15, t);
// the lens leaves the glass much faster than it enters, so the dissolve starts further out
const TRANSIT_R = (t) => 9 + 11 * smooth(37.95, 38.25, t);
// the rays open out as the lens leaves the crystal
const BURST_WIDE = (t) => 1 + 1.3 * smooth(37.9, 38.3, t) * smooth(39.4, 38.8, t);
// flying home against the sun, the white shaft is held back so the colours carry the frame
const BEAM_GAIN = (t) => 1 - 0.66 * smooth(34.6, 35.8, t) * smooth(38.9, 38.0, t);

// gentle exposure keys, so twilight stays luminous and the high shots stay rich
const EXPOSURE = (() => {
  const keys = [[0, 1.0], [2, 1.03], [4, 1.05], [9, 1.0], [12, 1.0], [15, 0.96], [20, 1.0], [24, 1.0], [26, 1.22], [28.5, 1.2], [30.5, 1.05], [34, 1.0], [35.5, 0.90], [36.35, 0.78], [36.7, 0.62], [37.2, 0.68], [37.55, 0.74], [38.1, 1.0], [38.9, 0.88], [39.5, 1.0], [40, 1.0]];
  const f = monotoneSpline(keys.map((k) => k[0]), keys.map((k) => k[1]));
  return (t) => f(((t % 40) + 40) % 40);
})();
