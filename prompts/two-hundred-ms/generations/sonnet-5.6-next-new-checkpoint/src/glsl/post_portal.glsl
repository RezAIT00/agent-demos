precision highp float;
// Show scene B through a physical opening that belongs to scene A (camera-space disc or rectangle).
uniform sampler2D tA, tB;
uniform vec2 uRes, uRect;
uniform vec3 uC, uN, uTx, uTy;
uniform float uRad, uShape, uTanFov;
out vec4 o;
void main() {
  vec2 uv = gl_FragCoord.xy / uRes;
  vec2 p = (gl_FragCoord.xy - 0.5 * uRes) / (0.5 * uRes.y);
  vec3 rd = normalize(vec3(p * uTanFov, 1.0));
  vec3 n = normalize(uN);
  float den = dot(rd, n);
  float dist = dot(uC, n);
  float m = 0.0;
  if (abs(den) > 1e-5) {
    float t = dist / den;
    if (t > 0.0) {
      vec3 q = rd * t - uC;
      float px = 2.0 * uTanFov * t / uRes.y;
      if (uShape < 0.5) {
        m = 1.0 - smoothstep(uRad - px, uRad + px, length(q));
      } else {
        vec2 d = abs(vec2(dot(q, normalize(uTx)), dot(q, normalize(uTy)))) - uRect;
        m = 1.0 - smoothstep(-px, px, max(d.x, d.y));
      }
    }
  }
  if (uC.z <= 0.0 && uShape < 0.5) m = 1.0; // the lens has passed through the disc
  o = mix(texture(tA, uv), texture(tB, uv), m);
}
