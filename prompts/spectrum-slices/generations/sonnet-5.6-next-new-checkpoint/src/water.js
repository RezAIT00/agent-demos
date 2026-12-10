// ───────────────────────── water: sea, rivers, the cut face of the ocean, waterfalls ─────────────────────────
const W_SEA = 0, W_RED = 1, W_GREEN = 2, W_INDIGO = 3, W_WALL = 4, W_STREAM = 5;

const GLSL_WAVES = /* glsl */`
// five trains of waves: direction.xy, wavelength, amplitude
const vec4 WV[5] = vec4[5](vec4(0.82,0.57,27.0,0.16), vec4(0.31,0.95,15.0,0.10), vec4(-0.55,0.83,8.3,0.055), vec4(0.97,-0.24,4.6,0.030), vec4(-0.2,-0.98,2.6,0.015));
float seaWaves(vec2 p, float t, out vec2 grad, float fine){
  float h = 0.0; grad = vec2(0.0);
  for (int i = 0; i < 5; i++) {
    float k = 6.2831853 / WV[i].z;
    float w = sqrt(9.81 * k);
    vec2 d = WV[i].xy;
    float ph = dot(d, p) * k - w * t + float(i) * 1.7;
    float amp = WV[i].w * (i > 2 ? fine : 1.0);
    float s = sin(ph), c = cos(ph);
    float sharp = exp(s - 1.0);
    h += amp * (sharp * 2.0 - 0.93);
    grad += d * (amp * 2.0 * sharp * c * k);
  }
  return h;
}
`;

const WATER_VERT = /* glsl */`
precision highp float;
uniform float uTime;
in float aType;
out vec3 vWorld;
flat out int vType;
out vec3 vNormalW;
${GLSL_WAVES}
void main(){
  vec3 p = position;
  vType = int(aType + 0.5);
  vNormalW = normal;
  if (vType == ${W_SEA} || (vType == ${W_WALL} && p.y > -0.05)) {
    vec2 g;
    float d = length(cameraPosition - p);
    p.y += seaWaves(p.xz, uTime, g, 1.0) * (1.0 - smoothstep(500.0, 1400.0, d));
  }
  vWorld = p;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}
`;

const WATER_FRAG = /* glsl */`
${GLSL_COMMON}
${GLSL_SHADOW}
${GLSL_LIGHT}
${GLSL_WAVES}
uniform sampler2D uScene;
uniform mat4 uViewProj;
uniform vec2 uRes;
uniform vec4 uBoats[12];
uniform vec4 uSplash[8];
uniform vec2 uFallFoot;
in vec3 vWorld;
flat in int vType;
in vec3 vNormalW;
out vec4 fragColor;

vec3 ssr(vec3 p, vec3 R, vec3 fallback, float jit){
  float stepLen = 0.9, t = stepLen * jit;
  for (int i = 0; i < 30; i++) {
    t += stepLen; stepLen *= 1.15;
    vec3 q = p + R * t;
    vec4 c = uViewProj * vec4(q, 1.0);
    if (c.w <= 0.0) break;
    vec2 uv = c.xy / c.w * 0.5 + 0.5;
    if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) break;
    vec4 s = textureLod(uScene, uv, 0.0);
    float qd = length(q - cameraPosition);
    if (s.a < qd - 0.25 && s.a > qd - (3.0 + stepLen * 1.6)) {
      float e = smoothstep(0.0, 0.07, uv.x) * smoothstep(1.0, 0.93, uv.x) * smoothstep(1.0, 0.93, uv.y);
      return mix(fallback, s.rgb, e);
    }
  }
  return fallback;
}
float wakeFoam(vec2 p){
  float f = 0.0;
  for (int i = 0; i < 12; i++) {
    vec4 b = uBoats[i];
    if (b.w <= 0.0) continue;
    vec2 rel = p - b.xy;
    if (dot(rel, rel) > 3600.0) continue;
    vec2 dir = vec2(sin(b.z), -cos(b.z));
    float back = -dot(rel, dir) + 4.0;
    float lat = abs(dot(rel, vec2(-dir.y, dir.x)));
    if (back < 0.0 || back > 52.0) continue;
    float arm = exp(-pow((lat - back * 0.30 - 0.9) / (0.35 + back * 0.035), 2.0));
    float mid = exp(-pow(lat / (0.9 + back * 0.05), 2.0));
    f += (arm * 0.8 + mid * 0.95) * exp(-back / 19.0) * smoothstep(0.0, 3.0, back);
  }
  return f;
}
float splashFoam(vec2 p){
  float f = 0.0;
  for (int i = 0; i < 8; i++) {
    vec4 s = uSplash[i];
    float age = uTime - s.z;
    if (age < 0.0 || age > 6.0 || s.w <= 0.0) continue;
    float r = length(p - s.xy);
    float R = (2.0 + 8.5 * sqrt(age)) * s.w;
    f += exp(-pow((r - R) / (0.5 + age * 0.55), 2.0)) * exp(-age * 0.55);
    f += smoothstep(R * 0.85, R * 0.2, r) * exp(-age * 0.5) * 1.1;
  }
  return f;
}

void main(){
  vec2 fc = gl_FragCoord.xy;
  vec2 suv = fc / uRes;
  float dist = length(cameraPosition - vWorld);
  vec4 here = texelFetch(uScene, ivec2(fc), 0);
  if (here.a < dist - 0.02) discard;
  vec3 V = (cameraPosition - vWorld) / dist;
  vec3 fill; float amb;
  vec3 key = keyLight(vWorld, fill, amb);

  vec3 ext, scat; float rough = 0.06; float flow = 0.0;
  float sea = 0.0;
  if (vType == ${W_RED}) { ext = vec3(0.75, 0.20, 0.22); scat = vec3(0.012, 0.22, 0.17); flow = 1.0; }
  else if (vType == ${W_GREEN}) { ext = vec3(0.8, 0.28, 0.42); scat = vec3(0.012, 0.13, 0.055); flow = 0.6; }
  else if (vType == ${W_INDIGO}) { ext = vec3(1.2, 1.1, 0.6); scat = vec3(0.006, 0.008, 0.045); flow = 0.25; }
  else if (vType == ${W_STREAM}) { ext = vec3(0.45, 0.14, 0.11); scat = vec3(0.03, 0.22, 0.24); flow = 2.2; }
  else { ext = vec3(0.34, 0.062, 0.048); scat = vec3(0.002, 0.20, 0.235); sea = 1.0; }

  vec3 N;
  float far = smoothstep(250.0, 1800.0, dist);
  if (vType == ${W_WALL}) {
    N = normalize(vNormalW);
    float r1 = noiseT(vec2(dot(vWorld.xz, vec2(0.7, 0.7)) * 0.11, vWorld.y * 0.17 + uTime * 0.09)).r;
    float r2 = noiseT(vec2(dot(vWorld.xz, vec2(-0.7, 0.7)) * 0.31, vWorld.y * 0.4 + uTime * 0.21)).g;
    N = normalize(N + vec3(r1 - 0.5, (r2 - 0.5) * 1.6, r2 - 0.5) * 0.22);
  } else {
    vec2 grad = vec2(0.0);
    if (vType == ${W_SEA}) seaWaves(vWorld.xz, uTime, grad, 1.0 - far);
    // small ripples that drift
    vec2 q = vWorld.xz * 0.21 + vec2(uTime * 0.06 * (1.0 + flow), uTime * 0.045);
    vec2 q2 = vWorld.xz * 0.63 - vec2(uTime * 0.11, uTime * 0.13 * (1.0 + flow));
    float e = 0.012;
    vec2 g1 = vec2(noiseT(q + vec2(e, 0)).r - noiseT(q - vec2(e, 0)).r, noiseT(q + vec2(0, e)).r - noiseT(q - vec2(0, e)).r) / (2.0 * e);
    vec2 g2 = vec2(noiseT(q2 + vec2(e, 0)).g - noiseT(q2 - vec2(e, 0)).g, noiseT(q2 + vec2(0, e)).g - noiseT(q2 - vec2(0, e)).g) / (2.0 * e);
    float rip = vType == ${W_SEA} ? 0.045 : (vType == ${W_INDIGO} ? 0.012 : 0.022);
    grad += (g1 * rip + g2 * rip * 0.45) * (1.0 - far * 0.85);
    N = normalize(vec3(-grad.x, 1.0, -grad.y));
    rough = mix(0.055, 0.26, far);
  }
  if (dot(N, V) < 0.02) N = normalize(N + V * (0.04 - dot(N, V)));

  // what lies beneath, seen through the surface
  float behind = max(here.a - dist, 0.0);
  float depthV = vType == ${W_WALL} ? behind : behind * max(abs(V.y), 0.05);
  // over the sand banks the lagoon turns from azure to jade
  // (a little wider while the lens skims the lagoon, easing in and out so no frame steps)
  float skim = smoothstep(20.1, 21.3, uTime) * smoothstep(26.2, 24.8, uTime);
  if (sea > 0.5) scat = mix(scat, vec3(0.012, 0.31, 0.105), smoothstep(mix(9.5, 13.0, skim), mix(2.0, 3.5, skim), depthV + 5.0 * (noiseT(vWorld.xz * 0.017).r - 0.5)));
  vec2 off = N.xz * (vType == ${W_WALL} ? 0.006 : 0.028) * sat(behind / 3.0) * sat(60.0 / dist + 0.15);
  vec4 under = textureLod(uScene, suv + off, 0.0);
  if (under.a < dist) under = here;
  float path = min(max(under.a - dist, 0.0), 70.0);
  if (under.a > 59000.0) { path = 45.0; }
  vec3 T = exp(-ext * path * (vType == ${W_WALL} ? 0.55 : 1.25));
  vec3 inLight = key * 0.42 + fill * 1.35;
  vec3 col = under.rgb * T + scat * inLight * (1.0 - T) * 1.35;
  if (under.a > 59000.0) col = scat * inLight * 1.2;

  float NoV = sat(dot(N, V));
  float F = 0.02 + 0.98 * pow(1.0 - NoV, 5.0);
  vec3 R = reflect(-V, N);
  if (R.y < 0.02 && vType != ${W_WALL}) R = normalize(vec3(R.x, 0.02, R.z));
  vec3 refl = skyRadiance(R);
  if (vType != ${W_WALL}) refl = ssr(vWorld, R, refl, fract(ign(fc) + uSeed));
  col = mix(col, refl, F * (vType == ${W_WALL} ? 0.75 : 1.0));

  // glitter from the band that lights this land
  float sh = shadowAt(vWorld, vec3(0.0, 1.0, 0.0), fc);
  {
    vec3 H = normalize(uKeyDir + V);
    float a = max(rough * rough * 2.2, 0.006);
    float NoH = sat(dot(N, H));
    float d = NoH * NoH * (a * a - 1.0) + 1.0;
    float D = a * a / (PI * d * d);
    col += mix(key, vec3(key.r + key.g + key.b) / 3.0, 0.25) * min(D * 0.028, 7.0) * sh;
  }

  // foam: shorelines, wakes and the churn of breaching whales
  float foam = 0.0;
  if (vType != ${W_WALL} && here.a < 59000.0) {
    float n = noiseT(vWorld.xz * 0.19 + vec2(uTime * 0.03, 0.0)).r;
    float lap = sin(depthV * 7.0 - uTime * 2.1 + n * 9.0) * 0.5 + 0.5;
    foam += smoothstep(0.75, 0.05, depthV) * (0.35 + 0.65 * smoothstep(0.55, 0.95, lap)) * (vType == ${W_INDIGO} ? 0.0 : 1.0) * (vType == ${W_GREEN} ? 0.35 : 1.0);
  }
  if (vType == ${W_SEA}) foam += wakeFoam(vWorld.xz) + splashFoam(vWorld.xz);
  if (vType == ${W_GREEN}) {
    // boiling water under the great fall
    vec2 pc = vec2(vWorld.x, vWorld.z);
    float r = length(pc - uFallFoot);
    foam += smoothstep(19.0, 4.0, r) * (0.75 + 0.25 * sin(r * 1.3 - uTime * 5.0));
  }
  if (foam > 0.0) {
    float n1 = noiseT(vWorld.xz * 0.37 + vec2(uTime * 0.05, -uTime * 0.04)).g;
    float n2 = noiseT(vWorld.xz * 1.27 - vec2(uTime * 0.09, uTime * 0.07)).a;
    float f = smoothstep(0.25, 0.85, foam * (0.35 + 1.3 * n1 * n2 + 0.35 * n1));
    vec3 fc3 = vec3(0.82, 0.87, 0.9) * (key * 0.28 * mix(0.4, 1.0, sh) + fill * 1.25);
    col = mix(col, fc3, sat(f));
  }
  if (vType == ${W_WALL}) {
    // bright meniscus along the lip of the cut ocean
    float lip = exp(-abs(vWorld.y + 0.12) * 5.0);
    col += (key * 0.22 + fill * 0.5) * lip;
  }
  col = applyHaze(col, vWorld);
  fragColor = vec4(col, dist);
}
`;

const FALL_VERT = /* glsl */`
precision highp float;
in vec4 aFall;     // x: across (m), y: fallen (m), z: -1..1 across, w: seed
out vec3 vWorld;
out vec4 vFall;
void main(){
  vWorld = position; vFall = aFall;
  gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
}
`;
const FALL_FRAG = /* glsl */`
${GLSL_COMMON}
uniform sampler2D uScene;
in vec3 vWorld;
in vec4 vFall;
out vec4 fragColor;
void main(){
  float dist = length(cameraPosition - vWorld);
  vec4 here = texelFetch(uScene, ivec2(gl_FragCoord.xy), 0);
  if (here.a < dist - 0.4) discard;
  float x = vFall.x, y = max(vFall.y, 0.0), w = vFall.z, seed = vFall.w;
  float tau = sqrt(2.0 * (y + 1.2) / 9.8) - uTime;
  float n1 = noiseT(vec2(x * 0.095 + seed, tau * 0.34 + seed * 3.0)).r;
  float n2 = noiseT(vec2(x * 0.34 + seed * 7.0, tau * 0.83)).g;
  float n3 = noiseT(vec2(x * 1.05, tau * 2.3 + seed)).a;
  float body = n1 * 0.55 + n2 * 0.4 + n3 * 0.22 - 0.1;
  float edge = 1.0 - smoothstep(0.55, 1.0, abs(w) + (n2 - 0.5) * 0.5);
  float thin = smoothstep(0.0, 60.0, y);
  float a = smoothstep(0.22 + 0.2 * thin, 0.62 + 0.18 * thin, body) * 0.95 + 0.42 * (1.0 - smoothstep(0.0, 9.0, y));
  a = sat(a) * edge;
  // dissolve into the cloud sea
  float nv = noiseT(vWorld.xz * 0.025 + vec2(uTime * 0.01, 0.0)).r;
  a *= smoothstep(-46.0 + nv * 22.0, -14.0, vWorld.y);
  a *= smoothstep(-0.05, 0.6, vFall.y);
  if (a < 0.004) discard;
  vec3 fill; float amb;
  vec3 key = keyLight(vWorld, fill, amb);
  float white = smoothstep(0.3, 0.85, body + 0.2 * thin);
  vec3 col = mix(vec3(0.30, 0.55, 0.60), vec3(0.93, 0.96, 0.99), white) * (key * 0.30 + fill * 1.5);
  col += key * 0.20 * pow(sat(n3 * 1.2), 6.0) * white;
  float od = max(dist - 250.0, 0.0) * uHaze * 1.6;
  col = mix(skyRadiance(normalize(vec3(vWorld.x - cameraPosition.x, 30.0, vWorld.z - cameraPosition.z))), col, exp(-od));
  fragColor = vec4(col, a * 0.95);
}
`;

// blend colour over the frame but leave the distance stored in alpha untouched
function overBlend(mat) {
  mat.transparent = true;
  mat.depthWrite = false;
  mat.blending = THREE.CustomBlending;
  mat.blendSrc = THREE.SrcAlphaFactor; mat.blendDst = THREE.OneMinusSrcAlphaFactor;
  mat.blendSrcAlpha = THREE.ZeroFactor; mat.blendDstAlpha = THREE.OneFactor;
  return mat;
}

class MeshBuf {
  constructor() { this.pos = []; this.nrm = []; this.extra = []; this.idx = []; this.n = 0; }
  vert(p, n, e) {
    this.pos.push(p[0], p[1], p[2]); this.nrm.push(n[0], n[1], n[2]);
    if (Array.isArray(e)) this.extra.push(...e); else this.extra.push(e);
    return this.n++;
  }
  grid(cols, rows, fn) {
    const base = this.n;
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const [p, n, e] = fn(i, j); this.vert(p, n, e); }
    for (let j = 0; j < rows - 1; j++) for (let i = 0; i < cols - 1; i++) {
      const a = base + j * cols + i, b = a + 1, c = a + cols, d = c + 1;
      this.idx.push(a, b, c, b, d, c);
    }
  }
  build(extraName, size) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nrm, 3));
    g.setAttribute(extraName, new THREE.Float32BufferAttribute(this.extra, size));
    g.setIndex(this.n > 65535 ? new THREE.Uint32BufferAttribute(this.idx, 1) : new THREE.Uint16BufferAttribute(this.idx, 1));
    g.computeBoundingSphere();
    return g;
  }
}

// waterfalls spilling off the cut edges: [land, side (-1, +1, 0 = tip), v, width]
const EDGE_FALLS = (() => {
  const list = [];
  const add = (land, side, v, width) => list.push({ land, side, v, width });
  for (const L of LANDS) {
    const hw = halfWidth(L.i, R_TIP);
    const w = Math.min(11, hw * 1.2);
    if (L.i !== INDIGO) {
      if (hw > 16) { add(L.i, 0, -hw * 0.5, w); add(L.i, 0, hw * 0.45, w * 0.8); }
      else add(L.i, 0, 0, w);
    }
  }
  add(RED, -1, 2600, 9); add(RED, -1, 4430, 5); add(RED, 1, 4668, 6); add(RED, -1, 4800, 7); add(RED, 1, 5300, 6); add(RED, -1, 6600, 12);
  add(ORANGE, 1, 3700, 8); add(ORANGE, 1, 4588, 4); add(ORANGE, -1, 4702, 5); add(ORANGE, 1, 4858, 5); add(ORANGE, -1, 5500, 9); add(ORANGE, 1, 7200, 14);
  add(YELLOW, -1, 3200, 7); add(YELLOW, 1, 4885, 3.5); add(YELLOW, -1, 5065, 4); add(YELLOW, 1, 6400, 10);
  add(GREEN, -1, 3000, 10); add(GREEN, 1, 4700, 6); add(GREEN, -1, 5062, 6); add(GREEN, 1, 5138, 7); add(GREEN, -1, 5650, 12); add(GREEN, 1, 7600, 16);
  add(BLUE, -1, 2400, 18); add(BLUE, 1, 3900, 14); add(BLUE, -1, 4985, 9); add(BLUE, 1, 5125, 11); add(BLUE, -1, 5290, 8); add(BLUE, 1, 5460, 9); add(BLUE, -1, 6700, 20);
  add(INDIGO, 1, 3300, 10); add(INDIGO, -1, indigoRiverV(-halfWidth(INDIGO, 5300)), 19); add(INDIGO, 1, indigoRiverV(halfWidth(INDIGO, 5340)), 19); add(INDIGO, -1, 6900, 14);
  add(VIOLET, -1, 3400, 14); add(VIOLET, -1, 5240, 7); add(VIOLET, 1, 5470, 8); add(VIOLET, 1, 6300, 12); add(VIOLET, -1, 7400, 16);
  return list;
})();

// where the great fall of the jungle leaves the cliff, at a given u
function fallLipV(u) {
  return cliffEdgeV(u);
}

function buildFallGeometry() {
  const B = new MeshBuf();
  const r = rng(7001);
  const BOTTOM = -62;
  for (const f of EDGE_FALLS) {
    const L = f.land;
    const seed = r();
    let lip, out, tan, topY;
    if (f.side === 0) {
      const u = f.v, v = R_TIP;
      const [x, z] = world(L, u, v);
      const a = LANDS[L].azc + u / v;
      out = [-Math.sin(a), 0, Math.cos(a)];
      tan = [Math.cos(a), 0, Math.sin(a)];
      topY = Math.min(heightAt(L, u, v + 1), heightAt(L, u - f.width / 2, v + 1), heightAt(L, u + f.width / 2, v + 1));
      lip = [x, z];
    } else {
      const v = f.v, hw = halfWidth(L, v);
      const u = f.side * (hw + 0.15);
      const [x, z] = world(L, u, v);
      const a = LANDS[L].azc + u / v;
      out = [f.side * Math.cos(a), 0, f.side * Math.sin(a)];
      tan = [Math.sin(a), 0, -Math.cos(a)];
      topY = heightAt(L, f.side * hw, v);
      lip = [x, z];
    }
    if (L === BLUE) topY = 0.0;
    f.lip = lip; f.out = out; f.tan = tan; f.topY = topY;
    if (topY < BOTTOM + 25) continue;
    const H = topY - BOTTOM;
    const cols = 11, rows = 46;
    // two nested sheets give the column some body from any angle
    for (const [spread, bulge] of [[1.0, 1.0], [0.62, 1.9]]) {
      B.grid(cols, rows, (i, j) => {
        const w = (i / (cols - 1)) * 2 - 1;
        const s = Math.pow(j / (rows - 1), 1.6);
        const y = topY + 0.1 - s * H;
        const fallen = s * H;
        const widen = 1 + Math.min(fallen / 70, 0.8);
        const push = 0.25 + Math.sqrt(fallen) * 0.2 * bulge + (1 - w * w) * 0.6 * bulge * Math.min(fallen / 3, 1);
        const half = f.width * 0.5 * spread * widen;
        const p = [lip[0] + tan[0] * w * half + out[0] * push, y, lip[1] + tan[2] * w * half + out[2] * push];
        return [p, out, [w * half + seed * 40, fallen, w, seed + (spread < 1 ? 0.37 : 0)]];
      });
    }
  }
  // the great fall below the jungle plateau
  {
    const cols = 40, rows = 60;
    const topY = heightAt(GREEN, FALL.u, fallLipV(FALL.u) + 3.5) + 0.4;
    for (const [spread, lift] of [[1.0, 0.0], [0.8, 1.4], [0.45, 2.4]]) {
      B.grid(cols, rows, (i, j) => {
        const w = (i / (cols - 1)) * 2 - 1;
        const s = j / (rows - 1);
        const u = FALL.u + w * FALL.width * 0.5 * spread * (1 + s * 0.5);
        const lipV = fallLipV(u) + 3.4;
        const v = lipV - Math.min(1, s * 6) * 1.5 - Math.pow(s, 0.6) * 8.5 - lift * Math.min(1, s * 4);
        const y = lerp(topY, GREEN_RIVER_Y, Math.pow(s, 1.25));
        const [x, z] = world(GREEN, u, v);
        return [[x, y, z], [0, 0, 1], [w * FALL.width * 0.5, s * (topY - GREEN_RIVER_Y), w, 0.21 + lift * 0.3]];
      });
    }
  }
  return B.build('aFall', 4);
}

const FALL_FOOT = (() => world(GREEN, FALL.u, fallLipV(FALL.u) - 5))();

function ribbon(B, type, land, vs, centreU, halfW, yAt, cols) {
  B.grid(cols, vs.length, (i, j) => {
    const v = vs[j];
    const w = (i / (cols - 1)) * 2 - 1;
    const u = clamp(centreU(v) + w * halfW(v), -halfWidth(land, v), halfWidth(land, v));
    const [x, z] = world(land, u, v);
    return [[x, yAt(u, v), z], [0, 1, 0], type];
  });
}
function rows(segs) {
  const out = [];
  for (const [a, b, step] of segs) for (let v = a; v < b - step * 0.5; v += step) out.push(v);
  out.push(segs[segs.length - 1][1]);
  return out;
}

function buildWaterGeometry() {
  const meshes = [];
  // open sea of the blue land, finest where the camera skims it
  for (const [a, b, step] of [[R_TIP, 3500, 13], [3500, 4800, 4.5], [4800, 5760, 1.1], [5760, 7400, 6], [7400, R_END, 32]]) {
    const B = new MeshBuf();
    const vs = rows([[a, b, step]]);
    const cols = Math.min(300, Math.max(8, Math.ceil(2 * halfWidth(BLUE, b) / step) + 1));
    ribbon(B, W_SEA, BLUE, vs, () => 0, (v) => halfWidth(BLUE, v), () => 0, cols);
    meshes.push(B.build('aType', 1));
  }
  // cut faces of the ocean
  {
    const B = new MeshBuf();
    const vs = rows([[R_TIP, 4200, 8], [4200, 5760, 1.6], [5760, 8000, 9], [8000, R_END, 40]]);
    const R = 10;
    for (const side of [-1, 1]) {
      B.grid(R, vs.length, (i, j) => {
        const v = vs[j], hw = halfWidth(BLUE, v);
        const bed = Math.min(0, heightAt(BLUE, side * hw, v) - 0.15);
        const y = (i / (R - 1)) * bed;
        const [x, z] = world(BLUE, side * hw, v);
        const a = LANDS[BLUE].azc + side * hw / v;
        return [[x, y, z], [side * Math.cos(a), 0, side * Math.sin(a)], W_WALL];
      });
    }
    const hw = halfWidth(BLUE, R_TIP);
    const a = LANDS[BLUE].azc;
    B.grid(R, 40, (i, j) => {
      const u = -hw + 2 * hw * j / 39;
      const bed = Math.min(0, heightAt(BLUE, u, R_TIP) - 0.15);
      const [x, z] = world(BLUE, u, R_TIP);
      return [[x, (i / (R - 1)) * bed, z], [-Math.sin(a), 0, Math.cos(a)], W_WALL];
    });
    meshes.push(B.build('aType', 1));
  }
  // rivers
  {
    const B = new MeshBuf();
    ribbon(B, W_RED, RED, rows([[R_TIP, 3600, 9], [3600, 5800, 2], [5800, R_END, 14]]), canyonU, () => 9, () => RED_RIVER_Y, 9);
    ribbon(B, W_GREEN, GREEN, rows([[R_TIP, 4300, 9], [4300, FALL.v + 2, 1.6]]), greenRiverU, (v) => {
      const d = v - (FALL.v - 12);
      return Math.max(12 + greenRiverW(v), Math.abs(d) < 24 ? Math.sqrt(24 * 24 - d * d) : 0);
    }, () => GREEN_RIVER_Y, 17);
    // the stream on the plateau that feeds the fall
    ribbon(B, W_STREAM, GREEN, rows([[FALL.v + 3.5, 5300, 2]]), () => FALL.u, (v) => FALL.width * 0.5 - 1.2 * smooth(5200, 5300, v), (u, v) => heightAt(GREEN, FALL.u, Math.max(v, fallLipV(FALL.u) + 3.5)) + 0.4, 7);
    // indigo river crosses the city from edge to edge
    const hw = halfWidth(INDIGO, 5320);
    const cols = 15, n = 100;
    B.grid(cols, n, (i, j) => {
      const u = -hw + 2 * hw * j / (n - 1);
      const v = indigoRiverV(u) + (i / (cols - 1) * 2 - 1) * 13;
      const [x, z] = world(INDIGO, u, v);
      return [[x, INDIGO_RIVER_Y, z], [0, 1, 0], W_INDIGO];
    });
    meshes.push(B.build('aType', 1));
  }
  // small streams that arrive at the lip of each side fall
  {
    const B = new MeshBuf();
    for (const f of EDGE_FALLS) {
      if (f.side === 0 || f.land === BLUE || f.land === INDIGO || f.land === RED) continue;
      const L = f.land;
      B.grid(14, 5, (i, j) => {
        const back = (13 - i) / 13 * Math.min(13, halfWidth(L, f.v) * 0.7);
        const w = (j / 4) * 2 - 1;
        const u = f.side * (halfWidth(L, f.v) - back);
        const v = f.v + w * f.width * 0.36 * (1 - back / 30) + Math.sin(back * 0.45) * 1.2;
        const [x, z] = world(L, u, v);
        return [[x, heightAt(L, u, v) + 0.12 - Math.abs(w) * 0.1, z], [0, 1, 0], W_STREAM];
      });
    }
    meshes.push(B.build('aType', 1));
  }
  return meshes;
}

function makeWater() {
  const scene = new THREE.Scene();
  const uniforms = Object.assign({}, U, {
    uScene: { value: null },
    uViewProj: { value: new THREE.Matrix4() },
    uRes: { value: new THREE.Vector2(1, 1) },
    uBoats: { value: Array.from({ length: 12 }, () => new THREE.Vector4()) },
    uSplash: { value: Array.from({ length: 8 }, () => new THREE.Vector4()) },
    uFallFoot: { value: new THREE.Vector2(FALL_FOOT[0], FALL_FOOT[1]) },
  });
  const surf = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader: WATER_VERT, fragmentShader: WATER_FRAG,
    uniforms, side: THREE.DoubleSide, blending: THREE.NoBlending,
  });
  for (const g of buildWaterGeometry()) {
    const m = new THREE.Mesh(g, surf);
    m.matrixAutoUpdate = false;
    scene.add(m);
  }
  const fallMat = overBlend(new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader: FALL_VERT, fragmentShader: FALL_FRAG, uniforms, side: THREE.DoubleSide,
  }));
  const falls = new THREE.Mesh(buildFallGeometry(), fallMat);
  falls.frustumCulled = false;
  falls.renderOrder = 1;
  scene.add(falls);
  return {
    scene, uniforms,
    update(t, camera, splashes) {
      uniforms.uViewProj.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      const cx = camera.position.x, cz = camera.position.z;
      const near = BOATS.map((b) => { const p = boatPos(b, t); return [p[0], p[2], b.head, b.speed, (p[0] - cx) ** 2 + (p[2] - cz) ** 2]; }).sort((a, b) => a[4] - b[4]);
      for (let i = 0; i < 12; i++) {
        const b = near[i];
        if (b) uniforms.uBoats.value[i].set(b[0], b[1], b[2], b[3]); else uniforms.uBoats.value[i].set(0, 0, 0, 0);
      }
      for (let i = 0; i < 8; i++) {
        const s = splashes[i];
        if (s) uniforms.uSplash.value[i].set(s.x, s.z, s.t0, s.power); else uniforms.uSplash.value[i].set(0, 0, 0, 0);
      }
    },
  };
}
