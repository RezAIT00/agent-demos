// The hull: armour plates (some of which fly in during assembly), the exposed
// skeleton and interior behind the unfinished sections, windows, light strips,
// greebles and painted markings.
import * as THREE from 'three';
import { Builder, Kit, G, mesh } from './kit.js';
import { makeRng, clamp, smooth, easeInOut, trs, V } from './util.js';
import { point, normal, surf, frame, station, facetWidth, FACET_ROWS } from './loft.js';
import { WARM, COOL, CYAN } from './materials.js';

const col = (hex) => new THREE.Color(hex);
const TONES = {
  light: col(0xb4b8bc),
  warm: col(0xc2bcae),
  mid: col(0x8d939b),
  slate: col(0x66707c),
  dark: col(0x454c56),
  accent: col(0xc4561b),
  primer: col(0x934a33),
  zinc: col(0x8e8a4e),
};

// Livery: each facet band has its own tone, frame sections differ by a shade.
const BAND = [TONES.mid, TONES.light, TONES.light, TONES.slate, TONES.dark, TONES.slate, TONES.light, TONES.mid, TONES.slate];
const ODD = [TONES.slate, TONES.mid, TONES.mid, TONES.dark, TONES.slate, TONES.dark, TONES.mid, TONES.slate, TONES.dark];
const SECTION = [1.0, 0.94, 1.03, 0.97, 1.01, 0.92, 0.99];

// Painted zones: nothing may cover them and they are never unfinished.
const DECAL_ZONES = [
  { k: 2, x0: 60, x1: 158 },
  { k: 2, x0: -214, x1: -172 },
];
const inDecal = (k, x0, x1) => DECAL_ZONES.some((z) => z.k === k && x1 > z.x0 && x0 < z.x1);

export const WELD = { x: 36, k: 1, u: 0.5, side: 1, h: 0.42 };

function segments(r) {
  const forced = [-262, -214, -202, 30, 42, 186, 198, 262, 300];
  const xs = [forced[0]];
  for (let i = 1; i < forced.length; i++) {
    const a = forced[i - 1];
    const b = forced[i];
    const n = Math.max(1, Math.round((b - a) / 12));
    for (let k = 1; k <= n; k++) {
      const jitter = k < n ? r.range(-1.6, 1.6) : 0;
      xs.push(a + ((b - a) * k) / n + jitter);
    }
  }
  return xs;
}

function unfinished(side, k, x0, x1, r) {
  const xc = (x0 + x1) / 2;
  const jag = r.range(-13, 13);
  const roll = r();
  if (side > 0 && k <= 2 && x1 > 26 && x0 < 60) return false; // the weld bay
  if (inDecal(k, x0, x1)) return false;
  const within = (a, b) => xc + jag > a && xc + jag < b;
  if (side > 0 && k <= 2 && within(-132, 25)) return roll < 0.92;
  if (side < 0 && k === 0 && within(-104, -18)) return roll < 0.8;
  if (side > 0 && k >= 4 && k <= 7 && within(52, 150)) return roll < 0.86;
  if (side < 0 && k >= 1 && k <= 3 && within(-66, 36)) return roll < 0.75;
  if (side > 0 && (k === 1 || k === 2) && within(-252, -214)) return roll < 0.8;
  if (xc > 214) return roll < 0.42;
  return roll < 0.028;
}

// --- plate geometry --------------------------------------------------------
const _n = new THREE.Vector3();

function ring(side, k, x0, x1, u0, u1, off, n) {
  const P = (x, u) => point(x, k, u, side).addScaledVector(n, off);
  return side > 0 ? [P(x0, u0), P(x0, u1), P(x1, u1), P(x1, u0)] : [P(x0, u0), P(x1, u0), P(x1, u1), P(x0, u1)];
}

// Chamfered slab lying on facet k.
function slab(B, side, k, x0, x1, u0, u1, base, h, bevel, color) {
  const xc = (x0 + x1) / 2;
  const n = normal(xc, k, side, (u0 + u1) / 2, new THREE.Vector3());
  const w = facetWidth(xc, k) || 1;
  const bu = bevel / w;
  const low = ring(side, k, x0, x1, u0, u1, base, n);
  const mid = ring(side, k, x0, x1, u0, u1, base + h - bevel * 0.7, n);
  const top = ring(side, k, x0 + bevel, x1 - bevel, u0 + bu, u1 - bu, base + h, n);
  B.quad(top[0], top[1], top[2], top[3], color);
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    B.quad(mid[i], mid[j], top[j], top[i], color);
    B.quad(low[i], low[j], mid[j], mid[i], color);
  }
}

const _c = Array.from({ length: 8 }, () => new THREE.Vector3());
const BOX_CORNERS = [
  [-1, -1, -1],
  [1, -1, -1],
  [1, -1, 1],
  [-1, -1, 1],
  [-1, 1, -1],
  [1, 1, -1],
  [1, 1, 1],
  [-1, 1, 1],
];
// Box without its underside, in a surface frame (Y = outward).
function addBox(B, m, ox, oy, oz, sx, sy, sz, color) {
  for (let i = 0; i < 8; i++) {
    const c = BOX_CORNERS[i];
    _c[i].set(ox + (c[0] * sx) / 2, oy + (c[1] * sy) / 2, oz + (c[2] * sz) / 2).applyMatrix4(m);
  }
  const [a, b, c, d, e, f, g, h] = _c;
  B.quad(e, h, g, f, color);
  B.quad(a, b, f, e, color);
  B.quad(b, c, g, f, color);
  B.quad(c, d, h, g, color);
  B.quad(d, a, e, h, color);
}

export function createHull({ materials: M, atlas, seed, uniforms }) {
  const r = makeRng(seed, 'hull');
  const group = new THREE.Group();
  group.name = 'hull';
  const xs = segments(r);

  // --- cells ---------------------------------------------------------------
  const cells = [];
  const lanes = new Map();
  for (const side of [1, -1]) {
    for (let k = 0; k < 9; k++) {
      const rows = FACET_ROWS[k];
      for (let j = 0; j < rows; j++) {
        const lane = [];
        lanes.set(`${side}_${k}_${j}`, lane);
        for (let i = 0; i < xs.length - 1; i++) {
          const x0 = xs[i];
          const x1 = xs[i + 1];
          const cell = { side, k, j, i, x0, x1, u0: j / rows, u1: (j + 1) / rows };
          cell.xc = (x0 + x1) / 2;
          cell.pending = unfinished(side, k, x0, x1, r);
          cell.decal = inDecal(k, x0, x1);
          cell.weld = side === WELD.side && x0 >= 17 && x1 <= 55 && k <= 2;
          cell.h = cell.decal ? 0.45 : cell.weld ? WELD.h : k === 4 ? 0.3 : r.range(0.32, 0.62);

          const tone = r();
          const alt = k === 4 || k === 8 ? r() : 1;
          let color = tone > 0.91 ? ODD[k] : tone > 0.87 && BAND[k] === TONES.light ? TONES.warm : BAND[k];
          if (alt < 0.2) color = ODD[k];
          if ((x0 >= 185 && x1 <= 199) || (x0 >= -215 && x1 <= -201)) color = TONES.accent;
          if (cell.decal) color = TONES.light;
          if (cell.weld) color = k === 1 ? (j === 0 ? TONES.light : TONES.mid) : TONES.light;
          // incoming plates still wear red primer until they are fixed in place
          let primer = false;
          if (cell.pending) primer = r() < 0.34;
          else if (!cell.decal && !cell.weld && r() < 0.025) color = TONES.mid;
          const shade = cell.weld || cell.decal ? 1 : SECTION[Math.floor((cell.xc + 262) / 46) % SECTION.length];
          cell.color = color.clone().multiplyScalar(shade * r.range(0.96, 1.04));
          if (primer)
            cell.tint = new THREE.Color(
              Math.min(1, TONES.primer.r / cell.color.r),
              Math.min(1, TONES.primer.g / cell.color.g),
              Math.min(1, TONES.primer.b / cell.color.b)
            );

          if (cell.pending) {
            const order = (cell.xc + 262) / 562;
            cell.dur = r.range(0.11, 0.16);
            cell.start = clamp(0.02 + 0.72 * order + r.range(-0.09, 0.12), 0, 0.93 - cell.dur);
            cell.lock = cell.start + cell.dur;
            cell.staged = r() < 0.11;
            const n = normal(cell.xc, k, side, (cell.u0 + cell.u1) / 2, new THREE.Vector3());
            const dist = cell.staged ? r.range(9, 30) : r.range(40, 75);
            cell.n = n;
            cell.off = n.clone().multiplyScalar(dist).add(V(r.range(-26, 12), r.range(-6, 14), 0));
            cell.axis = V(r.range(-1, 1), r.range(-1, 1), r.range(-1, 1)).normalize();
            cell.angle = r.range(0.25, cell.staged ? 0.6 : 1.5);
            cell.center = surf(cell.xc, k, (cell.u0 + cell.u1) / 2, side, cell.h / 2);
            cell.tug = !cell.staged ? r() < 0.13 : r() < 0.5;
          }
          cells.push(cell);
          lane.push(cell);
        }
      }
    }
  }

  const cellAt = (side, k, x, u) => {
    const rows = FACET_ROWS[k];
    const j = Math.min(rows - 1, Math.floor(u * rows));
    const lane = lanes.get(`${side}_${k}_${j}`);
    return lane.find((c) => x >= c.x0 && x < c.x1) || lane[lane.length - 1];
  };

  const hullKit = new Kit();
  const innerKit = new Kit();
  const lightKit = new Kit();

  // --- plates ----------------------------------------------------------------
  const staticBuilders = Array.from({ length: 6 }, () => new Builder());
  const backing = new Builder();
  const pendingGeos = [];
  const pendingCells = [];

  const windowRow = (B, c, u, color, appear, density = 0.74) => {
    const spacing = 2.05;
    const from = c.x0 + 1.1;
    const to = c.x1 - 1.1;
    const count = Math.floor((to - from) / spacing);
    let run = r() < density;
    for (let i = 0; i <= count; i++) {
      if (r() < 0.22) run = r() < density;
      if (!run) continue;
      const x = from + i * spacing;
      const fm = frame(x, c.k, u, c.side, c.h);
      addBox(B, fm, 0, 0.05, 0, 1.5, 0.12, 0.92, TONES.dark);
      const lm = fm.clone().multiply(trs([0, 0.13, 0], [1.14, 0.07, 0.56]));
      lightKit.add(G.box(), M.window, lm, {
        color: color.clone().multiplyScalar(r.range(0.45, 1.05)),
        lamp: [x, r(), appear, 0],
      });
    }
  };

  for (const c of cells) {
    const { side, k, x0, x1, u0, u1 } = c;
    const width = facetWidth(c.xc, k) * (u1 - u0);
    const seamCell = c.weld && k === 1;
    const gu = 0.07 / Math.max(0.5, facetWidth(c.xc, k));
    // the two plates being welded stand almost closed along their shared edge
    const seamGu = 0.014 / Math.max(0.5, facetWidth(c.xc, k));
    const B = c.pending ? new Builder() : staticBuilders[Math.min(5, Math.floor((c.xc + 262) / 94))];
    const bevel = seamCell ? 0.045 : 0.17;
    slab(B, side, k, x0 + 0.07, x1 - 0.07, u0 + (seamCell && c.j === 1 ? seamGu : gu), u1 - (seamCell && c.j === 0 ? seamGu : gu), 0, c.h, bevel, c.color);

    if (k === 2 && !c.weld && x1 < 296) {
      const span = u1 - u0;
      slab(B, side, k, x0 + 0.07, x1 - 0.07, u1 - span * 0.1, u1 - span * 0.045, c.h - 0.02, 0.05, 0.015, TONES.accent);
    }

    const detail = !c.decal && !c.weld && width > 3.5 && x1 < 296;
    // raised sub-panels
    if (detail && r() < 0.48) {
      const count = r.int(1, 3);
      for (let s = 0; s < count; s++) {
        const lx = r.range(1.6, (x1 - x0) * 0.55);
        const sx = r.range(x0 + 0.8, x1 - 0.8 - lx);
        const lu = r.range(0.18, 0.5) * (u1 - u0);
        const su = r.range(u0 + 0.06 * (u1 - u0), u1 - lu - 0.06 * (u1 - u0));
        const shade = c.color.clone().multiplyScalar(r() < 0.5 ? r.range(0.68, 0.85) : r.range(1.02, 1.14));
        slab(B, side, k, sx, sx + lx, su, su + lu, c.h - 0.03, r.range(0.1, 0.3) + s * 0.07, 0.1, shade);
      }
    }
    // fastener rows
    if (detail && r() < 0.62) {
      const um = (u0 + u1) / 2;
      const fm = frame(c.xc, k, um, side, c.h);
      const halfL = (x1 - x0) / 2 - 0.5;
      const halfW = width / 2 - 0.45;
      const dark = c.color.clone().multiplyScalar(0.62);
      for (let px = -halfL; px <= halfL + 0.01; px += 1.55) {
        addBox(B, fm, px, 0.02, -halfW, 0.17, 0.1, 0.17, dark);
        addBox(B, fm, px, 0.02, halfW, 0.17, 0.1, 0.17, dark);
      }
    }

    // windows
    if (!c.decal && !c.weld && x1 < 270) {
      const appear = c.pending ? c.lock : 0;
      const deckColor = (key) => ((Math.floor(c.xc / 36) + key) % 4 === 0 ? COOL : WARM);
      if (k === 4) {
        windowRow(B, c, 0.3, deckColor(0), appear, 0.82);
        windowRow(B, c, 0.7, deckColor(1), appear, 0.7);
      } else if (k === 2 && width > 4 && r() < 0.5) {
        windowRow(B, c, u0 + (u1 - u0) * 0.5, deckColor(2), appear, 0.62);
      } else if (k === 6 && r() < 0.33) {
        windowRow(B, c, u0 + (u1 - u0) * 0.42, deckColor(3), appear, 0.55);
      } else if (k === 3 && r() < 0.28) {
        windowRow(B, c, 0.52, deckColor(1), appear, 0.55);
      } else if (k === 1 && r() < 0.12) {
        windowRow(B, c, u0 + (u1 - u0) * 0.6, deckColor(0), appear, 0.5);
      }
    }

    if (c.pending) {
      // a little machinery rides on incoming plates
      if (detail && r() < 0.5) {
        const fm = frame(c.xc, k, (u0 + u1) / 2, side, c.h);
        for (let i = 0; i < r.int(1, 4); i++) {
          addBox(
            B,
            fm,
            r.range(-4, 4),
            0.25,
            r.range(-width * 0.3, width * 0.3),
            r.range(0.5, 2),
            r.range(0.25, 0.7),
            r.range(0.4, 1.4),
            TONES.dark
          );
        }
      }
      // Incoming plates pass close to the lens, so their outer face carries its own
      // joinery. Own random stream: the layout above must not shift.
      if (detail) {
        const rp = makeRng(seed, 'plateFace' + pendingGeos.length);
        const fm = frame(c.xc, k, (u0 + u1) / 2, side, c.h);
        const w = Math.min(facetWidth(x0, k), facetWidth(x1, k)) * (u1 - u0);
        const halfL = (x1 - x0) / 2 - 0.42;
        const halfW = w / 2 - 0.42;
        const groove = c.color.clone().multiplyScalar(0.5);
        const rib = c.color.clone().multiplyScalar(0.8);
        const head = c.color.clone().multiplyScalar(1.18);
        for (const e of [-1, 1]) {
          addBox(B, fm, 0, 0.012, e * halfW, halfL * 2, 0.024, 0.085, groove);
          addBox(B, fm, e * halfL, 0.012, 0, 0.085, 0.024, halfW * 2, groove);
          for (let px = -halfL + 0.35; px <= halfL - 0.3; px += 0.78) addBox(B, fm, px, 0.025, e * (halfW - 0.26), 0.11, 0.07, 0.11, head);
          for (let pz = -halfW + 0.7; pz <= halfW - 0.65; pz += 0.78) addBox(B, fm, e * (halfL - 0.26), 0.025, pz, 0.11, 0.07, 0.11, head);
        }
        // lengthwise stiffener strips, broken at frames
        for (const s of [-0.46, 0.46]) {
          for (let px = -halfL + 0.9; px < halfL - 1.2; px += 3.1) {
            const len = Math.min(2.8, halfL - 0.7 - px);
            addBox(B, fm, px + len / 2, 0.045, s * halfW, len, 0.09, 0.2, rib);
          }
        }
        // access hatches with hinges and a handle
        const hz = k === 4 ? 0 : -halfW * 0.22;
        for (let i = 0; i < rp.int(1, 2); i++) {
          const hx = rp.range(-halfL + 1.6, halfL - 1.6);
          const sx = rp.range(1.1, 1.9);
          const sz = Math.min(rp.range(0.8, 1.2), halfW * 0.7);
          addBox(B, fm, hx, 0.025, hz, sx + 0.16, 0.05, sz + 0.16, groove);
          addBox(B, fm, hx, 0.055, hz, sx, 0.07, sz, c.color);
          for (const hs of [-0.32, 0.32]) addBox(B, fm, hx + hs * sx, 0.11, hz - sz / 2, 0.22, 0.07, 0.12, TONES.dark);
          addBox(B, fm, hx, 0.12, hz + sz * 0.24, 0.36, 0.06, 0.08, TONES.dark);
        }
        // pick-up points at the corners, where tugs and cranes take hold
        for (const ex of [-1, 1]) {
          for (const ez of [-1, 1]) {
            const px = ex * (halfL - 0.95);
            const pz = ez * (halfW - 0.85);
            addBox(B, fm, px, 0.035, pz, 0.62, 0.07, 0.62, TONES.dark);
            addBox(B, fm, px, 0.1, pz, 0.34, 0.08, 0.34, TONES.zinc);
            addBox(B, fm, px, 0.15, pz, 0.16, 0.05, 0.16, TONES.dark);
            addBox(B, fm, px - ex * 0.62, 0.012, pz, 0.42, 0.024, 0.12, TONES.accent);
          }
        }
        // a bank of vent slats
        const vx = rp.range(-halfL + 2, halfL - 3);
        for (let i = 0; i < 6; i++) addBox(B, fm, vx + i * 0.24, 0.025, halfW * 0.24, 0.11, 0.05, Math.min(1.1, halfW * 0.5), groove);
      }
      pendingGeos.push(B.build());
      pendingCells.push(c);
    } else {
      // dark backing closes the gaps between finished plates
      const n = normal(c.xc, k, side, (u0 + u1) / 2, _n);
      const q = ring(side, k, x0, x1, u0, u1, -0.38, n);
      backing.quad(q[0], q[1], q[2], q[3]);
    }
  }

  for (const B of staticBuilders) if (!B.empty) mesh(B.build(), M.hull, group);
  const backingMat = M.surface({ color: 0x1a1e24, metalness: 0.7, roughness: 0.6, tile: 6, micro: 1.5, side: THREE.DoubleSide });
  mesh(backing.build(false), backingMat, group);

  // These two flew in through the film camera during the module-lock shot (14.7 s and
  // 15.4 s) and smeared across the frame; they now come in close and square to the hull.
  for (const i of [42, 55]) {
    const c = pendingCells[i];
    if (c) {
      c.off = c.n.clone().multiplyScalar(9);
      c.angle *= 0.25;
    }
  }

  // incoming plates: one draw call, one matrix each
  const vertTotal = pendingGeos.reduce((s, g) => s + g.attributes.position.count, 0);
  const batch = new THREE.BatchedMesh(pendingCells.length, vertTotal, vertTotal, M.hull);
  batch.castShadow = true;
  batch.receiveShadow = true;
  batch.frustumCulled = false;
  const ids = pendingGeos.map((g) => batch.addInstance(batch.addGeometry(g)));
  const white = new THREE.Color(1, 1, 1);
  ids.forEach((id, i) => batch.setColorAt(id, pendingCells[i].tint || white));
  group.add(batch);

  // glow outline flashed when a plate locks home
  const flashMat = new THREE.MeshBasicMaterial({ color: 0xffffff, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false });
  const flash = new THREE.InstancedMesh(G.box(), flashMat, pendingCells.length * 4);
  flash.frustumCulled = false;
  const black = new THREE.Color(0, 0, 0);
  pendingCells.forEach((c, idx) => {
    const um = (c.u0 + c.u1) / 2;
    const fm = frame(c.xc, c.k, um, c.side, c.h + 0.08);
    const L = c.x1 - c.x0 - 0.3;
    const W = facetWidth(c.xc, c.k) * (c.u1 - c.u0) - 0.3;
    const edges = [
      trs([0, 0, -W / 2], [L, 0.1, 0.16]),
      trs([0, 0, W / 2], [L, 0.1, 0.16]),
      trs([-L / 2, 0, 0], [0.16, 0.1, W]),
      trs([L / 2, 0, 0], [0.16, 0.1, W]),
    ];
    edges.forEach((e, i) => {
      flash.setMatrixAt(idx * 4 + i, fm.clone().multiply(e));
      flash.setColorAt(idx * 4 + i, black);
    });
  });
  group.add(flash);

  // --- inner core -------------------------------------------------------------
  const core = new Builder();
  const CORE = 0.78;
  const shrink = (p) => p.set(p.x, p.y * CORE, p.z * CORE);
  for (const side of [1, -1]) {
    for (let k = 0; k < 9; k++) {
      for (let i = 0; i < xs.length - 1; i++) {
        const n = normal((xs[i] + xs[i + 1]) / 2, k, side, 0.5, _n);
        const q = ring(side, k, xs[i], xs[i + 1], 0, 1, 0, n).map(shrink);
        core.quad(q[0], q[1], q[2], q[3]);
      }
    }
  }
  mesh(core.build(false), M.inner, group);

  // --- skeleton and exposed machinery -----------------------------------------
  const seen = new Set();
  const once = (key) => (seen.has(key) ? false : (seen.add(key), true));
  const rs = makeRng(seed, 'skeleton');
  for (const c of pendingCells) {
    const { side, k, x0, x1, u0, u1 } = c;
    const um = (u0 + u1) / 2;
    const n = normal(c.xc, k, side, um, new THREE.Vector3());
    const at = (x, u, depth) => point(x, k, u, side).addScaledVector(n, -depth);
    for (const x of [x0, x1]) {
      if (!once(`rib|${side}|${k}|${u0}|${x.toFixed(2)}`)) continue;
      const mat = rs() < 0.3 ? M.primer : M.frame;
      innerKit.bar(mat, at(x, u0, 0.7), at(x, u1, 0.7), 0.55, 0.8, n);
      innerKit.bar(M.frame, at(x, u0, 3.4), at(x, u1, 3.4), 0.34, 0.42, n);
      const bays = 3;
      for (let b = 0; b < bays; b++) {
        const a = u0 + ((u1 - u0) * b) / bays;
        const d = u0 + ((u1 - u0) * (b + 1)) / bays;
        innerKit.beam(M.frame, at(x, a, 0.9), at(x, (a + d) / 2, 3.3), 0.13, 5);
        innerKit.beam(M.frame, at(x, (a + d) / 2, 3.3), at(x, d, 0.9), 0.13, 5);
      }
      for (const u of [u0, u1]) innerKit.box(M.hullTrim, at(x, u, 0.7), [1, 1, 1]);
    }
    // mid frame
    innerKit.bar(M.frame, at(c.xc, u0, 0.9), at(c.xc, u1, 0.9), 0.24, 0.4, n);
    for (const u of [u0, (u0 + u1) / 2, u1]) {
      if (!once(`str|${side}|${k}|${u.toFixed(3)}|${c.i}`)) continue;
      innerKit.bar(rs() < 0.18 ? M.primer : M.frame, at(x0, u, 0.5), at(x1, u, 0.5), 0.28, 0.3, n);
    }
    if (rs() < 0.5) innerKit.beam(M.frame, at(x0, u0, 0.9), at(x1, u1, 0.9), 0.12, 5);
    // pipe runs
    for (let p = 0; p < rs.int(1, 3); p++) {
      const u = rs.range(u0, u1);
      const depth = rs.range(1.6, 4.2);
      const radius = rs.range(0.16, 0.55);
      const mat = rs.pick([M.copper, M.hullTrim, M.hullTrim, M.white, M.hullDark]);
      innerKit.beam(mat, at(x0, u, depth), at(x1, u, depth), radius, 10);
      for (let x = x0 + 1; x < x1; x += rs.range(2.5, 5))
        innerKit.beam(M.hullDark, at(x, u, depth), at(x + 0.35, u, depth), radius * 1.45, 10);
    }
    // tanks, cabinets, deck slabs standing on the core
    const depth = Math.max(4, Math.min(7.5, point(c.xc, k, um, side).distanceTo(shrink(point(c.xc, k, um, side)))));
    for (let q = 0; q < rs.int(2, 5); q++) {
      const x = rs.range(x0 + 1, x1 - 1);
      const u = rs.range(u0, u1);
      const fm = frame(x, k, u, side, -depth + 0.3);
      innerKit.push(fm);
      const kind = rs();
      if (kind < 0.5) {
        const sx = rs.range(1, 4);
        const sy = rs.range(0.6, 2.2);
        innerKit.chamfer(rs.pick([M.hullTrim, M.hullDark, M.frame, M.steel]), [0, sy / 2, 0], [sx, sy, rs.range(0.8, 3)]);
        if (rs() < 0.5) innerKit.box(M.accent, [0, sy + 0.08, 0], [sx * 0.6, 0.16, 0.3]);
      } else if (kind < 0.75) {
        const len = rs.range(2.5, 6);
        const rad = rs.range(0.6, 1.4);
        const mat = rs.pick([M.foil, M.white, M.copper, M.hullLight]);
        innerKit.beam(mat, [-len / 2, rad, 0], [len / 2, rad, 0], rad, 14);
        innerKit.sphere(mat, [-len / 2, rad, 0], rad, null, 14, 8);
        innerKit.sphere(mat, [len / 2, rad, 0], rad, null, 14, 8);
        innerKit.torus(M.hullDark, [0, rad, 0], rad * 1.03, 0.12, [0, Math.PI / 2, 0], null, 20);
      } else {
        innerKit.sphere(rs() < 0.5 ? M.foil : M.hullLight, [0, 1.2, 0], rs.range(0.7, 1.5), null, 16, 10);
        innerKit.beam(M.copper, [0, 0, 0], [rs.range(-3, 3), 3, rs.range(-2, 2)], 0.14, 6);
      }
      innerKit.pop();
    }
    // work lights inside the open bays
    if (rs() < 0.5) {
      const p = at(rs.range(x0, x1), rs.range(u0, u1), rs.range(1.8, 3.6));
      const warm = rs() < 0.75 ? WARM : COOL;
      lightKit.box(M.work, p, [0.9, 0.18, 0.4], null, { color: warm.clone(), lamp: [null, rs(), 0, 1] });
    }
  }
  // deck floors glimpsed through the openings
  for (const [x0, x1] of [
    [-135, 30],
    [50, 155],
    [-255, -210],
  ]) {
    for (let x = x0; x < x1; x += 11) {
      const s = station(x + 5);
      for (const f of [0.55, 0.25, -0.1, -0.45]) {
        const y = f >= 0 ? f * s.T : f * s.B;
        innerKit.box(M.steelDark, [x + 5.5, y, 0], [10.6, 0.35, s.W * 1.52 * (f > 0.4 ? 0.8 : 1)]);
        for (let z = -s.W * 0.6; z <= s.W * 0.6; z += 8) {
          innerKit.box(M.frame, [x, y + 1.6, z * (f > 0.4 ? 0.8 : 1)], [0.3, 3.2, 0.3]);
        }
      }
    }
  }

  // --- greebles on finished plating --------------------------------------------
  const rg = makeRng(seed, 'greeble');
  const greebleMats = [M.hullTrim, M.hullTrim, M.hullDark, M.frame, M.hullLight, M.steel];
  for (const c of cells) {
    if (c.pending || c.decal || c.weld || c.x1 > 268) continue;
    const { side, k, x0, x1, u0, u1 } = c;
    const len = x1 - x0;
    const width = facetWidth(c.xc, k) * (u1 - u0);
    const local = (fx, fu, extra = 0) => frame(x0 + fx * len, k, u0 + fu * (u1 - u0), side, c.h + extra);

    if (k === 3 || k === 5) {
      // densely packed trench ledges
      for (let i = 0; i < rg.int(7, 13); i++) {
        hullKit.push(local(rg.range(0.06, 0.94), rg.range(0.14, 0.86)));
        const sx = rg.range(0.5, 2.6);
        const sy = rg.range(0.25, 1.3);
        const sz = rg.range(0.4, Math.min(2.2, width * 0.35));
        const kind = rg();
        if (kind < 0.62) hullKit.chamfer(rg.pick(greebleMats), [0, sy / 2, 0], [sx, sy, sz]);
        else if (kind < 0.8) hullKit.add(G.cyl(12), rg.pick(greebleMats), trs([0, sy / 2, 0], [sz * 0.4, sy, sz * 0.4]));
        else {
          hullKit.beam(M.copper, [-sx, sy * 0.5, 0], [sx, sy * 0.5, 0], 0.16, 8);
          hullKit.box(M.hullDark, [-sx, sy * 0.25, 0], [0.35, sy * 0.6, 0.5]);
          hullKit.box(M.hullDark, [sx, sy * 0.25, 0], [0.35, sy * 0.6, 0.5]);
        }
        hullKit.pop();
      }
      for (let p = 0; p < 3; p++) {
        const fu = 0.2 + p * 0.28 + rg.range(-0.05, 0.05);
        const a = surf(x0 + 0.15, k, u0 + fu * (u1 - u0), side, c.h + 0.3 + p * 0.1);
        const b = surf(x1 - 0.15, k, u0 + fu * (u1 - u0), side, c.h + 0.3 + p * 0.1);
        hullKit.beam(rg() < 0.35 ? M.copper : M.hullTrim, a, b, rg.range(0.09, 0.26), 8);
      }
    } else if (k === 0) {
      // dorsal deck furniture
      for (let i = 0; i < rg.int(2, 6); i++) {
        hullKit.push(local(rg.range(0.08, 0.92), rg.range(0.12, 0.88)));
        const kind = rg();
        if (kind < 0.35) {
          const sy = rg.range(0.3, 1.6);
          hullKit.chamfer(rg.pick(greebleMats), [0, sy / 2, 0], [rg.range(0.8, 3.4), sy, rg.range(0.8, 2.8)]);
        } else if (kind < 0.55) {
          const rad = rg.range(0.5, 1.3);
          hullKit.add(G.cyl(18), M.hullTrim, trs([0, 0.12, 0], [rad, 0.24, rad]));
          hullKit.torus(M.hullDark, [0, 0.28, 0], rad * 0.7, 0.07, [Math.PI / 2, 0, 0], null, 20);
        } else if (kind < 0.7) {
          const h = rg.range(2, 6.5);
          hullKit.beam(M.frame, [0, 0, 0], [0, h, 0], 0.07, 5);
          hullKit.box(M.hullDark, [0, 0.25, 0], [0.6, 0.5, 0.6]);
          hullKit.beam(M.frame, [-0.5, h * 0.7, 0], [0.5, h * 0.7, 0], 0.04, 4);
          if (rg() < 0.35)
            lightKit.push(hullKit.top).sphere(M.nav, [0, h + 0.12, 0], 0.14, { color: new THREE.Color(1, 0.15, 0.08), lamp: [c.xc, rg(), 0, 2] }, 8, 6).pop();
        } else if (kind < 0.82) {
          const rad = rg.range(0.8, 1.8);
          hullKit.dome(rg() < 0.5 ? M.hullLight : M.foil, [0, 0, 0], rad);
          hullKit.torus(M.hullDark, [0, 0.05, 0], rad, 0.14, [Math.PI / 2, 0, 0], null, 24);
        } else {
          for (let s = 0; s < 6; s++) hullKit.box(M.hullDark, [-1.5 + s * 0.6, 0.2, 0], [0.24, 0.4, 2.2]);
        }
        hullKit.pop();
      }
      // handrail along the deck
      if (c.j === 1 && rg() < 0.6) {
        const u = u0 + 0.9 * (u1 - u0);
        for (let x = x0 + 0.5; x < x1; x += 2)
          hullKit.beam(M.frame, surf(x, k, u, side, c.h), surf(x, k, u, side, c.h + 1.05), 0.045, 5);
        hullKit.beam(M.frame, surf(x0, k, u, side, c.h + 1.05), surf(x1, k, u, side, c.h + 1.05), 0.055, 5);
      }
    } else {
      const count = k === 4 ? rg.int(0, 1) : rg.int(0, 3);
      for (let i = 0; i < count; i++) {
        hullKit.push(local(rg.range(0.08, 0.92), rg.range(0.12, 0.88)));
        const kind = rg();
        if (kind < 0.45) {
          const sy = rg.range(0.2, 0.7);
          hullKit.chamfer(rg.pick(greebleMats), [0, sy / 2, 0], [rg.range(0.6, 2.6), sy, rg.range(0.5, 1.6)]);
        } else if (kind < 0.65) {
          const rad = rg.range(0.45, 0.95);
          hullKit.add(G.cyl(16), M.hullTrim, trs([0, 0.1, 0], [rad, 0.2, rad]));
          hullKit.add(G.cyl(10), M.hullDark, trs([0, 0.22, 0], [rad * 0.45, 0.14, rad * 0.45]));
        } else if (kind < 0.85) {
          for (let s = 0; s < 5; s++) hullKit.box(M.hullDark, [-1 + s * 0.5, 0.14, 0], [0.2, 0.28, 1.4]);
        } else {
          // ladder rungs
          for (let s = 0; s < 8; s++) hullKit.box(M.frame, [0, 0.25, -1.6 + s * 0.46], [0.8, 0.08, 0.08]);
          hullKit.box(M.frame, [-0.42, 0.13, 0], [0.08, 0.26, 3.5]);
          hullKit.box(M.frame, [0.42, 0.13, 0], [0.08, 0.26, 3.5]);
        }
        hullKit.pop();
      }
    }
  }

  // raised armour bands along the main edges give the silhouette its layers
  const rb = makeRng(seed, 'bands');
  for (const side of [1, -1]) {
    for (const [k, u, w, h] of [
      [1, 0.0, 1.5, 0.9],
      [3, 0.99, 1.1, 1.1],
      [5, 0.01, 1.1, 1.1],
      [7, 0.0, 1.3, 0.8],
    ]) {
      for (let x = -258; x < 270; x += 9) {
        const c = cellAt(side, k, x + 4.5, u);
        const c1 = cellAt(side, k, x + 0.5, u);
        const c2 = cellAt(side, k, x + 8.5, u);
        if (c.pending || c1.pending || c2.pending || c.decal || (c.weld && k === 1)) continue;
        if (rb() < 0.12) continue;
        const fm = frame(x + 4.5, k, u, side, 0.3);
        hullKit.push(fm);
        const mat = rb() < 0.07 ? M.accent : rb() < 0.6 ? M.hullTrim : M.hullLight;
        hullKit.chamfer(mat, [0, h / 2, 0], [8.5, h, w]);
        if (rb() < 0.5) hullKit.chamfer(M.hullDark, [rb.range(-2.5, 2.5), h + 0.12, 0], [rb.range(1, 3), 0.28, w * 0.6]);
        hullKit.pop();
      }
    }
  }

  // --- RCS blocks, airlocks ----------------------------------------------------
  for (const side of [1, -1]) {
    for (const x of [232, -236]) {
      for (const [k, u] of [
        [2, 0.5],
        [6, 0.5],
      ]) {
        const c = cellAt(side, k, x, u);
        if (c.pending) continue;
        hullKit.push(frame(x, k, u, side, c.h));
        hullKit.chamfer(M.hullTrim, [0, 0.8, 0], [4.2, 1.6, 4]);
        hullKit.chamfer(M.hullDark, [0, 1.8, 0], [3, 0.5, 2.8]);
        for (const [dx, dz] of [
          [-1, -0.9],
          [1, -0.9],
          [-1, 0.9],
          [1, 0.9],
        ]) {
          hullKit.add(G.cone(0.55, 14), M.nozzle, trs([dx, 2.5, dz], [0.62, 1, 0.62], [Math.PI, 0, 0]));
          hullKit.add(G.cyl(14), M.rubber, trs([dx, 2.98, dz], [0.46, 0.06, 0.46]));
        }
        hullKit.pop();
      }
    }
    for (const x of [-96, 96, 172]) {
      const c = cellAt(side, 4, x, 0.5);
      if (c.pending) continue;
      hullKit.push(frame(x, 4, 0.5, side, c.h));
      hullKit.add(G.cyl(28), M.hullTrim, trs([0, 0.5, 0], [2.7, 1, 2.7]));
      hullKit.torus(M.accent, [0, 1.05, 0], 2.35, 0.22, [Math.PI / 2, 0, 0], null, 36);
      hullKit.add(G.cyl(28), M.hullDark, trs([0, 1.05, 0], [1.9, 0.2, 1.9]));
      hullKit.box(M.hullTrim, [0, 1.22, 0], [3, 0.16, 0.3]);
      hullKit.box(M.hullTrim, [0, 1.22, 0], [0.3, 0.16, 3]);
      lightKit.push(hullKit.top);
      for (let a = 0; a < 6; a++) {
        const t = (a / 6) * Math.PI * 2;
        lightKit.box(M.strip, [Math.cos(t) * 2.95, 0.8, Math.sin(t) * 2.95], [0.3, 0.2, 0.3], null, {
          color: WARM.clone(),
          lamp: [x, (a + 1) / 8, 0, 0],
        });
      }
      lightKit.pop();
      hullKit.pop();
    }
  }

  // --- light strips along the edges ---------------------------------------------
  const rl = makeRng(seed, 'strips');
  for (const side of [1, -1]) {
    for (const [k, u, every] of [
      [4, 0.02, 7],
      [4, 0.98, 7],
      [1, 0.03, 13],
      [7, 0.04, 15],
    ]) {
      for (let x = -246; x < 262; x += every) {
        const c = cellAt(side, k, x, u);
        if (c.decal || c.weld) continue;
        const off = k === 4 ? c.h + 0.1 : 1.36;
        const a = surf(x, k, u, side, off);
        const b = surf(x + every * 0.55, k, u, side, off);
        lightKit.bar(M.strip, a, b, 0.26, 0.16, normal(x, k, side, u, _n), {
          color: CYAN.clone().multiplyScalar(rl.range(0.75, 1)),
          lamp: [x, rl(), c.pending ? c.lock : 0, 0],
        });
      }
    }
  }
  // running lights
  const navLight = (x, k, u, side, color, size = 0.7, mode = 1) =>
    lightKit.sphere(M.nav, surf(x, k, u, side, 1.8), size, { color, lamp: [x, rl(), 0, mode] }, 12, 8);
  for (const x of [-200, -60, 100, 236]) {
    navLight(x, 4, 0.5, 1, new THREE.Color(0.05, 1, 0.25));
    navLight(x, 4, 0.5, -1, new THREE.Color(1, 0.05, 0.03));
  }
  navLight(298, 0, 0.1, 1, new THREE.Color(1, 1, 1), 0.9, 2);
  navLight(-258, 0, 0.9, 1, new THREE.Color(1, 1, 1), 0.9, 2);
  navLight(-258, 0, 0.9, -1, new THREE.Color(1, 1, 1), 0.9, 2);

  // --- bow tip --------------------------------------------------------------------
  const tip = station(300);
  hullKit.chamfer(M.hullTrim, [300.6, 0, 0], [2.4, tip.T + tip.B, tip.W * 1.8]);
  hullKit.beam(M.frame, [300, 1, 0], [318, 1, 0], 0.28, 8);
  hullKit.beam(M.frame, [300, -2, 2], [310, -2, 2], 0.14, 6);
  hullKit.beam(M.frame, [300, -2, -2], [310, -2, -2], 0.14, 6);
  for (const x of [305, 309, 313]) hullKit.torus(M.hullTrim, [x, 1, 0], 1.0, 0.1, [0, Math.PI / 2, 0], null, 16);

  hullKit.build(group, { name: 'hullGreebles' });
  innerKit.build(group, { name: 'hullInner' });
  lightKit.build(group, { name: 'hullLights' });

  // --- painted markings -----------------------------------------------------------
  const decals = createDecals(atlas);
  for (const side of [1, -1]) {
    const nameW = 64;
    const um = facetWidth(120, 2);
    const nh = nameW / atlas.rects.name.aspect;
    const du = Math.min(0.9, nh / um) / 2;
    decals.onHull(side, 2, 88, 88 + nameW, 0.5 - du, 0.5 + du, 'name', 0.49);
    decals.onHull(side, 2, 70, 80, 0.5 - 5 / um, 0.5 + 5 / um, 'emblem', 0.49);
    decals.onHull(side, 2, -208, -176, 0.5 - 4 / facetWidth(-192, 2), 0.5 + 4 / facetWidth(-192, 2), 'registry', 0.49);
    // stencils scattered on finished plates
    const rd = makeRng(seed, 'stencil' + side);
    let placed = 0;
    for (let tries = 0; tries < 400 && placed < 46; tries++) {
      const c = cells[rd.int(0, cells.length - 1)];
      if (c.side !== side || c.pending || c.decal || c.weld || c.k === 3 || c.k === 5 || c.x1 > 260) continue;
      const name = rd.pick(['caution', 'nostep', 'arrow', 'lines', 'hazard', 'chevrons', 'airlock', 'hazard']);
      const rect = atlas.rects[name];
      const width = facetWidth(c.xc, c.k);
      const h = name === 'hazard' || name === 'chevrons' ? 0.8 : rd.range(1.1, 2);
      const w = Math.min(c.x1 - c.x0 - 1.4, h * rect.aspect);
      const x = rd.range(c.x0 + 0.6, c.x1 - 0.6 - w);
      const hu = (w / rect.aspect) / width;
      const u = rd.range(c.u0 + 0.05, Math.max(c.u0 + 0.06, c.u1 - hu - 0.05));
      // sits above the tallest sub-panel
      decals.onHull(side, c.k, x, x + w, u, u + hu, name, c.h + 0.47);
      placed++;
    }
  }
  group.add(decals.build());

  // --- assembly animation -----------------------------------------------------
  const tugSlots = pendingCells.map((c, i) => [c, i]).filter(([c]) => c.tug);
  const m = new THREE.Matrix4();
  const mt = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const pos = new THREE.Vector3();
  const off = new THREE.Vector3();
  const scl = new THREE.Vector3();
  const fc = new THREE.Color();

  // Pose of an incoming plate at assembly p: returns progress 0..1.
  function plateOffset(c, p, outOff, outQ) {
    const t = clamp((p - c.start) / c.dur);
    if (t < 0.8) {
      const a = easeInOut(t / 0.8);
      outOff.copy(c.n).multiplyScalar(3.4).multiplyScalar(a).addScaledVector(c.off, 1 - a);
      outQ.setFromAxisAngle(c.axis, c.angle * (1 - a));
    } else {
      // final push straight down the surface normal
      const v = (t - 0.8) / 0.2;
      outOff.copy(c.n).multiplyScalar(3.4 * (1 - v * v * v));
      outQ.identity();
    }
    return t;
  }

  function setAssembly(p) {
    pendingCells.forEach((c, i) => {
      const t = plateOffset(c, p, off, q);
      const visible = c.staged || t > 0;
      batch.setVisibleAt(ids[i], visible);
      if (c.tint) batch.setColorAt(ids[i], fc.copy(c.tint).lerp(white, smooth(c.lock + 0.005, c.lock + 0.065, p)));
      if (visible) {
        const s = c.staged ? 1 : smooth(0, 0.16, t);
        scl.set(s, s, s);
        // rotate/scale about the plate centre
        pos.copy(c.center).multiplyScalar(s).applyQuaternion(q).multiplyScalar(-1).add(c.center).add(off);
        m.compose(pos, q, scl);
        batch.setMatrixAt(ids[i], m);
      }
      let k = 0;
      if (p >= c.lock) k = Math.exp(-(p - c.lock) / 0.022) * (1 - smooth(0.965, 0.995, p));
      if (k < 0.004) k = 0;
      fc.setRGB(5.5 * k, 2.6 * k, 0.8 * k);
      for (let e = 0; e < 4; e++) flash.setColorAt(i * 4 + e, fc);
    });
    flash.instanceColor.needsUpdate = true;
  }

  const assemblyEvents = pendingCells
    .filter((c, i) => i % 7 === 0)
    .map((c) => ({ p: c.lock, position: c.center.clone(), strength: 0.25 + 0.2 * ((c.x1 - c.x0) / 14) }));

  return {
    group,
    cells,
    cellAt,
    pendingCells,
    tugSlots,
    plateOffset,
    setAssembly,
    assemblyEvents,
    decals: createDecals,
  };
}

// Collects textured quads from the decal atlas into one mesh.
export function createDecals(atlas) {
  const pos = [];
  const nrm = [];
  const uv = [];
  const quad = (a, b, c, d, n, ua, ub, uc, ud) => {
    for (const [p, t] of [
      [a, ua],
      [b, ub],
      [c, uc],
      [a, ua],
      [c, uc],
      [d, ud],
    ]) {
      pos.push(p.x, p.y, p.z);
      nrm.push(n.x, n.y, n.z);
      uv.push(t[0], t[1]);
    }
  };
  return {
    // quad strip following the loft. uTop < uBot in facet coordinates.
    onHull(side, k, x0, x1, uTop, uBot, name, offset) {
      const R = atlas.rects[name];
      const steps = Math.max(1, Math.round((x1 - x0) / 4));
      for (let i = 0; i < steps; i++) {
        const xa = x0 + ((x1 - x0) * i) / steps;
        const xb = x0 + ((x1 - x0) * (i + 1)) / steps;
        // reading direction is +x on starboard, -x on port
        const left = side > 0 ? xa : xb;
        const right = side > 0 ? xb : xa;
        const tu = (x) => {
          const f = side > 0 ? (x - x0) / (x1 - x0) : (x1 - x) / (x1 - x0);
          return R.u0 + (R.u1 - R.u0) * f;
        };
        const n = normal((xa + xb) / 2, k, side, (uTop + uBot) / 2, new THREE.Vector3());
        quad(
          surf(left, k, uBot, side, offset),
          surf(right, k, uBot, side, offset),
          surf(right, k, uTop, side, offset),
          surf(left, k, uTop, side, offset),
          n,
          [tu(left), R.v1],
          [tu(right), R.v1],
          [tu(right), R.v0],
          [tu(left), R.v0]
        );
      }
      return this;
    },
    // flat quad: matrix places a unit XY plane facing +Z
    flat(matrix, w, h, name) {
      const R = atlas.rects[name];
      const p = (x, y) => new THREE.Vector3(x * w, y * h, 0).applyMatrix4(matrix);
      const n = new THREE.Vector3(0, 0, 1).transformDirection(matrix);
      quad(p(-0.5, -0.5), p(0.5, -0.5), p(0.5, 0.5), p(-0.5, 0.5), n, [R.u0, R.v1], [R.u1, R.v1], [R.u1, R.v0], [R.u0, R.v0]);
      return this;
    },
    build() {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.computeBoundingSphere();
      const m = new THREE.MeshStandardMaterial({
        map: atlas.texture,
        transparent: true,
        depthWrite: false,
        metalness: 0.2,
        roughness: 0.55,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      });
      const out = new THREE.Mesh(g, m);
      out.receiveShadow = true;
      return out;
    },
  };
}
