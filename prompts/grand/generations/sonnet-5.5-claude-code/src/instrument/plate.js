// The cast-iron plate under its gold: pin field with arched openings and blank bosses, side
// flange, hitch rails on arched webs, knife-edge struts with arched feet, the perforated web
// toward the bentside, and bolts. No maker's name anywhere: the bosses are blank.
import * as THREE from 'three';
import { createBins, slabXZ, extrudeXY, normalise, rbox, cyl, lathe, sweep, roundRect, smoothPath, pointInPolygon, planDistance, T, clamp } from './geom.js';

/** Nearest the plate and pinblock come to the player (the fallboard stands just in front). */
export const FRONT_Z = -168.5;
export const frontClip = (points) => points.map((p) => [p[0], Math.min(p[1], FRONT_Z)]);

export function createPlate(ctx) {
  const { materials: M, layout, quality } = ctx;
  const live = quality === 'live';
  const P = layout.plate;
  const group = new THREE.Group();
  group.name = 'plate';
  const bins = createBins({ chunk: 700 });
  const r = ctx.rng('plate-dressing');

  // ------------------------------------------------------------ pin field
  const pins = layout.tuningPins.map((p) => p.base);
  const clear = (x, z, rx, rz) => !pins.some((p) => ((p[0] - x) / (rx + 11)) ** 2 + ((p[2] - z) / (rz + 11)) ** 2 < 1);
  const openings = [[-45, -262, 26, 40], [48, -284, 25, 58], [180, -312, 36, 76], [278, -298, 28, 66], [432, -318, 40, 80], [545, -306, 33, 70], [646, -288, 24, 55]]
    .filter(([x, z, rx, rz]) => clear(x, z, rx, rz))
    .map(([x, z, rx, rz]) => ({ x, z, rx: rx * 0.7, rz: rz * 0.72 }));
  const round = P.holes.map((h) => ({ x: h.x, z: h.z, rx: h.r, rz: h.r }));
  const holes = [...round.filter((h) => !openings.some((o) => ((h.x - o.x) / (o.rx + h.rx + 6)) ** 2 + ((h.z - o.z) / (o.rz + h.rz + 6)) ** 2 < 1)), ...openings];
  bins.add('plate', slabXZ(frontClip(P.pinField), 6, P.topY, { bevel: 1.5, bevelSegments: 3, holes, curveSegments: live ? 12 : 28 }));

  const ring = (cx, cz, rx, rz, y, w, h, n = 40) => {
    const path = [];
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI * 2;
      path.push([cx + (rx + w * 0.35) * Math.cos(a), y, cz - (rz + w * 0.35) * Math.sin(a)]);
    }
    return sweep(path, roundRect(w, h, Math.min(w, h) * 0.46, 0, 0, 3), { caps: false });
  };
  for (const h of holes) {
    const big = h.rx > 20;
    bins.add('bright', ring(h.x, h.z, h.rx, h.rz, P.topY + (big ? 0.6 : 0.2), big ? 5.5 : 3.2, big ? 4.2 : 2.2, live ? 24 : 48));
  }
  // through an opening there is the shadowed top of the pinblock, not a bright disc
  for (const o of openings) {
    const floor = new THREE.CircleGeometry(1, live ? 24 : 48);
    floor.rotateX(-Math.PI / 2);
    floor.scale(o.rx + 3, 1, o.rz + 3);
    bins.add('cavity', floor, T(o.x, 6.3, o.z));
  }
  // blank bosses where a maker would sign, and the radiating ribs between the openings
  const boss = (x, z, rx, rz, y) => {
    const g = lathe([[0, 3.6], [0.55, 3.5], [0.8, 3.0], [0.86, 1.8], [0.93, 2.8], [1.0, 2.2], [1.08, 0]], live ? 24 : 48);
    g.scale(rx, 1, rz);
    g.computeVertexNormals();
    bins.add('bright', g, T(x, y - 0.1, z));
  };
  for (const [x, z, rx, rz] of [[112, -232, 38, 17], [352, -222, 46, 19], [-134, -208, 30, 15], [610, -410, 22, 34]]) {
    if (clear(x, z, rx, rz)) boss(x, z, rx, rz, P.topY);
  }
  const ridge = (pts, w, h, y = P.topY) => {
    const path = smoothPath(pts.map(([x, z]) => [x, y, z]), live ? 30 : 10);
    const profile = [[-w / 2, -0.4], [w / 2, -0.4], [w * 0.28, h * 0.35], [w * 0.07, h], [-w * 0.07, h], [-w * 0.28, h * 0.35]];
    bins.add('plate', sweep(path, profile, { crease: 1.2, scale: (i) => { const k = Math.min(1, Math.min(i, path.length - 1 - i) / 3 + 0.25); return [k, k]; } }));
  };
  ridge([[-690, -176], [-300, -176], [100, -176], [500, -176], [700, -176]], 11, 5.5);
  ridge([[-240, -205], [-150, -245], [-92, -330], [-60, -352]], 9, 4.6);
  ridge([[-5, -205], [10, -260], [5, -330], [20, -368]], 8, 4.2);
  ridge([[100, -192], [108, -280], [118, -360], [122, -400]], 10, 5.2);
  ridge([[225, -196], [232, -290], [228, -380], [232, -420]], 9, 4.8);
  ridge([[320, -196], [352, -280], [356, -370], [350, -425]], 10, 5.0);
  ridge([[488, -196], [490, -270], [486, -390], [490, -430]], 9, 4.6);
  ridge([[598, -196], [592, -280], [600, -370], [606, -440]], 8, 4.4);
  ridge([[-230, -222], [-110, -318], [20, -388], [150, -408], [330, -430], [520, -434], [690, -438]], 7, 3.6);

  // ------------------------------------------------------------ side flange round the rim
  const railPts = [];
  {
    const outer = P.sideRail.outer, inner = P.sideRail.inner;
    const order = [...outer.keys()].slice(1).concat([0]);
    const cut = (p) => [p[0], Math.min(p[1], FRONT_Z - 1.5)];
    let prev = null;
    for (const i of order) {
      const o = cut(outer[i]), n = cut(inner[i]);
      if (prev) {
        const len = Math.hypot(o[0] - prev.o[0], o[1] - prev.o[1]);
        const steps = Math.ceil(len / 34);
        for (let k = 1; k <= steps; k++) {
          const u = k / steps;
          railPts.push({ o: [prev.o[0] + (o[0] - prev.o[0]) * u, prev.o[1] + (o[1] - prev.o[1]) * u], i: [prev.n[0] + (n[0] - prev.n[0]) * u, prev.n[1] + (n[1] - prev.n[1]) * u] });
        }
      } else railPts.push({ o, i: n });
      prev = { o, n };
    }
    const path = railPts.map((p) => [(p.o[0] + p.i[0]) / 2, 0, (p.o[1] + p.i[1]) / 2]);
    // t: 0 at the rim, 1 at the open edge; y absolute
    const prof = [[0, 4], [0, 19], [0.06, 21.6], [0.16, 21], [0.24, 16], [0.62, 14.4], [0.7, 17], [0.76, 23.6], [0.84, 26], [0.92, 24.6], [0.97, 21], [1.0, 16], [1.0, 4]];
    // which way is inward for the sweep's side vector
    const t = [path[1][0] - path[0][0], path[1][2] - path[0][2]];
    const side = [t[1], -t[0]];
    const inwards = side[0] * (railPts[0].i[0] - railPts[0].o[0]) + side[1] * (railPts[0].i[1] - railPts[0].o[1]) > 0 ? 1 : -1;
    const profile = prof.map(([u, y]) => [(u * 2 - 1) * inwards, y]);
    // counter-clockwise: the underside runs left to right
    let area = 0;
    for (let k = 0; k < profile.length; k++) {
      const a = profile[k], b = profile[(k + 1) % profile.length];
      area += a[0] * b[1] - b[0] * a[1];
    }
    if (area < 0) profile.reverse();
    for (let s = 0; s < path.length - 1; s += 22) {
      const piece = path.slice(s, s + 23);
      bins.add('plate', sweep(piece, profile, {
        crease: 0.75, caps: s === 0 || s + 23 >= path.length,
        scale: (i) => {
          const p = railPts[s + i];
          return [Math.hypot(p.i[0] - p.o[0], p.i[1] - p.o[1]) / 2, 1];
        },
      }));
    }
  }

  // ------------------------------------------------------------ hitch rails
  const rails = P.hitchRails.map((rail, which) => {
    const first = rail.path[0], second = rail.path[1], last = rail.path[rail.path.length - 1], pen = rail.path[rail.path.length - 2];
    const ext = (a, b, d) => {
      const l = Math.hypot(a[0] - b[0], a[2] - b[2]) || 1;
      return [a[0] + ((a[0] - b[0]) / l) * d, a[1], a[2] + ((a[2] - b[2]) / l) * d];
    };
    const path = smoothPath([ext(first, second, 26), ...rail.path.filter((_, i) => i % (which ? 3 : 2) === 0 || i === rail.path.length - 1), ext(last, pen, 26)], live ? 40 : 14);
    for (let s = 0; s < path.length - 1; s += 20) {
      bins.add('plate', sweep(path.slice(s, s + 21), roundRect(rail.width, 11, 4.2, 0, -5.5, 4)));
    }
    // beads along both edges
    for (const k of [-1, 1]) {
      const off = path.map((p, i) => {
        const a = path[Math.max(0, i - 1)], b = path[Math.min(path.length - 1, i + 1)];
        const l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1;
        return [p[0] + (-(b[2] - a[2]) / l) * k * (rail.width / 2 - 3), p[1] - 0.3, p[2] + ((b[0] - a[0]) / l) * k * (rail.width / 2 - 3)];
      });
      bins.add('bright', sweep(off, roundRect(3.4, 2.8, 1.3, 0, 0, 3)));
    }
    // the web underneath, pierced with arches
    const foot = 3;
    const height = rail.topY - 10 - foot;
    if (height > 6) {
      for (let s = 0; s < path.length - 6; s += 6) {
        const a = path[s], b = path[s + 6];
        const L = Math.hypot(b[0] - a[0], b[2] - a[2]);
        const arch = (cx) => ({ x: cx, y: -height / 2 + 1, rx: L * 0.17, ry: height - 5 });
        const half = [];
        for (const cx of [-L / 4, L / 4]) {
          const h = arch(cx);
          const pts = [];
          for (let k = 0; k <= 12; k++) {
            const t = Math.PI - (k / 12) * Math.PI;
            pts.push([cx + h.rx * Math.cos(t), -height / 2 + 0.8 + h.ry * Math.sin(t)]);
          }
          half.push(pts);
        }
        const g = extrudeXY([[-L / 2 - 1, -height / 2], [L / 2 + 1, -height / 2], [L / 2 + 1, height / 2], [-L / 2 - 1, height / 2]], 14, { holes: half, bevel: 0.8 });
        bins.add('plate', g, T((a[0] + b[0]) / 2, foot + height / 2, (a[2] + b[2]) / 2, Math.atan2(-(b[2] - a[2]), b[0] - a[0])));
      }
    }
    return { path, width: rail.width, topY: rail.topY };
  });

  // ------------------------------------------------------------ the web toward the bentside
  const web = [];
  const holesW = [];
  {
    const rail = rails[1].path;
    const inner = P.sideRail.inner;
    const out = rail.map((p, i) => {
      const a = rail[Math.max(0, i - 1)], b = rail[Math.min(rail.length - 1, i + 1)];
      const l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1;
      let nx = -(b[2] - a[2]) / l, nz = (b[0] - a[0]) / l;
      if (nx - nz < 0) { nx = -nx; nz = -nz; } // toward the treble and the tail
      return [p[0] + nx * 20, p[2] + nz * 20];
    });
    const startZ = out[out.length - 1][1];
    const arc = inner.filter(([x, z]) => z < startZ - 20 && z < -700 && x > out[0][0] - 20);
    const poly = [...out, [inner[2][0], startZ], ...arc, [out[0][0] - 10, out[0][1] - 190]];
    web.push(...poly);
    // openings are spaced by distance along the rail, so both qualities cast the same plate
    const run = [0];
    for (let i = 1; i < out.length; i++) run.push(run[i - 1] + Math.hypot(out[i][0] - out[i - 1][0], out[i][1] - out[i - 1][1]));
    for (let s = 70, i = 1; s < run[run.length - 1] - 70; s += 126) {
      while (run[i] < s) i++;
      const f = (s - run[i - 1]) / (run[i] - run[i - 1] || 1);
      const p = [out[i - 1][0] + (out[i][0] - out[i - 1][0]) * f, out[i - 1][1] + (out[i][1] - out[i - 1][1]) * f];
      // the widest free circle between the hitch rail and the rim at this point
      let best = Infinity, q = null;
      for (let i = 0; i < arc.length - 1; i++) {
        const a = arc[i], b = arc[i + 1];
        const ex = b[0] - a[0], ez = b[1] - a[1];
        const t = clamp(((p[0] - a[0]) * ex + (p[1] - a[1]) * ez) / (ex * ex + ez * ez || 1), 0, 1);
        const d = Math.hypot(p[0] - a[0] - ex * t, p[1] - a[1] - ez * t);
        if (d < best) { best = d; q = [a[0] + ex * t, a[1] + ez * t]; }
      }
      if (!q || best < 44) continue;
      const hole = { x: (p[0] + q[0]) / 2, z: (p[1] + q[1]) / 2, rx: Math.min(52, best * 0.31), rz: Math.min(52, best * 0.31) };
      if (!pointInPolygon(hole.x, hole.z, poly)) continue;
      if (holesW.some((h) => Math.hypot(h.x - hole.x, h.z - hole.z) < h.rx + hole.rx + 12)) continue;
      holesW.push(hole);
    }
    bins.add('plate', slabXZ(poly, 9, 15.5, { bevel: 1.6, bevelSegments: 3, holes: holesW, curveSegments: live ? 12 : 28 }));
    for (const h of holesW) bins.add('bright', ring(h.x, h.z, h.rx, h.rz, 15.8, 6, 4.4, live ? 24 : 48));
  }

  // ------------------------------------------------------------ struts
  for (const s of P.struts) {
    const [p0, p1] = s.points;
    const w = s.width;
    const B = s.bottomY - s.topY;
    const profile = [[-w / 2, B], [w / 2, B], [w / 2, B + 2.4], [w * 0.2, B + 4.4], [w * 0.13, -4.2], [w * 0.27, -3.2], [w * 0.2, -2.2], [w * 0.035, 0], [-w * 0.035, 0], [-w * 0.2, -2.2], [-w * 0.27, -3.2], [-w * 0.13, -4.2], [-w * 0.2, B + 4.4], [-w / 2, B + 2.4]];
    const path = [];
    const L = Math.hypot(p1[0] - p0[0], p1[2] - p0[2]);
    const n = Math.ceil(L / 40);
    for (let i = 0; i <= n; i++) path.push([p0[0] + ((p1[0] - p0[0]) * i) / n, s.topY, p0[2] + ((p1[2] - p0[2]) * i) / n]);
    for (let i = 0; i < n; i += 14) bins.add('plate', sweep(path.slice(i, i + 15), profile, { crease: 0.8 }));
    // feet with an arch through them, at both ends
    const yaw = Math.atan2(p1[0] - p0[0], p1[2] - p0[2]);
    for (const [p, sign, floor] of [[p0, -1, 11], [p1, 1, 14]]) {
      const height = s.topY - 2 - floor;
      const arch = [];
      for (let k = 0; k <= 14; k++) {
        const t = Math.PI - (k / 14) * Math.PI;
        arch.push([13 * Math.cos(t), -height / 2 + 1 + height * 0.55 * Math.sin(t)]);
      }
      const foot = extrudeXY([[-30, -height / 2], [30, -height / 2], [28, -height * 0.18], [19, height / 2], [-19, height / 2], [-28, -height * 0.18]], w * 1.35, { holes: [arch], bevel: 2.2, bevelSegments: 3 });
      const m = T(p[0], floor + height / 2, p[2], yaw);
      bins.add('plate', foot, m.clone().multiply(T(0, 0, sign * 4, Math.PI / 2)));
    }
  }

  // ------------------------------------------------------------ bolts
  const bolts = P.bolts.map((b) => ({ ...b }));
  for (let i = 8; i < railPts.length - 6; i += 7) {
    const p = railPts[i];
    bolts.push({ pos: [p.o[0] + (p.i[0] - p.o[0]) * 0.44, 15, p.o[1] + (p.i[1] - p.o[1]) * 0.44], radius: 5.2 + r.range(-0.7, 1.3) });
  }
  for (const rail of rails) {
    for (let i = 4; i < rail.path.length - 4; i += 9) {
      const p = rail.path[i];
      const a = rail.path[i - 1], b = rail.path[i + 1];
      const l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1;
      bolts.push({ pos: [p[0] + (-(b[2] - a[2]) / l) * rail.width * 0.27, p[1], p[2] + ((b[0] - a[0]) / l) * rail.width * 0.27], radius: 3.6 + r.range(-0.4, 0.8) });
    }
  }
  const head = (() => {
    const washer = lathe([[0, 0], [1.34, 0], [1.34, 0.18], [1.2, 0.3], [0, 0.3]], 20);
    const hex = lathe([[0, 0.28], [0.98, 0.28], [1.0, 0.7], [0.82, 0.86], [0.4, 0.92], [0, 0.94]], 6).toNonIndexed();
    hex.computeVertexNormals();
    return [normalise(washer), normalise(hex)];
  })();
  for (const b of bolts) {
    const k = b.radius;
    // a bolt on a strut sits astride the crest
    for (const g of head) bins.add('bolt', g, T(b.pos[0], b.pos[1] - 0.5, b.pos[2], r.range(0, 6.28), 0, 0, k, k * 0.9, k));
  }

  const materials = {
    // a polished plate: only a breath of dust, so the big flats stay gold instead of speckled
    plate: M.get('gilt', 'plate', { uDust: 0.18 }),
    bright: M.get('gilt', 'bright'),
    bolt: M.get('gilt', 'bolt'),
    bronze: M.get('gilt', 'bronze'),
    cavity: M.get('hardwood', 'bare', { uAxis: [1, 0, 0], color: [0.075, 0.036, 0.016], uDark: [0.03, 0.013, 0.006] }),
  };
  bins.flush(group, (k) => materials[k], { name: 'plate' });

  // ------------------------------------------------------------ what stands where, for others
  const strutPaths = P.struts.map((s) => ({ path: s.points, width: s.width, topY: s.topY }));
  const inRail = (x, z) => {
    for (let i = 0; i < railPts.length - 1; i++) {
      const a = railPts[i], b = railPts[i + 1];
      if (pointInPolygon(x, z, [a.o, b.o, b.i, a.i])) return true;
    }
    return false;
  };
  const pinField = frontClip(P.pinField);
  /** Top of the plate at (x, z), or null where the casting is open. */
  function plateTopY(x, z) {
    let y = null;
    const take = (v) => { if (y === null || v > y) y = v; };
    for (const s of strutPaths) if (planDistance(x, z, s.path).d <= s.width / 2) take(s.topY);
    for (const rail of rails) if (planDistance(x, z, rail.path).d <= rail.width / 2) take(rail.topY);
    if (inRail(x, z)) take(20);
    if (pointInPolygon(x, z, pinField) && !holes.some((h) => ((x - h.x) / h.rx) ** 2 + ((z - h.z) / h.rz) ** 2 < 1)) take(P.topY);
    if (pointInPolygon(x, z, web) && !holesW.some((h) => Math.hypot(x - h.x, z - h.z) < h.rx)) take(15.5);
    return y;
  }

  return {
    group,
    plateTopY,
    info: {
      openings: holes,
      webPolygon: web,
      webHoles: holesW,
      hitchRails: rails,
      struts: strutPaths,
      // inner crest of the side flange, for lamplighters walking the rim
      rim: railPts.map((p) => [p.o[0] + (p.i[0] - p.o[0]) * 0.84, 26, p.o[1] + (p.i[1] - p.o[1]) * 0.84]),
      bolts,
    },
  };
}
