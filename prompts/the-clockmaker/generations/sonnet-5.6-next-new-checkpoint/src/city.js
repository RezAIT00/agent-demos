// The clockwork town (metres, tower at the origin, ground y = 0): concentric rings on bearings
// turning at different rates around a square with the great master gear under it, canals with
// swing bridges and locks, cable trams, waterwheels, the hundred metre master pendulum, and
// countryside that curves away into the planet.
import * as THREE from 'three';
import { makeMaterial, FRAG_METAL, FRAG_PAINT, FRAG_STONE, FRAG_COPPER } from './shaders.js';
import * as geo from './geo.js';
import { PERIOD, REGULATORS } from './train.js';
import { DEG } from './kinematics.js';
import { PLANET_NOISE, DIAL, CITY_DIR } from './planet.js';

const { extrude, lathe, merge, xf, M, instanced, circle, tube, cyl, box, sphere, torus, prep, setFinish } = geo;
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const V4 = (a, b, c, d) => new THREE.Vector4(a, b, c, d);
const TAU = Math.PI * 2;
const R_PLANET = 40000;

// rings: inner radius, outer radius, seconds per turn (sign = direction)
export const RINGS = [
  [24, 52, 21600], [60, 96, -28800], [101, 142, 14400], [154, 214, -43200], [221, 290, 32400], [304, 396, -57600],
];
const CANALS = [[52, 60], [142, 154], [290, 304]];
const GAPS = [[96, 101], [214, 221]];

// ------------------------------------------------------------ shaders
const FRAG_BUILDING = /* glsl */ `
void main(){
  vec3 Ng = faceN();
  vec3 p = vObj;
  vec3 n = normalize(vObjN);
  float fin = floor(vFin + 0.5);
  Surf s; s.Ng = Ng; s.N = Ng; s.T = vM0; s.aniso = 0.0; s.emit = vec3(0.0); s.occ = 1.0; s.coat = 0.0; s.metal = 0.0;
  s.f0 = vec3(0.04); s.albedo = vTint; s.rough = 0.6;
  float seed = vSeed.x, seed2 = vSeed.y;
  vec3 lit = vec3(0.0);
  if (fin == 1.0) {                 // roofs: verdigris, new copper, gilt or blue tile
    float course = p.y*2.4;
    float lap = (1.0 - smoothstep(0.0, 0.12 + fwidth(course), fract(course)))*aaFade(course*1.5);
    float blot = fbm3(p*0.55 + seed*9.0);
    if (seed2 < 0.10) { s.metal = 1.0; s.f0 = vec3(1.0,0.70,0.26)*(0.85+0.3*blot); s.rough = 0.24; }
    else if (seed2 < 0.24) { s.metal = 1.0; s.f0 = vec3(0.92,0.46,0.28)*(0.7+0.5*blot); s.rough = 0.34; }
    else if (seed2 < 0.36) { s.albedo = vec3(0.015,0.075,0.30)*(0.7+0.7*blot); s.rough = 0.22; s.coat = 0.8; }
    else if (seed2 < 0.44) { s.albedo = vec3(0.42,0.045,0.025)*(0.7+0.6*blot); s.rough = 0.35; s.coat = 0.5; }
    else { s.albedo = mix(vec3(0.03,0.22,0.21), vec3(0.11,0.50,0.50), smoothstep(0.3,0.7,blot)); s.rough = 0.55; }
    if (s.metal > 0.5) s.albedo = s.f0;
    s.f0 *= 1.0 - 0.35*lap; s.albedo *= 1.0 - 0.35*lap;
  } else if (fin == 2.0) {          // gilt and brass trim
    s.metal = 1.0; s.f0 = vec3(0.98,0.72,0.32); s.albedo = s.f0; s.rough = 0.22;
  } else if (fin == 3.0) {          // stone footings
    s.albedo = vec3(0.50,0.42,0.31)*(0.8+0.4*vnoise(p*1.7)); s.rough = 0.8;
  } else if (abs(n.y) < 0.6) {      // walls with windows
    float u = abs(n.x) > abs(n.z) ? p.z*sign(n.x) : -p.x*sign(n.z);
    vec2 cell = vec2(u/1.75 + 0.5, (p.y - 0.4)/2.75);
    vec2 id = floor(cell), f = fract(cell) - 0.5;
    vec2 fw = fwidth(cell);
    float side = floor(atan(n.z, n.x)*2.0 + 9.0);
    float h = hash13(vec3(id, side + seed*131.0));
    float arch = f.y > 0.12 ? length(vec2(f.x*1.75, (f.y - 0.12)*2.75)) - 0.44 : max(abs(f.x)*1.75 - 0.44, -(f.y + 0.28)*2.75);
    float aaw = max(fw.x*1.75, fw.y*2.75);
    float glass = 1.0 - smoothstep(-aaw, aaw, arch);
    float frame = (1.0 - smoothstep(-aaw, aaw, arch - 0.11)) - glass;
    float mull = (1.0 - smoothstep(0.025, 0.025 + aaw, abs(f.x)*1.75))*glass;
    bool metalWall = seed < 0.34;
    if (metalWall) {
      s.metal = 1.0; s.f0 = (seed < 0.17 ? vec3(0.95,0.72,0.36) : vec3(0.90,0.50,0.32))*(0.75 + 0.3*vnoise(p*1.1)); s.rough = 0.33;
      vec2 pl = fract(vec2(u/0.875, p.y/0.92)) - 0.5;
      float seam = max(1.0 - smoothstep(0.0, 0.05, 0.5 - abs(pl.x)), 1.0 - smoothstep(0.0, 0.05, 0.5 - abs(pl.y)))*aaFade(u*2.3);
      s.f0 *= 1.0 - 0.4*seam; s.albedo = s.f0;
    } else {
      vec2 tl = vec2(u/0.32, p.y/0.32);
      float th = hash12(floor(tl) + seed*57.0);
      float grout = max(1.0 - smoothstep(0.0, 0.07, 0.5 - abs(fract(tl.x) - 0.5)), 1.0 - smoothstep(0.0, 0.07, 0.5 - abs(fract(tl.y) - 0.5)));
      float tfade = aaFade(tl.x);
      s.albedo = vTint*mix(1.0, 0.72 + 0.56*th, tfade)*(1.0 - 0.3*grout*tfade);
      s.rough = 0.25; s.coat = 0.6;
      // a banding course of contrasting tiles under each floor line
      float band = 1.0 - smoothstep(0.05, 0.05 + fw.y, abs(f.y + 0.43));
      s.albedo = mix(s.albedo, vec3(0.78,0.68,0.48), band*0.85);
    }
    float far = smoothstep(0.25, 0.6, aaw/0.9);
    float litP = 0.04 + uDusk*0.72;
    float on = step(h, litP);
    vec3 warm = mix(vec3(1.0,0.52,0.14), vec3(1.0,0.76,0.38), hash12(id + seed));
    if (frame > 0.01 || mull > 0.01) { float t = clamp(frame + mull, 0.0, 1.0); s.metal = mix(s.metal, 1.0, t); s.f0 = mix(s.f0, vec3(0.95,0.72,0.34), t); s.albedo = mix(s.albedo, s.f0, t); s.coat *= 1.0 - t; }
    float g = glass*(1.0 - mull);
    if (g > 0.01) { s.metal *= 1.0 - g; s.f0 = mix(s.f0, vec3(0.06), g); s.albedo = mix(s.albedo, vec3(0.012,0.018,0.03), g); s.rough = mix(s.rough, 0.06, g); s.coat *= 1.0 - g; }
    lit = warm*g*on*(1.2 + 2.0*hash12(id*3.1 + seed))*(0.5 + 0.9*uDusk);
    lit = mix(lit, vec3(1.0,0.60,0.22)*litP*0.5, far);
  } else { s.albedo = vTint*0.6; s.rough = 0.7; }
  s.emit = lit;
  vec3 d, a; shadeSurf(s, vW, d, a);
  writeOut(d, a, s.N);
}
`;

const FRAG_PAVING = /* glsl */ `
uniform vec4 uRing;   // inner, outer, radial streets, rail radius
void main(){
  vec3 Ng = faceN();
  vec3 p = vObj;
  float r = length(p.xz), a = atan(p.z, p.x);
  Surf s; s.Ng = Ng; s.N = Ng; s.T = vM0; s.aniso = 0.0; s.emit = vec3(0.0); s.occ = 1.0; s.coat = 0.0; s.metal = 0.0; s.f0 = vec3(0.04); s.rough = 0.7;
  if (abs(normalize(vObjN).y) < 0.6) {     // retaining walls: riveted copper and stone
    vec2 uv = vec2(a*r/1.6, p.y/0.7);
    float seam = max(1.0 - smoothstep(0.0, 0.08, 0.5 - abs(fract(uv.x) - 0.5)), 1.0 - smoothstep(0.0, 0.1, 0.5 - abs(fract(uv.y) - 0.5)))*aaFade(uv.x);
    s.albedo = mix(vec3(0.36,0.27,0.18), vec3(0.10,0.30,0.24), smoothstep(0.4,0.65,fbm3(p*0.35)))*(1.0 - 0.4*seam);
    s.rough = 0.6;
  } else {
    float seg = uRing.z;
    float sa = a/6.2831853*seg;
    float radialSt = (1.0 - smoothstep(2.2, 2.2 + fwidth(r), abs(fract(sa) - 0.5)*6.2831853/seg*r));
    float boul = 1.0 - smoothstep(3.0, 3.0 + fwidth(r), abs(r - uRing.w));
    float kerb = min(r - uRing.x, uRing.y - r);
    float quay = 1.0 - smoothstep(2.0, 2.0 + fwidth(r), kerb);
    // setts laid in arcs
    vec2 sett = vec2(a*floor(r/0.55)*0.55/0.42, r/0.55);
    float sh = hash12(floor(sett));
    float fade = aaFade(sett.y);
    vec3 stone = vec3(0.60,0.50,0.35)*mix(1.0, 0.72 + 0.56*sh, fade);
    // courtyards and gardens between the streets
    float yard = fbm3(vec3(p.xz*0.07, 3.0));
    vec3 col = mix(vec3(0.30,0.20,0.13), vec3(0.055,0.16,0.045), smoothstep(0.50,0.56,yard));
    col = mix(col, vec3(0.45,0.17,0.07), smoothstep(0.62,0.68,fbm3(vec3(p.xz*0.12, 9.0))));
    col *= 0.8 + 0.4*vnoise(vec3(p.xz*1.3, 0.0))*aaFade(p.x*1.3);
    col = mix(col, stone, max(max(radialSt, boul), quay));
    s.albedo = col; s.rough = 0.75;
    // brass inlays and the tram rails
    float rail = 1.0 - smoothstep(0.07, 0.07 + fwidth(r), min(abs(r - uRing.w - 0.9), abs(r - uRing.w + 0.9)));
    float edge = 1.0 - smoothstep(0.22, 0.22 + fwidth(r), abs(kerb - 0.35));
    float inlay = max(rail*clamp(0.14/max(fwidth(r),1e-3), 0.0, 1.0), edge);
    if (inlay > 0.0) { s.metal = inlay; s.f0 = mix(vec3(0.04), vec3(0.98,0.70,0.30), inlay); s.albedo = mix(col, vec3(0.98,0.70,0.30), inlay); s.rough = mix(0.75, 0.24, inlay); }
  }
  vec3 d, a2; shadeSurf(s, vW, d, a2);
  writeOut(d, a2, s.N);
}
`;

const FRAG_WATER = /* glsl */ `
void main(){
  vec3 p = vObj;
  float t = uFilmTime;
  vec2 q = p.xz;
  float fade = aaFade(p.x*0.9);
  vec2 g = vec2(vnoise(vec3(q*0.9 + vec2(t*0.5, 0.0), t*0.35)), vnoise(vec3(q*0.9 + 17.0 - vec2(0.0, t*0.45), t*0.35))) - 0.5;
  g += (vec2(vnoise(vec3(q*0.23, t*0.2)), vnoise(vec3(q*0.23+5.0, t*0.2))) - 0.5)*0.8;
  vec3 N = normalize(faceN() + toW(vec3(g.x, 0.0, g.y))*0.16*(0.35 + 0.65*fade));
  vec3 V = normalize(cameraPosition - vW);
  float NoV = clamp(dot(N,V), 0.0, 1.0);
  float F = 0.02 + 0.98*pow5(1.0 - NoV);
  vec3 R = reflect(-V, N);
  float sh = shadowAt(vW, faceN());
  vec3 body = vec3(0.004,0.10,0.13)*(irrAt(N) + uKeyColor[uDomain]*0.10*sh);
  vec3 H = normalize(V + uKeyDir[uDomain]);
  vec3 spec = uKeyColor[uDomain]*D_ggx(clamp(dot(N,H),0.0,1.0), 0.02)*0.02*sh;
  writeOut(body*(1.0 - F) + spec, envAt(R, 0.04)*max(F, 0.06), N);
}
`;

const FRAG_COUNTRY = /* glsl */ `
${PLANET_NOISE}
${DIAL}
uniform mat3 uCityRot;
uniform float uNight;
uniform float uHigh;
void main(){
  vec3 Ng = faceN();
  vec3 p = vObj;
  float r = length(p.xz), a = atan(p.z, p.x);
  float px = length(fwidth(p.xz));
  if (uHigh > 0.0 && hash12(gl_FragCoord.xy + uJit.xy*61.0) < uHigh*smoothstep(430.0, 950.0, r)) discard;
  // the planet's own plates under everything
  vec3 pd = normalize(uCityDir + uCityRot*vec3(p.x, 0.0, p.z)/${R_PLANET}.0);
  vec2 pl = plates(pd, 9.0);
  float kind = pl.y;
  vec3 plate = kind < 0.45 ? vec3(1.0,0.70,0.27) : kind < 0.72 ? vec3(0.95,0.52,0.36) : vec3(0.92,0.76,0.40);
  // irregular fields: enamel plots with hedgerows, orchards and furrows
  vec2 wp2 = p.xz + 34.0*(vec2(vnoise(vec3(p.xz/130.0, 0.0)), vnoise(vec3(p.xz/130.0, 4.0))) - 0.5);
  vec2 g = wp2/52.0;
  vec2 gi = floor(g), gf = fract(g);
  float d1 = 9.0, d2 = 9.0; vec2 id = gi;
  for (int j = -1; j <= 1+uZero; j++) for (int i = -1; i <= 1+uZero; i++) {
    vec2 o = vec2(i, j);
    vec2 pt = o + 0.12 + 0.76*hash22(gi + o) - gf;
    float dd = max(abs(pt.x), abs(pt.y))*0.55 + length(pt)*0.45;
    if (dd < d1) { d2 = d1; d1 = dd; id = gi + o; } else if (dd < d2) d2 = dd;
  }
  float h = hash12(id), h2 = hash12(id + 31.0);
  vec3 field = h < 0.26 ? vec3(0.05,0.20,0.045) : h < 0.46 ? vec3(0.40,0.245,0.045) : h < 0.58 ? vec3(0.19,0.075,0.032)
             : h < 0.72 ? vec3(0.025,0.115,0.095) : h < 0.87 ? vec3(0.14,0.17,0.035) : vec3(0.30,0.185,0.085);
  field *= 0.72 + 0.56*h2;
  float fa = h2*6.28;
  float row = dot(p.xz, vec2(cos(fa), sin(fa)));
  float furrow = sin(row*1.7)*aaFade(row*1.7);
  field *= 1.0 + 0.24*furrow;
  float orchard = step(0.80, h2)*(1.0 - smoothstep(0.22, 0.34, length(fract(p.xz/7.0) - 0.5)))*aaFade(p.x/7.0*2.0);
  field = mix(field, vec3(0.012,0.060,0.012), orchard);
  field *= 0.82 + 0.36*fbm3(vec3(p.xz/23.0, 2.0));
  float hedge = 1.0 - smoothstep(0.035, 0.06 + px/52.0, d2 - d1);
  field = mix(field, vec3(0.016,0.045,0.014), hedge*clamp(3.0/max(px,0.1), 0.0, 1.0));
  // avenues and a ring road close to the walls
  float spoke = (1.0 - smoothstep(4.0, 4.0 + px, abs(fract(a/6.2831853*12.0 + 0.5) - 0.5)*6.2831853/12.0*r));
  float ringRoad = 1.0 - smoothstep(3.0, 3.0 + px, abs(r - 560.0));
  float road = max(spoke*(1.0 - smoothstep(600.0, 660.0, r)), ringRoad)*clamp(7.0/max(px, 0.1), 0.0, 1.0);
  Dial dl = dialAt(r, a, px, uFilmTime, field);
  Surf s; s.Ng = Ng; s.N = Ng; s.T = vM0; s.aniso = dl.aniso; s.emit = vec3(0.0); s.occ = 1.0; s.coat = dl.coat;
  vec3 col = mix(dl.col, vec3(0.95,0.70,0.32), road);
  s.metal = mix(dl.metal, 0.8, road); s.rough = mix(dl.rough, 0.28, road);
  s.albedo = col; s.f0 = mix(vec3(0.035), col, s.metal);
  vec3 radial = vec3(cos(a), 0.0, sin(a)), tang = vec3(-sin(a), 0.0, cos(a));
  s.N = normalize(Ng + toW(radial*dl.tilt.x + tang*dl.tilt.y));
  if (dl.aniso > 0.01) s.T = toW(radial);
  s.emit = dl.emit;
  // lamps along the roads and in the villages after sunset
  if (uDusk > 0.01) {
    vec2 lg = p.xz/14.0; vec3 lh = hash33(vec3(floor(lg), 5.0));
    float village = smoothstep(0.56, 0.72, fbm3(vec3(p.xz/210.0, 1.0)));
    village *= (1.0 - dl.wheel)*(1.0 - smoothstep(900.0, 1400.0, r));
    float lamp = step(0.72, lh.x)*(village + road*0.8)*(1.0 - smoothstep(0.08, 0.22, length(fract(lg) - 0.3 - 0.4*lh.yz)));
    lamp = mix(lamp, (village + road*0.8)*0.04, smoothstep(2.0, 7.0, px));
    s.emit += vec3(1.0,0.60,0.20)*lamp*7.0*uDusk;
  }
  vec3 d, a2; shadeSurf(s, vW, d, a2);
  writeOut(d, a2, s.N);
}
`;

const FRAG_LEAF = /* glsl */ `
void main(){
  vec3 Ng = faceN();
  vec3 p = vObj;
  float fade = aaFade(p.x*7.0 + p.y*7.0);
  vec3 bump = vec3(vnoise(p*6.5), vnoise(p*6.5+11.0), vnoise(p*6.5+23.0)) - 0.5;
  vec3 N = normalize(Ng + toW(bump)*1.5*(0.3 + 0.7*fade));
  float clump = vnoise(p*3.1);
  float leaf = vnoise(p*13.0);
  Surf s;
  s.albedo = vFin > 2.5 ? vec3(0.09,0.05,0.025) : vTint*(0.55 + 0.75*clump)*(1.0 + (leaf - 0.5)*0.8*fade);
  s.f0 = vec3(0.025); s.metal = 0.0; s.rough = 0.65; s.N = N; s.Ng = Ng; s.T = vM0; s.aniso = 0.0; s.coat = 0.0;
  s.emit = vec3(0.0); s.occ = 0.55 + 0.45*clamp(p.y*0.35 - 0.5, 0.0, 1.0);
  vec3 V = normalize(cameraPosition - vW);
  float back = pow(clamp(dot(-V, uKeyDir[uDomain]), 0.0, 1.0), 3.0);
  s.emit = s.albedo*uKeyColor[uDomain]*back*0.12;
  vec3 d, a; shadeSurf(s, vW, d, a);
  writeOut(d, a, N);
}
`;

const FRAG_LAMP = /* glsl */ `
void main(){
  vec3 N = faceN();
  vec3 V = normalize(cameraPosition - vW);
  float k = 0.6 + 0.6*clamp(dot(N,V),0.0,1.0);
  writeOut(vTint*k*(0.10 + 1.25*uDusk), envAt(reflect(-V,N), 0.1)*0.05, N);
}
`;

// ------------------------------------------------------------ building variants (metres)
function prism(w, h, d) {          // gabled roof, ridge along x
  const mb = new geo.MB();
  const A = [-w / 2, 0, -d / 2], B = [w / 2, 0, -d / 2], C = [w / 2, 0, d / 2], D = [-w / 2, 0, d / 2];
  const E = [-w / 2, h, 0], F = [w / 2, h, 0];
  const n1 = V3(0, d / 2, h).normalize().toArray(), n0 = [n1[0], n1[1], -n1[2]];
  mb.quad(D, C, F, E, n1, n1, n1, n1, 1);
  mb.quad(B, A, E, F, n0, n0, n0, n0, 1);
  mb.triN(A, D, E, [-1, 0, 0], [-1, 0, 0], [-1, 0, 0], 0);
  mb.triN(B, C, F, [1, 0, 0], [1, 0, 0], [1, 0, 0], 0);
  return mb.build();
}
const fin = (g, f) => setFinish(prep(g), f);
const at = (g, x, y, z, ry = 0) => xf(g, { p: [x, y, z], r: [0, ry, 0] });

function building(rnd) {
  const kind = Math.floor(rnd() * 8);
  const parts = [];
  const w = 5 + rnd() * 5, d = 4.5 + rnd() * 3.5;
  const floors = 2 + Math.floor(rnd() * 3.2);
  const h = floors * 2.75 + 0.7;
  const body = (bw, bh, bd, y = 0) => parts.push(at(fin(box(bw, bh, bd), 0), 0, y + bh / 2, 0));
  const cornice = (bw, bd, y) => parts.push(at(fin(box(bw + 0.5, 0.28, bd + 0.5, 0.08), 2), 0, y, 0));
  const chimney = (x, z, y) => { parts.push(at(fin(box(0.55, 1.5, 0.55), 3), x, y, z)); parts.push(at(fin(cyl(0.18, 0.5, 10), 2), x, y + 0.95, z)); };
  parts.push(at(fin(box(w + 0.35, 0.7, d + 0.35, 0.1), 3), 0, 0.35, 0));
  if (kind <= 2) {                                   // gabled houses with dormers
    body(w, h, d);
    cornice(w, d, h);
    const rh = 1.8 + rnd() * 2.2;
    parts.push(at(prism(w + 0.5, rh, d + 0.6), 0, h + 0.1, 0));
    parts.push(at(fin(cyl(0.09, w + 0.7, 8).rotateZ(Math.PI / 2), 2), 0, h + rh + 0.1, 0));
    for (let i = 0; i < 2 + Math.floor(rnd() * 2); i++) {
      const x = -w / 2 + 1 + rnd() * (w - 2), sz = rnd() < 0.5 ? 1 : -1;
      parts.push(at(fin(box(0.9, 0.9, 0.9), 0), x, h + rh * 0.32, sz * d * 0.3));
      parts.push(at(prism(1.1, 0.5, 1.1), x, h + rh * 0.32 + 0.45, sz * d * 0.3, Math.PI / 2));
    }
    chimney(w * 0.3, d * 0.15, h + rh * 0.7); if (rnd() < 0.6) chimney(-w * 0.32, -d * 0.18, h + rh * 0.6);
  } else if (kind === 3) {                           // mansard block with a roof gear
    body(w, h, d);
    cornice(w, d, h);
    const mans = lathe([[0, 0], [1, 0], [0.74, 0.75], [0.45, 1.0], [0, 1.0]], 4, { sharp: 20, a0: Math.PI / 4 });
    parts.push(fin(xf(mans, { p: [0, h + 0.1, 0], s: [(w + 0.4) / 1.414, 2.0, (d + 0.4) / 1.414] }), 1));
    const gz = extrude(geo.cycloidWheel(24, 0.14, { steps: 3 }), geo.crossings(5, 0.35, 1.3, 0.22), { h: 0.14, y: -0.07, b: 0.03, bk: 1 });
    parts.push(fin(xf(gz, { p: [w * 0.1, h + 2.4, 0], r: [Math.PI / 2, 0, 0] }), 2));
    chimney(-w * 0.28, 0, h + 2.1);
  } else if (kind === 4) {                           // octagonal turret with a spire
    const r = 2.2 + rnd() * 1.4, th = h + 4 + rnd() * 5;
    parts.push(fin(lathe([[r + 0.2, 0], [r + 0.2, 0.7], [r, 0.7], [r, th], [0, th]], 8, { sharp: 20 }), 0));
    parts.push(fin(lathe([[r + 0.45, th], [r + 0.45, th + 0.3], [r * 0.9, th + 0.6], [r * 0.42, th + r * 1.5], [0.1, th + r * 2.5], [0, th + r * 2.5]], 8, { sharp: 20 }), 1));
    parts.push(at(fin(sphere(0.28, 12, 8), 2), 0, th + r * 2.55, 0));
    parts.push(at(fin(cyl(0.05, 1.4, 6), 2), 0, th + r * 2.5 + 0.8, 0));
    for (const y of [th * 0.5, th - 0.2]) parts.push(at(fin(torus(r + 0.08, 0.14, 32, 6), 2), 0, y, 0));
  } else if (kind === 5) {                           // domed hall
    const r = Math.min(w, d) * 0.46;
    body(w, h * 0.8, d);
    cornice(w, d, h * 0.8);
    parts.push(fin(lathe([[r, h * 0.8], [r, h * 0.8 + 1.2], [0, h * 0.8 + 1.2]], 24, { sharp: 30 }), 0));
    const dome = [];
    for (let i = 0; i <= 10; i++) { const a = (i / 10) * Math.PI / 2; dome.push([r * 1.04 * Math.cos(a), h * 0.8 + 1.2 + r * 1.05 * Math.sin(a)]); }
    parts.push(fin(lathe(dome, 32, { sharp: 60 }), 1));
    const top = h * 0.8 + 1.2 + r * 1.05;
    parts.push(fin(lathe([[0.55, top - 0.1], [0.55, top + 0.9], [0.7, top + 1.0], [0.12, top + 1.7], [0, top + 1.7]], 10), 2));
    for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU; parts.push(fin(tube(dome.map(([rr, y]) => [rr * 1.01 * Math.cos(a), y, rr * 1.01 * Math.sin(a)]), 0.09, 5), 2)); }
  } else if (kind === 6) {                           // stepped warehouse with a hoist
    body(w, h * 0.65, d);
    cornice(w, d, h * 0.65);
    body(w * 0.7, h * 0.45, d * 0.8, h * 0.65);
    cornice(w * 0.7, d * 0.8, h * 1.1);
    parts.push(at(prism(w * 0.7, 1.4, d * 0.8), 0, h * 1.1 + 0.12, 0));
    parts.push(at(fin(box(0.2, 0.2, 2.4), 2), w * 0.2, h * 1.05, d * 0.55));
    parts.push(at(fin(torus(0.4, 0.07, 20, 5).rotateZ(Math.PI / 2), 2), w * 0.2, h * 1.05 - 0.35, d * 0.55 + 1.1));
  } else {                                           // tall narrow townhouse
    const tw = w * 0.62, th = h + 2.6;
    body(tw, th, d * 0.9);
    cornice(tw, d * 0.9, th);
    const pyr = lathe([[0, 0], [1, 0], [0.5, 0.55], [0.0, 1.0]], 4, { sharp: 20, a0: Math.PI / 4 });
    parts.push(fin(xf(pyr, { p: [0, th + 0.1, 0], s: [(tw + 0.5) / 1.414, 3.4, (d * 0.9 + 0.5) / 1.414] }), 1));
    parts.push(at(fin(sphere(0.2, 10, 8), 2), 0, th + 3.55, 0));
    chimney(tw * 0.25, -d * 0.2, th + 1.2);
    parts.push(at(fin(box(tw * 0.6, 2.2, 0.7), 0), 0, th * 0.55, d * 0.45 + 0.25));
    parts.push(at(prism(tw * 0.7, 0.8, 1.0), 0, th * 0.55 + 1.12, d * 0.45 + 0.25));
  }
  const g = merge(parts);
  g.userData.size = [w, d];
  return g;
}

const WALLS = [[0.78, 0.66, 0.46], [0.62, 0.10, 0.055], [0.03, 0.20, 0.42], [0.02, 0.30, 0.28], [0.80, 0.42, 0.07], [0.55, 0.20, 0.10], [0.12, 0.28, 0.10], [0.72, 0.58, 0.60], [0.86, 0.76, 0.55]];

function treeGeometry(rnd) {
  const parts = [fin(xf(cyl(0.22, 2.2, 7), { p: [0, 1.1, 0] }), 3)];
  for (let i = 0; i < 11; i++) {
    const g = new THREE.IcosahedronGeometry(0.55 + rnd() * 0.6, 3);
    const p = g.attributes.position, n = g.attributes.normal;
    for (let k = 0; k < p.count; k++) {
      const v = V3(p.getX(k), p.getY(k), p.getZ(k));
      const u = v.clone().normalize();
      const j = 1 + 0.22 * Math.sin(u.x * 11.1 + i) * Math.sin(u.y * 9.3 + 2 * i) * Math.sin(u.z * 12.7) + 0.12 * Math.sin(u.x * 23 + u.z * 19 + u.y * 17);
      p.setXYZ(k, v.x * j, v.y * j, v.z * j);
      n.setXYZ(k, u.x, u.y, u.z);
    }
    const a = i * 2.4, rr = 0.35 + rnd() * 0.85;
    parts.push(fin(xf(g, { p: [Math.cos(a) * rr * (i ? 1 : 0), 2.5 + (i / 11) * 1.9 + rnd() * 0.4, Math.sin(a) * rr * (i ? 1 : 0)] }), 0));
  }
  return merge(parts);
}

const personGeometry = () => merge([
  xf(lathe([[0, 0.55], [0.24, 0.55], [0.17, 1.1], [0.2, 1.42], [0.09, 1.5], [0, 1.5]], 8, { sharp: 50 }), {}),
  xf(sphere(0.14, 8, 6), { p: [0, 1.66, 0] }),
  xf(box(0.09, 0.62, 0.11), { p: [-0.08, 0.31, 0.05] }),
  xf(box(0.09, 0.62, 0.11), { p: [0.08, 0.31, -0.05] }),
  xf(lathe([[0, 1.76], [0.18, 1.76], [0.18, 1.8], [0.10, 1.81], [0.09, 1.94], [0, 1.94]], 8), {}),
]);

function tramGeometry() {
  const body = fin(box(2.0, 1.7, 5.4, 0.25), 0);
  body.translate(0, 1.45, 0);
  const roof = fin(box(2.2, 0.25, 5.7, 0.1), 2); roof.translate(0, 2.42, 0);
  const skirt = fin(box(2.1, 0.35, 5.5, 0.08), 2); skirt.translate(0, 0.55, 0);
  const wheels = [];
  for (const x of [-0.9, 0.9]) for (const z of [-1.8, 1.8]) wheels.push(fin(xf(cyl(0.42, 0.18, 14), { p: [x, 0.42, z], r: [0, 0, Math.PI / 2] }), 2));
  const grip = fin(xf(cyl(0.06, 1.1, 6), { p: [0, 3.0, 0] }), 2);
  return merge([body, roof, skirt, grip, ...wheels]);
}

// annulus slab with side walls
const ringSlab = (r0, r1, depth, seg = 256) => lathe([[r0, -depth], [r1, -depth], [r1, -0.05], [r1 - 0.12, 0], [r0 + 0.12, 0], [r0, -0.05], [r0, -depth]], seg, { sharp: 30 });
const toothRing = (r, m, th, y, inward = false) => {
  const z = Math.round((2 * r) / m);
  const mm = (2 * r) / z;
  return extrude(geo.involute(z, mm, { steps: 3 }), [circle(r - 2.4 * mm, 360)], { h: th, y, b: mm * 0.12, bk: 1 });
};

export function buildCity(domain) {
  const rnd = geo.mulberry(5021);
  const root = new THREE.Group();
  const metal = (color, rough, pat = 0, arg = V4(1, 0, 1, 1)) => makeMaterial(FRAG_METAL, { uColor: V3(...color), uRough: rough, uPat: pat, uPatArg: arg, uCoat: 0, uWear: 0 }, { domain });
  const paint = (color, rough, coat = 0, mottle = 0.3, scale = 0.6) => makeMaterial(FRAG_PAINT, { uColor: V3(...color), uRough: rough, uCoat: coat, uMottle: mottle, uScale: scale }, { domain });
  const mats = {
    building: makeMaterial(FRAG_BUILDING, {}, { domain }),
    brass: metal([0.93, 0.70, 0.33], 0.28, 7, V4(2.4, 0, 0.7, 1)),
    gold: metal([1.0, 0.70, 0.27], 0.22),
    copper: metal([0.90, 0.48, 0.30], 0.32),
    steel: metal([0.55, 0.54, 0.52], 0.3),
    iron: paint([0.015, 0.09, 0.08], 0.45, 0.6),
    red: paint([0.35, 0.025, 0.015], 0.4, 0.7),
    stone: makeMaterial(FRAG_STONE, { uColor: V3(0.55, 0.46, 0.34), uCourse: V4(0.9, 2.0, 0.04, 0.6) }, { domain }),
    deep: paint([0.045, 0.03, 0.022], 0.9, 0, 0.6, 0.2),
    water: makeMaterial(FRAG_WATER, {}, { domain }),
    leaf: makeMaterial(FRAG_LEAF, {}, { domain }),
    person: paint([1, 1, 1], 0.7, 0, 0.3, 4),
    lampGlow: makeMaterial(FRAG_LAMP, {}, { domain }),
    verd: makeMaterial(FRAG_COPPER, { uArg: V4(96, 0.75, 2.0, 0) }, { domain }),
  };
  const country = makeMaterial(FRAG_COUNTRY, { uCityDir: CITY_DIR.clone(), uCityRot: new THREE.Matrix3(), uNight: 0, uHigh: 0 }, { domain });
  const add = (g, mat, parent = root) => { const o = new THREE.Mesh(g, mat); parent.add(o); return o; };
  const group = (x, y, z, parent = root) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };

  // ---------------------------------------------------------- the square and the great gear under it
  add(ringSlab(0, 16, 1.2, 128), makeMaterial(FRAG_PAVING, { uRing: V4(-2, 16, 8, 10.5) }, { domain }));
  add(lathe([[16, -7.5], [24, -7.5]].reverse(), 128), mats.deep);
  add(lathe([[0.1, -7.4], [24, -7.4]].reverse(), 96), mats.deep);
  const master = group(0, -3.4, 0);
  add(extrude(geo.involute(72, 46 / 72, { steps: 5 }), geo.crossings(8, 5.5, 20.2, 2.0, { curve: 0.12, steps: 24 }), { h: 1.2, y: -0.6, b: 0.12, bk: 2 }), mats.brass, master);
  // a second 72 tooth wheel lower on the same arbor drives the twelve leaf pinions in the pit
  const PM = 39 / 84;                                   // module for a centre distance of 19.5 m
  add(extrude(geo.involute(72, PM, { steps: 5 }), geo.crossings(6, 3.0, 15.0, 1.5, { curve: 0.1, steps: 20 }), { h: 0.9, y: -2.25, b: 0.09, bk: 2 }), mats.brass, master);
  add(torus(19.6, 0.32, 200, 8).translate(0, 0.66, 0), mats.gold, master);
  add(torus(6.2, 0.28, 96, 8).translate(0, 0.66, 0), mats.gold, master);
  for (let k = 0; k < 16; k++) { const a = (k / 16) * TAU; add(xf(cyl(0.34, 0.3, 12), { p: [19.6 * Math.cos(a), 0.9, 19.6 * Math.sin(a)] }), mats.steel, master); }
  const pitGears = [];
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * TAU + 0.42;
    const g = group(25.0 * Math.cos(a) * 0.78, -5.2, 25.0 * Math.sin(a) * 0.78);
    add(extrude(geo.involute(12, PM, { steps: 5 }), [], { h: 1.0, y: -0.5, b: 0.08, bk: 2 }), mats.steel, g);
    add(extrude(geo.involute(72, 0.2, { steps: 3 }), geo.crossings(5, 2, 6, 0.9), { h: 0.5, y: 0.5, b: 0.04, bk: 1 }), mats.copper, g);
    pitGears.push([g, -1]);
  }
  // footbridges over the pit
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * TAU + 0.2;
    const br = group(0, 0, 0);
    br.rotation.y = -a;
    add(xf(box(8.4, 0.35, 3.0, 0.08), { p: [20, -0.18, 0] }), mats.stone, br);
    for (const z of [-1.4, 1.4]) {
      add(xf(box(8.4, 0.1, 0.1), { p: [20, 1.0, z] }), mats.gold, br);
      for (let x = 16.4; x < 23.8; x += 1.0) add(xf(cyl(0.05, 1.0, 6), { p: [x, 0.5, z] }), mats.iron, br);
    }
  }

  // ---------------------------------------------------------- the turning rings
  const variants = [];
  for (let i = 0; i < 40; i++) variants.push(building(rnd));
  const trees = [treeGeometry(rnd), treeGeometry(rnd), treeGeometry(rnd)];
  const person = personGeometry(), tram = tramGeometry();
  const foliage = [[0.045, 0.19, 0.035], [0.10, 0.26, 0.035], [0.48, 0.26, 0.02], [0.45, 0.09, 0.015], [0.03, 0.13, 0.07]];
  const coats = [[0.45, 0.03, 0.03], [0.03, 0.06, 0.28], [0.05, 0.05, 0.06], [0.6, 0.5, 0.35], [0.02, 0.2, 0.14], [0.55, 0.28, 0.03]];
  const rings = [];
  const tint = (c, j = 0.18) => new THREE.Color().setRGB(c[0] * (1 - j + 2 * j * rnd()), c[1] * (1 - j + 2 * j * rnd()), c[2] * (1 - j + 2 * j * rnd()));
  const lampPos = [];
  RINGS.forEach(([r0, r1, period], ri) => {
    const g = group(0, 0, 0);
    const mid = (r0 + r1) / 2;
    const streets = [8, 12, 16, 20, 24, 28][ri];
    add(ringSlab(r0, r1, 4.0, 360), makeMaterial(FRAG_PAVING, { uRing: V4(r0, r1, streets, mid) }, { domain }), g);
    add(toothRing(r1 + 0.9, 1.1, 0.9, -2.6), ri % 2 ? mats.copper : mats.brass, g);
    add(torus(r1 - 0.3, 0.16, 360, 6).translate(0, 0.05, 0), mats.gold, g);
    add(torus(r0 + 0.3, 0.16, 360, 6).translate(0, 0.05, 0), mats.gold, g);
    // buildings in rows either side of the boulevard, leaving the radial streets open
    const lists = new Map();
    const rows = r1 - r0 > 55 ? [r0 + 8, mid - 10, mid + 10, r1 - 8] : r1 - r0 > 36 ? [r0 + 7.5, mid - 8, mid + 8, r1 - 7.5] : [r0 + 6.5, r1 - 6.5];
    const pool = [];
    for (let i = 0; i < 9; i++) pool.push((ri * 7 + i * 4 + (i % 3)) % variants.length);
    rows.forEach((rr, rowIndex) => {
      if (Math.abs(rr - mid) < 6.5) return;
      const sector = TAU / streets;
      for (let s = 0; s < streets; s++) {
        let a = s * sector + 3.4 / rr;
        const end = (s + 1) * sector - 3.4 / rr;
        while (a < end) {
          const vi = pool[Math.floor(rnd() * pool.length)];
          const [w, d] = variants[vi].userData.size;
          const da = (w + 0.7) / rr;
          if (a + da > end + 1.2 / rr) break;
          if (rnd() < 0.86) {
            const am = a + da / 2, jr = rr + (rnd() - 0.5) * 1.6;
            const face = rowIndex % 2 === 0 ? 0 : Math.PI;
            const sc = 0.88 + rnd() * 0.24;
            if (!lists.has(vi)) lists.set(vi, []);
            lists.get(vi).push([M([jr * Math.cos(am), 0, jr * Math.sin(am)], [0, -am - Math.PI / 2 + face, 0], sc), tint(WALLS[Math.floor(rnd() * WALLS.length)])]);
          }
          a += da;
        }
      }
    });
    for (const [vi, list] of lists) g.add(instanced(variants[vi], mats.building, list.map((x) => x[0]), list.map((x) => x[1])));
    // trees in the gaps and along the boulevard
    const tl = [[], [], []], tc = [[], [], []];
    const nTrees = Math.round(mid * 2.3);
    for (let i = 0; i < nTrees; i++) {
      const a = rnd() * TAU;
      const onStreet = rnd() < 0.55;
      const rr = onStreet ? mid + (rnd() < 0.5 ? -4.3 : 4.3) : r0 + 2.6 + rnd() * (r1 - r0 - 5.2);
      const fa = (((a / TAU) * streets) % 1 + 1) % 1;
      if (Math.abs(fa - 0.5) > 0.47) continue;
      const k = i % 3;
      tl[k].push(M([rr * Math.cos(a), 0, rr * Math.sin(a)], [0, rnd() * 6, 0], 0.7 + rnd() * 0.7));
      tc[k].push(tint(foliage[Math.floor(rnd() * foliage.length)], 0.25));
    }
    for (let k = 0; k < 3; k++) g.add(instanced(trees[k], mats.leaf, tl[k], tc[k]));
    // lamps
    const nl = Math.round(mid * TAU / 11);
    for (let i = 0; i < nl; i++) {
      const a = (i / nl) * TAU;
      lampPos.push([g, (mid + (i % 2 ? 3.1 : -3.1)) * Math.cos(a), (mid + (i % 2 ? 3.1 : -3.1)) * Math.sin(a)]);
    }
    // people, walking
    const np = Math.round(mid * 3.2);
    const walkers = [];
    for (let i = 0; i < np; i++) {
      const street = rnd() < 0.7;
      walkers.push({ a: rnd() * TAU, r: street ? mid + (rnd() - 0.5) * 5.4 : (rnd() < 0.5 ? r0 + 0.6 + rnd() * 1.8 : r1 - 0.6 - rnd() * 1.8), v: (rnd() < 0.5 ? -1 : 1) * (0.8 + rnd() * 0.8), ph: rnd() * 6 });
    }
    const people = instanced(person, mats.person, walkers.map(() => M()), walkers.map(() => tint(coats[Math.floor(rnd() * coats.length)], 0.3)));
    people.frustumCulled = false;
    g.add(people);
    // cable trams
    const nt = 2 + ri;
    const trams = instanced(tram, mats.building, Array.from({ length: nt }, () => M()), Array.from({ length: nt }, (_, i) => tint(WALLS[(i + 1) % 3 === 0 ? 2 : 1], 0.1)));
    trams.frustumCulled = false;
    g.add(trams);
    rings.push({ g, period, walkers, people, trams, nt, mid, speed: (period > 0 ? 1 : -1) * (6 + ri) });
  });
  // lamp posts and lanterns
  const post = merge([xf(cyl(0.09, 3.6, 6), { p: [0, 1.8, 0] }), xf(cyl(0.2, 0.2, 8), { p: [0, 0.1, 0] }), xf(lathe([[0, 3.95], [0.34, 3.95], [0.1, 4.2], [0, 4.2]], 8), {})]);
  const lamp = prep(new THREE.IcosahedronGeometry(0.24, 1));
  for (const ring of rings) {
    const mine = lampPos.filter((l) => l[0] === ring.g);
    ring.g.add(instanced(post, mats.iron, mine.map(([, x, z]) => M([x, 0, z]))));
    ring.g.add(instanced(lamp, mats.lampGlow, mine.map(([, x, z]) => M([x, 3.8, z])), mine.map(() => new THREE.Color(3.0, 1.7, 0.6))));
  }

  // ---------------------------------------------------------- canals, gear gaps, bridges, locks, wheels
  for (const [r0, r1] of CANALS) {
    add(lathe([[r1, -1.5], [r0, -1.5]], 360), mats.water);
    add(lathe([[r1, -4.2], [r0, -4.2]], 180), mats.deep);
  }
  const pinions = [];
  for (const [r0, r1] of GAPS) {
    add(lathe([[r1, -6.0], [r0, -6.0]], 240), mats.deep);
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * TAU + r0;
      const rm = (r0 + r1) / 2;
      const g = group(rm * Math.cos(a), -2.2, rm * Math.sin(a));
      add(extrude(geo.involute(12, (r1 - r0) / 13, { steps: 4 }), [], { h: 0.8, y: -0.4, b: 0.07, bk: 1 }), mats.steel, g);
      add(cyl((r1 - r0) / 9, 4.2, 12).translate(0, -1.7, 0), mats.iron, g);
      add(cyl((r1 - r0) / 12, 0.4, 12).translate(0, 0.55, 0), mats.gold, g);
      pinions.push(g);
    }
  }
  const bridges = [];
  CANALS.forEach(([r0, r1], ci) => {
    const n = [5, 8, 11][ci];
    const len = r1 - r0 + 0.6, rm = (r0 + r1) / 2;
    for (let k = 0; k < n; k++) {
      const a = (k / n) * TAU + ci * 0.37;
      const pier = group(rm * Math.cos(a), 0, rm * Math.sin(a));
      add(lathe([[0, -4.2], [1.7, -4.2], [1.5, -0.75], [1.9, -0.7], [1.9, -0.45], [0, -0.45]], 20), mats.stone, pier);
      add(extrude(geo.cycloidWheel(32, 0.13, { steps: 3 }), [], { h: 0.18, y: -0.44, b: 0.03, bk: 1 }), mats.brass, pier);
      const swing = group(0, 0, 0, pier);
      const deck = [xf(box(len, 0.3, 3.0, 0.07), { p: [0, -0.15, 0] })];
      add(merge(deck), mats.stone, swing);
      const rail = [];
      for (const z of [-1.4, 1.4]) {
        const pts = [];
        for (let i = 0; i <= 12; i++) { const u = i / 12 - 0.5; pts.push([u * len, 0.55 + 1.3 * (1 - 4 * u * u), z]); }
        rail.push(tube(pts, 0.12, 6));
        for (let i = 1; i < 12; i++) { const u = i / 12 - 0.5; rail.push(xf(cyl(0.05, 0.55 + 1.3 * (1 - 4 * u * u), 5), { p: [u * len, (0.55 + 1.3 * (1 - 4 * u * u)) / 2, z] })); }
      }
      add(merge(rail), ci === 1 ? mats.red : mats.gold, swing);
      bridges.push({ swing, base: -a, phase: (k * 0.37 + ci * 0.21) % 1 });
    }
  });
  // two radial locks across the middle canal
  const locks = [];
  for (const [la, phase] of [[1.38, 0.0], [4.1, 0.5]]) {
    const g = group(0, 0, 0);
    g.rotation.y = -la;
    const [r0, r1] = CANALS[1];
    for (const z of [-4.2, 4.2]) add(xf(box(r1 - r0, 3.6, 1.1, 0.15), { p: [(r0 + r1) / 2, -2.0, z] }), mats.stone, g);
    const water = add(xf(box(r1 - r0 - 2.4, 0.1, 7.2), { p: [(r0 + r1) / 2, 0, 0] }), mats.water, g);
    water.userData.noShadow = true;
    const gates = [];
    for (const x of [r0 + 1.2, r1 - 1.2]) for (const s of [1, -1]) {
      const hinge = group(x, -1.5, s * 3.65, g);
      add(xf(box(0.45, 3.2, 3.9, 0.08), { p: [0, 0.2, -s * 1.9] }), mats.iron, hinge);
      for (const y of [-0.8, 0.2, 1.2]) add(xf(box(0.55, 0.16, 3.9, 0.03), { p: [0, y, -s * 1.9] }), mats.brass, hinge);
      add(xf(extrude(geo.cycloidWheel(18, 0.09, { steps: 3 }), geo.crossings(4, 0.2, 0.65, 0.1), { h: 0.12, y: -0.06, b: 0.02, bk: 1 }), {}), mats.gold, hinge).position.set(0, 2.0, 0);
      gates.push({ hinge, s, end: x < (r0 + r1) / 2 ? 0 : 1 });
    }
    locks.push({ water, gates, phase });
  }
  // waterwheels along the inner canal
  const wheels = [];
  const wheelG = (() => {
    const parts = [];
    for (const z of [-0.9, 0.9]) { parts.push(xf(torus(3.4, 0.14, 48, 6).rotateX(Math.PI / 2), { p: [0, 0, z] })); for (let k = 0; k < 8; k++) parts.push(xf(box(6.7, 0.16, 0.16), { p: [0, 0, z], r: [0, 0, (k / 8) * Math.PI] })); }
    for (let k = 0; k < 20; k++) { const a = (k / 20) * TAU; parts.push(xf(box(0.9, 0.1, 2.0, 0.02), { p: [3.35 * Math.cos(a), 3.35 * Math.sin(a), 0], r: [0, 0, a] })); }
    parts.push(xf(cyl(0.45, 2.6, 16), { r: [Math.PI / 2, 0, 0] }));
    return merge(parts);
  })();
  for (const [a, rr] of [[0.75, 54.2], [2.75, 54.2], [5.2, 57.8], [0.2, 292.6], [2.1, 301.4], [3.9, 292.6]]) {
    const g = group(rr * Math.cos(a), 0.9, rr * Math.sin(a));
    g.rotation.y = -a + Math.PI / 2;
    const w = group(0, 0, 0, g);
    add(wheelG, mats.copper, w);
    for (const z of [-1.5, 1.5]) add(xf(box(0.9, 4.0, 0.5, 0.1), { p: [0, -1.6, z] }), mats.stone, g);
    wheels.push(w);
  }

  // ---------------------------------------------------------- the master clock: a hundred metre pendulum
  const LM = REGULATORS.cityPendulum.length;       // 99.4 m
  const arch = group(0, 0, 0);
  const ARCH_A = 200 * DEG, ARCH_R = 145, HALF = 40;  // it straddles the middle canal, feet in the water
  arch.position.set(ARCH_R * Math.cos(ARCH_A), 0, ARCH_R * Math.sin(ARCH_A));
  arch.rotation.y = -(ARCH_A + Math.PI / 2);        // broadside to the tower, so the swing is seen
  const HT = LM + 34;
  for (const s of [-1, 1]) {
    const pts = [];
    for (let i = 0; i <= 40; i++) {
      const u = i / 40;
      pts.push([s * HALF * Math.pow(1 - u, 1.35) + s * 3.0 * u, HT * Math.sin(u * Math.PI / 2) ** 0.74 - 1.5, 0]);
    }
    for (const z of [-4, 4]) {
      add(tube(pts.map(([x, y]) => [x, y, z * (1 - 0.7 * (y / HT))]), (u) => 2.3 - 1.4 * u, 10), mats.brass, arch);
    }
    for (let i = 2; i < 40; i += 3) {
      const [x, y] = pts[i];
      const z = 4 * (1 - 0.7 * (y / HT));
      add(xf(cyl(0.28, z * 2, 8), { p: [x, y, 0], r: [Math.PI / 2, 0, 0] }), mats.gold, arch);
      if (i < 37) { const [x2, y2] = pts[i + 3]; const z2 = 4 * (1 - 0.7 * (y2 / HT)); add(tube([[x, y, z], [x2, y2, -z2]], 0.16, 5), mats.gold, arch); add(tube([[x, y, -z], [x2, y2, z2]], 0.16, 5), mats.gold, arch); }
    }
    add(xf(box(7, 6, 8.5, 0.6), { p: [s * HALF, -0.2, 0] }), mats.stone, arch);
  }
  add(xf(box(11, 4, 7, 0.8), { p: [0, HT - 1.0, 0] }), mats.stone, arch);
  add(lathe([[0, HT + 1], [6, HT + 1], [4.6, HT + 3.4], [2.0, HT + 7.5], [0.4, HT + 12], [0, HT + 12]], 8, { sharp: 30 }), mats.verd, arch);
  add(xf(sphere(1.0, 24, 16), { p: [0, HT + 12.6, 0] }), mats.gold, arch);
  const bigPend = group(0, HT - 2.5, 0, arch);
  add(xf(cyl(0.34, LM, 12), { p: [0, -LM / 2, 0] }), mats.steel, bigPend);
  for (const y of [0.2, 0.4, 0.6, 0.8]) add(xf(cyl(0.7, 1.2, 16), { p: [0, -LM * y, 0] }), mats.brass, bigPend);
  const lens = [[0, -1.8], [3.1, -1.6], [5.2, -0.85], [6.05, 0], [5.2, 0.85], [3.1, 1.6], [0, 1.8]];
  add(xf(lathe(lens, 64, { sharp: 70 }), { p: [0, -LM, 0], r: [Math.PI / 2, 0, 0] }), mats.gold, bigPend);
  add(xf(torus(6.1, 0.4, 96, 8).rotateX(Math.PI / 2), { p: [0, -LM, 0] }), mats.brass, bigPend);

  // ---------------------------------------------------------- countryside curving away
  const radii = [];
  for (let i = 0; i <= 70; i++) radii.push(396 + (i / 70) ** 2.1 * 5600);
  const prof = radii.map((r) => [r, 0.6 - (r * r) / (2 * R_PLANET)]);
  prof[0] = [396, -0.02];
  add(lathe(prof.slice().reverse(), 360, { sharp: 80 }), country).userData.noShadow = true;
  add(lathe([[396, -4], [396, -0.02]].reverse(), 360), mats.stone);
  // outer villages, hedgerow trees and orchards
  const vil = new Map(), vt = [[], [], []], vc = [[], [], []];
  const yAt = (r) => 0.5 - (r * r) / (2 * R_PLANET);
  for (let i = 0; i < 90; i++) {
    const a = rnd() * TAU, r = 430 + rnd() ** 1.6 * 1100;
    for (let k = 0; k < 5 + Math.floor(rnd() * 12); k++) {
      const x = r * Math.cos(a) + (rnd() - 0.5) * 55, z = r * Math.sin(a) + (rnd() - 0.5) * 55;
      const vi = Math.floor(rnd() * 10);
      if (!vil.has(vi)) vil.set(vi, []);
      vil.get(vi).push([M([x, yAt(Math.hypot(x, z)), z], [0, rnd() * 6, 0], 0.8 + rnd() * 0.3), tint(WALLS[Math.floor(rnd() * WALLS.length)])]);
    }
  }
  for (const [vi, list] of vil) root.add(instanced(variants[vi], mats.building, list.map((x) => x[0]), list.map((x) => x[1])));
  for (let i = 0; i < 5200; i++) {
    const a = rnd() * TAU, r = 400 + rnd() ** 1.8 * 1000;
    const k = i % 3;
    vt[k].push(M([r * Math.cos(a), yAt(r), r * Math.sin(a)], [0, rnd() * 6, 0], 0.9 + rnd() * 1.4));
    vc[k].push(tint(foliage[Math.floor(rnd() * foliage.length)], 0.3));
  }
  for (let k = 0; k < 3; k++) root.add(instanced(trees[k], mats.leaf, vt[k], vc[k]));

  root.traverse((o) => { if (o.isMesh) o.userData.tier = 'city'; });
  master.traverse((o) => { if (o.isMesh) { o.userData.gear = 'cityMaster'; o.userData.focus = master; } });
  pitGears.forEach(([g]) => g.traverse((o) => { if (o.isMesh) { o.userData.gear = 'cityMid'; o.userData.focus = g; } }));
  pinions.forEach((g) => g.traverse((o) => { if (o.isMesh) { o.userData.gear = 'cityEscape'; o.userData.focus = g; } }));

  // ---------------------------------------------------------- animation
  const tmpM = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = V3(0, 0, 0), one = V3(1, 1, 1);
  const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  // s: { t, tau, rate, stratum }
  function update(s) {
    const tau = s.tau;
    master.rotation.y = (TAU * tau) / PERIOD.cityMaster;
    for (const [g, dir] of pitGears) g.rotation.y = dir * (TAU * tau) / PERIOD.cityMid;
    for (let i = 0; i < pinions.length; i++) pinions[i].rotation.y = (i % 2 ? 1 : -1) * (TAU * tau) / PERIOD.cityEscape;
    // everything quick in the town (people, trams, bridges, locks) runs on a capped clock so it never strobes
    const slow = s.capped ?? s.t;
    for (const ring of rings) {
      ring.g.rotation.y = (TAU * tau) / ring.period;
      ring.walkers.forEach((w, i) => {
        const a = w.a + (w.v * slow) / w.r;
        p.set(w.r * Math.cos(a), Math.abs(Math.sin(slow * 9 * Math.abs(w.v) + w.ph)) * 0.07, w.r * Math.sin(a));
        q.setFromEuler(e.set(0, -a + (w.v > 0 ? 0 : Math.PI), 0));
        ring.people.setMatrixAt(i, tmpM.compose(p, q, one));
      });
      ring.people.instanceMatrix.needsUpdate = true;
      for (let i = 0; i < ring.nt; i++) {
        const a = (i / ring.nt) * TAU + (ring.speed * slow) / ring.mid;
        const rr = ring.mid + (ring.speed > 0 ? 0.9 : -0.9);
        p.set(rr * Math.cos(a), 0, rr * Math.sin(a));
        q.setFromEuler(e.set(0, -a, 0));
        ring.trams.setMatrixAt(i, tmpM.compose(p, q, one));
      }
      ring.trams.instanceMatrix.needsUpdate = true;
    }
    // swing bridges open and close on their timetable
    for (const b of bridges) {
      const u = ((slow / 6.0 + b.phase) % 1 + 1) % 1;
      const open = smooth(0.10, 0.28, u) - smooth(0.60, 0.78, u);
      b.swing.rotation.y = b.base + open * Math.PI / 2;
    }
    // locks: lower gates, fill, upper gates, drain
    for (const l of locks) {
      const u = ((slow / 7.0 + l.phase) % 1 + 1) % 1;
      const level = smooth(0.18, 0.42, u) - smooth(0.68, 0.92, u);
      l.water.position.y = -2.9 + 1.4 * level;
      const upper = smooth(0.43, 0.50, u) - smooth(0.58, 0.66, u);
      const lower = u < 0.5 ? 1 - smooth(0.06, 0.16, u) : smooth(0.93, 1.0, u);
      for (const gt of l.gates) gt.hinge.rotation.y = -gt.s * (gt.end ? upper : lower) * 1.25 * (gt.end ? -1 : 1);
    }
    for (let i = 0; i < wheels.length; i++) wheels[i].rotation.z = -slow * 0.9 - i;
    // the master pendulum; beyond what the frame rate can follow it is shown as its long exposure
    const turns = s.rate / (20 * 60);
    const blur = smooth(0.02, 0.09, turns);
    const phase = (TAU * tau) / 20 + blur * (s.stratum - 0.5) * TAU;
    bigPend.rotation.z = s.free && blur > 0.5 ? 0 : 3.4 * DEG * Math.cos(phase);
  }
  return { root, update, mats, country };
}
