// ============================================================================
//  CORE: imports, deterministic helpers, renderer + post pipeline, timeline
// ============================================================================
import * as THREE from 'three';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import * as BGU from 'three/addons/utils/BufferGeometryUtils.js';

const W = 1920, H = 1080, FPS = 24, DURATION = 30;
const PI = Math.PI, TAU = Math.PI * 2;
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const C = (c) => new THREE.Color(c);

// ---------- deterministic randomness ----------
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function RNG(seed) {
  const r = mulberry32(seed * 9301 + 49297);
  const f = () => r();
  f.range = (a, b) => a + (b - a) * r();
  f.int = (a, b) => Math.floor(a + (b - a + 1) * r());
  f.pick = (arr) => arr[Math.floor(r() * arr.length)];
  f.sign = () => (r() < 0.5 ? -1 : 1);
  f.gauss = () => { let u = 0, v = 0; while (u === 0) u = r(); v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * v); };
  return f;
}
// hash-based value noise (deterministic, stateless)
function hash3(x, y, z) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(z | 0, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function vnoise3(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const xf = x - xi, yf = y - yi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf);
  const l = (a, b, t) => a + (b - a) * t;
  const c = (dx, dy, dz) => hash3(xi + dx, yi + dy, zi + dz);
  return l(l(l(c(0,0,0), c(1,0,0), u), l(c(0,1,0), c(1,1,0), u), v),
           l(l(c(0,0,1), c(1,0,1), u), l(c(0,1,1), c(1,1,1), u), v), w) * 2 - 1;
}
function fbm3(x, y, z, oct = 4) {
  let a = 0.5, s = 0, f = 1;
  for (let i = 0; i < oct; i++) { s += a * vnoise3(x * f, y * f, z * f); f *= 2.03; a *= 0.5; }
  return s;
}
const noise1 = (t, seed = 0) => vnoise3(t, seed * 17.13, 3.7);

// ---------- math / easing ----------
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const inv = (a, b, x) => clamp((x - a) / (b - a));
const smooth = (a, b, x) => { const t = inv(a, b, x); return t * t * (3 - 2 * t); };
const ease = {
  lin: (t) => t,
  io: (t) => t * t * (3 - 2 * t),
  io2: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  in: (t) => t * t,
  out: (t) => 1 - (1 - t) * (1 - t),
  out3: (t) => 1 - Math.pow(1 - t, 3),
  in3: (t) => t * t * t,
  back: (t) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); },
  elastic: (t) => (t === 0 || t === 1 ? t : Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * (TAU / 3)) + 1),
  step: (t) => (t < 1 ? 0 : 1),
};
// keyframes: [[time, value], ...]; value number | array. Eased per segment (optional 3rd elem = ease fn)
function key(t, frames, defEase = ease.io) {
  if (t <= frames[0][0]) return clone(frames[0][1]);
  for (let i = 0; i < frames.length - 1; i++) {
    const [t0, v0] = frames[i], [t1, v1, e] = frames[i + 1];
    if (t <= t1) {
      const k = (e || defEase)(inv(t0, t1, t));
      return mix(v0, v1, k);
    }
  }
  return clone(frames[frames.length - 1][1]);
}
function clone(v) { return Array.isArray(v) ? v.slice() : v; }
function mix(a, b, k) {
  if (Array.isArray(a)) return a.map((x, i) => x + (b[i] - x) * k);
  return a + (b - a) * k;
}
const stepped = (t, fps = 12) => Math.floor(t * fps + 1e-4) / fps;
// damped spring response to an impulse at t0
const springImpulse = (t, t0, freq = 3, damp = 4) => (t < t0 ? 0 : Math.exp(-damp * (t - t0)) * Math.sin(TAU * freq * (t - t0)));

// ---------- renderer ----------
const canvas = document.getElementById('c');
const QUALITY = { final: false, scale: 1.0, dofStep: 1.0, shadows: true };
const urlq = new URLSearchParams(location.search);
if (urlq.get('final') === '1') QUALITY.final = true;
if (urlq.get('scale')) QUALITY.scale = parseFloat(urlq.get('scale'));
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = true;
renderer.setSize(W, H, false);
const MAX_ANISO = renderer.capabilities.getMaxAnisotropy();

let RW = Math.round(W * QUALITY.scale), RH = Math.round(H * QUALITY.scale);
function makeRT(w, h, opts = {}) {
  return new THREE.WebGLRenderTarget(w, h, Object.assign({ type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false }, opts));
}
let rtScene, rtDof, rtLDR, rtAcc, bloom;
function allocTargets() {
  [rtScene, rtDof, rtLDR, rtAcc].forEach((r) => r && r.dispose());
  rtScene = makeRT(RW, RH, { depthBuffer: true, samples: 4 });
  rtScene.depthTexture = new THREE.DepthTexture(RW, RH, THREE.FloatType);
  rtDof = makeRT(RW, RH);
  rtLDR = makeRT(W, H, { type: THREE.UnsignedByteType });
  rtAcc = makeRT(W, H);
  if (!bloom) bloom = new UnrealBloomPass(new THREE.Vector2(RW, RH), 0.6, 0.55, 1.0);
  else bloom.setSize(RW, RH);
}
allocTargets();

const fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const fsGeo = new THREE.PlaneGeometry(2, 2);
function fsPass(mat) { const m = new THREE.Mesh(fsGeo, mat); m.frustumCulled = false; const s = new THREE.Scene(); s.add(m); return { scene: s, mat }; }
const FS_VERT = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy,0.,1.); }`;

// ---- depth of field: scatter-as-gather spiral (round bokeh, fg bleeding) ----
const dofMat = new THREE.ShaderMaterial({
  uniforms: {
    tColor: { value: null }, tDepth: { value: null }, texel: { value: new THREE.Vector2() },
    near: { value: 0.05 }, far: { value: 100 }, focus: { value: 2 }, cocScale: { value: 10 }, maxCoc: { value: 24 },
    radScale: { value: 0.9 }, nearMul: { value: 1.0 },
  },
  vertexShader: FS_VERT,
  fragmentShader: /* glsl */`
    precision highp float;
    varying vec2 vUv;
    uniform sampler2D tColor, tDepth; uniform vec2 texel;
    uniform float near, far, focus, cocScale, maxCoc, radScale, nearMul;
    const float GA = 2.39996323;
    float viewZ(float d){ return (near*far)/((far-near)*d - far); }
    float cocAt(float z){ float c = cocScale*(1.0 - focus/z); if (c<0.0) c *= nearMul; return clamp(c, -maxCoc, maxCoc); }
    void main(){
      float cz = -viewZ(texture2D(tDepth, vUv).x);
      float cc = abs(cocAt(cz));
      vec3 col = texture2D(tColor, vUv).rgb;
      float tot = 1.0;
      float radius = radScale;
      float ang = 0.0;
      for (int i=0;i<900;i++){
        if (radius >= maxCoc) break;
        vec2 tc = vUv + vec2(cos(ang), sin(ang)) * texel * radius;
        vec3 sc = texture2D(tColor, tc).rgb;
        float sz = -viewZ(texture2D(tDepth, tc).x);
        float scc = abs(cocAt(sz));
        if (sz > cz) scc = clamp(scc, 0.0, cc*2.0);
        float m = smoothstep(radius-0.5, radius+0.5, scc);
        col += mix(col/tot, sc, m);
        tot += 1.0;
        radius += radScale/radius;
        ang += GA;
      }
      // cap radiance so tiny HDR emitters don't turn into blocky blobs in the bloom mip chain
      vec3 o = col/tot; float mx = max(o.r, max(o.g, o.b)); if (mx > 5.0) o *= 5.0/mx;
      gl_FragColor = vec4(o, 1.0);
    }`,
  depthTest: false, depthWrite: false,
});
const dofPass = fsPass(dofMat);

// ---- final grade: ACES, grade, vignette, grain, overlay ----
const gradeMat = new THREE.ShaderMaterial({
  uniforms: {
    tColor: { value: null }, tOverlay: { value: null }, overlayOn: { value: 0 }, overlayScale: { value: 1 }, overlayAlpha: { value: 1 },
    exposure: { value: 1 }, saturation: { value: 1 }, contrast: { value: 1 }, lift: { value: V3(0, 0, 0) }, gain: { value: V3(1, 1, 1) },
    gamma: { value: V3(1, 1, 1) }, vignette: { value: 0.35 }, grain: { value: 0.035 }, seed: { value: 0 }, ca: { value: 0.6 },
    fade: { value: 0 }, texel: { value: new THREE.Vector2(1 / W, 1 / H) },
  },
  vertexShader: FS_VERT,
  fragmentShader: /* glsl */`
    precision highp float;
    varying vec2 vUv;
    uniform sampler2D tColor, tOverlay; uniform float overlayOn, overlayScale, overlayAlpha;
    uniform float exposure, saturation, contrast, vignette, grain, seed, ca, fade; uniform vec3 lift, gain, gamma; uniform vec2 texel;
    vec3 RRTAndODTFit(vec3 v){ vec3 a = v*(v+0.0245786)-0.000090537; vec3 b = v*(0.983729*v+0.4329510)+0.238081; return a/b; }
    vec3 aces(vec3 c){
      const mat3 IM = mat3(vec3(0.59719,0.07600,0.02840), vec3(0.35458,0.90834,0.13383), vec3(0.04823,0.01566,0.83777));
      const mat3 OM = mat3(vec3(1.60475,-0.10208,-0.00327), vec3(-0.53108,1.10813,-0.07276), vec3(-0.07367,-0.00605,1.07602));
      c = IM*c; c = RRTAndODTFit(c); c = OM*c; return clamp(c,0.0,1.0);
    }
    float h12(vec2 p){ vec3 p3 = fract(vec3(p.xyx)*0.1031); p3 += dot(p3, p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
    vec3 toSRGB(vec3 c){ return mix(c*12.92, 1.055*pow(c, vec3(1.0/2.4))-0.055, step(0.0031308, c)); }
    void main(){
      vec2 d = (vUv-0.5);
      vec2 off = d * ca * texel * 2.0;
      vec3 hdr;
      hdr.r = texture2D(tColor, vUv + off).r;
      hdr.g = texture2D(tColor, vUv).g;
      hdr.b = texture2D(tColor, vUv - off).b;
      hdr *= exposure / 0.6;
      vec3 c = aces(hdr);
      // grade (display-ish linear)
      c = pow(max(c,0.0), 1.0/gamma);
      c = c*gain + lift*(1.0-c);
      float l = dot(c, vec3(0.2126,0.7152,0.0722));
      c = mix(vec3(l), c, saturation);
      c = (c-0.18)*contrast+0.18;
      c = max(c, 0.0);
      // vignette
      float v = 1.0 - vignette * smoothstep(0.25, 0.95, length(d*vec2(1.0, 0.82))*1.35);
      c *= v;
      vec3 s = toSRGB(clamp(c,0.0,1.0));
      // overlay (sRGB premultiplied canvas)
      if (overlayOn > 0.5) {
        vec2 ou = (vUv-0.5)/overlayScale + 0.5;
        if (ou.x>0.0 && ou.x<1.0 && ou.y>0.0 && ou.y<1.0) {
          vec4 o = texture2D(tOverlay, ou) * overlayAlpha;
          s = s*(1.0-o.a) + o.rgb;
        }
      }
      // film grain
      float g = h12(vUv*vec2(1920.0,1080.0) + seed*17.0) - 0.5;
      s += g * grain * (0.6 + 0.4*(1.0-dot(s,vec3(0.33))));
      s *= (1.0 - fade);
      gl_FragColor = vec4(s, 1.0);
    }`,
  depthTest: false, depthWrite: false,
});
const gradePass = fsPass(gradeMat);
const copyMat = new THREE.ShaderMaterial({
  uniforms: { tColor: { value: null }, mul: { value: 1 } },
  vertexShader: FS_VERT,
  fragmentShader: `varying vec2 vUv; uniform sampler2D tColor; uniform float mul; void main(){ gl_FragColor = vec4(texture2D(tColor, vUv).rgb*mul, 1.0); }`,
  depthTest: false, depthWrite: false,
});
const copyPass = fsPass(copyMat);
// ---- deterministic auto-exposure: meter the HDR frame itself (log-average, centre-weighted) ----
const MW = 48, MH = 27;
const rtMeter = new THREE.WebGLRenderTarget(MW, MH, { type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false });
const meterMat = new THREE.ShaderMaterial({
  uniforms: { tColor: { value: null }, texel: { value: new THREE.Vector2(1 / MW, 1 / MH) } },
  vertexShader: FS_VERT,
  fragmentShader: `precision highp float; varying vec2 vUv; uniform sampler2D tColor; uniform vec2 texel;
    void main(){ float s = 0.0;
      for (int i=0;i<4;i++) for (int j=0;j<4;j++){ vec2 o = (vec2(float(i),float(j)) - 1.5) / 4.0 * texel; vec3 c = texture2D(tColor, vUv + o).rgb;
        float l = dot(c, vec3(0.2126,0.7152,0.0722)); s += log(max(l, 1e-4)); }
      gl_FragColor = vec4(s/16.0, 0.0, 0.0, 1.0); }`,
  depthTest: false, depthWrite: false,
});
const meterPass = fsPass(meterMat);
const meterBuf = new Float32Array(MW * MH * 4);
const meterW = new Float32Array(MW * MH);
for (let j = 0; j < MH; j++) for (let i = 0; i < MW; i++) { const dx = (i + 0.5) / MW - 0.5, dy = (j + 0.5) / MH - 0.5; meterW[j * MW + i] = 0.5 + 0.5 * Math.exp(-(dx * dx * 3 + dy * dy * 4)); }
let meterFrame = -1, meterVal = 1;
// memo keyed on the exact frame time t (shared by that frame's motion-blur sub-frames only),
// so renderAt(t) stays a pure function of t whatever was rendered before it
function meterExposure(srcRT, tKey) {
  if (tKey === meterFrame) return meterVal;
  meterMat.uniforms.tColor.value = srcRT.texture;
  renderer.setRenderTarget(rtMeter); renderer.render(meterPass.scene, fsCam);
  renderer.readRenderTargetPixels(rtMeter, 0, 0, MW, MH, meterBuf);
  let sw = 0, sl = 0;
  for (let k = 0; k < MW * MH; k++) { sl += meterBuf[k * 4] * meterW[k]; sw += meterW[k]; }
  const avg = Math.exp(sl / sw);
  // key ~0.16 mid-grey, partial adaptation keeps some of each shot's mood
  meterVal = clamp(Math.pow(0.16 / Math.max(avg, 1e-4), 0.75), 0.3, 2.6);
  meterFrame = tKey;
  return meterVal;
}
const accMat = copyMat.clone();
accMat.blending = THREE.AdditiveBlending; accMat.transparent = true;
const accPass = fsPass(accMat);

// ---------- shared uniforms ----------
const U = {
  time: { value: 0 },
  rimColor: { value: C('#ff8a3a') },
  rimAmt: { value: 1.0 },
};

// ---------- stage / shot registry ----------
const STAGES = {};      // name -> builder()
const BUILT = {};       // name -> stage
function getStage(name) {
  if (!BUILT[name]) {
    const st = STAGES[name]();
    st.name = name;
    BUILT[name] = st;
  }
  return BUILT[name];
}
const SHOTS = [];       // {n, name, f0, f1, stage, update(ctx) -> post}
function shotAtFrame(f) {
  for (const s of SHOTS) if (f >= s.f0 && f < s.f1) return s;
  return SHOTS[SHOTS.length - 1];
}

const DEFAULT_POST = {
  focus: 2, blur: 0, maxCoc: 28, nearMul: 1, exposure: 1, saturation: 1.05, contrast: 1.04, lift: [0, 0, 0], gain: [1, 1, 1],
  gamma: [1, 1, 1], vignette: 0.35, grain: 0.03, bloom: 0.55, bloomRadius: 0.5, bloomThreshold: 1.0, ca: 0.5,
  rim: '#ff8a3a', rimAmt: 1.0, overlay: 0, overlayScale: 1, fade: 0,
};

let overlayTex = null;
let lastInfo = { shot: null, t: 0 };
// debug-only: ?post=bloom:0,blur:0 overrides post settings (never used for the final render)
const DEBUG_POST = {};
(new URLSearchParams(location.search).get('post') || '').split(',').filter(Boolean).forEach((kv) => { const [k, v] = kv.split(':'); DEBUG_POST[k] = v === 'false' ? false : parseFloat(v); });
function drawFrame(tFrame, tSub, target, frameIndex) {
  const f = Math.floor(tFrame * FPS + 1e-4);
  const shot = shotAtFrame(f);
  const stage = getStage(shot.stage);
  const t0 = shot.f0 / FPS;
  const ta = stepped(tFrame);
  const ctx = { t: tSub, lt: tSub - t0, ta, lta: ta - t0, tf: tFrame, f, stage, shot, dur: (shot.f1 - shot.f0) / FPS };
  U.time.value = tSub;
  const post = Object.assign({}, DEFAULT_POST, stage.post || {}, shot.update(ctx) || {}, DEBUG_POST);
  U.rimColor.value.set(post.rim); U.rimAmt.value = post.rimAmt;
  lastInfo = { shot, t: tFrame, stage };
  const cam = stage.camera;
  cam.aspect = W / H; cam.updateProjectionMatrix();
  if (stage.beforeRender) stage.beforeRender(ctx);
  // 1. scene -> HDR
  renderer.setRenderTarget(rtScene);
  renderer.setClearColor(stage.clearColor || 0x000000, 1);
  renderer.clear(true, true, true);
  renderer.render(stage.scene, cam);
  const autoEx = post.autoExposure === false ? 1 : meterExposure(rtScene, tFrame);
  window.__lastAutoEx = autoEx;
  // 2. DOF
  let src = rtScene;
  if (post.blur > 0.05) {
    dofMat.uniforms.tColor.value = rtScene.texture;
    dofMat.uniforms.tDepth.value = rtScene.depthTexture;
    dofMat.uniforms.texel.value.set(1 / RW, 1 / RH);
    dofMat.uniforms.near.value = cam.near; dofMat.uniforms.far.value = cam.far;
    dofMat.uniforms.focus.value = post.focus;
    dofMat.uniforms.cocScale.value = post.blur * QUALITY.scale;
    dofMat.uniforms.maxCoc.value = post.maxCoc * QUALITY.scale;
    dofMat.uniforms.nearMul.value = post.nearMul;
    dofMat.uniforms.radScale.value = (QUALITY.final ? 0.75 : 1.6) * Math.max(0.5, QUALITY.scale);
    renderer.setRenderTarget(rtDof);
    renderer.render(dofPass.scene, fsCam);
    src = rtDof;
  } else {
    copyMat.uniforms.tColor.value = rtScene.texture; copyMat.uniforms.mul.value = 1;
    renderer.setRenderTarget(rtDof); renderer.render(copyPass.scene, fsCam); src = rtDof;
  }
  // 3. bloom (adds onto src)
  if (post.bloom > 0) {
    // threshold is judged on the exposed image, so bright rooms don't bloom into haze
    bloom.strength = post.bloom * 0.55; bloom.radius = post.bloomRadius; bloom.threshold = post.bloomThreshold / Math.max(0.05, post.exposure * autoEx);
    bloom.render(renderer, null, src, 0, false);
  }
  // 4. grade -> LDR
  const g = gradeMat.uniforms;
  g.tColor.value = src.texture;
  g.exposure.value = post.exposure * autoEx; g.saturation.value = post.saturation; g.contrast.value = post.contrast;
  g.lift.value.fromArray(post.lift); g.gain.value.fromArray(post.gain); g.gamma.value.fromArray(post.gamma);
  g.vignette.value = post.vignette; g.grain.value = post.grain; g.seed.value = (frameIndex % 97) + 1; g.ca.value = post.ca;
  g.overlayOn.value = post.overlay > 0 && overlayTex ? 1 : 0; g.overlayAlpha.value = post.overlay; g.overlayScale.value = post.overlayScale;
  g.tOverlay.value = overlayTex; g.fade.value = post.fade;
  renderer.setRenderTarget(target);
  renderer.render(gradePass.scene, fsCam);
  return { shot, post };
}

function renderAt(t, opts = {}) {
  t = clamp(t, 0, DURATION - 1e-4);
  const f = Math.floor(t * FPS + 1e-4);
  const shot = shotAtFrame(f);
  const n = opts.subframes != null ? opts.subframes : (QUALITY.final ? (shot.mb || 1) : 1);
  if (n <= 1) {
    drawFrame(t, t, null, f);
  } else {
    // accumulate sub-frames over a 180-degree shutter, never crossing the cut
    const shutter = 0.5 / FPS;
    renderer.setRenderTarget(rtAcc); renderer.setClearColor(0x000000, 1); renderer.clear();
    for (let k = 0; k < n; k++) {
      let ts = t + (k / (n - 1) - 0.5) * shutter;
      ts = clamp(ts, shot.f0 / FPS, shot.f1 / FPS - 1e-4);
      drawFrame(t, ts, rtLDR, f);
      accMat.uniforms.tColor.value = rtLDR.texture; accMat.uniforms.mul.value = 1 / n;
      // additive accumulate: autoClear must be off or each pass wipes rtAcc to the stage clear colour
      const ac = renderer.autoClear; renderer.autoClear = false;
      renderer.setRenderTarget(rtAcc); renderer.render(accPass.scene, fsCam);
      renderer.autoClear = ac;
    }
    copyMat.uniforms.tColor.value = rtAcc.texture; copyMat.uniforms.mul.value = 1;
    renderer.setRenderTarget(null); renderer.render(copyPass.scene, fsCam);
  }
  return lastInfo;
}
window.renderAt = renderAt;
window.DURATION = DURATION;

// ---------- geometry / mesh helpers ----------
function add(parent, obj, p, r, s) {
  if (p) obj.position.set(p[0], p[1], p[2]);
  if (r) obj.rotation.set(r[0], r[1], r[2], r[3] || 'XYZ');
  if (s != null) { if (typeof s === 'number') obj.scale.setScalar(s); else obj.scale.set(s[0], s[1], s[2]); }
  if (parent) parent.add(obj);
  return obj;
}
function M(geo, mat, parent, p, r, s, opts) {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = !(opts && opts.noCast); m.receiveShadow = !(opts && opts.noReceive);
  return add(parent, m, p, r, s);
}
function G(parent, p, r, s) { return add(parent, new THREE.Group(), p, r, s); }
const geoCache = new Map();
function cg(key, fn) { if (!geoCache.has(key)) geoCache.set(key, fn()); return geoCache.get(key); }
const SPH = (seg = 32) => cg('sph' + seg, () => new THREE.SphereGeometry(1, seg, Math.round(seg * 0.75)));
const BOX = () => cg('box', () => new THREE.BoxGeometry(1, 1, 1));
const CYL = (seg = 32) => cg('cyl' + seg, () => new THREE.CylinderGeometry(1, 1, 1, seg));
const RBOX = (w, h, d, r, seg = 3) => cg(`rb${w},${h},${d},${r},${seg}`, () => new RoundedBoxGeometry(w, h, d, seg, r));
const CAPS = (r, len, seg = 12) => cg(`cap${r},${len},${seg}`, () => new THREE.CapsuleGeometry(r, len, 6, seg));
function tube(points, radius, seg = 64, radial = 8, closed = false) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => (p.isVector3 ? p : V3(p[0], p[1], p[2]))), closed);
  return new THREE.TubeGeometry(curve, seg, radius, radial, closed);
}
// catenary-ish sag between two points
function sagCurve(a, b, sag, n = 24) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const p = V3().lerpVectors(a, b, t);
    p.y -= sag * 4 * t * (1 - t);
    pts.push(p);
  }
  return pts;
}
