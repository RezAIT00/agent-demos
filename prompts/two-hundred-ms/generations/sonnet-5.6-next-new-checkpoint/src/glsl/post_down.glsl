precision highp float;
uniform sampler2D tSrc;
uniform vec2 uTexel;
uniform float uKaris;
out vec4 o;
float kw(vec3 c) { return 1.0 / (1.0 + dot(c, vec3(0.2126, 0.7152, 0.0722)) * 0.25); }
void main() {
  vec2 uv = gl_FragCoord.xy * 2.0 * uTexel;
  vec2 t = uTexel;
  vec3 a = texture(tSrc, uv + t * vec2(-2, 2)).rgb, b = texture(tSrc, uv + t * vec2(0, 2)).rgb, c = texture(tSrc, uv + t * vec2(2, 2)).rgb;
  vec3 d = texture(tSrc, uv + t * vec2(-2, 0)).rgb, e = texture(tSrc, uv).rgb, f = texture(tSrc, uv + t * vec2(2, 0)).rgb;
  vec3 g = texture(tSrc, uv + t * vec2(-2, -2)).rgb, h = texture(tSrc, uv + t * vec2(0, -2)).rgb, i = texture(tSrc, uv + t * vec2(2, -2)).rgb;
  vec3 j = texture(tSrc, uv + t * vec2(-1, 1)).rgb, k = texture(tSrc, uv + t * vec2(1, 1)).rgb;
  vec3 l = texture(tSrc, uv + t * vec2(-1, -1)).rgb, m = texture(tSrc, uv + t * vec2(1, -1)).rgb;
  vec3 q0 = (j + k + l + m) * 0.25, q1 = (a + b + d + e) * 0.25, q2 = (b + c + e + f) * 0.25, q3 = (d + e + g + h) * 0.25, q4 = (e + f + h + i) * 0.25;
  vec3 r;
  if (uKaris > 0.5) {
    float w0 = 0.5 * kw(q0), w1 = 0.125 * kw(q1), w2 = 0.125 * kw(q2), w3 = 0.125 * kw(q3), w4 = 0.125 * kw(q4);
    r = (q0 * w0 + q1 * w1 + q2 * w2 + q3 * w3 + q4 * w4) / (w0 + w1 + w2 + w3 + w4);
  } else {
    r = q0 * 0.5 + (q1 + q2 + q3 + q4) * 0.125;
  }
  o = vec4(r, 1.0);
}
