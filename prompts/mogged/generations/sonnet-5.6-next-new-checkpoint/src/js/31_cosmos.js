// ---------- cosmic scales: galaxy (light-years), cosmic web (Mly), observable universe (radius 1) ----------
// At these scales a world-ship is far below a pixel: every drive is drawn as a point of light in its
// propellant's colour, with its brightness hugely exaggerated (recorded in NOTES.md).

const FLEET_COLS = [[1.0, 0.082, 0.878], [0.42, 0.028, 1.0], [0.0, 0.306, 1.0], [1.0, 0.0, 0.045], [0.62, 1.0, 0.0], [1.0, 0.258, 0.0]];

const GAL = (() => {
  const gv = v3(0.298, -0.669, 0.678).normalize(), au = v3(0.275, -0.627, -0.731).normalize();
  const ar = new V3().crossVectors(au, gv).normalize();
  // disk normal: inclined 52 degrees to the line of sight at the galaxy shot
  const n = gv.clone().multiplyScalar(Math.cos(1.02)).addScaledVector(au, Math.sin(1.02)).addScaledVector(ar, 0.22).normalize();
  const c = ar.clone().multiplyScalar(-0.78).addScaledVector(gv, -0.55).addScaledVector(au, 0.3);
  c.addScaledVector(n, -c.dot(n)).normalize();
  const x = c.clone(), z = new V3().crossVectors(x, n).normalize();
  return { n, x, z, dirC: c, distLy: 26000, centre: c.clone().multiplyScalar(26000 * 9.4607e15) };
})();

// ---- point sprites with flux that survives being smaller than a pixel ----
const COS_PT_VERT = /* glsl */`
in vec3 aColor; in vec2 aSize;      // size in layer units, twinkle seed
uniform float uFocal, uGain, uMinPx, uMaxPx, uPow, uFocus, uThick;
out vec3 vCol; out float vViewZ; flat out float vSeed;
void main(){
  vSeed = aSize.y;
  vec4 mv = modelViewMatrix*vec4(position,1.0);
  float dist = max(length(mv.xyz), 1e-6);
  float px = aSize.x*uFocal/dist;
  float size = clamp(px, uMinPx, uMaxPx);
  float k = px < uMinPx ? pow(px/uMinPx, uPow) : 1.0;
  k *= smoothstep(aSize.x*0.6, aSize.x*4.0, dist);          // never a huge blob right at the lens
  if(uThick > 0.0){ float q = (dist - uFocus)/uThick; k *= exp(-q*q); }
  vCol = aColor*uGain*k;
  vViewZ = -mv.z;
  gl_Position = projectionMatrix*mv;
  gl_PointSize = size;
}`;
const COS_PT_FRAG = /* glsl */`
precision highp float; precision highp int;
in vec3 vCol; in float vViewZ; flat in float vSeed;
uniform float uOccl, uGalaxy;
${GLSL_TRANS}
out vec4 o;
void main(){
  if(uOccl > 0.5 && vViewZ > sceneViewZ()) discard;
  vec2 q = gl_PointCoord*2.0-1.0; float r2 = dot(q,q);
  if(r2 > 1.0) discard;
  if(uGalaxy > 0.5){
    // a disk seen at some tilt: bright warm core, two arms
    float a = vSeed*6.2831; vec2 p = mat2(cos(a), sin(a), -sin(a), cos(a))*q;
    p.y /= 0.28 + 0.72*fract(vSeed*7.13);
    float r = length(p), th = atan(p.y, p.x);
    if(r > 1.0) discard;
    float arm = 0.45 + 0.55*pow(0.5 + 0.5*cos(2.0*th - log(r + 0.05)*7.0 + vSeed*40.0), 2.0);
    vec3 col = vCol*arm*exp(-r*3.2) + vec3(1.0, 0.72, 0.36)*exp(-r*r*38.0)*max(vCol.r, max(vCol.g, vCol.b))*0.9;
    o = vec4(col*smoothstep(1.0, 0.7, r), 0.0);
    return;
  }
  o = vec4(vCol*exp(-r2*3.5), 0.0);
}`;

function cosmicPoints(pos, col, size, opts) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
  g.setAttribute('aSize', new THREE.BufferAttribute(size, 2));
  const m = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader: COS_PT_VERT, fragmentShader: COS_PT_FRAG,
    uniforms: Object.assign({ uFocal: { value: 1000 }, uGain: { value: 1 }, uMinPx: { value: opts.minPx ?? 1.6 }, uMaxPx: { value: opts.maxPx ?? 9 }, uPow: { value: opts.pow ?? 1.2 }, uOccl: { value: opts.occl ? 1 : 0 }, uFocus: { value: 1 }, uThick: { value: 0 }, uGalaxy: { value: opts.galaxy ? 1 : 0 } }, TRANS),
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true, depthTest: false, depthWrite: false,
  });
  const p = new THREE.Points(g, m); p.frustumCulled = false;
  return p;
}

// ---- backdrop: a soft violet-blue intergalactic glow, so the dark of space is never plain black ----
const BACKDROP_FRAG = /* glsl */`
precision highp float; precision highp int;
in vec2 vUv; out vec4 o;
uniform mat4 uInvProj; uniform mat3 uCamRot; uniform float uI;
${GLSL_NOISE}
float sat0(float x){ return clamp(x, 0.0, 1.0); }
void main(){
  vec4 v = uInvProj*vec4(vUv*2.0-1.0, 0.0, 1.0);
  vec3 d = normalize(uCamRot*(v.xyz/v.w));
  float a = fbm3(d*2.3 + 4.0, 5), b = fbm3(d*3.7 + 19.0, 5), c = fbm3(d*8.0 + 2.0, 4);
  vec3 col = vec3(0.008, 0.007, 0.034);
  col += vec3(0.062, 0.006, 0.075)*smoothstep(0.0, 0.40, a)*(0.5+1.0*sat0(c+0.5));
  col += vec3(0.000, 0.048, 0.080)*smoothstep(0.02, 0.45, b)*(0.5+1.0*sat0(c+0.5));
  float e = fbm3(d*2.9 + 31.0, 5), g = fbm3(d*3.3 + 47.0, 5);
  col += vec3(0.105, 0.046, 0.004)*smoothstep(0.05, 0.42, e)*(0.5+1.0*sat0(c+0.5));      // amber gas
  col += vec3(0.088, 0.008, 0.036)*smoothstep(0.08, 0.45, g)*(0.5+1.0*sat0(c+0.5));      // rose gas
  float am = sat0(a)*sat0(b)*8.0;
  col += mix(vec3(0.085, 0.022, 0.006), vec3(0.060, 0.034, 0.030), sat0(c+0.5))*smoothstep(0.04, 1.4, am)*(0.3+1.2*sat0(c+0.5));
  // far galaxies, a few pixels each
  vec3 q = d*140.0; vec3 id = floor(q); float h = h31(id);
  if(h > 0.987){ vec3 o3 = h33(id+7.0)*0.6+0.2; float r = length(fract(q)-o3); col += mix(vec3(1.0,0.62,0.3), vec3(0.4,0.65,1.0), h33(id).x)*exp(-r*r*70.0)*(h-0.987)*55.0; }
  o = vec4(col*uI*1.35, 0.0);
}`;

// ---- the galaxy as a medium: stars' diffuse light, hydrogen knots and dust ----
const GALVOL_FRAG = /* glsl */`
precision highp float; precision highp int;
in vec2 vUv; out vec4 o;
uniform mat4 uInvProj; uniform mat3 uCamRot; uniform vec3 uCam; uniform mat3 uGal; uniform float uI, uSampleRot;
${GLSL_NOISE}
float armPhase(float r, float th){ return th - log(max(r,800.0)/2600.0)/0.27; }
void main(){
  vec4 v = uInvProj*vec4(vUv*2.0-1.0, 0.0, 1.0);
  vec3 wd = normalize(uCamRot*(v.xyz/v.w));
  vec3 rd = uGal*wd, ro = uCam;            // galaxy frame: y = disk normal, units kly
  const float H = 3.5, Rm = 62.0;
  float t0 = 0.0, t1 = 1e9;
  if(abs(rd.y) > 1e-6){ float ta = (-H-ro.y)/rd.y, tb = (H-ro.y)/rd.y; t0 = max(t0, min(ta,tb)); t1 = min(t1, max(ta,tb)); }
  float b = dot(ro.xz, rd.xz), a = dot(rd.xz, rd.xz), c = dot(ro.xz, ro.xz) - Rm*Rm;
  float h = b*b - a*c; if(h <= 0.0) discard; h = sqrt(h);
  t0 = max(t0, (-b-h)/a); t1 = min(t1, (-b+h)/a);
  if(t1 <= t0) discard;
  float jit = fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))) + uSampleRot*0.318);
  const int N = 64;
  vec3 sum = vec3(0.0), trans = vec3(1.0);
  float dt = (t1-t0)/float(N);
  for(int i=0;i<N;i++){
    float tt = t0 + (float(i)+jit)*dt;
    vec3 p = ro + rd*tt;
    float r = length(p.xz);
    float th = atan(p.z, p.x);
    // sheared coordinates, so that clouds and lanes are drawn out along the arms
    float ph0 = armPhase(r*1000.0, th);
    vec2 sq = vec2(ph0*max(r,3.0)*0.55, r);
    float warp = fbm2(p.xz*0.13, 4), rough = fbm2(sq*0.42 + 11.0, 5);
    float ph = ph0 + warp*1.6 + rough*0.9;
    float arm = pow(0.5+0.5*cos(2.0*ph), 2.2) + 0.6*pow(0.5+0.5*cos(5.0*ph + 1.3 + 3.0*warp), 3.0)*smoothstep(7.0,16.0,r);
    float dust = pow(0.5+0.5*cos(2.0*ph - 1.05), 4.0) + 0.55*pow(0.5+0.5*cos(7.0*ph + 2.0*rough*3.0), 6.0);
    float edge = smoothstep(55.0, 28.0, r + warp*14.0);
    float thin = exp(-abs(p.y)/0.55);
    float clump = fbm2(p.xz*0.75 + 3.7, 4);
    float disk = exp(-r/14.0)*edge*thin*sat01(0.72 + 1.5*clump);
    float knots = noise2(p.xz*0.9) + 0.5*noise2(p.xz*2.1), fine = noise2(p.xz*2.6+7.0);
    float bulge = exp(-(r*r + p.y*p.y*5.0)/14.0)*1.5 + exp(-(r*r+p.y*p.y*3.0)/90.0)*0.14;
    vec3 young = mix(vec3(0.10,0.32,1.0), vec3(0.30,0.75,1.0), sat01(fine+0.5));
    vec3 em = young*disk*(0.05 + arm*(0.50 + 1.2*max(fine,0.0)));
    em += vec3(1.0,0.10,0.40)*disk*arm*smoothstep(0.38, 0.85, knots)*3.2*smoothstep(4.0, 7.0, r);
    em += vec3(1.0,0.50,0.11)*bulge*0.9 + vec3(1.0,0.36,0.05)*disk*exp(-r/7.5)*1.25;
    float k = dust*exp(-abs(p.y)/0.22)*edge*smoothstep(1.2,4.0,r)*sat01(0.55 + 1.7*fbm2(sq*0.9 + 41.0,4))*3.4;
    vec3 ext = exp(-vec3(0.55,0.85,1.25)*k*dt);
    // fade very near samples so that flying through the disk stays smooth
    float near = smoothstep(0.0, 1.5, tt);
    sum += em*trans*dt*near;
    trans *= ext;
  }
  o = vec4(sum*uI*0.55, 0.0);
}`;

// ---- volumetric glow of a matter distribution held in a 3D texture ----
const WEBVOL_FRAG = /* glsl */`
precision highp float; precision highp int; precision highp sampler3D;
in vec2 vUv; out vec4 o;
uniform mat4 uInvProj; uniform mat3 uCamRot; uniform vec3 uCam; uniform sampler3D uVol; uniform float uI, uSampleRot, uRad, uScale, uSphere, uTime, uFocus, uThick;
${GLSL_TRANS}
vec3 hueRot(vec3 c, float a){ const vec3 k = vec3(0.57735027); float ca = cos(a), sa = sin(a); return c*ca + cross(k, c)*sa + k*dot(k, c)*(1.0-ca); }
void main(){
  vec4 v = uInvProj*vec4(vUv*2.0-1.0, 0.0, 1.0);
  vec3 vdir = normalize(v.xyz/v.w);
  vec3 rd = normalize(uCamRot*vdir), ro = uCam;          // units of the sphere radius uRad
  float b = dot(ro, rd), c = dot(ro, ro) - uRad*uRad;
  float h = b*b - c; if(h <= 0.0) discard; h = sqrt(h);
  float t0 = max(0.0, -b-h), t1 = -b+h;
  if(uSphere > 0.5){ float sz = sceneViewZ(); if(sz < 1e29) t1 = min(t1, sz/max(-vdir.z,1e-4)); }
  if(t1 <= t0) discard;
  float jit = fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))) + uSampleRot*0.318);
  if(uThick > 0.0){ t0 = max(t0, uFocus - 1.8*uThick); t1 = min(t1, uFocus + 1.8*uThick); if(t1 <= t0) discard; }
  const int N = 110;
  float dt = (t1-t0)/float(N);
  vec3 sum = vec3(0.0);
  for(int i=0;i<N;i++){
    vec3 p = ro + rd*(t0 + (float(i)+jit)*dt);
    float r = length(p)/uRad;
    float d = texture(uVol, p*uScale + 0.5).r;
    float edge = 1.0 - smoothstep(uSphere > 0.5 ? 0.78 : 0.35, 1.0, r);
    float fine = texture(uVol, p*uScale*3.7 + 0.21).r;
    d *= 0.72 + 0.6*fine;
    if(uThick <= 0.0) d = pow(d, 1.25);
    float f = pow(d, 4.5)*5.0;
    float st = t0 + (float(i)+jit)*dt;
    if(uThick > 0.0){ float q = (st - uFocus)/uThick; f *= exp(-q*q); }
    else f *= exp(-(st - t0)*2.4/uRad)*1.5;
    // filaments run blue to violet, the dense nodes gold and rose; false colour, whose hue drifts from region to region
    vec3 col = mix(vec3(0.02,0.30,1.0), vec3(0.55,0.04,1.0), smoothstep(0.22,0.42,d));
    col = mix(col, vec3(1.0,0.10,0.32), smoothstep(0.38,0.52,d));
    col = mix(col, vec3(1.0,0.52,0.04), smoothstep(0.52,0.70,d));
    float reg = sin(p.x*2.7/uRad + 1.3) + sin(p.y*2.1/uRad + 4.1) + sin(p.z*2.4/uRad + 2.2) + 1.6*(sin(rd.x*7.3 + 1.3) + sin(rd.y*6.1 + 4.1) + sin(rd.z*5.3 + 2.2));
    col = hueRot(col, clamp(reg*0.2, -1.15, 1.15)*mix(1.0, 0.5, smoothstep(0.5, 0.8, d)));
    float near = smoothstep(0.0, 0.12*uRad, t0 + (float(i)+jit)*dt);
    sum += col*f*edge*near*dt;
  }
  sum *= uI/uRad;
  // the sphere's own faint skin of light
  if(uSphere > 0.5 && c > 0.0){
    float mu = sqrt(max(0.0, h*h))/uRad;
    sum += uI*(vec3(0.10,0.22,0.85)*pow(max(0.0, 1.0-mu), 3.0)*0.36 + vec3(0.016,0.008,0.050)*mu);
  }
  o = vec4(sum, 0.0);
}`;

function fsQuadMesh(mat) { const m = new THREE.Mesh(fsGeo, mat); m.frustumCulled = false; return m; }
function cosFsMaterial(frag, uniforms) {
  return fsMaterial(frag, uniforms, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true });
}

// ---- 3D FFT, radix 2 ----
function fft1(re, im, off, stride, n, inv) {
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { const a = off + i * stride, b = off + j * stride; let t = re[a]; re[a] = re[b]; re[b] = t; t = im[a]; im[a] = im[b]; im[b] = t; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (inv ? 2 : -2) * Math.PI / len, wr = Math.cos(ang), wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const a = off + (i + k) * stride, b = off + (i + k + len / 2) * stride;
        const xr = re[b] * cr - im[b] * ci, xi = re[b] * ci + im[b] * cr;
        re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi;
        const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t;
      }
    }
  }
}
function fft3(re, im, n, inv) {
  for (let z = 0; z < n; z++) for (let y = 0; y < n; y++) fft1(re, im, (z * n + y) * n, 1, n, inv);
  for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) fft1(re, im, z * n * n + x, n, n, inv);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) fft1(re, im, y * n + x, n * n, n, inv);
}

// Zel'dovich approximation: Gaussian random field -> displacement -> filaments, walls and voids
function zeldovich(count, seed, kc = 17, rmsDisp = 0.050) {
  const n = 64, n3 = n * n * n;
  const R = new Rand(seed);
  const re = new Float64Array(n3), im = new Float64Array(n3);
  for (let i = 0; i < n3; i++) re[i] = Math.sqrt(-2 * Math.log(Math.max(1e-12, R.r(0, 1)))) * Math.cos(TAU * R.r(0, 1));
  fft3(re, im, n, false);
  const disp = [new Float64Array(n3), new Float64Array(n3), new Float64Array(n3)];
  const dim = [new Float64Array(n3), new Float64Array(n3), new Float64Array(n3)];
  for (let z = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = (z * n + y) * n + x;
    const kx = x <= n / 2 ? x : x - n, ky = y <= n / 2 ? y : y - n, kz = z <= n / 2 ? z : z - n;
    const k2 = kx * kx + ky * ky + kz * kz;
    if (!k2) continue;
    const k = Math.sqrt(k2);
    const amp = Math.pow(k, -0.55) * Math.exp(-k2 / (2 * kc * kc));
    const ar = re[i] * amp / k2, ai = im[i] * amp / k2;
    const kk = [kx, ky, kz];
    for (let d = 0; d < 3; d++) { disp[d][i] = -kk[d] * ai; dim[d][i] = kk[d] * ar; }
  }
  for (let d = 0; d < 3; d++) fft3(disp[d], dim[d], n, true);
  let rms = 0;
  for (let i = 0; i < n3; i++) rms += disp[0][i] * disp[0][i] + disp[1][i] * disp[1][i] + disp[2][i] * disp[2][i];
  const scale = rmsDisp / Math.sqrt(rms / n3);
  const at = (d, x, y, z) => disp[d][(((z & (n - 1)) * n) + (y & (n - 1))) * n + (x & (n - 1))];
  const sample = (d, px, py, pz) => {
    const x = px * n, y = py * n, z = pz * n, ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
    const fx = x - ix, fy = y - iy, fz = z - iz;
    let s = 0;
    for (let c = 0; c < 8; c++) {
      const dx = c & 1, dy = (c >> 1) & 1, dz = (c >> 2) & 1;
      s += at(d, ix + dx, iy + dy, iz + dz) * (dx ? fx : 1 - fx) * (dy ? fy : 1 - fy) * (dz ? fz : 1 - fz);
    }
    return s * scale;
  };
  const out = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const qx = R.r(0, 1), qy = R.r(0, 1), qz = R.r(0, 1);
    const p = [qx + sample(0, qx, qy, qz), qy + sample(1, qx, qy, qz), qz + sample(2, qx, qy, qz)];
    for (let d = 0; d < 3; d++) out[i * 3 + d] = p[d] - Math.floor(p[d]);
  }
  // density on a grid for the glow and for colouring
  const g = 128, rho = new Float32Array(g * g * g);
  for (let i = 0; i < count; i++) {
    const x = out[i * 3] * g - 0.5, y = out[i * 3 + 1] * g - 0.5, z = out[i * 3 + 2] * g - 0.5;
    const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z), fx = x - ix, fy = y - iy, fz = z - iz;
    for (let c = 0; c < 8; c++) {
      const dx = c & 1, dy = (c >> 1) & 1, dz = (c >> 2) & 1;
      rho[((((iz + dz) & (g - 1)) * g + ((iy + dy) & (g - 1))) * g) + ((ix + dx) & (g - 1))] += (dx ? fx : 1 - fx) * (dy ? fy : 1 - fy) * (dz ? fz : 1 - fz);
    }
  }
  const mean = count / (g * g * g);
  const vol = new Uint8Array(g * g * g);
  for (let i = 0; i < vol.length; i++) vol[i] = Math.min(255, Math.round(255 * clamp(Math.log(1 + rho[i] / mean) / Math.log(14), 0, 1)));
  const densAt = (x, y, z) => vol[((((Math.floor(z * g) & (g - 1)) * g) + (Math.floor(y * g) & (g - 1))) * g) + (Math.floor(x * g) & (g - 1))] / 255;
  return { pts: out, vol, size: g, densAt };
}

const COSMOS = {};
function webColour(d, out, o, R) {
  const c = d < 0.35 ? [0.05, 0.35, 1.0] : d < 0.52 ? [0.55, 0.08, 1.0] : d < 0.68 ? [1.0, 0.12, 0.40] : [1.0, 0.55, 0.06];
  const w = R.r(0, 0.10);
  out[o] = c[0] + w; out[o + 1] = c[1] + w; out[o + 2] = c[2] + w;
}

function buildGalaxy() {
  const R = new Rand(90125);
  const nS = 700000, nD = 230000, n = nS + nD;
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), size = new Float32Array(n * 2);
  const gauss = () => Math.sqrt(-2 * Math.log(Math.max(1e-12, R.r(0, 1)))) * Math.cos(TAU * R.r(0, 1));
  for (let i = 0; i < n; i++) {
    const drive = i >= nS;
    let r, th, y;
    const pick = R.r(0, 1);
    if (!drive && pick < 0.16) {                      // bulge
      const x = gauss() * 2.4, z = gauss() * 2.4; y = gauss() * 1.4; r = Math.hypot(x, z); th = Math.atan2(z, x);
    } else {
      r = -11.0 * Math.log(1 - R.r(0, 0.985));
      if (r > 52) r = R.r(4, 50);
      const inArm = drive ? R.r(0, 1) < 0.86 : R.r(0, 1) < 0.66;
      th = inArm ? Math.log(Math.max(r, 0.8) / 2.6) / 0.27 + (R.r(0, 1) < 0.5 ? 0 : Math.PI) + gauss() * 0.30 + (vnoise(r * 0.45, 3.1, 0.5) - 0.5) * 1.3 : R.r(0, TAU);
      y = gauss() * (0.28 + 0.25 * Math.exp(-r / 6));
    }
    // positions in kly in the galaxy's own frame
    pos[i * 3] = r * Math.cos(th); pos[i * 3 + 1] = y; pos[i * 3 + 2] = r * Math.sin(th);
    if (drive) {
      // fleets: patches of one propellant
      const cell = ihash(Math.floor(pos[i * 3] / 4.5) + 40, Math.floor(pos[i * 3 + 2] / 4.5) + 40, 3);
      const k = R.r(0, 1) < 0.62 ? Math.floor(cell * 6) % 6 : R.i(0, 5);
      const c = FLEET_COLS[k], b = R.r(0.5, 1.5) * (R.r(0, 1) < 0.012 ? 4.0 : 1.0);
      col[i * 3] = c[0] * b; col[i * 3 + 1] = c[1] * b; col[i * 3 + 2] = c[2] * b;
      size[i * 2] = R.r(0.09, 0.20);
    } else {
      const old = Math.exp(-r / 7);
      const t = R.r(0, 1);
      const c = t < old ? [1.0, 0.62, 0.30] : t < old + 0.25 ? [1.0, 0.9, 0.78] : [0.45, 0.66, 1.0];
      const b = Math.pow(R.r(0, 1), 3) * 0.9 + 0.1;
      col[i * 3] = c[0] * b; col[i * 3 + 1] = c[1] * b; col[i * 3 + 2] = c[2] * b;
      size[i * 2] = R.r(0.05, 0.11);
    }
    size[i * 2 + 1] = R.r(0, 1);
    // sprite sizes are in light-years, and the points live in a kly frame scaled by 1000
    size[i * 2] *= 1000;
  }
  // shuffle so that dynamic quality can draw a prefix
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(R.r(0, 1) * (i + 1));
    for (const [a, w] of [[pos, 3], [col, 3], [size, 2]]) for (let k = 0; k < w; k++) { const t = a[i * w + k]; a[i * w + k] = a[j * w + k]; a[j * w + k] = t; }
  }
  const scene = new THREE.Scene();
  const root = new THREE.Group(); scene.add(root);
  const stars = cosmicPoints(pos, col, size, { minPx: 1.7, maxPx: 6, pow: 0.9 });
  const m = new M4().makeBasis(GAL.x, GAL.n, GAL.z).scale(v3(1000, 1000, 1000));     // kly -> ly
  m.setPosition(GAL.dirC.clone().multiplyScalar(GAL.distLy));
  stars.matrixAutoUpdate = false; stars.matrix.copy(m);
  root.add(stars);
  // the neighbourhood of home: ordinary stars, and the fleets already on their way
  const L = new Rand(1999);
  const nL = 90000;
  const lp = new Float32Array(nL * 3), lc = new Float32Array(nL * 3), ls = new Float32Array(nL * 2);
  for (let i = 0; i < nL; i++) {
    const drive = L.r(0, 1) < 0.4;
    const rr = drive ? Math.pow(L.r(0, 1), 1.6) * 2600 + 4 : Math.pow(L.r(0, 1), 0.75) * 7000 + 8;
    const d = L.dir();
    const p = GAL.x.clone().multiplyScalar(d.x * rr).addScaledVector(GAL.z, d.y * rr).addScaledVector(GAL.n, d.z * rr * (drive ? 0.45 : 0.22));
    lp[i * 3] = p.x; lp[i * 3 + 1] = p.y; lp[i * 3 + 2] = p.z;
    if (drive) {
      const k = Math.floor(ihash(Math.floor(p.x / 420) + 60, Math.floor(p.y / 420) + 60, Math.floor(p.z / 420) + 60) * 6) % 6;
      const col = FLEET_COLS[L.r(0, 1) < 0.7 ? k : L.i(0, 5)], b = L.r(0.8, 2.2);
      lc[i * 3] = col[0] * b; lc[i * 3 + 1] = col[1] * b; lc[i * 3 + 2] = col[2] * b;
      ls[i * 2] = rr * 0.007 + L.r(1.6, 7.0);
    } else {
      const t = L.r(0, 1), col = t < 0.3 ? [1.0, 0.62, 0.32] : t < 0.6 ? [1.0, 0.92, 0.82] : [0.5, 0.7, 1.0], b = Math.pow(L.r(0, 1), 4) * 2.4 + 0.12;
      lc[i * 3] = col[0] * b; lc[i * 3 + 1] = col[1] * b; lc[i * 3 + 2] = col[2] * b;
      ls[i * 2] = rr * 0.003 + L.r(1.0, 6.0);
    }
    ls[i * 2 + 1] = L.r(0, 1);
  }
  const local = cosmicPoints(lp, lc, ls, { minPx: 1.5, maxPx: 7, pow: 0.6 });
  root.add(local);
  const volMat = cosFsMaterial(GALVOL_FRAG, { uInvProj: { value: new M4() }, uCamRot: { value: new M3() }, uCam: { value: v3() }, uGal: { value: new M3() }, uI: { value: 1 }, uSampleRot: U.uSampleRot });
  volMat.fragmentShader = volMat.fragmentShader.replace('float armPhase', 'float sat01(float x){ return clamp(x,0.0,1.0); }\nfloat armPhase');
  volMat.uniforms.uGal.value.set(GAL.x.x, GAL.x.y, GAL.x.z, GAL.n.x, GAL.n.y, GAL.n.z, GAL.z.x, GAL.z.y, GAL.z.z);
  const vol = fsQuadMesh(volMat); vol.renderOrder = -1; scene.add(vol);
  COSMOS.galaxy = { scene, root, stars, volMat, local };
}

function buildWeb() {
  const R = new Rand(4096);
  const count = 900000;
  const z = zeldovich(count, 777);
  COSMOS.field = z;
  const tex = new THREE.Data3DTexture(z.vol, z.size, z.size, z.size);
  tex.format = THREE.RedFormat; tex.type = THREE.UnsignedByteType;
  tex.minFilter = tex.magFilter = THREE.LinearFilter;
  tex.wrapS = tex.wrapT = tex.wrapR = THREE.RepeatWrapping; tex.unpackAlignment = 1; tex.needsUpdate = true;
  COSMOS.volTex = tex;
  // the web around home: a 1,600 Mly box, trimmed to a ball
  const BOX = 1600;
  const pos = [], col = [], size = [];
  const tmp = [0, 0, 0];
  for (let i = 0; i < count; i++) {
    const x = z.pts[i * 3] - 0.5, y = z.pts[i * 3 + 1] - 0.5, w = z.pts[i * 3 + 2] - 0.5;
    if (x * x + y * y + w * w > 0.25) continue;
    const d = z.densAt(z.pts[i * 3], z.pts[i * 3 + 1], z.pts[i * 3 + 2]);
    // thin the sample ball toward its skin so it never reads as an object of its own
    const rn = Math.sqrt(x * x + y * y + w * w) * 2;
    if (R.r(0, 1) < sstep(0.45, 1.0, rn)) continue;
    pos.push(x * BOX, y * BOX, w * BOX);
    if (R.r(0, 1) < 0.16) { const c = FLEET_COLS[R.i(0, 5)]; const b = R.r(1.0, 2.2); col.push(c[0] * b, c[1] * b, c[2] * b); size.push(R.r(1.2, 2.6), R.r(0, 1)); }
    else { webColour(Math.pow(d, 1.35), tmp, 0, R); const b = 0.25 + 1.2 * d * d; col.push(tmp[0] * b, tmp[1] * b, tmp[2] * b); size.push(R.r(0.7, 1.7), R.r(0, 1)); }
  }
  const scene = new THREE.Scene();
  const root = new THREE.Group(); scene.add(root);
  const pts = cosmicPoints(new Float32Array(pos), new Float32Array(col), new Float32Array(size), { minPx: 1.6, maxPx: 7, pow: 0.8 });
  root.add(pts);
  // home: our own galaxy, one bright point among them
  const home = cosmicPoints(new Float32Array([0, 0, 0]), new Float32Array([3.0, 2.2, 1.4]), new Float32Array([0.16, 0]), { minPx: 7, maxPx: 60, pow: 0.25 });
  root.add(home);
  const G = new Rand(5150);
  const nG = 3400;
  const gp = new Float32Array(nG * 3), gc = new Float32Array(nG * 3), gs = new Float32Array(nG * 2);
  for (let i = 0; i < nG; i++) {
    const rr = Math.pow(G.r(0, 1), 2.1) * 130 + 0.5, d = G.dir();
    gp[i * 3] = d.x * rr; gp[i * 3 + 1] = d.y * rr; gp[i * 3 + 2] = d.z * rr * 0.6;
    const t = G.r(0, 1);
    const col = t < 0.3 ? [0.35, 0.6, 1.0] : t < 0.5 ? [1.0, 0.62, 0.25] : FLEET_COLS[G.i(0, 5)], b = G.r(0.9, 2.4);
    gc[i * 3] = col[0] * b; gc[i * 3 + 1] = col[1] * b; gc[i * 3 + 2] = col[2] * b;
    gs[i * 2] = G.r(0.16, 0.85) * (0.55 + rr * 0.016); gs[i * 2 + 1] = G.r(0, 1);
  }
  const group = cosmicPoints(gp, gc, gs, { minPx: 1.8, maxPx: 64, pow: 0.7, galaxy: true });
  root.add(group);
  const volMat = cosFsMaterial(WEBVOL_FRAG, Object.assign({ uCamRot: { value: new M3() }, uCam: { value: v3() }, uVol: { value: tex }, uI: { value: 1 }, uRad: { value: BOX / 2 }, uScale: { value: 1 / BOX }, uSphere: { value: 0 }, uFocus: { value: 1 }, uThick: { value: 0 } }, TRANS, { uInvProj: TRANS.uInvProj, uCamRot: TRANS.uCamRot }));
  volMat.uniforms.uCamRot = { value: new M3() };
  volMat.uniforms.uInvProj = { value: new M4() };
  const vol = fsQuadMesh(volMat); vol.renderOrder = -1; scene.add(vol);
  COSMOS.web = { scene, root, pts, home, volMat, group };
}

// the observable universe as a sphere of radius 1 (its web magnified to stay visible)
function buildUniverse() {
  const R = new Rand(31337);
  const z = zeldovich(1100000, 4242, 8.5, 0.062);
  const utex = new THREE.Data3DTexture(z.vol, z.size, z.size, z.size);
  utex.format = THREE.RedFormat; utex.type = THREE.UnsignedByteType; utex.minFilter = utex.magFilter = THREE.LinearFilter;
  utex.wrapS = utex.wrapT = utex.wrapR = THREE.RepeatWrapping; utex.unpackAlignment = 1; utex.needsUpdate = true;
  const count = z.pts.length / 3;
  const pos = [], col = [], size = [];
  const gpos = [], gcol = [], gseed = [];
  const tmp = [0, 0, 0];
  for (let i = 0; i < count; i++) {
    const x = (z.pts[i * 3] - 0.5) * 2, y = (z.pts[i * 3 + 1] - 0.5) * 2, w = (z.pts[i * 3 + 2] - 0.5) * 2;
    const r2 = x * x + y * y + w * w;
    if (r2 > 0.97) continue;
    const d = z.densAt(z.pts[i * 3], z.pts[i * 3 + 1], z.pts[i * 3 + 2]);
    if (R.r(0, 1) < 0.055) {
      const k = Math.floor(ihash(Math.floor(x * 5) + 9, Math.floor(y * 5) + 9, Math.floor(w * 5) + 9) * 6) % 6;
      const c = FLEET_COLS[R.r(0, 1) < 0.6 ? k : R.i(0, 5)];
      gpos.push(x, y, w); const b = R.r(0.55, 1.5); gcol.push(c[0] * b, c[1] * b, c[2] * b); gseed.push(R.r(0, 1));
    } else if (R.r(0, 1) < d * d * 1.6) {
      pos.push(x, y, w);
      webColour(d, tmp, 0, R); const b = 0.10 + 1.2 * d * d * d; col.push(tmp[0] * b, tmp[1] * b, tmp[2] * b); size.push(R.r(0.0022, 0.0050), R.r(0, 1));
    }
  }
  const scene = new THREE.Group();
  const pts = cosmicPoints(new Float32Array(pos), new Float32Array(col), new Float32Array(size), { minPx: 1.5, maxPx: 5, pow: 1.0, occl: true });
  const volMat = cosFsMaterial(WEBVOL_FRAG, { uInvProj: { value: new M4() }, uCamRot: { value: new M3() }, uCam: { value: v3() }, uVol: { value: utex }, uI: { value: 1 }, uRad: { value: 1 }, uScale: { value: 0.5 }, uSphere: { value: 1 }, uFocus: { value: 1 }, uThick: { value: 0 }, uSampleRot: U.uSampleRot, uDepth: TRANS.uDepth, uRes: TRANS.uRes, uNear: TRANS.uNear, uFar: TRANS.uFar, uTime: U.uTime });
  const vol = fsQuadMesh(volMat); vol.renderOrder = -1;
  scene.add(vol, pts);
  COSMOS.universe = { group: scene, pts, volMat, glintData: { pos: new Float32Array(gpos), col: new Float32Array(gcol), seed: new Float32Array(gseed) } };
}
