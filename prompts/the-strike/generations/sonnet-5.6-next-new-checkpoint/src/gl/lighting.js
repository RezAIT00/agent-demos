// Deferred lighting: the lantern-lit night, the lightning's own light with
// ray-traced shadows, the storm cloud base and the rain-filled air.
import * as THREE from 'three';
import { HEAD, CAMERA, GBUFFER_READ, BRDF } from './glsl.js';
import { Pass, cameraUniforms } from './context.js';
import { BVH_GLSL } from './bvh.js';
import { LIGHTS_GLSL, PROBE_GLSL, GRID } from './lights.js';

const STATIC_FRAG = HEAD + CAMERA + GBUFFER_READ + BRDF + LIGHTS_GLSL + PROBE_GLSL + /* glsl */ `
in vec2 vUv;
out vec4 o;
uniform sampler2D uRefl;
uniform float uHasRefl;
uniform float uReflK;
uniform vec3 uSky;
uniform float uSeed;
uniform float uAO;

float ssao(Surf s, vec2 uv) {
  if (s.viewZ > 120.0 || uAO < 0.5) return 1.0;
  float radius = clamp(0.1 + s.viewZ * 0.018, 0.14, 0.9);
  float ang = hash12(gl_FragCoord.xy + uSeed * 17.13) * TAU;
  vec3 T = normalize(cross(s.N, abs(s.N.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0)));
  vec3 B = cross(s.N, T);
  float occ = 0.0;
  for (int i = 0; i < 12; i++) {
    float fi = (float(i) + 0.5) / 12.0;
    float r = sqrt(fi), phi = ang + float(i) * 2.399963;
    vec3 h = vec3(r * cos(phi), r * sin(phi), sqrt(1.0 - fi));
    float len = radius * (0.12 + 0.88 * fract(fi * 7.31 + 0.13));
    vec3 q = s.P + (T * h.x + B * h.y + s.N * h.z) * len + s.N * 0.012;
    vec3 pr = projectUv(q);
    if (pr.x < 0.0 || pr.x > 1.0 || pr.y < 0.0 || pr.y > 1.0) continue;
    float d = texture(uDepth, pr.xy).r;
    if (d <= 0.0) continue;
    float z = uNear / d;
    float gap = pr.z - z;
    if (gap > 0.012 + z * 0.0008 && gap < radius * 1.6) occ += 1.0 - gap / (radius * 1.6) * 0.5;
  }
  return clamp(1.0 - occ / 12.0 * 1.15, 0.12, 1.0);
}

void main() {
  vec2 uv = vUv;
  Surf s = readSurf(uv);
  if (s.sky) { o = vec4(0.0, 0.0, 0.0, 1.0); return; }
  if (s.cls == 4.0) { o = vec4(s.emit, 1.0); return; }
  vec3 V = normalize(uCamPos - s.P);
  float NoV = max(1e-3, abs(dot(s.N, V)));
  vec3 col = s.emit;
  bool planar = uHasRefl > 0.5 && s.P.y < 0.4 && s.N.y > 0.75 && (s.cls == 3.0 || s.wet > 0.35);

  vec3 Q = s.P + s.N * 0.02;
  ivec2 cell = ivec2(floor((Q.xz - vec2(${GRID.x0.toFixed(1)}, ${GRID.z0.toFixed(1)})) / ${GRID.cell.toFixed(1)}));
  Surf ds = s;
  if (cell.x >= 0 && cell.y >= 0 && cell.x < ${GRID.nx} && cell.y < ${GRID.nz}) {
    int row = cell.y * ${GRID.nx} + cell.x;
    for (int i = 0; i < ${GRID.max}; i++) {
      int li = int(texelFetch(uLightGrid, ivec2(i, row), 0).r);
      if (li < 0) break;
      vec3 L;
      float widen;
      vec3 E = lightIrradiance(li, Q, L, widen, true);
      if (max(E.r, max(E.g, E.b)) < 2e-4) continue;
      // puddles take lantern images from the mirrored view instead
      if (planar && s.cls == 3.0) continue;
      col += shadeLight(ds, V, L, E, widen);
    }
  }

  float ao = ssao(s, uv);
  vec3 g;
  float w = probeCoord(s.P + s.N * 0.75, g);
  vec4 pr = probeAt(uProbeR, g), pg = probeAt(uProbeG, g), pb = probeAt(uProbeB, g);
  vec3 irr = vec3(shIrr(pr, s.N), shIrr(pg, s.N), shIrr(pb, s.N)) * w;
  // beyond the probes: storm sky and the glow of the town
  float town = exp(-max(0.0, length(s.P.xz) - 40.0) / 150.0);
  vec3 far = uSky * PI * (0.55 + 0.45 * s.N.y) + vec3(0.055, 0.03, 0.013) * town * exp(-max(s.P.y, 0.0) / 14.0);
  irr += far * (1.0 - w);
  vec3 diffuseColor = s.cls == 1.0 ? vec3(0.0) : s.albedo;
  if (s.cls == 3.0) diffuseColor = s.albedo * 0.35;
  col += diffuseColor * irr / PI * ao;
  // the closing hillside: the town's glow rakes the wet grass from below the brow,
  // and a thin gap in the cloud lets a cool light fall from the west
  float brow = smoothstep(535.0, 575.0, s.P.z) * (1.0 - smoothstep(700.0, 760.0, s.P.z));
  if (brow > 0.0) {
    col += shadeLight(s, V, normalize(vec3(-0.12, 0.2, -1.0)), vec3(0.036, 0.021, 0.012) * brow, 0.3);
    col += shadeLight(s, V, normalize(vec3(-0.72, 0.5, -0.35)), vec3(0.022, 0.032, 0.055) * brow, 0.05);
    col += diffuseColor * uSky * brow * 0.8;
  }

  vec3 R = reflect(-V, s.N);
  vec3 envG;
  float wr = probeCoord(s.P + R * 1.3 + s.N * 0.4, envG);
  vec3 env = vec3(shIrr(probeAt(uProbeR, envG), R), shIrr(probeAt(uProbeG, envG), R), shIrr(probeAt(uProbeB, envG), R)) / PI * wr;
  env += uSky * (1.0 - wr) * (R.y > 0.0 ? 1.0 : 0.4);
  float Fw = 0.02 + 0.98 * pow(1.0 - NoV, 5.0);
  float film = s.cls == 3.0 ? 1.0 : s.wet;
  if (planar) {
    vec2 f = normalize(uCamFwd.xz + 1e-4);
    vec2 tilt = vec2(dot(s.N.xz, vec2(-f.y, f.x)), dot(s.N.xz, f));
    float flat_ = s.cls == 3.0 ? 1.0 : 0.0;
    vec2 base = uv + tilt * mix(0.045, 0.11, flat_) * clamp(3.0 / s.viewZ, 0.12, 1.0);
    vec3 refl;
    if (s.cls == 3.0) {
      refl = textureLod(uRefl, base, 0.0).rgb;
    } else {
      float lod = 1.0 + s.rough * 7.0;
      float spread = s.rough * 0.09 + 0.004;
      refl = vec3(0.0);
      for (int k = 0; k < 6; k++) {
        float t = (float(k) + hash12(gl_FragCoord.xy + uSeed)) / 6.0 - 0.5;
        refl += textureLod(uRefl, base + vec2(0.0, t * spread * 2.2), lod).rgb;
      }
      refl /= 6.0;
    }
    float strength = s.cls == 3.0 ? 1.0 : s.wet * 0.75;
    col += refl * Fw * strength * uReflK;
  } else if (s.cls == 5.0) {
    float F = 0.05 + 0.95 * pow(1.0 - NoV, 5.0);
    col += env * F * 1.5 + irr / PI * 0.3;
  } else if (s.cls == 1.0) {
    col += F_Schlick(s.albedo, NoV) * env * ao * (1.0 - s.rough * 0.5);
  } else {
    col += env * (Fw * film * (1.0 - s.rough * 0.6) + 0.04 * (1.0 - s.rough) * Fw) * ao;
  }
  o = vec4(col, 1.0);
}
`;

const BOLT_LIGHT_FRAG = HEAD + CAMERA + GBUFFER_READ + BRDF + BVH_GLSL + PROBE_GLSL + /* glsl */ `
in vec2 vUv;
out vec4 o;
#define NL 16
uniform vec4 uBoltPos[NL];
uniform vec4 uBoltCol[NL];
uniform int uBoltN;
uniform float uShadows;
uniform vec3 uFlashSky;
uniform vec3 uLead;

void main() {
  Surf s = readSurf(vUv);
  if (s.sky || s.cls == 4.0) { o = vec4(0.0); return; }
  vec3 V = normalize(uCamPos - s.P);
  vec3 col = vec3(0.0);
  vec3 Q = s.P + s.N * (0.035 + s.viewZ * 0.0006);
  for (int i = 0; i < NL; i++) {
    if (i >= uBoltN) break;
    vec3 d = uBoltPos[i].xyz - s.P;
    float r2 = dot(d, d);
    float r = sqrt(r2);
    vec3 L = d / r;
    float soft = uBoltPos[i].w;
    vec3 E = uBoltCol[i].rgb / (r2 + soft * soft);
    if (max(E.r, max(E.g, E.b)) < 4e-4) continue;
    float facing = dot(s.N, L);
    if (facing < -0.35 && s.cls != 2.0) continue;
    float vis = 1.0;
    if (uShadows > 0.5 && Q.y < 60.0) {
      int tri;
      traceBVH(Q, L, min(r, 260.0), true, tri);
      if (tri >= 0) vis = 0.0;
    }
    if (vis > 0.0) col += shadeLight(s, V, L, E * vis, min(0.2, soft * soft / r2));
  }
  // the whole sky answers the flash
  vec3 g;
  float w = probeCoord(s.P + s.N * 0.75, g);
  float open = mix(0.55 + 0.45 * s.N.y, shIrr(probeAt(uProbeSky, g), s.N) / PI, w);
  vec3 diffuseColor = s.cls == 1.0 ? vec3(0.0) : s.albedo * (s.cls == 3.0 ? 0.3 : 1.0);
  col += diffuseColor * uFlashSky * open;
  // the leader's glow comes from one side of the sky, so it models the roofs
  col += diffuseColor * uLead * open * (0.25 + 1.35 * max(0.0, dot(s.N, vec3(0.33, 0.62, -0.71))) + 0.5 * max(0.0, dot(s.N, vec3(-0.75, 0.4, 0.52))));
  float NoV = max(1e-3, abs(dot(s.N, V)));
  float Fw = 0.02 + 0.98 * pow(1.0 - NoV, 5.0);
  vec3 R = reflect(-V, s.N);
  col += uFlashSky * Fw * max(s.wet, s.cls == 3.0 || s.cls == 5.0 ? 1.0 : 0.0) * saturate1(R.y + 0.25) * (s.cls == 3.0 ? 0.0 : 0.5) * open;
  o = vec4(col, 0.0);
}
`;

const CLOUD_FRAG = HEAD + CAMERA + /* glsl */ `
uniform sampler3D uNoise3;
uniform float uTimeS;
uniform vec3 uSky;
uniform vec4 uCloudPos[8];
uniform vec4 uCloudCol[8];
uniform float uSteps;
uniform float uSeed;
in vec2 vUv;
out vec4 o;
const float BASE = 1500.0, TOP = 2400.0;
float density(vec3 p, float lod) {
  vec3 q = p + vec3(uTimeS * 9.0, 0.0, uTimeS * 3.0);
  float h = (p.y - BASE) / (TOP - BASE);
  float n = texture(uNoise3, q * vec3(1.0, 1.7, 1.0) / 2900.0).r * 0.6;
  n += texture(uNoise3, q * vec3(1.0, 1.4, 1.0) / 870.0 + 0.37).r * 0.28;
  n += texture(uNoise3, q / 260.0 + 0.71).r * 0.12 * lod;
  // ragged scud hanging under the base
  float profile = smoothstep(-0.02, 0.1 + (n - 0.5) * 1.5, h) * smoothstep(1.0, 0.7, h);
  return clamp((n - 0.42) * 5.0, 0.0, 1.0) * profile;
}
void main() {
  vec3 rd = normalize(viewRay(vUv));
  vec3 ro = uCamPos;
  // night sky behind the deck and the town's glow along the horizon
  float hz = pow(1.0 - saturate1(abs(rd.y)), 6.0);
  vec3 bg = uSky * (0.75 + 0.9 * hz);
  float toTown = saturate1(dot(normalize(vec3(rd.x, 0.0, rd.z) + 1e-5), normalize(vec3(-ro.x, 0.0, -ro.z - 20.0) + 1e-5)));
  float far = smoothstep(80.0, 400.0, length(ro.xz));
  bg += vec3(0.026, 0.014, 0.0065) * hz * mix(1.0, 0.25 + 1.2 * pow(toTown, 3.0), far);
  vec3 col = vec3(0.0);
  float T = 1.0;
  if (rd.y > 0.012) {
    float t0 = (BASE - ro.y) / rd.y, t1 = (TOP - ro.y) / rd.y;
    t1 = min(t1, t0 + 3200.0);
    float N = uSteps;
    float dt = (t1 - t0) / N;
    float j = hash12(gl_FragCoord.xy + uSeed * 31.7);
    for (int i = 0; i < 40; i++) {
      if (float(i) >= N || T < 0.03) break;
      float t = t0 + (float(i) + j) * dt;
      vec3 p = ro + rd * t;
      float d = density(p, 1.0);
      if (d <= 0.001) continue;
      float h = (p.y - BASE) / (TOP - BASE);
      float above = density(p + vec3(0.0, -130.0, 0.0), 0.0);
      // underside lit by the town
      float town = exp(-length(p.xz) / 1500.0);
      // broad billows: some lobes hang low and catch the lamplight, others recede
      float lobe = smoothstep(0.36, 0.66, texture(uNoise3, (p + vec3(uTimeS * 9.0, 0.0, 0.0)) / 1900.0 + 0.19).r);
      vec3 L = vec3(0.062, 0.034, 0.016) * town * exp(-h * 3.2) * (1.0 - above * 0.8) * (0.3 + 1.7 * lobe);
      L += uSky * 1.1 * (0.35 + 0.65 * h) * (0.5 + lobe) + vec3(0.002, 0.0025, 0.004);
      for (int k = 0; k < 8; k++) {
        vec3 dl = uCloudPos[k].xyz - p;
        float r2 = dot(dl, dl);
        float s = uCloudPos[k].w;
        L += uCloudCol[k].rgb / (r2 + s * s) * exp(-sqrt(r2) / 900.0) * (1.0 - above * 0.45);
      }
      float ext = d * 0.0085;
      float a = 1.0 - exp(-ext * dt);
      col += T * a * L;
      T *= 1.0 - a;
    }
  }
  // distant rain thins the deck into the horizon haze
  float fade = smoothstep(0.03, 0.2, rd.y);
  col = mix(bg * (1.0 - T), col, fade);
  o = vec4(col + bg * T, 1.0);
}
`;

const ATMOS_FRAG = HEAD + CAMERA + /* glsl */ `
uniform sampler2D uColor;
uniform sampler2D uDepth;
uniform sampler2D uCloud;
uniform vec4 uAirPos[24];
uniform vec4 uAirCol[24];
uniform int uAirN;
uniform vec3 uHaze;
uniform float uSigma;
uniform vec3 uSky;
in vec2 vUv;
out vec4 o;
void main() {
  vec3 ray = viewRay(vUv);
  float len = length(ray);
  vec3 rd = ray / len;
  float d = texture(uDepth, vUv).r;
  bool sky = d <= 0.0;
  float dist = sky ? 6000.0 : uNear / d * len;
  vec3 col;
  if (sky) col = texture(uCloud, vUv).rgb;
  else {
    col = texture(uColor, vUv).rgb;
    // extinction through falling rain, thinning with height
    float h0 = max(uCamPos.y, 0.0), h1 = max(uCamPos.y + rd.y * dist, 0.0);
    float k = exp(-(h0 + h1) * 0.5 / 600.0);
    float T = exp(-uSigma * k * dist);
    // far off, the air takes the colour of the sky along the horizon so the
    // hills recede into it instead of cutting a dark band
    vec3 horizon = uHaze + uSky * 0.9 + vec3(0.0085, 0.0048, 0.0026);
    col = col * T + mix(uHaze, horizon, smoothstep(180.0, 1500.0, dist)) * (1.0 - T);
    // mist lying in the folds beyond the town, so each ridge stands clear
    vec3 wp = uCamPos + rd * dist;
    float pool = exp(-max(wp.y - 6.0, 0.0) / 17.0) * smoothstep(560.0, 1000.0, length(wp.xz + vec2(0.0, 60.0))) * smoothstep(700.0, 1200.0, dist);
    pool *= 0.8 + 0.2 * sin(wp.x * 0.011 + sin(wp.z * 0.017) * 2.0);
    col = mix(col, horizon * 1.06 + vec3(0.0016, 0.0017, 0.0028), pool * 0.62);
  }
  // lantern light scattering in the wet air
  for (int i = 0; i < 24; i++) {
    if (i >= uAirN) break;
    vec3 oc = uAirPos[i].xyz - uCamPos;
    float t0 = dot(oc, rd);
    float h = sqrt(max(dot(oc, oc) - t0 * t0, 0.006));
    if (h > 14.0) continue;
    float tmax = min(dist, 400.0);
    float I = (atan((tmax - t0) / h) + atan(t0 / h)) / h;
    vec3 cp = uCamPos + rd * clamp(t0, 0.0, tmax);
    vec3 ld = normalize(cp - uAirPos[i].xyz);
    float cone = mix(1.0, 0.3, smoothstep(0.15, 0.85, ld.y));
    if (uAirPos[i].w > 0.5) {
      // shafts between the lantern's corner posts
      float az = atan(ld.z, ld.x);
      float post = smoothstep(0.78, 0.98, abs(cos(2.0 * az)) < 0.5 ? abs(sin(2.0 * az)) : 0.0);
      cone *= 1.0 - post * 0.55 * smoothstep(0.9, 0.5, abs(ld.y));
    }
    col += uAirCol[i].rgb * (I * cone * smoothstep(14.0, 6.0, h));
  }
  o = vec4(col, 1.0);
}
`;

export function makeLighting(shared) {
  const gbufU = () => ({ uG0: { value: null }, uG1: { value: null }, uG2: { value: null }, uDepth: { value: null } });
  const probeU = () => ({
    uProbeR: { value: shared.probes.r }, uProbeG: { value: shared.probes.g }, uProbeB: { value: shared.probes.b }, uProbeSky: { value: shared.probes.sky },
  });
  const vec4s = (n) => ({ value: Array.from({ length: n }, () => new THREE.Vector4()) });
  const stat = new Pass(STATIC_FRAG, {
    ...cameraUniforms(), ...gbufU(), ...probeU(),
    uLightData: { value: shared.lights.dataTex }, uLightGrid: { value: shared.lights.gridTex }, uShadow: { value: shared.shadow },
    uRefl: { value: null }, uHasRefl: { value: 0 }, uReflK: { value: 1 }, uSky: { value: new THREE.Vector3(...shared.sky) }, uSeed: { value: 0 }, uAO: { value: 1 },
  });
  const bolt = new Pass(BOLT_LIGHT_FRAG, {
    ...cameraUniforms(), ...gbufU(), ...probeU(),
    uBvh: { value: shared.bvh.nodes }, uTris: { value: shared.bvh.tris },
    uBoltPos: vec4s(16), uBoltCol: vec4s(16), uBoltN: { value: 0 }, uShadows: { value: 1 }, uFlashSky: { value: new THREE.Vector3() }, uLead: { value: new THREE.Vector3() },
  }, { blending: 'add' });
  const cloud = new Pass(CLOUD_FRAG, {
    ...cameraUniforms(), uNoise3: { value: shared.noise3 }, uTimeS: { value: 0 }, uSky: { value: new THREE.Vector3(...shared.sky) },
    uCloudPos: vec4s(8), uCloudCol: vec4s(8), uSteps: { value: 32 }, uSeed: { value: 0 },
  });
  const atmos = new Pass(ATMOS_FRAG, {
    ...cameraUniforms(), uColor: { value: null }, uDepth: { value: null }, uCloud: { value: null },
    uAirPos: vec4s(24), uAirCol: vec4s(24), uAirN: { value: 0 }, uHaze: { value: new THREE.Vector3() }, uSigma: { value: 0.0008 }, uSky: { value: new THREE.Vector3(...shared.sky) },
  });
  // static lantern airlight list
  const air = shared.lights.shadowed.filter((l) => l.kind !== 'flood').slice(0, 24);
  atmos.uniforms.uAirN.value = air.length;
  air.forEach((l, i) => {
    const k = (l.kind === 'cat' || l.kind === 'bike' ? 0.0003 : 0.0014) * l.intensity;
    atmos.uniforms.uAirPos.value[i].set(l.p[0], l.p[1], l.p[2], l.kind === 'post' || l.kind === 'wall' ? 1 : 0);
    atmos.uniforms.uAirCol.value[i].set(l.color[0] * k, l.color[1] * k, l.color[2] * k, 0);
  });
  return { stat, bolt, cloud, atmos };
}
