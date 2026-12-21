// Temporal anti-aliasing with upscaling. OWNER: lead.
import { COMMON_WGSL } from '../gpu/common.wgsl.js';
const TAA_WGSL = COMMON_WGSL + /* wgsl */`
@group(1) @binding(0) var cur: texture_2d<f32>; @group(1) @binding(1) var gDepth: texture_depth_2d; @group(1) @binding(2) var gVel: texture_2d<f32>; @group(1) @binding(3) var hist: texture_2d<f32>; @group(1) @binding(4) var outT: texture_storage_2d<rgba16float, write>;
fn toY(c: vec3f) -> vec3f { return vec3f(0.25 * c.r + 0.5 * c.g + 0.25 * c.b, 0.5 * c.r - 0.5 * c.b, -0.25 * c.r + 0.5 * c.g - 0.25 * c.b); }
fn fromY(c: vec3f) -> vec3f { return vec3f(c.x + c.y - c.z, c.x + c.z, c.x - c.y - c.z); }
fn tm(c: vec3f, e: f32) -> vec3f { return c * e / (1.0 + max(c.r, max(c.g, c.b)) * e); }
fn itm(c: vec3f, e: f32) -> vec3f { return c / (e * max(1.0 - max(c.r, max(c.g, c.b)), 1e-4)); }
fn catmull(uv: vec2f, sz: vec2f) -> vec4f { let p = uv * sz; let c = floor(p - 0.5) + 0.5; let f = p - c; let w0 = f * (-0.5 + f * (1.0 - 0.5 * f)); let w1 = 1.0 + f * f * (-2.5 + 1.5 * f); let w2 = f * (0.5 + f * (2.0 - 1.5 * f)); let w3 = f * f * (-0.5 + 0.5 * f); let w12 = w1 + w2; let t12 = (c + w2 / w12) / sz; let t0 = (c - 1.0) / sz; let t3 = (c + 2.0) / sz;
  var r = textureSampleLevel(hist, sampLin, vec2f(t12.x, t0.y), 0.0) * (w12.x * w0.y); r += textureSampleLevel(hist, sampLin, vec2f(t0.x, t12.y), 0.0) * (w0.x * w12.y); r += textureSampleLevel(hist, sampLin, t12, 0.0) * (w12.x * w12.y); r += textureSampleLevel(hist, sampLin, vec2f(t3.x, t12.y), 0.0) * (w3.x * w12.y); r += textureSampleLevel(hist, sampLin, vec2f(t12.x, t3.y), 0.0) * (w12.x * w3.y);
  let ws = w12.x * w0.y + w0.x * w12.y + w12.x * w12.y + w3.x * w12.y + w12.x * w3.y; return max(r / ws, vec4f(0.0)); }
@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) id: vec3u) {
  if (any(id.xy >= vec2u(F.outputSize))) { return; } let uv = (vec2f(id.xy) + 0.5) / F.outputSize; let R = F.renderSize; let j = vec2f(F.jitter.x, -F.jitter.y); let e = exposureBuf[0];
  let ip = uv * R + j; let c = vec2i(floor(ip)); let mx = vec2i(R) - 1;
  var bd = -1.0; var bc = c; var sum = vec3f(0.0); var sw = 0.0; var m1 = vec3f(0.0); var m2 = vec3f(0.0); var conf = 0.0; let kr = 0.9 + 1.4 * sat(R.x / F.outputSize.x); let up = F.outputSize.x / R.x;
  var mn = vec3f(1e9); var mxx = vec3f(-1e9);
  for (var y = -1; y <= 1; y++) { for (var x = -1; x <= 1; x++) { let q = clamp(c + vec2i(x, y), vec2i(0), mx); if (((x + y) & 1) == 0) { let d = textureLoad(gDepth, q, 0); if (d > bd) { bd = d; bc = q; } } let s = toY(tm(textureLoad(cur, q, 0).rgb, e)); let dl = vec2f(c + vec2i(x, y)) + 0.5 - ip; let d2 = dot(dl, dl); let w = exp(-d2 * kr); sum += s * w; sw += w; conf = max(conf, exp(-d2 * up * up * 0.9)); m1 += s; m2 += s * s; mn = min(mn, s); mxx = max(mxx, s); } }
  let now = sum / sw; m1 /= 9.0; let sd = sqrt(max(vec3f(0.0), m2 / 9.0 - m1 * m1));
  var vel = textureLoad(gVel, bc, 0).xy; if (bd == 0.0) { let w = F.prevViewProjNJ * vec4f(viewDir(uv), 0.0); vel = w.xy / w.w * vec2f(0.5, -0.5) + 0.5 - uv; }
  let pu = uv + vel; var h = vec4f(0.0); let ok = all(pu > vec2f(0.0)) && all(pu < vec2f(1.0)) && F.reset == 0u; if (ok) { h = catmull(pu, F.outputSize); }
  let mv = length(vel * F.outputSize); var W = h.a; var hy = toY(tm(h.rgb, e)); var o: vec3f;
  if (F.photo == 1u && F.accum > 0u) { let Wn = W + conf + 0.02; o = mix(hy, now, (conf + 0.02) / Wn); textureStore(outT, id.xy, vec4f(itm(clamp3(fromY(o)), e), Wn)); return; }
  if (!ok || W <= 0.0) { o = now; W = 0.3; } else { let gm = mix(1.7, 1.0, sat(mv * 0.9)); let lo = max(mn - sd * 0.3, m1 - sd * gm) ; let hi = min(mxx + sd * 0.3, m1 + sd * gm); let cl = clamp(hy, lo, hi); let moved = length(cl - hy) / max(length(sd) + 0.01, 0.01); hy = mix(hy, cl, mix(0.75, 1.0, sat(mv))); let gone = sat(moved * 0.8 - 0.5) * sat(mv * 0.9 - 0.2); hy = mix(hy, now, 0.6 * gone); W *= (1.0 - 0.35 * sat(moved * 0.5 - 0.2)) * (1.0 - 0.85 * gone); /* something moved away here: do not drag its colour along */ W = min(W + conf, mix(14.0, 7.0, sat(mv * 0.4))); o = mix(hy, now, max(conf / W, 0.015)); }
  let col = itm(clamp3(fromY(o)), e); textureStore(outT, id.xy, vec4f(col, W));
}
fn clamp3(c: vec3f) -> vec3f { return clamp(c, vec3f(0.0), vec3f(0.9995)); }`;
export class TAA {
  constructor({ gpu, scene }) { this.gpu = gpu; this.scene = scene; const T = { tex: 'float' }, W = { storageTex: 'rgba16float' }; this.l = gpu.layout('taa', [T, { tex: 'depth' }, T, T, W], GPUShaderStage.COMPUTE); this.p = gpu.compute("taa", TAA_WGSL, [scene.layout, this.l]); }
  resize(T, W, H) { const g = this.gpu; for (const x of this.own || []) x.destroy(); this.h = [0, 1].map(i => g.tex('taaHist' + i, 'rgba16float', W, H)); this.own = [...this.h]; this.W = W; this.H = H; this.G = [0, 1].map(i => g.group('taa', this.l, [T.hdr, T.depth, T.velocity, this.h[1 - i], this.h[i]])); }
  run(enc, f) { this.out = this.h[f & 1]; const p = enc.beginComputePass({ label: 'taa', timestampWrites: this.gpu.timers.span('taa') }); p.setPipeline(this.p); p.setBindGroup(0, this.scene.group); p.setBindGroup(1, this.G[f & 1]); p.dispatchWorkgroups(Math.ceil(this.W / 8), Math.ceil(this.H / 8)); p.end(); }
}
