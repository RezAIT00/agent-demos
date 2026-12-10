// ───────────────────────── terrain: top surfaces, cut walls with strata ─────────────────────────
const TERRAIN_SEGMENTS = [
  // v0, v1, cell across, cell along, tile length
  [R_TIP, 1500, 4, 7, 425],
  [1500, 3500, 3.2, 5.5, 400],
  [3500, 4240, 2.2, 3, 247],
  [4240, 5760, 1.25, 1.55, 152],
  [5760, 7400, 3.0, 4.2, 328],
  [7400, 9600, 5.5, 8, 440],
  [9600, R_END, 10, 18, 680],
];

// field weights baked per vertex (meaning depends on the land)
function terrainWeights(i, u, v, h, out) {
  out[0] = out[1] = out[2] = out[3] = 0;
  if (i === ORANGE) {
    out[0] = pumpkinPatch(u, v);
  } else if (i === YELLOW) {
    const t = yellowField(u, v);
    if (t === 0) out[0] = 1; else if (t === 1) out[1] = 1; else if (t === 3) out[2] = 1; else if (t === 4) out[3] = 1;
  } else if (i === GREEN) {
    if (v < FALL.v + 6) out[0] = smooth(14, 6, Math.abs(u - greenRiverU(v)) - greenRiverW(v));
    out[1] = smooth(24, 19, Math.max(Math.abs(u - TEMPLE.u), Math.abs(v - TEMPLE.v)));
  } else if (i === BLUE) {
    out[0] = smooth(0.0, 0.3, fbm2(u / 28 + 9, v / 36, 3));
  } else if (i === INDIGO) {
    out[0] = parkWeight(u, v);
    out[1] = smooth(16, 11.5, Math.abs(v - indigoRiverV(u)));
  } else if (i === VIOLET) {
    const w = violetWeights(u, v, h);
    out[0] = w.lav; out[1] = w.path; out[2] = w.meadow;
  }
  return out;
}

function buildTerrain(material, depthMaterial, scene) {
  const meshes = [];
  const weights = [0, 0, 0, 0];
  for (const L of LANDS) {
    for (const [v0, v1, du, dv, tile] of TERRAIN_SEGMENTS) {
      const wMax = 2 * halfWidth(L.i, v1);
      const ncol = Math.max(3, Math.ceil(wMax / du) + 1);
      const nTiles = Math.max(1, Math.round((v1 - v0) / tile));
      for (let t = 0; t < nTiles; t++) {
        const a = v0 + (v1 - v0) * t / nTiles, b = v0 + (v1 - v0) * (t + 1) / nTiles;
        const nrow = Math.max(2, Math.ceil((b - a) / dv) + 1);
        meshes.push(terrainTile(L.i, a, b, ncol, nrow, weights, material, depthMaterial, scene));
        for (const side of [-1, 1]) meshes.push(wallTile(L.i, side, a, b, nrow, material, depthMaterial, scene));
      }
    }
    meshes.push(endWall(L.i, R_TIP, material, depthMaterial, scene));
  }
  return meshes;
}

function finishTerrain(pos, nrm, uvs, wts, kind, idx, material, depthMaterial, scene) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  g.setAttribute('aLoc', new THREE.BufferAttribute(uvs, 2));
  g.setAttribute('aW', new THREE.BufferAttribute(wts, 4, true));
  g.setAttribute('aKind', new THREE.BufferAttribute(kind, 4));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.computeBoundingSphere();
  g.computeBoundingBox();
  const m = new THREE.Mesh(g, material);
  m.userData.depthMat = depthMaterial;
  m.userData.terrain = true;
  m.matrixAutoUpdate = false;
  scene.add(m);
  return m;
}

function terrainTile(i, a, b, ncol, nrow, weights, material, depthMaterial, scene) {
  const W = ncol, H = nrow;
  // positions with one row/column of padding for seamless normals
  const PW = W + 2, PH = H + 2;
  const P = new Float64Array(PW * PH * 3);
  const stepV = (b - a) / (H - 1);
  for (let j = 0; j < PH; j++) {
    const v = a + (j - 1) * stepV;
    const hw = halfWidth(i, v);
    const stepU = 2 * hw / (W - 1);
    for (let k = 0; k < PW; k++) {
      const u = -hw + (k - 1) * stepU;
      const [x, z] = world(i, u, v);
      const o = (j * PW + k) * 3;
      P[o] = x; P[o + 1] = heightAt(i, u, v); P[o + 2] = z;
    }
  }
  const count = W * H + 2 * W;
  const pos = new Float32Array(count * 3), nrm = new Float32Array(count * 3), uvs = new Float32Array(count * 2);
  const wts = new Uint8Array(count * 4), kind = new Float32Array(count * 4);
  const put = (n, j, k, drop) => {
    const o = ((j + 1) * PW + (k + 1)) * 3;
    pos[n * 3] = P[o]; pos[n * 3 + 1] = P[o + 1] - drop; pos[n * 3 + 2] = P[o + 2];
    const L = o - 3, R = o + 3, D = o - PW * 3, U2 = o + PW * 3;
    const ax = P[R] - P[L], ay = P[R + 1] - P[L + 1], az = P[R + 2] - P[L + 2];
    const bx = P[U2] - P[D], by = P[U2 + 1] - P[D + 1], bz = P[U2 + 2] - P[D + 2];
    let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
    const l = Math.hypot(nx, ny, nz) || 1;
    if (ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
    nrm[n * 3] = nx / l; nrm[n * 3 + 1] = ny / l; nrm[n * 3 + 2] = nz / l;
    const v = a + j * stepV, hw = halfWidth(i, v), u = -hw + k * 2 * hw / (W - 1);
    uvs[n * 2] = u; uvs[n * 2 + 1] = v;
    terrainWeights(i, u, v, P[o + 1], weights);
    for (let q = 0; q < 4; q++) wts[n * 4 + q] = Math.round(sat(weights[q]) * 255);
    // ambient occlusion from local concavity
    const avg = (P[L + 1] + P[R + 1] + P[D + 1] + P[U2 + 1]) / 4;
    const conc = (avg - P[o + 1]) / Math.max(1, Math.hypot(ax, az) * 0.5);
    kind[n * 4] = i; kind[n * 4 + 1] = 0; kind[n * 4 + 2] = clamp(1 - conc * 0.9, 0.35, 1.1); kind[n * 4 + 3] = 0;
  };
  for (let j = 0; j < H; j++) for (let k = 0; k < W; k++) put(j * W + k, j, k, 0);
  // skirts at both ends hide cracks between resolutions
  for (let k = 0; k < W; k++) { put(W * H + k, 0, k, 3); put(W * H + W + k, H - 1, k, 3); }
  const nidx = (W - 1) * (H - 1) * 6 + (W - 1) * 12;
  const idx = new Uint32Array(nidx);
  let q = 0;
  for (let j = 0; j < H - 1; j++) for (let k = 0; k < W - 1; k++) {
    const p0 = j * W + k, p1 = p0 + 1, p2 = p0 + W, p3 = p2 + 1;
    idx[q++] = p0; idx[q++] = p1; idx[q++] = p2; idx[q++] = p1; idx[q++] = p3; idx[q++] = p2;
  }
  for (let k = 0; k < W - 1; k++) {
    const s0 = W * H + k, t0 = k;
    idx[q++] = s0; idx[q++] = s0 + 1; idx[q++] = t0; idx[q++] = t0; idx[q++] = s0 + 1; idx[q++] = t0 + 1;
    const s1 = W * H + W + k, t1 = (H - 1) * W + k;
    idx[q++] = t1; idx[q++] = t1 + 1; idx[q++] = s1; idx[q++] = s1; idx[q++] = t1 + 1; idx[q++] = s1 + 1;
  }
  return finishTerrain(pos, nrm, uvs, wts, kind, idx, material, depthMaterial, scene);
}

const WALL_DEPTHS = [0, 0.35, 1.0, 2.0, 3.2, 4.8, 6.5, 8.5, 11, 14, 18, 23, 29, 36, 45, 56];
function wallRock(side, s, d, seed) {
  return sat(d / 6) * (1.6 * fbm2(s / 13 + seed, d / 5.5, 3) + 1.1 * Math.abs(noise2(s / 3.7, d / 2.2 + seed)) + 0.3 * noise2(s / 1.3, d / 0.9));
}
// cut face along one straight edge of a slice
function wallTile(i, side, a, b, nrow, material, depthMaterial, scene) {
  const R = WALL_DEPTHS.length, H = nrow;
  const count = R * H;
  const pos = new Float32Array(count * 3), uvs = new Float32Array(count * 2), nrm = new Float32Array(count * 3);
  const wts = new Uint8Array(count * 4), kind = new Float32Array(count * 4);
  const stepV = (b - a) / (H - 1);
  for (let j = 0; j < H; j++) {
    const v = a + j * stepV, hw = halfWidth(i, v);
    const topH = heightAt(i, side * hw, v);
    for (let r = 0; r < R; r++) {
      const d = WALL_DEPTHS[r];
      const y = topH - d * (topH - SLAB_BOTTOM) / 56;
      const dd = topH - y;
      const push = wallRock(side, v, dd, i * 7.1 + side * 3.3) - sat((dd - 26) / 30) * 5;
      const u = side * (hw + Math.min(push, gapHalf(i, v) * 0.7));
      const [x, z] = world(i, u, v);
      const n = j * R + r;
      pos[n * 3] = x; pos[n * 3 + 1] = y; pos[n * 3 + 2] = z;
      uvs[n * 2] = v; uvs[n * 2 + 1] = dd;
      kind[n * 4] = i; kind[n * 4 + 1] = 1; kind[n * 4 + 2] = 1; kind[n * 4 + 3] = topH;
    }
  }
  const idx = new Uint32Array((R - 1) * (H - 1) * 6);
  let q = 0;
  for (let j = 0; j < H - 1; j++) for (let r = 0; r < R - 1; r++) {
    const p0 = j * R + r, p1 = p0 + 1, p2 = p0 + R, p3 = p2 + 1;
    if (side > 0) { idx[q++] = p0; idx[q++] = p2; idx[q++] = p1; idx[q++] = p1; idx[q++] = p2; idx[q++] = p3; }
    else { idx[q++] = p0; idx[q++] = p1; idx[q++] = p2; idx[q++] = p1; idx[q++] = p3; idx[q++] = p2; }
  }
  gridNormals(pos, nrm, H, R, side > 0);
  return finishTerrain(pos, nrm, uvs, wts, kind, idx, material, depthMaterial, scene);
}
function gridNormals(pos, nrm, H, R, flip) {
  const at = (j, r) => (clamp(j, 0, H - 1) * R + clamp(r, 0, R - 1)) * 3;
  for (let j = 0; j < H; j++) for (let r = 0; r < R; r++) {
    const A = at(j - 1, r), B = at(j + 1, r), C = at(j, r - 1), D = at(j, r + 1);
    const ax = pos[B] - pos[A], ay = pos[B + 1] - pos[A + 1], az = pos[B + 2] - pos[A + 2];
    const bx = pos[D] - pos[C], by = pos[D + 1] - pos[C + 1], bz = pos[D + 2] - pos[C + 2];
    let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
    const l = Math.hypot(nx, ny, nz) || 1, s = flip ? -1 : 1;
    const n = (j * R + r) * 3;
    nrm[n] = s * nx / l; nrm[n + 1] = s * ny / l; nrm[n + 2] = s * nz / l;
  }
}
function endWall(i, v, material, depthMaterial, scene) {
  const R = WALL_DEPTHS.length, H = 13;
  const count = R * H;
  const pos = new Float32Array(count * 3), uvs = new Float32Array(count * 2), nrm = new Float32Array(count * 3);
  const wts = new Uint8Array(count * 4), kind = new Float32Array(count * 4);
  const hw = halfWidth(i, v);
  for (let j = 0; j < H; j++) {
    const u = -hw + 2 * hw * j / (H - 1);
    const topH = heightAt(i, u, v);
    for (let r = 0; r < R; r++) {
      const y = topH - WALL_DEPTHS[r] * (topH - SLAB_BOTTOM) / 56;
      const [x, z] = world(i, u, v);
      const n = j * R + r;
      pos[n * 3] = x; pos[n * 3 + 1] = y; pos[n * 3 + 2] = z;
      uvs[n * 2] = u; uvs[n * 2 + 1] = topH - y;
      kind[n * 4] = i; kind[n * 4 + 1] = 1; kind[n * 4 + 2] = 1; kind[n * 4 + 3] = topH;
    }
  }
  const idx = new Uint32Array((R - 1) * (H - 1) * 6);
  let q = 0;
  for (let j = 0; j < H - 1; j++) for (let r = 0; r < R - 1; r++) {
    const p0 = j * R + r, p1 = p0 + 1, p2 = p0 + R, p3 = p2 + 1;
    idx[q++] = p0; idx[q++] = p1; idx[q++] = p2; idx[q++] = p1; idx[q++] = p3; idx[q++] = p2;
  }
  gridNormals(pos, nrm, H, R, false);
  return finishTerrain(pos, nrm, uvs, wts, kind, idx, material, depthMaterial, scene);
}

const TERRAIN_VERT = /* glsl */`
precision highp float;
in vec2 aLoc;
in vec4 aW;
in vec4 aKind;
out vec3 vWorld;
out vec3 vNormal;
out vec2 vLoc;
out vec4 vW;
flat out int vLand;
out vec3 vKind;
void main(){
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorld = wp.xyz;
  vNormal = normal;
  vLoc = aLoc;
  vW = aW;
  vLand = int(aKind.x + 0.5);
  vKind = aKind.yzw;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const TERRAIN_FRAG = /* glsl */`
${GLSL_COMMON}
${GLSL_SHADOW}
${GLSL_LIGHT}
${LAYOUT_GLSL}
uniform float uCombineV;
in vec3 vWorld;
in vec3 vNormal;
in vec2 vLoc;
in vec4 vW;
flat in int vLand;
in vec3 vKind;
out vec4 fragColor;

// anti-aliased line: 1 inside |x| < w
float aaline(float x, float w){ float f = fwidth(x) + 1e-5; return 1.0 - smoothstep(w - f, w + f, abs(x)); }
// fraction of a periodic stripe (duty), blending to its average when too fine
float stripes(float x, float duty){
  float f = fwidth(x);
  float d = abs(fract(x) - 0.5) * 2.0;
  float s = 1.0 - smoothstep(duty - f * 2.0, duty + f * 2.0, d);
  return mix(s, duty, sat(f * 2.2 - 0.25));
}
vec3 strata(vec3 base, float y, vec2 xz){
  float yy = y + 2.5 * (noiseT(xz * 0.011).r - 0.5) * 2.0;
  float l1 = noiseT(vec2(yy * 0.041, 0.31)).r, l2 = noiseT(vec2(yy * 0.17, 0.77)).g, l3 = noiseT(vec2(yy * 0.62, 0.13)).r;
  vec3 c = base * (0.55 + 0.95 * l1);
  c = mix(c, c * vec3(1.45, 1.2, 0.95) + 0.035, smoothstep(0.56, 0.74, l2));
  c = mix(c, c * vec3(0.5, 0.38, 0.45), smoothstep(0.38, 0.22, l2));
  c *= 0.82 + 0.36 * l3;
  return c;
}

void main(){
  vec3 wp = vWorld;
  vec3 N = normalize(vNormal);
  float dist = length(cameraPosition - wp);
  float u = vLoc.x, v = vLoc.y;
  vec2 fc = gl_FragCoord.xy;
  vec4 n1 = noiseT(wp.xz * 0.0137);
  vec4 n2 = noiseT(wp.xz * 0.083);
  vec4 n3 = noiseT(wp.xz * 0.47);
  float near = sat(1.4 - dist / 90.0);
  vec4 n4 = near > 0.0 ? noiseT(wp.xz * 2.3) : vec4(0.5);

  Surf s;
  s.albedo = vec3(0.2); s.rough = 0.92; s.trans = 0.0; s.spec = 0.12; s.ao = vKind.y; s.emit = vec3(0.0); s.wrap = 0.12;
  float bump = (n3.r - 0.5) * 0.10 + (n2.r - 0.5) * 0.35 + (n4.r - 0.5) * 0.03 * near;

  if (vKind.x > 0.5) {
    // ── cut face: soil, roots, then the land's own rock layers ──
    float along = vLoc.x, depth = vLoc.y;
    float g = tri3(wp, N, 0.19), g2 = tri3(wp, N, 0.81);
    vec3 rock = vec3(0.19, 0.115, 0.075);
    if (vLand == ${RED}) rock = vec3(0.42, 0.13, 0.045);
    else if (vLand == ${ORANGE}) rock = vec3(0.27, 0.15, 0.08);
    else if (vLand == ${YELLOW}) rock = vec3(0.40, 0.25, 0.09);
    else if (vLand == ${GREEN}) rock = vec3(0.14, 0.12, 0.075);
    else if (vLand == ${BLUE}) rock = vec3(0.30, 0.26, 0.20);
    else if (vLand == ${INDIGO}) rock = vec3(0.12, 0.11, 0.17);
    else if (vLand == ${VIOLET}) rock = vec3(0.27, 0.20, 0.25);
    vec3 c = strata(rock, wp.y, wp.xz);
    if (vLand == ${RED}) c = sandstone(wp.y + 3.0 * (n1.r - 0.5)) * (0.84 + 0.32 * noiseT(vec2(wp.y * 0.55, 0.13)).r);
    float soilT = 1.0 + 1.6 * noiseT(vec2(along * 0.021, 0.5)).r + 0.8 * noiseT(vec2(along * 0.13, 0.2)).r;
    float soil = smoothstep(soilT + 0.25, soilT - 0.25, depth);
    c = mix(c, vec3(0.055, 0.030, 0.014) * (0.7 + 0.9 * g2), soil);
    // dangling roots and a fringe of growth over the lip
    float root = aaline(fract(along * 0.55 + noiseT(vec2(along * 0.03, depth * 0.07)).r * 3.0) - 0.5, 0.05);
    float rootMask = root * smoothstep(5.5, 1.0, depth) * step(0.35, noiseT(vec2(along * 0.047, 0.9)).g);
    c = mix(c, vec3(0.16, 0.10, 0.05), rootMask * sat(1.5 - dist / 200.0));
    float grassLip = smoothstep(0.75, 0.1, depth - 0.8 * noiseT(vec2(along * 0.4, 0.4)).r);
    vec3 lip = vec3(0.10, 0.16, 0.02);
    if (vLand == ${RED}) lip = rock * 1.1;
    else if (vLand == ${ORANGE}) lip = vec3(0.30, 0.14, 0.02);
    else if (vLand == ${YELLOW}) lip = vec3(0.32, 0.25, 0.03);
    else if (vLand == ${INDIGO}) lip = vec3(0.12, 0.10, 0.14);
    c = mix(c, lip * (0.6 + 0.8 * g2), grassLip);
    if (vLand == ${GREEN} || vLand == ${VIOLET}) {
      float moss = smoothstep(0.55, 0.72, tri3(wp, N, 0.071)) * smoothstep(22.0, 4.0, depth);
      c = mix(c, vec3(0.035, 0.10, 0.012) * (0.5 + g2), moss);
    }
    if (vLand == ${BLUE}) c = mix(c, c * 0.8 + vec3(0.0, 0.05, 0.06), 0.5);   // wet sea-bed layers
    if (vLand == ${INDIGO}) {
      // foundations, service tunnels with a few lit mouths
      vec2 cell = floor(vec2(along / 7.0, depth / 6.0)), q = fract(vec2(along / 7.0, depth / 6.0));
      float lit = step(0.82, hash12(cell)) * step(0.5, depth) * step(depth, 18.0);
      float hole = step(0.25, q.x) * step(q.x, 0.75) * step(0.2, q.y) * step(q.y, 0.7);
      s.emit = vec3(1.0, 0.55, 0.2) * lit * hole * 2.4;
    }
    float streak = noiseT(vec2(along * 0.09, wp.y * 0.006)).g;
    c *= 0.75 + 0.5 * streak;
    c *= 0.72 + 0.4 * g + 0.22 * g2;
    s.albedo = c;
    s.ao = mix(1.0, 0.55, sat(depth / 34.0));
    N = bumpN(N, wp, g * 0.9 + g2 * 0.2);
  } else if (vLand == ${RED}) {
    float slope = 1.0 - N.y;
    vec3 sand = vec3(0.62, 0.27, 0.062) * (0.82 + 0.4 * n1.r);
    sand = mix(sand, vec3(0.78, 0.48, 0.17), smoothstep(0.50, 0.72, n2.g));
    float ripple = sin((wp.x * 0.8 + wp.z * 0.6) * 3.4 + n2.r * 14.0);
    float rip = sat(1.0 - fwidth(wp.x * 3.4) * 0.7);
    bump += ripple * 0.022 * rip * smoothstep(0.1, 0.02, slope);
    float pebble = smoothstep(0.22, 0.05, noiseT(wp.xz * 0.31).b) * step(0.55, n2.r);
    sand = mix(sand, vec3(0.24, 0.085, 0.04), pebble);
    float scrub = smoothstep(0.64, 0.78, noiseT(wp.xz * 0.029).g) * smoothstep(0.45, 0.75, n3.r);
    sand = mix(sand, vec3(0.13, 0.15, 0.035), scrub * 0.85);
    vec3 cliff = sandstone(wp.y + 3.0 * (n1.r - 0.5) + 0.8 * (n2.r - 0.5)) * (0.84 + 0.32 * noiseT(vec2(wp.y * 0.55, 0.13)).r);
    float varnish = smoothstep(0.58, 0.8, noiseT(vec2((wp.x + wp.z) * 0.12, wp.y * 0.012)).r);
    cliff = mix(cliff, cliff * vec3(0.45, 0.34, 0.42), varnish * 0.6);
    float cracks = aaline(noiseT(vec2((wp.x - wp.z) * 0.21, wp.y * 0.03)).b - 0.5, 0.03);
    cliff *= 1.0 - 0.18 * cracks;
    float rockW = smoothstep(0.08, 0.3, slope);
    s.albedo = mix(sand, cliff, rockW);
    float flats = strata(vec3(0.45, 0.14, 0.04), wp.y, wp.xz).r;
    s.albedo = mix(s.albedo, s.albedo * (0.7 + flats), 0.35 * (1.0 - rockW));
    bump += rockW * (tri3(wp, N, 0.24) * 0.9 + tri3(wp, N, 1.1) * 0.16 + noiseT(vec2(wp.y * 0.23, 0.2)).r * 0.55);
    // river banks
    float wet = smoothstep(-21.4, -22.4, wp.y);
    float bank = smoothstep(-19.6, -21.4, wp.y) * smoothstep(-22.5, -21.9, wp.y);
    s.albedo = mix(s.albedo, vec3(0.07, 0.17, 0.02) * (0.6 + n3.g), bank * smoothstep(0.42, 0.62, n2.r));
    s.albedo = mix(s.albedo, s.albedo * 0.5, wet);
  } else if (vLand == ${ORANGE}) {
    vec3 grass = mix(vec3(0.105, 0.14, 0.018), vec3(0.34, 0.22, 0.035), smoothstep(0.35, 0.7, n1.r));
    grass *= 0.7 + 0.6 * n3.r;
    // fallen leaves
    float id = noiseT(wp.xz * 1.9).a;
    float cov = smoothstep(0.38, 0.62, n2.r);
    vec3 leafC = id < 0.33 ? vec3(0.62, 0.13, 0.008) : id < 0.66 ? vec3(0.72, 0.30, 0.01) : vec3(0.45, 0.04, 0.008);
    float spots = smoothstep(0.5, 0.2, noiseT(wp.xz * 0.9).b);
    vec3 litter = mix(grass, leafC, mix(spots, 0.55, sat(dist / 200.0)));
    s.albedo = mix(grass, litter, cov);
    float rd = u - roadU(v);
    float road = aaline(rd, 2.1);
    vec3 dirt = vec3(0.30, 0.19, 0.095) * (0.75 + 0.5 * n3.r) * (0.9 + 0.2 * n4.r);
    dirt = mix(dirt, dirt * 0.62, aaline(abs(rd) - 0.95, 0.28));
    dirt = mix(dirt, leafC, smoothstep(0.3, 0.1, noiseT(wp.xz * 1.3).b) * 0.5);
    s.albedo = mix(s.albedo, dirt, road * step(3400.0, v) * step(v, 6600.0));
    float patch_ = vW.x;
    vec3 till = vec3(0.12, 0.065, 0.03) * (0.7 + 0.6 * n3.r) * (0.7 + 0.5 * stripes(v / 1.6, 0.55));
    till = mix(till, vec3(0.08, 0.16, 0.02), smoothstep(0.55, 0.7, n3.g));
    s.albedo = mix(s.albedo, till, patch_);
    bump += spots * 0.012 * near;
  } else if (vLand == ${YELLOW}) {
    float wS = vW.x, wW = vW.y, wT = vW.z, wM = vW.w;
    // sunflowers: dark soil and leaves close up; from afar a carpet of heads
    vec3 soil = vec3(0.10, 0.055, 0.022) * (0.7 + 0.6 * n3.r);
    float row = stripes(u / 0.95, 0.62);
    vec3 leaves = vec3(0.075, 0.155, 0.012) * (0.6 + 0.9 * n3.g);
    vec3 sunNear = mix(soil, leaves, row);
    float heads = smoothstep(0.55, 0.2, noiseT(wp.xz * 0.52).b);
    vec3 sunFar = mix(leaves * 1.1, vec3(1.0, 0.56, 0.0), mix(heads, 0.62, sat(dist / 700.0)));
    sunFar *= 0.8 + 0.3 * n2.r + 0.2 * row;
    vec3 sunC = mix(sunNear, sunFar, smoothstep(130.0, 330.0, dist));
    // wheat: golden, combed into rows, breathing in the wind
    float wind = noiseT(wp.xz * 0.019 + vec2(uTime * 0.045, uTime * 0.021)).r;
    vec3 wheat = mix(vec3(0.60, 0.32, 0.025), vec3(0.93, 0.62, 0.095), smoothstep(0.3, 0.72, wind));
    wheat *= 0.78 + 0.22 * stripes(u / 0.6, 0.6) + 0.2 * (n4.r - 0.5) * near + 0.16 * (n3.r - 0.5);
    float tram = aaline(fract(u / 13.0) - 0.5, 0.028) + aaline(fract(u / 13.0 + 0.14) - 0.5, 0.028);
    wheat = mix(wheat, vec3(0.30, 0.17, 0.035), sat(tram) * 0.7);
    vec3 track = vec3(0.40, 0.25, 0.115) * (0.78 + 0.44 * n3.r);
    float td = u - trackU(v);
    track = mix(track, vec3(0.13, 0.17, 0.03), aaline(td, 0.35) * smoothstep(0.4, 0.6, n3.g));
    track = mix(track, track * 0.7, aaline(abs(td) - 0.8, 0.22));
    vec3 meadow = vec3(0.12, 0.21, 0.022) * (0.65 + 0.7 * n3.r);
    float poppy = smoothstep(0.24, 0.1, noiseT(wp.xz * 0.83).b) * step(0.5, n2.g);
    meadow = mix(meadow, vec3(0.85, 0.02, 0.005), mix(poppy, 0.14, sat(dist / 350.0)));
    meadow = mix(meadow, vec3(0.9, 0.85, 0.7), smoothstep(0.2, 0.08, noiseT(wp.xz * 1.17 + 0.3).b) * step(n2.g, 0.42));
    float tot = max(wS + wW + wT + wM, 0.001);
    s.albedo = (sunC * wS + wheat * wW + track * wT + meadow * wM) / tot;
    // the swath the combine has already cut
    float cu = abs(u - (${COMBINE.u.toFixed(2)}));
    float cut = aaline(u - (${COMBINE.u.toFixed(2)}), ${(COMBINE.width / 2).toFixed(2)}) * step(${COMBINE.from.toFixed(1)}, v) * step(v, uCombineV);
    vec3 stub = vec3(0.55, 0.37, 0.12) * (0.65 + 0.35 * stripes(u / 0.34, 0.5) + 0.3 * n3.r);
    stub = mix(stub, vec3(0.92, 0.68, 0.22) * (0.7 + 0.6 * n4.r), aaline(u - (${COMBINE.u.toFixed(2)}), 0.75) * smoothstep(0.3, 0.6, n3.g + 0.2));
    s.albedo = mix(s.albedo, stub, cut);
    s.rough = 0.8; s.wrap = 0.3;
  } else if (vLand == ${GREEN}) {
    vec3 soil = mix(vec3(0.030, 0.075, 0.008), vec3(0.075, 0.17, 0.016), smoothstep(0.35, 0.7, n2.r));
    soil = mix(soil, vec3(0.10, 0.052, 0.018), smoothstep(0.62, 0.78, n2.g));
    soil *= 0.6 + 0.8 * n3.r;
    float leafy = smoothstep(0.45, 0.2, noiseT(wp.xz * 0.77).b);
    soil = mix(soil, vec3(0.09, 0.24, 0.02) * (0.5 + n3.g), leafy * 0.7);
    float slope = 1.0 - N.y;
    // wet grey-brown cliff: warped beds, clefts, and creepers hanging in curtains
    float warp = noiseT(vec2((wp.x + wp.z) * 0.027, wp.y * 0.017)).r * 17.0;
    vec3 rock = strata(vec3(0.115, 0.092, 0.060), wp.y * 0.5 + warp, wp.xz);
    float rib = noiseT(vec2((wp.x * 0.8 - wp.z * 0.6) * 0.155, wp.y * 0.011)).r;
    rock *= 1.0 - 0.62 * smoothstep(0.46, 0.2, rib);
    rock *= 0.55 + 0.9 * noiseT(vec2((wp.x + wp.z) * 0.043, wp.y * 0.047)).g;
    float curtain = noiseT(vec2((wp.x - wp.z) * 0.085, wp.y * 0.013 + 0.2)).g;
    float moss = smoothstep(0.50, 0.66, curtain * 0.7 + tri3(wp, N, 0.19) * 0.42 + 0.2 * N.y);
    vec3 creeper = mix(vec3(0.008, 0.045, 0.008), vec3(0.085, 0.125, 0.010), smoothstep(0.35, 0.7, tri3(wp, N, 0.11)));
    rock = mix(rock, creeper * (0.35 + 1.5 * tri3(wp, N, 1.3)), moss);
    float rw = smoothstep(0.18, 0.42, slope);
    s.albedo = mix(soil, rock, rw);
    bump += rw * (tri3(wp, N, 0.26) * 0.8 + tri3(wp, N, 1.2) * 0.15);
    float bank = smoothstep(1.2, 0.1, wp.y) * vW.x;
    s.albedo = mix(s.albedo, vec3(0.30, 0.21, 0.10) * (0.7 + 0.5 * n3.r), bank);
    s.albedo = mix(s.albedo, s.albedo * 0.45, smoothstep(-0.2, -0.8, wp.y));
    // temple terrace: old flagstones, mossy
    vec2 q = fract(vec2(u, v) / 1.7 + vec2(floor(v / 1.7) * 0.5, 0.0));
    float joint = max(smoothstep(0.43, 0.5, abs(q.x - 0.5)), smoothstep(0.43, 0.5, abs(q.y - 0.5)));
    vec3 flag = vec3(0.22, 0.19, 0.13) * (0.7 + 0.5 * n3.r) * (1.0 - 0.5 * joint * near);
    flag = mix(flag, vec3(0.05, 0.12, 0.012), smoothstep(0.5, 0.68, n2.r));
    s.albedo = mix(s.albedo, flag, vW.y);
  } else if (vLand == ${BLUE}) {
    float depth = -wp.y;
    vec3 sand = vec3(0.74, 0.58, 0.34) * (0.86 + 0.28 * n3.r);
    float reef = vW.x;
    float cell = noiseT(wp.xz * 0.21).b, cell2 = noiseT(wp.xz * 0.74 + 0.5).b, cell3 = noiseT(wp.xz * 2.1 + 0.2).b;
    float id = noiseT(wp.xz * 0.19 + (n3.rg - 0.5) * 0.09).a;
    vec3 coral = id < 0.24 ? vec3(0.80, 0.07, 0.07) : id < 0.4 ? vec3(0.42, 0.06, 0.30) : id < 0.66 ? vec3(0.85, 0.36, 0.02) : id < 0.8 ? vec3(0.10, 0.19, 0.06) : vec3(0.55, 0.20, 0.10);
    // knobbed heads with dark crevices between them
    coral *= 0.25 + 1.5 * smoothstep(0.75, 0.15, cell2) + 0.5 * smoothstep(0.6, 0.2, cell3);
    float ragged = cell + 0.55 * (n2.r - 0.5) + 0.5 * (n3.r - 0.5) + 0.22 * (cell2 - 0.5);
    float bommie = smoothstep(0.50, 0.30, ragged);
    sand *= 1.0 - 0.3 * smoothstep(0.62, 0.42, ragged) * (1.0 - bommie);
    vec3 bed = mix(sand, coral, bommie * reef);
    bed = mix(bed, vec3(0.045, 0.10, 0.03), smoothstep(0.6, 0.75, n2.g) * (1.0 - reef) * smoothstep(2.0, 5.0, depth));
    float ripple = sin((wp.x * 0.5 - wp.z * 0.86) * 2.7 + n2.r * 11.0);
    bump += ripple * 0.03 * sat(1.0 - dist / 160.0) * (1.0 - reef);
    bump += bommie * reef * (1.0 - cell2) * 0.35;
    // beaches and green hearts of the islands
    vec3 beach = vec3(1.0, 0.60, 0.22) * (0.88 + 0.24 * n3.r) * (0.95 + 0.1 * n4.r);
    beach *= 1.0 - 0.35 * smoothstep(0.55, 0.05, wp.y);
    vec3 green = mix(vec3(0.025, 0.085, 0.008), vec3(0.15, 0.27, 0.015), smoothstep(0.3, 0.7, n2.r)) * (0.35 + 1.3 * noiseT(wp.xz * 0.93).r);
    bump += smoothstep(1.35, 2.1, wp.y) * (noiseT(wp.xz * 0.93).r * 0.55 + noiseT(wp.xz * 0.31).g * 0.8);
    vec3 land = mix(beach, green, smoothstep(1.35, 2.1, wp.y + (n2.g - 0.5) * 1.1));
    vec3 rock = strata(vec3(0.17, 0.13, 0.09), wp.y * 2.0, wp.xz);
    land = mix(land, rock, smoothstep(0.28, 0.5, 1.0 - N.y));
    s.albedo = mix(bed, land, smoothstep(-0.25, 0.05, wp.y));
    // dancing caustics on the shallow floor
    if (wp.y < 0.0) {
      vec2 p = wp.xz * 0.19;
      float c1 = noiseT(p + vec2(uTime * 0.031, uTime * 0.017)).b, c2 = noiseT(p * 1.37 - vec2(uTime * 0.023, -uTime * 0.029)).b;
      float ca = pow(sat(1.0 - abs(c1 - c2) * 3.2), 7.0);
      s.albedo *= 1.0 + ca * 1.6 * sat(1.0 - depth / 9.0) * sat(1.3 - dist / 260.0);
    }
    s.wrap = 0.25;
  } else if (vLand == ${INDIGO}) {
    float bu = mod(u + 200.0, 23.0), bv = mod(v, 31.0);
    float street = max(step(bu, 5.2), step(bv, 5.2));
    vec3 asphalt = vec3(0.030, 0.028, 0.050) * (0.8 + 0.4 * n3.r);
    vec3 pave = vec3(0.115, 0.095, 0.130) * (0.8 + 0.35 * n2.r);
    vec2 q = fract(vec2(u, v) / 1.1);
    pave *= 1.0 - 0.35 * near * max(step(q.x, 0.06), step(q.y, 0.06));
    vec3 c = mix(pave, asphalt, street);
    float inter = step(bu, 5.2) * step(bv, 5.2);
    float dashU = aaline(bu - 2.6, 0.09) * step(0.5, fract(v / 3.2)) * step(5.2, bv);
    float dashV = aaline(bv - 2.6, 0.09) * step(0.5, fract(u / 3.2)) * step(5.2, bu);
    c = mix(c, vec3(0.45, 0.40, 0.30), (dashU + dashV) * (1.0 - inter) * sat(1.4 - dist / 220.0));
    float park = vW.x;
    vec3 lawn = vec3(0.028, 0.085, 0.040) * (0.6 + 0.8 * n3.r);
    c = mix(c, lawn, park * (1.0 - street));
    float quay = vW.y;
    c = mix(c, vec3(0.17, 0.14, 0.17) * (0.8 + 0.4 * n3.r), quay);
    s.albedo = c;
    // pools of lamp light along the kerbs
    float lu = abs(mod(v + 4.0, 12.5) - 6.25), lv = abs(mod(u + 3.0, 12.5) - 6.25);
    float pool = 0.0;
    pool += step(bu, 5.2) * exp(-(lu * lu + pow(bu - 0.4, 2.0)) * 0.16);
    pool += step(bv, 5.2) * exp(-(lv * lv + pow(bv - 4.8, 2.0)) * 0.16);
    float avg = street * 0.10;
    pool = mix(pool, avg * 2.0, sat(dist / 900.0));
    s.emit = vec3(1.0, 0.36, 0.05) * pool * 1.05 * (1.0 - quay);
    float spill = smoothstep(0.56, 0.78, noiseT(wp.xz * 0.0173).g);
    float spill2 = smoothstep(0.56, 0.78, noiseT(wp.xz * 0.0131 + 0.5).r);
    s.emit += (vec3(1.0, 0.04, 0.36) * spill * 0.30 + vec3(1.0, 0.30, 0.02) * spill2 * 0.24) * (1.0 - quay) * (1.0 - 0.7 * park);
    s.emit += vec3(0.20, 0.09, 0.55) * 0.05 * (1.0 - park);
    s.rough = mix(0.85, 0.28, street); s.spec = mix(0.2, 0.9, street);
  } else {
    float lav = vW.x, path = vW.y, mead = vW.z;
    vec3 soil = vec3(0.34, 0.19, 0.10) * (0.75 + 0.5 * n3.r);
    vec3 grass = mix(vec3(0.09, 0.16, 0.025), vec3(0.22, 0.21, 0.04), smoothstep(0.4, 0.7, n1.g)) * (0.65 + 0.7 * n3.r);
    float lr = lavRow(u, v);
    float plant = stripes(lr, 0.60 + 0.10 * (n3.g - 0.5));
    vec3 bloom = mix(vec3(0.30, 0.032, 0.46), vec3(0.66, 0.15, 0.74), smoothstep(0.3, 0.7, n3.r));
    bloom *= 0.65 + 0.7 * noiseT(wp.xz * 1.6).r;
    // broad swaths of rose lavender and silver-green sage run with the rows
    float swath = hash12(vec2(floor(lr / 5.0 + (n1.r - 0.5) * 1.5), 7.0));
    if (swath < 0.24) bloom = bloom.rrr * vec3(1.25, 0.10, 0.52) + vec3(0.12, 0.0, 0.03);
    else if (swath < 0.36) bloom = vec3(0.13, 0.30, 0.035) * (0.7 + 0.8 * n3.g);
    else if (swath < 0.44) bloom = vec3(0.90, 0.46, 0.035) * (0.7 + 0.6 * n3.g);
    vec3 field = mix(soil, bloom, plant);
    // the plateau is a patchwork: parcels of different lavender, sage, gold and plum, parted by farm tracks
    vec2 pq = vec2(u * 0.93 + v * 0.37, v * 0.93 - u * 0.37);
    pq += vec2(15.0 * sin(pq.y / 83.0) + 4.0 * sin(pq.y / 31.0), 12.0 * sin(pq.x / 71.0 + 1.7));
    vec2 cs = vec2(64.0, 118.0);
    vec2 cell = floor(pq / cs), cf = fract(pq / cs);
    float h1 = hash12(cell), h2 = hash12(cell + 17.3);
    float openField = 1.0 - (1.0 - smoothstep(250.0, 420.0, abs(v - 5440.0))) * (1.0 - smoothstep(120.0, 200.0, abs(u)));
    vec3 tint = h1 < 0.30 ? vec3(1.0) : h1 < 0.46 ? vec3(1.75, 1.7, 1.3) : h1 < 0.62 ? vec3(0.42, 0.34, 0.72) : h1 < 0.76 ? vec3(1.65, 0.7, 0.85) : vec3(1.0);
    field = mix(field, field * tint, openField);
    if (h1 >= 0.76 && h1 < 0.86) field = mix(field, vec3(0.62, 0.40, 0.07) * (0.7 + 0.6 * stripes(lr * 0.7, 0.5)), openField);
    else if (h1 >= 0.86 && h1 < 0.94) field = mix(field, mix(soil * 1.25, grass * 1.6, stripes(lr, 0.45)), openField);
    field *= mix(1.0, 0.82 + 0.36 * h2, openField);
    vec2 ed = min(cf, 1.0 - cf) * cs;
    float fw = max(fwidth(pq.x), fwidth(pq.y));
    float edge = min(ed.x, ed.y);
    float hw = 1.5;
    float lane = (1.0 - smoothstep(hw - fw, hw + fw, edge)) * min(1.0, 2.0 * hw / max(fw, 1e-3)) * openField;
    float verge = (1.0 - smoothstep(2.7 - fw, 2.7 + fw, edge)) * min(1.0, 5.4 / max(fw, 1e-3)) * openField;
    field = mix(field, grass * 1.25, verge * 0.8);
    field = mix(field, vec3(0.62, 0.40, 0.17) * (0.8 + 0.4 * n3.r), lane);
    vec3 c = grass;
    float flower = smoothstep(0.24, 0.1, noiseT(wp.xz * 0.71).b);
    vec3 wild = n2.a < 0.33 ? vec3(0.9, 0.55, 0.0) : n2.a < 0.66 ? vec3(0.75, 0.2, 0.55) : vec3(0.88, 0.85, 0.9);
    c = mix(c, wild, flower * mead * step(0.45, n2.r));
    c = mix(c, field, lav);
    c = mix(c, vec3(0.74, 0.44, 0.15) * (0.8 + 0.4 * n3.r) * (0.9 + 0.2 * n4.r), path);
    // fallen wisteria and jacaranda petals
    float petal = smoothstep(0.34, 0.16, noiseT(wp.xz * 1.9).b) * sat(n2.r * 1.8 - 0.35);
    c = mix(c, mix(vec3(0.55, 0.12, 0.72), vec3(0.95, 0.40, 0.72), n4.g), petal * path);
    // mountain rock, scree and snow
    float mtn = smoothstep(24.0, 62.0, wp.y);
    if (mtn > 0.0) {
      float g = tri3(wp, N, 0.012), g2 = tri3(wp, N, 0.055);
      vec3 rock = strata(vec3(0.15, 0.095, 0.17), wp.y * 0.22, wp.xz) * (0.6 + 0.8 * g);
      vec3 scrub = vec3(0.07, 0.07, 0.11) * (0.6 + g2);
      rock = mix(rock, scrub, smoothstep(150.0, 40.0, wp.y) * smoothstep(0.5, 0.75, N.y));
      float gul = noiseT(vec2((wp.x * 0.9 + wp.z * 0.4) * 0.0105, wp.y * 0.0016)).r;
      float snow = smoothstep(-14.0, 20.0, wp.y - 165.0 - (g - 0.5) * 120.0 - (gul - 0.5) * 160.0) * smoothstep(0.34, 0.62, N.y + (g2 - 0.5) * 0.5);
      rock = mix(rock, vec3(0.86, 0.84, 0.95), snow);
      c = mix(c, rock, mtn);
      bump = mix(bump, g * 5.0 + g2 * 1.4, mtn * (1.0 - snow * 0.7));
      s.rough = mix(0.9, 0.5, snow * mtn);
    }
    s.albedo = c;
  }

  N = bumpN(N, wp, bump);
  s.N = N;
  vec3 col = shadeSurface(s, wp, fc);
  col = applyHaze(col, wp);
  fragColor = vec4(col, dist);
}
`;

const TERRAIN_DEPTH_FRAG = /* glsl */`
precision highp float;
out vec4 fragColor;
void main(){ fragColor = vec4(1.0); }
`;

function makeTerrainMaterials() {
  const mat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: TERRAIN_VERT, fragmentShader: TERRAIN_FRAG, uniforms: U, side: THREE.DoubleSide });
  const depth = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: 'void main(){ gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position,1.0); }',
    fragmentShader: TERRAIN_DEPTH_FRAG, side: THREE.DoubleSide, colorWrite: false,
  });
  return { mat, depth };
}
