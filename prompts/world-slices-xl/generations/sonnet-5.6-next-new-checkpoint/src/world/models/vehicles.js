// Road, rail and water craft at true size, facing +x, wheels (or keel line) on y = 0.
// Wheel bones index WHEELS[name] pivots [x, y, z, radius].
import { Geo, M } from '../geo.js';
import { TAU, lerp, clamp } from '../../lib/math.js';
import { C, S, bicycle } from '../kit.js';

const paint = (c = [0.8, 0.8, 0.8], p = 0.24) => ({ c, m: M.PAINT, p });
const glass = { c: [0.07, 0.09, 0.11], m: M.GLASS };
const dark = { c: [0.014, 0.014, 0.016], m: M.PLAIN, p: 0.55 };
const metal = { c: [0.3, 0.31, 0.33], m: M.METAL };
const rubber = (b) => ({ c: [0.012, 0.012, 0.013], m: M.RUBBER, b });

export const WHEELS = {};

function wheel(g, bone, x, y, z, r, w = 0.22, hub = [0.45, 0.46, 0.48]) {
  const side = Math.sign(z) || 1;
  const seg = 16;
  g.style(rubber(bone));
  g.at(x, y, z, 0, () => {
    g.lathe(0, 0, 0, [[r * 0.62, -w / 2], [r * 0.94, -w / 2], [r, -w * 0.32], [r, w * 0.32], [r * 0.94, w / 2], [r * 0.62, w / 2]], seg);
  }, 1, Math.PI / 2, 0);
  g.style({ c: hub, m: M.METAL, b: bone });
  g.at(x, y, z + side * w * 0.38, 0, () => {
    g.lathe(0, 0, 0, [[r * 0.64, -0.01], [r * 0.2, 0.025], [0, 0.03]], seg);
  }, 1, (side * Math.PI) / 2, 0);
  g.style({ c: [0.05, 0.05, 0.055], m: M.METAL, b: bone });
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU;
    g.box(x + Math.cos(a) * r * 0.36, y + Math.sin(a) * r * 0.36 - r * 0.08, z + side * (w * 0.38 + 0.025), r * 0.16, r * 0.16, 0.012);
  }
}

// lofted shell through [x, yBottom, yTop, halfBottom, halfTop], with rounded edges
function shell(g, st, style, { roofStyle = null, round = 0.08 } = {}) {
  const ring = ([x, y0, y1, wb, wt]) => {
    const r = Math.min(round, (y1 - y0) * 0.45, wb * 0.6);
    return [[x, y0, wb - r], [x, y0 + r, wb], [x, y1 - r, wt], [x, y1, wt - r], [x, y1, -(wt - r)], [x, y1 - r, -wt], [x, y0 + r, -wb], [x, y0, -(wb - r)]];
  };
  const rings = st.map(ring);
  for (let i = 0; i < rings.length - 1; i++) {
    for (let k = 0; k < 8; k++) {
      const k2 = (k + 1) % 8;
      g.style(roofStyle && (k === 2 || k === 3 || k === 4) ? roofStyle : style);
      g.quad(rings[i][k2], rings[i][k], rings[i + 1][k], rings[i + 1][k2]);
    }
  }
  g.style(style);
  g.polygon(rings[0].slice(), false);
  g.polygon(rings[rings.length - 1].slice().reverse(), false);
}

// glazed cabin: sides and slopes are glass, roof and pillars are paint
function cabin(g, st, body, { pillars = true, roof = body } = {}) {
  for (let i = 0; i < st.length - 1; i++) {
    const [xa, ya0, ya1, wa0, wa1] = st[i], [xb, yb0, yb1, wb0, wb1] = st[i + 1];
    const sloped = Math.abs(ya1 - yb1) > 0.18;
    for (const s of [1, -1]) {
      g.style(glass);
      const p = [[xa, ya0, wa0 * s], [xb, yb0, wb0 * s], [xb, yb1, wb1 * s], [xa, ya1, wa1 * s]];
      if (s > 0) g.quad(p[0], p[1], p[2], p[3]);
      else g.quad(p[1], p[0], p[3], p[2]);
      if (pillars) {
        g.style(body);
        g.tube([[xa, ya0, (wa0 + 0.004) * s], [xa, ya1, (wa1 + 0.004) * s]], 0.032, 4);
        g.tube([[xa, ya1, wa1 * s], [xb, yb1, wb1 * s]], 0.035, 4);
      }
    }
    g.style(sloped ? glass : roof);
    g.quad([xa, ya1, wa1], [xb, yb1, wb1], [xb, yb1, -wb1], [xa, ya1, -wa1]);
  }
  g.style(body);
  const e = st[st.length - 1];
  for (const s of [1, -1]) g.tube([[e[0], e[1], e[3] * s], [e[0], e[2], e[4] * s]], 0.032, 4);
}

function lights(g, xf, xr, y, hw) {
  for (const s of [-1, 1]) {
    g.style({ c: [1.0, 0.86, 0.6], m: M.LAMP, e: 0.12 });
    g.rbox(xf, y, s * hw * 0.68, 0.05, 0.11, 0.3, 0.02);
    g.style({ c: [0.7, 0.01, 0.005], m: M.LAMP, e: 0.08 });
    g.rbox(xr, y + 0.06, s * hw * 0.7, 0.05, 0.13, 0.24, 0.02);
    g.style({ c: [0.03, 0.03, 0.034], m: M.PAINT, p: 0.5 });
    g.rbox(xf - 0.9, y + 0.36, s * (hw + 0.09), 0.12, 0.09, 0.16, 0.03);
  }
}

function car(kind, lod) {
  const g = new Geo();
  const body = paint();
  const hatch = kind === 'hatch', suv = kind === 'suv';
  const L = hatch ? 3.9 : 4.5;
  const x0 = -L / 2, x1 = L / 2;
  const lift = suv ? 0.14 : 0;
  if (lod === 2) {
    g.style(body);
    g.box(0, 0.3 + lift, 0, L, 0.62, 1.76);
    g.style(glass);
    g.box(-0.25, 0.92 + lift, 0, L * 0.52, 0.48, 1.55);
    return g.build();
  }
  shell(g, [[x0, 0.42 + lift, 0.84 + lift, 0.7, 0.66], [x0 + 0.12, 0.3 + lift, 0.96 + lift, 0.86, 0.8], [x0 + 0.85, 0.28 + lift, 0.97 + lift, 0.9, 0.84], [0.6, 0.28 + lift, 0.94 + lift, 0.9, 0.84], [x1 - 0.5, 0.29 + lift, 0.82 + lift, 0.88, 0.8], [x1 - 0.1, 0.32 + lift, 0.72 + lift, 0.82, 0.72], [x1, 0.42 + lift, 0.62 + lift, 0.66, 0.6]], body, { round: 0.12 });
  const roofY = (suv ? 1.74 : 1.43) + lift * 0.5;
  const rear = hatch || suv ? x0 + 0.16 : x0 + 0.75;
  cabin(g, [[rear, 0.95 + lift, 0.97 + lift, 0.82, 0.8], [rear + (hatch || suv ? 0.28 : 0.6), 0.95 + lift, roofY, 0.83, 0.67], [-0.1, 0.95 + lift, roofY + 0.02, 0.84, 0.69], [0.42, 0.94 + lift, roofY - 0.06, 0.84, 0.68], [1.1, 0.92 + lift, 0.95 + lift, 0.8, 0.76]], body);
  g.style(dark);
  g.box(0, 0.24 + lift, 0, L * 0.72, 0.16, 1.5);
  for (const x of [x0 + 0.72, x1 - 0.8]) for (const s of [-1, 1]) { g.style(dark); g.rbox(x, 0.3 + lift, s * 0.78, 0.82, 0.38, 0.3, 0.14); }
  const r = suv ? 0.38 : 0.32;
  const wx = [x0 + 0.72, x1 - 0.8];
  let b = 1;
  for (const x of wx) for (const z of [-0.82, 0.82]) wheel(g, b++, x, r, z, r);
  lights(g, x1 - 0.015, x0 + 0.015, 0.55 + lift, 0.82);
  g.style(dark);
  g.rbox(x1 - 0.02, 0.36 + lift, 0, 0.08, 0.16, 0.8, 0.03);
  g.style({ c: [0.75, 0.75, 0.7], m: M.PAINT, p: 0.4 });
  g.box(x0 - 0.005, 0.5 + lift, 0, 0.012, 0.12, 0.36);
  if (kind === 'taxi') { g.style({ c: [1.0, 0.75, 0.2], m: M.LAMP, e: 0.1 }); g.rbox(-0.2, roofY, 0, 0.5, 0.16, 0.22, 0.05); }
  return g.build({ bones: true });
}
const carWheels = (L, r) => [[0, 0, 0, 1], [-L / 2 + 0.72, r, 0, r], [-L / 2 + 0.72, r, 0, r], [L / 2 - 0.8, r, 0, r], [L / 2 - 0.8, r, 0, r]];
WHEELS.car = carWheels(4.5, 0.32);
WHEELS.taxi = carWheels(4.5, 0.32);
WHEELS.hatch = carWheels(3.9, 0.32);
WHEELS.suv = carWheels(4.5, 0.38);

function bus(lod) {
  const g = new Geo();
  const body = paint();
  if (lod === 2) {
    g.style(body); g.box(0, 0.45, 0, 12, 2.75, 2.5);
    g.style(glass); g.box(0, 1.75, 0, 11.9, 0.85, 2.52, 'yY');
    return g.build();
  }
  shell(g, [[-6, 0.45, 3.14, 1.22, 1.17], [-5.85, 0.38, 3.2, 1.27, 1.22], [5.7, 0.38, 3.2, 1.27, 1.22], [6, 0.5, 3.05, 1.18, 1.1]], body, { round: 0.2, roofStyle: paint([0.82, 0.82, 0.78], 0.4) });
  g.style(glass);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 8; i++) g.box(-4.85 + i * 1.32, 1.62, s * 1.262, 1.18, 1.02, 0.025);
    g.box(5.35, 0.62, s * 1.265, 0.78, 2.05, 0.03);
    g.style(dark);
    g.box(5.35, 0.62, s * 1.29, 0.025, 2.05, 0.01);
    g.style(glass);
  }
  g.box(6.0, 1.35, 0, 0.03, 1.45, 2.14);
  g.box(-6.0, 1.9, 0, 0.03, 0.85, 1.9);
  if (lod === 0) {
    const shirts = [[0.05, 0.07, 0.12], [0.16, 0.04, 0.025], [0.09, 0.08, 0.06], [0.02, 0.07, 0.05], [0.2, 0.17, 0.12]];
    for (const s of [-1, 1]) {
      for (let i = 0; i < 8; i++) {
        const x = -4.85 + i * 1.32, z = s * 1.272;
        const k = (i * 7 + (s > 0 ? 3 : 0)) % 11;
        // riders seen through the glass: shoulders and head
        if (k % 4 !== 1) {
          const dx = ((k % 3) - 1) * 0.22;
          g.style({ c: shirts[k % 5], m: M.PLAIN, p: 0.7 });
          g.sphere(x + dx, 1.66, z, 0.23, 0.24, 0.012, 10, 5);
          g.style({ c: [0.11, 0.055, 0.03], m: M.PLAIN, p: 0.6 });
          g.sphere(x + dx, 2.0, z, 0.1, 0.13, 0.014, 9, 6);
          g.style({ c: [0.015, 0.01, 0.008], m: M.PLAIN, p: 0.6 });
          g.sphere(x + dx, 2.08, z + s * 0.004, 0.108, 0.075, 0.015, 9, 4);
        }
        g.style(metal);
        g.box(x - 0.6, 1.6, z + s * 0.006, 0.045, 1.07, 0.012);
        g.box(x + 0.6, 1.6, z + s * 0.006, 0.045, 1.07, 0.012);
        g.box(x, 1.58, z + s * 0.006, 1.22, 0.05, 0.014);
        g.box(x, 2.63, z + s * 0.006, 1.22, 0.05, 0.014);
        g.box(x, 2.33, z + s * 0.01, 1.18, 0.028, 0.012);
      }
    }
    // driver and wipers behind the windscreen
    g.style({ c: [0.05, 0.07, 0.12], m: M.PLAIN, p: 0.7 });
    g.sphere(6.018, 1.62, 0.55, 0.012, 0.28, 0.25, 6, 5);
    g.style({ c: [0.11, 0.055, 0.03], m: M.PLAIN, p: 0.6 });
    g.sphere(6.02, 2.0, 0.55, 0.014, 0.14, 0.11, 6, 6);
    g.style(dark);
    for (const z of [-0.5, 0.45]) g.tube([[6.03, 1.38, z], [6.03, 2.1, z + 0.45]], 0.014, 4);
    g.box(6.02, 1.35, 0, 0.012, 1.45, 0.045);
  }
  g.style({ c: [1.0, 0.62, 0.1], m: M.LAMP, e: 0.12 });
  g.box(5.99, 2.84, 0, 0.04, 0.2, 1.4);
  g.style(paint([0.75, 0.55, 0.06]));
  for (const s of [-1, 1]) g.box(0, 1.28, s * 1.275, 11.6, 0.16, 0.015);
  g.style(paint([0.7, 0.7, 0.66], 0.4));
  g.rbox(-1, 3.18, 0, 4.5, 0.22, 1.7, 0.1);
  let b = 1;
  for (const x of [-3.6, 4.1]) for (const z of [-1.12, 1.12]) wheel(g, b++, x, 0.5, z, 0.5, 0.3);
  lights(g, 5.99, -5.99, 0.72, 1.18);
  return g.build({ bones: true });
}
WHEELS.bus = [[0, 0, 0, 1], [-3.6, 0.5, 0, 0.5], [-3.6, 0.5, 0, 0.5], [4.1, 0.5, 0, 0.5], [4.1, 0.5, 0, 0.5]];

function camper(lod, rv) {
  const g = new Geo();
  const body = paint([0.82, 0.8, 0.74], 0.3);
  const L = rv ? 7.6 : 5.4, H = rv ? 3.0 : 2.5;
  const x0 = -L / 2, x1 = L / 2;
  shell(g, [[x0, 0.55, H, 1.1, 1.08], [x1 - 1.5, 0.55, H, 1.1, 1.08], [x1 - 1.32, 0.55, rv ? 2.3 : 2.2, 1.08, 1.04]], body, { round: 0.16 });
  shell(g, [[x1 - 1.45, 0.5, 1.45, 1.05, 1.0], [x1 - 0.35, 0.5, 1.35, 1.03, 0.96], [x1, 0.55, 1.05, 0.9, 0.84]], body, { round: 0.14 });
  cabin(g, [[x1 - 1.42, 1.43, 2.28, 1.0, 0.93], [x1 - 1.0, 1.4, 2.22, 0.99, 0.92], [x1 - 0.36, 1.34, 1.37, 0.95, 0.92]], body);
  if (lod === 0) {
    g.style(paint([0.5, 0.05, 0.03], 0.3));
    for (const s of [-1, 1]) { g.box(x0 + (L - 1.4) / 2, 1.15, s * 1.105, L - 1.5, 0.14, 0.01); g.style(paint([0.7, 0.36, 0.02], 0.3)); g.box(x0 + (L - 1.4) / 2, 0.98, s * 1.105, L - 1.5, 0.1, 0.01); g.style(glass); for (let i = 0; i < (rv ? 3 : 2); i++) g.rbox(x0 + 0.75 + i * 1.55, 1.55, s * 1.095, 0.9, 0.55, 0.03, 0.08); }
    g.style(metal);
    for (let i = 0; i < 6; i++) g.box(x0 - 0.06, 0.8 + i * 0.36, 0.5, 0.04, 0.03, 0.4);
    for (const s of [0.3, 0.7]) g.tube([[x0 - 0.06, 0.7, s], [x0 - 0.06, H + 0.2, s]], 0.018, 5);
    g.style(paint([0.65, 0.66, 0.68], 0.4));
    g.rbox(-0.5, H - 0.02, 0, 1.6, 0.24, 1.3, 0.08);
  }
  let b = 1;
  for (const x of [x0 + 1.2, x1 - 0.9]) for (const z of [-0.95, 0.95]) wheel(g, b++, x, 0.36, z, 0.36, 0.26);
  lights(g, x1 - 0.015, x0 + 0.015, 0.72, 0.95);
  return g.build({ bones: true });
}
for (const [n, L] of [['camper', 5.4], ['rv', 7.6]]) WHEELS[n] = [[0, 0, 0, 1], [-L / 2 + 1.2, 0.36, 0, 0.36], [-L / 2 + 1.2, 0.36, 0, 0.36], [L / 2 - 0.9, 0.36, 0, 0.36], [L / 2 - 0.9, 0.36, 0, 0.36]];

// open-sided safari 4x4 with pop-up roof
function safari(lod) {
  const g = new Geo();
  const body = paint([0.34, 0.29, 0.14], 0.5);
  shell(g, [[-2.4, 0.62, 1.34, 0.88, 0.88], [0.9, 0.62, 1.34, 0.88, 0.88]], body, { round: 0.06 });
  shell(g, [[0.9, 0.62, 1.3, 0.86, 0.84], [2.05, 0.62, 1.2, 0.82, 0.78], [2.25, 0.7, 1.05, 0.74, 0.7]], body, { round: 0.1 });
  g.style(dark);
  g.box(0, 0.5, 0, 4.5, 0.16, 1.4);
  g.rbox(2.28, 0.58, 0, 0.18, 0.2, 1.7, 0.05);
  g.rbox(-2.45, 0.58, 0, 0.18, 0.2, 1.7, 0.05);
  g.style(body);
  for (const x of [-2.32, -0.9, 0.4, 0.95]) for (const s of [-0.84, 0.84]) g.tube([[x, 1.32, s], [x - (x > 0.7 ? 0.25 : 0), 2.45, s * 0.94]], 0.035, 5);
  // open roof frame, so passengers can stand up through it, and the pop-up lid on struts
  g.style(paint([0.5, 0.45, 0.3], 0.6));
  for (const s of [-0.79, 0.79]) g.rbox(-0.82, 2.43, s, 3.0, 0.08, 0.09, 0.03);
  for (const x of [-2.3, 0.66]) g.rbox(x, 2.43, 0, 0.11, 0.08, 1.64, 0.03);
  g.rbox(-0.78, 3.28, 0, 2.7, 0.07, 1.7, 0.03);
  g.style(metal);
  for (const x of [-2.1, 0.5]) for (const s of [-0.8, 0.8]) g.tube([[x, 2.47, s], [x, 3.3, s]], 0.024, 5);
  for (const s of [-0.8, 0.8]) g.tube([[-2.05, 3.4, s], [0.45, 3.4, s]], 0.02, 5);
  g.style(glass);
  g.quad([0.95, 1.35, 0.82], [0.95, 1.35, -0.82], [0.74, 2.05, -0.8], [0.74, 2.05, 0.8]);
  g.style(S([0.12, 0.07, 0.035], M.FABRIC));
  for (const x of [-1.8, -0.8, 0.15]) { g.box(x, 1.34, 0, 0.45, 0.12, 1.5); g.box(x - 0.24, 1.4, 0, 0.1, 0.55, 1.5); }
  g.style(rubber(0));
  g.at(-2.55, 1.15, 0, 0, () => g.lathe(0, 0, 0, [[0.18, -0.1], [0.38, -0.12], [0.4, 0], [0.38, 0.12], [0.18, 0.1]], 14), 1, 0, Math.PI / 2);
  let b = 1;
  for (const x of [-1.55, 1.5]) for (const z of [-0.9, 0.9]) wheel(g, b++, x, 0.42, z, 0.42, 0.3, [0.25, 0.25, 0.24]);
  lights(g, 2.24, -2.4, 0.9, 0.78);
  return g.build({ bones: true });
}
WHEELS.safari = [[0, 0, 0, 1], [-1.55, 0.42, 0, 0.42], [-1.55, 0.42, 0, 0.42], [1.5, 0.42, 0, 0.42], [1.5, 0.42, 0, 0.42]];

// green-and-yellow auto rickshaw
function rickshaw(lod) {
  const g = new Geo();
  const green = paint([0.01, 0.22, 0.06], 0.3);
  const yellow = paint([0.85, 0.56, 0.01], 0.34);
  shell(g, [[-1.28, 0.34, 0.9, 0.62, 0.62], [-0.35, 0.34, 0.9, 0.62, 0.62], [-0.25, 0.34, 0.62, 0.62, 0.62]], green, { round: 0.1 });
  shell(g, [[0.55, 0.4, 1.0, 0.45, 0.4], [0.9, 0.36, 1.12, 0.3, 0.26], [1.08, 0.42, 0.86, 0.14, 0.12]], green, { round: 0.08 });
  g.style(dark);
  g.box(0.05, 0.3, 0, 1.4, 0.08, 1.1);
  g.style(yellow);
  shell(g, [[-1.3, 1.66, 1.8, 0.66, 0.6], [-0.9, 1.7, 1.9, 0.66, 0.58], [0.5, 1.72, 1.9, 0.62, 0.54], [0.82, 1.7, 1.8, 0.5, 0.44]], yellow, { round: 0.08 });
  g.style(metal);
  for (const s of [-0.6, 0.6]) { g.tube([[-1.25, 0.88, s], [-1.28, 1.72, s]], 0.022, 5); g.tube([[0.72, 1.05, s * 0.62], [0.6, 1.74, s * 0.8]], 0.022, 5); g.tube([[-0.3, 0.9, s], [-0.3, 1.72, s]], 0.018, 5); }
  g.style(glass);
  g.quad([0.74, 1.08, 0.34], [0.74, 1.08, -0.34], [0.62, 1.68, -0.46], [0.62, 1.68, 0.46]);
  g.style(S([0.03, 0.02, 0.018], M.FABRIC));
  g.box(-0.82, 0.88, 0, 0.5, 0.14, 1.1);
  g.box(-1.12, 0.96, 0, 0.1, 0.6, 1.1);
  g.box(0.06, 0.66, 0, 0.32, 0.1, 0.4);
  g.style(green);
  g.quad([-1.29, 0.9, -0.62], [-1.29, 0.9, 0.62], [-1.31, 1.68, 0.64], [-1.31, 1.68, -0.64]);
  g.style(metal);
  g.tube([[0.92, 0.28, 0], [0.74, 1.12, 0]], 0.03, 6);
  g.tube([[0.74, 1.12, -0.3], [0.74, 1.12, 0.3]], 0.018, 5);
  wheel(g, 1, -0.85, 0.26, -0.62, 0.26, 0.16);
  wheel(g, 2, -0.85, 0.26, 0.62, 0.26, 0.16);
  wheel(g, 3, 0.96, 0.26, 0.001, 0.26, 0.14);
  g.style({ c: [1.0, 0.86, 0.6], m: M.LAMP, e: 0.1 });
  g.sphere(1.09, 0.8, 0, 0.06, 0.08, 0.08, 8, 5);
  return g.build({ bones: true });
}
WHEELS.rickshaw = [[0, 0, 0, 1], [-0.85, 0.26, 0, 0.26], [-0.85, 0.26, 0, 0.26], [0.96, 0.26, 0, 0.26]];

// two-wheeled flat cart pulled by a donkey (the donkey is a separate animal)
function cart(lod) {
  const g = new Geo();
  g.style(S([0.28, 0.14, 0.05], M.WOOD));
  g.box(0, 0.72, 0, 1.9, 0.1, 1.3);
  for (const s of [-1, 1]) {
    g.style(S([0.05, 0.16, 0.28], M.BOARDS));
    g.box(0, 0.82, s * 0.66, 1.9, 0.32, 0.05);
    g.style(S([0.28, 0.14, 0.05], M.WOOD));
    g.tube([[0.9, 0.76, s * 0.45], [2.45, 0.88, s * 0.34]], 0.035, 5);
  }
  g.style(S([0.2, 0.32, 0.04], M.FOLIAGE));
  for (let i = 0; i < 40; i++) { const a = i * 2.4; g.sphere(-0.2 + Math.cos(a) * 0.6 * ((i * 0.13) % 1), 0.95 + ((i * 0.31) % 1) * 0.35, Math.sin(a) * 0.45 * ((i * 0.57) % 1 + 0.3), 0.18, 0.12, 0.18, 6, 4); }
  let b = 1;
  for (const z of [-0.78, 0.78]) {
    g.style({ c: [0.16, 0.08, 0.03], m: M.WOOD, b });
    const ring = [];
    for (let i = 0; i <= 16; i++) { const a = (i / 16) * TAU; ring.push([Math.cos(a) * 0.52, 0.55 + Math.sin(a) * 0.52, z]); }
    g.tube(ring, 0.04, 5, { caps: false, up: [0, 0, 1] });
    for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI; g.tube([[Math.cos(a) * 0.5, 0.55 + Math.sin(a) * 0.5, z], [-Math.cos(a) * 0.5, 0.55 - Math.sin(a) * 0.5, z]], 0.022, 4, { up: [0, 0, 1] }); }
    b++;
  }
  g.style(metal);
  g.tube([[0, 0.55, -0.8], [0, 0.55, 0.8]], 0.035, 6);
  return g.build({ bones: true });
}
WHEELS.cart = [[0, 0, 0, 1], [0, 0.55, 0, 0.52], [0, 0.55, 0, 0.52]];

function bike() {
  const g = new Geo();
  bicycle(g, [0.8, 0.8, 0.8]);
  return g.build();
}

// outback prime mover and trailers
function tractor() {
  const g = new Geo();
  const body = paint([0.5, 0.02, 0.012], 0.22);
  shell(g, [[-0.9, 1.0, 3.35, 1.25, 1.2], [0.9, 1.0, 3.35, 1.25, 1.2]], body, { round: 0.2 });
  shell(g, [[0.9, 1.0, 2.15, 0.95, 0.85], [2.7, 1.0, 2.0, 0.85, 0.72], [2.85, 1.1, 1.85, 0.78, 0.66]], body, { round: 0.16 });
  cabin(g, [[0.85, 2.15, 3.18, 1.24, 1.16], [0.93, 2.14, 3.1, 1.22, 1.14], [1.2, 2.12, 2.16, 1.0, 0.96]], body);
  g.style(glass);
  for (const s of [-1, 1]) g.box(0.2, 2.3, s * 1.25, 0.9, 0.75, 0.02);
  g.style(metal);
  g.rbox(2.88, 1.05, 0, 0.1, 0.85, 1.25, 0.04);
  g.style({ c: [0.6, 0.62, 0.64], m: M.METAL });
  for (let i = 0; i < 5; i++) g.tube([[3.2, 0.6, -1.1 + i * 0.55], [3.2, 1.9, -1.1 + i * 0.55]], 0.045, 6);
  for (const y of [0.65, 1.2, 1.85]) g.tube([[3.2, y, -1.2], [3.2, y, 1.2]], 0.05, 6);
  for (const s of [-1, 1]) { g.cylinder(-1.05, 1.2, s * 1.0, 0.1, 0.1, 2.9, 10); g.style(S([0.1, 0.1, 0.1], M.METAL)); g.at(-0.2, 0.75, s * 1.05, 0, () => g.cylinder(0, -0.7, 0, 0.35, 0.35, 1.4, 12), 1, 0, Math.PI / 2); g.style({ c: [0.6, 0.62, 0.64], m: M.METAL }); }
  g.style(dark);
  g.box(-1.6, 0.8, 0, 3.4, 0.28, 1.0);
  let b = 1;
  for (const x of [2.1, -1.5, -2.85]) { for (const z of [-1.05, 1.05]) wheel(g, b, x, 0.55, z, 0.55, 0.34); b++; }
  lights(g, 2.86, -3.2, 1.25, 0.8);
  return g.build({ bones: true });
}
WHEELS.tractor = [[0, 0, 0, 1], [2.1, 0.55, 0, 0.55], [-1.5, 0.55, 0, 0.55], [-2.85, 0.55, 0, 0.55]];

function trailer() {
  const g = new Geo();
  g.style({ c: [0.55, 0.56, 0.57], m: M.CORRUGATED });
  g.box(0, 1.25, 0, 11.6, 2.5, 2.46);
  g.style(paint([0.1, 0.11, 0.12], 0.4));
  for (const x of [-5.8, 5.8]) for (const z of [-1.23, 1.23]) g.box(x, 1.2, z, 0.14, 2.62, 0.08);
  g.box(0, 3.72, 0, 11.7, 0.1, 2.5);
  g.box(0, 1.05, 0, 11.7, 0.22, 2.4);
  g.style(dark);
  g.tube([[5.8, 1.1, 0], [7.0, 1.0, 0]], 0.07, 6);
  let b = 1;
  for (const x of [-4.6, -3.25, 3.9]) { for (const z of [-1.05, 1.05]) wheel(g, b, x, 0.55, z, 0.55, 0.34); b++; }
  return g.build({ bones: true });
}
WHEELS.trailer = [[0, 0, 0, 1], [-4.6, 0.55, 0, 0.55], [-3.25, 0.55, 0, 0.55], [3.9, 0.55, 0, 0.55]];

// compact paddy tractor with its rotary tiller
function farmTractor() {
  const g = new Geo();
  const body = paint([0.62, 0.11, 0.008], 0.28);
  shell(g, [[0.15, 0.72, 1.28, 0.34, 0.31], [1.3, 0.72, 1.18, 0.3, 0.26], [1.48, 0.8, 1.08, 0.22, 0.2]], body, { round: 0.1 });
  g.style(dark);
  g.box(0.25, 0.42, 0, 2.0, 0.28, 0.42);
  g.rbox(1.5, 0.82, 0, 0.04, 0.26, 0.36, 0.015);
  for (const s of [-1, 1]) {
    g.style(body);
    g.rbox(-0.62, 1.18, s * 0.66, 1.05, 0.09, 0.4, 0.04);
    g.rbox(-0.1, 0.9, s * 0.66, 0.09, 0.32, 0.4, 0.03);
    g.style(metal);
    g.tube([[-0.98, 1.15, s * 0.42], [-0.98, 2.15, s * 0.42]], 0.035, 6);
    g.style({ c: [1.0, 0.86, 0.6], m: M.LAMP, e: 0.12 });
    g.rbox(1.5, 1.0, s * 0.14, 0.04, 0.08, 0.1, 0.015);
  }
  g.style(metal);
  g.tube([[-0.98, 2.15, -0.42], [-0.98, 2.15, 0.42]], 0.035, 6);
  g.tube([[0.72, 1.25, 0.2], [0.72, 1.85, 0.2]], 0.04, 8);
  g.tube([[0.12, 1.2, 0], [-0.12, 1.5, 0]], 0.025, 5);
  g.style(dark);
  const ring = [];
  for (let i = 0; i <= 14; i++) { const a = (i / 14) * TAU; ring.push([-0.12 + Math.sin(a) * 0.07, 1.5 + Math.cos(a) * 0.05, Math.sin(a) * 0.01 + Math.cos(a) * 0.17]); }
  g.tube(ring, 0.017, 5, { caps: false });
  g.rbox(-0.55, 0.78, 0, 0.42, 0.12, 0.44, 0.05);
  g.rbox(-0.75, 0.86, 0, 0.1, 0.36, 0.44, 0.04);
  // rotary tiller hood trailing behind
  g.style(paint([0.1, 0.12, 0.14], 0.45));
  g.rbox(-1.55, 0.36, 0, 0.5, 0.26, 1.6, 0.1);
  g.style(metal);
  for (const s of [-1, 1]) g.tube([[-1.35, 0.55, s * 0.3], [-0.75, 0.62, s * 0.25]], 0.035, 5);
  for (let i = 0; i < 13; i++) g.box(-1.56, 0.1, -0.72 + i * 0.12, 0.28, 0.26, 0.015);
  let b = 1;
  for (const [x, r, w, z] of [[-0.62, 0.62, 0.28, 0.66], [1.08, 0.36, 0.18, 0.5]]) {
    for (const s of [-1, 1]) wheel(g, b, x, r, s * z, r, w, [0.55, 0.55, 0.5]);
    b++;
  }
  return g.build({ bones: true });
}
WHEELS.farmtractor = [[0, 0, 0, 1], [-0.62, 0.62, 0, 0.62], [1.08, 0.36, 0, 0.36]];

// ---- rail -------------------------------------------------------------------
const WHITE = paint([0.84, 0.86, 0.88], 0.14);
const BLUE = paint([0.008, 0.05, 0.26], 0.2);

function bulletCar(lod, head) {
  const g = new Geo();
  const L = 25;
  const st = head
    ? [[12.5, 1.0, 1.28, 0.2, 0.14], [11.9, 0.82, 1.62, 0.7, 0.45], [10.4, 0.7, 1.9, 1.15, 0.82], [8.2, 0.62, 2.45, 1.45, 1.05], [5.8, 0.6, 3.15, 1.62, 1.3], [3.6, 0.6, 3.62, 1.68, 1.42], [-12.3, 0.6, 3.62, 1.68, 1.42]]
    : [[12.3, 0.6, 3.62, 1.68, 1.42], [-12.3, 0.6, 3.62, 1.68, 1.42]];
  shell(g, st.slice().reverse(), WHITE, { round: 0.55 });
  const side = (x) => {
    for (let i = 0; i < st.length - 1; i++) {
      const a = st[i], b = st[i + 1];
      if (x <= a[0] && x >= b[0]) { const f = (a[0] - x) / (a[0] - b[0]); return [lerp(a[1], b[1], f), lerp(a[2], b[2], f), lerp(a[3], b[3], f), lerp(a[4], b[4], f)]; }
    }
    return [0.6, 3.62, 1.68, 1.42];
  };
  const stripe = (y, h, style, from, to) => {
    const n = 40;
    for (const s of [-1, 1]) {
      g.style(style);
      for (let i = 0; i < n; i++) {
        const xa = lerp(from, to, i / n), xb = lerp(from, to, (i + 1) / n);
        const A = side(xa), B = side(xb);
        const za = (yy, S_) => {
          const r = Math.min(0.55, (S_[1] - S_[0]) * 0.45, S_[2] * 0.6);
          const low = S_[0] + r;
          if (yy < low) return S_[2] - r * (1 - clamp((yy - S_[0]) / r, 0, 1)) + 0.018;
          return lerp(S_[2], S_[3], clamp((yy - low) / Math.max(0.1, S_[1] - S_[0] - 2 * r), 0, 1)) + 0.018;
        };
        const ya0 = Math.min(y, A[1] - 0.16), yb0 = Math.min(y, B[1] - 0.16);
        const p = [[xa, ya0, s * za(ya0, A)], [xb, yb0, s * za(yb0, B)], [xb, Math.min(y + h, B[1] - 0.05), s * za(yb0 + h, B)], [xa, Math.min(y + h, A[1] - 0.05), s * za(ya0 + h, A)]];
        if (s < 0) g.quad(p[0], p[1], p[2], p[3]);
        else g.quad(p[1], p[0], p[3], p[2]);
      }
    }
  };
  stripe(1.62, 0.34, BLUE, head ? 11.4 : 12.3, -12.3);
  stripe(1.36, 0.09, BLUE, head ? 11.8 : 12.3, -12.3);
  stripe(2.93, 0.07, BLUE, head ? 5.4 : 12.3, -12.3);
  if (lod < 2) {
    for (const s of [-1, 1]) {
      for (let x = head ? 3.0 : 10.6; x > -10.8; x -= 1.28) {
        g.style(glass);
        const z = s * 1.525;
        g.rbox(x, 2.14, z, 0.92, 0.54, 0.05, 0.14);
      }
      g.style(paint([0.5, 0.52, 0.55], 0.3));
      for (const x of head ? [-11.3, 4.3] : [-11.3, 11.3]) g.box(x, 1.12, s * 1.6, 0.82, 1.75, 0.02);
    }
    if (head) {
      g.style(glass);
      g.quad([6.15, 3.04, 0.9], [8.0, 2.52, 0.78], [8.0, 2.52, -0.78], [6.15, 3.04, -0.9]);
      g.style({ c: [1.0, 0.9, 0.7], m: M.LAMP, e: 0.25 });
      for (const s of [-1, 1]) g.sphere(11.2, 1.45, s * 0.52, 0.22, 0.06, 0.1, 8, 5);
    }
    g.style(S([0.32, 0.33, 0.35], M.METAL));
    g.box(head ? -4 : 0, 3.6, 0, head ? 15 : 23, 0.1, 1.5);
  }
  g.style(dark);
  g.box(head ? -1.5 : 0, 0.32, 0, head ? 21 : 24.2, 0.4, 2.7);
  g.style(S([0.06, 0.06, 0.065], M.METAL));
  for (const x of [-8.7, head ? 6.5 : 8.7]) {
    g.box(x, 0.18, 0, 3.4, 0.38, 2.3);
    for (const dx of [-1.1, 1.1]) for (const z of [-0.76, 0.76]) g.at(x + dx, 0.43, z, 0, () => g.cylinder(0, -0.06, 0, 0.43, 0.43, 0.12, 12), 1, Math.PI / 2, 0);
  }
  if (!head && lod < 2) {
    g.style(dark);
    g.box(12.45, 0.9, 0, 0.35, 2.4, 2.6);
  }
  return g.build();
}

function metroCar(lod) {
  const g = new Geo();
  shell(g, [[-9.8, 0.55, 3.6, 1.45, 1.35], [9.8, 0.55, 3.6, 1.45, 1.35]], paint([0.62, 0.65, 0.68], 0.2), { round: 0.3 });
  for (const s of [-1, 1]) {
    for (const y of [1.35, 2.5]) {
      g.style({ c: [0.3, 0.25, 0.15], m: M.GLASS, e: 0.22 });
      g.box(0, y, s * 1.452, 18, 0.62, 0.02);
    }
    g.style(paint([0.85, 0.55, 0.02], 0.3));
    g.box(0, 2.08, s * 1.456, 19.2, 0.26, 0.015);
  }
  g.style(paint([0.85, 0.55, 0.02], 0.3));
  for (const x of [-9.82, 9.82]) g.box(x, 0.9, 0, 0.05, 2.2, 2.5);
  g.style(dark);
  g.box(0, 0.2, 0, 17, 0.45, 2.3);
  return g.build();
}

// ---- boats (keel at y < 0, waterline y = 0) --------------------------------
function hull(g, st, style, deck, { rail = null } = {}) {
  // st: [x, keel y, gunwale y, half beam]
  const ring = ([x, k, top, w]) => [[x, top, w], [x, top * 0.35, w * 0.97], [x, k * 0.55, w * 0.72], [x, k, 0], [x, k * 0.55, -w * 0.72], [x, top * 0.35, -w * 0.97], [x, top, -w]];
  const rings = st.map(ring);
  g.style(style);
  g.loft(rings, { closed: false, caps: false, smooth: true, flip: false });
  g.polygon(rings[0].slice().reverse(), false);
  g.polygon(rings[rings.length - 1].slice(), false);
  if (deck) {
    g.style(deck);
    for (let i = 0; i < st.length - 1; i++) {
      const [xa, , ya, wa] = st[i], [xb, , yb, wb] = st[i + 1];
      g.quad([xa, ya - 0.12, wa * 0.96], [xb, yb - 0.12, wb * 0.96], [xb, yb - 0.12, -wb * 0.96], [xa, ya - 0.12, -wa * 0.96]);
    }
  }
  if (rail) {
    g.style(rail);
    for (const s of [-1, 1]) g.tube(st.map(([x, , top, w]) => [x, top + 0.03, w * s]), 0.06, 5);
  }
}

function felucca() {
  const g = new Geo();
  hull(g, [[-5.0, 0.1, 0.95, 0.35], [-3.8, -0.35, 0.72, 1.05], [-1.5, -0.55, 0.62, 1.45], [1.5, -0.55, 0.62, 1.4], [3.6, -0.35, 0.78, 0.9], [5.2, 0.35, 1.18, 0.06]],
    S([0.62, 0.6, 0.52], M.BOARDS), S([0.3, 0.17, 0.07], M.WOOD), { rail: S([0.02, 0.13, 0.35], M.PAINT, 0.4) });
  g.style(S([0.28, 0.15, 0.06], M.WOOD));
  g.tube([[0.9, 0.3, 0], [0.75, 8.6, 0]], [0.13, 0.07], 8);
  // lateen yard and boom
  g.tube([[3.9, 1.6, 0.05], [0.72, 6.9, 0.1], [-2.2, 11.6, 0.15]], [0.08, 0.075, 0.04], 6);
  g.tube([[3.9, 1.55, 0.05], [-4.6, 2.0, 0.55]], [0.065, 0.05], 6);
  // the belly of the sail, patched
  const N = 12;
  const yard = (t) => [lerp(3.9, -2.2, t), lerp(1.6, 11.6, t), 0.1];
  const foot = (t) => [lerp(3.9, -4.55, t), lerp(1.6, 2.05, t), lerp(0.08, 0.55, t)];
  const P = (i, j) => {
    const u = i / N, v = j / N;
    const a = yard(u), b = foot(u);
    const x = lerp(b[0], a[0], v), y = lerp(b[1], a[1], v);
    const belly = Math.sin(Math.PI * v) * Math.sin(Math.PI * Math.min(1, u * 0.9 + 0.05)) * 0.85;
    return [x, y, lerp(b[2], a[2], v) + belly];
  };
  g.style(S([0.82, 0.77, 0.63], M.SAIL, 0.55));
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < N; j++) {
      const uv = [[i * 0.7, j * 0.75], [(i + 1) * 0.7, j * 0.75], [(i + 1) * 0.7, (j + 1) * 0.75], [i * 0.7, (j + 1) * 0.75]];
      g.quad(P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1), uv);
    }
  }
  g.style(S([0.4, 0.31, 0.17], M.ROPE));
  for (const [a, b] of [[[0.75, 8.55, 0], [4.9, 1.2, 0]], [[0.75, 8.55, 0], [-4.4, 0.95, 0.5]], [[0.75, 8.55, 0], [0.0, 0.7, 1.4]], [[0.75, 8.55, 0], [0.0, 0.7, -1.4]], [[-2.2, 11.6, 0.15], [-4.6, 1.1, -0.2]], [[-4.55, 2.05, 0.55], [-3.6, 0.8, 0.7]], [[3.9, 1.6, 0.05], [5.15, 1.15, 0]]]) g.tube([a, b], 0.016, 3, { caps: false });
  g.style(S([0.25, 0.13, 0.05], M.WOOD));
  g.box(-5.1, 0.2, 0, 0.5, 0.9, 0.07);
  g.tube([[-5.05, 1.05, 0], [-3.9, 1.15, 0]], 0.035, 5);
  g.style(S([0.4, 0.04, 0.02], M.CARPET));
  for (const s of [-1, 1]) g.box(-2.3, 0.52, s * 0.85, 2.2, 0.14, 0.5);
  return g.build();
}

function fishingBoat(lod, big) {
  const g = new Geo();
  const k = big ? 1.55 : 1;
  const colour = paint([0.8, 0.8, 0.8], 0.4);
  hull(g, [[-7 * k, -0.5, 1.5 * k, 2.0 * k], [-4 * k, -1.2, 1.3 * k, 2.4 * k], [1 * k, -1.35, 1.35 * k, 2.35 * k], [5 * k, -1.0, 1.75 * k, 1.5 * k], [7.4 * k, 0.1, 2.3 * k, 0.08]], colour, S([0.16, 0.12, 0.08], M.BOARDS), { rail: S([0.8, 0.8, 0.76], M.PAINT, 0.4) });
  g.at(-3.4 * k, 1.2 * k, 0, 0, () => {
    g.style(paint([0.82, 0.82, 0.78], 0.35));
    g.rbox(0, 0, 0, 3.4 * k, 2.3 * k, 2.7 * k, 0.16);
    g.style(glass);
    g.box(0, 1.35 * k, 0, 3.42 * k, 0.62 * k, 2.72 * k, 'yY');
    g.style(paint([0.5, 0.05, 0.03], 0.35));
    g.rbox(0, 2.3 * k, 0, 3.7 * k, 0.2, 3.0 * k, 0.08);
  });
  g.style(metal);
  g.tube([[0.4 * k, 1.2 * k, 0], [0.4 * k, 7.6 * k, 0]], [0.12, 0.06], 6);
  g.tube([[0.4 * k, 5.6 * k, 0], [4.6 * k, 3.4 * k, 0]], 0.06, 5);
  for (const s of [-1, 1]) { g.tube([[-6.4 * k, 1.4 * k, s * 1.7 * k], [-6.9 * k, 3.9 * k, s * 1.4 * k]], 0.09, 6); g.tube([[0.4 * k, 7.5 * k, 0], [-6.9 * k, 3.9 * k, s * 1.4 * k]], 0.02, 3); }
  g.tube([[-6.9 * k, 3.9 * k, -1.4 * k], [-6.9 * k, 3.9 * k, 1.4 * k]], 0.08, 6);
  g.tube([[0.4 * k, 7.5 * k, 0], [7.2 * k, 2.35 * k, 0]], 0.02, 3);
  g.style(S([0.05, 0.14, 0.11], M.FABRIC));
  g.at(-5.3 * k, 1.85 * k, 0, 0, () => g.cylinder(0, -1.3 * k, 0, 0.55 * k, 0.55 * k, 2.6 * k, 12), 1, Math.PI / 2, 0);
  g.style(S([0.8, 0.24, 0.02], M.PAINT, 0.45));
  for (let i = 0; i < 5; i++) g.sphere(3.0 * k + (i % 3) * 0.42, 1.55 * k + Math.floor(i / 3) * 0.34, -0.9 + (i % 2) * 0.35, 0.22, 0.22, 0.22, 9, 6);
  g.style(S([0.3, 0.2, 0.09], M.WOOD));
  for (let i = 0; i < 4; i++) g.rbox(1.7 * k + (i % 2) * 0.9, 1.25 * k, 0.5 - Math.floor(i / 2) * 1.0, 0.75, 0.45, 0.55, 0.05);
  return g.build();
}

// green-and-gold double-ended harbour ferry
function ferry(lod) {
  const g = new Geo();
  const green = paint([0.008, 0.105, 0.042], 0.25);
  const gold = paint([0.86, 0.55, 0.03], 0.3);
  const cream = paint([0.82, 0.76, 0.55], 0.35);
  hull(g, [[-14, 0.2, 1.7, 0.4], [-11.5, -1.0, 1.55, 3.3], [-6, -1.4, 1.5, 4.5], [6, -1.4, 1.5, 4.5], [11.5, -1.0, 1.55, 3.3], [14, 0.2, 1.7, 0.4]], green, S([0.3, 0.2, 0.1], M.BOARDS), { rail: gold });
  g.style(gold);
  for (const s of [-1, 1]) g.tube([[-13.4, 0.9, s * 1.4], [-11.4, 0.85, s * 3.34], [-6, 0.82, s * 4.5], [6, 0.82, s * 4.5], [11.4, 0.85, s * 3.34], [13.4, 0.9, s * 1.4]], 0.13, 5);
  const deck = (y, len, w, h) => {
    g.style(cream);
    g.box(0, y, 0, len, 0.12, w + 0.5);
    g.box(0, y + h, 0, len + 0.5, 0.14, w + 0.7);
    for (let x = -len / 2; x <= len / 2 + 0.1; x += len / 11) for (const s of [-1, 1]) g.box(x, y, (s * w) / 2, 0.13, h, 0.13, 'yY');
    g.style(green);
    for (const s of [-1, 1]) g.box(0, y + 0.1, (s * w) / 2, len, 0.82, 0.07);
    g.style({ c: [0.25, 0.2, 0.12], m: M.GLASS, e: 0.12 });
    g.box(0, y + 0.95, 0, len * 0.55, h - 1.15, w * 0.62, 'yY');
    g.style(metal);
    for (const s of [-1, 1]) g.tube([[-len / 2, y + 1.12, (s * w) / 2], [len / 2, y + 1.12, (s * w) / 2]], 0.035, 4);
  };
  deck(1.5, 20, 7.6, 2.5);
  deck(4.14, 16.5, 6.8, 2.4);
  for (const x of [-6.2, 6.2]) {
    g.style(cream);
    g.rbox(x, 6.68, 0, 3.0, 2.1, 3.2, 0.25);
    g.style(glass);
    g.box(x, 7.55, 0, 3.02, 0.8, 3.22, 'yY');
    g.style(green);
    g.rbox(x, 8.76, 0, 3.3, 0.18, 3.5, 0.07);
  }
  g.style(gold);
  g.rbox(0, 6.68, 0, 2.2, 2.4, 1.6, 0.5);
  g.style(green);
  g.box(0, 8.35, 0, 2.25, 0.45, 1.65);
  g.style(metal);
  for (const x of [-4.4, 4.4]) g.tube([[x, 6.6, 0], [x, 11.0, 0]], 0.06, 5);
  g.style(S([0.8, 0.12, 0.02], M.PAINT, 0.4));
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { const pts = []; for (let k = 0; k <= 10; k++) { const a = (k / 10) * TAU; pts.push([-6 + i * 2.4 + Math.cos(a) * 0.3, 2.55 + Math.sin(a) * 0.3, s * 3.88]); } g.tube(pts, 0.07, 5, { caps: false, up: [0, 0, 1] }); }
  return g.build();
}

function sailboat(lod) {
  const g = new Geo();
  hull(g, [[-4.6, -0.1, 0.75, 1.05], [-2.5, -0.55, 0.68, 1.5], [0.5, -0.65, 0.7, 1.55], [3.0, -0.45, 0.82, 0.95], [4.8, 0.2, 1.0, 0.04]], paint([0.84, 0.84, 0.82], 0.2), S([0.45, 0.3, 0.14], M.BOARDS), { rail: paint([0.02, 0.08, 0.25], 0.25) });
  g.style(paint([0.82, 0.82, 0.8], 0.3));
  g.rbox(-0.8, 0.55, 0, 3.0, 0.62, 1.7, 0.18);
  g.style(glass);
  for (const s of [-1, 1]) g.box(-0.8, 0.85, s * 0.855, 2.2, 0.2, 0.01);
  g.style(metal);
  g.tube([[0.6, 0.6, 0], [0.6, 12.4, 0]], [0.09, 0.045], 6);
  g.tube([[0.6, 2.0, 0], [-3.9, 2.05, 0.4]], 0.065, 5);
  g.style(S([0.84, 0.82, 0.76], M.SAIL, 0.0));
  const N = 8;
  const tri = (a, b, c, bell) => {
    const P = (i, j) => {
      const u = i / N, v = j / N;
      const bx = lerp(a[0], b[0], u), by = lerp(a[1], b[1], u), bz = lerp(a[2], b[2], u);
      const x = lerp(bx, c[0], v), y = lerp(by, c[1], v);
      return [x, y, lerp(bz, c[2], v) + Math.sin(Math.PI * u) * Math.sin(Math.PI * v * 0.9 + 0.15) * bell];
    };
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) g.quad(P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1), [[i * 0.55, j * 1.3], [(i + 1) * 0.55, j * 1.3], [(i + 1) * 0.55, (j + 1) * 1.3], [i * 0.55, (j + 1) * 1.3]]);
  };
  tri([0.55, 2.1, 0], [-3.85, 2.1, 0.4], [0.6, 12.2, 0], 0.7);
  tri([4.7, 1.15, 0], [0.9, 2.0, 0.55], [0.68, 10.8, 0], 0.55);
  g.style(S([0.3, 0.3, 0.32], M.METAL));
  for (const b of [[4.75, 1.05, 0], [-4.5, 0.85, 0]]) g.tube([[0.6, 12.3, 0], b], 0.012, 3);
  return g.build();
}

function raft() {
  const g = new Geo();
  const tube_ = S([0.9, 0.5, 0.012], M.PAINT, 0.55);
  g.style(tube_);
  const ring = [];
  for (let i = 0; i <= 24; i++) {
    const a = (i / 24) * TAU;
    const c = Math.cos(a), s = Math.sin(a);
    const x = Math.sign(c) * Math.pow(Math.abs(c), 0.62) * 2.2, z = Math.sign(s) * Math.pow(Math.abs(s), 0.8) * 0.92;
    ring.push([x, 0.22 + Math.pow(Math.abs(c), 6) * 0.28, z]);
  }
  g.tube(ring, 0.29, 10, { caps: false });
  g.style(S([0.02, 0.06, 0.2], M.PAINT, 0.6));
  g.box(0, 0.02, 0, 3.8, 0.1, 1.35);
  for (const x of [-0.95, 0.15, 1.15]) { g.style(tube_); g.tube([[x, 0.3, -0.85], [x, 0.3, 0.85]], 0.15, 8); }
  g.style(S([0.01, 0.01, 0.012], M.ROPE));
  g.tube(ring.map((p) => [p[0] * 1.07, p[1] + 0.22, p[2] * 1.14]), 0.018, 4, { caps: false });
  g.style(S([0.05, 0.2, 0.1], M.FABRIC));
  g.rbox(-1.55, 0.22, 0, 0.7, 0.42, 0.9, 0.18);
  return g.build();
}

function rowboat() {
  const g = new Geo();
  hull(g, [[-3.1, 0.0, 0.6, 0.3], [-1.8, -0.28, 0.46, 0.82], [0.4, -0.32, 0.42, 0.9], [2.2, -0.2, 0.52, 0.6], [3.3, 0.2, 0.82, 0.03]], S([0.8, 0.8, 0.8], M.PAINT, 0.55), S([0.2, 0.11, 0.045], M.WOOD), { rail: S([0.22, 0.12, 0.05], M.WOOD) });
  g.style(S([0.3, 0.17, 0.07], M.WOOD));
  for (const x of [-1.6, -0.2, 1.3]) g.box(x, 0.38, 0, 0.3, 0.07, 1.4);
  for (const s of [-1, 1]) { g.tube([[0.2, 0.75, s * 0.4], [-0.6, 0.35, s * 1.9]], 0.025, 5); g.box(-0.68, 0.22, s * 2.0, 0.2, 0.04, 0.42); }
  g.style(S([0.75, 0.3, 0.02], M.GARLAND));
  g.tube([[2.9, 0.78, 0], [2.3, 0.62, 0.56], [1.2, 0.5, 0.78]], 0.05, 5);
  return g.build();
}

function cableCabin() {
  const g = new Geo();
  // origin at the cable; the cabin hangs below
  g.style(S([0.1, 0.11, 0.12], M.METAL));
  g.rbox(0, -0.28, 0, 1.4, 0.24, 0.36, 0.08);
  g.tube([[0, -0.1, 0], [0, -1.1, 0.0], [0, -1.55, 0]], 0.09, 8);
  const ring = (y, rx, rz) => { const out = []; for (let k = 0; k < 20; k++) { const a = (k / 20) * TAU; out.push([Math.sign(Math.cos(a)) * Math.pow(Math.abs(Math.cos(a)), 0.55) * rx, y, Math.sign(Math.sin(a)) * Math.pow(Math.abs(Math.sin(a)), 0.55) * rz]); } return out; };
  g.style(paint([0.75, 0.04, 0.025], 0.2));
  g.loft([ring(-4.3, 1.5, 1.1), ring(-4.1, 2.2, 1.55), ring(-3.35, 2.35, 1.68)], { flip: true, caps: true });
  g.loft([ring(-1.75, 2.25, 1.6), ring(-1.55, 2.0, 1.4), ring(-1.42, 1.2, 0.9)], { flip: true, caps: true });
  g.style({ c: [0.12, 0.16, 0.2], m: M.GLASS });
  // glazing with posts, open enough to see the passengers
  g.style(paint([0.75, 0.04, 0.025], 0.2));
  const lo = ring(-3.35, 2.35, 1.68), hi = ring(-1.75, 2.25, 1.6);
  for (let k = 0; k < 20; k += 2) g.tube([lo[k], hi[k]], 0.045, 4);
  g.style(metal);
  g.tube(ring(-2.75, 2.34, 1.67).concat([ring(-2.75, 2.34, 1.67)[0]]), 0.035, 4, { caps: false });
  return g.build();
}

export const VEHICLES = {
  car: (l) => car('car', l), hatch: (l) => car('hatch', l), suv: (l) => car('suv', l), taxi: (l) => car('taxi', l),
  bus, camper: (l) => camper(l, false), rv: (l) => camper(l, true), safari, rickshaw, cart, bike, tractor, trailer, farmtractor: farmTractor,
  bullet_head: (l) => bulletCar(l, true), bullet_car: (l) => bulletCar(l, false), metro: metroCar,
  felucca, fishing: (l) => fishingBoat(l, false), trawler: (l) => fishingBoat(l, true), ferry, sailboat, raft, rowboat, cablecar: cableCabin,
};
// vehicles whose levels beyond the first are not worth separate geometry
export const SIMPLE_LOD = new Set(['bike', 'felucca', 'fishing', 'trawler', 'ferry', 'sailboat', 'raft', 'rowboat', 'cablecar', 'cart', 'rickshaw', 'farmtractor', 'tractor', 'trailer', 'safari', 'metro']);
