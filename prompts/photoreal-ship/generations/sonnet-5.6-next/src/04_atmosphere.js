// ---------------------------------------------------------------------------
// Physically based atmosphere (Hillaire 2020): transmittance, multiple
// scattering and sky-view LUTs. Rayleigh + Mie + ozone. Units: km.
// ---------------------------------------------------------------------------
const ATM = {
  Rg: 6360, Rt: 6460,
  rayleigh: [5.802e-3, 13.558e-3, 33.1e-3], hR: 8.0,
  mieS: 3.996e-3, mieA: 4.4e-3, hM: 1.2, g: 0.78,
  ozone: [0.650e-3, 1.881e-3, 0.085e-3],
};
const SUN_E = 22.0; // sun irradiance at the top of the atmosphere (scene units)

const GLSL_ATM = `
const float Rg = 6360.0, Rt = 6460.0;
uniform float uHaze;
const vec3 RAY_S = vec3(5.802e-3, 13.558e-3, 33.1e-3);
const vec3 OZO_A = vec3(0.650e-3, 1.881e-3, 0.085e-3);
void atmCoeffs(float h, out vec3 rayS, out float mieS, out vec3 ext){
  float dr = exp(-max(h,0.0)/8.0), dm = exp(-max(h,0.0)/1.2), dz = max(0.0, 1.0-abs(h-25.0)/15.0);
  rayS = RAY_S*dr; mieS = 3.996e-3*dm*uHaze;
  ext = rayS + vec3(mieS + 4.4e-3*dm*uHaze*0.5) + OZO_A*dz;
}
float raySphere(vec3 o, vec3 d, float R){ float b=dot(o,d), c=dot(o,o)-R*R, disc=b*b-c; if(disc<0.0) return -1.0; float s=sqrt(disc);
  float t0=-b-s, t1=-b+s; if(t0>0.0) return t0; if(t1>0.0) return t1; return -1.0; }
vec2 transUV(float r, float mu){
  float H = sqrt(Rt*Rt-Rg*Rg), rho = sqrt(max(0.0, r*r-Rg*Rg));
  float d = max(0.0, -r*mu + sqrt(max(0.0, r*r*(mu*mu-1.0)+Rt*Rt)));
  float dMin = Rt-r, dMax = rho+H;
  return vec2((d-dMin)/(dMax-dMin), rho/H);
}
float phaseRay(float c){ return 3.0/(16.0*PI)*(1.0+c*c); }
float phaseHG(float c, float g){ float g2=g*g; return (1.0-g2)/(4.0*PI*pow(max(1e-4,1.0+g2-2.0*g*c),1.5)); }
`;

const FS_TRANSMITTANCE = GLSL_COMMON + GLSL_ATM + `out vec4 o;
void main(){
  float H = sqrt(Rt*Rt-Rg*Rg), rho = H*vUv.y, r = sqrt(rho*rho+Rg*Rg);
  float dMin = Rt-r, dMax = rho+H, d = dMin + vUv.x*(dMax-dMin);
  float mu = d==0.0 ? 1.0 : clamp((H*H-rho*rho-d*d)/(2.0*r*d), -1.0, 1.0);
  vec3 ro = vec3(0.0,r,0.0), rd = vec3(sqrt(max(0.0,1.0-mu*mu)), mu, 0.0);
  float tMax = raySphere(ro,rd,Rt); vec3 od = vec3(0.0); const int N=40; float dt = tMax/float(N);
  for(int i=0;i<N;i++){ vec3 p = ro + rd*((float(i)+0.5)*dt); vec3 rs, ext; float ms; atmCoeffs(length(p)-Rg, rs, ms, ext); od += ext*dt; }
  o = vec4(exp(-od), 1.0);
}`;

const FS_MULTISCAT = GLSL_COMMON + GLSL_ATM + `out vec4 o; uniform sampler2D uTrans;
void main(){
  float muS = vUv.x*2.0-1.0; float r = Rg + clamp(vUv.y,0.001,0.999)*(Rt-Rg);
  vec3 sun = vec3(sqrt(max(0.0,1.0-muS*muS)), muS, 0.0); vec3 ro = vec3(0.0,r,0.0);
  vec3 L2 = vec3(0.0), fms = vec3(0.0); const int SQ=8; const int N=20;
  for(int a=0;a<SQ;a++) for(int b=0;b<SQ;b++){
    float u1=(float(a)+0.5)/float(SQ), u2=(float(b)+0.5)/float(SQ);
    float ct = 1.0-2.0*u1, st = sqrt(max(0.0,1.0-ct*ct)), ph = TAU*u2;
    vec3 rd = vec3(st*cos(ph), ct, st*sin(ph));
    float tG = raySphere(ro,rd,Rg), tT = raySphere(ro,rd,Rt); float tMax = tG>0.0 ? tG : tT; float dt = tMax/float(N);
    vec3 thr = vec3(1.0), L = vec3(0.0), f = vec3(0.0);
    for(int i=0;i<N;i++){ vec3 p = ro+rd*((float(i)+0.5)*dt); float pr = length(p); vec3 rs, ext; float ms; atmCoeffs(pr-Rg, rs, ms, ext);
      vec3 sT = exp(-ext*dt); float smu = dot(p/pr, sun);
      vec3 tS = textureLod(uTrans, transUV(pr, smu), 0.0).rgb; float vis = raySphere(p,sun,Rg)>0.0?0.0:1.0;
      vec3 scat = rs + vec3(ms);
      vec3 S = (rs + vec3(ms)) * tS * vis * (1.0/(4.0*PI));
      vec3 Sint = (S - S*sT)/max(ext,vec3(1e-7)); vec3 Fint = (scat - scat*sT)/max(ext,vec3(1e-7));
      L += thr*Sint; f += thr*Fint; thr *= sT; }
    if(tG>0.0){ vec3 p=ro+rd*tG; float smu=dot(normalize(p),sun); if(smu>0.0) L += thr*textureLod(uTrans, transUV(Rg+0.001,smu),0.0).rgb*smu*0.06/PI; }
    L2 += L; fms += f;
  }
  L2 /= float(SQ*SQ); fms /= float(SQ*SQ);
  o = vec4(L2/(1.0-fms), 1.0);
}`;

const FS_SKYVIEW = GLSL_COMMON + GLSL_ATM + `out vec4 o; uniform sampler2D uTrans, uMS; uniform float uLightMu;
void main(){
  float az = vUv.x*PI;                      // azimuth relative to the light (symmetric)
  float v = vUv.y*2.0-1.0; float el = sign(v)*v*v*(PI*0.5);
  float r = Rg + 0.03; vec3 ro = vec3(0.0,r,0.0);
  vec3 rd = vec3(cos(el)*cos(az), sin(el), cos(el)*sin(az));
  float muS = clamp(uLightMu,-1.0,1.0); vec3 sun = vec3(sqrt(1.0-muS*muS), muS, 0.0);
  float tG = raySphere(ro,rd,Rg), tT = raySphere(ro,rd,Rt); float tMax = tG>0.0?tG:tT;
  const int N=36; vec3 L=vec3(0.0), thr=vec3(1.0); float cosT = dot(rd,sun); float pR = phaseRay(cosT), pM = phaseHG(cosT, 0.78);
  float prev = 0.0;
  for(int i=0;i<N;i++){ float tn = tMax*pow((float(i)+1.0)/float(N), 2.0); float dt = tn-prev; vec3 p = ro+rd*(prev+dt*0.4); prev = tn;
    float pr=length(p); vec3 rs, ext; float ms; atmCoeffs(pr-Rg, rs, ms, ext); vec3 sT=exp(-ext*dt); float smu=dot(p/pr,sun);
    vec3 tS = textureLod(uTrans, transUV(pr,smu),0.0).rgb; float vis = raySphere(p,sun,Rg)>0.0?0.0:1.0;
    vec3 psi = textureLod(uMS, vec2(smu*0.5+0.5, clamp((pr-Rg)/(Rt-Rg),0.0,1.0)), 0.0).rgb;
    vec3 S = rs*(pR*tS*vis + psi) + vec3(ms)*(pM*tS*vis + psi);
    vec3 Si = (S - S*sT)/max(ext,vec3(1e-7)); L += thr*Si; thr *= sT; }
  if(tG>0.0){ vec3 p=ro+rd*tG; float smu=dot(normalize(p),sun); if(smu>0.0) L += thr*textureLod(uTrans, transUV(Rg+0.001,smu),0.0).rgb*smu*0.05/PI; }
  o = vec4(L, 1.0);
}`;

// CPU transmittance toward a light from near sea level (used for the key light colour).
function atmTransmittanceCPU(dir, haze) {
  const r0 = ATM.Rg + 0.03;
  const mu = dir.y;
  const disc = r0 * r0 * (mu * mu - 1) + ATM.Rt * ATM.Rt;
  const tMax = -r0 * mu + Math.sqrt(Math.max(0, disc));
  const od = [0, 0, 0];
  const N = 64;
  let prev = 0;
  for (let i = 0; i < N; i++) {
    const tn = tMax * Math.pow((i + 1) / N, 2), dt = tn - prev, t = prev + dt * 0.5; prev = tn;
    const x = t * Math.sqrt(Math.max(0, 1 - mu * mu)), y = r0 + t * mu;
    const h = Math.hypot(x, y) - ATM.Rg;
    const dr = Math.exp(-Math.max(h, 0) / ATM.hR), dm = Math.exp(-Math.max(h, 0) / ATM.hM), dz = Math.max(0, 1 - Math.abs(h - 25) / 15);
    for (let c = 0; c < 3; c++) od[c] += (ATM.rayleigh[c] * dr + (ATM.mieS + ATM.mieA * 0.5) * dm * haze + ATM.ozone[c] * dz) * dt;
  }
  const below = sat((dir.y + 0.025) / 0.035); // sun sinking under the horizon
  return [Math.exp(-od[0]) * below, Math.exp(-od[1]) * below, Math.exp(-od[2]) * below];
}

class Atmosphere {
  constructor() {
    this.trans = makeRT(256, 64);
    this.ms = makeRT(32, 32);
    this.lut = makeRT(256, 321, { type: THREE.HalfFloatType });
    this.mTrans = fsPass(FS_TRANSMITTANCE);
    this.mMS = fsPass(FS_MULTISCAT, { uTrans: { value: this.trans.texture } });
    this.mSky = fsPass(FS_SKYVIEW, { uTrans: { value: this.trans.texture }, uMS: { value: this.ms.texture }, uLightMu: { value: 0 } });
    this.lastHaze = -1;
    U.uTransLUT.value = this.trans.texture;
    U.uSkyLUT.value = this.lut.texture;
  }
  pass(mu, y) {
    const rt = this.lut;
    this.mSky.uniforms.uLightMu.value = mu;
    rt.viewport.set(0, y, 256, 160); rt.scissor.set(0, y, 256, 160); rt.scissorTest = true;
    runPass(this.mSky, rt);
    rt.scissorTest = false; rt.viewport.set(0, 0, 256, 321);
  }
  update(sunDir, moonDir, hazeIn) {
    const haze = Math.round(hazeIn * 500) / 500;
    U.uHaze.value = haze;
    if (haze !== this.lastHaze) {
      runPass(this.mTrans, this.trans);
      runPass(this.mMS, this.ms);
      this.lastHaze = haze;
    }
    this.pass(sunDir.y, 0);
    this.pass(moonDir.y, 160);
  }
}
