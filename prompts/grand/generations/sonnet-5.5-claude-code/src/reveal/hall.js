// The concert stage and house: planked floor, velvet curtains, the stage lamps with their beams,
// the piano bench with the child's cushion and pedal extender, rows of seats and a hushed
// audience.
import { field, mesh, roundCone, ellipsoid, sphere, capsule } from './sdf.js';
import { geometryFrom, strip } from './child.js';
import { buildHair } from './hair.js';
import { rng } from '../core/rng.js';
import { EXTENDER, SEAT_Y } from './choreo.js';
import { norm, sub, add } from './vec.js';

const FLOOR = -870, HOUSE = -1900;
export const PARENT_SEAT = { x: 2750, y: HOUSE + 450, z: 950 };
// the amber sun and the blue moon the city sees beyond the lid are these two lamps
export const SUN_LAMP = [4800, 3360, 900];
export const MOON_LAMP = [2700, 3000, -5340];

export function createHall(ctx, surfaces) {
  const { THREE } = ctx;
  const film = ctx.quality !== 'live';
  const shell = new THREE.Group(), house = new THREE.Group(), near = new THREE.Group();
  const noShadow = (o) => {
    o.userData.castShadow = false;
    return o;
  };
  const lin = (c) => new THREE.Color().setRGB(c[0], c[1], c[2]);
  const std = (color, roughness, extra = {}) => new THREE.MeshStandardMaterial({ color: lin(color), roughness, metalness: 0, ...extra });
  const box = (w, h, d, material, x, y, z, parent) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };
  const rounded = (w, h, d, r, seg = 5) => {
    // a box with softened edges: push a subdivided cube out from its inner core
    const g = new THREE.BoxGeometry(w, h, d, seg * 3, seg * 3, seg * 3);
    const p = g.attributes.position, n = g.attributes.normal;
    const hx = w / 2 - r, hy = h / 2 - r, hz = d / 2 - r;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const cx = Math.max(-hx, Math.min(hx, x)), cy = Math.max(-hy, Math.min(hy, y)), cz = Math.max(-hz, Math.min(hz, z));
      const dx = x - cx, dy = y - cy, dz = z - cz;
      const l = Math.hypot(dx, dy, dz) || 1;
      p.setXYZ(i, cx + (dx / l) * r, cy + (dy / l) * r, cz + (dz / l) * r);
      n.setXYZ(i, dx / l, dy / l, dz / l);
    }
    g.setAttribute('aRest', g.attributes.position);
    return g;
  };

  // ---------------------------------------------------------------- floors
  const planks = ctx.materials.get('hardwood', 'stage', { uAxis: [0, 0, 1], uPlank: 118, roughness: 0.5, color: [0.11, 0.05, 0.019], uDark: [0.038, 0.016, 0.007], clearcoat: 0.18, clearcoatRoughness: 0.34, envMapIntensity: 0.4 });
  noShadow(box(5700, 40, 9400, planks, -550, FLOOR - 20, -1500, shell));
  const apron = ctx.materials.get('hardwood', 'walnut', { uAxis: [0, 1, 0], uPlank: 240, color: [0.034, 0.015, 0.008], uDark: [0.012, 0.005, 0.003], roughness: 0.55, clearcoat: 0.15, envMapIntensity: 0.4 });
  noShadow(box(30, FLOOR - HOUSE - 40, 9400, apron, 2285, (FLOOR - 40 + HOUSE) / 2, -1500, shell));
  noShadow(box(46, 34, 9400, planks, 2292, FLOOR - 18, -1500, shell));
  const carpet = std([0.045, 0.006, 0.008], 0.95);
  noShadow(box(8000, 20, 11000, carpet, 6300, HOUSE - 10, -1500, shell));

  // ---------------------------------------------------------------- curtains
  const velvetRed = surfaces.cloth('curtain', { color: [0.04, 0.002, 0.006], roughness: 0.86, sheen: 1, sheenColor: [0.24, 0.014, 0.03], weave: 0.09, bumpH: 0.5, mottle: 0.1, side: THREE.DoubleSide, rest: 'aRest', vertexPars: 'attribute vec3 aRest;' });
  /** A hanging cloth from a to b (plan points), with deep irregular folds toward +n. */
  function drape(a, b, y0, y1, depth, pitch, seed) {
    const r = rng(seed);
    const along = sub([b[0], 0, b[1]], [a[0], 0, a[1]]);
    const L = Math.hypot(along[0], along[2]);
    const n = [-along[2] / L, 0, along[0] / L];
    const cols = Math.ceil(L / (pitch / 14)), rows = 44;
    const ph = r.range(0, 6), ph2 = r.range(0, 6);
    const pts = [];
    for (let j = 0; j <= rows; j++) {
      const v = j / rows;
      const y = y0 + (y1 - y0) * v;
      const row = [];
      for (let i = 0; i <= cols; i++) {
        const s = (i / cols) * L;
        const k = (s / pitch) * Math.PI * 2 + 1.6 * Math.sin(s / (pitch * 2.7) + ph) + 0.9 * Math.sin(s / (pitch * 1.13) + ph2);
        const swing = depth * (1.1 - 0.5 * v);
        const f = swing * (Math.sin(k) + 0.32 * Math.sin(2.1 * k + 1.3 + v * 2.5) + 0.12 * Math.sin(5.3 * k + v * 7));
        const pool = v < 0.03 ? (0.03 - v) * depth * 18 : 0;
        row.push([a[0] + (along[0] * s) / L + n[0] * (f + pool), y, a[1] + (along[2] * s) / L + n[2] * (f + pool)]);
      }
      pts.push(row);
    }
    const m = noShadow(new THREE.Mesh(strip(THREE, pts, () => n), velvetRed));
    shell.add(m);
    return m;
  }
  drape([-3250, 6500], [-3250, -6500], FLOOR + 4, 3700, 105, 520, 'back');
  drape([-1500, 2950], [-3150, 3150], FLOOR + 4, 3700, 80, 420, 'legR');
  drape([-3150, -5500], [-1500, -5200], FLOOR + 4, 3700, 80, 420, 'legL');
  drape([-2750, 3200], [-2750, -5600], 2780, 3750, 130, 880, 'valance');

  // ---------------------------------------------------------------- the house around it all
  const panel = ctx.materials.get('hardwood', 'walnut', { uAxis: [0, 1, 0], uPlank: 420 });
  const plaster = std([0.016, 0.01, 0.011], 0.95);
  for (const z of [-6600, 6600]) {
    noShadow(box(18400, 8000, 40, panel, 5800, HOUSE + 4000, z, house));
    for (let x = -2600; x < 14600; x += 2150 + 190 * Math.sin(x)) {
      noShadow(box(260, 7000, 180, plaster, x, HOUSE + 3500, z - Math.sign(z) * 90, house));
    }
  }
  noShadow(box(40, 8000, 13200, panel, 15000, HOUSE + 4000, 0, house));
  noShadow(box(40, 8000, 13200, plaster, -3420, HOUSE + 4000, 0, house));
  noShadow(box(18600, 40, 13400, plaster, 5800, 6100, 0, house));

  // ---------------------------------------------------------------- lamps
  const black = std([0.012, 0.011, 0.012], 0.45, { metalness: 0.6 });
  const pipe = std([0.05, 0.05, 0.055], 0.4, { metalness: 0.9 });
  const rod = (a, b, r, material = pipe) => {
    const d = sub(b, a);
    const l = Math.hypot(...d);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, l, 14), material);
    m.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...norm(d)));
    shell.add(noShadow(m));
    return m;
  };
  const tin = std([0.03, 0.03, 0.033], 0.36, { metalness: 0.85, side: THREE.DoubleSide });
  const lensMaterial = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
  function lamp(at, aim, color, power, size = 1) {
    const g = new THREE.Group();
    g.position.set(...at);
    g.lookAt(...aim);
    const part = (geo, material, x, y, z, rx = 0, ry = 0, rz = 0) => {
      const m = new THREE.Mesh(geo, material);
      m.position.set(x * size, y * size, z * size);
      m.rotation.set(rx, ry, rz);
      g.add(m);
      return m;
    };
    const S = (v) => v * size;
    const turned = (r0, r1, long, z, material = black, open = false) => part(new THREE.CylinderGeometry(S(r0), S(r1), S(long), 40, 1, open), material, 0, 0, z, Math.PI / 2);
    turned(112, 112, 190, -105); // the can
    turned(124, 124, 18, -14);
    for (let k = 0; k < 6; k++) turned(121, 121, 7, -212 - k * 15); // cooling fins
    turned(86, 86, 96, -250);
    part(new THREE.SphereGeometry(S(86), 32, 10, 0, Math.PI * 2, 0, Math.PI / 2), black, 0, 0, -296, -Math.PI / 2);
    turned(116, 114, 86, 38, tin, true); // the snoot the lens sits inside
    part(new THREE.TorusGeometry(S(116), S(6), 10, 48), tin, 0, 0, 80);
    // barn doors, hinged on the snoot, uneven as a hand leaves them
    [0.55, 0.8, 0.45, 0.7].forEach((open, k) => {
      const hinge = new THREE.Group();
      hinge.rotation.z = (k * Math.PI) / 2;
      const flap = new THREE.Group();
      flap.position.set(0, S(120), S(80));
      flap.rotation.x = -open;
      const leaf = new THREE.Mesh(new THREE.BoxGeometry(S(k % 2 ? 150 : 205), S(4), S(104)), black);
      leaf.position.z = S(52);
      flap.add(leaf);
      hinge.add(flap);
      g.add(hinge);
    });
    // a stepped (fresnel) lens: the filament's hot core and rings of light round it
    const lensGeo = new THREE.RingGeometry(0.5, S(108), 56, 30);
    const p = lensGeo.attributes.position, col = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const r = Math.hypot(p.getX(i), p.getY(i)) / S(108);
      const step = 0.5 + 0.5 * Math.cos(r * 58);
      const hot = Math.exp(-r * r * 22);
      const k = power * (0.62 * hot + (0.05 + 0.17 * step * step) * (1 - 0.72 * r));
      col.set([color[0] * k + 0.12 * hot * power, color[1] * k + 0.1 * hot * power, color[2] * k + 0.08 * hot * power], i * 3);
    }
    lensGeo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    part(lensGeo, lensMaterial, 0, 0, 8);
    // the yoke, its knobs, and the clamp that holds it
    for (const x of [-136, 136]) {
      part(new THREE.BoxGeometry(S(12), S(188), S(34)), tin, x, 84, -112);
      part(new THREE.CylinderGeometry(S(24), S(24), S(22), 20), black, x * 1.1, 0, -112, 0, 0, Math.PI / 2);
    }
    part(new THREE.BoxGeometry(S(284), S(14), S(34)), tin, 0, 178, -112);
    part(new THREE.BoxGeometry(S(52), S(70), S(52)), black, 0, 214, -112);
    g.traverse(noShadow);
    shell.add(g);
    // the drop from the bar to the clamp
    const top = new THREE.Vector3(0, S(240), S(-112)).applyQuaternion(g.quaternion).add(g.position);
    rod(top.toArray(), [top.x, at[1] + S(330), top.z], 13);
    return g;
  }
  /** Replace the many small rods and lamp parts by one mesh for each material. */
  function weld(materials) {
    shell.updateMatrixWorld(true);
    for (const material of materials) {
      const parts = [];
      shell.traverse((o) => { if (o.isMesh && o.material === material) parts.push(o); });
      if (parts.length < 2) continue;
      const names = material.vertexColors ? ['position', 'normal', 'color'] : ['position', 'normal'];
      const data = names.map(() => []), index = [];
      let base = 0;
      for (const m of parts) {
        const g = m.geometry.clone().applyMatrix4(m.matrixWorld);
        names.forEach((n, i) => { for (const v of g.attributes[n].array) data[i].push(v); });
        for (const v of g.index.array) index.push(base + v);
        base += g.attributes.position.count;
        m.removeFromParent();
        m.geometry.dispose();
        g.dispose();
      }
      const g = new THREE.BufferGeometry();
      names.forEach((n, i) => g.setAttribute(n, new THREE.Float32BufferAttribute(data[i], 3)));
      g.setIndex(index);
      shell.add(noShadow(new THREE.Mesh(g, material)));
    }
  }
  const AMBER = [1.0, 0.46, 0.13], BLUE = [0.16, 0.36, 1.0];
  // the back bar over the curtain
  rod([-2500, 2200, -3600], [-2500, 2200, 2300], 34);
  rod([-2500, 2360, -3600], [-2500, 2360, 2300], 22);
  for (let z = -3600; z < 2300; z += 300) rod([-2500, 2200, z], [-2500, 2360, z + 150], 10);
  const backLamps = [[-1900, BLUE, 9], [-1000, AMBER, 7.5], [-120, BLUE, 10], [820, BLUE, 8.5], [1700, AMBER, 7]];
  backLamps.forEach(([z, c, p]) => lamp([-2500, 1900, z], [-150, -300, z * 0.35 - 200], c, p));
  // the house tower with the amber sun, and the high blue moon
  rod([SUN_LAMP[0], SUN_LAMP[1] + 330, SUN_LAMP[2]], [SUN_LAMP[0], 6100, SUN_LAMP[2]], 30);
  lamp(SUN_LAMP, [0, 0, -900], AMBER, 26, 1.35);
  rod([MOON_LAMP[0], MOON_LAMP[1] + 250, MOON_LAMP[2]], [MOON_LAMP[0], 5200, MOON_LAMP[2]], 30);
  lamp(MOON_LAMP, [0, 0, -900], BLUE, 24, 1.35);
  weld([black, tin, pipe, lensMaterial]);

  // beams through the haze
  ctx.lights.addBeam({ position: [-2500, 1900, -1900], target: [-200, -800, -900], angle: 0.1, color: '#5578ff', intensity: 0.42 });
  ctx.lights.addBeam({ position: [-2500, 1900, -1000], target: [-600, -870, -700], angle: 0.1, color: '#ffa245', intensity: 0.3 });
  ctx.lights.addBeam({ position: [-2500, 1900, -120], target: [0, -300, 220], angle: 0.1, color: '#6a8aff', intensity: 0.42 });
  ctx.lights.addBeam({ position: [-2500, 1900, 820], target: [100, -870, 700], angle: 0.1, color: '#5578ff', intensity: 0.38 });
  ctx.lights.addBeam({ position: [-2500, 1900, 1700], target: [-300, -870, 900], angle: 0.1, color: '#ffa245', intensity: 0.3 });

  // light on the people, the cloth and the house (narrow cones: none reaches into the piano)
  const spot = (position, target, color, intensity, angle, penumbra = 0.6) => ctx.lights.addSpot({ position, target, color, intensity, angle, penumbra, parent: shell });
  spot([2700, 2100, 1500], [40, -140, 240], '#ffc48e', 1.7, 0.15, 0.85);
  // backlights: blue over her left, warm from behind and beyond the keys for the rim in her hair.
  // Hung steeply, so what spills past her falls on the boards under the bench
  spot([-1300, 2900, -150], [20, 110, 280], '#6f90ff', 4.6, 0.1, 1.0);
  spot([-1100, 2800, 1350], [0, 110, 270], '#ffa04a', 2.4, 0.095, 1.0);
  spot([-520, 3000, -800], [0, 240, 245], '#ffd0a0', 3.0, 0.07, 0.9);
  spot([-2300, 3300, -2300], [-3200, 400, -1900], '#ff6a3a', 0.9, 0.34, 1.0);
  spot([-2300, 3300, 700], [-3200, 400, 500], '#4a66ff', 1.6, 0.36, 1.0);
  if (film) {
    spot([1700, 1500, 2500], [3900, -800, 500], '#7d9cff', 3.2, 0.3, 1.0);
    spot([1900, 1700, -1900], [4100, -900, 600], '#ffab66', 2.0, 0.3, 1.0);
    spot([2150, 380, 1750], [2740, -800, 960], '#8aa4ff', 2.4, 0.2, 0.9);
    spot([2600, 2600, 200], [4900, -1500, 900], '#5a76ff', 0.7, 0.27, 0.9);
    spot([-1200, 2900, -3400], [-3200, -600, -4100], '#ffa550', 1.8, 0.5);
  }

  // ---------------------------------------------------------------- bench, cushion, extender
  const lacquer = ctx.materials.get('lacquer');
  const leather = surfaces.cloth('bench-hide', { color: [0.012, 0.01, 0.01], roughness: 0.42, sheen: 0.15, sheenColor: [0.2, 0.18, 0.18], weave: 0.5, bumpH: 0.5, mottle: 0.15, rest: 'aRest', vertexPars: 'attribute vec3 aRest;', clearcoat: 0.3 });
  const bench = ctx.layout.bench;
  const [bx, by, bz] = bench.center;
  const [bw, , bd] = bench.size;
  {
    const top = rounded(bw, 46, bd, 20, 6);
    // deep buttoning
    const p = top.attributes.position;
    for (let i = 0; i < p.count; i++) {
      if (p.getY(i) < 15) continue;
      let dip = 0;
      for (let u = -3; u <= 3; u++) for (let v = -1; v <= 1; v++) {
        const dx = p.getX(i) - u * 100 - (v & 1) * 50, dz = p.getZ(i) - v * 95;
        dip += 11 * Math.exp(-(dx * dx + dz * dz) / 420);
      }
      p.setY(i, p.getY(i) - dip);
    }
    top.computeVertexNormals();
    const m = new THREE.Mesh(top, leather);
    m.position.set(bx, bench.topY - 23, bz);
    near.add(m);
    const frame = new THREE.Mesh(rounded(bw - 10, 52, bd - 10, 6, 3), lacquer);
    frame.position.set(bx, bench.topY - 68, bz);
    near.add(frame);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(24, 16, bench.topY - 90 - FLOOR, 24), lacquer);
      leg.position.set(bx + sx * (bw / 2 - 42), (bench.topY - 90 + FLOOR) / 2, bz + sz * (bd / 2 - 42));
      near.add(leg);
    }
    const knob = new THREE.Mesh(new THREE.CylinderGeometry(30, 30, 24, 32), ctx.materials.get('brass', 'polished'));
    knob.rotation.z = Math.PI / 2;
    knob.position.set(bx + bw / 2 + 8, bench.topY - 66, bz);
    near.add(knob);
  }
  const cushionMat = surfaces.cloth('cushion', { color: [0.016, 0.006, 0.006], roughness: 0.88, sheen: 0.5, sheenColor: [0.07, 0.035, 0.032], weave: 1.2, bumpH: 0.15, mottle: 0.1, rest: 'aRest', vertexPars: 'attribute vec3 aRest;' });
  const cushion = new THREE.Mesh(rounded(330, SEAT_Y - bench.topY + 14, 270, 24, 7), cushionMat);
  cushion.position.set(0, (SEAT_Y + bench.topY - 14) / 2, 312);
  near.add(cushion);
  // pedal extender: a black box over the lyre's pedals with its own pair on top
  const brass = ctx.materials.get('brass', 'polished');
  const stool = new THREE.Mesh(rounded(390, EXTENDER.platformY - FLOOR - 8, 215, 14, 4), lacquer);
  stool.position.set(0, (EXTENDER.platformY - 8 + FLOOR) / 2, 36);
  near.add(stool);
  const mat = new THREE.Mesh(rounded(360, 8, 100, 3, 3), std([0.06, 0.008, 0.01], 0.9));
  mat.position.set(0, EXTENDER.platformY - 4, 86);
  near.add(mat);
  const pads = [1, -1].map((s) => {
    const hinge = new THREE.Group();
    hinge.position.set(s * EXTENDER.x, EXTENDER.padY - 6, -84);
    const pad = new THREE.Mesh(rounded(38, 11, 98, 5, 3), brass);
    pad.position.set(0, 0, 46);
    hinge.add(pad);
    near.add(hinge);
    return hinge;
  });

  // ---------------------------------------------------------------- seats
  const seatCloth = surfaces.cloth('seat', { color: [0.025, 0.0015, 0.005], roughness: 0.88, sheen: 1, sheenColor: [0.17, 0.016, 0.034], weave: 0.2, bumpH: 0.4, mottle: 0.15, rest: 'aRest', vertexPars: 'attribute vec3 aRest;' });
  const wood = ctx.materials.get('hardwood', 'walnut');
  // seat space: origin on the cushion top, sitter faces -z
  const seatParts = [
    [rounded(500, 110, 440, 45, 4), seatCloth, [0, -55, 0], 0],
    [rounded(490, 560, 90, 42, 4), seatCloth, [0, 250, 250], -0.13],
    [rounded(52, 36, 430, 14, 3), wood, [-277, 170, 20], 0],
    [rounded(52, 36, 430, 14, 3), wood, [277, 170, 20], 0],
    [rounded(34, 620, 300, 10, 2), black, [-277, -160, 80], 0],
    [rounded(34, 620, 300, 10, 2), black, [277, -160, 80], 0],
  ];
  const rows = 6;
  const seats = [];
  for (let i = 0; i < rows; i++) {
    for (let k = -8; k <= 3; k++) {
      if (k === -4) continue; // the aisle
      seats.push({ x: PARENT_SEAT.x + i * 900, y: PARENT_SEAT.y + i * 75, z: PARENT_SEAT.z + k * 590 + (i % 2) * 40, row: i, parent: i === 0 && k === 0 });
    }
  }
  // the rake
  for (let i = 1; i < rows; i++) noShadow(box(900, i * 75, 7800, carpet, PARENT_SEAT.x + i * 900, HOUSE + (i * 75) / 2, -1500, house));
  const turn = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2); // face the stage
  const M = new THREE.Matrix4(), V = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1);
  for (const [geo, material, at, tilt] of seatParts) {
    const inst = new THREE.InstancedMesh(geo, material, seats.length);
    seats.forEach((s, n) => {
      V.set(...at).applyQuaternion(turn).add(new THREE.Vector3(s.x, s.y, s.z));
      Q.copy(turn).multiply(new THREE.Quaternion().setFromEuler(E.set(-tilt, 0, 0)));
      inst.setMatrixAt(n, M.compose(V, Q, one));
    });
    inst.frustumCulled = false;
    house.add(noShadow(inst));
  }

  // ---------------------------------------------------------------- the audience
  const coarse = film ? 1 : 1.8;
  const shape = (groups, min, max, voxel) => geometryFrom(THREE, mesh(field(groups), min, max, voxel * coarse));
  const bodyShape = (v) => {
    const w = [1, 0.9, 1.08, 0.86, 1.14, 0.95][v];
    const g = [ellipsoid([0, 290, 55], [165 * w, 230, 112]), ellipsoid([0, 120, 40], [155 * w, 120, 125]), ellipsoid([0, 405, 52], [180 * w, 110, 105])];
    const sh = [], arms = [];
    for (const s of [1, -1]) {
      sh.push(roundCone([s * 30, 495, 50], [s * 165 * w, 445, 55], 74, 58));
      arms.push(roundCone([s * 188 * w, 430, 55], [s * 224 * w, 215, 40], 55, 43));
      arms.push(roundCone([s * 224 * w, 215, 40], [s * 70, 120, -150], 43, 30));
      arms.push(roundCone([s * 90, 85, 40], [s * 105, 80, -270], 78, 55)); // thighs
    }
    return [{ prims: [...g, ...sh], k: 70 }, { prims: arms, k: 18, join: 30 }, { prims: [capsule([0, 500, 40], [0, 575, 30], 48)], join: 26 }];
  };
  const headShapeAdult = [
    { prims: [ellipsoid([0, 690, 18], [80, 105, 96]), ellipsoid([0, 655, -14], [64, 72, 68])], k: 40 },
    { prims: [ellipsoid([29, 688, -84], [19, 12, 18]), ellipsoid([-29, 688, -84], [19, 12, 18])], op: 'cut', join: 9 },
    { prims: [sphere([29, 687, -66], 10.5), sphere([-29, 687, -66], 10.5)], join: 3 },
    { prims: [ellipsoid([80, 668, 20], [10, 30, 19]), ellipsoid([-80, 668, 20], [10, 30, 19]), roundCone([0, 694, -77], [0, 660, -89], 7, 11)], k: 2, join: 7 },
    { prims: [capsule([-18, 630, -75], [18, 630, -75], 3)], op: 'cut', join: 5 },
    { prims: [capsule([0, 530, 36], [0, 640, 24], 45)], join: 20 },
  ];
  const cut = (y, z) => [{ prims: [ellipsoid([0, y, z - 125], [140, 100, 100])], op: 'cut', join: 18 }];
  const hairShapes = [
    [{ prims: [ellipsoid([0, 713, 28], [89, 98, 104])], join: 0 }, ...cut(655, 10)],
    [{ prims: [ellipsoid([0, 700, 34], [104, 118, 110]), ellipsoid([62, 628, 44], [42, 78, 62]), ellipsoid([-62, 628, 44], [42, 78, 62]), ellipsoid([0, 624, 76], [80, 70, 52])], k: 40 }, ...cut(668, 0)],
    [{ prims: [ellipsoid([0, 712, 28], [90, 99, 104]), sphere([0, 700, 130], 50)], k: 12 }, ...cut(650, 10)],
    [{ prims: [ellipsoid([0, 704, 32], [100, 112, 108]), ellipsoid([0, 560, 98], [128, 170, 55]), roundCone([70, 660, 55], [118, 505, 80], 46, 34), roundCone([-70, 660, 55], [-118, 505, 80], 46, 34)], k: 55 }, ...cut(665, 0)],
    [{ prims: [ellipsoid([0, 724, 26], [84, 80, 98])], join: 0 }, ...cut(668, 12)],
    [{ prims: [sphere([0, 735, 30], 92), sphere([60, 700, 50], 58), sphere([-60, 700, 50], 58), sphere([0, 680, 82], 66), sphere([0, 780, 0], 56)], k: 26 }, ...cut(660, 6)],
  ];
  const clothes = [[0.012, 0.016, 0.05], [0.09, 0.008, 0.015], [0.006, 0.04, 0.03], [0.018, 0.017, 0.02], [0.2, 0.09, 0.012], [0.05, 0.012, 0.07], [0.006, 0.05, 0.09], [0.28, 0.25, 0.2], [0.11, 0.03, 0.008]];
  const hairTones = [[0.012, 0.007, 0.005], [0.04, 0.018, 0.007], [0.12, 0.055, 0.018], [0.28, 0.17, 0.065], [0.2, 0.19, 0.18], [0.07, 0.018, 0.006]];
  const skinTones = [[0.55, 0.3, 0.2], [0.4, 0.2, 0.12], [0.2, 0.09, 0.05], [0.62, 0.38, 0.27], [0.09, 0.04, 0.022]];
  const weave = (key, roughness, sheen, scale, bumpH) => surfaces.cloth(key, { color: [1, 1, 1], roughness, sheen, sheenColor: [0.09, 0.09, 0.11], weave: scale, bumpH, mottle: 0.18 });
  const cloth = weave('crowd-cloth', 0.85, 1, 0.16, 0.9);
  const hide = weave('crowd-skin', 0.6, 0.2, 0.09, 0.25);
  const locks = surfaces.cloth('crowd-hair', { color: [1, 1, 1], roughness: 0.5, sheen: 0.4, sheenColor: [0.05, 0.035, 0.025], weave: 0.3, bumpH: 3.4, mottle: 0.5 });
  const r = rng('audience');
  const taken = (s) => s.parent || (s.row === 1 && s.z > 800 && s.z < 1800);
  const people = seats.filter((s) => r() < 0.8 && !taken(s)).map((s) => ({ ...s, v: r.int(6), h: r.int(6), scale: r.range(0.92, 1.07), turn: r.range(-0.16, 0.16), tilt: r.range(-0.06, 0.1), cloth: r.int(clothes.length), hair: r.int(hairTones.length), skin: r.int(skinTones.length), phase: r(), claps: r() < 0.7, shift: r.range(-30, 30) }));
  const matrixOf = (p) => {
    Q.setFromAxisAngle(V.set(0, 1, 0), Math.PI / 2 + p.turn).multiply(new THREE.Quaternion().setFromEuler(E.set(-p.tilt * 0.4, 0, p.tilt * 0.3)));
    return M.compose(new THREE.Vector3(p.x + 40, p.y, p.z + p.shift), Q, new THREE.Vector3(p.scale, p.scale, p.scale)).clone();
  };
  const crowd = (geo, material, list, colour) => {
    if (!list.length) return null;
    const inst = new THREE.InstancedMesh(geo, material, list.length);
    const c = new THREE.Color();
    list.forEach((p, n) => {
      inst.setMatrixAt(n, matrixOf(p));
      inst.setColorAt(n, c.setRGB(...colour(p).map((v) => v * 0.55)));
    });
    inst.frustumCulled = false;
    house.add(noShadow(inst));
    return inst;
  };
  const headGeo = shape(headShapeAdult, [-100, 520, -105], [100, 805, 125], 4);
  {
    // eyes, brows and lips as shade on the skin
    const p = headGeo.attributes.position, col = new Float32Array(p.count * 3);
    for (let v = 0; v < p.count; v++) {
      const ax = Math.abs(p.getX(v)), y = p.getY(v), z = p.getZ(v);
      let k = [1, 1, 1];
      if (z < -55) {
        const eye = Math.exp(-(((ax - 29) / 11) ** 2) - ((y - 687) / 5) ** 2);
        const brow = Math.exp(-(((ax - 29) / 17) ** 2) - ((y - 704) / 3.5) ** 2);
        const lips = Math.exp(-((ax / 17) ** 2) - ((y - 630) / 6) ** 2);
        k = [1 - 0.75 * eye - 0.55 * brow - 0.15 * lips, 1 - 0.78 * eye - 0.58 * brow - 0.42 * lips, 1 - 0.78 * eye - 0.6 * brow - 0.4 * lips];
      }
      col.set(k, v * 3);
    }
    headGeo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  }
  const faceSkin = surfaces.cloth('crowd-face', { color: [1, 1, 1], roughness: 0.62, sheen: 0.15, sheenColor: [0.08, 0.06, 0.06], weave: 0.09, bumpH: 0.25, mottle: 0.2, vertexColors: true });
  crowd(headGeo, faceSkin, people, (p) => skinTones[p.skin]);
  for (let v = 0; v < 6; v++) {
    crowd(shape(bodyShape(v), [-290, -20, -350], [290, 600, 185], 11), cloth, people.filter((p) => p.v === v), (p) => clothes[p.cloth]);
    crowd(shape(hairShapes[v], [-175, 460, -110], [175, 860, 200], 6), locks, people.filter((p) => p.h === v), (p) => hairTones[p.hair]);
  }
  // loose strands on the nearer heads, so their outlines are never smooth
  const fuzz = buildHair(THREE, { count: film ? 1700 : 300, seed: 'crowd', steps: 10, length: 0.85, nape: 20, wave: 3 });
  fuzz.scale(1.19, 1.17, 1.15);
  fuzz.translate(0, 690 - 91 * 1.17, 16);
  const strandMats = hairTones.map((tone, k) => surfaces.hair({ color: tone.map((v) => v * 0.55), width: 1.5, key: `crowd${k}` }));
  const crop = buildHair(THREE, { count: film ? 1500 : 300, seed: 'crop', steps: 5, length: 0.2, nape: 0, cut: 40, wave: 2 });
  crop.scale(1.17, 1.15, 1.13);
  crop.translate(0, 690 - 91 * 1.15, 16);
  hairTones.forEach((_, tone) => {
    for (const [geo, short] of [[fuzz, false], [crop, true]]) {
      const list = people.filter((p) => p.row < (film ? 4 : 2) && p.hair === tone && (p.h === 4) === short);
      if (!list.length) continue;
      const inst = new THREE.InstancedMesh(geo, strandMats[tone].material, list.length);
      list.forEach((p, n) => inst.setMatrixAt(n, matrixOf(p)));
      inst.frustumCulled = false;
      house.add(noShadow(inst));
    }
  });

  // applause: forearms and hands that rise and clap while it lasts
  const clappers = people.filter((p) => p.claps);
  /** One arm of a pair, mirrored to make both: aSide says which way each parts. */
  const pair = (groups, min, max, voxel) => {
    const g = shape(groups, min, max, voxel);
    const p = g.attributes.position, n = g.attributes.normal, idx = Array.from(g.index.array);
    const pos = [], nor = [], sideA = [], index = idx.slice();
    for (const s of [1, -1]) for (let i = 0; i < p.count; i++) {
      pos.push(p.getX(i) * s, p.getY(i), p.getZ(i));
      nor.push(n.getX(i) * s, n.getY(i), n.getZ(i));
      sideA.push(s);
    }
    for (let i = 0; i < idx.length; i += 3) index.push(idx[i] + p.count, idx[i + 2] + p.count, idx[i + 1] + p.count);
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    out.setAttribute('aSide', new THREE.Float32BufferAttribute(sideA, 1));
    out.setAttribute('aRest', out.attributes.position);
    out.setIndex(index);
    return out;
  };
  // the coat sleeve and shirt cuff, then a hand with fingers
  const armGeo = pair([{ prims: [roundCone([42, 330, -40], [23, 505, -178], 42, 29), capsule([23, 505, -178], [22, 516, -186], 29)], k: 8 }], [-18, 280, -230], [92, 560, 8], 6);
  const handParts = [roundCone([21, 512, -184], [18, 548, -207], 17, 23), ellipsoid([17, 560, -212], [11, 30, 24])];
  [[-17, 34], [-6, 45], [6, 43], [17, 33]].forEach(([dz, long], k) => {
    handParts.push(roundCone([16, 578, -212 + dz], [11 - 1.5 * k, 578 + long, -218 + dz * 1.45], 6.4, 4.4));
  });
  handParts.push(roundCone([24, 545, -222], [34, 586, -238], 9, 6));
  const handGeo = pair([{ prims: handParts, k: 4 }], [-8, 490, -265], [50, 645, -160], 3.4);

  const clapData = new Float32Array(clappers.flatMap((p) => [p.phase, 3 + ((p.phase * 7.3) % 1) * 1.3]));
  // where each one holds their hands: some low, many up beside the head
  const holdData = new Float32Array(clappers.flatMap((p) => {
    const q = (p.phase * 13.7) % 1;
    return q < 0.34 ? [0, 25 * q] : [(q < 0.67 ? 1 : -1) * (92 + 150 * ((p.phase * 29.3) % 1)), 55 + 140 * ((p.phase * 17.9) % 1)];
  }));
  const clapTime = { value: 0 }, clapRel = { value: -1 };
  const clapMaterial = (key, roughness) => {
    const m = new THREE.MeshStandardMaterial({ color: new THREE.Color(1.15, 1.15, 1.15), roughness });
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uClapTime = clapTime;
      sh.uniforms.uClapRel = clapRel;
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float aSide; attribute vec2 aClap; attribute vec2 aHold; uniform float uClapTime; uniform float uClapRel;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
        {
          // the same applause the soundtrack plays: starts, swells, dies away
          float on = smoothstep(0.0, 0.7, uClapRel - 5.05 - aClap.x * 0.9) * (1.0 - smoothstep(0.0, 0.8, uClapRel - 9.1 - aClap.x * 1.0));
          float beat = abs(sin(3.14159265 * (uClapTime * aClap.y + aClap.x)));
          transformed.x += aSide * (3.0 + 62.0 * beat * beat);
          float raised = smoothstep(340.0, 560.0, position.y) * on;
          transformed.xy += aHold * raised;
          transformed.y -= (1.0 - on) * 300.0;
          transformed.z += (1.0 - on) * 70.0;
        }`);
    };
    m.customProgramCacheKey = () => `reveal-clap-${key}`;
    return m;
  };
  const clapping = [
    [armGeo, clapMaterial('sleeve', 0.9), (p) => clothes[p.cloth].map((v) => v * 1.6 + 0.006)],
    [handGeo, clapMaterial('hand', 0.62), (p) => skinTones[p.skin]],
  ].map(([geo, material, colour]) => {
    geo.setAttribute('aClap', new THREE.InstancedBufferAttribute(clapData, 2));
    geo.setAttribute('aHold', new THREE.InstancedBufferAttribute(holdData, 2));
    return crowd(geo, material, clappers, colour);
  });

  /** Per instant: the applause, and the extender's pedals going down with the feet. */
  function update(s, tau, T0) {
    clapTime.value = tau % 1000;
    clapRel.value = tau - T0;
    for (const mesh of clapping) if (mesh) mesh.visible = tau - T0 > 4.9 && tau - T0 < 10.4;
    pads.forEach((hinge, k) => { hinge.rotation.x = (s.feet[k].press * 12) / 92; });
  }

  return { shell, house, near, update, seats, people };
}
