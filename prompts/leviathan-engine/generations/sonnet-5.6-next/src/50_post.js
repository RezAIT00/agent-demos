/* ================= post-processing chain =================
 * scene (HDR, depth) -> physically based depth of field -> god rays -> lens flare/glare -> bloom
 * -> ACES filmic + sRGB (OutputPass) -> [FXAA when not supersampled] -> film (downsample, CA, vignette, grain, title)
 */
const POST = {
  uni: {
    uNear: { value: 0.1 }, uFar: { value: 1e5 }, uFocus: { value: 10 }, uFocal: { value: 0.045 }, uFN: { value: 2.8 }, uSensorH: { value: 0.024 },
    uLight: { value: new THREE.Vector2(0.5, 0.5) }, uGodK: { value: 0 }, uGodTint: { value: new THREE.Vector3(1, 0.7, 0.4) }, uGodThr: { value: 1.2 },
    uFlare: { value: new THREE.Vector3(0.5, 0.5, 0) }, uFlareTint: { value: new THREE.Vector3(1, 0.75, 0.5) }, uGlare: { value: 0 },
    uFade: { value: 1 }, uTitleA: { value: 0 }, uFrame: { value: 0 }, uVig: { value: 0.35 }, uCA: { value: 0.0012 }, uGrain: { value: 0.035 },
    uRain: { value: 0 },
  },
};

const DOF_FS = /* glsl */`
precision highp float;
uniform sampler2D tColor; uniform sampler2D tDepth; uniform float uNear, uFar, uFocus, uFocal, uFN, uSensorH; uniform vec2 uRes; uniform float uMaxCoc; uniform float uFrame;
varying vec2 vUv;
float linZ(float d){ if (d >= 0.99999) return 1.0e6; float z = d*2.0 - 1.0; return 2.0*uNear*uFar/(uFar + uNear - z*(uFar - uNear)); }
float cocPx(float z){ float c = uFocal*uFocal/(uFN*max(uFocus - uFocal, 1e-4))*abs(z - uFocus)/max(z, 1e-4); return min(0.5*c/uSensorH*uRes.y, uMaxCoc); }
float hash(vec2 p){ vec3 p3 = fract(vec3(p.xyx)*.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y)*p3.z); }
void main(){
  vec3 c0 = texture2D(tColor, vUv).rgb; float z0 = linZ(texture2D(tDepth, vUv).r); float r0 = cocPx(z0);
  vec2 px = 1.0/uRes;
  float Rg = r0;
  for (int k = 0; k < 8; k++){
    float a = float(k)*0.7853982; vec2 o = vec2(cos(a), sin(a))*uMaxCoc*0.55*px;
    float zs = linZ(texture2D(tDepth, vUv + o).r); if (zs < z0) Rg = max(Rg, cocPx(zs)*0.85);
  }
  if (Rg < 0.7) { gl_FragColor = vec4(c0, 1.0); return; }
  vec3 acc = vec3(0.0); float ws = 0.0;
  float rot = hash(gl_FragCoord.xy + uFrame)*6.2831853;
  const int N = 64;
  for (int i = 0; i < N; i++){
    float fi = (float(i) + 0.5)/float(N); float rr = sqrt(fi)*Rg; float a = float(i)*2.3999632 + rot;
    vec2 o = vec2(cos(a), sin(a))*rr; vec2 uv = vUv + o*px;
    vec3 c = min(texture2D(tColor, uv).rgb, vec3(60.0)); float zs = linZ(texture2D(tDepth, uv).r); float rs = cocPx(zs);
    float w = zs > z0 ? clamp(r0 - rr + 1.0, 0.0, 1.0) : clamp(rs - rr + 1.0, 0.0, 1.0);
    w *= 1.0/(1.0 + 0.0*rs);
    acc += c*w; ws += w;
  }
  vec3 col = ws > 0.001 ? acc/ws : c0;
  gl_FragColor = vec4(col, 1.0);
}`;

const GOD_FS = /* glsl */`
precision highp float;
uniform sampler2D tDiffuse; uniform vec2 uLight; uniform float uGodK; uniform vec3 uGodTint; uniform float uGodThr; uniform float uFrame;
uniform vec3 uFlare; uniform vec3 uFlareTint; uniform float uGlare; uniform vec2 uRes;
varying vec2 vUv;
float hash(vec2 p){ vec3 p3 = fract(vec3(p.xyx)*.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y)*p3.z); }
float lum(vec3 c){ return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
void main(){
  vec3 base = texture2D(tDiffuse, vUv).rgb;
  vec3 add = vec3(0.0);
  if (uGodK > 0.001) {
    vec2 toL = uLight - vUv; const int N = 56;
    vec2 stp = toL/float(N)*0.95; float j = hash(gl_FragCoord.xy + uFrame*1.7);
    vec2 s = vUv + stp*j; float illum = 1.0; float acc = 0.0; vec3 tint = vec3(0.0);
    for (int i = 0; i < N; i++){
      vec3 c = texture2D(tDiffuse, clamp(s, 0.001, 0.999)).rgb; float m = min(max(lum(c) - uGodThr, 0.0), 12.0);
      acc += m*illum; tint += c*illum*step(0.0001, m); illum *= 0.972; s += stp;
    }
    float d = length(toL);
    add = uGodTint*acc/float(N)*uGodK*0.55*(1.0 - 0.5*smoothstep(0.2, 1.4, d));
  }
  // lens flare off a bright source (screen uv uFlare.xy, strength uFlare.z)
  if (uFlare.z > 0.001) {
    float asp = uRes.x/uRes.y; vec2 p = (vUv - 0.5)*vec2(asp, 1.0); vec2 L = (uFlare.xy - 0.5)*vec2(asp, 1.0);
    float k = uFlare.z; vec3 f = vec3(0.0);
    vec2 dL = p - L;
    f += uFlareTint*exp(-abs(dL.y)*38.0)*exp(-abs(dL.x)*1.9)*0.55;                  // anamorphic streak
    f += vec3(0.35, 0.55, 1.0)*exp(-abs(dL.y)*120.0)*exp(-abs(dL.x)*2.6)*0.45;     // blue core streak
    float ang = atan(dL.y, dL.x); float rr = length(dL);
    f += uFlareTint*pow(max(0.0, 0.5 + 0.5*cos(ang*12.0)), 9.0)*exp(-rr*7.0)*0.22;   // aperture star
    f += uFlareTint*exp(-rr*rr*60.0)*0.9;                                           // core glow
    for (int g = 0; g < 5; g++){
      float t = (g == 0) ? -0.35 : (g == 1) ? 0.28 : (g == 2) ? 0.62 : (g == 3) ? 1.12 : 1.7;
      vec2 gp = L*(1.0 - t); float gr = (g == 0) ? 0.07 : (g == 1) ? 0.045 : (g == 2) ? 0.10 : (g == 3) ? 0.055 : 0.13;
      float dd = length(p - gp);
      vec3 gc = (g % 2 == 0) ? vec3(0.4, 0.8, 1.0) : vec3(1.0, 0.55, 0.3);
      f += gc*(smoothstep(gr, gr*0.85, dd)*0.10 + smoothstep(gr*0.12, 0.0, abs(dd - gr*0.92))*0.35);
    }
    float ringR = length(p + L*0.55); f += vec3(0.9, 0.6, 0.35)*smoothstep(0.012, 0.0, abs(ringR - 0.52))*0.12;
    add += f*k;
  }
  if (uGlare > 0.001) { float r = length((vUv - 0.5)*vec2(uRes.x/uRes.y, 1.0)); add += vec3(1.0, 0.82, 0.55)*uGlare*(1.2 + 7.0*exp(-r*r*3.0)); }
  gl_FragColor = vec4(base + add, 1.0);
}`;

const FILM_FS = /* glsl */`
precision highp float;
uniform sampler2D tDiffuse; uniform sampler2D tTitle; uniform vec2 uInRes; uniform vec2 uOutRes; uniform float uSS;
uniform float uFade, uTitleA, uFrame, uVig, uCA, uGrain, uRain;
varying vec2 vUv;
float hash(vec3 p3){ p3 = fract(p3*.1031); p3 += dot(p3, p3.zyx + 31.32); return fract((p3.x + p3.y)*p3.z); }
vec3 tap(vec2 uv){
  if (uSS < 1.25) return texture2D(tDiffuse, uv).rgb;
  vec2 o = 0.5/uOutRes;
  return 0.25*(texture2D(tDiffuse, uv + vec2(o.x, o.y)).rgb + texture2D(tDiffuse, uv + vec2(-o.x, o.y)).rgb + texture2D(tDiffuse, uv + vec2(o.x, -o.y)).rgb + texture2D(tDiffuse, uv + vec2(-o.x, -o.y)).rgb);
}
void main(){
  vec2 d = vUv - 0.5; float r2 = dot(d*vec2(uOutRes.x/uOutRes.y, 1.0), d*vec2(uOutRes.x/uOutRes.y, 1.0));
  vec2 off = d*uCA*(0.3 + 2.2*r2);
  vec3 col = vec3(tap(vUv + off).r, tap(vUv).g, tap(vUv - off).b);
  // rain on the lens: soft streaks
  if (uRain > 0.001) {
    vec2 g = vUv*vec2(26.0, 9.0); vec2 gi = floor(g); vec2 gf = fract(g);
    float h1 = hash(vec3(gi, 7.0)); float h2 = hash(vec3(gi, 13.0));
    float fall = fract(uFrame*0.021*(0.5 + h1) + h2); vec2 c = vec2(0.5 + (h1 - 0.5)*0.5, 1.0 - fall);
    float dd = length((gf - c)*vec2(1.0, 0.12)); float drop = smoothstep(0.07, 0.0, dd)*step(0.55, h2)*uRain;
    col += vec3(0.5, 0.6, 0.8)*drop*0.05 + col*drop*0.12;
  }
  float vig = 1.0 - uVig*smoothstep(0.30, 1.05, length(d*vec2(uOutRes.x/uOutRes.y, 1.0)));
  col *= vig;
  float l = dot(col, vec3(0.3333));
  float g = hash(vec3(gl_FragCoord.xy, uFrame)) - 0.5;
  col += g*uGrain*(0.45 + 1.2*l*(1.0 - l) + 0.35);
  col *= uFade;
  vec4 tt = texture2D(tTitle, vUv);
  col = mix(col, tt.rgb, tt.a*uTitleA);
  gl_FragColor = vec4(col, 1.0);
}`;

class ScenePass extends Pass {
  constructor(scene, camera, sceneRT, pre) { super(); this.scene = scene; this.camera = camera; this.sceneRT = sceneRT; this.pre = pre; this.needsSwap = false; this.clear = true; }
  render(renderer) {
    if (this.pre) this.pre(renderer);
    renderer.setRenderTarget(this.sceneRT);
    renderer.setClearColor(0x000000, 1); renderer.clear(true, true, true);
    renderer.render(this.scene, this.camera);
  }
}
class QuadPass extends Pass {
  constructor(material, needsSwap = true) { super(); this.material = material; this.fsQuad = new FullScreenQuad(material); this.needsSwap = needsSwap; }
  render(renderer, writeBuffer, readBuffer) {
    if (this.material.uniforms.tDiffuse) this.material.uniforms.tDiffuse.value = readBuffer.texture;
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
    this.fsQuad.render(renderer);
  }
}

function makeTitleTexture(w = 1920, h = 1080) {
  // clean geometric capitals drawn as strokes: no font files, no images
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d');
  g.clearRect(0, 0, w, h);
  const L = {
    L: [[[0, 0], [0, 1], [0.62, 1]]], E: [[[0.62, 0], [0, 0], [0, 1], [0.62, 1]], [[0, 0.5], [0.5, 0.5]]],
    V: [[[0, 0], [0.4, 1], [0.8, 0]]], I: [[[0, 0], [0, 1]]], A: [[[0, 1], [0.4, 0], [0.8, 1]], [[0.14, 0.68], [0.66, 0.68]]],
    T: [[[0, 0], [0.76, 0]], [[0.38, 0], [0.38, 1]]], H: [[[0, 0], [0, 1]], [[0.7, 0], [0.7, 1]], [[0, 0.5], [0.7, 0.5]]],
    N: [[[0, 1], [0, 0], [0.7, 1], [0.7, 0]]], G: [[[0.74, 0.18], [0.5, 0], [0.2, 0], [0, 0.22], [0, 0.78], [0.2, 1], [0.5, 1], [0.74, 0.82], [0.74, 0.55], [0.4, 0.55]]],
  };
  const text = (str, cy, size, track, wt, alpha) => {
    const adv = (c) => c === ' ' ? 0.5 : (c === 'I' ? 0.1 : L[c].reduce((m, st) => Math.max(m, st.reduce((mm, p) => Math.max(mm, p[0]), 0)), 0));
    let total = 0; for (const c of str) total += adv(c) * size + (c === ' ' ? 0 : 0) + track; total -= track;
    let x = (w - total) / 2; g.lineWidth = wt; g.lineCap = 'butt'; g.lineJoin = 'miter'; g.strokeStyle = `rgba(255,236,205,${alpha})`;
    for (const c of str) {
      if (c !== ' ') for (const stroke of L[c]) { g.beginPath(); stroke.forEach((p, i) => { const px = x + p[0] * size, py = cy - size / 2 + p[1] * size; i ? g.lineTo(px, py) : g.moveTo(px, py); }); g.stroke(); }
      x += adv(c) * size + track;
    }
  };
  text('LEVIATHAN ENGINE', h * 0.5, 78, 44, 3.2, 1.0);
  g.fillStyle = 'rgba(255,214,150,0.55)'; g.fillRect(w / 2 - 44, h * 0.5 + 82, 88, 2);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.minFilter = THREE.LinearFilter; tex.generateMipmaps = false;
  return tex;
}

function buildPost(renderer, scene, camera) {
  const iw = Math.round(OUT_W * SS), ih = Math.round(OUT_H * SS);
  const depthTex = new THREE.DepthTexture(iw, ih); depthTex.type = THREE.UnsignedIntType;
  const sceneRT = new THREE.WebGLRenderTarget(iw, ih, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true, depthTexture: depthTex });
  const composer = new EffectComposer(renderer);
  composer.setPixelRatio(SS); composer.setSize(OUT_W, OUT_H);
  const mk = (fs, uniforms) => new THREE.ShaderMaterial({ vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: fs, uniforms, depthTest: false, depthWrite: false });
  const P = POST.uni;
  const dofMat = mk(DOF_FS, { tColor: { value: sceneRT.texture }, tDepth: { value: depthTex }, uNear: P.uNear, uFar: P.uFar, uFocus: P.uFocus, uFocal: P.uFocal, uFN: P.uFN, uSensorH: P.uSensorH, uRes: { value: new THREE.Vector2(iw, ih) }, uMaxCoc: { value: 46 * SS }, uFrame: P.uFrame });
  const godMat = mk(GOD_FS, { tDiffuse: { value: null }, uLight: P.uLight, uGodK: P.uGodK, uGodTint: P.uGodTint, uGodThr: P.uGodThr, uFrame: P.uFrame, uFlare: P.uFlare, uFlareTint: P.uFlareTint, uGlare: P.uGlare, uRes: { value: new THREE.Vector2(iw, ih) } });
  POST.titleTex = makeTitleTexture(1920, 1080);
  const filmMat = mk(FILM_FS, { tDiffuse: { value: null }, tTitle: { value: POST.titleTex }, uInRes: { value: new THREE.Vector2(iw, ih) }, uOutRes: { value: new THREE.Vector2(OUT_W, OUT_H) }, uSS: { value: SS }, uFade: P.uFade, uTitleA: P.uTitleA, uFrame: P.uFrame, uVig: P.uVig, uCA: P.uCA, uGrain: P.uGrain, uRain: P.uRain });
  POST.scenePass = new ScenePass(scene, camera, sceneRT, null);
  composer.addPass(POST.scenePass);
  const dofPass = new QuadPass(dofMat, true); composer.addPass(dofPass);
  const godPass = new QuadPass(godMat, true); composer.addPass(godPass);
  POST.bloom = new UnrealBloomPass(new THREE.Vector2(iw, ih), 0.55, 0.75, 1.0); composer.addPass(POST.bloom);
  composer.addPass(new OutputPass());
  if (SS < 1.25) { const fx = new ShaderPass(FXAAShader); fx.material.uniforms.resolution.value.set(1 / iw, 1 / ih); composer.addPass(fx); POST.fxaa = fx; }
  const filmPass = new QuadPass(filmMat, true); composer.addPass(filmPass);
  POST.composer = composer; POST.sceneRT = sceneRT; POST.dofMat = dofMat; POST.dofPass = dofPass; POST.godPass = godPass;
  return composer;
}
