// HDR pipeline: MSAA + supersampled scene -> volumetric haze -> resolve -> depth of field -> bloom -> ACES.
import * as THREE from 'three';

const VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const NL = 7;

const VOLUMETRIC = `
#include <packing>
varying vec2 vUv;
uniform sampler2D tDepth; uniform mat4 uInvViewProj; uniform vec3 uCam; uniform float uTime, uNear, uFar;
uniform vec3 uPos[${NL}], uDir[${NL}], uCol[${NL}]; uniform vec2 uCone[${NL}];
uniform sampler2D uShadow0, uShadow1, uShadow2; uniform mat4 uShadowM0, uShadowM1, uShadowM2; uniform ivec3 uShadowLight;
float hash(vec3 p){ p = fract(p*0.3183099 + vec3(0.1,0.2,0.3)); p *= 17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float noise(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.0-2.0*f);
  return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x), mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x), f.y),
             mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x), mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x), f.y), f.z); }
float shadowAt(sampler2D map, mat4 m, vec3 p){ vec4 c = m*vec4(p,1.0); vec3 q = c.xyz/c.w; if(q.x<0.0||q.x>1.0||q.y<0.0||q.y>1.0||q.z>1.0) return 1.0; return step(q.z - 0.0006, unpackRGBAToDepth(texture2D(map, q.xy))); }
void main(){
  float d = texture2D(tDepth, vUv).x;
  vec4 w = uInvViewProj*vec4(vUv*2.0-1.0, d*2.0-1.0, 1.0); vec3 P = w.xyz/w.w;
  vec3 ro = uCam; vec3 rd = P - ro; float tMax = min(length(rd), 16.0); rd = normalize(rd);
  float jit = fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  vec3 sum = vec3(0.0);
  for (int i = 0; i < ${NL}; i++) {
    if (dot(uCol[i], uCol[i]) < 1e-5) continue;
    vec3 L = uPos[i], D = uDir[i]; float cosO = uCone[i].x, cosI = uCone[i].y;
    vec3 co = ro - L; float c2 = cosO*cosO;
    float rdD = dot(rd, D), coD = dot(co, D);
    float a = rdD*rdD - c2, b = 2.0*(rdD*coD - dot(rd,co)*c2), c = coD*coD - dot(co,co)*c2;
    float disc = b*b - 4.0*a*c; if (disc <= 0.0 || abs(a) < 1e-6) continue;
    float sq = sqrt(disc); float t0 = (-b - sq)/(2.0*a), t1 = (-b + sq)/(2.0*a);
    if (t0 > t1) { float tmp = t0; t0 = t1; t1 = tmp; }
    bool in0 = dot(co + rd*t0, D) > 0.0, in1 = dot(co + rd*t1, D) > 0.0;
    float s0, s1;
    if (a < 0.0) { if (!in0 && !in1) continue; s0 = t0; s1 = t1; }
    else { if (in1) { s0 = t1; s1 = 1e3; } else if (in0) { s0 = -1e3; s1 = t0; } else continue; }
    s0 = max(s0, 0.0); s1 = min(s1, tMax); if (s1 <= s0) continue;
    const int N = 26; float dt = (s1 - s0)/float(N); vec3 acc = vec3(0.0);
    for (int k = 0; k < N; k++) {
      float t = s0 + (float(k) + jit)*dt; vec3 p = ro + rd*t;
      vec3 lp = p - L; float r2 = dot(lp,lp); vec3 ld = lp*inversesqrt(r2);
      float cone = smoothstep(cosO, cosI, dot(ld, D)); if (cone <= 0.0) continue;
      vec3 q = p*vec3(1.35, 1.7, 1.35) + vec3(uTime*0.075, -uTime*0.045, uTime*0.03);
      float dens = 0.30 + 1.05*noise(q) * (0.55 + 0.9*noise(q*2.7 + 11.0));
      dens *= 0.75 + 0.5*exp(-max(p.y,0.0)*1.1);
      float sh = 1.0;
      if (i == uShadowLight.x) sh = shadowAt(uShadow0, uShadowM0, p);
      else if (i == uShadowLight.y) sh = shadowAt(uShadow1, uShadowM1, p);
      else if (i == uShadowLight.z) sh = shadowAt(uShadow2, uShadowM2, p);
      float g = 0.38; float mu = dot(ld, -rd); float phase = (1.0-g*g)/pow(1.0 + g*g - 2.0*g*mu, 1.5);
      acc += vec3(cone*cone*dens*sh*phase/(r2 + 1.5)) * step(0.0, p.y);
    }
    sum += acc*dt*uCol[i];
  }
  gl_FragColor = vec4(sum, 1.0);
}`;

const RESOLVE = `
varying vec2 vUv; uniform sampler2D tScene, tVol; uniform vec2 uPx, uVolPx;
vec4 karis(vec2 uv){ vec3 c = min(texture2D(tScene, uv).rgb, vec3(60.0)); float w = 1.0/(1.0 + 0.25*max(c.r, max(c.g, c.b))); return vec4(c*w, w); }
void main(){
  vec4 s = karis(vUv + uPx*vec2(-0.25,-0.25)) + karis(vUv + uPx*vec2(0.25,-0.25)) + karis(vUv + uPx*vec2(-0.25,0.25)) + karis(vUv + uPx*vec2(0.25,0.25));
  vec3 vol = texture2D(tVol, vUv).rgb*0.28;
  vol += (texture2D(tVol, vUv + uVolPx*vec2(1.3,0.5)).rgb + texture2D(tVol, vUv - uVolPx*vec2(1.3,0.5)).rgb + texture2D(tVol, vUv + uVolPx*vec2(-0.5,1.3)).rgb + texture2D(tVol, vUv - uVolPx*vec2(-0.5,1.3)).rgb)*0.18;
  gl_FragColor = vec4(s.rgb/s.a + vol, 1.0);
}`;

const COC = `
uniform sampler2D tDepth; uniform float uNear, uFar, uFocus, uAperture, uMax;
float linearDepth(vec2 uv){ float d = texture2D(tDepth, uv).x; return (uNear*uFar)/(uFar - d*(uFar-uNear)); }
float cocAt(float z){ return clamp(uAperture*(1.0 - uFocus/z), -uMax, uMax); }`;

const PREFILTER = `
varying vec2 vUv; uniform sampler2D tColor; uniform vec2 uPx; ${COC}
void main(){
  vec3 c = vec3(0.0); float zMin = 1e5;
  for (int i = 0; i < 4; i++) { vec2 o = uPx*vec2(float(i & 1) - 0.5, float(i / 2) - 0.5); c += texture2D(tColor, vUv + o).rgb; zMin = min(zMin, linearDepth(vUv + o)); }
  gl_FragColor = vec4(c*0.25, cocAt(zMin));
}`;

const BOKEH = `
varying vec2 vUv; uniform sampler2D tHalf; uniform vec2 uPx; uniform float uMax;
void main(){
  vec4 c0 = texture2D(tHalf, vUv); float cr = abs(c0.a)*0.5;
  float jit = fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  vec3 sum = c0.rgb; float wsum = 1.0; float nearCover = 0.0;
  const int N = 80;
  for (int i = 1; i < N; i++) {
    float f = sqrt(float(i)/float(N)); float ang = float(i)*2.39996323 + jit*6.2831;
    float rad = f*uMax;
    vec4 s = texture2D(tHalf, vUv + vec2(cos(ang), sin(ang))*rad*uPx);
    float sr = abs(s.a)*0.5;
    if (s.a > c0.a) sr = min(sr, cr*1.6 + 0.5);
    float w = smoothstep(rad - 1.6, rad + 1.6, sr);
    // normalise towards the local average so small radii stay sharp
    sum += mix(sum/wsum, s.rgb, w); wsum += 1.0;
    if (s.a < -1.0) nearCover += w;
  }
  gl_FragColor = vec4(sum/wsum, clamp(nearCover/float(N)*5.0, 0.0, 1.0));
}`;

const DOFMIX = `
varying vec2 vUv; uniform sampler2D tSharp, tBlur; uniform vec2 uPx; ${COC}
void main(){
  vec4 b = texture2D(tBlur, vUv)*0.4 + (texture2D(tBlur, vUv + uPx*vec2(0.9,0.4)) + texture2D(tBlur, vUv - uPx*vec2(0.9,0.4)) + texture2D(tBlur, vUv + uPx*vec2(-0.4,0.9)) + texture2D(tBlur, vUv - uPx*vec2(-0.4,0.9)))*0.15;
  float coc = abs(cocAt(linearDepth(vUv)));
  float k = max(smoothstep(0.9, 3.0, coc), b.a);
  gl_FragColor = vec4(mix(texture2D(tSharp, vUv).rgb, b.rgb, k), 1.0);
}`;

const DOWN = `
varying vec2 vUv; uniform sampler2D tSrc; uniform vec2 uPx; uniform float uFirst;
vec3 tap(vec2 o){ vec3 c = texture2D(tSrc, vUv + o*uPx).rgb; if (uFirst > 0.5) { c = min(c, vec3(40.0)); float l = max(c.r, max(c.g,c.b)); c *= smoothstep(0.55, 1.6, l)*0.85 + 0.15; c /= 1.0 + 0.06*l; } return c; }
void main(){
  vec3 s = tap(vec2(0.0))*0.125;
  s += (tap(vec2(-1,-1)) + tap(vec2(1,-1)) + tap(vec2(-1,1)) + tap(vec2(1,1)))*0.125;
  s += (tap(vec2(-2,-2)) + tap(vec2(2,-2)) + tap(vec2(-2,2)) + tap(vec2(2,2)))*0.03125;
  s += (tap(vec2(-2,0)) + tap(vec2(2,0)) + tap(vec2(0,-2)) + tap(vec2(0,2)))*0.0625;
  gl_FragColor = vec4(s, 1.0);
}`;
const UPS = `
varying vec2 vUv; uniform sampler2D tSrc, tAdd; uniform vec2 uPx;
void main(){
  vec3 s = texture2D(tSrc, vUv).rgb*4.0;
  s += (texture2D(tSrc, vUv+uPx*vec2(1,0)).rgb + texture2D(tSrc, vUv-uPx*vec2(1,0)).rgb + texture2D(tSrc, vUv+uPx*vec2(0,1)).rgb + texture2D(tSrc, vUv-uPx*vec2(0,1)).rgb)*2.0;
  s += texture2D(tSrc, vUv+uPx).rgb + texture2D(tSrc, vUv-uPx).rgb + texture2D(tSrc, vUv+uPx*vec2(1,-1)).rgb + texture2D(tSrc, vUv+uPx*vec2(-1,1)).rgb;
  gl_FragColor = vec4(s/16.0*0.82 + texture2D(tAdd, vUv).rgb, 1.0);
}`;

const FINAL = `
varying vec2 vUv; uniform sampler2D tColor, tBloom, tStreak; uniform float uExposure, uFlare, uFrame, uFade; uniform vec2 uRes, uStreakPx;
vec3 RRTAndODTFit(vec3 v){ vec3 a = v*(v + 0.0245786) - 0.000090537; vec3 b = v*(0.983729*v + 0.4329510) + 0.238081; return a/b; }
vec3 aces(vec3 c){
  const mat3 inM = mat3(0.59719,0.07600,0.02840, 0.35458,0.90834,0.13383, 0.04823,0.01566,0.83777);
  const mat3 outM = mat3(1.60475,-0.10208,-0.00327, -0.53108,1.10813,-0.07276, -0.07367,-0.00605,1.07602);
  c *= 1.0/0.6; return clamp(outM*RRTAndODTFit(inM*c), 0.0, 1.0);
}
float hash(vec2 p){ vec3 p3 = fract(vec3(p.xyx)*0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x+p3.y)*p3.z); }
void main(){
  vec2 q = vUv - 0.5;
  float r2 = dot(q, q);
  vec2 ca = q*r2*0.0028;
  vec3 col = vec3(texture2D(tColor, vUv - ca).r, texture2D(tColor, vUv).g, texture2D(tColor, vUv + ca).b);
  vec3 bloom = texture2D(tBloom, vUv).rgb;
  col = col + bloom*(0.040 + 0.034*uFlare);
  if (uFlare > 0.002) {
    vec3 st = vec3(0.0);
    for (int i = -24; i <= 24; i++) { float f = float(i)/24.0; st += max(texture2D(tStreak, vUv + vec2(f*0.42, 0.0)).rgb - 0.9, 0.0)*exp(-abs(f)*3.4); }
    col += st*vec3(0.66, 0.76, 1.0)*uFlare*0.042;
  }
  col *= uExposure;
  col = aces(col);
  col *= mix(1.0, smoothstep(1.05, 0.18, length(q*vec2(1.12, 1.0))), 0.42);
  col = mix(col*12.92, 1.055*pow(col, vec3(1.0/2.4)) - 0.055, step(0.0031308, col));
  float l = dot(col, vec3(0.299,0.587,0.114));
  col += (vec3(-0.006,0.000,0.012))*(1.0 - smoothstep(0.0, 0.45, l)) + vec3(0.008,0.002,-0.006)*smoothstep(0.45, 1.0, l);
  float n = hash(gl_FragCoord.xy + vec2(mod(uFrame, 61.0)*13.7, mod(uFrame, 53.0)*7.3)) - 0.5;
  col += n*(0.016 - 0.008*l);
  gl_FragColor = vec4(col*uFade, 1.0);
}`;

export class Post {
  constructor(renderer, width, height, ss) {
    this.r = renderer;
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    this.scene = new THREE.Scene(); this.scene.add(this.quad);
    const mat = (frag, uniforms) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false });
    const U = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, { value: v }]));
    const vec3s = () => Array.from({ length: NL }, () => new THREE.Vector3());
    const coc = () => ({ tDepth: null, uNear: 0.04, uFar: 60, uFocus: 3, uAperture: 0, uMax: 22 });
    this.m = {
      vol: mat(VOLUMETRIC, U({ tDepth: null, uInvViewProj: new THREE.Matrix4(), uCam: new THREE.Vector3(), uTime: 0, uNear: 0.04, uFar: 60, uPos: vec3s(), uDir: vec3s(), uCol: vec3s(), uCone: Array.from({ length: NL }, () => new THREE.Vector2()), uShadow0: null, uShadow1: null, uShadow2: null, uShadowM0: new THREE.Matrix4(), uShadowM1: new THREE.Matrix4(), uShadowM2: new THREE.Matrix4(), uShadowLight: new THREE.Vector3() })),
      resolve: mat(RESOLVE, U({ tScene: null, tVol: null, uPx: new THREE.Vector2(), uVolPx: new THREE.Vector2() })),
      pre: mat(PREFILTER, U({ tColor: null, uPx: new THREE.Vector2(), ...coc() })),
      bokeh: mat(BOKEH, U({ tHalf: null, uPx: new THREE.Vector2(), uMax: 12 })),
      dofmix: mat(DOFMIX, U({ tSharp: null, tBlur: null, uPx: new THREE.Vector2(), ...coc() })),
      down: mat(DOWN, U({ tSrc: null, uPx: new THREE.Vector2(), uFirst: 0 })),
      up: mat(UPS, U({ tSrc: null, tAdd: null, uPx: new THREE.Vector2() })),
      final: mat(FINAL, U({ tColor: null, tBloom: null, tStreak: null, uExposure: 1, uFlare: 0, uFrame: 0, uFade: 1, uRes: new THREE.Vector2(), uStreakPx: new THREE.Vector2() })),
    };
    this.m.vol.uniforms.uShadowLight.value = new Int32Array([-1, -1, -1]);
    this.setSize(width, height, ss);
  }
  setSize(w, h, ss) {
    this.w = w; this.h = h; this.ss = ss;
    this.dispose();
    const rt = (W, H, extra = {}) => new THREE.WebGLRenderTarget(Math.max(1, W | 0), Math.max(1, H | 0), { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, ...extra });
    const W = Math.round(w * ss), H = Math.round(h * ss);
    const depth = new THREE.DepthTexture(W, H, THREE.UnsignedIntType);
    this.sceneRT = rt(W, H, { samples: 4, depthBuffer: true, depthTexture: depth });
    this.volRT = rt(w / 2, h / 2);
    this.hdrRT = rt(w, h);
    this.halfRT = rt(w / 2, h / 2);
    this.blurRT = rt(w / 2, h / 2);
    this.compRT = rt(w, h);
    this.downs = []; this.ups = [];
    for (let i = 1; i <= 6; i++) { this.downs.push(rt(w / (1 << i), h / (1 << i))); this.ups.push(rt(w / (1 << i), h / (1 << i))); }
  }
  dispose() {
    for (const t of [this.sceneRT, this.volRT, this.hdrRT, this.halfRT, this.blurRT, this.compRT, ...(this.downs || []), ...(this.ups || [])]) if (t) t.dispose();
  }
  pass(material, target) {
    this.quad.material = material;
    this.r.setRenderTarget(target);
    this.r.render(this.scene, this.cam);
  }
  render(scene, camera, rig, p) {
    const r = this.r, m = this.m, w = this.w, h = this.h;
    r.setRenderTarget(this.sceneRT);
    r.render(scene, camera);
    const depth = this.sceneRT.depthTexture;
    // volumetric light in the haze
    const v = m.vol.uniforms;
    v.tDepth.value = depth;
    v.uInvViewProj.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse);
    v.uCam.value.copy(camera.position);
    v.uTime.value = p.time;
    const dir = new THREE.Vector3();
    const shadowIdx = [-1, -1, -1];
    let ns = 0;
    rig.forEach((e, i) => {
      const l = e.light;
      v.uPos.value[i].copy(l.position);
      v.uDir.value[i].copy(dir.copy(l.target.position).sub(l.position).normalize());
      const k = (l.intensity / 190) * e.vol * 1.75;
      v.uCol.value[i].set(l.color.r * k, l.color.g * k, l.color.b * k);
      v.uCone.value[i].set(Math.cos(l.angle * 1.02), Math.cos(l.angle * (1 - l.penumbra * 0.75)));
      if (e.volShadow && ns < 3 && l.shadow.map) {
        shadowIdx[ns] = i;
        v['uShadow' + ns].value = l.shadow.map.texture;
        v['uShadowM' + ns].value.copy(l.shadow.matrix);
        ns++;
      }
    });
    v.uShadowLight.value.set(shadowIdx);
    this.pass(m.vol, this.volRT);
    const rs = m.resolve.uniforms;
    rs.tScene.value = this.sceneRT.texture; rs.tVol.value = this.volRT.texture;
    rs.uPx.value.set(1 / w, 1 / h); rs.uVolPx.value.set(2 / w, 2 / h);
    this.pass(m.resolve, this.hdrRT);
    if (p.fx) {
      const u = p.fx.material.uniforms;
      u.tDepth.value = depth; u.uRes.value.set(w, h); u.uNear.value = camera.near; u.uFar.value = camera.far;
      p.fx.depth.tFxDepth.value = depth; p.fx.depth.uFxRes.value.set(w, h);
      const auto = r.autoClear;
      r.autoClear = false;
      r.setRenderTarget(this.hdrRT);
      r.render(p.fx.scene, camera);
      r.autoClear = auto;
    }
    // depth of field
    const k = h / 1080;
    const maxC = 24 * k;
    let color = this.hdrRT;
    if (p.aperture > 0.01) {
      const setCoc = (u) => { u.tDepth.value = depth; u.uNear.value = camera.near; u.uFar.value = camera.far; u.uFocus.value = p.focus; u.uAperture.value = p.aperture * 17 * k; u.uMax.value = maxC; };
      setCoc(m.pre.uniforms); m.pre.uniforms.tColor.value = this.hdrRT.texture; m.pre.uniforms.uPx.value.set(1 / w, 1 / h);
      this.pass(m.pre, this.halfRT);
      m.bokeh.uniforms.tHalf.value = this.halfRT.texture;
      m.bokeh.uniforms.uPx.value.set(2 / w, 2 / h);
      m.bokeh.uniforms.uMax.value = maxC / 2;
      this.pass(m.bokeh, this.blurRT);
      setCoc(m.dofmix.uniforms); m.dofmix.uniforms.tSharp.value = this.hdrRT.texture; m.dofmix.uniforms.tBlur.value = this.blurRT.texture; m.dofmix.uniforms.uPx.value.set(2 / w, 2 / h);
      this.pass(m.dofmix, this.compRT);
      color = this.compRT;
    }
    // bloom
    let src = color;
    for (let i = 0; i < 6; i++) {
      m.down.uniforms.tSrc.value = src.texture;
      m.down.uniforms.uPx.value.set(1 / src.width, 1 / src.height);
      m.down.uniforms.uFirst.value = i === 0 ? 1 : 0;
      this.pass(m.down, this.downs[i]);
      src = this.downs[i];
    }
    let acc = this.downs[5];
    for (let i = 4; i >= 0; i--) {
      m.up.uniforms.tSrc.value = acc.texture;
      m.up.uniforms.tAdd.value = this.downs[i].texture;
      m.up.uniforms.uPx.value.set(1 / acc.width, 1 / acc.height);
      this.pass(m.up, this.ups[i]);
      acc = this.ups[i];
    }
    const f = m.final.uniforms;
    f.tColor.value = color.texture; f.tBloom.value = acc.texture; f.tStreak.value = this.downs[3].texture;
    f.uExposure.value = p.exposure; f.uFlare.value = p.flare; f.uFrame.value = p.frame; f.uFade.value = p.fade ?? 1;
    f.uRes.value.set(w, h);
    this.pass(m.final, null);
  }
}
