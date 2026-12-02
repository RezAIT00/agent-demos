// ---------------------------------------------------------------------------
// FFT ocean (Tessendorf) on the GPU. JONSWAP wind sea + narrow-band swell,
// three cascades, deep-water dispersion, choppy displacement, Jacobian foam.
// The same modes are mirrored on the CPU so the ship rides the drawn surface.
// ---------------------------------------------------------------------------
const OCEAN_N = 256;
const CASCADES = [
  { L: 751.0, kMin: 0.0, kMax: TAU / 19.0 },
  { L: 117.0, kMin: TAU / 19.0, kMax: TAU / 2.8 },
  { L: 17.3, kMin: TAU / 2.8, kMax: 1e9 },
];
const OMEGA_Q = TAU / 3600.0; // dispersion quantised so time may wrap every hour

function gaussPair(n, m, c, set) {
  const h = (s) => ihash(Math.imul(n + 4099, 73856093) ^ Math.imul(m + 8209, 19349663) ^ Math.imul(c * 31 + s + set * 7 + 3, 83492791));
  const u1 = Math.max(1e-7, h(0)), u2 = h(1);
  const r = Math.sqrt(-2 * Math.log(u1));
  return [r * Math.cos(TAU * u2), r * Math.sin(TAU * u2)];
}

// Spectral density S(kx,kz) in m^4 - identical to the GLSL version below.
function spectrumCPU(kx, kz, w) {
  const k = Math.hypot(kx, kz);
  if (k < 1e-5) return 0;
  const om = Math.sqrt(GRAV * k);
  const th = Math.atan2(kz, kx);
  let S = 0;
  // wind sea (JONSWAP, gamma 3.3, scaled to a significant wave height)
  const op = Math.sqrt(GRAV * TAU / w.seaL);
  const sig = om <= op ? 0.07 : 0.09;
  const r = Math.exp(-((om - op) ** 2) / (2 * sig * sig * op * op));
  const Sj = w.seaHs * w.seaHs * op ** 4 * (5 / (16 * 1.52)) * om ** -5 * Math.exp(-1.25 * (op / om) ** 4) * Math.pow(3.3, r);
  const x = om / op;
  const s = clamp(11 * (x < 1 ? x ** 4 : x ** -2.2), 0.7, 28);
  const cw = Math.cos((th - w.windDir * DEG) * 0.5);
  const D = Math.sqrt(s + 0.27) / (2 * Math.sqrt(Math.PI)) * Math.pow(cw * cw, s);
  S += Sj * (D * 0.93 + 0.07 / TAU);
  // swell
  const os = Math.sqrt(GRAV * TAU / w.swellL), ss = 0.075 * os;
  const Se = (w.swellHs * w.swellHs / 16) / (ss * Math.sqrt(TAU)) * Math.exp(-((om - os) ** 2) / (2 * ss * ss));
  const cs = Math.cos((th - w.swellDir * DEG) * 0.5);
  const Ds = Math.sqrt(30.27) / (2 * Math.sqrt(Math.PI)) * Math.pow(cs * cs, 30);
  S += Se * Ds;
  return S * (GRAV / (2 * om)) / k * Math.exp(-k * k * 0.00012);
}

const GLSL_SPECTRUM = `
uniform vec4 uSea;     // seaHs, seaL, windDir(rad), unused
uniform vec4 uSwell;   // swellHs, swellL, swellDir(rad), unused
float spectrum(vec2 kv){
  float k = length(kv); if(k<1e-5) return 0.0;
  float om = sqrt(9.81*k); float th = atan(kv.y, kv.x);
  float op = sqrt(9.81*TAU/uSea.y); float sig = om<=op?0.07:0.09;
  float d = (om-op)/(sig*op); float r = exp(-0.5*d*d);
  float x = om/op; float om5 = 1.0/(om*om*om*om*om);
  float Sj = uSea.x*uSea.x*pow(op,4.0)*(5.0/(16.0*1.52))*om5*exp(-1.25*pow(op/om,4.0))*pow(3.3,r);
  float s = clamp(11.0*(x<1.0 ? pow(x,4.0) : pow(x,-2.2)), 0.7, 28.0);
  float cw = cos((th-uSea.z)*0.5);
  float D = sqrt(s+0.27)/(2.0*sqrt(PI))*pow(max(cw*cw,1e-12), s);
  float S = Sj*(D*0.93 + 0.07/TAU);
  float os = sqrt(9.81*TAU/uSwell.y), ss = 0.075*os; float ds = (om-os)/ss;
  float Se = (uSwell.x*uSwell.x/16.0)/(ss*sqrt(TAU))*exp(-0.5*ds*ds);
  float cs = cos((th-uSwell.z)*0.5);
  S += Se*sqrt(30.27)/(2.0*sqrt(PI))*pow(max(cs*cs,1e-12),30.0);
  return S*(9.81/(2.0*om))/k*exp(-k*k*0.00012);
}
`;

const FS_SPECTRUM = GLSL_COMMON + GLSL_SPECTRUM + `
layout(location=0) out vec4 oA; layout(location=1) out vec4 oB;
uniform sampler2D uGauss; uniform float uN, uL, uTimeW; uniform vec2 uBand;
vec2 cmul(vec2 a, vec2 b){ return vec2(a.x*b.x-a.y*b.y, a.x*b.y+a.y*b.x); }
void main(){
  ivec2 c = ivec2(gl_FragCoord.xy); int N = int(uN);
  int n = c.x < N/2 ? c.x : c.x - N, m = c.y < N/2 ? c.y : c.y - N;
  vec2 kv = TAU*vec2(float(n), float(m))/uL; float k = length(kv);
  if(k < max(uBand.x,1e-4) || k >= uBand.y || n == -N/2 || m == -N/2){ oA = vec4(0.0); oB = vec4(0.0); return; }
  vec4 g = texelFetch(uGauss, c, 0);
  float dk = TAU/uL;
  vec2 h0p = g.xy*sqrt(spectrum(kv))*dk*0.5;
  vec2 h0m = g.zw*sqrt(spectrum(-kv))*dk*0.5;
  float om = floor(sqrt(9.81*k)/${OMEGA_Q.toFixed(10)})*${OMEGA_Q.toFixed(10)};
  float ph = om*uTimeW; vec2 e = vec2(cos(ph), -sin(ph));
  vec2 h = cmul(h0p, e) + cmul(vec2(h0m.x,-h0m.y), vec2(e.x,-e.y));
  vec2 ih = vec2(-h.y, h.x);
  vec2 kn = kv/k;
  vec2 c0 = ih*kn.x - h*kn.y;                       // Dx + i Dz
  vec2 c1 = h + vec2(h.y, -h.x)*(kv.x*kv.y/k);      // h + i dDx/dz
  vec2 c2 = ih*kv.x - h*kv.y;                       // dDy/dx + i dDy/dz
  vec2 c3 = -h*(kv.x*kv.x/k) - ih*(kv.y*kv.y/k);    // dDx/dx + i dDz/dz
  oA = vec4(c0, c1); oB = vec4(c2, c3);
}`;

// Jacobian-only spectrum for the foam history: dDx/dx + i dDz/dz , dDx/dz
const FS_SPECTRUM_J = GLSL_COMMON + GLSL_SPECTRUM + `
out vec4 oA;
uniform sampler2D uGauss; uniform float uN, uL, uTimeW; uniform vec2 uBand;
vec2 cmul(vec2 a, vec2 b){ return vec2(a.x*b.x-a.y*b.y, a.x*b.y+a.y*b.x); }
void main(){
  ivec2 c = ivec2(gl_FragCoord.xy); int N = int(uN);
  int n = c.x < N/2 ? c.x : c.x - N, m = c.y < N/2 ? c.y : c.y - N;
  vec2 kv = TAU*vec2(float(n), float(m))/uL; float k = length(kv);
  if(k < max(uBand.x,1e-4) || k >= uBand.y || n == -N/2 || m == -N/2){ oA = vec4(0.0); return; }
  // gaussians are stored for the full-resolution grid; index by wave number
  int FN = textureSize(uGauss,0).x;
  vec4 g = texelFetch(uGauss, ivec2(n<0?n+FN:n, m<0?m+FN:m), 0);
  float dk = TAU/uL;
  vec2 h0p = g.xy*sqrt(spectrum(kv))*dk*0.5, h0m = g.zw*sqrt(spectrum(-kv))*dk*0.5;
  float om = floor(sqrt(9.81*k)/${OMEGA_Q.toFixed(10)})*${OMEGA_Q.toFixed(10)};
  float ph = om*uTimeW; vec2 e = vec2(cos(ph), -sin(ph));
  vec2 h = cmul(h0p, e) + cmul(vec2(h0m.x,-h0m.y), vec2(e.x,-e.y));
  vec2 ih = vec2(-h.y, h.x);
  vec2 c3 = -h*(kv.x*kv.x/k) - ih*(kv.y*kv.y/k);
  vec2 cxz = -h*(kv.x*kv.y/k);
  oA = vec4(c3, cxz);
}`;

const fftShader = (outs) => GLSL_COMMON + `
${outs === 2 ? 'layout(location=0) out vec4 oA; layout(location=1) out vec4 oB; uniform sampler2D uA, uB;' : 'out vec4 oA; uniform sampler2D uA;'}
uniform int uSize, uSub, uAxis;
vec2 tw(vec2 a, vec2 w){ return vec2(a.x*w.x-a.y*w.y, a.x*w.y+a.y*w.x); }
void main(){
  ivec2 c = ivec2(gl_FragCoord.xy);
  int idx = uAxis==0 ? c.x : c.y; int half_ = uSub/2;
  int ev = (idx/uSub)*half_ + (idx % half_);
  ivec2 ce = uAxis==0 ? ivec2(ev, c.y) : ivec2(c.x, ev);
  ivec2 co = uAxis==0 ? ivec2(ev+uSize/2, c.y) : ivec2(c.x, ev+uSize/2);
  float ang = TAU*float(idx % uSub)/float(uSub);
  vec2 w = vec2(cos(ang), sin(ang));
  vec4 a0 = texelFetch(uA, ce, 0), a1 = texelFetch(uA, co, 0);
  oA = a0 + vec4(tw(a1.xy,w), tw(a1.zw,w));
  ${outs === 2 ? 'vec4 b0 = texelFetch(uB, ce, 0), b1 = texelFetch(uB, co, 0); oB = b0 + vec4(tw(b1.xy,w), tw(b1.zw,w));' : ''}
}`;

const FS_COMBINE = GLSL_COMMON + `
layout(location=0) out vec4 oDisp; layout(location=1) out vec4 oMom;
uniform sampler2D uA, uB; uniform float uChop;
void main(){
  ivec2 c = ivec2(gl_FragCoord.xy);
  vec4 a = texelFetch(uA, c, 0), b = texelFetch(uB, c, 0);
  float Dx=a.x, Dz=a.y, Dy=a.z, Dxz=a.w, Sx=b.x, Sz=b.y, Dxx=b.z, Dzz=b.w;
  float l = uChop;
  float J = (1.0+l*Dxx)*(1.0+l*Dzz) - l*l*Dxz*Dxz;
  oDisp = vec4(l*Dx, Dy, l*Dz, J);
  float sx = Sx/max(1.0+l*Dxx, 0.35), sz = Sz/max(1.0+l*Dzz, 0.35);
  oMom = vec4(sx, sz, sx*sx, sz*sz);
}`;

const FOAM_N = 128, FOAM_LAYERS = 24, FOAM_DT = 0.25, FOAM_TAPS = 21;

const FS_JSTORE = GLSL_COMMON + `
out vec4 o; uniform sampler2D uA; uniform float uChop;
void main(){ vec4 a = texelFetch(uA, ivec2(gl_FragCoord.xy), 0); float l=uChop;
  float J = (1.0+l*a.x)*(1.0+l*a.y) - l*l*a.z*a.z; o = vec4(J, 0.0, 0.0, 1.0); }`;

const FS_FOAMACC = GLSL_COMMON + `
precision highp sampler2DArray;
out vec4 o; uniform sampler2DArray uJ0, uJ1;
uniform float uAges[${FOAM_TAPS}]; uniform int uLayers[${FOAM_TAPS}];
uniform float uThresh0, uThresh1; uniform vec2 uDrift0, uDrift1, uWindUV;
in vec2 vUvDummy;
void main(){
  vec2 uv = gl_FragCoord.xy/float(${FOAM_N});
  float fresh0=0.0, old0=0.0, fresh1=0.0, old1=0.0;
  for(int i=0;i<${FOAM_TAPS};i++){
    float age = uAges[i]; if(age < 0.0) continue;
    float lay = float(uLayers[i]);
    float ramp = clamp(age/${FOAM_DT.toFixed(2)}, 0.0, 1.0)*0.6+0.4;
    float tail = 1.0 - smoothstep(3.6, 4.9, age);
    vec2 u0 = uv - uDrift0*age, u1 = uv - uDrift1*age;
    // older foam is smeared down-wind into streaks
    vec2 s0 = uWindUV*age*0.0022, s1 = uWindUV*age*0.012;
    float j0 = textureLod(uJ0, vec3(u0, lay), 0.0).r, j1 = textureLod(uJ1, vec3(u1, lay), 0.0).r;
    if(age > 0.9){ j0 = min(j0, textureLod(uJ0, vec3(u0 - s0, lay), 0.0).r + 0.05); j1 = min(j1, textureLod(uJ1, vec3(u1 - s1, lay), 0.0).r + 0.05); }
    float i0 = clamp((uThresh0 - j0)*7.0, 0.0, 1.0), i1 = clamp((uThresh1 - j1)*6.0, 0.0, 1.0);
    float wf = exp(-age/0.55)*ramp, wo = exp(-age/2.6)*tail*ramp;
    fresh0 += i0*wf; old0 += i0*wo; fresh1 += i1*wf; old1 += i1*wo;
  }
  o = vec4(1.0-exp(-fresh0*0.9), 1.0-exp(-old0*0.22), 1.0-exp(-fresh1*0.9), 1.0-exp(-old1*0.20));
}`;

class OceanSim {
  constructor(N = OCEAN_N) {
    this.N = N;
    this.gauss = [];
    for (let c = 0; c < 3; c++) {
      const data = new Float32Array(N * N * 4);
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        const n = i < N / 2 ? i : i - N, m = j < N / 2 ? j : j - N;
        const a = gaussPair(n, m, c, 0), b = gaussPair(-n, -m, c, 0);
        data.set([a[0], a[1], b[0], b[1]], (j * N + i) * 4);
      }
      this.gauss.push(dataTex(data, N, N));
    }
    const mk = () => makeRT(N, N, { type: THREE.FloatType, count: 2, nearest: true });
    this.ping = mk(); this.pong = mk();
    this.maps = makeRT(N, N, { count: 2, nearest: true });
    this.sea = { value: new THREE.Vector4(1, 30, 0, 0) };
    this.swell = { value: new THREE.Vector4(0.5, 100, 0, 0) };
    const arr = () => {
      const rt = new THREE.WebGLArrayRenderTarget(N, N, 3, { depthBuffer: false });
      const t = rt.texture;
      t.type = THREE.HalfFloatType; t.format = THREE.RGBAFormat; t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 16;
      return rt;
    };
    this.dispArr = arr(); this.momArr = arr();
    this.mLayer = fsMat(`out vec4 o; uniform sampler2D uTex; void main(){ o = texelFetch(uTex, ivec2(gl_FragCoord.xy), 0); }`, { uTex: { value: null } });
    this.mSpec = fsMat(FS_SPECTRUM, { uSea: this.sea, uSwell: this.swell, uGauss: { value: null }, uN: { value: N }, uL: { value: 1 }, uTimeW: { value: 0 }, uBand: { value: new THREE.Vector2() } });
    this.mFFT = fsMat(fftShader(2), { uA: { value: null }, uB: { value: null }, uSize: { value: N }, uSub: { value: 2 }, uAxis: { value: 0 } });
    this.mCombine = fsMat(FS_COMBINE, { uA: { value: null }, uB: { value: null }, uChop: { value: 1 } });
    // foam history
    const mk1 = () => makeRT(FOAM_N, FOAM_N, { type: THREE.FloatType, nearest: true });
    this.jping = mk1(); this.jpong = mk1();
    this.jArr = [0, 1].map(() => {
      const rt = new THREE.WebGLArrayRenderTarget(FOAM_N, FOAM_N, FOAM_LAYERS, { depthBuffer: false });
      rt.texture.type = THREE.HalfFloatType; rt.texture.format = THREE.RGBAFormat;
      rt.texture.wrapS = rt.texture.wrapT = THREE.RepeatWrapping;
      rt.texture.minFilter = rt.texture.magFilter = THREE.LinearFilter; rt.texture.generateMipmaps = false;
      return rt;
    });
    this.jTag = [new Array(FOAM_LAYERS).fill(null), new Array(FOAM_LAYERS).fill(null)];
    this.mSpecJ = fsMat(FS_SPECTRUM_J, { uSea: this.sea, uSwell: this.swell, uGauss: { value: null }, uN: { value: FOAM_N }, uL: { value: 1 }, uTimeW: { value: 0 }, uBand: { value: new THREE.Vector2() } });
    this.mFFT1 = fsMat(fftShader(1), { uA: { value: null }, uSize: { value: FOAM_N }, uSub: { value: 2 }, uAxis: { value: 0 } });
    this.mJ = fsMat(FS_JSTORE, { uA: { value: null }, uChop: { value: 1 } });
    this.foamRT = makeRT(FOAM_N, FOAM_N, { mip: true, wrap: THREE.RepeatWrapping, aniso: 8 });
    this.mFoam = fsMat(FS_FOAMACC, {
      uJ0: { value: this.jArr[0].texture }, uJ1: { value: this.jArr[1].texture }, uAges: { value: new Float32Array(FOAM_TAPS) }, uLayers: { value: new Int32Array(FOAM_TAPS) },
      uThresh0: { value: 0.3 }, uThresh1: { value: 0.3 }, uDrift0: { value: new THREE.Vector2() }, uDrift1: { value: new THREE.Vector2() }, uWindUV: { value: new THREE.Vector2() },
    });
    U.uFoamHist.value = this.foamRT.texture;
    U.uDispArr.value = this.dispArr.texture;
    U.uMomArr.value = this.momArr.texture;
    U.uCascL.value.set(CASCADES[0].L, CASCADES[1].L, CASCADES[2].L);
  }
  setSea(w) {
    this.sea.value.set(w.seaHs, w.seaL, w.windDir * DEG, 0);
    this.swell.value.set(w.swellHs, w.swellL, w.swellDir * DEG, 0);
  }
  // Surface maps at absolute time t.
  update(t, w) {
    this.setSea(w);
    const tw = ((t % 3600) + 3600) % 3600;
    for (let c = 0; c < 3; c++) {
      const C = CASCADES[c];
      const u = this.mSpec.uniforms;
      u.uGauss.value = this.gauss[c]; u.uL.value = C.L; u.uTimeW.value = tw; u.uBand.value.set(C.kMin, C.kMax);
      runPass(this.mSpec, this.ping);
      let src = this.ping, dst = this.pong;
      const f = this.mFFT.uniforms;
      for (let axis = 0; axis < 2; axis++) for (let sub = 2; sub <= this.N; sub *= 2) {
        f.uA.value = src.textures[0]; f.uB.value = src.textures[1]; f.uSub.value = sub; f.uAxis.value = axis;
        runPass(this.mFFT, dst);
        const tmp = src; src = dst; dst = tmp;
      }
      this.mCombine.uniforms.uA.value = src.textures[0]; this.mCombine.uniforms.uB.value = src.textures[1];
      this.mCombine.uniforms.uChop.value = w.chop;
      runPass(this.mCombine, this.maps);
      for (const [k, dst2] of [[0, this.dispArr], [1, this.momArr]]) {
        dst2.texture.generateMipmaps = c === 2;
        this.mLayer.uniforms.uTex.value = this.maps.textures[k];
        runPass(this.mLayer, dst2, c);
      }
    }
  }
  // Foam: Jacobian samples on a fixed 0.25 s grid. weatherAt(T) makes each sample a pure function of T.
  updateFoam(t, weatherAt, epoch) {
    const kNow = Math.floor(t / FOAM_DT);
    const ages = this.mFoam.uniforms.uAges.value, layers = this.mFoam.uniforms.uLayers.value;
    ages.fill(-1); layers.fill(0);
    const seaSave = this.sea.value.clone(), swellSave = this.swell.value.clone();
    for (let i = 0; i < FOAM_TAPS - 1; i++) {
      const k = kNow - i, T = k * FOAM_DT;
      const lay = ((k % FOAM_LAYERS) + FOAM_LAYERS) % FOAM_LAYERS;
      const wT = weatherAt(T);
      const tag = `${epoch}:${k}`;
      for (let c = 0; c < 2; c++) {
        if (this.jTag[c][lay] === tag) continue;
        this.setSea(wT);
        const C = CASCADES[c], u = this.mSpecJ.uniforms;
        u.uGauss.value = this.gauss[c]; u.uL.value = C.L; u.uTimeW.value = ((T % 3600) + 3600) % 3600; u.uBand.value.set(C.kMin, C.kMax);
        runPass(this.mSpecJ, this.jping);
        let src = this.jping, dst = this.jpong;
        const f = this.mFFT1.uniforms;
        for (let axis = 0; axis < 2; axis++) for (let sub = 2; sub <= FOAM_N; sub *= 2) {
          f.uA.value = src.texture; f.uSub.value = sub; f.uAxis.value = axis;
          runPass(this.mFFT1, dst);
          const tmp = src; src = dst; dst = tmp;
        }
        this.mJ.uniforms.uA.value = src.texture; this.mJ.uniforms.uChop.value = wT.chop;
        runPass(this.mJ, this.jArr[c], lay);
        this.jTag[c][lay] = tag;
      }
      ages[i] = t - T; layers[i] = lay;
    }
    this.sea.value.copy(seaSave); this.swell.value.copy(swellSave);
    const w = weatherAt(t), u = this.mFoam.uniforms;
    const fo = w.foam;
    const none = (1 - smooth(0.02, 0.09, fo)) * 0.5;
    // thresholds sit at measured Jacobian percentiles: ~1 % of the sea breaking at Bft 5, ~8 % in a storm
    u.uThresh0.value = lerp(0.884, 0.815, smooth(0.14, 0.95, fo)) - none;
    u.uThresh1.value = lerp(0.806, 0.824, smooth(0.14, 0.95, fo)) - none;
    const wd = [Math.cos(w.windDir * DEG), Math.sin(w.windDir * DEG)];
    const drift = 0.015 * w.wind;
    u.uDrift0.value.set(wd[0] * drift / CASCADES[0].L, wd[1] * drift / CASCADES[0].L);
    u.uDrift1.value.set(wd[0] * drift / CASCADES[1].L, wd[1] * drift / CASCADES[1].L);
    u.uWindUV.value.set(wd[0], wd[1]);
    runPass(this.mFoam, this.foamRT);
  }
}

// ---------------- CPU mirror of the long waves -----------------------------
class WaveCPU {
  constructor() {
    const cand = [];
    const ref = ['calm', 'trade', 'fog', 'gale', 'clearing'].map(k => fullWeather(PRESETS[k]));
    const lists = ref.map(() => []);
    for (let c = 0; c < 2; c++) {
      const C = CASCADES[c], dk = TAU / C.L;
      const nMax = c === 0 ? 40 : 26;
      for (let m = -nMax; m <= nMax; m++) for (let n = -nMax; n <= nMax; n++) {
        const kx = n * dk, kz = m * dk, k = Math.hypot(kx, kz);
        if (k < Math.max(C.kMin, 1e-4) || k >= Math.min(C.kMax, c === 0 ? 1e9 : TAU / 7.0)) continue;
        const g = gaussPair(n, m, c, 0);
        const mode = { kx, kz, k, om: Math.floor(Math.sqrt(GRAV * k) / OMEGA_Q) * OMEGA_Q, gr: g[0], gi: g[1], dk, c, id: cand.length };
        cand.push(mode);
        const gm = Math.hypot(mode.gr, mode.gi);
        ref.forEach((w, ri) => lists[ri].push([gm * Math.sqrt(spectrumCPU(kx, kz, w)) * dk, mode.id]));
      }
    }
    const chosen = new Set();
    for (const l of lists) { l.sort((a, b) => b[0] - a[0]); for (let i = 0; i < 560; i++) chosen.add(l[i][1]); }
    this.modes = [...chosen].sort((a, b) => a - b).map(i => cand[i]);
    const n = this.modes.length;
    this.n = n;
    this.amp = new Float64Array(n); this.phase = new Float64Array(n);
    this.kx = Float64Array.from(this.modes, m => m.kx); this.kz = Float64Array.from(this.modes, m => m.kz);
    this.om = Float64Array.from(this.modes, m => m.om); this.k = Float64Array.from(this.modes, m => m.k);
    this.modes.forEach((m, i) => { this.phase[i] = Math.atan2(m.gi, m.gr); });
    this.chop = 1;
    this.key = '';
  }
  setWeather(w) {
    const key = `${w.seaHs.toFixed(4)}|${w.seaL.toFixed(3)}|${w.windDir.toFixed(3)}|${w.swellHs.toFixed(4)}|${w.swellL.toFixed(3)}|${w.swellDir.toFixed(3)}`;
    this.chop = w.chop;
    if (key === this.key) return;
    this.key = key;
    for (let i = 0; i < this.n; i++) {
      const m = this.modes[i];
      this.amp[i] = 2 * Math.hypot(m.gr, m.gi) * Math.sqrt(spectrumCPU(m.kx, m.kz, w)) * m.dk * 0.5;
    }
  }
  // Heights at many points rigidly attached to the hull, using the angle-sum identity so each
  // step needs only one sine and cosine per wave. Choppy displacement is applied to first order.
  hullHeights(X, Z, t, focus, pts, out) {
    const n = this.n, np = pts.length;
    if (!this.hc || this.hcPts !== pts) {
      this.hc = new Float64Array(n * np); this.hs = new Float64Array(n * np); this.hcPts = pts;
      for (let p = 0; p < np; p++) for (let i = 0; i < n; i++) { const a = this.kx[i] * pts[p].x + this.kz[i] * pts[p].z; this.hc[p * n + i] = Math.cos(a); this.hs[p * n + i] = Math.sin(a); }
      this.cb = new Float64Array(n); this.sb = new Float64Array(n);
    }
    const A = this.amp, cb = this.cb, sb = this.sb;
    for (let i = 0; i < n; i++) { const b = this.kx[i] * X + this.kz[i] * Z - this.om[i] * t + this.phase[i]; cb[i] = A[i] * Math.cos(b); sb[i] = A[i] * Math.sin(b); }
    const chop = this.chop, hc = this.hc, hs = this.hs, KX = this.kx, KZ = this.kz, K = this.k;
    for (let p = 0; p < np; p++) {
      let h = 0, dx = 0, dz = 0, gx = 0, gz = 0;
      const o = p * n;
      for (let i = 0; i < n; i++) {
        const c = hc[o + i] * cb[i] - hs[o + i] * sb[i], s = hs[o + i] * cb[i] + hc[o + i] * sb[i];
        h += c; const sk = s / K[i];
        dx -= KX[i] * sk; dz -= KZ[i] * sk; gx -= KX[i] * s; gz -= KZ[i] * s;
      }
      h -= chop * (dx * gx + dz * gz);
      if (focus) h += focusEval(focus, X + pts[p].x, Z + pts[p].z, t)[0];
      out[p] = h;
    }
    return out;
  }
  // Eulerian height at world (x,z): inverts the choppy displacement with a few fixed-point steps.
  height(x, z, t, focus, iters = 2) {
    let qx = x, qz = z;
    const n = this.n, A = this.amp, P = this.phase, KX = this.kx, KZ = this.kz, OM = this.om, K = this.k;
    for (let it = 0; it < iters; it++) {
      let dx = 0, dz = 0;
      for (let i = 0; i < n; i++) {
        const s = Math.sin(KX[i] * qx + KZ[i] * qz - OM[i] * t + P[i]) * A[i] / K[i];
        dx -= KX[i] * s; dz -= KZ[i] * s;
      }
      if (focus) { const f = focusEval(focus, qx, qz, t); dx += f[1]; dz += f[2]; }
      qx = x - dx * this.chop; qz = z - dz * this.chop;
    }
    let h = 0;
    for (let i = 0; i < n; i++) h += A[i] * Math.cos(KX[i] * qx + KZ[i] * qz - OM[i] * t + P[i]);
    if (focus) h += focusEval(focus, qx, qz, t)[0];
    return h;
  }
}

// ---------------- focused wave group (a "freak wave" staged for the film) ---
// focus = {x,z,t,A,dx,dz,L}
const FOCUS_RATIOS = [0.66, 0.78, 0.9, 1.0, 1.14, 1.3, 1.52];
function focusEval(f, x, z, t) {
  if (!f || f.A <= 0) return [0, 0, 0];
  const rx = x - f.x, rz = z - f.z, tau = t - f.t;
  const cg = 0.5 * Math.sqrt(GRAV * f.L / TAU);
  const along = rx * f.dx + rz * f.dz - cg * tau, across = -rx * f.dz + rz * f.dx;
  const env = Math.exp(-(along * along) / (2 * (0.95 * f.L) ** 2) - (across * across) / (2 * (0.8 * f.L) ** 2)) * Math.exp(-tau * tau / (2 * 9 * 9));
  if (env < 1e-3) return [0, 0, 0];
  let h = 0, d = 0;
  const d0 = rx * f.dx + rz * f.dz;
  for (const r of FOCUS_RATIOS) {
    const k = TAU / (f.L * r), om = Math.sqrt(GRAV * k), th = k * d0 - om * tau;
    h += Math.cos(th); d -= Math.sin(th);
  }
  const a = f.A * env / FOCUS_RATIOS.length;
  return [h * a, d * a * f.dx, d * a * f.dz];
}
const GLSL_FOCUS = `
uniform vec4 uFocus, uFocus2;   // (x,z,tau,A) , (dx,dz,L,0)  in render space
vec3 focusWave(vec2 p){
  if(uFocus.w <= 0.0) return vec3(0.0);
  vec2 r = p - uFocus.xy; float tau = uFocus.z; float L = uFocus2.z; vec2 dir = uFocus2.xy;
  float cg = 0.5*sqrt(9.81*L/TAU);
  float along = dot(r,dir) - cg*tau, across = -r.x*dir.y + r.y*dir.x;
  float env = exp(-(along*along)/(2.0*0.9025*L*L) - (across*across)/(2.0*0.64*L*L))*exp(-tau*tau/162.0);
  if(env < 0.001) return vec3(0.0);
  float rat[7] = float[7](0.66,0.78,0.9,1.0,1.14,1.3,1.52);
  float h=0.0, d=0.0; float d0 = dot(r,dir);
  for(int i=0;i<7;i++){ float k=TAU/(L*rat[i]); float th = k*d0 - sqrt(9.81*k)*tau; h+=cos(th); d-=sin(th); }
  float a = uFocus.w*env/7.0;
  return vec3(d*a*dir.x, h*a, d*a*dir.y);
}
`;
