/* ================= the world: physically based sky, volumetric cloud sea, storm wall ================= */
// sun colour = atmospheric transmittance along the sun direction (same constants as the sky shader)
function sunTransmittance(dir, camH = 3000) {
  const Re = 6360e3, Ra = 6420e3, Hr = 8e3, Hm = 1.2e3, ro = [0, Re + camH, 0];
  const b = ro[1] * dir.y, c = ro[1] * ro[1] - Ra * Ra, tmax = -b + Math.sqrt(b * b - c), n = 48, ls = tmax / n;
  let oR = 0, oM = 0;
  for (let i = 0; i < n; i++) {
    const t = ls * (i + 0.5);
    const px = dir.x * t, py = ro[1] + dir.y * t, pz = dir.z * t; const h = Math.sqrt(px * px + py * py + pz * pz) - Re;
    oR += Math.exp(-h / Hr) * ls; oM += Math.exp(-h / Hm) * ls;
  }
  const bR = [5.5e-6, 13.0e-6, 22.4e-6], bM = 21e-6 * 1.1;
  return bR.map(r => Math.exp(-(r * oR + bM * oM)));
}
const SUN_T = sunTransmittance(SUN_DIR).map(v => Math.pow(v, 1.7));
U.uSunCol.value.set(SUN_T[0], SUN_T[1], SUN_T[2]);
const SUN_I = 7.0;           // radiance scale of the sky
const SUN_E = 3.2;           // irradiance scale of the direct sun (cloud lighting + directional light)

const GL_SKY_FN = /* glsl */`
const float PI = 3.14159265;
vec3 skyScatter(vec3 rd, vec3 sd, float camH){
  const float Re = 6360e3, Ra = 6420e3, Hr = 8e3, Hm = 1.2e3, g = 0.78;
  const vec3 bR = vec3(5.5e-6, 13.0e-6, 22.4e-6); const float bM = 21e-6;
  vec3 ro = vec3(0.0, Re + camH, 0.0);
  float b = dot(ro, rd), c = dot(ro, ro) - Ra*Ra; float tmax = -b + sqrt(max(b*b - c, 0.0));
  float mu = dot(rd, sd);
  float phR = 3.0/(16.0*PI)*(1.0 + mu*mu);
  float phM = 3.0/(8.0*PI)*((1.0 - g*g)*(1.0 + mu*mu))/((2.0 + g*g)*pow(1.0 + g*g - 2.0*g*mu, 1.5));
  float oR = 0.0, oM = 0.0; vec3 sR = vec3(0.0), sM = vec3(0.0);
  for (int i = 0; i < 28; i++){
    float f0 = float(i)/28.0, f1 = float(i + 1)/28.0;
    float t0 = tmax*f0*f0, t1 = tmax*f1*f1; float seg = t1 - t0; vec3 pos = ro + rd*(t0 + 0.5*seg);
    float h = length(pos) - Re; float hr = exp(-h/Hr)*seg, hm = exp(-h/Hm)*seg; oR += hr; oM += hm;
    float b2 = dot(pos, sd), c2 = dot(pos, pos) - Ra*Ra; float t2 = -b2 + sqrt(max(b2*b2 - c2, 0.0)); float ls = t2/10.0;
    float lR = 0.0, lM = 0.0;
    for (int j = 0; j < 10; j++){ vec3 p2 = pos + sd*(ls*(float(j) + 0.5)); float h2 = length(p2) - Re; lR += exp(-h2/Hr)*ls; lM += exp(-h2/Hm)*ls; }
    vec3 att = exp(-(bR*(oR + lR) + 1.1*bM*(oM + lM)));
    sR += hr*att; sM += hm*att;
  }
  return (sR*bR*phR + sM*bM*phM);
}
`;

const GL_SKY_CUBE_FS = /* glsl */`
precision highp float;
uniform vec3 uSun; uniform float uSunI; varying vec3 vDir;
${GL_SKY_FN}
void main(){
  vec3 d = normalize(vDir);
  vec3 hd = normalize(vec3(d.x, 0.0, d.z));
  vec3 col;
  float sunSide = clamp(dot(hd, normalize(vec3(uSun.x, 0.0, uSun.z))), -1.0, 1.0);
  if (d.y > -0.02) {
    col = skyScatter(normalize(vec3(d.x, max(d.y, 0.006), d.z)), uSun, 3000.0)*uSunI;
  } else col = vec3(0.0);
  // cloud sea below the horizon, golden where it faces the sun
  vec3 lit = vec3(1.05, 0.52, 0.24)*mix(0.45, 1.25, pow(clamp(0.5 + 0.5*sunSide, 0.0, 1.0), 2.0));
  vec3 shade = vec3(0.20, 0.19, 0.34);
  vec3 floorC = mix(shade, lit, pow(clamp(0.5 + 0.5*sunSide, 0.0, 1.0), 1.5))*mix(1.0, 0.5, smoothstep(0.0, -0.6, d.y)*0.6);
  vec3 horizon = skyScatter(normalize(vec3(hd.x, 0.006, hd.z)), uSun, 3000.0)*uSunI;
  floorC = mix(horizon*0.95, floorC, smoothstep(0.0, -0.22, d.y));
  col = mix(col, floorC, smoothstep(-0.005, -0.04, d.y));
  // storm wall (right of the whale, +x) darkens the upper horizon band
  float st = smoothstep(0.55, 0.92, hd.x)*smoothstep(0.55, 0.08, d.y)*smoothstep(-0.25, 0.0, d.y);
  col = mix(col, vec3(0.09, 0.10, 0.17)*mix(1.0, 3.0, smoothstep(0.0, 0.5, d.y)), st*0.82);
  gl_FragColor = vec4(col, 1.0);
}
`;

function buildSkyCube(renderer) {
  const rt = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const sc = new THREE.Scene();
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false,
    uniforms: { uSun: { value: SUN_DIR.clone() }, uSunI: { value: SUN_I } },
    vertexShader: 'varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix*viewMatrix*vec4(position, 1.0); }',
    fragmentShader: GL_SKY_CUBE_FS,
  });
  sc.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mat));
  const cc = new THREE.CubeCamera(0.1, 10, rt);
  cc.update(renderer, sc);
  return rt;
}

// ---------- tileable 3D noise (Perlin-Worley + Worley octaves), seeded ----------
function buildCloudNoise(N = 64, seed = 1337) {
  const rnd = mulberry32(seed);
  const mkPts = (c) => { const a = new Float32Array(c * c * c * 3); for (let i = 0; i < a.length; i++) a[i] = rnd(); return a; };
  const wc = [4, 8, 16], wp = wc.map(mkPts);
  const ih = (x, y, z, s) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1013904223) ^ Math.imul(s + seed, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; h = Math.imul(h, 2246822519); h ^= h >>> 13; return (h >>> 0) / 4294967296; };
  const grad = (x, y, z, s) => { const a = ih(x, y, z, s * 3 + 1) * TAU, c = ih(x, y, z, s * 3 + 2) * 2 - 1, r = Math.sqrt(1 - c * c); return [r * Math.cos(a), r * Math.sin(a), c]; };
  const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  function perlin(x, y, z, per, s) {
    const X = x * per, Y = y * per, Z = z * per; const xi = Math.floor(X), yi = Math.floor(Y), zi = Math.floor(Z);
    const xf = X - xi, yf = Y - yi, zf = Z - zi;
    const g = (a, b, c, dx, dy, dz) => { const v = grad(((a % per) + per) % per, ((b % per) + per) % per, ((c % per) + per) % per, s); return v[0] * dx + v[1] * dy + v[2] * dz; };
    const u = fade(xf), vv = fade(yf), w = fade(zf);
    const x00 = lerp(g(xi, yi, zi, xf, yf, zf), g(xi + 1, yi, zi, xf - 1, yf, zf), u);
    const x10 = lerp(g(xi, yi + 1, zi, xf, yf - 1, zf), g(xi + 1, yi + 1, zi, xf - 1, yf - 1, zf), u);
    const x01 = lerp(g(xi, yi, zi + 1, xf, yf, zf - 1), g(xi + 1, yi, zi + 1, xf - 1, yf, zf - 1), u);
    const x11 = lerp(g(xi, yi + 1, zi + 1, xf, yf - 1, zf - 1), g(xi + 1, yi + 1, zi + 1, xf - 1, yf - 1, zf - 1), u);
    return lerp(lerp(x00, x10, vv), lerp(x01, x11, vv), w);
  }
  function worley(x, y, z, k) {
    const c = wc[k], pts = wp[k]; const X = x * c, Y = y * c, Z = z * c; const xi = Math.floor(X), yi = Math.floor(Y), zi = Math.floor(Z);
    let dmin = 9;
    for (let dz = -1; dz <= 1; dz++) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const cx = xi + dx, cy = yi + dy, cz = zi + dz; const wx = ((cx % c) + c) % c, wy = ((cy % c) + c) % c, wz = ((cz % c) + c) % c;
      const id = (wx * c * c + wy * c + wz) * 3; const px = cx + pts[id], py = cy + pts[id + 1], pz = cz + pts[id + 2];
      const d = (px - X) * (px - X) + (py - Y) * (py - Y) + (pz - Z) * (pz - Z); if (d < dmin) dmin = d;
    }
    return clamp(1 - Math.sqrt(dmin) * 1.0, 0, 1);
  }
  const data = new Uint8Array(N * N * N * 4);
  for (let z = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const fx = x / N, fy = y / N, fz = z / N;
    const pn = perlin(fx, fy, fz, 4, 1) * 0.50 + perlin(fx, fy, fz, 8, 2) * 0.30 + perlin(fx, fy, fz, 16, 3) * 0.20;
    const p = clamp(pn * 1.35 + 0.5, 0, 1);
    const w0 = worley(fx, fy, fz, 0), w1 = worley(fx, fy, fz, 1), w2 = worley(fx, fy, fz, 2);
    const wmix = w0 * 0.55 + w1 * 0.30 + w2 * 0.15;
    const pw = clamp(p * (1 - wmix * 0.55) + wmix * 0.55, 0, 1);       // Perlin-Worley: puffy billows
    const i = ((z * N + y) * N + x) * 4;
    data[i] = Math.round(pw * 255); data[i + 1] = Math.round(w0 * 255); data[i + 2] = Math.round(w1 * 255); data[i + 3] = Math.round(w2 * 255);
  }
  const tex = new THREE.Data3DTexture(data, N, N, N);
  tex.format = THREE.RGBAFormat; tex.type = THREE.UnsignedByteType; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter;
  tex.wrapS = tex.wrapT = tex.wrapR = THREE.RepeatWrapping; tex.generateMipmaps = true; tex.unpackAlignment = 1; tex.needsUpdate = true;
  return tex;
}

const GL_CLOUD_VS = /* glsl */`
varying vec2 vNdc;
void main(){ vNdc = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

const GL_CLOUD_FS = /* glsl */`
precision highp float;
precision highp sampler3D;
uniform sampler3D uNoise; uniform samplerCube uSkyCube;
uniform vec3 uCamPos; uniform mat4 uCamWorld; uniform float uTanFov, uAspect;
uniform vec3 uSun, uSunCol; uniform vec3 uOff; uniform float uTime; uniform float uSunE;
uniform vec4 uFlash[4]; uniform float uStormK; uniform float uSteps; uniform float uDbgC;
varying vec2 vNdc;
const float PI = 3.14159265;
${GL_NOISE}
${GL_SWIM}
const float CB = ${CLOUD_BASE.toFixed(1)}, CT = ${CLOUD_TOP.toFixed(1)}, STORM_X0 = ${STORM_X0.toFixed(1)};
float gDt = 40.0;
float lodFor(float f){ return clamp(log2(max(gDt*f*64.0, 1.0)), 0.0, 5.0); }
float remap(float v, float a, float b, float c, float d){ return c + (v - a)/(b - a)*(d - c); }
float baseShape(vec3 q, float f){ vec4 n = textureLod(uNoise, q, lodFor(f)); float w = n.g*0.625 + n.b*0.25 + n.a*0.125; return remap(n.r, w - 1.0, 1.0, 0.0, 1.0); }

float pwf(vec3 q, float f){ return textureLod(uNoise, q, lodFor(f)).r; }
float erosion(vec3 c, float f){ vec4 n = textureLod(uNoise, c*f, lodFor(f)); return n.g*0.625 + n.b*0.25 + n.a*0.125; }
const mat2 ROT1 = mat2(0.866, -0.5, 0.5, 0.866), ROT2 = mat2(0.5, 0.866, -0.866, 0.5);
float seaDensity(vec3 p, vec3 c, bool detail){
  vec2 cr = ROT1*c.xz;
  float cov = textureLod(uNoise, vec3(cr*0.00005, 0.31), 3.0).r;
  float cov2 = textureLod(uNoise, vec3(ROT2*c.xz*0.00014 + 0.3, 0.77), 2.0).r;
  float cv = smoothstep(0.28, 0.72, cov*0.62 + cov2*0.38);
  float topH = CB + (CT - CB)*mix(0.35, 1.7, cv);
  float h = (p.y - CB)/(topH - CB);
  if (h <= 0.0 || h >= 1.0) return 0.0;
  vec2 wr = (textureLod(uNoise, vec3(ROT2*c.xz*0.00026, 0.2), 3.0).gb - 0.5)*1.5 + (textureLod(uNoise, vec3(cr*0.00009, 0.6), 3.0).ba - 0.5)*2.2;
  vec3 w = vec3(cr.x, c.y, cr.y)*0.00085; w.xz += wr;
  vec3 w2 = vec3(ROT2*c.xz, c.y*1.0)*0.0023; w2 = vec3(w2.x, w2.z, w2.y) + 0.37;
  float n1 = pwf(w, 0.00085), n2 = pwf(w2, 0.0023);
  float field = n1*0.66 + n2*0.34;
  float thr = mix(0.10, 0.72, pow(h, 0.8));
  float d = smoothstep(thr, thr + 0.20, field)*smoothstep(0.0, 0.05, h);
  if (detail && d > 0.0) {
    float e = erosion(c, 0.0052)*0.7 + erosion(c + 7.3, 0.019)*0.3;
    d = clamp(remap(d, e*0.55, 1.0, 0.0, 1.0), 0.0, 1.0);
  }
  return d*0.022;
}

float stormDensity(vec3 p, vec3 c, bool detail){
  float depthN = (c.x - STORM_X0)/5600.0;
  if (depthN < -0.5) return 0.0;
  float zf = 1.0 - smoothstep(-1800.0, 1800.0, c.z - 1200.0);
  float topN = textureLod(uNoise, vec3(c.xz*0.00008, 0.55), 3.0).r;
  float topY = 3200.0 + 3400.0*smoothstep(0.2, 0.8, topN);
  float vy = smoothstep(CB - 300.0, CB + 1300.0, p.y)*(1.0 - smoothstep(topY - 3000.0, topY, p.y));
  vec3 w = c*0.00026; w.yz += (textureLod(uNoise, c*0.00011, 3.0).gb - 0.5)*0.7;
  float n1 = pwf(w, 0.00026), n2 = pwf(w*2.9 + 0.21, 0.00075), n3 = pwf(w*7.3 + 0.61, 0.0019);
  float field = n1*0.55 + n2*0.30 + n3*0.15;
  float m = field + depthN*1.45 + (vy - 1.0)*0.85 - 0.58;
  float d = smoothstep(0.0, 0.34, m)*zf*step(0.001, vy);
  if (detail && d > 0.0) {
    float e = erosion(c, 0.0036)*0.7 + erosion(c + 3.1, 0.011)*0.3;
    d = clamp(remap(d, e*0.5, 1.0, 0.0, 1.0), 0.0, 1.0);
  }
  return d*0.0105*uStormK;
}
float density(vec3 p, bool detail){
  vec3 c = p + uOff;
  return seaDensity(p, c, detail) + stormDensity(p, c, detail);
}
float hgp(float c, float g){ float g2 = g*g; return (1.0 - g2)/(4.0*PI*pow(1.0 + g2 - 2.0*g*c, 1.5)); }

// distance estimate of the whale for cloud shadows (hull = elliptical tube of varying radius, plus fins and flukes)
float profileRel(float x){
  float xn = (x + 1000.0)/2000.0;
  const float X[11] = float[11](0.10, 0.16, 0.26, 0.38, 0.52, 0.64, 0.74, 0.84, 0.92, 0.97, 1.0);
  const float Y[11] = float[11](0.10, 0.14, 0.28, 0.62, 0.93, 1.00, 0.97, 0.86, 0.66, 0.42, 0.0);
  xn = clamp(xn, 0.10, 1.0);
  for (int i = 0; i < 10; i++) { if (xn <= X[i+1]) { float t = (xn - X[i])/(X[i+1] - X[i]); t = t*t*(3.0 - 2.0*t); return mix(Y[i], Y[i+1], t); } }
  return 0.0;
}
float sdWhale(vec3 q){
  float x = q.x; float xc = clamp(x, -1000.0, 1000.0);
  float yo = swY(xc, uTime); vec3 b = vec3(x, q.y - yo, q.z);
  float r = profileRel(x); float ry = max(125.0*r, 5.0), rz = max(140.0*r, 5.0);
  float d = (length(vec2(b.y/ry, b.z/rz)) - 1.0)*min(ry, rz)*0.8;
  d = max(d, x - 1000.0); d = max(d, -950.0 - x);
  float fl = max((length(vec2((x + 905.0)/115.0, b.z/310.0)) - 1.0)*115.0, abs(b.y) - 10.0);
  float pf = max(max(abs(x - 470.0) - 90.0, abs(b.y + 45.0) - 10.0), abs(abs(b.z) - 250.0) - 150.0);
  return min(d, min(fl, pf));
}
float whaleShadow(vec3 p){
  vec3 q0 = p + uSun*((0.0 - p.y)/uSun.y);
  if (abs(q0.x) > 1700.0 || abs(q0.z) > 650.0) return 1.0;
  float s = (-260.0 - p.y)/uSun.y; float s1 = (260.0 - p.y)/uSun.y; float res = 1.0;
  s = max(s, 0.0);
  for (int i = 0; i < 20; i++){
    if (s > s1) break;
    vec3 q = p + uSun*s; float d = sdWhale(q);
    res = min(res, smoothstep(0.0, 1.0, d/(0.012*s + 10.0)));
    if (res < 0.02) break;
    s += max(d*0.8, 45.0);
  }
  return res;
}
vec3 flashLight(vec3 p){
  vec3 L = vec3(0.0);
  for (int i = 0; i < 4; i++){ vec3 d = p - uFlash[i].xyz; L += uFlash[i].w*vec3(0.55, 0.72, 1.0)/(1.0 + dot(d, d)/(1.6e6)); }
  return L;
}

void main(){
  vec3 rd = normalize((uCamWorld*vec4(vNdc.x*uTanFov*uAspect, vNdc.y*uTanFov, -1.0, 0.0)).xyz);
  vec3 ro = uCamPos;
  vec3 bg = textureLod(uSkyCube, rd, 0.0).rgb;
  vec3 hz = textureLod(uSkyCube, vec3(rd.x, min(rd.y, 0.02), rd.z), 3.0).rgb;
  float seaTop = CT + 180.0;
  float tS0 = 1e9, tS1 = -1.0;
  if (rd.y < -0.0008 && ro.y > CB) { tS0 = max((seaTop - ro.y)/rd.y, 0.0); tS1 = min((CB - ro.y)/rd.y, 80000.0); }
  // storm box
  float sx = STORM_X0 - uOff.x;
  vec3 bmin = vec3(sx - 1800.0, CB, -30000.0), bmax = vec3(sx + 30000.0, 6800.0, 5200.0);
  vec3 inv = 1.0/rd; vec3 t0v = (bmin - ro)*inv, t1v = (bmax - ro)*inv; vec3 tmn = min(t0v, t1v), tmx = max(t0v, t1v);
  float tB0 = max(max(tmn.x, tmn.y), max(tmn.z, 0.0)), tB1 = min(tmx.x, min(tmx.y, tmx.z)); tB1 = min(tB1, 60000.0);
  bool hitB = tB1 > tB0;
  float tA = 1e9, tE = -1.0;
  if (tS1 > tS0) { tA = min(tA, tS0); tE = max(tE, tS1); }
  if (hitB) { tA = min(tA, tB0); tE = max(tE, tB1); }
  vec3 acc = vec3(0.0); float Tr = 1.0;
  if (tE > tA) {
    float span = tE - tA; float stepsF = uSteps;
    float dt = clamp(span/stepsF, 10.0, 900.0);
    gDt = dt;
    float jit = h21(gl_FragCoord.xy + 17.0*fract(uTime*0.37));
    float t = tA + dt*jit;
    float cosT = dot(rd, uSun);
    float ph = mix(hgp(cosT, 0.72), hgp(cosT, -0.28), 0.32)*1.0;
    ph = ph*0.55 + 0.25;
    for (int i = 0; i < 160; i++){
      if (float(i) >= stepsF*1.8 || t > tE || Tr < 0.015) break;
      vec3 p = ro + rd*t;
      float d = density(p, true);
      if (d > 0.00002) {
        float sig = d;
        float tau = 0.0, ls = 35.0; vec3 lp = p + uSun*ls*0.5*hash13p(p);
        for (int j = 0; j < 5; j++){ lp += uSun*ls; tau += density(lp, false)*ls; ls *= 1.9; }
        float shw = whaleShadow(p);
        float beer = exp(-tau*1.0);
        float Lt = beer + 0.55*exp(-tau*0.20)*mix(1.0, 0.35, smoothstep(0.0, 1.0, (p.x + uOff.x - STORM_X0 + 2500.0)/4500.0));
        float hgt = clamp((p.y - CB)/(CT - CB), 0.0, 1.6);
        float stormy = smoothstep(0.0, 1.0, (p.x + uOff.x - STORM_X0 + 2500.0)/4500.0);
        vec3 amb = mix(vec3(0.20, 0.20, 0.38), vec3(0.70, 0.58, 0.66), clamp(hgt, 0.0, 1.0))*0.42;
        amb = mix(amb, vec3(0.07, 0.085, 0.15)*mix(0.5, 1.4, clamp(hgt/1.6, 0.0, 1.0)), stormy*0.85);
        shw *= mix(1.0, 0.16, stormy);
        vec3 Ssun = uSunCol*uSunE*ph*Lt*shw, Samb = amb*(0.25 + 0.75*beer), Sfl = flashLight(p)*2.2;
        vec3 S = uDbgC > 1.5 ? (uDbgC < 2.5 ? Ssun : Samb) : Ssun + Samb + Sfl;
        float att = exp(-t*0.000042);
        float stepT = exp(-sig*dt);
        acc += Tr*(1.0 - stepT)*(S*att + (uDbgC > 0.5 && uDbgC < 1.5 ? vec3(0.0) : hz*(1.0 - att)));
        Tr *= stepT;
      }
      t += dt;
    }
  }
  vec3 col = acc + Tr*bg;
  gl_FragColor = vec4(col, Tr);
}
`.replace('void main(){', 'float hash13p(vec3 p){ return h31(p*0.37 + 3.3); }\nvoid main(){');

const GL_SKYQUAD_FS = /* glsl */`
precision highp float;
uniform sampler2D uSkyTex; uniform vec2 uRes; uniform vec3 uCamPos; uniform mat4 uCamWorld; uniform float uTanFov, uAspect;
uniform vec3 uSun; uniform vec3 uSunCol; uniform float uSkyOn; uniform vec3 uFogInt; uniform float uInterior; uniform samplerCube uSkyCube; uniform float uDbg;
varying vec2 vNdc;
void main(){
  vec4 s = texture2D(uSkyTex, vNdc*0.5 + 0.5);
  if (uDbg > 0.5) { vec3 rd0 = normalize((uCamWorld*vec4(vNdc.x*uTanFov*uAspect, vNdc.y*uTanFov, -1.0, 0.0)).xyz); if (uDbg < 1.5) gl_FragColor = vec4(s.rgb*0.1, 1.0); else if (uDbg < 2.5) gl_FragColor = vec4(textureLod(uSkyCube, rd0, 0.0).rgb*0.1, 1.0); else gl_FragColor = vec4(vec3(s.a), 1.0); return; }
  vec3 rd = normalize((uCamWorld*vec4(vNdc.x*uTanFov*uAspect, vNdc.y*uTanFov, -1.0, 0.0)).xyz);
  float c = dot(rd, uSun);
  float disc = smoothstep(0.99998, 0.999985, c);            // ~0.53 deg sun disc
  float glare = pow(max(c, 0.0), 220.0)*0.8 + pow(max(c, 0.0), 2200.0)*5.0;
  vec3 sun = uSunCol*(disc*1500.0 + glare*5.0)*s.a;
  vec3 col = s.rgb + sun;
  col = mix(col, uFogInt, uInterior);
  gl_FragColor = vec4(col, 1.0);
}
`;

const worldSky = { };
function buildSkyPass(renderer, cloudW, cloudH) {
  worldSky.noise = buildCloudNoise(64, 4242);
  worldSky.cube = buildSkyCube(renderer);
  U.uSkyCube.value = worldSky.cube.texture;
  worldSky.rt = new THREE.WebGLRenderTarget(cloudW, cloudH, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false });
  const flash = []; for (let i = 0; i < 4; i++) flash.push(new THREE.Vector4(0, 0, 0, 0));
  worldSky.uni = {
    uNoise: { value: worldSky.noise }, uSkyCube: U.uSkyCube, uCamPos: { value: new THREE.Vector3() }, uCamWorld: { value: new THREE.Matrix4() },
    uTanFov: { value: 0.3 }, uAspect: { value: 16 / 9 }, uSun: { value: SUN_DIR.clone() }, uSunCol: { value: U.uSunCol.value }, uOff: { value: new THREE.Vector3() },
    uTime: U.uTime, uSunE: { value: SUN_E }, uFlash: { value: flash }, uStormK: { value: 1.0 }, uDbgC: { value: +(Q.get('cd') || 0) }, uSteps: { value: CAPTURE ? 112 : 44 },
  };
  const tri = new THREE.PlaneGeometry(2, 2);
  worldSky.cloudMat = new THREE.ShaderMaterial({ vertexShader: GL_CLOUD_VS, fragmentShader: GL_CLOUD_FS, uniforms: worldSky.uni, depthTest: false, depthWrite: false });
  worldSky.cloudScene = new THREE.Scene();
  const cm = new THREE.Mesh(tri, worldSky.cloudMat); cm.frustumCulled = false; worldSky.cloudScene.add(cm);
  worldSky.cloudCam = new THREE.Camera();
  // quad drawn at the far plane of the main scene, reading the cloud target
  worldSky.quadUni = {
    uSkyTex: { value: worldSky.rt.texture }, uRes: { value: new THREE.Vector2(cloudW, cloudH) }, uCamPos: worldSky.uni.uCamPos, uCamWorld: worldSky.uni.uCamWorld,
    uTanFov: worldSky.uni.uTanFov, uAspect: worldSky.uni.uAspect, uSun: worldSky.uni.uSun, uSunCol: worldSky.uni.uSunCol, uSkyOn: { value: 1 }, uFogInt: U.uFogInt, uInterior: U.uInterior, uSkyCube: U.uSkyCube, uDbg: { value: +(Q.get('dbg') || 0) },
  };
  const qm = new THREE.ShaderMaterial({ vertexShader: 'varying vec2 vNdc; void main(){ vNdc = position.xy; gl_Position = vec4(position.xy, 1.0, 1.0); }', fragmentShader: GL_SKYQUAD_FS, uniforms: worldSky.quadUni, depthTest: true, depthWrite: false });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), qm); quad.frustumCulled = false; quad.renderOrder = 9999;
  worldSky.quad = quad;
  // image based lighting from the sky cube (exterior) and a warm lamp-lit "engine room" (interior)
  const pm = new THREE.PMREMGenerator(renderer);
  worldSky.envExt = pm.fromCubemap(worldSky.cube.texture).texture;
  worldSky.pmrem = pm;
  return worldSky;
}

function buildInteriorEnv(renderer) {
  const sc = new THREE.Scene();
  const room = new THREE.Mesh(new THREE.BoxGeometry(60, 30, 60), new THREE.MeshBasicMaterial({ color: 0x120a05, side: THREE.BackSide }));
  sc.add(room);
  const lamp = (c, s, x, y, z, w, h, d) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(s) })); m.position.set(x, y, z); sc.add(m); };
  lamp(0xffb061, 14, 0, 14.5, 0, 24, 0.4, 5);          // overhead amber strip
  lamp(0xff7a2e, 9, -29.5, 3, 0, 0.4, 7, 26);           // copper side lamps
  lamp(0xffd9a0, 12, 29.5, 4, -8, 0.4, 10, 8);
  lamp(0x55d0c0, 2.2, 0, -14, 20, 18, 0.4, 5);          // faint verdigris bounce from below
  lamp(0xffe0b0, 10, 0, 2, -29.5, 12, 9, 0.4);          // deep end glow
  const env = worldSky.pmrem.fromScene(sc, 0.02).texture;
  return env;
}
