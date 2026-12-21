// Shader for every C model: rigid or two-bone skinned, material evaluated from the material arrays or procedurally. OWNER: agent C.
export const MODEL_WGSL = /* wgsl */`
struct Inst { bone: u32, flags: u32, shell: f32, seed: f32, tint: vec4f, par: vec4f }; // flags: 1 hand, 2 foliage class, 4 outline. par: x uv scale, y emissive scale, z fur length scale, w distance fade
@group(1) @binding(0) var<storage, read> verts: array<vec4f>;
@group(1) @binding(1) var<storage, read> insts: array<Inst>;
@group(1) @binding(2) var<storage, read> bones: array<vec4f>;
struct VO { @builtin(position) pos: vec4f, @location(0) rs: vec3f, @location(1) prev: vec3f, @location(2) n: vec3f, @location(3) uv: vec2f, @location(4) lp: vec3f, @location(5) col: vec3f, @location(6) @interpolate(flat) mat: u32, @location(7) @interpolate(flat) inst: u32, @location(8) param: f32, @location(9) ln: vec3f };
fn octU(e: u32) -> vec3f { let v = unpack2x16snorm(e); return octDecode(v); }
fn xf(b: u32, p: vec4f) -> vec3f { return vec3f(dot(bones[b], p), dot(bones[b + 1u], p), dot(bones[b + 2u], p)); }
fn vertexOf(vi: u32, ii: u32) -> VO {
  let a = verts[vi * 3u]; let b = verts[vi * 3u + 1u]; let c = verts[vi * 3u + 2u]; let I = insts[ii]; var o: VO;
  let ln = octU(bitcast<u32>(a.w)); o.mat = bitcast<u32>(b.z); let bw = bitcast<u32>(b.w); var p = a.xyz; o.lp = p; o.ln = ln; o.uv = b.xy * I.par.x; o.col = c.rgb * I.tint.rgb; o.param = c.w; o.inst = ii;
  if (I.shell > 0.0 && (o.mat == 1u || o.mat == 21u)) { let L = c.w * I.par.z; let s = I.shell; p += ln * L * s * (1.0 - 0.28 * s) + vec3f(0.0, -0.55, 0.62) * (L * s * s * 0.75); }
  if (o.mat == 10u) { let h = max(0.0, p.y); let t = F.time * 15.0 + I.seed * 40.0; let tn = vnoise3(vec3f(F.time * 9.0, I.seed * 31.0, 2.0)); p.x += (sin(t - h * 46.0) * 0.6 + sin(t * 1.7 - h * 70.0) * 0.4) * h * 0.2; p.z += (cos(t * 1.13 - h * 41.0) * 0.6 + sin(t * 1.9 - h * 58.0) * 0.4) * h * 0.2; p.y *= 0.78 + 0.44 * tn; }
  let b0 = I.bone + (bw & 255u) * 6u; let b1 = I.bone + ((bw >> 8u) & 255u) * 6u; let w = f32(bw >> 24u) / 255.0; let q = vec4f(p, 1.0); let qn = vec4f(ln, 0.0);
  var wp = xf(b0, q); var pp = xf(b0 + 3u, q); var n = xf(b0, qn); if (w < 0.999) { wp = mix(xf(b1, q), wp, w); pp = mix(xf(b1 + 3u, q), pp, w); n = mix(xf(b1, qn), n, w); }
  o.rs = wp; o.prev = pp; o.n = normalize(n); return o; }
@vertex fn vs(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> VO { var o = vertexOf(vi, ii); o.pos = F.viewProj * vec4f(o.rs, 1.0); return o; }
@vertex fn vsShadow0(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> VO { var o = vertexOf(vi, ii); o.pos = F.shadowVP0 * vec4f(o.rs, 1.0); return o; }
@vertex fn vsShadow1(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> VO { var o = vertexOf(vi, ii); o.pos = F.shadowVP1 * vec4f(o.rs, 1.0); return o; }
fn bumpN(n: vec3f, rs: vec3f, h: f32, k: f32) -> vec3f { let dx = dpdx(rs); let dy = dpdy(rs); let r1 = cross(dy, n); let r2 = cross(n, dx); let det = dot(dx, r1); let g = sign(det) * (dpdx(h) * r1 + dpdy(h) * r2); return normalize(max(abs(det), 1e-12) * n - g * k); }
struct MS { albedo: vec3f, n: vec3f, rough: f32, ao: f32, metal: f32, trans: f32, emis: f32, alpha: f32, cut: f32 };
fn surfaceOf(v: VO, front: bool, px: vec2u) -> MS {
  let I = insts[v.inst]; var m: MS; m.albedo = v.col; m.rough = 0.7; m.ao = 1.0; m.metal = 0.0; m.trans = 0.0; m.emis = 0.0; m.alpha = 1.0; m.cut = 0.0; var n = normalize(v.n); let s = I.shell; let lp = v.lp; let k = v.mat & 255u;
  let uvx = dpdx(v.uv); let uvy = dpdy(v.uv); let dpx = dpdx(v.rs); let dpy = dpdy(v.rs); var h = 0.0; var hk = 0.0; let dist = length(v.rs - F.camPos); let fine = 1.0 - smoothstep(3.0, 14.0, dist);
  if (v.mat >= 256u) { let id = v.mat & 255u; let f = (v.mat >> 9u) & 3u; let B = blocks[id]; let layer = select(select(B.layerSide, B.layerTop, f == 1u), B.layerBottom, f == 2u); let sc = 1.0 / max(B.texScale, 0.25); let uv = (v.uv + vec2f(I.seed * 7.3, I.seed * 3.7)) * sc;
    let t = textureSampleGrad(matAlbedo, sampRep, uv, layer, uvx * sc, uvy * sc); let q = textureSampleGrad(matNormal, sampRep, uv, layer, uvx * sc, uvy * sc); m.albedo = t.rgb * v.col; m.rough = clamp(q.b, 0.08, 1.0); m.ao = q.a; m.metal = B.metal; m.emis = max(B.emission.r, max(B.emission.g, B.emission.b)) / max(0.05, max(t.r, max(t.g, t.b))) * I.par.y;
    let nt = q.xy * 2.0 - 1.0; let r1 = cross(dpy, n); let r2 = cross(n, dpx); let T = r1 * uvx.x + r2 * uvy.x; let Bt = r1 * uvx.y + r2 * uvy.y; let im = inverseSqrt(max(max(dot(T, T), dot(Bt, Bt)), 1e-16)); n = normalize(n * sqrt(max(0.05, 1.0 - dot(nt, nt))) + (T * nt.x + Bt * nt.y) * im); }
  else { switch (k) {
    case 1u, 21u: { // fur
      let q = lp + vec3f(I.seed * 3.0); let clump = vnoise3(q * vec3f(46.0, 46.0, 13.0)); let st = vnoise3(q * vec3f(330.0, 330.0, 46.0)); let big = vnoise3(q * vec3f(7.0, 7.0, 5.0));
      let fl = clamp(v.param / 0.012, 0.0, 1.0); if (s > 0.0 && v.param < 0.0018) { m.alpha = 0.0; } if (s > 0.0) { let lod = mix(150.0, 300.0, 1.0 - smoothstep(1.5, 7.0, dist)) * clamp(0.026 / max(v.param, 0.004), 0.85, 2.6); let c = q * vec3f(lod, lod, lod * 0.6) + vec3f(clump * 1.3); let hs = h01(hash3i(vec3i(floor(c)))); let fr = fract(c) - 0.5; let r = length(fr); if (hs * (0.72 + 0.5 * clump) < s * 0.86 || r > 0.74 * (1.0 - s * 0.62)) { m.alpha = 0.0; } }
      let depth = mix(1.0, select(0.42, mix(0.42, 1.12, s), I.par.z > 0.0), fl); m.albedo = v.col * depth * (0.62 + 0.5 * st + 0.28 * clump) * (0.82 + 0.36 * big); m.ao = mix(1.0, mix(0.55, 1.0, max(s, 0.25)), fl); m.rough = mix(0.58, 0.78, clamp(v.param / 0.03, 0.0, 1.0)); m.trans = 0.12 * s; m.cut = clamp(0.99 - 0.07 * st * clump, 0.92, 0.99); h = st * 0.6 + clump * 0.9; hk = (0.004 * fine + 0.002) * clamp(v.param / 0.035, 0.16, 1.0); }
    case 2u: { let a = vnoise3(lp * 38.0); let b = vnoise3(lp * 190.0); let w = abs(vnoise3(lp * vec3f(60.0, 22.0, 60.0)) - 0.5); m.albedo = v.col * (0.74 + 0.4 * a + 0.16 * b); m.rough = 0.66 + 0.2 * a; h = b * 0.5 - (1.0 - smoothstep(0.0, 0.08, w)) * 0.7; hk = 0.0011; m.trans = 0.06; m.cut = 0.7; }
    case 3u: { let r = sin(v.param * 260.0 + 3.0 * vnoise3(lp * 40.0)); let a = vnoise3(lp * vec3f(70.0, 18.0, 70.0)); m.albedo = v.col * (0.62 + 0.55 * a); m.rough = 0.46 + 0.2 * a; h = r * 0.5 + a; hk = 0.0012; }
    case 4u: { m.albedo = v.col; m.rough = 0.06; m.emis = I.par.y * v.param; }
    case 5u: { // overlapping feathers: rows of rounded vanes, each row covering the root of the next
      let small = smoothstep(0.27, 0.31, lp.y); let sc = mix(46.0, 120.0, small); let u = (lp.x * sign(n.x + 0.001) * 0.6 + lp.y) * sc * 0.72; let q = lp.z * sc + (vnoise3(lp * 40.0) - 0.5) * 0.7; var ed = 1.0; var id = 0.0; var along = 0.0;
      for (var j = 0; j < 3; j++) { let row = floor(q) + 1.0 - f32(j); let uu = u + 0.5 * f32(i32(row) & 1); let c = (fract(uu) - 0.5) * 1.15; let dz = q - row + 0.95; let r = length(vec2f(c, max(dz, 0.0) * 0.8)); if (r < 0.7 && dz > -0.6) { ed = r / 0.7; id = h01(hash2i(vec2i(i32(row), i32(floor(uu))))); along = dz; break; } }
      let barb = vnoise3(lp * vec3f(520.0, 520.0, 110.0)); let bar = smoothstep(0.35, 0.62, vnoise3(lp * vec3f(52.0, 52.0, 95.0) + id * 2.0)); let shaft = 1.0; m.albedo = v.col * mix(1.0, 0.55, smoothstep(0.72, 1.0, ed)) * (0.7 + 0.42 * barb) * mix(0.42, 1.14, bar) * (0.86 + 0.28 * id) * shaft; m.rough = 0.68; h = (1.0 - ed) * 0.7 + barb * 0.25; hk = 0.0016; m.trans = 0.05; m.cut = 0.9; m.ao = mix(1.0, 0.72, smoothstep(0.7, 1.0, ed)); }
    case 6u: { // worn work leather: fine grain, soft creases, rubbed high spots, a stitched seam
      let g = vnoise3(lp * 1250.0); let g2 = vnoise3(lp * 520.0); let cr = vnoise3(lp * vec3f(85.0, 190.0, 85.0)); let wear = smoothstep(0.42, 0.8, vnoise3(lp * 27.0)); let dirt = vnoise3(lp * 11.0); m.albedo = v.col * mix(vec3f(0.8), vec3f(1.42, 1.34, 1.22), wear * 0.7) * (0.86 + 0.2 * g2) * (0.8 + 0.3 * dirt) * (0.86 + 0.2 * smoothstep(0.25, 0.6, cr)); m.rough = mix(0.78, 0.6, wear) + 0.06 * g; h = g * 0.16 + g2 * 0.2 + cr * 0.8; hk = 0.00042; m.ao = 0.86 + 0.14 * smoothstep(0.2, 0.55, cr); }
    case 7u: { let g = vnoise3(lp * 30.0); let fz = vnoise3(lp * vec3f(820.0, 820.0, 1500.0)); let f2 = vnoise3(lp * vec3f(1900.0, 1300.0, 900.0)); let tw = sin((v.uv.x + v.uv.y) * 1750.0 + fz * 2.2) * fine; let pill = smoothstep(0.72, 0.9, vnoise3(lp * 210.0)); m.albedo = v.col * (0.66 + 0.3 * g + 0.2 * fz + 0.12 * f2 + 0.05 * tw + 0.12 * pill); m.rough = 0.94; h = tw * 0.12 + fz * 0.35 + pill * 0.5 + g * 2.0; hk = 0.00042; m.ao = 0.84 + 0.16 * g; }
    case 8u, 9u, 20u: { let a = vnoise3(lp * 24.0); let b = vnoise3(lp * vec3f(330.0, 40.0, 330.0)); let c = vnoise3(lp * 95.0); let pat = smoothstep(0.52, 0.8, a * 0.6 + c * 0.4); let edge = smoothstep(0.7, 1.0, v.param); m.metal = 1.0; m.albedo = v.col * (0.82 + 0.22 * b) * (1.0 + 0.9 * edge); m.rough = mix(0.34 + 0.24 * a + 0.12 * b, 0.24 + 0.1 * b, edge); let patina = 1.0 - edge * 0.9; if (k == 9u) { m.albedo = mix(m.albedo, vec3f(0.11, 0.19, 0.15), pat * 0.5 * patina); m.metal = 1.0 - pat * 0.5 * patina; m.rough += pat * 0.25 * patina; } else if (k == 8u) { m.albedo = mix(m.albedo, vec3f(0.13, 0.055, 0.025), pat * 0.4 * patina); m.metal = 1.0 - pat * 0.6 * patina; m.rough += pat * 0.3 * patina; } h = c * 0.7 + b * 0.2; hk = 0.0007; }
    case 10u: { let y = v.param; let fc = abs(dot(n, normalize(F.camPos - v.rs))); let core = smoothstep(0.35, 0.95, fc) * (1.0 - smoothstep(0.45, 1.0, y)); m.albedo = mix(vec3f(1.0, 0.27, 0.045), vec3f(1.0, 0.7, 0.34), core); m.emis = mix(9.0, 78.0, core * (1.0 - 0.45 * y)) * I.par.y; m.rough = 1.0; let a = pow(smoothstep(0.04, 0.95, fc), 1.6) * (1.0 - 0.9 * smoothstep(0.35, 1.0, y)) * smoothstep(-0.02, 0.1, y); if (blueNoise(px, 21u).x > a) { m.alpha = 0.0; } }
    case 11u: { m.albedo = v.col; m.rough = 0.05; if (blueNoise(px, 22u).x > 0.16) { m.alpha = 0.0; } }
    case 12u: { let a = vnoise3(lp * 30.0 + I.seed); let b = vnoise3(lp * 130.0); m.albedo = v.col * (0.6 + 0.55 * a + 0.2 * b); m.rough = 0.62 + 0.25 * b; h = a * 1.4 + b * 0.5; hk = 0.0022; }
    case 13u: { let u = v.uv; let mid = abs(u.x - 0.5) * 2.0; let vein = smoothstep(0.86, 1.0, abs(fract(u.y * 5.0 + mid * 1.2) - 0.5) * 2.0); let w = sin(clamp(u.y, 0.0, 1.0) * PI); if (mid > pow(max(w, 0.0), 0.7) * 0.98) { m.alpha = 0.0; } m.albedo = v.col * (0.85 + 0.3 * vnoise3(lp * 60.0)) * mix(1.0, 1.3, max(vein * 0.4, 1.0 - smoothstep(0.0, 0.1, mid))); m.rough = 0.5; m.trans = 0.55; if (!front) { n = -n; } }
    case 14u: { let g = vnoise3(lp * 300.0); m.albedo = v.col * (0.7 + 0.5 * g); m.rough = 0.24 + 0.25 * g; m.trans = 0.2; }
    case 15u: { let a = vnoise3(lp * vec3f(90.0, 24.0, 90.0)); let fat = smoothstep(0.62, 0.78, vnoise3(lp * vec3f(30.0, 14.0, 44.0))); m.albedo = mix(v.col * (0.6 + 0.6 * a), vec3f(0.62, 0.5, 0.4), fat * v.param); m.rough = 0.34 + 0.2 * a; h = a; hk = 0.0016; m.trans = 0.1; }
    case 16u: { m.albedo = v.col; m.rough = 0.12; m.emis = v.param * I.par.y * (0.4 + 0.8 * vnoise3(lp * 40.0)); m.trans = 0.4; }
    case 17u: { let a = vnoise3(lp * vec3f(500.0, 500.0, 40.0)); let b = sin(v.uv.y * 420.0 + v.uv.x * 260.0); m.albedo = v.col * (0.5 + 0.65 * a) * (0.86 + 0.14 * b); m.rough = 0.88; h = b * 0.6 + a * 0.5; hk = 0.0014; m.ao = 0.75 + 0.25 * b; }
    case 19u: { let a = vnoise3(lp * 90.0 + vec3f(0.0, F.time * 0.2, 0.0)); m.albedo = mix(vec3f(0.02), vec3f(1.0, 0.3, 0.06), smoothstep(0.42, 0.75, a)); m.emis = smoothstep(0.42, 0.75, a) * 26.0 * I.par.y; m.rough = 0.95; }
    case 22u: { m.albedo = vec3f(1.0); m.emis = 0.42 / max(exposureBuf[0], 1e-6); if (blueNoise(px, 23u).x > 0.72) { m.alpha = 0.0; } }
    case 23u: { // bare skin: even tone, a little redder at the joints, faint creases across them, one nail
      let a = vnoise3(lp * 34.0); let b = vnoise3(lp * 120.0); let po = vnoise3(lp * 1500.0); let j = smoothstep(0.0, 1.0, v.param); let u = v.uv.x + (b - 0.5) * 0.06; let c3 = exp(-pow(u / 0.045, 2.0)) + 0.7 * exp(-pow((u - 0.24) / 0.04, 2.0)) + 0.6 * exp(-pow((u + 0.22) / 0.04, 2.0)); let cr = c3 * smoothstep(0.35, 0.95, v.param);
      m.albedo = v.col * mix(vec3f(0.93), vec3f(1.06, 1.04, 1.02), a) * mix(vec3f(1.0), vec3f(1.05, 0.86, 0.84), j * 0.75) * (1.0 - 0.11 * cr) * (0.96 + 0.08 * po); m.rough = 0.5 + 0.08 * a + 0.05 * po; m.trans = 0.22; h = po * 0.1 + b * 0.35 - cr * 0.3; hk = 0.0003; m.ao = 1.0 - 0.15 * cr;
      let nl = 1.0 - smoothstep(0.9, 1.0, v.uv.y); let rim = nl * smoothstep(0.78, 0.92, v.uv.y); m.albedo = mix(m.albedo, vec3f(0.56, 0.36, 0.29) * (1.0 - 0.3 * rim), nl); m.rough = mix(m.rough, 0.3, nl); h = mix(h, 0.25, nl); }
    default: { let a = vnoise3(lp * 55.0 + I.seed * 9.0); let b = vnoise3(lp * 260.0); m.albedo = v.col * (0.74 + 0.36 * a + 0.16 * b); m.rough = clamp(v.param, 0.05, 1.0); h = a * 0.6 + b * 0.4; hk = 0.0008; } } }
  let bn = bumpN(n, v.rs, h, hk * (0.25 + 0.75 * fine)); m.n = select(n, bn, hk > 0.0); return m; }
`;
export const GPASS_WGSL = /* wgsl */`
@fragment fn fs(v: VO, @builtin(front_facing) front: bool) -> GOut { let I = insts[v.inst]; let m = surfaceOf(v, front, vec2u(v.pos.xy)); if (m.alpha < 0.5) { discard; }
  var g = normalize(cross(dpdy(v.rs), dpdx(v.rs))); if (dot(g, F.camPos - v.rs) < 0.0) { g = -g; } var cls = CLASS_MODEL; if ((I.flags & 1u) != 0u) { cls = CLASS_HAND; } else if (v.mat == 13u) { cls = CLASS_FOLIAGE; }
  var s = gsurf(clamp(m.albedo, vec3f(0.0), vec3f(0.98)), m.n, clamp(m.rough, 0.04, 1.0), g, cls); s.ao = m.ao; s.metal = m.metal; s.trans = m.trans; s.emissive = m.emis; s.specCut = m.cut;
  if (m.cut > 0.85) { let V = normalize(F.camPos - v.rs); let e = 1.0 - clamp(dot(m.n, V), 0.0, 1.0); let rim = e * e * e * clamp(-dot(V, F.keyDir) * 1.3, 0.0, 1.0); s.albedo = min(s.albedo * mix(vec3f(1.0), vec3f(2.0, 1.72, 1.4), rim), vec3f(0.5)); } // light caught in the hair tips keeps the colour of the coat
  return packG(s, velocityOf(v.rs, v.prev)); }
@fragment fn fsShadow(v: VO) { if (v.mat == 10u || v.mat == 22u || v.mat == 11u) { discard; } if (v.mat == 13u) { let mid = abs(v.uv.x - 0.5) * 2.0; if (mid > pow(max(sin(clamp(v.uv.y, 0.0, 1.0) * PI), 0.0), 0.7)) { discard; } } }
`;
// icons: same surfaces, small studio light set-up
export const ICON_WGSL = /* wgsl */`
struct IC { vp: mat4x4f, eye: vec4f };
@group(2) @binding(0) var<uniform> C: IC;
@vertex fn vsIcon(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> VO { var o = vertexOf(vi, ii); o.pos = C.vp * vec4f(o.rs, 1.0); return o; }
fn aces(x: vec3f) -> vec3f { return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), vec3f(0.0), vec3f(1.0)); }
@fragment fn fsIcon(v: VO, @builtin(front_facing) front: bool) -> @location(0) vec4f { var m = surfaceOf(v, front, vec2u(v.pos.xy)); if (v.mat == 10u || v.mat == 11u) { m.alpha = 1.0; m.emis = 3.0; } if (m.alpha < 0.5) { discard; } let V = normalize(C.eye.xyz - v.rs); let n = m.n; let nv = max(dot(n, V), 0.02); let f0 = mix(vec3f(0.04), m.albedo, m.metal); let dif = m.albedo * (1.0 - m.metal); var c = vec3f(0.0);
  let L = array<vec3f, 3>(normalize(vec3f(-0.5, 0.95, 0.6)), normalize(vec3f(0.9, 0.35, 0.35)), normalize(vec3f(0.1, 0.4, -1.0))); let E = array<vec3f, 3>(vec3f(4.1, 3.9, 3.6), vec3f(0.95, 1.08, 1.3), vec3f(1.6, 1.6, 1.6));
  for (var i = 0; i < 3; i++) { let nl = max(dot(n, L[i]), 0.0); let H = normalize(L[i] + V); let a = max(m.rough * m.rough, 0.02); c += E[i] * nl * (dif / PI + F_Schlick(f0, max(dot(V, H), 0.0)) * D_GGX(max(dot(n, H), 0.0), a) * V_Smith(nv, max(nl, 1e-3), a)); }
  let R = reflect(-V, n); let env = mix(vec3f(0.12, 0.11, 0.1), vec3f(1.15, 1.2, 1.3), smoothstep(-0.4, 0.9, R.y)); c += (dif * mix(vec3f(0.26, 0.24, 0.22), vec3f(0.62, 0.66, 0.72), n.y * 0.5 + 0.5) + env * envBRDF(f0, m.rough, nv)) * m.ao; if (m.emis > 0.0) { c += m.albedo * min(m.emis, 2.5); } return vec4f(pow(aces(c * 0.92), vec3f(1.0 / 2.2)), 1.0); }
`;
