precision highp float;
uniform sampler2D tHalf;
uniform vec2 uTexel;
uniform float uMaxR, uTaps;
out vec4 o;
void main() {
  vec2 uv = gl_FragCoord.xy * uTexel;
  vec4 c0 = texture(tHalf, uv);
  float r0 = abs(c0.a);
  // neighbourhood radius: the largest blur that could reach this pixel
  float reach = r0;
  for (int i = 0; i < 12; i++) {
    float a = float(i) * 0.5236 + 0.26;
    float rr = (i % 2 == 0 ? 0.5 : 0.95) * uMaxR;
    vec4 s = texture(tHalf, uv + vec2(cos(a), sin(a)) * rr * uTexel);
    if (s.a < 0.0 && -s.a >= rr * 0.8) reach = max(reach, -s.a);
  }
  reach = min(max(reach, 0.75), uMaxR);
  vec3 sum = c0.rgb; float w = 1.0, nearW = 0.0;
  int taps = int(uTaps);
  for (int i = 1; i <= taps; i++) {
    float fi = float(i);
    float r = sqrt(fi / float(taps)) * reach;
    float a = fi * 2.39996323;
    vec4 s = texture(tHalf, uv + vec2(cos(a), sin(a)) * r * uTexel);
    float sr = abs(s.a);
    // samples behind the centre may not bleed further than the centre's own blur
    if (s.a > c0.a) sr = min(sr, r0 * 1.5 + 0.5);
    float m = smoothstep(r - 0.75, r + 0.75, sr);
    sum += mix(sum / w, s.rgb, m); w += 1.0;
    if (s.a < 0.0) nearW += m * step(1.5, sr);
  }
  o = vec4(sum / w, clamp(nearW / float(taps) * 2.5, 0.0, 1.0));
}
