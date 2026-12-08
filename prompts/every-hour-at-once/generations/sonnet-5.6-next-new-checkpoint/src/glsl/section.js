// The sliced ground: pavement, road base and services, fill, piles and basements, decomposed
// granite with its rounded corestones, then jointed bedrock. Harbour mud under the sea.
import { PRELUDE, NOISE, PACK, GBUFFER_OUT, VS_HEAD, WEDGE_DATA } from './common.js';

export const MAX_HOLES = 6;

export const SECTION_VS = PRELUDE + VS_HEAD + /* glsl */`
in vec3 position;
in vec3 normal;
in vec2 uv;          // distance along the face (radius), height of the ground there
out vec3 vObj;
out vec3 vN;
out vec2 vUv;
out float vViewDist;
void main() {
  vObj = position;
  vUv = uv;
  vN = mat3(modelMatrix) * normal;
  vec4 mv = viewMatrix * modelMatrix * vec4(position, 1.0);
  vViewDist = -mv.z;
  gl_Position = projectionMatrix * mv;
}
`;

export const SECTION_FS = PRELUDE + /* glsl */`
uniform int uWedge;
uniform mat4 modelMatrix;
uniform vec4 uHole[${MAX_HOLES}];   // u0, u1, y0, y1
uniform vec4 uFlags;                // harbour inlet at the rim, 0, 0, face seed
in vec3 vObj;
in vec3 vN;
in vec2 vUv;
in float vViewDist;
` + WEDGE_DATA + NOISE + PACK + GBUFFER_OUT + /* glsl */`
// rounded boulders: nearest jittered cell centre (distance, id, offset from centre)
vec4 stones(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  float best = 9.0, id = 0.0;
  vec2 off = vec2(0.0);
  for (int a = -1; a <= 1; a++) for (int b = -1; b <= 1; b++) {
    vec2 c = vec2(a, b);
    vec3 h = hash32(i + c + uFlags.w);
    vec2 v = (f - c - 0.2 - 0.6 * h.xy) * vec2(1.0, 1.25) / (0.25 + 0.5 * h.z);
    float d = length(v);
    if (d < best) { best = d; id = h.x + h.y; off = v; }
  }
  return vec4(best, id, off);
}
// stones set in soil: ragged outlines, lit from above, a little shadow tucked underneath
vec3 cobbles(vec3 base, vec2 p, float keep, vec3 dark, vec3 pale, float amount) {
  vec2 w = p + (vec2(noiseT(p * 0.065).g, noiseT(p * 0.065 + 0.41).g) - 0.5) * 0.85
             + (vec2(noiseT(p * 0.21).g, noiseT(p * 0.21 + 0.17).g) - 0.5) * 0.3;
  vec4 s = stones(w);
  if (s.y < keep) return base;
  float body = 1.0 - smoothstep(0.62, 0.78, s.x);
  vec3 col = mix(dark, pale, fract(s.y * 3.7)) * (0.8 + 0.4 * noiseT(p * 0.37).g) * (1.0 + 0.42 * clamp(s.w, -0.8, 0.8));
  float shade = (1.0 - smoothstep(0.78, 1.12, s.x)) * step(s.w, -0.15) * (1.0 - body);
  return mix(base * (1.0 - 0.4 * shade * amount), col, body * amount);
}
// joint-bounded blocks of bedrock: (distance to the joint, id, id2)
vec3 blocks(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  float f1 = 9.0, f2 = 9.0;
  vec3 h1 = vec3(0.0);
  for (int a = -1; a <= 1; a++) for (int b = -1; b <= 1; b++) {
    vec2 c = vec2(a, b);
    vec3 h = hash32(i + c + uFlags.w * 3.0 + 17.0);
    vec2 v = c + 0.15 + 0.7 * h.xy - f;
    float d = abs(v.x) * 0.62 + length(v) * 0.5 + abs(v.y) * 0.3;
    if (d < f1) { f2 = f1; f1 = d; h1 = h; } else if (d < f2) f2 = d;
  }
  return vec3(f2 - f1, h1.z, h1.x);
}

void main() {
  float u = vUv.x, top = vUv.y, y = vObj.y;
  for (int i = 0; i < ${MAX_HOLES}; i++) {
    vec4 h = uHole[i];
    if (u > h.x && u < h.y && y > h.z && y < h.w) discard;
  }
  float px = max(max(fwidth(u), fwidth(y)), 1e-3);
  vec2 q = vec2(u + uFlags.w * 37.0, y);
  float warp = (noiseT(q * 0.011).r - 0.5) * 9.0 + (noiseT(q * 0.052).g - 0.5) * 2.4;
  bool sea = (u > 1055.0 && u < 1445.0) || (uFlags.x > 0.5 && u > 2155.0 && u < 2395.0);
  bool hill = u < 560.0 || u > 2095.0;
  bool built = (u > 745.0 && u < 1050.0) || (u > 1450.0 && u < 2092.0) || (u > 566.0 && u < 740.0);
  float d = top - y;
  if (sea) d = (u > 2000.0 ? -16.8 : -42.0) - y;
  float dw = d + warp * smoothstep(1.0, 9.0, d);

  vec4 n1 = noiseT(q * 0.9), n2 = noiseT(q * 0.19), n3 = noiseT(q * 0.043);
  vec3 albedo;
  float rough = 0.95;
  vec3 emissive = vec3(0.0);
  float detail = 1.0 - smoothstep(0.15, 0.9, px);

  // ---- bedrock: speckled granite broken into blocks by joints ----
  vec2 wq = q + (noiseT(q * 0.031).rg - 0.5) * 9.0 + (noiseT(q * 0.14).rg - 0.5) * 1.8;
  vec3 blk = blocks(wq / vec2(13.0, 8.5));
  vec3 sub = blocks(wq / vec2(3.6, 2.4) + 31.0);
  vec3 rock = vec3(0.2, 0.212, 0.235) * (0.7 + 0.5 * n3.g) * (0.6 + 0.8 * blk.y) * (0.9 + 0.2 * sub.y);
  rock = mix(rock, rock * vec3(1.25, 0.98, 0.8), step(0.7, blk.z));
  float speck = noiseT(q * 3.1).a;
  float grain = detail * (1.0 - smoothstep(0.04, 0.16, px));
  rock = mix(rock, vec3(0.045, 0.045, 0.05), step(0.86, speck) * grain * 0.8);
  rock = mix(rock, vec3(0.55, 0.5, 0.45), step(speck, 0.11) * grain * 0.8);
  rock = mix(rock, vec3(0.42, 0.25, 0.2), smoothstep(0.55, 0.72, n2.b) * 0.5);
  float joint = max(1.0 - smoothstep(0.012, 0.045 + px * 0.09, blk.x), (1.0 - smoothstep(0.01, 0.05 + px * 0.3, sub.x)) * 0.45 * detail);
  rock *= 1.0 - 0.7 * joint;
  // a few dark basalt dykes and one pale quartz vein cut across everything
  float dk = abs(fract((q.x * 0.82 + q.y * 0.57) / 233.0 + (noiseT(q * 0.006).b - 0.5) * 0.05) - 0.5) * 233.0;
  rock = mix(rock, vec3(0.055, 0.058, 0.052) * (0.7 + 0.6 * n1.g), 1.0 - smoothstep(2.6, 3.2 + px, dk));
  float qv = abs(fract((q.x * 0.35 - q.y * 0.94) / 171.0 + (noiseT(q * 0.013).r - 0.5) * 0.09) - 0.5) * 171.0;
  rock = mix(rock, vec3(0.62, 0.6, 0.55), (1.0 - smoothstep(0.25, 0.6 + px, qv)) * 0.7);

  // ---- decomposed granite ----
  vec3 sap = mix(vec3(0.34, 0.17, 0.075), vec3(0.42, 0.28, 0.15), smoothstep(0.35, 0.65, n3.r));
  sap = mix(sap, vec3(0.27, 0.085, 0.042), smoothstep(0.52, 0.72, noiseT(wq * vec2(0.037, 0.058)).g));
  sap = mix(sap, vec3(0.5, 0.43, 0.33), smoothstep(0.6, 0.76, noiseT(wq * vec2(0.071, 0.09) + 0.37).b));
  sap *= (0.7 + 0.6 * n1.g * (0.4 + 0.6 * detail) + 0.18 * (1.0 - detail)) * (0.88 + 0.24 * n2.a);
  // sheeting joints and iron staining lie nearly flat, a couple of metres apart
  float bedding = abs(fract((dw + (noiseT(q * 0.027).g - 0.5) * 5.0) / 3.3) - 0.5) * 3.3;
  sap = mix(sap, sap * vec3(0.52, 0.4, 0.34), 1.0 - smoothstep(0.07, 0.2 + px, bedding));
  sap = mix(sap, vec3(0.56, 0.36, 0.14), (1.0 - smoothstep(0.35, 0.75, abs(dw - 19.0 + (n3.b - 0.5) * 7.0))) * 0.75);
  sap *= 1.0 - 0.35 * (1.0 - smoothstep(0.01, 0.07 + px * 0.1, blk.x)); // ghosts of the old joints
  vec4 st = stones((q + (noiseT(q * 0.07).rg - 0.5) * 3.2) / 4.9);
  float coreOn = smoothstep(5.0, 16.0, dw) * step(0.92, st.y);
  float core = (1.0 - smoothstep(0.86, 0.94, st.x)) * coreOn;
  sap = mix(sap, rock * (1.15 - 0.35 * st.x * st.x) * mix(vec3(1.0), vec3(1.15, 0.98, 0.82), st.x), core);
  sap *= 1.0 - 0.55 * (1.0 - smoothstep(0.03, 0.2, abs(st.x - 1.0))) * coreOn; // rind shadow

  float bedAt = sea ? 12.0 : 30.0 + (noiseT(vec2(u * 0.0031, 0.23)).r - 0.5) * 30.0;
  albedo = mix(sap, rock, smoothstep(bedAt - 0.6, bedAt + 0.6, dw + (n2.r - 0.5) * 6.0));

  if (sea) {
    // marine mud, shell layers, then alluvium
    vec3 mud = vec3(0.07, 0.085, 0.07) * (0.7 + 0.6 * n2.g);
    mud = mix(mud, vec3(0.45, 0.43, 0.36), step(0.8, n1.a) * step(abs(fract(dw * 0.7) - 0.5), 0.07));
    vec3 allu = vec3(0.28, 0.23, 0.15) * (0.7 + 0.6 * n1.r);
    albedo = mix(mud, albedo, smoothstep(6.5, 7.5, dw));
    albedo = mix(allu, albedo, step(9.5, dw) + step(dw, 6.5));
  } else {
    // pale colluvium: a clear sandy band full of cobbles above the weathered granite
    float coll = smoothstep(4.4, 5.2, dw) * (1.0 - smoothstep(10.2, 11.0, dw + (n2.g - 0.5) * 1.6));
    if (coll > 0.0) {
      vec3 sand = vec3(0.5, 0.37, 0.18) * (0.8 + 0.4 * n1.b * detail + 0.2 * (1.0 - detail));
      sand = cobbles(sand, q / 1.15, 0.62, vec3(0.24, 0.2, 0.15), vec3(0.55, 0.47, 0.33), 0.45 + 0.4 * detail);
      albedo = mix(albedo, sand, coll);
    }
    albedo *= 1.0 - 0.6 * (1.0 - smoothstep(0.08, 0.22 + px, abs(dw - 10.8 + (n2.g - 0.5) * 1.6)));
    // fill: brown soil, brick ends and cobbles
    if (dw < 5.0) {
      vec3 fill = vec3(0.19, 0.12, 0.065) * (0.7 + 0.6 * n1.r);
      fill = cobbles(fill, q / 0.62, 0.9, vec3(0.3, 0.13, 0.07), vec3(0.34, 0.3, 0.24), 0.9 * detail);
      albedo = mix(fill, albedo, smoothstep(3.6, 5.0, dw));
    }
    if (d < 1.15) {
      vec4 s = stones(q / 0.17);
      vec3 base = mix(vec3(0.2, 0.19, 0.17), vec3(0.45, 0.43, 0.4), (1.0 - smoothstep(0.7, 0.9, s.x)) * s.y * 0.6);
      albedo = hill ? vec3(0.09, 0.055, 0.025) * (0.7 + 0.6 * n1.g) : base;
    }
    if (d < 0.34) {
      albedo = hill ? vec3(0.05, 0.1, 0.02) * (0.6 + 0.8 * n1.b) : vec3(0.06, 0.062, 0.068);
    }
    if (built) {
      // utility pipes and cable ducts in section
      float pi = floor(u / 5.3);
      vec3 h = hash32(vec2(pi, uFlags.w));
      vec2 pc = vec2((pi + 0.2 + 0.6 * h.x) * 5.3, top - 1.5 - h.y * 1.1);
      float pr = 0.2 + 0.34 * h.z * h.z;
      float dp = length(vec2(u, y) - pc);
      if (dp < pr) {
        vec3 pcol = h.x < 0.33 ? vec3(0.03, 0.18, 0.45) : h.x < 0.6 ? vec3(0.7, 0.48, 0.02) : h.x < 0.8 ? vec3(0.35, 0.3, 0.26) : vec3(0.06, 0.25, 0.1);
        albedo = dp < pr * 0.72 ? vec3(0.012) : pcol;
        rough = 0.45;
      }
      // foundation piles down to rock, and their caps
      float cell = floor(u / 24.0);
      vec3 hc = hash32(vec2(cell, uFlags.w + 4.0));
      float cu = u - cell * 24.0;
      float depth = 22.0 + 22.0 * hc.x;
      float pile = step(abs(mod(cu, 4.4) - 2.2), 0.55) * step(3.0, cu) * step(cu, 20.0) * step(d, depth) * step(2.6, d) * step(0.25, hc.y);
      if (pile > 0.5) {
        albedo = vec3(0.46, 0.45, 0.42) * (0.75 + 0.35 * n1.g) * (1.0 - 0.3 * step(0.44, abs(mod(cu, 4.4) - 2.2)));
        albedo = mix(albedo, vec3(0.2, 0.08, 0.03), step(abs(abs(mod(cu, 4.4) - 2.2) - 0.28), 0.045) * detail);
        rough = 0.8;
      }
      if (d > 2.4 && d < 3.6 && cu > 2.2 && cu < 20.8 && hc.y > 0.25) albedo = vec3(0.5, 0.49, 0.46) * (0.75 + 0.4 * n1.r);
      // basement levels: car parks and plant rooms cut open
      float levels = 1.0 + floor(hc.z * 3.0);
      if (hc.y > 0.5 && cu > 4.0 && cu < 19.0 && d > 3.6 && d < 3.6 + levels * 3.2) {
        float fy = mod(d - 3.6, 3.2);
        if (fy < 0.35 || cu < 4.5 || cu > 18.5) albedo = vec3(0.52, 0.5, 0.47) * (0.8 + 0.3 * n1.g);
        else {
          // a lit car park: ceiling services, pools of light, columns and parked cars
          float level = floor((d - 3.6) / 3.2);
          float bay = floor(cu / 2.9);
          vec3 hb = hash32(vec2(bay + level * 7.0, cell + 2.0));
          float lx = mod(cu, 2.9) - 1.45;
          vec3 wall = vec3(0.17, 0.165, 0.155) * (0.8 + 0.4 * n1.g);
          wall = mix(wall, hash32(vec2(level, cell + 9.0)) * 0.22 + 0.04, step(1.75, fy) * step(fy, 2.05));
          float lampX = abs(mod(cu, 3.9) - 1.95);
          float pool = exp(-lampX * lampX * 0.7) * exp(-(fy - 0.6) * 0.75);
          vec3 interior = wall * (0.35 + 1.5 * pool);
          interior *= 1.0 - 0.45 * smoothstep(2.9, 3.2, fy);
          interior = mix(interior, vec3(0.45, 0.42, 0.34) * (0.4 + pool), step(2.94, fy) * step(abs(abs(lx) - 1.38), 0.05));
          interior = mix(interior, vec3(0.32, 0.03, 0.02) * (0.5 + pool), 1.0 - smoothstep(0.035, 0.05 + px, abs(fy - 0.72)));
          interior = mix(interior, vec3(0.34, 0.22, 0.01) * (0.5 + pool), 1.0 - smoothstep(0.05, 0.065 + px, abs(fy - 0.9)));
          if (hb.x > 0.3) {
            float body = max(abs(lx) - 1.18, abs(fy - 2.62) - 0.24);
            float cab = max(abs(lx + (hb.y - 0.5) * 0.3) - 0.72 - (fy - 2.0) * 0.45, abs(fy - 2.2) - 0.22);
            vec3 paint = hb.z < 0.3 ? vec3(0.45, 0.46, 0.48) : hb.z < 0.5 ? vec3(0.35, 0.02, 0.02) : hb.z < 0.7 ? vec3(0.02, 0.08, 0.25) : hb.z < 0.85 ? vec3(0.015) : vec3(0.7);
            float shine = 0.55 + 0.9 * pool + 0.8 * (1.0 - smoothstep(0.02, 0.09, abs(fy - 2.45)));
            if (cab < 0.0) interior = cab > -0.09 ? paint * shine : vec3(0.025, 0.05, 0.065) * (1.0 + 2.0 * pool);
            if (body < 0.0) interior = paint * shine * (fy > 2.76 ? 0.5 : 1.0);
            if (body < 0.0 && abs(abs(lx) - 1.1) < 0.09 && abs(fy - 2.55) < 0.07) interior = vec3(0.9, 0.06, 0.02);
            float wheel = length(vec2(abs(lx) - 0.74, fy - 2.9));
            if (wheel < 0.23) interior = wheel < 0.11 ? vec3(0.2) : vec3(0.008);
          }
          float col = abs(mod(cu, 5.8) - 2.9);
          if (col < 0.2) interior = vec3(0.34, 0.33, 0.3) * (0.45 + pool) * (1.0 - 1.6 * col) * (fy > 2.4 && fy < 2.8 ? vec3(1.6, 1.1, 0.1) : vec3(1.0));
          float lamp = step(fy, 0.5) * step(0.38, fy) * step(lampX, 0.62);
          vec3 temp = hash12(vec2(cell, 11.0)) < 0.5 ? vec3(1.0, 0.82, 0.58) : vec3(0.82, 0.94, 1.0);
          emissive = interior * temp * 0.95 + lamp * temp * 2.4;
          albedo = vec3(0.02);
        }
        rough = 0.8;
      }
    }
  }
  // seepage darkens the face in streaks
  float seep = smoothstep(0.62, 0.84, noiseT(vec2(u * 0.047 + (noiseT(q * 0.05).r - 0.5) * 0.12, y * 0.0045)).g) * smoothstep(14.0, 48.0, d);
  albedo *= (1.0 - 0.32 * seep) * 0.8;
  // the face falls into shadow with depth, so the layers read as a deep slab
  albedo *= mix(0.5, 1.08, exp(-max(0.0, d - 4.0) / 42.0));
  rough = mix(rough, 0.4, seep);
  // broken rock shades itself: a face turned to the sun is not a white wall
  float day = WD(14, uWedge).z;
  albedo *= 1.0 - 0.52 * smoothstep(0.1, 0.8, dot(normalize(vN), WD(3, uWedge).xyz)) * day;
  emissive += albedo * WD(6, uWedge).rgb * 0.35 + albedo * 0.1 * day;

  // chisel-rough normal
  vec3 N = normalize(vN);
  vec3 T = normalize(cross(vec3(0, 1, 0), N));
  vec2 g = noiseT(q * 0.31).rg - 0.5 + (noiseT(q * 1.4).rg - 0.5) * 0.6 * detail;
  float relief = d < 1.2 ? 0.15 : 0.75;
  // each block of rock has broken away at its own angle; corestones bulge
  float isRock = smoothstep(bedAt - 0.6, bedAt + 0.6, dw);
  g += (vec2(blk.z, blk.y) - 0.5) * 1.25 * isRock + (vec2(sub.z, sub.y) - 0.5) * 0.6 * isRock;
  g += st.zw * core * (1.0 - isRock) * 0.9;
  N = normalize(N + (T * g.x * sign(dot(T, T)) + vec3(0, g.y, 0)) * relief);
  writeG(albedo, rough, N, 0.0, uWedge, 0, emissive, 0.0);
}
`;
