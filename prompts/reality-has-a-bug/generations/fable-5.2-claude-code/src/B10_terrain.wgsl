struct TV { @builtin(position) pos: vec4f, @location(0) wp: vec3f, @location(1) k: vec2f };
const TSZ = 14336.0;
fn terUV(p: vec2f) -> vec2f { return (p - vec2f(0.0, -2200.0)) / TSZ + .5; }
fn peakK(p: vec2f) -> f32 { var s = 0.0; var w = 1e-5; for (var i = 0u; i < 16u; i++) { let k = fx[FX_peak + i]; let d = (p - k.xy) / k.z; let g = exp(-dot(d, d) * .95); s += g * g * k.w; w += g * g; } return s / w; }
fn terH(p: vec2f) -> vec4f { let h = textureSampleLevel(tHeight, sCl, terUV(p), 0.0); let k = peakK(p); let lk = u.land.x; return vec4f(h.x * max(lk, 0.0) - (1.0 - lk) * 70.0 + h.y * k, k, h.y, h.x); }
@vertex fn vs(@builtin(vertex_index) vi: u32) -> TV {
  let n = 900u; let ij = vec2f(f32(vi % n), f32(vi / n)) / f32(n - 1u) * 2.0 - 1.0; let p = vec2f(0.0, -1100.0) + sign(ij) * pow(abs(ij), vec2f(1.55)) * vec2f(7100.0, 6000.0);
  var o: TV; let h = terH(p); var wp = vec3f(p.x, h.x, p.y); wp = jitterPos(wp); o.wp = wp; o.k = vec2f(h.y, h.z); o.pos = u.vp * vec4f(wp, 1.0); return o; }
fn cityUV(p: vec2f) -> vec2f { let d = p - vec2f(40.0, -980.0); let c = cos(-.29670597); let s = sin(-.29670597); return vec2f(d.x * c + d.y * s, -d.x * s + d.y * c); }
@fragment fn fs(i: TV) -> GB {
  let p = i.wp.xz; let h = textureSampleLevel(tHeight, sCl, terUV(p), 0.0); let w = wireD(p / 34.0, fwidth(p / 34.0)); if (u.land.x < .02) { discard; }
  let dist = distance(i.wp, u.cam.xyz); let e = 1.0 / 1024.0; let m1 = textureSampleLevel(tHeight, sCl, terUV(p) + vec2f(e, 0), 0.0); let m2 = textureSampleLevel(tHeight, sCl, terUV(p) + vec2f(0, e), 0.0);
  let lg = vec2f(m1.x - h.x, m2.x - h.x) / 14.0; let mg = h.zw - lg * .5; var gr = mix(lg, h.zw, sat(h.y / 60.0)) * mix(u.land.x, i.k.x, sat(h.y / 60.0));
  let nb = textureSampleLevel(tNoise, sRep, vec3f(p / 260.0, .3), 0.0); let nd = textureSampleLevel(tNoise, sRep, vec3f(p / 47.0, .7), 0.0); let mnt = sat(h.y * i.k.x / 60.0); gr += (nd.xy - .5) * mix(.25, 1.3, mnt) * sat(1.0 - dist / 9000.0) + (nb.yz - .5) * mnt * .8;
  let nor = normalize(vec3f(-gr.x, 1.0, -gr.y)); let sl = 1.0 - normalize(vec3f(-h.z * i.k.x, 1.0, -h.w * i.k.x)).y; let y = i.wp.y;
  let f1 = fbm2(p / 95.0); let f2 = vn2(p / 9.0); var g = mix(vec3f(.085, .19, .045), vec3f(.20, .30, .085), f1); g = mix(g, vec3f(.34, .34, .15), smoothstep(.55, .75, fbm2(p / 210.0 + 4.0)) * .5); g *= .75 + .5 * f2; let flatG = vec3f(.16, .27, .08);
  let strata = vn1((y + p.x * .12 + 60.0 * nb.y) / 38.0) * .5 + .5; let rock = mix(vec3f(.135, .125, .135), vec3f(.33, .285, .26), sat(strata * .45 + .55 * nd.z)) * (.8 + .4 * nb.z); var c = g; var fl = flatG; var rough = .95;
  let rk = smoothstep(.16, .34, sl + (nb.x - .5) * .22) * mnt; c = mix(c, rock, rk); fl = mix(fl, vec3f(.36, .34, .33), rk);
  let sn = smoothstep(560.0, 820.0, y + (nb.y - .5) * 420.0 - sl * 300.0 + (nd.x - .5) * 260.0) * (1.0 - smoothstep(.40, .56, sl + (nd.y - .5) * .30 - smoothstep(900.0, 1700.0, y) * .10)) * mnt; c = mix(c, vec3f(.93, .95, .99), sn); fl = mix(fl, vec3f(.9, .92, .96), sn); rough = mix(rough, .55, sn);
  let sand = 1.0 - smoothstep(3.6, 6.5, y + f1 * 2.0); c = mix(c, vec3f(.86, .76, .56) * (.86 + .2 * f2), sand * (1.0 - mnt)); fl = mix(fl, vec3f(.84, .74, .55), sand * (1.0 - mnt));
  // streets
  if (u.cty.x > 0.0 && abs(p.x) < 1660.0 && p.y > -1920.0 && mnt < .1) { let q = cityUV(p); let b = vec2f(92.0, 78.0); let f = abs(fract(q / b) - .5) * b; let edge = min(b.x * .5 - f.x, b.y * .5 - f.y); let aa = max(dist * .0009, .15); let road = 1.0 - smoothstep(8.0 - aa, 8.0 + aa, edge); let walk = 1.0 - smoothstep(12.5 - aa, 12.5 + aa, edge); let line = (1.0 - smoothstep(.25, .25 + aa, edge)) * step(.5, fract((q.x + q.y) / 12.0)); let bh = h21(floor(q / b)); let gq = fract(q / b) * b; let tr = smoothstep(.62, .70, vn2(q / 5.5)); var cc = mix(vec3f(.13, .25, .07), vec3f(.05, .13, .035), tr); let pv = vec3f(.46, .42, .36) * (.80 + .25 * h21(floor(q / 7.0))) ; let lot = mix(vec3f(.20, .20, .21), vec3f(.6), step(.90, fract(q.x / 3.2)) * step(.35, fract(q.y / 13.0))); cc = mix(cc, pv, step(.50, bh)); cc = mix(cc, lot, step(.82, bh)); cc = mix(cc, vec3f(.05, .13, .035), tr * step(.50, bh) * .75 * step(bh, .82)); cc = mix(cc, vec3f(.50, .48, .45), walk); cc = mix(cc, vec3f(.13, .135, .145) + .03 * f2, road); cc = mix(cc, vec3f(.85, .82, .7), line * road * .8); let k = smoothstep(1660.0, 1560.0, abs(p.x)) * smoothstep(-1920.0, -1800.0, p.y) * smoothstep(0.0, .4, u.cty.y) * (1.0 - sand); c = mix(c, cc, k); fl = mix(fl, vec3f(.5), k); }
  if (y < 1.0) { c *= .55; }
  let m = mat0(c, nor, rough); return finish(m, i.wp, fl, w); }
