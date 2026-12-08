// "Solid" material: every built thing that is not a window wall. Procedural detail by material id,
// authored in wedge-local metres so it stays put while the disc breathes.
import { PRELUDE, NOISE, PACK, GBUFFER_OUT, FADE, VS_HEAD, WEDGE_DATA } from './common.js';

export const SOLID_VS = PRELUDE + VS_HEAD + /* glsl */`
in vec3 position;
in vec3 normal;
in vec3 color;
in vec4 aMat;
#ifdef USE_INSTANCING
in mat4 instanceMatrix;
#endif
#ifdef USE_INSTANCING_COLOR
in vec3 instanceColor;
#endif
uniform vec2 uFade;
out vec3 vObj;
out vec3 vObjN;
out vec3 vWorld;
out vec3 vN;
out vec3 vColor;
flat out vec4 vMat;
out float vViewDist;
out float vFadeF;
flat out float vInstSeed;
void main() {
  vec3 p = position;
  vec3 n = normal;
  float seed = 0.0;
#ifdef USE_INSTANCING
  mat4 im = instanceMatrix;
  vec3 origin = im[3].xyz;
  seed = fract(origin.x * 0.137 + origin.z * 0.291 + origin.y * 0.053);
#endif
#ifdef SWAY
  // laundry, awnings, lanterns, banners of leaves: a periodic breeze
  float sw = max(0.0, -p.y);
  p.x += sin(uTime * TAU * 0.31 + seed * 40.0 + p.z * 1.7) * 0.05 * sw;
  p.z += sin(uTime * TAU * 0.23 + seed * 17.0 + p.x * 1.3) * 0.09 * sw;
#endif
#ifdef USE_INSTANCING
  p = (im * vec4(p, 1.0)).xyz;
  mat3 nm = mat3(im);
  n = nm * (n / max(vec3(dot(nm[0], nm[0]), dot(nm[1], nm[1]), dot(nm[2], nm[2])), vec3(1e-4)));
#endif
  vObj = p;
  vObjN = n;
  vec4 wp = modelMatrix * vec4(p, 1.0);
  vWorld = wp.xyz;
  vN = mat3(modelMatrix) * n;
  vec3 c = color;
#ifdef USE_INSTANCING_COLOR
  if (min(color.r, min(color.g, color.b)) > 0.995) c = instanceColor;
#endif
  vColor = c;
  vMat = aMat;
  vec4 mv = viewMatrix * wp;
  vViewDist = -mv.z;
  vFadeF = 1.0;
  if (uFade.y > 0.0) {
#ifdef USE_INSTANCING
    vec3 wo = (modelMatrix * vec4(origin, 1.0)).xyz;
    float d = distance(wo, uCamPos);
#else
    float d = distance(wp.xyz, uCamPos);
#endif
    vFadeF = 1.0 - smoothstep(uFade.x, uFade.y, d);
  }
  vInstSeed = seed;
  gl_Position = projectionMatrix * mv;
  if (vFadeF <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}
`;

export const SOLID_FS = PRELUDE + /* glsl */`
uniform int uWedge;
uniform float uTime;
uniform vec3 uCamPos;
uniform mat4 modelMatrix;
in vec3 vObj;
in vec3 vObjN;
in vec3 vWorld;
in vec3 vN;
in vec3 vColor;
flat in vec4 vMat;
in float vViewDist;
in float vFadeF;
flat in float vInstSeed;
` + WEDGE_DATA + NOISE + PACK + GBUFFER_OUT + FADE + /* glsl */`

float gridLine(float x, float w, float fw) { // 1 inside the grout line
  float d = abs(fract(x - 0.5) - 0.5);
  return (1.0 - smoothstep(w - fw, w + fw, d)) * (1.0 - smoothstep(0.15, 0.5, fw));
}

// small ripples from raindrops on standing water
vec2 ripples(vec2 p, float t) {
  vec2 g = vec2(0.0);
  for (int l = 0; l < 2; l++) {
    vec2 q = p * (l == 0 ? 2.2 : 3.4) + float(l) * 17.3;
    vec2 i = floor(q), f = fract(q) - 0.5;
    vec3 h = hash32(i);
    float ph = fract(t * (1.0 + floor(h.z * 3.0) * 0.5) + h.x);
    vec2 d = f - (h.xy - 0.5) * 0.4;
    float r = length(d);
    float w = sin((r - ph * 0.55) * 42.0) * smoothstep(0.08, 0.0, abs(r - ph * 0.55)) * (1.0 - ph);
    g += d / max(r, 1e-3) * w;
  }
  return g;
}

void main() {
  if (vFadeF < 0.999 && vFadeF <= ign(gl_FragCoord.xy)) discard;
  int mat = int(vMat.x + 0.5);
  float rough = vMat.y / 255.0;
  float p1 = vMat.z;
  float p2 = vMat.w;
  vec3 albedo = toLinear(vColor);
  vec3 N = normalize(vN);
  if (!gl_FrontFacing) N = -N;
  vec3 on = normalize(vObjN);
  vec3 an = abs(on);
  // dominant-axis planar coordinates in metres
  vec2 uv = an.y > 0.7 ? vObj.xz : (an.x > an.z ? vec2(vObj.z, vObj.y) : vec2(vObj.x, vObj.y));
  vec2 fw = fwidth(uv);
  float px = max(max(fw.x, fw.y), 1e-4);
  float metal = 0.0;
  int mclass = 0;
  vec3 emissive = vec3(0.0);
  float extra = 0.0;
  vec4 nz = noiseT(uv * 0.031 + vInstSeed);
  vec4 nf = noiseT(uv * 0.29);

  vec4 w9 = WD(9, uWedge);
  float wet = w9.y, rain = w9.z;
  bool flatTop = on.y > 0.9;

  if (mat == 0) { // paint
    albedo *= 0.88 + 0.24 * nz.r;
    albedo *= 0.95 + 0.1 * nf.g;
    if (an.y < 0.3) albedo *= 1.0 - 0.18 * smoothstep(0.55, 0.8, noiseT(vec2(uv.x * 0.5, uv.y * 0.06)).r);
  } else if (mat == 1) { // concrete: stains, streaks, pores
    albedo *= 0.75 + 0.5 * nz.r;
    albedo *= 0.9 + 0.2 * nf.g;
    albedo = mix(albedo, albedo * vec3(0.55, 0.5, 0.42), smoothstep(0.55, 0.85, nz.b) * 0.6);
    if (an.y < 0.3) albedo *= 1.0 - 0.35 * smoothstep(0.52, 0.82, noiseT(vec2(uv.x * 0.42, uv.y * 0.035)).g);
    float pore = noiseT(uv * 2.1).a;
    albedo *= 1.0 - 0.25 * step(0.93, pore) * (1.0 - smoothstep(0.01, 0.03, px));
  } else if (mat == 2) { // small mosaic tiles, very Hong Kong
    float s = p1 > 0.5 ? p1 / 100.0 : 0.1;
    vec2 q = uv / s;
    vec2 fwq = fw / s;
    float grout = max(gridLine(q.x, 0.06, fwq.x), gridLine(q.y, 0.06, fwq.y));
    float var = hash12(floor(q));
    float vk = 1.0 - smoothstep(0.3, 0.9, max(fwq.x, fwq.y));
    albedo *= 1.0 + (var - 0.5) * 0.3 * vk;
    albedo = mix(albedo, vec3(0.28, 0.27, 0.25), grout * 0.8);
    albedo *= 0.82 + 0.36 * nz.r;
    if (an.y < 0.3) albedo *= 1.0 - 0.22 * smoothstep(0.55, 0.85, noiseT(vec2(uv.x * 0.37, uv.y * 0.04)).g);
    rough = mix(rough, 0.8, grout);
  } else if (mat == 3) { // asphalt
    float agg = noiseT(uv * 0.9).a;
    albedo *= 0.8 + 0.35 * nz.r;
    albedo *= 1.0 + (agg - 0.5) * 0.6 * (1.0 - smoothstep(0.01, 0.06, px));
    albedo *= 1.0 - 0.3 * smoothstep(0.62, 0.7, noiseT(uv * 0.013).b); // patches
    float crack = abs(noiseT(uv * 0.07).r - 0.5);
    albedo *= 1.0 - 0.45 * (1.0 - smoothstep(0.0, 0.012, crack)) * (1.0 - smoothstep(0.02, 0.1, px));
    rough = 0.88;
  } else if (mat == 4) { // pavers
    vec2 q = uv / vec2(0.24, 0.12);
    q.x += floor(q.y) * 0.5;
    vec2 fwq = fw / vec2(0.24, 0.12);
    float grout = max(gridLine(q.x, 0.035, fwq.x), gridLine(q.y, 0.07, fwq.y));
    float var = hash12(floor(q));
    albedo *= 1.0 + (var - 0.5) * 0.35 * (1.0 - smoothstep(0.3, 0.9, fwq.y));
    albedo = mix(albedo, albedo * 0.4, grout);
    albedo *= 0.75 + 0.5 * nz.r;
    float gum = noiseT(uv * 1.3).a;
    albedo *= 1.0 - 0.3 * step(0.965, gum) * (1.0 - smoothstep(0.02, 0.05, px));
    rough = 0.82;
  } else if (mat == 5) { // granite
    float s1 = noiseT(uv * 1.7).a, s2 = noiseT(uv * 0.83 + 0.31).a;
    float k = 1.0 - smoothstep(0.008, 0.04, px);
    albedo *= 1.0 + ((s1 - 0.5) * 0.55 + step(0.9, s2) * -0.45) * k;
    albedo *= 0.82 + 0.36 * nz.r;
    if (an.y < 0.5) {
      vec2 q = uv / vec2(1.3, 0.55); q.x += floor(q.y) * 0.43;
      float g = max(gridLine(q.x, 0.008, fw.x / 1.3), gridLine(q.y, 0.02, fw.y / 0.55));
      albedo *= 1.0 - 0.45 * g;
    }
  } else if (mat == 6) { // wood
    float grain = noiseT(vec2(uv.x * 0.08, uv.y * 2.3) + vInstSeed).r;
    float rings = abs(fract(grain * 9.0) - 0.5);
    albedo *= 0.72 + 0.55 * grain - 0.18 * smoothstep(0.35, 0.5, rings) * (1.0 - smoothstep(0.01, 0.05, px));
    float plank = gridLine(uv.y / 0.14, 0.03, fw.y / 0.14);
    albedo *= 1.0 - 0.4 * plank;
    rough = max(rough, 0.45);
  } else if (mat == 7) { // painted metal
    albedo *= 0.9 + 0.2 * nz.r;
    albedo = mix(albedo, vec3(0.16, 0.07, 0.025), smoothstep(0.72, 0.85, nz.b) * p1 / 255.0);
    metal = 0.15; mclass = 6;
  } else if (mat == 8) { // chrome / steel sheet
    metal = 0.9; mclass = 6;
    albedo *= 0.92 + 0.16 * nf.r;
  } else if (mat == 9) { // fabric
    albedo *= 0.85 + 0.3 * nf.g;
    float weave = (sin(uv.x * 420.0) * sin(uv.y * 420.0)) * (1.0 - smoothstep(0.002, 0.008, px));
    albedo *= 1.0 + weave * 0.12;
    if (p1 > 0.5) { // striped awnings
      float st = step(0.5, fract((an.x > an.z ? vObj.z : vObj.x) / 0.45));
      albedo = mix(albedo, vec3(0.72, 0.7, 0.62), st * 0.85);
    }
    rough = 0.9;
  } else if (mat == 10) { // bamboo with nodes
    float node = 1.0 - smoothstep(0.012, 0.03, abs(fract((vObj.y + vObj.x * 0.7 + vObj.z * 0.4) / 0.38) - 0.5) * 0.38);
    albedo *= 0.8 + 0.4 * nz.r;
    albedo = mix(albedo, albedo * 0.35, node * (1.0 - smoothstep(0.02, 0.08, px)));
    albedo *= 0.9 + 0.2 * noiseT(vec2(atan(on.z, on.x) * 0.4, vObj.y * 0.09)).g;
    rough = 0.55;
  } else if (mat == 11) { // glazed temple tiles: rows of half-round tiles
    float along = an.x > an.z ? vObj.z : vObj.x;
    float rowsK = 1.0 - smoothstep(0.08, 0.22, px);
    float ridge = abs(fract(along / 0.26) - 0.5) * 2.0;
    albedo *= mix(0.9, 0.55 + 0.65 * (1.0 - ridge * ridge), rowsK);
    float course = gridLine(vObj.y / 0.19, 0.06, fwidth(vObj.y) / 0.19);
    albedo *= 1.0 - 0.35 * course;
    albedo *= 0.8 + 0.4 * nz.r;
    rough = 0.18;
  } else if (mat == 12) { // dark glass
    albedo = albedo * 0.35;
    rough = 0.04;
    mclass = 3;
  } else if (mat == 13 || mat == 14) { // neon tube / bulb
    int grp = int(p2 + 0.5);
    float on_ = 1.0;
    vec4 w5 = WD(5, uWedge), w6 = WD(6, uWedge), w7 = WD(7, uWedge), w10 = WD(10, uWedge);
    float emis = w5.w;
    if (grp == 1) on_ = w6.w;
    else if (grp == 2) { on_ = w7.w;
      // a few tubes breathe or flicker, as they do
      float h = hash12(floor(vObj.xz * 0.37) + floor(vObj.y * 0.21));
      if (h > 0.9) on_ *= 0.55 + 0.45 * step(0.2, fract(uTime * 0.4 + h * 7.0));
    }
    else if (grp == 3) on_ = w10.y;
    else if (grp == 4) on_ = max(w6.w, rain);
    else if (grp == 6) on_ = WD(12, uWedge).w;
    float strength = p1 / 16.0;
    emissive = albedo * strength * on_ * emis;
    // unlit tubes are pale glass
    albedo = mix(albedo * 0.35 + 0.06, vec3(0.02), on_);
    rough = 0.2;
  } else if (mat == 15) { // leaves as a solid
    albedo *= 0.55 + 0.9 * nf.r;
    mclass = 2;
  } else if (mat == 16) { // soil
    albedo *= 0.6 + 0.8 * nz.r; albedo *= 0.8 + 0.4 * nf.g;
    rough = 0.95;
  } else if (mat == 17) {
    albedo *= 0.8 + 0.4 * nf.r; rough = 0.8;
  } else if (mat == 18) { // glossy plastic
    albedo *= 0.94 + 0.12 * nf.r;
  } else if (mat == 19) { // food
    albedo *= 0.65 + 0.7 * noiseT(uv * 3.1 + vInstSeed).r;
    albedo *= 0.85 + 0.3 * noiseT(uv * 7.0).a;
  } else if (mat == 20) { // weathered rock
    float a = noiseT(vObj.xz * 0.02 + vObj.y * 0.013).r;
    float b = noiseT(vec2(vObj.x + vObj.z, vObj.y * 3.0) * 0.012).g;
    albedo *= 0.55 + 0.9 * a;
    albedo *= 0.75 + 0.5 * b;
    albedo *= 0.85 + 0.3 * noiseT(uv * 0.4).g;
  } else if (mat == 21) { // lawn
    albedo *= 0.65 + 0.7 * nz.r;
    albedo *= 0.75 + 0.5 * noiseT(uv * 0.9).a * (1.0 - smoothstep(0.03, 0.15, px)) + 0.25 * smoothstep(0.03, 0.15, px);
    albedo = mix(albedo, vec3(0.12, 0.11, 0.045), smoothstep(0.62, 0.8, nz.b) * 0.5);
    rough = 0.9;
  } else if (mat == 22) { // pale dressed stone
    albedo *= 0.88 + 0.22 * nz.r;
    vec2 q = uv / vec2(0.9, 0.45); q.x += floor(q.y) * 0.5;
    float g = max(gridLine(q.x, 0.008, fw.x / 0.9), gridLine(q.y, 0.018, fw.y / 0.45));
    albedo *= 1.0 - 0.3 * g;
  } else if (mat == 23) {
    mclass = 4; rough = 0.55;
    albedo *= 0.9 + 0.2 * nf.r;
  } else if (mat == 24) { // red lacquer
    albedo *= 0.85 + 0.3 * nz.r; rough = 0.22;
  } else if (mat == 25) { // gold leaf
    metal = 0.85; mclass = 6; rough = 0.3;
    albedo *= 0.85 + 0.3 * nf.r;
  } else if (mat == 26) { // crushed ice
    float c = noiseT(uv * 1.9).a;
    albedo = mix(albedo, vec3(0.92, 0.96, 1.0), 0.5 * c);
    N = normalize(N + (noiseT(uv * 2.7).rgb - 0.5) * 1.2);
    rough = 0.12;
    extra = 0.4;
  } else if (mat == 27) { // road paint, worn
    albedo *= 0.75 + 0.35 * nf.g;
    albedo = mix(albedo, vec3(0.07), smoothstep(0.55, 0.75, noiseT(uv * 0.6).a * 0.5 + nf.r * 0.5) * 0.5);
    rough = 0.6;
  } else if (mat == 28) { // glowing screen / lit pane
    emissive = albedo * (p1 / 16.0) * WD(5, uWedge).w;
    albedo = vec3(0.02);
  } else if (mat == 29) { // rail steel
    metal = 0.8; mclass = 6; rough = 0.25;
  } else if (mat == 30) {
    albedo *= 0.95 + 0.1 * nf.r; rough = 0.12;
  } else if (mat == 31) { // corrugated container
    float along = an.x > an.z ? vObj.z : vObj.x;
    float k = 1.0 - smoothstep(0.05, 0.14, px);
    float corr = sin(along * 22.0);
    if (an.y < 0.5) {
      vec3 t = normalize(cross(vec3(0, 1, 0), N));
      N = normalize(N + t * corr * 0.35 * k);
    }
    albedo *= 0.8 + 0.4 * nz.r;
    albedo = mix(albedo, vec3(0.12, 0.05, 0.02), smoothstep(0.7, 0.85, nf.g) * 0.5);
    rough = 0.55;
  } else if (mat == 32) { // burning incense coil: dull gold-brown with ember tips
    albedo *= 0.7 + 0.6 * nf.r;
    float em = step(0.985, noiseT(uv * 3.7 + vObj.y).a);
    emissive = vec3(1.0, 0.35, 0.06) * em * 2.5 * WD(5, uWedge).w;
    rough = 0.85;
  } else if (mat == 33) { // open flame / glowing coals
    float fl = noiseT(vec2(vObj.x * 1.7 + uTime * 0.5, vObj.y * 2.0 - uTime * 1.5)).r;
    emissive = vec3(1.0, 0.42, 0.08) * (0.4 + 2.2 * fl * fl) * p1 / 16.0 * max(WD(5, uWedge).w, 0.55);
    albedo = vec3(0.01);
  } else if (mat == 34) { // flat roof: tiles or painted membrane, joints, repairs, water stains
    if (vColor.g < vColor.r * 1.15) { // clay quarry tiles, or precast insulation slabs
      float s = vColor.r > vColor.g * 1.3 ? 0.3 : 0.6;
      vec2 q = uv / s, fwq = fw / s;
      float grout = max(gridLine(q.x, 0.045, fwq.x), gridLine(q.y, 0.045, fwq.y));
      albedo *= 1.0 + (hash12(floor(q)) - 0.5) * 0.45 * (1.0 - smoothstep(0.25, 0.8, max(fwq.x, fwq.y)));
      albedo *= 1.0 - 0.4 * grout;
    }
    vec2 pc = uv / vec2(3.1, 2.3), pf = fract(pc);
    float pk = hash12(floor(pc) + 17.0);
    float inside = step(0.1, pf.x) * step(pf.x, 0.78) * step(0.15, pf.y) * step(pf.y, 0.8) * (1.0 - smoothstep(0.35, 1.1, px));
    if (pk > 0.8) albedo = mix(albedo, pk > 0.91 ? albedo * 0.45 : albedo * 1.6 + 0.025, inside * 0.8);
    vec2 jq = uv / 3.2;
    albedo *= 1.0 - 0.45 * max(gridLine(jq.x, 0.014, fw.x / 3.2), gridLine(jq.y, 0.014, fw.y / 3.2));
    albedo *= 1.0 - 0.42 * smoothstep(0.55, 0.74, noiseT(uv * 0.11).g);
    albedo *= 0.65 + 0.7 * nz.b;
    albedo *= 0.8 + 0.4 * noiseT(uv * 0.7).a * (1.0 - smoothstep(0.03, 0.2, px)) + 0.2 * smoothstep(0.03, 0.2, px);
    rough = 0.9;
  }

  // rain-wetted and drying surfaces
  if (wet > 0.01 && (mat == 3 || mat == 4 || mat == 5 || mat == 1 || mat == 27 || mat == 34 || mat == 6 || mat == 22)) {
    if (flatTop) {
      float pud = noiseT(vObj.xz * 0.021).r * 0.7 + noiseT(vObj.xz * 0.083).g * 0.3;
      float puddle = smoothstep(0.665 - 0.105 * wet, 0.715 - 0.105 * wet, pud) * smoothstep(0.1, 0.4, wet);
      if (mat == 34 || mat == 6) puddle *= 0.35;
      albedo *= mix(1.0, 0.6, wet);
      albedo *= 1.0 - 0.25 * puddle;
      rough = mix(rough, 0.3, wet * 0.8);
      rough = mix(rough, 0.02, puddle);
      if (rain > 0.5 && px < 0.12) {
        vec2 rg = ripples(vObj.xz, uTime) * (1.0 - smoothstep(0.04, 0.12, px));
        N = normalize(N + mat3(modelMatrix) * vec3(rg.x, 0.0, rg.y) * (0.25 + 0.6 * puddle));
      }
      N = normalize(mix(N, vec3(0, 1, 0), puddle));
      // a breath of wind on standing water: reflections wobble instead of copying shapes exactly
      vec2 wob = noiseT(vObj.xz * 0.46).rg + noiseT(vObj.xz * 0.17 + 0.37).ba - 1.0;
      N = normalize(N + mat3(modelMatrix) * vec3(wob.x, 0.0, wob.y) * 0.055 * puddle * (1.0 - smoothstep(0.1, 0.5, px)));
      if (wet > 0.12) mclass = 5;
      extra = max(extra, puddle);
    } else {
      albedo *= mix(1.0, 0.75, wet * rain);
      rough = mix(rough, 0.35, wet * rain);
    }
  }

  writeG(albedo, rough, N, metal, uWedge, mclass, emissive, extra);
}
`;

export const DEPTH_FS = PRELUDE + /* glsl */`
void main() {}
`;
