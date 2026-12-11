// ------------------------------------------------------------------ sky -----
// Single-scattering Rayleigh + Mie atmosphere, baked into an HDR equirect env
// map (with mips for rough reflections) + 9-coefficient SH for sky irradiance.
const ATMO = { iSun: 22.0, rPlanet: 6371e3, rAtmos: 6471e3, kRlh: [5.5e-6, 13.0e-6, 22.4e-6], kMie: 30e-6, shRlh: 8e3, shMie: 1.4e3, g: 0.80, h0: 600 };

const GLSL_ATMO = /* glsl */`
uniform vec3 uSunDir;
uniform vec3 uGroundRad;
vec2 rsi(vec3 r0, vec3 rd, float sr){
  float a = dot(rd, rd), b = 2.0*dot(rd, r0), c = dot(r0, r0) - sr*sr, d = b*b - 4.0*a*c;
  if (d < 0.0) return vec2(1e5, -1e5);
  return vec2((-b - sqrt(d))/(2.0*a), (-b + sqrt(d))/(2.0*a));
}
vec3 atmosphere(vec3 r){
  const float iSun = ${ATMO.iSun.toFixed(2)}, rPlanet = ${ATMO.rPlanet.toFixed(1)}, rAtmos = ${ATMO.rAtmos.toFixed(1)};
  const vec3 kRlh = vec3(${ATMO.kRlh.map(v => v.toExponential(4)).join(',')});
  const float kMie = ${ATMO.kMie.toExponential(4)}, shRlh = ${ATMO.shRlh.toFixed(1)}, shMie = ${ATMO.shMie.toFixed(1)}, g = ${ATMO.g.toFixed(3)};
  vec3 r0 = vec3(0.0, rPlanet + ${ATMO.h0.toFixed(1)}, 0.0);
  vec3 pSun = normalize(uSunDir); r = normalize(r);
  vec2 p = rsi(r0, r, rAtmos);
  if (p.x > p.y) return vec3(0.0);
  p.x = max(p.x, 0.0);
  vec2 pp = rsi(r0, r, rPlanet);
  if (pp.x > 0.0) p.y = min(p.y, pp.x);
  const int IST = 32, JST = 10;
  float iStep = (p.y - p.x)/float(IST);
  float iTime = p.x;
  vec3 totalRlh = vec3(0.0), totalMie = vec3(0.0);
  float iOdRlh = 0.0, iOdMie = 0.0;
  float mu = dot(r, pSun), mumu = mu*mu, gg = g*g;
  float pRlh = 3.0/(16.0*PI)*(1.0 + mumu);
  float pMie = 3.0/(8.0*PI)*((1.0 - gg)*(mumu + 1.0))/(pow(1.0 + gg - 2.0*mu*g, 1.5)*(2.0 + gg));
  for (int i = 0; i < IST; i++){
    vec3 iPos = r0 + r*(iTime + iStep*0.5);
    float iH = length(iPos) - rPlanet;
    float odR = exp(-iH/shRlh)*iStep, odM = exp(-iH/shMie)*iStep;
    iOdRlh += odR; iOdMie += odM;
    float jStep = rsi(iPos, pSun, rAtmos).y/float(JST);
    float jTime = 0.0, jOdRlh = 0.0, jOdMie = 0.0;
    for (int j = 0; j < JST; j++){
      vec3 jPos = iPos + pSun*(jTime + jStep*0.5);
      float jH = length(jPos) - rPlanet;
      jOdRlh += exp(-jH/shRlh)*jStep; jOdMie += exp(-jH/shMie)*jStep;
      jTime += jStep;
    }
    vec3 attn = exp(-(kMie*(iOdMie + jOdMie) + kRlh*(iOdRlh + jOdRlh)));
    totalRlh += odR*attn; totalMie += odM*attn;
    iTime += iStep;
  }
  return iSun*(pRlh*kRlh*totalRlh + pMie*kMie*totalMie);
}
vec3 skyRadiance(vec3 d){
  vec3 s = atmosphere(vec3(d.x, max(d.y, 0.0005), d.z));
  // below the horizon: distant ground seen through haze
  float below = smoothstep(0.0, -0.06, d.y);
  return mix(s, uGroundRad + s*0.4, below);
}
`;

const SKYBAKE_FRAG = /* glsl */`
precision highp float;
${GLSL_NOISE}
${GLSL_ATMO}
in vec2 vUv;
void main(){
  float phi = (vUv.x - 0.5)*2.0*PI, th = (vUv.y - 0.5)*PI;
  vec3 d = vec3(sin(phi)*cos(th), sin(th), -cos(phi)*cos(th));
  gl_FragColor = vec4(skyRadiance(d), 1.0);
}
`;

function sunTransmittanceJS() {
  const { rPlanet: R, rAtmos: Ra, kRlh, kMie, shRlh, shMie, h0 } = ATMO;
  const r0 = [0, R + h0, 0], d = [SUN.x, SUN.y, SUN.z];
  const b = 2 * (r0[1] * d[1]), c = r0[1] * r0[1] - Ra * Ra;
  const tEnd = (-b + Math.sqrt(b * b - 4 * c)) / 2;
  const N = 400; const dt = tEnd / N;
  let odR = 0, odM = 0;
  for (let i = 0; i < N; i++) {
    const t = (i + 0.5) * dt;
    const p = [r0[0] + d[0] * t, r0[1] + d[1] * t, r0[2] + d[2] * t];
    const h = Math.hypot(p[0], p[1], p[2]) - R;
    odR += Math.exp(-h / shRlh) * dt; odM += Math.exp(-h / shMie) * dt;
  }
  return kRlh.map(k => Math.exp(-(k * odR + kMie * odM)));
}

const SH_Y = (x, y, z) => [0.282095, 0.488603 * y, 0.488603 * z, 0.488603 * x, 1.092548 * x * y, 1.092548 * y * z, 0.315392 * (3 * z * z - 1), 1.092548 * x * z, 0.546274 * (x * x - y * y)];
function projectSH(data, W, H) {
  const L = Array.from({ length: 9 }, () => [0, 0, 0]);
  for (let j = 0; j < H; j++) {
    const th = ((j + 0.5) / H - 0.5) * Math.PI;
    const dOmega = (2 * Math.PI / W) * (Math.PI / H) * Math.cos(th);
    for (let i = 0; i < W; i++) {
      const phi = ((i + 0.5) / W - 0.5) * 2 * Math.PI;
      const x = Math.sin(phi) * Math.cos(th), y = Math.sin(th), z = -Math.cos(phi) * Math.cos(th);
      const Y = SH_Y(x, y, z);
      const o = (j * W + i) * 4;
      for (let k = 0; k < 9; k++) for (let c = 0; c < 3; c++) L[k][c] += data[o + c] * Y[k] * dOmega;
    }
  }
  const A = [Math.PI, 2 * Math.PI / 3, 2 * Math.PI / 3, 2 * Math.PI / 3, Math.PI / 4, Math.PI / 4, Math.PI / 4, Math.PI / 4, Math.PI / 4];
  return { L, E: L.map((v, k) => v.map(c => c * A[k])) };
}
function evalSH(E, n) { const Y = SH_Y(n[0], n[1], n[2]); const o = [0, 0, 0]; for (let k = 0; k < 9; k++) for (let c = 0; c < 3; c++) o[c] += E[k][c] * Y[k]; return o; }

const SKY = {};
function bakeSky(renderer) {
  const T = sunTransmittanceJS();
  SKY.sunTrans = T;
  SKY.sunIrr = T.map(t => t * ATMO.iSun);
  const mat = new THREE.ShaderMaterial({ uniforms: { uSunDir: { value: SUN.clone() }, uGroundRad: { value: new THREE.Vector3(0, 0, 0) } }, vertexShader: FS_VERT, fragmentShader: SKYBAKE_FRAG, depthTest: false, depthWrite: false });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat); quad.frustumCulled = false;
  const scene = new THREE.Scene(); scene.add(quad);
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const small = new THREE.WebGLRenderTarget(128, 64, { type: THREE.FloatType, depthBuffer: false });
  const px = new Float32Array(128 * 64 * 4);
  const renderSmall = () => { renderer.setRenderTarget(small); renderer.render(scene, cam); renderer.readRenderTargetPixels(small, 0, 0, 128, 64, px); };
  // pass 1: sky only (ground black) -> irradiance on the ground -> ground radiance
  renderSmall();
  let sh = projectSH(px, 128, 64);
  const Eup = evalSH(sh.E, [0, 1, 0]);
  const gAlb = [0.16, 0.17, 0.11];
  const gr = [0, 1, 2].map(c => gAlb[c] / Math.PI * (Eup[c] + SKY.sunIrr[c] * Math.max(SUN.y, 0) * 0.7));
  mat.uniforms.uGroundRad.value.set(gr[0], gr[1], gr[2]);
  // pass 2: full env with ground
  renderSmall();
  sh = projectSH(px, 128, 64);
  SKY.sh = sh.E.map(v => new THREE.Vector3(v[0], v[1], v[2]));
  SKY.shL = sh.L;
  SKY.groundRad = gr;
  // HDR equirect env with mips
  const env = new THREE.WebGLRenderTarget(1024, 512, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
  env.texture.wrapS = THREE.RepeatWrapping; env.texture.wrapT = THREE.ClampToEdgeWrapping;
  renderer.setRenderTarget(env); renderer.render(scene, cam);
  renderer.setRenderTarget(null);
  SKY.env = env.texture;
  // a few reference values for exposure / fog
  const zen = evalSH(sh.L, [0, 1, 0]);
  SKY.zenith = zen;
  small.dispose(); mat.dispose();
  logT(`sky: sunIrr=${SKY.sunIrr.map(v => v.toFixed(2))} Eup=${Eup.map(v => v.toFixed(2))} ground=${gr.map(v => v.toFixed(3))}`);
}
