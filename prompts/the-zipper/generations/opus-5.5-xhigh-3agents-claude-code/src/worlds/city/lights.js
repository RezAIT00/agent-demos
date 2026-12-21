import * as THREE from 'three';
import { Mesher, rng, clamp, hyp } from '../ocean/kit.js';
// Street geometry constants, neon pictures, and the baked light volume every surface, rain drop and cloud of steam reads.
export const CU0 = -150, CL = 420, CV = 34, HW = 16, KERB = 10.6, ZX = -420;      // zipper start, length, sheet half width, building line, kerb line, crossing point
export const SIDE = [66, -72, -238, -386, -566, -690], SW = 12.5;                 // side streets (centre z) and their width
export const ZA = 120, ZB = -760;                                                  // detailed avenue from ZA down to ZB
const lin = (r, g, b) => [r, g, b].map(v => Math.pow(v / 255, 2.2));
export const NEON = [lin(255, 30, 110), lin(20, 220, 255), lin(255, 150, 20), lin(60, 255, 90), lin(255, 40, 30), lin(170, 60, 255), lin(255, 225, 170), lin(40, 90, 255), lin(255, 80, 190), lin(0, 255, 190)];
/** City mesh: flat panels and boxes on top of the shared Mesher. */
export class CM extends Mesher {
  /** Flat quad from a corner and two edge vectors; uv in metres. */
  rect(o, e, f, a, uv0 = [0, 0]) {
    const n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], l = hyp(n[0], n[1], n[2]) || 1, L = hyp(e[0], e[1], e[2]), M = hyp(f[0], f[1], f[2]);
    const P = (s, t) => this.vert(o[0] + e[0] * s + f[0] * t, o[1] + e[1] * s + f[1] * t, o[2] + e[2] * s + f[2] * t, n[0] / l, n[1] / l, n[2] / l, uv0[0] + L * s, uv0[1] + M * t, a[0], a[1], a[2], a[3]);
    const p = P(0, 0), q = P(1, 0), r = P(1, 1), s = P(0, 1); this.tri(p, q, r); this.tri(p, r, s);
  }
  /** Axis-aligned box from lo to hi; skip = faces left out ('x','X','y','Y','z','Z'). */
  box(lo, hi, a, skip = '') {
    const d = [hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]];
    if (!skip.includes('Z')) this.rect([lo[0], lo[1], hi[2]], [d[0], 0, 0], [0, d[1], 0], a);
    if (!skip.includes('z')) this.rect([hi[0], lo[1], lo[2]], [-d[0], 0, 0], [0, d[1], 0], a);
    if (!skip.includes('X')) this.rect([hi[0], lo[1], hi[2]], [0, 0, -d[2]], [0, d[1], 0], a);
    if (!skip.includes('x')) this.rect([lo[0], lo[1], lo[2]], [0, 0, d[2]], [0, d[1], 0], a);
    if (!skip.includes('Y')) this.rect([lo[0], hi[1], hi[2]], [d[0], 0, 0], [0, 0, -d[2]], a);
    if (!skip.includes('y')) this.rect([lo[0], lo[1], lo[2]], [d[0], 0, 0], [0, 0, d[2]], a);
  }
}

// ---- pictures made of tubes: lists of [colour slot, [[x,y],...]] in a unit box -1..1. No letters, no digits. ----
const arc = (cx, cy, rx, ry, a0, a1, n = 14) => Array.from({ length: n + 1 }, (_, i) => { const a = (a0 + (a1 - a0) * i / n) * Math.PI / 180; return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]; });
const sm = (P, n = 5) => { const o = []; for (let i = 0; i < P.length - 1; i++) { const a = P[Math.max(i - 1, 0)], b = P[i], c = P[i + 1], d = P[Math.min(i + 2, P.length - 1)]; for (let k = 0; k < n; k++) { const t = k / n; o.push([0, 1].map(j => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t))); } } o.push(P[P.length - 1]); return o; };
const poly = (n, r, a0, r2) => { const o = []; const m = r2 ? n * 2 : n; for (let i = 0; i <= m; i++) { const a = (a0 + 360 * i / m) * Math.PI / 180, q = r2 && i & 1 ? r2 : r; o.push([Math.cos(a) * q, Math.sin(a) * q]); } return o; };
export const PICS = [
  // noodle bowl with a pair of chopsticks (two wisps of steam could be read as digits)
  () => [[0, arc(0, -.05, .8, .62, 180, 360, 16)], [0, [[-.88, -.05], [.88, -.05]]], [0, [[-.3, -.67], [-.34, -.82], [.34, -.82], [.3, -.67]]], [1, arc(-.46, -.05, .24, .20, 0, 180, 8)], [1, arc(0, -.05, .24, .25, 0, 180, 8)], [1, arc(.46, -.05, .24, .20, 0, 180, 8)], [2, [[.02, .22], [.66, .96]]], [2, [[.20, .18], [.90, .82]]]],
  // fish
  () => [[0, sm([[-.95, 0], [-.6, .34], [-.1, .46], [.4, .3], [.62, .02], [.4, -.26], [-.1, -.42], [-.6, -.3], [-.95, 0]])], [0, sm([[.6, .02], [.8, .3], [1, .5], [.92, .05], [1, -.42], [.78, -.22], [.6, .02]])], [1, arc(-.62, .08, .07, .07, 0, 360, 8)], [1, arc(-.42, 0, .16, .33, -74, 74, 8)], [1, sm([[-.16, .05], [.08, .10], [.34, .05], [.60, .02]], 5)], [2, sm([[-.2, .46], [0, .72], [.3, .6], [.34, .34]])], [2, sm([[-.22, -.42], [-.06, -.66], [.18, -.60], [.16, -.36]])]],
  // cocktail glass
  () => [[0, [[-.75, .72], [.75, .72], [0, -.12], [-.75, .72]]], [0, [[0, -.12], [0, -.82]]], [0, [[-.42, -.84], [.42, -.84]]], [1, [[-.5, .45], [.5, .45]]], [2, arc(.22, .5, .13, .13, 0, 360, 10)], [2, [[.1, .25], [.72, 1.0]]]],
  // palm
  () => [[2, sm([[-.1, -.9], [.02, -.4], [-.02, .1], [.1, .38]])], ...[[-.8, .25], [-.62, .75], [.1, .98], [.78, .72], [.95, .2]].map(e => [0, sm([[.1, .38], [(.1 + e[0]) / 2, (.38 + e[1]) / 2 + .22], e])]), [1, arc(0, -1.2, .9, .4, 25, 155, 10)]],
  // star in star
  () => [[0, poly(5, .95, 90, .40)], [1, poly(5, .62, 90, .26)]],
  // moon and two small stars
  () => [[0, [...arc(0, 0, .88, .88, 52, 308, 22), ...arc(.36, 0, .72, .72, 285, 75, 18), [.54, .69]]], [1, poly(5, .2, 90, .08).map(p => [p[0] + .45, p[1] + .25])], [1, poly(5, .13, 90, .05).map(p => [p[0] + .62, p[1] - .35])]],
  // lotus
  () => [...[-64, -32, 0, 32, 64].map((a, i) => { const c = Math.cos((90 - a) * Math.PI / 180), s = Math.sin((90 - a) * Math.PI / 180), L = 1 - Math.abs(a) * .004; return [i & 1 ? 1 : 0, sm([[0, -.45], [c * L * .55 - s * .22, -.45 + s * L * .6 + c * .22], [c * L, -.45 + s * L * 1.1], [c * L * .55 + s * .22, -.45 + s * L * .6 - c * .22], [0, -.45]], 4)]; }), [2, arc(0, -.5, .85, .22, 190, 350, 10)], [2, arc(0, -.72, .55, .14, 190, 350, 8)]],
  // cat
  () => [[0, sm([[-.6, .25], [-.72, .95], [-.3, .6], [0, .66], [.3, .6], [.72, .95], [.6, .25], [.56, -.2], [.25, -.5], [0, -.55], [-.25, -.5], [-.56, -.2], [-.6, .25]], 4)], [1, arc(-.25, .12, .09, .12, 0, 360, 8)], [1, arc(.25, .12, .09, .12, 0, 360, 8)], [2, [[-.08, -.12], [.08, -.12], [0, -.22], [-.08, -.12]]], [2, [[-.3, -.2], [-.95, -.08]]], [2, [[-.3, -.28], [-.95, -.34]]], [2, [[.3, -.2], [.95, -.08]]], [2, [[.3, -.28], [.95, -.34]]]],
  // crab
  () => [[0, arc(0, -.05, .55, .36, 0, 360, 18)], ...[-1, 1].flatMap(s => [[0, sm([[s * .48, .12], [s * .85, .35], [s * .8, .7]])], [0, sm([[s * .8, .7], [s * 1, .95], [s * .72, .92], [s * .62, .98], [s * .58, .74], [s * .8, .7]], 3)], ...[0, 1, 2].map(i => [1, sm([[s * .5, -.12 - i * .1], [s * .85, -.1 - i * .2], [s * .95, -.4 - i * .18]], 3)]), [2, [[s * .16, .28], [s * .18, .48]]]])],
  // umbrella
  () => [[0, arc(0, .1, .9, .78, 0, 180, 18)], [0, sm([[-.9, .1], [-.68, .22], [-.45, .1], [-.22, .22], [0, .1], [.22, .22], [.45, .1], [.68, .22], [.9, .1]], 3)], [1, [[0, .88], [0, -.7]]], [1, arc(-.14, -.7, .14, .16, 180, 360, 8)], [0, sm([[0, .88], [-.3, .6], [-.45, .1]], 3)], [0, sm([[0, .88], [.3, .6], [.45, .1]], 3)]],
  // teapot
  () => [[0, sm([[-.5, .35], [-.62, -.2], [-.4, -.62], [.4, -.62], [.62, -.2], [.5, .35], [-.5, .35]], 4)], [0, sm([[.6, -.1], [.95, .0], [.98, .42]], 4)], [0, sm([[-.56, .2], [-.95, .2], [-.95, -.3], [-.58, -.3]], 4)], [1, arc(0, .36, .42, .2, 0, 180, 8)], [1, arc(0, .62, .07, .07, 0, 360, 8)]],
  // heart in heart
  () => [[0, sm([[0, -.85], [-.75, -.1], [-.82, .42], [-.42, .72], [0, .36], [.42, .72], [.82, .42], [.75, -.1], [0, -.85]], 5)], [1, sm([[0, -.5], [-.46, .0], [-.5, .3], [-.28, .44], [0, .16], [.28, .44], [.5, .3], [.46, 0], [0, -.5]], 4)]],
  // whale with its spout
  () => [[0, sm([[-.92, -.05], [-.80, .30], [-.40, .46], [.05, .34], [.45, .02], [.70, .12], [.80, .42], [.62, .62], [.86, .60], [.98, .78], [1, .50], [.94, .18], [.74, -.28], [.25, -.52], [-.40, -.56], [-.80, -.38], [-.92, -.05]], 4)], [1, sm([[-.86, -.18], [-.45, -.30], [.0, -.28], [.35, -.40]], 5)], [1, arc(-.60, .10, .06, .06, 0, 360, 8)], [2, sm([[-.38, .52], [-.40, .78], [-.62, .95], [-.78, .80]], 4)], [2, sm([[-.38, .52], [-.34, .80], [-.14, .97], [.02, .82]], 4)]],
  // arrow
  () => [[0, [[-.9, .28], [.2, .28], [.2, .72], [.95, 0], [.2, -.72], [.2, -.28], [-.9, -.28], [-.9, .28]]], [1, [[-.7, 0], [.55, 0]]]],
  // flamingo
  () => [[0, sm([[-.1, -.95], [-.06, -.4], [-.3, -.05], [.1, .2], [.5, .1], [.62, -.15], [.3, -.28], [-.25, -.05]], 5)], [0, sm([[-.3, -.05], [-.42, .3], [-.12, .55], [-.2, .86], [-.45, .85], [-.5, .66]], 5)], [1, [[-.5, .66], [-.72, .6], [-.6, .5]]], [0, [[.1, -.2], [.12, -.95]]], [2, arc(-.1, -1.0, .6, .12, 0, 180, 8)]],
  // ice cream
  () => [[0, sm([[-.4, -.2], [0, -1], [.4, -.2]], 4)], [0, [[-.46, -.2], [.46, -.2]]], [1, arc(-.22, .1, .3, .3, 20, 250, 12)], [1, arc(.22, .1, .3, .3, -70, 160, 12)], [2, arc(0, .45, .3, .3, -20, 200, 12)], [2, arc(0, .82, .08, .08, 0, 360, 8)]],
  // lantern
  () => [[0, sm([[-.3, .6], [-.62, .3], [-.62, -.3], [-.3, -.6], [.3, -.6], [.62, -.3], [.62, .3], [.3, .6], [-.3, .6]], 4)], [1, [[-.3, .6], [-.3, .72], [.3, .72], [.3, .6]]], [1, [[-.3, -.6], [-.3, -.7], [.3, -.7], [.3, -.6]]], [0, arc(0, 0, .28, .6, 0, 360, 16)], [2, [[0, -.7], [0, -1]]], [2, [[0, .72], [0, 1]]]],
  // blossom
  () => [...Array.from({ length: 5 }, (_, i) => { const a = (i * 72 + 90) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return [0, sm([[c * .18, s * .18], [c * .6 - s * .34, s * .6 + c * .34], [c * .92, s * .92], [c * .6 + s * .34, s * .6 - c * .34], [c * .18, s * .18]], 4)]; }), [1, arc(0, 0, .14, .14, 0, 360, 8)]],
  // cup with a leaf of tea
  () => [[0, sm([[-.62, .4], [-.7, -.5], [-.4, -.72], [.15, -.72], [.4, -.5], [.35, .4], [-.62, .4]], 4)], [0, sm([[.38, .2], [.8, .2], [.8, -.35], [.38, -.35]], 4)], [1, sm([[-.14, .50], [.08, .72], [-.10, 1], [-.36, .74], [-.14, .50]], 4)]],
  // diamond
  () => [[0, [[0, .95], [.62, 0], [0, -.95], [-.62, 0], [0, .95]]], [1, [[0, .6], [.38, 0], [0, -.6], [-.38, 0], [0, .6]]]],
];
/** Pictures that still cannot be taken for a letter when they are a few pixels high. */
export const PLAIN = [0, 1, 4, 6, 7, 9, 11, 17];
/** Colour slot i of a sign whose instance is shifted by k (warm white stays). Mirrors nc() in facade.js. */
export const slot = (i, k) => i === 6 ? 6 : (i + k) % 10;
/** Lights of one building or sign in its local space, replayed for every instance. */
export class LocalLights { constructor() { this.L = []; } add(x, y, z, ci, I, rad = .6) { this.L.push([x, y, z, ci, I, rad]); } place(LF, x, y, z, s, k) { for (const [a, b, c, ci, I, rad] of this.L) LF.add(x + s * a, y + b, z + s * c, Array.isArray(ci) ? ci : NEON[slot(ci, k)], I, rad); } }
const GRID = { x0: -18, y0: 0, z0: ZB, dx: 1, dy: 1.25, dz: 1.25, nx: 37, ny: 48, nz: Math.ceil((ZA - ZB) / 1.25) + 1 };
/** Everything that shines: [x,y,z, r,g,b (radiant intensity), source radius]. */
export class LightField {
  constructor() { this.L = []; }
  add(x, y, z, c, I, rad = .6) { this.L.push([x, y, z, c[0] * I, c[1] * I, c[2] * I, rad]); }
  bake() {
    const { x0, y0, z0, dx, dy, dz, nx, ny, nz } = GRID; const A = new Float32Array(nx * ny * nz * 4), B = new Float32Array(nx * ny * nz * 4);
    for (const [x, y, z, r, g, b, rad] of this.L) {
      const l = r * .3 + g * .55 + b * .15, R = clamp(Math.sqrt(l / .012), 5, 17);
      const i0 = Math.max(0, Math.ceil((x - R - x0) / dx)), i1 = Math.min(nx - 1, Math.floor((x + R - x0) / dx)), j0 = Math.max(0, Math.ceil((y - R - y0) / dy)), j1 = Math.min(ny - 1, Math.floor((y + R - y0) / dy)), k0 = Math.max(0, Math.ceil((z - R - z0) / dz)), k1 = Math.min(nz - 1, Math.floor((z + R - z0) / dz));
      for (let k = k0; k <= k1; k++) for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const ax = x - x0 - i * dx, ay = y - y0 - j * dy, az = z - z0 - k * dz, d2 = ax * ax + ay * ay + az * az; if (d2 > R * R) continue; const f = 1 - d2 / (R * R), w = f * f / (d2 + rad * rad + .35), q = ((k * ny + j) * nx + i) * 4, m = w * l / Math.sqrt(d2 + .2); A[q] += r * w; A[q + 1] += g * w; A[q + 2] += b * w; B[q] += ax * m; B[q + 1] += ay * m; B[q + 2] += az * m; }
    }
    const T = d => { const t = new THREE.Data3DTexture(d, nx, ny, nz); t.format = THREE.RGBAFormat; t.type = THREE.FloatType; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; };
    return { A: T(A), B: T(B) };
  }
  /** GLSL that reads the field. */
  source() {
    const { x0, y0, z0, dx, dy, dz, nx, ny, nz } = GRID; return `
#define LG 4.2
#define LANE 4.2
uniform sampler3D tLA,tLB; uniform vec4 uTr; uniform vec4 uTs; // uTr: train rear z, front z, window light, spark light   uTs: spark position, strength
vec3 lvUV(vec3 p){ return (vec3((p.x-(${x0}.))/${dx}.,(p.y-(${y0}.))/${dy},(p.z-(${z0}.))/${dz})+.5)/vec3(${nx}.,${ny}.,${nz}.); }
// beyond the baked avenue: glow of the streets between the back blocks
vec3 laneCol(float i){ int k=int(mod(i,5.)+.01); return k==0?vec3(.015,.70,1.):k==1?vec3(1.,.03,.42):k==2?vec3(.04,1.,.26):k==3?vec3(1.,.42,.04):vec3(.36,.07,1.); }
// the lanes behind the first rows and the side streets: each stretch is ruled by the signs of one trade, so one colour fills some twenty metres of canyon. w = strength
vec4 laneGlow(vec3 p){ float ax=abs(p.x); float a=exp(-pow((ax-35.)/5.5,2.)),b=exp(-pow((ax-65.)/6.,2.)),m=mod(p.z,64.),c=exp(-pow((m-6.5)/6.5,2.))*smoothstep(37.,41.,ax); float sd=1e3; ${SIDE.map(z => `sd=min(sd,abs(p.z-(${z.toFixed(1)})));`).join(' ')} float d=exp(-pow(sd/6.,2.))*smoothstep(39.,35.,ax)*smoothstep(15.,18.,ax); float w=max(max(a,b*.8),max(c*.8,d)); if(w<.004) return vec4(0.); float z=p.z/27.+(p.x>0.?.37:0.)+(b>a?2.6:0.)+.3*sin(p.z*.061),i=floor(z),f=fract(z); float o=(p.x>0.?2.:0.)+(b>a?3.:0.); vec3 col=mix(laneCol(i+o+50.),laneCol(i+o+51.),smoothstep(.80,1.,f)); float q=h11(i*7.3+o*3.1+(p.x>0.?9.:0.)); return vec4(col,w*(.45+.9*q)); }
vec3 backGlow(vec3 p){ vec4 a=tn(vec3(p.xz*.055,3.)),b=tn(vec3(p.zx*.031+7.,1.)); vec3 c=hsv(fract(a.r*2.6+b.r*1.7),.85,1.); float av=exp(-pow(max(abs(p.x)-12.,0.)/9.,2.)); vec3 o=(c*(.25+1.2*smoothstep(.45,.75,b.b))*(.35+.65*av)+vec3(.5,.24,.10)*.35)*exp(-max(p.y,0.)/(9.+9.*av))*.34; vec4 l=laneGlow(p); return o+l.rgb*l.w*(1.+.8*smoothstep(.35,.75,a.g))*exp(-max(p.y,0.)/11.)*LANE; }
vec3 neonAt(vec3 p){ vec3 q=lvUV(p); vec3 e3=smoothstep(vec3(0.),vec3(.05,.0001,.02),q)*smoothstep(vec3(1.),vec3(.95,.85,.98),q); float e=e3.x*e3.y*e3.z; vec3 o=e>.001?textureLod(tLA,q,0.).rgb*LG*e:vec3(0.); if(e<.999) o+=backGlow(p)*(1.-e); return o; }
vec4 neonDir(vec3 p){ vec3 q=lvUV(p); if(any(lessThan(q,vec3(0.)))||any(greaterThan(q,vec3(1.)))) return vec4(0.,1.,0.,0.); vec4 a=textureLod(tLA,q,0.); vec3 d=textureLod(tLB,q,0.).xyz; float l=dot(a.rgb,vec3(.3,.55,.15)),m=length(d); return vec4(d/max(m,1e-5),sat(m/max(l,1e-5))); }
// the lit train is one long soft light on each side
vec3 trainAt(vec3 p,out vec3 L){ float z=clamp(p.z,uTr.y,uTr.x); vec3 c=vec3(p.x>0.?1.45:-1.45,8.6,z); vec3 d=c-p; float r2=dot(d,d)+.8; L=d/sqrt(r2); return vec3(1.,.74,.42)*uTr.z*3.4/(r2*.35+1.6*sqrt(r2)); }
`;
  }
}
