import * as THREE from 'three';
import { Builder, surfaceMaterial, mat, cbox, prof, side, turn, rod, cable, ribbon, screw, sculpt, smin } from './kit.js';
// The rifle, modelled in millimetres: bore axis is y = 0, muzzle towards -Z, X right.
export const SIGHT_Y = .0725, MUZZLE = [0, 0, -.517], PORT = [.022, .004, -.05];
const M = {
  ano: mat(0x33373b, .82, .4, { wear: 1, grain: .12 }), ano2: mat(0x3d4246, .8, .44, { wear: .95, grain: .16 }), poly: mat(0x17191a, 0, .6, { wear: .3, grain: .75 }), poly2: mat(0x24282a, 0, .56, { wear: .35, grain: .6 }),
  steel: mat(0x8d9092, 1, .24, { wear: .5, grain: .03 }), park: mat(0x232527, .9, .5, { wear: .9, grain: .2 }), dark: mat(0x050506, .2, .8, { wear: 0 }), brass: mat(0xc2923f, 1, .22, { wear: .2, grain: .02 }), copper: mat(0xa4582f, 1, .25, { wear: 0, grain: .02 }),
  rubber: mat(0x0d0e0f, 0, .75, { wear: .1, grain: .4 }), tape: mat(0xc8460c, 0, .62, { wear: .4, grain: .5, cloth: .4 }), white: mat(0xb9bab4, 0, .6), red: mat(0xb01a0e, 0, .5), lens: mat(0xeaf4ff, 0, .1, { glow: 1, wear: 0 }),
  glove: mat(0x1d2124, 0, .58, { grain: .6, cloth: .9 }), palm: mat(0x1d1f20, 0, .62, { grain: 1.1 }), pad: mat(0x3a4046, .05, .44, { grain: .3 }), thread: mat(0x9aa0a2, 0, .7, { grain: .1 }), web: mat(0x1c1e1c, 0, .8, { grain: .6, cloth: 1 }),
  jacket: mat(0xe06414, 0, .66, { grain: .45, cloth: 1 }), jackDark: mat(0x23262a, 0, .6, { grain: .4, cloth: .8 }), refl: mat(0x9ea5a8, .12, .46, { grain: .3, cloth: .7 }), lime: mat(0xb9d21a, 0, .5, { grain: .3, cloth: .4 })
};
const slot = (cx, cy, l, h, n = 5) => { const p = [], r = h / 2; for (let i = 0; i <= n; i++) { const a = -Math.PI / 2 + Math.PI * i / n; p.push([cx + l / 2 - r + Math.cos(a) * r, cy + Math.sin(a) * r]); } for (let i = 0; i <= n; i++) { const a = Math.PI / 2 + Math.PI * i / n; p.push([cx - l / 2 + r + Math.cos(a) * r, cy + Math.sin(a) * r]); } return p; };
const rail = (b, z0, z1, y, m, flip = 0, x = 0, rot = 0) => {
  const X = [[-7.8, 10], [-10.6, 7.2], [-10.6, 5.6], [-7.6, 2.6], [-7.6, 0], [7.6, 0], [7.6, 2.6], [10.6, 5.6], [10.6, 7.2], [7.8, 10]], t = prof(X, 5.3, .5), base = cbox(15.2, 6.4, Math.abs(z1 - z0), .5), R = [0, 0, rot + (flip ? Math.PI : 0)], sgn = flip ? -1 : 1;
  const c = Math.cos(R[2]), s = Math.sin(R[2]); b.add(base, m, [x - s * 3.2, y + c * 3.2, (z0 + z1) / 2], R); const n = Math.floor(Math.abs(z1 - z0) / 10); for (let i = 0; i < n; i++) b.add(t, m, [x, y, Math.max(z0, z1) - 5 - i * 10], R);
};

function buildBody(b) {
  // upper receiver: left slab + right slab with a real ejection port
  const up = [[72, -14], [73, 10], [60, 24], [-146, 24], [-151, 19], [-151, -11], [-120, -16], [40, -16]];
  b.add(side(up, 27, 1.6), M.ano, [-3.5, 0, 0]); b.add(side(up, 7, 1.4, [[[-22, -6], [-22, 12], [-80, 12], [-80, -6]]], 0), M.ano, [13.5, 0, 0]);
  b.add(cbox(1, 17, 58, .2), M.dark, [10.2, 3, -51]); b.add(side([[-19, -9], [-19, 15], [-83, 15], [-83, -9]], 2.4, .8, [[[-22, -6], [-22, 12], [-80, 12], [-80, -6]]]), M.ano, [17.6, 0, 0]);
  b.add(side([[2, -8], [2, 8], [-8, 15], [-17, 15], [-17, -8]], 9, 2.4), M.ano, [20, 0, 0]); // case deflector
  b.add(cbox(1.6, 18, 56, .5), M.park, [21.5, -17, -51], [0, 0, .5]); b.add(rod(1.7, 62, 8), M.steel, [17.8, -9.4, -51]);
  // raised machined pads and a lightening channel along the left wall
  b.add(side([[56, -9], [52, 14], [16, 14], [10, 6], [-64, 6], [-70, -9]], 2.4, 1), M.ano, [-17.6, 0, 0]); b.add(side([[-84, 16], [-140, 16], [-144, 10], [-138, -8], [-92, -8], [-84, 2]], 2.4, 1, [slot(-114, 4, 40, 9)]), M.ano, [-17.6, 0, 0]);
  b.add(cbox(1.4, 5, 76, .4), M.dark, [-17.2, 11.2, -36]); // charging-handle slot
  // lower receiver, magwell flare
  b.add(side([[70, -15], [71, -34], [44, -41], [30, -44], [-18, -44], [-24, -70], [-29, -83], [-87, -77], [-91, -66], [-89, -15]], 30, 1.6), M.ano2); b.add(side([[-23, -66], [-27, -87, 3], [-90, -81, 3], [-94, -63]], 36, 2.2), M.ano2);
  b.add(side([[-36, -26], [-36, -60], [-80, -60], [-82, -26]], 32.4, 1, [[[-41, -31], [-41, -55], [-75, -55], [-77, -31]]]), M.ano2); for (let i = 0; i < 4; i++) b.add(cbox(32, 1.6, 30, .5), M.ano2, [0, -36 - i * 5, -59]);
  b.add(cbox(34.6, .7, 158, .2), M.dark, [0, -15.4, -9]); // parting line
  b.add(side([[-19, -42], [-22, -70, 5], [-12, -79, 6], [28, -79, 6], [38, -68, 5], [42, -42]], 13, 1.6, [[[-15, -44], [-17, -67], [-9, -74], [25, -74], [33, -66], [37, -44]]], 3), M.ano2);
  // pins, screws, controls
  for (const [z, y, r] of [[58, -26, 4], [-80, -23, 4], [16, -29, 2.6], [36, -30, 2.6]]) { for (const s of [1, -1]) { b.add(turn([[0, .4], [r * .55, .4], [r * .7, 1.2], [r, .8], [r, -1]], 14, 1), M.steel, [s * 15.6, y, z], [0, s * Math.PI / 2, 0]); } }
  const sel = turn([[0, 3.4], [5, 3.4], [6, 2.4], [6, -1]], 18, 1.6); for (const s of [1, -1]) { b.add(sel, M.park, [s * 15.6, -27, 46], [0, s * Math.PI / 2, 0]); b.add(prof([[-4.5, -3.4], [15, -2.2], [18, 0], [15, 2.4], [-4.5, 3.6]], 4, 1), M.park, [s * 19, -27, 46], [0, s * Math.PI / 2, s * .55]); }
  b.add(cbox(.5, 1.4, 5, .1), M.red, [-15.3, -18.6, 38]); b.add(cbox(.5, 1.4, 5, .1), M.white, [-15.3, -20.5, 54.5], [-.6, 0, 0]);
  b.add(side([[-12, -20], [-12, -36], [-22, -46], [-28, -40], [-24, -20]], 4, 1.2), M.park, [-17, 0, 0]); for (let i = 0; i < 4; i++) b.add(cbox(1, .8, 9, .2), M.steel, [-19.2, -26 - i * 3, -19]); // bolt catch
  b.add(turn([[0, 3], [4.6, 3], [5.6, 2], [5.6, -2]], 16, 1.6), M.park, [16.5, -38, -12], [0, Math.PI / 2, 0]);
  b.add(side([[60, 6], [60, -9], [71, -9], [71, 6]], 41, 1.4), M.ano); // end plate
  // sling loop + swivel
  b.add(new THREE.TorusGeometry(9, 1.9, 10, 28).rotateY(Math.PI / 2), M.steel, [-25, -18, 64], [.3, .35, 0]); b.add(rod(4.6, 9, 14, 1), M.park, [-20.5, -8, 64], [0, Math.PI / 2, 0]);
  b.add(ribbon([[-25, -9, 63], [-26.5, -16, 65], [-30, -34, 70], [-42, -70, 88], [-52, -112, 122], [-50, -150, 170], [-30, -178, 230]], 19, 2, [[.25, .1, 1], [.7, .5, .6]]), M.web); b.add(ribbon([[-24, -10, 65], [-22, -18, 67], [-27, -34, 71]], 19, 1.8, [[.25, .1, 1], [.25, .1, 1]], 12), M.web); b.add(cbox(6, 8, 23, 1.4), M.poly, [-30.5, -36, 71], [-.1, .1, -.22]);
  // grip, stock
  b.add(side([[30, -40], [64, -38], [70, -52, 8], [96, -136, 8], [90, -149, 6], [58, -151, 6], [50, -141, 8], [44, -112, 14], [37, -92, 10], [33, -70]], 29, 7, [], 4), M.poly); b.add(cbox(27, 5, 38, 2), M.poly2, [0, -150, 74], [-.06, 0, 0]);
  b.add(turn([[0, 66], [16, 66], [17, 68], [17, 78], [14.6, 80], [14.6, 210], [0, 210]], 24), M.ano, [0, -2, 0]); b.add(side([[112, 9], [214, 10, 6], [226, 2, 8], [226, -108, 10], [212, -118, 10], [194, -108, 14], [160, -44, 20], [112, -26, 6]], 37, 5, [[[176, -28, 5], [210, -28, 5], [210, -88, 6], [200, -84, 6]]], 3), M.poly); b.add(cbox(35, 128, 9, 3), M.rubber, [0, -48, 230]);
  // handguard: eight vented plates around the barrel
  const A = 23, L0 = -154, L1 = -396, len = L0 - L1, vents = n => Array.from({ length: n }, (_, i) => slot(-len / 2 + 34 + i * 34.5, 0, 25, 8.6)), plate = prof([[-len / 2, -9.6], [len / 2, -9.6], [len / 2, 9.6], [-len / 2, 9.6]], 3.6, .8, vents(6)), solid = cbox(len, 19.2, 3.6, .8);
  for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, top = k === 2 || k === 6; b.add(top ? solid : plate, M.ano2, [Math.cos(a) * (A - 1.8), Math.sin(a) * (A - 1.8), (L0 + L1) / 2], new THREE.Euler().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(-Math.sin(a), Math.cos(a), 0), new THREE.Vector3(-Math.cos(a), -Math.sin(a), 0))).toArray().slice(0, 3)); }
  const oct = r => Array.from({ length: 8 }, (_, i) => { const a = Math.PI / 8 + i * Math.PI / 4; return [Math.cos(a) * r, Math.sin(a) * r]; }), circ = (r, n = 20) => Array.from({ length: n }, (_, i) => [Math.cos(i / n * 6.2832) * r, Math.sin(i / n * 6.2832) * r]);
  b.add(prof(oct(26.6), 12, 1.6, [circ(17)]), M.ano, [0, 0, -395]); b.add(prof(oct(27), 20, 2, [circ(16)]), M.ano, [0, 0, -160]); for (const s of [1, -1]) for (const z of [-154, -166]) b.add(screw(3), M.steel, [s * 25, 0, z], [0, s > 0 ? 0 : Math.PI, 0]);
  rail(b, 58, -392, 23.4, M.ano); rail(b, -200, -262, -22.5, M.ano, 1); for (const s of [1, -1]) rail(b, -352, -392, 0, M.ano, 0, s * 22.4, -s * Math.PI / 2);
  // barrel, gas tube, gas block, muzzle brake
  b.add(turn([[0, -140], [13, -140], [13, -210], [10.4, -214], [10.4, -300], [9.2, -303], [9.2, -452], [8, -454]].map(([r, z]) => [r, z]).reverse(), 24), M.park); b.add(rod(3.2, 170, 10), M.steel, [0, 14, -240]); b.add(cbox(20, 27, 24, 2.5), M.park, [0, 6, -330]); for (let i = 0; i < 8; i++) b.add(turn([[9, -1.5], [12.6, -1.2], [12.6, 1.2], [9, 1.5]], 20, 1), M.park, [0, 0, -222 - i * 7]);
  b.add(turn([[7, -474], [11, -474], [12.4, -472.6], [12.4, -456], [11, -450], [8.6, -448]], 24, 2.2), M.park); b.add(turn([[4.2, -500], [4.2, -517], [10.6, -517], [12.4, -515], [12.4, -508], [11, -506], [7, -506]].reverse(), 24, 2.4), M.park); b.add(turn([[4.6, -489], [12.4, -489], [12.4, -494], [4.6, -494]].reverse(), 24), M.park); b.add(turn([[4.2, -474], [4.2, -517]], 14), M.dark);
  for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + .26; b.add(cbox(5.4, 3.4, 36, .7), M.park, [Math.cos(a) * 10.4, Math.sin(a) * 10.4, -491], [0, 0, a + Math.PI / 2]); } b.add(turn([[4, -517.2], [4, -512], [0, -511]], 14), M.dark);
  // folded back-up sights
  b.add(side([[-388, 33], [-386, 42, 3], [-368, 44, 3], [-358, 38], [-356, 33]], 20, 1.4), M.ano); b.add(rod(2.2, 25, 10), M.steel, [0, 38.5, -383], [0, Math.PI / 2, 0]); b.add(side([[28, 33], [30, 41, 3], [48, 43, 3], [56, 33]], 22, 1.4), M.ano); b.add(rod(4.6, 6, 14), M.park, [-13, 38, 48], [0, Math.PI / 2, 0]);
  // holographic sight
  b.add(side([[-6, 33], [-5, 45, 3], [-24, 51, 4], [-96, 51, 3], [-101, 44, 3], [-101, 33]], 37, 2.2, [], 2), M.ano); b.add(cbox(44, 11, 58, 1.6), M.ano, [0, 37.5, -56]);
  const hoodO = [[-28, 48, 2], [-29.5, 86, 9], [-21, 97, 7], [21, 97, 7], [29.5, 86, 9], [28, 48, 2]], hoodI = [[-22.5, 55, 3], [-23.5, 84, 6], [-18, 91, 5], [18, 91, 5], [23.5, 84, 6], [22.5, 55, 3]]; b.add(prof(hoodO, 34, 1.8, [hoodI], 3), M.ano, [0, 0, -74]); b.add(prof(hoodO.map(([x, y, r]) => [x * 1.045, 72 + (y - 72) * 1.045, r]), 7, 1.4, [hoodI], 3), M.ano2, [0, 0, -59]);
  for (const s of [1, -1]) { b.add(screw(2.6), M.steel, [s * 30, 60, -76], [0, s > 0 ? 0 : Math.PI, 0]); b.add(screw(2.6), M.steel, [s * 30.4, 82, -84], [0, s > 0 ? 0 : Math.PI, 0]); }
  for (const x of [-9, 9]) { b.add(turn([[0, 2.2], [4.4, 2], [5.4, .8], [5.4, -2]], 18, 1.6), M.rubber, [x, 41.8, -5.6]); b.add(cbox(x < 0 ? 4 : 4, .7, .5, .1), M.white, [x, 41.8, -3.2]); } b.add(cbox(.7, 4, .5, .1), M.white, [9, 41.8, -3.2]);
  b.add(turn([[0, 13], [7.4, 13], [8.8, 11.6], [8.8, -4]], 20, 2), M.ano2, [-20, 42, -34], [0, -Math.PI / 2, 0]); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.2832; b.add(cbox(8, 1.3, 1.3, .3), M.ano2, [-28, 42 + Math.cos(a) * 8.8, -34 + Math.sin(a) * 8.8]); } b.add(cbox(1, 1.4, 12, .2), M.dark, [-33.2, 42, -34]);
  b.add(rod(4.4, 11, 14, 1), M.steel, [24, 35, -72], [0, Math.PI / 2, 0]); b.add(side([[-66, 37], [-68, 31, 2], [-104, 29, 3], [-108, 33, 3], [-102, 38]], 4.4, 1.2), M.park, [27, 0, 0]);
  // weapon light with its cable
  b.add(turn([[0, -346], [9.6, -346], [11, -348], [11, -384], [13.6, -390], [14.4, -392], [14.4, -414], [13.2, -416], [12, -416], [12, -409], [0, -409]].reverse(), 26, 2.4), M.ano, [-37, 15, 0]); for (let i = 0; i < 5; i++) b.add(turn([[11, -1], [12, -.6], [12, .6], [11, 1]], 22, 1.2), M.ano, [-37, 15, -354 - i * 5]); b.add(cbox(13, 15, 26, 2), M.ano, [-28.5, 7, -368]); b.add(screw(3), M.steel, [-35.4, 5, -368], [0, Math.PI, 0]);
  b.add(cable([[-37, 15, -345], [-37, 18, -334], [-27, 29, -322], [-16, 37, -304], [-11, 39.5, -270]], 1.9, 40), M.rubber); b.add(cbox(19, 6, 62, 2.4), M.rubber, [0, 37, -244]); for (let i = 0; i < 9; i++) b.add(cbox(15, 1, 2.4, .4), M.rubber, [0, 40.4, -224 - i * 5]);
  // single-shot flare tube clamped under the barrel
  b.add(turn([[8.4, -440], [13.4, -440], [14.6, -438.6], [14.6, -428], [13, -426], [13, -350], [11, -347], [0, -347]].reverse(), 26, 2.4), M.ano2, [0, -39, 0]); b.add(turn([[8.4, -440], [8.4, -400], [0, -400]], 20), M.dark, [0, -39, 0]); b.add(turn([[13.2, -424], [13.5, -424], [13.5, -412], [13.2, -412]].reverse(), 26, 1), M.tape, [0, -39, 0]); for (const z of [-404, -366]) b.add(cbox(20, 18, 9, 1.6), M.ano, [0, -26, z]); b.add(cable([[0, -30, -346], [3, -32, -338], [2, -30, -330]], 2, 8), M.steel);
  // field repair: orange tape round the handguard
  b.add(prof(oct(27.4), 17, .3, [oct(25.2)]), M.tape, [0, 0, -184]); b.add(cbox(9, .6, 15, .2), M.tape, [-22, 13.5, -185], [0, .08, .8]);
}
function buildMag(b) {
  const fr = y => -88 - ((-y - 60) / 160) ** 1.7 * 34, bk = y => -31 - ((-y - 60) / 160) ** 1.7 * 30, F = [], K = []; for (let i = 0; i <= 8; i++) { const y = -44 - i * 20.5; F.push([fr(Math.min(-60, y)), y]); K.push([bk(Math.min(-60, y)), y]); }
  b.add(side([...K, ...F.reverse()], 24, 3), M.poly2); for (let i = 0; i < 6; i++) { const y = -102 - i * 17, z = (fr(y) + bk(y)) / 2, a = .06 + i * .055; b.add(cbox(25.6, 4.4, 47, 1.2), M.poly2, [0, y, z], [a, 0, 0]); }
  for (const s of [1, -1]) { b.add(cbox(1.2, 92, 6.4, .5), M.dark, [s * 11.8, -150, -80], [.2, 0, 0]); for (let i = 0; i < 9; i++) { const y = -112 - i * 9.6, z = (fr(y) + bk(y)) / 2 - 9; b.add(rod(3.9, 5.4, 12, .3), M.brass, [s * 9.2, y, z], [.06 + i * .03, 0, 0]); } }
  b.add(cbox(29, 13, 66, 4), M.poly, [0, -213, -91], [.36, 0, 0]); b.add(cbox(20, 3, 44, 1), M.steel, [0, -43, -60]); b.add(rod(4.6, 30, 12), M.brass, [0, -39, -54]); b.add(turn([[4.6, 0], [4.3, -8], [2.6, -14], [.6, -18]].reverse(), 12, 0), M.copper, [0, -39, -69]);
}
// ---------- hands ----------
const segD = (px, py, pz, a, b, ra, rb) => { const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], x = px - a[0], y = py - a[1], z = pz - a[2], t = Math.max(0, Math.min(1, (x * bx + y * by + z * bz) / (bx * bx + by * by + bz * bz))); return Math.hypot(x - bx * t, y - by * t, z - bz * t) - (ra + (rb - ra) * t); };
function hand(spec) {
  // spec: fingers [[joints...], radius], palm [[a,b,ra,rb]...], cuts, back direction for knuckle pads
  const f = (x, y, z) => { let palm = 1e9; for (const s of spec.palm) palm = smin(palm, segD(x, y, z, s[0], s[1], s[2], s[3]), 14); let all = palm; let fd = 1e9;
    for (const [j, r] of spec.fingers) { let d = 1e9; for (let i = 0; i < j.length - 1; i++) { const r0 = r * (1.06 - i * .062), r1 = r * (1.06 - (i + 1) * .062), s = segD(x, y, z, j[i], j[i + 1], r0, r1); d = d > 1e8 ? s : smin(d, s, 3.2); } for (let i = 1; i < j.length - 1; i++) { const e = Math.hypot(x - j[i][0], y - j[i][1], z - j[i][2]); d -= .9 * Math.exp(-(((e - r * 1.02) / 2.4) ** 2)) * .6; } fd = smin(fd, d, 2.2); }
    all = smin(all, fd, 8); const w = Math.sin(x * .31 + y * .17) * Math.sin(y * .27 - z * .23) * Math.sin(z * .29 + x * .11); return all + w * .55; };
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], grow = (p, r) => { for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], p[i] - r - 5); hi[i] = Math.max(hi[i], p[i] + r + 5); } }; for (const s of spec.palm) { grow(s[0], s[2]); grow(s[1], s[3]); } for (const [j, r] of spec.fingers) for (const p of j) grow(p, r);
  const tips = spec.fingers.map(([j, r]) => [j[j.length - 1], r]);
  const paint = (x, y, z) => { for (const [t, r] of tips) if (Math.hypot(x - t[0], y - t[1], z - t[2]) < r * 1.45) return M.palm; for (const p of spec.pads || []) if (Math.hypot((x - p[0]) / p[3], (y - p[1]) / p[4], (z - p[2]) / p[5]) < 1) return M.pad; for (const p of spec.pads || []) if (Math.hypot((x - p[0]) / (p[3] + 2), (y - p[1]) / (p[4] + 2), (z - p[2]) / (p[5] + 2)) < 1) return M.rubber; return M.glove; };
  const g = sculpt(f, lo, hi, 1.6, paint), b = new Builder(1); const n = g.attributes.position.count;
  // stitched seams, projected onto the glove
  const st = (a, c, out, step = 3) => { const L = Math.hypot(c[0] - a[0], c[1] - a[1], c[2] - a[2]), N = Math.floor(L / step), dir = new THREE.Vector3(c[0] - a[0], c[1] - a[1], c[2] - a[2]).normalize(), o = new THREE.Vector3(...out).addScaledVector(dir, -dir.dot(new THREE.Vector3(...out))).normalize(), mm = new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(o, dir), o, dir), e = new THREE.Euler().setFromRotationMatrix(mm); for (let i = 0; i < N; i++) { const p = new THREE.Vector3(...a).addScaledVector(dir, (i + .5) * step).addScaledVector(o, 34); let ok = false; for (let k = 0; k < 40; k++) { const d = f(p.x, p.y, p.z); if (d < .15) { ok = true; break; } p.addScaledVector(o, -d * .8); } if (ok) b.add(cbox(.75, .8, 1.9, .25), M.thread, [p.x, p.y, p.z], [e.x, e.y, e.z]); } };
  for (const [j, r, o] of spec.fingers) if (o) for (let i = 0; i < j.length - 1; i++) st(j[i], j[i + 1], o); for (const s of spec.seams || []) st(...s);
  return { g, b };
}
function sleeve(b, W, E, r0, r1, seed, bandAt = .3) {
  // jacket sleeve from wrist W to elbow E: gathered cuff, compression folds, reflective band
  const a = new THREE.Vector3(...W), e = new THREE.Vector3(...E), ax = e.clone().sub(a), L = ax.length(); ax.normalize(); const u = new THREE.Vector3(0, 1, 0).addScaledVector(ax, -ax.y).normalize(), v = new THREE.Vector3().crossVectors(ax, u), nu = 84, nv = 110, P = [], idx = [], C = [], S = [], X = [], c = new THREE.Vector3();
  const R = (t, th) => { const base = r0 + (r1 - r0) * Math.min(1, t * 1.6) ** .8, cuff = Math.exp(-t * 26), k = seed, w = th + k; let f = Math.sin(t * 46 + Math.sin(w * 2) * 2.2 + Math.sin(w * 3 + 1) * .8) * 2.7 + Math.sin(t * 27 - Math.sin(w + 2) * 2.6 + 2) * 3.4 + Math.sin(t * 90 + Math.sin(w * 3) * 3) * .9 + Math.sin(t * 58 + w * 3 + Math.sin(w * 2 - t * 20) * 1.8) * 1.3 - 2.6 * Math.pow(Math.abs(Math.sin(t * 41 + Math.sin(w * 2 + 3) * 2)), 14) + Math.sin(w * 2 + t * 9) * 2.2; f += -5.2 * Math.pow(Math.abs(Math.sin(t * 19 + Math.sin(w * 2 + 1) * 1.5)), 9) - 3.4 * Math.pow(Math.abs(Math.sin(t * 33 - Math.sin(w * 1 + 2) * 2.4 + w)), 11); const env = Math.min(1, t * 9) * (.6 + .4 * Math.sin(w * 1.5 + t * 7)); return base + f * env * 1.1 + cuff * 1.5 + Math.sin(th * 26) * cuff * .8; };
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const t = j / nv, th = i / nu * Math.PI * 2, r = j === 0 ? r0 * .52 : j === 1 ? r0 * .86 : R(t, th); c.copy(a).addScaledVector(ax, t * L + (j === 0 ? 16 : j === 1 ? 1.5 : 0)).addScaledVector(u, Math.cos(th) * r).addScaledVector(v, Math.sin(th) * r); P.push(c.x, c.y, c.z); const d = (t - bandAt) * L; const m = t * L < 13 ? M.jackDark : Math.abs(d) < 12 ? M.refl : Math.abs(d) < 20 ? M.lime : M.jacket; C.push(m.c.r, m.c.g, m.c.b); S.push(m.m, m.r, 0, 0); X.push(m.grain, 0, m.cloth); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const q = j * (nu + 1) + i; idx.push(q, q + 1, q + nu + 1, q + 1, q + nu + 2, q + nu + 1); }
  const g = new THREE.BufferGeometry(), at = (n, d, s) => g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(d), s)); at('position', P, 3); at('color', C, 3); at('aSurf', S, 4); at('aExt', X, 3); g.setIndex(idx); g.computeVertexNormals(); return g;
}
function merge(...gs) { const out = {}, names = { position: 3, normal: 3, color: 3, aSurf: 4, aExt: 3 }; const g2 = gs.map(g => g.index ? g.toNonIndexed() : g); const g = new THREE.BufferGeometry(); for (const n in names) { const len = g2.reduce((s, q) => s + q.attributes[n].array.length, 0), a = new Float32Array(len); let o = 0; for (const q of g2) { a.set(q.attributes[n].array, o); o += q.attributes[n].array.length; } g.setAttribute(n, new THREE.BufferAttribute(a, names[n])); } return g; }
function armMesh(spec, material) {
  const { g, b } = hand(spec); const [W, E] = spec.arm, sl = sleeve(b, W, E, spec.cuff || 34, 52, spec.seed, spec.band);
  // wrist strap with a buckle tab
  const A = new THREE.Vector3(...spec.wrist[0]), B = new THREE.Vector3(...spec.wrist[1]), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), B.clone().sub(A).normalize()), e = new THREE.Euler().setFromQuaternion(q), mid = A.clone().lerp(B, .5); b.add(turn([[24, -9], [28.4, -9], [29.4, -8], [29.4, 8], [28.4, 9], [24, 9]], 30, 1.8), M.pad, mid.toArray(), [e.x, e.y, e.z], [1.04, .92, 1]); b.add(cbox(24, 3, 15, 1), M.rubber, mid.clone().add(new THREE.Vector3(spec.seed > 2 ? -12 : -14, 25, 0)).toArray(), [e.x, e.y, e.z + .45]);
  const m = new THREE.Mesh(merge(g, b.geo(), sl), material); m.geometry.scale(.001, .001, .001); m.geometry.computeBoundingSphere(); return m;
}
const RIGHT = { seed: 1, fingers: [
  [[[27, -43, 50], [26, -48, 10], [17, -56, -11], [-1, -58, -10]], 10.2, [1, .3, 0]], [[[28, -62, 54], [25, -65, 20], [4, -69, 12], [-15.5, -70, 17], [-20.5, -71, 41]], 10.4, [0, 1, -.6]], [[[28, -82, 60], [25, -85, 28], [4, -88, 20], [-15.5, -89, 25], [-20.5, -90, 48]], 10, [0, 0, -1]], [[[26, -101, 67], [23, -104, 37], [4, -106, 29], [-14.5, -107, 33], [-19, -108, 53]], 9, [0, 0, -1]],
  [[[8, -52, 100], [-19, -40, 72], [-25, -37, 42], [-22, -39, 20]], 11.2, [-.5, 1, 0]]],
  palm: [[[22, -46, 56], [14, -66, 116], 13, 20], [[24, -66, 60], [14, -76, 118], 14, 21], [[23, -86, 66], [14, -84, 120], 14, 20], [[21, -103, 72], [14, -90, 120], 12, 19], [[10, -52, 98], [16, -78, 122], 15, 21], [[15, -78, 118], [24, -96, 160], 22, 23]], pads: [[31, -64, 56, 13, 34, 15]],
  seams: [[[24, -50, 62], [15, -74, 128], [.6, 1, 0]], [[2, -56, 98], [14, -80, 134], [-1, .6, 0]]], wrist: [[18, -84, 134], [23, -94, 152]], arm: [[23, -94, 150], [92, -236, 420]], cuff: 33, band: .24 };
const LEFT = { seed: 3, fingers: [
  [[[-31, -22, -318], [-14, -39, -328], [18, -37, -330], [33, -14, -328]], 10.6, [-.2, -1, 0]], [[[-31, -25, -298], [-13, -41, -306], [19, -39, -307], [34, -15, -305]], 10.8, [-.2, -1, 0]], [[[-31, -26, -278], [-13, -41, -284], [18, -39, -284], [34, -16, -282]], 10.5, [-.2, -1, 0]], [[[-31, -26, -259], [-14, -39, -262], [15, -37, -262], [31, -17, -260]], 9.6, [-.2, -1, 0]],
  [[[-60, -30, -276], [-46, 4, -300], [-37, 22, -320], [-29, 31, -338]], 11.4, [-1, .5, 0]]],
  palm: [[[-31, -24, -314], [-82, -58, -266], 13, 18], [[-32, -27, -296], [-85, -64, -254], 14, 19], [[-32, -28, -278], [-87, -67, -245], 14, 19], [[-32, -27, -260], [-87, -68, -236], 13, 18], [[-58, -32, -279], [-84, -60, -256], 15.5, 21], [[-86, -65, -249], [-128, -116, -186], 22, 25]], pads: [[-62, -30, -256, 20, 26, 9], [-42, 12, -308, 15, 11, 13], [-76, -46, -250, 11, 22, 8]],
  seams: [[[-40, -20, -262], [-92, -56, -236], [-.4, 1, .5]], [[-52, -20, -288], [-96, -58, -244], [-.5, 1, 0]], [[-36, -20, -300], [-60, -28, -272], [-.3, 1, 0]]], wrist: [[-97, -78, -232], [-106, -89, -219]], arm: [[-106, -89, -218], [-238, -290, 80]], cuff: 33, band: .24 };
const LEFTMAG = { seed: 5, fingers: [
  [[[-6, -128, -138], [16, -126, -136], [25, -128, -112], [21, -130, -92]], 10.4, [.3, 1, -1]], [[[-6, -147, -142], [16, -146, -140], [25, -148, -115], [21, -150, -94]], 10.6, [.3, 0, -1]], [[[-7, -167, -146], [15, -166, -145], [25, -168, -119], [21, -170, -98]], 10.3, [.3, 0, -1]], [[[-8, -186, -148], [13, -186, -148], [23, -187, -124], [20, -188, -104]], 9.5, [.3, 0, -1]],
  [[[-30, -146, -96], [-26, -122, -84], [-22, -106, -72], [-18, -96, -58]], 11.2, [-1, .3, 0]]],
  palm: [[[-8, -128, -136], [-34, -162, -104], 13, 19], [[-9, -147, -140], [-36, -168, -106], 14, 20], [[-10, -166, -143], [-37, -174, -106], 14, 20], [[-11, -184, -145], [-38, -180, -106], 12, 19], [[-30, -146, -98], [-40, -176, -96], 14, 21], [[-38, -172, -102], [-66, -202, -74], 21, 23]], pads: [[-24, -150, -142, 18, 32, 14]],
  seams: [[[-12, -146, -138], [-40, -176, -96], [-1, .2, -.6]]], wrist: [[-48, -184, -90], [-60, -196, -79]], arm: [[-59, -195, -80], [-210, -370, 110]], cuff: 33, band: .26 };

export function buildRifle(ctx) {
  const rig = new THREE.Group(), gun = new THREE.Group(); rig.add(gun); const S = surfaceMaterial(ctx, 1000, { drops: 1 }), SG = surfaceMaterial(ctx, 1000, { drops: .45 });
  const part = f => { const b = new Builder(.001); f(b); return b.mesh(S); };
  const body = part(buildBody), mag = part(buildMag), bolt = part(b => { b.add(rod(8.4, 74, 22, 1.2), M.steel, [4.8, 3, -49]); b.add(cbox(3, 3, 60, .6), M.park, [12.6, 7.4, -46]); for (let i = 0; i < 5; i++) b.add(cbox(1.4, 6, 1.6, .3), M.park, [12.6, .5, -64 + i * 4]); b.add(turn([[0, -92], [6.4, -92], [7, -91], [7, -86]].reverse(), 18, 1.6), M.steel, [4.8, 3, 0]); });
  const chamber = part(b => { b.add(rod(4.6, 40, 14), M.brass, [7.4, -2.6, -56]); b.add(turn([[4.6, -76], [2.8, -81], [2.4, -84]].reverse(), 12), M.copper, [7.4, -2.6, 0]); });
  const handle = part(b => { b.add(rod(3.4, 20, 12, .8), M.steel, [-24, 11.2, -68], [0, Math.PI / 2, 0]); b.add(turn([[0, -11], [5.4, -11], [6.8, -9.6], [6.8, 8], [5.4, 10], [0, 10]], 16, 2.2), M.park, [-37, 11.2, -68], [0, Math.PI / 2, 0]); for (let i = 0; i < 5; i++) b.add(turn([[6.8, -.7], [7.5, -.4], [7.5, .4], [6.8, .7]], 16, 1), M.park, [-31.5 - i * 2.8, 11.2, -68], [0, Math.PI / 2, 0]); });
  const trigger = part(b => b.add(side([[6, 6], [6, -8], [1, -18], [-3, -24, 1], [1, -25, 1], [7, -17], [12, -6], [12, 6]], 7, 1.6), M.steel, [0, -42, 0]));
  const handR = armMesh(RIGHT, SG), handL = armMesh(LEFT, SG), handM = armMesh(LEFTMAG, SG); handM.visible = false;
  // sight glass with a collimated reticle: it sits at infinity along the bore line, whatever the eye does
  const glassMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, premultipliedAlpha: true, uniforms: { uRet: { value: 1 }, uFront: { value: 1 }, uTime: ctx.uniforms.uTime, uLit: ctx.uniforms.uLightning, uFl: ctx.uniforms.uFlare },
    vertexShader: 'varying vec3 vP; varying vec3 vE; void main(){ vP = position; vE = (inverse(modelViewMatrix) * vec4(0.,0.,0.,1.)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: `varying vec3 vP; varying vec3 vE; uniform float uRet, uTime, uLit, uFl; float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
      void main(){ vec3 d = normalize(vP - vE); vec2 a = d.xy / max(1e-4, -d.z);
        vec2 q = vP.xy * 1000. / 3.1, c = floor(q), f = fract(q) - .5; float s = h(c), r = .1 + .26 * h(c + 7.); vec2 o = (vec2(h(c + 3.), h(c + 5.)) - .5) * .4; vec2 k = (f - o) / r; float l = length(k), drop = step(s, .3) * smoothstep(1., .8, l); a += k * drop * .02;
        float R = length(a), w = fwidth(R) * .75 + 1e-5, ring = 1. - smoothstep(.00085, .00085 + w * 1.5, abs(R - .0165)), dot0 = 1. - smoothstep(.0014, .0014 + w * 1.6, R); vec2 b = abs(a); float tick = (1. - smoothstep(.0007, .0007 + w, min(b.x, b.y))) * step(.0165, max(b.x, b.y)) * (1. - smoothstep(.0225, .0225 + w, max(b.x, b.y)));
        float fw = 1. - smoothstep(.3, .75, R); float g = max(max(ring, dot0), tick); float halo = exp(-abs(R - .0165) * 260.) * .05 + exp(-R * 420.) * .1;
        vec3 ret = vec3(3.4, .36, .06) * (g * 1.6 + halo) * uRet; float fr = pow(1. - abs(d.z), 3.);
        float sheen = smoothstep(.0, 1., (vP.y * 1000. - 55.) / 38. + vP.x * 9.); vec3 refl = mix(vec3(.010, .030, .036), vec3(.075, .032, .012) * uFl, sheen) * (.45 + fr * 3.) + uLit * vec3(.05, .07, .09) * sheen;
        refl += drop * (vec3(.03, .05, .055) + pow(max(0., dot(normalize(vec3(k, 1.)), normalize(vec3(.6, .6, .5)))), 24.) * vec3(1.1, .7, .4)); gl_FragColor = vec4(ret + refl, .07 + drop * .12 + g * .5 * uRet); }` });
  const pane = new THREE.ShapeGeometry(new THREE.Shape([[-22.8, 55], [-23.6, 84], [-18, 91.2], [18, 91.2], [23.6, 84], [22.8, 55]].map(p => new THREE.Vector2(p[0] * .001, p[1] * .001)))); const glass = new THREE.Mesh(pane, glassMat); glass.position.z = -.064; glass.renderOrder = 5;
  const lensMat = new THREE.MeshBasicMaterial({ color: 0x0a0f12 }), lens = new THREE.Mesh(new THREE.CircleGeometry(.012, 28), lensMat); lens.position.set(-.037, .015, -.4105); lens.rotation.y = Math.PI;
  const light = new THREE.Group(); gun.add(body, mag, bolt, chamber, handle, trigger, handR, handL, handM, glass, lens, light);
  rig.traverse(o => { o.layers.set(ctx.VIEW_LAYER); o.frustumCulled = false; o.castShadow = false; if (o.isMesh) o.receiveShadow = false; });
  return { rig, gun, body, mag, bolt, chamber, handle, trigger, handR, handL, handM, glass, glassMat, lens, lensMat, S, SG };
}
export { M as RIFLE_MATS };
