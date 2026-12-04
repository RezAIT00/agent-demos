// ---------------------------------------------------------------- the galaxy encounter, restricted N-body (Toomre and Toomre)
// Two softened point-mass cores on a precomputed orbit; every other particle is a massless test particle.
// Units: kpc, Myr, 1e10 solar masses.
struct GS { first: u32, count: u32, frac: f32, dt: f32, gm1: f32, gm2: f32, s1: f32, s2: f32 }
@group(0) @binding(0) var<uniform> gs: GS;
@group(0) @binding(1) var<storage, read> cores: array<vec4f>;      // p1, p2 at every step
@group(0) @binding(2) var<storage, read_write> parts: array<vec4f>; // position+kind, velocity+luminosity

fn accel(x: vec3f, p1: vec3f, p2: vec3f) -> vec3f {
  let d1 = p1 - x; let d2 = p2 - x;
  let r1 = dot(d1, d1) + gs.s1 * gs.s1; let r2 = dot(d2, d2) + gs.s2 * gs.s2;
  return d1 * (gs.gm1 / (r1 * sqrt(r1))) + d2 * (gs.gm2 / (r2 * sqrt(r2)));
}
@compute @workgroup_size(64)
fn integrate(@builtin(global_invocation_id) id: vec3u) {
  let i = id.x;
  if (i >= arrayLength(&parts) / 2u) { return; }
  var x = parts[i * 2u].xyz; var v = parts[i * 2u + 1u].xyz;
  var a = accel(x, cores[gs.first * 2u].xyz, cores[gs.first * 2u + 1u].xyz);
  for (var s = gs.first; s < gs.first + gs.count; s++) {
    v += a * (0.5 * gs.dt);
    x += v * gs.dt;
    a = accel(x, cores[s * 2u + 2u].xyz, cores[s * 2u + 3u].xyz);
    v += a * (0.5 * gs.dt);
  }
  if (gs.frac > 0.0) {
    let h = gs.dt * gs.frac;
    let n = gs.first + gs.count;
    v += a * (0.5 * h);
    x += v * h;
    a = accel(x, mix(cores[n * 2u].xyz, cores[n * 2u + 2u].xyz, gs.frac), mix(cores[n * 2u + 1u].xyz, cores[n * 2u + 3u].xyz, gs.frac));
    v += a * (0.5 * h);
  }
  parts[i * 2u] = vec4f(x, parts[i * 2u].w);
  parts[i * 2u + 1u] = vec4f(v, parts[i * 2u + 1u].w);
}

// ---------------------------------------------------------------- density grid: stars of each galaxy, dust, young stars
const GRID = vec3u(192u, 96u, 192u);
const HALF = vec3f(48.0, 24.0, 48.0);
@group(0) @binding(3) var<storage, read_write> grid: array<atomic<u32>>;
@compute @workgroup_size(64)
fn scatter(@builtin(global_invocation_id) id: vec3u) {
  let i = id.x;
  if (i >= arrayLength(&parts) / 2u) { return; }
  let kind = u32(parts[i * 2u].w);
  let k = kind & 7u;
  if (k == 4u) { return; }                      // the local neighbourhood is drawn only as points
  var ch = kind >> 3u;
  if (k == 2u) { ch = 2u; }
  if (k == 3u) { ch = 3u; }
  let g = (parts[i * 2u].xyz / (2.0 * HALF) + 0.5) * vec3f(GRID) - 0.5;
  let b = floor(g);
  let f = g - b;
  let bi = vec3i(b);
  for (var c = 0u; c < 8u; c++) {
    let o = vec3i(i32(c & 1u), i32((c >> 1u) & 1u), i32((c >> 2u) & 1u));
    let q = bi + o;
    if (any(q < vec3i(0)) || any(q >= vec3i(GRID))) { continue; }
    let w3 = select(vec3f(1.0) - f, f, o == vec3i(1));
    let w = u32(w3.x * w3.y * w3.z * 64.0 + 0.5);
    if (w > 0u) { atomicAdd(&grid[((u32(q.z) * GRID.y + u32(q.y)) * GRID.x + u32(q.x)) * 4u + ch], w); }
  }
}
@group(0) @binding(4) var<storage, read> gridR: array<u32>;
@group(0) @binding(5) var outGrid: texture_storage_3d<rgba16float, write>;
@compute @workgroup_size(4, 4, 4)
fn resolveGrid(@builtin(global_invocation_id) id: vec3u) {
  if (any(id >= GRID)) { return; }
  let i = ((id.z * GRID.y + id.y) * GRID.x + id.x) * 4u;
  textureStore(outGrid, id, vec4f(f32(gridR[i]), f32(gridR[i + 1u]), f32(gridR[i + 2u]), f32(gridR[i + 3u])) / 64.0);
}
