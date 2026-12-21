// Atmosphere look-up tables (transmittance, multiple scattering, sky panorama) and sky SH. OWNER: agent B. Distances in km.
import { FRAME_WGSL } from '../gpu/frame.js'; import { ATM_WGSL } from './sky.wgsl.js'; import { SKYU_WGSL } from './shared.js';
const HEAD = /* wgsl */`${FRAME_WGSL}${SKYU_WGSL}
@group(0) @binding(0) var<uniform> F: Frame; @group(0) @binding(1) var<uniform> S: SkyU; @group(0) @binding(2) var sampLin: sampler;
const PI = 3.14159265359; ${ATM_WGSL}
struct Med { sR: vec3f, sM: f32, ext: vec3f };
fn medium(h: f32) -> Med { var m: Med; let dR = exp(-h / 8.0); let dM = exp(-h / 1.2) * S.toa.w; let dO = max(0.0, 1.0 - abs(h - 25.0) / 15.0); m.sR = vec3f(0.0066, 0.01355, 0.0315) * dR; m.sM = 0.003996 * dM; m.ext = m.sR + 0.00444 * dM + vec3f(0.00165, 0.00172, 0.00012) * dO; return m; }
fn rayTop(r: f32, mu: f32) -> f32 { return max(0.0, -r * mu + sqrt(max(0.0, r * r * (mu * mu - 1.0) + ATM_RT * ATM_RT))); }
fn hAt(h0: f32, mu: f32, t: f32) -> f32 { let r = ATM_RG + h0; return h0 + (t * t + 2.0 * r * t * mu) / (sqrt(r * r + t * t + 2.0 * r * t * mu) + r); }
fn groundT(h0: f32, mu: f32) -> f32 { let r = ATM_RG + h0; let c = h0 * (2.0 * ATM_RG + h0); let disc = r * r * mu * mu - c; if (mu >= 0.0 || disc < 0.0) { return -1.0; } return c / (-r * mu + sqrt(disc)); }
`;
export const TRANS_WGSL = HEAD + /* wgsl */`
@group(0) @binding(3) var outT: texture_storage_2d<rgba16float, write>;
@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) id: vec3u) {
  let H2 = ATM_RT * ATM_RT - ATM_RG * ATM_RG; let H = sqrt(H2); let rho = H * f32(id.y) / 63.0; let r = sqrt(rho * rho + ATM_RG * ATM_RG); let h0 = rho * rho / (r + ATM_RG);
  let dMin = ATM_RT - r; let dMax = rho + H; let d = dMin + f32(id.x) / 255.0 * (dMax - dMin); var mu = 1.0; if (d > 0.0) { mu = clamp((H2 - rho * rho - d * d) / (2.0 * r * d), -1.0, 1.0); }
  var od = vec3f(0.0); let N = 48.0; for (var i = 0.0; i < N; i += 1.0) { let a = i / N; let b = (i + 1.0) / N; let t = d * (a * a + b * b) * 0.5; od += medium(max(0.0, hAt(h0, mu, t))).ext * (d * (b * b - a * a)); }
  textureStore(outT, id.xy, vec4f(exp(-od), 1.0)); }
`;
const LIGHT = /* wgsl */`
@group(0) @binding(4) var transT: texture_2d<f32>;
fn lightT(h: f32, mu: f32) -> vec3f { let mh = atmHorizonMu(h); return textureSampleLevel(transT, sampLin, atmTransUV(h, max(mu, mh + 0.0005)), 0.0).rgb * smoothstep(mh - 0.0047, mh + 0.0047, mu); }
`;
export const MS_WGSL = HEAD + LIGHT + /* wgsl */`
@group(0) @binding(3) var outT: texture_storage_2d<rgba16float, write>;
@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) id: vec3u) {
  let muS = f32(id.x) / 31.0 * 2.0 - 1.0; let h0 = 0.02 + f32(id.y) / 31.0 * 60.0; let r0 = ATM_RG + h0; let sd = vec3f(sqrt(max(0.0, 1.0 - muS * muS)), muS, 0.0); var L2 = vec3f(0.0); var fms = vec3f(0.0);
  for (var k = 0; k < 64; k++) { let y = 1.0 - (f32(k) + 0.5) / 32.0; let a = f32(k) * 2.39996323; let rr = sqrt(1.0 - y * y); let d = vec3f(rr * cos(a), y, rr * sin(a)); let tg = groundT(h0, d.y); let tm = select(rayTop(r0, d.y), tg, tg >= 0.0);
    var T = vec3f(1.0); let N = 20.0; for (var i = 0.0; i < N; i += 1.0) { let t0 = tm * i * i / (N * N); let t1 = tm * (i + 1.0) * (i + 1.0) / (N * N); let t = mix(t0, t1, 0.4); let dt = t1 - t0; let h = max(0.0, hAt(h0, d.y, t)); let up = normalize(vec3f(0.0, r0, 0.0) + d * t); let m = medium(h); let st = exp(-m.ext * dt); let sc = m.sR + m.sM; let ii = (1.0 - st) / m.ext;
      L2 += T * sc * lightT(h, dot(up, sd)) * ii / (4.0 * PI); fms += T * sc * ii; T *= st; }
    if (tg >= 0.0) { let up = normalize(vec3f(0.0, r0, 0.0) + d * tg); let c = dot(up, sd); L2 += T * lightT(0.0, c) * max(c, 0.0) * 0.2 / PI; } }
  L2 /= 64.0; fms /= 64.0; textureStore(outT, id.xy, vec4f(L2 / (1.0 - fms), 1.0)); }
`;
export const SKYVIEW_WGSL = HEAD + LIGHT + /* wgsl */`
@group(0) @binding(3) var outT: texture_storage_2d<rgba16float, write>;
@group(0) @binding(5) var msT: texture_2d<f32>;
fn msAt(h: f32, mu: f32) -> vec3f { return textureSampleLevel(msT, sampLin, vec2f((0.5 + (mu * 0.5 + 0.5) * 31.0) / 32.0, (0.5 + clamp((h - 0.02) / 60.0, 0.0, 1.0) * 31.0) / 32.0), 0.0).rgb; }
fn phM(c: f32) -> f32 { let g = 0.80; let g2 = g * g; let a = (1.0 - g2) / (4.0 * PI * pow(1.0 + g2 - 2.0 * g * c, 1.5)); let q = 0.93; let q2 = q * q; let b = (1.0 - q2) / (4.0 * PI * pow(1.0 + q2 - 2.0 * q * c, 1.5)); return mix(a, b, 0.08); }
@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) id: vec3u) {
  let d = skyDirFromUV(f32(id.x) / 255.0, f32(id.y) / 127.0); let h0 = max(S.moon.w, 0.03); let r0 = ATM_RG + h0; let tg = groundT(h0, d.y - 0.0001); let ground = d.y < 0.0; let tm = select(rayTop(r0, max(d.y, 0.0)), max(tg, 0.0), ground && tg >= 0.0); let dd = select(d, normalize(vec3f(d.x, max(d.y, 0.0), d.z)), !ground);
  let E = array<vec3f, 2>(S.toa.rgb, S.moon.rgb); let dirs = array<vec3f, 2>(F.sunDir, F.moonDir); var L = vec3f(0.0); var T = vec3f(1.0); let N = 32.0;
  let cS = dot(d, F.sunDir); let cM = dot(d, F.moonDir); let pR = array<f32, 2>(0.0596831 * (1.0 + cS * cS), 0.0596831 * (1.0 + cM * cM)); let pM = array<f32, 2>(phM(cS), phM(cM));
  for (var i = 0.0; i < N; i += 1.0) { let t0 = tm * i * i / (N * N); let t1 = tm * (i + 1.0) * (i + 1.0) / (N * N); let t = mix(t0, t1, 0.45); let dt = t1 - t0; let h = max(0.0, hAt(h0, dd.y, t)); let up = normalize(vec3f(0.0, r0, 0.0) + dd * t); let m = medium(h); let st = exp(-m.ext * dt); let ii = (1.0 - st) / m.ext; var s = vec3f(0.0);
    for (var k = 0; k < 2; k++) { let mu = dot(up, dirs[k]); s += E[k] * (lightT(h, mu) * (m.sR * pR[k] + m.sM * pM[k]) + msAt(h, mu) * (m.sR + m.sM)); } L += T * s * ii; T *= st; }
  if (ground) { let cov = 1.0 - 0.72 * S.cl1.x; for (var k = 0; k < 2; k++) { let mu = dirs[k].y; L += T * vec3f(0.105, 0.115, 0.075) / PI * E[k] * (lightT(0.0, mu) * max(mu, 0.0) * cov + msAt(0.05, mu) * PI * 1.6); } }
  // airglow and unresolved starlight
  let glow = vec3f(0.85, 1.0, 1.35) * 5.5e-5 * (1.0 + 0.8 * exp(-abs(d.y) * 5.0)); L += glow * select(1.0, 0.06, ground);
  textureStore(outT, id.xy, vec4f(min(L, vec3f(60000.0)), 1.0)); }
`;
// panorama with clouds = clear sky * cloud transmittance + cloud light
export const PANO_WGSL = HEAD + /* wgsl */`
@group(0) @binding(3) var outT: texture_storage_2d<rgba16float, write>;
@group(0) @binding(4) var clearT: texture_2d<f32>;
@group(0) @binding(5) var cloudT: texture_2d<f32>;
@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) id: vec3u) { if (id.y >= 256u) { if (id.x < 256u) { textureStore(outT, id.xy, textureLoad(clearT, vec2i(id.xy) - vec2i(0, 256), 0)); } return; }
  let u = f32(id.x) / 1023.0; let v = f32(id.y) / 255.0; let d = skyDirFromUV(u, v);
  let c = textureSampleLevel(clearT, sampLin, vec2f((0.5 + u * 255.0) / 256.0, (0.5 + v * 127.0) / 128.0), 0.0).rgb; let k = textureLoad(cloudT, vec2i(id.xy), 0); let f = S.flash; let fd = normalize(vec3f(f.x - F.camPos.x, 1100.0, f.y - F.camPos.z)); let fl = f.z * (1.0 - k.a) * (0.25 + 6.0 * exp(-6.0 * (1.0 - dot(d, fd)))) * vec3f(0.85, 0.9, 1.15) * 1.6;
  textureStore(outT, vec2i(id.xy), vec4f(c * k.a + k.rgb + fl * select(0.05, 1.0, d.y > 0.0), k.a)); }
`;
export const SH_WGSL = HEAD + /* wgsl */`
@group(0) @binding(3) var<storage, read_write> outB: array<vec4f, 8>;
@group(0) @binding(4) var skyT: texture_2d<f32>;
var<workgroup> acc: array<array<vec3f, 6>, 64>;
@compute @workgroup_size(64) fn main(@builtin(local_invocation_index) li: u32) { var s: array<vec3f, 6>;
  for (var i = 0u; i < 32u; i++) { let k = f32(li * 32u + i); let y = 1.0 - (k + 0.5) / 1024.0; let a = k * 2.39996323; let r = sqrt(max(0.0, 1.0 - y * y)); let d = vec3f(r * cos(a), y, r * sin(a)); let L = textureSampleLevel(skyT, sampLin, skyUVCloudy(d), 0.0).rgb; s[0] += L; s[1] += L * d.x; s[2] += L * d.y; s[3] += L * d.z; s[4] += L * max(d.y, 0.0) * 4.0; s[5] += L * select(0.0, 2.0, y > 0.0); }
  acc[li] = s; workgroupBarrier();
  if (li == 0u) { var t: array<vec3f, 6>; for (var j = 0; j < 64; j++) { for (var q = 0; q < 6; q++) { t[q] += acc[j][q]; } } for (var q = 0; q < 6; q++) { outB[q] = vec4f(t[q] / 2048.0, 0.0); } } }
`;
