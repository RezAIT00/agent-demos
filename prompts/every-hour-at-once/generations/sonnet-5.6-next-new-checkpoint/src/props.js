// Street furniture and the minutiae of daily life, each built once and instanced.
// Convention: origin on the ground (or at the wall for wall-mounted things), +z faces out.
import * as THREE from 'three';
import { Builder } from './builder.js';
import { M, LG } from './matids.js';
import { rng, TAU } from './math.js';

const WHITE = [1, 1, 1];

function mk(world, name, def, fn) {
  const b = new Builder(def.kind || 'solid');
  fn(b, rng(name.length * 977 + name.charCodeAt(0) * 31 + name.charCodeAt(name.length - 1)));
  world.proto(name, { ...def, geometry: b.build() });
}

// a polyline in a vertical plane (z = const) drawn as a glowing tube
const stroke = (b, pts, z, r = 0.022, seg = 5) => b.tube(pts.map(([x, y]) => [x, y, z]), r, seg, true);
const circlePts = (cx, cy, rx, ry, a0 = 0, a1 = TAU, n = 20) => Array.from({ length: n + 1 }, (_, i) => {
  const a = a0 + ((a1 - a0) * i) / n;
  return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry];
});

export const NEON_COLORS = [[1, 0.1, 0.16], [1, 0.12, 0.55], [0.05, 0.85, 1], [0.15, 1, 0.45], [1, 0.62, 0.06], [0.55, 0.28, 1], [1, 0.92, 0.75], [0.1, 0.35, 1]];

// Neon pictograms: pictures and abstract strokes only, never anything like writing.
const PICTOS = {
  cup(b, s, c) { // a cup of milk tea with steam
    b.emit(c[0], s, LG.NEON, M.NEON);
    for (const z of [0.06]) {
      stroke(b, [[-0.42, 0.1], [-0.32, -0.42], [0.22, -0.42], [0.32, 0.1], [-0.42, 0.1]], z);
      stroke(b, circlePts(0.36, -0.12, 0.2, 0.18, -1.4, 1.4, 10), z);
      stroke(b, circlePts(-0.05, -0.5, 0.55, 0.07, Math.PI, TAU, 12), z);
    }
    b.emit(c[1], s, LG.NEON, M.NEON);
    for (const x of [-0.24, -0.04, 0.16]) stroke(b, Array.from({ length: 9 }, (_, i) => [x + Math.sin(i * 0.9) * 0.055, 0.2 + i * 0.047]), 0.06);
  },
  fish(b, s, c) {
    b.emit(c[0], s, LG.NEON, M.NEON);
    stroke(b, [...circlePts(0.05, 0, 0.46, 0.26, 0.45, TAU - 0.45, 22), [-0.1 + 0.46, 0], [0.62, -0.24], [0.62, 0.24], [0.46, 0.115]], 0.06);
    b.emit(c[1], s, LG.NEON, M.NEON);
    stroke(b, circlePts(-0.22, 0.05, 0.05, 0.05), 0.06);
    for (const x of [-0.06, 0.1, 0.26]) stroke(b, circlePts(x, 0, 0.08, 0.16, -1.1, 1.1, 8), 0.06, 0.016);
  },
  bowl(b, s, c) { // noodle bowl and chopsticks
    b.emit(c[0], s, LG.NEON, M.NEON);
    stroke(b, circlePts(0, 0, 0.5, 0.42, Math.PI, TAU, 18), 0.06);
    stroke(b, [[-0.52, 0], [0.52, 0]], 0.06);
    stroke(b, [[-0.16, -0.44], [0.16, -0.44]], 0.06);
    b.emit(c[1], s, LG.NEON, M.NEON);
    stroke(b, [[-0.1, 0.06], [0.46, 0.5]], 0.07);
    stroke(b, [[0.04, 0.05], [0.56, 0.4]], 0.07);
    for (const x of [-0.34, -0.18]) stroke(b, Array.from({ length: 8 }, (_, i) => [x + Math.sin(i) * 0.05, 0.08 + i * 0.04]), 0.06, 0.016);
  },
  flower(b, s, c) {
    b.emit(c[0], s, LG.NEON, M.NEON);
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * TAU;
      stroke(b, circlePts(0, 0, 1, 1, 0, TAU, 14).map(([x, y]) => {
        const px = 0.3 + x * 0.2, py = y * 0.12;
        return [px * Math.cos(a) - py * Math.sin(a), px * Math.sin(a) + py * Math.cos(a)];
      }), 0.06, 0.018);
    }
    b.emit(c[1], s, LG.NEON, M.NEON);
    stroke(b, circlePts(0, 0, 0.09, 0.09), 0.07);
  },
  bird(b, s, c) {
    b.emit(c[0], s, LG.NEON, M.NEON);
    stroke(b, [[-0.55, 0.22], [-0.3, 0.34], [-0.1, 0.18], [0.02, -0.08], [0.36, -0.14], [0.58, -0.34]], 0.06);
    stroke(b, [[-0.1, 0.14], [0.16, 0.46], [0.5, 0.5], [0.22, 0.22], [0.12, -0.02]], 0.06);
    b.emit(c[1], s, LG.NEON, M.NEON);
    stroke(b, [[-0.2, -0.1], [-0.02, -0.3], [0.3, -0.3]], 0.06);
    stroke(b, circlePts(-0.32, 0.24, 0.03, 0.03), 0.06);
  },
  moon(b, s, c) {
    b.emit(c[0], s, LG.NEON, M.NEON);
    stroke(b, [...circlePts(0, 0, 0.44, 0.44, 0.9, TAU - 0.9, 22), ...circlePts(0.45, 0, 0.388, 0.388, 4.238, 2.045, 14)], 0.06);
    b.emit(c[1], s, LG.NEON, M.NEON);
    for (const [x, y, r] of [[0.4, 0.28, 0.15], [0.5, -0.2, 0.1]]) { // four-pointed sparkles
      const q = r * 0.26;
      stroke(b, [[x, y + r], [x + q, y + q], [x + r, y], [x + q, y - q], [x, y - r], [x - q, y - q], [x - r, y], [x - q, y + q], [x, y + r]], 0.06, 0.016);
    }
  },
  waves(b, s, c) {
    for (let k = 0; k < 3; k++) {
      b.emit(c[k % 2], s, LG.NEON, M.NEON);
      stroke(b, Array.from({ length: 25 }, (_, i) => [-0.55 + i * 0.046, 0.26 - k * 0.26 + Math.sin(i * 0.55 + k) * 0.09]), 0.06);
    }
  },
  rings(b, s, c) { // a sun: a disc with rays
    b.emit(c[0], s, LG.NEON, M.NEON);
    stroke(b, circlePts(0, 0, 0.22, 0.22, 0, TAU, 22), 0.06);
    b.emit(c[1], s, LG.NEON, M.NEON);
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * TAU + 0.16;
      stroke(b, [[Math.cos(a) * 0.31, Math.sin(a) * 0.31], [Math.cos(a) * 0.49, Math.sin(a) * 0.49]], 0.06, 0.018);
    }
  },
  shoe(b, s, c) {
    b.emit(c[0], s, LG.NEON, M.NEON);
    stroke(b, [[-0.5, 0.26], [-0.24, 0.24], [-0.1, 0.02], [0.18, -0.06], [0.48, -0.12], [0.54, -0.26], [0.42, -0.34], [-0.5, -0.34], [-0.5, 0.26]], 0.06);
    b.emit(c[1], s, LG.NEON, M.NEON);
    stroke(b, [[-0.5, -0.22], [0.52, -0.22]], 0.065, 0.016);
    for (let i = 0; i < 3; i++) stroke(b, [[-0.14 + i * 0.1, 0.08 - i * 0.03], [-0.06 + i * 0.1, -0.06 - i * 0.02]], 0.065, 0.016);
  },
  zigzag(b, s, c) {
    for (let k = 0; k < 2; k++) {
      b.emit(c[k], s, LG.NEON, M.NEON);
      stroke(b, Array.from({ length: 8 }, (_, i) => [-0.5 + i * 0.143, (i % 2 ? 0.22 : -0.02) - k * 0.26]), 0.06);
    }
    b.emit(c[0], s, LG.NEON, M.NEON);
    stroke(b, circlePts(0, 0.38, 0.09, 0.09), 0.06);
  },
};
export const PICTO_NAMES = Object.keys(PICTOS);

function neonSigns(world) {
  PICTO_NAMES.forEach((name, i) => {
    const c = [NEON_COLORS[i % NEON_COLORS.length], NEON_COLORS[(i + 3) % NEON_COLORS.length]];
    // a projecting sign: bracket from the wall, dark backing board, double-sided tubes
    mk(world, 'neon_' + name, { fade: [900, 1100], cast: false }, (b) => {
      const w = 1.5, h = 1.25;
      b.paint([0.16, 0.15, 0.15], M.METAL, 0.5);
      b.tube([[0, h * 0.55, 0], [0, h * 0.62, 1.9]], 0.035, 5);
      b.tube([[0, h * 0.95, 0], [0, h * 0.6, 1.5]], 0.015, 4);
      b.push(0, 0, 1.15, Math.PI / 2);
      b.paint([0.025, 0.022, 0.028], M.METAL, 0.55);
      b.box(0, 0, 0, w, h, 0.1);
      b.emit(c[1], 3.2, LG.NEON, M.NEON);
      const f = [[-w / 2 + 0.05, -h / 2 + 0.05], [w / 2 - 0.05, -h / 2 + 0.05], [w / 2 - 0.05, h / 2 - 0.05], [-w / 2 + 0.05, h / 2 - 0.05], [-w / 2 + 0.05, -h / 2 + 0.05]];
      stroke(b, f, 0.07, 0.018, 4);
      stroke(b, f, -0.07, 0.018, 4);
      PICTOS[name](b, 5.5, c);
      b.push(0, 0, 0, Math.PI);
      PICTOS[name](b, 5.5, c);
      b.pop();
      b.pop();
    });
    // a flat one for shop fascias
    mk(world, 'neonflat_' + name, { fade: [600, 800], cast: false }, (b) => {
      b.paint([0.03, 0.026, 0.03], M.METAL, 0.55);
      b.box(0, 0, 0.0, 1.35, 1.15, 0.08);
      PICTOS[name](b, 4.5, c);
    });
  });
  // tall slender sign made of stacked shapes (diamonds, discs, bars)
  for (let v = 0; v < 3; v++) {
    mk(world, 'neonbar' + v, { fade: [900, 1100], cast: false }, (b) => {
      const c = [NEON_COLORS[(v * 2) % 8], NEON_COLORS[(v * 2 + 5) % 8]];
      b.paint([0.15, 0.14, 0.14], M.METAL, 0.5);
      b.tube([[0, 1.7, 0], [0, 1.7, 1.6]], 0.035, 5);
      b.tube([[0, -1.7, 0], [0, -1.7, 1.6]], 0.035, 5);
      b.push(0, 0, 1.2, Math.PI / 2);
      b.paint([0.028, 0.024, 0.03], M.METAL, 0.55);
      b.box(0, 0, 0, 0.82, 3.6, 0.1);
      for (const side of [0, Math.PI]) {
        b.push(0, 0, 0, side);
        b.emit(c[0], 4.5, LG.NEON, M.NEON);
        stroke(b, [[-0.37, -1.76], [0.37, -1.76], [0.37, 1.76], [-0.37, 1.76], [-0.37, -1.76]], 0.07, 0.016, 4);
        for (let k = 0; k < 4; k++) {
          const y = 1.25 - k * 0.83;
          b.emit(c[k % 2], 5, LG.NEON, M.NEON);
          if ((k + v) % 3 === 0) stroke(b, [[0, y + 0.28], [0.24, y], [0, y - 0.28], [-0.24, y], [0, y + 0.28]], 0.07);
          else if ((k + v) % 3 === 1) { stroke(b, circlePts(0, y, 0.24, 0.24), 0.07); stroke(b, circlePts(0, y, 0.09, 0.09), 0.07); }
          else { stroke(b, circlePts(0, y - 0.05, 0.26, 0.26, 0.2, Math.PI - 0.2, 10), 0.07); stroke(b, circlePts(0, y - 0.18, 0.15, 0.15, 0.2, Math.PI - 0.2, 8), 0.07); }
        }
        b.pop();
      }
      b.pop();
    });
  }
}

export function defineProps(world) {
  neonSigns(world);

  mk(world, 'lamp', { fade: [650, 850], cast: false }, (b) => {
    b.paint([0.23, 0.25, 0.27], M.STEEL, 0.45);
    b.cyl(0, 0, 0, 0.13, 0.5, 10, 0.1);
    b.cyl(0, 0.5, 0, 0.085, 7.6, 8, 0.06);
    b.tube([[0, 8.0, 0], [0, 8.45, 0.25], [0, 8.6, 0.8], [0, 8.58, 1.5]], 0.055, 6);
    b.rbox(0, 8.53, 1.75, 0.34, 0.16, 0.66, 0.07, 2);
    b.emit([1, 0.82, 0.55], 7, LG.LAMP);
    b.rbox(0, 8.43, 1.78, 0.24, 0.05, 0.46, 0.02, 1);
  });
  mk(world, 'globelamp', { fade: [400, 520], cast: false }, (b) => {
    b.paint([0.07, 0.09, 0.08], M.METAL, 0.4);
    b.cyl(0, 0, 0, 0.14, 0.35, 10, 0.09);
    b.cyl(0, 0.35, 0, 0.065, 3.1, 8, 0.05);
    b.cyl(0, 3.45, 0, 0.13, 0.09, 10);
    b.cyl(0, 4.03, 0, 0.2, 0.16, 10, 0.02);
    b.emit([1, 0.85, 0.6], 4.5, LG.LAMP);
    b.ellipsoid(0, 3.79, 0, 0.25, 0.26, 0.25, 14, 9);
  });
  mk(world, 'rail', { fade: [220, 320], cast: true }, (b) => {
    b.paint([0.55, 0.57, 0.6], M.CHROME, 0.3);
    for (let i = 0; i <= 4; i++) b.cyl(-1.5 + i * 0.75, 0, 0, 0.022, 1.06, 6);
    b.tube([[-1.5, 1.08, 0], [1.5, 1.08, 0]], 0.036, 7);
    b.tube([[-1.5, 0.62, 0], [1.5, 0.62, 0]], 0.014, 5);
    b.tube([[-1.5, 0.22, 0], [1.5, 0.22, 0]], 0.014, 5);
  });
  mk(world, 'bench', { fade: [140, 200] }, (b) => {
    b.paint([0.3, 0.17, 0.09], M.WOOD, 0.5);
    for (let i = 0; i < 4; i++) b.rbox(0, 0.45, -0.2 + i * 0.13, 1.7, 0.04, 0.1, 0.012, 1);
    for (let i = 0; i < 3; i++) b.rbox(0, 0.62 + i * 0.13, -0.3 - i * 0.025, 1.7, 0.1, 0.035, 0.012, 1);
    b.paint([0.1, 0.11, 0.12], M.METAL, 0.45);
    for (const x of [-0.75, 0.75]) {
      b.tube([[x, 0, 0.2], [x, 0.43, 0.2], [x, 0.43, -0.24], [x, 0.95, -0.36]], 0.03, 6);
      b.tube([[x, 0, -0.28], [x, 0.44, -0.24]], 0.03, 6);
    }
  });
  mk(world, 'bollard', { fade: [110, 160] }, (b) => {
    b.paint([0.12, 0.13, 0.14], M.METAL, 0.45);
    b.cyl(0, 0, 0, 0.09, 0.72, 9, 0.08);
    b.ellipsoid(0, 0.74, 0, 0.1, 0.07, 0.1, 10, 5);
  });
  mk(world, 'bin', { fade: [110, 160] }, (b) => {
    b.paint([0.55, 0.14, 0.09], M.METAL, 0.45);
    b.rbox(0, 0.52, 0, 0.55, 1.0, 0.5, 0.1, 2);
    b.paint([0.45, 0.46, 0.48], M.CHROME, 0.35);
    b.rbox(0, 1.1, 0, 0.58, 0.14, 0.54, 0.05, 1);
  });
  mk(world, 'ac', { fade: [170, 260], cast: true }, (b) => {
    b.paint([0.66, 0.65, 0.6], M.PLASTIC, 0.5);
    b.rbox(0, 0, 0.2, 0.74, 0.44, 0.4, 0.025, 1);
    b.paint([0.12, 0.12, 0.12], M.METAL, 0.5);
    b.pushE(-0.13, 0, 0.402, Math.PI / 2, 0, 0);
    b.cyl(0, 0, 0, 0.165, 0.012, 16);
    b.pop();
    b.paint([0.5, 0.5, 0.48], M.METAL, 0.45);
    for (let i = 0; i < 4; i++) b.box(-0.13, -0.12 + i * 0.08, 0.42, 0.34, 0.012, 0.01);
    for (let i = 0; i < 5; i++) b.box(0.15 + i * 0.045, 0, 0.405, 0.012, 0.3, 0.008);
    b.paint([0.2, 0.2, 0.2], M.METAL, 0.5);
    for (const x of [-0.3, 0.3]) b.tube([[x, -0.23, 0], [x, -0.25, 0.4], [x, -0.5, 0.02]], 0.014, 4);
    b.paint([0.55, 0.55, 0.52], M.PLASTIC, 0.6);
    b.tube([[0.33, -0.2, 0.05], [0.36, -0.55, 0.06], [0.34, -1.2, 0.05]], 0.011, 4);
  });
  mk(world, 'windowac', { fade: [120, 180], cast: false }, (b) => {
    b.paint([0.55, 0.52, 0.44], M.PLASTIC, 0.6);
    b.rbox(0, 0, 0.12, 0.6, 0.38, 0.26, 0.02, 1);
    b.paint([0.15, 0.14, 0.12], M.METAL, 0.6);
    for (let i = 0; i < 6; i++) b.box(0, -0.13 + i * 0.05, 0.252, 0.5, 0.014, 0.006);
  });
  // clothes on bamboo poles that jut out from the window
  for (let v = 0; v < 3; v++) {
    mk(world, 'laundry' + v, { sway: true, fade: [190, 280], doubleSide: true, cast: true }, (b, r) => {
      const cloth = [[0.92, 0.92, 0.9], [0.62, 0.08, 0.08], [0.1, 0.18, 0.42], [0.2, 0.45, 0.55], [0.85, 0.6, 0.2], [0.8, 0.45, 0.55], [0.06, 0.07, 0.08], [0.35, 0.5, 0.25]];
      for (const x of [-0.55, 0.45]) {
        b.paint([0.55, 0.42, 0.2], M.BAMBOO, 0.5);
        b.tube([[x, 0, 0], [x + 0.04, 0.02, 1.0], [x + 0.02, 0.05, 1.9]], 0.022, 5);
        let z = 0.28 + r() * 0.2;
        while (z < 1.75) {
          const w = r.range(0.24, 0.5), h = r.range(0.35, 0.85);
          b.paint(r.pick(cloth), M.FABRIC, 0.9);
          const n = 3;
          for (let i = 0; i < n; i++) {
            const y0 = -(h * i) / n, y1 = -(h * (i + 1)) / n;
            const o0 = Math.sin(i * 1.9 + z * 5) * 0.025, o1 = Math.sin((i + 1) * 1.9 + z * 5) * 0.025;
            b.quad([x + o1, y1, z], [x + o1, y1, z + w], [x + o0, y0, z + w], [x + o0, y0, z]);
          }
          z += w + r.range(0.04, 0.2);
        }
      }
    });
  }
  mk(world, 'cage', { fade: [150, 230], cast: true }, (b) => {
    // the projecting window cage with potted things on it
    b.paint([0.4, 0.42, 0.4], M.METAL, 0.55);
    const w = 1.5, h = 1.15, d = 0.42;
    for (let i = 0; i <= 6; i++) { const x = -w / 2 + (i * w) / 6; b.tube([[x, h, 0], [x, h, d], [x, 0, d], [x, 0, 0]], 0.009, 3, false); }
    for (const y of [0.0, 0.42, h]) b.tube([[-w / 2, y, 0], [-w / 2, y, d], [w / 2, y, d], [w / 2, y, 0]], 0.012, 3, false);
    b.paint([0.45, 0.2, 0.12], M.CERAMIC, 0.5);
    for (const [x, s] of [[-0.4, 1], [0.28, 0.8]]) {
      b.cyl(x, 0.02, 0.24, 0.09 * s, 0.16 * s, 8, 0.12 * s);
      b.paint([0.08, 0.2, 0.05], M.LEAF, 0.8);
      for (let i = 0; i < 7; i++) b.ellipsoid(x + Math.cos(i * 2.4) * 0.09 * s, 0.2 * s + (i % 3) * 0.05, 0.24 + Math.sin(i * 2.4) * 0.08, 0.07, 0.05, 0.07, 5, 4);
      b.paint([0.45, 0.2, 0.12], M.CERAMIC, 0.5);
    }
  });
  mk(world, 'plants', { fade: [110, 170] }, (b, r) => {
    for (let k = 0; k < 4; k++) {
      const x = -0.9 + k * 0.6 + r.range(-0.1, 0.1), s = r.range(0.7, 1.25);
      b.paint(r.pick([[0.45, 0.2, 0.11], [0.2, 0.3, 0.5], [0.75, 0.72, 0.65]]), M.CERAMIC, 0.4);
      b.lathe(x, 0, 0, [[0.001, 0], [0.13 * s, 0], [0.2 * s, 0.28 * s], [0.18 * s, 0.3 * s], [0.001, 0.27 * s]], 10);
      b.paint(r.pick([[0.07, 0.19, 0.04], [0.12, 0.28, 0.06], [0.05, 0.13, 0.05]]), M.LEAF, 0.8);
      for (let i = 0; i < 16; i++) {
        const a = i * 2.39, rr = r.range(0.02, 0.22) * s;
        b.ellipsoid(x + Math.cos(a) * rr, 0.32 * s + r() * 0.42 * s, Math.sin(a) * rr, 0.08, 0.025, 0.045, 5, 3);
      }
    }
  });
  mk(world, 'awning', { fade: [260, 360], instanceColor: true, sway: false, doubleSide: true }, (b) => {
    const n = 10;
    for (let i = 0; i < n; i++) {
      const x0 = -1.8 + (3.6 * i) / n, x1 = -1.8 + (3.6 * (i + 1)) / n;
      b.paint(i % 2 ? WHITE : [0.9, 0.87, 0.8], M.FABRIC, 0.85);
      if (i % 2) b.color(WHITE);
      b.quad([x0, 0, 0], [x0, -0.5, 1.45], [x1, -0.5, 1.45], [x1, 0, 0]);
      b.quad([x0, -0.5, 1.45], [x0, -0.72, 1.47], [x1, -0.72, 1.47], [x1, -0.5, 1.45]);
    }
    b.paint([0.3, 0.3, 0.3], M.METAL, 0.5);
    for (const x of [-1.78, 1.78]) b.tube([[x, -0.9, 0], [x, -0.5, 1.45]], 0.016, 4);
  });
  mk(world, 'lantern', { sway: true, fade: [350, 450], cast: false }, (b) => {
    b.paint([0.1, 0.07, 0.03], M.METAL, 0.5);
    b.tube([[0, 0, 0], [0, -0.18, 0]], 0.006, 3);
    b.emit([1.0, 0.16, 0.04], 2.6, LG.NIGHT, M.NEON);
    b.ellipsoid(0, -0.42, 0, 0.27, 0.23, 0.27, 16, 9);
    b.paint([0.85, 0.6, 0.15], M.GOLD, 0.3);
    b.cyl(0, -0.2, 0, 0.1, 0.05, 10);
    b.cyl(0, -0.69, 0, 0.1, 0.05, 10);
    for (let i = 0; i < 7; i++) b.tube([[Math.cos(i) * 0.05, -0.69, Math.sin(i) * 0.05], [Math.cos(i) * 0.055, -0.9, Math.sin(i) * 0.055]], 0.004, 3);
  });
  // street-corner earth god shrine: red niche, incense, oranges
  mk(world, 'shrine', { fade: [130, 190] }, (b) => {
    b.paint([0.55, 0.05, 0.03], M.LACQUER, 0.35);
    b.box(0, 0.42, -0.13, 0.62, 0.76, 0.06);
    b.box(-0.31, 0.42, 0.02, 0.06, 0.76, 0.34);
    b.box(0.31, 0.42, 0.02, 0.06, 0.76, 0.34);
    b.box(0, 0.06, 0.04, 0.68, 0.08, 0.42);
    b.paint([0.08, 0.3, 0.2], M.CERAMIC, 0.3);
    b.pushE(0, 0.86, 0.06, 0.18, 0, 0);
    b.box(0, 0, 0, 0.82, 0.07, 0.52);
    for (let i = -3; i <= 3; i++) b.tube([[i * 0.12, 0.045, -0.26], [i * 0.12, 0.045, 0.27]], 0.026, 5);
    b.pop();
    b.paint([0.82, 0.62, 0.16], M.GOLD, 0.3);
    b.box(0, 0.47, -0.095, 0.3, 0.44, 0.012);
    b.emit([1, 0.2, 0.05], 2.4, LG.ALWAYS);
    for (const x of [-0.21, 0.21]) b.ellipsoid(x, 0.42, 0.02, 0.025, 0.04, 0.025, 6, 4);
    b.paint([0.32, 0.2, 0.09], M.INCENSE, 0.6);
    b.cyl(0, 0.1, 0.17, 0.075, 0.09, 10, 0.095);
    for (let i = 0; i < 5; i++) b.tube([[(i - 2) * 0.02, 0.18, 0.17], [(i - 2) * 0.035, 0.47, 0.17 + (i % 2) * 0.02]], 0.004, 3);
    b.emit([1, 0.35, 0.05], 3, LG.ALWAYS);
    for (let i = 0; i < 5; i++) b.ellipsoid((i - 2) * 0.035, 0.475, 0.17 + (i % 2) * 0.02, 0.009, 0.009, 0.009, 4, 3);
    b.paint([0.95, 0.45, 0.02], M.FOOD, 0.45);
    for (const [x, y, z] of [[-0.2, 0.15, 0.19], [-0.27, 0.15, 0.14], [-0.235, 0.2, 0.17], [0.2, 0.15, 0.19], [0.27, 0.15, 0.14], [0.235, 0.2, 0.17]]) b.ellipsoid(x, y, z, 0.045, 0.042, 0.045, 8, 6);
  });

  // ---- market ----
  const legs = (b, w, d, h) => {
    b.paint([0.4, 0.41, 0.4], M.STEEL, 0.5);
    for (const x of [-w / 2, w / 2]) for (const z of [-d / 2, d / 2]) b.cyl(x, 0, z, 0.03, h, 6);
  };
  const crate = (b, x, y, z, w, d, c) => {
    b.paint(c, M.PLASTIC, 0.55);
    b.box(x, y + 0.01, z, w, 0.02, d);
    for (const [px, pz, sx, sz] of [[0, d / 2, w, 0.02], [0, -d / 2, w, 0.02], [w / 2, 0, 0.02, d], [-w / 2, 0, 0.02, d]]) {
      b.box(x + px, y + 0.15, z + pz, sx, 0.03, sz);
      b.box(x + px, y + 0.06, z + pz, sx, 0.03, sz);
    }
  };
  mk(world, 'stall_fish', { fade: [200, 290] }, (b, r) => {
    legs(b, 2.4, 1.1, 0.8);
    b.paint([0.35, 0.37, 0.38], M.STEEL, 0.35);
    b.pushE(0, 0.86, 0, 0.13, 0, 0);
    b.box(0, 0, 0, 2.55, 0.08, 1.3);
    b.paint([0.82, 0.9, 0.95], M.ICE, 0.12);
    for (let i = 0; i < 150; i++) b.ellipsoid(r.range(-1.18, 1.18), 0.06 + r.range(0, 0.035), r.range(-0.57, 0.57), r.range(0.03, 0.08), r.range(0.02, 0.045), r.range(0.03, 0.08), 4, 3);
    for (let i = 0; i < 18; i++) {
      const x = -1.0 + (i % 6) * 0.4 + r.range(-0.06, 0.06), z = -0.38 + Math.floor(i / 6) * 0.38;
      const c = r.pick([[0.55, 0.58, 0.62], [0.72, 0.28, 0.2], [0.42, 0.48, 0.42], [0.75, 0.72, 0.65]]);
      b.paint(c, M.METAL, 0.22);
      b.push(x, 0.13, z, r.range(-0.35, 0.35));
      b.ellipsoid(0, 0, 0, 0.17, 0.045, 0.062, 10, 6);
      b.triFlat([0.14, 0.01, 0], [0.26, 0.015, 0.07], [0.26, 0.015, -0.07]);
      b.paint([0.04, 0.04, 0.05], M.PLASTIC, 0.2);
      b.ellipsoid(-0.12, 0.03, 0.03, 0.014, 0.014, 0.014, 5, 4);
      b.pop();
    }
    b.pop();
    // hanging red-shaded market lamps
    for (const x of [-0.7, 0.7]) {
      b.paint([0.1, 0.1, 0.1], M.METAL, 0.5);
      b.tube([[x, 2.35, 0.1], [x, 1.98, 0.1]], 0.007, 3);
      b.paint([0.75, 0.05, 0.04], M.PLASTIC, 0.35);
      b.lathe(x, 1.8, 0.1, [[0.22, 0], [0.17, 0.1], [0.08, 0.17], [0.001, 0.19]], 14);
      b.emit([1, 0.55, 0.32], 6, LG.WARM);
      b.ellipsoid(x, 1.82, 0.1, 0.075, 0.07, 0.075, 8, 6);
    }
    crate(b, -0.7, 0.02, 0.1, 0.7, 0.5, [0.1, 0.25, 0.6]);
  });
  mk(world, 'stall_veg', { fade: [200, 290] }, (b, r) => {
    legs(b, 2.2, 1.0, 0.55);
    const cols = [[0.12, 0.35, 0.05], [0.28, 0.5, 0.08], [0.75, 0.12, 0.04], [0.95, 0.5, 0.03], [0.4, 0.08, 0.3], [0.85, 0.8, 0.6], [0.95, 0.78, 0.08]];
    for (let row = 0; row < 2; row++) for (let i = 0; i < 3; i++) {
      const x = -0.74 + i * 0.74, z = -0.28 + row * 0.55, y = 0.55 + (1 - row) * 0.22;
      crate(b, x, y, z, 0.68, 0.48, r.pick([[0.55, 0.38, 0.18], [0.1, 0.3, 0.2], [0.6, 0.1, 0.08]]));
      const c = r.pick(cols);
      const leafy = c[1] > c[0];
      for (let j = 0; j < 34; j++) {
        b.paint([c[0] * r.range(0.8, 1.25), c[1] * r.range(0.8, 1.2), c[2]], leafy ? M.LEAF : M.FOOD, 0.55);
        const px = x + r.range(-0.28, 0.28), pz = z + r.range(-0.18, 0.18), py = y + 0.1 + r.range(0, 0.09);
        if (leafy) b.ellipsoid(px, py, pz, 0.1, 0.03, 0.045, 5, 3);
        else b.ellipsoid(px, py, pz, 0.052, 0.05, 0.052, 6, 5);
      }
    }
    b.emit([1, 0.7, 0.4], 5, LG.WARM);
    b.ellipsoid(0, 1.95, 0, 0.08, 0.08, 0.08, 8, 6);
    b.paint([0.75, 0.05, 0.04], M.PLASTIC, 0.35);
    b.lathe(0, 1.95, 0, [[0.22, 0], [0.15, 0.12], [0.001, 0.2]], 12);
    b.paint([0.1, 0.1, 0.1], M.METAL, 0.5);
    b.tube([[0, 2.4, 0], [0, 2.14, 0]], 0.007, 3);
  });
  mk(world, 'stall_butcher', { fade: [200, 290] }, (b, r) => {
    b.paint([0.5, 0.32, 0.16], M.WOOD, 0.5);
    b.rbox(0, 0.82, 0.1, 2.2, 0.2, 0.9, 0.04, 1);
    legs(b, 2.0, 0.7, 0.75);
    b.paint([0.45, 0.46, 0.46], M.CHROME, 0.3);
    b.tube([[-1.1, 2.15, -0.1], [1.1, 2.15, -0.1]], 0.025, 6);
    for (const x of [-1.1, 1.1]) b.cyl(x, 0, -0.1, 0.035, 2.18, 6);
    for (let i = 0; i < 7; i++) {
      const x = -0.9 + i * 0.3;
      b.paint([0.4, 0.4, 0.42], M.CHROME, 0.3);
      b.tube([[x, 2.15, -0.1], [x, 2.02, -0.1], [x + 0.04, 1.98, -0.1]], 0.007, 3);
      const l = r.range(0.35, 0.7);
      b.paint([0.55, 0.12, 0.1], M.FOOD, 0.4);
      b.lathe(x, 2.0 - l, -0.1, [[0.001, 0], [0.05, 0.05], [0.09, l * 0.55], [0.05, l * 0.85], [0.015, l]], 9);
      b.paint([0.85, 0.72, 0.62], M.FOOD, 0.5);
      b.ellipsoid(x, 2.0 - l * 0.45, -0.1 + 0.055, 0.05, l * 0.28, 0.04, 7, 5);
    }
    b.paint([0.55, 0.12, 0.1], M.FOOD, 0.4);
    for (let i = 0; i < 6; i++) b.rbox(-0.8 + i * 0.32, 0.98, 0.18, 0.24, 0.09, 0.3, 0.035, 2);
    b.emit([1, 0.5, 0.38], 5, LG.WARM);
    b.ellipsoid(0, 1.96, 0.12, 0.08, 0.075, 0.08, 8, 6);
    b.paint([0.75, 0.05, 0.04], M.PLASTIC, 0.35);
    b.lathe(0, 1.96, 0.12, [[0.22, 0], [0.15, 0.12], [0.001, 0.2]], 12);
  });
  mk(world, 'crabs', { fade: [90, 140] }, (b, r) => {
    crate(b, 0, 0, 0, 0.9, 0.62, [0.1, 0.22, 0.55]);
    for (let i = 0; i < 14; i++) {
      b.push(r.range(-0.34, 0.34), 0.05 + r.range(0, 0.07), r.range(-0.2, 0.2), r.range(0, TAU));
      b.paint([0.16, 0.2, 0.12], M.PLASTIC, 0.25);
      b.ellipsoid(0, 0, 0, 0.085, 0.032, 0.062, 8, 5);
      for (const s of [-1, 1]) {
        for (let k = 0; k < 3; k++) b.tube([[s * 0.06, 0, -0.03 + k * 0.03], [s * 0.13, 0.03, -0.045 + k * 0.045], [s * 0.15, -0.02, -0.05 + k * 0.05]], 0.007, 3);
        b.tube([[s * 0.04, 0, 0.05], [s * 0.09, 0.015, 0.1]], 0.013, 4);
        b.ellipsoid(s * 0.07, 0.016, 0.12, 0.022, 0.014, 0.034, 6, 4);
      }
      b.pop();
    }
  });
  // roast geese and barbecued pork hanging in a lit window
  mk(world, 'geese', { fade: [150, 220] }, (b, r) => {
    b.paint([0.5, 0.52, 0.54], M.CHROME, 0.25);
    b.box(0, 0.72, 0, 2.2, 0.06, 0.55);
    b.box(0, 2.2, 0, 2.2, 0.05, 0.55);
    for (const x of [-1.08, 1.08]) b.box(x, 1.46, 0.24, 0.05, 1.5, 0.05);
    b.tube([[-1.08, 2.0, 0.02], [1.08, 2.0, 0.02]], 0.018, 5);
    for (let i = 0; i < 6; i++) {
      const x = -0.85 + i * 0.34;
      b.paint([0.55, 0.19, 0.03], M.LACQUER, 0.18);
      if (i < 4) {
        b.tube([[x, 1.99, 0.02], [x + 0.015, 1.86, 0.05], [x - 0.02, 1.72, 0.03]], [0.014, 0.03, 0.042], 7);
        b.ellipsoid(x, 1.48, 0.03, 0.14, 0.27, 0.13, 14, 10);
        b.ellipsoid(x - 0.09, 1.44, 0.07, 0.05, 0.17, 0.07, 8, 6);
        b.ellipsoid(x + 0.09, 1.44, 0.07, 0.05, 0.17, 0.07, 8, 6);
        b.ellipsoid(x, 1.18, 0.05, 0.035, 0.07, 0.035, 6, 4);
      } else {
        b.paint([0.45, 0.07, 0.03], M.LACQUER, 0.22);
        for (let k = 0; k < 3; k++) b.tube([[x + (k - 1) * 0.07, 1.99, 0], [x + (k - 1) * 0.085, 1.62, 0.04], [x + (k - 1) * 0.07, 1.34, 0.01]], [0.012, 0.034, 0.028], 6);
      }
    }
    b.emit([1, 0.72, 0.4], 3.5, LG.WARM);
    b.box(0, 2.15, 0.1, 2.0, 0.025, 0.1);
    b.paint([0.55, 0.36, 0.18], M.WOOD, 0.45);
    b.cyl(-0.5, 0.75, 0.03, 0.24, 0.12, 14);
  });
  mk(world, 'driedgoods', { fade: [140, 210] }, (b, r) => {
    for (let row = 0; row < 3; row++) {
      b.paint([0.35, 0.2, 0.1], M.WOOD, 0.55);
      b.box(0, 0.3 + row * 0.42, -row * 0.28, 2.4, 0.04, 0.32);
      for (let i = 0; i < 7; i++) {
        const x = -1.02 + i * 0.34;
        b.paint([0.55, 0.38, 0.16], M.BAMBOO, 0.7);
        b.lathe(x, 0.32 + row * 0.42, -row * 0.28, [[0.001, 0], [0.11, 0], [0.15, 0.14], [0.135, 0.145], [0.001, 0.12]], 10);
        const c = r.pick([[0.55, 0.3, 0.1], [0.75, 0.55, 0.25], [0.3, 0.12, 0.06], [0.82, 0.68, 0.42], [0.2, 0.16, 0.1], [0.6, 0.08, 0.04]]);
        b.paint(c, M.FOOD, 0.65);
        for (let j = 0; j < 12; j++) b.ellipsoid(x + r.range(-0.09, 0.09), 0.46 + row * 0.42 + r.range(0, 0.05), -row * 0.28 + r.range(-0.08, 0.08), 0.035, 0.018, 0.028, 5, 3);
      }
    }
    // big glass jars above
    b.paint([0.35, 0.2, 0.1], M.WOOD, 0.55);
    b.box(0, 1.7, -0.85, 2.4, 0.04, 0.3);
    for (let i = 0; i < 6; i++) {
      b.paint([0.55, 0.4, 0.16], M.GLASS, 0.1);
      b.cyl(-0.95 + i * 0.38, 1.72, -0.85, 0.13, 0.3, 12);
      b.paint([0.65, 0.06, 0.04], M.PLASTIC, 0.35);
      b.cyl(-0.95 + i * 0.38, 2.02, -0.85, 0.1, 0.06, 12);
    }
  });
  mk(world, 'drawers', { fade: [110, 170] }, (b) => {
    b.paint([0.2, 0.08, 0.035], M.WOOD, 0.35);
    b.box(0, 1.15, -0.02, 2.5, 2.3, 0.36);
    for (let i = 0; i < 11; i++) for (let j = 0; j < 9; j++) {
      const x = -1.12 + i * 0.224, y = 0.18 + j * 0.24;
      b.paint([0.3, 0.13, 0.05], M.WOOD, 0.3);
      b.rbox(x, y, 0.17, 0.2, 0.215, 0.04, 0.008, 1);
      b.paint([0.8, 0.6, 0.18], M.GOLD, 0.25);
      b.ellipsoid(x, y, 0.2, 0.018, 0.018, 0.012, 6, 4);
    }
  });
  mk(world, 'ricesacks', { fade: [130, 190] }, (b, r) => {
    const place = (x, y, z, ry) => {
      b.push(x, y, z, ry);
      b.paint([0.72, 0.66, 0.52], M.FABRIC, 0.9);
      b.rbox(0, 0.13, 0, 0.72, 0.26, 0.46, 0.11, 3);
      b.paint([0.62, 0.12, 0.08], M.FABRIC, 0.9);
      b.box(0, 0.265, 0, 0.22, 0.004, 0.3);
      b.paint([0.2, 0.3, 0.55], M.FABRIC, 0.9);
      b.ellipsoid(0, 0.268, 0, 0.07, 0.004, 0.07, 12, 4);
      b.pop();
    };
    place(-0.42, 0, 0, 0.05); place(0.36, 0, 0.02, -0.07); place(-0.05, 0.25, -0.02, 0.03);
    place(0.8, 0, -0.1, 1.3); place(-0.4, 0.25, -0.03, -0.12);
  });
  mk(world, 'crates', { fade: [130, 200] }, (b, r) => {
    for (let k = 0; k < 6; k++) {
      const x = (k % 3) * 0.62 - 0.62, y = Math.floor(k / 3) * 0.34;
      if (k > 2 && r.chance(0.4)) continue;
      crate(b, x + r.range(-0.04, 0.04), y, r.range(-0.05, 0.05), 0.56, 0.4, r.pick([[0.1, 0.25, 0.6], [0.7, 0.4, 0.06], [0.45, 0.32, 0.16], [0.1, 0.4, 0.25]]));
    }
  });
  // folding dai pai dong table, with bowls and a teapot, and four stools
  mk(world, 'table', { fade: [150, 220] }, (b, r) => {
    b.paint([0.55, 0.4, 0.22], M.WOOD, 0.4);
    b.cyl(0, 0.72, 0, 0.52, 0.035, 20);
    b.paint([0.35, 0.36, 0.38], M.STEEL, 0.4);
    for (let i = 0; i < 3; i++) { const a = i * 2.1; b.tube([[Math.cos(a) * 0.38, 0, Math.sin(a) * 0.38], [-Math.cos(a) * 0.15, 0.72, -Math.sin(a) * 0.15]], 0.017, 5); }
    for (let i = 0; i < 4; i++) {
      const a = i * 1.571 + 0.4;
      const x = Math.cos(a) * 0.26, z = Math.sin(a) * 0.26;
      b.paint([0.9, 0.9, 0.86], M.CERAMIC, 0.18);
      b.lathe(x, 0.755, z, [[0.001, 0], [0.04, 0], [0.085, 0.055], [0.075, 0.058], [0.001, 0.03]], 12);
      b.paint(r.pick([[0.8, 0.6, 0.25], [0.55, 0.25, 0.08], [0.3, 0.45, 0.1], [0.85, 0.75, 0.55]]), M.FOOD, 0.4);
      b.ellipsoid(x, 0.795, z, 0.062, 0.022, 0.062, 10, 4);
      b.paint([0.7, 0.55, 0.3], M.WOOD, 0.4);
      b.tube([[x + 0.09, 0.76, z - 0.1], [x + 0.1, 0.76, z + 0.1]], 0.004, 3);
    }
    b.paint([0.85, 0.87, 0.9], M.CERAMIC, 0.15);
    b.ellipsoid(0, 0.825, 0, 0.085, 0.07, 0.085, 12, 8);
    b.tube([[0.07, 0.82, 0], [0.14, 0.86, 0]], 0.014, 5);
    b.tube([[-0.07, 0.86, 0], [-0.13, 0.84, 0], [-0.07, 0.79, 0]], 0.01, 4);
    for (let i = 0; i < 4; i++) {
      const a = i * 1.571 + 0.4;
      const x = Math.cos(a) * 0.82, z = Math.sin(a) * 0.82;
      b.paint(r.chance(0.5) ? [0.75, 0.08, 0.06] : [0.1, 0.25, 0.55], M.PLASTIC, 0.4);
      b.cyl(x, 0.42, z, 0.17, 0.04, 12);
      for (let j = 0; j < 4; j++) { const c = j * 1.571; b.tube([[x + Math.cos(c) * 0.12, 0.42, z + Math.sin(c) * 0.12], [x + Math.cos(c) * 0.18, 0, z + Math.sin(c) * 0.18]], 0.018, 4); }
    }
  });
  mk(world, 'steamers', { fade: [120, 180] }, (b) => {
    for (const [x, z, n] of [[-0.22, 0, 5], [0.22, 0.05, 3]]) {
      for (let i = 0; i < n; i++) {
        b.paint([0.62, 0.44, 0.2], M.BAMBOO, 0.55);
        b.cyl(x, i * 0.1, z, 0.2, 0.085, 18);
        b.paint([0.35, 0.22, 0.09], M.BAMBOO, 0.55);
        b.cyl(x, i * 0.1 + 0.085, z, 0.208, 0.015, 18);
      }
      b.paint([0.66, 0.5, 0.26], M.BAMBOO, 0.55);
      b.lathe(x, n * 0.1, z, [[0.2, 0], [0.16, 0.035], [0.08, 0.055], [0.001, 0.06]], 18);
    }
  });
  mk(world, 'trolley', { fade: [100, 150] }, (b) => {
    b.paint([0.62, 0.64, 0.66], M.CHROME, 0.25);
    for (const y of [0.25, 0.82]) b.box(0, y, 0, 0.8, 0.025, 0.5);
    for (const x of [-0.39, 0.39]) for (const z of [-0.24, 0.24]) b.cyl(x, 0.08, z, 0.016, 0.9, 5);
    b.tube([[-0.39, 0.98, 0.24], [-0.5, 1.02, 0], [-0.39, 0.98, -0.24]], 0.016, 5);
    b.paint([0.05, 0.05, 0.05], M.RUBBER, 0.6);
    for (const x of [-0.36, 0.36]) for (const z of [-0.24, 0.24]) b.ellipsoid(x, 0.07, z, 0.07, 0.07, 0.025, 8, 5);
    for (let i = 0; i < 6; i++) {
      const x = -0.26 + (i % 3) * 0.26, z = i < 3 ? -0.11 : 0.12;
      for (let k = 0; k < 1 + (i % 3); k++) {
        b.paint([0.62, 0.44, 0.2], M.BAMBOO, 0.55);
        b.cyl(x, 0.84 + k * 0.075, z, 0.11, 0.065, 12);
      }
      b.paint([0.95, 0.92, 0.84], M.FOOD, 0.5);
      for (let j = 0; j < 3; j++) b.ellipsoid(x + Math.cos(j * 2.1) * 0.045, 0.845 + (1 + (i % 3)) * 0.075, z + Math.sin(j * 2.1) * 0.045, 0.038, 0.03, 0.038, 8, 5);
    }
  });
  // street food cart with a glowing hood
  mk(world, 'foodcart', { fade: [260, 360] }, (b, r) => {
    b.paint([0.55, 0.58, 0.6], M.STEEL, 0.3);
    b.rbox(0, 0.72, 0, 1.8, 0.62, 0.86, 0.05, 1);
    b.paint([0.06, 0.06, 0.06], M.RUBBER, 0.6);
    for (const x of [-0.65, 0.65]) for (const z of [-0.45, 0.45]) b.ellipsoid(x, 0.24, z, 0.24, 0.24, 0.05, 14, 8);
    b.paint([0.3, 0.31, 0.32], M.STEEL, 0.35);
    for (const x of [-0.86, 0.86]) for (const z of [-0.4, 0.4]) b.cyl(x, 1.03, z, 0.022, 1.15, 6);
    b.paint([0.7, 0.07, 0.05], M.PLASTIC, 0.4);
    b.pushE(0, 2.24, 0.03, 0.08, 0, 0);
    b.box(0, 0, 0, 2.05, 0.07, 1.15);
    b.pop();
    // woks and fishballs
    for (const [x, c] of [[-0.5, [0.85, 0.62, 0.22]], [0.0, [0.55, 0.3, 0.1]], [0.5, [0.92, 0.82, 0.55]]]) {
      b.paint([0.2, 0.21, 0.22], M.STEEL, 0.3);
      b.lathe(x, 1.04, 0, [[0.001, 0], [0.13, 0.015], [0.23, 0.1], [0.215, 0.105], [0.001, 0.04]], 16);
      b.paint(c, M.FOOD, 0.35);
      for (let i = 0; i < 24; i++) { const a = i * 2.4, rr = Math.sqrt(i / 24) * 0.17; b.ellipsoid(x + Math.cos(a) * rr, 1.1 + r.range(0, 0.035), Math.sin(a) * rr, 0.032, 0.032, 0.032, 7, 5); }
    }
    b.emit([1, 0.7, 0.38], 5, LG.WARM);
    b.box(0, 2.16, 0, 1.5, 0.03, 0.12);
  });
  mk(world, 'parasol', { fade: [260, 360], instanceColor: true, doubleSide: true }, (b) => {
    b.paint([0.4, 0.42, 0.44], M.STEEL, 0.4);
    b.cyl(0, 0, 0, 0.03, 2.35, 7);
    const N = 12;
    for (let i = 0; i < N; i++) {
      const a0 = (i / N) * TAU, a1 = ((i + 1) / N) * TAU;
      const p = (a, rr, y) => [Math.cos(a) * rr, y, Math.sin(a) * rr];
      b.paint(i % 2 ? WHITE : [0.88, 0.85, 0.78], M.FABRIC, 0.85);
      b.triFlat([0, 2.5, 0], p(a1, 1.35, 2.12), p(a0, 1.35, 2.12));
      b.quad(p(a0, 1.35, 2.12), p(a1, 1.35, 2.12), p(a1, 1.36, 2.0), p(a0, 1.36, 2.0));
    }
  });
  mk(world, 'fortune', { fade: [130, 200] }, (b) => {
    b.paint([0.65, 0.06, 0.05], M.FABRIC, 0.85);
    b.box(0, 0.62, 0, 1.0, 0.3, 0.7);
    b.paint([0.85, 0.65, 0.18], M.FABRIC, 0.7);
    b.box(0, 0.775, 0, 1.02, 0.015, 0.72);
    b.paint([0.35, 0.2, 0.1], M.WOOD, 0.5);
    for (const x of [-0.44, 0.44]) for (const z of [-0.3, 0.3]) b.cyl(x, 0, z, 0.025, 0.48, 5);
    // a picture card with a hand, and a deck of picture cards
    b.paint([0.92, 0.88, 0.76], M.PAINT, 0.7);
    b.pushE(-0.25, 1.03, -0.2, -0.15, 0, 0);
    b.box(0, 0, 0, 0.38, 0.5, 0.02);
    b.paint([0.62, 0.2, 0.12], M.PAINT, 0.7);
    b.ellipsoid(0, -0.03, 0.015, 0.09, 0.1, 0.006, 12, 6);
    for (let i = 0; i < 4; i++) b.rbox(-0.066 + i * 0.044, 0.11, 0.015, 0.034, 0.12, 0.008, 0.004, 1);
    b.pop();
    b.paint([0.9, 0.9, 0.85], M.PAINT, 0.6);
    for (let i = 0; i < 5; i++) b.box(0.02 + i * 0.06, 0.8 + i * 0.004, 0.14, 0.075, 0.004, 0.13);
    b.emit([1, 0.62, 0.28], 5, LG.WARM);
    b.ellipsoid(0.34, 0.94, -0.14, 0.07, 0.1, 0.07, 10, 7);
    b.paint([0.1, 0.08, 0.06], M.METAL, 0.5);
    b.cyl(0.34, 0.78, -0.14, 0.07, 0.06, 10);
    b.cyl(0.34, 1.04, -0.14, 0.075, 0.035, 10);
  });
  mk(world, 'claypots', { fade: [100, 150] }, (b) => {
    b.paint([0.25, 0.26, 0.27], M.STEEL, 0.4);
    b.box(0, 0.42, 0, 1.5, 0.84, 0.6);
    for (let i = 0; i < 4; i++) {
      const x = -0.54 + i * 0.36;
      b.emit([0.2, 0.45, 1.0], 3, LG.ALWAYS);
      b.cyl(x, 0.84, 0, 0.1, 0.03, 12);
      b.paint([0.35, 0.17, 0.08], M.CERAMIC, 0.45);
      b.lathe(x, 0.87, 0, [[0.001, 0], [0.12, 0.005], [0.16, 0.09], [0.15, 0.11], [0.001, 0.11]], 14);
      b.lathe(x, 0.98, 0, [[0.15, 0], [0.09, 0.04], [0.001, 0.055]], 14);
      b.ellipsoid(x, 1.045, 0, 0.025, 0.018, 0.025, 8, 5);
    }
  });
  mk(world, 'noodlecounter', { fade: [130, 200] }, (b, r) => {
    b.paint([0.45, 0.28, 0.14], M.WOOD, 0.35);
    b.rbox(0, 1.02, 0, 4.2, 0.08, 0.6, 0.02, 1);
    b.paint([0.6, 0.65, 0.6], M.TILE, 0.25);
    b.box(0, 0.5, -0.05, 4.1, 0.98, 0.42);
    for (let i = 0; i < 6; i++) {
      const x = -1.6 + i * 0.64;
      b.paint([0.92, 0.92, 0.9], M.CERAMIC, 0.15);
      b.lathe(x, 1.065, 0.06, [[0.001, 0], [0.05, 0.003], [0.12, 0.08], [0.108, 0.085], [0.001, 0.05]], 14);
      b.paint([0.85, 0.66, 0.28], M.FOOD, 0.3);
      b.ellipsoid(x, 1.12, 0.06, 0.092, 0.028, 0.092, 14, 5);
      b.paint([0.2, 0.42, 0.08], M.LEAF, 0.5);
      b.ellipsoid(x + 0.025, 1.145, 0.04, 0.035, 0.012, 0.02, 6, 3);
      b.paint([0.6, 0.42, 0.2], M.WOOD, 0.4);
      b.tube([[x + 0.13, 1.07, -0.08], [x + 0.16, 1.07, 0.18]], 0.005, 3);
      b.paint([0.75, 0.1, 0.07], M.PLASTIC, 0.35);
      b.cyl(x, 0.44, 0.62, 0.17, 0.05, 14);
      b.paint([0.6, 0.62, 0.64], M.CHROME, 0.3);
      b.cyl(x, 0.0, 0.62, 0.035, 0.44, 8);
    }
    // the great soup pots
    for (const x of [-1.4, -0.5]) {
      b.paint([0.55, 0.57, 0.6], M.STEEL, 0.22);
      b.cyl(x, 0.95, -0.75, 0.34, 0.55, 20);
      b.paint([0.4, 0.42, 0.44], M.STEEL, 0.25);
      b.cyl(x, 1.5, -0.75, 0.355, 0.04, 20);
      b.paint([0.55, 0.45, 0.2], M.FOOD, 0.2);
      b.cyl(x, 1.52, -0.75, 0.31, 0.012, 20);
    }
    b.paint([0.3, 0.32, 0.34], M.STEEL, 0.4);
    b.box(0, 0.45, -0.8, 3.6, 0.9, 0.55);
    b.paint([0.55, 0.57, 0.6], M.STEEL, 0.3);
    b.tube([[0.2, 2.1, -0.95], [1.9, 2.1, -0.95]], 0.02, 5);
    for (let i = 0; i < 5; i++) { b.tube([[0.4 + i * 0.32, 2.1, -0.95], [0.4 + i * 0.32, 1.75, -0.9]], 0.008, 3); b.ellipsoid(0.4 + i * 0.32, 1.7, -0.9, 0.07, 0.05, 0.07, 8, 5); }
  });
  mk(world, 'milktea', { fade: [90, 140] }, (b) => {
    b.paint([0.45, 0.28, 0.14], M.WOOD, 0.35);
    b.rbox(0, 1.0, 0, 2.6, 0.08, 0.65, 0.02, 1);
    b.paint([0.1, 0.32, 0.26], M.TILE, 0.25);
    b.box(0, 0.48, 0, 2.5, 0.96, 0.55);
    // long cloth strainers and tall pots
    for (const x of [-0.85, -0.4]) {
      b.paint([0.6, 0.62, 0.66], M.CHROME, 0.2);
      b.lathe(x, 1.04, 0, [[0.001, 0], [0.12, 0], [0.13, 0.3], [0.07, 0.36], [0.085, 0.4], [0.001, 0.4]], 16);
      b.tube([[x + 0.11, 1.33, 0], [x + 0.24, 1.3, 0], [x + 0.12, 1.1, 0]], 0.012, 5);
    }
    for (let i = 0; i < 4; i++) {
      const x = 0.2 + i * 0.24;
      b.paint([0.93, 0.93, 0.9], M.CERAMIC, 0.12);
      b.lathe(x, 1.045, 0.12, [[0.001, 0], [0.042, 0], [0.055, 0.09], [0.048, 0.092], [0.001, 0.07]], 12);
      b.paint([0.55, 0.3, 0.14], M.FOOD, 0.1);
      b.cyl(x, 1.12, 0.12, 0.046, 0.006, 12);
      b.paint([0.93, 0.93, 0.9], M.CERAMIC, 0.12);
      b.tube([[x + 0.05, 1.12, 0.12], [x + 0.09, 1.1, 0.12], [x + 0.045, 1.07, 0.12]], 0.008, 4);
    }
  });
  mk(world, 'bakery', { fade: [140, 210] }, (b, r) => {
    b.paint([0.42, 0.24, 0.12], M.WOOD, 0.35);
    b.box(0, 0.45, 0, 2.6, 0.9, 0.7);
    for (let s = 0; s < 3; s++) {
      b.paint([0.6, 0.62, 0.64], M.CHROME, 0.25);
      b.box(0, 0.94 + s * 0.3, -s * 0.16, 2.5, 0.025, 0.36);
      for (let i = 0; i < 12; i++) {
        const x = -1.1 + i * 0.2, z = -s * 0.16, y = 0.97 + s * 0.3;
        if (s < 2) { // egg tarts: pastry cup and glossy custard
          b.paint([0.72, 0.45, 0.14], M.FOOD, 0.55);
          b.lathe(x, y, z, [[0.001, 0], [0.045, 0], [0.072, 0.04], [0.058, 0.042], [0.001, 0.032]], 14);
          b.paint([1.0, 0.72, 0.08], M.FOOD, 0.12);
          b.cyl(x, y + 0.032, z, 0.057, 0.008, 14);
        } else {
          b.paint([0.68, 0.38, 0.1], M.FOOD, 0.4);
          b.ellipsoid(x, y + 0.045, z, 0.075, 0.055, 0.075, 12, 8);
          b.paint([0.92, 0.72, 0.35], M.FOOD, 0.6);
          b.ellipsoid(x, y + 0.083, z, 0.055, 0.025, 0.055, 10, 4);
        }
      }
    }
    b.emit([1, 0.68, 0.34], 3.5, LG.WARM);
    b.box(0, 1.95, 0.05, 2.4, 0.03, 0.08);
    b.paint([0.25, 0.26, 0.28], M.STEEL, 0.35);
    b.box(-0.9, 1.0, -0.95, 0.8, 2.0, 0.5);
    b.emit([1, 0.35, 0.05], 3, LG.ALWAYS);
    b.box(-0.9, 1.15, -0.69, 0.5, 0.28, 0.01);
  });
  mk(world, 'waffle', { fade: [100, 150] }, (b) => {
    b.paint([0.55, 0.57, 0.6], M.STEEL, 0.3);
    b.box(0, 0.45, 0, 1.4, 0.9, 0.7);
    for (const x of [-0.4, 0.05]) {
      b.paint([0.12, 0.12, 0.13], M.METAL, 0.35);
      b.cyl(x, 0.92, 0.05, 0.18, 0.05, 18);
      b.emit([1, 0.3, 0.05], 2.5, LG.ALWAYS);
      b.cyl(x, 0.905, 0.05, 0.19, 0.012, 18);
    }
    // egg waffles: sheets of golden bubbles
    for (const [x, y, z, tilt] of [[0.45, 1.05, 0.05, 0.5], [0.5, 1.2, -0.18, 1.1], [-0.4, 0.98, 0.05, 0]]) {
      b.pushE(x, y, z, tilt, 0, 0);
      b.paint([0.9, 0.58, 0.12], M.FOOD, 0.4);
      b.cyl(0, 0, 0, 0.16, 0.012, 18);
      for (let i = 0; i < 19; i++) { const a = i * 2.4, rr = Math.sqrt(i / 19) * 0.135; b.ellipsoid(Math.cos(a) * rr, 0.02, Math.sin(a) * rr, 0.031, 0.026, 0.031, 8, 5); }
      b.pop();
    }
    b.emit([1, 0.72, 0.4], 4, LG.WARM);
    b.ellipsoid(0, 1.9, 0, 0.08, 0.08, 0.08, 8, 6);
    b.paint([0.8, 0.55, 0.1], M.PLASTIC, 0.4);
    b.lathe(0, 1.9, 0, [[0.2, 0], [0.12, 0.12], [0.001, 0.17]], 12);
  });
  mk(world, 'trafficlight', { fade: [200, 300] }, (b) => {
    b.paint([0.2, 0.21, 0.22], M.METAL, 0.45);
    b.cyl(0, 0, 0, 0.07, 3.1, 8);
    b.rbox(0, 3.55, 0.02, 0.34, 0.95, 0.26, 0.06, 2);
    const cols = [[1, 0.08, 0.03], [0.35, 0.22, 0.02], [0.03, 0.25, 0.08]];
    cols.forEach((c, i) => { b.emit(c, i === 0 ? 4 : 1, LG.ALWAYS); b.ellipsoid(0, 3.84 - i * 0.28, 0.155, 0.09, 0.09, 0.03, 12, 6); });
  });
  mk(world, 'watertank', { fade: [500, 700] }, (b) => {
    b.paint([0.55, 0.56, 0.52], M.CONCRETE, 0.8);
    b.cyl(0, 0.8, 0, 1.2, 1.9, 14);
    b.cyl(0, 2.7, 0, 1.22, 0.28, 14, 0.4);
    b.paint([0.3, 0.3, 0.3], M.METAL, 0.6);
    for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.78; b.tube([[Math.cos(a), 0, Math.sin(a)], [Math.cos(a), 0.85, Math.sin(a)]], 0.07, 5); }
    b.tube([[1.2, 0, 0], [1.2, 2.4, 0]], 0.04, 5);
  });
  mk(world, 'chiller', { fade: [420, 600] }, (b) => {
    b.paint([0.62, 0.63, 0.62], M.METAL, 0.45);
    b.rbox(0, 0.8, 0, 3.2, 1.5, 1.8, 0.1, 1);
    b.paint([0.12, 0.13, 0.14], M.METAL, 0.5);
    for (const x of [-0.8, 0.8]) { b.cyl(x, 1.55, 0, 0.68, 0.18, 16); b.paint([0.4, 0.41, 0.42], M.METAL, 0.4); for (let i = 0; i < 4; i++) b.box(x, 1.75, 0, 1.3, 0.03, 0.05); b.paint([0.12, 0.13, 0.14], M.METAL, 0.5); }
    b.paint([0.45, 0.46, 0.47], M.METAL, 0.45);
    b.tube([[1.6, 0.4, 0.5], [2.4, 0.4, 0.5], [2.4, 0.2, -1.2]], 0.14, 8);
  });
  mk(world, 'antenna', { fade: [200, 300], cast: false }, (b) => {
    b.paint([0.4, 0.42, 0.44], M.METAL, 0.45);
    b.cyl(0, 0, 0, 0.04, 3.4, 5, 0.025);
    for (let i = 0; i < 6; i++) b.tube([[-0.5 + i * 0.04, 2.0 + i * 0.25, 0], [0.5 - i * 0.04, 2.0 + i * 0.25, 0]], 0.012, 3);
    b.tube([[0, 3.4, 0], [1.4, 0, 0.8]], 0.006, 3);
  });
  mk(world, 'roofshed', { fade: [420, 600], instanceColor: true }, (b) => {
    b.paint(WHITE, M.CONCRETE, 0.85);
    b.box(0, 1.3, 0, 3.4, 2.6, 2.8);
    b.paint([0.35, 0.36, 0.38], M.METAL, 0.55);
    b.pushE(0, 2.72, 0, 0.1, 0, 0);
    b.box(0, 0, 0, 3.8, 0.1, 3.2);
    b.pop();
    b.paint([0.12, 0.14, 0.16], M.GLASS, 0.15);
    b.box(-0.8, 1.2, 1.41, 0.7, 1.9, 0.04);
  });
  mk(world, 'sunbed_cloth', { sway: true, fade: [200, 300], doubleSide: true }, (b, r) => {
    // rooftop washing lines
    b.paint([0.4, 0.4, 0.4], M.METAL, 0.5);
    for (const x of [-2, 2]) b.tube([[x, -1.7, 0], [x, 0.05, 0]], 0.025, 4);
    b.tube([[-2, 0, 0], [2, 0, 0]], 0.006, 3);
    let x = -1.85;
    while (x < 1.7) {
      const w = r.range(0.25, 0.7), h = r.range(0.4, 1.0);
      b.paint(r.pick([[0.92, 0.92, 0.9], [0.7, 0.12, 0.1], [0.12, 0.2, 0.45], [0.8, 0.72, 0.5], [0.1, 0.4, 0.4]]), M.FABRIC, 0.9);
      b.quad([x, -h, 0.02], [x + w, -h, -0.02], [x + w, 0, 0], [x, 0, 0]);
      x += w + r.range(0.05, 0.2);
    }
  });

  // ---- temple things ----
  mk(world, 'incensecoil', { fade: [180, 260], cast: false }, (b) => {
    // the great hanging coils: a spiral cone of incense with a red tag
    b.paint([0.45, 0.22, 0.08], M.INCENSE, 0.7);
    const pts = [];
    const turns = 11;
    for (let i = 0; i <= turns * 28; i++) {
      const u = i / (turns * 28);
      const a = u * turns * TAU, rr = 0.08 + u * 0.72;
      pts.push([Math.cos(a) * rr, -0.25 - u * 1.15, Math.sin(a) * rr]);
    }
    b.tube(pts, 0.014, 4, false);
    b.paint([0.3, 0.3, 0.28], M.METAL, 0.5);
    b.tube([[0, 0.5, 0], [0, -0.25, 0]], 0.006, 3);
    for (let i = 0; i < 3; i++) { const a = i * 2.1; b.tube([[0, -0.05, 0], [Math.cos(a) * 0.8, -1.4, Math.sin(a) * 0.8]], 0.003, 3); }
    b.paint([0.75, 0.04, 0.03], M.FABRIC, 0.7);
    b.quad([-0.09, -2.0, 0], [0.09, -2.0, 0], [0.09, -1.5, 0], [-0.09, -1.5, 0]);
    b.quad([0.09, -2.0, -0.002], [-0.09, -2.0, -0.002], [-0.09, -1.5, -0.002], [0.09, -1.5, -0.002]);
    b.tube([[0, -1.4, 0], [0, -1.5, 0]], 0.004, 3);
    b.emit([1, 0.28, 0.03], 5, LG.ALWAYS);
    const end = pts[pts.length - 1];
    b.ellipsoid(end[0], end[1], end[2], 0.022, 0.022, 0.022, 6, 4);
  });
  mk(world, 'jossurn', { fade: [200, 300] }, (b, r) => {
    b.paint([0.34, 0.24, 0.1], M.GOLD, 0.42);
    b.lathe(0, 0.35, 0, [[0.001, 0], [0.5, 0.02], [0.82, 0.3], [0.86, 0.55], [0.74, 0.74], [0.84, 0.86], [0.78, 0.88], [0.66, 0.78], [0.001, 0.7]], 28);
    for (let i = 0; i < 3; i++) { const a = i * 2.094; b.tube([[Math.cos(a) * 0.55, 0.45, Math.sin(a) * 0.55], [Math.cos(a) * 0.68, 0, Math.sin(a) * 0.68]], [0.14, 0.09], 8); }
    for (const s of [-1, 1]) b.tube(circlePts(0, 0, 0.18, 0.22, -1.6, 1.6, 10).map(([x, y]) => [s * (0.82 + x), 1.0 + y, 0]), 0.045, 7);
    b.paint([0.55, 0.5, 0.42], M.SOIL, 0.95);
    b.cyl(0, 1.08, 0, 0.7, 0.04, 24);
    for (let i = 0; i < 70; i++) {
      const a = r.range(0, TAU), rr = Math.sqrt(r()) * 0.55, h = r.range(0.35, 0.75);
      const x = Math.cos(a) * rr, z = Math.sin(a) * rr, lx = r.range(-0.07, 0.07), lz = r.range(-0.07, 0.07);
      b.paint([0.55, 0.12, 0.1], M.INCENSE, 0.7);
      b.tube([[x, 1.1, z], [x + lx, 1.1 + h, z + lz]], 0.006, 3, false);
      b.emit([1, 0.3, 0.03], 4, LG.ALWAYS);
      b.ellipsoid(x + lx, 1.11 + h, z + lz, 0.011, 0.013, 0.011, 4, 3);
    }
  });
  mk(world, 'guardlion', { fade: [250, 350] }, (b) => {
    b.paint([0.45, 0.46, 0.43], M.STONE, 0.8);
    b.box(0, 0.35, 0, 0.9, 0.7, 1.1);
    b.ellipsoid(0, 1.05, -0.18, 0.34, 0.4, 0.45, 14, 10);
    b.ellipsoid(0, 1.35, 0.12, 0.28, 0.3, 0.26, 14, 10);
    b.ellipsoid(0, 1.72, 0.2, 0.26, 0.24, 0.24, 14, 10);
    for (let i = 0; i < 18; i++) { const a = (i / 18) * TAU; b.ellipsoid(Math.cos(a) * 0.26, 1.72 + Math.sin(a) * 0.25, 0.14, 0.09, 0.09, 0.08, 7, 5); }
    b.ellipsoid(0, 1.65, 0.42, 0.13, 0.1, 0.1, 10, 7);
    for (const x of [-0.2, 0.2]) { b.tube([[x, 1.25, 0.25], [x, 0.72, 0.42]], [0.12, 0.09], 8); b.ellipsoid(x, 0.74, 0.46, 0.11, 0.08, 0.14, 9, 6); }
    b.ellipsoid(0.2, 0.86, 0.42, 0.16, 0.16, 0.16, 10, 8);
  });

  // ---- construction ----
  mk(world, 'scaffold', { fade: [600, 800], cast: true }, (b, r) => {
    // one bay of lashed bamboo, 2 m wide, 3 m tall, standing proud of the wall
    const pole = (a, c, rad) => { b.paint([r.range(0.55, 0.72), r.range(0.4, 0.5), 0.14], M.BAMBOO, 0.45); b.tube([a, c], rad, 5, false); };
    for (const z of [0.15, 0.75]) pole([0, 0, z], [0.04, 3.05, z], 0.045);
    pole([1.0, 0, 0.78], [0.97, 3.05, 0.78], 0.035);
    for (const y of [0.1, 0.85, 1.6, 2.3]) pole([-0.1, y, 0.8], [2.1, y + r.range(-0.03, 0.03), 0.8], 0.033);
    pole([-0.1, 0.1, 0.17], [2.1, 0.12, 0.17], 0.033);
    pole([0, 0.1, 0.8], [2.0, 3.0, 0.82], 0.028);
    for (const y of [0.1, 1.6]) pole([0, y, 0.1], [0, y, 0.85], 0.03);
    b.paint([0.04, 0.04, 0.05], M.FABRIC, 0.7);
    for (const y of [0.1, 0.85, 1.6, 2.3]) b.ellipsoid(0.01, y, 0.78, 0.07, 0.035, 0.07, 6, 4);
  });
  mk(world, 'plank', { fade: [500, 700] }, (b) => {
    b.paint([0.5, 0.36, 0.18], M.WOOD, 0.7);
    for (let i = 0; i < 3; i++) b.box(0, 0, 0.2 + i * 0.22, 2.0, 0.05, 0.2);
  });
  mk(world, 'netting', { fade: [900, 1100], doubleSide: true }, (b) => {
    // nylon debris netting hung proud of the poles: shallow upright folds, pulled in at the ties
    const n = 24, m = 12;
    const z = (x, y) => 1.12 + (Math.sin(x * Math.PI * 4) * 0.022 + Math.sin(x * Math.PI * 7 + y * 0.9) * 0.01) * (0.35 + 0.65 * Math.abs(Math.sin((y * Math.PI) / 1.5)));
    b.paint([0.07, 0.27, 0.14], M.FABRIC, 0.9);
    const ids = [];
    for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) {
      const x = (i * 2) / n, y = (j * 3) / m, e = 0.01;
      const dx = (z(x + e, y) - z(x - e, y)) / (2 * e), dy = (z(x, y + e) - z(x, y - e)) / (2 * e), l = Math.hypot(dx, dy, 1);
      ids.push(b.vert(x, y, z(x, y), -dx / l, -dy / l, 1 / l));
    }
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) {
      const q = ids[j * (n + 1) + i], t = ids[(j + 1) * (n + 1) + i];
      b.idx.push(q, q + 1, t + 1, q, t + 1, t);
    }
    b.paint([0.025, 0.1, 0.05], M.FABRIC, 0.9);
    for (const y of [0.03, 1.5, 2.97]) b.box(1, y, 1.15, 2.0, 0.035, 0.012);
  });
  mk(world, 'gondola', { fade: [500, 700] }, (b) => {
    b.paint([0.85, 0.62, 0.06], M.METAL, 0.4);
    b.box(0, 0.05, 0, 3.2, 0.08, 0.9);
    for (const x of [-1.55, -0.5, 0.5, 1.55]) for (const z of [-0.42, 0.42]) b.cyl(x, 0.05, z, 0.025, 1.1, 5);
    for (const y of [0.55, 1.15]) b.tube([[-1.55, y, -0.42], [1.55, y, -0.42], [1.55, y, 0.42], [-1.55, y, 0.42], [-1.55, y, -0.42]], 0.028, 5, false);
    b.paint([0.35, 0.36, 0.38], M.METAL, 0.4);
    for (const x of [-1.5, 1.5]) { b.rbox(x, 1.3, 0, 0.28, 0.3, 0.3, 0.05, 1); b.tube([[x, 1.4, 0], [x, 40, 0]], 0.012, 4, false); }
    b.paint([0.15, 0.35, 0.75], M.PLASTIC, 0.35);
    b.cyl(0.3, 0.09, 0.15, 0.16, 0.34, 12);
  });
  mk(world, 'crane', {}, (b) => {
    // tower crane: lattice mast and jib
    const lattice = (from, to, w, n) => {
      const d = [to[0] - from[0], to[1] - from[1], to[2] - from[2]];
      const vertical = Math.abs(d[1]) > Math.abs(d[2]);
      const off = vertical ? [[-w, 0, -w], [w, 0, -w], [w, 0, w], [-w, 0, w]] : [[-w, 0, 0], [w, 0, 0], [0, w * 1.6, 0], [-w, 0, 0]];
      const at = (u, o) => [from[0] + d[0] * u + o[0], from[1] + d[1] * u + o[1], from[2] + d[2] * u + o[2]];
      for (const o of off) b.tube([at(0, o), at(1, o)], 0.09, 4, false);
      for (let i = 0; i < n; i++) for (let k = 0; k < off.length; k++) b.tube([at(i / n, off[k]), at((i + 1) / n, off[(k + 1) % off.length])], 0.045, 3, false);
    };
    b.paint([0.92, 0.62, 0.05], M.METAL, 0.4);
    lattice([0, 0, 0], [0, 40, 0], 0.7, 22);
    lattice([0, 40, -9], [0, 40, 28], 0.6, 20);
    b.tube([[0, 46, 0], [0, 40.9, 27]], 0.05, 4);
    b.tube([[0, 46, 0], [0, 40.9, -8.5]], 0.05, 4);
    b.tube([[0, 40, 0], [0, 46, 0]], 0.14, 6);
    b.paint([0.45, 0.46, 0.46], M.CONCRETE, 0.8);
    b.box(0, 39.4, -8, 2, 1.2, 2.4);
    b.paint([0.15, 0.25, 0.35], M.GLASS, 0.12);
    b.box(0.9, 38.9, 0.6, 1.1, 1.5, 1.3);
    b.paint([0.2, 0.2, 0.2], M.METAL, 0.5);
    b.tube([[0, 40, 19], [0, 24, 19]], 0.02, 3);
    b.emit([1, 0.1, 0.05], 5, LG.NIGHT);
    b.ellipsoid(0, 46.2, 0, 0.2, 0.2, 0.2, 8, 6);
    b.ellipsoid(0, 41.2, 28, 0.2, 0.2, 0.2, 8, 6);
  });
  // a noonday gun: a small naval saluting gun on a wooden carriage
  mk(world, 'noongun', { fade: [300, 450] }, (b) => {
    b.paint([0.3, 0.17, 0.08], M.WOOD, 0.45);
    b.box(0, 0.45, 0, 0.9, 0.28, 1.5);
    b.paint([0.1, 0.11, 0.12], M.METAL, 0.25);
    b.tube([[0, 0.85, -0.6], [0, 0.88, 0.0], [0, 0.92, 0.7], [0, 0.95, 1.35]], [0.2, 0.16, 0.12, 0.13], 14);
    b.ellipsoid(0, 0.85, -0.66, 0.09, 0.09, 0.09, 10, 7);
    b.paint([0.8, 0.58, 0.18], M.GOLD, 0.25);
    for (const [z, rr] of [[-0.5, 0.215], [0.1, 0.17], [1.3, 0.15]]) { b.pushE(0, 0.86 + (z + 0.6) * 0.045, z, Math.PI / 2, 0, 0); b.cyl(0, -0.025, 0, rr, 0.05, 14); b.pop(); }
    b.paint([0.55, 0.06, 0.04], M.LACQUER, 0.4);
    for (const x of [-0.52, 0.52]) for (const z of [-0.42, 0.42]) { b.pushE(x, 0.3, z, 0, 0, Math.PI / 2); b.cyl(0, -0.05, 0, 0.3, 0.1, 16); b.pop(); }
  });
  mk(world, 'hoop', { fade: [300, 450] }, (b) => {
    b.paint([0.2, 0.22, 0.25], M.METAL, 0.45);
    b.tube([[0, 0, -0.5], [0, 2.9, -0.5], [0, 3.15, -0.1]], 0.07, 8);
    b.paint([0.92, 0.92, 0.9], M.PAINT, 0.35);
    b.box(0, 3.35, -0.02, 1.7, 1.05, 0.06);
    b.paint([0.75, 0.15, 0.05], M.PAINT, 0.4);
    b.tube([[-0.3, 3.1, 0.015], [0.3, 3.1, 0.015], [0.3, 3.55, 0.015], [-0.3, 3.55, 0.015], [-0.3, 3.1, 0.015]], 0.025, 4, false);
    b.tube(circlePts(0, 0, 0.23, 0.23).map(([x, z]) => [x, 3.05, z + 0.28]), 0.018, 5, false);
    b.paint([0.9, 0.9, 0.88], M.FABRIC, 0.8);
    for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU, a2 = a + 1.0; b.tube([[Math.cos(a) * 0.23, 3.05, Math.sin(a) * 0.23 + 0.28], [Math.cos(a2) * 0.13, 2.62, Math.sin(a2) * 0.13 + 0.28]], 0.006, 3, false); }
  });
  mk(world, 'erhustool', { fade: [100, 150] }, (b) => {
    b.paint([0.4, 0.22, 0.1], M.WOOD, 0.4);
    b.cyl(0, 0.44, 0, 0.2, 0.05, 14);
    for (let i = 0; i < 4; i++) { const a = i * 1.571; b.tube([[Math.cos(a) * 0.13, 0.44, Math.sin(a) * 0.13], [Math.cos(a) * 0.18, 0, Math.sin(a) * 0.18]], 0.02, 5); }
    // an open instrument case for coins
    b.paint([0.08, 0.05, 0.04], M.FABRIC, 0.8);
    b.box(0, 0.05, 0.75, 0.9, 0.1, 0.36);
    b.paint([0.55, 0.05, 0.07], M.FABRIC, 0.85);
    b.box(0, 0.103, 0.75, 0.82, 0.006, 0.29);
    b.paint([0.85, 0.65, 0.2], M.GOLD, 0.25);
    for (let i = 0; i < 8; i++) b.cyl(-0.3 + i * 0.08, 0.108, 0.72 + (i % 3) * 0.04, 0.018, 0.006, 8);
  });
  // mahjong table with circle and bamboo tiles only
  mk(world, 'mahjong', { fade: [90, 140] }, (b, r) => {
    b.paint([0.04, 0.28, 0.14], M.FABRIC, 0.9);
    b.box(0, 0.76, 0, 0.95, 0.05, 0.95);
    b.paint([0.35, 0.18, 0.08], M.WOOD, 0.35);
    b.box(0, 0.73, 0, 1.03, 0.05, 1.03);
    for (const x of [-0.42, 0.42]) for (const z of [-0.42, 0.42]) b.cyl(x, 0, z, 0.03, 0.72, 6);
    const tile = (x, y, z, ry, face) => {
      b.push(x, y, z, ry);
      b.paint([0.1, 0.5, 0.35], M.PLASTIC, 0.25);
      b.box(0, 0.008, 0, 0.038, 0.016, 0.05);
      b.paint([0.95, 0.93, 0.85], M.PLASTIC, 0.2);
      b.box(0, 0.022, 0, 0.038, 0.012, 0.05);
      if (face === 1) { b.paint([0.1, 0.25, 0.6], M.PLASTIC, 0.3); for (const [px, pz] of [[0, -0.013], [0, 0.013]]) b.cyl(px, 0.028, pz, 0.009, 0.002, 8); }
      if (face === 2) { b.paint([0.08, 0.45, 0.2], M.PLASTIC, 0.3); for (const px of [-0.009, 0.009]) b.box(px, 0.029, 0, 0.005, 0.002, 0.034); }
      b.pop();
    };
    for (let s = 0; s < 4; s++) {
      b.push(0, 0, 0, s * Math.PI / 2);
      for (let i = 0; i < 13; i++) tile(-0.26 + i * 0.042, 0.788, 0.34, 0, 0);
      b.pop();
    }
    for (let i = 0; i < 22; i++) tile(r.range(-0.2, 0.2), 0.788, r.range(-0.2, 0.2), r.range(-0.3, 0.3), 1 + (i % 2));
  });
}
