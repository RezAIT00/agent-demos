// ---------------------------------------------------------------- stroke lettering drawn from the SDF atlas
struct TI { rect: vec4f, uv: vec4f, col: vec4f, par: vec4f }  // par: weight(units), glow, rotation, kind
@group(0) @binding(0) var<storage, read> items: array<TI>;
@group(0) @binding(1) var tAtlas: texture_2d<f32>;
@group(0) @binding(2) var sLin: sampler;
struct VO { @builtin(position) pos: vec4f, @location(0) uv: vec2f, @location(1) local: vec2f, @location(2) @interpolate(flat) i: u32 }
const RES = vec2f(1920.0, 1080.0);
@vertex
fn vs(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> VO {
  let it = items[ii];
  let c = array<vec2f, 6>(vec2f(0, 0), vec2f(1, 0), vec2f(1, 1), vec2f(0, 0), vec2f(1, 1), vec2f(0, 1))[vi];
  var rect = it.rect;
  if (it.par.w > 0.5) { let m = 70.0; rect = vec4f(rect.x - m, rect.y - m, rect.z + 2.0 * m, rect.w + 2.0 * m); }
  let centre = rect.xy + rect.zw * 0.5;
  var p = (c - 0.5) * rect.zw;
  let a = it.par.z;
  p = vec2f(p.x * cos(a) - p.y * sin(a), p.x * sin(a) + p.y * cos(a)) + centre;
  var o: VO;
  o.pos = vec4f(p.x / RES.x * 2.0 - 1.0, 1.0 - p.y / RES.y * 2.0, 0.0, 1.0);
  o.uv = mix(it.uv.xy, it.uv.zw, c);
  o.local = rect.xy + c * rect.zw;
  o.i = ii;
  return o;
}
@fragment
fn fs(in: VO) -> @location(0) vec4f {
  let it = items[in.i];
  if (it.par.w < 0.5) {
    // glyph: distance in font units
    let s = it.rect.w / 14.0;
    let d = textureSampleLevel(tAtlas, sLin, in.uv, 0.0).r * 3.0;
    let aa = 0.75 / s;
    let cov = smoothstep(it.par.x + aa, it.par.x - aa, d);
    let shadow = (1.0 - smoothstep(it.par.x, 2.9, d)) * 0.62;
    let glow = exp(-max(d - it.par.x, 0.0) * 2.6) * (1.0 - smoothstep(2.2, 2.95, d)) * 0.10 * it.par.y;
    let a = it.col.a;
    let alpha = (cov + shadow * (1.0 - cov)) * a;
    return vec4f(it.col.rgb * (cov * a + glow * a), alpha);
  }
  // caret, point and selection: rounded rectangle with a halo
  let half = it.rect.zw * 0.5;
  let p = in.local - (it.rect.xy + half);
  let round = select(1.5, min(half.x, half.y), it.par.x > 0.5);
  let q = abs(p) - half + round;
  let d = length(max(q, vec2f(0.0))) + min(max(q.x, q.y), 0.0) - round;
  let cov = smoothstep(0.8, -0.8, d);
  let glow = (exp(-max(d, 0.0) / 9.0) * 0.16 + exp(-max(d, 0.0) / 30.0) * 0.05) * it.par.y * (1.0 - smoothstep(40.0, 68.0, d));
  let shadow = exp(-max(d, 0.0) / 14.0) * 0.35 * (1.0 - smoothstep(40.0, 68.0, d)) * step(0.5, it.par.y * 100.0 + 0.0);
  let a = it.col.a;
  let alpha = (cov + shadow * (1.0 - cov)) * a;
  return vec4f(it.col.rgb * (cov + glow * (1.0 - cov)) * a, alpha);
}

@group(0) @binding(3) var tFinal: texture_2d<f32>;
@vertex
fn vsBlit(@builtin(vertex_index) vi: u32) -> @builtin(position) vec4f {
  let p = array<vec2f, 3>(vec2f(-1, -1), vec2f(3, -1), vec2f(-1, 3))[vi];
  return vec4f(p, 0.0, 1.0);
}
@fragment
fn fsBlit(@builtin(position) pos: vec4f) -> @location(0) vec4f {
  let d = vec2f(textureDimensions(tFinal));
  return textureLoad(tFinal, vec2i(pos.xy), 0);
}
