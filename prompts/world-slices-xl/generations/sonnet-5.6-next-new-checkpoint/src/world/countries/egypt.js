// Egypt: the three Giza pyramids with their queens and causeways, the Sphinx on the
// limestone plateau, the Nile through fields and date palms, a mud-brick village with
// minaret and market, feluccas, camel caravans, and a painted tomb in the cut face.
import { Geo, M } from '../geo.js';
import { S, C, windowAt, flatRoof, cable, laundry, fence, pot, sack, picture } from '../kit.js';
import { E, nile, PYRAMIDS, QUEENS, SPHINX, VALLEY_TEMPLE, causeways, MORTUARY, VILLAGE, MARKET, MINARET, TOURIST_PARK, villageRoad, riverRoad, pyramidRoad, caravanPath, canals, fieldInfo } from '../../layout/egypt.js';
import { Path, ACT, AACT, BACT } from '../life.js';
import { scatter } from '../vegetation.js';
import { rock, cavityFrame, roomShell, chamberLamp, linePoints, ovalPoints, stroll, mill, stall } from './common.js';
import { rng, TAU, noise2, boxSD, clamp, lerp, smooth } from '../../lib/math.js';
import { halfWidth } from '../../layout/common.js';
import { heading } from './taj.js';

const LIME = [0.55, 0.42, 0.24];

// ---- the pyramids ------------------------------------------------------------
function pyramid(ctx, P, { color = [0.56, 0.41, 0.22], casing = false, seed = 4 } = {}) {
  const R = rng(seed);
  const course = 0.78;
  const hw0 = P.base / 2;
  const g = ctx.geo(P.x, P.z);
  const y0base = Math.floor(P.y / course) * course;
  const rows = Math.floor((P.h + P.y - y0base) / course) - 1;
  const hwAt = (y) => hw0 * Math.max(0, 1 - (y - P.y) / P.h);
  const capY = casing ? P.y + P.h * 0.745 : 1e9;
  ctx.clear(P.x, P.z, hw0 + 1, hw0 + 1, 0);
  for (let k = 0; k < 12; k++) {
    const f = k / 12;
    ctx.block(P.x, P.z, hw0 * (1 - f), hw0 * (1 - f), 0, P.y + P.h * (f + 1 / 12));
  }
  for (let k = 0; k < rows; k++) {
    const y0 = y0base + k * course, y1 = y0 + course;
    if (y0 > capY) break;
    const w0 = hwAt(y0), w1 = hwAt(y1);
    if (w0 < 0.8) break;
    const shade = 0.93 + R() * 0.14;
    for (let side = 0; side < 4; side++) {
      g.at(P.x, 0, P.z, (side * Math.PI) / 2, () => {
        let x = -w0;
        let u = R() * 9;
        let prev = null;
        while (x < w0 - 0.02) {
          const seg = Math.min(P.base > 80 ? R.range(2.6, 7.5) : R.range(1.5, 4), w0 - x);
          // weathering: stones sit back a little, a few have fallen away
          const k2 = shade * (0.9 + R() * 0.2) * (R() < 0.03 ? 0.72 : 1);
          g.style(S([color[0] * k2, color[1] * k2, color[2] * k2], M.PYRAMID, 0));
          const z = w0 - (R() < 0.035 ? R.range(0.25, 0.5) : R.range(0.0, 0.09));
          g.quad([x, y0, z], [x + seg, y0, z], [x + seg, y1, z], [x, y1, z], [[u, y0], [u + seg, y0], [u + seg, y1], [u, y1]]);
          g.quad([x, y1, z], [x + seg, y1, z], [x + seg, y1, w1 - 0.55], [x, y1, w1 - 0.55], [[u, z], [u + seg, z], [u + seg, w1], [u, w1]]);
          if (prev !== null && Math.abs(prev - z) > 0.12) {
            const a = Math.min(prev, z), b = Math.max(prev, z);
            g.quad([x, y0, b], [x, y0, a], [x, y1, a], [x, y1, b]);
            g.quad([x, y0, a], [x, y0, b], [x, y1, b], [x, y1, a]);
          }
          prev = z;
          x += seg;
          u += seg;
        }
      });
    }
  }
  const top = P.y + P.h;
  if (casing) {
    // Khafre keeps its smooth limestone casing near the summit
    const w = hwAt(capY) + 0.32;
    for (let side = 0; side < 4; side++) {
      g.at(P.x, 0, P.z, (side * Math.PI) / 2, () => {
        g.style(S([0.68, 0.56, 0.36], M.PYRAMID, 1));
        const n = 18;
        for (let i = 0; i < n; i++) {
          const u0 = -1 + (2 * i) / n, u1 = u0 + 2 / n;
          const ragged = capY + Math.abs(noise2(u0 * 3 + side * 7, seed)) * 4.5 - 1.5;
          const wr = hwAt(ragged) + 0.32;
          g.triangle([u0 * wr, ragged, wr], [u1 * wr, ragged, wr], [0, top, 0], [[u0 * wr, ragged], [u1 * wr, ragged], [0, top]]);
        }
        g.style(S([color[0] * 0.6, color[1] * 0.6, color[2] * 0.6], M.ROCK));
        g.quad([-w, capY - 1.6, w - 0.4], [w, capY - 1.6, w - 0.4], [w, capY + 0.2, w - 1.4], [-w, capY + 0.2, w - 1.4]);
      });
    }
  } else {
    // broken summit platform
    const yt = y0base + (rows - 1) * course;
    g.style(S(color, M.PYRAMID, 0));
    const wt = hwAt(yt);
    g.box(P.x, yt - 0.4, P.z, wt * 2, 0.8, wt * 2, 'y');
    for (let i = 0; i < 9; i++) g.rbox(P.x + R.range(-wt, wt) * 0.7, yt + 0.4, P.z + R.range(-wt, wt) * 0.7, R.range(0.8, 1.8), R.range(0.4, 0.78), R.range(0.6, 1.4), 0.08);
  }
  // fallen blocks and rubble around the foot
  for (let i = 0; i < Math.round(P.base * 0.9); i++) {
    const side = R.int(0, 3), u = R.range(-hw0, hw0), out = hw0 + R.range(0.5, 7) * (R() < 0.8 ? 0.5 : 1.6);
    const px = P.x + (side === 0 ? u : side === 1 ? out : side === 2 ? u : -out);
    const pz = P.z + (side === 0 ? out : side === 1 ? u : side === 2 ? -out : u);
    const dd = ctx.detail(px, pz);
    const sx = R.range(0.35, 1.5);
    dd.style(S([color[0] * R.range(0.75, 1.1), color[1] * R.range(0.75, 1.1), color[2] * R.range(0.75, 1.1)], M.PYRAMID, 0.5));
    dd.at(px, ctx.h(px, pz) - 0.1, pz, R() * TAU, () => dd.rbox(0, 0, 0, sx, R.range(0.25, 0.75), sx * R.range(0.5, 1), 0.07), 1, R.range(-0.2, 0.2), R.range(-0.2, 0.2));
  }
}

// ---- the Sphinx ----------------------------------------------------------------
function sphinx(ctx, life) {
  const { x, z, y } = SPHINX;
  const g = ctx.geo(x, z), d = ctx.detail(x, z);
  const stone = [0.52, 0.36, 0.18];
  const body = S(stone, M.PYRAMID, 0.65);
  const dark = S([0.3, 0.2, 0.1], M.ROCK);
  const light = S([0.6, 0.45, 0.25], M.PYRAMID, 0.85);
  ctx.block(x, z, 38, 9, 0, y + 14);
  ctx.block(x - 14, z, 6, 6, 0, y + 22);
  // authored facing +x, turned to look back down the valley
  g.at(x, y, z, Math.PI, () => {
    const ring = (cx, cy, rz, ry, n = 22) => {
      const pts = [];
      for (let k = 0; k < n; k++) {
        const a = (k / n) * TAU;
        const flat = Math.pow(Math.abs(Math.cos(a)), 0.75) * Math.sign(Math.cos(a));
        let py = cy + Math.sin(a) * ry;
        const wob = 1 + noise2(cx * 0.21 + k * 0.7, py * 0.9) * 0.05;
        if (py < 0) py = 0;
        pts.push([cx, py, flat * rz * wob]);
      }
      return pts;
    };
    g.style(body);
    const spine = [[-35, 3.2, 3.4, 3.6], [-33, 5.6, 6.6, 5.6], [-29, 6.6, 8.2, 6.8], [-23, 6.0, 7.4, 6.4], [-16, 5.2, 6.0, 5.8], [-8, 5.0, 5.6, 5.8], [0, 5.4, 6.0, 6.2], [6, 6.4, 6.8, 7.4], [11, 7.2, 6.6, 7.8], [15, 7.6, 5.4, 6.8], [17, 7.0, 3.4, 5.2]];
    g.loft(spine.map(([cx, cy, rz, ry]) => ring(cx, cy, rz, ry)), { flip: true });
    // haunches and folded hind legs
    for (const s of [-1, 1]) {
      g.sphere(-26, 4.2, s * 6.0, 8.0, 6.2, 3.4, 20, 12);
      g.tube([[-26, 2.0, s * 7.8], [-19, 1.5, s * 8.2], [-13, 1.2, s * 8.1]], [[2.2, 2.0], [1.7, 1.5], [1.5, 1.2]], 12);
      // front paws stretched ahead, built of dressed blocks
      g.style(light);
      g.rbox(24.5, 0, s * 4.7, 25, 2.9, 3.6, 0.9);
      g.rbox(15, 0, s * 4.9, 8, 4.4, 4.0, 1.4);
      for (let k = -1; k <= 1; k++) g.rbox(37.4, 0, s * 4.7 + k * 1.16, 2.2, 1.9, 1.04, 0.45);
      g.style(body);
      g.tube([[12, 8, s * 5.2], [13.5, 5, s * 5.3], [15.5, 2.4, s * 4.9]], [2.4, 2.1, 1.9], 12);
    }
    // chest, neck and head
    g.style(body);
    g.tube([[13, 7, 0], [14.2, 11.5, 0], [14.2, 14.5, 0]], [[4.6, 3.6], [3.4, 3.0], [2.5, 2.4]], 18);
    g.sphere(13.9, 17.2, 0, 2.15, 3.4, 2.7, 24, 18);
    // sculpted face: a height surface over (height, sideways) with eyes, nose and lips
    {
      const prof = (yy) => {
        const keys = [[14.55, 16.5], [14.95, 17.35], [15.4, 17.3], [15.9, 17.45], [16.4, 17.5], [17.0, 17.45], [17.6, 17.35], [18.05, 17.75], [18.5, 17.55], [19.1, 17.0]];
        if (yy <= keys[0][0]) return keys[0][1];
        for (let i = 1; i < keys.length; i++) if (yy <= keys[i][0]) return lerp(keys[i - 1][1], keys[i][1], (yy - keys[i - 1][0]) / (keys[i][0] - keys[i - 1][0]));
        return keys[keys.length - 1][1];
      };
      const widthAt = (yy) => {
        const t = clamp((yy - 14.55) / 4.55, 0, 1);
        return 1.25 + Math.sin(Math.min(1, t * 1.25) * Math.PI * 0.5) * 1.05 - smooth(0.82, 1.0, t) * 0.45;
      };
      const bump = (dy, dz, ry, rz) => Math.exp(-((dy / ry) ** 2 + (dz / rz) ** 2) * 2.2);
      const rows = [];
      for (let j = 0; j <= 64; j++) {
        const yy = 14.55 + (j / 64) * 4.55;
        const w = widthAt(yy);
        // cheeks turn back at the sides so the face meets the headcloth without a gap
        const row = [[prof(yy) - 3.3, yy, -(w + 0.55)]];
        for (let k = 0; k <= 56; k++) {
          const q = (k / 56) * 2 - 1;
          const zz = q * w;
          const az = Math.abs(zz);
          let xx = prof(yy) - Math.pow(Math.abs(q), 2.6) * 1.35;
          // sockets, eyeballs and heavy lids
          xx -= bump(yy - 17.58, az - 0.95, 0.34, 0.66) * 0.5;
          xx += bump(yy - 17.57, az - 0.95, 0.15, 0.40) * 0.34;
          xx += bump(yy - 17.76, az - 0.95, 0.07, 0.55) * 0.2;
          xx += bump(yy - 17.38, az - 0.95, 0.06, 0.45) * 0.1;
          xx -= bump(yy - 17.57, az - 0.95, 0.045, 0.2) * 0.1;
          // the broken nose: ridge from the brow ending in a flat scar
          xx += Math.exp(-((zz / 0.3) ** 2)) * smooth(17.9, 17.1, yy) * smooth(16.3, 16.55, yy) * 0.34;
          xx += bump(yy - 16.45, az - 0.3, 0.2, 0.22) * 0.22;
          // mouth, lips and chin
          xx += bump(yy - 16.02, zz, 0.12, 0.85) * 0.24 + bump(yy - 15.66, zz, 0.12, 0.7) * 0.22;
          xx -= bump(yy - 15.85, zz, 0.05, 1.0) * 0.22;
          xx += bump(yy - 14.98, zz, 0.3, 0.8) * 0.18;
          // erosion pitting
          xx += noise2(zz * 2.1, yy * 2.3) * 0.07 + noise2(zz * 6.0, yy * 5.3) * 0.025;
          row.push([xx, yy, zz]);
        }
        row.push([prof(yy) - 3.3, yy, w + 0.55]);
        rows.push(row);
      }
      g.style(body);
      g.loft(rows, { closed: false, caps: false, smooth: true, flip: true });
    }
    // painted eye lines and brows, still faintly visible
    g.style(S([0.24, 0.15, 0.08], M.ROCK));
    for (const s of [-1, 1]) {
      g.tube([[17.3, 17.54, s * 0.48], [17.46, 17.7, s * 0.9], [17.12, 17.58, s * 1.48]], [0.025, 0.045, 0.02], 5);
      g.tube([[17.5, 18.06, s * 0.3], [17.5, 18.14, s * 1.0], [17.06, 17.95, s * 1.72]], [0.04, 0.06, 0.025], 5);
      g.style(body);
      g.sphere(14.7, 17.0, s * 2.98, 0.35, 0.95, 0.45, 12, 10);
      g.style(S([0.24, 0.15, 0.08], M.ROCK));
    }
    // nemes headcloth: brow band, flaring wings and lappets
    g.style(light);
    g.sphere(13.9, 18.7, 0, 3.4, 2.65, 3.35, 24, 12, -0.15, Math.PI / 2);
    g.rbox(16.35, 18.95, 0, 0.9, 0.55, 4.7, 0.24);
    for (const s of [-1, 1]) {
      const rings = [];
      const spec = [[19.2, 2.7, 3.6, 12.2, 16.6], [17.2, 3.2, 4.6, 11.8, 15.9], [14.8, 3.2, 5.3, 11.6, 15.8], [12.8, 2.9, 4.6, 12.0, 15.8]];
      for (const [yy, zi, zo, xb, xf] of spec) rings.push([[xb, yy, s * zi], [xf, yy, s * zi], [xf - 0.5, yy, s * zo], [xb, yy, s * zo]]);
      g.style(light);
      g.loft(rings, { smooth: false, flip: s < 0 });
      g.loft(rings, { smooth: false, flip: s > 0, caps: false });
      g.tube([[16.2, 15.2, s * 3.0], [16.9, 12.9, s * 2.7], [17.1, 10.8, s * 2.4]], [[0.95, 0.5], [0.85, 0.42], [0.7, 0.35]], 8);
      // faded stripes lying on the face of the lappet
      g.style(S([0.34, 0.21, 0.11], M.ROCK));
      const front = (yy) => {
        for (let q = 0; q < spec.length - 1; q++) {
          const a = spec[q], b = spec[q + 1];
          if (yy <= a[0] && yy >= b[0]) { const t = (a[0] - yy) / (a[0] - b[0]); return [lerp(a[1], b[1], t), lerp(a[2], b[2], t), lerp(a[4], b[4], t)]; }
        }
        return [2.9, 4.6, 15.8];
      };
      for (let k = 0; k < 8; k++) {
        const yy = 13.3 + k * 0.72;
        const [zi, zo, xf] = front(yy);
        g.tube([[xf - 0.01, yy, s * zi], [xf - 0.51, yy, s * zo]], 0.05, 5);
      }
    }
    g.style(light);
    g.tube([[16.7, 19.35, 0], [16.95, 19.8, 0], [16.8, 20.2, 0]], [[0.16, 0.2], [0.14, 0.34], [0.1, 0.14]], 9);
    g.tube([[11.3, 17, 0], [10.4, 13, 0], [10.2, 10.5, 0]], [[1.8, 1.4], [1.2, 0.9], [0.8, 0.6]], 10);
    // tail curled over the right haunch
    g.style(body);
    g.tube([[-34.5, 2.2, 1.5], [-35.6, 1.3, 6.4], [-31, 1.4, 9.4], [-25, 3.6, 9.7], [-22.5, 6.6, 9.0]], [0.8, 0.75, 0.68, 0.6, 0.5], 9);
    // stele between the paws
    g.style(S([0.34, 0.14, 0.09], M.SANDSTONE));
    g.rbox(19.4, 0, 0, 0.7, 3.6, 2.2, 0.25);
    g.style(S([0.45, 0.33, 0.18], M.ASHLAR));
    g.box(22.5, 0, 0, 3.0, 0.9, 2.6);
  });
  // enclosure walls cut from the bedrock
  const walls = [[[x - 46, z - 22], [x + 44, z - 22]], [[x + 44, z - 22], [x + 44, z + 16]], [[x - 46, z + 72], [x - 46, z - 22]]];
  for (const [[ax, az], [bx, bz]] of walls) {
    const len = Math.hypot(bx - ax, bz - az);
    const n = Math.ceil(len / 7);
    for (let i = 0; i < n; i++) {
      const t0 = i / n, t1 = (i + 1) / n;
      const px = lerp(ax, bx, (t0 + t1) / 2), pz = lerp(az, bz, (t0 + t1) / 2);
      const gg = ctx.geo(px, pz);
      gg.style(S(stone, M.PYRAMID, 0.4));
      const outer = ctx.h(px + (px - x) * 0.12, pz + (pz - z) * 0.12);
      gg.at(px, y - 0.6, pz, Math.atan2(-(bz - az), bx - ax), () => gg.rbox(0, 0, 0, len / n + 0.3, clamp(outer - y + 1.7, 2.2, 9) + noise2(i * 3.1, ax) * 0.8, 2.6, 0.35));
    }
  }
  // visitors in the enclosure
  stroll(life, ctx, ['man', 'woman', 'photog', 'photog', 'robe', 'hiker'], new Path(ctx, [[x - 50, z - 14], [x - 20, z - 17], [x + 20, z - 16], [x + 39, z - 8], [x + 39, z + 10], [x - 4, z + 14], [x - 42, z + 12]]), 44, { speed: [0.4, 1.0], lane: 1.6 });
  mill(life, ctx, ['photog', 'photog', 'woman', 'man'], x - 48, z, 4, 12, 22, { face: [x, z], act: [ACT.photo, ACT.photo, ACT.idle, ACT.wave] });
  // low rope fence
  for (let i = 0; i <= 24; i++) {
    const px = x - 38 + i * 3.2;
    d.style(S(C.darkWood, M.WOOD));
    d.cylinder(px, y, z - 12.5, 0.05, 0.05, 1.0, 6);
    if (i < 24) cable(d, [px, y + 0.9, z - 12.5], [px + 3.2, y + 0.9, z - 12.5], 0.12, 0.015, S(C.rope, M.ROPE));
  }
}

// ---- temples, causeways and cemeteries -------------------------------------------
function ruins(ctx, life) {
  const R = rng(61);
  const column = (px, pz, h, r, color) => {
    const g = ctx.detail(px, pz);
    const y = ctx.h(px, pz);
    g.style(S(color, M.PYRAMID, 0.8));
    g.rbox(px, y - 0.2, pz, r * 3, 0.55, r * 3, 0.08);
    g.cylinder(px, y + 0.35, pz, r, r * 0.88, h, 14);
    if (h > 3.4) g.rbox(px, y + 0.35 + h, pz, r * 2.7, 0.5, r * 2.7, 0.08);
    ctx.cyl(px, pz, r * 1.4, y + h + 1);
  };
  const walls = (cx, cz, w, d, h, color, gap = 4) => {
    const runs = [[[cx - w / 2, cz - d / 2], [cx + w / 2, cz - d / 2]], [[cx + w / 2, cz - d / 2], [cx + w / 2, cz + d / 2]], [[cx + w / 2, cz + d / 2], [cx - w / 2, cz + d / 2]], [[cx - w / 2, cz + d / 2], [cx - w / 2, cz - d / 2]]];
    runs.forEach(([[ax, az], [bx, bz]], side) => {
      const len = Math.hypot(bx - ax, bz - az);
      const n = Math.round(len / 3.2);
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n;
        const px = lerp(ax, bx, t), pz = lerp(az, bz, t);
        if (side === 3 && Math.abs(pz - cz) < gap) continue;
        const g = ctx.geo(px, pz);
        g.style(S(color, M.PYRAMID, 0.4));
        const hh = h * clamp(0.5 + noise2(px * 0.13, pz * 0.13) * 1.4, 0.25, 1);
        g.at(px, ctx.h(px, pz) - 0.4, pz, Math.atan2(-(bz - az), bx - ax), () => g.rbox(0, 0, 0, len / n + 0.05, hh + 0.4, 1.7, 0.14));
        ctx.block(px, pz, 1.7, 1, Math.atan2(-(bz - az), bx - ax), ctx.h(px, pz) + hh);
      }
    });
  };
  // valley temple of red granite beside the Sphinx
  walls(VALLEY_TEMPLE.x, VALLEY_TEMPLE.z, 40, 44, 7.5, [0.5, 0.36, 0.2]);
  for (let i = 0; i < 4; i++) {
    for (let k = 0; k < 4; k++) {
      const px = VALLEY_TEMPLE.x - 12 + i * 8, pz = VALLEY_TEMPLE.z - 12 + k * 8;
      const h = k === 3 && i > 1 ? 2.1 : 5.2;
      const y = ctx.h(px, pz);
      const g = ctx.detail(px, pz);
      g.style(S([0.36, 0.17, 0.12], M.SANDSTONE));
      g.rbox(px, y - 0.2, pz, 1.35, h + 0.2, 1.35, 0.07);
      if (h > 4 && k < 3 && !(k === 2 && i > 1)) g.rbox(px, y + h, pz + 4, 1.3, 0.85, 9.3, 0.08);
      ctx.block(px, pz, 0.7, 0.7, 0, y + h + 1);
    }
  }
  for (const T of MORTUARY) {
    walls(T.x, T.z, T.w, T.d, 5.5, LIME);
    for (let px = T.x - T.w / 2 + 5; px < T.x + T.w / 2 - 3; px += 6.5) {
      for (let pz = T.z - T.d / 2 + 5; pz < T.z + T.d / 2 - 3; pz += 7) {
        if (R() < 0.3) continue;
        column(px, pz, R.range(1.2, 5.2), 0.65, [0.55, 0.43, 0.25]);
      }
    }
    mill(life, ctx, ['man', 'woman', 'photog', 'hiker'], T.x - T.w / 2 - 5, T.z, 4, T.d / 3, 14, { act: [ACT.idle, ACT.photo] });
  }
  // causeways: paving with low parapets
  for (const c of causeways) {
    const o = {};
    for (let s = 1; s < c.length - 1; s += 2.4) {
      c.at(s, o);
      const yaw = Math.atan2(-o.tz, o.tx);
      const o2 = c.at(s + 2.4, {});
      const pitch = Math.atan2(o2.y - o.y, 2.4);
      const g = ctx.detail(o.x, o.z);
      const k = 0.85 + noise2(s * 0.7, 3) * 0.3;
      g.at(o.x, o.y, o.z, yaw, () => {
        g.style(S([0.52 * k, 0.4 * k, 0.23 * k], M.PYRAMID, 0.5));
        g.box(0, -0.5, 0, 2.45, 0.56, 6.2, 'y');
        for (const sd of [-3.5, 3.5]) {
          if (R() < 0.12) continue;
          g.rbox(0, -0.5, sd, 2.4, R.range(0.9, 1.7), 0.9, 0.1);
        }
      }, 1, 0, pitch);
      ctx.clear(o.x, o.z, 4);
    }
    stroll(life, ctx, ['man', 'woman', 'photog', 'robe'], new Path(ctx, linePoints(c, 8), { closed: false, y: (px, pz) => c.near(px, pz).y + 0.07 }), 10, { speed: [0.6, 1.1], lane: 2 });
  }
  // mastaba cemetery in neat streets west of the great pyramid
  for (let i = 0; i < 7; i++) {
    for (let k = 0; k < 5; k++) {
      const px = 1580 + i * 15 + R.range(-0.8, 0.8), pz = -432 + k * 22 + R.range(-1, 1);
      if (Math.abs(pz) > halfWidth(px) - 14) continue;
      const w = R.range(8, 11), dd = R.range(14, 18), h = R.range(1.8, 4.2);
      const y = ctx.h(px, pz);
      const g = ctx.geo(px, pz);
      g.style(S([0.5 * R.range(0.85, 1.12), 0.37, 0.2], M.PYRAMID, 0.3));
      // battered walls
      const lo = (sx, sz) => [px + sx * w / 2, y - 0.5, pz + sz * dd / 2];
      const hi = (sx, sz) => [px + sx * (w / 2 - h * 0.18), y + h, pz + sz * (dd / 2 - h * 0.18)];
      const c = [[-1, 1], [1, 1], [1, -1], [-1, -1]];
      for (let q = 0; q < 4; q++) {
        const a = c[q], b = c[(q + 1) % 4];
        g.quad(lo(...a), lo(...b), hi(...b), hi(...a));
      }
      g.quad(hi(-1, 1), hi(1, 1), hi(1, -1), hi(-1, -1));
      const d = ctx.detail(px, pz);
      d.style(S([0.03, 0.02, 0.012], M.PLAIN, 1));
      d.box(px - w / 2 + 0.1, y, pz + R.range(-3, 3), 0.5, 1.8, 1.1);
      ctx.block(px, pz, w / 2, dd / 2, 0, y + h);
      ctx.clear(px, pz, w / 2, dd / 2, 0);
    }
  }
  // the solar-boat museum: a cedar barque on trestles beside Khufu
  {
    const bx = 1832, bz = -184;
    const y = ctx.h(bx, bz);
    const g = ctx.detail(bx, bz);
    ctx.clear(bx, bz, 24, 8);
    g.style(S([0.28, 0.13, 0.045], M.BOARDS, 0));
    const hull = [];
    for (let i = 0; i <= 16; i++) {
      const u = (i / 16) * 2 - 1;
      const half = 2.9 * Math.pow(1 - u * u, 0.7) + 0.12;
      const sheer = y + 3.0 + Math.pow(Math.abs(u), 3) * 3.4;
      hull.push([[bx + u * 21, sheer, bz - half], [bx + u * 21, sheer - 1.7 + Math.pow(Math.abs(u), 4) * 1.1, bz - half * 0.55], [bx + u * 21, sheer - 1.95 + Math.pow(Math.abs(u), 4) * 1.4, bz], [bx + u * 21, sheer - 1.7 + Math.pow(Math.abs(u), 4) * 1.1, bz + half * 0.55], [bx + u * 21, sheer, bz + half]]);
    }
    g.loft(hull, { closed: false, caps: false, smooth: false });
    g.loft(hull, { closed: false, caps: false, smooth: false, flip: true });
    for (let k = -2; k <= 2; k++) {
      g.style(S([0.2, 0.1, 0.04], M.WOOD));
      g.box(bx + k * 7, y, bz, 0.5, 1.4, 4.2);
    }
    g.box(bx - 3, y + 3.1, bz, 9, 2.1, 3.0);
    for (const s of [-1, 1]) for (let k = 0; k < 6; k++) g.tube([[bx - 8 + k * 3.2, y + 3.2, bz + s * 2.6], [bx - 9.5 + k * 3.2, y + 0.8, bz + s * 6.2]], 0.07, 5);
    mill(life, ctx, ['man', 'woman', 'photog'], bx, bz + 9, 14, 2, 9, { face: [bx, bz], act: [ACT.idle, ACT.photo] });
  }
  // north entrance of the great pyramid, with its queue
  {
    const P = PYRAMIDS[0];
    const hw = P.base / 2;
    const d = ctx.detail(P.x, P.z - hw);
    const ey = P.y + 17;
    const ez = P.z - hw * (1 - 17 / P.h) - 0.25;
    d.style(S([0.62, 0.48, 0.28], M.PYRAMID, 0.9));
    for (const s of [-1, 1]) {
      d.at(P.x + s * 2.95, ey + 3.4, ez, 0, () => d.rbox(0, 0, 0, 1.1, 4.4, 2.6, 0.25), 1, 0, s * 0.72);
      d.box(P.x + s * 3.4, ey - 1, ez, 2.2, 4.4, 2.6);
    }
    d.style(S([0.015, 0.01, 0.007], M.PLAIN, 1));
    d.box(P.x, ey - 1, ez + 0.5, 3.6, 4.2, 1.4);
    for (let i = 0; i < 40; i++) {
      d.style(S([0.46, 0.33, 0.17], M.PYRAMID, 0.4));
      const t = i / 40;
      const sy = lerp(P.y, ey - 1, t), sz = lerp(P.z - hw - 3.2, ez - 1.8, t);
      d.box(P.x - 18 + t * 17, sy, sz, 1.3, 0.35, 2.0);
      d.style(S([0.4, 0.29, 0.15], M.PYRAMID, 0.4));
      d.box(P.x - 18 + t * 17, sy - 1.5, sz + 2.2, 0.5, 1.6, 4.6);
    }
    stroll(life, ctx, ['man', 'woman', 'photog', 'hiker'], new Path(ctx, [[P.x - 19, lerp(P.y, ey, 0), P.z - hw - 3.2], [P.x - 1, ey - 0.65, ez - 1.8]], { closed: false, smooth: false }), 16, { speed: [0.25, 0.4], lane: 0.4 });
  }
}

// ---- tourists, buses and camels at the pyramids ---------------------------------------
function camelTrain(ctx, life, path, n, { gap = 7, speed = 1.15, start = 0, riders = true, leader = true } = {}) {
  const R = ctx.rng;
  for (let i = 0; i < n; i++) {
    const off = start + i * gap;
    life.walk(ctx, 'camel', path, { category: 'a', speed, offset: off, scale: R.range(0.94, 1.05), stride: 2.5 });
    if (riders && R.chance(0.75)) {
      const o = {};
      const kind = R.pick(['robe', 'man', 'woman', 'photog']);
      const phase = R() * TAU;
      life.custom(ctx, 'p', kind, (t, out) => {
        path.at(off + speed * t, o);
        const sway = Math.sin((off + speed * t) * 2.5) * 0.06;
        out.x = o.x - o.hx * 0.12 - o.hz * sway;
        out.z = o.z - o.hz * 0.12 + o.hx * sway;
        out.y = o.y + 1.66 + Math.abs(Math.cos((off + speed * t) * 2.5)) * 0.05;
        out.yaw = o.yaw;
        out.phase = phase;
      }, { act: ACT.sit, tint: kind === 'robe' ? R.pick([[0.75, 0.72, 0.65], [0.08, 0.13, 0.3], [0.3, 0.2, 0.12]]) : null });
    }
    if (leader && i % 3 === 0) life.walk(ctx, 'robe', path, { speed, offset: off + 2.6, lane: 0.7, tint: [0.72, 0.68, 0.6] });
  }
}

function tourists(ctx, life) {
  const R = rng(77);
  const park = TOURIST_PARK;
  const g = ctx.detail(park.x, park.z);
  // coaches nose-in at slightly different angles, cars wherever their drivers left them
  const Q = rng(7712);
  const lot = (kind, x, z, yaw, tint) => life.vehicle(ctx, kind, x, ctx.h(x, z), z, yaw, { tint });
  for (const [dx, dz, turn] of [[-17.5, -31, 0.05], [-16, -26.4, -0.04], [-18.6, -17, 0.1], [11, -29, 3.2], [13.4, -19.5, 3.07], [19.5, -8, 2.5]]) {
    lot('bus', park.x + dx, park.z + dz, turn, R.pick([[0.8, 0.8, 0.78], [0.05, 0.12, 0.4], [0.7, 0.35, 0.03]]));
  }
  for (let i = 0; i < 14; i++) {
    const col = i % 7, row = Math.floor(i / 7);
    const x = park.x - 22 + col * 6.1 + Q.range(-0.8, 0.8) + (col > 3 ? 4.5 : 0);
    const z = park.z + 13 + row * 12.5 + Q.range(-1.6, 1.6) + col * (row ? -0.5 : 0.4);
    const kind = R.pick(['car', 'hatch', 'suv', 'taxi']), tint = R.pick([[0.82, 0.82, 0.8], [0.1, 0.1, 0.12], [0.55, 0.05, 0.03]]);
    if (Q() < 0.14) continue;
    lot(kind, x, z, Math.PI / 2 + Q.range(-0.16, 0.16) + (Q() < 0.3 ? Math.PI : 0), tint);
  }
  for (const [dx, dz, yaw] of [[-29, -2, 0.5], [-31, 8, 1.9], [27, 6, -0.8], [31, 24, 1.2], [-6, -6, 2.9]]) lot(Q.pick(['car', 'suv', 'taxi', 'hatch']), park.x + dx, park.z + dz, yaw, Q.pick([[0.8, 0.8, 0.78], [0.2, 0.2, 0.22], [0.1, 0.2, 0.35]]));
  mill(life, ctx, ['man', 'woman', 'hiker', 'photog', 'robe'], park.x, park.z - 2, 26, 8, 40, { act: [ACT.idle, ACT.wave, ACT.photo] });
  // souvenir sellers
  for (let i = 0; i < 7; i++) {
    stall(ctx, park.x - 24 + i * 8 + Q.range(-1.4, 1.4), park.z + 44 + Q.range(-3, 2.5), Math.PI + Q.range(-0.28, 0.28), { goods: R.pick(['brass', 'pots', 'cloth', 'carpet']), seed: 300 + i });
    life.person(ctx, 'robe', park.x - 24 + i * 8, null, park.z + 45.4, Math.PI / 2, { act: ACT.idle });
    life.person(ctx, R.pick(['woman', 'man', 'photog']), park.x - 24 + i * 8 + R.range(-1, 1), null, park.z + 41.6, -Math.PI / 2, { act: ACT.idle });
  }
  // camels offering rides in front of Khafre
  const ride = new Path(ctx, [[1396, 70], [1440, 30], [1500, 30], [1530, 90], [1505, 160], [1440, 168], [1400, 140]]);
  camelTrain(ctx, life, ride, 14, { gap: 17, speed: 0.95 });
  for (let i = 0; i < 6; i++) life.animal(ctx, 'camel', 1384 + i * 3.4 + R.range(-0.5, 0.5), null, 68 + R.range(-2, 2), -Math.PI / 2 + R.range(-0.3, 0.3), { act: i % 2 ? AACT.lie : AACT.idle });
  mill(life, ctx, ['robe', 'woman', 'man', 'photog'], 1392, 74, 12, 5, 16, { act: [ACT.idle, ACT.wave, ACT.photo] });
  // streams of visitors around each pyramid
  for (const P of PYRAMIDS) {
    const r = P.base / 2 + 10;
    const loop = new Path(ctx, [[P.x - r, P.z - r], [P.x, P.z - r - 3], [P.x + r, P.z - r], [P.x + r + 3, P.z], [P.x + r, P.z + r], [P.x, P.z + r + 3], [P.x - r, P.z + r], [P.x - r - 3, P.z]].filter(([px, pz]) => Math.abs(pz) < halfWidth(px) - 5));
    stroll(life, ctx, ['man', 'woman', 'hiker', 'photog', 'robe'], loop, Math.round(P.base * 0.42), { speed: [0.6, 1.3], lane: 4.5 });
    mill(life, ctx, ['man', 'woman', 'photog'], P.x - P.base / 2 - 8, P.z, 5, 26, 18, { act: [ACT.idle, ACT.photo, ACT.wave], face: [P.x, P.z] });
    // people climbing the first courses
    for (let i = 0; i < 12; i++) {
      const course = R.int(1, 6);
      const yy = Math.floor(P.y / 0.78) * 0.78 + course * 0.78;
      const w = (P.base / 2) * (1 - (yy - P.y) / P.h);
      life.person(ctx, R.pick(['man', 'woman', 'photog', 'hiker']), P.x - w + 0.28, yy, P.z + R.range(-w * 0.5, w * 0.5), Math.PI, { act: R.pick([ACT.sit, ACT.idle, ACT.photo]) });
    }
  }
  // roads in
  const road = new Path(ctx, linePoints(pyramidRoad, 8), { closed: false });
  for (let i = 0; i < 4; i++) life.drive(ctx, R.pick(['bus', 'taxi', 'suv']), road, { speed: 6, offset: i * 140, lane: 1.2, tint: [0.8, 0.78, 0.7] });
  for (const [dx, dz, turn] of [[-9, -39.4, 0.07], [-3.6, -40.8, -0.05], [8.5, -38.7, 0.16], [12.8, -40.2, -0.02]]) life.vehicle(ctx, 'taxi', park.x + dx, ctx.h(park.x, park.z), park.z + dz, Math.PI / 2 + turn, { tint: [0.85, 0.85, 0.82] });
  g.style(S(C.steel, M.METAL));
  fence(g, [[park.x - 30, ctx.h(park.x - 30, park.z - 44), park.z - 44], [park.x + 30, ctx.h(park.x + 30, park.z - 44), park.z - 44]], { h: 0.9, gap: 3, style: S(C.white, M.PAINT) });
}

// ---- the village ---------------------------------------------------------------------
const WALLS = [[0.4, 0.235, 0.115], [0.46, 0.3, 0.16], [0.33, 0.19, 0.095], [0.56, 0.42, 0.25], [0.62, 0.52, 0.36], [0.22, 0.36, 0.42], [0.55, 0.28, 0.17]];

function dish(g, x, y, z, yaw) {
  g.style(S(C.darkSteel, M.METAL));
  g.cylinder(x, y, z, 0.03, 0.03, 0.8, 5);
  g.at(x, y + 0.85, z, yaw, () => {
    g.style(S([0.72, 0.72, 0.7], M.PAINT, 0.35));
    const prof = [[0.01, 0], [0.22, 0.025], [0.4, 0.09], [0.5, 0.16]];
    g.lathe(0, 0, 0, prof, 14);
    g.lathe(0, -0.015, 0, prof.slice().reverse(), 14);
    g.style(S(C.darkSteel, M.METAL));
    g.tube([[0.45, 0.13, 0], [0.02, 0.52, 0]], 0.012, 4);
    g.sphere(0.02, 0.52, 0, 0.05, 0.05, 0.05, 6, 4);
  }, 1, 0, -1.05);
}

function mudHouse(ctx, x, z, w, d, yaw, R, life) {
  const y = ctx.h(x, z);
  const floors = R.chance(0.35) ? 2 : 1;
  const H = floors * 2.9 + R.range(0, 0.5);
  const col = R.pick(WALLS);
  const mat = R.chance(0.45) ? M.MUDBRICK : M.PLASTER;
  const g = ctx.geo(x, z), dt = ctx.detail(x, z), mc = ctx.micro(x, z);
  const wallStyle = S(col, mat);
  const trim = R.pick([[0.03, 0.16, 0.2], [0.04, 0.22, 0.12], [0.1, 0.06, 0.03], [0.05, 0.1, 0.3], [0.3, 0.14, 0.05]]);
  ctx.clear(x, z, w / 2 + 1, d / 2 + 1, yaw);
  ctx.block(x, z, w / 2, d / 2, yaw, y + H + 0.7);
  g.at(x, y, z, yaw, () => {
    g.style(wallStyle);
    g.box(0, -0.4, 0, w, H + 0.4, d, 'yY');
    flatRoof(g, w, d, H, wallStyle, { parapet: R.range(0.25, 0.65) });
  });
  dt.at(x, y, z, yaw, () => {
    // roof beams poking through
    dt.style(S(C.darkWood, M.WOOD));
    for (let px = -w / 2 + 0.5; px < w / 2 - 0.2; px += 0.85) {
      dt.tube([[px, H - 0.24, d / 2 - 0.1], [px, H - 0.24, d / 2 + 0.3]], 0.07, 6);
    }
    const doorX = R.range(-w * 0.25, w * 0.25);
    dt.style(S(trim, M.BOARDS));
    dt.box(doorX, 0, d / 2 + 0.02, 1.0, 2.05, 0.06, 'zy');
    dt.style(S(C.darkWood, M.WOOD));
    dt.box(doorX, 2.05, d / 2 + 0.07, 1.35, 0.16, 0.18);
    for (const s of [-1, 1]) dt.box(doorX + s * 0.57, 0, d / 2 + 0.05, 0.13, 2.1, 0.12, 'zy');
    for (let f = 0; f < floors; f++) {
      for (let px = -w / 2 + 1.1; px < w / 2 - 0.8; px += 2.2) {
        if ((f === 0 && Math.abs(px - doorX) < 1.3) || R.chance(0.2)) continue;
        windowAt(dt, px, 1.65 + f * 2.8, d / 2, 0.72, 0.9, { frame: trim, lit: R.chance(0.35) ? R.range(0.3, 0.7) : 0, shutter: R.chance(0.45) ? trim : null });
      }
    }
    for (const [syaw, off, span] of [[Math.PI, d / 2, w], [Math.PI / 2, w / 2, d], [-Math.PI / 2, w / 2, d]]) {
      dt.at(0, 0, 0, syaw, () => {
        for (let f = 0; f < floors; f++) if (R.chance(0.6)) windowAt(dt, R.range(-span * 0.25, span * 0.25), 1.9 + f * 2.8, off, 0.55, 0.65, { frame: trim, lit: R.chance(0.15) ? 0.5 : 0 });
      });
    }
    // roof clutter: dishes, jars, reed bundles, washing, pigeon loft
    if (R.chance(0.65)) dish(dt, R.range(-w * 0.3, w * 0.3), H, R.range(-d * 0.3, d * 0.3), 0.6 - yaw);
    if (R.chance(0.25)) dish(dt, R.range(-w * 0.3, w * 0.3), H, R.range(-d * 0.3, d * 0.3), 0.4 - yaw);
    if (R.chance(0.5)) {
      dt.style(S([0.36, 0.26, 0.1], M.THATCH));
      for (let k = 0; k < 6; k++) dt.tube([[-w / 2 + 0.4, H + 0.1 + (k % 2) * 0.17, -d / 2 + 0.5 + k * 0.22], [-w / 2 + 2.4, H + 0.12 + (k % 2) * 0.17, -d / 2 + 0.55 + k * 0.22]], 0.12, 5);
    }
    if (R.chance(0.35)) laundry(dt, [-w / 2 + 0.4, H + 1.5, 0], [w / 2 - 0.4, H + 1.5, 0.3], R, { colors: [[0.82, 0.8, 0.74], [0.08, 0.16, 0.36], [0.6, 0.08, 0.05], [0.04, 0.3, 0.2], [0.75, 0.45, 0.05]] });
    if (R.chance(0.12)) {
      dt.style(S([0.62, 0.5, 0.32], M.PLASTER));
      dt.lathe(w * 0.25, H, -d * 0.2, [[0.85, 0], [0.72, 1.4], [0.55, 2.2], [0.2, 2.7], [0.05, 2.85]], 12);
      dt.style(S([0.05, 0.03, 0.02], M.PLAIN, 1));
      for (let k = 0; k < 24; k++) { const a = (k % 8) / 8 * TAU; dt.sphere(w * 0.25 + Math.cos(a) * 0.74, H + 0.6 + Math.floor(k / 8) * 0.5, -d * 0.2 + Math.sin(a) * 0.74, 0.07, 0.07, 0.07, 6, 4); }
    }
    // mud bench by the door
    dt.style(wallStyle);
    if (R.chance(0.55)) dt.rbox(doorX + (R.chance(0.5) ? 1.45 : -1.45), 0, d / 2 + 0.3, 1.3, 0.42, 0.55, 0.1);
  });
  mc.at(x, y, z, yaw, () => {
    for (let k = 0; k < 4; k++) if (R.chance(0.4)) mc.at(R.range(-w / 2, w / 2), 0, d / 2 + R.range(0.25, 0.6), 0, () => pot(mc, R.range(0.6, 1.1), S(C.terracotta, M.PLAIN, 0.85)));
    if (R.chance(0.2)) mc.at(R.range(-w / 2, w / 2), H + 0.02, R.range(-d / 4, d / 4), 0, () => sack(mc, 0.9));
  });
  const fx = Math.sin(yaw), fz = Math.cos(yaw);
  if (R.chance(0.3)) {
    const lx = x + fx * (d / 2 + 0.25), lz = z + fz * (d / 2 + 0.25);
    dt.style(S([1.0, 0.62, 0.24], M.LANTERN, 3, 0.75));
    dt.lathe(lx, y + 2.35, lz, [[0.02, 0], [0.11, 0.08], [0.12, 0.2], [0.04, 0.3]], 8);
    ctx.lamp(lx + fx * 0.8, y + 2.2, lz + fz * 0.8, [1.0, 0.52, 0.16], 4.5, 0.7);
  }
  if (R.chance(0.3)) life.person(ctx, R.pick(['robe', 'robe', 'woman']), x + fx * (d / 2 + 0.75), null, z + fz * (d / 2 + 0.75), R() * TAU, { act: ACT.idle });
}

function village(ctx, life, atlas) {
  const R = rng(1923);
  const { x, z, hx, hz } = VILLAGE;
  const square = { x0: 786, x1: 830, z0: 64, z1: 106 };
  const mosque = { x0: 752, x1: 784, z0: 108, z1: 142 };
  const inBox = (px, pz, b, m) => px > b.x0 - m && px < b.x1 + m && pz > b.z0 - m && pz < b.z1 + m;
  for (let gx = x - hx + 7; gx < x + hx - 4; gx += 13.4) {
    for (let gz = z - hz + 7; gz < z + hz - 4; gz += 12.6) {
      const px = gx + R.range(-1, 1), pz = gz + R.range(-1, 1);
      const w = R.range(6.6, 10), d = R.range(6.2, 8.8);
      if (inBox(px, pz, square, w / 2) || inBox(px, pz, mosque, w / 2) || villageRoad.near(px, pz).d < Math.max(w, d) / 2 + 2 || riverRoad.near(px, pz).d < Math.max(w, d) / 2 + 2) continue;
      if (nile.near(px, pz).d < nile.near(px, pz).w / 2 + 12 || ctx.world.edgeDistance(px, pz) < 8) continue;
      // nobody builds in an irrigation canal
      if (canals.some((c) => c.near(px, pz).d < Math.max(w, d) / 2 + 4)) continue;
      mudHouse(ctx, px, pz, w, d, R.int(0, 3) * (Math.PI / 2) + R.range(-0.08, 0.08), R, life);
      if (R.chance(0.3)) {
        const tx = px + w / 2 + 1.6, tz = pz + R.range(-2, 2);
        ctx.add(R.pick(['datepalm', 'datepalm2', 'mango']), tx, null, tz, R() * TAU, R.range(0.55, 0.85));
      }
    }
  }
  // minaret and mosque
  {
    const mx = MINARET.x, mz = MINARET.z, y = ctx.h(mx, mz);
    const g = ctx.geo(mx, mz), d = ctx.detail(mx, mz);
    const white = S([0.7, 0.6, 0.42], M.PLASTER);
    const stone = S([0.55, 0.4, 0.22], M.SANDSTONE);
    ctx.cyl(mx, mz, 3, y + 34);
    g.style(stone);
    g.box(mx, y - 0.5, mz, 4.6, 9.5, 4.6);
    g.style(white);
    g.cylinder(mx, y + 9, mz, 2.15, 1.95, 10, 8, true);
    const balcony = (yy, r) => {
      g.style(stone);
      g.cylinder(mx, yy, mz, r * 0.82, r, 0.5, 8, true);
      d.style(S(C.darkWood, M.WOOD));
      for (let k = 0; k < 24; k++) { const a = (k / 24) * TAU; d.box(mx + Math.cos(a) * r * 0.93, yy + 0.5, mz + Math.sin(a) * r * 0.93, 0.08, 0.85, 0.08); }
      for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU, b = ((k + 1) / 8) * TAU; d.tube([[mx + Math.cos(a) * r * 0.93, yy + 1.35, mz + Math.sin(a) * r * 0.93], [mx + Math.cos(b) * r * 0.93, yy + 1.35, mz + Math.sin(b) * r * 0.93]], 0.07, 5); }
    };
    balcony(y + 19, 2.9);
    g.style(white);
    g.cylinder(mx, y + 19.5, mz, 1.55, 1.45, 6.6, 16, true);
    balcony(y + 26, 2.25);
    g.style(stone);
    for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU; g.cylinder(mx + Math.cos(a) * 1.0, y + 26.5, mz + Math.sin(a) * 1.0, 0.13, 0.13, 2.4, 8, false); }
    g.cylinder(mx, y + 28.9, mz, 1.45, 1.45, 0.45, 16, true);
    g.style(S([0.62, 0.52, 0.34], M.PLASTER));
    g.lathe(mx, y + 29.35, mz, [[1.15, 0], [1.4, 0.7], [1.22, 1.55], [0.62, 2.3], [0.14, 2.9], [0.02, 3.3]], 20);
    g.style(S([0.9, 0.62, 0.2], M.GOLD, 0.3));
    g.cylinder(mx, y + 32.5, mz, 0.05, 0.05, 1.5, 6);
    g.sphere(mx, y + 33.2, mz, 0.16, 0.16, 0.16, 8, 6);
    g.tube([[mx - 0.26, y + 34.4, mz], [mx - 0.12, y + 34.0, mz], [mx + 0.12, y + 33.96, mz], [mx + 0.3, y + 34.35, mz]], [0.02, 0.07, 0.07, 0.02], 6);
    // green lamps ringing the balconies
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * TAU + 0.2;
      d.style(S([0.25, 1.0, 0.45], M.LAMP, 0, 0.5));
      d.sphere(mx + Math.cos(a) * 2.75, y + 20.2, mz + Math.sin(a) * 2.75, 0.1, 0.1, 0.1, 6, 4);
    }
    // prayer hall with arched windows and a dome
    const hxm = mx + 4, hzm = mz + 12.5, hy = ctx.h(hxm, hzm);
    ctx.block(hxm, hzm, 9, 7, 0, hy + 11);
    ctx.clear(hxm, hzm, 12, 10, 0);
    g.style(white);
    g.box(hxm, hy - 0.4, hzm, 17, 6.6, 13, 'yY');
    g.at(hxm, hy, hzm, 0, () => {
      flatRoof(g, 17, 13, 6.2, white, { parapet: 0.7, trim: stone });
      g.style(stone);
      g.cylinder(0, 6.2, 0, 4.4, 4.4, 1.5, 16, true);
      g.style(S([0.68, 0.58, 0.4], M.PLASTER));
      g.lathe(0, 7.7, 0, [[4.3, 0], [4.35, 1.2], [3.7, 2.7], [2.2, 3.8], [0.6, 4.35], [0.03, 4.55]], 28);
      g.style(S([0.9, 0.62, 0.2], M.GOLD, 0.3));
      g.cylinder(0, 12.2, 0, 0.05, 0.05, 1.1, 6);
      g.sphere(0, 12.8, 0, 0.18, 0.18, 0.18, 8, 6);
    });
    const arch = (px, py, pz, yaw, w, h, lit) => {
      d.at(px, py, pz, yaw, () => {
        d.style(S([0.6, 0.45, 0.2], M.SHOJI, 0, lit));
        const pts = [[-w / 2, 0, 0.03], [w / 2, 0, 0.03]];
        for (let k = 0; k <= 8; k++) { const a = (k / 8) * Math.PI; pts.push([Math.cos(a) * w / 2, h + Math.sin(a) * w * 0.62, 0.03]); }
        d.polygon(pts);
        d.style(stone);
        for (let k = 0; k < 10; k++) {
          const a = (k / 10) * Math.PI, b = ((k + 1) / 10) * Math.PI;
          d.tube([[Math.cos(a) * w * 0.56, h + Math.sin(a) * w * 0.68, 0.06], [Math.cos(b) * w * 0.56, h + Math.sin(b) * w * 0.68, 0.06]], 0.11, 5);
        }
        for (const s of [-1, 1]) d.box(s * w * 0.56, 0, 0.06, 0.2, h, 0.16);
      });
    };
    for (let k = -2; k <= 2; k++) {
      arch(hxm + k * 3.2, hy + 1.0, hzm + 6.5, 0, 1.4, 2.8, k === 0 ? 0.75 : 0.45);
      arch(hxm + k * 3.2, hy + 1.0, hzm - 6.5, Math.PI, 1.4, 2.8, 0.45);
    }
    ctx.lamp(hxm, hy + 2, hzm + 9, [1.0, 0.55, 0.2], 9, 0.6);
    mill(life, ctx, ['robe'], hxm, hzm + 11, 8, 3, 12, { act: [ACT.idle, ACT.wave], tints: [[0.75, 0.72, 0.65], [0.3, 0.2, 0.12], [0.1, 0.12, 0.2]] });
  }
  // the souk
  {
    const goods = ['spice', 'spice', 'carpet', 'brass', 'fruit', 'pots', 'spice', 'brass', 'cloth', 'fruit'];
    for (let i = 0; i < 6; i++) {
      for (const side of [-1, 1]) {
        const px = 791 + i * 7.2, pz = MARKET.z + side * 12;
        stall(ctx, px, pz, side < 0 ? 0 : Math.PI, { goods: goods[(i * 2 + (side > 0 ? 1 : 0)) % goods.length], seed: 900 + i * 2 + side });
        life.person(ctx, 'robe', px + R.range(-0.8, 0.8), null, pz + side * 1.25, side < 0 ? -Math.PI / 2 : Math.PI / 2, { act: ACT.idle, tint: R.pick([[0.72, 0.68, 0.6], [0.1, 0.14, 0.24], [0.25, 0.18, 0.1]]) });
        for (let k = R.int(1, 4); k > 0; k--) life.person(ctx, R.pick(['robe', 'woman', 'man', 'robe', 'photog']), px + R.range(-1.6, 1.6), null, pz - side * R.range(1.4, 2.6), side < 0 ? Math.PI / 2 : -Math.PI / 2, { act: R.pick([ACT.idle, ACT.idle, ACT.wave]) });
      }
    }
    // carpets laid out and hung, brass trays, baskets
    const m = ctx.detail(808, 84);
    for (let i = 0; i < 9; i++) {
      const px = 793 + i * 4 + R.range(-1, 1), pz = MARKET.z + R.range(-4, 4);
      const yy = ctx.h(px, pz);
      m.style(S(R.pick([[0.34, 0.03, 0.02], [0.03, 0.07, 0.22], [0.4, 0.1, 0.02]]), M.CARPET, R()));
      m.at(px, yy + 0.04, pz, R.range(-0.4, 0.4), () => m.quad([-1.1, 0, 0.75], [1.1, 0, 0.75], [1.1, 0, -0.75], [-1.1, 0, -0.75], [[0, 0], [1, 0], [1, 1], [0, 1]]));
    }
    for (let i = 0; i < 12; i++) {
      const px = 789.2, pz = 70 + i * 2.7;
      const yy = ctx.h(px, pz);
      m.style(S(R.pick([[0.34, 0.03, 0.02], [0.03, 0.07, 0.22], [0.4, 0.1, 0.02], [0.05, 0.2, 0.12]]), M.CARPET, R(), 0, 0.02));
      m.card([px, yy + 0.7, pz], [px, yy + 0.7, pz + 2.2], [px, yy + 3.3, pz + 2.2], [px, yy + 3.3, pz], [[0, 0], [1, 0], [1, 1], [0, 1]]);
      m.style(S(C.darkWood, M.WOOD));
      m.cylinder(px, yy, pz - 0.15, 0.05, 0.05, 3.5, 6);
    }
    cable(m, [789.2, ctx.h(789, 70) + 3.4, 70], [789.2, ctx.h(789, 102) + 3.4, 102], 0.05, 0.03);
    // shade cloths slung over the lane
    for (let i = 0; i < 5; i++) {
      const px = 793 + i * 8;
      const yy = ctx.h(px, MARKET.z);
      m.style(S(R.pick([[0.6, 0.45, 0.2], [0.5, 0.1, 0.05], [0.08, 0.24, 0.3]]), M.FABRIC, R.range(0.2, 0.6), 0, 0.14));
      m.card([px, yy + 3.7, MARKET.z - 10], [px + 4.2, yy + 3.7, MARKET.z - 10], [px + 4.2, yy + 4.1, MARKET.z - 4], [px, yy + 4.1, MARKET.z - 4]);
      const post = ctx.detail(px, MARKET.z - 8);
      post.style(S(C.darkWood, M.WOOD));
      for (const [qx, qz, qh] of [[px, MARKET.z - 10, 3.7], [px + 4.2, MARKET.z - 10, 3.7], [px, MARKET.z - 4, 4.1], [px + 4.2, MARKET.z - 4, 4.1]]) post.cylinder(qx, ctx.h(qx, qz) - 0.1, qz, 0.06, 0.05, qh + 0.15, 6);
    }
    for (let i = 0; i < 90; i++) {
      const px = R.range(788, 832), pz = MARKET.z + (R() < 0.5 ? -1 : 1) * R.range(9.2, 15.5);
      const mc = ctx.micro(px, pz);
      mc.at(px, ctx.h(px, pz), pz, R() * TAU, () => {
        const u = R();
        if (u < 0.35) pot(mc, R.range(0.55, 1.3), S(R.pick([C.terracotta, [0.55, 0.3, 0.14], [0.32, 0.2, 0.1]]), M.PLAIN, 0.8));
        else if (u < 0.55) sack(mc, R.range(0.8, 1.2), [0.42, 0.3, 0.16], R.chance(0.6) ? R.pick([[0.52, 0.025, 0.008], [0.72, 0.42, 0.01], [0.55, 0.5, 0.38], [0.12, 0.14, 0.03]]) : null);
        else if (u < 0.8) {
          mc.style(S([0.34, 0.2, 0.07], M.THATCH));
          mc.lathe(0, 0, 0, [[0.22, 0], [0.34, 0.12], [0.32, 0.36], [0.35, 0.4]], 11);
          mc.style(S(R.pick([[0.55, 0.28, 0.02], [0.3, 0.02, 0.02], [0.1, 0.22, 0.02]]), M.PLAIN, 0.6));
          for (let k = 0; k < 14; k++) mc.sphere(R.range(-0.22, 0.22), 0.38 + R.range(0, 0.07), R.range(-0.22, 0.22), 0.07, 0.07, 0.07, 6, 4);
        } else {
          mc.style(S([0.42, 0.28, 0.13], M.WOOD));
          for (let k = 0; k < 3; k++) mc.box(0, k * 0.16, 0, 0.62, 0.14, 0.44);
        }
      });
    }
    stroll(life, ctx, ['robe', 'robe', 'woman', 'man', 'photog'], new Path(ctx, ovalPoints(809, MARKET.z, 20, 6.5, 14, 0.2, 5)), 40, { speed: [0.4, 1.0], lane: 2.2 });
    // donkeys waiting with loads
    for (let i = 0; i < 4; i++) life.animal(ctx, 'donkey', 826 + (i % 2) * 2, null, 70 + i * 9, R() * TAU, { act: AACT.idle });
    const sign = ctx.detail(800, 66);
    sign.style(S(C.darkWood, M.WOOD));
    for (const s of [-1, 1]) sign.box(787.5, ctx.h(787.5, 84), 84 + s * 3.4, 0.2, 4.2, 0.2);
    // painted on both sides, so it never reads backwards
    sign.at(787.5, ctx.h(787.5, 84) + 4.1, 84, -Math.PI / 2, () => {
      picture(sign, atlas.marketE, [-3.3, -0.55, 0.025], [3.3, -0.55, 0.025], [3.3, 0.55, 0.025], [-3.3, 0.55, 0.025], { m: M.SIGN, emissive: 0.2 });
      picture(sign, atlas.marketE, [3.3, -0.55, -0.025], [-3.3, -0.55, -0.025], [-3.3, 0.55, -0.025], [3.3, 0.55, -0.025], { m: M.SIGN, emissive: 0.2 });
    });
  }
  // lane life, carts and donkeys
  const lane = new Path(ctx, linePoints(villageRoad, 7), { closed: false });
  stroll(life, ctx, ['robe', 'robe', 'woman', 'man'], lane, 40, { speed: [0.6, 1.2], lane: 1.6 });
  const river = new Path(ctx, linePoints(riverRoad, 8), { closed: false });
  stroll(life, ctx, ['robe', 'woman', 'robe'], river, 36, { speed: [0.7, 1.2], lane: 1.4 });
  const cart = (path, offset, speed) => {
    life.walk(ctx, 'donkey', path, { category: 'a', speed, offset: offset + 2.1, lane: 0 });
    life.drive(ctx, 'cart', path, { speed, offset, tint: [0.6, 0.2, 0.05], riders: [{ kind: 'robe', x: 0.35, y: 0.55, z: 0, act: ACT.sit }] });
  };
  cart(river, 30, 1.4);
  cart(river, 240, 1.2);
  cart(lane, 90, 1.3);
  const lanes = new Path(ctx, [[744, 52], [764, 40], [796, 46], [838, 58], [846, 100], [838, 150], [806, 168], [760, 162], [742, 130], [750, 96]]);
  stroll(life, ctx, ['robe', 'robe', 'woman', 'man'], lanes, 58, { speed: [0.5, 1.1], lane: 1.8 });
  cart(lanes, 120, 1.1);
  for (let i = 0; i < 5; i++) life.walk(ctx, 'donkey', lanes, { category: 'a', speed: 0.9, offset: i * 63 + 20, lane: 1.2 });
  // children and hens
  mill(life, ctx, ['man', 'woman'], 834, 132, 5, 5, 6, { act: [ACT.run, ACT.wave] });
  for (let i = 0; i < 36; i++) {
    const px = x + R.range(-hx, hx), pz = z + R.range(-hz, hz);
    life.bird(ctx, 'pigeon', px, ctx.h(px, pz), pz, R() * TAU, { act: BACT.waddle });
  }
}

// ---- river, boats, fishermen and fields ---------------------------------------------------
function riverLife(ctx, water, life, heroes = life.world.heroes) {
  const R = rng(341);
  const levelAt = (px, pz) => nile.near(px, pz).y;
  const loop = (s0, s1, off) => {
    const pts = [];
    const o = {};
    for (let s = s0; s <= s1; s += 40) { nile.at(s, o); pts.push([o.x - o.tz * off, o.z + o.tx * off]); }
    for (let s = s1; s >= s0; s -= 40) { nile.at(s, o); pts.push([o.x + o.tz * off, o.z - o.tx * off]); }
    return new Path(ctx, pts, { y: (px, pz) => levelAt(px, pz) });
  };
  const boats = [[loop(60, 820, 13), 7, 3.1], [loop(60, 820, 13), 210, 3.0], [loop(60, 820, 13), 480, 2.7], [loop(90, 900, 7), 120, 2.4], [loop(90, 900, 7), 640, 2.6], [loop(140, 1150, 17), 900, 3.2], [loop(140, 1150, 17), 1500, 2.8], [loop(480, 1300, 10), 330, 2.5]];
  boats.forEach(([path, offset, speed], i) => {
    if (i === 0) {
      const q = {};
      heroes.felucca = (t) => { path.at(offset + speed * t, q); return [q.x, q.y, q.z, q.hx, q.hz]; };
    }
    const riders = [{ kind: 'robe', x: -3.9, y: 0.55, z: 0, act: ACT.sit, tint: [0.75, 0.72, 0.65] }, { kind: 'robe', x: 1.9, y: 0.45, z: 0.3, act: ACT.idle, yaw: 1.2, tint: [0.1, 0.14, 0.28] }];
    if (i % 2 === 0) riders.push({ kind: 'woman', x: -1.2, y: 0.4, z: 0.7, act: ACT.sit, yaw: -1.57 }, { kind: 'photog', x: -2.1, y: 0.4, z: -0.7, act: ACT.photo, yaw: 1.57 });
    life.drive(ctx, 'felucca', path, { speed, offset, tint: [0.85, 0.82, 0.74], bob: 0.05, riders });
    const o = {};
    water.boat(1, (t) => { path.at(offset + speed * t, o); return { x: o.x, z: o.z, y: o.y, hx: o.hx, hz: o.hz, speed }; }, 5.2, 1.6);
  });
  // fishermen throwing nets from rowing boats
  const spots = [[150, 6], [255, -14], [330, 19], [455, -8], [590, 16], [720, -18]];
  spots.forEach(([s, off], i) => {
    const o = nile.at(s, {});
    const px = o.x - o.tz * off, pz = o.z + o.tx * off, level = o.y;
    const yaw = Math.atan2(-o.tz, o.tx) + R.range(-0.4, 0.4);
    life.vehicle(ctx, 'rowboat', px, level, pz, yaw, { tint: R.pick([[0.05, 0.2, 0.3], [0.4, 0.12, 0.04], [0.5, 0.45, 0.3]]) });
    const bx = px + Math.cos(yaw) * 1.0, bz = pz - Math.sin(yaw) * 1.0;
    const face = yaw + Math.PI / 2;
    // the thrower uses seed 0 so the net blooms in step with the swing
    life.custom(ctx, 'p', 'robe', (t, out) => { out.x = bx; out.y = level + 0.12; out.z = bz; out.yaw = face; out.phase = 0; }, { act: ACT.net, tint: [0.65, 0.6, 0.5], seed: 1 });
    life.person(ctx, 'robe', px - Math.cos(yaw) * 1.1, level - 0.2, pz + Math.sin(yaw) * 1.1, yaw, { act: ACT.paddle });
    // the net itself
    const geo = ctx.node(bx + Math.cos(face) * 3.4, level + 0.03, bz - Math.sin(face) * 3.4, 0);
    const mesh = buildNet(ctx, geo);
    ctx.on((t) => {
      const w = (t * 0.16) % 1;
      const open = w < 0.25 ? 0 : w < 0.5 ? smooth(0.25, 0.5, w) : w < 0.62 ? 1 : 1 - smooth(0.62, 0.95, w);
      const fly = w < 0.42 ? Math.sin(clamp((w - 0.25) / 0.17, 0, 1) * Math.PI) * 1.4 : 0;
      mesh.visible = w > 0.25 && w < 0.95;
      mesh.scale.set(0.15 + open, 1 - open * 0.4, 0.15 + open);
      geo.position.y = level + 0.02 + fly;
      geo.updateMatrixWorld();
    });
  });
  // moored boats and the village quay
  const q = ctx.detail(898, 92);
  const o = nile.near(930, 92);
  const bankX = o.px - o.w / 2 - 2.5;
  const lvl = o.y;
  for (let i = 0; i < 6; i++) {
    q.style(S([0.46, 0.34, 0.18], M.ASHLAR));
    q.box(bankX - 1.5 + i * 0.62, lvl - 1.4, 92, 0.66, 2.6 - i * 0.3, 14);
  }
  for (let i = 0; i < 3; i++) {
    const pz = 82 + i * 9.5, px = bankX + 4.2 + (i % 2);
    life.vehicle(ctx, 'felucca', px, lvl, pz, Math.PI / 2 + 0.12, { tint: [0.82, 0.76, 0.62] });
    cable(q, [px, lvl + 0.9, pz - 4], [bankX - 1.2, lvl + 1.35, pz - 5], 0.35, 0.025, S(C.rope, M.ROPE));
    cable(q, [px, lvl + 0.9, pz + 3.8], [bankX - 1.2, lvl + 1.35, pz + 4], 0.3, 0.025, S(C.rope, M.ROPE));
    q.style(S(C.darkWood, M.WOOD));
    q.cylinder(bankX - 1.2, lvl + 0.9, pz - 5, 0.09, 0.09, 0.6, 6);
    q.cylinder(bankX - 1.2, lvl + 0.9, pz + 4, 0.09, 0.09, 0.6, 6);
  }
  mill(life, ctx, ['robe', 'robe', 'woman'], bankX - 7.5, 92, 2.2, 7, 14, { act: [ACT.idle, ACT.carry, ACT.work] });
  life.person(ctx, 'robe', bankX - 0.2, lvl + 0.65, 87, 0.3, { act: ACT.work });
  life.person(ctx, 'woman', bankX - 0.4, lvl + 0.65, 97, -0.3, { act: ACT.work });
  // water for river and canals
  water.river(1, 'nile', nile, { speed: 1.5, widen: 1.22, step: 4 });
  for (const c of canals) water.river(1, 'nile', c, { speed: 0.5, widen: 1.4, step: 2.5, section: false });
  // ibis and egrets, fish in the shallows
  for (let i = 0; i < 70; i++) {
    const s = R.range(60, 1300);
    const p = nile.at(s, {});
    const side = R.chance(0.5) ? -1 : 1;
    const off = side * (p.w / 2 - R.range(-0.5, 1.5));
    const px = p.x - p.tz * off, pz = p.z + p.tx * off;
    if (ctx.world.edgeDistance(px, pz) < 4) continue;
    life.bird(ctx, 'egret', px, Math.max(ctx.h(px, pz), p.y - 0.15), pz, R() * TAU, { act: BACT.perch });
  }
  for (let i = 0; i < 140; i++) {
    const s = i < 40 ? R.range(0, 70) : R.range(nile.length - 90, nile.length - 20);
    const p = nile.at(s, {});
    const off = R.range(-0.42, 0.42) * p.w, dp = R.range(0.8, 3.6), ph = R() * TAU, sp = R.range(0.3, 0.8);
    life.custom(ctx, 'f', 'long', (t, out) => {
      const a = ph + t * sp * 0.4;
      out.x = p.x - p.tz * off + Math.cos(a) * 3;
      out.z = p.z + p.tx * off + Math.sin(a) * 3;
      out.y = p.y - dp;
      out.yaw = Math.atan2(-Math.cos(a), -Math.sin(a));
    }, { tint: [0.3, 0.32, 0.25], scale: R.range(0.5, 1.1) });
  }
}

function buildNet(ctx, parent) {
  const R = 3.0;
  const g = new Geo();
  g.style(S([0.4, 0.38, 0.3], M.ROPE));
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * TAU;
    g.tube([[0, 0.9, 0], [Math.cos(a) * R * 0.55, 0.55, Math.sin(a) * R * 0.55], [Math.cos(a) * R, 0.02, Math.sin(a) * R]], 0.012, 3, { caps: false });
  }
  for (const [rr, h] of [[1, 0.02], [0.78, 0.3], [0.55, 0.55], [0.3, 0.75]]) {
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * TAU, b = ((i + 1) / 18) * TAU;
      g.tube([[Math.cos(a) * R * rr, h, Math.sin(a) * R * rr], [Math.cos(b) * R * rr, h, Math.sin(b) * R * rr]], 0.012, 3, { caps: false });
    }
  }
  return ctx.mesh(g, { parent, shadow: 0 });
}

function fields(ctx, life) {
  const R = rng(455);
  // planting follows the same plots the terrain painted
  scatter(ctx, { x0: 560, x1: 1900, spacing: 2.15, seed: 21 }, (px, pz) => {
    const f = fieldInfo(px, pz);
    if (!f || !f.plot || f.plot.edge < 1.3) return;
    const kind = Math.floor(f.plot.id * 5);
    if (boxSD(px, pz, VILLAGE.x, VILLAGE.z, VILLAGE.hx, VILLAGE.hz, 10) < 6) return;
    if (riverRoad.near(px, pz).d < 4 || villageRoad.near(px, pz).d < 4) return;
    if (kind === 0) ctx.add('crop', px, null, pz, R() * TAU, [R.range(0.7, 0.95), R.range(0.8, 1.15), R.range(0.7, 0.95)]);
    else if (kind === 1) { if (R() < 0.85) ctx.add('tallgrass', px, null, pz, R() * TAU, R.range(0.5, 0.75), [1.5, 1.05, 0.45]); }
    else if (kind === 2) { if (R() < 0.5) ctx.add('scrub', px, null, pz, R() * TAU, R.range(0.25, 0.45)); }
    else if (kind === 4) { if (R() < 0.7) ctx.add('tuft', px, null, pz, R() * TAU, R.range(0.45, 0.7)); }
  });
  // date palms along banks, dikes and in groves
  const o = {};
  for (let s = 4; s < nile.length - 30; s += 7.5) {
    nile.at(s, o);
    for (const side of [-1, 1]) {
      if (R() > 0.75) continue;
      const off = side * (o.w / 2 + R.range(4, 15));
      const px = o.x - o.tz * off, pz = o.z + o.tx * off;
      if (ctx.world.edgeDistance(px, pz) < 4 || riverRoad.near(px, pz).d < 4.5 || boxSD(px, pz, 903, 92, 16, 20, 4) < 0) continue;
      ctx.add(R.chance(0.6) ? 'datepalm' : 'datepalm2', px, null, pz, R() * TAU, R.range(0.75, 1.15));
      if (R() < 0.5) ctx.add(R.pick(['reed', 'bush', 'fern']), px + R.range(-3, 3), null, pz + R.range(-3, 3), R() * TAU, R.range(0.6, 1.0));
    }
    for (const side of [-1, 1]) {
      if (noise2(s * 0.021, side * 7.3) < 0.02) continue;
      const off = side * (o.w / 2 + R.range(0.6, 3.2));
      const px = o.x - o.tz * off, pz = o.z + o.tx * off;
      if (ctx.world.edgeDistance(px, pz) < 3 || boxSD(px, pz, 903, 92, 14, 16, 4) < 0) continue;
      for (let k = 0; k < 7; k++) ctx.add('reed', px + R.range(-3.4, 3.4), null, pz + R.range(-3.4, 3.4), R() * TAU, [R.range(0.5, 0.9), R.range(0.35, 1.0), R.range(0.5, 0.9)]);
    }
  }
  scatter(ctx, { x0: 580, x1: 1900, spacing: 11, seed: 22 }, (px, pz) => {
    const f = fieldInfo(px, pz);
    if (!f || f.out < 6 || f.out > f.reach + 6) return;
    const dike = f.plot && f.plot.edge < 1.4;
    const grove = noise2(px * 0.025, pz * 0.025) > 0.32;
    if (!(dike && R() < 0.6) && !(grove && R() < 0.65) && !(f.out > f.reach - 4 && R() < 0.4)) return;
    if (boxSD(px, pz, VILLAGE.x, VILLAGE.z, VILLAGE.hx, VILLAGE.hz, 10) < 5 || riverRoad.near(px, pz).d < 4 || villageRoad.near(px, pz).d < 4) return;
    ctx.add(R.pick(['datepalm', 'datepalm', 'datepalm2', 'mango']), px, null, pz, R() * TAU, R.range(0.65, 1.1));
  });
  // farmers, water buffalo, cattle, shadufs
  for (let i = 0; i < 150; i++) {
    const s = R.range(80, 1100), side = R.chance(0.5) ? -1 : 1;
    nile.at(s, o);
    const off = side * (o.w / 2 + R.range(12, 66));
    const px = o.x - o.tz * off, pz = o.z + o.tx * off;
    const f = fieldInfo(px, pz);
    if (!f || !f.plot || ctx.world.edgeDistance(px, pz) < 5 || boxSD(px, pz, VILLAGE.x, VILLAGE.z, VILLAGE.hx, VILLAGE.hz, 10) < 4) continue;
    const kind = Math.floor(f.plot.id * 5);
    if (i % 7 === 0) life.animal(ctx, R.pick(['cow', 'buffalo']), px, null, pz, R() * TAU, { act: AACT.graze });
    else if (i % 11 === 0) life.animal(ctx, 'donkey', px, null, pz, R() * TAU, { act: AACT.graze });
    else life.person(ctx, R.pick(['robe', 'robe', 'farmer']), px, null, pz, R() * TAU, { act: kind === 0 ? ACT.carry : ACT.work, tint: R.pick([[0.65, 0.6, 0.5], [0.08, 0.12, 0.25], [0.24, 0.16, 0.08]]) });
  }
  // where a canal meets the village it runs under it: mud-brick headwall, dark culvert mouth, sluice gate
  for (const c of canals) {
    const e = c.culvert;
    if (!e) continue;
    const yaw = Math.atan2(-e.tz, e.tx), bed = e.y - 1.2;
    const top = Math.max(ctx.h(e.x + e.tx * 1.4, e.z + e.tz * 1.4), e.y + 1.5) + 0.35;
    const g = ctx.geo(e.x, e.z), d = ctx.detail(e.x, e.z);
    g.at(e.x, 0, e.z, yaw, () => {
      g.style(S([0.34, 0.2, 0.1], M.MUDBRICK));
      g.box(0.45, bed, 0, 1.2, top - bed, 9.2);
      for (const side of [-1, 1]) g.box(-1.1, bed, side * 4.1, 2.2, top - bed - 0.45, 0.9);
      g.style(S([0.55, 0.42, 0.24], M.SANDSTONE));
      g.box(0.45, top, 0, 1.45, 0.22, 9.6);
      // arched mouth
      g.style(S([0.012, 0.01, 0.008], M.ROCK));
      g.box(-0.17, bed, 0, 0.04, e.y + 0.35 - bed, 1.9);
      for (const [h, w] of [[0.35, 1.7], [0.55, 1.3], [0.72, 0.75]]) g.box(-0.17, e.y + h, 0, 0.04, 0.2, w);
      g.style(S([0.55, 0.42, 0.24], M.SANDSTONE));
      for (let k = 0; k <= 8; k++) {
        const a = (k / 8) * Math.PI;
        g.box(-0.22, e.y + 0.2 + Math.sin(a) * 0.85, Math.cos(a) * 1.14, 0.12, 0.26, 0.26);
      }
    });
    d.at(e.x, 0, e.z, yaw, () => {
      // sluice gate: two posts, a plank door drawn half up and a hand wheel
      d.style(S(C.darkWood, M.WOOD));
      for (const side of [-1, 1]) d.box(-0.36, e.y - 0.6, side * 1.4, 0.18, top - e.y + 1.5, 0.18);
      d.box(-0.36, top + 0.82, 0, 0.2, 0.18, 3.0);
      for (let k = 0; k < 6; k++) d.box(-0.34, e.y + 0.7, -0.9 + k * 0.36, 0.08, 1.0, 0.33);
      d.style(S([0.09, 0.07, 0.06], M.METAL));
      d.box(-0.36, e.y + 1.7, 0, 0.07, top - e.y - 0.55, 0.07);
      const ring = [];
      for (let k = 0; k <= 16; k++) ring.push([-0.36 + Math.cos((k / 16) * TAU) * 0.36, top + 1.14, Math.sin((k / 16) * TAU) * 0.36]);
      d.tube(ring, 0.035, 6);
      d.box(-0.36, top + 1.11, 0, 0.72, 0.05, 0.05);
      d.box(-0.36, top + 1.11, 0, 0.05, 0.05, 0.72);
    });
    life.person(ctx, 'robe', e.x - e.tz * 3.2 + e.tx * 0.45, top + 0.22, e.z + e.tx * 3.2 + e.tz * 0.45, Math.atan2(e.tz, -e.tx), { act: ACT.work });
  }
  canals.forEach((c, i) => {
    // buffalo wallowing in the canals
    for (let k = 0; k < 3; k++) {
      const p = c.at(Math.min(14 + k * 17 + R.range(-3, 3), c.length - (c.culvert ? 5 : 0)), {});
      if (ctx.world.edgeDistance(p.x, p.z) < 4) continue;
      life.animal(ctx, 'buffalo', p.x, p.y - R.range(0.75, 1.05), p.z, Math.atan2(-p.tz, p.tx) + R.range(-0.8, 0.8), { act: k % 2 ? AACT.idle : AACT.drink });
      if (k === 1) life.person(ctx, 'robe', p.x + 2.5, null, p.z + 2.5, R() * TAU, { act: ACT.idle });
    }
    if (i % 2) return;
    // shaduf: a counterweighted pole lifting water
    const p = c.at(46, {});
    const bx = p.x - p.tz * (p.w / 2 + 1.4), bz = p.z + p.tx * (p.w / 2 + 1.4);
    const y = ctx.h(bx, bz);
    const d = ctx.detail(bx, bz);
    d.style(S(C.wood, M.WOOD));
    for (const s of [-0.35, 0.35]) d.cylinder(bx + s, y - 0.2, bz, 0.11, 0.09, 2.5, 7);
    const arm = ctx.node(bx, y + 2.2, bz, Math.atan2(p.x - bx, p.z - bz));
    const g = new Geo();
    g.style(S(C.wood, M.WOOD));
    g.tube([[0, 0.05, -1.8], [0, 0, 3.4]], [0.08, 0.05], 7);
    g.style(S([0.28, 0.18, 0.09], M.ROCK));
    g.sphere(0, 0, -1.9, 0.38, 0.34, 0.38, 10, 8);
    g.style(S(C.rope, M.ROPE));
    g.cylinder(0, -1.7, 3.35, 0.012, 0.012, 1.7, 4);
    g.style(S([0.2, 0.12, 0.06], M.FABRIC));
    g.lathe(0, -2.05, 3.35, [[0.1, 0], [0.2, 0.18], [0.2, 0.35]], 10);
    ctx.mesh(g, { parent: arm });
    ctx.on((t) => { arm.rotation.x = 0.12 + Math.sin(t * 0.9 + i) * 0.34; arm.updateMatrixWorld(); });
    life.person(ctx, 'robe', bx + 0.9, y, bz + 1.1, R() * TAU, { act: ACT.work });
  });
}

// ---- open desert -------------------------------------------------------------------------
// fallen temples, rock outcrops, resting camels and goat herds, so no dune is blank
function desertSites(ctx, life) {
  const R = rng(8899);
  const sites = [];
  const free = (x, z) => {
    if (ctx.world.edgeDistance(x, z) < 22) return false;
    const f = fieldInfo(x, z);
    if (f && f.out < f.reach + 22) return false;
    if (boxSD(x, z, VILLAGE.x, VILLAGE.z, VILLAGE.hx, VILLAGE.hz, 10) < 30) return false;
    for (const P of [...PYRAMIDS, ...QUEENS]) if (boxSD(x, z, P.x, P.z, P.base / 2, P.base / 2, 4) < 24) return false;
    if (Math.hypot(x - SPHINX.x, z - SPHINX.z) < 90 || Math.hypot(x - 1010, z + 250) < 40) return false;
    const h = ctx.h(x, z);
    return Math.abs(ctx.h(x + 7, z) - h) < 3 && Math.abs(ctx.h(x, z + 7) - h) < 3;
  };
  for (let tries = 0; tries < 5000 && sites.length < 96; tries++) {
    const x = R.range(480, 2100), z = R.range(-780, 780);
    if (!free(x, z) || sites.some((s) => Math.hypot(x - s[0], z - s[1]) < 46)) continue;
    sites.push([x, z]);
    const kind = sites.length % 6;
    const near = () => [x + R.range(-9, 9), z + R.range(-9, 9)];
    if (kind === 4) {
      // mud-brick foundations of a lost town, walls broken to different heights
      for (let gx = -2; gx <= 2; gx++) {
        for (let gz = -2; gz <= 2; gz++) {
          for (const [ax, az] of [[1, 0], [0, 1]]) {
            if (R() < 0.34 || (ax && gx === 2) || (az && gz === 2)) continue;
            const px = x + gx * 4.4 + ax * 2.2, pz = z + gz * 4.4 + az * 2.2, y = ctx.h(px, pz);
            const d = ctx.detail(px, pz);
            d.style(S([0.37 * R.range(0.85, 1.12), 0.235, 0.112], M.MUDBRICK, 0.5));
            d.box(px, y - 0.45, pz, ax ? 4.7 : 0.55, R.range(0.6, 1.7), az ? 4.7 : 0.55, 'y');
          }
        }
      }
      for (let i = 0; i < 16; i++) { const [px, pz] = near(); const d = ctx.detail(px, pz); d.style(S([0.4, 0.14, 0.055], M.PLAIN, 0.8)); d.sphere(px, ctx.h(px, pz) + 0.08, pz, R.range(0.12, 0.34), 0.14, R.range(0.12, 0.3), 7, 5); }
      for (let i = 0; i < 3; i++) { const [px, pz] = near(); life.person(ctx, R.pick(['man', 'woman', 'robe']), px, null, pz, R() * TAU, { act: i ? ACT.photo : ACT.idle }); }
    } else if (kind === 5) {
      // an excavation: pegged trenches, spoil heaps, a shade awning and the diggers
      const y0 = ctx.h(x, z), d = ctx.detail(x, z);
      for (let i = -1; i <= 1; i++) {
        d.style(S([0.2, 0.125, 0.058], M.MUDBRICK, 0.4));
        d.box(x + i * 4, y0 - 0.34, z, 2.6, 0.4, 7.5);
        d.style(S([0.52, 0.37, 0.18], M.SANDSTONE));
        for (const s of [-1, 1]) { d.box(x + i * 4 + s * 1.45, y0 - 0.2, z, 0.3, 0.52, 7.9, 'y'); d.box(x + i * 4, y0 - 0.2, z + s * 3.9, 2.6, 0.52, 0.3, 'y'); }
        d.style(S([0.6, 0.55, 0.42], M.FABRIC));
        d.tube([[x + i * 4 - 1.6, y0 + 0.45, z - 4.1], [x + i * 4 + 1.6, y0 + 0.45, z - 4.1], [x + i * 4 + 1.6, y0 + 0.45, z + 4.1], [x + i * 4 - 1.6, y0 + 0.45, z + 4.1], [x + i * 4 - 1.6, y0 + 0.45, z - 4.1]], 0.015, 4);
        life.person(ctx, i ? 'robe' : 'woman', x + i * 4, y0 + 0.06, z + R.range(-2.6, 2.6), R() * TAU, { act: ACT.work });
      }
      for (let i = 0; i < 3; i++) {
        const px = x - 5 + i * 5, pz = z + 8.5 + R.range(-1, 1), y = ctx.h(px, pz);
        d.style(S([0.46, 0.31, 0.14], M.GRAIN));
        d.lathe(px, y - 0.2, pz, [[2.1, 0], [1.2, 0.7], [0.1, 1.35]], 13);
      }
      const ax = x - 9.5, az = z - 2, ay = ctx.h(ax, az);
      ctx.block(ax, az, 2.1, 1.8, 0, ay + 2.6);
      d.style(S(C.darkWood, M.WOOD));
      for (const sx of [-1.8, 1.8]) for (const sz of [-1.5, 1.5]) d.cylinder(ax + sx, ay - 0.1, az + sz, 0.06, 0.06, 2.4, 6);
      d.style(S([0.55, 0.47, 0.3], M.STRIPES, 0.3));
      d.card([ax - 2, ay + 2.28, az - 1.7], [ax + 2, ay + 2.28, az - 1.7], [ax + 2, ay + 2.42, az + 1.7], [ax - 2, ay + 2.42, az + 1.7]);
      d.style(S([0.28, 0.18, 0.09], M.BOARDS));
      d.box(ax, ay + 0.78, az, 2.4, 0.08, 1.1);
      for (let i = 0; i < 6; i++) { d.style(S([0.42, 0.15, 0.06], M.PLAIN, 0.8)); d.sphere(ax - 0.9 + i * 0.36, ay + 0.99, az, 0.13, 0.15, 0.13, 8, 6); }
      life.person(ctx, 'man', ax, null, az + 1.2, heading(0, -1), { act: ACT.work });
      life.person(ctx, 'woman', ax + 0.7, null, az - 1.2, heading(0, 1), { act: ACT.idle });
      for (let i = 0; i < 5; i++) { const px = x - 5 + i * 2.2, pz = z + 5.6; d.style(S([0.18, 0.12, 0.06], M.FABRIC)); d.lathe(px, ctx.h(px, pz), pz, [[0.2, 0], [0.31, 0.24], [0.33, 0.26]], 10); }
    } else if (kind === 0) {
      // a toppled colonnade half drowned in sand
      for (let i = 0; i < 7; i++) {
        const px = x - 9 + i * 3 + R.range(-0.4, 0.4), pz = z + (i % 2) * 5.5 + R.range(-0.4, 0.4), y = ctx.h(px, pz);
        const d = ctx.detail(px, pz);
        d.style(S([0.52, 0.37, 0.19], M.SANDSTONE));
        const tall = R.range(0.5, 3.8);
        d.cylinder(px, y - 0.4, pz, 0.6, 0.55, tall + 0.4, 12);
        if (tall > 2.8) { d.at(px, y + tall, pz, 0, () => d.box(0, 0, 0, 1.5, 0.35, 1.5)); }
      }
      for (let i = 0; i < 26; i++) {
        const [px, pz] = near(), y = ctx.h(px, pz);
        const d = ctx.detail(px, pz);
        d.style(S([0.5 * R.range(0.8, 1.15), 0.36, 0.185], M.SANDSTONE));
        d.at(px, y - 0.25, pz, R() * TAU, () => d.box(0, 0, 0, R.range(0.6, 2.2), R.range(0.35, 0.9), R.range(0.5, 1.1)));
      }
      for (let i = 0; i < 3; i++) { const [px, pz] = near(); life.person(ctx, i ? 'man' : 'robe', px, null, pz, R() * TAU, { act: i ? ACT.photo : ACT.idle }); }
    } else if (kind === 1) {
      for (let i = 0; i < 22; i++) {
        const [px, pz] = near();
        rock(ctx, px, pz, R.range(0.3, i < 4 ? 2.6 : 1.1), [0.46, 0.32, 0.16], { kind: i % 2 ? 'rock' : 'rock2', sink: 0.45, squash: 0.75 });
      }
      for (let i = 0; i < 9; i++) { const [px, pz] = near(); ctx.add('drybush', px, null, pz, R() * TAU, R.range(0.4, 0.9), [1.1, 1.0, 0.7]); }
    } else if (kind === 2) {
      for (let i = 0, n = R.int(3, 6); i < n; i++) { const [px, pz] = near(); life.animal(ctx, 'camel', px, null, pz, R() * TAU, { act: R() < 0.65 ? AACT.lie : AACT.idle }); }
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * TAU + R.range(-0.3, 0.3);
        life.person(ctx, 'robe', x + Math.cos(a) * 1.5, null, z + Math.sin(a) * 1.5, heading(-Math.cos(a), -Math.sin(a)), { act: ACT.crosslegged });
      }
      for (let i = 0; i < 9; i++) rock(ctx, x + Math.cos(i) * 0.5, z + Math.sin(i) * 0.5, 0.16, [0.1, 0.07, 0.05], { sink: 0.3 });
      for (let i = 0; i < 6; i++) { const [px, pz] = near(); const d = ctx.detail(px, pz); d.style(S(R.pick([[0.3, 0.05, 0.03], [0.35, 0.22, 0.08], [0.08, 0.07, 0.12]]), M.FABRIC)); d.sphere(px, ctx.h(px, pz) + 0.2, pz, 0.5, 0.28, 0.34, 9, 6); }
    } else {
      for (let i = 0, n = R.int(9, 16); i < n; i++) {
        const [px, pz] = near();
        life.animal(ctx, 'sheep', px, null, pz, R() * TAU, { act: R() < 0.7 ? AACT.graze : AACT.idle, scale: R.range(0.6, 0.85), tint: R.pick([[0.18, 0.12, 0.08], [0.55, 0.38, 0.22], [0.09, 0.075, 0.065], [0.8, 0.7, 0.55]]) });
      }
      life.person(ctx, 'robe', x + 11, null, z + 2, R() * TAU, { act: ACT.idle });
      for (let i = 0; i < 14; i++) { const [px, pz] = near(); ctx.add('drybush', px, null, pz, R() * TAU, R.range(0.3, 0.7), [1.1, 1.0, 0.7]); }
    }
  }
}

function desert(ctx, life) {
  const R = rng(88);
  const caravan = new Path(ctx, linePoints(caravanPath, 12), { closed: true });
  camelTrain(ctx, life, caravan, 18, { gap: 5.6, speed: 1.2, start: 40 });
  camelTrain(ctx, life, caravan, 7, { gap: 5.6, speed: 1.2, start: 420 });
  // pebbles, boulders and hardy shrubs so no stretch of sand is bare
  scatter(ctx, { x0: 90, x1: 2190, spacing: 8.5, seed: 31 }, (px, pz) => {
    if (fieldInfo(px, pz)?.out < (fieldInfo(px, pz)?.reach ?? 0) + 4) return;
    if (boxSD(px, pz, VILLAGE.x, VILLAGE.z, VILLAGE.hx, VILLAGE.hz, 10) < 6) return;
    for (const P of [...PYRAMIDS, ...QUEENS]) if (boxSD(px, pz, P.x, P.z, P.base / 2, P.base / 2, 4) < 6) return;
    const lime = ctx.terrain.material(1, px, pz, E.lime);
    const u = R();
    const patch = noise2(px * 0.012, pz * 0.012);
    if (u < 0.17 + lime * 0.35) {
      rock(ctx, px, pz, R.range(0.12, lime > 0.5 ? 0.95 : 0.55) * (R() < 0.045 ? 3.2 : 1), lime > 0.4 ? [0.48, 0.35, 0.18] : [0.4, 0.26, 0.12], { kind: R() < 0.5 ? 'rock' : 'rock2', sink: 0.5, squash: 0.7 });
    } else if (u > 0.93 && patch > 0.05) {
      ctx.add('drybush', px, null, pz, R() * TAU, R.range(0.35, 0.85), [1.1, 1.0, 0.7]);
    }
  });
  // rocky inner crags
  scatter(ctx, { x0: 60, x1: 420, spacing: 14, seed: 32 }, (px, pz) => {
    if (R() < 0.6) rock(ctx, px, pz, R.range(0.8, 4.5), [0.4, 0.27, 0.13], { kind: 'rock2', sink: 0.5 });
  });
  desertSites(ctx, life);
  // a bedouin camp among the dunes
  {
    const cx = 1010, cz = -250;
    for (let i = 0; i < 4; i++) {
      const px = cx + R.range(-18, 18), pz = cz + i * 9 - 14;
      const y = ctx.h(px, pz);
      const d = ctx.detail(px, pz);
      d.at(px, y, pz, R.range(-0.4, 0.4), () => {
        d.style(S(R.pick([[0.07, 0.05, 0.04], [0.14, 0.09, 0.06]]), M.STRIPES, 0.3));
        const pts = [[-3.4, 0.9, -2.2], [3.4, 0.9, -2.2], [3.6, 2.3, 0], [-3.6, 2.3, 0]];
        d.card(pts[0], pts[1], pts[2], pts[3]);
        d.card(pts[3], pts[2], [3.4, 0.9, 2.2], [-3.4, 0.9, 2.2]);
        d.card([-3.4, 0, -2.2], [3.4, 0, -2.2], pts[1], pts[0]);
        d.style(S(C.darkWood, M.WOOD));
        for (const s of [-3.4, 0, 3.4]) d.cylinder(s, 0, 0, 0.07, 0.07, 2.3, 6);
        d.style(S([0.34, 0.04, 0.03], M.CARPET, 0.2));
        d.quad([-2.6, 0.05, 1.6], [2.6, 0.05, 1.6], [2.6, 0.05, -1.4], [-2.6, 0.05, -1.4], [[0, 0], [1, 0], [1, 1], [0, 1]]);
      });
      life.person(ctx, 'robe', px + R.range(-2, 2), null, pz + R.range(0, 1), R() * TAU, { act: ACT.crosslegged });
    }
    ctx.fireSite = [cx + 8, cz + 4];
    life.person(ctx, 'robe', cx + 9.4, null, cz + 4, Math.PI, { act: ACT.crosslegged });
    life.person(ctx, 'robe', cx + 6.6, null, cz + 4.5, 0, { act: ACT.crosslegged });
    for (let i = 0; i < 6; i++) life.animal(ctx, 'camel', cx + 22 + R.range(-6, 6), null, cz + R.range(-16, 18), R() * TAU, { act: i % 2 ? AACT.lie : AACT.graze });
  }
  // kites circling the pyramids
  for (let i = 0; i < 12; i++) {
    const cx = R.range(1250, 1900), cz = R.range(-320, 220), rr = R.range(30, 110), sp = R.range(0.07, 0.14), ph = R() * TAU, h = R.range(70, 190);
    life.custom(ctx, 'b', 'raven', (t, o) => {
      const a = ph + t * sp;
      o.x = cx + Math.cos(a) * rr;
      o.z = cz + Math.sin(a) * rr;
      o.y = h + Math.sin(a * 2 + ph) * 6;
      o.yaw = Math.atan2(-Math.cos(a), -Math.sin(a));
    }, { act: BACT.soar, scale: 1.5 });
  }
}

// ---- the painted tomb in the cut face -------------------------------------------------------
function tomb(ctx, atlas, fx, life) {
  const f = cavityFrame(1);
  const g = ctx.geo(f.px, f.pz);
  const R = rng(17);
  const gold = S([1.0, 0.68, 0.22], M.GOLD, 0.28, 0.55);
  const blue = S([0.015, 0.05, 0.22], M.PAINT, 0.35);
  f.run(g, () => {
    roomShell(g, f, {
      floor: S([0.5, 0.36, 0.19], M.ASHLAR),
      ceil: S([0.012, 0.02, 0.085], M.PLAIN, 0.8),
      wall: S([0.55, 0.4, 0.2], M.PLASTER),
    }, { margin: 0.6 });
    // painted walls
    const W = f.hw + 0.5, H = f.hh - 0.15, D = f.depth - 0.05;
    for (let k = 0; k < 2; k++) {
      const x0 = -W + k * W, x1 = x0 + W;
      picture(g, atlas[k ? 'tomb2' : 'tomb'], [x0, -H, -D], [x1, -H, -D], [x1, H, -D], [x0, H, -D]);
    }
    picture(g, atlas.tomb2, [-W + 0.05, -H, -0.4], [-W + 0.05, -H, -D], [-W + 0.05, H, -D], [-W + 0.05, H, -0.4]);
    picture(g, atlas.tomb, [W - 0.05, -H, -D], [W - 0.05, -H, -0.4], [W - 0.05, H, -0.4], [W - 0.05, H, -D]);
    // golden stars on the ceiling
    g.style(gold);
    for (let i = 0; i < 130; i++) {
      const u = R.range(-W + 0.4, W - 0.4), d = R.range(0.4, D - 0.3);
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * TAU, b = a + TAU / 10;
        g.triangle([u + Math.cos(a) * 0.14, f.hh - 0.02, -d + Math.sin(a) * 0.14], [u + Math.cos(b) * 0.05, f.hh - 0.02, -d + Math.sin(b) * 0.05], [u + Math.cos(a - TAU / 10) * 0.05, f.hh - 0.02, -d + Math.sin(a - TAU / 10) * 0.05]);
      }
    }
    // square pillars painted to the capital
    for (const u of [-6.4, 6.4]) {
      g.style(S([0.6, 0.45, 0.22], M.PLASTER));
      g.box(u, -f.hh, -6.2, 1.1, f.hh * 2, 1.1);
      for (let k = 0; k < 5; k++) {
        g.style(S(k % 2 ? [0.45, 0.06, 0.03] : [0.03, 0.16, 0.3], M.PAINT, 0.5));
        g.box(u, f.hh - 0.35 - k * 0.24, -6.2, 1.16, 0.17, 1.16);
      }
      picture(g, atlas.tomb, [u - 0.5, -f.hh + 1.2, -5.62], [u + 0.5, -f.hh + 1.2, -5.62], [u + 0.5, f.hh - 1.8, -5.62], [u - 0.5, f.hh - 1.8, -5.62]);
    }
    // plinth and gilded coffin
    const fy = -f.hh;
    g.style(S([0.28, 0.1, 0.07], M.SANDSTONE));
    g.rbox(0, fy, -5.6, 6.6, 0.5, 3.0, 0.06);
    g.rbox(0, fy + 0.5, -5.6, 5.9, 0.9, 2.3, 0.1);
    g.style(gold);
    g.rbox(0, fy + 1.4, -5.6, 6.1, 0.12, 2.5, 0.04);
    const prof = [[-2.6, 0.18, 0.25], [-2.3, 0.45, 0.42], [-1.2, 0.5, 0.42], [-0.2, 0.62, 0.5], [0.7, 0.78, 0.55], [1.35, 0.62, 0.5], [1.7, 0.36, 0.38], [2.15, 0.46, 0.52], [2.6, 0.3, 0.3]];
    g.loft(prof.map(([x, rz, ry]) => {
      const ring = [];
      for (let k = 0; k <= 10; k++) { const a = (k / 10) * Math.PI; ring.push([x, fy + 1.52 + Math.sin(a) * ry, -5.6 + Math.cos(a) * rz]); }
      return ring;
    }), { closed: false, caps: false });
    g.style(blue);
    for (let k = 0; k < 9; k++) {
      const x = -2.0 + k * 0.42;
      const rz = x < -1.2 ? 0.47 : x < 0.7 ? 0.5 + Math.max(0, x + 0.2) * 0.3 : 0.7;
      for (let q = 0; q < 8; q++) {
        const a = (q / 8) * Math.PI, b = ((q + 1) / 8) * Math.PI;
        g.tube([[x, fy + 1.53 + Math.sin(a) * rz * 0.94, -5.6 + Math.cos(a) * (rz + 0.012)], [x, fy + 1.53 + Math.sin(b) * rz * 0.94, -5.6 + Math.cos(b) * (rz + 0.012)]], 0.028, 4, { caps: false });
      }
    }
    // face, striped headdress, crook and flail
    g.style(gold);
    g.sphere(2.12, fy + 2.0, -5.6, 0.34, 0.26, 0.3, 14, 10);
    g.style(blue);
    for (let k = 0; k < 5; k++) g.box(1.75 + k * 0.17, fy + 1.6, -5.6, 0.07, 0.42, 1.0);
    g.style(gold);
    g.tube([[0.3, fy + 2.1, -5.95], [1.35, fy + 2.14, -5.3]], 0.04, 6);
    g.tube([[0.3, fy + 2.1, -5.25], [1.35, fy + 2.14, -5.9]], 0.04, 6);
    // canopic jars
    for (let k = 0; k < 4; k++) {
      const u = -9.6 + k * 0.9;
      g.style(S([0.8, 0.72, 0.55], M.MARBLE));
      g.lathe(u, fy, -3.2, [[0.18, 0], [0.34, 0.25], [0.32, 0.65], [0.2, 0.82], [0.24, 0.9]], 14);
      g.style(k % 2 ? blue : gold);
      g.sphere(u, fy + 1.08, -3.2, 0.2, 0.2, 0.2, 10, 8);
      g.tube([[u, fy + 1.05, -3.1], [u, fy + 1.0, -2.92]], [0.09, 0.05], 6);
    }
    // heaps of gold, chests, vessels, a chariot wheel and two guardian jackals
    for (let i = 0; i < 900; i++) {
      const heap = R.int(0, 2);
      const cx = [7.9, -4.6, 5.0][heap], cd = [3.4, 2.4, 8.6][heap];
      const r = Math.sqrt(R()) * 1.5, a = R() * TAU;
      g.style(gold);
      g.at(cx + Math.cos(a) * r, fy + 0.05 + Math.max(0, 0.75 - r * 0.5) * R(), -cd + Math.sin(a) * r * 0.7, a, () => g.cylinder(0, 0, 0, 0.085, 0.085, 0.022, 7), 1, R.range(-0.6, 0.6), R.range(-0.6, 0.6));
    }
    for (const [u, d] of [[9.4, 6.4], [-8.6, 7.4], [7.2, 8.8]]) {
      g.style(S([0.18, 0.08, 0.03], M.BOARDS));
      g.rbox(u, fy, -d, 1.7, 0.9, 1.0, 0.08);
      g.style(gold);
      g.rbox(u, fy + 0.9, -d, 1.8, 0.22, 1.08, 0.1);
      for (const s of [-0.6, 0.6]) g.box(u + s, fy, -d + 0.52, 0.12, 0.9, 0.03);
    }
    for (let i = 0; i < 14; i++) {
      g.style(i % 3 ? S(C.terracotta, M.PLAIN, 0.7) : gold);
      g.lathe(R.range(-10.5, -6), fy, -R.range(5, 9.5), [[0.1, 0], [0.3, 0.3], [0.22, 0.75], [0.09, 0.95], [0.16, 1.05]], 12);
    }
    g.style(gold);
    const wheel = [];
    for (let k = 0; k <= 20; k++) { const a = (k / 20) * TAU; wheel.push([-W + 0.55, fy + 1.3 + Math.sin(a) * 1.2, -6 + Math.cos(a) * 1.2]); }
    g.tube(wheel, 0.07, 6, { caps: false, up: [1, 0, 0] });
    for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU; g.tube([[-W + 0.55, fy + 1.3, -6], [-W + 0.55, fy + 1.3 + Math.sin(a) * 1.2, -6 + Math.cos(a) * 1.2]], 0.035, 5, { up: [1, 0, 0] }); }
    const jackal = (u, d, dir) => {
      g.style(S([0.012, 0.01, 0.012], M.PAINT, 0.3));
      g.rbox(u, fy + 0.55, -d, 1.9, 0.5, 0.65, 0.2);
      g.tube([[u + dir * 0.7, fy + 0.9, -d], [u + dir * 0.9, fy + 1.55, -d], [u + dir * 1.35, fy + 1.55, -d]], [0.2, 0.17, 0.07], 8);
      for (const s of [-0.12, 0.12]) g.tube([[u + dir * 0.88, fy + 1.68, -d + s], [u + dir * 0.82, fy + 2.12, -d + s * 1.3]], [0.07, 0.012], 5);
      g.tube([[u + dir * 0.7, fy + 0.62, -d - 0.2], [u + dir * 1.45, fy + 0.62, -d - 0.2]], 0.09, 6);
      g.tube([[u + dir * 0.7, fy + 0.62, -d + 0.2], [u + dir * 1.45, fy + 0.62, -d + 0.2]], 0.09, 6);
      g.style(gold);
      g.rbox(u, fy, -d, 2.3, 0.55, 1.0, 0.05);
      g.box(u + dir * 0.86, fy + 1.3, -d, 0.12, 0.1, 0.4);
    };
    jackal(-3.9, 8.6, 1);
    jackal(3.4, 8.6, -1);
    // braziers
    for (const u of [-4.3, 4.3]) {
      g.style(S([0.4, 0.28, 0.1], M.METAL));
      g.cylinder(u, fy, -3.0, 0.07, 0.05, 1.35, 7);
      g.lathe(u, fy + 1.35, -3.0, [[0.1, 0], [0.3, 0.16], [0.33, 0.24]], 12);
    }
    // robbed-out entrance shaft
    g.style(S([0.02, 0.013, 0.008], M.PLAIN, 1));
    g.box(-W + 0.06, fy, -2.0, 0.04, 2.4, 1.4);
  });
  for (const u of [-4.3, 4.3]) {
    const p = f.pt(u, -f.hh + 1.62, 3.0);
    fx.add(1, 'flame', p[0], p[1], p[2], { radius: 0.16, scale: 0.75 });
    fx.add(1, 'sparks', p[0], p[1] + 0.2, p[2], { radius: 0.12, count: 8 });
    chamberLamp(ctx, f, u, -3.4, 3.2, [1.0, 0.5, 0.13], 8.5, 1.0);
  }
  chamberLamp(ctx, f, 0, -2.6, 6.5, [1.0, 0.62, 0.22], 10, 0.75);
  const m = f.pt(0, -f.hh + 2.4, 5.6);
  fx.add(1, 'motes', m[0], m[1], m[2], { radius: 5, scale: 1 });
  // an archaeologist and a lamp at the shaft mouth
  const a = f.pt(-9.2, -f.hh, 2.0);
  life.person(ctx, 'hiker', a[0], a[1], a[2], Math.atan2(-f.nz, f.nx) + Math.PI * 0.7, { act: ACT.work });
}

export function egypt(ctx, world) {
  const { water, fx, life, atlas } = world;
  pyramid(ctx, PYRAMIDS[0], { seed: 4 });
  pyramid(ctx, PYRAMIDS[1], { seed: 9, casing: true, color: [0.54, 0.4, 0.215] });
  pyramid(ctx, PYRAMIDS[2], { seed: 13, color: [0.5, 0.35, 0.19] });
  QUEENS.forEach((q, i) => pyramid(ctx, q, { seed: 40 + i, color: [0.52, 0.38, 0.2] }));
  sphinx(ctx, life);
  ruins(ctx, life);
  tourists(ctx, life);
  village(ctx, life, atlas);
  riverLife(ctx, water, life);
  fields(ctx, life);
  desert(ctx, life);
  if (ctx.fireSite) {
    const [fxp, fzp] = ctx.fireSite;
    const y = ctx.h(fxp, fzp);
    fx.add(1, 'flame', fxp, y + 0.2, fzp, { radius: 0.35 });
    fx.add(1, 'smoke', fxp, y + 1.0, fzp, { radius: 0.2, scale: 0.6, count: 20 });
    ctx.lamp(fxp, y + 0.8, fzp, [1.0, 0.45, 0.1], 7, 1.0);
    const d = ctx.detail(fxp, fzp);
    for (let i = 0; i < 9; i++) rock(ctx, fxp + Math.cos((i / 9) * TAU) * 0.75, fzp + Math.sin((i / 9) * TAU) * 0.75, 0.16, [0.2, 0.15, 0.1], { y: y + 0.05 });
    d.style(S(C.darkWood, M.BARK));
    for (let i = 0; i < 4; i++) d.tube([[fxp + Math.cos(i * 1.6) * 0.6, y + 0.05, fzp + Math.sin(i * 1.6) * 0.6], [fxp, y + 0.35, fzp]], 0.07, 6);
  }
  tomb(ctx, atlas, fx, life);
}
