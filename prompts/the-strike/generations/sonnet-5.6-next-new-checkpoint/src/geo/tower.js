// The clock tower: ashlar shaft, four baton-marked clock faces at ten to
// midnight, belfry louvres, slate spire, lightning rod and down-conductor, and a
// stair turret carrying a copper rooster.
import { M } from './mesh.js';
import { roofSlope, wallWithHoles, windowUnit } from './buildings.js';
import { v3, lin, TAU, Rand } from '../util.js';
import { TOWER, TURRET } from '../../strike/site.js';

const STONE_COL = lin(0x8d8370);

function ring(mesh, r, y, thick, seg = 40) {
  const pts = [];
  for (let k = 0; k <= seg; k++) { const a = (k / seg) * TAU; pts.push([Math.sin(a) * r, y + Math.cos(a) * r, 0]); }
  mesh.tube(pts, thick, 8, false);
}

// pointed-arch outline, points from left foot up and over to right foot
function archPts(w, spring, rise, n = 14) {
  const pts = [[-w / 2, 0], [-w / 2, spring]];
  for (let i = 1; i < n; i++) {
    const t = i / n;
    const x = -w / 2 + w * t;
    const y = spring + rise * Math.pow(Math.sin(Math.PI * t), 0.72);
    pts.push([x, y]);
  }
  pts.push([w / 2, spring], [w / 2, 0]);
  return pts;
}

function archMoulding(mesh, w, spring, rise, y0, z, r) {
  const pts = archPts(w, spring, rise, 22).map((p) => [p[0], p[1] + y0, z]);
  mesh.tube(pts, r, 8);
}

function clockFace(ctx, y, h) {
  const { mesh } = ctx;
  const r = 1.45;
  // recess surround
  mesh.use(M.STONE, v3.mul(STONE_COL, 1.15), 0.55, 0, 21);
  ring(mesh, r + 0.2, y, 0.14);
  mesh.use(M.GILT, lin(0xa88838), 0.3, 0, 3);
  ring(mesh, r + 0.03, y, 0.045);
  // dial, lit from behind
  const start = mesh.n;
  mesh.use(M.CLOCK, lin(0xe8dcc0), r, 0, 0);
  const c = mesh.vert([0, y, 0.02], [0, 0, 1], 0, 0);
  const seg = 72;
  const rim = [];
  for (let k = 0; k <= seg; k++) {
    const a = (k / seg) * TAU;
    rim.push(mesh.vert([Math.sin(a) * r, y + Math.cos(a) * r, 0.02], [0, 0, 1], Math.sin(a) * r, Math.cos(a) * r));
  }
  for (let k = 0; k < seg; k++) mesh.tri(c, rim[k + 1], rim[k]);
  void start;
  // twelve baton marks in raised iron, longer at the quarters (single strokes
  // only, so nothing can be read as a numeral)
  mesh.use(M.IRON, lin(0x100d0a), 0.35);
  for (let k = 0; k < 12; k++) {
    mesh.push().translate(0, y, 0.025).rotateZ((-k / 12) * TAU);
    if (k % 3 === 0) mesh.box(-0.055, r * 0.68, 0, 0.055, r * 0.93, 0.028);
    else mesh.box(-0.028, r * 0.78, 0, 0.028, r * 0.93, 0.022);
    mesh.pop();
  }
  // hands at ten to twelve
  const hand = (angle, len, w, z) => {
    mesh.push().translate(0, y, z).rotateZ(-angle);
    mesh.extrude([[-w, -len * 0.18], [w, -len * 0.18], [w * 0.55, len * 0.72], [w * 1.7, len * 0.78], [0, len], [-w * 1.7, len * 0.78], [-w * 0.55, len * 0.72]], 0, 0.022);
    mesh.pop();
  };
  mesh.use(M.IRON, lin(0x0a0806), 0.3);
  hand((11 + 50 / 60) / 12 * TAU, r * 0.55, 0.07, 0.06);
  hand((50 / 60) * TAU, r * 0.86, 0.045, 0.092);
  mesh.use(M.GILT, lin(0xb89440), 0.25);
  mesh.sphere([0, y, 0.12], 0.085, 16, 10);
  void h;
}

// A copper rooster as a smith would cut it: one flowing silhouette in sheet
// metal, separate sickle feathers for the tail, a shallow raised wing and
// chased lines. The comb, beak and tail points are where the corona sits.
const bez = (a, c, b, n) => Array.from({ length: n }, (_, i) => {
  const t = (i + 1) / n, u = 1 - t;
  return [u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]];
});
function outline(start, segs) {
  const out = [start];
  let at = start;
  for (const [c, b, n] of segs) {
    if (c) out.push(...bez(at, c, b, n)); else out.push(b);
    at = b;
  }
  return out;
}
export const ROOSTER_BODY = outline([-0.14, 0.1], [
  [[-0.04, 0.012], [0.07, 0.042], 10], // belly
  [[0.19, 0.075], [0.182, 0.185], 10], // breast
  [[0.17, 0.23], [0.186, 0.268], 6], // throat
  [[0.188, 0.234], [0.207, 0.237], 4], [[0.229, 0.248], [0.209, 0.285], 5], // wattle
  [null, [0.245, 0.272]], [[0.236, 0.3], [0.213, 0.312], 4], // beak
  [[0.209, 0.348], [0.175, 0.357], 6], // brow
  [[0.174, 0.384], [0.15, 0.4], 4], [[0.148, 0.374], [0.133, 0.366], 4], // comb
  [[0.131, 0.39], [0.11, 0.395], 4], [[0.094, 0.376], [0.107, 0.356], 4],
  [[0.087, 0.364], [0.093, 0.333], 4],
  [[0.096, 0.215], [0.0, 0.188], 12], // nape
  [[-0.07, 0.17], [-0.115, 0.215], 7], // saddle
  [null, [-0.165, 0.195]], [[-0.185, 0.145], [-0.158, 0.115], 4],
]);
// sickle feathers: [control, tip], all springing from the rump
export const ROOSTER_TAIL = [
  [[-0.15, 0.505], [-0.3, 0.45]],
  [[-0.252, 0.5], [-0.36, 0.4]],
  [[-0.283, 0.43], [-0.37, 0.33]],
  [[-0.29, 0.34], [-0.36, 0.24]],
  [[-0.262, 0.245], [-0.31, 0.155]],
];
function roosterSilhouette(mesh) {
  mesh.extrude(ROOSTER_BODY, -0.012, 0.012);
  const root = [-0.13, 0.165];
  ROOSTER_TAIL.forEach(([c, tip], i) => {
    const n = 18, left = [], right = [], mid = [];
    for (let k = 0; k <= n; k++) {
      const t = k / n, u = 1 - t;
      const q = [u * u * root[0] + 2 * u * t * c[0] + t * t * tip[0], u * u * root[1] + 2 * u * t * c[1] + t * t * tip[1]];
      const d = [u * (c[0] - root[0]) + t * (tip[0] - c[0]), u * (c[1] - root[1]) + t * (tip[1] - c[1])];
      const L = Math.hypot(d[0], d[1]) || 1;
      const w = (0.03 - i * 0.0022) * Math.pow(Math.sin(Math.PI * (0.13 + 0.87 * t)), 0.75);
      mid.push(q);
      if (k === n) break;
      left.push([q[0] - (d[1] / L) * w, q[1] + (d[0] / L) * w]);
      right.push([q[0] + (d[1] / L) * w, q[1] - (d[0] / L) * w]);
    }
    // counter-clockwise for the ear clipper
    let poly = [...left, tip.slice(), ...right.reverse()];
    let area = 0;
    for (let k = 0; k < poly.length; k++) { const a = poly[k], b = poly[(k + 1) % poly.length]; area += a[0] * b[1] - b[0] * a[1]; }
    if (area < 0) poly = poly.reverse();
    const h = 0.0085 + i * 0.0011; // each leaf of metal stands a little proud of the last
    mesh.extrude(poly, -h, h);
    // the quill, chased down both faces
    for (const z of [h, -h]) mesh.tube(mid.slice(1, n - 2).map((q) => [q[0], q[1], z]), 0.0028, 5);
  });
  // a shallow raised wing with chased flight feathers
  const wing = outline([0.108, 0.15], [
    [[0.05, 0.19], [-0.03, 0.165], 8], [[-0.085, 0.147], [-0.128, 0.098], 7],
    [[-0.04, 0.07], [0.035, 0.072], 7], [[0.1, 0.084], [0.108, 0.15], 8],
  ]);
  wing.pop();
  let area = 0;
  for (let k = 0; k < wing.length; k++) { const a = wing[k], b = wing[(k + 1) % wing.length]; area += a[0] * b[1] - b[0] * a[1]; }
  if (area < 0) wing.reverse();
  mesh.extrude(wing, -0.019, 0.019);
  for (const z of [0.019, -0.019]) {
    for (let i = 0; i < 4; i++) {
      const y = 0.15 - i * 0.019;
      mesh.tube(bez([0.075 - i * 0.008, y], [0.0, y - 0.004], [-0.085 - i * 0.006, 0.108 - i * 0.007], 7).map((q) => [q[0], q[1], z]), 0.0026, 5);
    }
    // hackles down the neck, scalloped breast
    const s = z > 0 ? 0.0125 : -0.0125;
    for (let i = 0; i < 4; i++) {
      mesh.tube(bez([0.17 - i * 0.017, 0.315 - i * 0.004], [0.165 - i * 0.025, 0.235], [0.15 - i * 0.036, 0.19], 8).map((q) => [q[0], q[1], s]), 0.0027, 5);
    }
    for (let i = 0; i < 3; i++) {
      mesh.tube(bez([0.17 - i * 0.004, 0.17 - i * 0.034], [0.148 - i * 0.012, 0.145 - i * 0.034], [0.125 - i * 0.008, 0.155 - i * 0.034], 5).map((q) => [q[0], q[1], s]), 0.0024, 5);
    }
    mesh.sphere([0.172, 0.325, s], 0.0085, 10, 8);
  }
  for (const x of [-0.03, 0.05]) mesh.tube([[x, 0.05, 0], [x + 0.01, 0.0, 0]], 0.012, 5);
}

export function buildTower(ctx) {
  const { mesh, proxy } = ctx;
  const R = new Rand(1234);
  const H = TOWER.half;
  const lights = [];
  mesh.push().translate(TOWER.x, 0, TOWER.z);
  proxy.push().translate(TOWER.x, 0, TOWER.z);

  const face = (i, fn) => {
    mesh.push().rotateY((i * Math.PI) / 2).translate(0, 0, H);
    fn();
    mesh.pop();
  };

  // plinth courses
  mesh.use(M.STONE, v3.mul(STONE_COL, 0.7), 0.5, 0, 11);
  mesh.cbox(-H - 0.34, 0, -H - 0.34, H + 0.34, 0.5, H + 0.34, 0.08);
  mesh.cbox(-H - 0.18, 0.5, -H - 0.18, H + 0.18, 1.05, H + 0.18, 0.09);

  // shaft, belfry
  for (let i = 0; i < 4; i++) {
    face(i, () => {
      mesh.use(M.ASHLAR, STONE_COL, 0.75, 0, 100 + i);
      const holes = [];
      if (i === 0) holes.push({ x0: -1.25, x1: 1.25, y0: 1.05, y1: 4.9 }, { x0: -0.75, x1: 0.75, y0: 9.4, y1: 12.9 });
      else holes.push({ x0: -0.32, x1: 0.32, y0: 11, y1: 12.7 });
      holes.push({ x0: -0.22, x1: 0.22, y0: 17.2, y1: 18.8 });
      holes.push({ x0: -2.15, x1: -0.55, y0: 27.5, y1: 30.2 }, { x0: 0.55, x1: 2.15, y0: 27.5, y1: 30.2 });
      wallWithHoles(mesh, -H, H, 1.05, TOWER.eaves, 0, holes);
      // string courses and cornice
      mesh.use(M.STONE, v3.mul(STONE_COL, 1.05), 0.55, 0, 31);
      for (const y of [7.9, 15.4, 22.3, 26.9]) {
        mesh.cbox(-H - 0.16, y, -0.1, H + 0.16, y + 0.18, 0.16, 0.05);
        mesh.cbox(-H - 0.08, y - 0.12, -0.1, H + 0.08, y, 0.09, 0.04);
      }
      mesh.cbox(-H - 0.42, TOWER.eaves - 0.2, -0.2, H + 0.42, TOWER.eaves + 0.14, 0.42, 0.1);
      for (let x = -H; x <= H + 0.01; x += 0.55) mesh.cbox(x - 0.09, TOWER.eaves - 0.55, -0.05, x + 0.09, TOWER.eaves - 0.2, 0.26, 0.05);
      // belfry openings with louvres
      for (const cx of [-1.35, 1.35]) {
        mesh.push().translate(cx, 0, 0);
        mesh.use(M.STONE, v3.mul(STONE_COL, 1.1), 0.5, 0, 41);
        archMoulding(mesh, 1.6, 2.0, 0.65, 27.5, 0.06, 0.13);
        mesh.cbox(-0.95, 27.32, -0.1, 0.95, 27.5, 0.2, 0.04);
        // spandrels closing the square hole above the arch
        mesh.use(M.ASHLAR, STONE_COL, 0.75, 0, 7);
        const ap = archPts(1.6, 2.0, 0.65, 14);
        for (let k = 1; k + 1 < ap.length - 1; k++) {
          const a = ap[k], b = ap[k + 1];
          mesh.quad([a[0], a[1] + 27.5, -0.01], [b[0], b[1] + 27.5, -0.01], [b[0], 30.2, -0.01], [a[0], 30.2, -0.01], null, [0, 0, 1]);
        }
        mesh.use(M.IRON, lin(0x050505), 0.9);
        mesh.quad([-0.8, 27.5, -0.55], [0.8, 27.5, -0.55], [0.8, 30.2, -0.55], [-0.8, 30.2, -0.55]);
        mesh.use(M.WOOD, lin(0x3a2c20), 0.4, 1, 51);
        for (let y = 27.65; y < 29.9; y += 0.26) mesh.quad([-0.8, y, -0.05], [0.8, y, -0.05], [0.8, y + 0.19, -0.35], [-0.8, y + 0.19, -0.35]);
        mesh.use(M.STONE, v3.mul(STONE_COL, 0.9), 0.6);
        mesh.box(-0.06, 27.5, -0.12, 0.06, 29.9, 0.02);
        mesh.pop();
      }
      clockFace(ctx, 24.7);
      // slit windows
      if (i !== 0) {
        mesh.use(M.ASHLAR, STONE_COL, 0.75);
        const l = windowUnit(ctx, 0, 11, 0.64, 1.7, 0, { lit: i === 1 ? 0.55 : 0, mullions: 2, transoms: 4, depth: 0.25, lintel: false, reveal: STONE_COL });
        if (l && i === 1) lights.push({ ...l, face: i });
      }
      mesh.use(M.ASHLAR, STONE_COL, 0.75);
      windowUnit(ctx, 0, 17.2, 0.44, 1.6, 0, { lit: i === 0 ? 0.4 : 0, mullions: 1, transoms: 4, depth: 0.3, lintel: false, reveal: STONE_COL });
    });
  }

  // great door and the tall lit window above it
  face(0, () => {
    mesh.use(M.STONE, v3.mul(STONE_COL, 1.1), 0.5, 0, 61);
    for (let k = 0; k < 3; k++) archMoulding(mesh, 2.45 - k * 0.2, 2.6 - k * 0.05, 1.15 - k * 0.08, 1.05, 0.14 - k * 0.14, 0.12);
    mesh.use(M.ASHLAR, STONE_COL, 0.75, 0, 8);
    const ap = archPts(2.5, 2.7, 1.15, 16);
    for (let k = 1; k + 1 < ap.length - 1; k++) {
      const a = ap[k], b = ap[k + 1];
      mesh.quad([a[0], a[1] + 1.05, -0.02], [b[0], b[1] + 1.05, -0.02], [b[0], 4.9, -0.02], [a[0], 4.9, -0.02], null, [0, 0, 1]);
    }
    for (let k = 0; k < 12; k++) {
      mesh.use(M.WOOD, v3.mul(lin(0x3c2616), R.range(0.8, 1.2)), 0.35, 1, k * 3);
      const a = -1.2 + k * 0.2;
      mesh.cbox(a + 0.004, 1.05, -0.5, a + 0.196, 4.75 - Math.abs(a + 0.1) * 0.55, -0.42, 0.008);
    }
    mesh.use(M.IRON, lin(0x14100d), 0.4);
    for (const y of [1.7, 3.1]) for (const s of [-1, 1]) mesh.box(s > 0 ? 0.08 : -1.2, y, -0.425, s > 0 ? 1.2 : -0.08, y + 0.07, -0.4);
    mesh.use(M.STONE, v3.mul(STONE_COL, 0.8), 0.35, 0, 9);
    mesh.cbox(-1.9, 0.0, 0.0, 1.9, 0.35, 1.25, 0.05);
    mesh.cbox(-1.6, 0.35, 0.0, 1.6, 0.7, 0.8, 0.05);
    mesh.cbox(-1.35, 0.7, -0.1, 1.35, 1.05, 0.35, 0.05);
    // tall window
    mesh.use(M.ASHLAR, STONE_COL, 0.75);
    const l = windowUnit(ctx, 0, 9.4, 1.5, 3.2, 0, { lit: 0.75, light: [1.0, 0.62, 0.26], mullions: 3, transoms: 6, depth: 0.3, lintel: false, reveal: STONE_COL });
    if (l) lights.push({ ...l, face: 0 });
    mesh.use(M.STONE, v3.mul(STONE_COL, 1.1), 0.5);
    archMoulding(mesh, 1.6, 3.2, 0.6, 9.4, 0.05, 0.11);
  });

  // stepped corner buttresses
  mesh.use(M.ASHLAR, v3.mul(STONE_COL, 0.95), 0.75, 0, 150);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const steps = [[1.05, 9, 0.72], [9, 16, 0.55], [16, 22.3, 0.4]];
      for (const [a, b, d] of steps) {
        const cx = sx * (H - 0.35), cz = sz * H;
        mesh.cbox(cx - 0.42, a, Math.min(cz, cz + sz * d), cx + 0.42, b, Math.max(cz, cz + sz * d), 0.05);
        const cx2 = sx * H, cz2 = sz * (H - 0.35);
        mesh.cbox(Math.min(cx2, cx2 + sx * d), a, cz2 - 0.42, Math.max(cx2, cx2 + sx * d), b, cz2 + 0.42, 0.05);
      }
      // pinnacle
      mesh.push().translate(sx * (H + 0.05), TOWER.eaves + 0.14, sz * (H + 0.05));
      mesh.use(M.STONE, v3.mul(STONE_COL, 1.05), 0.55, 0, 70);
      mesh.cbox(-0.28, 0, -0.28, 0.28, 1.0, 0.28, 0.06);
      mesh.lathe([[0.36, 1.0], [0.3, 1.12], [0.05, 2.3], [0.1, 2.38], [0.0, 2.52]], 8);
      mesh.pop();
    }
  }

  // ---- slate spire ----
  const y0 = TOWER.eaves + 0.14, y1 = TOWER.spireTop;
  const rBase = H + 0.12;
  const corner = (k, r, y) => { const a = ((k + 0.5) / 8) * TAU; return [Math.sin(a) * r, y, Math.cos(a) * r]; };
  const flare = [[rBase, y0], [rBase * 0.72, y0 + 2.0], [0.16, y1]];
  const slate = lin(0x3d4147);
  for (let k = 0; k < 8; k++) {
    for (let s = 0; s + 1 < flare.length; s++) {
      const [ra, ya] = flare[s], [rb, yb] = flare[s + 1];
      roofSlope(ctx, corner(k, ra, ya), corner(k + 1, ra, ya), corner(k + 1, rb, yb), corner(k, rb, yb), 'slate', slate, true);
    }
    mesh.use(M.METAL, lin(0x5a6066), 0.3, 0, 5);
    mesh.tube([corner(k, flare[0][0] + 0.02, flare[0][1]), corner(k, flare[1][0] + 0.025, flare[1][1]), corner(k, flare[2][0], flare[2][1])], 0.055, 6);
  }
  // lucarnes
  for (let i = 0; i < 4; i++) {
    mesh.push().rotateY((i * Math.PI) / 2).translate(0, y0 + 1.1, rBase * 0.86);
    mesh.use(M.STONE, v3.mul(STONE_COL, 1.0), 0.55);
    mesh.box(-0.42, -0.6, -0.9, -0.28, 0.55, 0.14);
    mesh.box(0.28, -0.6, -0.9, 0.42, 0.55, 0.14);
    mesh.use(M.IRON, lin(0x050505), 0.9);
    mesh.quad([-0.28, -0.6, 0.0], [0.28, -0.6, 0.0], [0.28, 0.55, 0.0], [-0.28, 0.55, 0.0]);
    mesh.use(M.WOOD, lin(0x3a2c20), 0.4, 1);
    for (let y = -0.5; y < 0.4; y += 0.22) mesh.quad([-0.28, y, 0.12], [0.28, y, 0.12], [0.28, y + 0.15, -0.02], [-0.28, y + 0.15, -0.02]);
    roofSlope(ctx, [0.52, 0.5, 0.28], [0.52, 0.5, -1.0], [0, 1.1, -1.2], [0, 1.1, 0.28], 'slate', slate, true);
    roofSlope(ctx, [-0.52, 0.5, -1.0], [-0.52, 0.5, 0.28], [0, 1.1, 0.28], [0, 1.1, -1.2], 'slate', slate, true);
    mesh.use(M.STONE, v3.mul(STONE_COL, 1.0), 0.55);
    mesh.triangle([-0.42, 0.55, 0.14], [0.42, 0.55, 0.14], [0, 1.06, 0.14]);
    mesh.pop();
  }
  // copper cap and ball finial
  mesh.use(M.COPPER, lin(0x5a8a74), 0.35, 0, 3);
  mesh.lathe([[0.34, y1 - 0.75], [0.2, y1 - 0.2], [0.14, y1], [0.07, y1 + 0.12], [0.26, y1 + 0.32], [0.28, y1 + 0.46], [0.18, y1 + 0.62], [0.06, y1 + 0.7], [0.045, y1 + 1.0], [0.1, y1 + 1.08], [0.03, y1 + 1.16]], 20);
  // lightning rod: tapering copper, sharp point
  mesh.use(M.COPPER, lin(0xa8764a), 0.22, 1, 4);
  mesh.cylinder(0.034, 0.02, y1 + 1.1, TOWER.rodTop - 0.35, 10, false);
  mesh.cylinder(0.02, 0.002, TOWER.rodTop - 0.35, TOWER.rodTop, 10, false);
  mesh.sphere([0, TOWER.rodTop - 0.55, 0], 0.07, 12, 8);

  // down-conductor: copper tape down the spire, the front face and into the ground
  mesh.use(M.COPPER, lin(0x8a6a48), 0.3, 1, 7);
  const cx = 2.55;
  const path = [
    [0.05, y1 + 0.15, 0.06], [0.2, y1 - 0.4, 0.3], [1.0, y0 + 3.6, 2.3], [1.3, y0 + 2.0, rBase * 0.73 + 0.04],
    [1.8, y0 + 0.06, rBase * 0.93], [2.1, y0 + 0.2, H + 0.5], [cx, TOWER.eaves - 0.7, H + 0.46], [cx, 27.2, H + 0.2], [cx, 22.4, H + 0.2],
    [cx, 15.5, H + 0.2], [cx, 8.0, H + 0.2], [cx, 1.1, H + 0.2], [cx, 0.5, H + 0.4], [cx, -0.1, H + 0.42],
  ];
  mesh.tube(path, 0.022, 6);
  mesh.use(M.IRON, lin(0x2a241e), 0.4);
  for (let y = 1.6; y < 30; y += 1.45) mesh.box(cx - 0.06, y, H + 0.0, cx + 0.06, y + 0.045, H + 0.235);

  proxy.use(M.ASHLAR, STONE_COL, 0.75);
  proxy.box(-H, 0, -H, H, TOWER.eaves, H, 'y');
  proxy.use(M.SLATE, slate, 0.35);
  for (let k = 0; k < 8; k++) {
    proxy.quad(corner(k, flare[0][0], y0), corner(k + 1, flare[0][0], y0), corner(k + 1, flare[1][0], flare[1][1]), corner(k, flare[1][0], flare[1][1]));
    proxy.triangle(corner(k, flare[1][0], flare[1][1]), corner(k + 1, flare[1][0], flare[1][1]), [0, y1, 0]);
  }
  proxy.use(M.FARWIN, v3.mul([1.0, 0.78, 0.46], 0.55), 0.5);
  for (let i = 0; i < 4; i++) {
    proxy.push().rotateY((i * Math.PI) / 2).translate(0, 0, H + 0.05);
    proxy.quad([-1.0, 23.7, 0], [1.0, 23.7, 0], [1.0, 25.7, 0], [-1.0, 25.7, 0]);
    proxy.pop();
  }
  mesh.pop();
  proxy.pop();

  // ---- stair turret with the copper rooster ----
  mesh.push().translate(TURRET.x, 0, TURRET.z);
  proxy.push().translate(TURRET.x, 0, TURRET.z);
  mesh.use(M.ASHLAR, v3.mul(STONE_COL, 0.97), 0.75, 0, 200);
  mesh.lathe([[TURRET.r + 0.22, 0], [TURRET.r + 0.12, 0.9], [TURRET.r, 1.05], [TURRET.r, TURRET.eaves]], 28);
  mesh.use(M.STONE, v3.mul(STONE_COL, 1.05), 0.55, 0, 80);
  for (const y of [7.9, 15.4, 22.3, TURRET.eaves - 0.25]) mesh.lathe([[TURRET.r, y], [TURRET.r + 0.16, y + 0.08], [TURRET.r + 0.16, y + 0.18], [TURRET.r, y + 0.25]], 28);
  for (let k = 0; k < 8; k++) {
    const a = -0.4 + k * 0.52, y = 3.2 + k * 3.25;
    mesh.push().rotateY(a).translate(0, 0, TURRET.r + 0.005);
    mesh.use(M.WINDOW, k % 3 === 1 ? [0.55, 0.33, 0.14] : [0, 0, 0], 0.22, 0.85, k * 31);
    mesh.quad([-0.11, y, 0], [0.11, y, 0], [0.11, y + 0.85, 0], [-0.11, y + 0.85, 0], [[0, 0], [0.22, 0], [0.22, 0.85], [0, 0.85]], [0, 0, 1]);
    mesh.use(M.STONE, v3.mul(STONE_COL, 1.15), 0.5);
    mesh.box(-0.18, y - 0.1, -0.06, 0.18, y, 0.07);
    mesh.box(-0.18, y + 0.85, -0.06, 0.18, y + 0.96, 0.06);
    mesh.box(-0.18, y, -0.06, -0.11, y + 0.85, 0.045);
    mesh.box(0.11, y, -0.06, 0.18, y + 0.85, 0.045);
    mesh.pop();
  }
  const ty0 = TURRET.eaves, ty1 = TURRET.spireTop;
  const tc = (k, r, y) => { const a = (k / 12) * TAU; return [Math.sin(a) * r, y, Math.cos(a) * r]; };
  for (let k = 0; k < 12; k++) roofSlope(ctx, tc(k, TURRET.r + 0.24, ty0), tc(k + 1, TURRET.r + 0.24, ty0), tc(k + 1, 0.07, ty1), tc(k, 0.07, ty1), 'slate', slate, true);
  mesh.use(M.COPPER, lin(0x5a8a74), 0.35, 0, 9);
  mesh.lathe([[0.18, ty1 - 0.4], [0.08, ty1], [0.14, ty1 + 0.14], [0.05, ty1 + 0.26]], 16);
  mesh.tube([[0, ty1, 0], [0, TURRET.vaneTop - 0.43, 0]], 0.022, 8);
  // plain direction arms with arrow heads (no lettering)
  mesh.use(M.IRON, lin(0x1a1612), 0.35);
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2 + 0.4;
    const e = [Math.sin(a) * 0.4, ty1 + 0.42, Math.cos(a) * 0.4];
    mesh.tube([[0, ty1 + 0.42, 0], e], 0.009, 5);
    mesh.sphere(e, 0.028, 8, 6);
  }
  // the rooster, in profile, beaten copper gone green
  mesh.push().translate(0, TURRET.vaneTop - 0.46, 0).rotateY(TURRET.vaneYaw);
  mesh.use(M.COPPER, lin(0x4c6e54), 0.3, 0, 13);
  mesh.tube([[-0.36, 0, 0], [0.38, 0, 0]], 0.014, 6);
  mesh.extrude([[0.38, -0.045], [0.5, 0.0], [0.38, 0.045]], -0.008, 0.008);
  roosterSilhouette(mesh);
  mesh.pop();
  proxy.use(M.ASHLAR, STONE_COL, 0.75);
  proxy.lathe([[TURRET.r, 0], [TURRET.r, ty0]], 10);
  proxy.use(M.SLATE, slate, 0.35);
  proxy.lathe([[TURRET.r + 0.24, ty0], [0.05, ty1]], 10);
  mesh.pop();
  proxy.pop();

  // lights in world space
  const world = lights.map((l) => {
    const a = (l.face * Math.PI) / 2;
    const c = Math.cos(a), s = Math.sin(a);
    const lx = l.p[0], lz = H + l.p[2];
    return { ...l, p: [TOWER.x + lx * c + lz * s, l.p[1], TOWER.z - lx * s + lz * c], n: [s, 0, c] };
  });
  // the clock dials glow softly into the rain
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const n = [Math.sin(a), 0, Math.cos(a)];
    world.push({ p: [TOWER.x + n[0] * (H + 0.25), 24.7, TOWER.z + n[2] * (H + 0.25)], n, w: 2.5, h: 2.5, color: [1.0, 0.78, 0.46], intensity: 0.4 });
  }
  return { lights: world };
}
