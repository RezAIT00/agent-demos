// puts the two worlds together: whichever side of the rip the eye is on, the hole shows the other
@group(1) @binding(0) var tCol: texture_2d<f32>;
@group(1) @binding(1) var tDis: texture_2d<f32>;
@group(1) @binding(2) var tB: texture_2d<f32>;
@group(1) @binding(3) var tBD: texture_2d<f32>;
@group(1) @binding(4) var tCloud: texture_2d<f32>;
@group(1) @binding(5) var tVol: texture_2d<f32>;
struct FV { @builtin(position) pos: vec4f, @location(0) uv: vec2f };
struct LO { @location(0) c: vec4f, @location(1) d: f32 };
@vertex fn vs(@builtin(vertex_index) i: u32) -> FV { let p = vec2f(f32((i << 1u) & 2u), f32(i & 2u)); return FV(vec4f(p * 2.0 - 1.0, 0.0, 1.0), vec2f(p.x, 1.0 - p.y)); }
@fragment fn fs(i: FV) -> LO {
  let px = vec2i(i.pos.xy); let q = u.ivp * vec4f(i.uv.x * 2.0 - 1.0, 1.0 - i.uv.y * 2.0, .00001, 1.0); let ro = u.cam.xyz; let rd = normalize(q.xyz / q.w - ro); let a = textureLoad(tCol, px, 0); var o: LO; let dA = textureLoad(tDis, px, 0).r; let cl = textureSampleLevel(tCloud, sCl, i.uv, 0.0); let vo = textureSampleLevel(tVol, sCl, i.uv, 0.0); var A = a.rgb * cl.a + cl.rgb; A = A * vo.a + vo.rgb; var d = dA;
  var b = textureLoad(tB, px, 0).rgb; b = mix(b, vec3f(lum(b)), u.misc.z * .85); let dB = textureLoad(tBD, px, 0).r; if (a.a > 0.0) { A = mix(A, b, a.a * cl.a); if (a.a > .5) { d = dB; } }
  A = fin(A, u.fog.rgb); let rh = ripHit(ro, rd); o.c = vec4f(A, 1); o.d = d;
  if (u.lens.w > .5) { if (rh.y > 0.0 && rh.x < dA && u.can.y < .5) { o.c = vec4f(canyonGlow(ro, rd) * 1.4 + u.ripL.rgb * .18 * step(.6, fract(i.uv.y * 40.0)), 1); } return o; }
  if (u.can.y < .5) { if (rh.y > 0.0 && rh.x < dA) { o.c = vec4f(b, 1); o.d = dB; } }
  else { o.c = vec4f(b, 1); o.d = dB; if (rh.y > 0.0 && rh.x < dB) { o.c = vec4f(A, 1); o.d = max(d, rh.x); } }
  return o; }
// background of the canyon
@fragment fn fsB(i: FV) -> LO { let q = u.ivp * vec4f(i.uv.x * 2.0 - 1.0, 1.0 - i.uv.y * 2.0, .00001, 1.0); let rd = normalize(q.xyz / q.w - u.cam.xyz); var o: LO; o.c = vec4f(canyonGlow(u.cam.xyz, rd), 1); o.d = 1e6; return o; }
