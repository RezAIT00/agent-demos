// deferred lighting for the bay
@group(1) @binding(0) var gA: texture_2d<f32>;
@group(1) @binding(1) var gN: texture_2d<f32>;
@group(1) @binding(2) var gE: texture_2d<f32>;
@group(1) @binding(3) var gZ: texture_depth_2d;
@group(1) @binding(4) var sm0: texture_depth_2d;
@group(1) @binding(5) var sm1: texture_depth_2d;
@group(1) @binding(6) var sm2: texture_depth_2d;
struct FV { @builtin(position) pos: vec4f, @location(0) uv: vec2f };
@vertex fn vs(@builtin(vertex_index) i: u32) -> FV { let p = vec2f(f32((i << 1u) & 2u), f32(i & 2u)); return FV(vec4f(p * 2.0 - 1.0, 0.0, 1.0), vec2f(p.x, 1.0 - p.y)); }
struct LO { @location(0) c: vec4f, @location(1) d: f32 };
fn wpos(uv: vec2f, z: f32) -> vec3f { let q = u.ivp * vec4f(uv.x * 2.0 - 1.0, 1.0 - uv.y * 2.0, z, 1.0); return q.xyz / q.w; }
fn smp(t: texture_depth_2d, m: mat4x4f, wp: vec3f, bias: f32, off: vec2f) -> f32 { let q = m * vec4f(wp, 1.0); return textureSampleCompareLevel(t, sCmp, vec2f(q.x * .5 + .5, .5 - q.y * .5) + off, q.z + bias); }
fn sunShadow(wp: vec3f, n: vec3f, nz: f32) -> f32 { let a = nz * 6.283; let o = vec2f(cos(a), sin(a)) * .00026; let d0 = distance(wp, u.cs0.xyz); let d1 = distance(wp, u.cs1.xyz); if (d0 < u.cs0.w * .92) { let p = wp + n * .5; return .5 * (smp(sm0, u.sh0, p, .0002, o) + smp(sm0, u.sh0, p, .0002, -o)); } if (d1 < u.cs1.w * .92) { let p = wp + n * 1.6; return .5 * (smp(sm1, u.sh1, p, .0003, o) + smp(sm1, u.sh1, p, .0003, -o)); } let p = wp + n * 7.0; let q = u.sh2 * vec4f(p, 1.0); if (any(abs(q.xy) > vec2f(.99))) { return 1.0; } return smp(sm2, u.sh2, p, .0006, o * .5); }
fn cloudShade(p: vec3f) -> f32 { let t = (1500.0 - p.y) / max(u.sun.y, .1); let q = p + u.sun.xyz * t; let w = textureSampleLevel(tWeather, sCl, (q.xz + vec2f(0.0, 2200.0)) / 24000.0 + .5 + u.cld.yz, 2.0).r; return 1.0 - .55 * smoothstep(.12, .55, w) * u.cld.x; }
fn D_GGX(nh: f32, r: f32) -> f32 { let a = r * r; let d = nh * nh * (a * a - 1.0) + 1.0; return a * a / (PI * d * d + 1e-7); }
fn V_S(nl: f32, nv: f32, r: f32) -> f32 { let k = (r + 1.0) * (r + 1.0) / 8.0; return .25 / ((nl * (1.0 - k) + k) * (nv * (1.0 - k) + k) + 1e-4); }
@fragment fn fs(i: FV) -> LO {
  let px = vec2i(i.pos.xy); let z = textureLoad(gZ, px, 0); let far = wpos(i.uv, .00001); let rd = normalize(far - u.cam.xyz); let ro = u.cam.xyz; var o: LO; let noise = ign(i.pos.xy, u.jit.z);
  if (z <= 0.0) { let s = sky(ro, rd); var c = s.rgb; if (u.sky.x > .5 && u.sky.x < 2.5) { c += sunDisc(rd) * skyFront(rd) * (1.0 - u.glue.x); } else if (u.sky.x < .5) { c += u.sunC.rgb * .0; }
    if (u.lens.w < .5 && rd.y < 0.0 && (u.sky.x < .5 || u.sky.y < .5)) { let t = (-6.0 - ro.y) / rd.y; if (t > 0.0 && t < 9000.0) { let p = ro + rd * t; let sh = sunShadow(p, vec3f(0, 1, 0), noise); c *= mix(.58, 1.0, mix(1.0, sh, exp(-t / 5000.0))); } }
    if (u.sysO.w > .5 && u.sSol.y < .5 && rd.y < .01) { let gr = normalize(vec3f(rd.x, -.0001, rd.z)); let t = max(-ro.y / min(rd.y, -1e-4), 0.0); let dd = distance(ro + rd * min(t, 2e4), u.sysO.xyz); c = mix(c, vec3f(.003, .010, .030) + vec3f(.02, .20, .75) * exp(-abs(dd - u.sSol.z) / (60.0 + .25 * u.sSol.z)), smoothstep(.01, -.004, rd.y)); } // ground that is not back yet stays dark
    o.c = vec4f(c, s.a); o.d = 1e6; return o; }
  let wp = wpos(i.uv, z); let a = textureLoad(gA, px, 0); let nn = textureLoad(gN, px, 0); let e = textureLoad(gE, px, 0); let n = normalize(nn.xyz); let v = -rd; let t = distance(wp, ro); let alb = a.rgb * a.rgb; let rough = max(a.a, .035); let nl = dot(n, u.sun.xyz); let nv = max(dot(n, v), 1e-3);
  // ambient occlusion, full resolution, averaged over the sub-frames
  var ao = 1.0; if (u.lens.w < .5) { let R = clamp(t * .035, 1.2, 70.0); var occ = 0.0; let tb = normalize(cross(n, vec3f(.31, .95, .11))); let bt = cross(n, tb); for (var k = 0; k < 7; k++) { let r1 = fract(noise + f32(k) * .618034); let r2 = fract(noise * 7.13 + f32(k) * .7548777); let ph = r2 * 6.2832; let st = sqrt(r1); let dir = tb * cos(ph) * st + bt * sin(ph) * st + n * sqrt(1.0 - r1); let sr = R * (.15 + .85 * fract(noise * 3.7 + f32(k) * .569)); let q = wp + n * t * .0012 + dir * sr; let c = u.vp * vec4f(q, 1.0); let suv = vec2f(c.x / c.w * .5 + .5, .5 - c.y / c.w * .5); if (c.w <= 0.0 || any(suv < vec2f(0)) || any(suv > vec2f(1))) { continue; } let dz = textureLoad(gZ, vec2i(suv * u.res.xy), 0); if (dz > c.z / c.w * 1.0005) { let q2 = wpos(suv, dz); let gap = distance(q2, u.cam.xyz); let dd = distance(q, u.cam.xyz) - gap; occ += smoothstep(R * 2.6, R * .4, dd); } } ao = 1.0 - occ / 7.0; ao = ao * .92 + .08; }
  let shOn = sysv(u.sShd, wp); var sh = 1.0; if (nl > -.2) { sh = sunShadow(wp, n, noise) * cloudShade(wp); } sh = mix(1.0, sh, shOn); ao = mix(1.0, ao, mix(.25, 1.0, shOn)); let gs = mix(vec3f(1), glueShadow(wp), shOn);
  let sunL = u.sunC.rgb * gs; let trn = nn.w; var c = alb * sunL * (max(nl, 0.0) * sh * (1.0 - trn * .4) + trn * .55 * sat(-nl * .8 + .35) * mix(sh, 1.0, .5));
  let amb = mix(mix(u.amb2.rgb, u.amb1.rgb, smoothstep(-.9, .05, n.y)), u.amb0.rgb, smoothstep(-.1, 1.0, n.y)); let mask = mix(1.0, .62, smoothstep(60.0, 0.0, wp.y) * (1.0 - abs(n.y)) * .6); c += alb * amb * ao * mask;
  // canyon light, the cursor's own light, keyboard glow
  let g = ripGobo(wp); if (g > 0.0) { let Ld = normalize(u.ripC.xyz - u.ripN.xyz * 500.0 + u.ripB.xyz * 260.0 - wp); let w = sat(dot(n, Ld) * .85 + .15); c += alb * u.ripL.rgb * u.ripL.w * g * w * ao; let hh = normalize(Ld + v); c += u.ripL.rgb * u.ripL.w * g * D_GGX(sat(dot(n, hh)), max(rough, .12)) * V_S(sat(dot(n, Ld)), nv, rough) * (a.a * 0.0 + e.w) * sat(dot(n, Ld)) * 2.0; }
  { let dl = u.cur.xyz - u.curC.rgb * 0.0 - wp; let r2 = dot(dl, dl); let k = u.cur.w * 30000.0 / (r2 + 2500.0) * (.25 + .75 * sat(dot(n, normalize(dl)))); c += alb * u.curC.rgb * k * ao; }
  if (u.kb2.z > 0.0) { let d = max(kbDist(wp.xz), 0.0); c += alb * vec3f(1.0, .52, .2) * u.kb2.z * exp(-d / 90.0) * exp(-max(wp.y - u.kbd.y, 0.0) / 120.0) * .5; }
  // specular: sun plus the environment map
  let h = normalize(u.sun.xyz + v); let f0 = mix(vec3f(e.w), max(alb, vec3f(e.w)), select(0.0, .6, e.w > .3 && lum(alb) > .02)); let F = f0 + (1.0 - f0) * pow(1.0 - sat(dot(v, h)), 5.0); if (nl > 0.0) { c += sunL * F * min(D_GGX(sat(dot(n, h)), max(rough, .06)), 220.0) * V_S(nl, nv, rough) * nl * sh; }
  let r = reflect(-v, n); let Fe = f0 + (max(vec3f(1.0 - rough), f0) - f0) * pow(1.0 - nv, 5.0); c += env(r, sqrt(rough) * .82) * Fe * mix(ao, 1.0, .35) * (1.0 - rough * .4);
  c += e.rgb; c = haze(c, ro, rd, t); o.c = vec4f(c, 0.0); o.d = t; return o; }
