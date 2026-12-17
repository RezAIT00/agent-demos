struct P { a: vec4f, b: vec4f };
@group(0) @binding(0) var<uniform> p: P;
@group(0) @binding(1) var s: sampler;
@group(0) @binding(2) var t0: texture_2d<f32>;
@group(0) @binding(3) var t1: texture_2d<f32>;
struct FV { @builtin(position) pos: vec4f, @location(0) uv: vec2f };
@vertex fn vs(@builtin(vertex_index) i: u32) -> FV { let q = vec2f(f32((i << 1u) & 2u), f32(i & 2u)); return FV(vec4f(q * 2.0 - 1.0, 0.0, 1.0), vec2f(q.x, 1.0 - q.y)); }
@fragment fn add(i: FV) -> @location(0) vec4f { let c = textureLoad(t0, vec2i(i.pos.xy), 0).rgb; return vec4f(min(max(c, vec3f(0)), vec3f(60.0)) * p.a.x, 1.0); }
@fragment fn copy(i: FV) -> @location(0) vec4f { return textureSampleLevel(t0, s, i.uv, 0.0); }
@fragment fn down(i: FV) -> @location(0) vec4f { let e = p.a.xy; var c = vec3f(0); var w = 0.0; for (var y = -1; y <= 1; y++) { for (var x = -1; x <= 1; x++) { let k = textureSampleLevel(t0, s, i.uv + vec2f(f32(x), f32(y)) * e * 1.0, 0.0).rgb; let g = exp(-f32(x * x + y * y) * .6) / (1.0 + p.a.z * max(k.r, max(k.g, k.b))); c += k * g; w += g; } } return vec4f(c / w, 1); }
@fragment fn up(i: FV) -> @location(0) vec4f { let e = p.a.xy; var c = vec3f(0); for (var y = -1; y <= 1; y++) { for (var x = -1; x <= 1; x++) { c += textureSampleLevel(t0, s, i.uv + vec2f(f32(x), f32(y)) * e, 0.0).rgb * (2.0 - abs(f32(x))) * (2.0 - abs(f32(y))) / 16.0; } } return vec4f(c * p.a.z, 1); }
fn film(x0: vec3f) -> vec3f { // filmic curve applied partly per channel and partly on the brightest channel, so blues stay blue
  let x = max(x0, vec3f(0)); let f = (x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14); let m = max(x.r, max(x.g, x.b)) + 1e-5; let fm = (m * (2.51 * m + .03)) / (m * (2.43 * m + .59) + .14); let h = x / m * fm; let de = smoothstep(.65, 1.0, fm); return clamp(mix(mix(h, f, .55), vec3f(fm), de * .12), vec3f(0), vec3f(1)); }
fn h31(q: vec3f) -> f32 { var a = fract(q * .1031); a += dot(a, a.zyx + 31.32); return fract((a.x + a.y) * a.z); }
fn look(uv: vec2f) -> vec3f { var c = textureSampleLevel(t0, s, uv, 0.0).rgb; let b = textureSampleLevel(t1, s, uv, 0.0).rgb / 4.1; c = mix(c, b, p.a.y); let q = uv - .5; c *= 1.0 - dot(q * vec2f(1.0, .8), q * vec2f(1.0, .8)) * .42; return c * p.a.x; }
@fragment fn final_(i: FV) -> @location(0) vec4f { // p.a = exposure, bloom, resolution (lines), seed
  let res = p.b.xy; var c: vec3f; let lines = p.a.z; if (lines < res.y * .999) { let cell = res.y / max(lines, 1.0); let o = floor(i.pos.xy / cell) * cell; c = vec3f(0); for (var y = 0; y < 5; y++) { for (var x = 0; x < 5; x++) { c += film(look((o + (vec2f(f32(x), f32(y)) + .5) / 5.0 * cell) / res)); } } c /= 25.0; } else { c = film(look(i.uv)); }
  c = pow(c, vec3f(1.0 / 2.2)); c = mix(vec3f(dot(c, vec3f(.3, .59, .11))), c, 1.0 + p.b.z); c = mix(c, c * c * (3.0 - 2.0 * c), .62); c = max(c - .012, vec3f(0)) * 1.012; if (lines >= res.y * .999) { c += (h31(vec3f(i.pos.xy, p.a.w)) - .5) * .012; } return vec4f(clamp(c, vec3f(0), vec3f(1)), 1); }
