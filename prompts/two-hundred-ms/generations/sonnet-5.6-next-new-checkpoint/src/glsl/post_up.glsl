precision highp float;
uniform sampler2D tSrc, tBase;
uniform vec2 uTexel;
uniform float uMix;
out vec4 o;
void main() {
  vec2 uv = gl_FragCoord.xy / vec2(textureSize(tBase, 0));
  vec2 t = uTexel;
  vec3 s = texture(tSrc, uv).rgb * 4.0;
  s += (texture(tSrc, uv + vec2(t.x, 0.0)).rgb + texture(tSrc, uv - vec2(t.x, 0.0)).rgb + texture(tSrc, uv + vec2(0.0, t.y)).rgb + texture(tSrc, uv - vec2(0.0, t.y)).rgb) * 2.0;
  s += texture(tSrc, uv + t).rgb + texture(tSrc, uv - t).rgb + texture(tSrc, uv + vec2(t.x, -t.y)).rgb + texture(tSrc, uv + vec2(-t.x, t.y)).rgb;
  s /= 16.0;
  o = vec4(mix(texture(tBase, uv).rgb, s, uMix), 1.0);
}
