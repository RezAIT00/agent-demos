precision highp float;
uniform sampler2D tHdr, tBloom;
uniform float uExposure, uBloom, uSat, uContrast, uVig, uFade;
uniform vec3 uTint;
uniform vec2 uRes;
out vec4 o;

// AgX (Troy Sobotka), minimal polynomial fit, with a gentle look transform.
vec3 agxContrast(vec3 x) {
  vec3 x2 = x * x, x4 = x2 * x2;
  return 15.5 * x4 * x2 - 40.14 * x4 * x + 31.96 * x4 - 6.868 * x2 * x + 0.4298 * x2 + 0.1191 * x - 0.00232;
}
vec3 agx(vec3 v) {
  const mat3 m = mat3(0.842479062253094, 0.0423282422610123, 0.0423756549057051,
                      0.0784335999999992, 0.878468636469772, 0.0784336,
                      0.0792237451477643, 0.0791661274605434, 0.879142973793104);
  const float lo = -12.47393, hi = 4.026069;
  v = m * max(v, 0.0);
  v = clamp(log2(max(v, 1e-10)), lo, hi);
  v = (v - lo) / (hi - lo);
  return agxContrast(v);
}
vec3 agxEotf(vec3 v) {
  const mat3 mi = mat3(1.19687900512017, -0.0528968517574562, -0.0529716355144438,
                       -0.0980208811401368, 1.15190312639708, -0.0980434501171241,
                       -0.0990297440797205, -0.0989611768448433, 1.15107367264116);
  v = mi * v;
  return pow(max(v, 0.0), vec3(2.2));
}
vec3 srgb(vec3 c) { return mix(c * 12.92, 1.055 * pow(max(c, 0.0), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }

void main() {
  vec2 uv = gl_FragCoord.xy / uRes;
  vec3 c = texture(tHdr, uv).rgb;
  vec3 b = texture(tBloom, uv).rgb;
  c = mix(c, b, uBloom) * uExposure * uTint;
  // natural lens vignetting, applied to light before the film curve
  vec2 p = (uv - 0.5) * vec2(uRes.x / uRes.y, 1.0);
  c *= 1.0 - uVig * smoothstep(0.25, 1.15, length(p));
  vec3 v = agx(c);
  // look: contrast around mid grey and saturation, in AgX log space
  float l = dot(v, vec3(0.2126, 0.7152, 0.0722));
  v = pow(max(v, 0.0), vec3(1.0 + 0.22 * uContrast));
  float l2 = dot(v, vec3(0.2126, 0.7152, 0.0722));
  v = l2 + (v - l2) * (1.12 * uSat);
  v = agxEotf(v);
  o = vec4(clamp(srgb(v), 0.0, 1.0) * uFade, 1.0);
}
