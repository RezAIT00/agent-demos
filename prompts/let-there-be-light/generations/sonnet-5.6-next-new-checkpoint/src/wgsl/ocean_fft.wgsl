// ---------------------------------------------------------------- 3-cascade FFT ocean, evaluated analytically at time t
const N = 256u;
struct OU { t: f32, wind: f32, choppy: f32, pad: f32, L: vec4f }
@group(0) @binding(0) var<uniform> ou: OU;
@group(0) @binding(1) var<storage, read> h0calm: array<vec4f>;
@group(0) @binding(2) var<storage, read> h0storm: array<vec4f>;
@group(0) @binding(3) var<storage, read_write> dst: array<vec4f>;

fn cmul(a: vec2f, b: vec2f) -> vec2f { return vec2f(a.x * b.x - a.y * b.y, a.x * b.y + a.y * b.x); }
fn mulI(a: vec2f) -> vec2f { return vec2f(-a.y, a.x); }

@compute @workgroup_size(64)
fn spectrum(@builtin(global_invocation_id) id: vec3u) {
  let idx = id.x;                       // cascade * N*N + y * N + x
  if (idx >= 3u * N * N) { return; }
  let c = idx / (N * N);
  let x = idx % N; let y = (idx / N) % N;
  let L = select(select(ou.L.z, ou.L.y, c == 1u), ou.L.x, c == 0u);
  let k = vec2f(f32(x) - f32(N / 2u), f32(y) - f32(N / 2u)) * (6.28318530718 / L);
  let kl = length(k);
  let calm = h0calm[idx]; let storm = h0storm[idx];
  let h0 = mix(calm, storm, ou.wind);
  let w = sqrt(9.81 * kl);
  let e = vec2f(cos(w * ou.t), sin(w * ou.t));
  let h = cmul(h0.xy, e) + cmul(h0.zw, vec2f(e.x, -e.y));
  let kn = select(vec2f(0.0), k / max(kl, 1e-6), kl > 1e-6);
  let dx = -mulI(h) * kn.x; let dz = -mulI(h) * kn.y;
  let sx = mulI(h) * k.x; let sz = mulI(h) * k.y;
  let dxx = h * (kn.x * k.x); let dzz = h * (kn.y * k.y); let dxz = h * (kn.x * k.y);
  // two real fields per complex transform
  dst[(c * 2u) * N * N + y * N + x] = vec4f(h + mulI(dx), dz + mulI(sx));
  dst[(c * 2u + 1u) * N * N + y * N + x] = vec4f(sz + mulI(dxx), dzz + mulI(dxz));
}

// Stockham radix-2, one stage per dispatch
struct SU { ns: u32, dir: u32, pad0: u32, pad1: u32 }
@group(0) @binding(4) var<uniform> su: SU;
@group(0) @binding(5) var<storage, read> src: array<vec4f>;
@compute @workgroup_size(64)
fn fft(@builtin(global_invocation_id) id: vec3u) {
  let total = 6u * N * (N / 2u);
  let g = id.x;
  if (g >= total) { return; }
  let j = g % (N / 2u);
  let line = (g / (N / 2u)) % N;
  let grid = g / (N * (N / 2u));
  let base = grid * N * N;
  let ns = su.ns;
  let k = j % ns;
  var i0: u32; var i1: u32; var o0: u32; var o1: u32;
  let outJ = (j / ns) * ns * 2u + k;
  if (su.dir == 0u) {
    i0 = base + line * N + j; i1 = base + line * N + j + N / 2u;
    o0 = base + line * N + outJ; o1 = base + line * N + outJ + ns;
  } else {
    i0 = base + j * N + line; i1 = base + (j + N / 2u) * N + line;
    o0 = base + outJ * N + line; o1 = base + (outJ + ns) * N + line;
  }
  let ang = 6.28318530718 * f32(k) / f32(ns * 2u);
  let tw = vec2f(cos(ang), sin(ang));
  let a = src[i0]; let b = src[i1];
  let t = vec4f(cmul(b.xy, tw), cmul(b.zw, tw));
  dst[o0] = a + t;
  dst[o1] = a - t;
}

@group(0) @binding(6) var outDisp: texture_storage_2d_array<rgba16float, write>;
@group(0) @binding(7) var outDeriv: texture_storage_2d_array<rgba16float, write>;
@compute @workgroup_size(8, 8, 1)
fn resolve(@builtin(global_invocation_id) id: vec3u) {
  let c = id.z; let x = id.x; let y = id.y;
  let sgn = select(1.0, -1.0, ((x + y) & 1u) == 1u);
  let a = src[(c * 2u) * N * N + y * N + x] * sgn;
  let b = src[(c * 2u + 1u) * N * N + y * N + x] * sgn;
  let h = a.x; let dx = a.y; let dz = a.z; let sx = a.w;
  let sz = b.x; let dxx = b.y; let dzz = b.z; let dxz = b.w;
  let ch = ou.choppy;
  let jxx = 1.0 - ch * dxx; let jzz = 1.0 - ch * dzz; let jxz = -ch * dxz;
  let J = jxx * jzz - jxz * jxz;
  textureStore(outDisp, vec2u(x, y), i32(c), vec4f(-ch * dx, h, -ch * dz, 0.0));
  textureStore(outDeriv, vec2u(x, y), i32(c), vec4f(sx / max(0.35, jxx), sz / max(0.35, jzz), J, 0.0));
}
