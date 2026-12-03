// HDR pipeline: sample accumulation (motion blur / depth of field / AA), bloom, anamorphic
// streak, lens flare, filmic tone map, grade, grain and the title.
import * as THREE from 'three';
import { PLUME_GLSL, plumeUniforms } from './fx/plumes.js';

const QUAD_VERT = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

function pass(fragmentShader, uniforms, opts = {}) {
  return new THREE.ShaderMaterial({
    vertexShader: QUAD_VERT,
    fragmentShader,
    uniforms,
    depthTest: false,
    depthWrite: false,
    ...opts,
  });
}

const additive = {
  blending: THREE.CustomBlending,
  blendEquation: THREE.AddEquation,
  blendSrc: THREE.OneFactor,
  blendDst: THREE.OneFactor,
  transparent: true,
};

const RESOLVE = /* glsl */ `
uniform sampler2D tColor, tDepth;
uniform mat4 uInvProj, uCamWorld;
uniform vec3 uCamPos;
uniform float uWeight, uJit;
varying vec2 vUv;
${PLUME_GLSL}
void main(){
  vec3 col = texture(tColor, vUv).rgb;
  if (any(isnan(col)) || any(isinf(col))) col = vec3(0.0);
  col = clamp(col, 0.0, 120.0);
  if (uCount > 0) {
    float d = texture(tDepth, vUv).r;
    vec4 v = uInvProj * vec4(vUv*2.0 - 1.0, min(d, 0.9999999)*2.0 - 1.0, 1.0);
    v.xyz /= v.w;
    float dist = d >= 0.9999999 ? 1e8 : length(v.xyz);
    vec3 rd = normalize(mat3(uCamWorld) * normalize(v.xyz));
    float ign = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))) + uJit);
    col += plumes(uCamPos, rd, dist, ign);
  }
  gl_FragColor = vec4(col * uWeight, 1.0);
}`;

const DOWN = /* glsl */ `
uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uFirst, uThreshold;
varying vec2 vUv;
vec3 s(float x, float y){ return texture(tSrc, vUv + vec2(x,y)*uTexel).rgb; }
float karis(vec3 c){ return 1.0 / (1.0 + dot(c, vec3(0.2126,0.7152,0.0722))); }
void main(){
  vec3 a=s(-2.,2.), b=s(0.,2.), c=s(2.,2.), d=s(-2.,0.), e=s(0.,0.), f=s(2.,0.), g=s(-2.,-2.), h=s(0.,-2.), i=s(2.,-2.);
  vec3 j=s(-1.,1.), k=s(1.,1.), l=s(-1.,-1.), m=s(1.,-1.);
  vec3 col;
  if (uFirst > 0.5) {
    vec3 g0=(a+b+d+e)*0.25, g1=(b+c+e+f)*0.25, g2=(d+e+g+h)*0.25, g3=(e+f+h+i)*0.25, g4=(j+k+l+m)*0.25;
    float w0=karis(g0)*0.125, w1=karis(g1)*0.125, w2=karis(g2)*0.125, w3=karis(g3)*0.125, w4=karis(g4)*0.5;
    col = (g0*w0+g1*w1+g2*w2+g3*w3+g4*w4) / (w0+w1+w2+w3+w4);
    float lum = max(max(col.r, col.g), col.b);
    float soft = clamp(lum - uThreshold + 0.5, 0.0, 1.0);
    float contrib = max(soft*soft*0.5, lum - uThreshold) / max(lum, 1e-4);
    col *= contrib + 0.025;
  } else {
    col = e*0.125 + (a+c+g+i)*0.03125 + (b+d+f+h)*0.0625 + (j+k+l+m)*0.125;
  }
  gl_FragColor = vec4(col, 1.0);
}`;

const UP = /* glsl */ `
uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uWeight;
varying vec2 vUv;
void main(){
  vec3 c = vec3(0.0);
  for (int y=-1; y<=1; y++) for (int x=-1; x<=1; x++)
    c += texture(tSrc, vUv + vec2(x,y)*uTexel).rgb * float((2-abs(x))*(2-abs(y)));
  gl_FragColor = vec4(c / 16.0 * uWeight, 1.0);
}`;

const STREAK = /* glsl */ `
uniform sampler2D tSrc; uniform float uStep, uThreshold; uniform vec2 uTexel;
varying vec2 vUv;
void main(){
  vec3 c = vec3(0.0); float w = 0.0;
  for (int i=-7; i<=7; i++) {
    float k = exp(-float(i*i) / 18.0);
    vec3 s = texture(tSrc, vUv + vec2(float(i)*uStep*uTexel.x, 0.0)).rgb;
    float lum = max(max(s.r,s.g),s.b);
    s *= max(lum - uThreshold, 0.0) / max(lum, 1e-4);
    c += s * k; w += k;
  }
  gl_FragColor = vec4(c / w, 1.0);
}`;

const COMPOSITE = /* glsl */ `
uniform sampler2D tHdr, tBloom, tStreak, tTitle, tDepth;
uniform vec2 uRes, uSunUv;
uniform float uExposure, uBloom, uStreak, uCA, uVignette, uGrain, uFrame, uTitle, uSunVis, uFlare, uFade, uSat;
uniform vec3 uLift, uGainC;
varying vec2 vUv;

float hash(vec3 p){ p = fract(p*vec3(0.1031,0.1030,0.0973)); p += dot(p, p.yxz+33.33); return fract((p.x+p.y)*p.z); }

vec3 flare(vec2 uv){
  if (uSunVis <= 0.001) return vec3(0.0);
  float asp = uRes.x/uRes.y;
  float vis = 0.0;
  for (int i=0;i<24;i++){
    float a = float(i)*2.39996, r = sqrt((float(i)+0.5)/24.0)*0.008;
    vec2 p = uSunUv + vec2(cos(a)/asp, sin(a))*r;
    if (p.x<0.0||p.x>1.0||p.y<0.0||p.y>1.0) vis += 1.0;
    else vis += step(0.9999999, texture(tDepth, p).r);
  }
  vis = vis/24.0 * uSunVis;
  if (vis <= 0.001) return vec3(0.0);
  vec2 d = (uv - uSunUv) * vec2(asp, 1.0);
  float r = length(d), a = atan(d.y, d.x);
  vec3 c = vec3(1.0,0.62,0.32) * (exp(-r*11.0)*0.42 + exp(-r*2.6)*0.07);
  float rays = pow(abs(cos(a*3.0+0.42)), 180.0)*exp(-r*10.0) + 0.55*pow(abs(cos(a*4.0-0.9)), 260.0)*exp(-r*15.0);
  c += vec3(1.0,0.82,0.6) * rays * 0.26;
  c += vec3(0.35,0.55,1.0) * exp(-abs(d.y)*230.0) * exp(-abs(d.x)*3.0) * 0.55;
  vec2 axis = vec2(0.5) - uSunUv;
  for (int i=0;i<6;i++){
    float fi = float(i);
    float k = fi < 0.5 ? 0.45 : fi < 1.5 ? 0.8 : fi < 2.5 ? 1.25 : fi < 3.5 ? 1.6 : fi < 4.5 ? 1.95 : -0.35;
    float R = fi < 0.5 ? 0.030 : fi < 1.5 ? 0.016 : fi < 2.5 ? 0.062 : fi < 3.5 ? 0.024 : fi < 4.5 ? 0.11 : 0.045;
    vec2 q = (uv - (vec2(0.5) + axis*k)) * vec2(asp,1.0);
    float ca = 0.5236 + fi*0.1;
    q = mat2(cos(ca), -sin(ca), sin(ca), cos(ca)) * q;
    vec2 h = abs(q);
    float hex = max(h.x*0.866 + h.y*0.5, h.y);
    float body = smoothstep(R, R*0.82, hex) * (0.35 + 0.65*smoothstep(R*0.2, R*0.9, hex));
    vec3 tint = fi < 0.5 ? vec3(0.3,0.8,0.7) : fi < 1.5 ? vec3(1.0,0.6,0.3) : fi < 2.5 ? vec3(0.3,0.45,1.0) : fi < 3.5 ? vec3(0.9,0.35,0.5) : fi < 4.5 ? vec3(0.35,0.7,0.5) : vec3(0.7,0.5,1.0);
    c += tint * body * 0.022;
  }
  return c * vis * uFlare;
}

vec3 rrt(vec3 v){ vec3 a = v*(v+0.0245786)-0.000090537; vec3 b = v*(0.983729*v+0.4329510)+0.238081; return a/b; }
vec3 aces(vec3 c){
  const mat3 inM = mat3(0.59719,0.07600,0.02840, 0.35458,0.90834,0.13383, 0.04823,0.01566,0.83777);
  const mat3 outM = mat3(1.60475,-0.10208,-0.00327, -0.53108,1.10813,-0.07276, -0.07367,-0.00605,1.07602);
  return clamp(outM * rrt(inM * (c/0.6)), 0.0, 1.0);
}
vec3 toSRGB(vec3 c){ return mix(c*12.92, 1.055*pow(c, vec3(1.0/2.4)) - 0.055, step(0.0031308, c)); }

void main(){
  vec2 off = vUv - 0.5;
  float r2 = dot(off, off);
  vec2 ca = off * r2 * uCA;
  vec3 c;
  c.r = texture(tHdr, vUv - ca).r;
  c.g = texture(tHdr, vUv).g;
  c.b = texture(tHdr, vUv + ca).b;
  c += texture(tBloom, vUv).rgb * uBloom;
  c += texture(tStreak, vUv).rgb * vec3(0.45,0.65,1.0) * uStreak;
  c += flare(vUv);
  c *= uExposure;
  c *= 1.0 - uVignette * smoothstep(0.08, 0.62, dot(off*vec2(1.0,0.92), off*vec2(1.0,0.92))*1.35);
  c = aces(c);
  float l = dot(c, vec3(0.2126,0.7152,0.0722));
  c = mix(vec3(l), c, uSat);
  c *= mix(uLift, vec3(1.0), smoothstep(0.0, 0.35, l));
  c *= mix(vec3(1.0), uGainC, smoothstep(0.25, 0.9, l));
  vec3 s = toSRGB(clamp(c, 0.0, 1.0));
  s = mix(s, s*s*(3.0-2.0*s), 0.16);
  s *= uFade;
  if (uTitle > 0.001) {
    vec4 t = texture(tTitle, vUv);
    float glow = textureLod(tTitle, vUv, 5.0).a;
    s *= 1.0 - clamp(glow*1.6, 0.0, 0.42) * uTitle;                // soft backing for legibility
    s = s * (1.0 - t.a*uTitle) + t.rgb * uTitle;
    s += vec3(1.0,0.72,0.45) * textureLod(tTitle, vUv, 3.5).a * 0.16 * uTitle;
  }
  float n = hash(vec3(gl_FragCoord.xy, uFrame));
  float n2 = hash(vec3(gl_FragCoord.yx + 17.0, uFrame + 3.0));
  float lum = dot(s, vec3(0.333));
  s += (n + n2 - 1.0) * uGrain * (0.35 + 0.65*(1.0 - abs(lum*2.0-0.7)));
  s += (n - 0.5) / 255.0;
  gl_FragColor = vec4(s, 1.0);
}`;

export function createPost(renderer, width, height, noise3D) {
  const hdr = (w, h, extra = {}) =>
    new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false, ...extra });

  const sceneRT = hdr(width, height, { depthBuffer: true, depthTexture: new THREE.DepthTexture(width, height, THREE.FloatType) });
  const accumRT = hdr(width, height);

  const mips = [];
  let w = width, h = height;
  for (let i = 0; i < 7; i++) {
    w = Math.max(2, Math.floor(w / 2));
    h = Math.max(2, Math.floor(h / 2));
    mips.push(hdr(w, h));
  }
  const sw = Math.max(2, Math.floor(width / 4)), sh = Math.max(2, Math.floor(height / 4));
  const streakA = hdr(sw, sh), streakB = hdr(sw, sh);

  const quadGeo = new THREE.BufferGeometry();
  quadGeo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  quadGeo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
  const quad = new THREE.Mesh(quadGeo);
  quad.frustumCulled = false;
  const quadScene = new THREE.Scene();
  quadScene.add(quad);
  const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const draw = (mat, target) => {
    quad.material = mat;
    renderer.setRenderTarget(target);
    renderer.render(quadScene, quadCam);
  };

  const resolve = pass(
    RESOLVE,
    {
      tColor: { value: sceneRT.texture },
      tDepth: { value: sceneRT.depthTexture },
      uInvProj: { value: new THREE.Matrix4() },
      uCamWorld: { value: new THREE.Matrix4() },
      uCamPos: { value: new THREE.Vector3() },
      uWeight: { value: 1 },
      uJit: { value: 0 },
      ...plumeUniforms(noise3D),
    },
    additive
  );
  const down = pass(DOWN, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uFirst: { value: 0 }, uThreshold: { value: 1 } });
  const up = pass(UP, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uWeight: { value: 1 } }, additive);
  const streak = pass(STREAK, { tSrc: { value: null }, uStep: { value: 1 }, uThreshold: { value: 0 }, uTexel: { value: new THREE.Vector2() } });
  const composite = pass(COMPOSITE, {
    tHdr: { value: accumRT.texture },
    tBloom: { value: mips[0].texture },
    tStreak: { value: streakA.texture },
    tTitle: { value: null },
    tDepth: { value: sceneRT.depthTexture },
    uRes: { value: new THREE.Vector2(width, height) },
    uSunUv: { value: new THREE.Vector2() },
    uExposure: { value: 1 },
    uBloom: { value: 0.1 },
    uStreak: { value: 0.1 },
    uCA: { value: 0.006 },
    uVignette: { value: 0.35 },
    uGrain: { value: 0.022 },
    uFrame: { value: 0 },
    uTitle: { value: 0 },
    uSunVis: { value: 0 },
    uFlare: { value: 1 },
    uFade: { value: 1 },
    uSat: { value: 1.04 },
    uLift: { value: new THREE.Color(0.9, 1.0, 1.14) },
    uGainC: { value: new THREE.Color(1.03, 1.0, 0.95) },
  });

  return {
    sceneRT,
    accumRT,
    resolveUniforms: resolve.uniforms,
    compositeUniforms: composite.uniforms,

    clearAccum() {
      renderer.setRenderTarget(accumRT);
      renderer.setClearColor(0x000000, 0);
      renderer.clear(true, false, false);
    },

    // Add the freshly rendered sceneRT (plus volumetrics) into the accumulation buffer.
    addSample(camera, weight, jitter) {
      const u = resolve.uniforms;
      u.uInvProj.value.copy(camera.projectionMatrixInverse);
      u.uCamWorld.value.copy(camera.matrixWorld);
      u.uCamPos.value.setFromMatrixPosition(camera.matrixWorld);
      u.uWeight.value = weight;
      u.uJit.value = jitter;
      draw(resolve, accumRT);
    },

    finish({ threshold = 1.0, streakThreshold = 2.5 } = {}) {
      let src = accumRT;
      for (let i = 0; i < mips.length; i++) {
        down.uniforms.tSrc.value = src.texture;
        down.uniforms.uTexel.value.set(1 / src.width, 1 / src.height);
        down.uniforms.uFirst.value = i === 0 ? 1 : 0;
        down.uniforms.uThreshold.value = threshold;
        draw(down, mips[i]);
        src = mips[i];
      }
      // streak from the half-res bright pass, before the pyramid is summed
      const chain = [
        [mips[0], streakA, 1.0, streakThreshold],
        [streakA, streakB, 5.0, 0],
        [streakB, streakA, 17.0, 0],
      ];
      for (const [s, d, step, thr] of chain) {
        streak.uniforms.tSrc.value = s.texture;
        streak.uniforms.uTexel.value.set(1 / d.width, 1 / d.height);
        streak.uniforms.uStep.value = step;
        streak.uniforms.uThreshold.value = thr;
        draw(streak, d);
      }
      const autoClear = renderer.autoClear;
      renderer.autoClear = false;
      for (let i = mips.length - 2; i >= 0; i--) {
        up.uniforms.tSrc.value = mips[i + 1].texture;
        up.uniforms.uTexel.value.set(1 / mips[i + 1].width, 1 / mips[i + 1].height);
        up.uniforms.uWeight.value = 0.82;
        draw(up, mips[i]);
      }
      renderer.autoClear = autoClear;
      draw(composite, null);
    },
  };
}
