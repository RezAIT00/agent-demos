// D2 shared GLSL: hashes, value noise, fbm. All names are prefixed sk_ to avoid clashing with three.js built-ins.
export const NOISE_GLSL = /* glsl */ `
float sk_h13(vec3 p3){ p3 = fract(p3 * .1031); p3 += dot(p3, p3.zyx + 31.32); return fract((p3.x + p3.y) * p3.z); }
vec3  sk_h33(vec3 p3){ p3 = fract(p3 * vec3(.1031, .1030, .0973)); p3 += dot(p3, p3.yxz + 33.33); return fract((p3.xxy + p3.yxx) * p3.zyx); }
float sk_h12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float sk_noise(vec3 p){
  vec3 i = floor(p); vec3 f = fract(p); f = f*f*f*(f*(f*6.0-15.0)+10.0);
  float a = sk_h13(i),                 b = sk_h13(i + vec3(1,0,0));
  float c = sk_h13(i + vec3(0,1,0)),   d = sk_h13(i + vec3(1,1,0));
  float e = sk_h13(i + vec3(0,0,1)),   g = sk_h13(i + vec3(1,0,1));
  float h = sk_h13(i + vec3(0,1,1)),   k = sk_h13(i + vec3(1,1,1));
  return mix(mix(mix(a,b,f.x), mix(c,d,f.x), f.y), mix(mix(e,g,f.x), mix(h,k,f.x), f.y), f.z);
}
const mat3 SK_M = mat3(0.00, 0.80, 0.60, -0.80, 0.36, -0.48, -0.60, -0.48, 0.64);
float sk_fbm(vec3 p, int oct){
  float a = 0.5, s = 0.0, n = 0.0;
  for (int i = 0; i < 8; i++) { if (i >= oct) break; s += a * sk_noise(p); n += a; p = SK_M * p * 2.02 + 0.37; a *= 0.5; }
  return s / n;
}
float sk_cell(vec3 p){
  vec3 i = floor(p), f = fract(p); float m = 1.0;
  for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec3 g = vec3(float(x), float(y), float(z)); vec3 o = sk_h33(i + g); vec3 r = g + o - f; m = min(m, dot(r, r));
  }
  return sqrt(m);
}
`;

/** unit icosphere-ish helper is built in JS (three). This file only holds GLSL. */
