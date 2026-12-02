// ---------------------------------------------------------------------------
// Deferred lighting (G-buffer -> linear HDR), ambient occlusion and
// screen-space reflections for wet surfaces.
// ---------------------------------------------------------------------------
const GLSL_GBUF_READ = `
uniform sampler2D uG0, uG1, uG2, uGDepth;
uniform mat4 uInvViewProj, uViewMat, uProjMat;
uniform vec3 uCamPos;
vec3 worldFromDepth(vec2 uv, float d){ vec4 p = uInvViewProj*vec4(uv*2.0-1.0, d*2.0-1.0, 1.0); return p.xyz/p.w; }
`;

const FS_AO = GLSL_COMMON + GLSL_GBUF_READ + `
out vec4 o; uniform vec2 uRes; uniform float uSubSample; uniform float uSamples; uniform float uProjScale;
void main(){
  float d = textureLod(uGDepth, vUv, 0.0).r;
  if(d >= 1.0){ o = vec4(1.0, 1e5, 0.0, 1.0); return; }
  vec3 P = worldFromDepth(vUv, d); vec3 N = normalize(textureLod(uG1, vUv, 0.0).xyz);
  float vz = -(uViewMat*vec4(P,1.0)).z;
  float radius = clamp(vz*0.045, 0.22, 0.95);
  float rpx = radius*uProjScale/vz;
  float rot = ign(gl_FragCoord.xy + uSubSample*vec2(5.588,5.588))*TAU + uSubSample*2.39996;
  float occ = 0.0; int n = int(uSamples);
  for(int i=0;i<n;i++){
    float a = float(i)*2.39996323 + rot; float r = (float(i)+0.6)/float(n); r = r*r*0.85+0.15*r;
    vec2 uv = vUv + vec2(cos(a), sin(a))*max(r*rpx, 1.5)/uRes;
    float sd = textureLod(uGDepth, uv, 0.0).r; if(sd>=1.0) continue;
    vec3 v = worldFromDepth(uv, sd) - P; float l2 = dot(v,v);
    float c = dot(N, v)/sqrt(l2+1e-5);
    occ += max(0.0, c - 0.13)*max(0.0, 1.0 - l2/(radius*radius*1.6));
  }
  float ao = clamp(1.0 - occ*2.35/float(n), 0.0, 1.0);
  o = vec4(pow(ao, 1.35), vz, 0.0, 1.0);
}`;

const FS_AOBLUR = `
out vec4 o; uniform sampler2D uTex; uniform vec2 uDir;
void main(){
  vec2 c = textureLod(uTex, vUv, 0.0).rg; float sum = c.r*1.0, w = 1.0;
  for(int i=-5;i<=5;i++){ if(i==0) continue; vec2 s = textureLod(uTex, vUv + uDir*float(i), 0.0).rg;
    float k = exp(-float(i*i)/16.0)*max(0.0, 1.0 - abs(s.g-c.g)/(0.045*c.g+0.06)); sum += s.r*k; w += k; }
  o = vec4(sum/w, c.g, 0.0, 1.0);
}`;

const FS_LIGHT = GLSL_COMMON + GLSL_ATM + GLSL_SKY + GLSL_NIGHT + GLSL_GBUF_READ + GLSL_SHADOW + GLSL_CLOUDSHADOW + GLSL_LIGHTS + GLSL_BRDF + GLSL_IBL + `
out vec4 o;
uniform sampler2D uAO, uNoiseTex;
uniform vec2 uOceanOrigin;
uniform vec3 uKeyDir, uKeyColor, uSunDiskE, uBoltDir, uBoltLight;
uniform float uTime;
uniform vec3 uRoomAmb[8];
uniform float uReflPass, uHasSky;
uniform sampler2D uTransLUT;
vec3 skyPixel(vec3 dir){
  vec3 d = dir;
  vec4 cl = textureLod(uCloudDome, domeUV(vec3(d.x, max(d.y,0.0015), d.z)), 0.0);
  vec3 base = skyAtmos(d.y < 0.0 ? normalize(vec3(d.x, 0.0015, d.z)) : d);
  vec3 col = base*cl.a + cl.rgb;
  float vis = cl.a*clamp(d.y*30.0, 0.0, 1.0);
  // sun disk with limb darkening
  float cs = dot(d, uSunDir); float R = 0.0056;
  float ang = acos(clamp(cs,-1.0,1.0));
  if(ang < R*1.3){ float q = clamp(ang/R,0.0,1.0); float limb = 1.0 - 0.55*(1.0-sqrt(max(0.0,1.0-q*q)));
    col += uSunDiskE*limb*(1.0-smoothstep(R-uPixelAngle, R+uPixelAngle, ang))*vis*cl.a; }
  if(uStarVis > 0.001){
    vec3 night = (starField(d, uTime)*0.055 + milkyWay(d)*0.0022)*uStarVis*smoothstep(0.0,0.12,d.y);
    vec4 md = moonDisk(d);
    col += night*vis*cl.a*(1.0-md.a);
  }
  vec4 m = moonDisk(d);
  if(m.a > 0.0) col += m.rgb*uMoonTrans*m.a*vis*cl.a*mix(0.35, 1.0, uStarVis);
  return col;
}
void main(){
  float depth = textureLod(uGDepth, vUv, 0.0).r;
  vec3 P = worldFromDepth(vUv, min(depth, 0.9999999));
  vec3 V = normalize(uCamPos - P);
  if(depth >= 1.0){
    gl_FragDepth = 1.0;
    if(uHasSky < 0.5){ o = vec4(0.0); return; }
    vec3 far = worldFromDepth(vUv, 0.5);
    o = vec4(skyPixel(normalize(far - uCamPos)), 1.0); return;
  }
  gl_FragDepth = depth;
  vec4 g0 = textureLod(uG0, vUv, 0.0), g1 = textureLod(uG1, vUv, 0.0), g2 = textureLod(uG2, vUv, 0.0);
  vec3 albedo = g0.rgb*g0.rgb; float rough = g0.a;
  vec3 N = normalize(g1.xyz);
  float metal = clamp(g1.a, 0.0, 1.0), translucency = clamp(-g1.a, 0.0, 1.0);
  float roomF = floor(g2.a); int room = int(roomF); float baked = clamp((g2.a - roomF - 0.125)/0.75, 0.0, 1.0);
  float ssao = uReflPass > 0.5 ? 1.0 : textureLod(uAO, vUv, 0.0).r;
  float ao = ssao*(1.0 - baked);
  if(dot(N,V) < 0.03) N = normalize(N + V*(0.03 - dot(N,V)));
  float NoV = max(dot(N,V), 1e-3);
  vec3 f0 = mix(vec3(0.04), albedo, metal);
  float rot = ign(gl_FragCoord.xy + uSubSample*vec2(5.588,5.588))*TAU + uSubSample*2.39996;
  vec3 col = g2.rgb;
  // key light: sun, moon or lightning - hard or soft shadows from the same cascades
  if(room > 0) gShadowMaxR = 0.035;
  float sh = keyShadow(P, N, rot, 14);
  float cs = room == 0 ? cloudShadowAt(P, uKeyDir) : 1.0;
  vec3 keyE = uKeyColor*sh*cs;
  // below the surface sunlight arrives filtered and focused into moving caustics
  float wet_ = room == 0 ? 1.0 - smoothstep(-0.9, 0.0, P.y) : 0.0;
  vec3 waterT = vec3(1.0);
  if(wet_ > 0.0){
    float depthW = max(-P.y, 0.0);
    vec2 q = P.xz - uKeyDir.xz*(P.y/max(uKeyDir.y,0.3)) + uOceanOrigin;
    float a = textureLod(uNoiseTex, q/9.0 + uTime*vec2(0.043,0.027), 0.0).b, b = textureLod(uNoiseTex, q/6.1 - uTime*vec2(0.036,0.052), 0.0).b;
    float c = pow(clamp(1.0 - abs(a-b)*4.0, 0.0, 1.0), 4.0);
    waterT = mix(vec3(1.0), exp(-vec3(0.34,0.075,0.062)*(depthW*1.3+0.5)), wet_);
    keyE *= waterT*mix(1.0, 0.45 + 2.6*c*exp(-depthW*0.16), wet_);
  }
  col += brdfLight(N, V, uKeyDir, albedo, max(rough, 0.05), metal, keyE)*mix(1.0, ao, 0.35);
  if(translucency > 0.001){
    // sailcloth lit from behind: look for occluders beyond the cloth itself
    float bsh = keyShadow(P + uKeyDir*0.55, uKeyDir, rot, 8);
    float back = max(dot(-N, uKeyDir), 0.0);
    float fwd = 0.75 + 1.9*pow(max(dot(-V, uKeyDir), 0.0), 5.0);
    col += albedo*vec3(1.05,0.97,0.82)*uKeyColor*cs*bsh*back*fwd*translucency/PI*0.85;
  }
  if(room == 0){
    float skyVis = ao;
    vec3 irr = shIrradiance(N)*waterT;
    col += albedo*(1.0-metal)*irr/PI*skyVis;
    if(wet_ > 0.0){ vec3 upw = (shIrradiance(vec3(0.0,1.0,0.0)) + uKeyColor*max(uKeyDir.y,0.1))*vec3(0.10,0.40,0.46)/PI*exp(min(P.y,0.0)*0.12);
      col += mix(albedo, vec3(luma(albedo))*0.6+albedo*0.8, metal)*upw*wet_*(0.65 - 0.25*N.y)*ao; }
    if(translucency > 0.001) col += albedo*shIrradiance(-N)/PI*translucency*0.55;
    vec3 R = reflect(-V, N);
    R = normalize(mix(R, N, rough*rough));
    vec3 pref = envRadiance(R, rough);
    float specOcc = clamp(pow(NoV + ao, exp2(-16.0*rough-1.0)) - 1.0 + ao, 0.0, 1.0);
    col += pref*envBRDF(f0, rough, NoV)*specOcc;
    // fill from a nearby lightning stroke arriving from the whole lit cloud base
    col += albedo*uBoltLight*(0.022 + 0.022*max(N.y,0.0))*ao;
  } else {
    vec3 amb = uRoomAmb[room];
    float hemi = 0.72 + 0.28*N.y;
    col += albedo*(1.0-metal)*amb*hemi*ao;
    col += amb*envBRDF(f0, rough, NoV)*ao*1.2;
    col += albedo*uBoltLight*0.006*ao;
  }
  for(int i=0;i<uNumLights;i++){
    float lroom = uLightMeta[i].x;
    if(lroom > -0.5 && abs(lroom - roomF) > 0.5) continue;
    vec3 d = uLightPos[i].xyz - P; float d2 = dot(d,d); float rg = uLightPos[i].w;
    if(d2 > rg*rg) continue;
    float dl = sqrt(d2); vec3 L = d/max(dl,1e-4);
    float msk = lightMask(i, -d); if(msk <= 0.0) continue;
    float sz = uLightMeta[i].z;
    vec3 E = uLightCol[i].rgb*lightAtten(d2, sz, rg)*msk;
    float NoL = dot(N,L);
    if(NoL <= 0.0 && translucency <= 0.001) continue;
    float s = 1.0;
    if(uLightMeta[i].y > -0.5 && uReflPass < 0.5) s = pointShadow(int(uLightMeta[i].y), uLightPos[i].xyz, P, N, rot);
    float wrapAO = mix(1.0, ao, 0.55);
    col += brdfLight(N, V, L, albedo, clamp(rough + sz/(dl+0.5)*0.18, 0.06, 1.0), metal, E)*s*wrapAO;
    if(translucency > 0.001 && NoL < 0.0) col += albedo*vec3(1.0,0.93,0.78)*E*(-NoL)*translucency*s/PI*0.8;
    // warm bounce off nearby surfaces
    col += albedo*(1.0-metal)*E*0.018*ao;
  }
  o = vec4(max(col, vec3(0.0)), 1.0);
}`;

const FS_SSR = GLSL_COMMON + GLSL_GBUF_READ + GLSL_BRDF + GLSL_IBL + `
out vec4 o; uniform sampler2D uColor, uAO; uniform vec2 uRes; uniform float uSubSample, uSteps;
void main(){
  vec4 base = textureLod(uColor, vUv, 0.0);
  o = base;
  float depth = textureLod(uGDepth, vUv, 0.0).r; if(depth >= 1.0) return;
  vec4 g0 = textureLod(uG0, vUv, 0.0); float rough = g0.a; if(rough > 0.34) return;
  vec4 g1 = textureLod(uG1, vUv, 0.0), g2 = textureLod(uG2, vUv, 0.0);
  if(g2.a >= 1.0) return;
  vec3 P = worldFromDepth(vUv, depth), N = normalize(g1.xyz), V = normalize(uCamPos-P);
  float NoV = max(dot(N,V),0.02);
  vec3 R = reflect(-V,N);
  float jit = ign(gl_FragCoord.xy + uSubSample*vec2(13.0,71.0));
  float t = 0.07, stepL = 0.09; vec2 hit = vec2(-1.0);
  float prevT = 0.0;
  for(float i=0.0;i<uSteps;i+=1.0){
    float tt = t + stepL*jit;
    vec3 q = P + N*0.02 + R*tt;
    vec4 cq = uProjMat*uViewMat*vec4(q,1.0); if(cq.w <= 0.05) break;
    vec3 ndc = cq.xyz/cq.w; vec2 uv = ndc.xy*0.5+0.5;
    if(uv.x<0.0||uv.x>1.0||uv.y<0.0||uv.y>1.0) break;
    float sd = textureLod(uGDepth, uv, 0.0).r;
    if(sd < 1.0){
      float sz = -(uViewMat*vec4(worldFromDepth(uv,sd),1.0)).z, qz = -(uViewMat*vec4(q,1.0)).z;
      float diff = qz - sz;
      if(diff > 0.02 && diff < 0.35 + stepL*1.5){ hit = uv; break; }
    }
    prevT = t; t += stepL; stepL *= 1.16;
  }
  if(hit.x < 0.0) return;
  vec2 e = smoothstep(vec2(0.0), vec2(0.08), hit)*(1.0-smoothstep(vec2(0.92), vec2(1.0), hit));
  float w = e.x*e.y*(1.0 - smoothstep(0.2, 0.34, rough))*textureLod(uAO, vUv, 0.0).r;
  float metal = clamp(g1.a,0.0,1.0); vec3 albedo = g0.rgb*g0.rgb;
  vec3 f0 = mix(vec3(0.04), albedo, metal);
  vec3 pref = envRadiance(normalize(mix(R,N,rough*rough)), rough);
  vec3 refl = textureLod(uColor, hit, 0.0).rgb;
  o = vec4(max(base.rgb + (refl - pref)*envBRDF(f0, rough, NoV)*w, vec3(0.0)), base.a);
}`;

class GBuffer {
  constructor(w, h) {
    this.rt = makeRT(w, h, { count: 3, nearest: true, types: [THREE.UnsignedByteType, THREE.HalfFloatType, THREE.HalfFloatType], depthTex: true });
  }
  get textures() { return this.rt.textures; }
  get depth() { return this.rt.depthTexture; }
  bindTo(uni) { uni.uG0.value = this.rt.textures[0]; uni.uG1.value = this.rt.textures[1]; uni.uG2.value = this.rt.textures[2]; uni.uGDepth.value = this.rt.depthTexture; }
}

function makeGbufUniforms() {
  return { uG0: { value: null }, uG1: { value: null }, uG2: { value: null }, uGDepth: { value: null }, uInvViewProj: { value: new THREE.Matrix4() }, uViewMat: { value: new THREE.Matrix4() }, uProjMat: { value: new THREE.Matrix4() } };
}
function setCamUniforms(uni, cam) {
  uni.uViewMat.value.copy(cam.matrixWorldInverse);
  uni.uProjMat.value.copy(cam.projectionMatrix);
  uni.uInvViewProj.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).invert();
}
