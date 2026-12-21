import * as THREE from 'three';
import { rng, clamp } from '../ocean/kit.js';
import { tubePath } from './facade.js';
// The roofs of the district, as seen while falling into it: what stands on them, and the light that lies on them.
// Local space of a roof: x = 0 (street side) .. D, z = 0 .. -W, y = 0 on the roof.
const TAU = Math.PI * 2;
/** Lights on and above the roofs, gathered in a map seen from above: colour + height of the roof, and the mean direction the light comes from. */
const G2 = { x0: -96, z0: -470, d: .5, nx: 384, nz: 1060 };
export class RoofField {
  constructor() { this.R = []; this.L = []; }
  rect(s, x, z, W, D, H) { this.R.push(s > 0 ? [x, x + D, z - W, z, H] : [x - D, x, z - W, z, H]); }
  /** only = 1: lights roofs, not the street below (which has it already from the light field of the avenue). */
  add(x, y, z, c, I, rad = 1, only = 0) { if (Math.abs(x) < 110 && z > G2.z0 - 12 && z < 72) this.L.push([x, y, z, c[0] * I, c[1] * I, c[2] * I, rad, only]); }
  bake() {
    const { x0, z0, d, nx, nz } = G2, n = nx * nz, A = new Float32Array(n * 8), o = n * 4;
    for (const [a, b, c, e, h] of this.R) { const i0 = Math.max(0, Math.round((a - x0) / d)), i1 = Math.min(nx, Math.round((b - x0) / d)), k0 = Math.max(0, Math.round((c - z0) / d)), k1 = Math.min(nz, Math.round((e - z0) / d)); for (let k = k0; k < k1; k++) for (let i = i0; i < i1; i++) A[(k * nx + i) * 4 + 3] = h; }
    for (const [x, y, z, r, g, b, rad, only] of this.L) {
      const l = r * .3 + g * .55 + b * .15, R = clamp(Math.sqrt(l / .02), 4, 15), i0 = Math.max(0, Math.ceil((x - R - x0) / d)), i1 = Math.min(nx - 1, Math.floor((x + R - x0) / d)), k0 = Math.max(0, Math.ceil((z - R - z0) / d)), k1 = Math.min(nz - 1, Math.floor((z + R - z0) / d));
      for (let k = k0; k <= k1; k++) for (let i = i0; i <= i1; i++) {
        const q = (k * nx + i) * 4, h = A[q + 3]; if (y < h - .4 || only && h < 1) continue;
        const ax = x - x0 - (i + .5) * d, az = z - z0 - (k + .5) * d, ay = h > 1 ? y - h - .4 : Math.min(y, 4), d2 = ax * ax + ay * ay + az * az; if (d2 > R * R) continue;
        const f = 1 - d2 / (R * R), w = f * f / (d2 + rad * rad + .35) * (h > 1 ? 1 : .3), m = w * l / Math.sqrt(d2 + .2);
        A[q] += r * w; A[q + 1] += g * w; A[q + 2] += b * w; A[o + q] += ax * m; A[o + q + 1] += Math.max(ay, .3) * m; A[o + q + 2] += az * m;
      }
    }
    const t = new THREE.DataArrayTexture(A, nx, nz, 2); t.format = THREE.RGBAFormat; t.type = THREE.FloatType; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
  }
}
/** Read by the houses only (define ROOFMAP): keeps the other materials of the city within their number of textures. */
export const GL_ROOFMAP = `
#ifdef ROOFMAP
uniform highp sampler2DArray tRf; float gRk=1.; vec3 gRf=vec3(0.); // gRf: where the point was before the sheet tilted the house
vec4 rfA(vec2 q,float l){ vec2 u=(q-vec2(${G2.x0}.,${G2.z0}.))/vec2(${(G2.nx * G2.d).toFixed(1)},${(G2.nz * G2.d).toFixed(1)}); vec2 e=smoothstep(vec2(0.),vec2(.02),u)*smoothstep(vec2(1.),vec2(.98),u); return textureLod(tRf,vec3(u,l),0.)*e.x*e.y; }
#endif
`;
export const GL_ROOFLIGHT = `
#ifdef ROOFMAP
void roofLight(Surf s,vec3 da,inout vec3 dif,inout vec3 spc){ vec3 P=gRf; if(P.y<9.) return; vec2 q=P.xz+s.N.xz*1.2; vec4 a=rfA(q,0.); float h=a.a,k=h>1.5?smoothstep(-4.5,.1,P.y-h)*exp(-max(P.y-h-2.5,0.)*.22):exp(-P.y*.16); vec3 C=a.rgb*k*gRk; float up=smoothstep(10.,24.,P.y); dif+=da*mix(vec3(.135,.088,.165),vec3(.30,.165,.34),smoothstep(-1.2,.2,P.y-h)*step(1.5,h))*(.30+.70*max(s.N.y,0.))*up*s.ao*(.4+.6*gRk);
 { float sx=P.x<0.?-1.:1.,e=abs(P.x)-16.; if(h>1.5&&e>-.5&&e<22.&&P.y>h-1.2){ vec3 cg=neonAt(vec3(sx*12.5,min(h-2.,24.),P.z))+.6*neonAt(vec3(sx*12.5,min(h*.5,13.),P.z)); cg=cg/(1.+.25*dot(cg,vec3(.3,.55,.15))); float fa=exp(-max(e,0.)/6.5),hi=sat((P.y-h+.2)*.8); vec3 Le=normalize(vec3(-sx,-.10,0.)); Surf w2=s; w2.rough=max(s.rough,.30); w2.coat=0.; vec3 sp2=vec3(0.); litDir(w2,Le,cg*fa*hi*3.2*gRk,1.,dif,sp2); spc+=sp2; dif+=da*cg*fa*gRk*(.05+.22*exp(-max(e,0.)*1.1)*max(s.N.y,0.)); } }
 if(dot(C,C)<1e-7) return; vec3 b=rfA(q,1.).xyz; float m=length(b),f=sat(m/max(dot(a.rgb,vec3(.3,.55,.15)),1e-5)); Surf w=s; w.rough=max(s.rough,.36); w.coat=0.; vec3 sp=vec3(0.); if(f>.01) litDir(w,b/max(m,1e-6),C*f*1.5,1.,dif,sp); spc+=sp*.7; dif+=da*C*(1.-.7*f)*.24*s.ao; spc+=mix(vec3(s.spec),s.albedo,s.metal)*C*.10*s.ao; }
#else
void roofLight(Surf s,vec3 da,inout vec3 dif,inout vec3 spc){}
#endif
`;

// ---------------------------------------------------------------- what stands on an ordinary roof
const MET = [2, .42, 0, 1], PALE = [2, .8, 0, 1], DK = [2, .1, 0, 1], CON = [14, .7, 0, 1], TAR = [14, .12, 0, 1], WIRE = [11, 0, 0, 1], BULB = I => [16, .5, I, 1];
const circle = (x, y, z, r, n = 24) => Array.from({ length: n + 1 }, (_, i) => [x + Math.cos(i / n * TAU) * r, y, z + Math.sin(i / n * TAU) * r]);
/** A small figure, right at the distance from which these roofs are seen. */
export function person(M, x, z, v, a = 0, y = 0, sit = 0) {
  const c = Math.cos(a), s = Math.sin(a), k = [14, .10 + .05 * v, 0, 1], j = [13, v, 0, 1], h = sit ? .42 : .86;
  for (const e of [-.09, .09]) M.tube([[x + c * e, y + .03, z + s * e, .055], [x + c * e * 1.1 - s * .04, y + h * .5, z + s * e * 1.1 + c * .04, .065], [x + c * e * .9, y + h, z + s * e * .9, .085]], 5, { aux: () => k });
  M.tube([[x, y + h - .06, z, .13], [x, y + h + .28, z, .165], [x, y + h + .52, z, .15], [x, y + h + .60, z, .055]], 7, { aux: () => j });
  for (const e of [-1, 1]) M.tube([[x + c * e * .17, y + h + .50, z + s * e * .17, .05], [x + c * e * .25 - s * .05, y + h + .22, z + s * e * .25 + c * .05, .042], [x + c * e * .20 - s * .22, y + h + .12, z + s * e * .20 + c * .22, .035]], 4, { aux: () => j });
  M.tube([[x, y + h + .62, z, .06], [x, y + h + .74, z, .105], [x, y + h + .80, z, .10]], 7, { aux: () => [14, .02, 0, 1] });
}
export function parasol(M, x, z, R, H, v, y = 0, n = 8) {
  M.tube([[x, y, z, .03], [x, y + H, z, .025]], 5, { aux: () => PALE, round: false });
  for (let k = 0; k < n; k++) { const a = k / n * TAU, b = (k + 1) / n * TAU; M.grid(3, 1, (u, w) => { const e = a + (b - a) * w; return [x + Math.cos(e) * R * u, y + H + .42 - .52 * Math.pow(u, 1.3), z + Math.sin(e) * R * u]; }, { aux: () => [28, v, k, 1], flip: true }); }
}
export function bush(M, q, x, z, R, H, y = 0, n = 46) { for (let k = 0; k < n; k++) { const a = q() * TAU, r = Math.sqrt(q()) * R, h = y + q() * H, X = x + Math.cos(a) * r, Z = z + Math.sin(a) * r, t = q() * TAU, l = q.range(.14, .30), d = [Math.cos(t) * l, q.range(-.1, .8) * l, Math.sin(t) * l], e = [-Math.sin(t) * l * .34, 0, Math.cos(t) * l * .34]; M.rect([X - e[0], h, Z - e[2]], [2 * e[0], 0, 2 * e[2]], d, [15, q(), 0, clamp(.4 + (h - y) / H * .6)]); } }
function palm(M, q, x, z, H, y = 0) {
  const bx = q.range(-.3, .3), bz = q.range(-.3, .3); M.tube([[x, y, z, .11], [x + bx * .3, y + H * .5, z + bz * .3, .085], [x + bx, y + H, z + bz, .08]], 7, { aux: () => [14, .9, 0, .9], round: false });
  for (let k = 0; k < 11; k++) { const a = k / 11 * TAU + q() * .4, L = q.range(1.1, 1.6), up = q.range(.2, .6), v = .3 + .3 * q(); M.grid(7, 2, (u, w0) => { const r = L * u, w = (w0 - .5) * .46 * Math.sin(Math.PI * Math.min(1, u * .92 + .06)); return [x + bx + Math.cos(a) * r - Math.sin(a) * w, y + H + up * Math.sin(u * 1.9) - .75 * u * u - Math.abs(w) * .4, z + bz + Math.sin(a) * r + Math.cos(a) * w]; }, { aux: () => [15, v, 0, 1] }); }
}
/** Cooling tower: round casing, open top with a fan behind its guard. */
function tower(M, x, z, R, H) {
  const c = [10, .4, 0, 1]; M.tube([[x, .25, z, R], [x, H * .72, z, R], [x, H, z, R * .72], [x, H + .18, z, R * .72]], 22, { aux: () => c, round: false });
  M.grid(1, 22, (u, v) => [x + Math.cos(v * TAU) * R * .70 * u, H + .04, z + Math.sin(v * TAU) * R * .70 * u], { aux: () => TAR, pole: () => [0, 1, 0], flip: true });
  for (let k = 0; k < 5; k++) { const a = k / 5 * TAU; M.rect([x, H + .08, z], [Math.cos(a) * R * .62, 0, Math.sin(a) * R * .62], [-Math.sin(a) * R * .26, .05, Math.cos(a) * R * .26], MET); }
  for (let k = 0; k < 4; k++) { const a = k / 4 * Math.PI, c2 = Math.cos(a) * R * .7, s2 = Math.sin(a) * R * .7; tubePath(M, [[x - c2, H + .19, z - s2], [x + c2, H + .19, z + s2]], .018, DK); }
  for (const e of [.35, .7]) tubePath(M, circle(x, H + .19, z, R * e, 12), .016, DK);
}
function duct(M, A, B, w, h, y) {
  const [ax, az] = A, [bx, bz] = B, X = Math.abs(bx - ax) > Math.abs(bz - az), lo = [Math.min(ax, bx) - w / 2, y, Math.min(az, bz) - w / 2], hi = [Math.max(ax, bx) + w / 2, y + h, Math.max(az, bz) + w / 2]; M.box(lo, hi, MET); const L = X ? hi[0] - lo[0] : hi[2] - lo[2]; let i = 0;
  for (let t = .6; t < L; t += 1.2, i++) {
    if (X) M.box([lo[0] + t - .025, y - .04, lo[2] - .04], [lo[0] + t + .025, y + h + .04, hi[2] + .04], PALE); else M.box([lo[0] - .04, y - .04, lo[2] + t - .025], [hi[0] + .04, y + h + .04, lo[2] + t + .025], PALE);
    if (!(i & 1)) { if (X) M.box([lo[0] + t - .04, 0, lo[2]], [lo[0] + t + .04, y, hi[2]], DK); else M.box([lo[0], 0, lo[2] + t - .04], [hi[0], y, lo[2] + t + .04], DK); }
  }
  M.box([bx - w * .6, y, bz - w * .6], [bx + w * .6, y + h + 1.1, bz + w * .6], MET); M.box([bx - w * .8, y + h + 1.1, bz - w * .8], [bx + w * .8, y + h + 1.22, bz + w * .8], PALE);
}
function dish(M, x, z, R, a, y) {
  const d = [Math.cos(a) * .72, .69, Math.sin(a) * .72], e = [-Math.sin(a), 0, Math.cos(a)], f = [d[1] * e[2] - d[2] * e[1], d[2] * e[0] - d[0] * e[2], d[0] * e[1] - d[1] * e[0]]; tubePath(M, [[x, 0, z], [x, y, z]], .035, DK);
  for (const g of [0, 1]) M.grid(4, 16, (u, v) => { const r = R * u, c = Math.cos(v * TAU) * r, s = Math.sin(v * TAU) * r, h = .34 * R * u * u + g * .01; return [0, 1, 2].map(i => [x, y, z][i] + e[i] * c + f[i] * s + d[i] * h); }, { aux: () => [2, .85, 0, 1], pole: () => d, flip: !!g });
  tubePath(M, [[x, y, z], [x + d[0] * R * .8, y + d[1] * R * .8, z + d[2] * R * .8]], .014, DK);
}
/** Glazed roof light (h < .5) or a hut roofed with translucent sheets, lit from inside. c = neon slot, 6 = warm room light. */
function glowRoof(M, L, x0, x1, z0, z1, h, c, I, pitch = .5) {
  const xm = (x0 + x1) / 2, a = [23, c + .5, I, 1], hut = h > .5, t = hut ? .08 : .12, wall = hut ? [3, .3, 0, 1] : CON;
  for (const [p, q] of [[[x0, z0], [x1, z0 + t]], [[x0, z1 - t], [x1, z1]], [[x0, z0], [x0 + t, z1]], [[x1 - t, z0], [x1, z1]]]) M.box([p[0], 0, p[1]], [q[0], h, q[1]], wall, 'y');
  if (hut) M.box([x0 - .02, h * .42, z0 + (z1 - z0) * .3], [x0 - .004, h * .80, z0 + (z1 - z0) * .7], [23, 6.5, I * .8, 1], 'X');
  M.rect([x0 - .1, h, z1 + .1], [xm - x0 + .1, pitch, 0], [0, 0, z0 - z1 - .2], a); M.rect([xm, h + pitch, z1 + .1], [x1 - xm + .1, -pitch, 0], [0, 0, z0 - z1 - .2], a);
  for (const s of [-1, 1]) { const z = s > 0 ? z1 + .1 : z0 - .1, v = (X, Y) => M.vert(X, Y, z, 0, 0, s, X, Y, ...a), p = v(x0 - .1, h), q = v(x1 + .1, h), r = v(xm, h + pitch); M.tri(p, q, r); }
  const n = Math.max(1, Math.round((z1 - z0) / 1.1)); for (let i = 0; i <= n; i++) { const z = z0 + (z1 - z0) * i / n; tubePath(M, [[x0 - .1, h + .03, z], [xm, h + pitch + .03, z], [x1 + .1, h + .03, z]], .028, DK); } tubePath(M, [[xm, h + pitch + .05, z0 - .15], [xm, h + pitch + .05, z1 + .15]], .042, DK);
  L.add(xm, h + pitch + .9, (z0 + z1) / 2, c, I * 3.4 * Math.sqrt((x1 - x0) * (z1 - z0)), 1.2); L.add(x0 - 1, h * .6 + .2, (z0 + z1) / 2, 6, I * 2, .8);
}
/** A string of bulbs between two points. */
function bulbs(M, A, B, sag, n, e, I) { const T = t => [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t - sag * 4 * t * (1 - t), A[2] + (B[2] - A[2]) * t]; tubePath(M, Array.from({ length: 11 }, (_, k) => T(k / 10)), .009, WIRE); for (let k = 0; k < n; k++) { const b = T((k + .5) / n); M.box([b[0] - e, b[1] - .05 - 2 * e, b[2] - e], [b[0] + e, b[1] - .03, b[2] + e], BULB(I)); } }

/** Dresses one roof. occ = rectangles [x0,x1,z0,z1] already taken by the hut, tanks and machines. full = false: only what is large. */
export function roofSet(M, L, q, W, D, occ, full = true) {
  const O = occ.slice(), spot = (w, d, m = .45) => { if (D - w - 2 * m <= 0 || W - d - 2 * m <= 0) return null; for (let t = 0; t < 26; t++) { const x = m + q() * (D - w - 2 * m), z = -W + m + q() * (W - d - 2 * m); if (O.some(o => x < o[1] + .25 && x + w > o[0] - .25 && z < o[3] + .25 && z + d > o[2] - .25)) continue; O.push([x, x + w, z, z + d]); return [x, z]; } return null; };
  const style = q(), warm = () => q() < .62 ? 6 : q.int(0, 9);
  if (occ[0] && q() < .7) { const [a, , , b] = occ[0]; M.box([a + .72, 2.28, b - 1.05], [a + .88, 2.42, b - .65], BULB(2.4)); L.add(a + .2, 1.9, b - .85, q() < .75 ? 6 : 1, 11, .5); } // lamp over the door of the stairhead
  // one thing that shines on most roofs: a hut or roof lights, or a terrace
  if (style < .56) { const n = style < .16 ? 3 : 1; for (let i = 0; i < n; i++) { const hut = q() < .55, w = hut ? q.range(2.6, 4.4) : q.range(1.3, 2.2), d = hut ? q.range(3, 5.2) : q.range(2.4, 4), p = spot(w, d), c = warm(), I = q.range(.55, 1.25); if (p) glowRoof(M, L, p[0], p[0] + w, p[1], p[1] + d, hut ? 2.25 : .45, c, I, hut ? .55 : .42); } }
  else if (style < .78) {
    const w = Math.min(D - 1.2, q.range(5, 7)), d = Math.min(W - 1.2, q.range(4.5, 7)), p = spot(w, d); if (p) { const [x, z] = p, c = q() < .7 ? 6 : 2; M.box([x, 0, z], [x + w, .12, z + d], [26, q(), 0, 1], 'y'); for (const [a, b] of [[0, 0], [w, 0], [0, d], [w, d]]) tubePath(M, [[x + a, 0, z + b], [x + a, 2.9, z + b]], .04, DK);
      for (let i = 0; i <= 4; i++) bulbs(M, [x + w * i / 4, 2.85, z], [x + w * (i & 1 ? i - 1 : Math.min(i + 1, 4)) / 4, 2.85, z + d], .5, full ? 11 : 6, full ? .045 : .07, 1.6); L.add(x + w / 2, 2.6, z + d / 2, c, 22, 2);
      for (let i = 0; i < 3; i++) { const a = x + .9 + q() * (w - 1.8), b = z + .9 + q() * (d - 1.8), v = q(), cover = q() < .6; if (cover) parasol(M, a, b, 1.05, 2.1, v, .12); M.tube([[a, .12, b, .30], [a, .78, b, .05], [a, .82, b, .42]], 10, { aux: () => [14, .9, 0, 1] }); for (let k = 0; k < 3; k++) { const g = k * 2.1 + i, jv = q(); if (full) person(M, a + Math.cos(g) * .75, b + Math.sin(g) * .75, jv, g + 1.57, .12, 1); } } } }
  // a run of light along the parapet
  if (q() < .15) { const c = q.int(0, 9), y = .98, m = .10, Q = [[m, y, -m], [D - m, y, -m], [D - m, y, -W + m], [m, y, -W + m], [m, y, -m]]; tubePath(M, Q, .045, [7, c, .9, 1]); for (let i = 0; i < 4; i++) { const a = Q[i], b = Q[i + 1], len = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.max(1, Math.round(len / 3)); for (let k = 0; k < n; k++) { const t = (k + .5) / n, x = a[0] + (b[0] - a[0]) * t, z = a[2] + (b[2] - a[2]) * t; L.add(x + (D / 2 - x) * .08, 1.3, z + (-W / 2 - z) * .08, c, 1.9, .4); } } }
  // machines
  if (q() < .62) { const n = q.int(1, 3); for (let i = 0; i < n; i++) { const R = q.range(.8, 1.3), h = q.range(1.6, 2.4), p = spot(R * 2, R * 2); if (p) tower(M, p[0] + R, p[1] + R, R, h); } }
  if (q() < .75) { const X = q() < .5, w = q.range(.45, .75), len = q.range(3, Math.max(3.2, (X ? D : W) - 3)), p = spot(X ? len : w + .3, X ? w + .3 : len); if (p) duct(M, [p[0] + w / 2, p[1] + w / 2], X ? [p[0] + len - w, p[1] + w / 2] : [p[0] + w / 2, p[1] + len - w], w, w * .8, .5); }
  if (q() < .7) { const n = q.int(3, 8), p = spot(1.0, n * .98); if (p) { M.box([p[0], .38, p[1]], [p[0] + .9, .46, p[1] + n * .98], DK); for (let i = 0; i < n; i++) { const z = p[1] + i * .98; M.box([p[0] + .12, .46, z + .05], [p[0] + .78, 1.26, z + .93], [12, q(), 0, 1], 'y'); if (full) { for (const r of [.28, .16]) tubePath(M, circle(p[0] + .45, 1.275, z + .49, r, 10), .012, DK); M.grid(1, 12, (u, v) => [p[0] + .45 + Math.cos(v * TAU) * .30 * u, 1.265, z + .49 + Math.sin(v * TAU) * .30 * u], { aux: () => TAR, pole: () => [0, 1, 0], flip: true }); } } } }
  for (let i = q.int(1, 3); i > 0; i--) { const X = q() < .5, y = q.range(.10, .3), a = q.range(.4, (X ? W : D) - .4), v = q(), R = q.range(.03, .07); M.tube(X ? [[.3, y, -a, R], [D - .3, y, -a, R]] : [[a, y, -.3, R], [a, y, -W + .3, R]], 6, { aux: () => [5, v, 0, 1], round: false }); if (full) for (let t = .8; t < (X ? D : W) - .6; t += 1.6) { if (X) M.box([t - .06, 0, -a - .1], [t + .06, y, -a + .1], CON); else M.box([a - .1, 0, -t - .06], [a + .1, y, -t + .06], CON); } }
  if (!full) return;
  // what people leave up here: washing, plants, crates, tarpaulins, dishes
  if (q() < .55) { const X = q() < .5, len = q.range(3, 5.5), p = spot(X ? len : 1.1, X ? 1.1 : len); if (p) for (const o of [.2, .85]) { const A = X ? [p[0], 1.95, p[1] + o] : [p[0] + o, 1.95, p[1]], B = X ? [p[0] + len, 1.95, p[1] + o] : [p[0] + o, 1.95, p[1] + len]; for (const E of [A, B]) tubePath(M, [[E[0], 0, E[2]], E], .025, DK); tubePath(M, [A, [(A[0] + B[0]) / 2, 1.86, (A[2] + B[2]) / 2], B], .008, WIRE); let t = .15; while (t < len - .7) { const t0 = t, w = q.range(.3, .75), h = q.range(.5, 1.15), sw = q.range(-.16, .16), cv = q(); M.grid(3, 3, (u, v) => { const wob = sw * u * u + .05 * Math.sin(v * 7 + u * 3); return X ? [A[0] + t0 + w * v, 1.90 - h * u, A[2] + wob] : [A[0] + wob, 1.90 - h * u, A[2] + t0 + w * v]; }, { aux: () => [13, cv, 0, 1] }); t += w + q.range(.05, .4); } } }
  for (let i = q.int(0, 5); i > 0; i--) { const p = spot(.7, .7, .3); if (p) { M.box([p[0] + .1, 0, p[1] + .1], [p[0] + .6, .38, p[1] + .6], [14, q(), 0, 1], 'y'); bush(M, q, p[0] + .35, p[1] + .35, .38, .8, .36, 26); } }
  for (let i = q.int(0, 4); i > 0; i--) { const w = q.range(.5, 1.4), d = q.range(.5, 1.2), h = q.range(.25, .8), tarp = q() < .4, v = q(), p = spot(w, d, .3); if (p) M.box([p[0], 0, p[1]], [p[0] + w, h, p[1] + d], tarp ? [13, .115 + .02 * v, 0, 1] : [14, v, 0, 1], 'y'); }
  for (let i = q.int(0, 3); i > 0; i--) { const R = q.range(.35, .7), a = q.range(-.5, .5), y = q.range(.7, 1.3), p = spot(.8, .8, .3); if (p) dish(M, p[0] + .4, p[1] + .4, R, a, y); }
  if (q() < .4) { const x = q.range(1, D - 1), z = -q.range(1, W - 1), h = q.range(4, 7.5); tubePath(M, [[x, 0, z], [x, h, z]], .035, DK); for (let k = 0; k < 4; k++) { const y = h - .3 - k * .35, l = .7 - k * .08; tubePath(M, [[x - l, y, z], [x + l, y, z]], .012, DK); } M.box([x - .09, h, z - .09], [x + .09, h + .2, z + .09], [22, 2, 1.6, 1]); L.add(x, h + .3, z, 4, 3, .5); }
}

// ---------------------------------------------------------------- the roofs where the night takes place. Each is a deck W x D that spans two houses.
const rail = (M, W, D, h, c = DK) => { const Q = [[.12, -.12], [D - .12, -.12], [D - .12, -W + .12], [.12, -W + .12], [.12, -.12]]; for (const y of [h, h * .55]) tubePath(M, Q.map(([x, z]) => [x, y, z]), .028, c); for (let i = 0; i < 4; i++) { const a = Q[i], b = Q[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(l / 1.6); for (let k = 0; k < n; k++) { const t = k / n, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t; tubePath(M, [[x, 0, z], [x, h, z]], .03, c); } } };
const LINE = [14, .99, 0, 1];
export const LIDS = {
  /** five-a-side pitch under floodlights */
  court(M, L, q, W, D, NT) {
    M.box([0, -.5, -W], [D, 0, 0], [18, .4, 0, 1], 'Y'); const hw = D / 2 - 1.1, hh = W / 2 - 1.3, cx = D / 2, cz = -W / 2; M.rect([0, .02, 0], [D, 0, 0], [0, 0, -W], [25, hw, hh, 1], [-D / 2, -W / 2]);
    const Q = [[.15, -.15], [D - .15, -.15], [D - .15, -W + .15], [.15, -W + .15], [.15, -.15]]; for (let i = 0; i < 4; i++) { const a = Q[i], b = Q[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(l / 2.5); for (let k = 0; k < n; k++) { const x = a[0] + (b[0] - a[0]) * k / n, z = a[1] + (b[1] - a[1]) * k / n; tubePath(M, [[x, 0, z], [x, 4.6, z]], .05, PALE); } for (const y of [.12, 2.35, 4.6]) tubePath(M, [[a[0], y, a[1]], [b[0], y, b[1]]], .022, PALE); if (NT) { const e = [b[0] - a[0], 0, b[1] - a[1]]; NT.rect([a[0], .1, a[1]], e, [0, 4.5, 0], [.062, .0014, .16, 1]); NT.rect([a[0], 4.6, a[1]], e, [0, 3.2, 0], [.14, .0012, .06, 1]); } }
    for (const x of [.35, D - .35]) for (const t of [.14, .5, .86]) { const z = -W * t, s = x < 1 ? 1 : -1; tubePath(M, [[x, 0, z], [x, 8.2, z]], .09, MET); M.box([x - .10 + s * .1, 8.0, z - .95], [x + .10 + s * .1, 8.6, z + .95], DK); for (let k = 0; k < 4; k++) { const e = z - .72 + k * .48; M.box([x + s * .23 - .03, 8.06, e - .19], [x + s * .23 + .03, 8.5, e + .19], BULB(4.2)); } L.add(x + s * 2.2, 5.0, z, [.82, 1, .86], 88, 1.2); } for (const t of [.3, .7]) L.add(cx, 7, -W * t, [.75, 1, .8], 30, 3);
    for (const s of [1, -1]) { const z = cz + s * (hh + .05), w = 1.5, h = 2, b = z + s * .8; for (const x of [cx - w, cx + w]) { tubePath(M, [[x, 0, z], [x, h, z]], .06, LINE); tubePath(M, [[x, h, z], [x, 0, b]], .035, PALE); tubePath(M, [[x, 0, z], [x, 0, b]], .035, PALE); } tubePath(M, [[cx - w, h, z], [cx + w, h, z]], .06, LINE); if (NT) { const n = [.11, .0030, .90, 1]; NT.rect([cx - w, h, z], [2 * w, 0, 0], [0, -h, b - z], n); for (const x of [cx - w, cx + w]) { const v = (X, Y, Z) => NT.vert(X, Y, Z, 1, 0, 0, Z, Y, ...n); NT.tri(v(x, h, z), v(x, 0, z), v(x, 0, b)); } } }
    [[0,-0.82],[-0.5,-0.45],[0.45,-0.4],[-0.15,-0.12],[0.5,0.02],[0,0.84],[0.4,0.42],[-0.45,0.48],[0.12,0.16],[-0.6,0.05]].forEach(([a, b], i) => person(M, cx + a * hw, cz + b * hh, i < 5 ? .0 : .115, i * 1.9)); M.tube([[cx + .4, .0, cz + 1.6, .02], [cx + .4, .11, cz + 1.6, .11], [cx + .4, .2, cz + 1.6, .04]], 8, { aux: () => LINE });
  },
  /** hotel pool, lit from inside the water */
  pool(M, L, q, W, D) {
    M.box([0, -.5, -W], [D, -.22, 0], CON, ''); const x0 = D * .30, x1 = D * .80, z0 = -W + 2.2, z1 = -2.6, d = [26, .4, 0, 1]; for (const [a, b, c, e] of [[0, D, z1, 0], [0, D, -W, z0], [0, x0, z0, z1], [x1, D, z0, z1]]) M.box([a, -.22, c], [b, 0, e], d, 'y'); M.rect([x0, -.10, z1], [x1 - x0, 0, 0], [0, 0, z0 - z1], [24, x1 - x0, z1 - z0, 1], [0, 0]); tubePath(M, [[x0, .02, z0], [x1, .02, z0], [x1, .02, z1], [x0, .02, z1], [x0, .02, z0]], .05, [7, 1, .55, 1]);
    for (let z = z0 + 1.4; z < z1; z += 2.8) for (const x of [x0 + 1.6, (x0 + x1) / 2, x1 - 1.6]) L.add(x, 1.0, z, [.02, .80, .95], 26, 1.6); for (const z of [z0, (z0 + z1) / 2, z1]) { L.add(x0 - 1.1, 1.2, z, [.03, .85, .9], 16, 1.2); L.add(x1 + 1.1, 1.2, z, [.03, .85, .9], 16, 1.2); }
    for (let i = 0; i < 9; i++) { const z = z0 + .6 + i * (z1 - z0 - 1.2) / 8, x = i % 3 === 2 ? x1 + 1.0 : x0 - 2.35, v = q(); M.box([x, .16, z - .33], [x + 1.35, .26, z + .33], LINE); M.rect([x, .26, z + .33], [-.5, .42, 0], [0, 0, -.66], LINE); for (const e of [.1, 1.2]) M.box([x + e - .03, 0, z - .3], [x + e + .03, .16, z + .3], DK); if (i % 3 === 1) person(M, x + .7, z, v, 0, .02, 1); } for (let i = 0; i < 5; i++) parasol(M, x0 - 1.5, z0 + 1.6 + i * (z1 - z0 - 2) / 4, 1.25, 2.3, .58 + .02 * i);
    for (const [x, z] of [[1, -1], [1, -W + 1], [D - 1, -W + 1.1], [D - 1, -W * .5], [D - 1.1, -1.2], [D * .5, -1.1]]) { M.box([x - .4, 0, z - .4], [x + .4, .5, z + .4], [14, .95, 0, 1], 'y'); palm(M, q, x, z, q.range(2.2, 3.2), .45); L.add(x, .7, z, 6, 4, .6); } glowRoof(M, L, D * .40, D * .66, -W + .3, -W + 1.9, 2.4, 6, 1.1, .3); rail(M, W, D, 1.1, PALE);
    for (const [a, b] of [[.35, .3], [.62, .72]]) { const x = x0 + (x1 - x0) * a, z = z0 + (z1 - z0) * b; M.tube([[x, -.06, z, .10], [x, .10, z, .10]], 7, { aux: () => [14, .02, 0, 1] }); M.tube([[x - .1, -.12, z + .2, .12], [x - .1, -.10, z + .9, .10]], 6, { aux: () => [13, .02, 0, 1] }); }
  },
  /** open-air club: rings of neon over a floor of light */
  club(M, L, q, W, D) {
    M.box([0, -.5, -W], [D, 0, 0], TAR, ''); const cx = D * .5, cz = -W * .54, R = Math.min(D, W) * .34, n = 10, f = R * 1.02; for (let i = 0; i < n; i++) for (let k = 0; k < n; k++) { const a = -f + 2 * f * i / n, b = -f + 2 * f * k / n, g = 2 * f / n - .05, v = q(); if (Math.hypot(a + g / 2, b + g / 2) > f * 1.06) continue; M.rect([cx + a, .05, cz + b + g], [g, 0, 0], [0, 0, -g], [27, v, .9, 1], [i, k]); }
    for (const [r, c, y] of [[R * 1.22, 5, 4.4], [R * .98, 8, 4.8], [R * .74, 5, 5.2]]) tubePath(M, circle(cx, y, cz, r, 48), .085, [7, c, 1.15, 1]); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; L.add(cx + Math.cos(a) * R * 1.35, 3.0, cz + Math.sin(a) * R * 1.35, i & 1 ? 5 : 8, 26, 1.6); } L.add(cx, 3, cz, 5, 40, 2);
    for (const [x, z] of [[.5, -.5], [D - .5, -.5], [D - .5, -W + .5], [.5, -W + .5]]) { for (const [a, b] of [[-.15, -.15], [.15, -.15], [.15, .15], [-.15, .15]]) tubePath(M, [[x + a, 0, z + b], [x + a, 5.4, z + b]], .03, MET); tubePath(M, [[x, 5.3, z], [cx + (x - cx) * .42, 5.2, cz + (z - cz) * .42]], .03, DK); } for (const e of [.5, D - .5]) for (const o of [-.15, .15]) tubePath(M, [[e + o, 5.4, -.5], [e + o, 5.4, -W + .5]], .03, MET); for (const e of [-.5, -W + .5]) for (const o of [-.15, .15]) tubePath(M, [[.5, 5.4, e + o], [D - .5, 5.4, e + o]], .03, MET);
    for (let i = 0; i < 54; i++) { const a = q() * TAU, r = Math.sqrt(q()) * R * 1.05, v = q(); person(M, cx + Math.cos(a) * r, cz + Math.sin(a) * r, v, q() * TAU, .06); } M.box([cx - 2.2, 0, -W + .6], [cx + 2.2, .9, -W + 2.0], TAR, 'y'); M.box([cx - 2.0, .2, -W + 2.0], [cx + 2.0, .8, -W + 2.03], [23, 8.5, 1, 1]); for (let i = 0; i < 4; i++) parasol(M, i & 1 ? 1.5 : D - 1.5, -1.8 - i * 1.1, 1.0, 2.2, .86, 0); rail(M, W, D, 1.1);
  },
  /** beer garden under strings of bulbs */
  garden(M, L, q, W, D) {
    M.box([0, -.5, -W], [D, -.02, 0], CON, ''); M.rect([0, 0, 0], [D, 0, 0], [0, 0, -W], [26, .2, 0, 1]); const nx = 3, nz = Math.max(3, Math.round(W / 3.6));
    for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) { const x = D * (i + .5) / nx + q.range(-.3, .3), z = -W * (k + .5) / nz + q.range(-.3, .3), cover = q() < .62; if (i === 2 && k < 1) continue; M.tube([[x, 0, z, .28], [x, .7, z, .05], [x, .74, z, .58]], 12, { aux: () => [14, .9, 0, 1] }); if (cover) parasol(M, x, z, 1.45, 2.2, (i + k) & 1 ? .0 : .11); for (let g = 0; g < 4; g++) { const a = g * 1.57 + q(), v = q(); if (q() < .85) person(M, x + Math.cos(a) * .95, z + Math.sin(a) * .95, v, a + 1.57, 0, 1); } L.add(x, 2.0, z, [1, .56, .20], 11, .9); }
    { const n = Math.round(W / 2.6); for (let i = 0; i < n; i++) { const z0 = -.3 - (W - .6) * i / n, z1 = -.3 - (W - .6) * (i + 1) / n; bulbs(M, [i & 1 ? D - .15 : .15, 4.0, z0], [i & 1 ? .15 : D - .15, 4.0, z1], .75, 17, .055, 2.2); } }
    for (const [x, z] of [[.15, -.3], [D - .15, -.3], [.15, -W / 2], [D - .15, -W / 2], [.15, -W + .3], [D - .15, -W + .3]]) { tubePath(M, [[x, 0, z], [x, 4.1, z]], .05, DK); M.tube([[x, 2.4, z, .10], [x, 2.6, z, .26], [x, 2.95, z, .26], [x, 3.15, z, .10]], 10, { aux: () => [23, 4.5, 1.3, 1], round: false }); L.add(x + (x < 1 ? .8 : -.8), 2.6, z, 4, 8, .7); }
    glowRoof(M, L, D * .62, D - .4, -3.1, -.4, 2.3, 6, 1.5, .35); for (let i = 0; i < 9; i++) bush(M, q, .45, -1 - i * (W - 2) / 9, .4, 1.1, .1, 40); rail(M, W, D, 1.1);
  },
  /** roof farm: greenhouses glowing in their grow lights */
  green(M, L, q, W, D) {
    M.box([0, -.5, -W], [D, 0, 0], CON, ''); const n = 3, w = (D - 1.6) / n;
    for (let i = 0; i < n; i++) {
      const a = .8 + i * w, b = a + w - .25, xm = (a + b) / 2, r = (b - a) / 2, z0 = -W + 1, z1 = -1, h = 2.3, P = 8, c = [23, [6, 8, 3][i] + .9, 1.0, 1], at = k => { const A = Math.PI * (1 - k / P); return [xm + Math.cos(A) * r, h + Math.sin(A) * 1.1]; };
      M.rect([a, .4, z0], [0, 0, z1 - z0], [0, h - .4, 0], c); M.rect([b, .4, z1], [0, 0, z0 - z1], [0, h - .4, 0], c); for (let k = 0; k < P; k++) { const p = at(k), e = at(k + 1); M.rect([p[0], p[1], z1], [e[0] - p[0], e[1] - p[1], 0], [0, 0, z0 - z1], c, [k * .5, 0]); }
      const nr = Math.round((z1 - z0) / 1.3); for (let k = 0; k <= nr; k++) { const z = z0 + (z1 - z0) * k / nr; tubePath(M, [[a, 0, z], [a, h, z], ...Array.from({ length: P - 1 }, (_, j) => { const p = at(j + 1); return [p[0], p[1] + .03, z]; }), [b, h, z], [b, 0, z]], .03, PALE); } tubePath(M, [[xm, h + 1.14, z0], [xm, h + 1.14, z1]], .03, PALE);
      for (let z = z0 + 1.2; z < z1; z += 2.6) L.add(xm, h + 2, z, [[1, .86, .52], [1, .16, .80], [.60, 1, .48]][i], 15, 1.6);
    }
    for (let i = 0; i < 12; i++) bush(M, q, i & 1 ? .4 : D - .4, -1 - (i >> 1) * (W - 2) / 6, .4, .9, 0, 34); rail(M, W, D, 1.1);
  },
};
/** Wire mesh and netting: aux = (width of a mesh, half width of the wire, paleness, 1). */
export const netMat = W => W.material({ name: 'net', transparent: true, shadow: false, defines: { ROOFMAP: 1 }, attribs: 'in vec4 aux; in vec4 iA; in vec4 iB;', varyings: ['flat vec4 vX', 'vec3 vR'], vert: 'void vert(inout vec3 p,inout vec3 n){ vX=aux; float s=iA.w; p=vec3(iA.x+s*p.x,iA.y+p.y,iA.z+s*p.z); n.xz*=s; vR=p; zipWarp(p,n,iB.xy); }', surf: 'void surf(inout Surf s,vec2 uv){ gRf=vR; s.albedo=vec3(.85,.90,.88)*vX.z; s.rough=.4; s.spec=.05; s.trans=s.albedo*.5; }', alpha: 'float alphaOut(Surf s,vec2 uv){ vec2 g=vec2(uv.x+uv.y,uv.x-uv.y)/(vX.x*1.4142); float w=vX.y/vX.x,cov=1.-pow(1.-4.*w,1./max(abs(dot(s.Ng,s.V)),.16)); vec2 f=fwidth(g),d=abs(fract(g)-.5); vec2 l=smoothstep(w+f,vec2(w),d)*min(vec2(1.),2.*w/max(f,1e-4)+.3); return mix(cov,max(l.x,l.y),smoothstep(.55,.18,max(f.x,f.y))); }' });
/** Surfaces of the roofs, branches of facadeSurf. */
export const GL_ROOFSURF = `
 else if(m==9){ vec2 g=r.xz; float ty=fract(id*57.3+v*3.1),n=tfbm(vec3(g*.35,id*5.)),n2=tfbm(vec3(g*2.1,id*3.)); vec3 c=ty<.30?vec3(.055,.205,.135):ty<.46?vec3(.27,.105,.060):ty<.62?vec3(.10,.15,.22):ty<.84?vec3(.24,.23,.215):vec3(.075,.075,.08); float ts=ty<.30?2.4:ty<.46?.30:ty<.62?1.05:ty<.84?.60:2.4; vec2 q=g/ts,f=abs(fract(q)-.5); float w=smoothstep(.9,.25,fwidth(q.x)+fwidth(q.y)),jt=smoothstep(.5,.5-.035/min(ts,1.),max(f.x,f.y)); c*=mix(1.,(.62+.38*jt)*(.84+.32*h12(floor(q)+floor(id*91.))),w); c*=.72+.5*n2; c=mix(c,c*vec3(.42,.38,.36),smoothstep(.05,.45,tfbm(vec3(g*.9,id*8.+2.)))*.7); float pu=smoothstep(-.02,.13,n+.14*n2); c*=mix(.80,.48,pu); s.albedo=c; s.rough=mix(.42,.04,pu); s.spec=.045; s.N=bumpN(s.N,s.pos,(1.-pu)*(n2*.004+jt*.003*w),1.);
#ifdef ROOFMAP
   if(pu>.01){ vec3 R=reflect(-s.V,s.N); float nv=sat(dot(s.N,s.V)); vec2 o=g+R.xz/max(R.y,.22)*2.6; s.emit+=(rfA(o,0.).rgb*(.085+.50*pow(1.-nv,4.))*(.75+.5*tn(vec3(o*1.7,uTime*.6)).r)+mix(vec3(.030,.011,.028),vec3(.012,.013,.036),smoothstep(-.25,.25,tfbm(vec3(o*.045,uTime*.02))))*(.55+.75*smoothstep(-.3,.3,tfbm(vec3(o*.35,2.)))))*pu; }
#endif
 }
 else if(m==23){ vec3 c=abs(floor(v)-6.)<.5?vec3(1.,.66,.32):neonCol(nc(floor(v),sk)); float wv=.5+.5*sin(uv.x*82.),w=smoothstep(1.4,.3,fwidth(uv.x)*33.); float beam=smoothstep(.035,.06,abs(fract(uv.y/1.15)-.5)*1.15),blot=tfbm(vec3(uv*.7,v*9.+id*7.)),dirt=smoothstep(-.1,.5,tfbm(vec3(uv.x*1.6,uv.y*.5,id*11.))),thg=smoothstep(.10,.32,tfbm(vec3(uv*1.15+9.,v*5.+id))); s.albedo=c*.10+.02; s.emit=mix(c,vec3(1.,.95,.88)*dot(c,vec3(.4)),.16)*X.z*1.45*(.62+.6*blot)*mix(1.,.72+.42*wv,w)*(.55+.45*beam)*(1.-.45*dirt)*(1.-.55*thg); if(fract(v)>.8){ float bd=tfbm(vec3(uv*.8,id*9.)),fog=smoothstep(-.15,.45,bd+.4*tfbm(vec3(uv.x*2.6,uv.y*.6,4.))); vec3 av=c*.34;
#ifdef ROOFMAP
   float hR=rfA(r.xz,0.).a; if(hR>5.){ vec3 d=-s.V; d.y=min(d.y,-.16); vec2 sl=d.xz/-d.y; float ry=r.y-hR; vec2 g=r.xz+sl*max(ry-.95,0.),g0=r.xz+sl*max(ry,0.),gl=r.xz+sl*max(ry-2.15,0.); float lx=abs(g.x)-16.8,bay=clamp(floor((abs(r.x)-16.8)/4.467),0.,2.),cx=16.8+bay*4.467+2.11,fx=abs(g.x)-cx,fa=abs(fx),f0=abs(abs(g0.x)-cx),fl=abs(abs(gl.x)-cx);
    vec3 lc=bay<.5?vec3(1.,.86,.58):bay<1.5?vec3(1.,.16,.80):vec3(.72,1.,.62); float pz=fwidth(g.y)+fwidth(g.x),near=smoothstep(.30,.08,pz);
    // beds change crop every few metres
    float sd=fx>0.?1.:0.,bz=floor(g.y/3.4+sd*.5),hb=h12(vec2(bz,bay*7.+sd)); vec2 cell=vec2(fa*2.9,g.y*2.9),ci=floor(cell),cf=fract(cell)-.5; vec3 hp=h33(vec3(ci,bay+sd*5.)); cf-=(hp.xy-.5)*.30; float rr=length(cf),an=atan(cf.y,cf.x); float lf=.36+.16*hp.z+.07*sin(an*(5.+floor(hp.x*3.))+hp.y*6.); float pl=smoothstep(lf+.05,lf-.05,rr); vec3 pc=hb<.36?mix(vec3(.16,.42,.05),vec3(.34,.62,.12),hp.x):hb<.58?vec3(.05,.20,.035):hb<.78?mix(vec3(.26,.035,.07),vec3(.12,.20,.05),hp.x*.7):mix(vec3(.10,.34,.06),vec3(.55,.10,.02),step(.8,hp.z)); pc*=.45+.75*smoothstep(.48,.0,rr)+.35*sin(an*9.+hp.x*9.)*smoothstep(.05,.3,rr)*near;
    vec3 soil=vec3(.035,.026,.020),bed=mix(soil,pc,mix(.70,pl,near)); float on=smoothstep(.50,.56,fa)*smoothstep(1.86,1.80,fa)*smoothstep(.05,.10,abs(fract(g.y/3.4+sd*.5)-.5)*-2.+1.);
    vec3 fl0=vec3(.20,.20,.19)*(.6+.5*tn(vec3(g0*1.9,3.)).r)*(.75+.35*smoothstep(.1,.5,f0)); vec3 a1=mix(fl0*.55,bed,on); float El=.30+1.05*exp(-pow((fa-1.16)/.62,2.)); El*=.55+.45*step(.16,h12(vec2(bz,bay*3.+sd+40.)));
    float bar=smoothstep(.085+pz*.4,.03,abs(fl-1.16))*smoothstep(.04,.08,abs(fract(gl.y/1.9)-.5)*-2.+1.); s.emit=(a1*El*2.3*lc+lc*bar*1.9)*X.z; s.emit=mix(s.emit,mix(av,lc*.30,.7)*(.8+.5*bd),.16+.46*fog); } else
#endif
   s.emit=av*(.8+.4*bd)*X.z; s.emit*=1.-.35*dirt; s.albedo=vec3(.02); } s.rough=.22; s.coat=.5; s.coatRough=.10; }
 else if(m==24){ float sg=r.x<0.?-1.:1.,Wd=v,Ln=X.z; vec2 p=uv; vec2 wv=vec2(tfbm(vec3(p*.8,uTime*.35)),tfbm(vec3(p*.8+7.,uTime*.35)))+.45*vec2(tfbm(vec3(p*2.7,uTime*.6)),tfbm(vec3(p*2.7+9.,uTime*.6)));
   for(int i=0;i<2;i++){ vec2 sw=p-vec2(Wd*(i==0?.35:.62),Ln*(i==0?.70:.28)); float sr=length(sw*vec2(1.,.8))+1e-3; wv+=sw/sr*sin(sr*8.-uTime*5.)*exp(-sr*.8)*1.1; }
   vec3 nl=normalize(vec3(wv.x*.085,1.,wv.y*.085)),d=vec3(-sg*s.V.x,-max(s.V.y,.04),sg*s.V.z),q=refract(normalize(d),nl,.752); q.y=min(q.y,-.2); vec3 po=vec3(p.x,0.,p.y); float t=1.6/-q.y,dp=1.6; for(int i=0;i<4;i++){ dp=mix(1.15,3.1,smoothstep(.40,.74,(p.y+q.z*t)/Ln)); t=dp/-q.y; }
   vec2 iq=vec2(abs(q.x)<1e-4?1e-4:q.x,abs(q.z)<1e-4?1e-4:q.z),tx=(step(vec2(0.),iq)*vec2(Wd,Ln)-p)/iq; float tw=min(tx.x,tx.y); bool wall=tw<t,wx=tx.x<tx.y; t=max(min(t,tw),0.); vec3 P=po+q*t,N=!wall?vec3(0.,1.,0.):wx?vec3(-sign(iq.x),0.,0.):vec3(0.,0.,-sign(iq.y)); vec2 tc=!wall?P.xz:wx?P.zy:P.xy;
   float fw=(fwidth(p.x)+fwidth(p.y))*.5; vec2 tg=abs(fract(tc/.30)-.5); float grout=smoothstep(.43,.475,max(tg.x,tg.y))*smoothstep(.8,.2,fw/.30); float hs=h12(floor(tc/.30)+3.); vec3 al=mix(vec3(.50,.80,.84),vec3(.30,.68,.82),hs*.8); al=mix(al,vec3(.10,.30,.40),grout*.75);
   if(!wall){ float lx=abs(abs(P.x-Wd*.5)-Wd*.25),ln=smoothstep(.15,.11,lx)*step(1.4,P.z)*step(P.z,Ln-1.4); ln=max(ln,smoothstep(.15,.11,min(abs(P.z-1.4),abs(P.z-Ln+1.4)))*step(lx,.42)); al=mix(al,vec3(.012,.035,.075),ln*.92); } else al=mix(al,vec3(.05,.14,.30),step(-.36,P.y)*.8);
   if(abs(P.z-Ln*.57)<.10&&!wall) al=mix(al,vec3(.02,.05,.10),.7); // line where the floor falls away
   vec3 sig=vec3(.50,.085,.048),Li=vec3(0.),S=vec3(0.); for(int i=0;i<6;i++){ int sd=i/3; float of=sd==0?0.:.5,z=(floor(P.z/4.2-of+.5)+of+float(i%3)-1.)*4.2; if(z<.5||z>Ln-.5) continue; vec3 la=vec3(sd==0?.04:Wd-.04,-.72,z),w=la-P; float r2=dot(w,w),rr=sqrt(r2); float ce=sat((sd==0?1.:-1.)*-w.x/rr); Li+=sat(dot(N,w)/rr*.85+.15)*(.25+.75*ce)/(r2+.22)*exp(-sig*rr); vec3 b=la-po; float tc2=clamp(dot(b,q),0.,t),dd=length(b-q*tc2); S+=(.060/(dd*dd+.030)+.050/(dd+.25))*exp(-sig*(tc2+dd)); }
   float ca=pow(sat(1.-abs(tfbm(vec3(P.xz*1.1+wv*.5,uTime*.45))*2.3)),5.)+.7*pow(sat(1.-abs(tfbm(vec3(P.xz*1.8-wv*.4+5.,uTime*.5))*2.3)),6.); vec3 c=al*Li*(.72+1.15*ca*(wall?.3:1.))*exp(-sig*t)*vec3(.80,1.,1.)+S*vec3(.10,.80,.84); c+=vec3(.0008,.012,.024);
   for(int i=0;i<2;i++){ vec2 sw=p-vec2(Wd*(i==0?.35:.62),Ln*(i==0?.70:.28)); vec2 sf=P.xz-vec2(Wd*(i==0?.35:.62),Ln*(i==0?.70:.28)); if(!wall) c*=1.-.6*exp(-dot(sf,sf)*2.4); }
   s.albedo=vec3(.004,.016,.020); s.emit=c*1.55; s.rough=.03; s.spec=.02; vec3 nw=vec3(sg*nl.x,nl.y,-sg*nl.z); s.N=normalize(mix(s.N,nw,.9)); gRk=.5; }
 else if(m==25){ vec2 p=uv,a=abs(p); float hw=v,hh=X.z,sg=r.x<0.?-1.:1.,fw=fwidth(p.x)+fwidth(p.y),lw=.06+fw*.25,l=0.,inr=step(a.x,hw+lw)*step(a.y,hh+lw);
   l=max(l,smoothstep(lw,lw*.6,abs(a.x-hw))*inr); l=max(l,smoothstep(lw,lw*.6,abs(a.y-hh))*inr); l=max(l,smoothstep(lw,lw*.6,a.y)*inr); l=max(l,smoothstep(lw,lw*.6,abs(length(p)-2.4))); vec2 k=vec2(max(a.x-1.2,0.),hh-a.y); l=max(l,smoothstep(lw,lw*.6,abs(length(k)-3.6))*inr); l=max(l,smoothstep(.12,.09,length(p))); l=max(l,smoothstep(.12,.09,length(vec2(p.x,hh-a.y-4.6))));
   float sb=sin(p.y*PI/(hh*2./9.)+.5*PI),st=smoothstep(-.10,.10,sb),gr=tn(vec3(p*vec2(17.,6.),3.)).r,g2=tn(vec3(p*vec2(7.,23.),9.)).r,wn=tfbm(vec3(p*.45,4.)),w2=tfbm(vec3(p*1.7,14.));
   vec3 c=mix(vec3(.013,.092,.026),vec3(.046,.200,.052),st)*(.55+.45*gr+.35*g2+.30*wn); if(inr<.5) c=vec3(.030,.075,.085)*(.8+.4*gr); // the strip round the field is a hard wet court
   float gm=exp(-(k.x*k.x*.42+k.y*k.y*.26)),worn=smoothstep(.30,.62,max(gm*1.15,exp(-dot(p,p)/3.2)*.85)+.30*w2+.16*wn)*inr; c=mix(c,mix(vec3(.135,.098,.055),vec3(.062,.043,.026),smoothstep(-.1,.4,w2))*(.7+.5*gr),worn*.88);
   float wet=sat(smoothstep(.02,.30,wn+.25*w2)*.7+.55*worn),pud=smoothstep(.16,.26,wn*.8+.45*w2+.22*worn-.04); l*=(1.-.75*worn)*(.72+.35*g2); c=mix(c*mix(1.,.60,wet),vec3(.60,.64,.62),l*.9);
   // six masts, none as bright as the next. Every player throws one shadow away from each of them
   const vec2 PLR[10]=vec2[10](vec2(0.000,0.820),vec2(-0.500,0.450),vec2(0.450,0.400),vec2(-0.150,0.120),vec2(0.500,-0.020),vec2(0.000,-0.840),vec2(0.400,-0.420),vec2(-0.450,-0.480),vec2(0.120,-0.160),vec2(-0.600,-0.050)); const float MW[6]=float[6](1.15,.35,.95,.80,1.25,.50); const float MH=8.3,PH=1.72;
   vec3 Vl=normalize(vec3(sg*s.V.x,max(s.V.y,.05),-sg*s.V.z)),Ng=normalize(vec3((gr-.5)*.22+w2*.10,1.,(g2-.5)*.22+wn*.08)),Np=normalize(vec3(w2*.016,1.,wn*.016)); float E=0.,sh=0.,sp=0.;
   for(int i=0;i<6;i++){ vec2 mp=vec2(i<3?-hw-.75:hw+.75,(float(i%3)-1.)*.72*(hh+1.3)); vec2 d=mp-p; float d2=dot(d,d)+MH*MH,e=MW[i]*MH*98./(d2*sqrt(d2))*smoothstep(1.,4.5,length(d)),o=0.;
    for(int j=0;j<10;j++){ vec2 q=PLR[j]*vec2(hw,hh),u=q-mp; float D=length(u); u/=D; vec2 z=p-q; float L=PH*D/(MH-PH),t=dot(z,u)/L,y=abs(z.x*u.y-z.y*u.x),w=mix(.10,.27,smoothstep(0.,.45,t))*mix(1.,.55,smoothstep(.82,.95,t)),so=.03+.10*sat(t)+fw*.4; o=max(o,smoothstep(w+so,w-so*.6,y)*smoothstep(-.05,.02,t)*smoothstep(1.04,.96,t)); }
    e*=1.-.94*o; E+=e; vec3 Ll=vec3(d.x,MH,d.y)/sqrt(d2),H=normalize(Ll+Vl); float a1=.115,a2=mix(.030,.016,pud),n1=sat(dot(Ng,H)),n2=sat(dot(Np,H)); float q1=n1*n1*(a1-1.)+1.,q2=n2*n2*(a2*a2-1.)+1.; sp+=e*(mix(.35,1.,wet)*a1/(PI*q1*q1)*.030+max(pud,worn*wet*.6)*min(a2*a2/(PI*q2*q2),260.)*.010); }
   s.albedo=c*.6; s.emit=c*E*vec3(.90,1.,.94)*.36+vec3(.80,1.,.94)*sp*.16; s.rough=mix(.62,.06,max(pud,wet*.5)); s.spec=.04; gRk=.10; }
 else if(m==26){ float w=.145; vec2 q=vec2(uv.x/w,uv.y/2.4); q.y+=h11(floor(q.x))*3.; vec2 f=fract(q); float fa=smoothstep(1.1,.3,fwidth(uv.x)/w),gp=smoothstep(.0,.06,min(f.x,1.-f.x))*smoothstep(0.,.006,min(f.y,1.-f.y)); float h=h12(floor(q)+floor(v*37.)),gr=tfbm(vec3(uv.x*14.,uv.y*.9,h*9.)); vec3 c=mix(vec3(.16,.085,.045),vec3(.25,.145,.080),h)*(.8+.35*gr); s.albedo=c*mix(1.,.35+.65*gp,fa); float we=smoothstep(-.2,.4,tfbm(vec3(uv*.6,3.))); s.albedo*=mix(1.,.5,we)*(.30+1.05*smoothstep(-.28,.42,tfbm(vec3(uv*.42,11.))+.35*tfbm(vec3(uv*1.1,15.)))); s.rough=mix(.5,.10,we); s.N=bumpN(s.N,s.pos,gp*.004,fa); }
 else if(m==27){ float ph=length(uv-4.5)*.55-uTime*2.6+v*1.1,p0=.5+.5*sin(ph); vec3 c=mix(neonCol(5.),neonCol(8.),smoothstep(.25,.85,fract(v*7.+floor(uTime*1.9+v*3.)*.37))); c=mix(c,neonCol(1.),step(.90,fract(v*13.+floor(uTime*1.9)*.21))); s.albedo=vec3(.03); s.emit=c*(.35+1.5*p0*p0)*X.z; s.rough=.12; }
 else if(m==28){ vec3 a=hsv(v,.88,.75),b=vec3(.80,.77,.70); vec3 c=mix(a,b,mod(floor(X.z+.5),2.)); s.albedo=c*(.8+.2*tn(r*2.).r); s.rough=.55; s.trans=c*.5; s.emit=c*vec3(1.,.70,.42)*.10; s.coat=.3; s.coatRough=.25; }
`;
