// The people of the disc: one smooth articulated figure (two levels of detail) with accessories,
// plus helpers that dress them for the hour.
import { Builder } from './builder.js';

export const POSE = { WALK: 0, STAND: 1, SIT: 2, TAICHI: 3, JOG: 4, SWEEP: 5, PUSH: 6, WORK: 7, PHOTO: 8, ERHU: 9, BALL: 10, EAT: 11, LEAN: 12, UMBRELLA: 13, KNEAD: 14, CARRY: 15, RIDE: 16, DOZE: 17 };
export const ACC = { UMBRELLA: 1, HAT: 2, HARDHAT: 4, BACKPACK: 8, BAG: 16, BROOM: 32, BIRDCAGE: 64, APRON: 128, SKIRT: 256, PHONE: 512, ERHU: 1024, BALL: 2048, CHOPSTICKS: 4096, CART: 8192, POLE: 16384, STOOL: 32768 };
const SKIN = 0, SHIRT = 1, PANTS = 2, SHOES = 3, HAIR = 4, CANOPY = 5, STRAW = 6, HARD = 7, VIZ = 8, BAG = 9, WOOD = 10, WHITE = 11, BALLC = 12, DARK = 13, STEEL = 14, SLEEVE = 15, SHORTS = 16;

const ring = (cx, cy, cz, rx, rz, n, sq = 1) => Array.from({ length: n }, (_, i) => {
  const a = (i / n) * Math.PI * 2;
  const c = Math.cos(a), s = Math.sin(a);
  return [cx + Math.sign(c) * Math.pow(Math.abs(c), sq) * rx, cy, cz + Math.sign(s) * Math.pow(Math.abs(s), sq) * rz];
});

function figure(hi) {
  const b = new Builder('person');
  const set = (bone, part, acc = -1) => { b.cur.bone = bone; b.cur.part = part; b.cur.acc = acc; };
  const n = hi ? 12 : 6;
  const seg = hi ? 8 : 4;

  // hips and torso
  set(0, PANTS);
  b.loft([ring(0, 0.86, -0.005, 0.125, 0.085, n, 0.8), ring(0, 0.93, -0.008, 0.158, 0.107, n, 0.75), ring(0, 1.01, 0, 0.14, 0.092, n, 0.8)], { flip: true });
  set(1, SHIRT);
  if (hi) {
    b.loft([ring(0, 0.985, 0.0, 0.143, 0.095, n, 0.8), ring(0, 1.11, 0.004, 0.134, 0.09, n, 0.8), ring(0, 1.25, 0.01, 0.163, 0.112, n, 0.75),
      ring(0, 1.36, 0.0, 0.19, 0.108, n, 0.7), ring(0, 1.435, -0.006, 0.185, 0.09, n, 0.7), ring(0, 1.485, -0.008, 0.075, 0.058, n, 1)], { flip: true });
  } else b.loft([ring(0, 0.985, 0, 0.14, 0.095, n), ring(0, 1.38, 0, 0.19, 0.11, n), ring(0, 1.49, 0, 0.07, 0.055, n)], { flip: true });
  // neck and head
  set(2, SKIN);
  if (hi) b.cyl(0, 1.465, 0, 0.043, 0.09, 8);
  b.ellipsoid(0, 1.615, 0.006, 0.088, 0.112, 0.098, hi ? 14 : 6, hi ? 10 : 4);
  if (hi) {
    b.ellipsoid(0, 1.598, 0.098, 0.014, 0.022, 0.018, 6, 4); // nose
    for (const s of [-1, 1]) b.ellipsoid(s * 0.087, 1.61, 0, 0.012, 0.027, 0.018, 6, 4);
  }
  set(2, HAIR);
  b.ellipsoid(0, 1.638, -0.012, 0.099, 0.103, 0.108, hi ? 14 : 6, hi ? 7 : 3, -0.02, Math.PI / 2);
  b.ellipsoid(0, 1.605, -0.045, 0.092, 0.09, 0.072, hi ? 10 : 6, hi ? 6 : 3);

  for (const [side, upper, lower] of [[1, 3, 4], [-1, 5, 6]]) {
    const x = side * 0.2;
    set(upper, SHIRT);
    if (hi) {
      b.ellipsoid(x, 1.40, 0, 0.056, 0.055, 0.055, 8, 6);
      b.tube([[x, 1.41, 0], [x + side * 0.02, 1.27, 0], [x + side * 0.025, 1.13, 0]], [0.052, 0.044, 0.037], seg, true);
    } else b.tube([[x, 1.42, 0], [x + side * 0.025, 1.13, 0]], [0.052, 0.038], seg, false);
    set(lower, SLEEVE);
    b.tube([[x + side * 0.025, 1.14, 0], [x + side * 0.03, 1.01, 0.005], [x + side * 0.034, 0.885, 0.01]], [0.038, 0.032, 0.024], seg, hi);
    set(lower, SKIN);
    if (hi) b.ellipsoid(x + side * 0.036, 0.835, 0.014, 0.022, 0.055, 0.033, 8, 6);
    else b.ellipsoid(x + side * 0.035, 0.84, 0.01, 0.025, 0.05, 0.03, 4, 3);
  }
  for (const [side, thigh, shin] of [[1, 7, 8], [-1, 9, 10]]) {
    const x = side * 0.092;
    set(thigh, PANTS);
    b.tube([[x, 0.93, -0.004], [x, 0.74, 0.002], [x, 0.5, 0]], [0.082, 0.068, 0.052], seg, hi);
    set(shin, SHORTS);
    b.tube([[x, 0.515, 0], [x, 0.36, -0.008], [x, 0.09, -0.01]], [0.053, 0.048, 0.033], seg, false);
    set(shin, SHOES);
    b.ellipsoid(x, 0.048, 0.04, 0.052, 0.048, 0.118, hi ? 10 : 5, hi ? 6 : 3);
  }

  // ---- accessories ----
  // umbrella: eight scalloped panels
  set(1, CANOPY, 0);
  const U = hi ? 16 : 8;
  const top = [-0.06, 2.12, 0.05];
  for (let i = 0; i < U; i++) {
    const a0 = (i / U) * Math.PI * 2, a1 = ((i + 1) / U) * Math.PI * 2;
    const rim = (a, k) => [top[0] + Math.cos(a) * 0.56 * k, top[1] - 0.2 * k * k, top[2] + Math.sin(a) * 0.56 * k];
    const sc = i % 2 === 0 ? 1 : 0.985;
    b.triFlat(top, rim(a1, 0.55), rim(a0, 0.55));
    b.quad(rim(a0, 0.55), rim(a1, 0.55), rim(a1, sc), rim(a0, 1));
    b.triFlat(top, rim(a0, 0.55), rim(a1, 0.55));
    b.quad(rim(a1, 0.55), rim(a0, 0.55), rim(a0, 1), rim(a1, sc));
  }
  set(1, DARK, 0);
  b.tube([[-0.1, 1.2, 0.2], [-0.06, 2.15, 0.05]], 0.009, 5);
  // straw hat
  set(2, STRAW, 1);
  b.lathe(0, 1.69, 0, [[0.3, -0.005], [0.17, 0.03], [0.095, 0.085], [0.001, 0.115]], hi ? 16 : 8);
  b.lathe(0, 1.688, 0, [[0.001, 0.02], [0.29, -0.012]], hi ? 16 : 8);
  // hard hat and vest
  set(2, HARD, 2);
  b.ellipsoid(0, 1.66, 0, 0.115, 0.095, 0.122, hi ? 12 : 6, hi ? 5 : 3, 0.0, Math.PI / 2);
  b.cyl(0, 1.66, 0.012, 0.132, 0.014, hi ? 12 : 6);
  set(1, VIZ, 2);
  b.loft([ring(0, 1.07, 0.004, 0.148, 0.103, n, 0.75), ring(0, 1.27, 0.01, 0.174, 0.122, n, 0.72), ring(0, 1.38, 0, 0.196, 0.116, n, 0.7)], { flip: true, capStart: false, capEnd: false });
  // backpack
  set(1, BAG, 3);
  b.rbox(0, 1.23, -0.19, 0.27, 0.36, 0.15, 0.05, hi ? 3 : 1);
  // shopping bag
  set(6, BAG, 4);
  b.rbox(-0.24, 0.62, 0.02, 0.1, 0.28, 0.24, 0.025, 1);
  b.tube([[-0.24, 0.84, 0.02], [-0.24, 0.76, 0.1]], 0.006, 4);
  b.tube([[-0.24, 0.84, 0.02], [-0.24, 0.76, -0.06]], 0.006, 4);
  // broom
  set(6, WOOD, 5);
  b.tube([[-0.2, 1.05, -0.02], [-0.14, 0.28, 0.55]], 0.018, 5);
  set(6, STRAW, 5);
  b.tube([[-0.14, 0.3, 0.54], [-0.1, 0.04, 0.72]], [0.03, 0.13], 7);
  // birdcage in the left hand
  set(4, WOOD, 6);
  const cy = 0.48;
  b.cyl(0.25, cy, 0.03, 0.14, 0.025, hi ? 14 : 8);
  b.cyl(0.25, cy + 0.2, 0.03, 0.142, 0.012, hi ? 14 : 8, 0.142, false);
  for (let i = 0; i < (hi ? 16 : 8); i++) {
    const a = (i / (hi ? 16 : 8)) * Math.PI * 2;
    const c = Math.cos(a) * 0.138, s = Math.sin(a) * 0.138;
    b.tube([[0.25 + c, cy, 0.03 + s], [0.25 + c, cy + 0.2, 0.03 + s], [0.25 + c * 0.6, cy + 0.285, 0.03 + s * 0.6], [0.25, cy + 0.31, 0.03]], 0.0035, 3, false);
  }
  b.tube([[0.25, cy + 0.3, 0.03], [0.235, 0.82, 0.014]], 0.005, 4);
  set(4, BALLC, 6);
  b.ellipsoid(0.25, cy + 0.1, 0.03, 0.035, 0.032, 0.05, 8, 5);
  b.ellipsoid(0.25, cy + 0.135, 0.07, 0.022, 0.022, 0.024, 6, 4);
  // apron
  set(1, WHITE, 7);
  b.quad([-0.14, 0.98, 0.108], [0.14, 0.98, 0.108], [0.1, 1.33, 0.125], [-0.1, 1.33, 0.125]);
  set(0, WHITE, 7);
  b.quad([-0.16, 0.56, 0.11], [0.16, 0.56, 0.11], [0.14, 0.99, 0.108], [-0.14, 0.99, 0.108]);
  // skirt
  set(0, PANTS, 8);
  b.loft([ring(0, 0.56, 0.01, 0.22, 0.17, n, 0.9), ring(0, 0.8, 0, 0.18, 0.128, n, 0.85), ring(0, 1.0, 0, 0.143, 0.096, n, 0.8)], { flip: true, capStart: false });
  // phone
  set(6, DARK, 9);
  b.rbox(-0.235, 0.8, 0.045, 0.012, 0.09, 0.16, 0.005, 1);
  // erhu: long neck, small hexagonal soundbox, bow
  set(1, WOOD, 10);
  b.tube([[0.1, 1.0, 0.24], [0.13, 1.78, 0.2]], 0.014, 6);
  b.cyl(0.1, 0.9, 0.24, 0.07, 0.11, 6);
  set(6, WOOD, 10);
  b.tube([[-0.5, 0.86, 0.1], [0.12, 0.86, 0.1]], 0.007, 4);
  // basketball
  set(0, BALLC, 11);
  b.ellipsoid(-0.34, 0.14, 0.32, 0.122, 0.122, 0.122, hi ? 14 : 8, hi ? 10 : 6);
  // bowl and chopsticks
  set(4, WHITE, 12);
  b.lathe(0.235, 0.82, 0.07, [[0.001, 0], [0.045, 0.008], [0.075, 0.06], [0.066, 0.062], [0.001, 0.05]], hi ? 12 : 6);
  set(6, WOOD, 12);
  b.tube([[-0.235, 0.83, 0.02], [-0.2, 0.78, 0.19]], 0.005, 4);
  b.tube([[-0.22, 0.85, 0.02], [-0.19, 0.795, 0.19]], 0.005, 4);
  // hand cart
  set(0, STEEL, 13);
  b.box(0, 0.62, 0.75, 0.62, 0.05, 0.85);
  b.box(0, 0.28, 0.75, 0.58, 0.04, 0.8);
  for (const sx of [-0.28, 0.28]) for (const sz of [0.4, 1.12]) {
    b.tube([[sx, 0.12, sz], [sx, 0.66, sz]], 0.015, 5);
  }
  b.tube([[-0.28, 0.66, 0.4], [-0.25, 0.95, 0.32], [0.25, 0.95, 0.32], [0.28, 0.66, 0.4]], 0.016, 5);
  set(0, DARK, 13);
  for (const sx of [-0.28, 0.28]) for (const sz of [0.42, 1.1]) b.ellipsoid(sx, 0.1, sz, 0.035, 0.1, 0.1, 8, 6);
  set(0, WHITE, 13);
  for (let i = 0; i < 3; i++) b.cyl(-0.16 + i * 0.16, 0.645, 0.72 + (i % 2) * 0.16, 0.1, 0.16 + (i % 2) * 0.1, 10);
  // carrying pole and baskets
  set(1, WOOD, 14);
  b.tube([[-0.82, 1.44, 0], [0, 1.47, -0.03], [0.82, 1.44, 0]], 0.022, 6);
  set(1, STRAW, 14);
  for (const s of [-1, 1]) {
    b.tube([[s * 0.78, 1.44, 0], [s * 0.78, 0.9, 0.1]], 0.004, 3);
    b.tube([[s * 0.78, 1.44, 0], [s * 0.78, 0.9, -0.1]], 0.004, 3);
    b.lathe(s * 0.78, 0.68, 0, [[0.001, 0], [0.16, 0.0], [0.2, 0.22], [0.18, 0.23], [0.001, 0.2]], hi ? 12 : 6);
  }
  // stool
  set(0, WOOD, 15);
  b.cyl(0, 0.42, -0.02, 0.17, 0.05, hi ? 12 : 8);
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2 + 0.78;
    b.tube([[Math.cos(a) * 0.12, 0.42, Math.sin(a) * 0.12 - 0.02], [Math.cos(a) * 0.17, 0, Math.sin(a) * 0.17 - 0.02]], 0.018, 5);
  }
  return b.build();
}

export function buildPeopleProtos() { return { high: figure(true), low: figure(false) }; }

// ---- wardrobe ----
const CASUAL = [[0.93, 0.93, 0.91], [0.08, 0.08, 0.09], [0.45, 0.46, 0.48], [0.12, 0.18, 0.36], [0.78, 0.7, 0.55], [0.72, 0.14, 0.12],
  [0.32, 0.38, 0.22], [0.55, 0.7, 0.86], [0.88, 0.55, 0.6], [0.1, 0.42, 0.45], [0.9, 0.66, 0.15], [0.93, 0.93, 0.91], [0.1, 0.1, 0.12]];
const PANTSC = [[0.1, 0.14, 0.25], [0.06, 0.06, 0.07], [0.55, 0.48, 0.34], [0.25, 0.26, 0.28], [0.16, 0.22, 0.36], [0.06, 0.06, 0.07]];

export function outfit(r, type = 'casual') {
  const o = { shirt: r.pick(CASUAL), pants: r.pick(PANTSC), acc: 0, scale: r.range(0.93, 1.05) };
  const woman = r.chance(0.48);
  if (woman) { o.scale *= 0.95; if (r.chance(0.35)) o.acc |= ACC.SKIRT; }
  if (type === 'casual') {
    if (r.chance(0.22)) o.acc |= ACC.BAG;
    if (r.chance(0.18)) o.acc |= ACC.BACKPACK;
  } else if (type === 'office') {
    o.shirt = r.pick([[0.94, 0.94, 0.93], [0.94, 0.94, 0.93], [0.62, 0.74, 0.88], [0.1, 0.11, 0.14], [0.22, 0.24, 0.3], [0.8, 0.72, 0.62]]);
    o.pants = r.pick([[0.07, 0.07, 0.09], [0.12, 0.13, 0.18], [0.22, 0.22, 0.24]]);
    if (r.chance(0.3)) o.acc |= ACC.BAG;
  } else if (type === 'school') {
    o.scale = r.range(0.7, 0.86);
    o.shirt = [0.95, 0.95, 0.95];
    o.pants = r.pick([[0.12, 0.2, 0.45], [0.12, 0.2, 0.45], [0.4, 0.42, 0.48]]);
    o.acc = ACC.BACKPACK | (woman ? ACC.SKIRT : 0);
  } else if (type === 'elder') {
    o.scale = r.range(0.9, 0.98);
    o.shirt = r.pick([[0.93, 0.92, 0.86], [0.7, 0.82, 0.9], [0.72, 0.1, 0.1], [0.92, 0.92, 0.92], [0.3, 0.45, 0.4], [0.88, 0.76, 0.45]]);
    o.pants = r.pick([[0.07, 0.07, 0.08], [0.3, 0.3, 0.32], [0.9, 0.9, 0.86]]);
  } else if (type === 'worker') {
    o.acc = ACC.HARDHAT;
    o.shirt = r.pick([[0.25, 0.28, 0.35], [0.5, 0.52, 0.55], [0.12, 0.2, 0.4]]);
  } else if (type === 'fisher') {
    o.shirt = r.pick([[0.14, 0.2, 0.32], [0.28, 0.3, 0.3], [0.4, 0.3, 0.2], [0.1, 0.34, 0.4]]);
    o.pants = [0.08, 0.09, 0.12];
    o.acc = r.chance(0.7) ? ACC.HAT : 0;
  } else if (type === 'cook') {
    o.shirt = [0.92, 0.92, 0.9];
    o.pants = [0.1, 0.1, 0.12];
    o.acc = ACC.APRON;
  } else if (type === 'vendor') {
    o.acc = ACC.APRON;
  }
  return o;
}
