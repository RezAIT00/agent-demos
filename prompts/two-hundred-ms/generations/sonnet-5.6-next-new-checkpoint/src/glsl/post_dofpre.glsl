precision highp float;
uniform sampler2D tHdr;
uniform vec2 uTexel;
uniform float uAperture, uMaxR;
out vec4 o;
void main() {
  vec2 uv = gl_FragCoord.xy * 2.0 * uTexel;
  vec3 col = vec3(0.0); float coc = 0.0, wsum = 0.0, zmin = 1e9;
  for (int i = 0; i < 4; i++) {
    vec2 off = vec2(float(i & 1) - 0.5, float(i >> 1) - 0.5) * uTexel;
    vec4 s = texture(tHdr, uv + off);
    float c = clamp(uAperture * (1.0 - 1.0 / max(s.a, 0.02)), -uMaxR, uMaxR);
    float w = 1.0 / (1.0 + max(max(s.r, s.g), s.b) * 0.02);
    col += s.rgb * w; wsum += w;
    if (s.a < zmin) { zmin = s.a; coc = c; }
  }
  o = vec4(col / wsum, coc);
}
