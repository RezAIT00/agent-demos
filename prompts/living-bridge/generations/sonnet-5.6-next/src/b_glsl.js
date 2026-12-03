// ------------------------------------------------------------------ shared GLSL
const GLSL_NOISE = /* glsl */`
float hash11(float p){ p = fract(p*0.1031); p *= p + 33.33; p *= p + p; return fract(p); }
float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx)*0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y)*p3.z); }
float hash13(vec3 p3){ p3 = fract(p3*0.1031); p3 += dot(p3, p3.zyx + 31.32); return fract((p3.x + p3.y)*p3.z); }
vec2 hash22(vec2 p){ vec3 p3 = fract(vec3(p.xyx)*vec3(0.1031,0.1030,0.0973)); p3 += dot(p3, p3.yzx+33.33); return fract((p3.xx+p3.yz)*p3.zy); }
float vnoise2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(hash12(i), hash12(i+vec2(1,0)), f.x), mix(hash12(i+vec2(0,1)), hash12(i+vec2(1,1)), f.x), f.y); }
float vnoise3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(mix(hash13(i), hash13(i+vec3(1,0,0)), f.x), mix(hash13(i+vec3(0,1,0)), hash13(i+vec3(1,1,0)), f.x), f.y),
             mix(mix(hash13(i+vec3(0,0,1)), hash13(i+vec3(1,0,1)), f.x), mix(hash13(i+vec3(0,1,1)), hash13(i+vec3(1,1,1)), f.x), f.y), f.z); }
float fbm2g(vec2 p){ float s = 0.0, a = 0.5; for(int i=0;i<4;i++){ s += a*vnoise2(p); p = p*2.03 + vec2(17.1,5.3); a *= 0.5; } return s/0.9375; }
float fbm3g(vec3 p){ float s = 0.0, a = 0.5; for(int i=0;i<4;i++){ s += a*vnoise3(p); p = p*2.02 + vec3(11.7,3.1,7.9); a *= 0.5; } return s/0.9375; }
vec3 qrot(vec4 q, vec3 v){ return v + 2.0*cross(q.xyz, cross(q.xyz, v) + q.w*v); }
`;

const GLSL_CANOPY = /* glsl */`
uniform vec3 uSunDir;
uniform vec4 uDapple;      // frequency, threshold, softness, strength
uniform vec4 uDappleOfs;   // xy drift, z canopy height, w unused
float canopyLight(vec3 p){
  vec2 q = p.xz + uSunDir.xz * ((uDappleOfs.z - p.y) / max(uSunDir.y, 0.25));
  q = q*uDapple.x + uDappleOfs.xy;
  float n = vnoise2(q)*0.60 + vnoise2(q*2.7 + 11.3)*0.28 + vnoise2(q*6.3 - 4.2)*0.12;
  float l = smoothstep(uDapple.y - uDapple.z, uDapple.y + uDapple.z, n);
  return mix(1.0, l, uDapple.w);
}`;

const GLSL_LIGHT = GLSL_CANOPY + /* glsl */`
uniform vec3 uSunColor, uSkyAmb, uGroundAmb, uEnvSky, uEnvCanopy;
uniform highp sampler2DShadow uShadowMap;
uniform mat4 uShadowMat;
uniform vec4 uShadowParams; // uv radius, depth bias, enabled, normal offset
#define NPOINT 20
uniform vec4 uPtPos[NPOINT];  // xyz, radius
uniform vec3 uPtCol[NPOINT];
uniform int uPtCount;
uniform vec4 uCavity;    // strength, cut-face z
uniform vec4 uCavityWin; // window centre xy, radii

const vec2 PD[12] = vec2[12](vec2(-0.326,-0.406), vec2(-0.840,-0.074), vec2(-0.696,0.457), vec2(-0.203,0.621), vec2(0.962,-0.195), vec2(0.473,-0.480),
  vec2(0.519,0.767), vec2(0.185,-0.893), vec2(0.507,0.064), vec2(0.896,0.412), vec2(-0.322,-0.933), vec2(-0.792,-0.598));

float sunShadow(vec3 p, vec3 n){
  if (uShadowParams.z < 0.5) return 1.0;
  vec4 sc = uShadowMat * vec4(p + n*uShadowParams.w + uSunDir*uShadowParams.w*0.6, 1.0);
  vec3 c = sc.xyz / sc.w;
  if (c.x <= 0.002 || c.y <= 0.002 || c.x >= 0.998 || c.y >= 0.998 || c.z >= 1.0) return 1.0;
  float s = 0.0;
  for (int i = 0; i < 12; i++) s += textureGrad(uShadowMap, vec3(c.xy + PD[i]*uShadowParams.x, c.z - uShadowParams.y), vec2(0.0), vec2(0.0));
  return s / 12.0;
}

// Procedural rainforest environment: dark canopy with bright sky gaps. Used for glossy reflections.
vec3 envRadiance(vec3 r, float rough){
  float up = r.y*0.5 + 0.5;
  vec3 col = mix(uGroundAmb*0.7, uEnvCanopy, smoothstep(0.36, 0.68, up));
  float n = vnoise3(r*3.6)*0.62 + vnoise3(r*8.3 + 4.0)*0.38;
  float gaps = smoothstep(0.58 - rough*0.22, 0.72 + rough*0.22, n) * smoothstep(-0.05, 0.55, r.y);
  col += uEnvSky * gaps * (1.0 - rough*0.45);
  col += uEnvSky * 0.18 * pow(max(r.y, 0.0), 3.0);
  return mix(col, mix(uGroundAmb, uSkyAmb, up), rough*rough);
}
vec3 hemiIrr(vec3 n){ float k = n.y*0.5 + 0.5; return mix(uGroundAmb, uSkyAmb, k*k*(3.0-2.0*k)); }

float D_GGX(float NoH, float a){ float a2 = a*a; float d = NoH*NoH*(a2-1.0) + 1.0; return a2 / (3.14159265*d*d + 1e-7); }
float V_Smith(float NoV, float NoL, float a){ return 0.5 / (NoL*(NoV*(1.0-a)+a) + NoV*(NoL*(1.0-a)+a) + 1e-5); }

struct Surf { vec3 albedo; float rough; float f0; float ao; vec3 trans; vec3 sheen; float wrap; };

vec3 brdf(Surf s, vec3 N, vec3 V, vec3 L, vec3 radiance){
  float NoL = dot(N, L);
  float NoLc = max(NoL, 0.0);
  float diffW = max((NoL + s.wrap) / (1.0 + s.wrap), 0.0);
  vec3 H = normalize(V + L);
  float NoV = max(dot(N, V), 1e-3), NoH = max(dot(N, H), 0.0), VoH = max(dot(V, H), 0.0);
  float a = max(s.rough*s.rough, 0.012);
  float F = s.f0 + (1.0 - s.f0)*pow(1.0 - VoH, 5.0);
  vec3 spec = vec3(min(D_GGX(NoH, a)*V_Smith(NoV, max(NoLc,1e-3), a)*F, 40.0)) * NoLc;
  vec3 c = (s.albedo*diffW*(1.0-F) + spec*3.14159265) * radiance;
  // light transmitted through thin parts (leaves, ant legs, soldier heads)
  float back = max(-NoL, 0.0)*0.75 + pow(max(dot(-V, L), 0.0), 6.0)*0.9;
  c += s.trans * back * radiance;
  return c;
}

vec3 shadeSurf(Surf s, vec3 P, vec3 N, vec3 Ng, vec3 V, float selfVis){
  vec3 col = vec3(0.0);
  float vis = canopyLight(P) * selfVis;
  if (dot(uSunColor, vec3(1.0)) > 0.001) {
    float sh = sunShadow(P, dot(Ng, uSunDir) >= 0.0 ? Ng : -Ng);
    col += brdf(s, N, V, uSunDir, uSunColor * (vis*sh));
  }
  float NoV = max(dot(N, V), 1e-3);
  // ambient: hemisphere irradiance plus a rough environment reflection
  col += s.albedo * hemiIrr(N) * s.ao;
  vec3 R = reflect(-V, N);
  float Fa = s.f0 + (max(1.0 - s.rough, s.f0) - s.f0)*pow(1.0 - NoV, 5.0);
  col += envRadiance(R, s.rough) * Fa * s.ao * clamp(1.15 - s.rough, 0.0, 1.0);
  col += s.sheen * pow(1.0 - NoV, 3.0) * (hemiIrr(N)*1.4 + uSunColor*vis*0.16) * s.ao;
  col += s.trans * uSkyAmb * 0.22 * s.ao;
  for (int i = 0; i < NPOINT; i++) {
    if (i >= uPtCount) break;
    vec3 Lv = uPtPos[i].xyz - P; float d2 = dot(Lv, Lv); float r = uPtPos[i].w;
    if (d2 >= r*r) continue;
    float w = 1.0 - d2/(r*r);
    float att = w*w / (1.0 + d2*0.6);
    col += brdf(s, N, V, Lv*inversesqrt(d2 + 1e-5), uPtCol[i]*att) * mix(1.0, s.ao, 0.6);
  }
  if (uCavity.x > 0.001) {
    float deep = smoothstep(0.1, 0.95, uCavity.y - P.z);
    float inWin = smoothstep(1.1, 0.92, length((P.xy - uCavityWin.xy)/uCavityWin.zw));
    col += (min(s.albedo, vec3(0.2))*vec3(3.3, 1.65, 0.55) + vec3(0.0075, 0.0032, 0.0008)) * (uCavity.x*deep*inWin*(0.3 + 0.7*min(s.ao, 1.0)));
  }
  return col;
}`;

const DEPTH_FRAG = /* glsl */`void main(){ gl_FragColor = vec4(1.0); }`;

// Shared lighting uniforms. Materials spread these in, so one update affects every surface.
const shadowRT = new THREE.WebGLRenderTarget(CFG.shadow, CFG.shadow, { depthBuffer: true });
shadowRT.depthTexture = new THREE.DepthTexture(CFG.shadow, CFG.shadow, THREE.FloatType);
shadowRT.depthTexture.compareFunction = THREE.LessEqualCompare;
shadowRT.depthTexture.minFilter = THREE.LinearFilter;
shadowRT.depthTexture.magFilter = THREE.LinearFilter;

const LU = {
  uSunDir: { value: V3(0.3, 0.8, -0.5).normalize() },
  uSunColor: { value: V3(4, 3.6, 3) },
  uSkyAmb: { value: V3(0.4, 0.55, 0.5) },
  uGroundAmb: { value: V3(0.12, 0.1, 0.06) },
  uEnvSky: { value: V3(2.5, 3, 2.6) },
  uEnvCanopy: { value: V3(0.1, 0.18, 0.07) },
  uDapple: { value: new THREE.Vector4(0.12, 0.5, 0.1, 0.8) },
  uDappleOfs: { value: new THREE.Vector4(0, 0, 40, 0) },
  uShadowMap: { value: shadowRT.depthTexture },
  uShadowMat: { value: new THREE.Matrix4() },
  uShadowParams: { value: new THREE.Vector4(1.4 / CFG.shadow, 0.0006, 1, 0.025) },
  uPtPos: { value: Array.from({ length: 20 }, () => new THREE.Vector4()) },
  uPtCol: { value: Array.from({ length: 20 }, () => V3()) },
  uPtCount: { value: 0 },
  uCavity: { value: new THREE.Vector4() },
  uCavityWin: { value: new THREE.Vector4(0, 0, 1, 1) },
};
const uTimeU = { value: 0 };

const shadowCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 200);
function setShadowFrustum(center, halfSize, depth = 90) {
  const d = LU.uSunDir.value;
  shadowCam.left = -halfSize; shadowCam.right = halfSize; shadowCam.top = halfSize; shadowCam.bottom = -halfSize;
  shadowCam.near = 0.5; shadowCam.far = depth * 2;
  shadowCam.position.set(center.x + d.x * depth, center.y + d.y * depth, center.z + d.z * depth);
  shadowCam.up.set(0, Math.abs(d.y) > 0.98 ? 0 : 1, Math.abs(d.y) > 0.98 ? 1 : 0);
  shadowCam.lookAt(center.x, center.y, center.z);
  shadowCam.updateProjectionMatrix(); shadowCam.updateMatrixWorld(true);
  LU.uShadowMat.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
    .multiply(shadowCam.projectionMatrix).multiply(shadowCam.matrixWorldInverse);
}
// Depth-only pass: every mesh that casts shadows carries userData.depthMat (same vertex animation).
function renderShadows(scene) {
  const swapped = [], hidden = [];
  scene.traverse(o => {
    if (!o.isMesh || !o.visible) return;
    if (o.userData.depthMat) { swapped.push([o, o.material]); o.material = o.userData.depthMat; }
    else { hidden.push(o); o.visible = false; }
  });
  renderer.setRenderTarget(shadowRT);
  renderer.clear(true, true, false);
  renderer.render(scene, shadowCam);
  for (const [o, m] of swapped) o.material = m;
  for (const o of hidden) o.visible = true;
}

// Standard lit material with optional custom vertex code. depthMat shares the vertex shader.
function litMaterial({ vert, frag, uniforms = {}, defines = {}, side = THREE.FrontSide, extra = {} }) {
  const u = { ...LU, uTime: uTimeU, ...uniforms };
  return new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: frag, uniforms: u, defines, side, ...extra });
}
function depthMaterial(vert, uniforms = {}, defines = {}, side = THREE.DoubleSide, frag = DEPTH_FRAG) {
  return new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: frag, uniforms: { uTime: uTimeU, ...uniforms }, defines: { DEPTH_PASS: 1, ...defines }, side, colorWrite: false });
}
