import { ramp } from './placeholder.js';
import { CROSS } from '../film/ifaces.js';
// Cheap stand-in configuration of every world (used by ?only= and by worlds that are not built yet).
const d2r = Math.PI / 180, R = 1900, cy = 62;
const e0 = 4 * d2r, e1 = 64 * d2r, L0 = R * (e1 - e0);
const rest0 = (u, v) => { const e = e1 - u / R, b = v / R; return [R * Math.sin(b), cy + R * Math.cos(b) * Math.sin(e), -R * Math.cos(b) * Math.cos(e)]; };
const s0 = t => { const x = Math.max(0, t + .7); return Math.min(L0 * .97, 520 * Math.pow(x, 1.6) / 1.2); };
export const PLACE = [
  () => ({ id: 0, name: 'manhattan', far: 5000, near: .1, shadowR: [6, 80, 900], visR: 400, ao: 3, sun: [-.8, .22, -.35], sunCol: [14, 8.5, 4.5], hor: '1.6,.95,.55', zen: '.25,.45,1.', gnd: '.25,.25,.3', H: 200, fog: .0003, col: '.5,.5,.52', glow: [1, 1, 1], through: [.6, 2.6, 4.2], ground: 'false',
    zip: { L: L0, V: 900, rest: rest0, s: s0, t0: -.8, t1: 6.6, tooth: { reach: 12, engage: 5, h: 9, pitch: 10, gap: 0 }, slider: { len: 120, wedge: 20, pull: 120 }, sim: { g: [0, -60, 20] } },
    build: { sheet: 's.emit=sky(normalize(rest-vec3(0.,62.,0.)))*(.8+.4*dot(s.N,s.V)); s.albedo=vec3(0.); s.noPortal=1.;', lining: 's.albedo=vec3(.1,.12,.4); s.rough=.5; s.sheen=vec3(.2);', tapeCol: 'vec3(.5,.42,.25)' },
    blocks: { n: 400, at: (r) => { const a = r.range(-1.2, 1.2), d = r.range(60, 1500), h = r.range(40, 260) * (d > 200 ? 1 : .2); return { p: [Math.sin(a) * d, h / 2, -Math.cos(a) * d], s: [r.range(20, 45), h, r.range(20, 45)], uv: [0, 1e6] }; } },
    cam: [{ t: 0, p: [.2, 62.75, 1.9], look: [.2, 64.2, -3], fov: 55, focus: 2.2, f: 8 }, { t: 1.6, p: [.2, 63, 2], look: [.2, 64.6, -3], fov: 55, f: 8 }, { t: 3, p: [3, 130, -60], look: [0, 420, -900], fov: 58 }, { t: 4.4, p: [2, 480, -700], look: [0, 1000, -1500], fov: 60 }, { t: CROSS[0], p: [0, 62 + R * Math.sin(33 * d2r), -R * Math.cos(33 * d2r)], dir: [0, .25, -1], fov: 60, focus: 400 }] , cam6: [{ t: CROSS[5] + .25, p: [0, 63.05, .25], look: [0, 63.05, 0], fov: 60, focus: .25 }, { t: 35.5, p: [0, 63.1, 1.6], look: [0, 63, 0], fov: 55, focus: 1.6 }, { t: 38, p: [.4, 62.8, 2], look: [.1, 63.6, -2], fov: 55, focus: 2 }] , zipTime: t => t > 20 ? t - 40 : t }),
  () => ({ id: 1, name: 'ocean', far: 120, near: .04, shadowR: [3, 12, 40], visR: 14, ao: .3, sun: [.35, .85, -.3], sunCol: [8, 9, 8], hor: '.1,.6,.95', zen: '.9,1.6,1.7', gnd: '.05,.25,.4', H: 1000, fog: .03, col: '.8,.72,.55', through: [4, 2.4, 1.1], metal: '.85,.8,.82', isMetal: false,
    ground: 'abs(s_x)<8.&&s_z<0.&&s_z>-50.'.replace(/s_x/g, 'vP.x').replace(/s_z/g, 'vP.z'),
    zip: { L: 50, V: 8, flip: true, rest: (u, v) => [v, 0, -u], s: ramp(6.4, 11.8, 47), t0: 6, t1: 12.4, tooth: { reach: .26, engage: .11, h: .2, pitch: .22, gap: 0 }, slider: { len: 1.5, wedge: .42, pull: 1.4 }, sim: { g: [0, -9.8, 0] } },
    blocks: { n: 300, at: r => { const x = r.range(-20, 20), z = r.range(-60, 20), h = r.range(.3, 2); return { p: [x, h / 2, z], s: [h, h, h], uv: [-z, x] }; } },
    cam: [{ t: 6.5, p: [0, 9, 5], look: [0, 4, -12], fov: 60 }, { t: 8.4, p: [2.2, 1.5, -12], look: [0, .5, -20], fov: 55 }, { t: 10.2, p: [1.6, 2.2, -24], look: [0, .2, -32], fov: 55 }, { t: CROSS[1], p: [0, 0, -34], dir: [0, -1, -.35], up: [0, .3, -1], fov: 62 }] }),
  () => ({ id: 2, name: 'desert', far: 4000, near: .1, shadowR: [20, 120, 900], visR: 200, ao: 2, sun: [-.75, .16, -.5], sunCol: [14, 7, 3], hor: '1.7,.6,.35', zen: '.35,.25,.8', gnd: '.6,.3,.2', H: 120, fog: .0006, col: '.75,.42,.22', through: [2.4, .6, 3.2], metal: '.82,.76,.62', isMetal: false,
    ground: 'abs(vP.x)<60.&&vP.z<0.&&vP.z>-640.',
    zip: { L: 640, V: 60, flip: true, rest: (u, v) => [v, 24 - v * v * .004, -u], s: ramp(12.2, 17.2, 600), t0: 12, t1: 18, tooth: { reach: 1.4, engage: .6, h: 1.1, pitch: 1.2, gap: 0 }, slider: { len: 9, wedge: 2.4, pull: 9 }, sim: { g: [0, -30, 0] } },
    cam: [{ t: 12.2, p: [8, 120, -60], look: [0, 30, -200], fov: 60 }, { t: 14, p: [30, 48, -220], look: [0, 30, -330], fov: 55 }, { t: 15.8, p: [14, 40, -430], look: [0, 26, -520], fov: 55 }, { t: CROSS[2], p: [0, 24, -520], dir: [0, -1, -.35], up: [0, .3, -1], fov: 60 }] }),
  () => ({ id: 3, name: 'city', far: 1500, near: .06, shadowR: [8, 40, 200], visR: 60, ao: 1, sun: [.2, .9, .2], sunCol: [.12, .16, .3], hor: '.35,.08,.45', zen: '.03,.03,.12', gnd: '.05,.03,.08', H: 120, fog: .004, col: '.06,.06,.075', through: [.9, 2.6, .9], metal: '.8,.82,.85',
    ground: 'abs(vP.x)<16.&&vP.z<0.&&vP.z>-560.',
    zip: { L: 560, V: 16, flip: true, NU: 256, rest: (u, v) => [v, 0, -u], s: ramp(17.6, 22.9, 520), t0: 17.4, t1: 23.4, tooth: { reach: .6, engage: .26, h: .5, pitch: .52, gap: 0 }, slider: { len: 4, wedge: 1.0, pull: 4 }, sim: { g: [0, 12, 0] } },
    blocks: { n: 160, at: (r, i) => { const z = -(i >> 1) * 8, x = (i & 1 ? 1 : -1) * 24, h = r.range(20, 90); return { p: [x, h / 2, z], s: [9, h, 9], uv: [-z, x] }; } },
    cam: [{ t: 17.7, p: [3, 90, -20], look: [0, 10, -90], fov: 62 }, { t: 19.4, p: [6, 7, -150], look: [0, 4, -190], fov: 58 }, { t: 21.2, p: [3, 6, -330], look: [0, 1, -380], fov: 58 }, { t: CROSS[3], p: [0, 0, -420], dir: [0, -1, -.5], up: [0, .4, -1], fov: 62 }] }),
  () => ({ id: 4, name: 'jungle', far: 1500, near: .1, shadowR: [12, 60, 260], visR: 90, ao: 2, sun: [.3, .85, .45], sunCol: [9, 8.5, 7], hor: '.9,1.2,1.1', zen: '.5,.8,1.2', gnd: '.08,.16,.06', H: 80, fog: .002, col: '.55,.7,.7', through: [.6, 2.4, 2.0], metal: '.12,.5,.3', isMetal: false, ground: 'false',
    zip: { L: 240, V: 60, rest: (u, v) => [v, u + 5, 0], s: ramp(23.6, 28.2, 225), t0: 23.4, t1: 29, tooth: { reach: 1.1, engage: .46, h: .9, pitch: .95, gap: 0 }, slider: { len: 7, wedge: 1.9, pull: 7 }, sim: { g: [0, -9.8, 6] } },
    blocks: { n: 200, at: r => { const s = r.sign(), z = r.range(0, 240), h = r.range(60, 260); return { p: [s * r.range(70, 120), h / 2, z], s: [40, h, 40], uv: [0, 1e6] }; } },
    cam: [{ t: 23.3, p: [4, 150, 160], look: [0, 60, 0], fov: 60 }, { t: 25, p: [10, 70, 70], look: [0, 80, 0], fov: 60 }, { t: 26.8, p: [6, 130, 46], look: [0, 165, 0], fov: 58 }, { t: CROSS[4], p: [0, 150, 0], dir: [0, -.12, -1], fov: 60 }] }),
  () => ({ id: 5, name: 'ice', far: 6000, near: .05, shadowR: [8, 50, 300], visR: 60, ao: .6, sun: [.3, .5, .4], sunCol: [.5, .9, .8], hor: '.1,.35,.4', zen: '.2,1.2,.5', gnd: '.05,.12,.18', H: 60, fog: .0004, col: '.25,.45,.55', through: [4.5, 2.6, .8], metal: '.6,.85,.95', isMetal: false,
    ground: 'abs(vP.x)<8.&&vP.z<-40.&&vP.z>-420.',
    zip: { L: 380, V: 8, flip: true, NU: 256, rest: (u, v) => [v, 0, -40 - u], s: ramp(29, 34, 340), t0: 28.8, t1: 35, tooth: { reach: .42, engage: .18, h: .34, pitch: .36, gap: 0 }, slider: { len: 2.6, wedge: .7, pull: 2.4 }, sim: { g: [0, 10, 0] } },
    cam: [{ t: 28.8, p: [0, 6, 20], look: [0, 4, -80], fov: 60 }, { t: 30.3, p: [4, 1.4, -120], look: [1, 1.2, -150], fov: 58 }, { t: 32, p: [2, 3, -290], look: [0, 14, -330], fov: 62 }, { t: CROSS[5], p: [0, 0, -330], dir: [0, 1, .05], up: [0, 0, 1], fov: 62 }] }),
];
