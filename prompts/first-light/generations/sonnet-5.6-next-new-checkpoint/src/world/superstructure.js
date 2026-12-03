// Everything standing proud of the hull: dorsal spine, command tower, nacelles,
// radiator fins, keel, bow prongs, turrets. Big pieces still missing at p=0 are
// separate modules that cranes lower into place.
import * as THREE from 'three';
import { Kit, G, Builder, mesh } from './kit.js';
import { trs, V, clamp, smooth, easeInOut, makeRng } from './util.js';
import { station, frame } from './loft.js';
import { deckBlock, windowRow, roofDetail, dish, prism, octagon } from './parts.js';
import { buildBell } from './engines.js';
import { createDecals } from './hull.js';
import { WARM, COOL, CYAN } from './materials.js';

const T = (x) => station(x).T;
const B_ = (x) => station(x).B;
const W = (x) => station(x).W;

export function createSuperstructure({ materials: M, atlas, seed, group, glow }) {
  const modules = [];
  const fixed = new Kit();
  const lights = new Kit();
  const decals = createDecals(atlas);
  const anchors = [];

  const add = (parent, geo, mat) => mesh(geo, mat, parent);

  function module(name, spec, build) {
    const g = new THREE.Group();
    g.name = name;
    const kit = new Kit();
    const lk = new Kit();
    build(kit, lk, g);
    kit.build(g, { name });
    lk.build(g, { name });
    group.add(g);
    modules.push({ name, group: g, ...spec, off: V(...spec.off), centre: V(...spec.centre) });
  }

  // radiator skin: panel grid with fine heat pipes; the glow fades toward the tip
  const radiatorTexture = (hot) => {
    const W = 1024;
    const Hh = 512;
    const c = document.createElement('canvas');
    c.width = W;
    c.height = Hh;
    const g2 = c.getContext('2d', { willReadFrequently: true });
    const r = makeRng(seed, 'radiator');
    g2.fillStyle = hot ? '#000000' : '#2a2f37';
    g2.fillRect(0, 0, W, Hh);
    const cols = 9;
    const rows = 6;
    for (let i = 0; i < cols; i++) {
      for (let j = 0; j < rows; j++) {
        const x = (i * W) / cols + 4;
        const y = (j * Hh) / rows + 4;
        const w = W / cols - 8;
        const h = Hh / rows - 8;
        const heat = Math.pow(1 - i / cols, 1.5) * r.range(0.7, 1);
        if (!hot) {
          const v = Math.round(r.range(34, 58));
          g2.fillStyle = `rgb(${v},${v + 4},${v + 10})`;
          g2.fillRect(x, y, w, h);
        } else {
          g2.fillStyle = `rgba(255,255,255,${(heat * 0.09).toFixed(3)})`;
          g2.fillRect(x, y, w, h);
        }
        for (let k = 0; k < 6; k++) {
          const py = y + 5 + (k * (h - 10)) / 5;
          g2.fillStyle = hot ? `rgba(255,255,255,${(heat * r.range(0.45, 1)).toFixed(3)})` : '#6c727b';
          g2.fillRect(x + 3, py - 1.5, w - 6, 3);
        }
        if (!hot) {
          g2.fillStyle = '#151820';
          g2.fillRect(x + w / 2 - 2, y, 4, h);
          g2.fillStyle = '#8b9098';
          for (const [dx, dy] of [[6, 6], [w - 9, 6], [6, h - 9], [w - 9, h - 9]]) g2.fillRect(x + dx, y + dy, 3, 3);
        }
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    return tex;
  };
  const radiatorMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: radiatorTexture(false),
    metalness: 0.7,
    roughness: 0.4,
    emissive: 0xff5416,
    emissiveMap: radiatorTexture(true),
    emissiveIntensity: 0,
    side: THREE.DoubleSide,
  });

  // --- dorsal spine -------------------------------------------------------------
  const spineSection = (kit, lk, g, x0, x1, key) => {
    const r = makeRng(seed, 'spine' + key);
    const y0 = T(x0) + 0.2;
    const y1 = T(x1) + 0.2;
    const sec1 = (y) => [
      [-8.2, y + 5.4],
      [-11, y],
      [11, y],
      [8.2, y + 5.4],
    ];
    const sec2 = (y) => [
      [-4.4, y + 8.6],
      [-5.6, y + 5.4],
      [5.6, y + 5.4],
      [4.4, y + 8.6],
    ];
    add(g, prism(x0 + 0.35, sec1(y0), x1 - 0.35, sec1(y1)), M.hullLight);
    add(g, prism(x0 + 1.8, sec2(y0), x1 - 2.4, sec2(y1)), key % 2 ? M.hullTrim : M.hullLight);
    const slope = (y1 - y0) / (x1 - x0);
    const at = (x, dy, z) => V(x, y0 + slope * (x - x0) + dy, z);
    for (const s of [1, -1]) {
      const n = V(0, 0.45, 0.89 * s);
      windowRow(lk, kit, M, r, at(x0 + 1.5, 1.9, s * 10.1), at(x1 - 1.5, 1.9, s * 10.1), n, { color: WARM, spacing: 1.8 });
      windowRow(lk, kit, M, r, at(x0 + 1.5, 3.7, s * 9.25), at(x1 - 1.5, 3.7, s * 9.25), n, { color: COOL, spacing: 1.8, density: 0.5 });
      windowRow(lk, kit, M, r, at(x0 + 3, 7, s * 5), at(x1 - 3.5, 7, s * 5), V(0, 0.36, 0.93 * s), { color: WARM, spacing: 2.4, density: 0.55 });
      kit.beam(M.copper, at(x0 + 0.4, 5.8, s * 7.2), at(x1 - 0.4, 5.8, s * 7.2), 0.32, 8);
      kit.beam(M.hullTrim, at(x0 + 0.4, 5.65, s * 6.2), at(x1 - 0.4, 5.65, s * 6.2), 0.18, 6);
      for (let x = x0 + 2.5; x < x1 - 2; x += 5.5) {
        // buttresses down the sloped flank
        kit.bar(M.hullDark, at(x, 0.2, s * 11.2), at(x, 5.2, s * 8.55), 0.55, 0.7, V(1, 0, 0).cross(V(0, 5, -s * 2.6)));
        if (r() < 0.6) kit.chamfer(M.frame, at(x + 2.4, 6.1, s * 7.3), [r.range(0.8, 2.4), r.range(0.5, 1.4), 1.3]);
      }
    }
    roofDetail(kit, M, r, [(x0 + x1) / 2, (y0 + y1) / 2 + 8.6, 0], [x1 - x0 - 8, 7], 22);
    // handrails
    for (const s of [1, -1]) {
      for (let x = x0 + 2; x < x1 - 2; x += 2.2) kit.beam(M.frame, at(x, 8.6, s * 4.2), at(x, 9.75, s * 4.2), 0.05, 5);
      kit.beam(M.frame, at(x0 + 2, 9.75, s * 4.2), at(x1 - 2.5, 9.75, s * 4.2), 0.06, 5);
    }
    // joint collar
    kit.chamfer(M.hullDark, [x1 - 0.1, y1 + 2.6, 0], [0.9, 5.8, 21]);
  };

  spineSection(fixed, lights, group, -204, -166, 1);
  spineSection(fixed, lights, group, -118, -80, 2);
  module('spineA', { start: 0.1, dur: 0.15, off: [6, 25, 10], centre: [-61, 34, 0] }, (k, l, g) => spineSection(k, l, g, -80, -42, 3));
  module('spineB', { start: 0.25, dur: 0.15, off: [-4, 34, -8], centre: [-23, 33, 0] }, (k, l, g) => spineSection(k, l, g, -42, -4, 4));
  spineSection(fixed, lights, group, -4, 30, 5);
  spineSection(fixed, lights, group, 30, 62, 6);
  spineSection(fixed, lights, group, 62, 96, 7);

  // --- command tower ------------------------------------------------------------
  {
    const r = makeRng(seed, 'tower');
    const base = T(-142);
    deckBlock(fixed, lights, M, r, [-142, base + 6.4, 0], [44, 12.8, 24], { rows: 3, roofClutter: 26 });
    for (const s of [1, -1]) {
      deckBlock(fixed, lights, M, r, [-150, base + 3.6, s * 15.5], [24, 7, 7], { mat: M.hullTrim, rows: 2, roofClutter: 8 });
      for (let i = 0; i < 4; i++) fixed.beam(M.copper, [-128 + i * 1.6, base, s * 12.8], [-128 + i * 1.6, base + 12, s * 12.8], 0.32, 8);
    }
    deckBlock(fixed, lights, M, r, [-147, base + 20, 0], [24, 14.4, 16], { mat: M.hullTrim, rows: 4, roofClutter: 6 });
    add(group, prism(-155, octagon(0, base + 29, 5, 2.4), -137, octagon(0, base + 29, 5, 2.4)), M.hullDark);
    // lift shafts, conduits and collars round the neck under the bridge
    for (const s of [1, -1]) {
      for (let i = 0; i < 6; i++) fixed.beam(i % 3 ? M.copper : M.hullTrim, [-153 + i * 3, base + 26.6, s * 5.3], [-153 + i * 3, base + 31.4, s * 5.3], 0.24, 8);
      fixed.chamfer(M.hullTrim, [-146, base + 28, s * 5.4], [18.6, 0.5, 0.8]);
      fixed.chamfer(M.hullTrim, [-146, base + 30.4, s * 5.4], [18.6, 0.5, 0.8]);
      fixed.chamfer(M.hullLight, [-138, base + 20, s * 9.4], [3.4, 14.4, 2.8]);
      for (let y = 14; y < 27; y += 1.6) fixed.box(M.hullDark, [-136.2, base + y, s * 9.4], [0.3, 0.7, 1.6]);
    }
    // sloped glacis in front of the tower
    add(group, prism(-120, [[-10, base + 12.6], [-12, base], [12, base], [10, base + 12.6]], -104, [[-6, T(-104) + 1.4], [-9, T(-104)], [9, T(-104)], [6, T(-104) + 1.4]]), M.hullLight);
    windowRow(lights, fixed, M, r, V(-119, base + 10, -6), V(-119, base + 10, 6), V(0.6, 0.8, 0), { color: COOL, spacing: 1.6 });
  }

  module('bridge', { start: 0.66, dur: 0.17, off: [3, 27, 4], centre: [-142, T(-142) + 34, 0] }, (kit, lk, g) => {
    const r = makeRng(seed, 'bridge');
    const y = T(-142) + 34.4;
    const sec = (hz, h, dy = 0) => octagon(0, y + dy, hz, h, 0.28);
    add(g, prism(-154, sec(17, 3.2), -141, sec(20, 3.9)), M.hullLight);
    add(g, prism(-141, sec(20, 3.9), -131, sec(15, 2.6)), M.hullLight);
    kit.chamfer(M.hullTrim, [-145, y + 4.5, 0], [15, 1.3, 26]);
    kit.chamfer(M.hullDark, [-146, y + 5.7, 0], [9, 1.2, 12]);
    kit.chamfer(M.accent, [-148, y - 3.9, 0], [10, 0.5, 30]);
    // bridge glazing
    for (const s of [1, -1]) {
      windowRow(lk, kit, M, r, V(-130.7, y + 0.5, s * 1), V(-131.2, y + 0.5, s * 13), V(1, 0, 0), { color: COOL, w: 1.3, h: 1.15, spacing: 1.55, density: 1 });
      windowRow(lk, kit, M, r, V(-153, y + 0.6, s * 18.6), V(-142.5, y + 0.6, s * 20.3), V(-0.1, 0, s), { color: WARM, w: 1, h: 0.9, spacing: 1.5, density: 0.9 });
      windowRow(lk, kit, M, r, V(-140, y + 0.6, s * 20.2), V(-131.5, y + 0.6, s * 15.4), V(0.45, 0, s), { color: COOL, w: 1, h: 0.9, spacing: 1.45, density: 0.9 });
      // wing-tip sensor pods
      kit.beam(M.hullLight, [-152, y, s * 20.5], [-138, y, s * 20.5], 1.7, 16);
      kit.sphere(M.hullDark, [-138, y, s * 20.5], 1.7);
      kit.beam(M.frame, [-145, y + 1.5, s * 20.5], [-145, y + 8, s * 20.5], 0.14, 6);
      lk.sphere(M.nav, [-145, y + 8.2, s * 20.5], 0.45, { color: s > 0 ? new THREE.Color(0.1, 1, 0.3) : new THREE.Color(1, 0.08, 0.05), lamp: [-145, 0.3, 0, 1] }, 10, 8);
      kit.dome(M.white, [-146, y + 5.1, s * 8.5], 2.6);
    }
    roofDetail(kit, M, r, [-145, y + 6.3, 0], [7, 10], 14);
    // wing walkways, instrument boxes and whip aerials make the bridge read at size
    roofDetail(kit, M, r, [-143, y + 3.9, 14.5], [14, 6], 22);
    roofDetail(kit, M, r, [-143, y + 3.9, -14.5], [14, 6], 22);
    for (const s of [1, -1]) {
      for (let x = -151; x <= -133; x += 2) kit.beam(M.frame, [x, y + 3.8, s * 12.6], [x, y + 5, s * 12.6], 0.06, 5);
      kit.beam(M.frame, [-151, y + 5, s * 12.6], [-133, y + 5, s * 12.6], 0.07, 5);
      for (let x = -152; x <= -134; x += 3.6) kit.chamfer(M.hullDark, [x, y - 4.1, s * r.range(5, 15)], [r.range(1.4, 2.8), r.range(0.6, 1.5), r.range(1.4, 3)]);
      kit.beam(M.hullDark, [-153.6, y + 0.2, s * 6], [-157, y + 0.2, s * 6], 0.5, 10);
      for (let i = 0; i < 3; i++) kit.beam(M.copper, [-152 + i * 8, y - 3.6, s * 12], [-148 + i * 8, y - 3.6, s * 17], 0.16, 6);
    }
  });

  module('mast', { start: 0.78, dur: 0.15, off: [-6, 18, -6], centre: [-148, T(-148) + 50, 0] }, (kit, lk) => {
    const r = makeRng(seed, 'mast');
    const y = T(-142) + 40.6;
    kit.truss(M.frame, [-148, y, 0], [-148, y + 13, 0], 2.6, 2.6, 0.22, 0.1, V(1, 0, 0));
    kit.beam(M.hullTrim, [-148, y + 13, 0], [-148, y + 22, 0], 0.32, 8);
    kit.beam(M.frame, [-148, y + 22, 0], [-148, y + 27, 0], 0.1, 6);
    for (const [h, w] of [
      [6, 9],
      [12, 6.5],
      [18, 4],
    ]) {
      kit.beam(M.frame, [-148, y + h, -w], [-148, y + h, w], 0.14, 6);
      for (const s of [1, -1]) {
        kit.box(M.hullDark, [-148, y + h, s * w], [0.7, 1.5, 0.35]);
        lk.sphere(M.nav, [-148, y + h + 1, s * w], 0.26, { color: new THREE.Color(1, 0.7, 0.35), lamp: [-148, r(), 0, 1] }, 8, 6);
      }
    }
    dish(kit, M, V(-146, y + 9, 2.4), 2.8, V(1, 0.5, 0.6));
    dish(kit, M, V(-150, y + 3, -3), 2.1, V(-0.6, 0.6, -1));
    lk.sphere(M.nav, [-148, y + 27.3, 0], 0.55, { color: new THREE.Color(1, 0.1, 0.05), lamp: [-148, 0.1, 0, 2] }, 10, 8);
  });

  // --- forward deck house ---------------------------------------------------------
  {
    const r = makeRng(seed, 'foredeck');
    const y = T(160);
    deckBlock(fixed, lights, M, r, [140, T(132) + 3.2, 0], [30, 6.4, 13], { rows: 2, roofClutter: 18 });
    deckBlock(fixed, lights, M, r, [136, T(132) + 8, 0], [15, 3.4, 9], { mat: M.hullTrim, rows: 1, roofClutter: 7 });
    fixed.add(G.cyl(24), M.hullTrim, trs([176, y - 0.6, 0], [5.2, 2.6, 5.2]));
    fixed.sphere(M.white, [176, y + 3.6, 0], 4.2, null, 28, 18);
    fixed.torus(M.accent, [176, y + 0.9, 0], 4.5, 0.3, [Math.PI / 2, 0, 0], null, 36);
    for (let i = 0; i < 9; i++) {
      const x = 188 + i * 7.4;
      const h = r.range(3, 10) * (1 - i * 0.07);
      fixed.beam(M.frame, [x, T(x), 0], [x, T(x) + h, 0], 0.13, 6);
      fixed.box(M.hullDark, [x, T(x) + 0.7, 0], [1.6, 1.4, 1.6]);
      fixed.beam(M.frame, [x, T(x) + h * 0.7, -1.2], [x, T(x) + h * 0.7, 1.2], 0.07, 5);
    }
  }
  module('foreDish', { start: 0.56, dur: 0.14, off: [10, 16, 8], centre: [118, T(118) + 7, 0] }, (kit) => {
    kit.add(G.cyl(18), M.hullTrim, trs([118, T(118) + 1.8, 0], [3.2, 3.6, 3.2]));
    dish(kit, M, V(118, T(118) + 7, 0), 7.4, V(0.5, 1, 0.55));
  });

  // --- aft deck tankage -----------------------------------------------------------
  {
    const r = makeRng(seed, 'aftdeck');
    for (const z of [-8, 0, 8]) {
      const y = T(-230) + 4;
      fixed.beam(z === 0 ? M.white : M.foil, [-250, y, z], [-214, y - 1.4, z], 3.4, 20);
      fixed.sphere(M.hullLight, [-250, y, z], 3.4, null, 20, 12);
      fixed.sphere(M.hullLight, [-214, y - 1.4, z], 3.4, null, 20, 12);
      for (let x = -246; x < -216; x += 7) {
        fixed.torus(M.hullDark, [x, y - ((x + 250) / 36) * 1.4, z], 3.45, 0.28, [0, Math.PI / 2, 0], null, 28);
        fixed.box(M.frame, [x, y - 3.4, z], [0.7, 2.4, 4]);
      }
    }
    roofDetail(fixed, M, r, [-209, T(-209) + 0.3, 0], [6, 26], 16);
  }

  // --- side nacelles ---------------------------------------------------------------
  const NY = -6;
  const NZ = 68;
  const nacelleBands = (kit, x, z, h) => {
    const o = octagon(z, NY, h + 0.45, h * 0.92 + 0.45);
    for (let i = 0; i < 8; i++) {
      const a = o[i];
      const b = o[(i + 1) % 8];
      kit.bar(M.hullTrim, [x, a[1], a[0]], [x, b[1], b[0]], 1.4, 0.7, V(0, (a[1] + b[1]) / 2 - NY, (a[0] + b[0]) / 2 - z));
    }
  };
  const sec = (z, h) => octagon(z, NY, h, h * 0.92);

  const nacelleAft = (side) => {
    const z = side * NZ;
    const r = makeRng(seed, 'nacA' + side);
    add(group, prism(-286, sec(z, 8.4), -270, sec(z, 10.6)), M.hullTrim);
    add(group, prism(-270, sec(z, 10.6), -214, sec(z, 10.6)), M.hullLight);
    for (const x of [-285, -270, -252, -234, -214]) nacelleBands(fixed, x, z, x === -285 ? 8.6 : 10.6);
    for (let x = -264; x < -218; x += 6) {
      fixed.box(M.hullDark, [x, NY + 9.9, z], [3.6, 0.4, 5]);
      fixed.box(M.hullDark, [x, NY - 9.9, z], [3.6, 0.4, 5]);
    }
    windowRow(lights, fixed, M, r, V(-264, NY + 2, z + side * 10.65), V(-220, NY + 2, z + side * 10.65), V(0, 0, side), { color: COOL, spacing: 2.2, density: 0.5 });
    fixed.chamfer(M.accent, [-246, NY - 2.6, z + side * 10.7], [30, 1.5, 0.35]);
    for (const dy of [-6.4, 6.4]) {
      fixed.beam(M.copper, [-282, NY + dy, z + side * 7.2], [-214, NY + dy, z + side * 9.2], 0.45, 8);
    }
    const bellGroup = group;
    buildBell(bellGroup, fixed, M, glow, -300, NY, z, 8.2, 15);
    const a = new THREE.Object3D();
    a.position.set(-300, NY, z);
    a.userData.radius = 8.2;
    group.add(a);
    anchors.push(a);
  };
  const nacelleFore = (kit, lk, g, side) => {
    const z = side * NZ;
    const r = makeRng(seed, 'nacF' + side);
    add(g, prism(-214, sec(z, 10.6), -178, sec(z, 10.6)), M.hullLight);
    add(g, prism(-178, sec(z, 10.6), -156, sec(z, 8.8)), M.hullTrim);
    add(g, prism(-156, sec(z, 8.8), -136, sec(z, 5.6), false), M.hullLight);
    for (const [x, h] of [
      [-212, 10.6],
      [-196, 10.6],
      [-178, 10.6],
      [-156, 8.8],
    ])
      nacelleBands(kit, x, z, h);
    kit.torus(M.hullTrim, [-136, NY, z], 5.4, 0.85, [0, Math.PI / 2, 0], null, 40);
    kit.add(G.cone(0.05, 24), M.hullDark, trs([-137, NY, z], [4.2, 7, 4.2], [0, 0, -Math.PI / 2]));
    for (let a = 0; a < 12; a++) {
      const t = (a / 12) * Math.PI * 2;
      kit.beam(M.frame, [-137.5, NY, z], [-136.4, NY + Math.cos(t) * 5, z + Math.sin(t) * 5], 0.2, 5);
      lk.box(M.strip, [-136.2, NY + Math.cos(t + 0.26) * 5.4, z + Math.sin(t + 0.26) * 5.4], [0.5, 0.5, 0.5], null, { color: CYAN.clone(), lamp: [-136, 0.5, 0, 0] });
    }
    for (let x = -208; x < -180; x += 6) kit.box(M.hullDark, [x, NY + 9.9, z], [3.6, 0.4, 5]);
    windowRow(lk, kit, M, r, V(-208, NY + 2, z + side * 10.65), V(-182, NY + 2, z + side * 10.65), V(0, 0, side), { color: WARM, spacing: 2.2, density: 0.6 });
    kit.chamfer(M.accent, [-195, NY - 2.6, z + side * 10.7], [24, 1.5, 0.35]);
    for (let i = 0; i < 14; i++) {
      kit.chamfer(r.pick([M.hullTrim, M.hullDark, M.frame]), [r.range(-210, -180), NY + r.range(-5, 5), z - side * 10.8], [r.range(1, 4), r.range(0.8, 2.4), 0.9]);
    }
  };
  nacelleAft(1);
  nacelleAft(-1);
  nacelleFore(fixed, lights, group, -1);
  module('nacelle', { start: 0.34, dur: 0.18, off: [18, 4, 22], centre: [-178, NY, NZ] }, (k, l, g) => nacelleFore(k, l, g, 1));

  // pylons
  for (const side of [1, -1]) {
    for (const x of [-244, -192]) {
      const zh = side * (W(x) - 3);
      const zn = side * (NZ - 9);
      const s0 = [
        [Math.min(zh, zn), NY + 3.2],
        [Math.min(zh, zn), NY - 3.2],
        [Math.max(zh, zn), NY - 3.2],
        [Math.max(zh, zn), NY + 3.2],
      ];
      add(group, prism(x - 7, s0, x + 7, s0), M.hullTrim);
      fixed.chamfer(M.hullDark, [x, NY + 3.5, (zh + zn) / 2], [9, 0.8, Math.abs(zn - zh)]);
      fixed.beam(M.copper, [x + 8.2, NY, zh], [x + 8.2, NY, zn], 0.55, 8);
      fixed.beam(M.frame, [x - 9, NY + 10, side * (W(x) - 6)], [x - 7, NY + 8, zn + side * 2], 0.5, 8);
      fixed.beam(M.frame, [x + 9, NY + 10, side * (W(x) - 6)], [x + 7, NY + 8, zn + side * 2], 0.5, 8);
    }
    decals.flat(
      new THREE.Matrix4().makeRotationY(side > 0 ? 0 : Math.PI).setPosition(-232, NY + 4.4, side * (NZ + 11.05)),
      9,
      5.4,
      'num2'
    );
  }

  // --- radiator fins ----------------------------------------------------------------
  const fin = (kit, lk, g, side, up) => {
    const rootY = up > 0 ? 30 : -22;
    const rootZ = side * (up > 0 ? 29 : 30);
    const dir = V(0, up * 0.84, side * 0.54).normalize();
    const span = up > 0 ? 31 : 22;
    const P = (x, s) => V(x, rootY, rootZ).addScaledVector(dir, s);
    const pts = [P(-258, 0), P(-262, span), P(-232, span), P(-198, 0)];
    const n = V(1, 0, 0).cross(dir).normalize();
    for (let i = 0; i < 4; i++) kit.beam(M.hullLight, pts[i], pts[(i + 1) % 4], i === 3 ? 1.4 : 0.75, 8);
    // two textured faces: u runs from the root to the tip, v along the chord
    const uvs = [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ];
    for (const s of [1, -1]) {
      const q = pts.map((p) => p.clone().addScaledVector(n, s * 0.35));
      const geo = new THREE.BufferGeometry();
      const order = [0, 1, 2, 0, 2, 3];
      geo.setAttribute('position', new THREE.Float32BufferAttribute(order.flatMap((i) => q[i].toArray()), 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(order.flatMap((i) => uvs[i]), 2));
      geo.computeVertexNormals();
      add(g, geo, radiatorMat);
    }
    // coolant manifolds standing proud of the panel
    for (let i = 1; i < 6; i++) {
      const f = i / 6;
      const a = pts[0].clone().lerp(pts[3], f);
      const b = pts[1].clone().lerp(pts[2], f);
      for (const s of [1, -1]) kit.beam(M.hullDark, a.clone().addScaledVector(n, s * 0.5), b.clone().addScaledVector(n, s * 0.5), 0.2, 6);
    }
    for (const f of [0.34, 0.67]) kit.beam(M.hullTrim, pts[0].clone().lerp(pts[1], f), pts[3].clone().lerp(pts[2], f), 0.45, 8);
    lk.sphere(M.nav, pts[1], 0.7, { color: new THREE.Color(1, 0.12, 0.05), lamp: [-262, 0.4 + side * 0.1, 0, 2] }, 10, 8);
    kit.sphere(M.hullTrim, pts[2], 0.9, null, 10, 8);
  };
  module('finUpStarboard', { start: 0.46, dur: 0.15, off: [-6, 20, 12], centre: [-236, 43, 37] }, (k, l, g) => fin(k, l, g, 1, 1));
  module('finUpPort', { start: 0.52, dur: 0.15, off: [-4, 24, -10], centre: [-236, 43, -37] }, (k, l, g) => fin(k, l, g, -1, 1));
  fin(fixed, lights, group, 1, -1);
  fin(fixed, lights, group, -1, -1);

  // --- ventral keel -------------------------------------------------------------------
  const keel = (kit, lk, g, x0, x1, key) => {
    const r = makeRng(seed, 'keel' + key);
    const s = (x) => [
      [-3.4, -B_(x) + 0.4],
      [-1.4, -B_(x) - 11],
      [1.4, -B_(x) - 11],
      [3.4, -B_(x) + 0.4],
    ];
    add(g, prism(x0 + 0.4, s(x0), x1 - 0.4, s(x1)), M.hullTrim);
    kit.bar(M.hullLight, [x0 + 0.4, -B_(x0) - 11.3, 0], [x1 - 0.4, -B_(x1) - 11.3, 0], 3.6, 0.9, null, null, G.chamfer());
    for (const side of [1, -1]) {
      windowRow(lk, kit, M, r, V(x0 + 2, -B_(x0) - 4.5, side * 2.62), V(x1 - 2, -B_(x1) - 4.5, side * 2.62), V(0, -0.17, side), { color: WARM, spacing: 2, density: 0.6 });
      for (let x = x0 + 4; x < x1 - 2; x += 9) kit.box(M.hullDark, [x, -B_(x) - 5.6, side * 2.4], [1, 11, 0.8]);
    }
    for (let x = x0 + 6; x < x1 - 4; x += r.range(11, 18)) {
      const len = r.range(3, 9);
      kit.beam(M.frame, [x, -B_(x) - 11, 0], [x, -B_(x) - 11 - len, 0], 0.16, 6);
      lk.sphere(M.nav, [x, -B_(x) - 11.3 - len, 0], 0.3, { color: new THREE.Color(1, 0.5, 0.12), lamp: [x, r(), 0, 2] }, 8, 6);
    }
  };
  keel(fixed, lights, group, -96, -32, 1);
  module('keel', { start: 0.18, dur: 0.16, off: [8, -22, 6], centre: [8, -38, 0] }, (k, l, g) => keel(k, l, g, -32, 46, 2));
  keel(fixed, lights, group, 46, 112, 3);

  // --- forked bow -----------------------------------------------------------------------
  const prong = (kit, lk, g, side) => {
    const r = makeRng(seed, 'prong' + side);
    const y = -3;
    const at = (x, z, h) => octagon(side * z, y, h, h * 0.85, 0.4);
    add(g, prism(200, at(200, 24, 2.4), 214, at(214, 22.5, 3.7)), M.hullTrim);
    add(g, prism(214, at(214, 22.5, 3.7), 270, at(270, 16.5, 2.9)), M.hullLight);
    add(g, prism(270, at(270, 16.5, 2.9), 316, at(316, 11, 1.1)), M.hullLight);
    const zAt = (x) => (x < 270 ? 22.5 - ((x - 214) / 56) * 6 : 16.5 - ((x - 270) / 46) * 5.5) * side;
    const hAt = (x) => (x < 270 ? 3.7 - ((x - 214) / 56) * 0.8 : 2.9 - ((x - 270) / 46) * 1.8);
    for (let x = 216; x < 312; x += 8) {
      const h = hAt(x);
      kit.box(M.hullDark, [x, y + h * 0.82, zAt(x)], [3.4, 0.4, h * 0.9]);
      kit.box(M.hullTrim, [x + 3.6, y, zAt(x)], [0.9, h * 1.85, h * 2.12]);
      lk.box(M.strip, [x + 1, y, zAt(x) + side * (h + 0.1)], [3.2, 0.34, 0.2], null, { color: CYAN.clone(), lamp: [x, r(), 0, 0] });
    }
    kit.beam(M.frame, [316, y, zAt(316)], [330, y, zAt(316)], 0.22, 8);
    lk.sphere(M.nav, [330.3, y, zAt(316)], 0.55, { color: new THREE.Color(0.75, 0.9, 1), lamp: [330, 0.2 + side * 0.1, 0, 2] }, 10, 8);
    kit.chamfer(M.accent, [226, y - 1.4, zAt(226) + side * 3.35], [18, 0.9, 0.4]);
  };
  prong(fixed, lights, group, -1);
  module('prong', { start: 0.6, dur: 0.15, off: [16, 6, 18], centre: [262, -3, 17] }, (k, l, g) => prong(k, l, g, 1));
  for (const side of [1, -1]) {
    for (const x of [214, 244, 272]) {
      const zp = side * (x < 270 ? 22.5 - ((x - 214) / 56) * 6 : 16.4);
      fixed.beam(M.hullTrim, [x, -3, side * (W(x) - 2)], [x, -3, zp], 0.8, 8);
      fixed.beam(M.frame, [x - 7, 2, side * (W(x - 7) * 0.7)], [x, -2, zp], 0.3, 6);
    }
  }
  // chin sensor sphere
  fixed.add(G.cyl(20), M.hullTrim, trs([238, -B_(238) - 0.4, 0], [4.6, 3, 4.6]));
  fixed.sphere(M.glass, [238, -B_(238) - 3.4, 0], 3.8, null, 28, 18);
  fixed.torus(M.hullLight, [238, -B_(238) - 3.4, 0], 3.9, 0.34, [0, 0, 0], null, 36);

  // --- point defence / sensor blisters --------------------------------------------------
  const rt = makeRng(seed, 'turrets');
  const turret = (kit, x, k, u, side, aim) => {
    kit.push(frame(x, k, u, side, 0.55));
    kit.add(G.cyl(20), M.hullTrim, trs([0, 0.5, 0], [2.6, 1, 2.6]));
    kit.torus(M.hullDark, [0, 1.05, 0], 2.2, 0.22, [Math.PI / 2, 0, 0], null, 28);
    kit.at([0, 1.2, 0], [0, aim, 0]);
    kit.chamfer(M.hullLight, [0, 0.9, 0], [3.2, 1.8, 2.8]);
    kit.dome(M.hullTrim, [-0.2, 1.75, 0], 1.15);
    for (const z of [-0.8, 0.8]) {
      kit.beam(M.frame, [1.4, 1, z], [5.6, 1.35, z], 0.22, 8);
      kit.beam(M.hullDark, [1.4, 1, z], [2.8, 1.12, z], 0.4, 10);
    }
    kit.box(M.glass, [1.66, 1.2, 0], [0.1, 0.5, 0.7]);
    kit.pop();
    kit.pop();
  };
  for (const [x, k, u] of [
    [-92, 2, 0.1],
    [70, 1, 0.85],
    [118, 1, 0.6],
    [196, 1, 0.55],
    [-196, 1, 0.8],
  ]) {
    for (const side of [1, -1]) {
      if (x === 70 && side === 1) continue;
      if (side === 1 && x === -92) continue;
      turret(fixed, x, k, u, side, rt.range(-0.7, 0.7));
    }
  }

  fixed.build(group, { name: 'superstructure' });
  lights.build(group, { name: 'superLights' });
  group.add(decals.build());

  // --- animation -----------------------------------------------------------------------
  const q = new THREE.Quaternion();
  const pos = new THREE.Vector3();
  const axis = V(0.25, 1, 0.15).normalize();

  function offsetAt(m, p, out) {
    const t = clamp((p - m.start) / m.dur);
    if (t < 0.8) {
      const a = easeInOut(t / 0.8);
      const settle = Math.min(6, m.off.length() * 0.3);
      out.copy(m.off).normalize().multiplyScalar(settle * a).addScaledVector(m.off, 1 - a);
      return { t, spin: 0.16 * (1 - a) };
    }
    const v = (t - 0.8) / 0.2;
    const settle = Math.min(6, m.off.length() * 0.3);
    out.copy(m.off).normalize().multiplyScalar(settle * (1 - v * v * v));
    return { t, spin: 0 };
  }

  function setAssembly(p) {
    for (const m of modules) {
      const { spin } = offsetAt(m, p, pos);
      q.setFromAxisAngle(axis, spin * (m.off.x > 0 ? 1 : -1));
      m.group.quaternion.copy(q);
      // rotate about the module's own centre
      m.group.position.copy(m.centre).applyQuaternion(q).multiplyScalar(-1).add(m.centre).add(pos);
    }
  }

  function setPower(p) {
    radiatorMat.emissiveIntensity = 1.35 * smooth(0.55, 1, p);
  }

  const assemblyEvents = modules.map((m) => ({ p: m.start + m.dur, position: m.centre.clone(), strength: 0.7 + 0.3 * clamp(m.off.length() / 30) }));

  return { modules, offsetAt, setAssembly, setPower, anchors, assemblyEvents };
}
