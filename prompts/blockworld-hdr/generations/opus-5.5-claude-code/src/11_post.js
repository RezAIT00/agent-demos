// ------------------------------------------------------------------- post -----
// copy (colour + linear depth) -> transparent pass -> volumetric fog / god rays
// -> depth of field -> bloom -> lens flare + AgX per supersample -> 2x2 downsample + grain.
const POST = {};
const EXPOSURE_BASE = 0.60;

const COPY_FRAG = /* glsl */`
precision highp float;
uniform sampler2D uColor; uniform sampler2D uDepth; uniform float uNear; uniform float uFar;
in vec2 vUv;
void main(){
  ivec2 p = ivec2(gl_FragCoord.xy);
  vec3 c = texelFetch(uColor, p, 0).rgb;
  float d = texelFetch(uDepth, p, 0).r;
  float z = d >= 0.999999 ? 1e4 : (uNear*uFar)/(uFar - d*(uFar - uNear));
  c = clamp(c, vec3(0.0), vec3(60000.0));
  if (any(isnan(c))) c = vec3(0.0);
  gl_FragColor = vec4(c, z);
}
`;
const FILL_FRAG = /* glsl */`
precision highp float;
uniform sampler2D uCopy; uniform sampler2D uDepth;
in vec2 vUv;
void main(){
  ivec2 p = ivec2(gl_FragCoord.xy);
  gl_FragColor = vec4(texelFetch(uCopy, p, 0).rgb, 1.0);
  gl_FragDepth = texelFetch(uDepth, p, 0).r;
}
`;

// volumetric fog + god rays + aerial perspective, composited over the scene
const FOG_FRAG = /* glsl */`
${GLSL_COMMON}
uniform sampler2D uCopy; uniform sampler2D uTrans;
uniform mat4 uInvProj; uniform mat4 uCamWorld; uniform vec2 uInvRes;
uniform float uFogAmt;
in vec2 vUv;
float HG(float c, float g){ float gg = g*g; return (1.0 - gg)/(4.0*PI*pow(max(1.0 + gg - 2.0*g*c, 1e-4), 1.5)); }
float fogDensity(vec3 p, float sky){
  float h = p.y - 39.7;
  float layerH = mix(1.4, 3.2, uFogAmt);
  float valley = exp(-max(h, 0.0)/layerH)*smoothstep(-0.6, 0.4, h);
  vec3 q = p*vec3(0.055, 0.16, 0.055) + vec3(uTime*0.035, -uTime*0.01, uTime*0.09);
  float n = vnoise3(q)*0.55 + vnoise3(q*2.6 + 5.0)*0.3 + vnoise3(q*6.3 + 2.0)*0.15;
  float wisp = smoothstep(0.32, 0.78, n);
  float d = 0.020*uFogAmt*valley*wisp;
  // spray mist around the plunge pool
  float dp = length(p.xz - vec2(-20.0, -67.0));
  d += 0.008*smoothstep(14.0, 2.0, dp)*exp(-max(p.y - 40.0, 0.0)/5.0)*(0.35 + n);
  // smoky haze in the cave, lit by the lava
  if (p.x < -27.0 && p.x > -76.0 && p.z > -4.0 && p.z < 44.0 && p.y < 64.0) d += 0.022*(1.0 - sky)*(0.6 + 0.8*n);
  // background aerosols
  d += 0.00055*exp(-max(p.y - 40.0, 0.0)/220.0);
  return d;
}
void main(){
  ivec2 ip = ivec2(gl_FragCoord.xy);
  vec4 S = texelFetch(uTrans, ip, 0);
  float z = texelFetch(uCopy, ip, 0).a;
  vec2 ndc = gl_FragCoord.xy*uInvRes*2.0 - 1.0;
  vec4 vp = uInvProj*vec4(ndc, 1.0, 1.0);
  vec3 dv = normalize(vp.xyz/vp.w);
  vec3 dw = normalize(mat3(uCamWorld)*dv);
  bool isSky = z > 5000.0;
  float dist = isSky ? 1e5 : z/max(-dv.z, 1e-4);
  float maxD = min(dist, 380.0);
  const int N = 64;
  float jit = IGN(gl_FragCoord.xy);
  vec3 ro = cameraPosition;
  float cosT = dot(dw, uSunDir);
  float phase = HG(cosT, 0.75)*0.32 + HG(cosT, 0.2)*0.68;
  vec3 skyIso = shIrr(vec3(0.0, 1.0, 0.0))*(0.5/(2.0*PI))*uSkyMul;
  vec3 inS = vec3(0.0); float Tr = 1.0;
  float prev = 0.0;
  for (int i = 0; i < N; i++){
    float u1 = (float(i) + 1.0)/float(N);
    float t1 = maxD*u1*u1;
    float ds = t1 - prev;
    float ts = prev + ds*jit;
    prev = t1;
    vec3 p = ro + dw*ts;
    Amb am = ambientAt(p);
    float sig = fogDensity(p, am.sky);
    float sh = sunShadowFast(p);
    vec3 Ls = uSunColor*sh*phase + skyIso*am.sky + am.emis*(0.6/(4.0*PI)) + am.bounce*0.25;
    float a = exp(-sig*ds);
    inS += Tr*(1.0 - a)*Ls;
    Tr *= a;
  }
  if (!isSky && dist > maxD){
    float far = dist - maxD;
    float hAvg = max(ro.y + dw.y*(maxD + far*0.5) - 40.0, 0.0);
    float od = 0.0005*far*exp(-hAvg/260.0);
    vec3 hz = envLod(normalize(vec3(dw.x, max(dw.y, 0.015), dw.z)), 3.0);
    float a = exp(-od);
    inS += Tr*(1.0 - a)*hz;
    Tr *= a;
  }
  gl_FragColor = vec4(S.rgb*Tr + inS, 1.0);
}
`;

const DOF_FRAG = /* glsl */`
precision highp float;
uniform sampler2D uHdr; uniform sampler2D uCopy; uniform vec2 uInvRes;
uniform float uFocus; uniform float uK; uniform float uMaxCoc;
in vec2 vUv;
float coc(float z){ return clamp(uK*abs(1.0 - uFocus/max(z, 0.05)), 0.0, uMaxCoc); }
void main(){
  ivec2 ip = ivec2(gl_FragCoord.xy);
  float zc = texelFetch(uCopy, ip, 0).a;
  float cc = coc(zc);
  vec3 acc = texelFetch(uHdr, ip, 0).rgb; float ws = 1.0;
  const int NT = 64;
  for (int i = 0; i < NT; i++){
    float r = sqrt((float(i) + 0.5)/float(NT))*uMaxCoc;
    float a = float(i)*2.39996323;
    vec2 o = vec2(cos(a), sin(a))*r;
    vec2 suv = (gl_FragCoord.xy + o)*uInvRes;
    float zt = textureLod(uCopy, suv, 0.0).a;
    float ct = coc(zt);
    float m = zt < zc ? ct : min(ct, cc);
    float w = clamp(m - r + 1.0, 0.0, 1.0);
    acc += textureLod(uHdr, suv, 0.0).rgb*w; ws += w;
  }
  gl_FragColor = vec4(acc/ws, 1.0);
}
`;

const BLOOM_DOWN_FRAG = /* glsl */`
precision highp float;
uniform sampler2D uSrc; uniform vec2 uTexel; uniform int uFirst;
in vec2 vUv;
vec3 s(vec2 o){ return textureLod(uSrc, vUv + o*uTexel, 0.0).rgb; }
float lum(vec3 c){ return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
void main(){
  vec3 a = s(vec2(-2, 2)), b = s(vec2(0, 2)), c = s(vec2(2, 2));
  vec3 d = s(vec2(-2, 0)), e = s(vec2(0, 0)), f = s(vec2(2, 0));
  vec3 g = s(vec2(-2, -2)), h = s(vec2(0, -2)), i = s(vec2(2, -2));
  vec3 j = s(vec2(-1, 1)), k = s(vec2(1, 1)), l = s(vec2(-1, -1)), m = s(vec2(1, -1));
  vec3 o;
  if (uFirst == 1){
    vec3 g0 = (a + b + d + e)*0.25, g1 = (b + c + e + f)*0.25, g2 = (d + e + g + h)*0.25, g3 = (e + f + h + i)*0.25, g4 = (j + k + l + m)*0.25;
    float w0 = 1.0/(1.0 + lum(g0)), w1 = 1.0/(1.0 + lum(g1)), w2 = 1.0/(1.0 + lum(g2)), w3 = 1.0/(1.0 + lum(g3)), w4 = 1.0/(1.0 + lum(g4));
    o = (g0*w0*0.125 + g1*w1*0.125 + g2*w2*0.125 + g3*w3*0.125 + g4*w4*0.5)/(w0*0.125 + w1*0.125 + w2*0.125 + w3*0.125 + w4*0.5);
  } else {
    o = e*0.125 + (a + c + g + i)*0.03125 + (b + d + f + h)*0.0625 + (j + k + l + m)*0.125;
  }
  gl_FragColor = vec4(max(o, vec3(0.0)), 1.0);
}
`;
const BLOOM_UP_FRAG = /* glsl */`
precision highp float;
uniform sampler2D uSrc; uniform sampler2D uBase; uniform vec2 uTexel; uniform float uMix;
in vec2 vUv;
void main(){
  vec3 c = vec3(0.0);
  c += textureLod(uSrc, vUv + vec2(-1, -1)*uTexel, 0.0).rgb*1.0;
  c += textureLod(uSrc, vUv + vec2(0, -1)*uTexel, 0.0).rgb*2.0;
  c += textureLod(uSrc, vUv + vec2(1, -1)*uTexel, 0.0).rgb*1.0;
  c += textureLod(uSrc, vUv + vec2(-1, 0)*uTexel, 0.0).rgb*2.0;
  c += textureLod(uSrc, vUv, 0.0).rgb*4.0;
  c += textureLod(uSrc, vUv + vec2(1, 0)*uTexel, 0.0).rgb*2.0;
  c += textureLod(uSrc, vUv + vec2(-1, 1)*uTexel, 0.0).rgb*1.0;
  c += textureLod(uSrc, vUv + vec2(0, 1)*uTexel, 0.0).rgb*2.0;
  c += textureLod(uSrc, vUv + vec2(1, 1)*uTexel, 0.0).rgb*1.0;
  gl_FragColor = vec4(textureLod(uBase, vUv, 0.0).rgb + c/16.0*uMix, 1.0);
}
`;

const FINAL_FRAG = /* glsl */`
precision highp float;
uniform sampler2D uHdr; uniform sampler2D uBloom; uniform sampler2D uGhostSrc; uniform sampler2D uCopy;
uniform vec2 uOutRes; uniform int uSS; uniform float uExposure; uniform float uBloomStr; uniform float uFrame;
uniform vec3 uSunScr; uniform vec3 uSunCol; uniform float uAspect; uniform float uGrain;
in vec2 vUv;
const mat3 SRGB_TO_2020 = mat3(vec3(0.6274, 0.0691, 0.0164), vec3(0.3293, 0.9195, 0.0880), vec3(0.0433, 0.0113, 0.8956));
const mat3 R2020_TO_SRGB = mat3(vec3(1.6605, -0.1246, -0.0182), vec3(-0.5876, 1.1329, -0.1006), vec3(-0.0728, -0.0083, 1.1187));
const mat3 AGX_IN = mat3(vec3(0.856627153315983, 0.137318972929847, 0.11189821299995), vec3(0.0951212405381588, 0.761241990602591, 0.0767994186031903), vec3(0.0482516061458583, 0.101439036467562, 0.811302368396859));
const mat3 AGX_OUT = mat3(vec3(1.1271005818144368, -0.1413297634984383, -0.14132976349843826), vec3(-0.11060664309660323, 1.157823702216272, -0.11060664309660294), vec3(-0.016493938717834573, -0.016493938717834257, 1.2519364065950405));
vec3 agxContrast(vec3 x){ vec3 x2 = x*x, x4 = x2*x2; return 15.5*x4*x2 - 40.14*x4*x + 31.96*x4 - 6.868*x2*x + 0.4298*x2 + 0.1191*x - 0.00232; }
vec3 agx(vec3 c){
  c = SRGB_TO_2020*c;
  c = AGX_IN*c;
  c = max(c, 1e-10);
  c = clamp((log2(c) + 12.47393)/(4.026069 + 12.47393), 0.0, 1.0);
  c = agxContrast(c);
  // look: a touch of punch and saturation
  c = pow(max(c, 0.0), vec3(1.12));
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = l + (c - l)*1.22;
  c = AGX_OUT*c;
  c = pow(max(c, 0.0), vec3(2.2));
  c = R2020_TO_SRGB*c;
  return clamp(c, 0.0, 1.0);
}
vec3 toSRGB(vec3 c){ return mix(c*12.92, 1.055*pow(c, vec3(1.0/2.4)) - 0.055, step(0.0031308, c)); }
float h12(vec2 p){ vec3 p3 = fract(vec3(p.xyx)*0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y)*p3.z); }
void main(){
  vec2 uv = gl_FragCoord.xy/uOutRes;
  vec3 bloom = textureLod(uBloom, uv, 0.0).rgb/7.0;
  // lens flare: ghosts + halo from the blurred bright image, plus a starburst on the sun
  vec3 flare = vec3(0.0);
  vec2 tc = 1.0 - uv;
  vec2 gv = (vec2(0.5) - tc)*0.42;
  for (int i = 1; i <= 5; i++){
    vec2 o = fract(tc + gv*float(i));
    float wgt = pow(1.0 - clamp(length(vec2(0.5) - o)/0.7071, 0.0, 1.0), 4.0);
    vec3 g = max(textureLod(uGhostSrc, o, 0.0).rgb - 3.0, 0.0);
    vec3 tint = i == 1 ? vec3(0.9, 0.6, 0.35) : i == 2 ? vec3(0.4, 0.7, 1.0) : i == 3 ? vec3(0.6, 1.0, 0.6) : i == 4 ? vec3(1.0, 0.5, 0.7) : vec3(0.5, 0.6, 1.0);
    flare += g*tint*wgt;
  }
  vec2 hv = normalize(gv + 1e-6)*0.47;
  float hw = pow(1.0 - clamp(length(vec2(0.5) - fract(tc + hv))/0.7071, 0.0, 1.0), 6.0);
  flare += max(textureLod(uGhostSrc, tc + hv, 0.0).rgb - 3.0, 0.0)*vec3(1.0, 0.8, 0.6)*hw*0.5;
  flare *= 0.0025;
  float sunVis = 0.0;
  if (uSunScr.z > 0.0){
    for (int k = 0; k < 12; k++){
      float a = float(k)*2.39996, rr = 0.004*sqrt((float(k) + 0.5)/12.0);
      vec2 sp = uSunScr.xy + vec2(cos(a)/uAspect, sin(a))*rr;
      if (sp.x > 0.0 && sp.x < 1.0 && sp.y > 0.0 && sp.y < 1.0 && textureLod(uCopy, sp, 0.0).a > 5000.0) sunVis += 1.0/12.0;
    }
  }
  if (sunVis > 0.0){
    vec2 d = (uv - uSunScr.xy)*vec2(uAspect, 1.0);
    float r = length(d);
    float ang = atan(d.y, d.x);
    float rays = pow(abs(cos(ang*3.0 + 0.4)), 120.0) + 0.6*pow(abs(cos(ang*4.0 + 1.3)), 260.0);
    flare += uSunCol*sunVis*(rays*0.05*exp(-r*7.0) + 0.012*exp(-r*28.0));
    // sun reflections ghosts along the axis through the centre
    vec2 axis = vec2(0.5) - uSunScr.xy;
    for (int i = 1; i <= 4; i++){
      vec2 gp = uSunScr.xy + axis*(0.55 + 0.42*float(i));
      float gr = length((uv - gp)*vec2(uAspect, 1.0));
      float sz = 0.018 + 0.017*float(i);
      float disc = smoothstep(sz, sz*0.82, gr);
      vec3 tint = i == 1 ? vec3(0.3, 0.6, 1.0) : i == 2 ? vec3(1.0, 0.7, 0.35) : i == 3 ? vec3(0.45, 1.0, 0.6) : vec3(0.9, 0.5, 1.0);
      flare += uSunCol*sunVis*disc*tint*0.0011;
    }
  }
  vec2 vc = uv - 0.5;
  float vig = 1.0 - 0.32*dot(vc*vec2(1.0, 0.8), vc*vec2(1.0, 0.8))*2.2;
  ivec2 op = ivec2(gl_FragCoord.xy)*uSS;
  vec3 acc = vec3(0.0);
  for (int j = 0; j < 4; j++){
    if (j >= uSS) break;
    for (int i = 0; i < 4; i++){
      if (i >= uSS) break;
      vec3 c = texelFetch(uHdr, op + ivec2(i, j), 0).rgb;
      c = mix(c, bloom, uBloomStr) + flare;
      acc += agx(c*uExposure*vig);
    }
  }
  acc /= float(uSS*uSS);
  vec3 s = toSRGB(acc);
  // film grain (luminance weighted, deterministic per frame)
  float l = dot(s, vec3(0.299, 0.587, 0.114));
  float gA = h12(gl_FragCoord.xy + uFrame*vec2(37.1, 91.7)) + h12(gl_FragCoord.xy*1.37 + uFrame*vec2(11.3, 53.9)) - 1.0;
  s += gA*uGrain*(0.35 + 0.65*4.0*l*(1.0 - l));
  s += (h12(gl_FragCoord.xy + uFrame*3.7 + 0.5) - 0.5)/255.0;
  gl_FragColor = vec4(clamp(s, 0.0, 1.0), 1.0);
}
`;

function initPost(renderer) {
  const HF = THREE.HalfFloatType;
  const rt = (w, h, o = {}) => new THREE.WebGLRenderTarget(w, h, Object.assign({ type: HF, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false }, o));
  POST.depthTex = new THREE.DepthTexture(RW, RH, THREE.FloatType);
  POST.sceneRT = rt(RW, RH, { depthBuffer: true, depthTexture: POST.depthTex, samples: MSAA, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  POST.copyRT = rt(RW, RH, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  POST.transRT = rt(RW, RH, { depthBuffer: true, samples: MSAA, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  POST.hdrRT = rt(RW, RH);
  POST.dofRT = rt(RW, RH);
  POST.down = []; POST.up = [];
  let w = RW, h = RH;
  for (let i = 0; i < 7; i++) { w = Math.max(1, w >> 1); h = Math.max(1, h >> 1); POST.down.push(rt(w, h)); POST.up.push(rt(w, h)); }
  POST.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); POST.quad.frustumCulled = false;
  POST.scene = new THREE.Scene(); POST.scene.add(POST.quad);
  POST.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const M = (frag, uniforms, extra = {}) => new THREE.ShaderMaterial(Object.assign({ vertexShader: FS_VERT, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false }, extra));
  POST.copyMat = M(COPY_FRAG, { uColor: { value: POST.sceneRT.texture }, uDepth: { value: POST.depthTex }, uNear: { value: 0.15 }, uFar: { value: 3500 } });
  POST.fillMat = M(FILL_FRAG, { uCopy: { value: POST.copyRT.texture }, uDepth: { value: POST.depthTex } }, { depthTest: true, depthWrite: true, depthFunc: THREE.AlwaysDepth });
  POST.fogMat = M(FOG_FRAG, { ...U, uCopy: { value: POST.copyRT.texture }, uTrans: { value: POST.transRT.texture }, uInvProj: { value: new THREE.Matrix4() }, uCamWorld: { value: new THREE.Matrix4() }, uInvRes: { value: new THREE.Vector2(1 / RW, 1 / RH) }, uFogAmt: { value: 1 } });
  POST.dofMat = M(DOF_FRAG, { uHdr: { value: POST.hdrRT.texture }, uCopy: { value: POST.copyRT.texture }, uInvRes: { value: new THREE.Vector2(1 / RW, 1 / RH) }, uFocus: { value: 50 }, uK: { value: 0 }, uMaxCoc: { value: 20 } });
  POST.downMat = M(BLOOM_DOWN_FRAG, { uSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uFirst: { value: 1 } });
  POST.upMat = M(BLOOM_UP_FRAG, { uSrc: { value: null }, uBase: { value: null }, uTexel: { value: new THREE.Vector2() }, uMix: { value: 1 } });
  POST.finalMat = M(FINAL_FRAG, {
    uHdr: { value: null }, uBloom: { value: POST.up[0].texture }, uGhostSrc: { value: POST.down[2].texture }, uCopy: { value: POST.copyRT.texture },
    uOutRes: { value: new THREE.Vector2(OUT_W, OUT_H) }, uSS: { value: Math.round(SS) }, uExposure: { value: EXPOSURE_BASE }, uBloomStr: { value: 0.05 }, uFrame: { value: 0 },
    uSunScr: { value: new THREE.Vector3() }, uSunCol: { value: new THREE.Vector3() }, uAspect: { value: OUT_W / OUT_H }, uGrain: { value: 0.022 },
  });
  // fill quad lives in the transparent scene
  POST.fill = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), POST.fillMat); POST.fill.frustumCulled = false; POST.fill.renderOrder = -100;
}
function postPass(renderer, mat, target) {
  POST.quad.material = mat;
  renderer.setRenderTarget(target);
  renderer.render(POST.scene, POST.cam);
}
// sun visibility for the flare: fraction of a few samples around the sun's screen position that see sky
function sunScreenVisibility(camera) {
  const p = SUN.clone().multiplyScalar(2000).add(camera.position).project(camera);
  if (p.z > 1 || Math.abs(p.x) > 1.15 || Math.abs(p.y) > 1.15) return null;
  return [p.x * 0.5 + 0.5, p.y * 0.5 + 0.5];
}
function runPost(renderer, camera, cam) {
  // fog + composite
  POST.fogMat.uniforms.uInvProj.value.copy(camera.projectionMatrixInverse);
  POST.fogMat.uniforms.uCamWorld.value.copy(camera.matrixWorld);
  postPass(renderer, POST.fogMat, POST.hdrRT);
  let src = POST.hdrRT;
  if (cam.aperture > 0.02) {
    const d = POST.dofMat.uniforms;
    d.uFocus.value = cam.focus; d.uK.value = cam.aperture * SS; d.uMaxCoc.value = 14 * SS;
    postPass(renderer, POST.dofMat, POST.dofRT);
    src = POST.dofRT;
  }
  // bloom chain
  let prev = src.texture, pw = RW, ph = RH;
  for (let i = 0; i < POST.down.length; i++) {
    const t = POST.down[i];
    POST.downMat.uniforms.uSrc.value = prev; POST.downMat.uniforms.uTexel.value.set(1 / pw, 1 / ph); POST.downMat.uniforms.uFirst.value = i === 0 ? 1 : 0;
    postPass(renderer, POST.downMat, t);
    prev = t.texture; pw = t.width; ph = t.height;
  }
  const n = POST.down.length;
  for (let i = n - 2; i >= 0; i--) {
    const srcT = i === n - 2 ? POST.down[n - 1] : POST.up[i + 1];
    POST.upMat.uniforms.uSrc.value = srcT.texture; POST.upMat.uniforms.uBase.value = POST.down[i].texture;
    POST.upMat.uniforms.uTexel.value.set(1 / srcT.width, 1 / srcT.height); POST.upMat.uniforms.uMix.value = 1.0;
    postPass(renderer, POST.upMat, POST.up[i]);
  }
  const f = POST.finalMat.uniforms;
  f.uHdr.value = src.texture;
  f.uExposure.value = EXPOSURE_BASE * Math.pow(2, cam.ev);
  postPass(renderer, POST.finalMat, null);
}
