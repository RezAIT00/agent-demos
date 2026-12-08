// Half-timbered and plastered town houses. Local frame: the facade faces +z,
// x runs along it, the origin sits at the middle of its foot.
import { M } from './mesh.js';
import { v3, lin, Rand, TAU } from '../util.js';

export const WARM = [1.0, 0.62, 0.28];
const LIGHTS = [[1.0, 0.6, 0.26], [1.0, 0.68, 0.34], [1.0, 0.52, 0.2], [0.95, 0.74, 0.46], [1.0, 0.64, 0.3], [0.72, 0.8, 0.9]];

// wall rectangle [x0,x1]x[y0,y1] at depth z, minus rectangular holes
export function wallWithHoles(mesh, x0, x1, y0, y1, z, holes) {
  const xs = [x0, x1], ys = [y0, y1];
  for (const h of holes) {
    if (h.x1 <= x0 || h.x0 >= x1 || h.y1 <= y0 || h.y0 >= y1) continue;
    xs.push(Math.max(x0, h.x0), Math.min(x1, h.x1));
    ys.push(Math.max(y0, h.y0), Math.min(y1, h.y1));
  }
  const uniq = (a) => [...new Set(a.map((v) => Math.round(v * 1000) / 1000))].sort((p, q) => p - q);
  const X = uniq(xs), Y = uniq(ys);
  for (let j = 0; j + 1 < Y.length; j++) {
    for (let i = 0; i + 1 < X.length; i++) {
      const cx = (X[i] + X[i + 1]) / 2, cy = (Y[j] + Y[j + 1]) / 2;
      if (holes.some((h) => cx > h.x0 && cx < h.x1 && cy > h.y0 && cy < h.y1)) continue;
      mesh.quad([X[i], Y[j], z], [X[i + 1], Y[j], z], [X[i + 1], Y[j + 1], z], [X[i], Y[j + 1], z],
        [[X[i], Y[j]], [X[i + 1], Y[j]], [X[i + 1], Y[j + 1]], [X[i], Y[j + 1]]], [0, 0, 1]);
    }
  }
}

// beam between two points in the facade plane, protruding to depth d
export function beam(mesh, ax, ay, bx, by, z, w, d) {
  const L = Math.hypot(bx - ax, by - ay);
  mesh.push().translate(ax, ay, z).rotateZ(Math.atan2(by - ay, bx - ax));
  mesh.cur.uvOffset = ax * 3.1 + ay * 1.7;
  mesh.cbox(0, -w / 2, -0.04, L, w / 2, d, 0.012);
  mesh.cur.uvOffset = 0;
  mesh.pop();
}

/**
 * A casement window in an opening cx,cy (sill) w x h on the wall plane z.
 * Returns the light it throws, in local coordinates, if lit.
 */
export function windowUnit(ctx, cx, y0, w, h, z, opts) {
  const { mesh, R } = ctx;
  const x0 = cx - w / 2, x1 = cx + w / 2, y1 = y0 + h;
  const depth = opts.depth ?? 0.14;
  const zg = z - depth;
  const lit = opts.lit ?? 0;
  const col = opts.light || R.pick(LIGHTS);
  const wallCol = mesh.cur.color;
  // reveal
  mesh.use(M.PLASTER, opts.reveal || wallCol, 0.85, 0, R.f() * 40);
  mesh.quad([x0, y0, zg], [x0, y0, z], [x0, y1, z], [x0, y1, zg]);
  mesh.quad([x1, y0, z], [x1, y0, zg], [x1, y1, zg], [x1, y1, z]);
  mesh.quad([x0, y1, z], [x1, y1, z], [x1, y1, zg], [x0, y1, zg]);
  mesh.quad([x0, y0, zg], [x1, y0, zg], [x1, y0, z], [x0, y0, z]);
  // glass with the room behind it
  const seed = Math.floor(R.f() * 4096);
  mesh.use(M.WINDOW, [col[0] * lit, col[1] * lit, col[2] * lit], w, h, seed);
  mesh.quad([x0, y0, zg], [x1, y0, zg], [x1, y1, zg], [x0, y1, zg], [[0, 0], [w, 0], [w, h], [0, h]], [0, 0, 1]);
  // frame and glazing bars
  const fc = opts.frame || lin(0x2c1d12);
  mesh.use(M.PAINT, fc, 0.45, 0, seed % 17);
  const f = 0.055, zf = zg + 0.035;
  mesh.cbox(x0, y0, zg - 0.01, x1, y0 + f, zf, 0.008);
  mesh.cbox(x0, y1 - f, zg - 0.01, x1, y1, zf, 0.008);
  mesh.cbox(x0, y0 + f, zg - 0.01, x0 + f, y1 - f, zf, 0.008);
  mesh.cbox(x1 - f, y0 + f, zg - 0.01, x1, y1 - f, zf, 0.008);
  const nx = opts.mullions ?? 2;
  for (let i = 1; i < nx; i++) {
    const x = x0 + (w * i) / nx;
    mesh.box(x - 0.024, y0 + f, zg - 0.01, x + 0.024, y1 - f, zf - 0.006);
  }
  const ny = opts.transoms ?? 3;
  for (let j = 1; j < ny; j++) {
    const y = y0 + (h * j) / ny;
    mesh.box(x0 + f, y - 0.012, zg - 0.01, x1 - f, y + 0.012, zf - 0.016);
  }
  // sill and lintel
  mesh.use(M.STONE, lin(0x8a8378), 0.5, 0, R.f() * 9);
  mesh.cbox(x0 - 0.09, y0 - 0.085, z - 0.04, x1 + 0.09, y0, z + 0.085, 0.015);
  if (opts.lintel !== false) {
    mesh.use(M.TIMBER, opts.timber || lin(0x2e2016), 0.55, 0, R.f() * 50);
    mesh.cbox(x0 - 0.1, y1, z - 0.04, x1 + 0.1, y1 + 0.12, z + 0.05, 0.012);
  }
  // shutters
  if (opts.shutters) {
    const sc = opts.shutters;
    const sw = w / 2;
    for (const side of [-1, 1]) {
      const hx = side < 0 ? x0 : x1;
      const ang = R.range(0.04, 0.35);
      mesh.push().translate(hx, y0, z + 0.03).rotateY(side * ang);
      mesh.use(M.PAINT, sc, 0.5, 1, R.f() * 30);
      const a = side < 0 ? -sw : 0, b = side < 0 ? 0 : sw;
      mesh.cbox(a + 0.008, 0.0, 0, b - 0.008, h, 0.04, 0.008);
      mesh.use(M.PAINT, v3.mul(sc, 0.8), 0.5, 1, R.f() * 30);
      for (let k = 0; k < 9; k++) mesh.box(a + 0.07, 0.1 + k * ((h - 0.2) / 9), 0.038, b - 0.07, 0.1 + k * ((h - 0.2) / 9) + 0.045, 0.052);
      mesh.use(M.IRON, lin(0x15120f), 0.5);
      mesh.box(a + 0.02, 0.16, 0.05, b - 0.02, 0.19, 0.058);
      mesh.box(a + 0.02, h - 0.19, 0.05, b - 0.02, h - 0.16, 0.058);
      mesh.pop();
    }
  }
  // window box with geraniums
  if (opts.flowers) {
    mesh.use(M.PAINT, lin(0x33261c), 0.6);
    mesh.cbox(x0 - 0.02, y0 - 0.26, z + 0.03, x1 + 0.02, y0 - 0.09, z + 0.23, 0.01);
    const n = Math.floor(w * 120);
    for (let i = 0; i < n; i++) {
      const p = [R.range(x0, x1), y0 - 0.1 + R.range(-0.015, 0.12), z + R.range(0.06, 0.25)];
      const red = R.chance(0.13);
      mesh.use(M.LEAF, red ? lin(R.pick([0xa81c14, 0xc43022, 0xb01850])) : lin(R.pick([0x2f4a1c, 0x3c5a22, 0x24381a])), 0.4, red ? 1 : 0, R.f() * 20);
      leafQuad(mesh, p, R, red ? 0.024 : 0.038);
    }
  }
  if (lit > 0.05) return { p: [cx, y0 + h / 2, z + 0.05], n: [0, 0, 1], w, h, color: col, intensity: lit };
  return null;
}

export function leafQuad(mesh, p, R, s) {
  const a = R.f() * TAU, b = R.range(-0.9, 0.9);
  const u = [Math.cos(a) * Math.cos(b), Math.sin(b), Math.sin(a) * Math.cos(b)];
  let w = v3.cross(u, [R.f() - 0.5, 1, R.f() - 0.5]);
  w = v3.norm(w);
  const n = v3.norm(v3.cross(u, w));
  const pts = [v3.add(p, v3.mul(u, -s)), v3.add(p, v3.mul(w, s * 0.62)), v3.add(p, v3.mul(u, s)), v3.add(p, v3.mul(w, -s * 0.62))];
  const ids = pts.map((q, i) => mesh.vert(q, n, i === 2 ? 1 : i === 0 ? 0 : 0.5, i === 1 ? 1 : i === 3 ? 0 : 0.5));
  mesh.quadI(ids[0], ids[1], ids[2], ids[3]);
}

// one slope of a roof from eave line to ridge line, covered in individual tiles
export function roofSlope(ctx, e0, e1, r1, r0, kind, color, tiled = true) {
  const { mesh, R } = ctx;
  const along = v3.sub(e1, e0);
  const W = v3.len(along);
  const ax = v3.norm(along);
  // square to the eave: the hips of a narrowing face are then given by the skews alone
  const edge = v3.sub(r0, e0);
  const upv = v3.sub(edge, v3.mul(ax, v3.dot(edge, ax)));
  const S = v3.len(upv);
  const up = v3.norm(upv);
  const n = v3.norm(v3.cross(ax, up));
  const mid = kind === 'slate' ? M.SLATE : M.TILE;
  // deck
  mesh.use(mid, v3.mul(color, 0.7), 0.4, 1, R.f() * 9);
  mesh.quad(e0, e1, r1, r0, [[0, 0], [W, 0], [v3.dot(v3.sub(r1, e0), ax), S], [v3.dot(v3.sub(r0, e0), ax), S]], n);
  if (!tiled) return;
  const tw = kind === 'slate' ? 0.24 : 0.185;
  const gauge = kind === 'slate' ? 0.17 : 0.155;
  const rows = Math.floor(S / gauge);
  const skew0 = v3.dot(v3.sub(r0, e0), ax), skew1 = v3.dot(v3.sub(r1, e1), ax);
  for (let j = 0; j < rows; j++) {
    const s0 = j * gauge - 0.03, s1 = s0 + gauge * 1.4;
    const t = (j * gauge) / S;
    const left = skew0 * t, right = W + skew1 * t;
    let x = left - (j % 2) * tw * 0.5;
    while (x < right - 0.02) {
      const w = tw * R.range(0.9, 1.1);
      const a = Math.max(left, x + 0.003), b = Math.min(right, x + w - 0.003);
      x += w;
      if (b - a < 0.04) continue;
      const lift = R.range(0.006, 0.016);
      const slip = R.range(-0.008, 0.008);
      const shade = R.range(0.72, 1.25);
      const mossy = R.chance(0.05);
      mesh.use(mid, mossy ? v3.lerp(v3.mul(color, shade * 0.8), lin(0x2e3a1c), 0.3) : v3.mul(color, shade), kind === 'slate' ? 0.28 : 0.42, 0, R.f() * 100);
      const at = (u, s, off) => v3.add(v3.add(v3.add(e0, v3.mul(ax, u)), v3.mul(up, s)), v3.mul(n, off));
      // trim the upper corners to the hips, or they stick out past a narrowing roof
      const tTop = Math.min(1, s1 / S);
      const lt = skew0 * tTop, rt = Math.max(lt, W + skew1 * tTop);
      const a2 = Math.min(rt, Math.max(lt, a)), b2 = Math.min(rt, Math.max(lt, b));
      const p0 = at(a, s0 + slip, 0.014 + lift), p1 = at(b, s0 + slip, 0.014 + lift * 0.7), p2 = at(b2, Math.min(S, s1), 0.006), p3 = at(a2, Math.min(S, s1), 0.006);
      const nn = v3.norm(v3.add(n, v3.mul(up, -0.09)));
      mesh.quad(p0, p1, p2, p3, [[a, s0], [b, s0], [b, s1], [a, s1]], nn);
      // lower edge thickness
      const q0 = v3.add(p0, v3.mul(n, -0.013)), q1 = v3.add(p1, v3.mul(n, -0.013));
      mesh.quad(q0, q1, p1, p0);
    }
  }
}

function chimney(ctx, x, z, y0, y1, w, d, corona) {
  const { mesh, proxy, R } = ctx;
  mesh.use(M.BRICK, lin(R.pick([0x7a3a28, 0x8a4a32, 0x6a342a])), 0.8, 0, R.f() * 99);
  mesh.box(x - w / 2, y0, z - d / 2, x + w / 2, y1, z + d / 2, 'y');
  proxy.use(M.BRICK, lin(0x6a3424), 0.8);
  proxy.box(x - w / 2, y0, z - d / 2, x + w / 2, y1, z + d / 2, 'y');
  mesh.use(M.STONE, lin(0x77716a), 0.55, 0, 3);
  mesh.cbox(x - w / 2 - 0.07, y1, z - d / 2 - 0.07, x + w / 2 + 0.07, y1 + 0.12, z + d / 2 + 0.07, 0.025);
  // lead flashing
  mesh.use(M.METAL, lin(0x4a5056), 0.3);
  mesh.box(x - w / 2 - 0.015, y0 + 0.5, z - d / 2 - 0.015, x + w / 2 + 0.015, y0 + 0.66, z + d / 2 + 0.015, 'yY');
  const pots = Math.max(1, Math.round(w / 0.34));
  for (let i = 0; i < pots; i++) {
    const px = x - w / 2 + (w * (i + 0.5)) / pots;
    mesh.push().translate(px, y1 + 0.12, z);
    mesh.use(M.TILE, lin(0x9a4e2c), 0.45, 2, i);
    mesh.lathe([[0.12, 0], [0.105, 0.04], [0.085, 0.34], [0.1, 0.38], [0.1, 0.42], [0.075, 0.42]], 12);
    if (corona && i === 0) {
      // iron cowl, the highest point of the stack
      mesh.use(M.IRON, lin(0x1c1a18), 0.35);
      for (let k = 0; k < 3; k++) {
        const a = (k * TAU) / 3;
        mesh.tube([[Math.sin(a) * 0.09, 0.4, Math.cos(a) * 0.09], [Math.sin(a) * 0.09, 0.56, Math.cos(a) * 0.09]], 0.008, 5);
      }
      mesh.lathe([[0.14, 0.55], [0.1, 0.62], [0.02, 0.68], [0.012, 0.8], [0.0, 0.82]], 12);
    }
    mesh.pop();
  }
}

function gutterRun(ctx, x0, x1, y, z, downpipeX, groundY = 0) {
  const { mesh } = ctx;
  mesh.use(M.METAL, lin(0x2c3234), 0.25, 0, 2);
  const seg = 14;
  // open half pipe
  for (let k = 0; k < seg / 2; k++) {
    const a0 = Math.PI + (k * Math.PI) / (seg / 2), a1 = Math.PI + ((k + 1) * Math.PI) / (seg / 2);
    const r = 0.075;
    const p = (x, a) => [x, y + Math.sin(a) * r, z + Math.cos(a) * r];
    mesh.quad(p(x0, a0), p(x1, a0), p(x1, a1), p(x0, a1), null, [0, -Math.sin((a0 + a1) / 2), -Math.cos((a0 + a1) / 2)]);
    mesh.quad(p(x1, a0), p(x0, a0), p(x0, a1), p(x1, a1), null, [0, Math.sin((a0 + a1) / 2), Math.cos((a0 + a1) / 2)]);
  }
  mesh.tube([[x0, y, z + 0.076], [x1, y, z + 0.076]], 0.011, 6);
  for (let x = x0 + 0.35; x < x1; x += 0.8) mesh.box(x - 0.012, y - 0.02, z - 0.1, x + 0.012, y + 0.005, z + 0.07);
  if (downpipeX !== null) {
    const dx = downpipeX;
    mesh.tube([[dx, y - 0.05, z], [dx, y - 0.25, z - 0.04], [dx, y - 0.75, z - 0.3], [dx, y - 1.0, z - 0.34], [dx, groundY + 0.4, z - 0.34], [dx, groundY + 0.22, z - 0.3], [dx, groundY + 0.12, z - 0.2]], 0.047, 8);
    for (let yy = groundY + 1.2; yy < y - 1.2; yy += 1.7) {
      mesh.push().translate(dx, yy, z - 0.34);
      mesh.cylinder(0.058, 0.058, 0, 0.05, 8, false);
      mesh.pop();
    }
  }
}

function door(ctx, cx, z, w, h, color, step) {
  const { mesh, R } = ctx;
  const x0 = cx - w / 2, x1 = cx + w / 2;
  const zg = z - 0.18;
  mesh.use(M.STONE, lin(0x7d766c), 0.55, 0, 1);
  mesh.quad([x0, 0, zg], [x0, 0, z], [x0, h, z], [x0, h, zg]);
  mesh.quad([x1, 0, z], [x1, 0, zg], [x1, h, zg], [x1, h, z]);
  mesh.quad([x0, h, z], [x1, h, z], [x1, h, zg], [x0, h, zg]);
  const n = Math.max(3, Math.round(w / 0.19));
  for (let i = 0; i < n; i++) {
    mesh.use(M.WOOD, v3.mul(color, R.range(0.8, 1.15)), 0.4, 1, R.f() * 60);
    const a = x0 + (w * i) / n, b = x0 + (w * (i + 1)) / n;
    mesh.cbox(a + 0.003, step, zg - 0.05, b - 0.003, h, zg + 0.005, 0.006);
  }
  mesh.use(M.IRON, lin(0x14110e), 0.42);
  for (const yy of [step + 0.35, h - 0.45]) mesh.box(x0 + 0.02, yy, zg + 0.004, x1 - 0.12, yy + 0.05, zg + 0.016);
  for (let i = 0; i < n * 2; i++) {
    for (const yy of [step + 0.375, h - 0.425]) mesh.sphere([x0 + 0.06 + (i * (w - 0.2)) / (n * 2), yy, zg + 0.018], 0.011, 6, 4);
  }
  mesh.use(M.GILT, lin(0x8a6a2a), 0.3);
  mesh.sphere([x1 - 0.14, 1.05, zg + 0.05], 0.034, 12, 8);
  // knocker ring
  const ring = [];
  for (let k = 0; k <= 16; k++) ring.push([cx + Math.sin((k / 16) * TAU) * 0.055, 1.45 + Math.cos((k / 16) * TAU) * 0.055, zg + 0.025]);
  mesh.tube(ring, 0.008, 5, false);
  mesh.use(M.STONE, lin(0x6f6a62), 0.4, 0, 5);
  mesh.cbox(x0 - 0.18, 0, z - 0.2, x1 + 0.18, step, z + 0.22, 0.03);
}

// striped canvas awning on iron stays, sagging between them
export function awning(ctx, cx, y, w, depth, drop, colA, colB, z = 0) {
  const { mesh, proxy, R } = ctx;
  const x0 = cx - w / 2;
  const sag = (u, v) => Math.sin(u * Math.PI * 4) ** 2 * 0.035 * Math.sin(v * Math.PI * 0.9);
  const fn = (u, v) => [x0 + u * w, y - v * drop - sag(u, v), z + 0.02 + v * depth];
  mesh.use(M.CANVAS, colA, 0.62, packRGB(colB), R.f() * 10);
  mesh.surface(fn, Math.ceil(w * 14), 12, [w, Math.hypot(depth, drop)], true);
  mesh.use(M.CANVAS, v3.mul(colA, 0.6), 0.8, packRGB(v3.mul(colB, 0.6)), 3);
  mesh.surface((u, v) => { const p = fn(u, v); p[1] -= 0.006; return p; }, Math.ceil(w * 14), 12, [w, Math.hypot(depth, drop)], false);
  // scalloped valance
  const vn = Math.round(w / 0.24);
  for (let i = 0; i < vn; i++) {
    const a = i / vn, b = (i + 1) / vn;
    const pa = fn(a, 1), pb = fn(b, 1);
    const steps = 6;
    for (let k = 0; k < steps; k++) {
      const u0 = k / steps, u1 = (k + 1) / steps;
      const d0 = 0.09 + Math.sin(u0 * Math.PI) * 0.07, d1 = 0.09 + Math.sin(u1 * Math.PI) * 0.07;
      const p0 = v3.lerp(pa, pb, u0), p1 = v3.lerp(pa, pb, u1);
      mesh.use(M.CANVAS, colA, 0.62, packRGB(colB), 4);
      mesh.quad([p0[0], p0[1] - d0, p0[2]], [p1[0], p1[1] - d1, p1[2]], p1, p0,
        [[(a + (b - a) * u0) * w, 0], [(a + (b - a) * u1) * w, 0], [(a + (b - a) * u1) * w, d1], [(a + (b - a) * u0) * w, d0]]);
    }
  }
  mesh.use(M.IRON, lin(0x1a1714), 0.4);
  for (const u of [0.005, 0.5, 0.995]) {
    const e = fn(u, 1);
    mesh.tube([[e[0], y - drop - 0.55, z + 0.03], [e[0], e[1] - 0.02, e[2] - 0.03]], 0.014, 6);
  }
  mesh.tube([fn(0, 1), fn(1, 1)], 0.018, 6);
  proxy.use(M.CANVAS, v3.mul(v3.lerp(colA, colB, 0.5), 1), 0.7);
  proxy.quad(fn(0, 1), fn(1, 1), fn(1, 0), fn(0, 0));
}

export function packRGB(c) {
  const f = (v) => Math.round(Math.sqrt(Math.max(0, Math.min(1, v))) * 63);
  return f(c[0]) * 4096 + f(c[1]) * 64 + f(c[2]);
}

// ---- wrought-iron hanging signs: pictures only ----
function scroll(mesh, cx, cy, cz, r0, turns, dir, thick) {
  const pts = [];
  const n = Math.round(turns * 18);
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const a = t * turns * TAU;
    const r = r0 * (1 - t * 0.78);
    pts.push([cx, cy + Math.sin(a * dir) * r, cz + Math.cos(a) * r]);
  }
  mesh.tube(pts, thick, 6);
}

export function hangingSign(ctx, x, y, z, kind) {
  const { mesh, R } = ctx;
  mesh.push().translate(x, y, z);
  mesh.use(M.IRON, lin(0x17140f), 0.36);
  mesh.box(-0.04, -0.28, 0, 0.04, 0.2, 0.025);
  mesh.tube([[0, 0.1, 0.01], [0, 0.1, 0.98]], 0.019, 8);
  mesh.sphere([0, 0.1, 1.0], 0.034, 10, 8);
  mesh.tube([[0, -0.24, 0.02], [0, -0.16, 0.2], [0, 0.0, 0.42], [0, 0.09, 0.62]], 0.012, 6);
  scroll(mesh, 0, 0.23, 0.17, 0.11, 1.7, 1, 0.008);
  scroll(mesh, 0, -0.02, 0.18, 0.09, 1.6, -1, 0.008);
  scroll(mesh, 0, 0.2, 0.46, 0.075, 1.5, 1, 0.007);
  scroll(mesh, 0, 0.18, 0.72, 0.055, 1.4, 1, 0.006);
  // chains
  for (const zz of [0.36, 0.8]) {
    for (let i = 0; i < 4; i++) {
      const yy = 0.075 - i * 0.045;
      const ring = [];
      for (let k = 0; k <= 10; k++) {
        const a = (k / 10) * TAU;
        const rx = i % 2 ? Math.cos(a) * 0.012 : 0, rz = i % 2 ? 0 : Math.cos(a) * 0.012;
        ring.push([rx, yy + Math.sin(a) * 0.028, zz + rz]);
      }
      mesh.tube(ring, 0.0042, 4, false);
    }
  }
  mesh.push().translate(0, -0.38, 0.58).rotateY(Math.PI / 2);
  const gold = lin(0xb08a34);
  // frame hoop
  const hoop = [];
  for (let k = 0; k <= 40; k++) { const a = (k / 40) * TAU; hoop.push([Math.sin(a) * 0.3, Math.cos(a) * 0.27 - 0.01, 0]); }
  mesh.use(M.IRON, lin(0x17140f), 0.36);
  mesh.tube(hoop, 0.011, 6, false);
  mesh.tube([[-0.22, 0.17, 0], [-0.22, 0.24, 0]], 0.006, 5);
  mesh.tube([[0.22, 0.17, 0], [0.22, 0.24, 0]], 0.006, 5);
  mesh.use(M.GILT, gold, 0.28, 0, 2);
  if (kind === 'pretzel') {
    const pts = [];
    const P = [[-0.07, -0.17], [0.03, -0.06], [0.1, 0.05], [0.2, 0.07], [0.22, -0.04], [0.15, -0.16], [0.0, -0.2], [-0.15, -0.16], [-0.22, -0.04], [-0.2, 0.07], [-0.1, 0.05], [-0.03, -0.06], [0.07, -0.17]];
    for (let i = 0; i + 1 < P.length; i++) {
      for (let k = 0; k < 6; k++) {
        const t = k / 6;
        const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)];
        const c = (d) => 0.5 * (2 * p1[d] + (-p0[d] + p2[d]) * t + (2 * p0[d] - 5 * p1[d] + 4 * p2[d] - p3[d]) * t * t + (-p0[d] + 3 * p1[d] - 3 * p2[d] + p3[d]) * t * t * t);
        pts.push([c(0), c(1) + 0.04, Math.sin((i + t) * 1.4) * 0.012]);
      }
    }
    mesh.use(M.GILT, lin(0xa86a28), 0.35, 0, 3);
    mesh.tube(pts, 0.027, 10);
    mesh.use(M.CERAMIC, lin(0xe8e0d0), 0.3);
    for (let i = 0; i < 60; i++) {
      const p = pts[Math.floor(R.f() * pts.length)];
      mesh.sphere([p[0] + R.range(-0.012, 0.012), p[1] + R.range(-0.012, 0.012), p[2] + 0.025], 0.0035, 5, 4);
    }
  } else if (kind === 'key') {
    const bow = [];
    for (let k = 0; k <= 24; k++) { const a = (k / 24) * TAU; bow.push([-0.13 + Math.cos(a) * 0.075, Math.sin(a) * 0.075, 0]); }
    mesh.tube(bow, 0.02, 8, false);
    mesh.tube([[-0.055, 0, 0], [0.2, 0, 0]], 0.022, 8);
    mesh.cbox(0.13, -0.095, -0.012, 0.155, -0.01, 0.012, 0.004);
    mesh.cbox(0.175, -0.075, -0.012, 0.2, -0.01, 0.012, 0.004);
    mesh.cbox(0.13, -0.095, -0.012, 0.2, -0.072, 0.012, 0.004);
    mesh.sphere([-0.04, 0, 0], 0.032, 10, 8);
  } else if (kind === 'boot') {
    mesh.use(M.LEATHER, lin(0x6a3418), 0.32, 0, 4);
    mesh.extrude([[-0.1, 0.17], [-0.105, -0.17], [0.15, -0.17], [0.19, -0.13], [0.17, -0.08], [0.05, -0.055], [0.025, 0.0], [0.04, 0.17]], -0.03, 0.03);
    mesh.use(M.GILT, gold, 0.28);
    mesh.box(-0.11, 0.145, -0.035, 0.048, 0.18, 0.035);
    mesh.box(-0.11, -0.19, -0.035, 0.16, -0.165, 0.035);
    for (let i = 0; i < 5; i++) mesh.sphere([0.005, 0.1 - i * 0.032, 0.033], 0.007, 6, 4);
  } else if (kind === 'fish') {
    const body = [];
    for (let k = 0; k < 28; k++) {
      const a = (k / 28) * TAU;
      body.push([Math.cos(a) * 0.17 + 0.03, Math.sin(a) * 0.085 * (1 + 0.15 * Math.cos(a))]);
    }
    mesh.use(M.GILT, lin(0x9aa6a8), 0.25, 0, 5);
    mesh.extrude(body, -0.024, 0.024);
    mesh.extrude([[-0.12, 0.0], [-0.235, -0.095], [-0.2, 0.0], [-0.235, 0.095]], -0.012, 0.012);
    mesh.extrude([[0.0, 0.08], [0.08, 0.082], [0.02, 0.14]], -0.008, 0.008);
    mesh.use(M.IRON, lin(0x0c0a08), 0.2);
    mesh.sphere([0.14, 0.022, 0.025], 0.014, 8, 6);
    mesh.sphere([0.14, 0.022, -0.025], 0.014, 8, 6);
    mesh.use(M.GILT, gold, 0.28);
    for (let i = 0; i < 4; i++) {
      for (const zz of [0.027, -0.027]) {
        const arc = [];
        for (let k = 0; k <= 8; k++) { const a = -1.1 + (k / 8) * 2.2; arc.push([0.06 - i * 0.045 - Math.cos(a) * 0.035, Math.sin(a) * 0.062, zz]); }
        mesh.tube(arc, 0.0045, 4);
      }
    }
  } else {
    mesh.use(M.CERAMIC, lin(0x2a5a72), 0.15, 0, 6);
    mesh.push().scale(1, 1, 0.55);
    mesh.lathe([[0.05, -0.13], [0.11, -0.11], [0.145, -0.04], [0.125, 0.045], [0.07, 0.08], [0.072, 0.095]], 20);
    mesh.pop();
    mesh.tube([[0.11, -0.04, 0], [0.19, -0.0, 0], [0.22, 0.06, 0], [0.245, 0.085, 0]], (t) => 0.03 - t * 0.018, 8);
    const handle = [];
    for (let k = 0; k <= 12; k++) { const a = Math.PI * 0.5 + (k / 12) * Math.PI; handle.push([-0.12 + Math.cos(a) * 0.09, -0.015 + Math.sin(a) * 0.065, 0]); }
    mesh.tube(handle, 0.017, 8);
    mesh.use(M.GILT, gold, 0.28);
    mesh.lathe([[0.075, 0.092], [0.05, 0.118], [0.012, 0.126], [0.024, 0.15], [0.0, 0.17]], 16);
    mesh.push().scale(1, 1, 0.57);
    mesh.lathe([[0.146, -0.048], [0.15, -0.035], [0.146, -0.022]], 20);
    mesh.pop();
  }
  mesh.pop();
  mesh.pop();
}

/**
 * Build one house. spec: {w, d, floors, groundH, floorH, style, wall, timber, roof,
 * roofColor, gable, jetty, shop, sign, awning:[a,b], seed, litChance, openSides,
 * chimneys, coronaChimney, antennaAt, dormers}
 * Returns {lights, eaves, topY, anchors}
 */
export function house(ctx, spec) {
  const { mesh, proxy, R } = ctx;
  const W = spec.w, D = spec.d;
  const floors = spec.floors;
  const gh = spec.groundH ?? R.range(3.0, 3.4);
  const fh = spec.floorH ?? R.range(2.6, 2.95);
  const jetty = spec.jetty ?? 0;
  const wall = spec.wall;
  const timber = spec.timber || lin(0x2e2016);
  const lights = [];
  const addLight = (l) => { if (l) lights.push(l); };
  const x0 = -W / 2, x1 = W / 2;
  const litChance = spec.litChance ?? 0.55;
  const anchors = { windows: [] };

  // ---- ground floor ----
  const shopW = spec.shop ? Math.min(2.5, W * 0.45) : 0;
  const doorW = R.range(1.05, 1.25);
  const doorX = spec.doorX ?? (R.chance(0.5) ? x0 + doorW / 2 + 0.55 : x1 - doorW / 2 - 0.55);
  const holes = [{ x0: doorX - doorW / 2, x1: doorX + doorW / 2, y0: 0, y1: 2.45 }];
  let shopX = 0;
  if (spec.shop) {
    shopX = doorX < 0 ? x1 - shopW / 2 - 0.45 : x0 + shopW / 2 + 0.45;
    holes.push({ x0: shopX - shopW / 2, x1: shopX + shopW / 2, y0: 0.85, y1: 2.5 });
  }
  let gwX = null;
  const free = spec.shop ? null : (doorX < 0 ? x1 - 1.4 : x0 + 1.4);
  if (free !== null) { gwX = free; holes.push({ x0: gwX - 0.6, x1: gwX + 0.6, y0: 1.05, y1: 2.3 }); }
  const stoneGround = spec.stoneGround ?? R.chance(0.6);
  mesh.use(stoneGround ? M.ASHLAR : M.PLASTER, stoneGround ? lin(R.pick([0x8a8172, 0x7a746a, 0x968a76])) : wall, 0.8, 0, R.f() * 60);
  wallWithHoles(mesh, x0, x1, 0.45, gh, 0, holes);
  // plinth
  mesh.use(M.STONE, lin(0x5c564e), 0.5, 0, R.f() * 40);
  for (let x = x0; x < x1 - 0.1;) {
    const w = Math.min(R.range(0.6, 1.2), x1 - x);
    if (!(x + w > doorX - doorW / 2 - 0.18 && x < doorX + doorW / 2 + 0.18)) mesh.cbox(x + 0.006, 0, -0.06, x + w - 0.006, 0.45, 0.07 + R.f() * 0.015, 0.025);
    x += w;
  }
  door(ctx, doorX, 0, doorW, 2.45, lin(R.pick([0x3a2414, 0x22342a, 0x3a1c18, 0x1c2a3a])), 0.16);
  anchors.door = [doorX, 0, 0.1];
  // lintel beam over the door
  mesh.use(M.TIMBER, timber, 0.55, 0, R.f() * 50);
  mesh.cbox(doorX - doorW / 2 - 0.15, 2.45, -0.04, doorX + doorW / 2 + 0.15, 2.62, 0.07, 0.02);
  if (gwX !== null) {
    mesh.use(M.PLASTER, wall, 0.8);
    addLight(windowUnit(ctx, gwX, 1.05, 1.2, 1.25, 0, { lit: R.chance(0.7) ? R.range(0.45, 0.9) : 0, mullions: 2, transoms: 3, timber, flowers: R.chance(0.35) }));
  }
  if (spec.shop) {
    mesh.use(M.PLASTER, wall, 0.8);
    const l = windowUnit(ctx, shopX, 0.85, shopW, 1.65, 0, { lit: 1.0, light: [1.0, 0.66, 0.32], mullions: 4, transoms: 4, depth: 0.1, frame: lin(R.pick([0x1d3024, 0x35140f, 0x14202e])) });
    if (l) { l.shop = true; addLight(l); }
    anchors.shop = [shopX, 0.85, 0.0];
    // stall board under the shop window with wares
    mesh.use(M.WOOD, lin(0x4a3420), 0.5, 0, 8);
    mesh.cbox(shopX - shopW / 2 - 0.08, 0.72, -0.02, shopX + shopW / 2 + 0.08, 0.8, 0.24, 0.012);
    for (let i = 0; i < shopW * 7; i++) {
      const px = shopX - shopW / 2 + 0.07 + i * 0.14, pz = 0.12 + R.range(-0.03, 0.05);
      mesh.push().translate(px, 0.8, pz);
      if (R.chance(0.5)) {
        mesh.use(M.CERAMIC, lin(R.pick([0xb08a50, 0x8a3a24, 0xd8ccb0, 0x3a5a6a])), 0.2, 0, i);
        const s = R.range(0.7, 1.2);
        mesh.lathe([[0.03 * s, 0], [0.055 * s, 0.03 * s], [0.045 * s, 0.1 * s], [0.025 * s, 0.13 * s], [0.032 * s, 0.15 * s], [0.0, 0.15 * s]], 12);
      } else {
        mesh.use(M.FRUIT, lin(R.pick([0xa86a28, 0xc08a40, 0x8a5420])), 0.55, 1, i);
        mesh.sphere([0, 0.045, 0], 0.06, 12, 8, 0.7);
      }
      mesh.pop();
    }
  }
  if (spec.awning) {
    const ax = spec.shop ? shopX : doorX;
    awning(ctx, ax, Math.min(gh - 0.15, 3.05), (spec.shop ? shopW : doorW) + 0.7, 1.15, 0.42, spec.awning[0], spec.awning[1]);
  }
  if (spec.sign) {
    const sx = spec.shop ? (shopX > doorX ? shopX - shopW / 2 - 0.25 : shopX + shopW / 2 + 0.25) : doorX + (doorX < 0 ? 0.8 : -0.8);
    hangingSign(ctx, sx, gh + 0.25, 0.04, spec.sign);
    anchors.sign = [sx, gh - 0.13, 0.62];
  }

  // ---- upper floors ----
  let y = gh;
  let z = 0;
  for (let f = 1; f < floors; f++) {
    z += jetty;
    const yTop = y + fh;
    // jetty: joist ends and bressumer
    mesh.use(M.TIMBER, timber, 0.55, 0, R.f() * 50);
    if (jetty > 0) {
      mesh.quad([x0, y, z - jetty], [x1, y, z - jetty], [x1, y, z], [x0, y, z], null, [0, -1, 0]);
      for (let x = x0 + 0.2; x < x1; x += 0.52) mesh.cbox(x - 0.07, y - 0.12, z - jetty - 0.1, x + 0.07, y + 0.02, z + 0.02, 0.02);
    }
    // windows
    const nWin = Math.max(1, Math.floor((W - 0.8) / 2.2));
    const wHoles = [];
    const ww = R.range(0.9, 1.15), wh = Math.min(fh - 1.15, R.range(1.2, 1.45));
    const wy = y + 0.82;
    for (let i = 0; i < nWin; i++) {
      const cx = x0 + (W * (i + 0.5)) / nWin;
      wHoles.push({ x0: cx - ww / 2, x1: cx + ww / 2, y0: wy, y1: wy + wh, cx });
    }
    mesh.use(M.PLASTER, wall, 0.85, 0, R.f() * 60);
    wallWithHoles(mesh, x0, x1, y, yTop, z, wHoles);
    const shutterColor = spec.shutters ? spec.shutters : null;
    for (const h of wHoles) {
      mesh.use(M.PLASTER, wall, 0.85);
      const forced = spec.catWindow && spec.catWindow.floor === f && Math.abs(h.cx - spec.catWindow.x) < W / nWin / 2;
      if (forced) {
        anchors.cat = { x: h.cx, y: wy, z, w: ww, h: wh };
        continue;
      }
      const lit = R.chance(litChance) ? R.range(0.22, 0.8) : 0;
      addLight(windowUnit(ctx, h.cx, wy, ww, wh, z, { lit, shutters: shutterColor, flowers: R.chance(spec.flowers ?? 0.2), timber, mullions: 2, transoms: 3 }));
      anchors.windows.push([h.cx, wy, z, ww, wh, f]);
    }
    if (spec.style === 'timber') {
      mesh.use(M.TIMBER, timber, 0.55, 0, R.f() * 50);
      beam(mesh, x0, y + 0.09, x1, y + 0.09, z, 0.19, 0.045);
      beam(mesh, x0, yTop - 0.08, x1, yTop - 0.08, z, 0.16, 0.04);
      const posts = [x0 + 0.09, x1 - 0.09];
      for (const h of wHoles) posts.push(h.x0 - 0.075, h.x1 + 0.075);
      posts.sort((a, b) => a - b);
      for (const px of posts) beam(mesh, px, y + 0.1, px, yTop - 0.1, z, 0.13, 0.04);
      for (let i = 0; i + 1 < posts.length; i++) {
        const a = posts[i], b = posts[i + 1];
        const isWin = wHoles.some((h) => Math.abs(h.x0 - 0.075 - a) < 0.01);
        if (isWin) {
          beam(mesh, a, wy - 0.15, b, wy - 0.15, z, 0.1, 0.038);
          if (R.chance(0.5)) {
            beam(mesh, a + 0.05, y + 0.18, b - 0.05, wy - 0.2, z, 0.07, 0.032);
            beam(mesh, a + 0.05, wy - 0.2, b - 0.05, y + 0.18, z, 0.07, 0.033);
          } else beam(mesh, (a + b) / 2, y + 0.18, (a + b) / 2, wy - 0.2, z, 0.1, 0.034);
        } else if (b - a > 0.35) {
          if (R.chance(0.65)) {
            const up = R.chance(0.5);
            beam(mesh, a + 0.04, up ? y + 0.2 : yTop - 0.18, b - 0.04, up ? yTop - 0.18 : y + 0.2, z, 0.1, 0.035);
          }
          beam(mesh, a, y + fh * 0.52, b, y + fh * 0.52, z, 0.09, 0.037);
        }
      }
      // oak pegs
      mesh.use(M.WOOD, lin(0x6a4a2a), 0.5);
      for (const px of posts) for (const yy of [y + 0.1, yTop - 0.09]) mesh.sphere([px, yy, z + 0.046], 0.018, 6, 4);
    } else {
      mesh.use(M.STONE, lin(0x9a9284), 0.55, 0, 4);
      mesh.cbox(x0, y - 0.07, z - 0.02, x1, y + 0.09, z + 0.07, 0.02);
      for (let yy = y + 0.1, k = 0; yy < yTop - 0.3; yy += 0.31, k++) {
        const qw = k % 2 ? 0.28 : 0.46;
        mesh.cbox(x0 - 0.02, yy, z - 0.02, x0 + qw, yy + 0.29, z + 0.03, 0.014);
        mesh.cbox(x1 - qw, yy, z - 0.02, x1 + 0.02, yy + 0.29, z + 0.03, 0.014);
      }
    }
    // side walls of this storey
    mesh.use(M.PLASTER, v3.mul(wall, 0.92), 0.85, 0, R.f() * 60);
    mesh.quad([x1, y, z], [x1, y, -D], [x1, yTop, -D], [x1, yTop, z]);
    mesh.quad([x0, y, -D], [x0, y, z], [x0, yTop, z], [x0, yTop, -D]);
    y = yTop;
  }
  // ground storey sides and back
  mesh.use(M.PLASTER, v3.mul(wall, 0.9), 0.85, 0, R.f() * 60);
  mesh.quad([x1, 0, 0], [x1, 0, -D], [x1, gh, -D], [x1, gh, 0]);
  mesh.quad([x0, 0, -D], [x0, 0, 0], [x0, gh, 0], [x0, gh, -D]);
  mesh.quad([x1, 0, -D], [x0, 0, -D], [x0, y, -D], [x1, y, -D]);
  const topY = y;
  const front = z;

  proxy.use(M.PLASTER, v3.mul(wall, 0.85), 0.85);
  proxy.box(x0, 0, -D, x1, gh, 0, 'y');
  if (floors > 1) proxy.box(x0, gh, -D, x1, topY, front);
  for (const l of lights) {
    proxy.use(M.WINDOW, v3.mul(l.color, l.intensity), l.w, l.h, 0);
    const zz = l.p[2] - 0.03;
    proxy.quad([l.p[0] - l.w / 2, l.p[1] - l.h / 2, zz], [l.p[0] + l.w / 2, l.p[1] - l.h / 2, zz], [l.p[0] + l.w / 2, l.p[1] + l.h / 2, zz], [l.p[0] - l.w / 2, l.p[1] + l.h / 2, zz]);
  }

  // ---- roof ----
  const roofColor = spec.roofColor;
  const over = 0.38;
  const pitch = spec.pitch ?? R.range(0.82, 1.02);
  let ridgeY;
  const tiled = spec.tiled !== false;
  if (!spec.gable) {
    const half = (D + front) / 2;
    const zr = front - half;
    ridgeY = topY + half * pitch;
    const ey = topY - over * pitch * 0.55;
    roofSlope(ctx, [x0 - 0.12, ey, front + over], [x1 + 0.12, ey, front + over], [x1 + 0.12, ridgeY, zr], [x0 - 0.12, ridgeY, zr], spec.roof, roofColor, tiled);
    roofSlope(ctx, [x1 + 0.12, ey, -D - over], [x0 - 0.12, ey, -D - over], [x0 - 0.12, ridgeY, zr], [x1 + 0.12, ridgeY, zr], spec.roof, roofColor, false);
    // ridge tiles
    mesh.use(spec.roof === 'slate' ? M.METAL : M.TILE, spec.roof === 'slate' ? lin(0x4a4e52) : v3.mul(roofColor, 0.9), 0.4, 2);
    for (let x = x0 - 0.12; x < x1 + 0.1; x += 0.34) mesh.tube([[x, ridgeY + 0.02, zr], [Math.min(x1 + 0.12, x + 0.35), ridgeY + 0.045, zr]], 0.085, 8);
    // gable ends
    for (const [x, s] of [[x1, 1], [x0, -1]]) {
      mesh.use(M.PLASTER, wall, 0.85, 0, 7);
      const a = [x, topY, front], b = [x, topY, -D], c = [x, ridgeY, zr];
      if (s > 0) mesh.triangle(a, b, c); else mesh.triangle(b, a, c);
      mesh.use(M.TIMBER, timber, 0.55);
      mesh.tube([[x + s * 0.02, topY - 0.15, front + over * 0.6], [x + s * 0.02, ridgeY - 0.03, zr], [x + s * 0.02, topY - 0.15, -D - over * 0.6]], 0.075, 6);
    }
    gutterRun(ctx, x0 - 0.12, x1 + 0.12, ey - 0.03, front + over + 0.05, spec.downpipe === false ? null : (R.chance(0.5) ? x0 + 0.14 : x1 - 0.14));
    mesh.use(M.TIMBER, timber, 0.55);
    for (let x = x0 + 0.2; x < x1; x += 0.62) mesh.cbox(x - 0.05, ey - 0.09, front - 0.1, x + 0.05, ey + 0.02, front + over - 0.03, 0.012);
    proxy.use(M.TILE, v3.mul(roofColor, 0.8), 0.5);
    proxy.quad([x0, ey, front + over], [x1, ey, front + over], [x1, ridgeY, zr], [x0, ridgeY, zr]);
    proxy.quad([x1, ey, -D - over], [x0, ey, -D - over], [x0, ridgeY, zr], [x1, ridgeY, zr]);
    proxy.triangle([x1, topY, front], [x1, topY, -D], [x1, ridgeY, zr]);
    proxy.triangle([x0, topY, -D], [x0, topY, front], [x0, ridgeY, zr]);
    anchors.eave = { y: ey, z: front + over, x0, x1 };
    anchors.ridge = { y: ridgeY, z: zr };
    // dormers
    const nd = spec.dormers ?? (W > 6.5 && R.chance(0.6) ? 2 : R.chance(0.5) ? 1 : 0);
    for (let i = 0; i < nd; i++) {
      const dx = x0 + (W * (i + 0.5)) / nd + R.range(-0.2, 0.2);
      const dw = 0.95, dh = 0.95;
      const t = 0.18;
      const yb = ey + (ridgeY - ey) * t;
      const zb = front + over + (zr - front - over) * t;
      mesh.use(M.PLASTER, wall, 0.85, 0, 3);
      wallWithHoles(mesh, dx - dw / 2, dx + dw / 2, yb - 0.1, yb + dh, zb + 0.1, [{ x0: dx - 0.33, x1: dx + 0.33, y0: yb + 0.14, y1: yb + 0.82 }]);
      const l = windowUnit(ctx, dx, yb + 0.14, 0.66, 0.68, zb + 0.1, { lit: R.chance(0.4) ? R.range(0.2, 0.6) : 0, mullions: 2, transoms: 2, timber, lintel: false, depth: 0.08 });
      addLight(l);
      const back = zb - 1.4;
      mesh.use(M.PLASTER, v3.mul(wall, 0.9), 0.85);
      mesh.quad([dx + dw / 2, yb - 0.2, zb + 0.1], [dx + dw / 2, yb - 0.2, back], [dx + dw / 2, yb + dh, back], [dx + dw / 2, yb + dh, zb + 0.1]);
      mesh.quad([dx - dw / 2, yb - 0.2, back], [dx - dw / 2, yb - 0.2, zb + 0.1], [dx - dw / 2, yb + dh, zb + 0.1], [dx - dw / 2, yb + dh, back]);
      const peak = yb + dh + 0.48;
      mesh.use(M.PLASTER, wall, 0.85);
      mesh.triangle([dx - dw / 2, yb + dh, zb + 0.1], [dx + dw / 2, yb + dh, zb + 0.1], [dx, peak, zb + 0.1]);
      roofSlope(ctx, [dx + dw / 2 + 0.14, yb + dh - 0.08, zb + 0.28], [dx + dw / 2 + 0.14, yb + dh - 0.08, back - 0.2], [dx, peak + 0.02, back - 0.2], [dx, peak + 0.02, zb + 0.28], spec.roof, roofColor, tiled);
      roofSlope(ctx, [dx - dw / 2 - 0.14, yb + dh - 0.08, back - 0.2], [dx - dw / 2 - 0.14, yb + dh - 0.08, zb + 0.28], [dx, peak + 0.02, zb + 0.28], [dx, peak + 0.02, back - 0.2], spec.roof, roofColor, tiled);
    }
  } else {
    const half = W / 2;
    ridgeY = topY + half * pitch;
    const zf = front + 0.32;
    const ey = topY - over * pitch * 0.55;
    roofSlope(ctx, [x1 + over, ey, zf], [x1 + over, ey, -D - 0.2], [0, ridgeY, -D - 0.2], [0, ridgeY, zf], spec.roof, roofColor, tiled);
    roofSlope(ctx, [x0 - over, ey, -D - 0.2], [x0 - over, ey, zf], [0, ridgeY, zf], [0, ridgeY, -D - 0.2], spec.roof, roofColor, tiled);
    mesh.use(M.TILE, v3.mul(roofColor, 0.9), 0.4, 2);
    for (let zz = -D - 0.2; zz < zf - 0.05; zz += 0.34) mesh.tube([[0, ridgeY + 0.045, zz], [0, ridgeY + 0.02, Math.min(zf, zz + 0.35)]], 0.085, 8);
    // front gable wall with an attic window
    const gw = 0.85, gh2 = 0.95, gy = topY + 0.45;
    mesh.use(M.PLASTER, wall, 0.85, 0, 9);
    // build the triangle as horizontal slices so the attic window can be cut out
    const slices = 12;
    for (let k = 0; k < slices; k++) {
      const ya = topY + ((ridgeY - topY) * k) / slices, yb = topY + ((ridgeY - topY) * (k + 1)) / slices;
      const ha = half * (1 - k / slices), hb = half * (1 - (k + 1) / slices);
      const inWin = yb > gy && ya < gy + gh2 && hb > gw / 2 + 0.02;
      if (inWin) {
        const lo = Math.max(ya, gy), hi = Math.min(yb, gy + gh2);
        const piece = (p, q) => {
          if (q <= p) return;
          const hp = half * (1 - (p - topY) / (ridgeY - topY)), hq = half * (1 - (q - topY) / (ridgeY - topY));
          if (p >= gy && q <= gy + gh2) {
            mesh.quad([-hp, p, front], [-gw / 2, p, front], [-gw / 2, q, front], [-hq, q, front], [[-hp, p], [-gw / 2, p], [-gw / 2, q], [-hq, q]], [0, 0, 1]);
            mesh.quad([gw / 2, p, front], [hp, p, front], [hq, q, front], [gw / 2, q, front], [[gw / 2, p], [hp, p], [hq, q], [gw / 2, q]], [0, 0, 1]);
          } else mesh.quad([-hp, p, front], [hp, p, front], [hq, q, front], [-hq, q, front], [[-hp, p], [hp, p], [hq, q], [-hq, q]], [0, 0, 1]);
        };
        piece(ya, lo); piece(lo, hi); piece(hi, yb);
      } else mesh.quad([-ha, ya, front], [ha, ya, front], [hb, yb, front], [-hb, yb, front], [[-ha, ya], [ha, ya], [hb, yb], [-hb, yb]], [0, 0, 1]);
    }
    addLight(windowUnit(ctx, 0, gy, gw, gh2, front, { lit: R.chance(0.35) ? R.range(0.2, 0.55) : 0, mullions: 2, transoms: 2, timber }));
    mesh.use(M.PLASTER, wall, 0.85);
    mesh.triangle([x1, topY, -D], [x0, topY, -D], [0, ridgeY, -D]);
    // barge boards and gable framing
    mesh.use(M.TIMBER, timber, 0.55, 0, 12);
    for (const s of [-1, 1]) {
      beam(mesh, s * (half + over), ey - 0.02, 0, ridgeY - 0.02, zf - 0.06, 0.2, 0.05);
      if (spec.style === 'timber') {
        beam(mesh, s * (half - 0.25), topY + 0.1, s * 0.55, topY + (ridgeY - topY) * 0.62, front, 0.11, 0.04);
        beam(mesh, s * 0.56, topY + 0.05, s * 0.56, topY + (ridgeY - topY) * 0.62, front, 0.12, 0.04);
      }
    }
    if (spec.style === 'timber') {
      beam(mesh, x0, topY + 0.05, x1, topY + 0.05, front, 0.18, 0.05);
      beam(mesh, -half * 0.36, topY + (ridgeY - topY) * 0.64, half * 0.36, topY + (ridgeY - topY) * 0.64, front, 0.13, 0.042);
      beam(mesh, 0, topY + (ridgeY - topY) * 0.65, 0, ridgeY - 0.1, front, 0.12, 0.04);
    }
    proxy.use(M.TILE, v3.mul(roofColor, 0.8), 0.5);
    proxy.quad([x1 + over, ey, zf], [x1 + over, ey, -D], [0, ridgeY, -D], [0, ridgeY, zf]);
    proxy.quad([x0 - over, ey, -D], [x0 - over, ey, zf], [0, ridgeY, zf], [0, ridgeY, -D]);
    proxy.use(M.PLASTER, v3.mul(wall, 0.85), 0.85);
    proxy.triangle([x0, topY, front], [x1, topY, front], [0, ridgeY, front]);
    anchors.eave = { y: ey, z: front, x0, x1, gable: true };
    anchors.ridge = { y: ridgeY, z: 0 };
  }

  // chimneys
  const nc = spec.chimneys ?? R.int(1, 2);
  for (let i = 0; i < nc; i++) {
    const cx = i === 0 ? x0 + 0.7 : x1 - 0.7;
    const cz = spec.gable ? -D * R.range(0.3, 0.7) : (front - (D + front) / 2) - R.range(0.4, 1.2);
    chimney(ctx, cx, cz, topY, ridgeY + R.range(0.55, 1.0), R.range(0.55, 0.9), 0.5, false);
  }
  anchors.topY = topY;
  anchors.ridgeY = ridgeY;
  anchors.front = front;
  return { lights, anchors };
}

export { chimney };
