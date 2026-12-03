// Ray-marched engine exhaust. Runs inside the per-sample resolve pass, clipped by scene depth.
// Jittered per sample, so a handful of steps converges to a smooth volume over the frame.
import * as THREE from 'three';

export const MAX_ENGINES = 24;

export function noiseTexture3D(rand, size = 48) {
  const data = new Uint8Array(size * size * size);
  const cells = [6, 12, 24];
  const amp = [0.55, 0.3, 0.15];
  const grids = cells.map((c) => new Float32Array(c * c * c).map(() => rand()));
  const sm = (x) => x * x * (3 - 2 * x);
  for (let z = 0; z < size; z++)
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        let v = 0;
        for (let o = 0; o < 3; o++) {
          const c = cells[o], g = grids[o];
          const fx = (x / size) * c, fy = (y / size) * c, fz = (z / size) * c;
          const ix = fx | 0, iy = fy | 0, iz = fz | 0;
          const u = sm(fx - ix), w = sm(fy - iy), s = sm(fz - iz);
          const at = (i, j, k) => g[((k % c) * c + (j % c)) * c + (i % c)];
          const a = at(ix, iy, iz) * (1 - u) + at(ix + 1, iy, iz) * u;
          const b = at(ix, iy + 1, iz) * (1 - u) + at(ix + 1, iy + 1, iz) * u;
          const d = at(ix, iy, iz + 1) * (1 - u) + at(ix + 1, iy, iz + 1) * u;
          const e = at(ix, iy + 1, iz + 1) * (1 - u) + at(ix + 1, iy + 1, iz + 1) * u;
          v += amp[o] * ((a * (1 - w) + b * w) * (1 - s) + (d * (1 - w) + e * w) * s);
        }
        data[(z * size + y) * size + x] = Math.round(v * 255);
      }
  const t = new THREE.Data3DTexture(data, size, size, size);
  t.format = THREE.RedFormat;
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping;
  t.unpackAlignment = 1;
  t.needsUpdate = true;
  return t;
}

export function plumeUniforms(noise3D) {
  return {
    uCount: { value: 0 },
    uNozzle: { value: Array.from({ length: MAX_ENGINES }, () => new THREE.Vector4()) },
    uThrottle: { value: new Array(MAX_ENGINES).fill(0) },
    uAxis: { value: new THREE.Vector3(-1, 0, 0) },
    uPTime: { value: 0 },
    uBoost: { value: 1 },
    tNoise3: { value: noise3D },
  };
}

export const PLUME_GLSL = /* glsl */ `
#define MAXE ${MAX_ENGINES}
uniform int uCount;
uniform vec4 uNozzle[MAXE];
uniform float uThrottle[MAXE];
uniform vec3 uAxis;
uniform float uPTime, uBoost;
uniform highp sampler3D tNoise3;

vec3 marchPlume(int idx, vec3 ro, vec3 rd, float maxT, float jit){
  float th = uThrottle[idx];
  vec3 P = uNozzle[idx].xyz; float r0 = uNozzle[idx].w;
  vec3 A = uAxis;
  float L = r0 * (2.2 + 30.0 * pow(th, 1.35));
  float Rm = r0 * (1.8 + 1.9 * th);
  vec3 oc = ro - P;
  float dp = dot(rd, A), op = dot(oc, A);
  vec3 dq = rd - A*dp, oq = oc - A*op;
  float a = dot(dq,dq), b = dot(oq,dq), c = dot(oq,oq) - Rm*Rm;
  float h = b*b - a*c;
  if (h <= 0.0 || a < 1e-8) return vec3(0.0);
  h = sqrt(h);
  float t0 = (-b - h)/a, t1 = (-b + h)/a;
  if (abs(dp) > 1e-5) {
    float s0 = (0.0 - op)/dp, s1 = (L - op)/dp;
    t0 = max(t0, min(s0,s1)); t1 = min(t1, max(s0,s1));
  } else if (op < 0.0 || op > L) return vec3(0.0);
  t0 = max(t0, 0.0); t1 = min(t1, maxT);
  if (t1 <= t0) return vec3(0.0);
  const int STEPS = 26;
  float ds = (t1 - t0) / float(STEPS);
  vec3 sum = vec3(0.0);
  vec3 side = normalize(cross(A, vec3(0.0,1.0,0.0))), upv = cross(side, A);
  for (int i = 0; i < STEPS; i++) {
    float t = t0 + (float(i) + jit) * ds;
    vec3 p = oc + rd*t;
    float x = dot(p, A);
    vec3 q = p - A*x;
    float r = length(q);
    float k = x / L;
    vec3 nc = vec3(dot(q,side)/r0*0.30, dot(q,upv)/r0*0.30, x/r0*0.085 - uPTime*3.4 + float(idx)*0.37);
    float n = texture(tNoise3, nc).r;
    float n2 = texture(tNoise3, nc*2.7 + vec3(0.3, 0.1, -uPTime*4.1)).r;
    float turb = clamp((n*0.65 + n2*0.35 - 0.5) * 2.6 + 0.5, 0.0, 1.0);
    // inner jet with shock diamonds
    float rc = r0 * (0.52 - 0.28*k);
    float core = exp(-pow(r/rc, 2.0)*1.15) * exp(-x/(0.17*L + r0));
    float dia = pow(max(cos(6.28318 * x / (r0*2.1) - 0.4), 0.0), 10.0) * exp(-x/(r0*7.5)) * exp(-pow(r/(rc*0.7), 2.0));
    // outer sheath
    float rs = r0 * (0.80 + (0.5 + 1.4*th) * sqrt(max(k,0.0))) * (0.82 + 0.4*turb);
    float sheath = exp(-pow(r/rs, 2.0)*3.0) * exp(-k*2.6) * (1.0 - smoothstep(0.6, 1.0, k)) * (0.25 + 1.5*turb*turb);
    float head = smoothstep(0.0, r0*0.8, x);
    vec3 coreC = mix(vec3(0.85,0.95,1.0), vec3(0.28,0.6,1.0), clamp(k*3.2,0.0,1.0));
    vec3 sheathC = mix(vec3(0.16,0.46,1.0), vec3(0.30,0.14,0.80), clamp(k*1.7,0.0,1.0));
    vec3 e = coreC * (core*1.7*(0.2+1.6*turb) + dia*6.5) + sheathC * sheath * 0.5;
    // hot throat
    e += vec3(0.75,0.9,1.0) * exp(-x/(r0*0.3)) * exp(-pow(r/(r0*0.6),2.0)) * 2.0;
    sum += e * head;
  }
  return sum * (ds / r0) * (0.25 + 0.75*th) * smoothstep(0.0, 0.05, th) * uBoost;
}

vec3 plumes(vec3 ro, vec3 rd, float maxT, float jit){
  vec3 s = vec3(0.0);
  for (int i = 0; i < MAXE; i++) {
    if (i >= uCount) break;
    if (uThrottle[i] > 0.001) s += marchPlume(i, ro, rd, maxT, fract(jit + float(i)*0.618));
  }
  return s;
}
`;
