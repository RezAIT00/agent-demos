// Lanterns, market stalls, fountain, café, bicycle, umbrellas and small things.
import { M, Mesh } from './mesh.js';
import { awning, packRGB, leafQuad } from './buildings.js';
import { v3, lin, TAU, Rand } from '../util.js';

export const LAMP_COLOR = [1.0, 0.54, 0.2];

// the lantern head: four glass panes, iron frame, pitched cap. origin = its floor
function lanternHead(mesh) {
  mesh.use(M.IRON, lin(0x1b1813), 0.34);
  const b = 0.13, t = 0.21, h = 0.42;
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    mesh.tube([[sx * b, 0, sz * b], [sx * t, h, sz * t]], 0.014, 6);
  }
  mesh.cbox(-b - 0.025, -0.04, -b - 0.025, b + 0.025, 0.012, b + 0.025, 0.008);
  mesh.cbox(-t - 0.03, h - 0.012, -t - 0.03, t + 0.03, h + 0.03, t + 0.03, 0.01);
  for (let i = 0; i < 4; i++) {
    mesh.push().rotateY((i * Math.PI) / 2);
    mesh.tube([[-t, h, t], [0, h + 0.2, 0]], 0.012, 5);
    mesh.tube([[-b, 0.2, b + 0.028], [b, 0.2, b + 0.028]], 0.005, 4);
    mesh.pop();
  }
  // cap
  mesh.use(M.METAL, lin(0x22262a), 0.28);
  const cap = [[-t - 0.06, h + 0.02], [t + 0.06, h + 0.02]];
  void cap;
  for (let i = 0; i < 4; i++) {
    mesh.push().rotateY((i * Math.PI) / 2);
    mesh.quad([-t - 0.07, h + 0.015, t + 0.07], [t + 0.07, h + 0.015, t + 0.07], [0.055, h + 0.21, 0.055], [-0.055, h + 0.21, 0.055]);
    mesh.quad([t + 0.07, h + 0.012, t + 0.07], [-t - 0.07, h + 0.012, t + 0.07], [-0.055, h + 0.2, 0.055], [0.055, h + 0.2, 0.055]);
    mesh.pop();
  }
  mesh.use(M.IRON, lin(0x1b1813), 0.34);
  mesh.lathe([[0.07, h + 0.2], [0.075, h + 0.24], [0.035, h + 0.28], [0.05, h + 0.32], [0.012, h + 0.38], [0.0, h + 0.4]], 12);
  // glass panes
  mesh.use(M.LAMPGLASS, LAMP_COLOR, 0.05, 0, 0);
  for (let i = 0; i < 4; i++) {
    mesh.push().rotateY((i * Math.PI) / 2);
    mesh.quad([-b, 0.012, b], [b, 0.012, b], [t, h - 0.015, t], [-t, h - 0.015, t], [[-1, 0], [1, 0], [1, 1], [-1, 1]]);
    mesh.pop();
  }
  // mantle
  mesh.use(M.FLAME, [1.0, 0.72, 0.4], 0.5, 0, 0);
  mesh.sphere([0, 0.2, 0], 0.038, 10, 8, 1.5);
  mesh.use(M.METAL, lin(0x6a5428), 0.3);
  mesh.cylinder(0.012, 0.012, 0.0, 0.16, 8);
  mesh.cylinder(0.04, 0.03, 0.1, 0.15, 10);
}

export function lampPost(ctx, x, z) {
  const { mesh, proxy, lamps } = ctx;
  mesh.push().translate(x, 0, z);
  mesh.use(M.IRON, lin(0x1b1813), 0.34, 0, 2);
  mesh.lathe([[0.24, 0], [0.25, 0.06], [0.19, 0.1], [0.15, 0.4], [0.17, 0.46], [0.1, 0.55], [0.085, 0.95], [0.1, 1.0], [0.065, 1.08], [0.045, 2.75], [0.075, 2.8], [0.045, 2.86], [0.035, 3.12], [0.09, 3.18], [0.035, 3.22]], 14);
  // flutes
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU;
    mesh.tube([[Math.sin(a) * 0.078, 1.1, Math.cos(a) * 0.078], [Math.sin(a) * 0.05, 2.7, Math.cos(a) * 0.05]], 0.007, 4);
  }
  // ladder bar
  mesh.tube([[-0.28, 2.82, 0], [0.28, 2.82, 0]], 0.016, 6);
  mesh.sphere([-0.28, 2.82, 0], 0.03, 8, 6);
  mesh.sphere([0.28, 2.82, 0], 0.03, 8, 6);
  mesh.translate(0, 3.24, 0);
  lanternHead(mesh);
  mesh.pop();
  proxy.use(M.IRON, lin(0x1b1813), 0.4);
  proxy.push().translate(x, 0, z);
  proxy.cylinder(0.12, 0.05, 0, 3.2, 5, false);
  proxy.pop();
  lamps.push({ p: [x, 3.45, z], color: LAMP_COLOR, intensity: 26, kind: 'post' });
}

// wall lantern: wall point (x,y,z), outward normal (nx,nz)
export function wallLamp(ctx, x, y, z, nx, nz, intensity = 17) {
  const { mesh, lamps } = ctx;
  const yaw = Math.atan2(nx, nz);
  mesh.push().translate(x, y, z).rotateY(yaw);
  mesh.use(M.IRON, lin(0x1b1813), 0.34, 0, 4);
  mesh.box(-0.07, -0.3, 0, 0.07, 0.2, 0.03);
  mesh.tube([[0, 0.12, 0.02], [0, 0.16, 0.3], [0, 0.1, 0.55]], 0.018, 8);
  mesh.tube([[0, -0.24, 0.03], [0, -0.1, 0.28], [0, 0.06, 0.4], [0, 0.12, 0.52]], 0.012, 6);
  const sc = [];
  for (let i = 0; i <= 26; i++) {
    const t = i / 26, a = t * TAU * 1.6, r = 0.09 * (1 - t * 0.75);
    sc.push([0, -0.03 + Math.sin(a) * r, 0.17 + Math.cos(a) * r]);
  }
  mesh.tube(sc, 0.008, 5);
  mesh.translate(0, -0.37, 0.55);
  mesh.tube([[0, 0.5, 0], [0, 0.48, 0]], 0.01, 5);
  mesh.scale(0.88);
  lanternHead(mesh);
  mesh.pop();
  lamps.push({ p: [x + nx * 0.55, y - 0.18, z + nz * 0.55], color: LAMP_COLOR, intensity, kind: 'wall' });
}

let fruitCache = null;
function fruitProtos() {
  if (fruitCache) return fruitCache;
  const make = (id, color, profile, stem) => {
    const m = new Mesh(512);
    m.use(M.FRUIT, color, 0.22, id, 0);
    m.lathe(profile, 18);
    m.use(M.WOOD, lin(0x3a2a14), 0.6);
    if (stem) m.tube([[0, profile[profile.length - 1][1] - 0.006, 0], [0.006, profile[profile.length - 1][1] + 0.016, 0.002]], 0.0022, 5);
    return m;
  };
  fruitCache = {
    apple: make(0, lin(0xb01e16), [[0.004, 0.006], [0.022, 0.0], [0.038, 0.014], [0.043, 0.038], [0.038, 0.062], [0.022, 0.075], [0.008, 0.073], [0.002, 0.068]], true),
    green: make(0, lin(0x7a9a20), [[0.004, 0.006], [0.022, 0.0], [0.037, 0.014], [0.041, 0.036], [0.036, 0.06], [0.022, 0.073], [0.008, 0.071], [0.002, 0.066]], true),
    orange: make(2, lin(0xe07410), [[0.002, 0.0], [0.028, 0.006], [0.042, 0.024], [0.044, 0.042], [0.038, 0.064], [0.022, 0.078], [0.002, 0.082]], false),
    pear: make(0, lin(0xb89a24), [[0.004, 0.003], [0.027, 0.0], [0.042, 0.022], [0.04, 0.044], [0.024, 0.07], [0.018, 0.09], [0.013, 0.104], [0.002, 0.109]], true),
    plum: make(3, lin(0x3c1440), [[0.002, 0.0], [0.018, 0.004], [0.027, 0.018], [0.028, 0.032], [0.021, 0.048], [0.002, 0.054]], true),
    lemon: make(2, lin(0xe0c01c), [[0.002, 0.0], [0.01, 0.006], [0.028, 0.022], [0.033, 0.045], [0.027, 0.068], [0.009, 0.084], [0.002, 0.092]], false),
  };
  return fruitCache;
}

function crate(ctx, x, y, z, w, d, h, tilt, fruit, R) {
  const { mesh } = ctx;
  mesh.push().translate(x, y, z).rotateX(tilt);
  const wood = lin(0x8a6234);
  mesh.use(M.WOOD, v3.mul(wood, R.range(0.8, 1.15)), 0.5, 0, R.f() * 90);
  mesh.box(-w / 2, 0, -d / 2, w / 2, 0.015, d / 2);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) mesh.cbox(sx * w / 2 - 0.02, 0, sz * d / 2 - 0.02, sx * w / 2 + 0.02, h + 0.01, sz * d / 2 + 0.02, 0.005);
  for (let k = 0; k < 2; k++) {
    const yy = 0.012 + k * (h * 0.52);
    mesh.use(M.WOOD, v3.mul(wood, R.range(0.75, 1.15)), 0.5, 0, R.f() * 90);
    mesh.box(-w / 2, yy, d / 2 - 0.008, w / 2, yy + h * 0.4, d / 2 + 0.008);
    mesh.box(-w / 2, yy, -d / 2 - 0.008, w / 2, yy + h * 0.4, -d / 2 + 0.008);
    mesh.box(-w / 2 - 0.008, yy, -d / 2, -w / 2 + 0.008, yy + h * 0.4, d / 2);
    mesh.box(w / 2 - 0.008, yy, -d / 2, w / 2 + 0.008, yy + h * 0.4, d / 2);
  }
  if (fruit) {
    const proto = fruitProtos()[fruit];
    const s = fruit === 'plum' ? 0.056 : 0.084;
    const nx = Math.floor((w - 0.02) / s), nz = Math.floor((d - 0.02) / s);
    for (let layer = 0; layer < 3; layer++) {
      for (let i = 0; i < nx - layer; i++) {
        for (let j = 0; j < nz - layer; j++) {
          const px = -w / 2 + 0.01 + s * (i + 0.5 + layer * 0.5) + R.range(-0.008, 0.008);
          const pz = -d / 2 + 0.01 + s * (j + 0.5 + layer * 0.5) + R.range(-0.008, 0.008);
          mesh.push().translate(px, h - 0.07 + layer * s * 0.68 + R.range(-0.006, 0.006), pz).rotateY(R.f() * TAU).rotateX(R.range(-0.5, 0.5)).scale(R.range(0.88, 1.08));
          const sh = R.range(0.8, 1.2);
          mesh.append(proto, [Math.sqrt(sh), Math.sqrt(sh * R.range(0.9, 1.1)), Math.sqrt(sh)]);
          mesh.pop();
        }
      }
    }
  }
  mesh.pop();
}

/** Market stall facing +z. */
export function stall(ctx, x, z, yaw, colA, colB, seed) {
  const { mesh, proxy, lamps } = ctx;
  const R = new Rand(seed);
  mesh.push().translate(x, 0, z).rotateY(yaw);
  proxy.push().translate(x, 0, z).rotateY(yaw);
  const w = 2.9, d = 1.5;
  mesh.use(M.WOOD, lin(0x5a4026), 0.45, 0, seed);
  for (const sx of [-1, 1]) {
    mesh.cbox(sx * w / 2 - 0.045, 0, -d / 2 - 0.045, sx * w / 2 + 0.045, 2.55, -d / 2 + 0.045, 0.012);
    mesh.cbox(sx * w / 2 - 0.045, 0, d / 2 - 0.045, sx * w / 2 + 0.045, 2.2, d / 2 + 0.045, 0.012);
    mesh.tube([[sx * w / 2, 2.55, -d / 2], [sx * w / 2, 2.2, d / 2], [sx * w / 2, 2.0, d / 2 + 0.55]], 0.03, 6);
  }
  mesh.tube([[-w / 2, 2.55, -d / 2], [w / 2, 2.55, -d / 2]], 0.032, 6);
  mesh.tube([[-w / 2, 2.2, d / 2], [w / 2, 2.2, d / 2]], 0.032, 6);
  // roof canvas
  const ctx2 = { ...ctx, mesh, proxy };
  mesh.push().translate(0, 0, -d / 2 - 0.15);
  proxy.push().translate(0, 0, -d / 2 - 0.15);
  awning(ctx2, 0, 2.63, w + 0.3, d + 0.75, 0.55, colA, colB);
  mesh.pop();
  proxy.pop();
  // counter
  mesh.use(M.WOOD, lin(0x6e4e2c), 0.35, 0, seed + 3);
  for (let i = 0; i < 6; i++) mesh.cbox(-w / 2 + 0.06, 0.82, -0.28 + i * 0.17, w / 2 - 0.06, 0.865, -0.12 + i * 0.17, 0.008);
  for (const sx of [-1, 1]) for (const sz of [-0.2, 0.65]) mesh.cbox(sx * (w / 2 - 0.2) - 0.035, 0, sz - 0.035, sx * (w / 2 - 0.2) + 0.035, 0.82, sz + 0.035, 0.008);
  // apron cloth with folds
  mesh.use(M.CANVAS, v3.mul(colA, 0.8), 0.75, packRGB(v3.mul(colB, 0.8)), seed);
  mesh.surface((u, v) => [-w / 2 + 0.06 + u * (w - 0.12), 0.82 - v * 0.6, 0.74 + Math.sin(u * 38 + Math.sin(u * 7) * 2) * 0.025 * v], 80, 8, [w, 0.6], true);
  const kinds = ['apple', 'orange', 'pear', 'green', 'plum', 'lemon'];
  for (let i = 0; i < 4; i++) crate(ctx, -1.05 + i * 0.7, 0.87, 0.42 + R.range(-0.03, 0.03), 0.62, 0.44, 0.17, 0.16, R.pick(kinds), R);
  for (let i = 0; i < 3; i++) crate(ctx, -0.75 + i * 0.72, 0.87, -0.12, 0.6, 0.4, 0.17, 0.05, R.pick(kinds), R);
  crate(ctx, -1.0 + R.range(-0.1, 0.1), 0.0, 1.05, 0.6, 0.45, 0.3, 0, R.pick(kinds), R);
  crate(ctx, 0.9, 0.0, 1.0, 0.6, 0.45, 0.3, 0, null, R);
  crate(ctx, 0.92, 0.31, 1.02, 0.6, 0.45, 0.3, 0, R.pick(kinds), R);
  // oiled tarpaulin pulled half over the back row
  mesh.use(M.CANVAS, lin(R.pick([0x4a5240, 0x6a5a40, 0x3c4650])), 0.3, -1, seed + 9);
  mesh.surface((u, v) => {
    const px = -1.45 + u * 1.3;
    const pz = -0.4 + v * 0.75;
    const heap = Math.exp(-((px + 0.75) ** 2) * 6 - (pz + 0.1) ** 2 * 14) * 0.17;
    const fold = Math.sin(px * 21 + pz * 9) * 0.012 + Math.sin(px * 9 - pz * 27) * 0.009;
    const edge = Math.max(0, v - 0.75) * 0.4 + Math.max(0, 0.12 - u) * 1.4;
    return [px, 1.04 + heap + fold - edge, pz];
  }, 50, 30, [1.3, 0.75], true);
  // sacks
  for (const [sx, sz] of [[-1.7, 0.3], [-1.62, 0.85]]) {
    mesh.use(M.CANVAS, lin(0x8a7450), 0.8, -1, 4);
    mesh.push().translate(sx, 0, sz);
    mesh.lathe([[0.18, 0], [0.24, 0.12], [0.23, 0.34], [0.14, 0.48], [0.08, 0.52], [0.12, 0.6], [0.02, 0.62]], 16);
    mesh.pop();
  }
  // hanging lantern
  mesh.use(M.IRON, lin(0x1b1813), 0.35);
  mesh.tube([[0.55, 2.28, 0.55], [0.55, 2.02, 0.55]], 0.006, 5);
  mesh.push().translate(0.55, 1.79, 0.55).scale(0.5);
  lanternHead(mesh);
  mesh.pop();
  proxy.use(M.WOOD, lin(0x5a4026), 0.5);
  proxy.box(-w / 2 + 0.06, 0, -0.3, w / 2 - 0.06, 0.9, 0.75);
  mesh.pop();
  proxy.pop();
  const c = Math.cos(yaw), s = Math.sin(yaw);
  lamps.push({ p: [x + 0.55 * c + 0.55 * s, 1.9, z - 0.55 * s + 0.55 * c], color: [1.0, 0.6, 0.26], intensity: 5.5, kind: 'stall' });
}

export function fountain(ctx, x, z) {
  const { mesh, proxy } = ctx;
  const R = new Rand(3);
  mesh.push().translate(x, 0, z);
  proxy.push().translate(x, 0, z);
  const st = lin(0x8f8878);
  mesh.use(M.STONE, v3.mul(st, 0.75), 0.4, 0, 1);
  mesh.lathe([[2.75, 0], [2.75, 0.16], [2.5, 0.18]], 8);
  mesh.use(M.STONE, st, 0.5, 0, 2);
  mesh.lathe([[2.2, 0.17], [2.28, 0.25], [2.16, 0.32], [2.16, 0.62], [2.3, 0.68], [2.34, 0.8], [2.2, 0.84], [2.02, 0.82], [1.98, 0.72], [1.98, 0.3]], 8);
  for (let k = 0; k < 8; k++) {
    const a = ((k + 0.5) / 8) * TAU;
    mesh.push().rotateY(a).translate(0, 0, 2.02);
    mesh.cbox(-0.5, 0.36, 0, 0.5, 0.58, 0.05, 0.03);
    mesh.sphere([0, 0.47, 0.05], 0.07, 12, 8, 1);
    mesh.pop();
    mesh.push().rotateY((k / 8) * TAU).translate(0, 0, 2.2);
    mesh.cbox(-0.09, 0.17, -0.05, 0.09, 0.66, 0.1, 0.025);
    mesh.pop();
  }
  mesh.use(M.WATER, lin(0x0c1416), 0.02, 1, 0);
  const wc = mesh.vert([0, 0.66, 0], [0, 1, 0], 0, 0);
  const wr = [];
  for (let k = 0; k <= 48; k++) { const a = (k / 48) * TAU; wr.push(mesh.vert([Math.sin(a) * 2.0, 0.66, Math.cos(a) * 2.0], [0, 1, 0], Math.sin(a) * 2, Math.cos(a) * 2)); }
  for (let k = 0; k < 48; k++) mesh.tri(wc, wr[k], wr[k + 1]);
  mesh.use(M.STONE, st, 0.45, 0, 5);
  mesh.lathe([[0.52, 0.3], [0.5, 0.75], [0.34, 0.9], [0.24, 1.5], [0.3, 1.62], [0.22, 1.72], [0.2, 2.0], [0.36, 2.1], [0.78, 2.22], [0.86, 2.34], [0.78, 2.38], [0.7, 2.3]], 24);
  mesh.use(M.WATER, lin(0x0c1416), 0.02, 1, 1);
  mesh.cylinder(0.72, 0.72, 2.3, 2.325, 32);
  mesh.use(M.STONE, st, 0.45, 0, 6);
  mesh.lathe([[0.2, 2.3], [0.16, 2.5], [0.1, 2.9], [0.2, 3.0], [0.12, 3.1]], 20);
  // a stone pinecone finial
  for (let ringI = 0; ringI < 7; ringI++) {
    const y = 3.1 + ringI * 0.055, r = 0.15 * Math.sin(((ringI + 1.2) / 8.4) * Math.PI);
    const n = 11;
    for (let k = 0; k < n; k++) {
      const a = (k / n) * TAU + ringI * 0.29;
      mesh.sphere([Math.sin(a) * r, y, Math.cos(a) * r], 0.036, 8, 6, 1.25);
    }
  }
  mesh.sphere([0, 3.5, 0], 0.035, 8, 6, 1.6);
  // spouts
  mesh.use(M.COPPER, lin(0x5a8a74), 0.3, 0, 11);
  const spouts = [];
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * TAU + 0.3;
    const d = [Math.sin(a), 0, Math.cos(a)];
    mesh.tube([[d[0] * 0.22, 1.9, d[2] * 0.22], [d[0] * 0.38, 1.92, d[2] * 0.38], [d[0] * 0.46, 1.88, d[2] * 0.46]], 0.032, 8);
    mesh.sphere([d[0] * 0.23, 1.9, d[2] * 0.23], 0.09, 12, 8);
    spouts.push({ p: [x + d[0] * 0.47, 1.875, z + d[2] * 0.47], v: [d[0] * 2.1, 0.5, d[2] * 2.1], floor: 0.66 });
  }
  // moss at the waterline and in the joints
  for (let i = 0; i < 2600; i++) {
    const a = R.f() * TAU;
    const rr = R.chance(0.6) ? 2.18 + R.f() * 0.03 : 2.52 + R.f() * 0.2;
    const y = rr > 2.4 ? 0.175 : 0.17 + Math.pow(R.f(), 3) * 0.17;
    mesh.use(M.MOSS, lin(R.pick([0x2c3c10, 0x3a4a14, 0x22300c])), 0.7, 0, i);
    leafQuad(mesh, [Math.sin(a) * rr, y, Math.cos(a) * rr], R, 0.012);
  }
  proxy.use(M.STONE, st, 0.5);
  proxy.cylinder(2.3, 2.3, 0, 0.82, 8, false);
  proxy.lathe([[0.5, 0.3], [0.2, 2.0], [0.82, 2.3], [0.1, 2.9], [0.15, 3.3]], 8);
  mesh.pop();
  proxy.pop();
  return spouts;
}

export function cafeChair(mesh, wood) {
  mesh.use(M.WOOD, wood, 0.3, 1, 7);
  const seat = [];
  for (let k = 0; k <= 20; k++) { const a = (k / 20) * TAU; seat.push([Math.sin(a) * 0.2, 0.455, Math.cos(a) * 0.2]); }
  mesh.tube(seat, 0.019, 8, false);
  mesh.cylinder(0.185, 0.185, 0.448, 0.462, 20, true, true);
  for (const sx of [-1, 1]) {
    mesh.tube([[sx * 0.15, 0.45, 0.12], [sx * 0.17, 0.23, 0.15], [sx * 0.19, 0, 0.17]], 0.018, 8);
    mesh.tube([[sx * 0.2, 0, -0.2], [sx * 0.165, 0.3, -0.155], [sx * 0.16, 0.5, -0.14], [sx * 0.17, 0.75, -0.18], [sx * 0.13, 0.9, -0.2], [0, 0.94, -0.21]], 0.019, 8);
  }
  const hoop = [];
  for (let k = 0; k <= 16; k++) { const a = Math.PI * (k / 16); hoop.push([Math.cos(a) * 0.09, 0.62 + Math.sin(a) * 0.2, -0.17]); }
  mesh.tube([[0.09, 0.46, -0.15], ...hoop, [-0.09, 0.46, -0.15]], 0.012, 6);
  const brace = [];
  for (let k = 0; k <= 20; k++) { const a = (k / 20) * TAU; brace.push([Math.sin(a) * 0.15, 0.2, Math.cos(a) * 0.14]); }
  mesh.tube(brace, 0.01, 6, false);
}

export function cafeTable(ctx, x, z, seed) {
  const { mesh, proxy } = ctx;
  const R = new Rand(seed);
  mesh.push().translate(x, 0, z);
  mesh.use(M.IRON, lin(0x1c1914), 0.34);
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * TAU + seed;
    mesh.tube([[Math.sin(a) * 0.27, 0.015, Math.cos(a) * 0.27], [Math.sin(a) * 0.14, 0.05, Math.cos(a) * 0.14], [0, 0.2, 0]], 0.018, 8);
  }
  mesh.lathe([[0.045, 0.15], [0.03, 0.25], [0.025, 0.68], [0.05, 0.71]], 12);
  mesh.use(M.STONE, lin(0xb8b2a8), 0.06, 1, seed);
  mesh.cylinder(0.34, 0.34, 0.71, 0.74, 36, true, true);
  mesh.use(M.GILT, lin(0x8a6a2c), 0.25);
  const rim = [];
  for (let k = 0; k <= 36; k++) { const a = (k / 36) * TAU; rim.push([Math.sin(a) * 0.342, 0.725, Math.cos(a) * 0.342]); }
  mesh.tube(rim, 0.012, 6, false);
  // cup, saucer, spoon, glass
  mesh.push().translate(R.range(-0.12, 0.05), 0.74, R.range(-0.1, 0.12));
  mesh.use(M.CERAMIC, lin(0xe6e0d4), 0.08);
  mesh.lathe([[0.0, 0.0], [0.065, 0.004], [0.07, 0.012], [0.04, 0.012]], 24);
  mesh.lathe([[0.025, 0.012], [0.036, 0.03], [0.042, 0.075], [0.038, 0.075], [0.033, 0.035]], 24);
  const h = [];
  for (let k = 0; k <= 10; k++) { const a = -1.4 + (k / 10) * 2.8; h.push([0.04 + Math.cos(a) * 0.016, 0.046 + Math.sin(a) * 0.02, 0]); }
  mesh.tube(h, 0.0045, 6);
  mesh.use(M.WATER, lin(0x1c0e06), 0.03, 2, 0);
  mesh.cylinder(0.037, 0.037, 0.062, 0.064, 20);
  mesh.pop();
  mesh.push().translate(0.14, 0.74, -0.05);
  mesh.use(M.GLASS, lin(0xf0f4f4), 0.02);
  mesh.lathe([[0.03, 0.002], [0.036, 0.11], [0.034, 0.112], [0.029, 0.01]], 20);
  mesh.pop();
  mesh.pop();
  proxy.use(M.IRON, lin(0x2a251e), 0.4);
  proxy.push().translate(x, 0, z);
  proxy.cylinder(0.34, 0.34, 0.71, 0.74, 8, true);
  proxy.pop();
}

export function bicycle(ctx, x, z, yaw) {
  const { mesh, proxy } = ctx;
  mesh.push().translate(x, 0, z).rotateY(yaw);
  const rW = 0.34;
  const front = [0, rW, 0.56], rear = [0, rW, -0.52];
  for (const c of [front, rear]) {
    const tyre = [], rim = [];
    for (let k = 0; k <= 56; k++) {
      const a = (k / 56) * TAU;
      tyre.push([0, c[1] + Math.cos(a) * (rW - 0.018), c[2] + Math.sin(a) * (rW - 0.018)]);
      rim.push([0, c[1] + Math.cos(a) * (rW - 0.045), c[2] + Math.sin(a) * (rW - 0.045)]);
    }
    mesh.use(M.RUBBER, lin(0x0e0e0e), 0.35);
    mesh.tube(tyre, 0.019, 10, false);
    mesh.use(M.METAL, lin(0x9aa0a6), 0.12, 1);
    mesh.tube(rim, 0.01, 8, false);
    for (let k = 0; k < 32; k++) {
      const a = (k / 32) * TAU, a2 = a + (k % 2 ? 0.5 : -0.5);
      mesh.tube([[k % 2 ? 0.025 : -0.025, c[1] + Math.cos(a2) * 0.025, c[2] + Math.sin(a2) * 0.025], [0, c[1] + Math.cos(a) * (rW - 0.045), c[2] + Math.sin(a) * (rW - 0.045)]], 0.0016, 3, false);
    }
    mesh.tube([[-0.05, c[1], c[2]], [0.05, c[1], c[2]]], 0.016, 8);
    // mudguard
    mesh.use(M.METAL, lin(0x14241c), 0.14);
    const mg = [];
    const a0 = c === front ? -0.5 : -1.9, a1 = c === front ? 1.7 : 0.9;
    for (let k = 0; k <= 24; k++) {
      const a = a0 + ((a1 - a0) * k) / 24;
      mg.push([0, c[1] + Math.cos(a) * (rW + 0.018), c[2] + Math.sin(a) * (rW + 0.018)]);
    }
    mesh.tube(mg, 0.024, 8);
  }
  const bb = [0, 0.3, -0.07], seat = [0, 0.8, -0.22], headT = [0, 0.78, 0.37], headB = [0, 0.64, 0.42];
  mesh.use(M.METAL, lin(0x16382a), 0.13, 0, 3);
  mesh.tube([bb, seat], 0.019, 10);
  mesh.tube([seat, headT], 0.016, 10);
  mesh.tube([bb, headB], 0.02, 10);
  mesh.tube([headB, headT, [0, 0.86, 0.345]], 0.022, 10);
  for (const sx of [-1, 1]) {
    mesh.tube([[sx * 0.04, rear[1], rear[2]], [sx * 0.03, bb[1], bb[2]]], 0.011, 6);
    mesh.tube([[sx * 0.04, rear[1], rear[2]], [sx * 0.015, seat[1] - 0.04, seat[2] + 0.01]], 0.01, 6);
    mesh.tube([[sx * 0.02, headB[1], headB[2]], [sx * 0.045, 0.5, 0.48], [sx * 0.045, front[1], front[2]]], 0.012, 8);
  }
  mesh.tube([seat, [0, 0.88, -0.245]], 0.012, 8);
  mesh.use(M.LEATHER, lin(0x3a1e10), 0.3);
  mesh.push().translate(0, 0.9, -0.25).scale(1, 0.45, 1);
  mesh.sphere([0, 0, -0.03], 0.075, 16, 10);
  mesh.tube([[0, 0, -0.02], [0, 0.005, 0.13]], (t) => 0.055 * (1 - t * 0.65), 12);
  mesh.pop();
  mesh.use(M.METAL, lin(0xa8aeb4), 0.1, 1);
  mesh.tube([[0, 0.86, 0.345], [0, 0.97, 0.37], [0, 0.99, 0.42]], 0.012, 8);
  mesh.tube([[-0.28, 0.99, 0.36], [-0.2, 1.0, 0.43], [0, 0.99, 0.43], [0.2, 1.0, 0.43], [0.28, 0.99, 0.36]], 0.011, 8);
  mesh.use(M.LEATHER, lin(0x3a1e10), 0.35);
  for (const sx of [-1, 1]) mesh.tube([[sx * 0.285, 0.988, 0.355], [sx * 0.3, 0.98, 0.27]], 0.018, 10);
  // chainset and chain
  mesh.use(M.METAL, lin(0x8a8e92), 0.18, 1);
  const cs = [];
  for (let k = 0; k <= 32; k++) { const a = (k / 32) * TAU; cs.push([-0.045, bb[1] + Math.cos(a) * 0.09, bb[2] + Math.sin(a) * 0.09]); }
  mesh.tube(cs, 0.006, 5, false);
  mesh.tube([[-0.048, bb[1] + 0.09, bb[2]], [-0.048, rear[1] + 0.04, rear[2]]], 0.005, 4);
  mesh.tube([[-0.048, bb[1] - 0.09, bb[2]], [-0.048, rear[1] - 0.04, rear[2]]], 0.005, 4);
  for (const s of [-1, 1]) {
    const e = [s * 0.09, bb[1] - s * 0.13, bb[2] + s * 0.06];
    mesh.tube([[s * 0.06, bb[1], bb[2]], e], 0.01, 6);
    mesh.box(e[0] - 0.05, e[1] - 0.012, e[2] - 0.03, e[0] + 0.05, e[1] + 0.012, e[2] + 0.03);
  }
  // dynamo on the fork, wire, and the lamp it feeds
  mesh.use(M.METAL, lin(0x8a8e92), 0.15, 1);
  mesh.tube([[0.07, 0.56, 0.45], [0.075, 0.47, 0.465]], 0.022, 10);
  mesh.use(M.IRON, lin(0x0a0a0a), 0.5);
  mesh.tube([[0.075, 0.57, 0.45], [0.04, 0.66, 0.46], [0.01, 0.72, 0.47]], 0.004, 4);
  mesh.use(M.METAL, lin(0xb0b6bc), 0.08, 1);
  mesh.push().translate(0, 0.72, 0.5).rotateX(Math.PI / 2);
  mesh.lathe([[0.0, -0.07], [0.028, -0.055], [0.05, -0.015], [0.058, 0.025], [0.052, 0.028]], 20);
  mesh.use(M.FLAME, [1.0, 0.86, 0.58], 0.4);
  mesh.cylinder(0.05, 0.05, 0.018, 0.022, 20);
  mesh.pop();
  // red tail reflector
  mesh.use(M.FLAME, [0.5, 0.01, 0.0], 0.4, 1);
  mesh.sphere([0, 0.6, -0.88], 0.025, 10, 8);
  mesh.pop();
  proxy.push().translate(x, 0, z).rotateY(yaw);
  proxy.use(M.METAL, lin(0x16382a), 0.3);
  proxy.box(-0.02, 0.2, -0.55, 0.02, 0.8, 0.6);
  proxy.pop();
  const c = Math.cos(yaw), s = Math.sin(yaw);
  return { lamp: [x + 0.58 * s, 0.72, z + 0.58 * c], dir: v3.norm([s, -0.16, c]) };
}

/** Umbrella: canopy centred at `top`, shaft reaching down to `grip`. */
export function umbrella(ctx, top, grip, r, color, seed) {
  const { mesh, proxy, drips } = ctx;
  const R = new Rand(seed);
  const axis = v3.norm(v3.sub(top, grip));
  const e1 = v3.norm(v3.cross(axis, [0, 0, 1]));
  const e2 = v3.cross(e1, axis);
  const ribs = 8;
  const dome = (a, t) => {
    // t: 0 at the crown, 1 at the rim; sag between ribs
    const k = (a / TAU) * ribs;
    const sag = Math.sin((k - Math.floor(k)) * Math.PI);
    const rr = r * Math.sin(t * 1.25) / Math.sin(1.25) * (1 - 0.055 * sag * t);
    const drop = r * 0.5 * (1 - Math.cos(t * 1.25)) / (1 - Math.cos(1.25)) * 0.82 + sag * t * t * 0.02;
    return v3.add(v3.add(top, v3.mul(axis, -drop)), v3.add(v3.mul(e1, Math.cos(a) * rr), v3.mul(e2, Math.sin(a) * rr)));
  };
  mesh.use(M.UMBRELLA, color, 0.28, 0, seed);
  mesh.surface((u, v) => dome(u * TAU, Math.max(0.001, v)), ribs * 10, 14, [TAU * r * 0.8, r], true);
  mesh.use(M.UMBRELLA, v3.mul(color, 0.8), 0.5, 1, seed);
  mesh.surface((u, v) => v3.add(dome(u * TAU, Math.max(0.001, v)), v3.mul(axis, -0.004)), ribs * 10, 14, [TAU * r * 0.8, r], false);
  mesh.use(M.METAL, lin(0x30343a), 0.2, 1);
  mesh.tube([v3.add(top, v3.mul(axis, 0.07)), grip], 0.009, 8);
  for (let k = 0; k < ribs; k++) {
    const a = (k / ribs) * TAU;
    const pts = [];
    for (let i = 0; i <= 10; i++) pts.push(v3.add(dome(a, Math.max(0.02, i / 10)), v3.mul(axis, -0.011)));
    mesh.tube(pts, 0.0035, 5);
    const tip = dome(a, 1);
    mesh.sphere(tip, 0.008, 8, 6);
    drips.push({ p: [tip[0], tip[1] - 0.01, tip[2]], seed: seed * 13 + k, floor: 0 });
    // beads along the rib
    mesh.use(M.GLASS, lin(0xffffff), 0.02);
    for (let i = 0; i < 6; i++) {
      const t = R.range(0.3, 1);
      const p = v3.add(dome(a + R.range(-0.04, 0.04), t), v3.mul(axis, 0.0035));
      mesh.sphere(p, R.range(0.0025, 0.0055), 8, 6);
    }
    mesh.use(M.METAL, lin(0x30343a), 0.2, 1);
  }
  // drops standing on the cloth
  mesh.use(M.GLASS, lin(0xffffff), 0.02);
  for (let i = 0; i < 260; i++) {
    const p = v3.add(dome(R.f() * TAU, Math.sqrt(R.f())), v3.mul(axis, 0.0016));
    mesh.sphere(p, R.range(0.0016, 0.004), 6, 4);
  }
  mesh.use(M.WOOD, lin(0x4a2a16), 0.25);
  const g = grip;
  mesh.tube([g, [g[0], g[1] - 0.09, g[2]], [g[0] + 0.02, g[1] - 0.125, g[2]], [g[0] + 0.055, g[1] - 0.105, g[2]]], 0.015, 10);
  proxy.use(M.UMBRELLA, color, 0.4);
  const seg = 8;
  for (let k = 0; k < seg; k++) {
    proxy.triangle(dome((k / seg) * TAU, 1), dome(0, 0), dome(((k + 1) / seg) * TAU, 1));
  }
}

export function barrel(ctx, x, z, seed) {
  const { mesh, proxy } = ctx;
  const R = new Rand(seed);
  mesh.push().translate(x, 0, z).rotateY(R.f() * TAU);
  const n = 20;
  for (let k = 0; k < n; k++) {
    mesh.use(M.WOOD, v3.mul(lin(0x6a4628), R.range(0.75, 1.2)), 0.35, 0, k + seed);
    mesh.lathe([[0.29, 0], [0.34, 0.2], [0.36, 0.42], [0.34, 0.64], [0.29, 0.86]], 2, (k / n) * TAU + 0.008, ((k + 1) / n) * TAU - 0.008);
  }
  mesh.use(M.IRON, lin(0x241c16), 0.4);
  for (const [y, r] of [[0.07, 0.31], [0.27, 0.352], [0.59, 0.352], [0.79, 0.31]]) mesh.lathe([[r, y - 0.025], [r + 0.012, y], [r, y + 0.025]], 28);
  mesh.use(M.WATER, lin(0x0a0e10), 0.02, 3, seed);
  mesh.cylinder(0.28, 0.28, 0.8, 0.815, 28);
  mesh.pop();
  proxy.use(M.WOOD, lin(0x5a3a20), 0.5);
  proxy.push().translate(x, 0, z);
  proxy.cylinder(0.35, 0.35, 0, 0.86, 7, true);
  proxy.pop();
}

export function bench(ctx, x, z, yaw) {
  const { mesh, proxy } = ctx;
  mesh.push().translate(x, 0, z).rotateY(yaw);
  mesh.use(M.WOOD, lin(0x5a3c22), 0.3, 0, 5);
  for (let i = 0; i < 3; i++) mesh.cbox(-0.85, 0.43, -0.2 + i * 0.14, 0.85, 0.465, -0.09 + i * 0.14, 0.01);
  for (let i = 0; i < 2; i++) mesh.cbox(-0.85, 0.62 + i * 0.16, -0.3 - i * 0.03, 0.85, 0.73 + i * 0.16, -0.265 - i * 0.03, 0.01);
  mesh.use(M.IRON, lin(0x1a1712), 0.35);
  for (const sx of [-0.75, 0.75]) {
    mesh.tube([[sx, 0, 0.22], [sx, 0.25, 0.14], [sx, 0.43, 0.17], [sx, 0.43, -0.2], [sx, 0.92, -0.34]], 0.022, 8);
    mesh.tube([[sx, 0, -0.34], [sx, 0.25, -0.2], [sx, 0.43, -0.2]], 0.022, 8);
    mesh.tube([[sx, 0.43, 0.17], [sx, 0.62, 0.2], [sx, 0.65, -0.05], [sx, 0.6, -0.24]], 0.015, 6);
  }
  mesh.pop();
  proxy.push().translate(x, 0, z).rotateY(yaw);
  proxy.use(M.WOOD, lin(0x4a3018), 0.5);
  proxy.box(-0.85, 0.4, -0.2, 0.85, 0.47, 0.2);
  proxy.pop();
}

export function drain(ctx, x, z) {
  const { mesh } = ctx;
  mesh.use(M.IRON, lin(0x201a14), 0.3);
  mesh.box(x - 0.2, -0.01, z - 0.2, x + 0.2, 0.012, z - 0.17);
  mesh.box(x - 0.2, -0.01, z + 0.17, x + 0.2, 0.012, z + 0.2);
  for (let i = 0; i < 8; i++) mesh.box(x - 0.2 + i * 0.054, -0.01, z - 0.17, x - 0.2 + i * 0.054 + 0.022, 0.01, z + 0.17);
}
