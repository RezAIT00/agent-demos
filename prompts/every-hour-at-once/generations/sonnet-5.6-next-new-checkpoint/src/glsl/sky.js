// The sky follows the camera's hour; the cloud sea below takes the colour of each wedge.
import { PRELUDE, WEDGE_DATA, NOISE } from './common.js';
import { VIEWPOS } from './deferred.js';

export const CLOUD_TOP = -540;
export const CLOUD_BOTTOM = -960;

export const CLOUDS_FS = PRELUDE + /* glsl */`
uniform sampler3D uNoise3;
uniform float uTime;
uniform vec2 uSkyK;     // wedge indices blended by the camera
uniform float uSkyMix;
uniform int uSteps;
uniform float uCloudOn;
in vec2 vUv;
out vec4 o;
` + WEDGE_DATA + NOISE + VIEWPOS + /* glsl */`
float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }

const float TOP = ${CLOUD_TOP}.0, BOT = ${CLOUD_BOTTOM}.0;

// rolling tops of a sea of clouds; drift repeats exactly every 100 s
float density(vec3 p, bool detail) {
  float drift = uTime / 100.0;
  // the sea of cloud swirls on a closed path, so the loop has no seam
  vec2 q = p.xz / 4200.0 + 0.04 * vec2(sin(TAU * drift), cos(TAU * drift));
  float big = texture(uNoise3, vec3(q.x, 0.31, q.y)).r;
  float mid = texture(uNoise3, vec3(q.x * 3.1 + 0.2, 0.67, q.y * 3.1 + 0.03 * sin(TAU * drift + 1.7))).r;
  float top = mix(BOT + 120.0, TOP, SAT(big * 1.25 - 0.1)) + (mid - 0.5) * 150.0;
  float d = SAT((top - p.y) / 70.0);
  if (d <= 0.0) return 0.0;
  if (detail) {
    float e = texture(uNoise3, p / 620.0 + vec3(drift, 0.0, drift * 0.0)).g;
    float f = texture(uNoise3, p / 210.0 + vec3(0.0, drift, 0.0)).g;
    d = SAT(d - (1.0 - e) * 0.42 - (1.0 - f) * 0.16 + 0.16);
  }
  d *= smoothstep(BOT, BOT + 90.0, p.y);
  return d;
}

struct Light { vec3 lit; vec3 dark; vec3 dir; float night; };
Light wedgeLight(vec3 p) {
  float a = atan(p.x, -p.z) / TAU * 24.0;
  a = mod(a + 24.0, 24.0);
  float i0 = floor(a);
  float f = smoothstep(0.12, 0.88, a - i0);
  int k0 = int(i0) % 24, k1 = (k0 + 1) % 24;
  Light l;
  l.lit = mix(WD(11, k0).rgb, WD(11, k1).rgb, f);
  l.dark = mix(WD(12, k0).rgb, WD(12, k1).rgb, f);
  l.dir = normalize(mix(WD(3, k0).xyz, WD(3, k1).xyz, f) + vec3(0.0, 0.25, 0.0));
  l.night = mix(WD(12, k0).w, WD(12, k1).w, f);
  return l;
}

void main() {
  vec3 vr = viewRay(vUv);
  vec3 rd = normalize(mat3(uCamWorld) * vr);
  vec3 ro = uCamPos;
  o = vec4(0.0, 0.0, 0.0, 1.0);
  if (uCloudOn < 0.5) return;
  float t0, t1;
  if (abs(rd.y) < 1e-4) return;
  float ta = (TOP + 80.0 - ro.y) / rd.y, tb = (BOT - ro.y) / rd.y;
  t0 = max(0.0, min(ta, tb)); t1 = max(ta, tb);
  if (t1 <= 0.0) return;
  t0 = min(t0, 90000.0);
  t1 = min(t1, t0 + 5200.0);
  int steps = uSteps;
  float dt = (t1 - t0) / float(steps);
  float t = t0 + dt * ign(gl_FragCoord.xy);
  float T = 1.0;
  vec3 C = vec3(0.0);
  float mid = 0.0, wsum = 0.0;
  for (int i = 0; i < 72; i++) {
    if (i >= steps || T < 0.02) break;
    vec3 p = ro + rd * t;
    float d = density(p, t < 22000.0);
    if (d > 0.002) {
      Light l = wedgeLight(p);
      float d2 = density(p + l.dir * 85.0, false);
      float d3 = density(p + l.dir * 220.0, false);
      float sunT = exp(-(d2 * 1.6 + d3 * 1.1));
      float h = SAT((p.y - BOT) / (TOP - BOT));
      float powder = 1.0 - exp(-d * 5.0);
      vec3 col = mix(l.dark, l.lit, SAT(sunT * (0.35 + 0.8 * h) * (0.75 + 0.35 * powder)));
      float fwd = pow(SAT(dot(rd, l.dir)), 6.0);
      col += l.lit * fwd * sunT * 0.35;
      // the disc shades the clouds beneath it, and at night spills its own warm light on them
      float r = length(p.xz);
      float under = 1.0 - smoothstep(2250.0, 3150.0, r);
      col *= 1.0 - 0.34 * under * (1.0 - l.night * 0.5);
      // directly beneath the disc almost no sky is left: the gaps read as deep slots
      col *= 1.0 - 0.72 * (1.0 - smoothstep(2050.0, 2650.0, r));
      float rim = exp(-pow((r - 2300.0) / 650.0, 2.0)) * smoothstep(0.35, 0.8, h);
      col += vec3(0.13, 0.068, 0.028) * rim * l.night * 0.55;
      float a = 1.0 - exp(-d * dt * 0.012);
      C += T * a * col;
      mid += t * T * a; wsum += T * a;
      T *= 1.0 - a;
    }
    t += dt;
  }
  float alpha = 1.0 - T;
  if (wsum > 0.0) {
    float dist = mid / wsum;
    // aerial perspective into the camera's own horizon
    vec3 hd = normalize(vec3(rd.x, 0.012, rd.z));
    vec3 hz = mix(skyTabSample(int(uSkyK.x), hd), skyTabSample(int(uSkyK.y), hd), uSkyMix);
    float fog = 1.0 - exp(-max(0.0, dist - 5000.0) / 30000.0);
    C = mix(C, hz * alpha, fog);
  }
  o = vec4(C, 1.0 - alpha);
}
`;

export const SKY_FS = PRELUDE + /* glsl */`
uniform sampler2D tDepth;
uniform sampler2D tClouds;
uniform float uTime;
uniform vec2 uSkyK;
uniform float uSkyMix;
uniform vec3 uSunDir;
uniform vec3 uSunCol;
uniform vec3 uMoonDir;
uniform float uMoonAmt;
uniform float uMoonIllum;
uniform vec3 uMoonSunAxis;
uniform float uStars;
uniform float uCirrus;
uniform vec3 uCirrusLit;
uniform vec3 uCirrusShade;
in vec2 vUv;
out vec4 o;
` + WEDGE_DATA + NOISE + VIEWPOS + /* glsl */`
void main() {
  if (texture(tDepth, vUv).r > 0.0) discard;
  vec3 rd = normalize(mat3(uCamWorld) * viewRay(vUv));
  vec3 dsky = vec3(rd.x, max(rd.y, 0.0), rd.z);
  dsky = normalize(dsky);
  vec3 col = mix(skyTabSample(int(uSkyK.x), dsky), skyTabSample(int(uSkyK.y), dsky), uSkyMix);
  vec4 cl = texture(tClouds, vUv);

  if (rd.y > -0.02) {
    // stars
    if (uStars > 0.01) {
      vec2 sp = vec2(atan(rd.z, rd.x) * 380.0, asin(clamp(rd.y, -1.0, 1.0)) * 380.0);
      vec2 i = floor(sp);
      vec3 h = hash32(i);
      if (h.x > 0.985) {
        vec2 f = fract(sp) - 0.2 - 0.6 * h.yz;
        float s = exp(-dot(f, f) * 38.0) * pow((h.x - 0.985) / 0.015, 2.0);
        float tw = 0.8 + 0.2 * sin(TAU * uTime * (0.7 + floor(h.y * 5.0) * 0.01 * 20.0) + h.z * 40.0);
        col += mix(vec3(0.75, 0.84, 1.0), vec3(1.0, 0.86, 0.7), h.z) * s * tw * uStars * 0.9 * smoothstep(0.02, 0.2, rd.y);
      }
    }
    // the moon, waxing gibbous, lit from the sun's side
    if (uMoonAmt > 0.001) {
      float ang = acos(clamp(dot(rd, uMoonDir), -1.0, 1.0));
      const float R = 0.0085;
      vec3 right = normalize(cross(uMoonDir, vec3(0.0, 1.0, 0.0)));
      vec3 up = cross(right, uMoonDir);
      vec2 q = vec2(dot(rd, right), dot(rd, up)) / R;
      float r2 = dot(q, q);
      if (r2 < 1.0 && dot(rd, uMoonDir) > 0.0) {
        float z = sqrt(1.0 - r2);
        vec3 n = vec3(q, z);
        // phase: the light direction in the moon's own frame
        float phase = acos(clamp(2.0 * uMoonIllum - 1.0, -1.0, 1.0));
        vec2 axis = normalize(vec2(dot(uMoonSunAxis, right), dot(uMoonSunAxis, up)) + 1e-5);
        vec3 l = vec3(axis * sin(phase), cos(phase));
        float lit = smoothstep(-0.04, 0.12, dot(n, l));
        float maria = noiseT(q * 0.19 + 0.37).r * 0.6 + noiseT(q * 0.53).g * 0.4;
        float craters = noiseT(q * 0.9 + 0.1).g;
        float alb = mix(0.52, 1.0, smoothstep(0.38, 0.62, maria)) * (0.85 + 0.3 * craters);
        col = col * 0.15 + vec3(0.92, 0.93, 0.88) * alb * (lit * 1.15 + 0.025) * uMoonAmt * (0.8 + 0.2 * z);
      } else {
        col += vec3(0.35, 0.44, 0.65) * uMoonAmt * 0.035 * exp(-ang * 38.0) + vec3(0.2, 0.26, 0.4) * uMoonAmt * 0.012 * exp(-ang * 8.0);
      }
    }
    // the sun
    float cs = dot(rd, uSunDir);
    float sang = acos(clamp(cs, -1.0, 1.0));
    float disc = 1.0 - smoothstep(0.0062, 0.0078, sang);
    col += uSunCol * (disc * 22.0 + exp(-sang * 95.0) * 1.6 + exp(-sang * 17.0) * 0.17);
    // high streaks of cloud, catching the colour of the hour
    if (uCirrus > 0.01 && rd.y > 0.004) {
      vec2 p = rd.xz / (rd.y + 0.055);
      float drift = uTime / 100.0;
      float n = noiseT(vec2(p.x * 0.055 + p.y * 0.012 + drift, p.y * 0.21)).r;
      float n2 = noiseT(vec2(p.x * 0.17, p.y * 0.62) + drift).g;
      float n3 = noiseT(p * 0.037 + 0.4).b;
      float c = smoothstep(0.5, 0.88, n * 0.75 + n2 * 0.3 + (n3 - 0.5) * 0.5) * uCirrus;
      c *= smoothstep(0.004, 0.09, rd.y);
      float fwd = pow(SAT(cs), 5.0);
      vec3 cc = mix(uCirrusShade, uCirrusLit, SAT(n2 * 1.4 - 0.2)) + uSunCol * fwd * 0.45;
      col = mix(col, cc, c * 0.8);
    }
  }
  col = col * cl.a + cl.rgb;
  o = vec4(col, 1.0);
}
`;
