// ---------------------------------------------------------------- compute rasteriser shared by every point in the film
@group(1) @binding(0) var<storage, read_write> sbuf: array<atomic<u32>>;
@group(1) @binding(1) var<storage, read> pix: array<vec2f>;

fn addPix(x: i32, y: i32, c: vec3f, seed: u32) {
  let W = i32(U.res.x); let H = i32(U.res.y);
  if (x < 0 || y < 0 || x >= W || y >= H) { return; }
  let i = u32(y * W + x) * 3u;
  // fixed point with unbiased stochastic rounding
  let v = c * (4096.0 * U.jitter.w);
  let r = rnd(seed);
  let q = vec3u(floor(min(v, vec3f(4.0e7)) + r));
  if (q.x > 0u) { atomicAdd(&sbuf[i], q.x); }
  if (q.y > 0u) { atomicAdd(&sbuf[i + 1u], q.y); }
  if (q.z > 0u) { atomicAdd(&sbuf[i + 2u], q.z); }
}
// sky = true: the point lies behind the atmosphere and is dimmed by what covers that pixel
fn splat(rel: vec3f, col: vec3f, sky: bool, seed: u32, soft: bool) {
  let z = dot(rel, U.camFwd.xyz);
  if (z <= 0.0) { return; }
  let x = dot(rel, U.camRight.xyz) / (z * U.camRight.w);
  let y = dot(rel, U.camUp.xyz) / (z * U.camUp.w);
  if (abs(x) > 1.02 || abs(y) > 1.02) { return; }
  let px = (x * 0.5 + 0.5) * U.res.x - U.jitter.x;
  let py = (0.5 - y * 0.5) * U.res.y - U.jitter.y;
  let ix = i32(floor(px)); let iy = i32(floor(py));
  let W = i32(U.res.x); let H = i32(U.res.y);
  if (ix < 0 || iy < 0 || ix >= W || iy >= H) { return; }
  let info = pix[u32(iy * W + ix)];
  var c = col;
  if (sky) { c *= info.y; }
  else if (length(rel) > info.x) { return; }
  if (max(c.x, max(c.y, c.z)) <= 0.0) { return; }
  if (soft) {
    let fx = px - floor(px) - 0.5; let fy = py - floor(py) - 0.5;
    let sx = select(-1, 1, fx > 0.0); let sy = select(-1, 1, fy > 0.0);
    let ax = abs(fx); let ay = abs(fy);
    addPix(ix, iy, c * (1.0 - ax) * (1.0 - ay), seed);
    addPix(ix + sx, iy, c * ax * (1.0 - ay), seed + 1u);
    addPix(ix, iy + sy, c * (1.0 - ax) * ay, seed + 2u);
    addPix(ix + sx, iy + sy, c * ax * ay, seed + 3u);
  } else {
    addPix(ix, iy, c, seed);
  }
}
