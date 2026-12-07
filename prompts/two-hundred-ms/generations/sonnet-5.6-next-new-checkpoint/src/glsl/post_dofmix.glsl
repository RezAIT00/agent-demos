precision highp float;
uniform sampler2D tHdr, tBlur;
uniform float uAperture, uMaxR;
out vec4 o;
void main() {
  ivec2 ip = ivec2(gl_FragCoord.xy);
  vec4 s = texelFetch(tHdr, ip, 0);
  vec2 uv = gl_FragCoord.xy / vec2(textureSize(tHdr, 0));
  vec2 bt = 1.0 / vec2(textureSize(tBlur, 0));
  // small tent filter on the half-resolution blur
  vec4 b = (texture(tBlur, uv + vec2(-0.5, -0.5) * bt) + texture(tBlur, uv + vec2(0.5, -0.5) * bt)
          + texture(tBlur, uv + vec2(-0.5, 0.5) * bt) + texture(tBlur, uv + vec2(0.5, 0.5) * bt)) * 0.25;
  float c = min(abs(uAperture * 0.5 * (1.0 - 1.0 / max(s.a, 0.02))), uMaxR);
  float f = max(smoothstep(0.8, 3.0, c), b.a);
  o = vec4(mix(s.rgb, b.rgb, f), s.a);
}
