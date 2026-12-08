// Trams, taxis, minibuses, buses, trains and boats, built to true size. +z is forward.
import { Builder } from './builder.js';
import { M, LG } from './matids.js';
import { rng, TAU } from './math.js';

const W = [1, 1, 1];

function mk(world, name, def, fn) {
  const b = new Builder('solid');
  fn(b, rng(name.length * 131 + name.charCodeAt(0) * 17 + name.charCodeAt(name.length - 1) * 7));
  world.proto(name, { ...def, geometry: b.build() });
}

const GLASS = [0.03, 0.045, 0.06];
const glass = (b) => b.paint(GLASS, M.GLASS, 0.06);

// wheel with tyre and hub, axle along x
function wheel(b, x, y, z, r, w = 0.24) {
  b.pushE(x, y, z, 0, 0, Math.PI / 2);
  b.paint([0.025, 0.025, 0.027], M.RUBBER, 0.75);
  b.lathe(0, 0, 0, [[0.001, -w / 2], [r * 0.82, -w / 2], [r, -w * 0.3], [r, w * 0.3], [r * 0.82, w / 2], [0.001, w / 2]], 18);
  b.paint([0.55, 0.57, 0.6], M.CHROME, 0.3);
  b.cyl(0, -w / 2 - 0.012, 0, r * 0.5, w + 0.024, 14);
  b.pop();
}

// window band: dark glass with posts, on both sides and ends
function glassBand(b, y, h, halfW, z0, z1, posts, postColor, interior) {
  const len = z1 - z0;
  glass(b);
  for (const s of [-1, 1]) b.box(s * (halfW - 0.012), y, (z0 + z1) / 2, 0.012, h, len);
  b.box(0, y, z1, halfW * 2 - 0.1, h, 0.012);
  b.box(0, y, z0, halfW * 2 - 0.1, h, 0.012);
  b.paint(postColor[0], postColor[1], postColor[2]);
  for (let i = 0; i <= posts; i++) {
    const z = z0 + (len * i) / posts;
    for (const s of [-1, 1]) b.box(s * halfW, y, z, 0.05, h, 0.08);
  }
  if (interior) {
    b.emit(interior, 1.25, LG.VEHICLE);
    for (const s of [-1, 1]) b.box(s * (halfW - 0.004), y + h * 0.36, (z0 + z1) / 2, 0.01, h * 0.16, len - 0.2);
  }
}

function headTail(b, halfW, y, front, back) {
  for (const s of [-1, 1]) {
    b.emit([1, 0.93, 0.8], 5, LG.VEHICLE);
    b.ellipsoid(s * (halfW - 0.25), y, front, 0.11, 0.08, 0.04, 10, 6);
    b.emit([1, 0.05, 0.02], 4, LG.VEHICLE);
    b.box(s * (halfW - 0.2), y + 0.03, back, 0.2, 0.12, 0.03);
  }
}

// Hong Kong's double-deck tram: tall, narrow, open windows, wooden seats
function tram(b, r, livery) {
  const hw = 1.05, z0 = -6.2, z1 = 6.2;
  b.paint([0.06, 0.07, 0.07], M.METAL, 0.55);
  b.box(0, 0.42, 0, 1.7, 0.34, 11.4);
  for (const z of [-3.4, 3.4]) for (const x of [-0.65, 0.65]) wheel(b, x, 0.32, z, 0.32, 0.12);
  // lower panel, between decks, roof
  b.paint(livery, M.LACQUER, 0.32);
  b.rbox(0, 1.02, 0, hw * 2, 0.92, 12.7, 0.18, 2);
  b.rbox(0, 2.7, 0, hw * 2, 0.62, 12.7, 0.12, 2);
  b.rbox(0, 4.34, 0, hw * 2, 0.34, 12.8, 0.16, 3);
  // cream beading along the sides, dark timber decks inside
  b.paint([0.72, 0.68, 0.55], M.LACQUER, 0.35);
  for (const y of [1.5, 3.02, 4.14]) for (const s of [-1, 1]) b.box(s * (hw + 0.006), y, 0, 0.025, 0.05, 12.4);
  b.paint([0.16, 0.09, 0.045], M.WOOD, 0.45);
  for (const y of [1.5, 3.03]) b.box(0, y, 0, hw * 2 - 0.12, 0.03, 12.3);
  // advertisement wrap: one long field of colour with soft abstract shapes, never lettering
  const wrap = r.pick([[0.86, 0.8, 0.66], [0.85, 0.5, 0.06], [0.06, 0.36, 0.42], [0.6, 0.07, 0.12]]);
  for (const s of [-1, 1]) {
    b.paint(wrap, M.LACQUER, 0.28);
    b.box(s * (hw + 0.004), 2.69, 0, 0.012, 0.42, 9.6);
    b.paint([0.9, 0.88, 0.8], M.LACQUER, 0.28);
    b.pushE(s * (hw + 0.012), 2.69, -2.6, 0, 0, Math.PI / 2);
    b.cyl(0, -0.003, 0, 0.19, 0.006, 24);
    b.pop();
    for (const [z, rad, seg] of [[-1.7, 0.1, 20], [0.2, 0.17, 4], [1.5, 0.12, 20], [2.4, 0.08, 20], [3.1, 0.05, 20]]) {
      b.pushE(s * (hw + 0.012), 2.69, z, 0, 0, Math.PI / 2);
      b.cyl(0, -0.003, 0, rad, 0.006, seg);
      b.pop();
    }
  }
  // open window bays on both decks
  for (const [y, h] of [[2.0, 0.76], [3.6, 0.98]]) {
    b.paint(livery, M.LACQUER, 0.32);
    for (let i = 0; i <= 12; i++) { const z = z0 + 0.15 + (i * 12.1) / 12; for (const s of [-1, 1]) b.box(s * (hw - 0.02), y, z, 0.07, h, 0.12); }
    // sashes slid half way up, as they ride in warm weather
    glass(b);
    for (let i = 0; i < 12; i++) { const z = z0 + 0.15 + ((i + 0.5) * 12.1) / 12; for (const s of [-1, 1]) if (r.chance(0.65)) b.box(s * (hw - 0.035), y + h * 0.27, z, 0.012, h * 0.44, 0.9); }
    b.paint([0.72, 0.68, 0.55], M.LACQUER, 0.35);
    for (const s of [-1, 1]) b.box(s * (hw - 0.012), y + h * 0.05, 0, 0.03, 0.035, 12.2);
    b.paint([0.5, 0.52, 0.5], M.METAL, 0.4);
    for (const s of [-1, 1]) b.box(s * (hw - 0.015), y - h * 0.18, 0, 0.025, 0.025, 12.2);
    // front and rear panes
    glass(b);
    for (const z of [z0 + 0.03, z1 - 0.03]) b.box(0, y, z, 1.5, h * 0.86, 0.02);
  }
  // seats: slatted wood
  b.paint([0.46, 0.27, 0.1], M.WOOD, 0.35);
  for (const [floor, n] of [[1.5, 8], [3.12, 10]]) {
    for (let i = 0; i < n; i++) {
      const z = -4.8 + (i * 9.6) / (n - 1);
      for (const x of [-0.6, 0.6]) {
        b.box(x, floor + 0.4, z, 0.56, 0.05, 0.4);
        b.box(x, floor + 0.68, z - 0.2, 0.56, 0.44, 0.05);
      }
    }
    b.paint([0.35, 0.36, 0.36], M.METAL, 0.4);
    for (let i = 0; i < 5; i++) b.cyl(0.18, floor, -4 + i * 2, 0.018, 1.4, 5);
    b.paint([0.46, 0.27, 0.1], M.WOOD, 0.35);
  }
  b.emit([1.0, 0.86, 0.6], 2.2, LG.VEHICLE);
  for (const y of [2.36, 4.12]) b.box(0, y, 0, 0.14, 0.03, 11.2);
  // headlamp, route disc (blank), trolley pole
  b.emit([1, 0.92, 0.75], 5, LG.VEHICLE);
  b.ellipsoid(0, 0.95, z1 + 0.16, 0.14, 0.14, 0.06, 12, 8);
  b.emit([1, 0.06, 0.02], 3.5, LG.VEHICLE);
  for (const x of [-0.6, 0.6]) b.ellipsoid(x, 0.9, z0 - 0.16, 0.07, 0.07, 0.04, 8, 6);
  b.paint([0.93, 0.93, 0.9], M.PLASTIC, 0.4);
  b.rbox(0, 4.62, z1 - 0.5, 0.9, 0.24, 0.16, 0.05, 1);
  b.paint([0.1, 0.11, 0.12], M.METAL, 0.45);
  b.tube([[0, 4.5, 1.0], [0, 5.05, -0.4], [0, 5.95, -2.6]], 0.035, 5);
  // riders on both decks: shoulders and a head at the window seats
  for (const [floor, n] of [[1.5, 8], [3.12, 10]]) {
    for (let i = 0; i < n; i++) {
      const z = -4.8 + (i * 9.6) / (n - 1);
      for (const x of [-0.66, 0.66]) {
        if (!r.chance(0.62)) continue;
        b.paint(r.pick([[0.75, 0.74, 0.7], [0.08, 0.12, 0.3], [0.45, 0.06, 0.05], [0.06, 0.06, 0.07], [0.1, 0.3, 0.2], [0.7, 0.45, 0.08]]), M.FABRIC, 0.85);
        const px = x * 1.18;
        b.rbox(px, floor + 0.42, z - 0.04, 0.4, 0.22, 0.23, 0.07, 2);
        b.box(px, floor + 0.18, z - 0.045, 0.3, 0.32, 0.19);
        for (const a of [-0.2, 0.2]) b.tube([[px + a, floor + 0.47, z - 0.04], [px + a * 1.08, floor + 0.24, z + 0.02], [px + a * 0.5, floor + 0.2, z + 0.2]], 0.045, 5);
        b.paint(r.pick([[0.62, 0.4, 0.27], [0.52, 0.32, 0.2], [0.7, 0.49, 0.34]]), M.SKIN, 0.6);
        b.cyl(px, floor + 0.51, z - 0.03, 0.045, 0.1, 6);
        b.ellipsoid(px, floor + 0.69, z - 0.01, 0.1, 0.13, 0.11, 10, 7);
        b.paint(r.pick([[0.015, 0.012, 0.01], [0.04, 0.025, 0.015], [0.35, 0.34, 0.33]]), M.FABRIC, 0.7);
        b.ellipsoid(px, floor + 0.75, z - 0.035, 0.112, 0.092, 0.122, 10, 6);
      }
    }
  }
}

function taxi(b) {
  const red = [0.62, 0.02, 0.025];
  b.paint(red, M.LACQUER, 0.18);
  b.rbox(0, 0.66, 0, 1.76, 0.5, 4.5, 0.2, 3);
  b.rbox(0, 0.9, 1.55, 1.68, 0.16, 1.3, 0.07, 2);
  b.rbox(0, 0.92, -1.75, 1.68, 0.18, 0.9, 0.07, 2);
  glass(b);
  b.loft([
    [[-0.82, 0.9, 1.05], [-0.82, 0.9, -1.35], [0.82, 0.9, -1.35], [0.82, 0.9, 1.05]],
    [[-0.68, 1.52, 0.48], [-0.68, 1.52, -1.05], [0.68, 1.52, -1.05], [0.68, 1.52, 0.48]],
  ], { capStart: false, flip: true });
  // silver roof and pillars
  b.paint([0.72, 0.74, 0.76], M.CHROME, 0.22);
  b.rbox(0, 1.56, -0.3, 1.42, 0.1, 1.66, 0.05, 2);
  for (const s of [-1, 1]) {
    b.tube([[s * 0.81, 0.9, 1.04], [s * 0.67, 1.52, 0.47]], 0.04, 6);
    b.tube([[s * 0.81, 0.9, -1.34], [s * 0.67, 1.52, -1.04]], 0.05, 6);
    b.tube([[s * 0.8, 0.9, -0.2], [s * 0.68, 1.53, -0.25]], 0.04, 6);
    b.rbox(s * 0.96, 1.0, 0.95, 0.14, 0.12, 0.18, 0.04, 1);
  }
  // roof lamp
  b.emit([1.0, 0.93, 0.7], 1.8, LG.VEHICLE);
  b.rbox(0, 1.72, -0.1, 0.62, 0.17, 0.26, 0.06, 2);
  b.paint([0.05, 0.05, 0.05], M.PLASTIC, 0.4);
  b.box(0, 0.62, 2.265, 1.0, 0.16, 0.02);
  b.paint([0.55, 0.57, 0.6], M.CHROME, 0.2);
  b.rbox(0, 0.46, 2.22, 1.7, 0.16, 0.1, 0.04, 1);
  b.rbox(0, 0.46, -2.22, 1.7, 0.16, 0.1, 0.04, 1);
  for (const x of [-0.82, 0.82]) for (const z of [-1.45, 1.45]) wheel(b, x, 0.33, z, 0.33);
  headTail(b, 0.88, 0.72, 2.25, -2.25);
}

function car(b) {
  b.paint(W, M.LACQUER, 0.16);
  b.rbox(0, 0.62, 0, 1.8, 0.52, 4.4, 0.24, 3);
  glass(b);
  b.loft([
    [[-0.82, 0.86, 0.95], [-0.82, 0.86, -1.7], [0.82, 0.86, -1.7], [0.82, 0.86, 0.95]],
    [[-0.66, 1.42, 0.25], [-0.66, 1.42, -1.25], [0.66, 1.42, -1.25], [0.66, 1.42, 0.25]],
  ], { capStart: false, flip: true });
  b.paint(W, M.LACQUER, 0.16);
  b.rbox(0, 1.45, -0.5, 1.36, 0.08, 1.55, 0.04, 2);
  for (const x of [-0.83, 0.83]) for (const z of [-1.42, 1.42]) wheel(b, x, 0.32, z, 0.32);
  headTail(b, 0.9, 0.68, 2.2, -2.2);
}

// public light bus: cream body, red roof
function minibus(b) {
  b.paint([0.9, 0.85, 0.68], M.LACQUER, 0.25);
  b.rbox(0, 1.02, 0, 2.1, 1.1, 6.4, 0.24, 3);
  b.rbox(0, 1.86, -0.12, 2.04, 0.7, 6.0, 0.12, 2);
  b.paint([0.72, 0.03, 0.025], M.LACQUER, 0.2);
  b.rbox(0, 2.42, -0.1, 2.1, 0.46, 6.18, 0.22, 3);
  b.box(0, 1.28, -0.05, 2.12, 0.14, 6.1);
  glassBand(b, 1.9, 0.62, 1.04, -2.9, 2.85, 7, [[0.9, 0.85, 0.68], M.LACQUER, 0.25], [1, 0.9, 0.7]);
  b.paint([0.92, 0.92, 0.9], M.PLASTIC, 0.4);
  b.rbox(0, 2.74, 1.6, 0.9, 0.2, 0.5, 0.07, 2);
  for (const x of [-0.95, 0.95]) for (const z of [-2.1, 2.15]) wheel(b, x, 0.4, z, 0.4, 0.28);
  headTail(b, 1.05, 0.82, 3.2, -3.2);
}

function bus(b) {
  const hw = 1.25;
  b.paint(W, M.LACQUER, 0.22);
  b.rbox(0, 0.95, 0, hw * 2, 1.1, 11.8, 0.2, 2);
  b.rbox(0, 2.45, 0, hw * 2, 0.55, 11.8, 0.1, 2);
  b.rbox(0, 4.06, 0, hw * 2, 0.5, 11.8, 0.22, 3);
  glassBand(b, 1.86, 0.74, hw - 0.01, -5.75, 5.75, 9, [[0.12, 0.13, 0.14], M.METAL, 0.4], [1, 0.9, 0.72]);
  glassBand(b, 3.27, 1.08, hw - 0.01, -5.75, 5.75, 9, [[0.12, 0.13, 0.14], M.METAL, 0.4], [1, 0.9, 0.72]);
  b.paint([0.9, 0.9, 0.88], M.LACQUER, 0.25);
  b.box(0, 2.45, 0, hw * 2 + 0.015, 0.14, 11.5);
  for (const x of [-1.12, 1.12]) for (const z of [-3.8, -2.7, 3.9]) wheel(b, x, 0.5, z, 0.5, 0.3);
  headTail(b, hw, 0.72, 5.93, -5.93);
}

function refuse(b) {
  b.paint([0.05, 0.28, 0.12], M.LACQUER, 0.4);
  b.rbox(0, 1.72, 2.45, 2.4, 1.75, 1.8, 0.28, 3);
  glass(b);
  b.box(0, 2.12, 3.36, 2.1, 0.72, 0.03);
  for (const s of [-1, 1]) b.box(s * 1.2, 2.12, 2.6, 0.03, 0.66, 1.0);
  b.paint([0.82, 0.84, 0.8], M.CONTAINER, 0.5);
  b.rbox(0, 1.95, -0.7, 2.45, 2.2, 4.2, 0.3, 2);
  b.paint([0.05, 0.28, 0.12], M.LACQUER, 0.4);
  b.rbox(0, 1.7, -3.15, 2.45, 1.9, 0.8, 0.35, 3);
  b.paint([0.08, 0.08, 0.09], M.METAL, 0.6);
  b.box(0, 0.72, 0, 1.9, 0.35, 7.0);
  for (const x of [-1.08, 1.08]) for (const z of [-2.2, -1.0, 2.5]) wheel(b, x, 0.52, z, 0.52, 0.34);
  headTail(b, 1.2, 1.05, 3.38, -3.56);
  b.emit([1, 0.55, 0.02], 7, LG.ALWAYS);
  for (const x of [-0.7, 0.7]) b.ellipsoid(x, 2.7, 2.4, 0.1, 0.09, 0.1, 8, 6);
}

function truck(b) {
  b.paint(W, M.LACQUER, 0.35);
  b.rbox(0, 1.45, 1.9, 2.0, 1.6, 1.5, 0.22, 2);
  glass(b);
  b.box(0, 1.85, 2.66, 1.72, 0.66, 0.03);
  b.paint([0.6, 0.62, 0.65], M.LACQUER, 0.42);
  b.box(0, 1.85, -0.85, 2.1, 2.1, 3.7);
  // cargo box fittings: alloy edge rails, roof bows, a vent, and the rear doors with their lock rods
  b.paint([0.34, 0.36, 0.39], M.METAL, 0.35);
  for (const x of [-1.05, 1.05]) {
    for (const y of [0.83, 2.9]) b.box(x, y, -0.85, 0.07, 0.07, 3.76);
    for (const z of [-2.7, 1.0]) b.box(x, 1.865, z, 0.07, 2.1, 0.07);
  }
  for (const z of [-2.7, 1.0]) for (const y of [0.83, 2.9]) b.box(0, y, z, 2.14, 0.07, 0.07);
  for (let i = 1; i < 8; i++) b.box(0, 2.912, -2.7 + i * 0.4625, 2.04, 0.025, 0.05);
  b.rbox(0.45, 2.97, 0.2, 0.46, 0.13, 0.6, 0.05, 1);
  for (const x of [-1.056, 1.056]) for (let i = 1; i < 8; i++) b.box(x, 1.865, -2.7 + i * 0.4625, 0.018, 2.0, 0.035);
  b.box(0, 1.85, -2.712, 0.03, 2.0, 0.012);
  for (const x of [-0.5, -0.18, 0.18, 0.5]) b.tube([[x, 0.88, -2.73], [x, 2.84, -2.73]], 0.018, 5);
  b.paint([0.08, 0.08, 0.09], M.METAL, 0.6);
  b.box(0, 0.65, 0, 1.6, 0.28, 5.6);
  for (const x of [-0.92, 0.92]) for (const z of [-1.8, 1.9]) wheel(b, x, 0.42, z, 0.42, 0.3);
  headTail(b, 1.0, 0.95, 2.68, -2.72);
}

function mtrCar(b, r) {
  const hw = 1.55;
  b.paint([0.62, 0.64, 0.68], M.CHROME, 0.25);
  b.rbox(0, 2.1, 0, hw * 2, 2.9, 22, 0.42, 3);
  b.paint([0.75, 0.03, 0.05], M.LACQUER, 0.3);
  for (const s of [-1, 1]) b.box(s * (hw + 0.004), 1.25, 0, 0.012, 0.2, 21);
  for (let i = 0; i < 5; i++) {
    const z = -8.4 + i * 4.2;
    for (const s of [-1, 1]) {
      b.emit([1.0, 0.88, 0.68], 1.25, LG.ALWAYS);
      b.box(s * (hw + 0.01), 2.45, z, 0.012, 1.0, 2.3);
      // riders against the lit windows: soft, coloured and unevenly spaced, so the row never reads as lettering
      const n = r.int(1, 3);
      for (let p = 0; p < n; p++) {
        const pz = z - 1.0 + ((p + r.range(0.15, 0.85)) * 2.0) / n, low = r.chance(0.4) ? 0.17 : r.range(0, 0.07);
        b.paint(r.pick([[0.1, 0.18, 0.36], [0.38, 0.09, 0.08], [0.12, 0.27, 0.18], [0.3, 0.3, 0.33], [0.46, 0.36, 0.22], [0.62, 0.6, 0.55]]), M.FABRIC, 0.85);
        b.ellipsoid(s * (hw + 0.018), 2.17 - low * 0.6, pz, 0.012, 0.25 - low * 0.5, r.range(0.18, 0.27), 12, 8);
        b.paint(r.pick([[0.42, 0.26, 0.17], [0.34, 0.2, 0.13], [0.06, 0.045, 0.04]]), M.SKIN, 0.7);
        b.ellipsoid(s * (hw + 0.02), 2.52 - low, pz + r.range(-0.05, 0.05), 0.012, 0.12, 0.095, 10, 7);
      }
      b.paint([0.4, 0.42, 0.45], M.CHROME, 0.3);
      b.box(s * (hw + 0.012), 1.85, z + 2.1, 0.012, 2.1, 1.2);
    }
  }
  b.paint([0.08, 0.08, 0.09], M.METAL, 0.6);
  b.box(0, 0.5, 0, 2.4, 0.4, 20);
  for (const z of [-7.6, 7.6]) for (const x of [-0.75, 0.75]) { wheel(b, x, 0.42, z - 0.9, 0.42, 0.14); wheel(b, x, 0.42, z + 0.9, 0.42, 0.14); }
}

function peakTram(b) {
  const hw = 1.4;
  for (const zc of [-5.9, 5.9]) {
    b.paint([0.5, 0.025, 0.02], M.LACQUER, 0.18);
    b.rbox(0, 1.15, zc, hw * 2, 1.1, 11.3, 0.32, 3);
    b.rbox(0, 3.12, zc, hw * 2, 0.32, 11.3, 0.15, 3);
    glassBand(b, 2.32, 1.28, hw - 0.01, zc - 5.45, zc + 5.45, 8, [[0.5, 0.025, 0.02], M.LACQUER, 0.18], [1, 0.84, 0.55]);
    b.paint([0.8, 0.6, 0.2], M.GOLD, 0.25);
    b.box(0, 1.72, zc, hw * 2 + 0.014, 0.06, 11.0);
    b.paint([0.45, 0.27, 0.1], M.WOOD, 0.4);
    for (let i = 0; i < 8; i++) for (const x of [-0.8, 0.8]) b.box(x, 1.9, zc - 4.4 + i * 1.25, 0.8, 0.45, 0.08);
  }
  b.paint([0.07, 0.07, 0.08], M.METAL, 0.55);
  b.box(0, 0.45, 0, 2.0, 0.35, 23);
  for (const z of [-9, -3, 3, 9]) for (const x of [-0.75, 0.75]) wheel(b, x, 0.38, z, 0.38, 0.14);
  headTail(b, hw, 1.0, 11.6, -11.6);
}

// ---- boats ----
// loft a hull from stations [z, halfBeam, deckY, keelY]
function hull(b, stations, n = 10, chine = 0.55) {
  const rings = stations.map(([z, hb, top, keel]) => {
    const pts = [];
    for (let i = 0; i <= n; i++) {
      const u = i / n; // port deck edge -> keel -> starboard deck edge
      const a = Math.PI * u;
      const c = -Math.cos(a), s = Math.sin(a);
      pts.push([Math.sign(c) * Math.pow(Math.abs(c), chine) * hb, top + (keel - top) * Math.pow(s, 0.8), z]);
    }
    return pts;
  });
  for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < n; i++) {
    b.quad(rings[j][i], rings[j][i + 1], rings[j + 1][i + 1], rings[j + 1][i]);
  }
  for (const [ring, flip] of [[rings[0], false], [rings[rings.length - 1], true]]) {
    for (let i = 1; i < ring.length - 1; i++) if (flip) b.triFlat(ring[0], ring[i], ring[i + 1]); else b.triFlat(ring[0], ring[i + 1], ring[i]);
  }
}
function deck(b, stations) {
  for (let j = 0; j < stations.length - 1; j++) {
    const [z0, h0, y0] = stations[j], [z1, h1, y1] = stations[j + 1];
    b.quad([-h0, y0 - 0.04, z0], [-h1, y1 - 0.04, z1], [h1, y1 - 0.04, z1], [h0, y0 - 0.04, z0]);
  }
}
const sheer = (stations, off = 0.0) => [-1, 1].map((s) => stations.map(([z, hb, top]) => [s * hb, top + off, z]));

function railRun(b, pts, h, step = 1.4) {
  b.tube(pts.map((p) => [p[0], p[1] + h, p[2]]), 0.03, 5, false);
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], c = pts[i + 1];
    const len = Math.hypot(c[0] - a[0], c[2] - a[2]);
    const n = Math.max(1, Math.round(len / step));
    for (let k = 0; k < n; k++) {
      const u = k / n;
      const x = a[0] + (c[0] - a[0]) * u, y = a[1] + (c[1] - a[1]) * u, z = a[2] + (c[2] - a[2]) * u;
      b.tube([[x, y, z], [x, y + h, z]], 0.018, 4, false);
    }
  }
}

// Star Ferry: double-ended, green below and white above, two decks of open windows
export const FERRY_DECKS = [2.05, 4.75];
function ferry(b, r) {
  const st = [[-20, 0.15, 2.05, 0.9], [-18.6, 2.3, 2.05, -0.6], [-15, 4.1, 2.05, -1.3], [-7, 5.0, 2.0, -1.5], [7, 5.0, 2.0, -1.5], [15, 4.1, 2.05, -1.3], [18.6, 2.3, 2.05, -0.6], [20, 0.15, 2.05, 0.9]];
  b.paint([0.015, 0.2, 0.09], M.LACQUER, 0.3);
  hull(b, st, 12, 0.45);
  b.paint([0.6, 0.45, 0.28], M.WOOD, 0.55);
  deck(b, st.map(([z, h, y]) => [z, h, y]));
  b.paint([0.04, 0.05, 0.05], M.RUBBER, 0.7);
  for (const line of sheer(st, -0.28)) b.tube(line, 0.16, 7, false);
  b.paint([0.93, 0.92, 0.87], M.LACQUER, 0.3);
  for (const line of sheer(st, 0.0)) b.tube(line, 0.06, 5, false);
  const side = (z) => (Math.abs(z) < 10 ? 4.82 : 4.82 - (Math.abs(z) - 10) * 0.2);
  for (const [i, y] of FERRY_DECKS.entries()) {
    // upper deck floor
    if (i === 1) {
      b.paint([0.9, 0.89, 0.84], M.PAINT, 0.45);
      b.prism([[-4.2, -16.5], [-5.0, -10], [-5.0, 10], [-4.2, 16.5], [4.2, 16.5], [5.0, 10], [5.0, -10], [4.2, -16.5]], y - 0.2, y, { bottom: true });
    }
    const green = i === 0;
    b.paint(green ? [0.015, 0.2, 0.09] : [0.93, 0.92, 0.87], M.LACQUER, 0.32);
    for (const s of [-1, 1]) {
      for (let k = 0; k < 24; k++) {
        const z0 = -15.5 + (k * 31) / 24, z1 = -15.5 + ((k + 1) * 31) / 24;
        // bulwark and posts
        b.quad([s * side(z0), y, z0], [s * side(z1), y, z1], [s * side(z1), y + 0.9, z1], [s * side(z0), y + 0.9, z0]);
        b.quad([s * (side(z1) - 0.03), y, z1], [s * (side(z0) - 0.03), y, z0], [s * (side(z0) - 0.03), y + 0.9, z0], [s * (side(z1) - 0.03), y + 0.9, z1]);
        b.box(s * side(z0), y + 1.62, z0, 0.08, 1.46, 0.08);
      }
    }
    b.paint([0.55, 0.36, 0.16], M.WOOD, 0.3);
    for (const s of [-1, 1]) b.tube([[s * side(-15.5), y + 0.92, -15.5], [s * 4.82, y + 0.92, -10], [s * 4.82, y + 0.92, 10], [s * side(15.5), y + 0.92, 15.5]], 0.05, 6, false);
    // reversible bench rows
    for (let k = 0; k < 19; k++) {
      const z = -11.8 + k * 1.3;
      for (const x of [-3.05, -1.55, 1.55, 3.05]) {
        b.paint([0.5, 0.3, 0.12], M.WOOD, 0.3);
        b.box(x, y + 0.44, z, 1.3, 0.05, 0.42);
        for (let sl = 0; sl < 3; sl++) b.box(x, y + 0.66 + sl * 0.13, z - 0.24 - sl * 0.015, 1.3, 0.09, 0.03);
        b.paint([0.12, 0.13, 0.13], M.METAL, 0.45);
        for (const ex of [-0.62, 0.62]) b.box(x + ex, y + 0.45, z - 0.1, 0.04, 0.9, 0.3);
      }
    }
    // ceiling lamps
    b.emit([1.0, 0.84, 0.55], 2.4, LG.VEHICLE);
    for (let k = 0; k < 11; k++) for (const x of [-2.3, 2.3]) b.ellipsoid(x, y + 2.3, -12 + k * 2.4, 0.16, 0.07, 0.16, 8, 4);
  }
  // roof, wheelhouses, funnel, lifebuoys
  b.paint([0.93, 0.92, 0.87], M.PAINT, 0.4);
  b.prism([[-4.4, -16.8], [-5.15, -10], [-5.15, 10], [-4.4, 16.8], [4.4, 16.8], [5.15, 10], [5.15, -10], [4.4, -16.8]], 7.1, 7.32, { bottom: true });
  for (const z of [-13, 13]) {
    b.paint([0.93, 0.92, 0.87], M.PAINT, 0.4);
    b.rbox(0, 8.2, z, 3.0, 1.7, 2.6, 0.5, 3);
    glass(b);
    b.box(0, 8.45, z + Math.sign(z) * 1.31, 2.4, 0.7, 0.04);
  }
  b.paint([0.015, 0.2, 0.09], M.LACQUER, 0.3);
  b.cyl(0, 7.3, 0, 0.9, 2.4, 20, 0.75);
  b.paint([0.05, 0.05, 0.05], M.METAL, 0.5);
  b.cyl(0, 9.7, 0, 0.78, 0.35, 20);
  b.paint([0.9, 0.35, 0.03], M.PLASTIC, 0.45);
  for (const s of [-1, 1]) for (let k = 0; k < 6; k++) {
    const z = -12 + k * 4.8;
    b.tube(Array.from({ length: 17 }, (_, i) => [s * (side(z) + 0.06), 5.35 + Math.sin((i / 16) * TAU) * 0.3, z + Math.cos((i / 16) * TAU) * 0.3]), 0.07, 6, false);
  }
  b.paint([0.92, 0.92, 0.88], M.PAINT, 0.4);
  railRun(b, [[-4.4, 7.32, -16.5], [-5.0, 7.32, -9], [-5.0, 7.32, 9], [-4.4, 7.32, 16.5]], 0.5);
  railRun(b, [[4.4, 7.32, -16.5], [5.0, 7.32, -9], [5.0, 7.32, 9], [4.4, 7.32, 16.5]], 0.5);
  b.emit([0.1, 1, 0.4], 4, LG.NIGHT);
  b.ellipsoid(4.6, 7.9, 0, 0.14, 0.14, 0.14, 8, 6);
  b.emit([1, 0.08, 0.05], 4, LG.NIGHT);
  b.ellipsoid(-4.6, 7.9, 0, 0.14, 0.14, 0.14, 8, 6);
  b.emit([1, 0.95, 0.8], 5, LG.NIGHT);
  b.cyl(0, 10.1, 0, 0.05, 1.8, 6);
  b.ellipsoid(0, 11.95, 0, 0.12, 0.12, 0.12, 8, 6);
}

// the red-sailed junk: high poop, battened lug sails
function junk(b, r) {
  const st = [[-10, 2.2, 3.5, 1.0], [-7.5, 2.9, 2.6, -0.6], [-3, 3.2, 1.7, -1.1], [3, 3.0, 1.6, -1.1], [7, 2.2, 2.0, -0.6], [10, 0.9, 3.0, 0.5]];
  b.paint([0.23, 0.09, 0.035], M.WOOD, 0.4);
  hull(b, st, 12, 0.6);
  b.paint([0.42, 0.24, 0.11], M.WOOD, 0.6);
  deck(b, st);
  b.paint([0.55, 0.32, 0.12], M.WOOD, 0.35);
  for (const off of [0.06, -0.45, -0.9]) for (const line of sheer(st.map(([z, h, t, k]) => [z, h * (1 + off * 0.12), t, k]), off)) b.tube(line, 0.08, 6, false);
  // stern cabin
  b.paint([0.3, 0.12, 0.05], M.WOOD, 0.4);
  b.box(0, 3.4, -7.4, 4.2, 1.7, 4.2);
  b.paint([0.55, 0.32, 0.12], M.WOOD, 0.35);
  b.box(0, 4.35, -7.4, 4.8, 0.16, 4.8);
  b.emit([1, 0.7, 0.35], 2.4, LG.NIGHT);
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) b.box(s * 2.11, 3.55, -8.8 + i * 0.95, 0.02, 0.6, 0.55);
  b.paint([0.5, 0.52, 0.5], M.WOOD, 0.4);
  railRun(b, [[-2.2, 4.4, -9.6], [-2.2, 4.4, -5.2], [2.2, 4.4, -5.2], [2.2, 4.4, -9.6], [-2.2, 4.4, -9.6]], 0.6, 0.55);
  const sail = (zm, h, w, base, mastH) => {
    b.paint([0.24, 0.12, 0.05], M.WOOD, 0.45);
    b.tube([[0, 1.0, zm], [0, mastH, zm - 0.2]], [0.22, 0.1], 10);
    const N = 7;
    const edge = (u) => {
      // luff (forward) and leech (aft) at height fraction u
      const y = base + u * h;
      const fwd = zm + w * (0.34 - 0.1 * u);
      const aft = zm - w * (0.66 + 0.22 * Math.sin(u * 2.6)) * (1 - Math.pow(u, 5) * 0.55);
      return [fwd, aft, y + Math.pow(u, 3) * h * 0.1];
    };
    for (let i = 0; i < N; i++) {
      const [f0, a0, y0] = edge(i / N), [f1, a1, y1] = edge((i + 1) / N);
      const M2 = 6;
      for (let j = 0; j < M2; j++) {
        const at = (f, a, y, jj, rise) => {
          const v = jj / M2;
          return [0.18 + Math.sin(v * Math.PI) * 0.55 + rise, y + v * 0.12 * h / N * 2, f + (a - f) * v];
        };
        b.paint([0.62 + (i % 2) * 0.05, 0.05, 0.02], M.FABRIC, 0.85);
        const p0 = at(f0, a0, y0, j, 0), p1 = at(f0, a0, y0, j + 1, 0), p2 = at(f1, a1, y1, j + 1, 0), p3 = at(f1, a1, y1, j, 0);
        b.quad(p0, p1, p2, p3);
        b.quad(p1, p0, p3, p2);
      }
      b.paint([0.2, 0.1, 0.04], M.WOOD, 0.5);
      b.tube(Array.from({ length: 7 }, (_, j) => { const v = j / 6; return [0.18 + Math.sin(v * Math.PI) * 0.56, y0 + v * 0.12 * h / N * 2, f0 + (a0 - f0) * v]; }), 0.055, 5, false);
    }
    const [f1, a1, y1] = edge(1);
    b.paint([0.2, 0.1, 0.04], M.WOOD, 0.5);
    b.tube(Array.from({ length: 7 }, (_, j) => { const v = j / 6; return [0.18 + Math.sin(v * Math.PI) * 0.56, y1 + v * 0.12 * h / N * 2, f1 + (a1 - f1) * v]; }), 0.07, 5, false);
    b.paint([0.35, 0.28, 0.18], M.FABRIC, 0.8);
    b.tube([[0, mastH, zm - 0.2], [0.2, y1, a1]], 0.015, 3, false);
  };
  sail(1.0, 11.5, 7.4, 3.6, 17);
  sail(7.0, 7.4, 4.6, 3.9, 12.5);
  sail(-7.2, 5.6, 3.8, 5.2, 11.5);
  b.emit([1, 0.45, 0.15], 3.2, LG.NIGHT);
  for (const z of [-9.8, 9.6]) b.ellipsoid(0, 5.0, z, 0.2, 0.26, 0.2, 10, 7);
}

function sampan(b, r) {
  const st = [[-3.2, 0.7, 0.75, 0.25], [-2.2, 1.0, 0.6, -0.2], [0, 1.1, 0.55, -0.28], [2.0, 0.9, 0.62, -0.2], [3.3, 0.18, 0.95, 0.35]];
  b.paint([0.3, 0.15, 0.06], M.WOOD, 0.45);
  hull(b, st, 10, 0.6);
  b.paint([0.45, 0.29, 0.14], M.WOOD, 0.65);
  deck(b, st.map(([z, h, y]) => [z, h * 0.9, y - 0.18]));
  b.paint([0.5, 0.33, 0.12], M.WOOD, 0.4);
  for (const line of sheer(st, 0.02)) b.tube(line, 0.055, 6, false);
  // woven bamboo hood
  b.paint([0.42, 0.33, 0.15], M.BAMBOO, 0.7);
  const N = 10;
  for (let i = 0; i < N; i++) {
    const a0 = (i / N) * Math.PI, a1 = ((i + 1) / N) * Math.PI;
    const p = (a, z) => [Math.cos(a) * 0.95, 0.5 + Math.sin(a) * 0.85, z];
    b.quad(p(a0, -2.0), p(a0, -0.5), p(a1, -0.5), p(a1, -2.0));
    b.quad(p(a0, -0.5), p(a0, -2.0), p(a1, -2.0), p(a1, -0.5));
  }
  for (const z of [-2.0, -1.25, -0.5]) b.tube(Array.from({ length: 11 }, (_, i) => [Math.cos((i / 10) * Math.PI) * 0.97, 0.5 + Math.sin((i / 10) * Math.PI) * 0.87, z]), 0.03, 5, false);
  // lamp on a crooked pole over the water
  b.paint([0.25, 0.14, 0.06], M.BAMBOO, 0.5);
  b.tube([[0.4, 0.5, 0.9], [0.6, 2.0, 1.2], [1.25, 2.25, 1.5]], 0.028, 5);
  b.tube([[1.25, 2.25, 1.5], [1.25, 1.98, 1.5]], 0.006, 3);
  b.emit([1.0, 0.6, 0.22], 9, LG.ALWAYS);
  b.ellipsoid(1.25, 1.84, 1.5, 0.11, 0.14, 0.11, 12, 8);
  b.paint([0.1, 0.08, 0.05], M.METAL, 0.45);
  b.cyl(1.25, 1.96, 1.5, 0.13, 0.05, 12);
  b.cyl(1.25, 1.68, 1.5, 0.09, 0.04, 12);
  // nets, buckets, rod
  b.paint([0.12, 0.25, 0.45], M.PLASTIC, 0.5);
  b.cyl(-0.4, 0.37, 1.1, 0.2, 0.3, 12);
  b.paint([0.15, 0.3, 0.25], M.FABRIC, 0.9);
  for (let i = 0; i < 10; i++) b.ellipsoid(0.3 + r.range(-0.3, 0.2), 0.42 + r.range(0, 0.1), 0.2 + r.range(-0.3, 0.4), 0.18, 0.07, 0.15, 7, 4);
  b.paint([0.35, 0.22, 0.1], M.BAMBOO, 0.5);
  b.tube([[0.2, 0.9, 1.4], [1.9, 1.7, 3.3]], 0.015, 4);
  b.paint([0.7, 0.7, 0.7], M.METAL, 0.4);
  b.tube([[1.9, 1.7, 3.3], [2.0, -0.4, 3.6]], 0.003, 3, false);
}

function fishingBoat(b, r) {
  const st = [[-8, 2.0, 1.9, 0.2], [-5, 2.5, 1.45, -0.9], [0, 2.6, 1.35, -1.0], [5, 2.0, 1.6, -0.8], [8, 0.3, 2.5, 0.6]];
  b.paint(W, M.LACQUER, 0.45);
  hull(b, st, 10, 0.6);
  b.paint([0.4, 0.28, 0.16], M.WOOD, 0.65);
  deck(b, st);
  b.paint([0.85, 0.2, 0.08], M.LACQUER, 0.45);
  for (const line of sheer(st, 0.04)) b.tube(line, 0.09, 6, false);
  b.paint([0.05, 0.05, 0.05], M.RUBBER, 0.8);
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) {
    const z = -5 + i * 2.4;
    b.tube(Array.from({ length: 11 }, (_, k) => [s * 2.55, 0.8 + Math.sin((k / 10) * TAU) * 0.38, z + Math.cos((k / 10) * TAU) * 0.38]), 0.12, 6, false);
  }
  b.paint([0.85, 0.86, 0.84], M.PAINT, 0.5);
  b.rbox(0, 2.5, -4.4, 3.2, 2.2, 3.6, 0.2, 2);
  b.paint([0.1, 0.3, 0.5], M.PAINT, 0.5);
  b.box(0, 3.65, -4.4, 3.6, 0.14, 4.2);
  b.emit([1, 0.8, 0.5], 2.2, LG.NIGHT);
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) b.box(s * 1.61, 2.85, -5.5 + i * 1.1, 0.02, 0.6, 0.7);
  b.box(0, 2.85, -2.59, 2.6, 0.62, 0.02);
  b.paint([0.3, 0.3, 0.32], M.METAL, 0.5);
  b.tube([[0, 1.4, 1.5], [0, 7.6, 1.2]], 0.1, 8);
  b.tube([[0, 3.2, 1.4], [0, 4.6, 5.8]], 0.06, 6);
  b.tube([[0, 7.6, 1.2], [0, 3.8, -4.4]], 0.012, 3);
  b.tube([[0, 7.6, 1.2], [0, 2.4, 7.8]], 0.012, 3);
  // strings of squid lamps
  for (const s of [-1, 1]) {
    b.paint([0.2, 0.2, 0.2], M.METAL, 0.5);
    b.tube([[s * 1.4, 3.0, -2.4], [s * 1.5, 3.0, 5.0]], 0.01, 3);
    b.emit([0.95, 0.98, 0.85], 5, LG.NIGHT);
    for (let i = 0; i < 10; i++) b.ellipsoid(s * 1.45, 2.84, -2.0 + i * 0.75, 0.09, 0.12, 0.09, 8, 6);
  }
  // nets, floats, baskets
  b.paint([0.1, 0.35, 0.22], M.FABRIC, 0.95);
  for (let i = 0; i < 18; i++) b.ellipsoid(r.range(-1.2, 1.2), 1.45 + r.range(0, 0.25), r.range(2.6, 5), 0.5, 0.2, 0.4, 8, 5);
  b.paint([0.95, 0.5, 0.05], M.PLASTIC, 0.4);
  for (let i = 0; i < 9; i++) b.ellipsoid(r.range(-1.2, 1.2), 1.75, r.range(2.6, 5), 0.14, 0.14, 0.14, 8, 6);
  for (let i = 0; i < 4; i++) { b.paint([0.5, 0.35, 0.15], M.BAMBOO, 0.7); b.cyl(r.range(-1.2, 1.2), 1.35, r.range(-1.8, 0.8), 0.34, 0.45, 12, 0.4); }
}

function containerShip(b, r) {
  const st = [[-62, 6.5, 6.0, -1.2], [-54, 9.5, 6.0, -4], [-20, 10, 6.0, -5], [30, 10, 6.0, -5], [50, 7.5, 6.4, -4], [62, 0.6, 8.0, -1]];
  b.paint([0.04, 0.07, 0.16], M.LACQUER, 0.5);
  hull(b, st, 10, 0.3);
  b.paint([0.45, 0.06, 0.04], M.LACQUER, 0.55);
  for (const line of sheer(st.map(([z, h, t, k]) => [z, h * 0.995, t, k]), -5.2)) b.tube(line, 0.55, 6, false);
  b.paint([0.35, 0.12, 0.08], M.METAL, 0.65);
  deck(b, st);
  b.paint([0.8, 0.8, 0.78], M.PAINT, 0.4);
  for (const line of sheer(st, 0.0)) b.tube(line, 0.14, 5, false);
  const cols = [[0.55, 0.09, 0.05], [0.04, 0.18, 0.42], [0.82, 0.35, 0.03], [0.07, 0.3, 0.2], [0.75, 0.76, 0.74], [0.45, 0.04, 0.2], [0.85, 0.65, 0.08], [0.1, 0.42, 0.55]];
  for (let bay = 0; bay < 12; bay++) {
    const z = -34 + bay * 6.4;
    if (z > 40) break;
    for (let c = -3; c <= 3; c++) {
      const h = Math.max(1, Math.round(r.range(1.4, 4.4)));
      for (let k = 0; k < h; k++) {
        b.paint(r.pick(cols), M.CONTAINER, 0.55);
        b.box(c * 2.5, 7.3 + k * 2.6, z, 2.42, 2.55, 6.1, 'b');
      }
    }
  }
  // bridge house
  b.paint([0.86, 0.86, 0.83], M.PAINT, 0.4);
  b.rbox(0, 14, -48, 16, 16, 9, 0.5, 2);
  b.box(0, 22.8, -48, 21, 1.8, 6);
  glass(b);
  b.box(0, 22.9, -44.95, 20.4, 1.1, 0.06);
  b.emit([1, 0.85, 0.55], 1.8, LG.NIGHT);
  for (let k = 0; k < 4; k++) for (let i = 0; i < 9; i++) b.box(-6 + i * 1.5, 9.5 + k * 3, -43.46, 0.7, 0.9, 0.05);
  b.paint([0.7, 0.08, 0.04], M.PAINT, 0.45);
  b.cyl(0, 22, -54, 2.4, 8, 18, 2.0);
  b.paint([0.3, 0.3, 0.32], M.METAL, 0.5);
  for (const z of [-48, 55]) b.tube([[0, 7, z], [0, z < 0 ? 33 : 20, z]], 0.22, 8);
  b.emit([1, 0.95, 0.8], 6, LG.NIGHT);
  b.ellipsoid(0, 33.2, -48, 0.4, 0.4, 0.4, 8, 6);
  b.ellipsoid(0, 20.2, 55, 0.4, 0.4, 0.4, 8, 6);
}

function tug(b, r) {
  const st = [[-11, 3.6, 2.2, 0], [-8, 4.2, 1.9, -1.6], [3, 4.0, 1.9, -1.8], [9, 2.8, 2.6, -1.0], [12, 0.6, 3.4, 0.8]];
  b.paint([0.06, 0.07, 0.09], M.LACQUER, 0.5);
  hull(b, st, 10, 0.45);
  b.paint([0.4, 0.14, 0.08], M.METAL, 0.65);
  deck(b, st);
  b.paint([0.04, 0.04, 0.04], M.RUBBER, 0.85);
  for (const line of sheer(st, -0.1)) b.tube(line, 0.42, 8, false);
  b.paint([0.88, 0.87, 0.82], M.PAINT, 0.4);
  b.rbox(0, 3.5, 0.5, 5.6, 3.0, 8.0, 0.4, 2);
  b.rbox(0, 6.1, 2.0, 4.2, 2.2, 4.0, 0.6, 3);
  glass(b);
  b.box(0, 6.4, 4.02, 3.2, 0.9, 0.04);
  for (const s of [-1, 1]) b.box(s * 2.11, 6.4, 2.0, 0.04, 0.9, 2.6);
  b.paint([0.85, 0.45, 0.03], M.PAINT, 0.45);
  for (const x of [-1.2, 1.2]) b.cyl(x, 4.9, -2.4, 0.65, 2.8, 14, 0.55);
  b.paint([0.3, 0.3, 0.3], M.METAL, 0.5);
  b.tube([[0, 7.2, 1.6], [0, 11.5, 1.4]], 0.12, 6);
  railRun(b, [[-3.8, 1.9, -9], [-3.8, 1.9, 3], [-2.4, 2.6, 9], [0, 3.4, 11.5], [2.4, 2.6, 9], [3.8, 1.9, 3], [3.8, 1.9, -9]], 1.0);
  b.emit([1, 0.92, 0.7], 6, LG.NIGHT);
  b.ellipsoid(0, 11.6, 1.4, 0.2, 0.2, 0.2, 8, 6);
}

function speedboat(b) {
  const st = [[-4, 1.4, 0.8, -0.2], [0, 1.5, 0.75, -0.4], [3, 1.0, 0.9, -0.25], [4.6, 0.15, 1.15, 0.5]];
  b.paint(W, M.LACQUER, 0.2);
  hull(b, st, 8, 0.6);
  deck(b, st);
  glass(b);
  b.rbox(0, 1.2, -0.4, 2.0, 0.8, 3.0, 0.35, 3);
  b.paint(W, M.LACQUER, 0.2);
  b.rbox(0, 1.66, -0.7, 2.1, 0.14, 2.6, 0.06, 2);
  b.emit([1, 0.95, 0.8], 4, LG.NIGHT);
  b.ellipsoid(0, 2.0, -0.6, 0.09, 0.09, 0.09, 8, 6);
}

// small modelled passengers for boats that move
export function figure(b, x, y, z, ry, shirt, seated, r) {
  b.push(x, y, z, ry);
  const hip = seated ? 0.5 : 0.86;
  b.paint([0.05, 0.06, 0.09], M.FABRIC, 0.8);
  if (seated) {
    for (const s of [-0.09, 0.09]) { b.tube([[s, hip, 0], [s, hip, 0.36]], 0.075, 6); b.tube([[s, hip, 0.36], [s, 0.05, 0.4]], 0.06, 6); }
  } else for (const s of [-0.09, 0.09]) b.tube([[s, 0.02, 0], [s, hip, 0]], 0.075, 6);
  b.paint(shirt, M.FABRIC, 0.8);
  b.tube([[0, hip, 0], [0, hip + 0.3, 0.01], [0, hip + 0.52, 0]], [0.15, 0.17, 0.13], 8);
  for (const s of [-1, 1]) b.tube([[s * 0.17, hip + 0.48, 0], [s * 0.21, hip + 0.22, 0.04], [s * 0.15, hip + 0.1, 0.2]], [0.052, 0.045, 0.035], 5);
  b.paint(r.pick([[0.62, 0.4, 0.27], [0.55, 0.33, 0.2], [0.72, 0.5, 0.36]]), M.SKIN, 0.6);
  b.ellipsoid(0, hip + 0.69, 0.01, 0.105, 0.125, 0.11, 10, 8);
  b.paint(r.pick([[0.02, 0.018, 0.016], [0.03, 0.025, 0.02], [0.25, 0.24, 0.23]]), M.FABRIC, 0.5);
  b.ellipsoid(0, hip + 0.74, -0.01, 0.115, 0.1, 0.12, 10, 6);
  b.pop();
}
const SHIRTS = [[0.8, 0.82, 0.84], [0.8, 0.82, 0.84], [0.08, 0.1, 0.18], [0.5, 0.06, 0.05], [0.05, 0.25, 0.45], [0.7, 0.55, 0.15], [0.12, 0.35, 0.2], [0.72, 0.4, 0.45], [0.15, 0.15, 0.16], [0.45, 0.5, 0.6]];

function ferryPacked(b, r) {
  ferry(b, r);
  for (const y of FERRY_DECKS) {
    for (let k = 0; k < 19; k++) for (const x of [-3.45, -2.65, -1.95, -1.15, 1.15, 1.95, 2.65, 3.45]) if (r.chance(0.78)) figure(b, x, y, -11.8 + k * 1.3 - 0.05, 0, r.pick(SHIRTS), true, r);
    for (let z = -14; z <= 14; z += 0.75) for (const s of [-1, 1]) if (r.chance(0.55)) figure(b, s * (Math.abs(z) < 10 ? 4.35 : 4.35 - (Math.abs(z) - 10) * 0.2), y, z + r.range(-0.2, 0.2), s * Math.PI / 2 + r.range(-0.5, 0.5), r.pick(SHIRTS), false, r);
    for (let z = -11; z < 12; z += 1.7) if (r.chance(0.7)) figure(b, r.range(-0.4, 0.4), y, z, r.range(0, TAU), r.pick(SHIRTS), false, r);
  }
}

function sampanFisher(b, r) {
  sampan(b, r);
  figure(b, 0, 0.55, -1.6, 0.5, [0.14, 0.16, 0.2], true, r);
  b.paint([0.55, 0.42, 0.18], M.BAMBOO, 0.4);
  b.cyl(0, 1.78, -1.6, 0.27, 0.04, 14, 0.02);
  b.tube([[0.15, 1.2, -1.3], [1.1, 2.0, -0.5], [2.5, 2.5, 0.4]], [0.02, 0.012, 0.005], 4);
  b.paint([0.7, 0.75, 0.8], M.PLASTIC, 0.3);
  b.tube([[2.5, 2.5, 0.4], [2.75, 0.02, 0.55]], 0.002, 3, false);
}

export function defineVehicles(world) {
  mk(world, 'ferrypacked', {}, ferryPacked);
  mk(world, 'sampanfisher', {}, sampanFisher);
  const trams = [[0.02, 0.22, 0.12], [0.55, 0.03, 0.04], [0.03, 0.2, 0.45], [0.78, 0.55, 0.05], [0.02, 0.22, 0.12], [0.25, 0.05, 0.3]];
  trams.slice(0, 4).forEach((c, i) => mk(world, 'tram' + i, { fade: [1500, 1800] }, (b, r) => tram(b, r, c)));
  mk(world, 'taxi', { fade: [1400, 1700] }, taxi);
  mk(world, 'car', { fade: [1200, 1500], instanceColor: true }, car);
  mk(world, 'minibus', { fade: [1400, 1700] }, minibus);
  mk(world, 'bus', { fade: [1500, 1800], instanceColor: true }, bus);
  mk(world, 'refuse', { fade: [900, 1100] }, refuse);
  mk(world, 'truck', { fade: [1100, 1300], instanceColor: true }, truck);
  mk(world, 'mtr', {}, mtrCar);
  mk(world, 'peaktram', {}, peakTram);
  mk(world, 'ferry', {}, ferry);
  mk(world, 'junk', {}, junk);
  mk(world, 'sampan', { fade: [1200, 1500] }, sampan);
  mk(world, 'fishboat', { instanceColor: true }, fishingBoat);
  mk(world, 'ship', {}, containerShip);
  mk(world, 'tug', {}, tug);
  mk(world, 'speedboat', { instanceColor: true }, speedboat);
}
