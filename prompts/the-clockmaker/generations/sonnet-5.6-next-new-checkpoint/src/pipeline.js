// Sub-sample accumulation renderer: every sample jitters the pixel, the lens, the shutter and the
// key light, so antialiasing, depth of field, motion blur and soft shadows are all physical.
import * as THREE from 'three';
import { G, COMMON, NDOM } from './shaders.js';

const FSQ_VERT = /* glsl */ `
out vec2 vUv;
void main(){ vUv = position.xy*0.5+0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

function fsMat(frag, uniforms, extra = {}) {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader: FSQ_VERT, fragmentShader: 'precision highp float;\nprecision highp sampler2D;\n' + frag,
    uniforms, depthTest: false, depthWrite: false, ...extra,
  });
}

// screen space ambient occlusion with one bounce of colour, added into the accumulator
const COMPOSE = /* glsl */ `
in vec2 vUv;
uniform sampler2D tColor, tAmbient, tND;
uniform vec4 uProj;   // P00, P11, P02, P12
uniform vec4 uJit;
uniform float uWeight, uAORadius, uAOStrength;
uniform vec2 uRes;
layout(location = 0) out highp vec4 o;
float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx)*0.1031); p3 += dot(p3, p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
vec3 viewPos(vec2 uv, float z){
  vec2 ndc = uv*2.0-1.0;
  return vec3((ndc.x + uProj.z)*z/uProj.x, (ndc.y + uProj.w)*z/uProj.y, -z);
}
void main(){
  vec4 col = texture(tColor, vUv);
  vec4 amb = texture(tAmbient, vUv);
  vec4 nd = texture(tND, vUv);
  float occ = 0.0; vec3 bounce = vec3(0.0); float wsum = 0.0;
  if (nd.a > 0.0 && nd.a < 1e5 && uAOStrength > 0.0) {
    vec3 P = viewPos(vUv, nd.a);
    vec3 N = normalize(nd.xyz);
    float rad = uAORadius;
    float radUV = rad*uProj.y/nd.a*0.5;            // in uv.y units
    radUV = clamp(radUV, 3.0/uRes.y, 0.16);
    float rot = hash12(gl_FragCoord.xy)*6.2831 + uJit.z*6.2831*7.0;
    float jr = fract(hash12(gl_FragCoord.yx*1.3) + uJit.w);
    for (int i = 0; i < 10; i++) {
      float fi = (float(i)+jr)/10.0;
      float a = rot + float(i)*2.39996;
      float r = fi*fi*0.85 + 0.15*fi;
      vec2 uv = vUv + vec2(cos(a)*uRes.y/uRes.x, sin(a))*r*radUV;
      if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) continue;
      vec4 s = textureLod(tND, uv, 0.0);
      if (s.a <= 0.0) continue;
      vec3 Q = viewPos(uv, s.a);
      vec3 d = Q - P;
      float l = length(d);
      float cosv = dot(d/max(l,1e-5), N);
      float fall = clamp(1.0 - l/(rad*2.2), 0.0, 1.0);
      float k = max(cosv - 0.08, 0.0)*fall;
      occ += k;
      bounce += textureLod(tColor, uv, 0.0).rgb*k;
      wsum += 1.0;
    }
    occ = clamp(occ/10.0*3.1, 0.0, 1.0);
    bounce /= 10.0;
  }
  float ao = 1.0 - occ*uAOStrength;
  vec3 c = col.rgb*(1.0 - occ*uAOStrength*0.22) + amb.rgb*ao + min(bounce, vec3(3.0))*0.55*uAOStrength;
  o = vec4(c*uWeight, uWeight);
}
`;

// live preview only: a gathered depth of field from the depth buffer
const DOF = /* glsl */ `
in vec2 vUv; uniform sampler2D tSrc, tND; uniform vec2 uRes; uniform float uCoc, uFocus; layout(location = 0) out highp vec4 o;
float coc(float z){ return min(abs(1.0 - uFocus/max(z, 1e-4))*uCoc, uRes.y*0.018); }
void main(){
  vec4 c = texture(tSrc, vUv);
  float z = texture(tND, vUv).a; if (z <= 0.0) z = 1e6;
  float r0 = coc(z);
  float reach = max(r0, uRes.y*0.006);
  vec3 sum = c.rgb; float ws = 1.0;
  for (int i = 1; i < 28; i++) {
    float rr = sqrt(float(i)/28.0)*reach;
    float a = float(i)*2.39996;
    vec2 uv = vUv + vec2(cos(a), sin(a))*rr/uRes;
    float zs = textureLod(tND, uv, 0.0).a; if (zs <= 0.0) zs = 1e6;
    float rs = coc(zs);
    // a sample may spread over us only as far as its own circle of confusion (behind: no further than ours)
    float lim = zs > z ? min(rs, r0*1.5) : rs;
    float w = smoothstep(rr - 1.5, rr + 0.5, lim);
    sum += textureLod(tSrc, uv, 0.0).rgb*w; ws += w;
  }
  o = vec4(sum/ws, c.a);
}
`;

// live preview only: a small edge filter, since there is one sample per frame
const FXAA = /* glsl */ `
in vec2 vUv; uniform sampler2D tSrc; uniform vec2 uRes; layout(location = 0) out highp vec4 o;
float lum(vec3 c){ return dot(c, vec3(0.299,0.587,0.114)); }
void main(){
  vec2 t = 1.0/uRes;
  vec3 m = texture(tSrc, vUv).rgb;
  float lM = lum(m), lN = lum(texture(tSrc, vUv + vec2(0.0,t.y)).rgb), lS = lum(texture(tSrc, vUv - vec2(0.0,t.y)).rgb);
  float lE = lum(texture(tSrc, vUv + vec2(t.x,0.0)).rgb), lW = lum(texture(tSrc, vUv - vec2(t.x,0.0)).rgb);
  float lo = min(lM, min(min(lN,lS), min(lE,lW))), hi = max(lM, max(max(lN,lS), max(lE,lW)));
  if (hi - lo < max(0.03, hi*0.12)) { o = vec4(m, 1.0); return; }
  vec2 g = vec2(lE - lW, lN - lS);
  vec2 dir = vec2(-g.y, g.x)/max(length(g), 1e-4)*t;
  vec3 a = 0.5*(texture(tSrc, vUv + dir*0.5).rgb + texture(tSrc, vUv - dir*0.5).rgb);
  vec3 b = a*0.5 + 0.25*(texture(tSrc, vUv + dir*1.6).rgb + texture(tSrc, vUv - dir*1.6).rgb);
  float lb = lum(b);
  o = vec4(mix(m, (lb < lo || lb > hi) ? a : b, 0.8), 1.0);
}
`;

const COPY = /* glsl */ `
in vec2 vUv; uniform sampler2D tSrc; layout(location = 0) out highp vec4 o;
void main(){ o = texture(tSrc, vUv); }
`;

const DOWN = /* glsl */ `
in vec2 vUv; uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uFirst; layout(location = 0) out highp vec4 o;
vec3 s(vec2 d){ vec3 c = texture(tSrc, vUv + d*uTexel).rgb; return c; }
float karis(vec3 c){ return uFirst > 0.5 ? 1.0/(1.0 + max(c.r,max(c.g,c.b))*0.25) : 1.0; }
void main(){
  vec3 a=s(vec2(-2,2)), b=s(vec2(0,2)), c=s(vec2(2,2)), d=s(vec2(-2,0)), e=s(vec2(0,0)), f=s(vec2(2,0)), g=s(vec2(-2,-2)), h=s(vec2(0,-2)), i=s(vec2(2,-2));
  vec3 j=s(vec2(-1,1)), k=s(vec2(1,1)), l=s(vec2(-1,-1)), m=s(vec2(1,-1));
  vec3 g0=(a+b+d+e)*0.25, g1=(b+c+e+f)*0.25, g2=(d+e+g+h)*0.25, g3=(e+f+h+i)*0.25, g4=(j+k+l+m)*0.25;
  float w0=karis(g0)*0.125, w1=karis(g1)*0.125, w2=karis(g2)*0.125, w3=karis(g3)*0.125, w4=karis(g4)*0.5;
  o = vec4((g0*w0+g1*w1+g2*w2+g3*w3+g4*w4)/(w0+w1+w2+w3+w4), 1.0);
}
`;
const UP = /* glsl */ `
in vec2 vUv; uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uGain; layout(location = 0) out highp vec4 o;
void main(){
  vec3 c = vec3(0.0);
  for (int y=-1;y<=1;y++) for (int x=-1;x<=1;x++) {
    float w = (2.0 - abs(float(x)))*(2.0 - abs(float(y)))/16.0;
    c += texture(tSrc, vUv + vec2(x,y)*uTexel).rgb*w;
  }
  o = vec4(c*uGain, 1.0);
}
`;

const GRADE = /* glsl */ `
in vec2 vUv;
uniform sampler2D tHDR, tBloom;
uniform float uExposure, uBloom, uVignette, uCA, uSat, uPunch, uVib, uCool;
uniform vec2 uRes;
layout(location = 0) out highp vec4 o;
const mat3 agxIn = mat3(0.842479062253094,0.0423282422610123,0.0423756549057051, 0.0784335999999992,0.878468636469772,0.0784336, 0.0792237451477643,0.0791661274605434,0.879142973793104);
const mat3 agxOut = mat3(1.19687900512017,-0.0528968517574562,-0.0529716355144438, -0.0980208811401368,1.15190312639708,-0.0980434501171241, -0.0990297440797205,-0.0989611768448433,1.15107367264116);
vec3 agx(vec3 v){
  v = agxIn*max(v, vec3(1e-10));
  v = clamp(log2(v), -12.47393, 4.026069);
  v = (v + 12.47393)/16.5;
  vec3 x2 = v*v, x4 = x2*x2;
  v = 15.5*x4*x2 - 40.14*x4*v + 31.96*x4 - 6.868*x2*v + 0.4298*x2 + 0.1191*v - 0.00232;
  // "punchy" look
  v = pow(max(v, vec3(0.0)), vec3(uPunch));
  float luma = dot(v, vec3(0.2126,0.7152,0.0722));
  v = luma + uSat*(v - luma);
  v = agxOut*v;
  return clamp(v, 0.0, 1.0);
}
// cool shadows: dull, dark pixels lean toward blue-violet (warm light, cool fill)
vec3 coolShade(vec3 c, float k){
  float mx = max(c.r, max(c.g, c.b)), mn = min(c.r, min(c.g, c.b));
  float s = (mx - mn)/max(mx, 1e-5);
  float l = dot(c, vec3(0.2126,0.7152,0.0722));
  float w = k*(1.0 - smoothstep(0.26, 0.66, l))*(1.0 - smoothstep(0.07, 0.27, s));
  w *= 1.0 - step(c.b, c.g)*step(c.g, c.r)*smoothstep(0.04, 0.11, s);     // sunlit stone and gold keep their warmth
  return c*mix(vec3(1.0), vec3(0.78,0.92,1.32), w);
}
// vibrance: lifts weakly coloured pixels most (s' = 1-(1-s)^g), keeps luma
vec3 vibrance(vec3 c, float g){
  float mx = max(c.r, max(c.g, c.b)), mn = min(c.r, min(c.g, c.b));
  float s = (mx - mn)/max(mx, 1e-5);
  float s2 = 1.0 - pow(1.0 - s, g);
  float k = s > 1e-4 ? s2/s : 1.0;
  float l = dot(c, vec3(0.2126,0.7152,0.0722));
  return clamp(l + (c - l)*k, 0.0, 1.0);
}
vec3 hdr(vec2 uv){ return texture(tHDR, uv).rgb + texture(tBloom, uv).rgb*uBloom; }
void main(){
  vec2 d = vUv - 0.5;
  float r2 = dot(d*vec2(1.0, uRes.y/uRes.x), d*vec2(1.0, uRes.y/uRes.x));
  vec2 ca = d*r2*uCA;
  vec3 c = vec3(hdr(vUv - ca).r, hdr(vUv).g, hdr(vUv + ca).b);
  float vig = 1.0 - uVignette*smoothstep(0.12, 0.85, r2);
  c *= uExposure*vig;
  o = vec4(vibrance(coolShade(agx(c), uCool), uVib), 1.0);
}
`;

// Mitchell resample from the supersampled image to the output, then fine film grain and dither
const FINAL = /* glsl */ `
in vec2 vUv;
uniform sampler2D tSrc;
uniform vec2 uSrcRes, uDstRes;
uniform float uFrame, uGrain, uFlip;
layout(location = 0) out highp vec4 o;
float mitchell(float x){
  x = abs(x);
  if (x < 1.0) return (7.0*x*x*x - 12.0*x*x + 5.333333)/6.0;
  if (x < 2.0) return (-2.333333*x*x*x + 12.0*x*x - 20.0*x + 10.666667)/6.0;
  return 0.0;
}
float hash13(vec3 p3){ p3 = fract(p3*0.1031); p3 += dot(p3, p3.zyx+31.32); return fract((p3.x+p3.y)*p3.z); }
void main(){
  vec2 uv = vUv; if (uFlip > 0.5) uv.y = 1.0 - uv.y;
  vec2 scale = uSrcRes/uDstRes;
  vec3 c;
  if (scale.x > 1.05) {
    vec2 sp = uv*uSrcRes;
    vec2 base = floor(sp - 0.5) + 0.5;
    vec3 sum = vec3(0.0); float ws = 0.0;
    for (int j = -2; j <= 3; j++) for (int i = -2; i <= 3; i++) {
      vec2 p = base + vec2(i, j);
      vec2 d = (p - sp)/scale;
      float w = mitchell(d.x)*mitchell(d.y);
      if (w == 0.0) continue;
      sum += texture(tSrc, p/uSrcRes).rgb*w; ws += w;
    }
    c = sum/ws;
  } else c = texture(tSrc, uv).rgb;
  vec2 px = floor(uv*uDstRes);
  float g = hash13(vec3(px, uFrame)) + hash13(vec3(px.yx + 17.0, uFrame + 3.0)) - 1.0;
  float l = dot(c, vec3(0.299,0.587,0.114));
  c += g*uGrain*(0.35 + 0.65*(1.0 - abs(l*1.6 - 0.7)));
  c += (hash13(vec3(px + 41.0, uFrame)) - 0.5)/255.0;
  o = vec4(clamp(c, 0.0, 1.0), 1.0);
}
`;

const SKY = /* glsl */ `
${COMMON}
in vec3 vDir;
uniform mat3 uSpaceRot, uSkyRot;
uniform float uAtmo, uStars;
uniform vec3 uRoomColor;
uniform float uRoom;
layout(location = 0) out highp vec4 oColor;
layout(location = 1) out highp vec4 oAmbient;
layout(location = 2) out highp vec4 oNormalDepth;
vec3 stars(vec3 d){
  vec3 acc = vec3(0.0);
  for (int i = 0; i < 3; i++) {
    float sc = 90.0 + float(i)*110.0;
    vec3 p = d*sc; vec3 id = floor(p); vec3 h = hash33(id + float(i)*19.0);
    float r = length(fract(p) - (0.25 + 0.5*h));
    float aa = length(fwidth(p))*0.6;
    float s = (1.0 - smoothstep(0.0, 0.09 + aa, r))*step(0.86, hash13(id+5.0)) * min(1.0, 0.12/max(aa,1e-3));
    acc += s*mix(vec3(0.55,0.7,1.0), vec3(1.0,0.78,0.5), h.x)*(0.25 + 2.2*pow(h.y, 4.0));
  }
  return acc;
}
// gas clouds of rose, teal and violet behind the stars
vec3 nebula(vec3 d){
  vec3 a = d*2.1 + vec3(1.7, 4.2, 0.9);
  a += sin(a.yzx*1.3 + vec3(1.2,0.3,2.7))*0.8;
  float n1 = 0.5 + 0.2*(sin(a.x*1.1 + a.y*0.9) + sin(a.z*1.5 - a.x*0.7) + 0.6*sin(a.y*2.0 + a.z));
  float n2 = 0.5 + 0.2*(sin(a.z*1.9 + a.x*1.2) + sin(a.y*2.3 - a.z*0.9) + 0.6*sin(a.x*2.6 - a.y));
  float n3 = 0.5 + 0.2*(sin(a.y*1.4 - a.z*1.1) + sin(a.x*2.2 + a.y*1.6) + 0.6*sin(a.z*2.4 + a.x*0.5));
  vec3 c = vec3(0.60,0.07,0.40)*smoothstep(0.36,0.72,n1);
  c += vec3(0.02,0.42,0.44)*smoothstep(0.38,0.74,n2);
  c += vec3(0.30,0.10,0.70)*smoothstep(0.34,0.70,n3);
  c += vec3(0.07,0.025,0.19)*smoothstep(-0.9,0.7,d.y*0.8 + n3*0.5);
  return c*0.8;
}
void main(){
  vec3 d = normalize(vDir);
  vec3 col = vec3(0.0);
  if (uAtmo < 0.999) {
    vec3 ds = uSpaceRot*d;
    vec3 sp = envSpace(ds, 0.35);
    sp += nebula(ds)*uStars;
    sp += stars(ds)*uStars;
    col += sp*(1.0 - uAtmo);
  }
  if (uAtmo > 0.001) {
    vec3 dk = uSkyRot*d;
    vec3 sky = skyColor(dk, 0.0);
    float sd = max(dot(dk, uSunLocal), 0.0);
    sky += uSkyGlow*(pow(sd, 900.0)*18.0 + pow(sd, 120.0)*0.5);
    // drifting cumulus lit by the low sun
    if (dk.y > 0.01) {
      vec2 cp = dk.xz/(dk.y + 0.12)*1.6 + vec2(uWorldTime*0.00004, 0.0);
      float n = fbm5(vec3(cp*0.9, 0.5));
      float cl = smoothstep(0.52, 0.80, n)*smoothstep(0.015, 0.12, dk.y);
      float lit = smoothstep(0.2, 0.9, fbm3(vec3(cp*0.9 + uSunLocal.xz*0.12, 0.5)));
      vec3 cc = mix(uSkyHor*1.5 + uSkyGlow*0.45, uSkyZen*1.6 + uSkyGlow*0.15, lit);
      sky = mix(sky, cc, cl*0.85);
    }
    col += sky*uAtmo;
  }
  if (uRoom > 0.0) col = mix(col, uRoomColor, uRoom);
  oColor = vec4(col, 1.0);
  oAmbient = vec4(0.0, 0.0, 0.0, 1.0);
  oNormalDepth = vec4(0.0, 0.0, 1.0, 1e6);
}
`;

const SKY_VERT = /* glsl */ `
out vec3 vDir;
uniform mat4 uInvProj;
uniform mat3 uCamRot;
void main(){
  vec4 v = uInvProj*vec4(position.xy, 1.0, 1.0);
  vDir = uCamRot*(v.xyz/v.w);
  gl_Position = vec4(position.xy, 1.0, 1.0);
}
`;

function halton(i, b) { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; }

export class Pipeline {
  constructor(renderer, { width = 1080, height = 1350, ss = 1.5, shadowSize = 4096, live = false } = {}) {
    this.r = renderer;
    this.live = live;
    this.shadowSize = shadowSize;
    this.camera = new THREE.PerspectiveCamera(26, width / height, 0.1, 5000);
    this.scene = null;
    this.fsScene = new THREE.Scene();
    this.fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quad = new THREE.Mesh(new THREE.BufferGeometry(), null);
    this.quad.geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    this.quad.frustumCulled = false;
    this.fsScene.add(this.quad);

    this.shadowCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
    this.shadowRT = new THREE.WebGLRenderTarget(this.shadowSize, this.shadowSize, { depthBuffer: true });
    this.shadowRT.depthTexture = new THREE.DepthTexture(this.shadowSize, this.shadowSize, THREE.UnsignedIntType);
    this.shadowRT.depthTexture.compareFunction = THREE.LessEqualCompare;
    this.shadowRT.depthTexture.minFilter = THREE.LinearFilter;
    this.shadowRT.depthTexture.magFilter = THREE.LinearFilter;
    G.uShadowMap.value = this.shadowRT.depthTexture;

    this.compose = fsMat(COMPOSE, {
      tColor: { value: null }, tAmbient: { value: null }, tND: { value: null }, uProj: { value: new THREE.Vector4() },
      uJit: G.uJit, uWeight: { value: 1 }, uAORadius: { value: 0.3 }, uAOStrength: { value: 0.9 }, uRes: { value: new THREE.Vector2() },
    }, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor, transparent: true });
    this.copy = fsMat(COPY, { tSrc: { value: null } });
    // exponential accumulation for the live preview: new*alpha + old*(1 - alpha)
    this.blend = this.compose.clone();
    this.blend.uniforms = { ...this.compose.uniforms, uWeight: { value: 1 } };
    this.blend.blendDst = THREE.ConstantAlphaFactor;
    this.blend.blendDstAlpha = THREE.ConstantAlphaFactor;
    this.dof = fsMat(DOF, { tSrc: { value: null }, tND: { value: null }, uRes: { value: new THREE.Vector2() }, uCoc: { value: 0 }, uFocus: { value: 10 } });
    this.fxaa = fsMat(FXAA, { tSrc: { value: null }, uRes: { value: new THREE.Vector2() } });
    this.down = fsMat(DOWN, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uFirst: { value: 0 } });
    this.up = fsMat(UP, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uGain: { value: 1 } },
      { blending: THREE.AdditiveBlending, transparent: true });
    this.grade = fsMat(GRADE, {
      tHDR: { value: null }, tBloom: { value: null }, uExposure: { value: 1 }, uBloom: { value: 0.05 }, uVignette: { value: 0.35 },
      uCA: { value: 0.0035 }, uSat: { value: 1.32 }, uPunch: { value: 1.22 }, uVib: { value: 1.0 }, uCool: { value: 0.0 }, uRes: { value: new THREE.Vector2() },
    });
    this.final = fsMat(FINAL, {
      tSrc: { value: null }, uSrcRes: { value: new THREE.Vector2() }, uDstRes: { value: new THREE.Vector2() },
      uFrame: { value: 0 }, uGrain: { value: 0.014 }, uFlip: { value: 0 },
    });

    const skyU = { ...G, uDomain: { value: 0 }, uInvProj: { value: new THREE.Matrix4() }, uCamRot: { value: new THREE.Matrix3() },
      uSpaceRot: { value: new THREE.Matrix3() }, uSkyRot: { value: new THREE.Matrix3() }, uAtmo: { value: 0 }, uStars: { value: 1 },
      uRoomColor: { value: new THREE.Vector3() }, uRoom: { value: 0 } };
    this.skyMat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: skyU, vertexShader: SKY_VERT, fragmentShader: SKY, depthWrite: false });
    this.skyMesh = new THREE.Mesh(this.quad.geometry, this.skyMat);
    this.skyMesh.frustumCulled = false;
    this.skyMesh.renderOrder = 100; // after opaque geometry, before glass
    this.skyMat.depthTest = true;
    this.skyMat.depthFunc = THREE.LessEqualDepth;

    this.setSize(width, height, ss);
  }

  setSize(width, height, ss) {
    this.width = width; this.height = height; this.ss = ss;
    const w = Math.round(width * ss), h = Math.round(height * ss);
    this.w = w; this.h = h;
    for (const t of [this.gbuf, this.accum, this.ldr, this.dofRT, this.ldr2, ...(this.mips || [])]) t && t.dispose();
    this.gbuf = new THREE.WebGLRenderTarget(w, h, { count: 3, type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true });
    this.gbuf.depthTexture = new THREE.DepthTexture(w, h, THREE.FloatType);
    this.accum = new THREE.WebGLRenderTarget(w, h, { type: THREE.FloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    this.ldr = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false });
    if (this.live) {
      this.dofRT = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false });
      this.ldr2 = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false });
    }
    this.mips = [];
    let mw = w >> 1, mh = h >> 1;
    for (let i = 0; i < 7 && mw > 8 && mh > 8; i++) {
      this.mips.push(new THREE.WebGLRenderTarget(mw, mh, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }));
      mw >>= 1; mh >>= 1;
    }
    this.compose.uniforms.uRes.value.set(w, h);
    this.grade.uniforms.uRes.value.set(w, h);
    this.r.setPixelRatio(1);
    this.r.setSize(width, height, false);
  }

  pass(mat, target, clear = false) {
    this.quad.material = mat;
    this.r.setRenderTarget(target);
    if (clear) this.r.clear();
    this.r.render(this.fsScene, this.fsCam);
  }

  async fence() {
    const gl = this.r.getContext();
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    await new Promise((res) => {
      const ch = new MessageChannel();
      const poll = () => {
        const s = gl.clientWaitSync(sync, 0, 0);
        if (s === gl.ALREADY_SIGNALED || s === gl.CONDITION_SATISFIED || s === gl.WAIT_FAILED) res();
        else ch.port2.postMessage(0);
      };
      ch.port1.onmessage = poll;
      poll();
    });
    gl.deleteSync(sync);
  }

  renderShadow(light) {
    // light: { dir (render space, unit), center, radius }
    const cam = this.shadowCam, R = light.radius;
    cam.left = -R; cam.right = R; cam.top = R; cam.bottom = -R; cam.near = 0.1; cam.far = R * 8;
    cam.position.copy(light.center).addScaledVector(light.dir, R * 4);
    cam.up.set(0, 1, 0);
    if (Math.abs(light.dir.y) > 0.98) cam.up.set(0, 0, 1);
    cam.lookAt(light.center);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld(true);
    G.uShadowMat.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    G.uShadowInfo.value.x = 1 / this.shadowSize;
    G.uShadowInfo.value.y = (R * 2 / this.shadowSize) * 1.6;
    // swap in the depth materials
    const swapped = [];
    this.skyMesh.visible = false;
    this.scene.traverseVisible((o) => {
      if (!o.isMesh) return;
      const m = o.material;
      if (!m.userData.depth || o.userData.noShadow) { o.visible = false; swapped.push([o, null]); return; }
      swapped.push([o, m]);
      o.material = m.userData.depth;
    });
    this.r.setRenderTarget(this.shadowRT);
    this.r.clear(true, true, false);
    this.r.render(this.scene, cam);
    for (const [o, m] of swapped) { if (m) o.material = m; else o.visible = true; }
    this.skyMesh.visible = true;
  }

  /**
   * frame: { samples, apply(shutterOffset, i) -> { eye, target, up, fov, focus, aperture, near, far,
   *          light:{dir,center,radius,angle}, aoRadius, aoStrength }, grade, frameIndex, target }
   */
  async render(frame, { onProgress } = {}) {
    const { samples } = frame;
    const r = this.r;
    r.autoClear = false;
    r.setRenderTarget(this.accum);
    r.setClearColor(0x000000, 0);
    r.clear(true, false, false);
    G.uAccum.value = samples > 4 ? 1 : 0;
    for (let i = 0; i < samples; i++) {
      // stratified, deterministic sequences: lens spiral, shutter slot, pixel jitter
      const lensR = Math.sqrt((i + 0.5) / samples), lensA = i * 2.399963229728653;
      const slot = ((i * 0.6180339887498949 + 0.13) % 1);
      const timeU = samples > 1 ? slot - 0.5 : 0;
      const jx = samples > 1 ? halton(i + 1, 2) - 0.5 : 0, jy = samples > 1 ? halton(i + 1, 3) - 0.5 : 0;
      G.uJit.value.set(halton(i + 1, 5), halton(i + 1, 7), (i + 0.5) / samples, (i * 0.7548776662) % 1);
      const s = frame.apply(timeU, i);
      this.sample(s, i, { lensR: samples > 1 ? lensR : 0, lensA, jx, jy, soft: samples > 1 });
      this.accumulate(s, this.compose, 1 / samples);
      if ((i & 7) === 7) await this.fence();
      if (onProgress) onProgress(i);
    }
    this.finish(frame);
    await this.fence();
  }

  /**
   * One sample into the accumulator for the live page. alpha = 1 replaces the picture (the camera is
   * moving); smaller values average it with what is there (the camera rests, so detail builds up).
   */
  renderLive(frame, { index = 0, alpha = 1 } = {}) {
    const r = this.r;
    r.autoClear = false;
    G.uAccum.value = alpha < 1 ? 1 : 0;
    const k = index % 64;
    G.uJit.value.set(halton(k + 1, 5), halton(k + 1, 7), halton(k + 1, 11), (k * 0.7548776662) % 1);
    const s = frame.apply(0, k);
    const still = alpha < 1;
    this.sample(s, k, {
      lensR: still ? Math.sqrt(halton(k + 1, 11)) : 0, lensA: k * 2.399963229728653,
      jx: still ? halton(k + 1, 2) - 0.5 : 0, jy: still ? halton(k + 1, 3) - 0.5 : 0, soft: still,
    });
    this.blend.blendAlpha = 1 - alpha;
    this.accumulate(s, alpha >= 1 ? this.compose : this.blend, alpha, alpha >= 1);
    let source = this.accum;
    if (!still && s.aperture > 0) {
      const d = this.dof.uniforms;
      d.tSrc.value = this.accum.texture;
      d.tND.value = this.gbuf.textures[2];
      d.uRes.value.set(this.w, this.h);
      d.uFocus.value = s.focus;
      d.uCoc.value = (0.5 * s.aperture / (s.focus * 2 * Math.tan((s.fov * Math.PI) / 360))) * this.h;
      this.pass(this.dof, this.dofRT);
      source = this.dofRT;
    }
    this.finish(frame, source, true);
  }

  // camera, shadow map and G-buffer for one sample
  sample(s, i, { lensR, lensA, jx, jy, soft }) {
    const r = this.r, cam = this.camera;
    const right = new THREE.Vector3(), up = new THREE.Vector3(), L = new THREE.Vector3(), lx = new THREE.Vector3(), ly = new THREE.Vector3();
    cam.fov = s.fov; cam.near = s.near; cam.far = s.far; cam.aspect = this.w / this.h;
    cam.position.copy(s.eye);
    cam.up.copy(s.up);
    cam.lookAt(s.target);
    cam.updateMatrixWorld(true);
    cam.updateProjectionMatrix();
    const P = cam.projectionMatrix.elements;
    if (lensR > 0 && s.aperture > 0) {
      const dx = Math.cos(lensA) * lensR * s.aperture * 0.5;
      const dy = Math.sin(lensA) * lensR * s.aperture * 0.5;
      right.setFromMatrixColumn(cam.matrixWorld, 0);
      up.setFromMatrixColumn(cam.matrixWorld, 1);
      cam.position.addScaledVector(right, dx).addScaledVector(up, dy);
      cam.updateMatrixWorld(true);
      P[8] += -dx * P[0] / s.focus;
      P[9] += -dy * P[5] / s.focus;
    }
    P[8] += (2 * jx) / this.w;
    P[9] += (2 * jy) / this.h;
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();

    // soft shadows: wander the key light over its disc
    const light = s.light;
    L.copy(light.dir);
    if (soft && light.angle > 0) {
      const a = i * 2.399963 + 1.3, rr = Math.sqrt(((i * 0.7548776662) % 1)) * light.angle;
      lx.set(0, 1, 0); if (Math.abs(L.y) > 0.95) lx.set(1, 0, 0);
      lx.cross(L).normalize(); ly.crossVectors(L, lx);
      L.addScaledVector(lx, Math.cos(a) * rr).addScaledVector(ly, Math.sin(a) * rr).normalize();
    }
    this.renderShadow({ dir: L, center: light.center, radius: light.radius });
    G.uShadowInfo.value.z = light.strength ?? 1;

    const sk = this.skyMat.uniforms;
    sk.uInvProj.value.copy(cam.projectionMatrixInverse);
    sk.uCamRot.value.setFromMatrix4(cam.matrixWorld);
    r.setRenderTarget(this.gbuf);
    r.setClearColor(0x000000, 0);
    r.clear(true, true, false);
    r.render(this.scene, cam);
  }

  // occlusion + bounce, added into the accumulator
  accumulate(s, material, weight, clear = false) {
    const P = this.camera.projectionMatrix.elements;
    const c = material.uniforms;
    c.tColor.value = this.gbuf.textures[0];
    c.tAmbient.value = this.gbuf.textures[1];
    c.tND.value = this.gbuf.textures[2];
    c.uProj.value.set(P[0], P[5], P[8], P[9]);
    c.uWeight.value = weight;
    c.uAORadius.value = s.aoRadius;
    c.uAOStrength.value = s.aoStrength;
    if (clear) {
      this.r.setRenderTarget(this.accum);
      this.r.setClearColor(0x000000, 0);
      this.r.clear(true, false, false);
    }
    this.pass(material, this.accum);
  }

  finish(frame, source = this.accum, live = false) {
    const g = frame.grade;
    // bloom pyramid
    let src = source;
    for (let i = 0; i < this.mips.length; i++) {
      const d = this.down.uniforms;
      d.tSrc.value = src.texture;
      d.uTexel.value.set(1 / src.width, 1 / src.height);
      d.uFirst.value = i === 0 ? 1 : 0;
      this.pass(this.down, this.mips[i]);
      src = this.mips[i];
    }
    for (let i = this.mips.length - 1; i > 0; i--) {
      const u = this.up.uniforms;
      u.tSrc.value = this.mips[i].texture;
      u.uTexel.value.set(1 / this.mips[i].width, 1 / this.mips[i].height);
      u.uGain.value = 0.82;
      this.pass(this.up, this.mips[i - 1]);
    }
    const gu = this.grade.uniforms;
    gu.tHDR.value = source.texture;
    gu.tBloom.value = this.mips[0].texture;
    gu.uExposure.value = g.exposure;
    gu.uBloom.value = g.bloom;
    gu.uVignette.value = g.vignette;
    gu.uCA.value = g.ca;
    gu.uSat.value = g.sat;
    gu.uPunch.value = g.punch;
    gu.uVib.value = g.vib ?? 1;
    gu.uCool.value = g.cool ?? 0;
    this.pass(this.grade, this.ldr);
    let out = this.ldr;
    if (live) {
      this.fxaa.uniforms.tSrc.value = this.ldr.texture;
      this.fxaa.uniforms.uRes.value.set(this.w, this.h);
      this.pass(this.fxaa, this.ldr2);
      out = this.ldr2;
    }
    const f = this.final.uniforms;
    f.tSrc.value = out.texture;
    f.uSrcRes.value.set(this.w, this.h);
    f.uDstRes.value.set(this.width, this.height);
    f.uFrame.value = frame.frameIndex % 1024;
    f.uGrain.value = g.grain;
    f.uFlip.value = 0;
    this.pass(this.final, frame.target || null);
  }
}
