// G-buffer materials. Every opaque surface in the city is shaded by the same physically
// based surface library: albedo/roughness/metalness/normal/occlusion written to three
// targets; lighting happens later, once per pixel.
import * as THREE from 'three';
import { PRECISION, HASH } from './glsl.js';
import { TILE } from './textures.js';

export const MAT = {
  concrete: 0, slab: 1, steel: 2, brushed: 3, bronze: 4, basalt: 5, stone: 6, paint: 7, copper: 8, brass: 9,
  corten: 10, grating: 11, water: 12, rubber: 13, darkglass: 14, emissive: 15, stencil: 16, lantern: 17, warmconcrete: 18, lamp: 19,
};

export const GBUF_OUT = /* glsl */`
layout(location = 0) out vec4 gAlbedo;
layout(location = 1) out vec4 gNormal;
layout(location = 2) out vec4 gEmissive;
void writeG(vec3 albedo, float rough, vec3 n, float metal, vec3 emissive, float ao) {
  gAlbedo = vec4(sqrt(clamp(albedo, 0.0, 1.0)), clamp(rough, 0.03, 1.0));
  gNormal = vec4(n, metal);
  gEmissive = vec4(emissive, ao);
}
`;

export const SURFACE_LIB = /* glsl */`
uniform sampler2D tConcrete, tConcreteN, tStone, tStoneN, tMetal, tMetalN, tBronze, tBronzeN, tPaving, tPavingN;
uniform float uTime;
struct Surf { vec3 albedo; float rough; float metal; vec3 n; float ao; vec3 emissive; };

// tangent frame from screen derivatives (no stored tangents needed)
mat3 cotangent(vec3 N, vec3 p, vec2 uv) {
  vec3 dp1 = dFdx(p), dp2 = dFdy(p);
  vec2 duv1 = dFdx(uv), duv2 = dFdy(uv);
  vec3 dp2perp = cross(dp2, N), dp1perp = cross(N, dp1);
  vec3 T = dp2perp * duv1.x + dp1perp * duv2.x;
  vec3 B = dp2perp * duv1.y + dp1perp * duv2.y;
  float m = max(dot(T, T), dot(B, B));
  float inv = m > 0.0 ? inversesqrt(m) : 0.0;
  return mat3(T * inv, B * inv, N);
}

vec3 unpackN(vec4 t, float k) {
  vec2 xy = (t.xy * 2.0 - 1.0) * k;
  return vec3(xy, sqrt(max(0.0, 1.0 - dot(xy, xy))));
}

// planar coordinates (metres) chosen by the dominant axis of the object-space normal
vec2 planarUV(vec3 Lp, vec3 Ln) {
  vec3 a = abs(Ln);
  if (a.y >= a.x && a.y >= a.z) return Lp.xz;
  return a.x >= a.z ? vec2(Lp.z, Lp.y) : vec2(Lp.x, Lp.y);
}

float macroNoise(vec3 P) {
  return vnoise3(P * 0.061) * 0.6 + vnoise3(P * 0.017) * 0.4;
}

Surf surface(int mat, vec3 P, vec3 N, vec3 Lp, vec3 Ln, float seed) {
  Surf s;
  s.metal = 0.0; s.ao = 1.0; s.emissive = vec3(0.0);
  vec2 puv = planarUV(Lp, Ln);
  vec2 off = vec2(hash11(seed * 7.13 + 0.17), hash11(seed * 3.71 + 0.53)) * 37.0;
  vec2 uvm = puv + off;
  vec2 gx = dFdx(puv), gy = dFdy(puv);
  float footprint = length(vec2(length(gx), length(gy)));
  mat3 frame = cotangent(N, P, puv);
  float macro = macroNoise(P);
  vec4 a, b;

  if (mat == 0 || mat == 1 || mat == 18) {
    float tile = TILE_CONCRETE;
    vec2 uv = uvm / tile;
    if (mat == 1) uv = uvm.yx / (tile * 1.9);
    a = textureGrad(tConcrete, uv, gx / tile, gy / tile);
    b = textureGrad(tConcreteN, uv, gx / tile, gy / tile);
    s.albedo = a.rgb * a.rgb * (0.7 + 0.62 * macro);
    s.rough = a.a;
    s.n = frame * unpackN(b, mat == 1 ? 0.55 : 1.0);
    s.ao = b.z;
    if (mat == 18) s.albedo *= vec3(1.18, 1.02, 0.84);
    // rain streaks below every ledge
    if (abs(Ln.y) < 0.5) {
      float drip = vnoise(vec2(puv.x * 2.3 + seed, puv.y * 0.07)) * vnoise(vec2(puv.x * 9.0, puv.y * 0.21));
      s.albedo *= 1.0 - 0.42 * smoothstep(0.28, 0.62, drip);
      s.rough -= 0.12 * smoothstep(0.28, 0.62, drip);
    }
    if (mat == 1 && abs(Ln.y) > 0.5) {
      // expansion joints, with a shallow drainage groove beside them
      vec2 g = abs(fract(puv / 6.0 + 0.5) - 0.5) * 6.0;
      float j = 1.0 - smoothstep(0.018, 0.018 + footprint, min(g.x, g.y));
      s.albedo = mix(s.albedo, vec3(0.012), j);
      s.ao *= 1.0 - 0.5 * j;
      s.rough = mix(s.rough, 0.55, smoothstep(0.55, 0.75, vnoise(puv * 0.31 + seed)));
    }
  } else if (mat == 2 || mat == 3 || mat == 7 || mat == 8 || mat == 9 || mat == 10 || mat == 13) {
    float tile = TILE_METAL;
    // wander through the tile so its smudges never line up in rows along a long girder
    vec2 uv = uvm / tile + vec2(vnoise(puv * 0.23 + seed), vnoise(puv.yx * 0.19 + 5.0)) * 0.55;
    a = textureGrad(tMetal, uv, gx / tile, gy / tile);
    b = textureGrad(tMetalN, uv, gx / tile, gy / tile);
    vec3 tint = a.rgb * a.rgb * 4.0;       // 1.0 is neutral
    s.n = frame * unpackN(b, 1.0);
    s.ao = b.z;
    s.rough = a.a;
    s.metal = 1.0;
    if (mat == 2) { s.albedo = vec3(0.055, 0.050, 0.046) * tint; s.rough = a.a * 0.95; }
    else if (mat == 3) { s.albedo = vec3(0.40, 0.375, 0.345) * tint; s.rough = a.a * 0.62 + (b.a - 0.5) * 0.12; }
    else if (mat == 8) { s.albedo = vec3(0.52, 0.255, 0.15) * tint; s.rough = a.a * 0.8; }
    else if (mat == 9) { s.albedo = vec3(0.60, 0.43, 0.185) * tint; s.rough = a.a * 0.72; }
    else if (mat == 10) {
      float r = vnoise(puv * 3.1 + seed) * 0.6 + vnoise(puv * 17.0) * 0.4;
      s.albedo = mix(vec3(0.115, 0.045, 0.018), vec3(0.24, 0.10, 0.035), r) * (0.8 + 0.4 * macro);
      s.rough = 0.72 + 0.2 * r; s.metal = 0.25;
    } else if (mat == 7) {
      float chip = smoothstep(0.74, 0.8, vnoise(puv * 2.2 + seed) * 0.55 + vnoise(puv * 11.0) * 0.45);
      s.albedo = mix(vec3(0.040, 0.046, 0.042) * (0.8 + 0.4 * macro), vec3(0.16, 0.12, 0.09), chip);
      s.rough = mix(0.42, 0.55, a.a); s.metal = chip;
    } else if (mat == 13) { s.albedo = vec3(0.012); s.rough = 0.55; s.metal = 0.0; }
    s.albedo *= 0.82 + 0.36 * macro;
  } else if (mat == 4) {
    float tile = TILE_BRONZE;
    vec2 uv = uvm / tile;
    a = textureGrad(tBronze, uv, gx / tile, gy / tile);
    b = textureGrad(tBronzeN, uv, gx / tile, gy / tile);
    s.albedo = a.rgb * a.rgb;
    s.rough = a.a; s.metal = b.a * 0.92 + 0.04;
    s.n = frame * unpackN(b, 0.8); s.ao = b.z;
  } else if (mat == 5) {
    float tile = TILE_PAVING;
    vec2 uv = uvm / tile;
    a = textureGrad(tPaving, uv, gx / tile, gy / tile);
    b = textureGrad(tPavingN, uv, gx / tile, gy / tile);
    s.albedo = a.rgb * a.rgb * (0.75 + 0.5 * macro);
    s.rough = a.a;
    s.n = frame * unpackN(b, 0.7); s.ao = b.z;
    // rain from the night before still stands in the shallow hollows
    float pool = vnoise(P.xz * 0.0063 + 11.0) * 0.6 + vnoise(P.xz * 0.029) * 0.28 + vnoise(P.xz * 0.21) * 0.12;
    float wet = smoothstep(0.50, 0.60, pool) * step(0.5, Ln.y);
    s.albedo *= mix(1.0, 0.42, wet);
    s.rough = mix(s.rough, 0.06, wet);
    s.n = normalize(mix(s.n, N, wet * 0.96));
    s.ao = mix(s.ao, 1.0, wet);
  } else if (mat == 6) {
    float tile = TILE_STONE;
    vec2 uv = uvm / tile;
    a = textureGrad(tStone, uv, gx / tile, gy / tile);
    b = textureGrad(tStoneN, uv, gx / tile, gy / tile);
    s.albedo = a.rgb * a.rgb * (0.65 + 0.75 * macro);
    s.rough = a.a;
    s.n = frame * unpackN(b, 1.0); s.ao = b.z;
  } else if (mat == 11) {
    vec2 g = abs(fract(puv / vec2(0.09, 0.24)) - 0.5);
    float bars = max(step(0.34, g.x), step(0.43, g.y));
    float far = smoothstep(0.02, 0.09, footprint);
    if (bars < 0.5 && far < 0.5) discard;
    s.albedo = vec3(0.075, 0.068, 0.06) * mix(1.0, 0.55, far) * (0.7 + 0.6 * macro);
    s.rough = 0.42; s.metal = 1.0; s.n = N;
  } else if (mat == 12) {
    vec2 w = puv;
    float t = uTime;
    vec2 d = vec2(
      vnoise(w * 1.7 + vec2(t * 0.35, t * 0.1)) - vnoise(w * 1.7 + vec2(0.11, 0.0) + vec2(t * 0.35, t * 0.1)),
      vnoise(w * 2.1 - vec2(t * 0.12, t * 0.3)) - vnoise(w * 2.1 + vec2(0.0, 0.11) - vec2(t * 0.12, t * 0.3)));
    d *= 0.09 * (1.0 - smoothstep(0.05, 0.6, footprint));
    s.albedo = vec3(0.004, 0.0045, 0.005);
    s.rough = 0.04;
    s.n = normalize(N + vec3(d.x, 0.0, d.y));
  } else if (mat == 14) {
    s.albedo = vec3(0.008, 0.007, 0.006); s.rough = 0.08; s.n = N;
  } else if (mat == 16) {
    float wear = smoothstep(0.35, 0.75, vnoise(puv * 6.0 + seed) * 0.6 + vnoise(puv * 31.0) * 0.4);
    s.albedo = vec3(0.50, 0.44, 0.31) * (1.0 - 0.55 * wear); s.rough = 0.62; s.n = N;
  } else {
    s.albedo = vec3(0.02); s.rough = 0.5; s.n = N;
  }
  s.n = normalize(s.n);
  return s;
}
`;

export const defines = {
  TILE_CONCRETE: TILE.concrete.toFixed(2), TILE_METAL: TILE.metal.toFixed(2), TILE_BRONZE: TILE.bronze.toFixed(2),
  TILE_PAVING: TILE.paving.toFixed(2), TILE_STONE: TILE.stone.toFixed(2),
};

export function surfaceUniforms(tex, shared) {
  return {
    tConcrete: { value: tex.concrete }, tConcreteN: { value: tex.concreteN },
    tStone: { value: tex.stone }, tStoneN: { value: tex.stoneN },
    tMetal: { value: tex.metal }, tMetalN: { value: tex.metalN },
    tBronze: { value: tex.bronze }, tBronzeN: { value: tex.bronzeN },
    tPaving: { value: tex.paving }, tPavingN: { value: tex.pavingN },
    uTime: shared.uTime,
  };
}

export function rawMaterial(vertexShader, fragmentShader, uniforms, extra = {}) {
  const defs = Object.entries({ ...defines, ...(extra.defines || {}) }).map(([k, v]) => `#define ${k} ${v}`).join('\n');
  const { defines: _d, ...rest } = extra;
  return new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: `${PRECISION}\n${defs}\n${vertexShader}`,
    fragmentShader: `${PRECISION}\n${defs}\n${HASH}\n${fragmentShader}`,
    uniforms,
    ...rest,
  });
}

// ---------------------------------------------------------------- standard instanced vertex stage
export const INSTANCE_VERT = /* glsl */`
in vec3 position;
in vec3 normal;
in float aMat;
in mat4 instanceMatrix;
in vec4 iParam;
uniform mat4 modelMatrix, viewMatrix, projectionMatrix;
out vec3 vWorld, vN, vLp, vLn;
flat out int vMat;
flat out vec4 vParam;
flat out float vSeed;
void main() {
  mat4 M = modelMatrix * instanceMatrix;
  vec4 wp = M * vec4(position, 1.0);
  vWorld = wp.xyz;
  vN = mat3(M) * normal;
  vLp = position;
  vLn = normal;
  vMat = int(aMat + 0.5);
  vParam = iParam;
  vSeed = float(gl_InstanceID % 977) + 1.0;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

// structure: material from the geometry, optionally replaced for "deck" vertices (aMat 100)
const STRUCT_FRAG = /* glsl */`
${GBUF_OUT}
in vec3 vWorld, vN, vLp, vLn;
flat in int vMat;
flat in vec4 vParam;
flat in float vSeed;
${SURFACE_LIB}
void main() {
  vec3 N = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0);
  int mat = vMat;
  if (mat >= 100) mat = int(vParam.x + 0.5);
  float seed = vSeed + vParam.y * 13.0;
  Surf s = surface(mat, vWorld, N, vLp, vLn, seed);
  if (vMat == 15) s.emissive = vec3(1.0, 0.76, 0.45) * vParam.z;
  writeG(s.albedo, s.rough, s.n, s.metal, s.emissive, s.ao);
}
`;

export function structureMaterial(tex, shared, extra) {
  return rawMaterial(INSTANCE_VERT, STRUCT_FRAG, surfaceUniforms(tex, shared), extra);
}
