
// ------------------------------------------------------------------------------------------
// Atmosphere: procedural noise volumes, physically based sky, volumetric clouds + god rays
// ------------------------------------------------------------------------------------------
const fsQuadGeo = new THREE.PlaneGeometry(2, 2);
const orthoCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
function runShader(mat, target, layer) {
  const sc = new THREE.Scene(); const m = new THREE.Mesh(fsQuadGeo, mat); m.frustumCulled = false; sc.add(m);
  renderer.setRenderTarget(target, layer); renderer.render(sc, orthoCam); renderer.setRenderTarget(null);
}
const FS_VERT = /* glsl */`varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

// ---- tileable noise volumes (GPU generated, hash-based, deterministic) ----------------------
const NOISE_GEN_GLSL = /* glsl */`
precision highp float;
varying vec2 vUv;
uniform float uZ; uniform float uSize; uniform int uKind;
vec3 hash33(vec3 p3){ p3 = fract(p3*vec3(.1031,.1030,.0973)); p3 += dot(p3,p3.yxz+33.33); return fract((p3.xxy+p3.yxx)*p3.zyx); }
vec3 grad(vec3 i, float per){ return normalize(hash33(mod(i, per) + 0.5) * 2.0 - 1.0); }
float perlinT(vec3 p, float per){
  vec3 i = floor(p), f = fract(p); vec3 u = f*f*f*(f*(f*6.0-15.0)+10.0);
  float n000 = dot(grad(i, per), f);
  float n100 = dot(grad(i+vec3(1,0,0), per), f-vec3(1,0,0));
  float n010 = dot(grad(i+vec3(0,1,0), per), f-vec3(0,1,0));
  float n110 = dot(grad(i+vec3(1,1,0), per), f-vec3(1,1,0));
  float n001 = dot(grad(i+vec3(0,0,1), per), f-vec3(0,0,1));
  float n101 = dot(grad(i+vec3(1,0,1), per), f-vec3(1,0,1));
  float n011 = dot(grad(i+vec3(0,1,1), per), f-vec3(0,1,1));
  float n111 = dot(grad(i+vec3(1,1,1), per), f-vec3(1,1,1));
  return mix(mix(mix(n000,n100,u.x), mix(n010,n110,u.x), u.y), mix(mix(n001,n101,u.x), mix(n011,n111,u.x), u.y), u.z);
}
float worleyT(vec3 p, float per){
  vec3 i = floor(p), f = fract(p); float md = 1.0;
  for (int z=-1; z<=1; z++) for (int y=-1; y<=1; y++) for (int x=-1; x<=1; x++) {
    vec3 g = vec3(x,y,z); vec3 o = hash33(mod(i+g, per) + 7.31); vec3 r = g + o - f; md = min(md, dot(r,r)); }
  return 1.0 - sqrt(md);
}
float remap(float v, float a, float b, float c, float d){ return c + (v-a)/(b-a)*(d-c); }
void main(){
  vec3 p = vec3(vUv, (uZ + 0.5) / uSize);
  if (uKind == 0) {
    float pf = 0.0, a = 0.5, fr = 4.0;
    for (int o=0;o<5;o++){ pf += a*perlinT(p*fr, fr); fr*=2.0; a*=0.5; }
    pf = clamp(pf*0.7 + 0.5, 0.0, 1.0);
    float w1 = worleyT(p*4.0, 4.0), w2 = worleyT(p*8.0, 8.0), w3 = worleyT(p*16.0, 16.0), w4 = worleyT(p*32.0, 32.0);
    float wf = w1*0.625 + w2*0.25 + w3*0.125;
    float pw = clamp(remap(pf, wf - 1.0, 1.0, 0.0, 1.0), 0.0, 1.0);
    gl_FragColor = vec4(pw, w2, w3, w4);
  } else {
    float w1 = worleyT(p*2.0, 2.0), w2 = worleyT(p*4.0, 4.0), w3 = worleyT(p*8.0, 8.0);
    gl_FragColor = vec4(w1, w2, w3, 1.0);
  }
}`;
function makeNoise3D(size, kind) {
  const rt = new THREE.WebGL3DRenderTarget(size, size, size, { type: THREE.UnsignedByteType, format: THREE.RGBAFormat, depthBuffer: false });
  const tex = rt.texture;
  tex.wrapS = tex.wrapT = tex.wrapR = THREE.RepeatWrapping; tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.generateMipmaps = false;
  const mat = new THREE.ShaderMaterial({ vertexShader: FS_VERT, fragmentShader: NOISE_GEN_GLSL, uniforms: { uZ: { value: 0 }, uSize: { value: size }, uKind: { value: kind } } });
  for (let z = 0; z < size; z++) { mat.uniforms.uZ.value = z; runShader(mat, rt, z); }
  return tex;
}
function makeWeather(size = 512) {
  const rt = new THREE.WebGLRenderTarget(size, size, { type: THREE.UnsignedByteType, depthBuffer: false });
  rt.texture.wrapS = rt.texture.wrapT = THREE.RepeatWrapping; rt.texture.minFilter = THREE.LinearFilter;
  const mat = new THREE.ShaderMaterial({ vertexShader: FS_VERT, fragmentShader: /* glsl */`
    precision highp float; varying vec2 vUv;
    vec2 h22(vec2 p){ vec3 p3 = fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); p3 += dot(p3,p3.yzx+33.33); return fract((p3.xx+p3.yz)*p3.zy); }
    float vn(vec2 p, float per){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.0-2.0*f);
      float a=h22(mod(i,per)).x, b=h22(mod(i+vec2(1,0),per)).x, c=h22(mod(i+vec2(0,1),per)).x, d=h22(mod(i+vec2(1,1),per)).x;
      return mix(mix(a,b,u.x), mix(c,d,u.x), u.y); }
    float wor(vec2 p, float per){ vec2 i=floor(p), f=fract(p); float md=1.0; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y); vec2 o=h22(mod(i+g,per)+3.7); vec2 r=g+o-f; md=min(md,dot(r,r)); } return sqrt(md); }
    void main(){
      vec2 p = vUv; float f = 0.0, a = 0.5, fr = 5.0;
      for (int o=0;o<6;o++){ f += a*vn(p*fr, fr); fr*=2.0; a*=0.5; }
      float w = 1.0 - wor(p*7.0, 7.0);
      float cov = clamp(f*1.25 - 0.18 + w*0.25, 0.0, 1.0);
      float g = 0.0; a = 0.5; fr = 3.0; for (int o=0;o<4;o++){ g += a*vn(p*fr + 9.1, fr); fr*=2.0; a*=0.5; }
      gl_FragColor = vec4(cov, g, w, 1.0);
    }` });
  runShader(mat, rt);
  return rt.texture;
}

// ---- physically based sky (Rayleigh + Mie + ozone single scattering) --------------------------
const ATMO_GLSL = /* glsl */`
const float PI_A = 3.14159265;
const float RE = 6360e3, RA = 6420e3;
const vec3 BR = vec3(5.8e-6, 13.5e-6, 33.1e-6);
const float BM = 2.4e-5;
const vec3 BO = vec3(0.650e-6, 1.881e-6, 0.085e-6);
const float HR = 8000.0, HM = 1200.0;
const float SUN_I = 20.0;
const float CAM_ALT = 2300.0;
vec2 raySphere(vec3 ro, vec3 rd, float r){ float b = dot(ro, rd); float c = dot(ro,ro) - r*r; float d = b*b - c; if (d < 0.0) return vec2(-1.0); d = sqrt(d); return vec2(-b - d, -b + d); }
vec3 atmoDens(float h){ return vec3(exp(-h/HR), exp(-h/HM), max(0.0, 1.0 - abs(h - 25000.0)/15000.0)); }
vec3 transToSun(vec3 p, vec3 sd){
  vec2 t = raySphere(p, sd, RA); float L = t.y; float ds = L/10.0; vec3 od = vec3(0.0);
  vec2 g = raySphere(p, sd, RE); if (g.x > 0.0) return vec3(0.0);
  for (int i=0;i<10;i++){ vec3 q = p + sd*(ds*(float(i)+0.5)); od += atmoDens(length(q)-RE)*ds; }
  return exp(-(BR*od.x + BM*1.11*od.y + BO*od.z));
}
vec3 skyRadiance(vec3 rd, vec3 sd){
  vec3 ro = vec3(0.0, RE + CAM_ALT, 0.0);
  vec2 ta = raySphere(ro, rd, RA); vec2 tg = raySphere(ro, rd, RE);
  float tmax = ta.y; bool ground = tg.x > 0.0; if (ground) tmax = tg.x;
  const int NS = 40;
  float ds = tmax/float(NS); vec3 sumR = vec3(0.0), sumM = vec3(0.0); vec3 od = vec3(0.0);
  float mu = dot(rd, sd);
  for (int i=0;i<NS;i++){
    vec3 p = ro + rd*(ds*(float(i)+0.5)); vec3 d = atmoDens(length(p)-RE)*ds; od += d;
    vec3 T = transToSun(p, sd) * exp(-(BR*od.x + BM*1.11*od.y + BO*od.z));
    sumR += T*d.x; sumM += T*d.y;
  }
  float pr = 3.0/(16.0*PI_A)*(1.0+mu*mu);
  float g = 0.78; float pm = 3.0/(8.0*PI_A)*((1.0-g*g)*(1.0+mu*mu))/((2.0+g*g)*pow(max(1.0+g*g-2.0*g*mu, 1e-4), 1.5));
  vec3 L = SUN_I * (sumR*BR*pr + sumM*BM*pm);
  if (ground) { vec3 Tg = exp(-(BR*od.x + BM*1.11*od.y + BO*od.z)); L += Tg * vec3(0.02, 0.03, 0.045) * SUN_I * max(sd.y, 0.0) * 0.4; }
  return L;
}
// equirect mapping with extra resolution near the horizon
vec2 dirToSkyUv(vec3 d){ float az = atan(d.x, -d.z); float el = asin(clamp(d.y, -1.0, 1.0)); float v = 0.5 + 0.5*sign(el)*sqrt(abs(el)/(PI_A*0.5)); return vec2(az/(2.0*PI_A) + 0.5, v); }
vec3 skyUvToDir(vec2 uv){ float az = (uv.x - 0.5)*2.0*PI_A; float s = (uv.y - 0.5)*2.0; float el = sign(s)*s*s*PI_A*0.5; return vec3(cos(el)*sin(az), sin(el), -cos(el)*cos(az)); }
`;
function makeSkyLUT() {
  const rt = new THREE.WebGLRenderTarget(1024, 512, { type: THREE.HalfFloatType, depthBuffer: false });
  rt.texture.wrapS = THREE.RepeatWrapping; rt.texture.minFilter = THREE.LinearFilter;
  const mat = new THREE.ShaderMaterial({ vertexShader: FS_VERT, uniforms: { uSun: { value: SUN_DIR } }, fragmentShader: `precision highp float; varying vec2 vUv; uniform vec3 uSun; ${ATMO_GLSL}
    void main(){ vec3 d = skyUvToDir(vUv); gl_FragColor = vec4(skyRadiance(d, uSun), 1.0); }` });
  runShader(mat, rt);
  return rt.texture;
}
// JS mirror for the sun colour (directional light) at the whale's altitude
function sunTransmittanceJS() {
  const RE = 6360e3, RA = 6420e3, BR = [5.8e-6, 13.5e-6, 33.1e-6], BM = 2.4e-5, BO = [0.65e-6, 1.881e-6, 0.085e-6];
  const p = [0, RE + 2300, 0], d = [SUN_DIR.x, SUN_DIR.y, SUN_DIR.z];
  const b = p[0] * d[0] + p[1] * d[1] + p[2] * d[2], c = p[0] ** 2 + p[1] ** 2 + p[2] ** 2 - RA * RA;
  const L = -b + Math.sqrt(b * b - c);
  const N = 400; const ds = L / N; let od = [0, 0, 0];
  for (let i = 0; i < N; i++) {
    const q = [p[0] + d[0] * ds * (i + 0.5), p[1] + d[1] * ds * (i + 0.5), p[2] + d[2] * ds * (i + 0.5)];
    const h = Math.hypot(...q) - RE;
    od[0] += Math.exp(-h / 8000) * ds; od[1] += Math.exp(-h / 1200) * ds; od[2] += Math.max(0, 1 - Math.abs(h - 25000) / 15000) * ds;
  }
  return [0, 1, 2].map(k => Math.exp(-(BR[k] * od[0] + BM * 1.11 * od[1] + BO[k] * od[2])));
}
const SUN_T = sunTransmittanceJS();
const SUN_COLOR = new THREE.Color(SUN_T[0], SUN_T[1], SUN_T[2]);
const SUN_LUM = 0.2126 * SUN_T[0] + 0.7152 * SUN_T[1] + 0.0722 * SUN_T[2];

// ---- clouds -------------------------------------------------------------------------------
const CLOUD_GLSL = /* glsl */`
precision highp sampler3D;
uniform sampler3D tNoiseA; uniform sampler3D tNoiseB; uniform sampler2D tWeather;
uniform vec3 uSunDir; uniform vec3 uSunCol; uniform vec3 uAmbTop; uniform vec3 uAmbBot;
uniform float uWind; uniform float uTime;
uniform sampler2D tShadow; uniform mat4 uShadowMat; uniform float uShadowOn;
uniform vec4 uFlash; uniform vec3 uFlashCol; uniform vec4 uFlash2;
const float SEA_BOT = ${SEA_BOT.toFixed(1)}, SEA_TOP = ${SEA_TOP.toFixed(1)};
const float STORM_X0 = ${STORM_X0.toFixed(1)}, STORM_Z0 = ${STORM_Z0.toFixed(1)};
float remap(float v, float a, float b, float c, float d){ return c + (v-a)/(b-a)*(d-c); }
float unpackD(vec4 v){ const vec4 UnpackFactors = vec4(1.0/(256.0*256.0*256.0), 1.0/(256.0*256.0), 1.0/256.0, 1.0) * (255.0/256.0); return dot(v, UnpackFactors); }
float whaleShadow(vec3 p){
  if (uShadowOn < 0.5) return 1.0;
  vec4 sc = uShadowMat * vec4(p, 1.0);
  if (sc.x < 0.0 || sc.x > 1.0 || sc.y < 0.0 || sc.y > 1.0 || sc.z > 1.0 || sc.z < 0.0) return 1.0;
  float s = 0.0; float tx = 1.0/2048.0;
  for (int i=-1;i<=1;i++) for (int j=-1;j<=1;j++) s += step(sc.z - 0.0015, unpackD(texture2D(tShadow, sc.xy + vec2(i,j)*tx)));
  return s/9.0;
}
float seaDensity(vec3 q, float lod){
  float h = (q.y - SEA_BOT) / (SEA_TOP - SEA_BOT);
  if (h < 0.0 || h > 1.0) return 0.0;
  vec4 w = texture2D(tWeather, q.xz / 30000.0);
  vec4 w2 = texture2D(tWeather, q.xz / 6500.0 + 0.31);
  float cov = clamp(w.r * 0.80 + 0.28 + (w2.r - 0.5)*0.45, 0.0, 1.0);
  float topH = mix(0.36, 1.0, smoothstep(0.2, 0.85, w.g*0.55 + w2.g*0.6));
  float grad = smoothstep(0.0, 0.12, h) * smoothstep(topH, topH*0.40, h);
  vec4 n = texture(tNoiseA, q / 2300.0);
  float fbmW = n.g*0.625 + n.b*0.25 + n.a*0.125;
  float base = remap(n.r, fbmW - 1.0, 1.0, 0.0, 1.0);
  base = remap(base * grad, 1.0 - cov, 1.0, 0.0, 1.0);
  // continuous low stratus deck: gaps in the sea open onto a darker, self-shadowed undercast
  float deck = smoothstep(0.0, 0.03, h) * smoothstep(0.17, 0.05, h) * (0.55 + 0.45*n.r);
  base = max(base, deck);
  if (base <= 0.0) return 0.0;
  if (lod < 0.5) {
    vec3 d = texture(tNoiseB, q / 330.0 + vec3(uTime*0.002, uTime*0.004, 0.0)).rgb;
    float det = d.r*0.625 + d.g*0.25 + d.b*0.125;
    float md = mix(det, 1.0 - det, clamp(h*3.0, 0.0, 1.0));
    base = remap(base, md*0.42, 1.0, 0.0, 1.0);
  }
  return clamp(base, 0.0, 1.0) * 0.030;
}
float stormFront(vec3 q){ float zc = q.z - STORM_Z0; return STORM_X0 + 0.000045*zc*zc; }
float stormDensity(vec3 q, float lod){
  float h = q.y;
  if (h < SEA_BOT || h > 11500.0) return 0.0;
  float anvil = smoothstep(6000.0, 8800.0, h) * 2400.0 * (1.0 - 0.5*smoothstep(10000.0, 11200.0, h));
  float shelf = exp(-pow((h - 300.0)/650.0, 2.0)) * 650.0;
  vec4 n = texture(tNoiseA, q / 8200.0);
  vec4 n2 = texture(tNoiseA, q / 2900.0 + 0.37);
  float turret = (n.r - 0.5) * 2600.0 + (n2.r - 0.45) * 1100.0;
  float d = q.x - (stormFront(q) - anvil - shelf) + turret;
  if (d < -50.0) return 0.0;
  float top = 11000.0 - 2600.0*n.g;
  float vert = smoothstep(SEA_BOT, SEA_BOT + 400.0, h) * smoothstep(top, top - 1800.0, h);
  float dens = smoothstep(0.0, 700.0, d) * vert;
  if (dens <= 0.0) return 0.0;
  if (lod < 0.5) {
    vec3 dd = texture(tNoiseB, q / 1100.0).rgb; float det = dd.r*0.625 + dd.g*0.25 + dd.b*0.125;
    dens = remap(dens, det*0.55, 1.0, 0.0, 1.0);
  }
  return clamp(dens, 0.0, 1.0) * 0.028;
}
float HG(float mu, float g){ float g2 = g*g; return (1.0-g2) / (4.0*3.14159*pow(max(1.0 + g2 - 2.0*g*mu, 1e-4), 1.5)); }
vec2 slab(float oy, float dy, float y0, float y1){
  if (abs(dy) < 1e-6) return (oy > y0 && oy < y1) ? vec2(0.0, 1e9) : vec2(1e9, -1e9);
  float ta = (y0 - oy)/dy, tb = (y1 - oy)/dy; return vec2(max(min(ta,tb), 0.0), max(ta,tb));
}
vec2 boxHit(vec3 ro, vec3 rd, vec3 bmin, vec3 bmax){
  vec3 inv = 1.0/rd; vec3 t0 = (bmin - ro)*inv, t1 = (bmax - ro)*inv;
  vec3 tmin = min(t0,t1), tmax = max(t0,t1);
  float a = max(max(tmin.x, tmin.y), tmin.z), b = min(min(tmax.x, tmax.y), tmax.z);
  return vec2(max(a, 0.0), b);
}
// returns rgb scatter, a transmittance; tFirst = distance of first cloud contact
vec4 marchClouds(vec3 ro, vec3 rd, float tScene, float jit, int steps, int lsteps, out float tFirst){
  vec3 scat = vec3(0.0); float T = 1.0; tFirst = 1e9;
  vec3 wind = vec3(uWind, 0.0, 0.0);
  vec2 iSea = slab(ro.y, rd.y, SEA_BOT, SEA_TOP);
  vec2 iSt = boxHit(ro + wind, rd, vec3(STORM_X0 - 5200.0, SEA_BOT, -60000.0), vec3(STORM_X0 + 40000.0, 11500.0, 60000.0));
  float tmaxAll = min(tScene, 90000.0);
  iSea.y = min(iSea.y, tmaxAll); iSt.y = min(iSt.y, tmaxAll);
  bool hasSea = iSea.y > iSea.x, hasSt = iSt.y > iSt.x;
  if (!hasSea && !hasSt) return vec4(0.0, 0.0, 0.0, 1.0);
  float t0 = 1e9, t1 = -1e9;
  if (hasSea) { t0 = min(t0, iSea.x); t1 = max(t1, iSea.y); }
  if (hasSt) { t0 = min(t0, iSt.x); t1 = max(t1, iSt.y); }
  float mu = dot(rd, uSunDir);
  float ph1 = mix(HG(mu, 0.82), HG(mu, -0.20), 0.25);
  float ph2 = mix(HG(mu, 0.45), HG(mu, -0.10), 0.3);
  float ph3 = HG(mu, 0.15);
  float t = t0;
  float ds = clamp(t*0.006, 12.0, 300.0);
  t += ds * jit;
  float emptyRun = 0.0;
  for (int i = 0; i < 400; i++) {
    if (i >= steps || t > t1 || T < 0.008) break;
    ds = clamp(t*0.0055, 10.0, 420.0);
    vec3 p = ro + rd*t; vec3 q = p + wind;
    bool inSea = hasSea && t >= iSea.x && t <= iSea.y;
    bool inSt = hasSt && t >= iSt.x && t <= iSt.y;
    float dS = inSea ? seaDensity(q, 0.0) : 0.0;
    float dT = inSt ? stormDensity(q, 0.0) : 0.0;
    float sigma = dS + dT;
    if (sigma > 1e-6) {
      if (emptyRun > 0.0) { t -= ds*0.5; emptyRun = 0.0; p = ro + rd*t; q = p + wind; }
      tFirst = min(tFirst, t);
      bool storm = dT > dS;
      float od = 0.0, lt = 0.0;
      float l0 = storm ? 90.0 : 26.0;
      for (int j = 0; j < 8; j++) {
        if (j >= lsteps) break;
        float st = l0 * pow(2.1, float(j));
        vec3 lq = q + uSunDir*(lt + st*0.5);
        od += (seaDensity(lq, 1.0) + stormDensity(lq, 1.0)) * st;
        lt += st;
      }
      float sh = whaleShadow(p);
      float hf = storm ? clamp((p.y - SEA_BOT)/9000.0, 0.0, 1.0) : clamp((q.y - SEA_BOT)/(SEA_TOP - SEA_BOT), 0.0, 1.0);
      vec3 direct = uSunCol * sh * (exp(-od)*ph1 + 0.5*exp(-od*0.5)*ph2 + 0.25*exp(-od*0.25)*ph3);
      float powder = 1.0 - exp(-sigma * 90.0);
      direct *= mix(1.0, powder*1.6, 0.5*(1.0 - max(mu, 0.0)));
      vec3 amb = mix(uAmbBot, uAmbTop, pow(hf, 0.7));
      if (storm) {
        // the storm's face sits under its own anvil + a cirrus veil: only the high towers keep the sun
        float lit = mix(0.10, 1.0, smoothstep(6500.0, 10500.0, p.y));
        direct *= lit;
        amb *= vec3(0.30, 0.34, 0.42) * mix(0.6, 1.2, hf);
      }
      vec3 fl = uFlashCol * uFlash.w / (1.0 + dot(p - uFlash.xyz, p - uFlash.xyz)*3.0e-6);
      fl += uFlashCol * uFlash2.w / (1.0 + dot(p - uFlash2.xyz, p - uFlash2.xyz)*4.0e-6);
      vec3 S = (direct + amb + fl) * sigma;
      float Ts = exp(-sigma*ds);
      scat += T * (S - S*Ts) / sigma;
      T *= Ts;
      t += ds;
    } else {
      emptyRun += 1.0;
      t += ds * (1.0 + min(emptyRun, 6.0)*0.5);
    }
  }
  return vec4(scat, T);
}
`;
const CLOUD_UNI = {
  tNoiseA: { value: null }, tNoiseB: { value: null }, tWeather: { value: null }, tSky: { value: null },
  uSunDir: { value: SUN_DIR.clone() }, uSunCol: { value: new THREE.Vector3() }, uAmbTop: { value: new THREE.Vector3() }, uAmbBot: { value: new THREE.Vector3() },
  uWind: { value: 0 }, uTime: { value: 0 },
  tShadow: { value: null }, uShadowMat: { value: new THREE.Matrix4() }, uShadowOn: { value: 0 },
  uFlash: { value: new THREE.Vector4(0, 0, 0, 0) }, uFlashCol: { value: new THREE.Vector3(0.55, 0.7, 1.0) }, uFlash2: { value: new THREE.Vector4(0, 0, 0, 0) },
};

// ---- environment map: sky + cloud sea seen from the whale ------------------------------------
function makeEnvironment(skyTex) {
  const rt = new THREE.WebGLRenderTarget(512, 256, { type: THREE.HalfFloatType, depthBuffer: false });
  const mat = new THREE.ShaderMaterial({
    vertexShader: FS_VERT,
    uniforms: Object.assign({}, CLOUD_UNI, { tSky: { value: skyTex } }),
    fragmentShader: `precision highp float; varying vec2 vUv; uniform sampler2D tSky; ${ATMO_GLSL} ${CLOUD_GLSL}
      void main(){
        float az = (vUv.x - 0.5)*2.0*3.14159265; float el = (vUv.y - 0.5)*3.14159265;
        vec3 d = vec3(cos(el)*sin(az), sin(el), -cos(el)*cos(az));
        vec3 sky = texture2D(tSky, dirToSkyUv(d)).rgb;
        float tf; vec4 c = marchClouds(vec3(0.0, 60.0, 0.0), d, 1e9, 0.5, 120, 4, tf);
        vec3 col = sky*c.a + c.rgb;
        gl_FragColor = vec4(col, 1.0);
      }` });
  runShader(mat, rt);
  rt.texture.mapping = THREE.EquirectangularReflectionMapping;
  const pm = new THREE.PMREMGenerator(renderer);
  const env = pm.fromEquirectangular(rt.texture).texture;
  return env;
}
function makeInteriorEnv() {
  const sc = new THREE.Scene();
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: `varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: `varying vec3 vP; void main(){ vec3 d = normalize(vP);
      vec3 c = mix(vec3(0.010,0.008,0.006), vec3(0.05,0.035,0.02), smoothstep(-0.5,0.8,d.y));
      float lamp1 = pow(max(dot(d, normalize(vec3(0.3,0.9,-0.3))),0.0), 220.0)*60.0;
      float lamp2 = pow(max(dot(d, normalize(vec3(-0.7,0.2,0.6))),0.0), 120.0)*12.0;
      float lamp3 = pow(max(dot(d, normalize(vec3(0.2,-0.1,1.0))),0.0), 30.0)*2.5;
      float bands = smoothstep(0.96,1.0, abs(sin(d.y*24.0)))*0.03;
      c += vec3(1.0,0.62,0.30)*(lamp1+lamp2) + vec3(1.0,0.55,0.25)*lamp3 + bands;
      gl_FragColor = vec4(c, 1.0); }` });
  sc.add(new THREE.Mesh(new THREE.SphereGeometry(10, 64, 32), m));
  const pm = new THREE.PMREMGenerator(renderer);
  return pm.fromScene(sc, 0, 0.1, 100).texture;
}
