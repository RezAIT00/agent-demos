// Data-driven fixtures: neuron towers with their plaques, token monoliths, MLP floor
// lights, LayerNorm irises, engraved signs and the Crown's spires.
import * as THREE from 'three';
import { Builder } from './builder.js';
import { MAT, GBUF_OUT, SURFACE_LIB, INSTANCE_VERT, rawMaterial, surfaceUniforms } from '../render/surface.js';
import { PAGE_COLS, PAGE_ROWS, PAGES_PER_ROW, GLYPH_COLS, GLYPH_ROWS, TOKEN_ATLAS, PLATE_ATLAS } from './text.js';
import { SHAFT_R } from './constants.js';
import { FIRE } from '../render/lights.js';

// ================================================================ neuron towers
export const NEURON_H = 15.6;
export function neuronTower(lod) {
  const b = new Builder();
  const PLQ = 20;
  // the underside lamp: the same number, seen from below
  b.box(0, -1.2, 0, 1.5, 0.12, 1.5, MAT.steel, 'ny');
  b.box(0, -1.28, 0, 1.2, 0.04, 1.2, MAT.lamp);
  if (lod < 2) {
    b.box(0, -0.8, 0, 0.14, 0.76, 0.14, MAT.steel, 'ny py');
    for (const s of [-1, 1]) {
      b.box(0, -1.28, s * 0.66, 1.36, 0.1, 0.07, MAT.brushed);
      b.box(s * 0.66, -1.28, 0, 0.07, 0.1, 1.36, MAT.brushed);
    }
  }
  if (lod === 2) {
    b.box(0, 1.1, 0, 1.9, 2.2, 1.9, MAT.concrete, 'ny');
    b.box(0, 8.2, 0, 0.78, 11.6, 0.78, MAT.lantern, 'ny');
    b.box(0, 14.25, 0, 1.45, 0.3, 1.45, MAT.steel);
    return b.geometry();
  }
  const d = lod === 0;
  if (d) {
    b.chamferBox(0, 1.1, 0, 1.9, 2.2, 1.9, 0.07, MAT.concrete);
    b.box(0, 0.05, 0, 2.25, 0.1, 2.25, MAT.steel);
    b.box(0, 2.24, 0, 2.02, 0.08, 2.02, MAT.brushed);
  } else b.box(0, 1.1, 0, 1.9, 2.2, 1.9, MAT.concrete, 'ny');
  // bronze plaques on the outward and inward faces
  for (const s of [1, -1]) {
    b.box(0, 1.45, s * 0.962, 1.72, 0.78, 0.024, PLQ);
    if (d) {
      for (const y of [1.865, 1.035]) b.box(0, y, s * 0.975, 1.8, 0.045, 0.045, MAT.bronze);
      for (const x of [-0.885, 0.885]) b.box(x, 1.45, s * 0.975, 0.045, 0.86, 0.045, MAT.bronze);
      for (const x of [-0.885, 0.885]) for (const y of [1.035, 1.865]) b.box(x, y, s * 1.002, 0.025, 0.025, 0.014, MAT.brushed);
    }
  }
  // lantern: core, corner posts, louvres, hood
  b.box(0, 8.2, 0, 0.62, 11.4, 0.62, MAT.lantern, 'ny py');
  for (const x of [-0.56, 0.56]) for (const z of [-0.56, 0.56]) b.box(x, 8.2, z, d ? 0.085 : 0.11, 12, d ? 0.085 : 0.11, MAT.steel, 'ny py');
  const step = d ? 0.58 : 2.32;
  for (let y = 2.75; y < 13.9; y += step) {
    for (const s of [-1, 1]) {
      b.box(0, y, s * 0.5, 1.04, 0.045, 0.12, MAT.brushed);
      b.box(s * 0.5, y, 0, 0.12, 0.045, 1.04, MAT.brushed);
    }
  }
  if (d) {
    for (let y = 4.9; y < 14; y += 4.64) b.box(0, y, 0, 1.28, 0.09, 1.28, MAT.steel);
    b.box(0.64, 7.9, 0, 0.05, 11.2, 0.05, MAT.brushed);          // service ladder rail
    for (let y = 2.5; y < 13.6; y += 0.32) b.box(0.69, y, 0, 0.06, 0.025, 0.3, MAT.brushed);
  }
  b.cylinder(0, 14.2, 0, 1.0, 0.36, 0.55, d ? 4 : 4, MAT.steel);
  b.cylinder(0, 14.72, 0, 0.12, 0.05, 0.9, d ? 8 : 4, MAT.brushed);
  return b.geometry();
}

const NEURON_FRAG = /* glsl */`
${GBUF_OUT}
in vec3 vWorld, vN, vLp, vLn;
flat in int vMat;
flat in vec4 vParam;     // activation, global neuron id, glow, layer
flat in float vSeed;
uniform sampler2D tPages, tFont;
${SURFACE_LIB}
${FIRE}
void main() {
  vec3 N = normalize(vN);
  vec3 emissive = vec3(0.0);
  float glow = vParam.z * forestFire(int(vParam.w + 0.5), uTime);
  if (vMat == 17) {
    // smoked-glass lantern around the activation's own light
    float band = 0.78 + 0.22 * smoothstep(0.35, 0.5, abs(fract(vLp.y / 0.58) - 0.5));
    float core = 0.65 + 0.35 * pow(abs(dot(N, normalize(cameraPosition - vWorld))), 0.6);
    vec3 warm = mix(vec3(1.0, 0.56, 0.20), vec3(1.0, 0.86, 0.62), clamp(glow, 0.0, 1.0));
    emissive = warm * (glow * 13.0) * band * core * (0.85 + 0.15 * vnoise(vec2(vLp.y * 3.0, vSeed)));
    writeG(vec3(0.015, 0.012, 0.01), 0.1, N, 0.0, emissive, 1.0);
    return;
  }
  if (vMat == 19) {
    float r = max(abs(vLp.x), abs(vLp.z)) / 0.6;
    float panel = 1.0 - 0.45 * smoothstep(0.55, 1.0, r);
    emissive = mix(vec3(1.0, 0.56, 0.20), vec3(1.0, 0.86, 0.62), clamp(glow, 0.0, 1.0)) * (glow * 15.0) * panel;
    writeG(vec3(0.02, 0.016, 0.012), 0.25, N, 0.0, emissive, 1.0);
    return;
  }
  if (vMat == 20) {
    Surf s = surface(MAT_BRONZE, vWorld, N, vLp, vLn, vSeed);
    float front = vLn.z > 0.5 ? 1.0 : vLn.z < -0.5 ? -1.0 : 0.0;
    if (front != 0.0) {
      vec2 uv = vec2((vLp.x * front + 0.81) / 1.62, (1.805 - vLp.y) / 0.71);
      vec2 grid = vec2(float(PAGE_COLS), float(PAGE_ROWS));
      vec2 g = uv * grid;
      vec2 cell = floor(g);
      s.albedo *= 0.20; s.rough = min(0.8, s.rough + 0.2); s.metal *= 0.4;
      if (uv.x > 0.0 && uv.x < 1.0 && uv.y > 0.0 && uv.y < 1.0) {
        int id = int(vParam.y + 0.5);
        ivec2 page = ivec2(id % PAGES_PER_ROW, id / PAGES_PER_ROW);
        vec4 t = texelFetch(tPages, page * ivec2(PAGE_COLS, PAGE_ROWS) + ivec2(cell), 0);
        int gi = int(t.r * 255.0 + 0.5);
        vec2 f = fract(g);
        vec2 atlas = (vec2(float(gi % GLYPH_COLS), float(gi / GLYPH_COLS)) + clamp(f, 0.01, 0.99)) / vec2(float(GLYPH_COLS), float(GLYPH_ROWS));
        vec2 gx = dFdx(uv * grid) / vec2(float(GLYPH_COLS), float(GLYPH_ROWS));
        vec2 gy = dFdy(uv * grid) / vec2(float(GLYPH_COLS), float(GLYPH_ROWS));
        float d = textureGrad(tFont, atlas, gx, gy).r;
        float px = length(fwidth(g)) * 36.0 * (24.0 / 255.0) * 0.6;
        float cov = smoothstep(0.5 - px, 0.5 + px, d) * step(0.5, float(gi));
        float rule = cell.y == 1.0 ? (1.0 - smoothstep(0.03, 0.07, abs(f.y - 0.45))) : 0.0;
        cov = max(cov, rule * step(0.02, uv.x) * step(uv.x, 0.98));
        float mark = t.g;
        // letters inlaid in polished brass; the firing token is lit
        vec3 inlay = mix(vec3(0.78, 0.60, 0.30), vec3(1.0, 0.82, 0.50), mark);
        s.albedo = mix(s.albedo, inlay, cov);
        s.metal = mix(s.metal, 0.85, cov);
        s.rough = mix(s.rough, 0.28, cov);
        float header = cell.y == 0.0 ? 1.0 : 0.0;
        emissive = vec3(1.0, 0.76, 0.44) * cov * (0.17 + 0.12 * header + mark * 0.7);
        emissive += vec3(1.0, 0.62, 0.25) * mark * (1.0 - cov) * 0.018;
      }
    }
    writeG(s.albedo, s.rough, s.n, s.metal, emissive, s.ao);
    return;
  }
  Surf s = surface(vMat, vWorld, N, vLp, vLn, vSeed);
  // the lantern spills onto its own frame
  if (vLp.y > 2.2 && length(vLp.xz) < 1.2) emissive = s.albedo * vec3(1.0, 0.66, 0.32) * glow * 2.2;
  writeG(s.albedo, s.rough, s.n, s.metal, emissive, s.ao);
}
`;

export function neuronMaterial(tex, shared, pages, font) {
  return rawMaterial(`uniform vec3 cameraPosition;\n${INSTANCE_VERT}`, `uniform vec3 cameraPosition;\n${NEURON_FRAG}`,
    { ...surfaceUniforms(tex, shared), tPages: { value: pages }, tFont: { value: font }, uForestFire: shared.uForestFire },
    { defines: { PAGE_COLS, PAGE_ROWS, PAGES_PER_ROW, GLYPH_COLS, GLYPH_ROWS, MAT_BRONZE: MAT.bronze } });
}

// ================================================================ monoliths
export const MONO_W = 11.5, MONO_D = 5.6, MONO_REF = 10;

function noise3(x, y, z) {
  const h = (i, j, k) => {
    let n = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(k, 2147483647);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  };
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const f = (t) => t * t * (3 - 2 * t);
  const u = f(x - xi), v = f(y - yi), w = f(z - zi);
  const L = (a, b, t) => a + (b - a) * t;
  return L(L(L(h(xi, yi, zi), h(xi + 1, yi, zi), u), L(h(xi, yi + 1, zi), h(xi + 1, yi + 1, zi), u), v),
    L(L(h(xi, yi, zi + 1), h(xi + 1, yi, zi + 1), u), L(h(xi, yi + 1, zi + 1), h(xi + 1, yi + 1, zi + 1), u), v), w);
}

// a quarried, weathered block: rounded and chipped arrises, slightly uneven faces
export function monolithGeometry(lod, variant = 0) {
  if (lod === 2) {
    const b = new Builder();
    b.box(0, MONO_REF / 2, 0, MONO_W, MONO_REF, MONO_D, MAT.stone, 'ny');
    return b.geometry();
  }
  if (lod === 1) {
    const b = new Builder();
    b.chamferBox(0, MONO_REF / 2, 0, MONO_W, MONO_REF, MONO_D, 0.28, MAT.stone);
    b.box(0, 0.35, 0, MONO_W + 1.1, 0.7, MONO_D + 1.1, MAT.concrete, 'ny');
    return b.geometry();
  }
  const b = new Builder();
  const nx = 64, ny = 56, nz = 32;
  const hx = MONO_W / 2, hy = MONO_REF / 2, hz = MONO_D / 2, r = 0.16;
  const shape = (x, y, z) => {
    // round the arrises, then chip them and roughen the faces
    const cx = Math.max(-hx + r, Math.min(hx - r, x)), cy = Math.max(-hy + r, Math.min(hy - r, y)), cz = Math.max(-hz + r, Math.min(hz - r, z));
    let dx = x - cx, dy = y - cy, dz = z - cz;
    const l = Math.hypot(dx, dy, dz) || 1;
    dx /= l; dy /= l; dz /= l;
    const s = variant * 31.7;
    const edge = (Math.abs(dx) < 0.98 && Math.abs(dy) < 0.98 && Math.abs(dz) < 0.98) ? 1 : 0;
    const chip = Math.max(0, noise3(x * 1.35 + s, y * 1.35, z * 1.35) - 0.52) * 0.85 + Math.max(0, noise3(x * 4.1, y * 4.1 + s, z * 4.1) - 0.5) * 0.22;
    const rough = (noise3(x * 0.55 + s, y * 0.55, z * 0.55) - 0.5) * 0.09 + (noise3(x * 2.4, y * 2.4, z * 2.4 + s) - 0.5) * 0.028;
    const k = r + rough - edge * chip;
    return [cx + dx * k, cy + dy * k + hy, cz + dz * k];
  };
  const coords = (n, h) => {
    // denser near the edges, where the chips are
    const out = [];
    for (let i = 0; i <= n; i++) { const t = i / n * 2 - 1; out.push(h * Math.sign(t) * (1 - Math.pow(1 - Math.abs(t), 1.7))); }
    return out;
  };
  const X = coords(nx, hx), Y = coords(ny, hy), Z = coords(nz, hz);
  const face = (A, B, make, flip) => {
    const P = [], N = [];
    for (let j = 0; j < B.length; j++) for (let i = 0; i < A.length; i++) P.push(make(A[i], B[j]));
    for (let i = 0; i < P.length; i++) N.push([0, 0, 0]);
    const W = A.length;
    const tris = [];
    for (let j = 0; j + 1 < B.length; j++) for (let i = 0; i + 1 < A.length; i++) {
      const a = j * W + i, c = a + 1, d = a + W, e = d + 1;
      if (flip) tris.push([a, e, c], [a, d, e]); else tris.push([a, c, e], [a, e, d]);
    }
    for (const t of tris) {
      const [p, q, s] = t.map((k) => P[k]);
      const u = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], v = [s[0] - p[0], s[1] - p[1], s[2] - p[2]];
      const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      for (const k of t) { N[k][0] += n[0]; N[k][1] += n[1]; N[k][2] += n[2]; }
    }
    for (const n of N) { const l = Math.hypot(...n) || 1; n[0] /= l; n[1] /= l; n[2] /= l; }
    for (const [a, c, d] of tris) b.tri(P[a], P[c], P[d], N[a], N[c], N[d], MAT.stone);
  };
  face(X, Y, (x, y) => shape(x, y, hz), false);
  face(X, Y, (x, y) => shape(x, y, -hz), true);
  face(Z, Y, (z, y) => shape(hx, y, z), true);
  face(Z, Y, (z, y) => shape(-hx, y, z), false);
  face(X, Z, (x, z) => shape(x, hy, z), true);
  b.chamferBox(0, 0.32, 0, MONO_W + 1.2, 0.64, MONO_D + 1.2, 0.12, MAT.concrete);
  return b.geometry();
}

const MONO_VERT = /* glsl */`
in vec3 position;
in vec3 normal;
in float aMat;
in mat4 instanceMatrix;
in vec4 iParam;     // token id, height, text width, glow
uniform mat4 modelMatrix, viewMatrix, projectionMatrix;
out vec3 vWorld, vN, vLp, vLn;
flat out int vMat;
flat out vec4 vParam;
flat out float vSeed;
void main() {
  vec3 p = position;
  if (aMat == float(MAT_STONE) && p.y > MONO_REF * 0.5) p.y += iParam.y - MONO_REF;
  else if (aMat == float(MAT_STONE)) p.y *= min(1.0, iParam.y / MONO_REF * 2.0);
  mat4 M = modelMatrix * instanceMatrix;
  vec4 wp = M * vec4(p, 1.0);
  vWorld = wp.xyz;
  vN = mat3(M) * normal;
  vLp = p; vLn = normal;
  vMat = int(aMat + 0.5);
  vParam = iParam;
  vSeed = float(int(iParam.x) % 977) + 1.0;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const MONO_FRAG = /* glsl */`
${GBUF_OUT}
in vec3 vWorld, vN, vLp, vLn;
flat in int vMat;
flat in vec4 vParam;
flat in float vSeed;
uniform sampler2D tTokens;
uniform float uHook;
uniform vec4 uLex;         // wave centre x, z, start time, gain
${SURFACE_LIB}
float ink(vec2 uv, int id, vec2 gx, vec2 gy) {
  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) return 0.0;
  vec2 grid = vec2(float(ATLAS_COLS), float(ATLAS_ROWS));
  vec2 base = vec2(float(id % ATLAS_COLS), float(id / ATLAS_COLS));
  return textureGrad(tTokens, (base + uv) / grid, gx / grid, gy / grid).r;
}
void main() {
  vec3 N = normalize(vN);
  Surf s = surface(vMat, vWorld, N, vLp, vLn, vSeed);
  vec3 emissive = vec3(0.0);
  int id = int(vParam.x + 0.5);
  float H = vParam.y;
  if (vMat == MAT_STONE) {
    float th = min(2.7, H * 0.66);                          // letter-box height
    float tw = th * 4.0;
    if (tw > MONO_W - 0.6) { tw = MONO_W - 0.6; th = tw / 4.0; }
    vec2 uv = vec2(-1.0), su = vec2(0.0), sv = vec2(0.0);
    if (abs(vLn.z) > 0.75) {
      uv = vec2((vLp.x * sign(vLn.z)) / tw + 0.5, (H - 0.45 - vLp.y) / th);
      su = vec2(0.045 / tw, 0.0); sv = vec2(0.0, 0.045 / th);
    } else if (vLn.y > 0.75) {
      float t2 = min(MONO_D - 1.2, 2.6), w2 = t2 * 4.0;
      uv = vec2(vLp.x / min(w2, MONO_W - 0.8) + 0.5, vLp.z / t2 + 0.5);
      su = vec2(0.045 / w2, 0.0); sv = vec2(0.0, 0.045 / t2);
    }
    if (uv.x >= 0.0 && uv.x <= 1.0 && uv.y >= 0.0 && uv.y <= 1.0) {
      vec2 gx = dFdx(uv), gy = dFdy(uv);
      float c = ink(uv, id, gx, gy);
      float cx = ink(uv + su, id, gx, gy) - ink(uv - su, id, gx, gy);
      float cy = ink(uv + sv, id, gx, gy) - ink(uv - sv, id, gx, gy);
      // V-cut letters: tilt the normal into the cut, darken the floor of the cut
      mat3 fr = cotangent(N, vWorld, uv);
      s.n = normalize(s.n + fr * vec3(cx, cy, 0.0) * 0.85);
      s.albedo *= mix(1.0, 0.42, c);
      s.rough = mix(s.rough, 0.9, c);
      s.ao *= 1.0 - 0.35 * c;
      // the sentence's own tokens carry a seam of light in their letters
      emissive += vec3(1.0, 0.68, 0.30) * c * c * vParam.w;
    }
    if (vParam.w > 1.5) {
      // " ever" at the start of the film: the stone opens into a 16 x 16 grid of light
      if (vLn.y > 0.75) {
        vec2 g = vec2(vLp.x / 0.5, vLp.z / 0.3);
        vec2 cell = abs(fract(g) - 0.5);
        float inside = step(abs(g.x), 8.0) * step(abs(g.y), 8.0);
        emissive += vec3(1.0, 0.80, 0.50) * inside * (1.0 - smoothstep(0.10, 0.24, length(cell))) * 11.0 * uHook;
        float seam = 1.0 - smoothstep(0.0, 0.07, min(cell.x, cell.y));
        emissive += vec3(1.0, 0.55, 0.18) * inside * seam * 0.9 * uHook;
      } else {
        float crack = abs(vLp.x * (abs(vLn.z) > 0.75 ? 1.0 : 0.0) + vLp.z * (abs(vLn.x) > 0.75 ? 1.0 : 0.0)
                          + (vnoise(vec2(vLp.y * 1.7, 3.0)) - 0.5) * 0.7 + (vnoise(vec2(vLp.y * 7.0, 9.0)) - 0.5) * 0.18);
        float open = smoothstep(H - 7.0, H, vLp.y);
        emissive += vec3(1.0, 0.66, 0.28) * (1.0 - smoothstep(0.01, 0.07, crack)) * open * 9.0 * uHook;
      }
    }
  }
  // The output head is the embedding table read backwards, so the model's last question is
  // put to every stone: each carries a lamp as bright as the probability it gave that word.
  // The answer sweeps out across the Lexicon from the foot of the last tower.
  if (vMat == MAT_STONE && vParam.z > 0.003) {
    float since = uTime - uLex.z - length(vWorld.xz - uLex.xy) / 1500.0;
    if (since > 0.0) {
      float on = smoothstep(0.0, 0.25, since) * (1.0 + 1.6 * exp(-since * 2.5)) * uLex.w;
      float lamp = 0.0;
      if (vLn.y > 0.75) {
        vec2 e = vec2(MONO_W, MONO_D) * 0.5 - abs(vLp.xz);
        float d = min(e.x, e.y);
        lamp = smoothstep(0.18, 0.26, d) * (1.0 - smoothstep(0.55, 0.66, d)) + 0.12 * step(0.66, d);
      } else if (vLp.y > H - 0.34) lamp = 0.35;
      emissive += vec3(1.0, 0.72, 0.36) * lamp * vParam.z * on * 30.0;
    }
  }
  writeG(s.albedo, s.rough, s.n, s.metal, emissive, s.ao);
}
`;

export function monolithMaterial(tex, shared, tokens, hook, lex) {
  return rawMaterial(MONO_VERT, MONO_FRAG,
    { ...surfaceUniforms(tex, shared), tTokens: { value: tokens }, uHook: hook, uLex: lex },
    { defines: { MAT_STONE: MAT.stone, MONO_REF: MONO_REF.toFixed(1), MONO_W: MONO_W.toFixed(2), MONO_D: MONO_D.toFixed(2),
      ATLAS_COLS: TOKEN_ATLAS.cols, ATLAS_ROWS: TOKEN_ATLAS.rows } });
}

// ================================================================ MLP floor lights
export function floorPlate() {
  const b = new Builder();
  const h = 11.3;
  b.quad([-h, 0.06, h], [h, 0.06, h], [h, 0.06, -h], [-h, 0.06, -h], 21, [0, 1, 0]);
  b.quad([-h, -0.96, -h], [h, -0.96, -h], [h, -0.96, h], [-h, -0.96, h], 21, [0, -1, 0]);
  return b.geometry();
}

const FLOOR_FRAG = /* glsl */`
${GBUF_OUT}
in vec3 vWorld, vN, vLp, vLn;
flat in int vMat;
flat in vec4 vParam;     // row in the activation texture, layer, 0, 0
flat in float vSeed;
uniform sampler2D tAct;
uniform float uActScale;
${SURFACE_LIB}
void main() {
  vec3 N = normalize(vN);
  float pitch = 0.70;
  vec2 g = vLp.xz / pitch + 16.0;
  if (g.x < -0.12 || g.x > 32.12 || g.y < -0.12 || g.y > 32.12) discard;
  vec2 cell = clamp(floor(g), 0.0, 31.0);
  vec2 f = g - cell - 0.5;
  float px = length(fwidth(g));
  float a = texelFetch(tAct, ivec2(int(cell.y) * 32 + int(cell.x), int(vParam.x + 0.5)), 0).r;
  float glow = min(1.25, max(a, 0.0) / uActScale);
  float r = length(f);
  float disc = 1.0 - smoothstep(0.27 - px * 0.5, 0.27 + px * 0.5, r);
  float lens = 1.0 - smoothstep(0.31, 0.31 + px, r);
  // at a distance the grid averages to its mean brightness instead of aliasing
  float far = smoothstep(0.35, 0.9, px);
  vec3 warm = mix(vec3(1.0, 0.58, 0.22), vec3(1.0, 0.87, 0.62), clamp(glow, 0.0, 1.0));
  vec3 emissive = warm * glow * 9.0 * mix(disc, 0.23, far) + vec3(1.0, 0.6, 0.3) * 0.004 * lens;
  float frame = 1.0 - smoothstep(0.44, 0.47, max(abs(f.x), abs(f.y)));
  vec3 albedo = mix(vec3(0.10, 0.085, 0.07), vec3(0.012, 0.011, 0.010), frame);
  float rough = mix(0.3, 0.07, frame);
  albedo = mix(albedo, vec3(0.2, 0.15, 0.09), (lens - disc) * (1.0 - far));
  writeG(albedo, rough, N, mix(1.0 - frame, 0.5, far), emissive, 1.0);
}
`;

export function floorMaterial(tex, shared, act, scale) {
  return rawMaterial(INSTANCE_VERT, FLOOR_FRAG, { ...surfaceUniforms(tex, shared), tAct: { value: act }, uActScale: { value: scale } },
    { side: THREE.FrontSide });
}

// ================================================================ LayerNorm iris
export const IRIS_BLADES = 18;
export function irisGeometry() {
  // position = (u across blade, level, t from aperture to rim)
  const b = new Builder();
  const nu = 6, nt = 5;
  for (const [y, ny] of [[0.09, 1], [-0.09, -1]]) {
    for (let i = 0; i < nu; i++) for (let j = 0; j < nt; j++) {
      const u0 = i / nu, u1 = (i + 1) / nu, t0 = j / nt, t1 = (j + 1) / nt;
      const q = [[u0, y, t0], [u1, y, t0], [u1, y, t1], [u0, y, t1]];
      if (ny < 0) q.reverse();
      b.quad(q[0], q[1], q[2], q[3], MAT.brushed, [0, ny, 0]);
    }
  }
  // inner lip of the blade
  for (let i = 0; i < nu; i++) b.quad([i / nu, -0.09, 0], [(i + 1) / nu, -0.09, 0], [(i + 1) / nu, 0.09, 0], [i / nu, 0.09, 0], 22, [0, 0, -1]);
  return b.geometry();
}

const IRIS_VERT = /* glsl */`
in vec3 position;
in vec3 normal;
in float aMat;
in mat4 instanceMatrix;
in vec4 iParam;     // aperture radius, swirl, blade index, scale
uniform mat4 modelMatrix, viewMatrix, projectionMatrix;
out vec3 vWorld, vN, vLp, vLn;
flat out int vMat;
flat out vec4 vParam;
flat out float vSeed;
void main() {
  float u = position.x, t = position.z;
  float step_ = 6.2831853 / float(BLADES);
  float rim = float(RIM);
  float r = mix(iParam.x, rim, t);
  // leaf-shaped blade: leans around the circle toward the aperture, overlapping its neighbour
  float ang = iParam.z * step_ + (u - 0.5) * step_ * 1.55 + (1.0 - t) * (1.0 - t) * iParam.y;
  r += (1.0 - t) * pow(abs(u - 0.5) * 2.0, 2.0) * 0.18;
  vec3 p = vec3(cos(ang) * r, position.y + (u - 0.5) * 0.16, sin(ang) * r);
  vec3 n = normal;
  if (abs(normal.z) > 0.5) n = vec3(-cos(ang), 0.0, -sin(ang));
  mat4 M = modelMatrix * instanceMatrix;
  vec4 wp = M * vec4(p, 1.0);
  vWorld = wp.xyz;
  vN = mat3(M) * n;
  vLp = vec3(r, p.y, ang * r); vLn = vec3(0.0, 1.0, 0.0);
  vMat = int(aMat + 0.5);
  vParam = iParam;
  vSeed = iParam.z + 1.0;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const IRIS_FRAG = /* glsl */`
${GBUF_OUT}
in vec3 vWorld, vN, vLp, vLn;
flat in int vMat;
flat in vec4 vParam;
flat in float vSeed;
${SURFACE_LIB}
void main() {
  vec3 N = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0);
  Surf s = surface(MAT_BRUSHED, vWorld, N, vLp, vLn, vSeed);
  vec3 emissive = vec3(0.0);
  // the edge of the aperture catches the stream's light
  float edge = 1.0 - smoothstep(0.0, 0.22, vLp.x - vParam.x);
  if (vMat == 22) emissive = vec3(1.0, 0.72, 0.40) * 1.6 * vParam.w;
  emissive += vec3(1.0, 0.72, 0.40) * edge * 0.35 * vParam.w;
  s.albedo *= 0.55;
  writeG(s.albedo, s.rough * 0.8, s.n, s.metal, emissive, s.ao);
}
`;

export function irisMaterial(tex, shared) {
  return rawMaterial(IRIS_VERT, IRIS_FRAG, surfaceUniforms(tex, shared),
    { side: THREE.DoubleSide, defines: { BLADES: IRIS_BLADES, RIM: (SHAFT_R + 1.0).toFixed(2), MAT_BRUSHED: MAT.brushed } });
}

// ================================================================ signs (plaques, stencils)
// A unit plate in x/y facing +z; the instance matrix gives its size and place.
export function signGeometry() {
  const b = new Builder();
  b.box(0, 0, -0.5, 1, 1, 1, 23, 'nz');
  return b.geometry();
}

const SIGN_FRAG = /* glsl */`
${GBUF_OUT}
in vec3 vWorld, vN, vLp, vLn;
flat in int vMat;
flat in vec4 vParam;     // kind (0 head plaque, 1 stencil, 2 token plaque), cell, seed, glow
flat in float vSeed;
uniform sampler2D tPlates, tTokens;
${SURFACE_LIB}
void main() {
  vec3 N = normalize(vN);
  int kind = int(vParam.x + 0.5), cellId = int(vParam.y + 0.5);
  bool front = vLn.z > 0.5;
  vec2 uv = vec2(vLp.x + 0.5, 0.5 - vLp.y);
  // surface textures are laid out in world metres (the plate itself is scaled)
  Surf s = surface(kind == 1 ? MAT_STENCIL : MAT_BRONZE, vWorld, N, vWorld, N, vSeed);
  vec3 emissive = vec3(0.0);
  float c = 0.0, cx = 0.0, cy = 0.0;
  if (front) {
    vec2 grid, base;
    if (kind == 2) {
      grid = vec2(float(ATLAS_COLS), float(ATLAS_ROWS));
      base = vec2(float(cellId % ATLAS_COLS), float(cellId / ATLAS_COLS));
    } else {
      grid = vec2(float(PLATE_COLS), float(PLATE_ROWS));
      base = vec2(float(cellId % PLATE_COLS), float(cellId / PLATE_COLS));
    }
    vec2 gx = dFdx(uv) / grid, gy = dFdy(uv) / grid;
    vec2 e = vec2(0.004, 0.02);
    if (kind == 2) {
      c = textureGrad(tTokens, (base + uv) / grid, gx, gy).r;
      cx = textureGrad(tTokens, (base + uv + vec2(e.x, 0.0)) / grid, gx, gy).r - textureGrad(tTokens, (base + uv - vec2(e.x, 0.0)) / grid, gx, gy).r;
      cy = textureGrad(tTokens, (base + uv + vec2(0.0, e.y)) / grid, gx, gy).r - textureGrad(tTokens, (base + uv - vec2(0.0, e.y)) / grid, gx, gy).r;
    } else {
      c = textureGrad(tPlates, (base + uv) / grid, gx, gy).r;
      cx = textureGrad(tPlates, (base + uv + vec2(e.x * 0.4, 0.0)) / grid, gx, gy).r - textureGrad(tPlates, (base + uv - vec2(e.x * 0.4, 0.0)) / grid, gx, gy).r;
      cy = textureGrad(tPlates, (base + uv + vec2(0.0, e.y * 0.6)) / grid, gx, gy).r - textureGrad(tPlates, (base + uv - vec2(0.0, e.y * 0.6)) / grid, gx, gy).r;
    }
  }
  if (kind == 1) {
    if (!front || c * (0.75 + 0.5 * vnoise(vWorld.xy * 5.0 + vWorld.z)) < 0.45) discard;
    writeG(s.albedo, s.rough, s.n, 0.0, s.albedo * 0.012, s.ao);
    return;
  }
  if (front) {
    mat3 fr = cotangent(N, vWorld, uv);
    s.n = normalize(s.n + fr * vec3(cx, cy, 0.0) * -0.7);
    s.albedo = mix(s.albedo * 0.55, vec3(0.84, 0.62, 0.30), c);
    s.metal = mix(s.metal, 0.9, c);
    s.rough = mix(min(0.8, s.rough + 0.1), 0.24, c);
    emissive = vec3(1.0, 0.74, 0.42) * c * vParam.w;
  }
  writeG(s.albedo, s.rough, s.n, s.metal, emissive, s.ao);
}
`;

export function signMaterial(tex, shared, plates, tokens) {
  return rawMaterial(INSTANCE_VERT, SIGN_FRAG, { ...surfaceUniforms(tex, shared), tPlates: { value: plates }, tTokens: { value: tokens } },
    { defines: { ATLAS_COLS: TOKEN_ATLAS.cols, ATLAS_ROWS: TOKEN_ATLAS.rows, PLATE_COLS: PLATE_ATLAS.cols, PLATE_ROWS: PLATE_ATLAS.rows,
      MAT_BRONZE: MAT.bronze, MAT_STENCIL: MAT.stencil } });
}

// ================================================================ Crown spires
export function spireGeometry(lod) {
  const b = new Builder();
  const RIB = MAT.brushed, CORE = 24, TIP = 25;
  // y in [0,1] is stretched to the spire's height; tip vertices (|y| <= 3 around 0) ride on top
  b.box(0, 0.5, 0, 0.5, 1, 0.5, CORE, 'ny py');
  if (lod === 0) {
    for (const x of [-0.78, 0.78]) for (const z of [-0.78, 0.78]) b.box(x, 0.5, z, 0.13, 1, 0.13, RIB, 'ny py');
  }
  const t = 1.35;
  b.cylinder(0, -0.2, 0, 0.55, 0.9, 0.9, lod === 0 ? 8 : 4, TIP);
  b.cylinder(0, 0.7, 0, 0.9, 0.0, t, lod === 0 ? 8 : 4, TIP);
  return b.geometry();
}

const SPIRE_VERT = /* glsl */`
in vec3 position;
in vec3 normal;
in float aMat;
in mat4 instanceMatrix;
in vec4 iParam;     // height, probability, glow, width
uniform mat4 modelMatrix, viewMatrix, projectionMatrix;
uniform vec3 cameraPosition;
out vec3 vWorld, vN, vLp, vLn;
flat out int vMat;
flat out vec4 vParam;
flat out float vSeed;
flat out float vFar;
void main() {
  vec3 p = position;
  int m = int(aMat + 0.5);
  // seen from kilometres off, every spire's light swells by the same factor
  vec3 base = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
  float dist = distance(base.xz, cameraPosition.xz);
  float far = clamp(dist / 700.0, 1.0, 3.2);
  vFar = far;
  p.xz *= iParam.w * (m == 24 || m == 25 ? far : 1.0);
  if (m == 25) p.y = iParam.x + position.y * iParam.w;
  else p.y = position.y * iParam.x;
  mat4 M = modelMatrix * instanceMatrix;
  vec4 wp = M * vec4(p, 1.0);
  vWorld = wp.xyz;
  vN = mat3(M) * normal;
  vLp = p; vLn = normal;
  vMat = m;
  vParam = iParam;
  vSeed = float(gl_InstanceID % 977) + 1.0;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const SPIRE_FRAG = /* glsl */`
${GBUF_OUT}
in vec3 vWorld, vN, vLp, vLn;
flat in int vMat;
flat in vec4 vParam;
flat in float vSeed;
flat in float vFar;
uniform float uCrown;
${SURFACE_LIB}
void main() {
  vec3 N = normalize(vN);
  float g = vParam.z * uCrown * (1.0 + 0.8 * (vFar - 1.0));
  if (vMat == 24) {
    // filament with a collar every 10 m
    float collar = smoothstep(0.42, 0.46, abs(fract(vLp.y / 10.0) - 0.5));
    vec3 warm = mix(vec3(1.0, 0.52, 0.18), vec3(1.0, 0.90, 0.70), clamp(g / 22.0, 0.0, 1.0));
    writeG(vec3(0.02), 0.2, N, 0.0, warm * g * (1.0 - 0.9 * collar), 1.0);
    return;
  }
  if (vMat == 25) {
    vec3 warm = mix(vec3(1.0, 0.58, 0.22), vec3(1.0, 0.93, 0.76), clamp(g / 22.0, 0.0, 1.0));
    writeG(vec3(0.05), 0.3, N, 0.4, warm * (g * 1.5 + 0.03), 1.0);
    return;
  }
  Surf s = surface(vMat, vWorld, N, vLp, vLn, vSeed);
  writeG(s.albedo, s.rough, s.n, s.metal, s.albedo * vec3(1.0, 0.7, 0.4) * g * 0.06, s.ao);
}
`;

export function spireMaterial(tex, shared, crown) {
  return rawMaterial(SPIRE_VERT, SPIRE_FRAG, { ...surfaceUniforms(tex, shared), uCrown: crown });
}
