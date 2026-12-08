// The layout: a narrow cobbled street opening into a market square.
import { M, Mesh } from './mesh.js';
import { house, chimney, awning, windowUnit, beam, packRGB } from './buildings.js';
import { buildTower } from './tower.js';
import { buildOak } from './tree.js';
import { addPerson, POSES } from './people.js';
import { addCat, addDog, addSparrow } from './animals.js';
import { lampPost, wallLamp, stall, fountain, cafeChair, cafeTable, bicycle, umbrella, barrel, bench, drain } from './props.js';
import { buildDistant } from './distant.js';
import { v3, lin, TAU, Rand } from '../util.js';
import { ANTENNA, CHIMNEY } from '../../strike/site.js';

// puddles: x, z, radius x, radius z. Placed where they hold the tower's reflection.
export const PUDDLES = [
  [-0.4, 52.6, 1.5, 2.9], [0.9, 47.4, 0.9, 1.4], [-1.75, 46.1, 0.85, 1.05], [-0.3, 39.0, 1.1, 2.0], [1.6, 31.0, 0.8, 1.5],
  [0.1, 24.6, 1.9, 3.1], [-1.4, 18.5, 1.2, 1.6], [2.8, 13.0, 2.6, 2.0], [-3.2, 8.2, 2.4, 1.7], [1.0, 2.0, 3.0, 2.2],
  [6.5, -4.0, 2.6, 3.0], [-5.5, -9.5, 2.2, 1.8], [0.5, -11.0, 2.8, 2.0], [9.0, 10.0, 1.8, 2.2], [-13.0, 3.0, 2.0, 2.4],
  [13.5, -9.0, 2.2, 1.9], [-10.5, 12.5, 1.7, 1.4], [4.5, 20.0, 0.8, 1.2], [0.4, 60.0, 1.2, 2.2], [-0.8, 68.0, 1.0, 1.8],
];

const YAW = { S: 0, N: Math.PI, E: Math.PI / 2, W: -Math.PI / 2 };

export function buildTown(progress = () => {}) {
  const R = new Rand(20260);
  const chunks = {};
  const proxy = new Mesh(65536);
  const lamps = [];
  const windows = [];
  const drips = [];
  const eaves = [];
  const chunk = (name) => (chunks[name] ||= new Mesh(16384));
  const ctx = { mesh: chunk('misc'), proxy, R, lamps, drips };
  const people = [];
  const glassPanes = [];

  const toWorld = (p, cx, cz, yaw) => {
    const c = Math.cos(yaw), s = Math.sin(yaw);
    return [cx + p[0] * c + p[2] * s, p[1], cz - p[0] * s + p[2] * c];
  };
  const dirWorld = (n, yaw) => {
    const c = Math.cos(yaw), s = Math.sin(yaw);
    return [n[0] * c + n[2] * s, n[1], -n[0] * s + n[2] * c];
  };

  const PLASTERS = [0xd6c29a, 0xc48a4a, 0xb0604a, 0x92a0a8, 0x9aa486, 0xdcd6c6, 0xc49288, 0xcbb27a, 0x8a9a9a, 0xd8cdb4];
  const ROOF_TILE = [0x8a3e26, 0x7a3624, 0x9a4a2a, 0x6a3424];
  const ROOF_SLATE = [0x3a444e, 0x2e363e, 0x44484e];
  const AWNINGS = [[0x8c2620, 0xd8ccb0], [0x1f5a40, 0xd8ccb0], [0x20406a, 0xcfc8b8], [0xa86a1c, 0x5a2218], [0x5a2440, 0xc8bca0]];

  function place(name, face, cx, cz, spec) {
    ctx.mesh = chunk(name);
    const yaw = YAW[face];
    const roofKind = spec.roof || (R.chance(0.55) ? 'tile' : 'slate');
    const full = {
      d: 8.5, floors: 3, jetty: 0.22, style: R.chance(0.62) ? 'timber' : 'plaster',
      wall: lin(R.pick(PLASTERS)), timber: lin(R.pick([0x2e2016, 0x241a14, 0x3e2a1a])),
      roof: roofKind, roofColor: lin(R.pick(roofKind === 'tile' ? ROOF_TILE : ROOF_SLATE)),
      shutters: R.chance(0.35) ? lin(R.pick([0x2a4438, 0x5a2a20, 0x2a3a5a, 0x4a5a4a])) : null,
      ...spec,
    };
    if (full.style === 'plaster') full.jetty = spec.jetty ?? 0.05;
    ctx.mesh.push().translate(cx, 0, cz).rotateY(yaw);
    proxy.push().translate(cx, 0, cz).rotateY(yaw);
    const res = house(ctx, full);
    // windows on the gable end that faces the square
    if (full.sideWindows) {
      const side = full.sideWindows === 'x1' ? 1 : -1;
      ctx.mesh.push().translate(side * full.w / 2, 0, -full.d / 2).rotateY((side * Math.PI) / 2);
      for (let f = 0; f < full.floors; f++) {
        const y = f === 0 ? 1.1 : 3.2 + (f - 1) * 2.75 + 0.82;
        for (const x of [-1.8, 1.5]) {
          ctx.mesh.use(M.PLASTER, full.wall, 0.85);
          const lit = R.chance(0.45) ? R.range(0.25, 0.8) : 0;
          const l = windowUnit(ctx, x, y, 0.95, 1.25, 0.13, { lit, depth: 0.1, mullions: 2, transoms: 3, flowers: R.chance(0.3) });
          if (l) {
            const p0 = [l.p[0], l.p[1], l.p[2]];
            const c = Math.cos((side * Math.PI) / 2), s = Math.sin((side * Math.PI) / 2);
            res.lights.push({ ...l, p: [side * full.w / 2 + p0[0] * c + p0[2] * s, p0[1], -full.d / 2 - p0[0] * s + p0[2] * c], n: [s, 0, c] });
          }
        }
        ctx.mesh.use(M.TIMBER, full.timber, 0.55);
        beam(ctx.mesh, -full.d / 2, y - 0.82 + (f === 0 ? 2.3 : 0.05), full.d / 2, y - 0.82 + (f === 0 ? 2.3 : 0.05), 0.02, 0.18, 0.05);
        for (const x of [-full.d / 2 + 0.1, -0.15, full.d / 2 - 0.1]) beam(ctx.mesh, x, f === 0 ? 0.4 : y - 0.78, x, y + 1.9, 0.02, 0.15, 0.045);
        beam(ctx.mesh, -0.1, y - 0.6, 1.0, y + 1.6, 0.02, 0.09, 0.035);
      }
      ctx.mesh.pop();
    }
    ctx.mesh.pop();
    proxy.pop();
    for (const l of res.lights) windows.push({ ...l, p: toWorld(l.p, cx, cz, yaw), n: dirWorld(l.n, yaw) });
    const a = res.anchors;
    const e = a.eave;
    if (e && !e.gable) eaves.push([toWorld([e.x0, e.y - 0.1, e.z + 0.12], cx, cz, yaw), toWorld([e.x1, e.y - 0.1, e.z + 0.12], cx, cz, yaw)]);
    return { ...res, spec: full, cx, cz, yaw, world: (p) => toWorld(p, cx, cz, yaw), dir: (n) => dirWorld(n, yaw) };
  }

  progress(0.04);
  // ---- the narrow street ----
  const left = [[26, 34], [34, 42.5], [42.5, 50], [50, 59], [59, 68], [68, 78]];
  const right = [[26, 33], [33, 41], [41, 50], [50, 58], [58, 66], [66, 78]];
  const leftSpecs = [
    { style: 'timber', wall: lin(0xd6c29a), shop: true, sign: 'teapot', awning: AWNINGS[1], floors: 3 },
    { style: 'timber', wall: lin(0xb0604a), gable: true, floors: 3 },
    { style: 'plaster', wall: lin(0x9aa486), shop: true, sign: 'boot', floors: 3, shutters: lin(0x2a4438) },
    { style: 'timber', wall: lin(0xdcd6c6), shop: true, sign: 'pretzel', awning: AWNINGS[0], floors: 3, flowers: 0.5 },
    { style: 'timber', wall: lin(0xc48a4a), gable: true, floors: 3, shop: true, sign: 'key' },
    { style: 'plaster', wall: lin(0x92a0a8), floors: 3 },
  ];
  const rightSpecs = [
    { style: 'timber', wall: lin(0xcbb27a), gable: true, floors: 3 },
    { style: 'plaster', wall: lin(0xc49288), floors: 3, doorX: -1.9, shop: false, shutters: lin(0x2a3a5a) },
    { style: 'timber', wall: lin(0xd8cdb4), shop: true, sign: 'fish', awning: AWNINGS[2], floors: 3 },
    { style: 'timber', wall: lin(0xb0604a), shop: true, sign: 'key', floors: 3, flowers: 0.45 },
    { style: 'plaster', wall: lin(0xc48a4a), gable: true, floors: 3 },
    { style: 'timber', wall: lin(0xd6c29a), floors: 3 },
  ];
  const streetHouses = [];
  left.forEach(([a, b], i) => streetHouses.push({ side: -1, z0: a, z1: b, ...place('streetL', 'E', -3.4, (a + b) / 2, { w: b - a, d: 8, groundH: 3.2, floorH: 2.75, ...leftSpecs[i] }) }));
  right.forEach(([a, b], i) => streetHouses.push({ side: 1, z0: a, z1: b, ...place('streetR', 'W', 3.4, (a + b) / 2, { w: b - a, d: 8, groundH: 3.15, floorH: 2.7, ...rightSpecs[i] }) }));

  // the two corner houses, their gable ends turned to the square
  const catHouse = place('cornerL', 'E', -3.4, 21, { w: 10, d: 8.1, groundH: 3.2, floorH: 2.75, style: 'timber', wall: lin(0xdcd6c6), shop: true, sign: 'pretzel', catWindow: { floor: 2, x: 1.25 }, sideWindows: 'x1', litChance: 0.4, gable: false, dormers: 1, jetty: 0.2 });
  place('cornerR', 'W', 3.4, 21, { w: 10, d: 8.1, groundH: 3.15, floorH: 2.7, style: 'timber', wall: lin(0xc48a4a), shop: true, sign: 'boot', awning: AWNINGS[3], sideWindows: 'x0' });
  progress(0.1);

  // ---- around the square ----
  place('squareS', 'N', -15.75, 16, { w: 8.5, d: 9, awning: AWNINGS[4], shop: true });
  place('squareS', 'N', -25, 16, { w: 10, d: 9, gable: true });
  place('squareS', 'N', 15.75, 16, { w: 8.5, d: 9, shop: true, sign: 'teapot' });
  place('squareS', 'N', 25, 16, { w: 10, d: 9 });
  place('squareN', 'S', -16.75, -16.2, { w: 6.5, d: 9.5, style: 'timber', gable: false, shop: true, sign: 'fish', chimneys: 0, dormers: 1, wall: lin(0xd6c29a) });
  place('squareN', 'S', -10.5, -16.2, { w: 6, d: 9.5, gable: true, style: 'timber', wall: lin(0xb0604a) });
  place('squareN', 'S', -4.65, -16.2, { w: 6.3, d: 9.5, style: 'plaster', wall: lin(0xdcd6c6), floors: 3, awning: AWNINGS[1], shop: true });
  place('squareN', 'S', 11.4, -16.2, { w: 5.6, d: 9.5, gable: true, style: 'timber', wall: lin(0xcbb27a), shop: true, sign: 'key' });
  place('squareN', 'S', 17.1, -16.2, { w: 5.8, d: 9.5, style: 'plaster', wall: lin(0x92a0a8) });
  progress(0.16);
  const antennaHouse = place('squareE', 'W', 20, -5.5, { w: 9, d: 8, style: 'plaster', wall: lin(0xc49288), floors: 4, floorH: 2.6, groundH: 3.1, roof: 'tile', shop: true, sign: 'boot', chimneys: 1 });
  place('squareE', 'W', 20, 3.5, { w: 9, d: 8, style: 'timber', wall: lin(0xd8cdb4), shop: false, awning: null, doorX: 3.2, litChance: 0.6 });
  place('squareE', 'W', 20, 12, { w: 8, d: 8, gable: true, style: 'timber', wall: lin(0x9aa486) });
  place('squareE', 'W', 20.5, -19, { w: 10, d: 8, wall: lin(0xc48a4a), floors: 3 });
  place('squareW', 'E', -20, -20.5, { w: 11, d: 8, wall: lin(0x92a0a8), floors: 3 });
  place('squareW', 'E', -20, -10.5, { w: 9, d: 8, style: 'timber', wall: lin(0xc49288), gable: true, shop: true, sign: 'teapot' });
  place('squareW', 'E', -20, 5.5, { w: 7, d: 8, style: 'timber', wall: lin(0xd6c29a), shop: true, sign: 'pretzel', awning: AWNINGS[0] });
  place('squareW', 'E', -20, 12.5, { w: 7, d: 8, style: 'plaster', wall: lin(0xdcd6c6) });
  progress(0.22);

  // ---- a ring of houses behind, seen from the rooftops ----
  const ringSpecs = [
    ['S', -26, -30, 9], ['S', -16, -31, 8], ['S', -6, -33, 9], ['S', 12, -32, 8.5], ['S', 22, -31, 9], ['S', 33, -30, 9],
    ['E', -32, -18, 9], ['E', -32, -7, 8], ['E', -33, 6, 9], ['E', -32, 18, 8], ['W', 32, -18, 9], ['W', 32.5, -6, 9], ['W', 32, 5, 8], ['W', 33, 16, 9],
    ['N', -26, 30, 9], ['N', -16, 31, 8], ['N', 16, 31, 8], ['N', 26, 30, 9],
    ['E', -15, 42, 8], ['E', -15.5, 52, 9], ['E', -15, 63, 8], ['E', -15, 74, 9], ['W', 15, 42, 8], ['W', 15.5, 52, 9], ['W', 15, 63, 8], ['W', 15, 74, 9],
    ['S', -26, -43, 9], ['S', -9, -44, 10], ['S', 8, -45, 9], ['S', 26, -43, 10], ['E', -43, -26, 9], ['E', -43, -2, 10], ['E', -43, 22, 9], ['W', 43, -26, 10], ['W', 43, -2, 9], ['W', 43, 22, 10],
    ['N', -34, 43, 9], ['N', 33, 43, 9], ['E', -28, 60, 9], ['W', 28, 60, 9], ['E', -28, 80, 9], ['W', 28, 82, 9], ['N', -10, 90, 10], ['N', 8, 92, 9],
  ];
  for (const [face, x, z, w] of ringSpecs) {
    place('ring', face, x, z, { w, d: 7.5, floors: R.chance(0.3) ? 2 : 3, tiled: false, litChance: 0.3, shop: false, jetty: 0.1, downpipe: false, flowers: 0, shutters: null });
  }
  progress(0.3);

  // ---- the tower and the oak ----
  ctx.mesh = chunk('tower');
  const tower = buildTower(ctx);
  windows.push(...tower.lights);
  ctx.mesh = chunk('oak');
  const oak = buildOak(ctx);
  progress(0.36);

  // ---- the corona chimney and the old television aerial ----
  ctx.mesh = chunk('squareN');
  {
    const w = 0.7;
    chimney(ctx, CHIMNEY.x + 0.175, CHIMNEY.z, 10.4, CHIMNEY.y - 0.94, w, 0.55, true);
  }
  ctx.mesh = chunk('squareE');
  {
    const m = ctx.mesh;
    chimney(ctx, ANTENNA.x + 0.35, ANTENNA.z + 0.1, antennaHouse.anchors.topY, ANTENNA.y - 2.2, 0.7, 0.55, false);
    m.use(M.METAL, lin(0x8a9096), 0.2, 1);
    m.tube([[ANTENNA.x, ANTENNA.y - 2.6, ANTENNA.z], [ANTENNA.x, ANTENNA.y, ANTENNA.z]], 0.018, 8);
    m.tube([[ANTENNA.x - 0.75, ANTENNA.y - 0.38, ANTENNA.z], [ANTENNA.x + 0.65, ANTENNA.y - 0.38, ANTENNA.z]], 0.012, 6);
    for (let i = 0; i < 7; i++) {
      const x = ANTENNA.x - 0.72 + i * 0.22;
      const l = 0.5 - i * 0.04;
      m.tube([[x, ANTENNA.y - 0.38, ANTENNA.z - l], [x, ANTENNA.y - 0.38, ANTENNA.z + l]], 0.006, 5);
    }
    m.tube([[ANTENNA.x - 0.35, ANTENNA.y - 1.2, ANTENNA.z - 0.3], [ANTENNA.x - 0.35, ANTENNA.y - 1.2, ANTENNA.z + 0.3]], 0.006, 5);
    m.tube([[ANTENNA.x - 0.35, ANTENNA.y - 1.2, ANTENNA.z], [ANTENNA.x, ANTENNA.y - 1.2, ANTENNA.z]], 0.008, 5);
    m.use(M.IRON, lin(0x0c0a08), 0.5);
    m.tube([[ANTENNA.x, ANTENNA.y - 0.4, ANTENNA.z], [ANTENNA.x + 0.12, ANTENNA.y - 1.6, ANTENNA.z + 0.05], [ANTENNA.x + 0.4, ANTENNA.y - 3.2, ANTENNA.z + 0.1]], 0.006, 4);
  }

  // ---- the cat's window ----
  ctx.mesh = chunk('cornerL');
  let catPos = null, catWin = null;
  {
    const m = ctx.mesh;
    const a = catHouse.anchors.cat;
    m.push().translate(catHouse.cx, 0, catHouse.cz).rotateY(catHouse.yaw).translate(a.x, a.y, a.z);
    const w = a.w, h = a.h, depth = 0.95;
    // little room behind the glass
    m.use(M.PLASTER, lin(0x8a4a34), 0.9, 2, 31);
    m.quad([-w / 2, -0.05, -depth], [w / 2, -0.05, -depth], [w / 2, h + 0.05, -depth], [-w / 2, h + 0.05, -depth]);
    m.use(M.PLASTER, lin(0x6a3a2a), 0.9, 2, 32);
    m.quad([-w / 2, 0, 0], [-w / 2, 0, -depth], [-w / 2, h, -depth], [-w / 2, h, 0]);
    m.quad([w / 2, 0, -depth], [w / 2, 0, 0], [w / 2, h, 0], [w / 2, h, -depth]);
    m.quad([-w / 2, h, -depth], [w / 2, h, -depth], [w / 2, h, 0], [-w / 2, h, 0], null, [0, -1, 0]);
    m.use(M.WOOD, lin(0x5a3a22), 0.25, 1, 40);
    m.cbox(-w / 2, -0.05, -0.42, w / 2, 0.0, 0.05, 0.012);
    // curtains tied back
    for (const s of [-1, 1]) {
      m.use(M.CLOTH, lin(0x7a2420), 0.8, 2, s * 5 + 9);
      m.surface((u, v) => {
        const pinch = 1 - Math.exp(-((v - 0.35) ** 2) * 18) * 0.6;
        const x = s * (w / 2 - u * 0.24 * pinch);
        return [x, h - (1 - v) * h * 0.98 + 0.0, -0.16 + Math.sin(u * 17 + v * 3) * 0.028];
      }, 20, 24, [0.3, h], s > 0);
      m.use(M.GILT, lin(0x9a7a30), 0.3);
      m.tube([[s * w / 2, h * 0.36, -0.12], [s * (w / 2 - 0.14), h * 0.34, -0.12]], 0.012, 6);
    }
    // a geranium pot and a cup beside the cat
    m.push().translate(0.31, 0.0, -0.2);
    m.use(M.TILE, lin(0xa8502c), 0.45, 2);
    m.lathe([[0.05, 0], [0.075, 0.12], [0.085, 0.13], [0.07, 0.13]], 18);
    // rounded geranium leaves on stalks, with a few heads of small blooms
    for (let i = 0; i < 60; i++) {
      const p = [R.range(-0.085, 0.085), 0.165 + R.range(-0.02, 0.085), R.range(-0.075, 0.075)];
      m.use(M.LEAF, lin(0x2a4a1c), 0.4, 0, i);
      m.tube([[p[0] * 0.2, 0.12, p[2] * 0.2], [p[0] * 0.7, p[1] - 0.035, p[2] * 0.7], p], 0.0022, 4);
      const rr = R.range(0.016, 0.03), yaw = R.f() * TAU, tip = R.range(0.2, 0.8);
      const ax = [Math.cos(yaw), -tip * 0.5, Math.sin(yaw)], bx = [-Math.sin(yaw), R.range(-0.25, 0.25), Math.cos(yaw)];
      const ring = (k) => {
        const a = (k / 11) * TAU;
        const wob = 1 + 0.1 * Math.sin(a * 5);
        return [0, 1, 2].map((j) => p[j] + (ax[j] * Math.cos(a) + bx[j] * Math.sin(a)) * rr * wob + (j === 1 ? Math.cos(a * 2) * rr * 0.12 : 0));
      };
      for (let k = 0; k < 11; k++) m.triangle(p, ring(k + 1), ring(k));
    }
    for (let h = 0; h < 3; h++) {
      const c = [R.range(-0.05, 0.05), 0.275 + R.range(0, 0.03), R.range(-0.04, 0.04)];
      m.use(M.LEAF, lin(0x2a4a1c), 0.4, 0, 70 + h);
      m.tube([[0, 0.12, 0], c], 0.0024, 4);
      m.use(M.LEAF, lin(0xc01c18), 0.45, 1, 80 + h);
      for (let k = 0; k < 16; k++) {
        const q = [c[0] + R.gauss() * 0.011, c[1] + R.gauss() * 0.007, c[2] + R.gauss() * 0.011];
        const s = 0.0075;
        m.quad([q[0] - s, q[1], q[2]], [q[0], q[1] - s * 0.3, q[2] + s], [q[0] + s, q[1], q[2]], [q[0], q[1] + s * 0.3, q[2] - s]);
      }
    }
    m.pop();
    // table lamp deep in the room
    // pleated silk shade, glowing from inside
    m.use(M.CLOTH, [0.9, 0.55, 0.28], 0.8, 2, 3);
    m.push().translate(-0.28, 0.28, -0.7);
    m.surface((u, v) => {
      const a = u * TAU;
      const r = (0.135 - 0.062 * v) * (1 + 0.025 * Math.sin(a * 26));
      return [Math.cos(a) * r, v * 0.16, Math.sin(a) * r];
    }, 104, 6, [1.2, 0.16], false);
    m.use(M.GILT, lin(0x8a6a2c), 0.3);
    m.lathe([[0.1345, 0.002], [0.137, -0.006]], 40);
    m.use(M.GILT, lin(0x8a6a2c), 0.3);
    m.lathe([[0.07, -0.28], [0.015, -0.2], [0.012, 0.02]], 12);
    m.pop();
    // a framed landscape
    m.use(M.GILT, lin(0x9a7a30), 0.3);
    m.box(0.0, 0.74, -depth, 0.38, 1.06, -depth + 0.025);
    m.use(M.PAINT, lin(0x3a5a6a), 0.35, 2, 3);
    m.box(0.03, 0.77, -depth + 0.02, 0.35, 1.03, -depth + 0.03);
    // frame, mullions and sill outside
    m.use(M.PAINT, lin(0x2c1d12), 0.35, 0, 5);
    const f = 0.055;
    m.cbox(-w / 2, 0.0, -0.045, w / 2, f, 0.02, 0.008);
    m.cbox(-w / 2, h - f, -0.045, w / 2, h, 0.02, 0.008);
    m.cbox(-w / 2, f, -0.045, -w / 2 + f, h - f, 0.02, 0.008);
    m.cbox(w / 2 - f, f, -0.045, w / 2, h - f, 0.02, 0.008);
    m.box(-w / 2 + f, h * 0.66 - 0.018, -0.04, w / 2 - f, h * 0.66 + 0.018, 0.0);
    m.box(-0.016, h * 0.66, -0.04, 0.016, h - f, 0.0);
    m.use(M.STONE, lin(0x8a8378), 0.2, 0, 12);
    m.cbox(-w / 2 - 0.09, -0.1, -0.02, w / 2 + 0.09, -0.005, 0.12, 0.018);
    m.use(M.TIMBER, lin(0x2e2016), 0.55);
    m.cbox(-w / 2 - 0.1, h, -0.04, w / 2 + 0.1, h + 0.13, 0.055, 0.012);
    m.pop();
    const wp = catHouse.world([a.x - 0.04, a.y, a.z - 0.19]);
    catPos = [wp[0], wp[1], wp[2]];
    addCat(m, proxy, catPos, catHouse.yaw + 0.04, 0.36, -0.3);
    catWin = { c: catHouse.world([a.x, a.y + h / 2, a.z - 0.025]), n: catHouse.dir([0, 0, 1]), w: w - 0.08, h: h - 0.06 };
    glassPanes.push(catWin);
    lamps.push({ p: catHouse.world([a.x - 0.28, a.y + 0.36, a.z - 0.62]), color: [1.0, 0.6, 0.28], intensity: 0.55, kind: 'cat' });
    proxy.push().translate(catHouse.cx, 0, catHouse.cz).rotateY(catHouse.yaw).translate(a.x, a.y, a.z);
    proxy.use(M.WINDOW, [0.45, 0.22, 0.1], 1, 1);
    proxy.quad([-w / 2, 0, -0.5], [w / 2, 0, -0.5], [w / 2, h, -0.5], [-w / 2, h, -0.5]);
    proxy.pop();
  }

  progress(0.4);
  // ---- lanterns ----
  ctx.mesh = chunk('lamps');
  wallLamp(ctx, -3.4, 3.62, 25.2, 1, 0);
  wallLamp(ctx, 3.4, 3.55, 33.1, -1, 0);
  wallLamp(ctx, -3.4, 3.62, 42.4, 1, 0);
  wallLamp(ctx, 3.4, 3.55, 49.9, -1, 0);
  wallLamp(ctx, -3.4, 3.62, 58.9, 1, 0);
  wallLamp(ctx, 3.4, 3.55, 66.2, -1, 0);
  lampPost(ctx, -10.5, -12.2);
  lampPost(ctx, 10.8, -12.0);
  lampPost(ctx, -14.5, 11.5);
  lampPost(ctx, 6.4, 12.6);
  lampPost(ctx, -3.2, -12.8);
  lampPost(ctx, 15.2, -0.6);
  wallLamp(ctx, -19.9, 3.7, -2.0, 1, 0);
  wallLamp(ctx, 20, 3.6, 8.2, -1, 0);
  wallLamp(ctx, -12.6, 3.7, 16, 0, -1);
  wallLamp(ctx, 13.0, 3.7, -16.2, 0, 1);

  // two warm floodlights wash the clock tower from the square, as old towns do
  for (const x of [-3.4, 9.2]) {
    const p = [x, 0.3, -11.2];
    const aim = [2.5 - x, 25 - 0.3, -18.6 + 11.2];
    const l = Math.hypot(...aim);
    lamps.push({ p, color: [1.0, 0.62, 0.3], intensity: 175, kind: 'flood', dir: [aim[0] / l, aim[1] / l, aim[2] / l] });
    ctx.mesh.use(M.IRON, lin(0x14120e), 0.4);
    ctx.mesh.cbox(x - 0.16, 0.0, -11.1, x + 0.16, 0.22, -10.86, 0.03);
  }

  // ---- market ----
  progress(0.44);
  ctx.mesh = chunk('market');
  const stalls = [
    [-7.4, -8.0, 0.18, 0, 1], [-12.6, -4.6, 1.05, 1, 2], [-12.2, 7.6, 2.2, 2, 3], [7.6, -9.4, -0.2, 3, 4],
  ];
  for (const [x, z, yaw, a, s] of stalls) stall(ctx, x, z, yaw, lin(AWNINGS[a][0]), lin(AWNINGS[a][1]), s * 7);
  ctx.mesh = chunk('fountain');
  const spouts = fountain(ctx, -7.6, 1.6);
  progress(0.48);

  // café on the east side
  ctx.mesh = chunk('cafe');
  ctx.mesh.push().translate(20, 0, 3.5).rotateY(-Math.PI / 2);
  proxy.push().translate(20, 0, 3.5).rotateY(-Math.PI / 2);
  awning(ctx, -0.3, 3.05, 6.4, 2.3, 0.5, lin(0x6a1c1c), lin(0xd8ccae));
  ctx.mesh.pop();
  proxy.pop();
  cafeTable(ctx, 17.9, 1.2, 1);
  cafeTable(ctx, 18.0, 5.4, 2);
  cafeTable(ctx, 16.2, 7.6, 3);
  const chairWood = lin(0x4a2814);
  const chairAt = (x, y, z, yaw, tilt = 0) => {
    ctx.mesh.push().translate(x, y, z).rotateY(yaw).rotateX(tilt);
    cafeChair(ctx.mesh, chairWood);
    ctx.mesh.pop();
  };
  chairAt(17.35, 0, 1.3, Math.PI / 2 + 0.2);
  chairAt(18.5, 0, 0.8, -Math.PI / 2 - 0.3);
  chairAt(18.0, 0, 4.8, 0.2);
  chairAt(16.7, 0, 7.5, Math.PI / 2);
  // the stack the waiter is building
  for (let i = 0; i < 4; i++) chairAt(17.0, i * 0.115, 9.6, -2.4, 0.0);
  // the one in the waiter's hands
  chairAt(16.55, 0.42, 9.15, 0.75, -0.18);
  lamps.push({ p: [18.6, 2.55, 3.4], color: [1.0, 0.62, 0.3], intensity: 12, kind: 'cafe' });
  ctx.mesh.use(M.FLAME, [1.0, 0.7, 0.4], 0.5, 2);
  ctx.mesh.sphere([18.6, 2.62, 3.4], 0.08, 12, 8);
  ctx.mesh.use(M.IRON, lin(0x1c1812), 0.4);
  ctx.mesh.tube([[18.6, 2.7, 3.4], [18.6, 2.95, 3.4]], 0.006, 4);

  // street furniture
  ctx.mesh = chunk('misc');
  barrel(ctx, -2.95, 49.4, 3);
  barrel(ctx, -2.85, 50.15, 4);
  barrel(ctx, 2.9, 44.6, 5);
  barrel(ctx, 2.9, 27.2, 6);
  barrel(ctx, -18.9, 1.6, 7);
  bench(ctx, 9.4, 1.0, -1.1);
  bench(ctx, -3.6, 4.6, -2.0);
  for (const [x, z] of [[-2.6, 54.5], [2.6, 41.8], [-2.6, 31.5], [2.6, 22.5], [-12, -2], [8, 6], [0, -13]]) drain(ctx, x, z);

  // ---- people ----
  ctx.mesh = chunk('people');
  progress(0.52);
  const PX = (pose, x, z, yaw, spec = {}, res = 0.011, y = 0) => {
    const info = addPerson(ctx.mesh, proxy, { ...spec, pose: { ...POSES[pose], ...(spec.poseMod || {}) }, seed: spec.seed || people.length * 17 + 3 }, [x, y, z], yaw, res);
    people.push({ x, y, z, yaw, ...info });
    return info;
  };
  // the child mid-jump in the puddle, and a parent in a doorway
  const child = PX('jump', -1.72, 46.15, 1.62, { height: 1.18, headScale: 1.2, coat: 0x8c6414, mittenColor: 0x24324a, trousers: 0x1c2a44, boot: 0x8a140f, hat: null, hood: true, raincoat: true, wellies: true, mittens: true, female: false, long: 0.3, flareR: 0.21, skin: 0xa87c64, poseMod: { flare: [0, 0.05, -0.06], headPitch: -0.34, headYaw: -0.18 } }, 0.0045, 0.0);
  PX('lookUp', -3.05, 44.55, 2.75, { coat: 0x2d3a52, scarf: true, scarfColor: 0x5a3a34, female: true, hat: 'brim', hatColor: 0x1a1c22, poseMod: { headPitch: 0.34 } }, 0.0085);
  // the couple under one umbrella
  const woman = PX('umbrella', 1.33, 35.9, 0.12, { height: 1.7, female: true, coat: 0x6a1f26, scarf: true, scarfColor: 0xd8d0bc, hat: null, hair: 0x3a2414, long: 0.42 }, 0.0075);
  PX('arm', 1.9, 35.82, -0.16, { height: 1.84, female: false, coat: 0x232a38, hat: 'brim', hatColor: 0x2a2420, long: 0.4, poseMod: { handL: [0.28, 1.0, 0.08], handR: [-0.36, 1.1, 0.08], headYaw: -0.45 } }, 0.0075);
  ctx.mesh = chunk('misc');
  umbrella(ctx, [1.55, 2.17, 36.03], [woman.handR[0] + 0.02, woman.handR[1] - 0.04, woman.handR[2]], 0.66, lin(0x14202c), 5);
  ctx.mesh = chunk('people');
  // sheltering in doorways
  PX('huddle', -3.05, 36.4, 1.4, { coat: 0x34453a, hood: true });
  PX('pockets', 3.05, 28.6, -1.45, { hat: 'cap' });
  PX('crossed', -3.08, 30.8, 1.35, { female: true, scarf: true });
  PX('stand', 3.1, 53.0, -1.8, { hat: 'brim' });
  PX('talk', 2.95, 52.2, -0.6, { female: true });
  PX('hold', -3.0, 55.6, 1.6, {});
  PX('huddle', 3.05, 62.0, -1.5, {});
  // running for cover, coat over head
  progress(0.56);
  PX('run', 0.95, 22.4, Math.PI - 0.2, { coat: 0x3d3a34, coatOverHead: 0x6a5438, hat: null, female: false, long: 0.3 }, 0.0095);
  // looking up at the sky
  PX('lookUp', -4.6, 4.9, Math.PI + 0.3, { coat: 0x31505a, hat: 'brim', long: 0.45 }, 0.009);
  PX('point', 3.4, 6.2, Math.PI + 0.1, { height: 1.55, female: true, coat: 0x814a24, hat: 'beanie' }, 0.01);
  // under the stall awnings
  const stallPeople = [
    [-7.4, -8.0, 0.18], [-12.6, -4.6, 1.05], [-12.2, 7.6, 2.2], [7.6, -9.4, -0.2],
  ];
  stallPeople.forEach(([x, z, yaw], i) => {
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const at = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
    const v = at(0.35, -0.55);
    PX('talk', v[0], v[1], yaw, { coat: 0x6a5438, scarf: true }, 0.013);
    const a = at(-0.55, 1.18);
    PX(i % 2 ? 'pockets' : 'contrapposto', a[0], a[1], yaw + Math.PI - 0.15, {}, 0.013);
    if (i < 3) {
      const b = at(0.2, 1.4);
      PX(i % 2 ? 'hold' : 'crossed', b[0], b[1], yaw + Math.PI + 0.3, {}, 0.013);
    }
  });
  progress(0.6);
  // doorways and awnings around the square
  const doorway = [
    [-16.0, 15.1, Math.PI], [-14.9, 15.0, Math.PI + 0.5], [15.2, 15.2, Math.PI - 0.2], [-19.1, 5.0, 1.6], [-19.0, 6.2, 1.2],
    [-4.0, -15.2, 0.1], [-5.2, -15.25, -0.3], [-16.0, -15.2, 0.2], [11.6, -15.3, -0.2], [19.1, -5.0, -1.5], [18.2, 13.2, -2.0],
  ];
  doorway.forEach(([x, z, yaw], i) => PX(['stand', 'huddle', 'crossed', 'pockets', 'contrapposto'][i % 5], x, z, yaw, {}, 0.014));
  // seated at the café
  PX('sit', 18.55, 5.4, -Math.PI / 2, { female: true, coat: 0x3b2f45 }, 0.012);
  PX('sit', 17.45, 5.45, Math.PI / 2, { coat: 0x1f2024, hat: 'cap' }, 0.012);
  // the waiter stacking chairs
  PX('waiter', 16.05, 8.75, 0.8, { coat: 0x17171b, trousers: 0x101014, hat: null, female: false, long: 0.02, hair: 0x1a120c }, 0.009);
  // the cyclist and the bicycle
  ctx.mesh = chunk('cyclist');
  const bikeYaw = -1.35;
  const bike = bicycle(ctx, -2.2, 9.6, bikeYaw);
  addPerson(ctx.mesh, null, { pose: POSES.cycle, coat: 0x2a3a2e, hat: 'cap', long: 0.12, female: false, scarf: true, seed: 91, height: 1.75 }, [-2.2, 0.0, 9.6], bikeYaw, 0.0095);
  lamps.push({ p: [bike.lamp[0], bike.lamp[1], bike.lamp[2]], color: [1.0, 0.86, 0.6], intensity: 9, kind: 'bike', dir: bike.dir });

  // ---- the dog in a doorway ----
  progress(0.64);
  ctx.mesh = chunk('animals');
  const dogHouse = streetHouses.find((h) => h.side === 1 && h.z0 === 33);
  const dd = dogHouse.anchors.door;
  const dogPos = dogHouse.world([dd[0], 0.16, 0.03]);
  addDog(ctx.mesh, proxy, dogPos, dogHouse.yaw - 0.25);

  // ---- sparrows under the eaves ----
  progress(0.68);
  for (const h of streetHouses) {
    const a = h.anchors;
    if (!a.eave || a.eave.gable) continue;
    const y = a.topY - 0.34;
    const z = a.front + 0.07;
    ctx.mesh = chunk('animals');
    ctx.mesh.push().translate(h.cx, 0, h.cz).rotateY(h.yaw);
    ctx.mesh.use(M.WOOD, lin(0x3a2a1a), 0.5, 0, h.z0);
    ctx.mesh.cbox(-h.spec.w / 2 + 0.2, y - 0.06, z - 0.12, h.spec.w / 2 - 0.2, y, z + 0.08, 0.012);
    ctx.mesh.pop();
    const n = R.int(2, 5);
    let x = R.range(-h.spec.w / 3, h.spec.w / 4);
    for (let i = 0; i < n; i++) {
      addSparrow(ctx.mesh, h.world([x, y, z + 0.01]), h.yaw + R.range(-0.9, 0.9), R.range(0.9, 1.1));
      x += R.range(0.09, 0.17);
    }
  }

  // drips from eaves, awnings and signs
  const dr = new Rand(55);
  for (const [a, b] of eaves) {
    const L = v3.dist(a, b);
    for (let i = 0; i < L * 1.7; i++) drips.push({ p: v3.lerp(a, b, dr.f()), seed: dr.int(1, 1e6), floor: 0 });
  }

  {
    const g = chunk('ground');
    g.use(M.GROUND, lin(0x4a4540), 0.5);
    const xs = [], zs = [];
    for (let x = -75; x <= 75.01; x += 6.25) xs.push(x);
    for (let z = -75; z <= 125.01; z += 6.25) zs.push(z);
    for (let j = 0; j + 1 < zs.length; j++) {
      for (let i = 0; i + 1 < xs.length; i++) {
        g.quad([xs[i], 0, zs[j + 1]], [xs[i + 1], 0, zs[j + 1]], [xs[i + 1], 0, zs[j]], [xs[i], 0, zs[j]],
          [[xs[i], zs[j + 1]], [xs[i + 1], zs[j + 1]], [xs[i + 1], zs[j]], [xs[i], zs[j]]], [0, 1, 0]);
      }
    }
  }
  progress(0.72);
  const distant = buildDistant(lamps);
  progress(0.84);

  return {
    chunks, proxy, distant, lamps, windows, drips, spouts, glassPanes,
    people, child, catPos, catWin, dogPos, oakTwigs: oak.twigs,
  };
}
