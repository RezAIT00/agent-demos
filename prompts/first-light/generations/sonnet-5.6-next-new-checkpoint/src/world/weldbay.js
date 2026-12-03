// The wider weld bay: what the camera sees as it lifts away from the torch.
// Layered plating, rivet lines, grilles, hatches, conduits, handrails, painted
// markings, and portable equipment that is cleared away before launch.
import * as THREE from 'three';
import { Kit, G } from './kit.js';
import { trs, V, makeRng } from './util.js';
import { frame, facetWidth } from './loft.js';
import { WELD, createDecals } from './hull.js';
import { WARM, COOL, AMBER } from './materials.js';

const H = WELD.h; // height of the weld-bay plates above the loft
const X0 = 17.6;
const X1 = 54.4;

export function createWeldBay({ materials: M, atlas, seed, ship }) {
  const r = makeRng(seed, 'weldbay');
  const group = new THREE.Group();
  group.name = 'weldBayWide';
  ship.add(group);

  const kit = new Kit(); // stays on the hull
  const gear = new Kit(); // portable, gone before launch
  const lamps = new Kit();
  const gearLamps = new Kit();
  const decals = createDecals(atlas);

  const W = facetWidth(WELD.x, 1);
  // surface frame at ship x, `w` metres down-slope from the seam, on the main facet
  const at = (x, w, h = H) => frame(x, 1, 0.5 + w / W, 1, h);
  // keep clear of the close-up patch built by weld.js
  const inPatch = (x, w, mx = 0, mw = 0) => Math.abs(x - WELD.x) < 6.2 + mx && Math.abs(w) < 2.6 + mw;

  const plates = [M.hullTrim, M.hullTrim, M.hullLight, M.steel, M.hullDark];

  // ------------------------------------------------------------- layered plating
  // rows of thin doubler plates with their own fastener lines
  const lanes = [-8.4, -6.5, -4.7, -2.9, 2.9, 4.6, 6.4, 8.2];
  for (const lane of lanes) {
    let x = X0 + r.range(0, 1.5);
    while (x < X1 - 1) {
      const len = r.range(1.1, 3.6);
      const wid = r.range(0.7, 1.45);
      if (x + len < X1 && r() < 0.72) {
        const cx = x + len / 2;
        const cw = lane + r.range(-0.2, 0.2);
        const th = r.range(0.03, 0.075);
        const mat = r.pick(plates);
        kit.push(at(cx, cw));
        kit.add(G.rounded(+len.toFixed(1), 0.09, +wid.toFixed(1), 0.028, 1), mat, trs([0, th - 0.045, 0]));
        const nx = Math.max(2, Math.round(len / 0.16));
        for (let i = 0; i <= nx; i++) {
          const px = -len / 2 + 0.09 + (i * (len - 0.18)) / nx;
          for (const s of [-1, 1]) kit.add(G.cyl(8), M.steel, trs([px, th + 0.004, s * (wid / 2 - 0.08)], [0.017, 0.01, 0.017]));
        }
        const kind = r();
        if (kind < 0.2) {
          // louvred vent
          kit.box(M.rubber, [0, th + 0.002, 0], [len * 0.6, 0.012, wid * 0.55]);
          const n = Math.floor((len * 0.6) / 0.11);
          for (let i = 0; i < n; i++) kit.box(M.hullTrim, [-len * 0.3 + 0.07 + i * 0.11, th + 0.022, 0], [0.045, 0.028, wid * 0.52], [0, 0, -0.45]);
        } else if (kind < 0.36) {
          // round access port
          const rad = Math.min(wid * 0.36, 0.42);
          kit.add(G.cyl(32), M.hullLight, trs([0, th + 0.02, 0], [rad, 0.04, rad]));
          kit.torus(M.hullDark, [0, th + 0.045, 0], rad * 0.72, 0.022, [Math.PI / 2, 0, 0], null, 36);
          for (let i = 0; i < 10; i++) {
            const a = (i / 10) * Math.PI * 2;
            kit.add(G.cyl(6), M.steel, trs([Math.cos(a) * rad * 0.87, th + 0.05, Math.sin(a) * rad * 0.87], [0.02, 0.024, 0.02]));
          }
        } else if (kind < 0.52) {
          // equipment cover with a recessed handle
          kit.add(G.rounded(0.7, 0.12, 0.46, 0.035, 2), r.pick([M.hullDark, M.white, M.steel]), trs([r.range(-len * 0.2, len * 0.2), th + 0.05, 0]));
          kit.beam(M.rubber, [-0.18, th + 0.13, 0.08], [0.18, th + 0.13, 0.08], 0.018, 8);
        } else if (kind < 0.6) {
          kit.box(M.accent, [0, th + 0.004, 0], [len * 0.85, 0.006, 0.07]);
        }
        kit.pop();
      }
      x += len + r.range(0.12, 0.7);
    }
  }

  // seams between plating courses
  for (const w of [-7.45, -5.6, -3.8, 3.75, 5.5, 7.3]) {
    for (let x = X0; x < X1; x += 2.4) {
      kit.push(at(x + 1.2, w));
      kit.box(M.rubber, [0, 0.003, 0], [2.4, 0.008, 0.022]);
      kit.pop();
    }
  }
  for (let x = X0 + 1.3; x < X1; x += 2.75) {
    for (const w of [-5.9, 5.9]) {
      kit.push(at(x, w));
      kit.box(M.rubber, [0, 0.003, 0], [0.022, 0.008, 6.4]);
      kit.pop();
    }
  }

  // loose hardware: bolts, studs, clips, offcuts
  for (let i = 0; i < 1100; i++) {
    const x = r.range(X0, X1);
    const w = r.range(-8.8, 8.8);
    if (inPatch(x, w)) continue;
    kit.push(at(x, w));
    const kind = r();
    if (kind < 0.55) kit.add(G.cyl(6), M.steel, trs([0, 0.015, 0], [0.022, 0.03, 0.022]));
    else if (kind < 0.85) kit.chamfer(r.pick([M.hullTrim, M.hullLight, M.steel]), [0, 0.018, 0], [r.range(0.05, 0.3), 0.036, r.range(0.04, 0.14)]);
    else kit.add(G.cyl(12), M.hullTrim, trs([0, 0.025, 0], [r.range(0.03, 0.08), 0.05, r.range(0.03, 0.08)]));
    kit.pop();
  }

  // ------------------------------------------------------------- conduits
  const run = (w, radius, mat, lift = radius + 0.04, from = X0, to = X1) => {
    const step = 1.5;
    for (let x = from; x < to - 0.01; x += step) {
      const a = V().setFromMatrixPosition(at(x, w, H + lift));
      const b = V().setFromMatrixPosition(at(Math.min(to, x + step), w, H + lift));
      kit.beam(mat, a, b, radius, 12);
      kit.push(at(x, w));
      kit.chamfer(M.hullDark, [0, lift * 0.5, 0], [0.12, lift, radius * 2.6]);
      kit.torus(M.steel, [0, lift, 0], radius * 1.12, radius * 0.22, [0, Math.PI / 2, 0], null, 20);
      kit.pop();
    }
  };
  run(-5.15, 0.085, M.copper);
  run(-5.4, 0.055, M.rubber);
  run(5.05, 0.12, M.hullLight);
  run(5.38, 0.05, M.copper);
  run(-8.9, 0.16, M.hullTrim);
  // junction cabinets where the runs break
  for (const [x, w] of [
    [22, -5.25],
    [34, 5.2],
    [49, -5.25],
    [52, 5.2],
  ]) {
    kit.push(at(x, w));
    kit.add(G.rounded(0.9, 0.34, 0.62, 0.05, 2), M.hullDark, trs([0, 0.17, 0]));
    kit.add(G.rounded(0.7, 0.05, 0.46, 0.015, 1), M.hullLight, trs([0, 0.36, 0]));
    kit.box(M.accent, [-0.34, 0.39, 0], [0.05, 0.014, 0.42]);
    lamps.push(kit.top);
    lamps.add(G.sphere(8, 6), M.nav, trs([0.26, 0.4, 0.14], [0.026, 0.02, 0.026]), { color: COOL.clone(), lamp: [x, r(), 0, 1] });
    lamps.pop();
    kit.pop();
  }

  // ------------------------------------------------------------- handrails and deck lamps
  for (const w of [-7.9, 8.55]) {
    for (let x = X0; x <= X1; x += 1.85) {
      const base = V().setFromMatrixPosition(at(x, w, H));
      const top = V().setFromMatrixPosition(at(x, w, H + 1.05));
      kit.beam(M.steel, base, top, 0.032, 8);
      kit.sphere(M.hullDark, base, 0.07, null, 8, 6);
      if (x + 1.85 <= X1) {
        for (const h of [0.56, 1.05]) {
          kit.beam(M.steel, V().setFromMatrixPosition(at(x, w, H + h)), V().setFromMatrixPosition(at(x + 1.85, w, H + h)), 0.026, 8);
        }
      }
    }
  }
  // small guide lamps set into the deck give the dark close-up its depth
  for (const w of [-3.55, 3.45]) {
    for (let x = X0 + 0.6; x < X1; x += 1.9) {
      kit.push(at(x, w));
      kit.add(G.cyl(14), M.hullDark, trs([0, 0.025, 0], [0.085, 0.05, 0.085]));
      lamps.push(kit.top);
      lamps.add(G.sphere(10, 6), M.nav, trs([0, 0.052, 0], [0.042, 0.02, 0.042]), { color: AMBER.clone().multiplyScalar(0.5), lamp: [x, r(), 0, 1] });
      lamps.pop();
      kit.pop();
    }
  }

  // ------------------------------------------------------------- portable equipment
  const floodStand = (x, w, face) => {
    gear.push(at(x, w).multiply(trs([0, 0, 0], null, [0, face, 0])));
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      gear.beam(M.steel, [Math.cos(a) * 0.6, 0.03, Math.sin(a) * 0.6], [0, 0.85, 0], 0.035, 8);
      gear.add(G.cyl(10), M.rubber, trs([Math.cos(a) * 0.6, 0.03, Math.sin(a) * 0.6], [0.08, 0.05, 0.08]));
    }
    gear.beam(M.steel, [0, 0.7, 0], [0, 2.15, 0], 0.045, 10);
    gear.chamfer(M.ochre, [0, 0.74, 0], [0.22, 0.18, 0.22]);
    gear.beam(M.hullDark, [-0.55, 2.15, 0], [0.55, 2.15, 0], 0.04, 8);
    gearLamps.push(gear.top);
    for (const sx of [-0.42, 0.42]) {
      gear.add(G.rounded(0.46, 0.32, 0.2, 0.04, 2), M.ochre, trs([sx, 2.15, 0.06], null, [0.45, 0, 0]));
      gear.add(G.rounded(0.4, 0.26, 0.04, 0.015, 1), M.hullDark, trs([sx, 2.105, 0.15], null, [0.45, 0, 0]));
      gearLamps.add(G.box(), M.work, trs([sx, 2.093, 0.173], [0.32, 0.19, 0.012], [0.45, 0, 0]), { color: new THREE.Color(0.85, 0.92, 1), lamp: [x, r(), 0, 1] });
    }
    gearLamps.pop();
    gear.pop();
  };
  floodStand(30.5, -6.4, 0.5);
  floodStand(43.0, 6.7, 2.6);
  floodStand(22.0, 5.9, 1.9);
  floodStand(51.0, -6.6, -0.4);

  const crate = (x, w, sx, sy, sz, mat, turn) => {
    gear.push(at(x, w).multiply(trs([0, 0, 0], null, [0, turn, 0])));
    gear.add(G.rounded(sx, sy, sz, 0.05, 2), mat, trs([0, sy / 2 + 0.04, 0]));
    for (const s of [-1, 1]) {
      gear.box(M.steel, [s * (sx / 2 - 0.09), sy / 2 + 0.04, 0], [0.05, sy + 0.02, sz + 0.02]);
      gear.box(M.rubber, [s * (sx / 2 - 0.12), 0.025, 0], [0.14, 0.05, sz * 0.9]);
      gear.beam(M.steel, [s * 0.12 - 0.07, sy + 0.1, 0], [s * 0.12 + 0.07, sy + 0.1, 0], 0.016, 6);
    }
    for (const dx of [-0.18, 0.18]) gear.box(M.steel, [dx, sy * 0.72, sz / 2 + 0.012], [0.09, 0.06, 0.03]);
    gear.box(M.hullLight, [0, sy * 0.42, sz / 2 + 0.006], [sx * 0.34, sy * 0.2, 0.012]);
    gear.box(M.rubber, [0, sy * 0.72 + 0.04, 0], [sx + 0.006, 0.014, sz + 0.006]);
    for (const cx of [-1, 1])
      for (const cz of [-1, 1])
        for (const cy of [0.08, sy]) gear.chamfer(M.steel, [cx * (sx / 2 - 0.035), cy, cz * (sz / 2 - 0.035)], [0.11, 0.11, 0.11]);
    gear.pop();
  };
  crate(43.6, -3.1, 1.1, 0.5, 0.7, M.ochre, 0.3);
  crate(44.2, -4.3, 0.7, 0.4, 0.5, M.hullDark, -0.4);
  crate(28.4, -4.2, 1.2, 0.55, 0.75, M.hullLight, 0.1);
  crate(27.2, 3.0, 0.9, 0.45, 0.6, M.ochre, -0.8);
  crate(49.5, 3.6, 1.3, 0.62, 0.8, M.hullLight, 0.2);
  crate(25.5, -6.9, 0.8, 0.8, 0.8, M.red, 0.5);

  // gas bottle racks
  for (const [x, w] of [
    [24.5, 3.9],
    [47.8, -3.9],
  ]) {
    gear.push(at(x, w));
    gear.box(M.hullDark, [0, 0.05, 0], [1.5, 0.1, 0.55]);
    for (let i = 0; i < 4; i++) {
      const bx = -0.54 + i * 0.36;
      const mat = i % 3 === 0 ? M.red : i % 3 === 1 ? M.blue : M.white;
      gear.add(G.cyl(20), mat, trs([bx, 0.7, 0], [0.14, 1.2, 0.14]));
      gear.sphere(mat, [bx, 1.3, 0], 0.14, null, 20, 10);
      gear.add(G.cyl(10), M.copper, trs([bx, 1.48, 0], [0.045, 0.12, 0.045]));
      gear.torus(M.copper, [bx, 1.56, 0], 0.06, 0.014, [Math.PI / 2, 0, 0], null, 16);
    }
    for (const s of [-1, 1]) {
      gear.beam(M.steel, [-0.75, 0.95, s * 0.19], [0.75, 0.95, s * 0.19], 0.025, 8);
      gear.beam(M.steel, [s * 0.75, 0.05, 0.19], [s * 0.75, 0.97, 0.19], 0.025, 8);
      gear.beam(M.steel, [s * 0.75, 0.05, -0.19], [s * 0.75, 0.97, -0.19], 0.025, 8);
    }
    gear.pop();
  }

  // cable reels
  for (const [x, w, turn] of [
    [46.0, -6.0, 0.4],
    [31.5, 6.3, -0.3],
  ]) {
    gear.push(at(x, w).multiply(trs([0, 0, 0], null, [0, turn, 0])));
    for (const s of [-1, 1]) {
      gear.add(G.cyl(32), M.steel, trs([0, 0.55, s * 0.28], [0.5, 0.05, 0.5], [Math.PI / 2, 0, 0]));
      gear.torus(M.ochre, [0, 0.55, s * 0.31], 0.48, 0.03, null, null, 40);
      gear.beam(M.hullDark, [-0.35, 0.02, s * 0.36], [0, 0.55, s * 0.36], 0.035, 6);
      gear.beam(M.hullDark, [0.35, 0.02, s * 0.36], [0, 0.55, s * 0.36], 0.035, 6);
    }
    for (let i = 0; i < 9; i++) gear.torus(M.rubber, [0, 0.55, -0.22 + i * 0.055], 0.32, 0.03, null, null, 32);
    gear.pop();
  }

  // power leads snaking from the equipment to the work
  const lead = (points, radius, mat) => {
    const curve = new THREE.CatmullRomCurve3(points.map(([x, w]) => V().setFromMatrixPosition(at(x, w, H + 0.09))));
    const n = Math.round(curve.getLength() / 0.35);
    let a = curve.getPointAt(0);
    for (let i = 1; i <= n; i++) {
      const b = curve.getPointAt(i / n);
      gear.beam(mat, a, b, radius, 8);
      gear.sphere(mat, b, radius, null, 8, 5);
      a = b;
    }
  };
  lead(
    [
      [43.6, -3.1],
      [42.8, -2.9],
      [41.2, -3.4],
      [39.5, -2.9],
      [37.5, -3.3],
      [36.5, -2.5],
    ],
    0.045,
    M.rubber
  );
  lead(
    [
      [28.4, -4.2],
      [30, -3.0],
      [31.5, -4.4],
      [33, -3.2],
      [34.4, -2.4],
    ],
    0.035,
    M.ochre
  );
  lead(
    [
      [49.5, 3.6],
      [47, 2.6],
      [44.5, 4.1],
      [43, 6.7],
    ],
    0.03,
    M.rubber
  );
  lead(
    [
      [24.5, 3.9],
      [27, 4.6],
      [29, 3.2],
      [30.6, 2.7],
    ],
    0.028,
    M.red
  );

  // ------------------------------------------------------------- painted markings
  const paint = (name, x, w, width, turn = 0, y = 0.012) => {
    const R = atlas.rects[name];
    // decal frame: X reads along the ship, Y up-slope, Z out of the hull
    const m = at(x, w, H + y).multiply(trs([0, 0, 0], null, [0, turn, 0])).multiply(trs([0, 0, 0], null, [-Math.PI / 2, 0, 0]));
    decals.flat(m, width, width / R.aspect, name);
  };
  for (let x = 20; x < 53; x += 3.4) {
    paint('hazard', x, -3.98, 2.2, 0, 0.085);
  }
  paint('danger', 41.5, 4.0, 2.4, 0, 0.09);
  paint('caution', 30, -2.9, 1.8, 0, 0.088);
  paint('nostep', 46, 2.9, 1.9, 0, 0.088);
  paint('arrow', 33, 3.9, 1.3, 0, 0.09);
  paint('arrow', 45, -5.9, 1.3, Math.PI, 0.09);
  paint('num3', 52, -2.5, 1.6, 0, 0.09);
  paint('wld', 24, -2.6, 2.6, 0, 0.09);
  paint('lines', 38.5, 5.9, 2.4, 0, 0.09);
  paint('airlock', 20, 6.9, 2.2, 0, 0.09);

  kit.build(group, { name: 'bayFixed' });
  lamps.build(group, { name: 'bayLamps' });
  const portable = new THREE.Group();
  portable.name = 'bayPortable';
  group.add(portable);
  gear.build(portable, { name: 'bayGear' });
  gearLamps.build(portable, { name: 'bayGearLamps' });
  group.add(decals.build());

  return {
    group,
    // cleared away on the cut that opens the power-up
    update(t) {
      portable.visible = t < 23.0;
    },
  };
}
