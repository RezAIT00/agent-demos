import * as THREE from 'three';
import { rng, clamp, smooth, noise3, fbm } from '../../engine/util.js';
import { cliff, bed, riverX, foot, notch, LIP } from './layout.js';
import * as P from './leaves.js';
import { Bins, camDist } from './scatter.js';
/* The forest on the floor of the gorge as a bird sees it: crown beside crown, every species with its own shape, tone and height, and dark gaps between them.
 * Placed the way a forester would count it: first the giants that stand above the rest, then the trees in flower, then the closed canopy, then palms and
 * cecropias along the light of the river, and small crowns in what is left. */
const V = (x, y, z) => new THREE.Vector3(x, y, z), Y = V(0, 1, 0);
export const halfW = z => 15 + 5 * Math.sin(z * .031) + 22 * Math.exp(-(((z - 16) / 26) ** 2));
/** Ground under (x, z): the floor, or the point of the talus and wall straight above it. Second value: how steep (1 = flat). */
export function ground(x, z) { const s = x < 0 ? -1 : 1, ax = Math.abs(x); let h = 0, a = Math.abs(cliff(s, z, 0)[0]); if (ax <= a) return [bed(x, z), 1]; while (h < LIP) { const c = cliff(s, z, h + 2.5), b = Math.abs(c[0]); if (b >= ax) { const k = clamp((ax - a) / Math.max(b - a, 1e-3)), y0 = cliff(s, z, h)[1]; return [y0 + (c[1] - y0) * k, clamp((b - a) / 3)]; } a = Math.max(a, b); h += 2.5; } return [LIP, 0]; }
/** Trees in flower that were put where the picture wants them: [x, z, R, trunk, colour 0 gold / 1 pink / 2 red]. */
const BLOOM = [
  [-44, 42, 5.0, 9, 0], [-50, 49, 3.8, 8, 0], [42, 44, 4.6, 8, 2], [-37, 92, 6.0, 14, 0], [45, 112, 6.6, 16, 1], [53, 121, 4.4, 14, 1], [-60, 138, 5.6, 16, 2], [33, 168, 6.6, 17, 0], [70, 196, 6.2, 18, 2], [-49, 204, 6.8, 18, 1], [62, 262, 7, 19, 0], [-58, 300, 7, 19, 0], [44, 330, 7, 19, 2]];
/** Small ones that cling to the ledges right and left of the falls: [side, z, height on the wall, R, colour]. */
const LEDGE = [[-1, 4.5, 33, 3.0, 0], [-1, 7.5, 47, 3.6, 0], [-1, 5.2, 63, 2.9, 2], [-1, 9, 74, 3.2, 0], [1, 6, 41, 3.2, 2], [1, 9, 56, 3.4, 0], [1, 6.5, 72, 2.8, 2], [-1, 10, 92, 3.2, 2], [1, 8, 96, 3.0, 0]];
export function canopy(W, leafMat) {
  const R = rng(4821), film = W.E.film, q = film ? 1 : .38, b = new Bins(W, leafMat), qt = new THREE.Quaternion(), qy = new THREE.Quaternion(), D = (s, o) => P.dome(s, { q, ...o });
  const KIND = { // [models, radius they are built at]
    round: [[D(4831, { R: 6, m: 17, flat: .56, hr: [.27, .42] }), D(4832, { R: 6, m: 23, flat: .50, hr: [.23, .36] }), D(4833, { R: 6, m: 14, flat: .60, hr: [.32, .46] })], 6], // dense cauliflowers: figs, Lecythis
    tall: [[D(4834, { R: 5, m: 12, flat: .92, hr: [.36, .50], sq: 1.0 }), D(4835, { R: 5, m: 16, flat: .80, hr: [.30, .44] })], 5],                                // narrow domes standing a little higher
    layer: [[D(4836, { R: 7, m: 13, flat: .24, hr: [.24, .36], sq: .34, ty: P.T.TREEFERN, size: 1.15, open: .12 }), D(4837, { R: 7, m: 17, flat: .30, hr: [.19, .30], sq: .38, ty: P.T.TREEFERN, size: 1.1, open: .1 })], 7], // flat tiers of feathered leaves: Parkia, Terminalia
    open: [[D(4838, { R: 6.5, m: 10, flat: .45, hr: [.20, .32], sq: .7, open: .30, dens: .8, core: .68 })], 6.5],                                                  // thin crown, the limbs show
    giant: [[D(4839, { R: 10.5, m: 27, flat: .30, hr: [.18, .29], sq: .62, size: 1.1 }), D(4840, { R: 10.5, m: 22, flat: .36, hr: [.21, .33], sq: .7, size: 1.1 })], 10.5], // kapok: an umbrella far above the others
    bloom: [[D(4841, { R: 6, m: 15, flat: .55, hr: [.25, .38], flower: .95, core: .70, dens: 1.5, size: .85, open: .08 }), D(4842, { R: 6, m: 14, flat: .6, hr: [.27, .40], flower: .50, size: .9 })], 6],
    small: [[D(4843, { R: 3.4, m: 7, flat: .5, hr: [.34, .5] }), D(4844, { R: 3.4, m: 9, flat: .42, hr: [.28, .42] }), D(4845, { R: 3.4, m: 6, flat: .6, hr: [.36, .54] })], 3.4],
    cec: [[P.cecropia(4846, q), P.cecropia(4847, q)], 3.2], palm: [[P.palm(4848, q), P.palm(4849, q), P.palm(4850, q)], 3] };
  const cells = new Map(), key = (x, z) => Math.floor(x / 12) + ',' + Math.floor(z / 12), all = [];
  const free = (x, z, r, top, k) => { for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) for (const c of cells.get((Math.floor(x / 12) + i) + ',' + (Math.floor(z / 12) + j)) || []) { const d = Math.hypot(c.x - x, c.z - z), lift = Math.abs(c.top - top) > .7 * Math.min(r, c.r) ? .74 : 1; if (d < (r + c.r) * k * lift) return false; } return true; };
  const put = (kind, x, z, r, trunk, o = {}) => { const [gy, flat] = ground(x, z), w = Math.abs(x - riverX(z)) - halfW(z), side = x < 0 ? -1 : 1; if (flat < (o.cling || .30) || w < (o.bank ?? .18) * r || w < .4) return false; const [G, R0] = KIND[kind], s = r / R0, y = gy + trunk, top = y + r * .5; if (!free(x, z, r, top, o.k || .80)) return false; if (camDist(V(x, y + r * .35, z)) < r + (o.clear || 13)) return false;
    const lean = V(-side * (1 - flat) * .34 + R.range(-.09, .09), 1, R.range(-.09, .09)).normalize(); qt.setFromUnitVectors(Y, lean); qy.setFromAxisAngle(Y, R() * 6.28319); const g = o.g ?? R.int(0, G.length - 1); const tone = clamp(.5 + R.gauss() * .30, .02, .98), flush = kind !== 'bloom' && kind !== 'palm' && kind !== 'cec' && R() < .075 ? 1 : 0, hue = o.hue ?? clamp(.05 + 1.25 * Math.pow(R(), 1.2) + .45 * noise3(x * .03, z * .03, 4.4), -.1, 1.45);
    b.add(kind + g, G[g], V(x, y, z), qt.clone().multiply(qy), V(s * R.range(.92, 1.08), s * R.range(.88, 1.18), s * R.range(.92, 1.08)), [hue, 1 + flush + tone, R() * 6.28, R()]); const c = { x, z, r, top }; (cells.get(key(x, z)) || cells.set(key(x, z), []).get(key(x, z))).push(c); all.push(c); return true; };
  const spot = (z0, z1, p = 1) => { const z = z0 + (z1 - z0) * Math.pow(R(), p), side = R() < .5 ? -1 : 1, deep = notch(side, z) > .3 ? 150 : 34; return [side, z, side * (Math.abs(riverX(z) * side + halfW(z)) + (foot(side, z) + deep - halfW(z)) * R())]; };
  const H = z => 7 + 11 * smooth(34, 130, z) - 2.5 * smooth(300, 60, z) * R(); // the spray keeps the trees near the falls low
  for (const [x, z, r, h, c] of BLOOM) put('bloom', x, z, r, h, { g: c === 1 ? 0 : c === 0 ? 0 : 1, hue: [.3, .75, .95][c], cling: .12, clear: 11, bank: .2 });
  for (const [side, z, h, r, c] of LEDGE) { const p = cliff(side, z, h), g = c === 2 ? 1 : 0, R0 = KIND.bloom[1]; qt.setFromUnitVectors(Y, V(-side * .42, 1, .22).normalize()); qy.setFromAxisAngle(Y, R() * 6.28319); b.add('bloom' + g, KIND.bloom[0][g], V(p[0] - side * r * .30, p[1] + r * .9, z + r * .25), qt.clone().multiply(qy), V(r / R0, r / R0 * .95, r / R0), [[.3, .75, .95][c], 1.55, R() * 6.28, R()]); }
  for (let i = 0, n = 0; i < 400 && n < 15; i++) { const [, z, x] = spot(118, 440); if (put('giant', x, z, R.range(8.6, 12.2), 21 + 8 * R(), { k: .74, bank: .6 })) n++; }
  for (let i = 0; i < 5200; i++) { const [, z, x] = spot(30, 440, 1.15), u = R(), zk = smooth(24, 110, z), r = (u < .55 ? R.range(i < 1600 ? 5.6 : 4.2, 7.8) : R.range(3.8, 6)) * (.72 + .28 * zk); put(u < .46 ? 'round' : u < .68 ? 'tall' : u < .86 ? 'layer' : 'open', x, z, r, H(z) + (u > .46 && u < .68 ? 3.5 : 0)); }
  for (let i = 0; i < 420; i++) { const z = 34 + 380 * R(), side = R() < .5 ? -1 : 1, x = riverX(z) + side * (halfW(z) + 2 + 13 * R() * R()); put(R() < .62 ? 'cec' : 'palm', x, z, R.range(2.4, 3.5), R.range(5, 11) * (z < 60 ? .7 : 1), { k: .70, bank: -.1, clear: 12, cling: .4 }); }
  for (let i = 0; i < 4600; i++) { const [, z, x] = spot(22, 440, 1.2), u = R(); put(u < .80 ? 'small' : u < .9 ? 'cec' : 'palm', x, z, R.range(1.9, 3.7) * (u < .8 ? 1 : .8), (3.5 + 6.5 * R()) * (.5 + .5 * smooth(24, 80, z)) + (u > .8 ? 3 : 0), { k: .72, bank: -.1, clear: 9, cling: .22 }); }
  b.flush(); return b.tris;
}
/** Speed of the water: where the bed drops, the river breaks white. [z of the drop, strength, length of the white water below it] */
export const DROPS = [[47, .85, 15], [88, 1, 24], [143, .80, 18], [186, 1, 30], [262, .9, 26], [330, 1, 34], [404, .8, 26]];
/** What the boulders do to the stream, drawn from above into a map (x from the middle of the river -24..24 m, z 0..440 m): R = white water piled up in front and torn off at the sides, G = the slick of dark still water behind. */
export function wakeMap(rocks) {
  const w = 192, h = 1408, a = new Float32Array(w * h * 2), sx = 48 / w, sz = 440 / h; for (const [x, z, r] of rocks) { const cx = x - riverX(z), L = r * 15; for (let j = Math.max(0, Math.floor((z - 3 * r) / sz)); j < Math.min(h, (z + L) / sz); j++) { const d = (j + .5) * sz - z, hw = r * 1.05 + Math.max(0, d) * .20 + 1.5; for (let i = Math.max(0, Math.floor((cx - hw * 1.8 + 24) / sx)); i < Math.min(w, (cx + hw * 1.8 + 24) / sx); i++) { const e = (i + .5) * sx - 24 - cx, q = Math.hypot(e, d), k = (j * w + i) * 2; let f = Math.exp(-(((q - r * 1.12) / (.30 * r)) ** 2)) * smooth(.5 * r, -.7 * r, d); if (d > -.2 * r) { const arm = r * .98 + d * .17, wd = .22 * r + .055 * d; f = Math.max(f, Math.exp(-(((Math.abs(e) - arm) / wd) ** 2)) * Math.exp(-Math.max(d, 0) / (6.5 * r)) * .95); f = Math.max(f, smooth(r * 1.0, r * .4, Math.abs(e)) * smooth(.6 * r, 1.4 * r, d) * Math.exp(-d / (3.2 * r)) * .55); } a[k] = Math.max(a[k], f * Math.min(1, .5 + r * .35)); a[k + 1] = Math.max(a[k + 1], smooth(arm2(r, d), arm2(r, d) * .4, Math.abs(e)) * smooth(1.4 * r, 4 * r, d) * Math.exp(-d / (8 * r))); } } }
  const t = new THREE.DataTexture(Uint8Array.from(a, x => Math.round(clamp(x) * 255)), w, h, THREE.RGFormat); t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}
const arm2 = (r, d) => r * .95 + Math.max(d, 0) * .12;
export const RIVER = /* glsl */`
uniform sampler2D uWake;
float rx(float z){ return 7.*sin(z*.0215+.4)*smoothstep(20.,90.,z)+21.*sin((z-520.)*.0145)*smoothstep(520.,640.,z); }
float halfW(float z){ float a=(z-16.)/26.; return 15.+5.*sin(z*.031)+22.*exp(-a*a); }
vec2 ch(vec2 p){ return vec2(p.x-rx(p.y),p.y); }   // x from the middle of the stream
vec2 wake(vec2 c){ return c.y<440.&&abs(c.x)<24.?texture(uWake,vec2(c.x/48.+.5,c.y/440.)).rg:vec2(0.); }
float drop1(float z,float z0,float k,float l){ return k*smoothstep(z0-4.,z0+3.,z)*exp(-max(z-z0,0.)/l); }
// white water: below every step of the bed, pushed about by noise so that no edge runs straight across; far down the valley it comes and goes
float rapid(vec2 c){ float n=tn(vec3(c*vec2(.085,.035),3.)).r-.5,m=tn(vec3(c*vec2(.21,.06)+7.,5.)).g-.5; float z=c.y+34.*n+12.*m-.030*c.x*c.x; return max(max(max(${DROPS.slice(0, 2).map(d => `drop1(z,${d[0].toFixed(1)},${d[1].toFixed(2)},${d[2].toFixed(1)})`).join(',')}),max(${DROPS.slice(2, 4).map(d => `drop1(z,${d[0].toFixed(1)},${d[1].toFixed(2)},${d[2].toFixed(1)})`).join(',')})),max(max(${DROPS.slice(4, 6).map(d => `drop1(z,${d[0].toFixed(1)},${d[1].toFixed(2)},${d[2].toFixed(1)})`).join(',')}),max(drop1(z,${DROPS[6][0].toFixed(1)},.8,26.),smoothstep(440.,480.,z)*.85*smoothstep(.2,.9,sin(z*.052))))); }
float rH(vec2 p){ float t=uTime; vec2 c=ch(p); float boil=exp(-max(p.y,0.)/13.),ra=rapid(c); vec2 q=vec2(c.x,c.y-t*5.5); float st=sin(c.y*1.5+3.*tn(vec3(c*vec2(.16,.07),t*.35)).r*3.+c.x*.12)*.5+.5; /* waves that stand below the steps */ float a=tn(vec3(q*vec2(.20,.10),t*.3)).r*.55+tn(vec3(q*vec2(.55,.32),t*.6)).b*.45; float b=tn(vec3(p*.16,t*1.2)).r+.5*tn(vec3(p*.43,t*1.9)).r; float tb=tn(vec3(c*vec2(.5,.42)-vec2(0.,t*1.6),t*.9)).g; return (a-.5)*(.22+.5*ra)*(1.-boil)+((st-.5)*.55+(tb-.5)*1.5)*ra*(1.-boil)+(b-.45)*2.3*boil+wake(c).r*.30; }`;
export const RIVER_SURF = /* glsl */`
void surf(inout Surf s,vec2 uv){ vec2 p=s.pos.xz,c=ch(p); float t=uTime,h=rH(p),ra=rapid(c),boil=exp(-max(p.y,0.)/22.); vec2 wk=wake(c); float dep=uv.x+h*.5;
  vec2 q=vec2(c.x,c.y-t*5.5); vec2 wv=vec2(tn(vec3(q*vec2(.12,.05),t*.2)).r-.5,0.)*5.; q+=wv;
  // foam: long streaks where the water runs smooth, curdled where it breaks
  float s1=tn(vec3(q*vec2(.42,.050),t*.12)).r,s2=tn(vec3(q*vec2(1.25,.15)+3.,t*.2)).b,s3=tn(vec3(q*vec2(3.4,.50),t*.4)).r;
  float c1=tn(vec3(c*vec2(.34,.22)-vec2(0.,t*.9),t*.8)).g,c2=tn(vec3(q*vec2(1.15,.62),t*1.1)).r,c3=tn(vec3(q*vec2(3.3,1.7),t*1.9)).b,f4=tn(vec3(q*6.5,t*3.)).a,f5=tn(vec3(q*17.,t*4.)).g;
  float streak=s1*.40+s2*.34+s3*.26,curd=c1*.24+c2*.30+c3*.27+f4*.19; float w=sat(max(ra,boil*1.15)+wk.r*1.1); float body=mix(streak,curd,sat(w*1.5)); float th=mix(.645,.365,w)+wk.g*.16; float fo=smoothstep(th-.02,th+.15,body+(f5-.5)*.09); fo=fo*fo*(1.6-.6*fo);
  float edge=smoothstep(.7,.1,abs(dep-.30))*smoothstep(.42,.62,f4*.45+c2*.55)*(.15+.85*sat(ra+boil)); fo=max(fo*smoothstep(-.1,.8,dep+w*.5),edge*.8); fo=sat(fo*(.80+.45*f4));
  // the water itself: the colour of strong tea, black where it is deep, amber over the gravel, green-white where air is beaten into it
  float deepk=1.-exp(-max(dep,0.)*2.6); vec3 tea=mix(vec3(.095,.058,.022)*(.35+1.1*tn(vec3(p*.9,1.)).r),vec3(.0105,.0125,.0062),deepk); vec3 air=vec3(.115,.215,.165); s.albedo=mix(tea,air,sat(w*1.1-.12)*.62*(.5+c1)); s.albedo=mix(s.albedo,vec3(.87,.90,.885)*(.78+.26*f5),fo);
  s.N=bumpN(vec3(0.,1.,0.),s.pos,h*.9+(s2*.10+s3*.035)*(1.-w*.5)+(c2*.34+c3*.14)*w+(f4*.045+f5*.015)*(.25+fo),1.); s.rough=mix(.075,.80,fo); s.spec=.02*(1.-.8*fo); s.sss=vec3(.30,.34,.33)*fo; s.ao=mix(1.,.70+.55*(c1*.5+c3*.5-.2),fo); }`;
