// What each hour of the day is actually doing: one scene per slice, plus the landmark towers.
// Everything here is placed before the generic city so that streets and crowds grow around it.
import { M, LG } from './matids.js';
import { D2R, TAU, clamp, lerp, rng } from './math.js';
import { X, Z, polar, phiMax, groundHeight, peakHeight } from './layout.js';
import { POSE, ACC, outfit } from './people.js';
import { shell, roof, quadAt, KERB } from './city.js';
import { plantTree } from './flora.js';
import { PICTO_NAMES } from './props.js';
import { lensPath } from './flight.js';

// ---------------------------------------------------------------- placing things
// a local frame at (r, phi): +z is "front" and points in/out/cw/ccw; +x runs along it
function frame(r, deg, face = 'in') {
  const phi = deg * D2R;
  const ry = face === 'in' ? -phi : face === 'out' ? Math.PI - phi : face === 'cw' ? Math.PI / 2 - phi : -Math.PI / 2 - phi;
  const x = X(r, phi), z = Z(r, phi), c = Math.cos(ry), s = Math.sin(ry);
  return { x, z, ry, r, phi, w: (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c] };
}

class Scene {
  constructor(world, k, seed) { this.world = world; this.k = k; this.r = rng(seed); this.h = world.hours[k]; }
  at(r, deg, face) { return frame(r, deg, face); }
  inst(f, name, lx, y, lz, ry = 0, s = 1, color = null) { const p = f.w(lx, lz); this.world.inst(this.k, name, p[0], y, p[1], f.ry + ry, s, color); }
  person(f, lx, y, lz, heading, o = {}) {
    const p = f.w(lx, lz);
    const base = outfit(this.r, o.type || 'casual');
    this.world.person(this.k, { x: p[0], y, z: p[1], heading: f.ry + heading, pose: o.pose ?? POSE.STAND, shirt: o.shirt || base.shirt, pants: o.pants || base.pants, acc: o.acc ?? base.acc, scale: o.scale ?? base.scale, path: o.path || null });
  }
  light(f, lx, y, lz, radius, color, intensity, group = LG.ALWAYS, glow = false) { const p = f.w(lx, lz); this.world.light(this.k, p[0], y, p[1], radius, color, intensity, group, null, -2, glow); }
  emit(f, type, lx, y, lz, o = {}) { const p = f.w(lx, lz); this.world.emitter(this.k, { type, x: p[0], y, z: p[1], ...o }); }
  creature(f, type, lx, y, lz, o = {}) { const p = f.w(lx, lz); this.world.creature(this.k, type, { x: p[0], y, z: p[1], ...o, heading: f.ry + (o.heading || 0) }); }
  // geometry in the local frame
  geo(f, fn, which = 'solid') { const g = this.world[which](this.k, Math.hypot(f.x, f.z)); g.push(f.x, 0, f.z, f.ry); fn(g); g.pop(); return g; }
  quadLocal(f, w, d) { return [f.w(-w / 2, 0), f.w(w / 2, 0), f.w(w / 2, -d), f.w(-w / 2, -d)]; }
  reserve(r0, r1, d0, d1) { this.world.reserveRect(this.k, r0, r1, d0 * D2R, d1 * D2R); }
}

const WARM = [1.0, 0.68, 0.36];
const COOL = [0.82, 0.92, 1.0];

// An open-fronted ground-floor shop with a lit interior and flats above.
function shopHouse(S, f, y0, o) {
  const { w, d } = o;
  const h = o.h ?? 4.2;
  const floors = o.floors ?? 4;
  const color = o.color || [0.62, 0.55, 0.44];
  const inner = o.inner || [0.78, 0.72, 0.58];
  S.geo(f, (g) => {
    g.paint(o.floor || [0.42, 0.36, 0.3], M.TILE, 0.3);
    g.box(0, y0 + 0.08, -d / 2, w, 0.16, d);
    g.paint(inner, M.TILE, 0.45);
    g.box(0, y0 + h / 2, -d + 0.12, w, h, 0.24);
    for (const s of [-1, 1]) g.box(s * (w / 2 - 0.12), y0 + h / 2, -d / 2, 0.24, h, d);
    g.paint([0.7, 0.66, 0.56], M.PAINT, 0.7);
    g.box(0, y0 + h - 0.12, -d / 2, w, 0.24, d);
    // front frame: piers and a deep fascia
    g.paint(o.frame || [0.2, 0.28, 0.24], M.TILE, 0.35);
    for (const s of [-1, 1]) g.rbox(s * (w / 2 - 0.2), y0 + h / 2, 0.02, 0.45, h, 0.4, 0.06, 1);
    g.box(0, y0 + h - 0.34, 0.05, w, 0.55, 0.3);
    // ceiling strip lamps
    g.emit(o.lamp || WARM, o.lampStrength ?? 3.2, LG.ALWAYS);
    for (let x = -w / 2 + 1.6; x < w / 2 - 1; x += 2.8) g.box(x, y0 + h - 0.27, -d * 0.45, 1.5, 0.05, 0.22);
    // shelves of goods along the back wall
    g.paint([0.32, 0.18, 0.09], M.WOOD, 0.4);
    for (const sy of [1.5, 2.2, 2.9]) {
      if (sy > h - 0.9 || o.noShelves) continue;
      g.box(0, y0 + sy, -d + 0.42, w - 0.8, 0.05, 0.36);
    }
    if (!o.noShelves) for (let i = 0; i < (w - 1) * 6; i++) {
      const sy = S.r.pick([1.5, 2.2, 2.9]);
      if (sy > h - 0.9) continue;
      const x = S.r.range(-w / 2 + 0.6, w / 2 - 0.6), bh = S.r.range(0.16, 0.42);
      g.paint(S.r.pick([[0.6, 0.1, 0.06], [0.75, 0.55, 0.1], [0.1, 0.3, 0.5], [0.82, 0.8, 0.7], [0.12, 0.4, 0.2], [0.5, 0.28, 0.12]]), M.CERAMIC, 0.3);
      if (S.r.chance(0.5)) g.cyl(x, y0 + sy + 0.025, -d + 0.42, 0.09, bh, 9);
      else g.box(x, y0 + sy + bh / 2 + 0.025, -d + 0.42, S.r.range(0.12, 0.24), bh, 0.22);
    }
    if (o.awning) {
      const cols = o.awning;
      const n = Math.round(w / 0.55);
      for (let i = 0; i < n; i++) {
        const x0 = -w / 2 + (i * w) / n, x1 = x0 + w / n;
        g.paint(cols[i % cols.length], M.FABRIC, 0.7);
        const a = [x0, y0 + h - 0.15, 0.2], b = [x1, y0 + h - 0.15, 0.2], c = [x1, y0 + h - 0.85, 1.55], e = [x0, y0 + h - 0.85, 1.55];
        g.quad(e, c, b, a);
        g.quad(a, b, c, e);
        g.quad([x0, y0 + h - 1.07, 1.56], [x1, y0 + h - 1.07, 1.56], c, e);
        g.quad([x1, y0 + h - 1.07, 1.54], [x0, y0 + h - 1.07, 1.54], [x0, y0 + h - 0.85, 1.54], [x1, y0 + h - 0.85, 1.54]);
      }
    }
  });
  const lights = Math.max(1, Math.round(w / 5));
  for (let i = 0; i < lights; i++) S.light(f, -w / 2 + ((i + 0.5) * w) / lights, y0 + h - 0.7, -d * 0.4, o.reach ?? 8.5, o.lamp || WARM, o.light ?? 3.2);
  // spill onto the pavement
  S.light(f, 0, y0 + h - 1.2, 1.4, 8, o.lamp || WARM, (o.light ?? 3.2) * 0.6);
  if (floors > 0) {
    const q = S.quadLocal(f, w, d);
    const top = y0 + h + floors * 3.1;
    shell(S.world, S.k, q, y0 + h, top, { style: o.style ?? 2, floorH: 3.1, bayW: o.bayW ?? 2.4, color, seed: S.r(), usage: 1, winW: 0.7, winH: 0.52 });
    roof(S.world, S.k, q, top, [0.4, 0.37, 0.33], 1.1, color);
  }
  if (floors === 0) roof(S.world, S.k, S.quadLocal(f, w, d), y0 + h, [0.36, 0.32, 0.28], 0.55, color);
  if (floors > 0) {
    for (let j = 0; j < floors; j++) for (let x = -w / 2 + 1.2; x < w / 2 - 0.8; x += 2.4) {
      const v = S.r();
      const y = y0 + h + j * 3.1;
      if (v < 0.22) S.inst(f, 'ac', x, y + 0.5, 0);
      else if (v < 0.4) S.inst(f, 'laundry' + S.r.int(0, 2), x, y + 2.35, 0.02);
      else if (v < 0.5) S.inst(f, 'cage', x, y + 0.75, 0);
    }
  }
  const c = f.w(0, -d / 2);
  S.world.solidBox(S.k, c[0], c[1], w / 2, d / 2, f.ry, y0 + h + floors * 3.1);
}

// a Chinese tiled roof with upturned eaves, ridge along local x
function tiledRoof(g, cx, cz, w, d, yEave, yRidge, color, ridgeColor) {
  const NX = Math.max(8, Math.round(w / 1.1)), NZ = 8;
  const at = (i, j, side) => {
    const u = i / NX, v = j / NZ;               // v: 0 ridge, 1 eave
    const corner = Math.pow(Math.abs(u - 0.5) * 2, 4);
    const y = yRidge - (yRidge - yEave) * Math.pow(v, 0.72) + corner * 0.9 * v * v;
    return [cx - w / 2 + u * w + (u - 0.5) * corner * v * 0.9, y, cz + side * v * (d / 2 + corner * 0.5)];
  };
  for (const side of [-1, 1]) {
    for (let i = 0; i < NX; i++) for (let j = 0; j < NZ; j++) {
      g.paint(color, M.ROOFTILE, 0.35);
      const a = at(i, j, side), b = at(i + 1, j, side), c = at(i + 1, j + 1, side), e = at(i, j + 1, side);
      g.quad(a, b, c, e);
      g.quad(e, c, b, a);
    }
    // rows of tile barrels running down the slope
    g.paint([color[0] * 1.25, color[1] * 1.25, color[2] * 1.25], M.ROOFTILE, 0.3);
    for (let i = 0; i <= NX * 2; i++) g.tube(Array.from({ length: 7 }, (_, j) => { const p = at(i / 2, (j / 6) * NZ, side); return [p[0], p[1] + 0.06, p[2]]; }), 0.07, 5, false);
    g.paint(ridgeColor, M.LACQUER, 0.3);
    g.tube(Array.from({ length: NX + 1 }, (_, i) => at(i, NZ, side)), 0.1, 6, false);
  }
  g.paint(ridgeColor, M.CERAMIC, 0.25);
  g.tube([[cx - w / 2 - 0.3, yRidge + 0.5, cz], [cx - w * 0.35, yRidge + 0.2, cz], [cx + w * 0.35, yRidge + 0.2, cz], [cx + w / 2 + 0.3, yRidge + 0.5, cz]], 0.22, 8);
  g.paint([0.85, 0.65, 0.15], M.GOLD, 0.25);
  g.ellipsoid(cx, yRidge + 0.75, cz, 0.45, 0.45, 0.45, 14, 10);
  for (const s of [-1, 1]) g.tube([[cx + s * 1.1, yRidge + 0.4, cz], [cx + s * 1.9, yRidge + 1.1, cz], [cx + s * 2.5, yRidge + 0.9, cz]], [0.18, 0.12, 0.02], 7);
}

function stripedStall(S, f, y, w, d, cols) {
  S.geo(f, (g) => {
    g.paint([0.4, 0.42, 0.44], M.STEEL, 0.45);
    for (const x of [-w / 2, w / 2]) for (const z of [-d / 2, d / 2]) g.cyl(x, y, z, 0.035, 2.4, 6);
    const n = 8;
    for (let i = 0; i < n; i++) {
      const x0 = -w / 2 - 0.15 + (i * (w + 0.3)) / n, x1 = x0 + (w + 0.3) / n;
      g.paint(cols[i % cols.length], M.FABRIC, 0.75);
      const a = [x0, y + 2.38, -d / 2 - 0.15], b = [x1, y + 2.38, -d / 2 - 0.15], m0 = [x0, y + 2.9, 0], m1 = [x1, y + 2.9, 0], c = [x1, y + 2.38, d / 2 + 0.15], e = [x0, y + 2.38, d / 2 + 0.15];
      g.quad(m0, m1, b, a); g.quad(a, b, m1, m0);
      g.quad(e, c, m1, m0); g.quad(m0, m1, c, e);
    }
  }, 'detail');
}

// a string of bare bulbs sagging between two points
function bulbString(S, a, b, y0, y1, n, color = [1, 0.75, 0.42]) {
  const g = S.world.detail(S.k, Math.hypot(a[0], a[1]));
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    pts.push([lerp(a[0], b[0], t), lerp(y0, y1, t) - Math.sin(Math.PI * t) * 0.4, lerp(a[1], b[1], t)]);
  }
  g.paint([0.05, 0.05, 0.05], M.RUBBER, 0.8);
  g.tube(pts, 0.012, 3, false);
  g.emit(color, 9, LG.ALWAYS);
  for (let i = 1; i < n; i++) g.ellipsoid(pts[i][0], pts[i][1] - 0.09, pts[i][2], 0.055, 0.075, 0.055, 6, 4);
}

// ---------------------------------------------------------------- 5 a.m. Aberdeen
function dawnHarbour(world) {
  const S = new Scene(world, 0, 100);
  const r = S.r;
  S.reserve(2112, 2160, -3.9, 3.2);
  // the bakery: lamps on, egg tarts coming out
  const f = S.at(2134, 0.65, 'out');
  shopHouse(S, f, 3.6, { w: 13, d: 8, floors: 3, color: [0.55, 0.47, 0.36], inner: [0.86, 0.74, 0.5], awning: [[0.6, 0.07, 0.05], [0.86, 0.78, 0.62]], lampStrength: 5, light: 5, reach: 10, noShelves: true });
  for (const x of [-3.9, -1.1, 1.7]) S.inst(f, 'bakery', x, 3.76, -1.6);
  S.inst(f, 'bakery', 4.4, 3.76, -4.2, -0.5);
  S.geo(f, (g) => {
    // trays of fresh tarts on a rack by the door, and the brick oven
    g.paint([0.5, 0.52, 0.55], M.CHROME, 0.25);
    for (let s = 0; s < 6; s++) g.box(5.6, 4.0 + s * 0.26, -0.7, 0.75, 0.025, 0.55);
    for (const x of [5.25, 5.95]) for (const z of [-0.95, -0.45]) g.cyl(x, 3.76, z, 0.02, 1.8, 6);
    for (let s = 0; s < 6; s++) for (let i = 0; i < 12; i++) {
      const x = 5.38 + (i % 4) * 0.15, z = -0.86 + Math.floor(i / 4) * 0.16;
      g.paint([0.72, 0.45, 0.14], M.FOOD, 0.5); g.cyl(x, 4.015 + s * 0.26, z, 0.045, 0.035, 10, 0.065);
      g.paint([1.0, 0.72, 0.08], M.FOOD, 0.1); g.cyl(x, 4.045 + s * 0.26, z, 0.055, 0.008, 10);
    }
    g.paint([0.4, 0.2, 0.12], M.TILE, 0.8);
    g.rbox(-3.5, 4.9, -7.1, 2.6, 2.3, 1.2, 0.2, 2);
    g.emit([1, 0.36, 0.04], 6, LG.ALWAYS);
    g.box(-3.5, 4.8, -6.47, 1.3, 0.55, 0.03);
  });
  S.light(f, -3.5, 5, -5.6, 7, [1, 0.45, 0.12], 6, LG.ALWAYS, true);
  for (const [x, z, hd, pose] of [[-2.6, -3.3, 0, POSE.KNEAD], [0.6, -3.0, 0.2, POSE.WORK], [3.1, -2.6, -0.3, POSE.CARRY]]) S.person(f, x, 3.76, z, hd, { type: 'cook', pose, acc: ACC.APRON | ACC.HAT, shirt: [0.85, 0.85, 0.82] });
  for (const [x, z] of [[-1.4, 0.8], [-0.4, 1.3], [2.2, 0.9]]) S.person(f, x, 3.74, z, Math.PI + r.range(-0.3, 0.3), { type: r.pick(['worker', 'elder', 'fisher']) });
  S.emit(f, 'steam', -1.1, 5.1, -1.5, { size: 0.7, count: 14, rise: 1.4 });
  S.emit(f, 'steam', 5.6, 5.6, -0.7, { size: 0.5, count: 10, rise: 1.2 });
  // the sweeper
  const sw = S.at(2141.5, 0.3, 'ccw');
  S.person(sw, 0, 3.62, 0, 0, { type: 'worker', pose: POSE.SWEEP, acc: ACC.BROOM | ACC.HAT, shirt: [0.82, 0.45, 0.04] });
  S.light(sw, 0, 7.5, 0, 11, WARM, 3);
  // quayside: crates of ice, baskets, nets drying, men loading
  for (let i = 0; i < 46; i++) {
    const g = S.at(r.range(2151, 2153.8), r.range(-3.8, 3.8), 'out');
    const v = r();
    if (v < 0.4) S.inst(g, 'crates', 0, 3.6, 0, r.range(-0.4, 0.4), r.range(0.8, 1.1));
    else if (v < 0.6) S.person(g, 0, 3.6, 0, r.range(-0.8, 0.8), { type: 'fisher', pose: r.pick([POSE.CARRY, POSE.WORK, POSE.STAND]) });
    else if (v < 0.68) S.inst(g, 'crabs', 0, 3.6, 0, r.range(0, TAU), 1.2);
    if (i % 7 === 0) { S.inst(g, 'globelamp', 0, 3.6, -0.5); S.light(g, 0, 7.2, -0.5, 13, [1, 0.72, 0.4], 5, LG.ALWAYS, true); }
  }
  for (const [deg, w] of [[-3.1, 10], [2.5, 8]]) {
    const n = S.at(2150, deg, 'out');
    S.geo(n, (g) => {
      g.paint([0.35, 0.25, 0.12], M.BAMBOO, 0.7);
      for (let x = -w / 2; x <= w / 2; x += w / 3) g.cyl(x, 3.6, 0, 0.06, 2.6, 6);
      g.tube([[-w / 2, 6.1, 0], [w / 2, 6.1, 0]], 0.05, 5);
      g.paint([0.06, 0.18, 0.16], M.FABRIC, 0.9);
      for (let i = 0; i < w * 5; i++) {
        const x = -w / 2 + (i / 5);
        g.tube([[x, 6.1, 0], [x + 0.5, 4.6, 0.25], [x + 0.9, 4.0, 0.35]], 0.008, 3, false);
        g.tube([[x + 0.9, 6.1, 0], [x + 0.4, 4.6, 0.22], [x, 4.0, 0.35]], 0.008, 3, false);
      }
    }, 'detail');
  }
  for (let deg = -3; deg <= 2.6; deg += 0.7) {
    const l = S.at(2138.2, deg, 'out');
    if (Math.abs(deg - 0.65) < 0.35) continue;
    S.inst(l, 'lamp', 0, 3.74, 0);
    S.light(l, 0, 9.4, 1.4, 15, [1, 0.66, 0.3], 7, LG.ALWAYS, true);
  }
  // moored boats rafted along the quay, lamps burning
  for (let deg = -5.4; deg < 5.6; deg += r.range(0.2, 0.34)) {
    const rr = 2160 + r.range(0, 9);
    const phi = deg * D2R;
    const proto = r.chance(0.55) ? 'sampan' : 'fishboat';
    const x = X(rr, phi), z = Z(rr, phi), hd = Math.atan2(Math.sin(phi), -Math.cos(phi)) + (r.chance(0.5) ? 0 : Math.PI) + r.range(-0.12, 0.12), ph = r();
    world.mover(0, { proto, color: proto === 'fishboat' ? r.pick([[0.06, 0.24, 0.5], [0.5, 0.12, 0.06], [0.06, 0.34, 0.24], [0.55, 0.4, 0.06]]) : null,
      update: (t, st) => { st.x = x; st.z = z; st.y = Math.sin(TAU * ((21 * t) / 100 + ph)) * 0.06; st.heading = hd; st.roll = Math.sin(TAU * ((16 * t) / 100 + ph)) * 0.025; st.speed = 0; },
      lights: r.chance(0.7) ? [[0, 3.4, 0, 12, 2.6, 1.6, 0.7, LG.ALWAYS, 0, -1, 0, -2, 1]] : null });
  }
  // the fleet putting out to sea in file
  for (let i = 0; i < 9; i++) {
    const rr = 2196 + (i % 3) * 34 + r.range(-8, 8);
    const base = -4.6 + i * 1.15 + r.range(-0.3, 0.3);
    world.mover(0, { proto: 'fishboat', color: r.pick([[0.06, 0.24, 0.5], [0.5, 0.12, 0.06], [0.06, 0.34, 0.24]]), wake: [16, 5, 52],
      update: (t, st) => {
        const u = ((((base + (t - 7.5) * 0.13 + 5.2) % 10.4) + 10.4) % 10.4);
        const phi = (u - 5.2) * D2R;
        st.x = X(rr, phi); st.z = Z(rr, phi); st.y = Math.sin(TAU * ((23 * t) / 100 + i * 0.13)) * 0.09;
        st.heading = Math.atan2(Math.cos(phi), Math.sin(phi)); st.speed = 4.5; st.hidden = u < 0.12 || u > 10.28;
      },
      lights: [[0, 4.2, -1, 17, 2.8, 1.8, 0.85, LG.ALWAYS, 0, -1, 0, -2, 1], [0, 1.6, 6, 14, 1.6, 2.0, 2.2, LG.ALWAYS, 0, -0.4, 1, 0.8, 0]] });
  }
}

// ---------------------------------------------------------------- 6 a.m. tai chi below Lion Rock
function morningPark(world) {
  const S = new Scene(world, 1, 200);
  const r = S.r;
  const f = S.at(1864, -2.75, 'cw'); // +z faces east, into the sunrise
  S.reserve(1815, 1912, -4.6, -0.8);
  S.geo(f, (g) => {
    g.paint([0.5, 0.45, 0.38], M.PAVER, 0.65, 55);
    g.poly(Array.from({ length: 40 }, (_, i) => { const a = (i / 40) * TAU; return [Math.cos(a) * 17, -Math.sin(a) * 15]; }), 4.07, true);
    g.paint([0.34, 0.2, 0.14], M.PAVER, 0.6, 40);
    for (const rad of [6, 11.5]) g.tube(Array.from({ length: 49 }, (_, i) => { const a = (i / 48) * TAU; return [Math.cos(a) * rad, 4.08, Math.sin(a) * rad * 0.88]; }), 0.14, 4, false);
  });
  // rows of players in pale silk, moving as one
  for (let row = 0; row < 5; row++) for (let i = 0; i < 7; i++) {
    const x = (i - 3) * 2.5 + (row % 2) * 0.7, z = (row - 2) * 2.7;
    S.person(f, x + r.range(-0.15, 0.15), 4.08, z + r.range(-0.15, 0.15), 0, { type: 'elder', pose: POSE.TAICHI, shirt: r.pick([[0.9, 0.9, 0.86], [0.9, 0.9, 0.86], [0.75, 0.82, 0.9], [0.9, 0.72, 0.72], [0.7, 0.08, 0.06]]), pants: r.pick([[0.82, 0.82, 0.8], [0.05, 0.05, 0.07]]), acc: 0 });
  }
  S.person(f, 0, 4.08, 9.2, Math.PI, { type: 'elder', pose: POSE.TAICHI, shirt: [0.92, 0.92, 0.88], pants: [0.9, 0.9, 0.86], acc: 0 });
  // songbird man: cages hung from a low rail, an old friend on a stool
  const b = S.at(1846, -2.95, 'out');
  S.geo(b, (g) => {
    g.paint([0.28, 0.16, 0.07], M.WOOD, 0.6);
    for (const x of [-3.2, 3.2]) g.cyl(x, 4, 0, 0.07, 2.3, 8);
    g.tube([[-3.2, 6.25, 0], [3.2, 6.25, 0]], 0.045, 6);
  }, 'detail');
  for (let x = -2.6; x <= 2.6; x += 1.05) { S.inst(b, 'cage', x, 5.55, 0, 0, 1.15); if (r.chance(0.8)) S.creature(b, 'sparrow', x, 5.62, 0.12, { rx: 0.06, rz: 0.04, cycles: 3, phase: r(), kind: 3, scale: 0.9 }); }
  S.person(b, 1.4, 4, 1.1, Math.PI, { type: 'elder', pose: POSE.STAND, acc: ACC.BIRDCAGE | ACC.HAT });
  S.person(b, -1.8, 4, 1.3, Math.PI - 0.4, { type: 'elder', pose: POSE.SIT, acc: 0 });
  // pavilion with a green glazed roof
  const pv = S.at(1885, -3.3, 'in');
  S.geo(pv, (g) => {
    g.paint([0.55, 0.52, 0.46], M.STONE, 0.7);
    g.cyl(0, 4, 0, 5.2, 0.5, 8);
    g.paint([0.55, 0.05, 0.03], M.LACQUER, 0.25);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.52; g.cyl(Math.cos(a) * 4, 4.5, Math.sin(a) * 4, 0.19, 3.4, 12); }
    g.paint([0.04, 0.3, 0.2], M.ROOFTILE, 0.3);
    g.lathe(0, 7.8, 0, [[5.9, 0.35], [5.0, 0.15], [3.6, 0.8], [1.9, 1.9], [0.5, 2.8], [0.001, 3.0]], 6);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; g.tube([[0, 10.85, 0], [Math.cos(a) * 1.9, 9.72, Math.sin(a) * 1.9], [Math.cos(a) * 5.0, 7.96, Math.sin(a) * 5.0], [Math.cos(a) * 6.3, 8.35, Math.sin(a) * 6.3]], 0.15, 7); }
    g.paint([0.85, 0.65, 0.15], M.GOLD, 0.25);
    g.ellipsoid(0, 11.1, 0, 0.35, 0.5, 0.35, 12, 8);
  });
  S.inst(pv, 'mahjong', 0, 4.5, 0);
  for (let i = 0; i < 4; i++) S.person(pv, Math.cos(i * 1.57) * 1.0, 4.5, Math.sin(i * 1.57) * 1.0, Math.atan2(-Math.cos(i * 1.57), -Math.sin(i * 1.57)), { type: 'elder', pose: POSE.SIT });
  // trees, bamboo groves, flower beds around the court
  for (let i = 0; i < 120; i++) {
    const rr = r.range(1790, 1935), deg = r.range(-5.4, -0.2);
    const g = S.at(rr, deg);
    const d = Math.hypot(g.x - f.x, g.z - f.z);
    if (d < 21 || Math.hypot(g.x - pv.x, g.z - pv.z) < 9) continue;
    if (world.ceiling(1, g.x, g.z, 5) < 15) { plantTree(world, 1, 'shrub', g.x, 4, g.z, r.range(0.7, 1.2), 0); continue; }
    if (r.chance(0.18)) world.inst(1, 'bamboo', g.x, 4, g.z, r.range(0, TAU), r.range(0.7, 1.1));
    else plantTree(world, 1, r.chance(0.2) ? 'banyan' : 'tree', g.x, 4, g.z, r.range(0.55, 0.95), r.range(0, TAU));
  }
  for (let i = 0; i < 96; i++) {
    const a = (i / 96) * TAU + r.range(-0.02, 0.02);
    const rad = r.range(1.06, 1.2);
    const p = f.w(Math.cos(a) * 17 * rad, Math.sin(a) * 15 * rad);
    if (i % 24 > 2) plantTree(world, 1, 'shrub', p[0], 3.9, p[1], r.range(0.55, 1.0), a, r.chance(0.18) ? [2.4, 0.7, 0.8] : [1, 1, 1]);
    if (i % 12 === 5) S.inst(f, 'bench', Math.cos(a) * 16.2, 4.07, Math.sin(a) * 14.4, -a - Math.PI / 2);
  }
  // walkers, a runner, more groups further off
  for (let i = 0; i < 40; i++) {
    const g = S.at(r.range(1780, 1930), r.range(-5, 0.8), r.pick(['cw', 'ccw', 'in', 'out']));
    if (Math.hypot(g.x - f.x, g.z - f.z) < 19) continue;
    const len = r.range(5, 16);
    S.person(g, 0, 4, 0, 0, { type: 'elder', pose: r.chance(0.25) ? POSE.JOG : r.chance(0.3) ? POSE.TAICHI : POSE.WALK, path: r.chance(0.6) ? [1, len, Math.max(1, Math.round(130 / (2 * len))), r()] : null });
  }
  for (let i = 0; i < 18; i++) S.creature(f, 'sparrow', r.range(-16, 16), 4.1, r.range(10, 16), { rx: r.range(0.3, 1), rz: r.range(0.3, 1), cycles: r.int(1, 3), phase: r(), kind: 3 });
  for (let i = 0; i < 6; i++) S.creature(f, 'egret', r.range(-30, 30), r.range(13, 26), r.range(15, 60), { rx: r.range(14, 30), rz: r.range(10, 22), cycles: r.sign() * r.int(2, 4), phase: r(), flap: 150, kind: 0 });
  for (let i = 0; i < 3; i++) S.emit(f, 'mist', r.range(-25, 25), 4.6, r.range(10, 60), { size: 16, count: 8, rise: 0 });
}

// ---------------------------------------------------------------- 7 a.m. wet market
function wetMarket(world) {
  const S = new Scene(world, 2, 300);
  const r = S.r;
  const y = 4;
  for (let rr = 766; rr < 810; rr += 3.2) {
    for (const side of [-1, 1]) {
      const deg = 0.9 + (side * 3.05) / (rr * D2R);
      const f = S.at(rr, deg, side < 0 ? 'cw' : 'ccw');
      const kind = r.pick(['stall_fish', 'stall_veg', 'stall_veg', 'stall_butcher', 'stall_fish', 'geese', 'driedgoods']);
      S.inst(f, kind, 0, y, 0);
      S.person(f, r.range(-0.6, 0.6), y, -0.85, r.range(-0.3, 0.3), { type: 'vendor', pose: r.pick([POSE.WORK, POSE.STAND]), acc: ACC.APRON });
      if (r.chance(0.75)) S.person(f, r.range(-0.8, 0.8), y, 1.15, Math.PI + r.range(-0.5, 0.5), { type: r.pick(['elder', 'casual']), pose: POSE.STAND, acc: r.chance(0.5) ? ACC.BAG : 0 });
      if (r.chance(0.4)) S.inst(f, 'crabs', r.range(-0.6, 0.6), y, 1.0, r.range(-0.4, 0.4));
      if (r.chance(0.5)) S.inst(f, 'crates', r.range(-1.1, 1.1), y, -1.3);
      S.inst(f, 'awning', 0, y + 2.7, -1.2, 0, 1.0, r.pick([[0.05, 0.3, 0.18], [0.55, 0.08, 0.05], [0.08, 0.2, 0.45], [0.7, 0.68, 0.6]]));
      S.light(f, 0, y + 1.9, 0.1, 4.6, [1, 0.45, 0.3], 2.4);
    }
  }
  // shoppers threading the aisle
  for (let i = 0; i < 46; i++) {
    const rr = r.range(766, 806);
    const f = S.at(rr, 0.9 + r.range(-1.7, 1.7) / (rr * D2R), r.chance(0.5) ? 'in' : 'out');
    const len = Math.min(r.range(3, 9), 810 - rr);
    S.person(f, 0, y, 0, 0, { type: r.pick(['casual', 'elder', 'casual']), pose: POSE.WALK, acc: r.chance(0.5) ? ACC.BAG : r.chance(0.2) ? ACC.CART : 0, path: [1, len, r.int(3, 8), r()] });
  }
  // porter with a pole, sparrows, a cat under the fish stall
  const f = S.at(809, 0.9, 'in');
  for (let i = 0; i < 14; i++) S.creature(f, 'sparrow', r.range(-5, 5), y + 0.1, r.range(-2, 1), { rx: r.range(0.2, 0.8), rz: r.range(0.2, 0.8), cycles: r.int(1, 3), phase: r(), kind: 3 });
  S.creature(S.at(779, 0.7, 'cw'), 'cattabby', 0, y + 0.02, 0, { kind: 2 });
  for (let i = 0; i < 6; i++) S.emit(S.at(r.range(768, 806), 0.9, 'in'), 'steam', r.range(-3.5, 3.5), y + 1.2, 0, { size: 0.6, count: 8, rise: 1.1 });
  // the first trams of the day, timed to cross the mouth of the market
  for (const [t0, deg0, dir, proto] of [[16.4, 0.2, 1, 'tram1'], [14.8, 2.6, -1, 'tram3']]) {
    const rr = 820 + dir * 2.9;
    world.mover(2, { proto,
      update: (t, st) => {
        const u = deg0 + dir * Math.sin((TAU * (t - t0) * 2) / 100) * (100 / (4 * Math.PI)) * 0.3;
        const phi = clamp(u, -6.4, 6.4) * D2R;
        st.x = X(rr, phi); st.y = 4.03; st.z = Z(rr, phi);
        st.heading = Math.atan2(Math.cos(phi), Math.sin(phi)) + (dir > 0 ? 0 : Math.PI);
        st.hidden = Math.abs(u) > 6.4;
      },
      lights: [[0, 2.6, 0, 9, 1.4, 1.0, 0.6, LG.ALWAYS, 0, -1, 0, -2, 0]] });
  }
}

// ---------------------------------------------------------------- 8 a.m. dim sum
function teahouse(world) {
  const S = new Scene(world, 3, 400);
  const r = S.r;
  const w = 34, d = 12;
  const f = S.at(808, 0.35, 'out');
  S.reserve(793, 809.5, -1.0, 1.7);
  const y0 = 4, fy = 7.35, top = 11.2;
  S.geo(f, (g) => {
    // ground floor: closed shopfronts under the balcony
    g.paint([0.16, 0.24, 0.2], M.TILE, 0.3);
    g.box(0, y0 + 1.5, -d / 2 - 0.3, w, 3.0, d - 0.6);
    g.paint([0.8, 0.74, 0.6], M.PAINT, 0.5);
    g.box(0, fy - 0.17, -d / 2 + 0.8, w + 0.4, 0.34, d + 1.6);
    g.paint([0.42, 0.2, 0.09], M.WOOD, 0.3);
    g.box(0, fy + 0.02, -d / 2 + 0.7, w, 0.06, d + 1.3);
    // back wall, timber screens, ceiling and its fans
    g.paint([0.72, 0.6, 0.4], M.PAINT, 0.6);
    g.box(0, (fy + top) / 2, -d + 0.15, w, top - fy, 0.3);
    for (const s of [-1, 1]) g.box(s * (w / 2 - 0.15), (fy + top) / 2, -d / 2, 0.3, top - fy, d);
    g.paint([0.3, 0.12, 0.06], M.WOOD, 0.35);
    for (let x = -w / 2 + 1.5; x < w / 2 - 1; x += 2.4) {
      g.box(x, fy + 1.7, -d + 0.36, 1.9, 2.5, 0.05);
      for (let i = -3; i <= 3; i++) { g.box(x + i * 0.26, fy + 1.7, -d + 0.42, 0.04, 2.3, 0.05); g.box(x, fy + 1.7 + i * 0.32, -d + 0.42, 1.75, 0.04, 0.05); }
    }
    g.paint([0.66, 0.58, 0.44], M.PAINT, 0.7);
    g.box(0, top + 0.15, -d / 2 + 0.3, w + 0.2, 0.3, d + 0.6);
    // red columns and the carved balustrade
    g.paint([0.52, 0.05, 0.03], M.LACQUER, 0.22);
    for (let x = -w / 2 + 0.3; x <= w / 2; x += (w - 0.6) / 7) { g.cyl(x, fy, 0.9, 0.17, top - fy, 14); g.cyl(x, y0, 0.9, 0.15, fy - y0 - 0.3, 12); }
    g.box(0, fy + 1.0, 1.15, w, 0.1, 0.14);
    g.box(0, fy + 0.14, 1.15, w, 0.1, 0.14);
    for (let x = -w / 2 + 0.2; x < w / 2; x += 0.34) g.box(x, fy + 0.58, 1.15, 0.06, 0.82, 0.07);
    g.paint([0.05, 0.28, 0.2], M.ROOFTILE, 0.3);
    for (let x = -w / 2; x < w / 2; x += 0.42) g.tube([[x, top + 0.35, 0.4], [x, top - 0.05, 1.7]], 0.12, 6);
    g.emit(WARM, 3, LG.ALWAYS);
    for (let x = -w / 2 + 3; x < w / 2 - 2; x += 4.2) for (const z of [-3.2, -7.8]) g.cyl(x, top - 0.1, z, 0.42, 0.06, 18);
  });
  for (let x = -w / 2 + 3; x < w / 2 - 2; x += 4.2) S.light(f, x, top - 0.5, -3.5, 7.5, WARM, 2.6);
  for (let x = -w / 2 + 2.4; x < w / 2 - 1; x += 4.2) S.inst(f, 'lantern', x, top - 0.2, 1.4, 0, 1.0);
  // round tables of families and old friends
  for (let x = -w / 2 + 2.6; x < w / 2 - 2; x += 3.45) for (const z of [-1.1, -4.6, -8.4]) {
    const tx = x + r.range(-0.3, 0.3) + (z < -3 && z > -6 ? 1.5 : 0), tz = z + r.range(-0.2, 0.2);
    if (Math.abs(tx) > w / 2 - 1.5) continue;
    S.inst(f, 'table', tx, fy + 0.05, tz, r.range(0, TAU));
    S.inst(f, 'steamers', tx + r.range(-0.2, 0.2), fy + 0.8, tz + r.range(-0.2, 0.2), r.range(0, TAU), r.range(0.8, 1.1));
    S.emit(f, 'steam', tx, fy + 1.1, tz, { size: 0.28, count: 6, rise: 0.8 });
    const seats = r.int(2, 4);
    for (let s = 0; s < seats; s++) {
      const a = (s / seats) * TAU + r.range(-0.4, 0.4);
      S.person(f, tx + Math.cos(a) * 0.86, fy + 0.03, tz + Math.sin(a) * 0.86, Math.atan2(-Math.cos(a), -Math.sin(a)), { type: r.pick(['elder', 'elder', 'casual', 'office']), pose: POSE.EAT, acc: ACC.CHOPSTICKS });
    }
  }
  // trolleys of bamboo steamers working the floor
  for (let i = 0; i < 4; i++) {
    const x = -12 + i * 8 + r.range(-1, 1), z = r.chance(0.5) ? -2.8 : -6.5;
    S.inst(f, 'trolley', x, fy + 0.05, z, Math.PI / 2);
    S.inst(f, 'steamers', x, fy + 0.98, z, 0, 1.25);
    S.person(f, x - 0.95, fy + 0.05, z, Math.PI / 2, { type: 'cook', pose: POSE.PUSH, shirt: [0.9, 0.9, 0.86], acc: ACC.APRON });
    S.emit(f, 'steam', x, fy + 1.5, z, { size: 0.55, count: 12, rise: 1.2 });
  }
  const q = S.quadLocal(f, w, d);
  shell(world, 3, q, top + 0.3, top + 0.3 + 12.4, { style: 3, floorH: 3.1, bayW: 3.1, color: [0.72, 0.62, 0.48], seed: 0.31, usage: 1, winW: 0.8, winH: 0.5 });
  roof(world, 3, q, top + 12.7, [0.4, 0.38, 0.34], 1.2, [0.72, 0.62, 0.48]);
  for (let j = 0; j < 4; j++) for (let x = -15; x < 16; x += 3.1) {
    const v = r();
    if (v < 0.4) S.inst(f, 'laundry' + r.int(0, 2), x, top + 2.7 + j * 3.1, 0.02);
    else if (v < 0.65) S.inst(f, 'ac', x, top + 0.9 + j * 3.1, 0);
  }
  // schoolchildren in uniform on the pavement and at the crossing
  for (let i = 0; i < 44; i++) {
    const deg = r.range(-1.6, 3.4);
    const g = S.at(r.range(809.4, 811.4), deg, r.chance(0.5) ? 'cw' : 'ccw');
    const girl = r.chance(0.5);
    const len = r.range(5, 14);
    S.person(g, 0, y0 + KERB, 0, 0, { type: 'school', pose: POSE.WALK, scale: r.range(0.68, 0.86), shirt: girl ? r.pick([[0.9, 0.92, 0.94], [0.1, 0.16, 0.4]]) : [0.9, 0.92, 0.94], acc: ACC.BACKPACK | (girl ? ACC.SKIRT : 0), path: [1, len, Math.max(2, Math.round(110 / (2 * len))), r()] });
  }
  for (let i = 0; i < 12; i++) {
    const g = S.at(812, 2.3 + r.range(-0.08, 0.08), 'out');
    S.person(g, r.range(-1.4, 1.4), y0 + 0.03, r.range(0, 2), 0, { type: 'school', scale: r.range(0.68, 0.86), pose: POSE.WALK, acc: ACC.BACKPACK, path: [1, 15, r.int(2, 4), r()] });
  }
  const sh = S.at(809, -1.15, 'out');
  S.inst(sh, 'shrine', 0, y0 + KERB, 0.2);
  S.emit(sh, 'incense', 0, y0 + 0.75, 0.55, { size: 0.12, count: 8, rise: 1.0 });
}

// ---------------------------------------------------------------- 9 a.m. escalator and Star Ferry
function morningRush(world) {
  const S = new Scene(world, 4, 500);
  const r = S.r;
  const deg = -2.2, phi = deg * D2R;
  S.reserve(596, 757, -2.5, -1.9);
  const pts = [[598, 46.2], [622, 46.2], [661.1, 28.2], [690, 28.2], [720.4, 14.2], [734, 14.2], [755.7, 4.2]];
  const tx = Math.cos(phi), tz = Math.sin(phi);
  const P = (rr, y, side = 0) => [X(rr, phi) + tx * side, y, Z(rr, phi) + tz * side];
  for (let i = 0; i < pts.length - 1; i++) {
    const [a, ya] = pts[i], [b, yb] = pts[i + 1];
    const slope = ya !== yb;
    const g = world.solid(4, (a + b) / 2);
    const d = world.detail(4, (a + b) / 2);
    if (slope) {
      const n = Math.round((b - a) / 0.42);
      for (let s = 0; s < n; s++) {
        const r0 = lerp(a, b, s / n), r1 = lerp(a, b, (s + 1) / n), y = lerp(ya, yb, s / n);
        d.paint([0.2, 0.21, 0.23], M.STEEL, 0.35);
        d.quad(P(r0, y, -0.75), P(r0, y, 0.75), P(r1, y, 0.75), P(r1, y, -0.75));
        d.quad(P(r1, y - 0.2, 0.75), P(r1, y - 0.2, -0.75), P(r1, y, -0.75), P(r1, y, 0.75));
        d.paint([0.9, 0.7, 0.05], M.MARKING, 0.5);
        d.quad(P(r1 - 0.06, y + 0.004, -0.72), P(r1 - 0.06, y + 0.004, 0.72), P(r1, y + 0.004, 0.72), P(r1, y + 0.004, -0.72));
      }
    } else {
      g.paint([0.34, 0.33, 0.31], M.PAVER, 0.6, 40);
      g.quad(P(a, ya, -1.6), P(a, ya, 1.6), P(b, ya, 1.6), P(b, ya, -1.6));
    }
    // sides, handrails, canopy and posts
    for (const s of [-1, 1]) {
      g.paint([0.55, 0.57, 0.6], M.CHROME, 0.25);
      g.quad(P(a, ya - 0.5, s * 0.8), P(b, yb - 0.5, s * 0.8), P(b, yb + 0.75, s * 0.8), P(a, ya + 0.75, s * 0.8));
      g.quad(P(b, yb - 0.5, s * 0.81), P(a, ya - 0.5, s * 0.81), P(a, ya + 0.75, s * 0.81), P(b, yb + 0.75, s * 0.81));
      g.paint([0.02, 0.02, 0.025], M.RUBBER, 0.35);
      g.tube([P(a, ya + 0.98, s * 0.84), P(b, yb + 0.98, s * 0.84)], 0.075, 7);
    }
    g.paint([0.07, 0.3, 0.22], M.METAL, 0.35);
    for (const s of [-1.5, 1.5]) g.tube([P(a, ya + 3.15, s), P(b, yb + 3.15, s)], 0.09, 6);
    const n = Math.max(1, Math.round((b - a) / 4.2));
    for (let s = 0; s <= n; s++) {
      const rr = lerp(a, b, s / n), y = lerp(ya, yb, s / n);
      g.paint([0.07, 0.3, 0.22], M.METAL, 0.35);
      for (const side of [-1.5, 1.5]) { const p = P(rr, y, side); g.cyl(p[0], y - 3, p[2], 0.1, 6.15, 8); }
      g.tube([P(rr, y + 3.15, -1.5), P(rr, y + 3.6, 0), P(rr, y + 3.15, 1.5)], 0.06, 5);
      const p = P(rr, y + 3.0, 0);
      world.light(4, p[0], p[1], p[2], 6, COOL, 1.2, LG.ALWAYS, null, -2, false);
    }
    g.paint([0.82, 0.86, 0.82], M.PLASTIC, 0.2);
    for (const s of [-1, 1]) g.quad(P(a, ya + 3.65, 0), P(b, yb + 3.65, 0), P(b, yb + 3.15, s * 1.8), P(a, ya + 3.15, s * 1.8));
    for (const s of [-1, 1]) g.quad(P(b, yb + 3.66, 0), P(a, ya + 3.66, 0), P(a, ya + 3.16, s * 1.8), P(b, yb + 3.16, s * 1.8));
  }
  // commuters riding down to work
  const out = Math.atan2(Math.sin(phi), -Math.cos(phi));
  for (const [a, ya, b] of [[622, 46.2, 661.1], [690, 28.2, 720.4], [734, 14.2, 755.7]]) {
    const len = b - a;
    const n = Math.round(len / 1.5);
    for (let i = 0; i < n; i++) {
      const p = P(a, ya - 0.1, r.chance(0.75) ? -0.35 : 0.35);
      const o = outfit(r, r.chance(0.65) ? 'office' : 'school');
      world.person(4, { x: p[0], y: p[1], z: p[2], heading: out, pose: POSE.STAND, ...o, path: [3, len, 100 / (len / 0.72) > 3 ? Math.round(100 / (len / 0.72)) : 3, i / n] });
    }
  }
  for (const [a, y, b] of [[598, 46.2, 622], [661.1, 28.2, 690], [720.4, 14.2, 734]]) {
    for (let i = 0; i < 8; i++) {
      const p = P(a + 0.5, y, r.range(-1.1, 1.1));
      world.person(4, { x: p[0], y, z: p[2], heading: out, pose: POSE.WALK, ...outfit(r, 'office'), path: [1, b - a - 1, r.int(2, 4), r()] });
    }
  }
  // red minibuses queued below the foot of the escalator
  for (let i = 0; i < 6; i++) {
    const rr = 762.3, base = -4.2 + i * 0.62 + (i > 2 ? 1.5 : 0);
    world.mover(4, { proto: 'minibus', update: (t, st) => {
      const u = base + 0.22 * Math.sin((TAU * 3 * t) / 100 + i);
      const p = u * D2R;
      st.x = X(rr, p); st.y = 4.03; st.z = Z(rr, p); st.heading = Math.atan2(Math.cos(p), Math.sin(p)) + Math.PI;
    }, lights: null });
  }
  for (let i = 0; i < 24; i++) {
    const g = S.at(765.8 + r.range(0, 1.4), -3.7 + i * 0.075, 'in');
    S.person(g, 0, 4 + KERB, 0, r.range(-0.4, 0.4), { type: r.chance(0.7) ? 'office' : 'school', pose: POSE.STAND, acc: r.chance(0.4) ? ACC.PHONE : ACC.BAG });
  }
  // the Star Ferry, every seat taken, crossing the harbour
  world.mover(4, { proto: 'ferrypacked', wake: [40, 10, 95],
    update: (t, st) => {
      const a = (TAU * (t - 24.1)) / 100;
      const rr = 1196 + Math.sin(a) * 135;
      const p = (3.1 + (1 - Math.cos(a)) * 1.1) * D2R;
      st.x = X(rr, p); st.z = Z(rr, p); st.y = Math.sin((TAU * 19 * t) / 100) * 0.08;
      const drr = Math.cos(a) * 135, dx = Math.sin(a) * 1.1 * D2R * rr;
      st.heading = Math.atan2(Math.sin(p) * drr + Math.cos(p) * dx, -Math.cos(p) * drr + Math.sin(p) * dx);
      st.roll = Math.sin((TAU * 13 * t) / 100) * 0.012; st.speed = Math.hypot(drr, dx) * TAU / 100;
    } });
}

// ---------------------------------------------------------------- 10 a.m. ships and window cleaners
function busyMorning(world) {
  const S = new Scene(world, 5, 600);
  // a container ship and her tugs
  const ship = (t, lag, st, dr = 0) => {
    const a = (TAU * (t - 25.9 - lag)) / 100;
    const p = (0.4 + 3.6 * Math.sin(a)) * D2R;
    const rr = 1320 + dr;
    st.x = X(rr, p); st.z = Z(rr, p); st.y = 0;
    st.heading = Math.atan2(Math.cos(p), Math.sin(p)) + (Math.cos(a) >= 0 ? 0 : Math.PI);
    st.speed = Math.abs(Math.cos(a)) * 5;
  };
  world.mover(5, { proto: 'ship', wake: [124, 22, 130], update: (t, st) => ship(t, 0, st) });
  world.mover(5, { proto: 'tug', wake: [24, 8.5, 60], update: (t, st) => { ship(t, -3.4, st, -24); } });
  world.mover(5, { proto: 'tug', wake: [24, 8.5, 60], update: (t, st) => { ship(t, 3.2, st, 26); } });
  // the tower and the two men washing it
  const f = S.at(996, -2.4, 'out');
  S.reserve(958, 999, -3.2, -1.6);
  const q = S.quadLocal(f, 30, 26);
  shell(world, 5, q, 4, 17, { style: 6, floorH: 4.4, bayW: 5, color: [0.5, 0.47, 0.42], seed: 0.4, usage: 0, groundH: 5 });
  roof(world, 5, q, 17, [0.35, 0.34, 0.32], 1.1, [0.5, 0.47, 0.42]);
  shell(world, 5, q, 17, 132, { style: 0, floorH: 3.9, bayW: 1.8, color: [0.42, 0.46, 0.5], seed: 0.77, usage: 0, tint: 1, winW: 0.8, winH: 0.6 });
  roof(world, 5, q, 132, [0.3, 0.3, 0.3], 1.8, [0.5, 0.52, 0.55]);
  S.geo(f, (g) => {
    g.paint([0.55, 0.56, 0.58], M.METAL, 0.4);
    for (const x of [-6.6, -3.4]) { g.box(x, 133.5, -1, 0.5, 2.4, 2.4); g.tube([[x, 134.6, -2], [x, 134.9, 1.3]], 0.18, 8); }
  });
  S.inst(f, 'gondola', -5, 95.0, 0.75);
  for (const x of [-5.9, -4.2]) S.person(f, x, 95.12, 0.7, Math.PI, { type: 'worker', pose: POSE.WORK, acc: ACC.HARDHAT, shirt: [0.9, 0.55, 0.04] });
  S.world.solidBox(5, f.w(0, -13)[0], f.w(0, -13)[1], 15, 13, f.ry, 135);
}

// ---------------------------------------------------------------- 11 a.m. bamboo scaffolding
function scaffoldTower(world) {
  const S = new Scene(world, 6, 700);
  const r = S.r;
  const f = S.at(907, 2.15, 'in');
  S.reserve(900, 940, 1.1, 2.9);
  const w = 24, d = 20, done = 38, bare = 76;
  const q = S.quadLocal(f, w, d);
  shell(world, 6, q, 4, done, { style: 2, floorH: 3.4, bayW: 2.8, color: [0.66, 0.62, 0.54], seed: 0.2, usage: 0, groundH: 5, winW: 0.66, winH: 0.55 });
  S.geo(f, (g) => {
    g.paint([0.45, 0.44, 0.41], M.CONCRETE, 0.9);
    for (let y = done; y <= bare; y += 3.4) {
      g.box(0, y, -d / 2, w, 0.3, d);
      if (y + 3.4 <= bare + 0.1) for (let x = -w / 2 + 0.4; x <= w / 2; x += (w - 0.8) / 4) for (const z of [-0.4, -d / 2, -d + 0.4]) g.box(x, y + 1.7, z, 0.5, 3.1, 0.5);
    }
    g.paint([0.5, 0.48, 0.45], M.CONCRETE, 0.9);
    g.box(0, (done + bare + 9) / 2, -d / 2 - 2, 7, bare + 9 - done, 6);
    // starter bars sprouting from the top deck
    g.paint([0.24, 0.1, 0.05], M.METAL, 0.6);
    for (let i = 0; i < 160; i++) g.cyl(r.range(-w / 2 + 0.3, w / 2 - 0.3), bare + 0.15, r.range(-d + 0.3, -0.3), 0.025, r.range(0.5, 1.6), 4);
  });
  // lashed bamboo wraps the two faces we can see, with green netting higher up
  const faces = [[0, 0, 0, w], [-w / 2, -d / 2, -Math.PI / 2, d], [w / 2, -d / 2, Math.PI / 2, d]];
  for (const [cx, cz, ry, len] of faces) {
    const bays = Math.floor(len / 2);
    for (let j = 0; j < Math.ceil((bare - 4) / 3); j++) for (let i = 0; i < bays; i++) {
      const u = -len / 2 + i * 2;
      const lx = cx + u * Math.cos(ry), lz = cz - u * Math.sin(ry);
      const y = 4 + j * 3;
      S.inst(f, 'scaffold', lx, y, lz, ry);
      if (r.chance(0.34) && j > 1) {
        S.inst(f, 'plank', lx + Math.cos(ry), y + 0.12, lz - Math.sin(ry), ry);
        if (r.chance(0.36)) S.person(f, lx + Math.cos(ry) + Math.sin(ry) * 0.45, y + 0.15, lz - Math.sin(ry) + Math.cos(ry) * 0.45, ry + Math.PI + r.range(-1.2, 1.2), { type: 'worker', pose: r.pick([POSE.WORK, POSE.WORK, POSE.CARRY, POSE.STAND]), acc: ACC.HARDHAT, shirt: r.pick([[0.92, 0.5, 0.03], [0.8, 0.85, 0.05], [0.7, 0.72, 0.75]]) });
      }
      if (y > 44 && (i + Math.floor(j / 4)) % 5 < 2 && ry !== 0) S.inst(f, 'netting', lx, y, lz, ry);
      if (y > 60 && ry === 0 && (i < 3 || i > bays - 3)) S.inst(f, 'netting', lx, y, lz, ry);
    }
  }
  for (let i = 0; i < 26; i++) S.person(f, r.range(-w / 2 + 1, w / 2 - 1), bare + 0.15, r.range(-d + 1, -1), r.range(0, TAU), { type: 'worker', pose: r.pick([POSE.WORK, POSE.CARRY, POSE.STAND]), acc: ACC.HARDHAT });
  S.inst(f, 'crane', 7, bare - 4, -d + 3, 2.4);
  // hoarding round the site and a delivery lorry
  S.geo(f, (g) => {
    g.paint([0.1, 0.3, 0.45], M.PAINT, 0.5);
    for (let x = -w / 2 - 3; x < w / 2 + 3; x += 2) g.box(x, 5.2, 4.4, 1.9, 2.4, 0.12);
  });
  for (let i = 0; i < 10; i++) S.person(f, r.range(-12, 12), 4, r.range(1.5, 3.8), r.range(0, TAU), { type: 'worker', pose: r.pick([POSE.WORK, POSE.CARRY]), acc: ACC.HARDHAT });
  S.world.solidBox(6, f.w(0, -10)[0], f.w(0, -10)[1], 13, 11, f.ry, bare + 10);
}

// ---------------------------------------------------------------- noon: dai pai dong and the gun
function noonDay(world) {
  const S = new Scene(world, 7, 800);
  const r = S.r;
  const y = 4;
  S.reserve(992, 1021, -3.0, 1.9);
  // green tin kitchens with their woks
  for (let i = 0; i < 6; i++) {
    const f = S.at(997.5, -2.55 + i * 0.82, 'out');
    S.geo(f, (g) => {
      g.paint([0.06, 0.28, 0.18], M.PAINT, 0.45);
      g.box(0, y + 1.35, -1.6, 4.4, 2.7, 0.15);
      for (const s of [-2.2, 2.2]) g.box(s, y + 1.35, -0.8, 0.12, 2.7, 1.7);
      g.box(0, y + 2.75, -0.5, 4.7, 0.12, 2.8);
      g.paint([0.45, 0.46, 0.46], M.STEEL, 0.35);
      g.box(0, y + 0.45, -0.1, 4.0, 0.9, 0.85);
      g.cyl(1.6, y + 2.7, -1.2, 0.18, 1.6, 10);
      for (const x of [-1.2, 0.5]) {
        g.paint([0.05, 0.05, 0.055], M.METAL, 0.3);
        g.lathe(x, y + 0.92, -0.05, [[0.001, 0.03], [0.22, 0.06], [0.4, 0.2], [0.37, 0.21], [0.001, 0.09]], 18);
        g.emit([1, 0.42, 0.06], 7, LG.ALWAYS);
        for (let j = 0; j < 9; j++) { const a = (j / 9) * TAU; g.tube([[x + Math.cos(a) * 0.2, y + 0.9, -0.05 + Math.sin(a) * 0.2], [x + Math.cos(a) * 0.28, y + 1.1, -0.05 + Math.sin(a) * 0.28]], [0.035, 0.004], 5); }
        g.paint([0.7, 0.45, 0.1], M.FOOD, 0.35);
        for (let j = 0; j < 14; j++) g.ellipsoid(x + r.range(-0.2, 0.2), y + 1.07, -0.05 + r.range(-0.2, 0.2), 0.07, 0.03, 0.045, 6, 4);
      }
      g.paint([0.75, 0.68, 0.45], M.CERAMIC, 0.25);
      for (let j = 0; j < 20; j++) g.cyl(r.range(-1.9, 1.9), y + 1.9 + (j % 2) * 0.35, -1.45, 0.11, 0.08, 10);
    });
    S.person(f, -0.9, y, -0.75, r.range(-0.2, 0.2), { type: 'cook', pose: POSE.WORK, acc: ACC.APRON, shirt: [0.9, 0.9, 0.86] });
    S.person(f, 1.0, y, -0.75, r.range(-0.2, 0.2), { type: 'cook', pose: r.pick([POSE.WORK, POSE.STAND]), acc: ACC.APRON });
    S.emit(f, 'steam', -1.2, y + 1.4, 0, { size: 0.65, count: 14, rise: 2.2 });
    S.emit(f, 'steam', 0.5, y + 1.4, 0, { size: 0.55, count: 10, rise: 2.0 });
    S.light(f, 0, y + 1.5, 0.5, 5, [1, 0.5, 0.15], 2.4);
  }
  // folding tables crowded with office workers on plastic stools
  for (let row = 0; row < 4; row++) for (let i = 0; i < 15; i++) {
    const rr = 1002 + row * 4.4 + r.range(-0.6, 0.6);
    const deg = -2.7 + i * 0.3 + (row % 2) * 0.13 + r.range(-0.04, 0.04);
    if (r.chance(0.14)) continue;
    const f = S.at(rr, deg, 'out');
    S.inst(f, 'table', 0, y, 0, r.range(0, TAU));
    if (r.chance(0.6)) S.emit(f, 'steam', 0, y + 0.95, 0, { size: 0.2, count: 4, rise: 0.6 });
    const seats = r.int(2, 4);
    for (let s = 0; s < seats; s++) {
      const a = (s / seats) * TAU + r.range(-0.4, 0.4);
      S.person(f, Math.cos(a) * 0.85, y - 0.02, Math.sin(a) * 0.85, Math.atan2(-Math.cos(a), -Math.sin(a)), { type: 'office', pose: POSE.EAT, acc: ACC.CHOPSTICKS, shirt: r.pick([[0.9, 0.92, 0.94], [0.9, 0.92, 0.94], [0.55, 0.66, 0.82], [0.85, 0.7, 0.68], [0.12, 0.13, 0.16]]) });
    }
    if (row % 2 === 0 && i % 3 === 0) S.inst(f, 'parasol', 0.9, y, -0.6, 0, 1.0, r.pick([[0.6, 0.08, 0.05], [0.05, 0.25, 0.5], [0.08, 0.35, 0.2], [0.85, 0.55, 0.08]]));
  }
  // waiters and the queue
  for (let i = 0; i < 12; i++) {
    const f = S.at(r.range(1000, 1019), r.range(-2.4, 1.4), r.chance(0.5) ? 'cw' : 'ccw');
    S.person(f, 0, y, 0, 0, { type: 'cook', pose: POSE.CARRY, acc: ACC.APRON, path: [1, r.range(3, 8), r.int(4, 9), r()] });
  }
  for (let i = 0; i < 26; i++) {
    const f = S.at(1020 + r.range(-0.4, 0.4), 1.0 + i * 0.05, 'ccw');
    S.person(f, 0, y + KERB, 0, 0, { type: 'office', pose: POSE.STAND, acc: r.chance(0.5) ? ACC.PHONE : 0 });
  }
  // the noonday gun on the waterfront
  const g = S.at(1049.5, 3.1, 'out');
  S.reserve(1041, 1055, 2.4, 3.8);
  S.geo(g, (b) => {
    b.paint([0.55, 0.52, 0.46], M.GRANITE, 0.7);
    b.cyl(0, 3.2, 0, 3.4, 0.18, 24);
    b.paint([0.1, 0.12, 0.2], M.METAL, 0.4);
    for (let i = 0; i < 18; i++) { const a = Math.PI * (0.18 + (i / 17) * 1.64) + Math.PI / 2; b.cyl(Math.cos(a) * 3.6, 3.2, Math.sin(a) * 3.6, 0.05, 1.05, 6); }
  });
  S.inst(g, 'noongun', 0, 3.38, 0.4, 0, 1.35);
  S.person(g, -0.9, 3.38, -0.5, 0.1, { type: 'worker', pose: POSE.WORK, shirt: [0.04, 0.06, 0.18], pants: [0.04, 0.05, 0.12], acc: ACC.HAT });
  for (let i = 0; i < 24; i++) {
    const a = r.range(-1, 1);
    S.person(g, a * 7, 3.2, -4.6 - r.range(0, 3), -a * 0.5, { type: r.pick(['office', 'casual']), pose: r.chance(0.4) ? POSE.PHOTO : POSE.STAND });
  }
  S.emit(g, 'gun', 0, 4.65, 2.4, { size: 2.6, count: 46, t0: 35.15 });
}

// ---------------------------------------------------------------- 1 p.m. the incense temple
function temple(world) {
  const S = new Scene(world, 8, 900);
  const r = S.r;
  const y = 4;
  const f = S.at(744, 0, 'out'); // +z is the way out; the hall runs back toward the hub
  S.reserve(687, 756, -2.3, 2.3);
  const hw = 13;
  const red = [0.5, 0.045, 0.025], gold = [0.9, 0.64, 0.16], glaze = [0.04, 0.3, 0.17], ridge = [0.72, 0.42, 0.04];
  S.geo(f, (g) => {
    g.paint([0.42, 0.39, 0.34], M.STONE, 0.6, 70);
    g.box(0, y + 0.04, -26, hw * 2 + 3, 0.08, 54);
    // side walls, ochre with glazed coping
    for (const s of [-1, 1]) {
      g.paint([0.56, 0.28, 0.1], M.PAINT, 0.7);
      g.box(s * (hw + 0.4), y + 4, -28, 0.8, 8, 48);
      g.paint(glaze, M.ROOFTILE, 0.3);
      for (let z = -52; z < -4; z += 0.5) g.tube([[s * (hw - 0.2), y + 8.0, z], [s * (hw + 1.1), y + 8.45, z]], 0.16, 6);
      g.paint(red, M.LACQUER, 0.3);
      for (let z = -50; z < -6; z += 5.5) g.box(s * (hw - 0.05), y + 3.4, z, 0.16, 5.4, 2.6);
      // carved and gilded roundels: a lotus in a ring, nothing that could pass for writing
      g.paint(gold, M.GOLD, 0.35);
      for (let z = -50; z < -6; z += 5.5) {
        const cx = s * (hw - 0.15), cy = y + 3.6;
        for (const rad of [0.95, 0.72]) g.tube(Array.from({ length: 33 }, (_, i) => [cx, cy + Math.sin((i / 32) * TAU) * rad, z + Math.cos((i / 32) * TAU) * rad]), 0.045, 5, false);
        for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; g.ellipsoid(cx, cy + Math.sin(a) * 0.36, z + Math.cos(a) * 0.36, 0.05, 0.13 + 0.12 * Math.abs(Math.sin(a)), 0.13 + 0.12 * Math.abs(Math.cos(a)), 10, 6); }
        g.ellipsoid(cx, cy, z, 0.07, 0.13, 0.13, 10, 8);
        for (const dy of [-2.1, 2.1]) g.box(s * (hw - 0.14), y + 3.4 + dy, z, 0.04, 0.07, 2.2);
      }
    }
    g.paint([0.56, 0.28, 0.1], M.PAINT, 0.7);
    g.box(0, y + 5, -52.5, hw * 2 + 1.6, 10, 1);
    // red columns, front to back
    for (const x of [-9.5, -4.8, 4.8, 9.5]) for (const z of [-1.5, -9, -16.5, -47]) {
      g.paint(red, M.LACQUER, 0.18);
      g.cyl(x, y + 0.5, z, 0.36, 8.6, 20, 0.32);
      g.paint([0.4, 0.38, 0.34], M.STONE, 0.7);
      g.cyl(x, y, z, 0.55, 0.5, 16, 0.45);
      g.paint(gold, M.GOLD, 0.3);
      g.cyl(x, y + 8.4, z, 0.46, 0.28, 16);
    }
    // beams and brackets painted red, green and gold
    for (const z of [-1.5, -9, -16.5, -47]) {
      g.paint(red, M.LACQUER, 0.2);
      g.box(0, y + 9.15, z, hw * 2, 0.55, 0.45);
      g.paint(gold, M.GOLD, 0.3);
      g.box(0, y + 8.84, z, hw * 2, 0.1, 0.5);
      for (let x = -hw + 0.8; x < hw; x += 1.3) { g.paint([0.05, 0.3, 0.28], M.LACQUER, 0.3); g.box(x, y + 9.55, z, 0.7, 0.22, 0.7); g.paint(gold, M.GOLD, 0.3); g.box(x, y + 9.74, z, 0.45, 0.16, 0.45); }
    }
    g.paint([0.22, 0.08, 0.04], M.WOOD, 0.4);
    for (let x = -hw + 0.6; x < hw; x += 1.1) { g.box(x, y + 9.95, -9, 0.2, 0.2, 18.5); g.box(x, y + 9.95, -47, 0.2, 0.2, 11); }
    tiledRoof(g, 0, -9, hw * 2 + 3, 20.5, y + 9.8, y + 13.6, glaze, ridge);
    tiledRoof(g, 0, -47, hw * 2 + 3, 13, y + 9.8, y + 13.2, glaze, ridge);
    // the altar: lacquer, gold, candles and a seated figure in a carved shrine
    g.paint(red, M.LACQUER, 0.15);
    g.box(0, y + 0.55, -49.6, 11, 1.1, 2.6);
    g.box(0, y + 1.35, -50.2, 8, 0.5, 1.5);
    g.paint(gold, M.GOLD, 0.28);
    g.box(0, y + 1.14, -48.3, 11.1, 0.1, 0.08);
    for (let x = -5; x <= 5; x += 0.5) g.ellipsoid(x, y + 0.62, -48.27, 0.17, 0.24, 0.05, 8, 6);
    for (const x of [-3.6, 3.6]) g.cyl(x, y, -50.9, 0.22, 6.4, 14);
    g.box(0, y + 6.5, -50.9, 8, 0.7, 0.4);
    for (let x = -3.8; x <= 3.8; x += 0.45) g.ellipsoid(x, y + 7.0, -50.9, 0.2, 0.34, 0.2, 8, 6);
    g.ellipsoid(0, y + 2.45, -50.9, 1.35, 0.7, 0.9, 20, 12);
    g.ellipsoid(0, y + 3.5, -51.0, 0.85, 1.15, 0.6, 20, 14);
    g.ellipsoid(0, y + 4.9, -50.9, 0.48, 0.56, 0.46, 20, 14);
    g.ellipsoid(0, y + 5.45, -50.9, 0.42, 0.28, 0.4, 14, 8);
    for (const s of [-1, 1]) g.tube([[s * 0.8, y + 4.0, -50.85], [s * 1.15, y + 3.1, -50.5], [s * 0.35, y + 2.9, -50.15]], [0.3, 0.26, 0.18], 12);
    g.paint(red, M.FABRIC, 0.8);
    g.box(0, y + 4.3, -51.6, 4.6, 4.2, 0.1);
    for (const x of [-3.2, -2.4, 2.4, 3.2]) {
      g.paint(red, M.LACQUER, 0.3);
      g.cyl(x, y + 1.6, -49.6, 0.09, 0.75, 10);
      g.emit([1, 0.62, 0.2], 9, LG.ALWAYS);
      g.ellipsoid(x, y + 2.45, -49.6, 0.055, 0.13, 0.055, 8, 6);
    }
    g.paint([0.95, 0.45, 0.03], M.FOOD, 0.45);
    for (const x of [-1.6, 1.6, -4.4, 4.4]) for (const [dx, dy, dz] of [[-0.12, 0, 0], [0.12, 0, 0], [0, 0, 0.13], [0, 0, -0.11], [0, 0.17, 0]]) g.ellipsoid(x + dx, y + 1.24 + dy, -48.9 + dz, 0.11, 0.1, 0.11, 10, 8);
  });
  for (const [lx, lz] of [[-3, -48.6], [3, -48.6]]) S.light(f, lx, y + 3, lz, 11, [1, 0.6, 0.22], 6, LG.ALWAYS, true);
  // warm bounce under the roofs: candles, lamps and sunlight off red lacquer
  for (const x of [-7.5, 0, 7.5]) for (const z of [-4.5, -13]) S.light(f, x, y + 5.2, z, 11, [1, 0.56, 0.26], 3.4);
  for (const x of [-6, 6]) S.light(f, x, y + 4.5, -46, 10, [1, 0.55, 0.22], 4);
  // banyans clinging to the retaining wall behind
  for (let i = 0; i < 9; i++) {
    const p = S.at(689.2, -1.75 + i * 0.44 + r.range(-0.08, 0.08), 'out');
    plantTree(world, 8, 'banyan', p.x, 10.5 + r.range(-1, 2.5), p.z, r.range(0.55, 0.85), r.range(0, TAU));
  }
  // the great coils, row upon row under the beams
  for (let z = -3.4; z > -17; z -= 2.3) for (let x = -11.2; x <= 11.3; x += 2.24) {
    if (r.chance(0.12)) continue;
    S.inst(f, 'incensecoil', x + r.range(-0.2, 0.2), y + 8.5 + r.range(-0.5, 0.35), z + r.range(-0.25, 0.25), r.range(0, TAU), r.range(0.95, 1.3));
    if (r.chance(0.25)) S.emit(f, 'incense', x, y + 6.4, z, { size: 0.3, count: 7, rise: 1.5 });
  }
  // coils on tall racks round the open court
  S.geo(f, (g) => {
    g.paint(red, M.LACQUER, 0.25);
    for (const s of [-1, 1]) {
      for (const z of [-22, -30, -38]) g.cyl(s * 10.8, y, z, 0.14, 8.2, 10);
      g.tube([[s * 10.8, y + 8.2, -21], [s * 10.8, y + 8.2, -39]], 0.12, 8);
      g.tube([[s * 8.2, y + 7.6, -21], [s * 8.2, y + 7.6, -39]], 0.08, 6);
      for (const z of [-22, -30, -38]) g.tube([[s * 10.8, y + 8.2, z], [s * 8.2, y + 7.6, z]], 0.07, 6);
    }
  });
  for (const s of [-1, 1]) for (let z = -22.5; z > -39; z -= 2.1) { S.inst(f, 'incensecoil', s * 9.5, y + 7.4, z, r.range(0, TAU), r.range(1.0, 1.3)); }
  // smoke urns in the court
  for (const [x, z, s] of [[-4.6, -27, 1.6], [4.6, -27, 1.6], [0, -41.5, 1.35], [-6.4, 3.6, 1.1]]) {
    S.inst(f, 'jossurn', x, y + 0.08, z, 0, s);
    S.emit(f, 'incense', x, y + 1.9 * s, z, { size: 0.85, count: 34, rise: 5.2 });
    S.light(f, x, y + 2.4, z, 5, [1, 0.45, 0.12], 2);
  }
  S.emit(f, 'shaft', 0, y + 14, -30, { width: 17, depth: 17, height: 14 });
  for (let i = 0; i < 40; i++) {
    const x = r.range(-8.5, 8.5), z = r.range(-45, -2);
    if (Math.abs(x) < 2.2) continue;
    S.person(f, x, y + 0.08, z, Math.PI + r.range(-0.5, 0.5), { type: r.pick(['elder', 'casual', 'office']), pose: r.pick([POSE.STAND, POSE.STAND, POSE.WORK, POSE.LEAN]) });
  }
  for (const x of [-7.2, 7.2]) S.inst(f, 'guardlion', x, y + 0.08, 2.2, x < 0 ? 0.25 : -0.25, 1.2);
  for (const x of [-7, -2.4, 2.4, 7]) S.inst(f, 'lantern', x, y + 9.0, 0.2, 0, 1.9);
  for (let i = 0; i < 18; i++) {
    const g = S.at(r.range(746, 756), r.range(-1.8, 1.8), r.pick(['cw', 'ccw', 'in']));
    if (Math.abs(g.phi) < 0.35 * D2R) continue;
    S.person(g, 0, y, 0, 0, { type: r.pick(['elder', 'casual']), pose: r.pick([POSE.STAND, POSE.WALK]), path: r.chance(0.5) ? [1, 4, r.int(4, 10), r()] : null });
  }
  S.world.solidBox(8, f.w(-(hw + 0.4), -28)[0], f.w(-(hw + 0.4), -28)[1], 0.8, 24, f.ry, y + 9);
  S.world.solidBox(8, f.w(hw + 0.4, -28)[0], f.w(hw + 0.4, -28)[1], 0.8, 24, f.ry, y + 9);
}

// ---------------------------------------------------------------- 2 p.m. red sails
function redSails(world) {
  const sail = (proto, t0, r0, deg0, amp, scale, flip) => world.mover(9, { proto, scale, wake: [20 * scale, 6 * scale, 55],
    update: (t, st) => {
      const a = (TAU * (t - t0)) / 100;
      const p = (deg0 + amp * Math.sin(a)) * D2R;
      st.x = X(r0, p); st.z = Z(r0, p); st.y = Math.sin((TAU * 17 * t) / 100) * 0.12;
      st.heading = Math.atan2(Math.cos(p), Math.sin(p)) + (flip ? Math.PI : 0);
      st.roll = Math.sin((TAU * 11 * t) / 100) * 0.035;
      st.speed = 2.6;
    } });
  sail('junk', 41.6, 1253, 0.1, 1.6, 1.15, false);
  sail('junk', 55, 1340, -3.4, 1.2, 0.85, true);
}

// ---------------------------------------------------------------- 3 p.m. the shower
function shower(world) {
  const S = new Scene(world, 10, 1100);
  const r = S.r;
  const brollies = (n, r0, r1, d0, d1, y) => {
    for (let i = 0; i < n; i++) {
      const f = S.at(r.range(r0, r1), r.range(d0, d1), r.chance(0.5) ? 'cw' : 'ccw');
      const len = r.range(4, 14);
      S.person(f, 0, y, 0, 0, { type: r.pick(['casual', 'office', 'school', 'casual']), pose: POSE.UMBRELLA, acc: ACC.UMBRELLA, shirt: undefined, path: [1, len, Math.max(1, Math.round(100 / (2 * len))), r()] });
    }
  };
  brollies(150, 1040, 1053.5, -4.6, 3.8, 3.2);
  brollies(60, 1033.5, 1036.2, -4.8, 4.2, 4 + KERB - 0.8);
  for (let i = 0; i < 40; i++) {
    const f = S.at(1053.9, -4.4 + i * 0.21 + r.range(-0.05, 0.05), 'out');
    S.person(f, 0, 3.2, 0, r.range(-0.3, 0.3), { pose: POSE.UMBRELLA, acc: ACC.UMBRELLA });
  }
}

// ---------------------------------------------------------------- 4 p.m. rooftop basketball, egg waffles
function afterSchool(world) {
  const S = new Scene(world, 11, 1200);
  const r = S.r;
  const f = S.at(904, -1.0, 'out');
  S.reserve(900, 930, -2.3, 0.35);
  const w = 36, d = 24, top = 22;
  const q = [f.w(-w / 2, d), f.w(w / 2, d), f.w(w / 2, 0), f.w(-w / 2, 0)];
  shell(world, 11, q, 4, top, { style: 8, floorH: 3.6, bayW: 3, color: [0.78, 0.66, 0.44], seed: 0.5, usage: 2, winW: 0.55, winH: 0.62 });
  S.geo(f, (g) => {
    g.paint([0.08, 0.34, 0.26], M.ROOFDECK, 0.6);
    g.box(0, top - 0.1, d / 2, w, 0.2, d);
    g.paint([0.62, 0.2, 0.08], M.PAINT, 0.55);
    for (const s of [-1, 1]) { g.box(s * 11, top + 0.01, d / 2, 7, 0.02, 9); }
    g.paint([0.9, 0.9, 0.86], M.MARKING, 0.5);
    for (const z of [2, d - 2]) g.box(0, top + 0.03, z, w - 4, 0.01, 0.1);
    for (const x of [-w / 2 + 2, 0, w / 2 - 2]) g.box(x, top + 0.03, d / 2, 0.1, 0.01, d - 4);
    g.tube(Array.from({ length: 33 }, (_, i) => [Math.cos((i / 32) * TAU) * 3, top + 0.035, d / 2 + Math.sin((i / 32) * TAU) * 3]), 0.05, 4, false);
    // chain-link ball fence
    g.paint([0.35, 0.42, 0.4], M.METAL, 0.5);
    const edge = [[-w / 2, 0], [w / 2, 0], [w / 2, d], [-w / 2, d], [-w / 2, 0]];
    for (let i = 0; i < 4; i++) {
      const [ax, az] = edge[i], [bx, bz] = edge[i + 1];
      const L = Math.hypot(bx - ax, bz - az);
      for (let s = 0; s <= L; s += 2.4) g.cyl(ax + ((bx - ax) * s) / L, top, az + ((bz - az) * s) / L, 0.05, 3.6, 6);
      for (const h of [1.1, 2.3, 3.6]) g.tube([[ax, top + h, az], [bx, top + h, bz]], 0.03, 4);
      for (let s = 0; s < L; s += 0.6) g.tube([[ax + ((bx - ax) * s) / L, top + 1.1, az + ((bz - az) * s) / L], [ax + ((bx - ax) * Math.min(L, s + 2.5)) / L, top + 3.6, az + ((bz - az) * Math.min(L, s + 2.5)) / L]], 0.008, 3, false);
    }
  });
  S.inst(f, 'hoop', -w / 2 + 2.4, top, d / 2, Math.PI / 2);
  S.inst(f, 'hoop', w / 2 - 2.4, top, d / 2, -Math.PI / 2);
  for (let i = 0; i < 12; i++) {
    const x = r.range(-13, 13), z = r.range(4, 20);
    S.person(f, x, top, z, r.range(0, TAU), { type: 'school', scale: r.range(0.78, 0.94), pose: i < 3 ? POSE.BALL : r.pick([POSE.JOG, POSE.JOG, POSE.BALL]), acc: i < 5 ? ACC.BALL : 0, shirt: i % 2 ? [0.85, 0.1, 0.06] : [0.92, 0.92, 0.9], path: i < 3 ? null : [1, r.range(3, 7), r.int(7, 13), r()] });
  }
  for (let i = 0; i < 14; i++) S.person(f, r.range(-16, 16), top, r.chance(0.5) ? 1.2 : d - 1.2, r.range(0, TAU), { type: 'school', scale: r.range(0.72, 0.92), pose: r.pick([POSE.STAND, POSE.SIT, POSE.LEAN]) });
  S.world.solidBox(11, f.w(0, d / 2)[0], f.w(0, d / 2)[1], w / 2, d / 2, f.ry, top + 4);
  // the egg waffle cart and its queue
  const c = S.at(929, 2.9, 'ccw');
  S.reserve(924, 936, 2.6, 3.4);
  S.inst(c, 'waffle', 0, 4.05, 0, 0, 1.15);
  S.inst(c, 'parasol', -0.4, 4.05, -0.7, 0, 1.25, [0.85, 0.55, 0.06]);
  S.person(c, -0.1, 4.05, -0.85, 0, { type: 'vendor', pose: POSE.WORK, acc: ACC.APRON | ACC.HAT });
  for (let i = 0; i < 11; i++) S.person(c, 0.4 + i * 0.62 + r.range(-0.1, 0.1), 4.05, 1.1 + r.range(-0.15, 0.15) + i * 0.05, -Math.PI / 2 - 0.2 + r.range(-0.3, 0.3), { type: 'school', scale: r.range(0.72, 0.9), pose: i < 3 ? POSE.EAT : POSE.STAND, acc: ACC.BACKPACK });
  S.emit(c, 'steam', -0.3, 5.1, 0.05, { size: 0.45, count: 10, rise: 1.3 });
  S.light(c, 0, 5.8, 0.2, 6, WARM, 1.6);
  // the street around the cart: shops behind, other hawkers, and children on their way home
  S.reserve(905, 940, 1.35, 5.2);
  const tints = [[0.74, 0.5, 0.36], [0.5, 0.66, 0.6], [0.82, 0.74, 0.5], [0.66, 0.46, 0.46], [0.52, 0.58, 0.72]];
  [1.75, 2.45, 3.15, 3.85, 4.55].forEach((deg, i) => {
    const s = S.at(912 - (i % 2) * 0.8, deg, 'out');
    shopHouse(S, s, 4, { w: 11, d: 6, h: 3.6, floors: 1 + (i % 3 === 1 ? 1 : 0), color: tints[i], inner: [0.8, 0.72, 0.56], frame: [0.14, 0.24, 0.2], awning: [tints[(i + 2) % 5], [0.88, 0.84, 0.72]], light: 1.4 });
    for (let n = 0; n < 4; n++) S.person(s, r.range(-4.5, 4.5), 4.05, r.range(1.2, 3.4), r.range(0, TAU), { type: r.pick(['school', 'school', 'elder', 'shopper']), scale: r.range(0.8, 1), pose: r.pick([POSE.STAND, POSE.WALK, POSE.EAT]), acc: r.pick([ACC.BAG, ACC.BACKPACK, 0]) });
  });
  for (const [rr, deg, name] of [[920, 2.0, 'stall_veg'], [919, 3.9, 'foodcart'], [925.5, 4.35, 'stall_fish'], [917, 3.1, 'driedgoods'], [933.5, 4.3, 'foodcart']]) {
    const s = S.at(rr, deg, 'out');
    S.inst(s, name, 0, 4.05, 0);
    S.inst(s, 'parasol', 0.3, 4.05, -0.5, r.range(0, TAU), 1.15, r.pick([[0.6, 0.08, 0.05], [0.05, 0.25, 0.5], [0.08, 0.35, 0.2]]));
    S.person(s, 0.2, 4.05, -0.9, 0, { type: 'vendor', pose: POSE.WORK, acc: ACC.APRON });
    S.person(s, -0.4, 4.05, 1.1, Math.PI, { type: 'shopper', pose: POSE.STAND, acc: ACC.BAG });
  }
  for (const [rr, deg] of [[921.5, 2.55], [918, 3.65]]) {
    const s = S.at(rr, deg, 'out');
    S.inst(s, 'table', 0, 4.05, 0, r.range(0, TAU));
    for (let n = 0; n < 3; n++) { const a = (n * TAU) / 3 + 0.4; S.person(s, Math.cos(a) * 0.82, 4.03, Math.sin(a) * 0.82, Math.atan2(-Math.cos(a), -Math.sin(a)), { type: 'school', scale: r.range(0.76, 0.9), pose: POSE.EAT, acc: ACC.BACKPACK }); }
  }
  for (let i = 0; i < 16; i++) {
    const g = S.at(r.range(922, 927), r.range(1.4, 4.9), r.chance(0.5) ? 'cw' : 'ccw');
    S.person(g, 0, 4.05, 0, 0, { type: 'school', scale: r.range(0.72, 0.92), pose: r.pick([POSE.WALK, POSE.WALK, POSE.JOG]), acc: ACC.BACKPACK, path: [1, r.range(3, 9), r.int(4, 9), r()] });
  }
}

// ---------------------------------------------------------------- 5 p.m. the Peak Tram
function peakTramLine(world) {
  const k = 12;
  const y = (r) => peakHeight(k, r, 0);
  const r0 = 232, r1 = 556;
  for (let a = r0; a < r1; a += 54) {
    const b = Math.min(r1, a + 54);
    const g = world.solid(k, (a + b) / 2);
    const d = world.detail(k, (a + b) / 2);
    for (let rr = a; rr < b; rr += 2) {
      const h0 = y(rr) + 0.35, h1 = y(rr + 2) + 0.35;
      g.paint([0.42, 0.4, 0.36], M.CONCRETE, 0.85);
      g.quad([-2.4, h0, -rr], [2.4, h0, -rr], [2.4, h1, -rr - 2], [-2.4, h1, -rr - 2]);
      for (const s of [-1, 1]) g.quad([s * 2.4, h0 - 3, -rr], [s * 2.4, h1 - 3, -rr - 2], [s * 2.4, h1, -rr - 2], [s * 2.4, h0, -rr]);
      for (const s of [-1, 1]) g.quad([s * 2.4, h1 - 3, -rr - 2], [s * 2.4, h0 - 3, -rr], [s * 2.4, h0, -rr], [s * 2.4, h1, -rr - 2]);
      d.paint([0.2, 0.13, 0.07], M.WOOD, 0.8);
      d.box(0, (h0 + h1) / 2 + 0.07, -rr - 1, 2.3, 0.12, 0.28);
      g.paint([0.5, 0.5, 0.52], M.CHROME, 0.3);
      for (const x of [-0.75, 0.75]) g.tube([[x, h0 + 0.2, -rr], [x, h1 + 0.2, -rr - 2]], 0.07, 5, false);
      g.paint([0.12, 0.12, 0.12], M.METAL, 0.4);
      g.tube([[0, h0 + 0.14, -rr], [0, h1 + 0.14, -rr - 2]], 0.04, 4, false);
    }
    for (let rr = a; rr < b; rr += 12) for (const s of [-1, 1]) { world.inst(k, 'rail', s * 2.3, y(rr) + 0.35, -rr, Math.PI / 2); }
  }
  world.reserveRect(k, 228, 560, -1.2 * D2R, 1.2 * D2R);
  // the car, climbing as the camera arrives (nose to the summit, tilted with the grade)
  world.mover(k, { proto: 'peaktram', update: (t, st) => {
    const rr = 438 - Math.sin((TAU * (t - 52.3)) / 100) * 135;
    const slope = Math.atan((y(rr - 8) - y(rr + 8)) / 16);
    st.x = 0; st.y = y(rr) + 0.55; st.z = -rr; st.heading = 0; st.pitch = -slope;
  }, lights: [[0, 2.2, 0, 9, 1.6, 1.1, 0.6, LG.ALWAYS, 0, -1, 0, -2, 0]] });
  // the station at the foot
  const g = world.solid(k, 560);
  g.paint([0.5, 0.1, 0.06], M.METAL, 0.4);
  g.box(0, 54.5, -566, 16, 0.5, 12);
  g.paint([0.82, 0.78, 0.68], M.PAINT, 0.5);
  for (const x of [-7, 7]) for (const z of [-561, -571]) g.cyl(x, 46, z, 0.35, 8.5, 12);
}

// ---------------------------------------------------------------- 6 p.m. sunset from the Peak
function sunsetLookout(world) {
  const S = new Scene(world, 13, 1400);
  const r = S.r;
  const y = 279;
  // the curved railing along the western and northern edge of the terrace
  const edge = [];
  for (let i = 0; i <= 26; i++) {
    const t = i / 26;
    const x = lerp(-13.2, -9.5, Math.sin(t * Math.PI)) - Math.sin(t * Math.PI) * 2.5;
    edge.push([x - 0.5, -(251 + t * 34)]);
  }
  const g = world.solid(13, 268);
  g.paint([0.45, 0.4, 0.34], M.STONE, 0.6, 60);
  g.poly([...edge, [9, -285], [14, -268], [9, -251]], y + 0.06, true);
  g.paint([0.22, 0.2, 0.18], M.STONE, 0.7);
  for (let i = 0; i < edge.length - 1; i++) {
    const [ax, az] = edge[i], [bx, bz] = edge[i + 1];
    g.quad([bx, y - 5, bz], [ax, y - 5, az], [ax, y + 0.06, az], [bx, y + 0.06, bz]);
    g.quad([ax, y - 5, az], [bx, y - 5, bz], [bx, y + 0.06, bz], [ax, y + 0.06, az]);
  }
  g.paint([0.08, 0.09, 0.1], M.METAL, 0.3);
  g.tube(edge.map(([x, z]) => [x, y + 1.12, z]), 0.06, 6);
  g.tube(edge.map(([x, z]) => [x, y + 0.6, z]), 0.025, 4, false);
  for (let i = 0; i < edge.length; i++) g.cyl(edge[i][0], y, edge[i][1], 0.045, 1.12, 6);
  // the crowd, shoulder to shoulder, phones up to the sunset
  const west = -Math.PI / 2;
  for (let row = 0; row < 4; row++) {
    for (let i = 0; i < 46 - row * 5; i++) {
      const t = (i + r.range(-0.3, 0.3)) / (46 - row * 5);
      const x = lerp(-13.2, -9.5, Math.sin(t * Math.PI)) - Math.sin(t * Math.PI) * 2.5 + 0.35 + row * 1.25 + r.range(-0.3, 0.3);
      const z = -(251.5 + t * 33);
      const child = r.chance(0.1);
      const o = outfit(r, r.pick(['casual', 'casual', 'office']));
      const photo = r.chance(row === 0 ? 0.28 : 0.42);
      world.person(13, { x, y: y + 0.06, z, heading: west + r.range(-0.25, 0.25), pose: photo ? POSE.PHOTO : row === 0 ? POSE.LEAN : POSE.STAND, ...o, acc: photo ? ACC.PHONE : o.acc, scale: child ? 0.68 : o.scale });
    }
  }
  for (let i = 0; i < 30; i++) {
    const x = r.range(-4, 8), z = -r.range(253, 283);
    world.person(13, { x, y: y + 0.06, z, heading: west + r.range(-1.2, 1.2), pose: POSE.WALK, ...outfit(r), path: [1, r.range(2, 5), r.int(3, 8), r()] });
  }
  for (let i = 0; i < 8; i++) { const z = -(253 + i * 4); world.inst(13, 'globelamp', 6.5, y, z, 0); world.light(13, 6.5, y + 3.8, z, 10, [1, 0.72, 0.4], 3, LG.ALWAYS, null, -2, true); }
  // the Peak Tower: two legs carrying its great crescent
  const f = S.at(228, 2.58, 'ccw');
  S.geo(f, (b) => {
    b.paint([0.74, 0.72, 0.68], M.STONE, 0.5);
    b.box(0, 288.5, 0, 22, 5, 15);
    b.paint([0.22, 0.34, 0.4], M.GLASS, 0.08);
    b.box(0, 293, 0, 15, 4, 11);
    for (const x of [-8.5, 8.5]) { b.paint([0.7, 0.7, 0.72], M.CHROME, 0.3); b.tube([[x, 291, 0], [x * 1.05, 304, 0]], [2.4, 1.8], 16); }
    const N = 24;
    const bowl = (u) => [u * 25, 305 + Math.pow(Math.abs(u), 2.2) * 10];
    for (let i = 0; i < N; i++) {
      const a = -1 + (2 * i) / N, c = -1 + (2 * (i + 1)) / N;
      const [x0, y0] = bowl(a), [x1, y1] = bowl(c);
      const t0 = 311 + Math.abs(a) ** 2 * 6, t1 = 311 + Math.abs(c) ** 2 * 6;
      const d0 = 9 - Math.abs(a) * 4, d1 = 9 - Math.abs(c) * 4;
      b.paint([0.72, 0.74, 0.78], M.CHROME, 0.22);
      b.quad([x0, y0, -d0], [x0, y0, d0], [x1, y1, d1], [x1, y1, -d1]);
      b.quad([x0, y0, d0], [x1, y1, d1], [x1, t1, d1], [x0, t0, d0]);
      b.quad([x1, y1, -d1], [x0, y0, -d0], [x0, t0, -d0], [x1, t1, -d1]);
      b.paint([0.4, 0.4, 0.42], M.ROOFDECK, 0.6);
      b.quad([x0, t0, d0], [x1, t1, d1], [x1, t1, -d1], [x0, t0, -d0]);
      b.emit([1, 0.78, 0.45], 2.6, LG.ALWAYS);
      b.box((x0 + x1) / 2, (y0 + y1) / 2 + 3.2, d0 + 0.05, (x1 - x0) * 0.8, 1.7, 0.05);
      b.box((x0 + x1) / 2, (y0 + y1) / 2 + 3.2, -d0 - 0.05, (x1 - x0) * 0.8, 1.7, 0.05);
    }
  });
  S.world.solidBox(13, f.x, f.z, 26, 10, f.ry, 320);
  for (let i = 0; i < 5; i++) world.creature(13, 'kite', { x: r.range(-60, 5), y: r.range(292, 322), z: -r.range(290, 380), heading: r.range(0, TAU), rx: r.range(15, 35), rz: r.range(15, 35), cycles: r.sign() * r.int(2, 4), phase: r(), flap: 190, kind: 0, scale: 1.4 });
}

// ---------------------------------------------------------------- 8 p.m. the light show
function lightShow(world) {
  const S = new Scene(world, 15, 1600);
  const r = S.r;
  // beams from the tower tops
  const roofs = [[925, -1.6, 312], [900, 1.9, 178], [975, 4.9, 190], [940, -5.2, 150], [850, 0.2, 215], [995, 1.4, 160], [870, -3.0, 190]];
  roofs.forEach(([rr, deg, h], i) => {
    const p = deg * D2R;
    world.emitter(15, { type: 'beam', x: X(rr, p), y: h, z: Z(rr, p), color: [[0.35, 0.6, 1.0], [0.9, 0.35, 1.0], [0.2, 1.0, 0.65], [1.0, 0.85, 0.5]][i % 4], phase: i * 0.37, laser: i % 2 === 1 });
  });
  // the audience along both promenades
  for (const [r0, r1, face] of [[1040, 1054, 'out'], [1446, 1462, 'in']]) {
    for (let i = 0; i < 190; i++) {
      const f = S.at(r.range(r0, r1), r.range(-5.6, 5.6), face);
      if (Math.abs(f.phi) > phiMax(f.r, 3)) continue;
      S.person(f, 0, 3.2, 0, r.range(-0.2, 0.2), { type: r.pick(['casual', 'casual', 'office']), pose: r.chance(0.3) ? POSE.PHOTO : POSE.STAND, acc: r.chance(0.35) ? ACC.PHONE : 0 });
    }
  }
}

// ---------------------------------------------------------------- 9 p.m. the night market
function nightMarket(world) {
  const S = new Scene(world, 16, 1700);
  const r = S.r;
  const y = 4;
  const cols = [[[0.62, 0.06, 0.05], [0.9, 0.86, 0.76]], [[0.06, 0.2, 0.5], [0.9, 0.86, 0.76]], [[0.05, 0.34, 0.22], [0.9, 0.86, 0.76]], [[0.62, 0.06, 0.05], [0.95, 0.7, 0.1]]];
  for (let rr = 1596; rr < 1712; rr += 3.5) {
    if (rr > 1603 && rr < 1618) continue; // the crossroads
    for (const side of [-1, 1]) {
      const f = S.at(rr, (side * 3.6) / (rr * D2R), side < 0 ? 'cw' : 'ccw');
      const kind = r.pick(['goods', 'goods', 'claypot', 'fortune', 'goods', 'food', 'curio']);
      stripedStall(S, f, y, 3.0, 2.1, r.pick(cols));
      if (kind === 'claypot') {
        S.inst(f, 'claypots', 0, y, 0.25);
        S.person(f, 0, y, -0.65, 0, { type: 'cook', pose: POSE.WORK, acc: ACC.APRON });
        S.emit(f, 'steam', r.range(-0.6, 0.6), y + 1.2, 0.2, { size: 0.65, count: 14, rise: 1.9 });
        S.inst(f, 'table', r.range(-0.8, 0.8), y, 1.45, 0, 0.8);
      } else if (kind === 'fortune') {
        S.inst(f, 'fortune', 0, y, 0.2);
        S.person(f, 0, y, -0.55, 0, { type: 'elder', pose: POSE.SIT, shirt: [0.2, 0.06, 0.3] });
        S.person(f, 0.1, y, 0.95, Math.PI, { pose: POSE.SIT });
        S.creature(f, 'sparrow', 0.5, y + 0.95, 0.1, { rx: 0.05, rz: 0.05, cycles: 5, phase: r(), kind: 3 });
      } else {
        S.geo(f, (g) => {
          g.paint([0.5, 0.06, 0.04], M.FABRIC, 0.85);
          g.box(0, y + 0.82, 0, 2.7, 0.08, 1.3);
          g.paint([0.3, 0.2, 0.1], M.WOOD, 0.6);
          g.box(0, y + 0.4, -0.1, 2.5, 0.8, 0.9);
          for (let i = 0; i < 70; i++) {
            const x = r.range(-1.25, 1.25), z = r.range(-0.58, 0.58);
            g.paint(r.pick([[0.75, 0.55, 0.12], [0.1, 0.45, 0.35], [0.85, 0.82, 0.72], [0.6, 0.08, 0.06], [0.08, 0.2, 0.5], [0.2, 0.2, 0.22]]), kind === 'curio' ? M.CERAMIC : M.PLASTIC, 0.25);
            if (r.chance(0.5)) g.ellipsoid(x, y + 0.93, z, 0.07, r.range(0.05, 0.13), 0.07, 7, 5);
            else g.box(x, y + 0.9, z, r.range(0.08, 0.2), r.range(0.03, 0.12), r.range(0.08, 0.16));
          }
          // rows of hanging wares
          for (let i = 0; i < 16; i++) { g.paint(r.pick([[0.7, 0.1, 0.1], [0.85, 0.85, 0.8], [0.1, 0.12, 0.2], [0.1, 0.4, 0.55]]), M.FABRIC, 0.8); g.box(-1.35 + i * 0.18, y + 1.95, -0.95, 0.14, r.range(0.35, 0.65), 0.05); }
        }, 'detail');
        S.person(f, r.range(-0.7, 0.7), y, -0.85, 0, { type: 'vendor' });
      }
      S.light(f, 0, y + 2.1, 0.4, 5.5, [1, 0.76, 0.46], 3);
      if (r.chance(0.75)) S.person(f, r.range(-1, 1), y, 1.35, Math.PI + r.range(-0.6, 0.6), { pose: POSE.STAND });
    }
    const a = S.at(rr, -3.6 / (rr * D2R)).w(0, 0), b = S.at(rr, 3.6 / (rr * D2R)).w(0, 0);
    if (r.chance(0.8)) bulbString(S, a, b, y + 5.0, y + 5.0, 12);
  }
  // the Cantonese opera corner: erhu, a singer, a rapt little audience
  const m = S.at(1611, 0.35, 'in');
  S.reserve(1604, 1620, -0.1, 0.9);
  S.geo(m, (g) => {
    g.paint([0.52, 0.05, 0.04], M.FABRIC, 0.85);
    g.box(0, y + 0.12, -1.4, 5.4, 0.24, 2.8);
    g.box(0, y + 1.9, -2.8, 5.4, 3.4, 0.12);
    g.paint([0.9, 0.66, 0.15], M.GOLD, 0.35);
    g.box(0, y + 3.6, -2.72, 5.5, 0.25, 0.1);
    for (let i = -9; i <= 9; i++) g.ellipsoid(i * 0.28, y + 3.35, -2.7, 0.06, 0.13, 0.04, 6, 4);
  });
  S.inst(m, 'erhustool', -1.4, y + 0.24, -1.4);
  S.person(m, -1.4, y + 0.24, -1.4, 0, { type: 'elder', pose: POSE.ERHU, acc: ACC.ERHU, shirt: [0.14, 0.18, 0.3] });
  S.inst(m, 'erhustool', 1.3, y + 0.24, -1.7);
  S.person(m, 1.3, y + 0.24, -1.7, -0.2, { type: 'elder', pose: POSE.ERHU, acc: ACC.ERHU });
  S.person(m, 0.1, y + 0.24, -0.9, 0, { type: 'casual', pose: POSE.STAND, shirt: [0.75, 0.08, 0.3] });
  for (let i = 0; i < 18; i++) S.person(m, r.range(-3, 3), y, r.range(0.8, 3.2), Math.PI + r.range(-0.2, 0.2), { type: r.pick(['elder', 'casual']), pose: POSE.STAND });
  S.light(m, 0, y + 3.2, 0.4, 8, [1, 0.7, 0.4], 5, LG.ALWAYS, true);
  // the throng
  for (let i = 0; i < 260; i++) {
    const rr = r.range(1580, 1735);
    const f = S.at(rr, r.range(-2.1, 2.1) / (rr * D2R), r.chance(0.5) ? 'in' : 'out');
    const len = r.range(2.5, 9);
    S.person(f, 0, y, 0, 0, { type: r.pick(['casual', 'casual', 'office', 'elder']), pose: POSE.WALK, path: [1, len, Math.max(2, Math.round(60 / (2 * len))), r()] });
  }
}

// ---------------------------------------------------------------- 10 p.m. the neon canyon
function neonStreet(world) {
  const S = new Scene(world, 17, 1800);
  const r = S.r;
  const y = 4;
  const half = 12.5 / 2 + 3.3; // to the building line
  const cols = [[1, 0.14, 0.2], [1, 0.18, 0.62], [0.08, 0.82, 1], [0.18, 1, 0.48], [1, 0.6, 0.08], [0.6, 0.3, 1]];
  const lens = lensPath(17, 68, 76);
  for (let rr = 1640; rr < 1815; rr += r.range(3.6, 6.2)) {
    for (const side of [-1, 1]) {
      if (r.chance(0.22)) continue;
      const f = S.at(rr + r.range(-1.5, 1.5), (side * half) / (rr * D2R), side < 0 ? 'cw' : 'ccw');
      // a great sign cantilevered over the roadway
      const reach = r.range(1.6, 5.2), drawn = y + r.range(7.6, 16), s = r.range(1.5, 2.7);
      const c = r.pick(cols), c2 = r.pick(cols);
      const w = s * 1.4, hgt = s * r.range(1.25, 2.1);
      // a sign the camera would fly into is hung higher, or left out
      const o = f.w(0, 0), ax = f.w(1, 0), az = f.w(0, 1);
      const local = lens.map(([x, ly, z]) => [(x - o[0]) * (ax[0] - o[0]) + (z - o[1]) * (ax[1] - o[1]), ly, (x - o[0]) * (az[0] - o[0]) + (z - o[1]) * (az[1] - o[1])]);
      const inLens = (h) => local.some(([lx, ly, lz]) =>
        Math.hypot(Math.max(Math.abs(lx) - 0.15, 0), Math.max(Math.abs(ly - h) - hgt / 2, 0), Math.max(Math.abs(lz - reach) - w / 2, 0)) < 3.6
        || Math.hypot(lx, ly - h - hgt / 2 - 0.25, Math.max(-lz, lz - reach - w / 2, 0)) < 2.2);
      let sy = drawn;
      while (inLens(sy) && sy < drawn + 9) sy += 0.75;
      if (inLens(sy)) { r.int(0, 2); r.pick(PICTO_NAMES); continue; }
      S.geo(f, (g) => {
        g.paint([0.07, 0.075, 0.085], M.METAL, 0.45);
        g.tube([[0, sy + hgt / 2 + 0.25, -0.1], [0, sy + hgt / 2 + 0.25, reach + w / 2]], 0.07, 6);
        g.tube([[0, sy + hgt / 2 + 1.7, -0.1], [0, sy + hgt / 2 + 0.25, reach + w * 0.3]], 0.025, 4);
        g.box(0, sy, reach, 0.14, hgt, w);
        g.emit(c, 6.5, LG.NEON, M.NEON);
        for (const sx of [-0.11, 0.11]) {
          g.tube([[sx, sy - hgt / 2 + 0.1, reach - w / 2 + 0.1], [sx, sy + hgt / 2 - 0.1, reach - w / 2 + 0.1], [sx, sy + hgt / 2 - 0.1, reach + w / 2 - 0.1], [sx, sy - hgt / 2 + 0.1, reach + w / 2 - 0.1], [sx, sy - hgt / 2 + 0.1, reach - w / 2 + 0.1]], 0.045, 5, false);
        }
        g.emit(c2, 5, LG.NEON, M.NEON);
        // ornaments only (a string of diamonds, a spiral, a ring of beads): no bars or lone loops,
        // which could read as writing or numbers
        const kind = r.int(0, 2);
        const yo = sy - hgt * 0.36;
        for (const sx of [-0.12, 0.12]) {
          if (kind === 0) {
            for (const i of [-1, 0, 1]) {
              const z = reach + i * w * 0.25, hw = w * 0.085, hh = w * (i ? 0.085 : 0.125);
              g.tube([[sx, yo + hh, z], [sx, yo, z + hw], [sx, yo - hh, z], [sx, yo, z - hw], [sx, yo + hh, z]], 0.04, 5, false);
            }
          } else if (kind === 1) {
            g.tube(Array.from({ length: 49 }, (_, i) => { const a = (i / 48) * TAU * 2.4, q = w * (0.025 + 0.135 * (i / 48)); return [sx, yo + Math.sin(a) * q, reach + Math.cos(a) * q]; }), 0.04, 5, false);
          } else {
            for (let k = 0; k < 7; k++) {
              const a = (k / 7) * TAU, cy = yo + Math.sin(a) * w * 0.125, cz = reach + Math.cos(a) * w * 0.125;
              g.tube(Array.from({ length: 9 }, (_, i) => [sx, cy + Math.sin((i / 8) * TAU) * w * 0.03, cz + Math.cos((i / 8) * TAU) * w * 0.03]), 0.032, 4, false);
            }
          }
        }
      }, 'solid');
      const name = 'neon_' + r.pick(PICTO_NAMES);
      // the picture itself, on both faces of the box
      S.inst(f, name, 0.12, sy + hgt * 0.14, reach, Math.PI / 2, w * 0.72);
      S.inst(f, name, -0.12, sy + hgt * 0.14, reach, -Math.PI / 2, w * 0.72);
      S.light(f, 0.9, sy, reach, 13, c, 2.6, LG.NEON, false);
      S.light(f, -0.9, sy - 1, reach, 11, c2, 1.8, LG.NEON, false);
    }
  }
  // red taxis idling and gliding past on the wet road
  for (let i = 0; i < 12; i++) {
    const lane = i % 2 ? 1 : -1;
    const off = lane * 4.2;
    const base = i / 12;
    world.mover(17, { proto: 'taxi', update: (t, st) => {
      const u = (((base + (lane * t) / 100) % 1) + 1) % 1;
      const rr = 1545 + u * 270;
      st.x = off; st.y = 4.03; st.z = -rr; st.heading = lane > 0 ? Math.PI : 0;
      st.hidden = u < 0.01 || u > 0.99;
    }, lights: [[0.6, 0.7, 2.6, 12, 2.2, 2.1, 1.7, LG.VEHICLE, 0, -0.25, 1, 0.75, 0], [0, 0.8, -2.5, 4.5, 1.6, 0.08, 0.04, LG.VEHICLE, 0, -0.3, -1, 0.2, 1]] });
  }
  for (let i = 0; i < 190; i++) {
    const rr = r.range(1555, 1815);
    const side = r.sign();
    const f = S.at(rr, (side * r.range(6.6, 9.4)) / (rr * D2R), r.chance(0.5) ? 'in' : 'out');
    const len = r.range(4, 12);
    S.person(f, 0, y + KERB, 0, 0, { type: r.pick(['casual', 'casual', 'office']), pose: POSE.WALK, path: [1, len, Math.max(2, Math.round(80 / (2 * len))), r()] });
  }
}

// ---------------------------------------------------------------- 11 p.m. milk tea, a couple, the last ferry
function lateEvening(world) {
  const S = new Scene(world, 18, 1900);
  const r = S.r;
  S.reserve(1446, 1479, -2.4, 1.8);
  const y = 3.2;
  // the open-air milk tea stand
  const f = S.at(1464.5, -0.45, 'out');
  S.geo(f, (g) => {
    g.paint([0.07, 0.26, 0.2], M.PAINT, 0.4);
    for (const x of [-3.2, 3.2]) for (const z of [-2.4, 0.4]) g.cyl(x, y, z, 0.07, 2.9, 8);
    g.box(0, y + 2.98, -1, 7.2, 0.16, 3.6);
    g.box(0, y + 1.5, -2.45, 6.4, 3, 0.1);
    g.paint([0.82, 0.76, 0.6], M.FABRIC, 0.8);
    for (let i = 0; i < 12; i++) g.quad([-3.6 + i * 0.6, y + 2.62, 0.82], [-3.0 + i * 0.6, y + 2.62, 0.82], [-3.0 + i * 0.6, y + 2.95, 0.8], [-3.6 + i * 0.6, y + 2.95, 0.8]);
    g.emit(WARM, 5, LG.ALWAYS);
    for (const x of [-1.8, 0.2, 2.2]) g.ellipsoid(x, y + 2.7, -0.8, 0.12, 0.1, 0.12, 10, 7);
  });
  S.inst(f, 'milktea', -0.9, y, -0.4);
  S.inst(f, 'milktea', 1.9, y, -0.4);
  S.inst(f, 'drawers', 0, y, -2.2);
  S.person(f, -1.5, y, -1.2, 0.2, { type: 'cook', pose: POSE.WORK, acc: ACC.APRON, shirt: [0.9, 0.9, 0.86] });
  S.person(f, 1.4, y, -1.25, -0.1, { type: 'cook', pose: POSE.STAND, acc: ACC.APRON });
  S.emit(f, 'steam', -1.6, y + 1.6, -0.4, { size: 0.35, count: 8, rise: 1.0 });
  S.light(f, 0, y + 2.4, -0.2, 9, WARM, 4.5, LG.ALWAYS, true);
  for (const [x, z] of [[-3.4, 2.4], [-0.6, 3.2], [2.8, 2.6]]) {
    S.inst(f, 'table', x, y, z, r.range(0, TAU));
    for (let s = 0; s < 2; s++) { const a = s * Math.PI + r.range(-0.5, 0.5); S.person(f, x + Math.cos(a) * 0.82, y - 0.02, z + Math.sin(a) * 0.82, Math.atan2(-Math.cos(a), -Math.sin(a)), { pose: POSE.EAT, acc: 0 }); }
  }
  // the couple on their bench, facing the water
  const c = S.at(1452.5, 0.55, 'in');
  S.inst(c, 'bench', 0, y, 0, 0, 1.1);
  S.person(c, -0.28, y, 0.06, 0.12, { pose: POSE.SIT, shirt: [0.82, 0.72, 0.58], pants: [0.08, 0.1, 0.16], acc: 0, scale: 1.02 });
  S.person(c, 0.3, y, 0.06, -0.22, { pose: POSE.SIT, shirt: [0.62, 0.1, 0.12], pants: [0.06, 0.06, 0.08], acc: ACC.SKIRT, scale: 0.94 });
  S.inst(c, 'globelamp', 2.6, y, 0.2);
  S.light(c, 2.6, y + 3.7, 0.2, 11, [1, 0.74, 0.42], 5, LG.ALWAYS, true);
  for (let i = 0; i < 12; i++) {
    const g = S.at(r.range(1447, 1458), r.range(-1.8, 3.8), r.chance(0.5) ? 'cw' : 'ccw');
    if (Math.abs(g.phi - c.phi) < 0.15 * D2R || Math.abs(g.phi - f.phi) < 0.25 * D2R) continue;
    S.person(g, 0, y, 0, 0, { pose: POSE.WALK, path: [1, r.range(4, 10), r.int(3, 6), r()] });
  }
  // lamps all along the water, strings of bulbs over the stands, a late erhu and two patient anglers
  for (let deg = -2.3; deg <= 3.8; deg += 0.34) {
    const s = S.at(1448.6, deg, 'in');
    if (Math.abs(deg - 0.55) < 0.2) continue;
    S.inst(s, 'globelamp', 0, y, 0);
    S.light(s, 0, y + 3.8, 0.1, 10, [1, 0.74, 0.42], 3.6, LG.ALWAYS, true);
  }
  for (const [ra, da, rb, db] of [[1461, -1.25, 1468, -0.42], [1468, -0.42, 1458, 0.95], [1458, 0.95, 1469, 1.35], [1469, 1.35, 1461, 1.9]]) {
    const a = S.at(ra, da, 'out'), b = S.at(rb, db, 'out');
    bulbString(S, [a.x, a.z], [b.x, b.z], y + 4.5, y + 4.5, 16);
    for (const p of [a, b]) S.geo(p, (g) => { g.paint([0.12, 0.13, 0.14], M.STEEL, 0.5); g.cyl(0, y, 0, 0.05, 4.55, 6); });
    S.light(S.at((ra + rb) / 2, (da + db) / 2, 'out'), 0, y + 3.9, 0, 11, [1, 0.74, 0.42], 2.6, LG.ALWAYS);
  }
  {
    const s = S.at(1461.5, 0.75, 'out');
    stripedStall(S, s, y, 2.8, 1.8, [[0.65, 0.09, 0.05], [0.9, 0.84, 0.68]]);
    S.inst(s, 'foodcart', 0, y, 0);
    S.person(s, 0.1, y, -0.8, 0, { type: 'cook', pose: POSE.WORK, acc: ACC.APRON });
    S.emit(s, 'steam', 0, y + 1.3, 0, { size: 0.4, count: 9, rise: 1.2 });
    S.light(s, 0, y + 2.2, 0, 6, WARM, 3, LG.ALWAYS, true);
    for (let i = 0; i < 3; i++) S.person(s, -0.9 + i * 0.9, y, 1.3, Math.PI + r.range(-0.2, 0.2), { pose: i ? POSE.STAND : POSE.EAT });
    const e = S.at(1456.5, -0.15, 'out');
    S.inst(e, 'erhustool', 0, y, 0);
    S.person(e, 0, y, 0, 0, { type: 'elder', pose: POSE.SIT });
    for (let i = 0; i < 4; i++) S.person(e, -1.5 + i * 0.95 + r.range(-0.2, 0.2), y, 2.0 + r.range(-0.3, 0.3), Math.PI + r.range(-0.3, 0.3), { pose: POSE.STAND });
    for (const deg of [-1.15, 1.45]) {
      const a = S.at(1447.2, deg, 'in');
      S.person(a, 0, y, 0, 0, { type: 'elder', pose: POSE.LEAN });
      S.geo(a, (g) => { g.paint([0.15, 0.1, 0.06], M.WOOD, 0.6); g.tube([[0.18, y + 1.0, 0.25], [0.18, y + 2.4, 2.9]], 0.014, 4, false); g.paint([0.4, 0.42, 0.45], M.METAL, 0.3); g.tube([[0.18, y + 2.4, 2.9], [0.18, 0, 3.4]], 0.003, 3, false); });
    }
  }
  // the last ferry of the night pulling out
  world.mover(18, { proto: 'ferrypacked', wake: [40, 10, 90], update: (t, st) => {
    const a = (TAU * (t - 76.4)) / 100;
    const rr = 1397 - Math.sin(a) * 140;
    const p = (2.9 + (1 - Math.cos(a)) * 0.9) * D2R;
    st.x = X(rr, p); st.z = Z(rr, p); st.y = Math.sin((TAU * 19 * t) / 100) * 0.07;
    const drr = -Math.cos(a) * 140, dx = Math.sin(a) * 0.9 * D2R * rr;
    st.heading = Math.atan2(Math.sin(p) * drr + Math.cos(p) * dx, -Math.cos(p) * drr + Math.sin(p) * dx);
    st.speed = Math.hypot(drr, dx) * TAU / 100;
  }, lights: [[0, 6.4, 8, 20, 2.4, 1.7, 0.8, LG.ALWAYS, 0, -1, 0, -2, 1], [0, 6.4, -8, 20, 2.4, 1.7, 0.8, LG.ALWAYS, 0, -1, 0, -2, 1]] });
}

// ---------------------------------------------------------------- midnight: the rice shop cat
function midnight(world) {
  const S = new Scene(world, 19, 2000);
  const r = S.r;
  S.reserve(1558, 1590, -1.2, 1.5);
  const f = S.at(1578.2, 0.36, 'in');
  const y = 4;
  // the shop is widened to the left so the camera has room as it comes in past that pier
  shopHouse(S, S.at(1578.2, 0.36 - 0.45 / (1578.2 * D2R), 'in'), y, { w: 9.5, d: 6.5, h: 4.0, floors: 3, color: [0.5, 0.56, 0.48], inner: [0.62, 0.52, 0.36], frame: [0.3, 0.1, 0.06], lamp: [1, 0.7, 0.38], lampStrength: 2.4, light: 2.2, reach: 7 });
  // the side wall the camera comes past: pipes, meters, a barred window still lit, crates and pots
  S.geo(f, (g) => {
    g.paint([0.2, 0.23, 0.22], M.METAL, 0.5);
    g.tube([[-5.28, y, -0.42], [-5.28, y + 4.1, -0.42]], 0.065, 8);
    for (const h of [0.5, 1.9, 3.3]) g.box(-5.24, y + h, -0.42, 0.08, 0.06, 0.2);
    g.tube([[-5.24, y + 3.45, -0.5], [-5.24, y + 3.45, -6.2]], 0.025, 5);
    for (const z of [-1.2, -1.68]) {
      g.paint([0.42, 0.44, 0.42], M.METAL, 0.45);
      g.rbox(-5.28, y + 1.5, z, 0.16, 0.52, 0.38, 0.025, 1);
      g.paint([0.08, 0.1, 0.12], M.GLASS, 0.1);
      g.box(-5.365, y + 1.58, z, 0.012, 0.16, 0.2);
      g.paint([0.1, 0.1, 0.1], M.METAL, 0.6);
      g.tube([[-5.26, y + 1.76, z], [-5.24, y + 3.45, z - 0.05]], 0.018, 4);
    }
    g.paint([0.16, 0.09, 0.05], M.WOOD, 0.5);
    g.box(-5.24, y + 2.25, -3.3, 0.1, 1.16, 1.56);
    g.emit([1, 0.66, 0.32], 1.5, LG.ALWAYS);
    g.box(-5.295, y + 2.25, -3.3, 0.02, 0.96, 1.36);
    g.paint([0.07, 0.08, 0.08], M.METAL, 0.5);
    for (let i = 0; i < 9; i++) g.tube([[-5.34, y + 1.72, -2.68 - i * 0.155], [-5.34, y + 2.78, -2.68 - i * 0.155]], 0.012, 4);
    for (const h of [1.72, 2.25, 2.78]) g.tube([[-5.34, y + h, -2.62], [-5.34, y + h, -3.98]], 0.016, 4);
    g.paint([0.4, 0.37, 0.33], M.CONCRETE, 0.8);
    g.box(-5.35, y + 1.63, -3.3, 0.28, 0.08, 1.72);
  });
  S.inst(f, 'ac', -5.2, y + 1.12, -3.3, -Math.PI / 2);
  S.inst(f, 'crates', -5.6, y, -5.2, -Math.PI / 2);
  S.inst(f, 'plants', -5.52, y, -1.9, -Math.PI / 2, 0.9);
  S.light(f, -5.9, y + 2.2, -3.3, 4.0, [1, 0.68, 0.36], 1.3);
  // sacks of rice, an old scale, and the cat asleep on top
  S.inst(f, 'ricesacks', -2.3, y + 0.16, -1.9, 0.1);
  S.inst(f, 'ricesacks', 2.6, y + 0.16, -2.6, -0.2);
  S.inst(f, 'drawers', 2.4, y + 0.16, -6.1);
  S.geo(f, (g) => {
    const sack = (x, yy, z, ry, c) => {
      g.push(x, yy, z, ry);
      g.paint(c, M.FABRIC, 0.95);
      g.rbox(0, 0.18, 0, 0.82, 0.36, 0.52, 0.16, 4);
      g.paint([0.45, 0.2, 0.1], M.FABRIC, 0.9);
      g.box(0, 0.18, 0.264, 0.22, 0.14, 0.004);
      g.pop();
    };
    const tan = [0.62, 0.5, 0.32];
    sack(-0.55, y + 0.16, -2.25, 0.08, tan);
    sack(0.33, y + 0.16, -2.2, -0.05, [0.7, 0.6, 0.42]);
    sack(-0.1, y + 0.52, -2.25, 0.12, [0.66, 0.55, 0.36]);
    // open sack of white rice with its wooden scoop
    g.paint(tan, M.FABRIC, 0.95);
    g.cyl(1.35, y + 0.16, -1.6, 0.34, 0.55, 16, 0.38);
    g.paint([0.92, 0.9, 0.82], M.CERAMIC, 0.8);
    g.ellipsoid(1.35, y + 0.7, -1.6, 0.34, 0.12, 0.34, 18, 8);
    g.paint([0.42, 0.24, 0.1], M.WOOD, 0.4);
    g.tube([[1.4, y + 0.82, -1.6], [1.72, y + 1.0, -1.45]], 0.035, 7);
    g.ellipsoid(1.38, y + 0.8, -1.6, 0.11, 0.06, 0.09, 10, 6);
  });
  S.creature(f, 'cat', -0.1, y + 0.87, -2.2, { heading: 0.45, kind: 4, scale: 1.6, cycles: 22 });
  S.light(f, -0.4, y + 2.3, -1.2, 4.5, [1, 0.72, 0.4], 2.2);
  // the rest of the shop: dried goods, glazed jars, shelves, sausages, a balance and an abacus
  S.inst(f, 'driedgoods', -3.0, y + 0.16, -4.3, Math.PI / 2);
  S.geo(f, (g) => {
    for (let i = 0; i < 4; i++) { // lidded jars, each with a plain red diamond of paper
      const z = -3.5 - i * 0.7;
      g.paint([0.17, 0.085, 0.045], M.CERAMIC, 0.2);
      g.lathe(3.62, y + 0.16, z, [[0.001, 0], [0.2, 0], [0.31, 0.22], [0.31, 0.5], [0.22, 0.68], [0.2, 0.74], [0.001, 0.74]], 18);
      g.paint([0.4, 0.24, 0.1], M.WOOD, 0.5);
      g.cyl(3.62, y + 0.9, z, 0.23, 0.05, 18);
      g.paint([0.7, 0.05, 0.03], M.PAINT, 0.6);
      g.quad([3.3, y + 0.57, z], [3.3, y + 0.43, z - 0.14], [3.3, y + 0.29, z], [3.3, y + 0.43, z + 0.14]);
    }
    for (const sy of [1.55, 2.2]) {
      g.paint([0.3, 0.16, 0.08], M.WOOD, 0.4);
      g.box(3.9, y + sy, -4.55, 0.42, 0.05, 3.1);
      for (let i = 0; i < 13; i++) {
        const z = -3.15 - i * 0.23, n = (i * 7 + (sy > 2 ? 3 : 0)) % 5;
        g.paint([[0.62, 0.1, 0.06], [0.74, 0.55, 0.12], [0.85, 0.82, 0.72], [0.12, 0.34, 0.22], [0.42, 0.22, 0.1]][n], M.CERAMIC, 0.25);
        if (n % 2) g.cyl(3.86, y + sy + 0.025, z, 0.085, 0.2 + 0.04 * n, 12);
        else g.rbox(3.86, y + sy + 0.12 + 0.01 * n, z, 0.24, 0.19 + 0.02 * n, 0.18, 0.03, 2);
      }
    }
    // cured sausages on a bamboo pole
    g.paint([0.55, 0.42, 0.18], M.BAMBOO, 0.5);
    g.tube([[3.5, y + 3.0, -1.2], [3.5, y + 3.0, -2.9]], 0.025, 7);
    for (let i = 0; i < 11; i++) {
      const z = -1.32 - i * 0.145, len = 0.4 + 0.09 * ((i * 3) % 4);
      g.paint(i % 3 ? [0.3, 0.05, 0.025] : [0.42, 0.1, 0.04], M.FOOD, 0.35);
      for (const dx of [-0.035, 0.035]) g.tube([[3.5, y + 2.98, z], [3.5 + dx, y + 2.9, z], [3.5 + dx, y + 2.9 - len, z + dx * 0.4]], 0.022, 6);
    }
    // the counter, with a brass balance and an abacus
    g.paint([0.24, 0.12, 0.055], M.WOOD, 0.35);
    g.rbox(1.65, y + 0.6, -4.45, 1.5, 0.88, 0.62, 0.03, 2);
    g.paint([0.78, 0.56, 0.18], M.GOLD, 0.25);
    g.cyl(1.25, y + 1.04, -4.4, 0.09, 0.04, 14);
    g.cyl(1.25, y + 1.08, -4.4, 0.016, 0.58, 8);
    g.tube([[0.9, y + 1.64, -4.4], [1.6, y + 1.68, -4.4]], 0.014, 6);
    for (const [x, top] of [[0.9, 1.64], [1.6, 1.68]]) {
      for (const [dx, dz] of [[-0.12, 0.06], [0.12, 0.06], [0, -0.13]]) g.tube([[x, y + top, -4.4], [x + dx, y + top - 0.34, -4.4 + dz]], 0.004, 3);
      g.lathe(x, y + top - 0.38, -4.4, [[0.001, 0], [0.1, 0.008], [0.145, 0.045], [0.135, 0.05], [0.001, 0.02]], 16);
    }
    g.paint([0.16, 0.07, 0.03], M.WOOD, 0.3);
    for (const dz of [-0.15, 0.15]) g.box(2.08, y + 1.075, -4.35 + dz, 0.52, 0.05, 0.03);
    for (const dx of [-0.25, 0.25]) g.box(2.08 + dx, y + 1.075, -4.35, 0.03, 0.05, 0.3);
    g.paint([0.07, 0.035, 0.02], M.LACQUER, 0.2);
    for (let i = 0; i < 9; i++) for (let j = 0; j < 6; j++) g.ellipsoid(1.87 + i * 0.052, y + 1.08, -4.46 + j * 0.036 + (j > 3 ? 0.05 : 0), 0.022, 0.015, 0.015, 7, 4);
    // baskets of beans and dried mushrooms along the back wall, a stool, a broom
    [[-2.35, 0.34, [0.45, 0.09, 0.05]], [-1.55, 0.3, [0.2, 0.32, 0.08]], [-0.85, 0.27, [0.16, 0.09, 0.05]], [-2.0, 0.22, [0.7, 0.52, 0.18]]].forEach(([x, rad, c], n) => {
      const z = n === 3 ? -5.05 : -5.7;
      g.paint([0.5, 0.33, 0.12], M.BAMBOO, 0.65);
      g.lathe(x, y + 0.16, z, [[0.001, 0], [rad * 0.7, 0], [rad, rad * 1.25], [rad * 0.9, rad * 1.28], [0.001, rad * 1.1]], 20);
      g.paint([0.34, 0.2, 0.07], M.BAMBOO, 0.6);
      for (const h of [0.45, 0.85]) g.tube(Array.from({ length: 21 }, (_, i) => [x + Math.cos((i / 20) * TAU) * rad * (0.7 + 0.31 * h), y + 0.16 + rad * 1.25 * h, z + Math.sin((i / 20) * TAU) * rad * (0.7 + 0.31 * h)]), 0.012, 4, false);
      g.paint(c, M.FOOD, 0.6);
      for (let i = 0; i < 90; i++) {
        const q = Math.sqrt((i + 0.5) / 90) * rad * 0.84, a = i * 2.39996;
        g.ellipsoid(x + Math.cos(a) * q, y + 0.16 + rad * 1.18 + 0.1 * (1 - (q / rad) ** 2), z + Math.sin(a) * q, 0.034, 0.024, 0.03, 5, 3);
      }
    });
    for (let i = 0; i < 26; i++) { // more stock on the back shelves
      const x = -3.7 + i * 0.19 + ((i * 5) % 3) * 0.03, sy = [1.5, 2.2, 2.9][(i * 7) % 3], n = (i * 11) % 5;
      g.paint([[0.5, 0.28, 0.12], [0.82, 0.78, 0.66], [0.6, 0.08, 0.05], [0.7, 0.5, 0.12], [0.14, 0.28, 0.2]][n], M.CERAMIC, 0.25);
      g.lathe(x, y + sy + 0.025, -6.05, [[0.001, 0], [0.06, 0], [0.085, 0.05], [0.085, 0.14 + 0.02 * n], [0.04, 0.19 + 0.02 * n], [0.045, 0.23 + 0.02 * n], [0.001, 0.23 + 0.02 * n]], 12);
    }
    g.paint([0.4, 0.22, 0.1], M.WOOD, 0.35);
    g.cyl(2.95, y + 0.6, -1.15, 0.19, 0.045, 18);
    for (const [dx, dz] of [[0.14, 0], [-0.07, 0.12], [-0.07, -0.12]]) g.tube([[2.95 + dx * 0.6, y + 0.6, -1.15 + dz * 0.6], [2.95 + dx, y + 0.16, -1.15 + dz]], 0.022, 6);
    g.tube([[-3.75, y + 0.5, -5.95], [-3.92, y + 1.75, -6.1]], 0.016, 6);
    g.paint([0.58, 0.44, 0.18], M.BAMBOO, 0.8);
    for (let i = 0; i < 18; i++) g.tube([[-3.75, y + 0.52, -5.95], [-3.72 + ((i % 6) - 2.5) * 0.035, y + 0.17, -5.9 + (Math.floor(i / 6) - 1) * 0.04]], 0.007, 3);
    // one bare bulb on a flex
    g.paint([0.03, 0.03, 0.03], M.RUBBER, 0.6);
    g.tube([[0.75, y + 3.75, -2.7], [0.75, y + 2.98, -2.7]], 0.008, 4);
    g.emit([1.0, 0.72, 0.38], 6, LG.ALWAYS);
    g.ellipsoid(0.75, y + 2.92, -2.7, 0.055, 0.075, 0.055, 12, 8);
  });
  S.light(f, 0.75, y + 2.8, -2.7, 4.5, [1, 0.7, 0.36], 1.4);
  // the earth god's niche sits against the left wall, turned into the room
  S.inst(f, 'shrine', -3.92, y + 0.16, -2.9, Math.PI / 2);
  S.emit(f, 'incense', -3.7, y + 0.8, -2.9, { size: 0.1, count: 8, rise: 1.0 });
  S.inst(f, 'plants', 3.6, y, 0.8);
  // lane in front: a bicycle-width of quiet, one late walker, a second cat
  for (let i = 0; i < 6; i++) {
    const g = S.at(r.range(1560, 1570), r.range(-0.9, 1.4), r.chance(0.5) ? 'cw' : 'ccw');
    if (Math.abs(g.phi) < 0.2 * D2R) continue;
    S.person(g, 0, y, 0, 0, { type: 'worker', pose: POSE.WALK, path: [1, r.range(4, 9), r.int(2, 5), r()] });
  }
  S.creature(S.at(1573, 0.75, 'ccw'), 'catblack', 0, y + 0.02, 0, { kind: 2 });
  // the neighbours are shuttered
  for (const deg of [-0.42, 1.12]) {
    const n = S.at(1578.4, deg, 'in');
    const q = S.quadLocal(n, 9, 7);
    shell(world, 19, q, y, y + 16.6, { style: 2, floorH: 3.1, bayW: 2.3, color: deg < 0 ? [0.66, 0.5, 0.42] : [0.5, 0.56, 0.62], seed: r(), usage: 1, groundH: 4.2, winW: 0.66, winH: 0.5 });
    roof(world, 19, q, y + 16.6, [0.4, 0.37, 0.33], 1.1, [0.5, 0.45, 0.4]);
    S.geo(n, (g) => {
      g.paint([0.22, 0.25, 0.27], M.METAL, 0.55);
      for (let j = 0; j < 22; j++) g.box(0, y + 0.3 + j * 0.15, 0.1, 6.8, 0.13, 0.05);
    });
    for (let j = 0; j < 3; j++) { S.inst(n, 'ac', -2, y + 4.7 + j * 3.1, 0); S.inst(n, 'laundry' + r.int(0, 2), 1.6, y + 6.6 + j * 3.1, 0.02); }
  }
  // the office tower behind, going dark floor by floor
  const t = S.at(1634, 1.9, 'in');
  S.reserve(1620, 1665, 1.0, 2.9);
  const q = S.quadLocal(t, 26, 24);
  shell(world, 19, q, 4, 148, { style: 0, floorH: 3.9, bayW: 2.0, color: [0.4, 0.44, 0.5], seed: 0.13, usage: 0, tint: 1, winW: 0.82, winH: 0.58 });
  roof(world, 19, q, 148, [0.3, 0.3, 0.3], 1.6, [0.5, 0.5, 0.55]);
}

// ---------------------------------------------------------------- 1 a.m. the noodle shop
function noodleShop(world) {
  const S = new Scene(world, 20, 2100);
  const r = S.r;
  S.reserve(1697.5, 1712, -0.7, 1.0);
  const f = S.at(1699.2, 0.15, 'in');
  const y = 4;
  shopHouse(S, f, y, { w: 10.5, d: 7, h: 4.0, floors: 3, color: [0.55, 0.47, 0.38], inner: [0.72, 0.82, 0.74], floor: [0.3, 0.34, 0.3], frame: [0.5, 0.06, 0.04], awning: null, lamp: [1.0, 0.78, 0.5], lampStrength: 5, light: 4.4, reach: 8.5, noShelves: true });
  S.inst(f, 'noodlecounter', -2.3, y + 0.16, -2.7);
  S.inst(f, 'noodlecounter', 2.4, y + 0.16, -4.6, 0, 0.95);
  S.inst(f, 'geese', 3.6, y + 0.16, -0.55);
  for (const x of [-4, -2.9]) S.person(f, x, y + 0.16, -3.9, 0, { type: 'cook', pose: POSE.WORK, acc: ACC.APRON | ACC.HAT, shirt: [0.9, 0.9, 0.86] });
  for (let i = 0; i < 6; i++) {
    const x = -3.9 + i * 0.64 + r.range(-0.05, 0.05);
    if (r.chance(0.2)) continue;
    S.person(f, x, y + 0.12, -1.98, Math.PI, { type: 'worker', pose: POSE.EAT, acc: ACC.CHOPSTICKS, shirt: r.pick([[0.9, 0.5, 0.04], [0.08, 0.12, 0.24], [0.35, 0.37, 0.4], [0.75, 0.8, 0.05]]) });
  }
  for (const [x, z] of [[1.0, -1.3], [3.4, -2.8]]) {
    S.inst(f, 'table', x, y + 0.16, z, r.range(0, TAU));
    for (let s = 0; s < 3; s++) { const a = s * 2.1 + 0.3; S.person(f, x + Math.cos(a) * 0.82, y + 0.14, z + Math.sin(a) * 0.82, Math.atan2(-Math.cos(a), -Math.sin(a)), { type: 'worker', pose: s === 2 && x > 2 ? POSE.DOZE : POSE.EAT, acc: ACC.CHOPSTICKS }); }
    S.emit(f, 'steam', x, y + 1.1, z, { size: 0.22, count: 6, rise: 0.7 });
  }
  for (const x of [-3.7, -2.8]) S.emit(f, 'steam', x, y + 1.85, -3.45, { size: 0.85, count: 20, rise: 2.0 });
  for (let i = 0; i < 4; i++) S.inst(f, 'lantern', -3.9 + i * 2.6, y + 3.55, 0.55, 0, 1.0);
  S.inst(f, 'crates', -5.6, y, 0.7);
  const g = S.at(1696.6, -0.4, 'cw');
  S.person(g, 0, y + KERB, 0, 0, { type: 'worker', pose: POSE.LEAN, acc: ACC.PHONE });
  S.creature(S.at(1698, -0.35, 'in'), 'cattabby', 0, y + 0.14, 0, { kind: 2 });
}

// ---------------------------------------------------------------- 2 a.m. taxi rank and sleeping trams
function smallHours(world) {
  const S = new Scene(world, 21, 2200);
  const r = S.r;
  for (let i = 0; i < 9; i++) {
    const deg = -1.2 + i * 0.37;
    const phi = deg * D2R, rr = 882.4;
    const x = X(rr, phi), z = Z(rr, phi), hd = Math.atan2(Math.cos(phi), Math.sin(phi));
    world.mover(21, { proto: 'taxi', update: (t, st) => { st.x = x; st.y = 4.03; st.z = z; st.heading = hd; },
      lights: [[0, 1.0, -2.5, 3.4, 1.4, 0.06, 0.03, LG.ALWAYS, 0, -0.3, -1, 0.2, 0], [0, 1.9, 0, 3.6, 1.3, 1.0, 0.6, LG.ALWAYS, 0, -1, 0, -2, 0]] });
    if (i % 2 === 0) S.person(S.at(879.2, deg + 0.1, 'out'), 0, 4 + KERB, 0, r.range(-1, 1), { type: 'worker', pose: i % 4 === 0 ? POSE.LEAN : POSE.STAND, shirt: [0.5, 0.55, 0.6] });
  }
  for (let i = 0; i < 6; i++) { const f = S.at(877.6, -1.2 + i * 0.7, 'out'); S.inst(f, 'rail', 0, 4 + KERB, 0); }
  S.light(S.at(880, 0.4), 0, 9, 0, 17, [1, 0.7, 0.4], 6, LG.ALWAYS, true);
  // two drivers over bowls of noodles beside a cart that stays open for them
  const n = S.at(879.5, 0.62, 'out');
  S.inst(n, 'foodcart', 2.3, 4 + KERB, -0.2);
  S.inst(n, 'table', 0, 4 + KERB, 0, 0.4);
  for (const s of [-1, 1]) S.person(n, s * 0.86, 4 + KERB - 0.02, 0, -s * Math.PI / 2, { type: 'worker', pose: POSE.EAT, acc: ACC.CHOPSTICKS, shirt: s < 0 ? [0.55, 0.66, 0.82] : [0.9, 0.9, 0.86] });
  for (const s of [-0.2, 0.2]) S.emit(n, 'steam', s, 4 + KERB + 0.86, 0, { size: 0.17, count: 7, rise: 0.75 });
  S.emit(n, 'steam', 2.3, 4 + KERB + 1.4, -0.2, { size: 0.5, count: 12, rise: 1.3 });
  S.light(n, 0.9, 4 + 2.3, 0.2, 5, [1, 0.76, 0.46], 3.4);
  // the depot yard: rows of trams asleep under a few sodium lamps
  const f = S.at(921, 2.0, 'ccw');
  S.reserve(895, 944, 1.35, 2.85);
  const y = 4;
  S.geo(f, (g) => {
    g.paint([0.16, 0.16, 0.17], M.CONCRETE, 0.55);
    g.box(0, y + 0.02, -7, 44, 0.04, 20);
    for (let lane = -3; lane <= 3; lane++) for (const s of [-0.55, 0.55]) { g.paint([0.4, 0.42, 0.44], M.CHROME, 0.25); g.box(lane * 5.2 + s, y + 0.06, -7, 0.09, 0.05, 19.5); }
    g.paint([0.12, 0.28, 0.2], M.METAL, 0.45);
    for (let x = -22; x <= 22; x += 8.8) for (const z of [-17.4, -8]) g.cyl(x, y, z, 0.2, 7.2, 10);
    g.box(0, y + 7.35, -13, 46, 0.3, 11);
    g.paint([0.3, 0.2, 0.14], M.TILE, 0.7);
    g.box(0, y + 3.6, -18.4, 46, 7.2, 0.5);
    g.emit([1, 0.62, 0.25], 6, LG.ALWAYS);
    for (let x = -18; x <= 18; x += 9) g.box(x, y + 7.15, -11, 2.4, 0.08, 0.35);
  });
  for (let lane = -3; lane <= 3; lane++) {
    const p = f.w(lane * 5.2, -9.2 + r.range(-0.6, 0.6));
    const ry = f.ry;
    world.mover(21, { proto: 'tram' + ((lane + 3) % 4), update: (t, st) => { st.x = p[0]; st.y = y + 0.05; st.z = p[1]; st.heading = ry; } });
  }
  for (let x = -18; x <= 18; x += 9) S.light(f, x, y + 6.6, -8, 15, [1, 0.62, 0.26], 6);
  for (let x = -20; x <= 20; x += 10) { S.inst(f, 'lamp', x, y, 4.5, Math.PI); S.light(f, x, y + 5.7, 3.1, 14, [1, 0.66, 0.32], 6, LG.ALWAYS, true); }
  for (let i = 0; i < 6; i++) S.person(f, -16 + i * 6.4 + r.range(-1, 1), y, -2 + r.range(-1, 1), r.range(0, TAU), { type: 'worker', pose: r.pick([POSE.WORK, POSE.STAND, POSE.CARRY]) });
  S.person(f, -14, y, 1.4, 0.8, { type: 'worker', pose: POSE.SWEEP, acc: ACC.BROOM });
  S.creature(f, 'catblack', 8, y + 0.06, 1.5, { kind: 2 });
  S.world.solidBox(21, f.w(0, -13)[0], f.w(0, -13)[1], 23, 6, f.ry, y + 8);
}

// ---------------------------------------------------------------- 3 a.m. the quietest hour
function deepNight(world) {
  const S = new Scene(world, 22, 2300);
  const r = S.r;
  // the night-fishing sampan with its one lamp
  world.mover(22, { proto: 'sampanfisher', scale: 1.15, update: (t, st) => {
    const p = (-0.9 + 0.045 * Math.sin((TAU * 2 * t) / 100)) * D2R;
    st.x = X(1178, p); st.z = Z(1178, p); st.y = Math.sin((TAU * 17 * t) / 100) * 0.07;
    st.heading = 2.3 + Math.sin((TAU * 3 * t) / 100) * 0.12; st.roll = Math.sin((TAU * 12 * t) / 100) * 0.03; st.speed = 0.1;
  }, wake: [8, 2.4, 6], lights: [[1.25, 1.84, 1.5, 15, 7.5, 4.4, 1.5, LG.ALWAYS, 0, -1, 0, -2, 1], [1.6, 0.5, 1.9, 6, 2.2, 1.4, 0.5, LG.ALWAYS, 0, -1, 0, -2, 0]] });
  // black kites roosting on a dark tower
  const f = S.at(986, 2.2, 'in');
  S.reserve(974, 1000, 1.4, 3.0);
  const q = [f.w(-11, 9), f.w(11, 9), f.w(11, -9), f.w(-11, -9)];
  shell(world, 22, q, 4, 112, { style: 1, floorH: 3.8, bayW: 2.8, color: [0.42, 0.4, 0.38], seed: 0.9, usage: 0, winW: 0.8, winH: 0.5 });
  roof(world, 22, q, 112, [0.3, 0.3, 0.3], 1.6, [0.45, 0.44, 0.42]);
  S.geo(f, (g) => {
    g.paint([0.3, 0.31, 0.33], M.METAL, 0.4);
    for (const x of [-6, 0, 6]) { g.cyl(x, 112, 6.5, 0.09, 6.4, 8); for (const h of [4.4, 5.6, 6.35]) g.tube([[x - 1.7, 112 + h, 6.5], [x + 1.7, 112 + h, 6.5]], 0.055, 6); }
    g.paint([0.6, 0.6, 0.58], M.CONCRETE, 0.7);
    g.box(0, 113.75, 8.95, 22.4, 0.18, 0.7);
  });
  for (const x of [-6, 0, 6]) for (const h of [4.4, 5.6, 6.35]) for (const dx of [-1.4, -0.5, 0.7, 1.5]) {
    if (r.chance(0.55)) continue;
    S.creature(f, 'perchkite', x + dx, 112.06 + h, 6.5, { kind: 2, scale: 1.45, heading: r.range(-1.1, 1.1), flap: 0 });
  }
  for (let x = -10; x <= 10; x += 1.7) if (r.chance(0.5)) S.creature(f, 'perchkite', x, 113.86, 9.0, { kind: 2, scale: 1.55, heading: r.range(-1.4, 1.4), flap: 0 });
  S.light(f, 0, 121, 13, 26, [0.45, 0.6, 1.0], 9);
  S.light(f, -2, 120.5, 2, 14, [0.62, 0.76, 1.0], 6);
  S.light(f, -8, 119, 3, 20, [0.4, 0.55, 0.95], 3.4);
  // a lit stair door and the red beacon: the roof's only company
  S.geo(f, (g) => {
    g.paint([0.42, 0.4, 0.38], M.CONCRETE, 0.8);
    g.box(7.6, 113.6, -4.5, 3.4, 3.2, 4);
    g.paint([0.3, 0.31, 0.33], M.CONCRETE, 0.7);
    g.box(7.6, 115.28, -4.4, 3.8, 0.16, 4.4);
    // the open stair door: a stair going up inside, a steel frame, the leaf swung out, a lamp over it
    g.emit([1, 0.6, 0.27], 1.25, LG.ALWAYS);
    g.box(7.6, 113.07, -2.49, 1.04, 2.14, 0.012);
    g.paint([0.13, 0.085, 0.05], M.CONCRETE, 0.8);
    for (let i = 0; i < 7; i++) g.box(7.155 + i * 0.15, 112 + 0.1 * (i + 1), -2.468, 0.15, 0.2 * (i + 1), 0.02);
    g.paint([0.07, 0.05, 0.035], M.METAL, 0.45);
    g.tube([[7.1, 112.98, -2.45], [8.1, 114.12, -2.45]], 0.022, 6);
    for (const [x, top] of [[7.3, 112.4], [7.6, 112.8], [7.9, 113.2]]) g.tube([[x, top, -2.45], [x, 112.98 + (x - 7.1) * 1.14, -2.45]], 0.012, 4);
    g.paint([0.12, 0.2, 0.18], M.METAL, 0.45);
    for (const x of [7.03, 8.17]) g.box(x, 113.1, -2.45, 0.1, 2.22, 0.14);
    g.box(7.6, 114.2, -2.45, 1.24, 0.1, 0.14);
    g.pushE(8.14, 112, -2.44, 0, 1.95, 0);
    g.box(-0.5, 1.07, 0, 1.0, 2.08, 0.06);
    g.paint([0.5, 0.52, 0.5], M.CHROME, 0.3);
    g.tube([[-0.84, 1.05, 0.07], [-0.72, 1.05, 0.07]], 0.02, 6);
    g.pop();
    g.paint([0.2, 0.2, 0.2], M.METAL, 0.5);
    g.box(7.6, 114.52, -2.44, 0.34, 0.12, 0.12);
    g.emit([1, 0.76, 0.44], 5, LG.ALWAYS);
    g.ellipsoid(7.6, 114.43, -2.41, 0.11, 0.07, 0.08, 10, 6);
    // ladder to the stair roof, conduit, a stool and a bucket by the door
    g.paint([0.28, 0.3, 0.32], M.STEEL, 0.45);
    for (const x of [6.15, 6.6]) g.tube([[x, 112, -2.4], [x, 115.9, -2.4]], 0.025, 6);
    for (let i = 0; i < 12; i++) g.tube([[6.15, 112.3 + i * 0.28, -2.4], [6.6, 112.3 + i * 0.28, -2.4]], 0.016, 5);
    g.tube([[8.7, 112.1, -2.46], [8.7, 114.6, -2.46], [7.85, 114.6, -2.46]], 0.025, 6);
    g.paint([0.6, 0.06, 0.04], M.PLASTIC, 0.4);
    g.cyl(8.9, 112.4, -1.5, 0.2, 0.06, 14);
    for (const [dx, dz] of [[-0.13, -0.13], [0.13, -0.13], [-0.13, 0.13], [0.13, 0.13]]) g.tube([[8.9 + dx * 0.7, 112.42, -1.5 + dz * 0.7], [8.9 + dx, 112, -1.5 + dz]], 0.022, 5);
    g.paint([0.07, 0.2, 0.45], M.PLASTIC, 0.35);
    g.cyl(6.0, 112, -1.7, 0.16, 0.34, 14, 0.2);
    // plant room: ducts on sleepers, pipe runs with their saddles, a dish
    g.paint([0.46, 0.48, 0.5], M.METAL, 0.38);
    g.box(-1.5, 112.62, -2.6, 9.4, 0.55, 0.72);
    g.box(-6.0, 112.62, -3.9, 0.72, 0.55, 2.4);
    g.box(2.9, 112.62, -4.3, 0.72, 0.55, 3.0);
    for (let x = -5.6; x <= 3.2; x += 1.25) g.box(x, 112.62, -2.6, 0.05, 0.6, 0.78);
    g.paint([0.3, 0.29, 0.28], M.CONCRETE, 0.85);
    for (let x = -5.4; x <= 2.6; x += 2.0) g.box(x, 112.17, -2.6, 0.22, 0.34, 0.96);
    [[0.7, [0.34, 0.36, 0.38]], [1.05, [0.16, 0.3, 0.2]], [1.4, [0.42, 0.16, 0.1]]].forEach(([z, c]) => {
      g.paint(c, M.METAL, 0.4);
      g.tube([[-10.4, 112.22, z], [3.8 - z, 112.22, z], [3.8 - z, 112.22, -1.4 - z], [3.8 - z, 113.1, -1.4 - z]], 0.085, 9);
      for (let x = -9; x <= 1.5; x += 2.6) g.tube([[x, 112.22, z], [x + 0.14, 112.22, z]], 0.115, 10);
    });
    g.paint([0.3, 0.29, 0.28], M.CONCRETE, 0.85);
    for (let x = -9.6; x <= 2; x += 2.6) g.box(x, 112.07, 1.05, 0.2, 0.14, 1.1);
    g.paint([0.4, 0.42, 0.44], M.METAL, 0.45);
    g.cyl(4.4, 112, -7.2, 0.07, 1.3, 8);
    g.pushE(4.4, 113.45, -7.2, 0.85, -0.5, 0);
    g.paint([0.68, 0.69, 0.68], M.METAL, 0.4);
    g.lathe(0, 0, 0, [[0.001, 0], [0.35, 0.05], [0.75, 0.22], [0.74, 0.25], [0.34, 0.09], [0.001, 0.045]], 24);
    g.paint([0.2, 0.2, 0.2], M.METAL, 0.5);
    g.tube([[0.7, 0.23, 0], [0, 0.72, 0]], 0.016, 5);
    g.ellipsoid(0, 0.72, 0, 0.07, 0.07, 0.07, 8, 6);
    g.pop();
    g.emit([1, 0.08, 0.04], 7, LG.ALWAYS);
    g.ellipsoid(-9.6, 115.4, 7.8, 0.16, 0.2, 0.16, 8, 6);
    g.paint([0.25, 0.26, 0.28], M.STEEL, 0.5);
    g.cyl(-9.6, 112, 7.8, 0.05, 3.3, 6);
  });
  S.inst(f, 'watertank', -8.2, 112, -6.0, 0.3);
  S.inst(f, 'watertank', -4.9, 112, -6.4, -0.4);
  S.inst(f, 'chiller', -1.2, 112, -5.8, 0.05);
  S.inst(f, 'chiller', -7.4, 112, -1.2, 1.6);
  S.inst(f, 'antenna', 8.6, 115.36, -5.8, 0.7, 0.8);
  S.inst(f, 'antenna', 2.0, 112, -8.0, -0.3, 0.9);
  S.inst(f, 'plants', 9.4, 112, -3.0, -Math.PI / 2);
  S.inst(f, 'plants', 5.4, 112, -2.1, 0.1, 0.9);
  S.light(f, -3.5, 114.6, -1.0, 8, [0.5, 0.66, 1.0], 2.2);
  S.light(f, 7.6, 114.4, -1.4, 9, [1, 0.7, 0.36], 3, LG.ALWAYS);
  S.light(f, -9.6, 115.5, 7.8, 5, [1, 0.1, 0.05], 3, LG.ALWAYS, true);
  S.world.solidBox(22, f.x, f.z, 11, 9, f.ry, 118);
}

// the wholesale market is at its busiest before dawn: greens and fish under red lamps, porters, lorries
function wholesaleMarket(S) {
  const r = rng(2417), y = 3.62;
  S.reserve(2101, 2136.5, -2.8, 1.5);
  const bakery = (rr, deg) => rr > 2118 && deg > -0.82 && deg < 0.5; // keep the bakery's frontage open
  let col = 0, lamps = 0;
  for (let deg = -2.66; deg <= 1.38; deg += 0.118, col++) {
    if (col % 6 === 5) continue; // cross aisles
    [2104.5, 2111, 2117.6, 2124.2, 2130.6].forEach((rr, row) => {
      if (bakery(rr, deg)) return;
      const f = S.at(rr + r.range(-0.5, 0.5), deg + r.range(-0.012, 0.012), 'out');
      const roll = r();
      if (roll < 0.46) {
        const fish = roll < 0.17;
        S.inst(f, fish ? 'stall_fish' : 'stall_veg', 0, y, 0, r.range(-0.12, 0.12));
        if (r.chance(0.8)) S.person(f, r.range(-0.8, 0.8), y, -0.95, r.range(-0.25, 0.25), { type: r.chance(0.5) ? 'cook' : 'worker', pose: r.chance(0.6) ? POSE.WORK : POSE.STAND, acc: ACC.APRON });
        if (r.chance(0.45)) S.person(f, r.range(-0.9, 0.9), y, 1.15, Math.PI + r.range(-0.4, 0.4), { pose: POSE.STAND, acc: ACC.BAG });
        if (r.chance(0.55)) S.inst(f, 'crates', r.range(-0.5, 0.5), y, -1.75, r.range(-0.3, 0.3), r.range(0.8, 1.05));
        if ((col + row) % 2 === 0 && lamps < 60) { S.light(f, 0, y + 2.5, 0.6, 11, [1, 0.6, 0.4], 9, LG.ALWAYS, true); lamps++; }
      } else if (roll < 0.72) {
        for (let i = r.int(2, 3); i > 0; i--) S.inst(f, 'crates', r.range(-1.2, 1.2), y, r.range(-1.1, 1.1), r.range(-0.5, 0.5), r.range(0.95, 1.35));
        if (r.chance(0.6)) S.person(f, r.range(-1.5, 1.5), y, 1.5, r.range(-3, 3), { type: 'worker', pose: POSE.WORK });
      } else if (roll < 0.84) {
        S.inst(f, 'trolley', 0, y, 0, Math.PI / 2 + r.range(-0.4, 0.4), 1.2);
        S.person(f, -0.9, y, 0, Math.PI / 2, { type: 'worker', pose: POSE.PUSH });
        S.inst(f, 'ricesacks', 1.2, y, r.range(-0.8, 0.8), r.range(-1, 1), 0.8);
      } else if (roll < 0.9) {
        S.inst(f, 'table', 0, y, 0, r.range(0, TAU));
        for (const s of [-0.82, 0.82]) S.person(f, s, y, 0, s < 0 ? Math.PI / 2 : -Math.PI / 2, { type: 'worker', pose: POSE.SIT });
        S.emit(f, 'steam', 0, y + 0.95, 0, { size: 0.2, count: 6, rise: 0.7 });
      }
    });
    if (col % 2 === 0) { // porters crossing the aisles with loads
      const f = S.at(2107.8 + 6.6 * r.int(0, 3), deg, r.chance(0.5) ? 'cw' : 'ccw');
      if (!bakery(f.r, deg)) S.person(f, 0, y, 0, 0, { type: 'worker', pose: POSE.CARRY, acc: r.chance(0.5) ? ACC.POLE | ACC.HAT : ACC.BAG, path: [1, r.range(4, 9), r.int(3, 6), r()] });
    }
  }
  // strings of bare bulbs on poles along every row
  for (const rr of [2107.8, 2114.3, 2120.9, 2127.4]) {
    for (let deg = -2.7; deg < 1.4; deg += 0.236) {
      if (bakery(rr + 2, deg) || bakery(rr + 2, deg + 0.236)) continue;
      const a = [X(rr, deg * D2R), Z(rr, deg * D2R)], b = [X(rr, (deg + 0.236) * D2R), Z(rr, (deg + 0.236) * D2R)];
      const g = S.world.detail(S.k, rr);
      g.paint([0.2, 0.2, 0.2], M.METAL, 0.5).cyl(a[0], y, a[1], 0.045, 3.3, 5);
      const pt = (u) => [a[0] + (b[0] - a[0]) * u, y + 3.3 - Math.sin(u * Math.PI) * 0.32, a[1] + (b[1] - a[1]) * u];
      g.tube(Array.from({ length: 9 }, (_, i) => pt(i / 8)), 0.012, 3, false);
      for (let i = 1; i <= 4; i++) { const p = pt((i - 0.5) / 4); g.emit([1, 0.72, 0.42], 7, LG.ALWAYS).ellipsoid(p[0], p[1] - 0.11, p[2], 0.07, 0.09, 0.07, 6, 5); }
    }
  }
  // delivery lorries backed up to the inner edge, tail doors to the market
  for (const [deg, c] of [[-2.35, [0.8, 0.8, 0.8]], [-1.62, [0.05, 0.25, 0.55]], [-0.95, [0.1, 0.4, 0.2]], [0.78, [0.8, 0.8, 0.8]]]) {
    const f = S.at(2098.4, deg, 'out');
    S.inst(f, 'truck', 0, y - 0.04, 0, 0, 1, c);
    S.person(f, 1.6, y, 3.4, Math.PI, { type: 'worker', pose: POSE.CARRY });
    S.light(f, 0, y + 3.6, 3.6, 10, [0.85, 0.9, 1], 3, LG.ALWAYS, true);
  }
}

// ---------------------------------------------------------------- 4 a.m. refuse trucks, bakers, fishermen
function beforeDawn(world) {
  const S = new Scene(world, 23, 2400);
  const r = S.r;
  const y = 4;
  wholesaleMarket(S);
  S.reserve(2112, 2139, -1.4, 1.3);
  const f = S.at(2128, -0.18, 'ccw');
  shopHouse(S, f, y - 0.4, { w: 10, d: 8, h: 4.2, floors: 0, inner: [0.84, 0.74, 0.52], frame: [0.12, 0.26, 0.24], awning: [[0.12, 0.26, 0.3], [0.86, 0.8, 0.64]], lamp: [1, 0.72, 0.4], lampStrength: 5, light: 5, noShelves: true });
  S.geo(f, (g) => {
    g.paint([0.55, 0.36, 0.18], M.WOOD, 0.4);
    for (const x of [-2.4, 1.2]) { g.box(x, y + 0.5, -3, 3.0, 0.12, 1.2); for (const dx of [-1.35, 1.35]) g.box(x + dx, y + 0.1, -3, 0.12, 0.75, 1.0); }
    g.paint([0.92, 0.86, 0.68], M.FOOD, 0.8);
    for (const x of [-2.4, 1.2]) for (let i = 0; i < 18; i++) g.ellipsoid(x - 1.2 + (i % 9) * 0.3, y + 0.62, -3.25 + Math.floor(i / 9) * 0.45, 0.11, 0.075, 0.11, 9, 6);
    g.ellipsoid(-2.4, y + 0.68, -2.7, 0.42, 0.17, 0.28, 14, 9);
    // proving racks and sacks of flour
    g.paint([0.55, 0.57, 0.6], M.CHROME, 0.25);
    for (let s = 0; s < 7; s++) g.box(4.0, y + 0.2 + s * 0.3, -6.9, 1.5, 0.03, 0.8);
    g.paint([0.9, 0.86, 0.74], M.FOOD, 0.8);
    for (let s = 0; s < 7; s++) for (let i = 0; i < 6; i++) g.ellipsoid(3.45 + i * 0.22, y + 0.27 + s * 0.3, -6.9, 0.09, 0.065, 0.09, 7, 5);
    g.paint([0.86, 0.84, 0.76], M.FABRIC, 0.95);
    for (const [x, yy] of [[-4.2, 0], [-3.5, 0], [-3.9, 0.42]]) g.rbox(x, y - 0.1 + yy, -6.7, 0.66, 0.42, 0.7, 0.14, 3);
  });
  for (const [x, z, hd] of [[-2.4, -4.0, 0], [1.2, -4.0, 0.15], [1.8, -1.9, Math.PI - 0.2]]) S.person(f, x, y - 0.24, z, hd, { type: 'cook', pose: POSE.KNEAD, acc: ACC.APRON | ACC.HAT, shirt: [0.9, 0.9, 0.86] });
  S.emit(f, 'steam', 3.9, y + 2.4, -6.4, { size: 0.55, count: 10, rise: 1.1 });
  // refuse truck working along the quay road
  const truck = (t) => (-0.36 + 0.55 * Math.sin((TAU * (t - 94.6)) / 100)) * D2R;
  // sodium street lamps along the quay road
  for (let deg = -2.6; deg <= 2.4; deg += 0.62) {
    for (const [rr, face] of [[2138.2, 'out'], [2154, 'in']]) {
      const l = S.at(rr, deg + (face === 'in' ? 0.3 : 0), face);
      S.inst(l, 'lamp', 0, 3.74, 0);
      S.light(l, 0, 9.4, 1.4, 15, [1, 0.66, 0.3], 7, LG.ALWAYS, true);
    }
  }
  world.mover(23, { proto: 'refuse', update: (t, st) => {
    const p = truck(t), rr = 2143.4;
    st.x = X(rr, p); st.y = 3.63; st.z = Z(rr, p); st.heading = Math.atan2(Math.cos(p), Math.sin(p));
  }, lights: [[0, 3.4, -3.4, 9, 2.6, 1.4, 0.1, LG.ALWAYS, 0, -1, 0, -2, 1], [0.8, 0.9, 4.2, 14, 2.2, 2.1, 1.8, LG.ALWAYS, 0, -0.25, 1, 0.75, 0]] });
  for (let i = 0; i < 4; i++) {
    const g = S.at(2139.2 + (i % 2) * 0.5, -1.55 + i * 0.09, i < 2 ? 'out' : 'cw');
    S.inst(g, 'bin', 0, 3.74, 0, 0, 1.3);
    S.person(g, 0.7, 3.74, 0, -Math.PI / 2, { type: 'worker', pose: i % 2 ? POSE.PUSH : POSE.WORK, shirt: [0.92, 0.55, 0.03], acc: ACC.HARDHAT });
  }
  // fishermen walking down to their boats with lamps and nets
  for (let i = 0; i < 22; i++) {
    const deg = r.range(0.9, 3.6);
    const g = S.at(r.range(2138, 2146), deg, 'out');
    S.person(g, 0, 3.62, 0, r.range(-0.12, 0.12), { type: 'fisher', pose: r.chance(0.55) ? POSE.CARRY : POSE.WALK, acc: r.chance(0.55) ? ACC.POLE | ACC.HAT : ACC.BAG, path: [1, r.range(5, 9), r.int(2, 5), r()] });
    if (i % 4 === 0) S.light(g, 0, 5.4, 3, 8, [1, 0.7, 0.35], 2.4, LG.ALWAYS, true);
  }
  for (let i = 0; i < 12; i++) {
    const g = S.at(r.range(2151.5, 2154), r.range(0.4, 4), 'out');
    if (r.chance(0.5)) S.inst(g, 'crates', 0, 3.6, 0, r.range(-0.4, 0.4));
    else S.person(g, 0, 3.6, 0, r.range(-0.6, 0.6), { type: 'fisher', pose: POSE.WORK });
    if (i % 3 === 0) { S.inst(g, 'globelamp', 0, 3.6, -0.4); S.light(g, 0, 7.2, -0.4, 12, [1, 0.72, 0.4], 5, LG.ALWAYS, true); }
  }
  for (let deg = -5.4; deg < 5.6; deg += r.range(0.24, 0.4)) {
    const rr = 2160 + r.range(0, 12), phi = deg * D2R;
    const proto = r.chance(0.5) ? 'sampan' : 'fishboat';
    const x = X(rr, phi), z = Z(rr, phi), hd = Math.atan2(Math.sin(phi), -Math.cos(phi)) + r.range(-0.15, 0.15), ph = r();
    world.mover(23, { proto, color: proto === 'fishboat' ? r.pick([[0.06, 0.24, 0.5], [0.5, 0.12, 0.06], [0.06, 0.34, 0.24]]) : null,
      update: (t, st) => { st.x = x; st.z = z; st.y = Math.sin(TAU * ((19 * t) / 100 + ph)) * 0.05; st.heading = hd; st.roll = Math.sin(TAU * ((14 * t) / 100 + ph)) * 0.02; st.speed = 0; },
      lights: r.chance(0.45) ? [[0, 3.4, 0, 11, 2.4, 1.5, 0.65, LG.ALWAYS, 0, -1, 0, -2, 1]] : null });
  }
}

// ---------------------------------------------------------------- landmarks of the skyline
function polyTower(world, k, pts, y0, y1, o) {
  const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length, cz = pts.reduce((s, p) => s + p[1], 0) / pts.length;
  const f = world.facade(k, Math.hypot(cx, cz));
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (len < 0.3) continue;
    const bays = Math.max(1, Math.round(len / o.bayW));
    f.color(o.color);
    f.cur.f0 = [o.style, o.floorH, len / bays, o.seed ?? 0.5];
    f.cur.f1 = [o.winW ?? 0.8, o.winH ?? 0.6, o.tint ?? 1, o.usage ?? 0];
    f.cur.f2 = [len, y1 - y0, o.groundH ?? 0, o.extra ?? 0];
    f.wall(a[0], a[1], b[0], b[1], y0, y1);
  }
}
const ring = (f, n, rx, rz = rx, rot = 0) => Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU + rot; return f.w(Math.cos(a) * rx, -Math.sin(a) * rz); });
const chamfered = (f, hw, c) => [[-hw + c, hw], [hw - c, hw], [hw, hw - c], [hw, -hw + c], [hw - c, -hw], [-hw + c, -hw], [-hw, -hw + c], [-hw, hw - c]].map(([x, z]) => f.w(x, z));
function cap(world, k, pts, y, color = [0.3, 0.3, 0.32]) {
  const g = world.solid(k, Math.hypot(pts[0][0], pts[0][1]));
  g.paint(color, M.ROOFDECK, 0.6);
  g.poly(pts, y, true);
}

function landmarks(world) {
  const place = (k, r, deg, rad) => { const f = frame(r, deg, 'out'); world.reserve(k, f.x, f.z, rad); world.solidBox(k, f.x, f.z, rad * 0.75, rad * 0.75, f.ry, 220); return f; };
  const spire = (k, f, y, h, color = [0.7, 0.72, 0.76]) => {
    const g = world.solid(k, f.r);
    g.paint(color, M.CHROME, 0.25);
    g.cyl(f.x, y, f.z, 0.9, h, 10, 0.12);
    g.emit([1, 0.12, 0.05], 8, LG.NIGHT);
    g.ellipsoid(f.x, y + h + 0.4, f.z, 0.5, 0.5, 0.5, 8, 6);
  };
  { // the tapering glass obelisk with a crown of fins (9 a.m.)
    const f = place(4, 985, 5.1, 36);
    const tiers = [[0, 190, 27, 6], [190, 280, 25.4, 6.4], [280, 345, 23.4, 6.8], [345, 392, 20.5, 7.2]];
    for (const [a, b, hw, c] of tiers) { const p = chamfered(f, hw, c); polyTower(world, 4, p, 4 + a, 4 + b, { style: 0, floorH: 4.2, bayW: 1.6, color: [0.62, 0.66, 0.7], tint: 0, seed: 0.21 + a * 0.001, extra: b === 392 ? 2 : 0 }); cap(world, 4, p, 4 + b); }
    const g = world.solid(4, f.r);
    g.paint([0.75, 0.77, 0.8], M.CHROME, 0.22);
    for (let i = 0; i < 28; i++) { const a = (i / 28) * TAU; const p = f.w(Math.cos(a) * 19, Math.sin(a) * 19), q = f.w(Math.cos(a) * 12.5, Math.sin(a) * 12.5); g.tube([[p[0], 394, p[1]], [p[0] * 0.5 + q[0] * 0.5, 410, p[1] * 0.5 + q[1] * 0.5], [q[0], 416, q[1]]], [0.7, 0.5, 0.2], 6); }
    const low = frame(962, 4.9, 'out');
    const p = chamfered(low, 13, 3); polyTower(world, 4, p, 4, 134, { style: 0, floorH: 4.2, bayW: 1.8, color: [0.6, 0.64, 0.68], tint: 0, seed: 0.9 }); cap(world, 4, p, 134);
  }
  { // the Kowloon giant (10 p.m.)
    const f = place(17, 1508, -5.0, 38);
    for (const [a, b, hw, c] of [[0, 240, 29, 9], [240, 360, 27.5, 10], [360, 430, 25.5, 11], [430, 460, 22, 10]]) { const p = chamfered(f, hw, c); polyTower(world, 17, p, 4 + a, 4 + b, { style: 0, floorH: 4.4, bayW: 1.7, color: [0.5, 0.56, 0.64], tint: 1, seed: 0.3 + a * 0.001, extra: b === 460 ? 3 : 0 }); cap(world, 17, p, 4 + b); }
  }
  { // crossed-brace prisms: four triangular shafts of different heights (8 p.m.)
    const f = place(15, 925, -1.6, 34);
    const hw = 24;
    const c = [[-hw, hw], [hw, hw], [hw, -hw], [-hw, -hw]];
    const H = [115, 190, 250, 312];
    for (let i = 0; i < 4; i++) {
      const tri = [f.w(0, 0), f.w(c[i][0], c[i][1]), f.w(c[(i + 1) % 4][0], c[(i + 1) % 4][1])];
      polyTower(world, 15, tri, 4, 4 + H[i], { style: 9, floorH: 4, bayW: 48, color: [0.55, 0.62, 0.72], tint: 1, seed: 0.4 + i * 0.1 });
      cap(world, 15, tri, 4 + H[i], [0.35, 0.4, 0.48]);
      // lit white diagonals that carry the night show
      const g = world.solid(15, f.r);
      const a = tri[1], b = tri[2];
      g.emit([0.75, 0.88, 1.0], 5, LG.SHOW);
      for (let y = 4; y < H[i]; y += 52) {
        const top = Math.min(4 + H[i], y + 52);
        g.tube([[a[0] * 1.001, y, a[1] * 1.001], [b[0] * 1.001, top, b[1] * 1.001]], 0.38, 5, false);
        g.tube([[b[0] * 1.001, y, b[1] * 1.001], [a[0] * 1.001, top, a[1] * 1.001]], 0.38, 5, false);
      }
      for (const v of [a, b]) g.tube([[v[0] * 1.001, 4, v[1] * 1.001], [v[0] * 1.001, 4 + H[i], v[1] * 1.001]], 0.38, 5, false);
    }
    const p = f.w(0, 0);
    spire(15, { ...f, x: p[0], z: p[1] }, 316, 48);
  }
  { // the golden-crowned triangle with its mast (noon)
    const f = place(7, 962, -5.0, 36);
    const p = ring(f, 3, 34, 34, Math.PI / 6);
    polyTower(world, 7, p, 4, 290, { style: 0, floorH: 4.0, bayW: 1.9, color: [0.72, 0.6, 0.36], tint: 2, seed: 0.62, extra: 2 });
    cap(world, 7, p, 290);
    const g = world.solid(7, f.r);
    g.paint([0.82, 0.62, 0.22], M.GOLD, 0.25);
    for (let i = 0; i < 3; i++) g.tube([[p[i][0], 290, p[i][1]], [f.x, 330, f.z]], 1.1, 8);
    spire(7, f, 322, 52);
  }
  { // the white cylinder (5 a.m.)
    const f = place(0, 868, -1.3, 26);
    const p = ring(f, 40, 22);
    polyTower(world, 0, p, 4, 200, { style: 1, floorH: 3.6, bayW: 3.4, color: [0.8, 0.8, 0.78], tint: 1, seed: 0.15, winW: 0.9, winH: 0.45 });
    cap(world, 0, p, 200);
    const q = ring(f, 24, 14);
    polyTower(world, 0, q, 200, 214, { style: 4, floorH: 4.5, bayW: 3.6, color: [0.78, 0.78, 0.76], tint: 1 });
    cap(world, 0, q, 214);
  }
  { // the house of a thousand round windows (10 a.m.)
    const f = place(5, 1012, 5.3, 24);
    const p = chamfered(f, 17, 2);
    polyTower(world, 5, p, 4, 176, { style: 4, floorH: 3.9, bayW: 3.6, color: [0.76, 0.76, 0.74], tint: 0, seed: 0.55 });
    cap(world, 5, p, 176);
  }
  { // hanging-structure bank: suspension trusses on masts (8 a.m.)
    const f = place(3, 955, 5.2, 34);
    const g = world.solid(3, f.r);
    const half = [[-24, 15], [24, 15], [24, -15], [-24, -15]].map(([x, z]) => f.w(x, z));
    polyTower(world, 3, half, 16, 178, { style: 0, floorH: 4.0, bayW: 2.4, color: [0.5, 0.52, 0.55], tint: 1, seed: 0.7 });
    cap(world, 3, half, 178);
    g.paint([0.62, 0.64, 0.68], M.STEEL, 0.35);
    for (const x of [-25.5, -9, 9, 25.5]) for (const z of [-16, 16]) { const p = f.w(x, z); g.cyl(p[0], 4, p[1], 1.3, 184, 12); }
    for (const y of [44, 78, 108, 136, 160]) for (const z of [-16.6, 16.6]) {
      const at = (x, yy) => { const p = f.w(x, z); return [p[0], yy, p[1]]; };
      g.tube([at(-25.5, y), at(25.5, y)], 0.55, 8);
      for (const [a, b] of [[-25.5, -9], [-9, 9], [9, 25.5]]) { const m = (a + b) / 2; g.tube([at(a, y + 11), at(m, y), at(b, y + 11)], 0.5, 8); }
    }
  }
  { // twin towers with clinging bays (7 a.m.)
    for (const [deg, h] of [[-5.3, 168], [-4.3, 148]]) {
      const f = place(2, 938, deg, 12);
      const p = ring(f, 8, 12, 12, Math.PI / 8);
      polyTower(world, 2, p, 4, h, { style: 0, floorH: 3.9, bayW: 1.8, color: [0.36, 0.46, 0.62], tint: 1, seed: 0.33 });
      cap(world, 2, p, h);
      for (let y = 36; y < h - 20; y += 44) { const b = chamfered(f, 13.6, 6); polyTower(world, 2, b, y, y + 17, { style: 0, floorH: 3.9, bayW: 1.8, color: [0.4, 0.5, 0.66], tint: 1, seed: 0.8 }); cap(world, 2, b, y + 17); cap(world, 2, b, y); }
    }
  }
  { // the silver square shaft (1 p.m.)
    const f = place(8, 950, 5.8, 28);
    const p = chamfered(f, 20, 1.2);
    polyTower(world, 8, p, 4, 272, { style: 0, floorH: 4.1, bayW: 3.2, color: [0.7, 0.72, 0.76], tint: 0, seed: 0.44, extra: 3 });
    cap(world, 8, p, 272);
  }
  { // the star-planned tower with banded lights (3 p.m.)
    const f = place(10, 928, -5.2, 30);
    const p = Array.from({ length: 16 }, (_, i) => { const a = (i / 16) * TAU; const rr = i % 2 ? 17 : 23; return f.w(Math.cos(a) * rr, -Math.sin(a) * rr); });
    polyTower(world, 10, p, 4, 292, { style: 0, floorH: 4.0, bayW: 2.2, color: [0.55, 0.62, 0.68], tint: 1, seed: 0.27, extra: 3 });
    cap(world, 10, p, 292);
    spire(10, f, 292, 56);
  }
  { // convention hall: three overlapping wings of roof on the waterfront (2 p.m.)
    const f = frame(1022, -3.6, 'out');
    world.reserve(9, f.x, f.z, 46);
    const body = ring(f, 28, 38, 17);
    polyTower(world, 9, body, 3.2, 20, { style: 0, floorH: 5.4, bayW: 2.4, color: [0.5, 0.6, 0.66], tint: 1, seed: 0.5 });
    cap(world, 9, body, 20);
    const g = world.solid(9, f.r);
    for (let s = 0; s < 3; s++) {
      const w = 46 - s * 11, d = 22 - s * 4.5, y = 21 + s * 5.4;
      const at = (u, v) => { const p = f.w(u * w, v * d * (1 - u * u * 0.45)); return [p[0], y + (1 - v * v) * 3.2 + u * u * u * u * 5 - v * 1.4, p[1]]; };
      for (let i = 0; i < 28; i++) for (let j = 0; j < 8; j++) {
        const u0 = -1 + i / 14, u1 = -1 + (i + 1) / 14, v0 = -1 + j / 4, v1 = -1 + (j + 1) / 4;
        g.paint([0.74, 0.76, 0.78], M.METAL, 0.28);
        g.quad(at(u0, v1), at(u1, v1), at(u1, v0), at(u0, v0));
        g.quad(at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1));
      }
    }
  }
  { // the grand old hotel with its tower (9 p.m.)
    const f = place(16, 1500, 4.2, 22);
    const q = [f.w(-20, 12), f.w(20, 12), f.w(20, -10), f.w(-20, -10)];
    shell(world, 16, q, 4, 28, { style: 8, floorH: 4, bayW: 2.9, color: [0.86, 0.8, 0.64], seed: 0.6, usage: 2, winW: 0.52, winH: 0.66 });
    roof(world, 16, q, 28, [0.5, 0.2, 0.12], 1.4, [0.92, 0.9, 0.84]);
    const t = [f.w(-11, -2), f.w(11, -2), f.w(11, -12), f.w(-11, -12)];
    shell(world, 16, t, 28, 118, { style: 2, floorH: 3.3, bayW: 2.6, color: [0.82, 0.76, 0.62], seed: 0.61, usage: 2, winW: 0.6, winH: 0.55 });
    roof(world, 16, t, 118, [0.25, 0.3, 0.3], 1.2, [0.9, 0.88, 0.8]);
  }
  { // the sail-roofed cultural centre and the white dome (11 p.m.)
    const f = frame(1464, -4.4, 'in');
    world.reserve(18, f.x, f.z, 26);
    const g = world.solid(18, f.r);
    const at = (u, s) => { const p = f.w(u * 28, s * 9 * (1 - u * u * 0.3)); return [p[0], 3.2 + 9 + Math.pow(Math.abs(u), 2) * 19 - Math.abs(s) * 3, p[1]]; };
    for (let i = 0; i < 24; i++) {
      const u0 = -1 + i / 12, u1 = -1 + (i + 1) / 12;
      for (const s of [-1, 1]) {
        g.paint([0.74, 0.55, 0.46], M.TILE, 0.45);
        g.quad(at(u0, s), at(u1, s), at(u1, 0), at(u0, 0));
        g.quad(at(u0, 0), at(u1, 0), at(u1, s), at(u0, s));
        const a = at(u0, s), b = at(u1, s);
        g.quad([a[0], 3.2, a[2]], [b[0], 3.2, b[2]], b, a);
        g.quad(a, b, [b[0], 3.2, b[2]], [a[0], 3.2, a[2]]);
      }
    }
    // floodlit from the paving, with a warm line along the crest of each sail
    for (const s of [-1, 1]) {
      g.emit([1, 0.74, 0.5], 4, LG.ALWAYS);
      for (let i = 0; i < 24; i += 1) { const a = at(-1 + i / 12, s), b = at(-1 + (i + 1) / 12, s); g.tube([a, b], 0.11, 4, false); }
      for (let i = 0; i <= 8; i++) {
        const u = -0.94 + i * 0.235;
        const p = f.w(u * 28, s * 12.5);
        g.box(p[0], 3.35, p[1], 0.5, 0.3, 0.5);
        world.light(18, p[0], 4.6, p[1], 17, [1, 0.7, 0.46], 5.5, LG.ALWAYS, null, -2, false);
      }
    }
    g.paint([0.5, 0.36, 0.3], M.TILE, 0.5);
    for (const s of [-1, 1]) for (let i = 1; i < 24; i += 2) { const a = at(-1 + i / 12, s); const p = f.w((-1 + i / 12) * 28, s * 9.12 * (1 - (-1 + i / 12) ** 2 * 0.3)); g.tube([[p[0], 3.2, p[1]], [p[0], a[1], p[1]]], 0.12, 4, false); }
    const d = frame(1466, -2.9, 'in');
    world.reserve(18, d.x, d.z, 13);
    g.paint([0.86, 0.84, 0.78], M.CONCRETE, 0.4);
    g.cyl(d.x, 3.2, d.z, 12, 4, 40);
    g.lathe(d.x, 7.2, d.z, [[12, 0], [11.4, 3.4], [9.4, 6.6], [6.4, 8.8], [3.2, 10.1], [0.001, 10.5]], 40);
  }
}

// make room first (camera-safe reservations), then the scenes themselves
export function buildPieces(world) {
  landmarks(world);
  dawnHarbour(world);
  morningPark(world);
  wetMarket(world);
  teahouse(world);
  morningRush(world);
  busyMorning(world);
  scaffoldTower(world);
  noonDay(world);
  temple(world);
  redSails(world);
  shower(world);
  afterSchool(world);
  peakTramLine(world);
  sunsetLookout(world);
  lightShow(world);
  nightMarket(world);
  neonStreet(world);
  lateEvening(world);
  midnight(world);
  noodleShop(world);
  smallHours(world);
  deepNight(world);
  beforeDawn(world);
}
