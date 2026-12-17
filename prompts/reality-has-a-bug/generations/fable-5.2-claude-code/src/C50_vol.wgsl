// light in the air: sunbeams cut by the city, and the canyon's light pouring through the rip
@group(1) @binding(0) var tDis: texture_2d<f32>;
@group(1) @binding(4) var sm0: texture_depth_2d;
@group(1) @binding(5) var sm1: texture_depth_2d;
@group(1) @binding(6) var sm2: texture_depth_2d;
struct FV { @builtin(position) pos: vec4f, @location(0) uv: vec2f };
@vertex fn vs(@builtin(vertex_index) i: u32) -> FV { let p = vec2f(f32((i << 1u) & 2u), f32(i & 2u)); return FV(vec4f(p * 2.0 - 1.0, 0.0, 1.0), vec2f(p.x, 1.0 - p.y)); }
fn smp(t: texture_depth_2d, m: mat4x4f, wp: vec3f) -> f32 { let q = m * vec4f(wp, 1.0); if (any(abs(q.xy) > vec2f(.99))) { return 1.0; } return textureSampleCompareLevel(t, sCmp, vec2f(q.x * .5 + .5, .5 - q.y * .5), q.z + .0005); }
@fragment fn fs(i: FV) -> @location(0) vec4f {
  let q = u.ivp * vec4f(i.uv.x * 2.0 - 1.0, 1.0 - i.uv.y * 2.0, .00001, 1.0); let ro = u.cam.xyz; let rd = normalize(q.xyz / q.w - ro); let dmax = min(textureLoad(tDis, vec2i(i.uv * u.res.xy), 0).r, 4200.0); let nz = ign(i.pos.xy, u.jit.z + 2.0); let N = 26; var c = vec3f(0); var T = 1.0; let mu = dot(rd, u.sun.xyz); let ph = .10 + .55 * pow(sat(mu * .5 + .5), 6.0);
  for (var k = 0; k < N; k++) { let a = (f32(k) + nz) / f32(N); let t = dmax * a * a; let dt = dmax * (2.0 * a) / f32(N); let p = ro + rd * t; if (p.y < 0.0 && u.sea.x > 0.0) { break; } let hd = exp(-max(p.y, 0.0) / 480.0); let dn = u.misc.x * (hd + .25) * .00011; var s = 1.0; if (distance(p, u.cs1.xyz) < u.cs1.w * .9) { s = smp(sm1, u.sh1, p); } else { s = smp(sm2, u.sh2, p); }
    var l = u.sunC.rgb * s * ph; let g = ripGobo(p); if (g > 0.0) { let sd = dot(p - u.ripC.xyz, u.ripN.xyz); l += u.ripL.rgb * u.ripL.w * g * 1.1 * exp(-sd / 1500.0); } { let dl = u.cur.xyz - p; l += u.curC.rgb * u.cur.w * 9000.0 / (dot(dl, dl) + 900.0); } c += T * l * dn * dt; T *= exp(-dn * dt * .55); }
  return vec4f(c, T); }
