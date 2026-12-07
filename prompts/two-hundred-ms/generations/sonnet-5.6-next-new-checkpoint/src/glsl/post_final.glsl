precision highp float;
uniform sampler2D tLdr, tText;
uniform vec2 uSrc, uDst;
uniform float uFrame, uGrain, uSharp;
out vec4 o;

float h3(vec3 p3) { p3 = fract(p3 * 0.1031); p3 += dot(p3, p3.zyx + 31.32); return fract((p3.x + p3.y) * p3.z); }

float mitchell(float x) {
  x = abs(x);
  const float B = 0.3333, C = 0.3333;
  if (x < 1.0) return ((12.0 - 9.0 * B - 6.0 * C) * x * x * x + (-18.0 + 12.0 * B + 6.0 * C) * x * x + (6.0 - 2.0 * B)) / 6.0;
  if (x < 2.0) return ((-B - 6.0 * C) * x * x * x + (6.0 * B + 30.0 * C) * x * x + (-12.0 * B - 48.0 * C) * x + (8.0 * B + 24.0 * C)) / 6.0;
  return 0.0;
}

vec3 resample(vec2 fc) {
  vec2 scale = uSrc / uDst;
  vec2 c = fc * scale;                       // source pixel coordinates of this output pixel centre
  float k = max(scale.x, 1.0);               // widen the kernel when shrinking
  int r = int(ceil(1.6 * k));
  ivec2 base = ivec2(floor(c - 0.5));
  vec3 sum = vec3(0.0); float w = 0.0;
  ivec2 mx = ivec2(uSrc) - 1;
  for (int y = -r + 1; y <= r; y++) {
    float wy = mitchell((float(base.y + y) + 0.5 - c.y) / (k * 0.9));
    if (wy == 0.0) continue;
    for (int x = -r + 1; x <= r; x++) {
      float wx = mitchell((float(base.x + x) + 0.5 - c.x) / (k * 0.9));
      if (wx == 0.0) continue;
      sum += texelFetch(tLdr, clamp(base + ivec2(x, y), ivec2(0), mx), 0).rgb * wx * wy;
      w += wx * wy;
    }
  }
  return sum / w;
}

void main() {
  vec2 uv = gl_FragCoord.xy / uDst;
  vec3 c;
  if (abs(uSrc.x - uDst.x) < 0.5) c = texelFetch(tLdr, ivec2(gl_FragCoord.xy), 0).rgb;
  else c = resample(gl_FragCoord.xy);
  if (uSharp > 0.0) {
    vec2 t = 1.0 / uSrc;
    vec3 n = (texture(tLdr, uv + vec2(t.x, 0.0)).rgb + texture(tLdr, uv - vec2(t.x, 0.0)).rgb + texture(tLdr, uv + vec2(0.0, t.y)).rgb + texture(tLdr, uv - vec2(0.0, t.y)).rgb) * 0.25;
    c = max(c + (c - n) * uSharp, 0.0);
  }
  // fine film grain, strongest in the mid shadows, new each frame but fully deterministic
  vec2 gp = floor(gl_FragCoord.xy * (1920.0 / uDst.x));
  float n1 = h3(vec3(gp, mod(uFrame, 977.0))), n2 = h3(vec3(gp + 17.0, mod(uFrame, 983.0) + 5.0));
  float n3 = h3(vec3(floor(gp * 0.5), mod(uFrame, 971.0) + 11.0));
  float grain = (n1 + n2 - 1.0) * 0.7 + (n3 - 0.5) * 0.45;
  float luma = dot(c, vec3(0.299, 0.587, 0.114));
  float amp = uGrain * mix(0.022, 0.008, smoothstep(0.15, 0.75, luma)) * (0.35 + 0.65 * smoothstep(0.0, 0.12, luma));
  c += grain * amp;
  vec4 txt = texture(tText, uv);
  c = c * (1.0 - txt.a) + txt.rgb;
  c += (h3(vec3(gl_FragCoord.xy, 3.0 + mod(uFrame, 64.0))) - 0.5) / 255.0;
  o = vec4(clamp(c, 0.0, 1.0), 1.0);
}
