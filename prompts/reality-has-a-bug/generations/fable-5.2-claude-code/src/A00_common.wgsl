struct Inst { m0: vec4f, m1: vec4f, m2: vec4f, col: vec4f, p: vec4f };
struct Bld { a: vec4f, b: vec4f, c: vec4f, d: vec4f, e: vec4f };
struct Gly { pos: vec4f, q: vec4f, col: vec4f, p: vec4f };
@group(0) @binding(0) var<uniform> u: U;
@group(0) @binding(1) var sRep: sampler;
@group(0) @binding(2) var sCl: sampler;
@group(0) @binding(3) var sCmp: sampler_comparison;
@group(0) @binding(4) var tNoise: texture_3d<f32>;
@group(0) @binding(5) var tHeight: texture_2d<f32>;
@group(0) @binding(6) var tAtlas: texture_2d<f32>;
@group(0) @binding(7) var tWave: texture_2d<f32>;
@group(0) @binding(8) var tWeather: texture_2d<f32>;
@group(0) @binding(9) var tEnv: texture_2d<f32>;
@group(0) @binding(10) var<storage, read> bld: array<Bld>;
@group(0) @binding(11) var<storage, read> inst: array<Inst>;
@group(0) @binding(12) var<storage, read> gly: array<Gly>;
@group(0) @binding(13) var<storage, read> fx: array<vec4f>;
const PI = 3.14159265;
fn h11(p: f32) -> f32 { var x = fract(p * 0.1031); x *= x + 33.33; x *= x + x; return fract(x); }
fn h21(p: vec2f) -> f32 { var q = fract(vec3f(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
fn h22(p: vec2f) -> vec2f { var q = fract(vec3f(p.xyx) * vec3f(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
fn h33(p: vec3f) -> vec3f { var q = fract(p * vec3f(.1031, .1030, .0973)); q += dot(q, q.yxz + 33.33); return fract((q.xxy + q.yxx) * q.zyx); }
fn vn1(x: f32) -> f32 { let i = floor(x); let f = x - i; return mix(h11(i + 71.3), h11(i + 72.3), f * f * (3.0 - 2.0 * f)) * 2.0 - 1.0; }
fn vn2(p: vec2f) -> f32 { let i = floor(p); let f = p - i; let w = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2f(1, 0)), w.x), mix(h21(i + vec2f(0, 1)), h21(i + vec2f(1, 1)), w.x), w.y); }
fn fbm2(p0: vec2f) -> f32 { var p = p0; var a = .5; var s = 0.0; for (var i = 0; i < 5; i++) { s += a * vn2(p); p = mat2x2f(1.6, 1.2, -1.2, 1.6) * p + 3.1; a *= .5; } return s; }
fn ign(p: vec2f, k: f32) -> f32 { return fract(52.9829189 * fract(dot(p + 5.588238 * k, vec2f(0.06711056, 0.00583715)))); }
fn qrot(q: vec4f, v: vec3f) -> vec3f { let t = 2.0 * cross(q.xyz, v); return v + q.w * t + cross(q.xyz, t); }
fn sat(x: f32) -> f32 { return clamp(x, 0.0, 1.0); }
fn smin(a: f32, b: f32, k: f32) -> f32 { let h = max(k - abs(a - b), 0.0) / k; return min(a, b) - h * h * k * .25; }
fn lum(c: vec3f) -> f32 { return dot(c, vec3f(.2126, .7152, .0722)); }
fn envUV(d: vec3f) -> vec2f { return vec2f(atan2(d.z, d.x) / (2.0 * PI) + .5, acos(clamp(d.y, -1.0, 1.0)) / PI); }
fn envDir(uv: vec2f) -> vec3f { let a = (uv.x - .5) * 2.0 * PI; let b = uv.y * PI; return vec3f(cos(a) * sin(b), cos(b), sin(a) * sin(b)); }
// ---- systems: textures, colours, shadows, gravity, solidity. Each switches behind a front that spreads out from a point.
fn sysv(s: vec4f, wp: vec3f) -> f32 { return mix(s.y, s.x, smoothstep(s.z, s.z * .86 - 60.0, distance(wp, u.sysO.xyz))); }
fn solidity(wp: vec3f) -> f32 { // 2 solid, 1 wire, 0 points
  let d = distance(wp, u.sysO.xyz); let s = u.sSol;
  if (s.x > .5) { if (s.y > .5) { return 2.0; } return clamp((s.z - d) / (80.0 + .16 * s.z) , -1.0, 2.0); }
  let tau = s.w - .80 * (1.0 - exp(-d / 2100.0)); if (tau < 0.0) { return 2.0; } return select(1.0, 1.0 - (tau - .95) * 2.3, tau > .95);
}
// ---- ring waves: every heavy landing in the bay
fn ringH(p: vec2f) -> f32 { var h = 0.0; for (var i = 0u; i < 16u; i++) { let e = fx[FX_ring + i]; if (e.w == 0.0 || e.z <= 0.0) { continue; } let r = distance(p, e.xy); let c = r - 150.0 * e.z; let w = 16.0 + 26.0 * e.z; h += e.w * exp(-e.z * 1.15) * exp(-c * c / (w * w)) * cos(c / w * 2.2) * sat(r / 30.0); h += e.w * 1.5 * exp(-e.z * 5.0) * exp(-r * r / 900.0) * sin(e.z * 16.0); } return h; }
fn kbDist(p: vec2f) -> f32 { let q = abs(p - u.kbd.xz) - vec2f(470.0, 168.0); return length(max(q, vec2f(0))) + min(max(q.x, q.y), 0.0); }
fn seaFront(p: vec2f) -> f32 { return u.sea.x * (1.0 + .05 * vn2(p / 90.0) + .035 * sin(atan2(p.y - u.seaO.z, p.x - u.seaO.x) * 9.0)) - distance(p, u.seaO.xz); } // >0 wet
fn eventH(p: vec2f) -> f32 {
  var h = ringH(p);
  if (u.sea.z > 0.0) { let s = seaFront(p); let k = max(s, 0.0); h += u.sea.z * (smoothstep(0.0, 26.0, k) * exp(-k / 150.0)) * (1.0 + .25 * sin(p.x / 23.0 + p.y / 31.0)); }
  if (u.kb2.w != 0.0) { let d = max(kbDist(p), 0.0); h += u.kb2.w * exp(-d / 95.0) * (1.0 + .4 * sin(d / 22.0 - u.cam.w * 7.0)); }
  return h;
}
fn waveUV(p: vec2f) -> array<vec2f, 2> { return array<vec2f, 2>(p / 210.0, mat2x2f(.8, .6, -.6, .8) * p / 47.0); }
fn calm(p: vec2f) -> f32 { return mix(.42, 1.0, smoothstep(-300.0, 900.0, p.y)); }
fn waterH(p: vec2f, lod: f32) -> f32 { let w = waveUV(p); return (textureSampleLevel(tWave, sRep, w[0], lod).x * 2.2 + textureSampleLevel(tWave, sRep, w[1], lod + 1.0).x * .25) * u.sea.w * calm(p) + eventH(p); }
// ---- the rip. In-plane metres: a along, b across. Two torn edges as functions of a.
fn ripEdges(a: f32) -> vec2f { let L = max(u.rip.y, 1.0); let s = clamp(a / L, -1.0, 1.0); let env = pow(max(1.0 - s * s, 0.0), .62); var w = u.rip.z * env; if (u.rip.w > 0.0) { w *= mix(1.0, .25 + .75 * abs(sin(a / 62.0)), u.rip.w); }
  let c = (52.0 * vn1(a / 230.0 + 3.1) + 24.0 * vn1(a / 76.0 + 9.0)) ; let j = min(w / 50.0, 1.0);
  return vec2f(c - w * (1.06 + .30 * vn1(a / 190.0 + 40.0)) - j * (15.0 * vn1(a / 31.0 + 15.0) + 7.0 * vn1(a / 11.0)), c + w * (.94 + .30 * vn1(a / 160.0 + 20.0)) + j * (15.0 * vn1(a / 35.0 + 5.0) + 7.0 * vn1(a / 12.0 + 3.0))); }
fn ripSD(a: f32, b: f32) -> f32 { if (u.rip.x <= 0.0 || abs(a) >= u.rip.y) { return -1e3; } let e = ripEdges(a); return min(e.y - b, b - e.x) * .8; } // >0 inside the opening
fn ripHit(ro: vec3f, rd: vec3f) -> vec2f { // (distance, inside) for the rip plane
  let dn = dot(rd, u.ripN.xyz); if (u.rip.x <= 0.0 || abs(dn) < 1e-5) { return vec2f(-1.0, -1e3); } let t = dot(u.ripC.xyz - ro, u.ripN.xyz) / dn; if (t <= 0.0) { return vec2f(-1.0, -1e3); } let q = ro + rd * t - u.ripC.xyz; return vec2f(t, ripSD(dot(q, u.ripA.xyz), dot(q, u.ripB.xyz))); }
// light of the canyon thrown through the rip: the hole is the stencil
fn ripGobo(p: vec3f) -> f32 { if (u.rip.x <= 0.0) { return 0.0; } let s = dot(p - u.ripC.xyz, u.ripN.xyz); if (s <= 0.0) { return 0.0; } let Ls = u.ripC.xyz - u.ripN.xyz * 820.0 + u.ripB.xyz * 420.0; let d = p - Ls; let t = 820.0 / (820.0 + s); let q = Ls + d * t - u.ripC.xyz; let a = dot(q, u.ripA.xyz); let b = dot(q, u.ripB.xyz); let k = smoothstep(-22.0, 46.0, ripSD(a, b)); let rows = .62 + .38 * smoothstep(.25, .55, fract(b / 46.0 + .1 * vn1(a / 90.0))) * smoothstep(.2, .5, vn2(vec2f(a / 17.0, floor(b / 46.0)))); return k * rows / (1.0 + pow(s / 1900.0, 2.0)); }
// ---- skies
fn sunShape(rd: vec3f) -> f32 { // angular distance to the sun's edge; the glue pulls it into a drop
  let s = u.sun.xyz; let r = normalize(cross(vec3f(0, 1, 0), s)); let up = cross(s, r); let f = dot(rd, s); if (f < 0.0) { return 1.0; } var q = vec2f(dot(rd, r), dot(rd, up)) / max(f, .05); let D = u.sunp.x; if (D < 1e-4) { return length(q) - .0155; }
  q.y -= .0; let h = clamp(q.y / D, 0.0, 1.0); let g = sat(D * 4.0); let rad = mix(.0155, .0110 + .020 * exp(-h * h * 60.0) + .046 * exp(-pow((1.0 - h) * D / .060, 2.0)) + .012 * exp(-(1.0 - h) * D / .075), g); let wob = .010 * sin(q.y * 21.0 + u.cam.w * .9) * (1.0 - h) * g; return length(vec2f(q.x + wob, q.y - h * D)) - rad; }
fn sunGlow(rd: vec3f) -> vec3f { let d = max(sunShape(rd), 0.0); return u.sunC.rgb * mix(vec3f(1), vec3f(1.1, .74, .34), sat(u.sunp.x * 4.0)) * (.055 * exp(-d * 5.5) + .22 * exp(-d * 26.0)); }
fn skyBlue(rd: vec3f) -> vec3f { let y = max(rd.y, 0.0); var c = mix(vec3f(.60, .80, .96), vec3f(.17, .44, .90), smoothstep(0.0, .30, y)); c = mix(c, vec3f(.045, .20, .66), smoothstep(.18, .95, y)); let hz = exp(-y * 16.0); let w = sat(dot(normalize(rd.xz + 1e-5), normalize(u.sun.xz)) * .5 + .5); c = mix(c, mix(vec3f(.70, .84, .95), vec3f(1.02, .93, .80), w * w), hz * .62); return c; }
fn checkCol(q: vec2f) -> vec3f { let w = max(fwidthSafe(q), 1e-4); let c = floor(q); let f = fract(q); let k = select(0.0, 1.0, (i32(c.x) + i32(c.y)) % 2 == 0); return mix(mix(vec3f(.965), vec3f(.755, .765, .785), k), vec3f(.86, .865, .875), sat(w * 1.6)); }
fn fwidthSafe(q: vec2f) -> f32 { return 0.0; }
fn checker(ro: vec3f, rd: vec3f) -> vec3f { // an empty room with nothing in it, twelve kilometres wide
  let lo = vec3f(-7000.0, -6.0, -8200.0); let hi = vec3f(7000.0, 5200.0, 5600.0); let inv = 1.0 / (rd + vec3f(1e-6)); let t0 = (lo - ro) * inv; let t1 = (hi - ro) * inv; let tm = max(t0, t1); let t = min(tm.x, min(tm.y, tm.z)); let p = ro + rd * t; var q: vec2f; var sh = 1.0; var sz = 620.0;
  if (tm.y <= tm.x && tm.y <= tm.z) { q = p.xz; if (rd.y < 0.0) { sz = 90.0; } else { sh = .97; } } else if (tm.x < tm.z) { q = p.zy; sh = .93; } else { q = p.xy; }
  q /= sz; let aa = t * .0011 / sz / max(abs(select(1.0, rd.y, sz < 100.0)), .02); let f = abs(fract(q) - .5); let c = floor(q); let k = f32(abs(i32(c.x) + i32(c.y)) % 2); var col = mix(vec3f(.56, .565, .575), vec3f(.335, .345, .365), k); col = mix(col, vec3f(.447, .455, .47), smoothstep(.12, .7, aa)); let fogk = 1.0 - exp(-t / 9000.0); let w = sat(dot(rd, u.sun.xyz) * .5 + .5); return mix(col * sh, vec3f(.46, .47, .485), fogk * .55) * (.86 + .34 * w * w); }
fn canyonGlow(ro: vec3f, rd: vec3f) -> vec3f { // colour of the deep haze on the other side
  let f = normalize(vec3f(.0, .02, -1.0)); let c = max(dot(rd, f), 0.0); let y = rd.y; var col = mix(vec3f(.020, .022, .085), vec3f(.062, .022, .105), smoothstep(-.5, .6, y)); col += vec3f(1.35, .42, .14) * pow(c, 22.0) * .42 + vec3f(1.7, .95, .48) * pow(c, 150.0) * 1.3; col += vec3f(.60, .10, .32) * pow(c, 4.0) * .16; let bk = max(-rd.z, 0.0); col += vec3f(.02, .10, .20) * pow(max(rd.z, 0.0), 2.0) * .6; return col * u.can.x; }
fn skyMode(m: f32, ro: vec3f, rd: vec3f) -> vec3f { if (m < .5) { return checker(ro, rd); } if (m < 2.5) { return skyBlue(rd) + sunGlow(rd); } return vec3f(.012, .012, .03); }
fn skyFront(rd: vec3f) -> f32 { let a = acos(clamp(dot(rd, u.skyO.xyz), -1.0, 1.0)); return smoothstep(u.sky.z, u.sky.z - .05 - .10 * u.sky.z, a + .05 * vn1(atan2(rd.x, rd.y) * 5.0 + 2.0) * u.sky.z); }
fn sky(ro: vec3f, rd: vec3f) -> vec4f { // rgb, a = how much this direction is a hole onto the code
  let k = skyFront(rd); let a = skyMode(u.sky.y, ro, rd); let b = skyMode(u.sky.x, ro, rd); var c = mix(a, b, k); let edge = k * (1.0 - k) * 4.0 * u.skyO.w; c += vec3f(.5, .8, 1.3) * edge; var hole = 0.0; if (u.sky.x > 2.5) { hole = k; } else if (u.sky.y > 2.5) { hole = 1.0 - k; } return vec4f(c, hole); }
fn sunDisc(rd: vec3f) -> vec3f { let d = sunShape(rd); let k = sat(u.sunp.x * 5.0); let honey = mix(vec3f(5.2, 2.1, .30), vec3f(17.0, 12.5, 6.2), smoothstep(.0, -.030, d)); return mix(u.sunC.rgb * 16.0, honey, k) * smoothstep(.0016, -.0016, d); } // glued, the sun is a drop of hot honey
fn env(d: vec3f, rough: f32) -> vec3f { return textureSampleLevel(tEnv, sRep, envUV(d), rough * 7.0).rgb; }
fn bad(x: f32) -> bool { return (bitcast<u32>(x) & 0x7f800000u) == 0x7f800000u; }
fn fin(c: vec3f, f: vec3f) -> vec3f { if (bad(c.x) || bad(c.y) || bad(c.z)) { return f; } return c; } // no pixel may ever be not-a-number
// ---- distance haze
fn haze(col: vec3f, ro: vec3f, rd: vec3f, t: f32) -> vec3f { let H = 620.0; let dy = rd.y; let k = u.fog.w * exp(-max(ro.y, 0.0) / H); let x = t * dy / H; let od = k * t * select((1.0 - exp(-x)) / x, 1.0 - x * .5, abs(x) < 1e-3); let f = 1.0 - exp(-od); let w = sat(dot(rd, u.sun.xyz)); return mix(col, u.fog.rgb * (1.0 + .5 * pow(w, 6.0)), f); }
// ---- glue shadows: each strand throws a blue, see-through shadow
fn glueShadow(p: vec3f) -> vec3f { if (u.glue.x <= 0.0) { return vec3f(1); } let L = u.sun.xyz; var s = 0.0; for (var i = 0u; i < 64u; i++) { let a = fx[FX_sA + i]; let b = fx[FX_sB + i]; if (b.x <= 0.0) { continue; } let d = p.xz - a.xy; let lx = L.xz; let t = max(-dot(d, lx) / dot(lx, lx), 0.0); let c = p + L * t; if (c.y < a.w) { continue; } let r = a.z * (1.0 + .6 * smoothstep(500.0, 1500.0, c.y)); let q = length(c.xz - a.xy); s = max(s, smoothstep(r * 1.5 + t * .012, r * .35, q) * smoothstep(0.0, 30.0, c.y - a.w)); } return mix(vec3f(1), vec3f(.16, .40, .78), s * .8 * u.glue.x); }
// ---- G-buffer
struct GB { @location(0) a: vec4f, @location(1) n: vec4f, @location(2) e: vec4f };
struct Mat { alb: vec3f, rough: f32, nor: vec3f, trans: f32, emi: vec3f, f0: f32 };
fn mat0(alb: vec3f, nor: vec3f, rough: f32) -> Mat { return Mat(alb, rough, nor, 0.0, vec3f(0), .04); }
fn wireD(g0: vec2f, fw0: vec2f) -> vec2f { let l = exp2(max(ceil(log2(max(fw0.x, fw0.y) * 26.0 + 1e-6)), 0.0)); let g = g0 / l; let fw = fw0 / l; // the mesh coarsens with distance, so lines never clog
  let a = abs(fract(g - .5) - .5) / (fw + 1e-6); let dg = g.x + g.y; let d = abs(fract(dg - .5) - .5) / (fw.x + fw.y + 1e-6) * 2.4; return vec2f(min(min(a.x, a.y), d), length(a)); }
fn clipped(wp: vec3f) -> bool { if (u.lens.w == 1.0 && wp.y < -.4) { return true; } return u.clip.z != 0.0 && dot(wp - u.ripC.xyz, u.ripN.xyz) < 0.0; }
fn clippedG(wp: vec3f) -> bool { if (u.lens.w == 1.0 && wp.y < -.4) { return true; } return u.clip.w != 0.0 && dot(wp - u.ripC.xyz, u.ripN.xyz) < 0.0; } // code and cursor belong to whichever side they are on
fn finish(m0: Mat, wp: vec3f, flatA: vec3f, w: vec2f) -> GB {
  var m = m0; if (clipped(wp)) { discard; } let s = solidity(wp); var g: GB; let kt = sysv(u.sTex, wp); let kc = sysv(u.sCol, wp);
  m.alb = mix(flatA, m.alb, kt); m.rough = mix(.62, m.rough, kt); m.f0 = mix(.04, m.f0, kt); m.emi = m.emi * kt; let L = lum(m.alb); m.alb = mix(vec3f(mix(.16, .82, pow(L, .62))), m.alb, kc); m.emi = mix(vec3f(lum(m.emi)), m.emi, kc); m.trans *= kt;
  if (s < 1.999) { let far = sat(distance(wp, u.cam.xyz) / 6000.0); let tint = mix(vec3f(.62, .80, 1.0), m.alb * 1.6 + .1, kc * .8);
    if (s < 1.0) { if (w.y > mix(1.9, 1.5, far) || s < 1.7 * h21(floor(wp.xz * .06) + floor(wp.y * .06) * 7.0) - 1.0) { discard; } m.emi = tint * mix(2.6, 1.6, far); m.alb = vec3f(0); m.f0 = 0.0; }
    else { let k = s - 1.0; if (w.x > mix(.95, .6, far) + k * 1.2 && h21(floor(wp.xz * .13) + floor(wp.y * .13)) > k * 1.6 - .5) { discard; } if (w.x < 1.1 + k) { m.emi = tint * mix(1.05, .40, far); m.alb = vec3f(0); m.f0 = 0.0; } } }
  if (u.sysO.w > .5 && u.sSol.y < .5) { let q = u.sSol.z - distance(wp, u.sysO.xyz); m.emi += vec3f(.10, .55, 1.5) * 1.5 * exp(-max(q, 0.0) / (30.0 + .10 * u.sSol.z)) * step(0.0, q); } // blue light rides the front as the world comes back
  if (!(dot(m.nor, m.nor) > 1e-4)) { m.nor = vec3f(0, 1, 0); } g.a = vec4f(sqrt(max(m.alb, vec3f(0))), m.rough); g.n = vec4f(m.nor, m.trans); g.e = vec4f(m.emi, m.f0); return g; }
fn finishHero(m: Mat) -> GB { var g: GB; g.a = vec4f(sqrt(max(m.alb, vec3f(0))), m.rough); g.n = vec4f(m.nor, m.trans); g.e = vec4f(m.emi, m.f0); return g; } // the one key that must survive everything
fn jitterPos(wp: vec3f) -> vec3f { let s = solidity(wp); if (s >= 1.0) { return wp; } let k = 1.0 - s; let q = wp * .006; let n = vec3f(sin(q.z * 2.1 + q.y * 1.3 + 1.0) + .5 * sin(q.y * 4.7 + q.x), sin(q.x * 1.7 - q.z * 1.1 + 2.0) + .6 * sin(q.z * 3.9), sin(q.y * 2.3 + q.x * 1.9) + .5 * sin(q.x * 4.1 + q.z)); return wp + (n * vec3f(60, 46, 60) + vec3f(0, 70, 0)) * k * k * select(1.0, .5, u.sysO.w > .5); }
