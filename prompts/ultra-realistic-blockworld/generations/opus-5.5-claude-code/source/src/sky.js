// ===================== sky: physically based atmosphere, sun/moon/stars, volumetric clouds =====================
const ATMO_GLSL = /* glsl */`
const float Rg = 6360.0, Rt = 6460.0;
const vec3 RAY_S = vec3(5.802, 13.558, 33.1) * 1e-3;
const float MIE_S = 3.996e-3, MIE_A = 4.40e-3;
const vec3 OZO_A = vec3(0.650, 1.881, 0.085) * 1e-3;
uniform float uHaze; // extra aerosol (weather)
vec3 extinctionAt(float h, out vec3 rayS, out float mieS){
  float rd = exp(-h/8.0), md = exp(-h/1.2) * (1. + uHaze*6.);
  float od = max(0., 1. - abs(h - 25.)/15.);
  rayS = RAY_S*rd; mieS = MIE_S*md;
  return rayS + vec3(MIE_S + MIE_A)*md + OZO_A*od;
}
float raySphere(vec3 ro, vec3 rd, float r){ float b = dot(ro, rd), c = dot(ro, ro) - r*r; float d = b*b - c; if (d < 0.) return -1.; d = sqrt(d); float t1 = -b - d, t2 = -b + d; return t1 > 0. ? t1 : t2; }
float rayPhase(float c){ return 3./(16.*PI)*(1.+c*c); }
float miePhase(float c, float g){ float g2 = g*g; return 3./(8.*PI)*((1.-g2)*(1.+c*c))/((2.+g2)*pow(1.+g2-2.*g*c, 1.5)); }
vec2 transUV(float r, float mu){ float H = sqrt(Rt*Rt - Rg*Rg); float rho = sqrt(max(0., r*r - Rg*Rg));
  float d = max(0., -r*mu + sqrt(max(0., r*r*(mu*mu - 1.) + Rt*Rt))); float dmin = Rt - r, dmax = rho + H;
  return vec2((d - dmin)/(dmax - dmin), rho/H); }
`;
const FS_QUAD_VS = `in vec3 position; out vec2 vUv; void main(){ vUv = position.xy*0.5+0.5; gl_Position = vec4(position.xy, 0., 1.); }`;
const TRANS_FS = /* glsl */`
precision highp float;
#define PI 3.14159265
${ATMO_GLSL}
in vec2 vUv; out vec4 o;
void main(){
  float H = sqrt(Rt*Rt - Rg*Rg); float rho = H*vUv.y; float r = sqrt(rho*rho + Rg*Rg);
  float dmin = Rt - r, dmax = rho + H; float d = dmin + vUv.x*(dmax - dmin);
  float mu = d == 0. ? 1. : (H*H - rho*rho - d*d)/(2.*r*d); mu = clamp(mu, -1., 1.);
  vec3 ro = vec3(0., r, 0.), rd = vec3(sqrt(1.-mu*mu), mu, 0.);
  float t = raySphere(ro, rd, Rt); vec3 od = vec3(0.); const int N = 40; float dt = t/float(N);
  for (int i=0;i<N;i++){ vec3 p = ro + rd*(float(i)+0.5)*dt; float h = length(p) - Rg; vec3 rs; float ms; od += extinctionAt(h, rs, ms)*dt; }
  o = vec4(exp(-od), 1.);
}`;
const MS_FS = /* glsl */`
precision highp float;
#define PI 3.14159265
${ATMO_GLSL}
uniform sampler2D uTrans; in vec2 vUv; out vec4 o;
vec3 T(float r, float mu){ return texture(uTrans, transUV(r, mu)).rgb; }
void main(){
  float cosS = vUv.x*2. - 1.; float h = max(0.01, vUv.y*(Rt-Rg)); float r = Rg + h;
  vec3 sun = vec3(sqrt(1.-cosS*cosS), cosS, 0.); vec3 ro = vec3(0., r, 0.);
  vec3 L2 = vec3(0.), F = vec3(0.); const int SQ = 8;
  for (int i=0;i<SQ;i++) for (int j=0;j<SQ;j++){
    float th = PI*(float(i)+0.5)/float(SQ), ph = acos(1. - 2.*(float(j)+0.5)/float(SQ));
    vec3 rd = vec3(cos(th)*sin(ph), cos(ph), sin(th)*sin(ph));
    float tg = raySphere(ro, rd, Rg), ta = raySphere(ro, rd, Rt); float t = tg > 0. ? tg : ta;
    const int N = 20; float dt = t/float(N); vec3 tr = vec3(1.); vec3 l = vec3(0.), f = vec3(0.);
    for (int k=0;k<N;k++){ vec3 p = ro + rd*(float(k)+0.5)*dt; float hh = length(p) - Rg; vec3 rs; float ms; vec3 ext = extinctionAt(hh, rs, ms);
      vec3 sTr = T(length(p), dot(normalize(p), sun)); vec3 sc = rs + ms; vec3 stepT = exp(-ext*dt);
      vec3 S = (rs*rayPhase(dot(rd, sun)) + ms*miePhase(dot(rd, sun), 0.8))*sTr; vec3 Si = (S - S*stepT)/ext; l += tr*Si;
      vec3 fi = (sc - sc*stepT)/ext; f += tr*fi*(1./(4.*PI)); tr *= stepT; }
    if (tg > 0.) { vec3 p = ro + rd*tg; vec3 n = normalize(p); l += tr*T(length(p), dot(n, sun))*max(0., dot(n, sun))*0.3/PI; }
    L2 += l; F += f;
  }
  float w = 4.*PI/float(SQ*SQ); L2 *= w/(4.*PI); F *= w;
  o = vec4(L2/(1. - F), 1.);
}`;
const SKYVIEW_FS = /* glsl */`
precision highp float;
#define PI 3.14159265
${ATMO_GLSL}
uniform sampler2D uTrans, uMS; uniform vec3 uSun, uMoon; uniform float uCamH; uniform float uMoonK;
in vec2 vUv; out vec4 o;
vec3 T(float r, float mu){ return texture(uTrans, transUV(r, mu)).rgb; }
vec3 MS(float r, float mu){ return texture(uMS, vec2(mu*0.5+0.5, (r - Rg)/(Rt - Rg))).rgb; }
void main(){
  float r = Rg + uCamH; vec3 ro = vec3(0., r, 0.);
  float horizon = -sqrt(max(0., 1. - (Rg*Rg)/(r*r)));
  // non-linear latitude mapping concentrating texels at horizon
  float v = vUv.y; float lat;
  if (v < 0.5) { float c = 1. - 2.*v; lat = -(c*c)*(PI*0.5 + asin(horizon)) ; } else { float c = 2.*v - 1.; lat = c*c*(PI*0.5 - asin(horizon)); }
  lat += asin(horizon);
  float lon = (vUv.x*2. - 1.)*PI; // relative to sun azimuth
  vec3 rd = vec3(cos(lat)*cos(lon), sin(lat), cos(lat)*sin(lon));
  float sunAz = atan(uSun.z, uSun.x); float cs = cos(sunAz), sn = sin(sunAz);
  rd = vec3(rd.x*cs - rd.z*sn, rd.y, rd.x*sn + rd.z*cs);
  float tg = raySphere(ro, rd, Rg), ta = raySphere(ro, rd, Rt); float t = tg > 0. ? tg : ta; t = min(t, 400.);
  const int N = 30; vec3 tr = vec3(1.), L = vec3(0.);
  float muS = dot(rd, uSun), muM = dot(rd, uMoon);
  float prev = 0.;
  for (int i=0;i<N;i++){
    float tt = t*pow((float(i)+0.5)/float(N), 1.6); float dt = tt - prev; prev = tt;
    vec3 p = ro + rd*tt; float rr = length(p); float hh = rr - Rg; vec3 up = p/rr; vec3 rs; float ms; vec3 ext = extinctionAt(hh, rs, ms);
    vec3 sTr = T(rr, dot(up, uSun)); vec3 mTr = T(rr, dot(up, uMoon));
    vec3 S = (rs*rayPhase(muS) + ms*miePhase(muS, 0.8))*sTr + (rs + ms)*MS(rr, dot(up, uSun));
    S += ((rs*rayPhase(muM) + ms*miePhase(muM, 0.8))*mTr + (rs + ms)*MS(rr, dot(up, uMoon))) * uMoonK;
    vec3 stepT = exp(-ext*dt); L += tr*(S - S*stepT)/ext; tr *= stepT;
  }
  o = vec4(L, 1.);
}`;
// sky dome: LUT + sun/moon discs + stars + galaxy (drawn behind everything at far plane)
const SKY_COMMON = /* glsl */`
uniform sampler2D uSkyView, uTrans; uniform vec3 uSun, uMoon; uniform float uCamH; uniform float uSunK, uStarK;
vec2 skyUV(vec3 rd){
  float r = Rg + uCamH; float horizon = -sqrt(max(0., 1. - (Rg*Rg)/(r*r))); float hz = asin(horizon);
  float lat = asin(clamp(rd.y, -1., 1.)) - hz;
  float v = lat < 0. ? 0.5 - 0.5*sqrt(-lat/(PI*0.5 + hz)) : 0.5 + 0.5*sqrt(lat/(PI*0.5 - hz));
  float sunAz = atan(uSun.z, uSun.x); float az = atan(rd.z, rd.x) - sunAz; az = mod(az + PI, 2.*PI) - PI;
  return vec2(az/(2.*PI) + 0.5, clamp(v, 0.002, 0.998));
}
vec3 skyLum(vec3 rd){ return texture(uSkyView, skyUV(rd)).rgb * uSunK; }
`;
const SKY_FS = /* glsl */`
${ATMO_GLSL}
${SKY_COMMON}
uniform mat4 uInvViewProj; uniform sampler2D uClouds; uniform float uCloudOn; uniform sampler2D uPre;
in vec2 vUv; layout(location=0) out vec4 o;
float starField(vec3 d){
  vec3 p = d*300.; vec3 c = floor(p); float s = 0.;
  for (int i=0;i<2;i++){ vec3 cc = c + vec3(float(i)*0.); vec3 h = h33(cc); vec3 sp = cc + h; float dd = length(p - sp); float mag = pow(h.x, 22.); s += mag*smoothstep(0.35, 0.0, dd)*(0.7+0.3*sin(uTime*(2.+h.y*5.) + h.z*30.)); }
  return s;
}
void main(){
  vec4 cp = uInvViewProj * vec4(vUv*2.-1., 1., 1.); vec3 rd = normalize(cp.xyz/cp.w - uCamPos);
  vec3 col = skyLum(rd);
  float r = Rg + uCamH; vec3 ro = vec3(0., r, 0.);
  bool ground = raySphere(ro, rd, Rg) > 0.;
  vec3 trV = texture(uTrans, transUV(r, rd.y)).rgb;
  if (!ground) {
    // sun disc with limb darkening
    float cs = dot(rd, uSun); float sunR = 0.0047*1.6;
    if (cs > cos(sunR*1.5)) { float x = acos(clamp(cs, -1., 1.))/sunR; if (x < 1.) { float mu = sqrt(1. - x*x); vec3 limb = pow(vec3(mu), vec3(0.42, 0.52, 0.68)); col += trV * limb * 9000. * uSunK; } }
    // moon disc (lit hemisphere toward sun)
    float cm = dot(rd, uMoon); float moonR = 0.0047*1.7;
    if (cm > cos(moonR)) { vec3 mN = normalize(rd - uMoon*cm); float x = acos(clamp(cm,-1.,1.))/moonR; vec3 n = normalize(uMoon*(-sqrt(max(0.,1.-x*x))) + (rd - uMoon*cm)/moonR);
      float lit = sat(dot(-n, uSun)*1.0 + 0.04); float maria = 0.75 + 0.25*fbm3(n*6.); col += trV * vec3(1.0, 0.97, 0.92) * maria * lit * 0.6 * (1. - smoothstep(0.9, 1.0, x)); }
    // stars + galaxy band (night only)
    if (uStarK > 0.001) {
      vec3 sd = rd; float tilt = 0.6; sd = vec3(sd.x, sd.y*cos(tilt) - sd.z*sin(tilt), sd.y*sin(tilt) + sd.z*cos(tilt));
      float band = exp(-pow(sd.y*3.2, 2.)); float gal = band * (fbm3(sd*5.)*0.7 + fbm3(sd*18.)*0.3);
      float dust = smoothstep(0.5, 0.7, fbm3(sd*9. + 3.)) * band;
      vec3 g = mix(vec3(0.6, 0.65, 1.0), vec3(1.0, 0.85, 0.7), fbm3(sd*3.)) * gal * (1. - dust*0.8) * 0.025;
      float st = starField(rd) + starField(rd*1.7 + 0.3)*0.6 + band*starField(rd*3.1)*1.5;
      vec3 stc = mix(vec3(0.75, 0.82, 1.0), vec3(1.0, 0.86, 0.7), h31(floor(rd*300.)));
      col += (g + stc*st*0.6) * uStarK * trV;
    }
  }
  if (uCloudOn > 0.5) { vec4 c = texture(uClouds, vUv); col = col*c.a + c.rgb; }
  o = vec4(col, 0.);
}`;

class Sky {
  constructor(renderer) {
    this.r = renderer;
    const fl = (w, h) => new THREE.WebGLRenderTarget(w, h, { type: THREE.FloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping });
    this.trans = fl(256, 64); this.ms = fl(32, 32); this.view = new THREE.WebGLRenderTarget(192, 128, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    this.view.texture.wrapS = THREE.RepeatWrapping;
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.scene = new THREE.Scene(); this.scene.add(this.quad); this.cam = new THREE.Camera();
    this.haze = { value: 0 };
    const M = (fs, u) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: FS_QUAD_VS, fragmentShader: fs, uniforms: Object.assign({ uHaze: this.haze }, u), depthTest: false, depthWrite: false });
    this.mTrans = M(TRANS_FS, {}); this.mMS = M(MS_FS, { uTrans: { value: this.trans.texture } });
    this.uSun = { value: V3(0, 1, 0) }; this.uMoon = { value: V3(0, -1, 0) }; this.uCamH = { value: 0.1 }; this.uMoonK = { value: 0.0 }; this.uSunK = { value: 1 }; this.uStarK = { value: 0 };
    this.mView = M(SKYVIEW_FS, { uTrans: { value: this.trans.texture }, uMS: { value: this.ms.texture }, uSun: this.uSun, uMoon: this.uMoon, uCamH: this.uCamH, uMoonK: this.uMoonK });
    this.pass(this.mTrans, this.trans); this.pass(this.mMS, this.ms);
    this.skyUniforms = { uSkyView: { value: this.view.texture }, uTrans: { value: this.trans.texture }, uSun: this.uSun, uMoon: this.uMoon, uCamH: this.uCamH, uSunK: this.uSunK, uStarK: this.uStarK, uHaze: this.haze };
    this.cpuSun = V3(); this.lastSun = V3(9, 9, 9);
  }
  pass(m, rt) { this.quad.material = m; this.r.setRenderTarget(rt); this.r.render(this.scene, this.cam); this.r.setRenderTarget(null); }
  update(sunDir, moonDir, camY) {
    this.uSun.value.copy(sunDir); this.uMoon.value.copy(moonDir); this.uCamH.value = Math.max(0.002, (camY - SEA) / 1000 + 0.05);
    this.pass(this.mView, this.view);
  }
}
// CPU mirror of the atmosphere for sun colour & ambient irradiance (deterministic, no GPU readback)
const ATM = (() => {
  const Rg = 6360, Rt = 6460, RS = [5.802e-3, 13.558e-3, 33.1e-3], MS = 3.996e-3, MA = 4.4e-3, OZ = [0.65e-3, 1.881e-3, 0.085e-3];
  function rs(ro, rd, r) { const b = ro[0] * rd[0] + ro[1] * rd[1] + ro[2] * rd[2], c = ro[0] * ro[0] + ro[1] * ro[1] + ro[2] * ro[2] - r * r; const d = b * b - c; if (d < 0) return -1; const s = Math.sqrt(d); const t1 = -b - s, t2 = -b + s; return t1 > 0 ? t1 : t2; }
  function ext(h, haze) { const rd = Math.exp(-h / 8), md = Math.exp(-h / 1.2) * (1 + haze * 6), od = Math.max(0, 1 - Math.abs(h - 25) / 15); return [RS[0] * rd + (MS + MA) * md + OZ[0] * od, RS[1] * rd + (MS + MA) * md + OZ[1] * od, RS[2] * rd + (MS + MA) * md + OZ[2] * od, rd, md]; }
  function trans(ro, rd, haze, N = 24) { let t = rs(ro, rd, Rt); if (rs(ro, rd, Rg) > 0) return [0, 0, 0]; const dt = t / N; const od = [0, 0, 0]; for (let i = 0; i < N; i++) { const s = (i + 0.5) * dt; const p = [ro[0] + rd[0] * s, ro[1] + rd[1] * s, ro[2] + rd[2] * s]; const h = Math.hypot(p[0], p[1], p[2]) - Rg; const e = ext(h, haze); od[0] += e[0] * dt; od[1] += e[1] * dt; od[2] += e[2] * dt; } return [Math.exp(-od[0]), Math.exp(-od[1]), Math.exp(-od[2])]; }
  function radiance(ro, rd, sun, haze, N = 16) {
    const tg = rs(ro, rd, Rg), ta = rs(ro, rd, Rt); let t = tg > 0 ? tg : ta; t = Math.min(t, 300);
    const mu = rd[0] * sun[0] + rd[1] * sun[1] + rd[2] * sun[2]; const pr = 3 / (16 * Math.PI) * (1 + mu * mu); const g = 0.8, g2 = g * g; const pm = 3 / (8 * Math.PI) * ((1 - g2) * (1 + mu * mu)) / ((2 + g2) * Math.pow(1 + g2 - 2 * g * mu, 1.5));
    const L = [0, 0, 0], tr = [1, 1, 1]; let prev = 0;
    for (let i = 0; i < N; i++) { const s = t * Math.pow((i + 0.5) / N, 1.5); const dt = s - prev; prev = s; const p = [ro[0] + rd[0] * s, ro[1] + rd[1] * s, ro[2] + rd[2] * s]; const r = Math.hypot(p[0], p[1], p[2]); const h = r - Rg; const e = ext(h, haze);
      const st = trans(p, sun, haze, 8);
      for (let c = 0; c < 3; c++) { const sc = RS[c] * e[3] * pr + MS * e[4] * pm; const amb = (RS[c] * e[3] + MS * e[4]) * 0.08 * Math.max(0, sun[1] + 0.1); const S = sc * st[c] + amb; const T = Math.exp(-e[c] * dt); L[c] += tr[c] * (S - S * T) / e[c]; tr[c] *= T; } }
    return L;
  }
  return {
    // returns {sun: irradiance colour at ground (relative), up, hor, down}
    eval(sun, camH, haze) {
      const ro = [0, Rg + camH, 0];
      const st = trans(ro, sun, haze, 32);
      const up = [0, 0, 0], hor = [0, 0, 0];
      const NA = 8, bands = [[0, 0.12], [0.12, 0.35], [0.35, 0.7], [0.7, 1.1], [1.1, Math.PI / 2]];
      for (const [e0, e1] of bands) {
        const el = (e0 + e1) / 2, dEl = e1 - e0;
        for (let i = 0; i < NA; i++) {
          const az = (i + 0.5) / NA * Math.PI * 2; const d = [Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az)];
          const L = radiance(ro, d, sun, haze, 10);
          const dw = Math.cos(el) * dEl * (Math.PI * 2 / NA);
          for (let c = 0; c < 3; c++) { up[c] += L[c] * Math.sin(el) * dw; hor[c] += L[c] * Math.cos(el) / Math.PI * dw; }
        }
      }
      // shader uses skyIrr(n)*albedo (no 1/PI): convert irradiance to the outgoing-radiance scale
      for (let c = 0; c < 3; c++) { up[c] /= Math.PI; hor[c] /= Math.PI; }
      return { sun: st, up, hor };
    }
  };
})();

// ---------------- volumetric clouds ----------------
const NOISE3D_FS = /* glsl */`
precision highp float; precision highp int;
uniform float uZ; uniform float uN; uniform int uKind; in vec2 vUv; out vec4 o;
vec3 h33(vec3 p3){ p3 = fract(p3*vec3(.1031,.1030,.0973)); p3 += dot(p3, p3.yxz+33.33); return fract((p3.xxy + p3.yxx)*p3.zyx); }
float worley(vec3 p, float per){ vec3 i = floor(p), f = fract(p); float d = 9.;
  for (int z=-1;z<=1;z++) for (int y=-1;y<=1;y++) for (int x=-1;x<=1;x++){ vec3 g = vec3(x,y,z); vec3 c = mod(i+g, per); vec3 r = g + h33(c) - f; d = min(d, dot(r,r)); }
  return 1. - sqrt(d); }
float grad(vec3 p, float per){ vec3 i = floor(p), f = fract(p); vec3 u = f*f*f*(f*(f*6.-15.)+10.); float r = 0.;
  #define G(o) dot(h33(mod(i+o, per))*2.-1., f-o)
  r = mix(mix(mix(G(vec3(0,0,0)), G(vec3(1,0,0)), u.x), mix(G(vec3(0,1,0)), G(vec3(1,1,0)), u.x), u.y), mix(mix(G(vec3(0,0,1)), G(vec3(1,0,1)), u.x), mix(G(vec3(0,1,1)), G(vec3(1,1,1)), u.x), u.y), u.z);
  return r*0.5+0.5; }
float remap(float v, float a, float b, float c, float d){ return c + (v - a)/(b - a)*(d - c); }
void main(){
  vec3 p = vec3(vUv, (uZ + 0.5)/uN);
  if (uKind == 0) {
    float pf = 0., a = 1., s = 4., n = 0.; for (int i=0;i<5;i++){ pf += a*grad(p*s, s); n += a; a *= 0.5; s *= 2.; } pf /= n;
    float w1 = worley(p*4., 4.)*0.625 + worley(p*8., 8.)*0.25 + worley(p*16., 16.)*0.125;
    float w2 = worley(p*8., 8.)*0.625 + worley(p*16., 16.)*0.25 + worley(p*32., 32.)*0.125;
    float w3 = worley(p*16., 16.)*0.625 + worley(p*32., 32.)*0.25 + worley(p*64., 64.)*0.125;
    float pw = remap(pf, 0., 1., w1, 1.);
    o = vec4(pw, w1, w2, w3);
  } else {
    float w1 = worley(p*4., 4.)*0.625 + worley(p*8., 8.)*0.25 + worley(p*16., 16.)*0.125;
    float w2 = worley(p*8., 8.)*0.625 + worley(p*16., 16.)*0.25 + worley(p*32., 32.)*0.125;
    float w3 = worley(p*16., 16.)*0.75 + worley(p*32., 32.)*0.25;
    o = vec4(w1, w2, w3, 1.);
  }
}`;
const CLOUD_FS = /* glsl */`
${ATMO_GLSL}
${SKY_COMMON}
uniform mat4 uInvViewProj; uniform highp sampler3D uShape, uDetail; uniform float uCoverage, uStorm, uSteps, uCloudTime; uniform vec2 uWindOff;
uniform vec3 uLightC; uniform vec3 uAmbTop, uAmbBot; uniform vec3 uBoltPos; uniform float uBolt; uniform float uJitter; uniform vec2 uOffset;
in vec2 vUv; layout(location=0) out vec4 o;
const float CB = 1150., CT = 2900.;
float remap(float v, float a, float b, float c, float d){ return c + (v - a)/(b - a)*(d - c); }
float cloudTop(){ return mix(CT, 7200., uStorm); }
float density(vec3 p, bool cheap){
  float top = cloudTop();
  float h = (p.y - CB)/(top - CB); if (h < 0. || h > 1.) return 0.;
  vec2 wq = (p.xz + uWindOff)*0.000075;
  vec4 w1 = texture(uShape, vec3(wq, 0.37)), w2 = texture(uShape, vec3(wq*2.3 + 0.31, 0.71));
  float covN = w1.r*0.62 + w2.g*0.38;
  float stormCell = smoothstep(0.55, 0.75, texture(uShape, vec3(wq*0.6 + 0.5, 0.13)).r) * uStorm;
  float cov = smoothstep(1.02 - uCoverage*0.95, 1.02 - uCoverage*0.95 + 0.22, covN);
  cov = sat(cov + stormCell*0.9);
  float type = sat(0.25 + w2.b*0.5 + stormCell);
  float base = smoothstep(0.0, 0.06, h);
  float topH = mix(0.55, 1.0, type); float hg = base * (1. - smoothstep(topH*0.25, topH, h));
  vec3 q = (p + vec3(uWindOff.x, 0., uWindOff.y)) * 0.00026;
  vec4 s = texture(uShape, q);
  float fbmW = s.g*0.625 + s.b*0.25 + s.a*0.125;
  float shape = remap(s.r, fbmW - 1., 1., 0., 1.);
  float d = remap(shape*hg, 1. - cov*0.85, 1., 0., 1.);
  d = sat(d) * cov * 0.9;
  if (d <= 0. || cheap) return d;
  vec3 dq = p*0.0021 + vec3(uCloudTime*0.012, -uCloudTime*0.02, 0.);
  vec3 dn = texture(uDetail, dq).rgb; float dF = dn.r*0.625 + dn.g*0.25 + dn.b*0.125;
  float dm = mix(dF, 1. - dF, sat(h*6.));
  d = sat(remap(d, dm*0.42, 1., 0., 1.));
  return d * mix(1.0, 1.7, uStorm);
}
float hg(float c, float g){ float g2 = g*g; return (1. - g2)/(4.*PI*pow(1. + g2 - 2.*g*c, 1.5)); }
vec2 sphereSeg(vec3 ro, vec3 rd, float r){ float b = dot(ro, rd), c = dot(ro, ro) - r*r; float d = b*b - c; if (d < 0.) return vec2(-1.); d = sqrt(d); return vec2(-b - d, -b + d); }
void main(){
  vec2 uvj = vUv + uOffset;
  vec4 cp = uInvViewProj * vec4(uvj*2. - 1., 1., 1.); vec3 rd = normalize(cp.xyz/cp.w - uCamPos);
  if (rd.y < -0.02) { o = vec4(0., 0., 0., 1.); return; }
  // earth-curved slab
  const float ER = 6360000.; vec3 ro = vec3(0., ER + max(uCamPos.y - 62., 1.), 0.);
  float top = cloudTop();
  vec2 sB = sphereSeg(ro, rd, ER + CB), sT = sphereSeg(ro, rd, ER + top);
  float t0 = max(0., sB.y), t1 = sT.y; if (t1 <= t0) { o = vec4(0, 0, 0, 1); return; }
  t1 = min(t1, t0 + 30000.);
  float steps = uSteps * mix(1., 1.6, sat(1. - rd.y*3.));
  float dt = (t1 - t0)/steps; float jit = fract(ign(gl_FragCoord.xy) + uJitter);
  float t = t0 + dt*jit;
  vec3 L = uLightC; float cs = dot(rd, uLightDir);
  float phase = mix(hg(cs, 0.75), hg(cs, -0.25), 0.3) * 0.85 + hg(cs, 0.95)*0.15;
  vec3 acc = vec3(0.); float tr = 1.; float firstHit = -1.;
  vec3 camW = vec3(uCamPos.x, 0., uCamPos.z);
  for (int i=0;i<160;i++){
    if (float(i) >= steps || tr < 0.01) break;
    vec3 pp = ro + rd*t; float alt = length(pp) - ER; vec3 wp = camW + vec3(rd.x*t, alt, rd.z*t);
    float d = density(wp, false);
    if (d > 0.002) {
      if (firstHit < 0.) firstHit = t;
      // light march toward sun
      float ld = 0.; float ls = 60.;
      for (int j=0;j<6;j++){ vec3 lp = wp + uLightDir*ls*(float(j) + 0.5); ld += density(lp, j > 2)*ls; ls *= 1.6; }
      float hfrac = sat((wp.y - CB)/(top - CB));
      float beer = exp(-ld*0.022) ;
      float beer2 = exp(-ld*0.022*0.25)*0.7; // multiple-scattering octave
      float powder = 1. - exp(-d*2.*25.);
      vec3 sunL = L * (beer*phase + beer2*phase*0.5) * mix(1., powder, 0.5) * 2.2;
      vec3 amb = mix(uAmbBot, uAmbTop, hfrac) * (0.55 + 0.45*hfrac);
      vec3 S = (sunL + amb) * d * 0.045;
      // lightning inside storm cells
      if (uBolt > 0.) { float bd = length(wp - uBoltPos); S += vec3(0.75, 0.8, 1.0) * uBolt * 600. * d / (1. + bd*bd*0.00003); }
      float ext = d*0.045; float sT = exp(-ext*dt);
      acc += tr*(S - S*sT)/max(ext, 1e-5); tr *= sT;
    }
    t += dt * (d > 0.002 ? 1. : 1.6);
  }
  // aerial perspective: distant clouds fade into the horizon haze
  float dist = firstHit < 0. ? t1 : firstHit;
  float fade = exp(-dist*0.000045);
  vec3 hz = skyLum(rd);
  acc = acc*fade + hz*(1. - tr)*(1. - fade);
  float fadeH = smoothstep(-0.02, 0.06, rd.y); acc *= fadeH; tr = mix(1., tr, fadeH);
  o = vec4(min(acc, vec3(6e4)), tr);
}`;
const CLOUD_TEMPORAL_FS = /* glsl */`
precision highp float;
uniform sampler2D uCur, uHist; uniform mat4 uPrevViewProj, uInvViewProj; uniform vec3 uCamPos; uniform float uBlend;
in vec2 vUv; out vec4 o;
void main(){
  vec4 c = texture(uCur, vUv);
  vec4 cp = uInvViewProj * vec4(vUv*2. - 1., 1., 1.); vec3 rd = normalize(cp.xyz/cp.w - uCamPos);
  vec4 pp = uPrevViewProj * vec4(uCamPos + rd*10000., 1.); vec2 puv = pp.xy/pp.w*0.5 + 0.5;
  if (pp.w <= 0. || puv.x < 0. || puv.y < 0. || puv.x > 1. || puv.y > 1. || uBlend <= 0.) { o = c; return; }
  vec4 h = texture(uHist, puv);
  o = mix(c, h, uBlend);
}`;
class Clouds {
  constructor(renderer) {
    this.r = renderer;
    const mk3 = (n) => { const rt = new THREE.WebGL3DRenderTarget(n, n, n, { depthBuffer: false }); const t = rt.texture; t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.minFilter = THREE.LinearFilter; t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.generateMipmaps = false; return rt; };
    this.shape = mk3(96); this.detail = mk3(32);
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false; const sc = new THREE.Scene(); sc.add(quad); const cam = new THREE.Camera();
    const m = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: FS_QUAD_VS, fragmentShader: NOISE3D_FS, uniforms: { uZ: { value: 0 }, uN: { value: 96 }, uKind: { value: 0 } }, depthTest: false, depthWrite: false });
    quad.material = m;
    for (const [rt, n, k] of [[this.shape, 96, 0], [this.detail, 32, 1]]) { m.uniforms.uN.value = n; m.uniforms.uKind.value = k; for (let z = 0; z < n; z++) { m.uniforms.uZ.value = z; renderer.setRenderTarget(rt, z); renderer.render(sc, cam); } }
    renderer.setRenderTarget(null); m.dispose();
    this.quad = quad; this.scene = sc; this.cam = cam;
  }
}
