// ───────────────────────────────────────────────────────────────────────────
// The year monuments: building-sized, standing on the front of each rim and
// made the way their own age would make them. Letter plane coordinates are
// (u along the rim, v up, w outward); the whole slab follows the rim's curve.
// ───────────────────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { M, MB } from './mesh.js';
import { YEARS, R_SLICE } from './config.js';
import { textStrokes } from './font.js';
import { OCC } from './ground.js';
import { rng, clamp, lerp, smoothstep, noise2, fbm2, distSeg, DEG } from './util.js';
import { P as PT } from './particles.js';

export const MARKER_ANGLE = 75 * DEG;
const R0 = 972;
export const LETTER_H = [70, 90, 100, 104, 116, 116, 116, 116, 108, 110];

export function markerInfo(i) {
  const H = LETTER_H[i];
  const t = textStrokes(YEARS[i], 0.27);
  const W = t.width * H;
  const centre = new THREE.Vector3(Math.cos(MARKER_ANGLE) * R0, 0, Math.sin(MARKER_ANGLE) * R0);
  return { H, W, strokes: t.strokes, centre, angle: MARKER_ANGLE, radius: R0, top: H * 1.42 };
}

// map marker coordinates to slice-local; side -1 is the inward (back) face, mirrored
function mapper(side = 1) {
  return (u, v, w) => {
    const uu = u * side;
    const phi = MARKER_ANGLE - uu / R0;
    const r = R0 + w * side;
    return [Math.cos(phi) * r, v, Math.sin(phi) * r];
  };
}

// strokes in metres, centred on u = 0, sitting on v = base
function layout(info, base) {
  const { H, W, strokes } = info;
  return strokes.map((s) => s.map(([x, y]) => [x * H - W / 2, y * H + base]));
}

function segments(lines) {
  const out = [];
  for (const l of lines) for (let i = 0; i < l.length - 1; i++) out.push([l[i][0], l[i][1], l[i + 1][0], l[i + 1][1]]);
  return out;
}

// signed distance to the lettering (negative inside the stroke)
function makeSDF(lines, halfW) {
  const segs = segments(lines);
  const cell = 24;
  const grid = new Map();
  const reach = halfW * 3 + 8;
  for (const s of segs) {
    for (let i = Math.floor((Math.min(s[0], s[2]) - reach) / cell); i <= Math.floor((Math.max(s[0], s[2]) + reach) / cell); i++)
      for (let j = Math.floor((Math.min(s[1], s[3]) - reach) / cell); j <= Math.floor((Math.max(s[1], s[3]) + reach) / cell); j++) {
        const k = i * 4096 + j;
        if (!grid.has(k)) grid.set(k, []);
        grid.get(k).push(s);
      }
  }
  return (u, v) => {
    const list = grid.get(Math.floor(u / cell) * 4096 + Math.floor(v / cell));
    let d = reach;
    if (list) for (const s of list) d = Math.min(d, distSeg(u, v, s[0], s[1], s[2], s[3]));
    return d - halfW;
  };
}

// extruded strokes standing from w0 to w1
function strokeSolid(mb, map, lines, width, w0, w1, step = 7) {
  const hw = width / 2;
  const quad = (a, b, c, d) => {
    const p = [a, b, c, d].map(([u, v, w]) => map(u, v, w));
    mb.quad(p[0], p[1], p[2], p[3], [[a[0], a[1]], [b[0], b[1]], [c[0] + c[2] * 0.7, c[1] + c[2] * 0.7], [d[0] + d[2] * 0.7, d[1] + d[2] * 0.7]]);
  };
  for (const line of lines) {
    for (let i = 0; i < line.length - 1; i++) {
      const [ax, ay] = line[i];
      const [bx, by] = line[i + 1];
      const len = Math.hypot(bx - ax, by - ay);
      if (len < 0.01) continue;
      const dx = (bx - ax) / len, dy = (by - ay) / len;
      const nx = -dy * hw, ny = dx * hw;
      const n = Math.max(1, Math.ceil(len / step));
      for (let k = 0; k < n; k++) {
        const x0 = lerp(ax, bx, k / n), y0 = lerp(ay, by, k / n);
        const x1 = lerp(ax, bx, (k + 1) / n), y1 = lerp(ay, by, (k + 1) / n);
        quad([x0 - nx, y0 - ny, w1], [x1 - nx, y1 - ny, w1], [x1 + nx, y1 + ny, w1], [x0 + nx, y0 + ny, w1]);
        quad([x0 + nx, y0 + ny, w1], [x1 + nx, y1 + ny, w1], [x1 + nx, y1 + ny, w0], [x0 + nx, y0 + ny, w0]);
        quad([x0 - nx, y0 - ny, w0], [x1 - nx, y1 - ny, w0], [x1 - nx, y1 - ny, w1], [x0 - nx, y0 - ny, w1]);
      }
    }
    // rounded joints and ends
    for (let i = 0; i < line.length; i++) {
      const [cx, cy] = line[i];
      const end = i === 0 || i === line.length - 1;
      if (!end) {
        const [px, py] = line[i - 1];
        const [qx, qy] = line[i + 1];
        const a1 = Math.atan2(cy - py, cx - px), a2 = Math.atan2(qy - cy, qx - cx);
        if (Math.abs(Math.atan2(Math.sin(a2 - a1), Math.cos(a2 - a1))) < 0.12) continue;
      }
      const S = 14;
      for (let k = 0; k < S; k++) {
        const a0 = (k / S) * Math.PI * 2, a1 = ((k + 1) / S) * Math.PI * 2;
        const p0 = [cx + Math.cos(a0) * hw, cy + Math.sin(a0) * hw];
        const p1 = [cx + Math.cos(a1) * hw, cy + Math.sin(a1) * hw];
        const c = map(cx, cy, w1 + 0.02), q0 = map(p0[0], p0[1], w1 + 0.02), q1 = map(p1[0], p1[1], w1 + 0.02);
        mb.tri(c, q0, q1, [cx, cy], [p0[0], p0[1]], [p1[0], p1[1]]);
        quad([p0[0], p0[1], w1], [p0[0], p0[1], w0], [p1[0], p1[1], w0], [p1[0], p1[1], w1]);
      }
    }
  }
}

// a finely gridded face whose depth and colour are functions of (u, v)
function carvedFace(mb, map, u0, u1, v0, topFn, du, depth, color, mat, p1 = 0, p2 = 0) {
  const nu = Math.ceil((u1 - u0) / du);
  const vmax = Math.max(...Array.from({ length: 64 }, (_, k) => topFn(lerp(u0, u1, k / 63))));
  const nv = Math.ceil((vmax - v0) / du);
  const W = new Float32Array((nu + 1) * (nv + 1));
  const U = new Float32Array(nu + 1);
  for (let i = 0; i <= nu; i++) U[i] = lerp(u0, u1, i / nu);
  for (let j = 0; j <= nv; j++)
    for (let i = 0; i <= nu; i++) {
      const v = v0 + (j / nv) * (topFn(U[i]) - v0);
      W[j * (nu + 1) + i] = depth(U[i], v);
    }
  const ids = new Int32Array((nu + 1) * (nv + 1));
  for (let j = 0; j <= nv; j++)
    for (let i = 0; i <= nu; i++) {
      const k = j * (nu + 1) + i;
      const u = U[i];
      const v = v0 + (j / nv) * (topFn(u) - v0);
      const p = map(u, v, W[k]);
      // normal from neighbouring samples
      const il = Math.max(0, i - 1), ir = Math.min(nu, i + 1), jd = Math.max(0, j - 1), ju = Math.min(nv, j + 1);
      const vv = (jj, ii) => v0 + (jj / nv) * (topFn(U[ii]) - v0);
      const a = map(U[il], vv(j, il), W[j * (nu + 1) + il]);
      const b = map(U[ir], vv(j, ir), W[j * (nu + 1) + ir]);
      const c = map(U[i], vv(jd, i), W[jd * (nu + 1) + i]);
      const d = map(U[i], vv(ju, i), W[ju * (nu + 1) + i]);
      const ex = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
      const ey = [d[0] - c[0], d[1] - c[1], d[2] - c[2]];
      const nx = ex[1] * ey[2] - ex[2] * ey[1], ny = ex[2] * ey[0] - ex[0] * ey[2], nz = ex[0] * ey[1] - ex[1] * ey[0];
      const l = Math.hypot(nx, ny, nz) || 1;
      mb.set(mat, color(u, v, W[k]), p1, p2);
      ids[k] = mb.vert(p[0], p[1], p[2], nx / l, ny / l, nz / l, u, v);
    }
  for (let j = 0; j < nv; j++)
    for (let i = 0; i < nu; i++) {
      const a = ids[j * (nu + 1) + i], b = ids[j * (nu + 1) + i + 1], c = ids[(j + 1) * (nu + 1) + i + 1], d = ids[(j + 1) * (nu + 1) + i];
      mb.face(a, b, c);
      mb.face(a, c, d);
    }
}

// top, ends and back closure of a slab between w = -t and +t
function slabEdges(mb, u0, u1, v0, topFn, tF, tB, step = 8) {
  const f = mapper(1);
  const n = Math.ceil((u1 - u0) / step);
  for (let i = 0; i < n; i++) {
    const a = lerp(u0, u1, i / n), b = lerp(u0, u1, (i + 1) / n);
    const ya = topFn(a), yb = topFn(b);
    mb.quad(f(a, ya, tF), f(b, yb, tF), f(b, yb, -tB), f(a, ya, -tB));
  }
  for (const [u, s] of [[u0, -1], [u1, 1]]) {
    const y = topFn(u);
    const p = [f(u, v0, tF), f(u, v0, -tB), f(u, y, -tB), f(u, y, tF)];
    if (s < 0) mb.quad(p[1], p[0], p[3], p[2]);
    else mb.quad(p[0], p[1], p[2], p[3]);
  }
}

// flat curved panel at constant w, facing +w (side 1) or -w (side -1)
function panel(mb, side, u0, u1, v0, v1, w, step = 8) {
  const f = mapper(side);
  const n = Math.max(1, Math.ceil((u1 - u0) / step));
  for (let i = 0; i < n; i++) {
    const a = lerp(u0, u1, i / n), b = lerp(u0, u1, (i + 1) / n);
    mb.quad(f(a, v0, w), f(b, v0, w), f(b, v1, w), f(a, v1, w), [[a, v0], [b, v0], [b, v1], [a, v1]]);
  }
}
// curved box course
function course(mb, u0, u1, v0, v1, w0, w1, step = 8) {
  const f = mapper(1);
  panel(mb, 1, u0, u1, v0, v1, w1, step);
  panel(mb, -1, -u1, -u0, v0, v1, -w0, step);
  const n = Math.max(1, Math.ceil((u1 - u0) / step));
  for (let i = 0; i < n; i++) {
    const a = lerp(u0, u1, i / n), b = lerp(u0, u1, (i + 1) / n);
    mb.quad(f(a, v1, w1), f(b, v1, w1), f(b, v1, w0), f(a, v1, w0));
    mb.quad(f(a, v0, w0), f(b, v0, w0), f(b, v0, w1), f(a, v0, w1));
  }
  mb.quad(f(u0, v0, w0), f(u0, v0, w1), f(u0, v1, w1), f(u0, v1, w0));
  mb.quad(f(u1, v0, w1), f(u1, v0, w0), f(u1, v1, w0), f(u1, v1, w1));
}

// ──────────────────────────────────────────────────────────────────────────
export function buildMarker(S, i) {
  const info = markerInfo(i);
  const { H, W } = info;
  const mb = S.mb;
  const r = rng(88000 + i);
  const front = mapper(1);
  const back = mapper(-1);
  const hf = W / 2 + H * 0.34;
  let ground = 1e9;
  for (let k = -10; k <= 10; k++) {
    const p = front((k / 10) * hf, 0, 0);
    ground = Math.min(ground, S.ground.height(p[0], p[2]));
  }
  const base = Math.max(ground, 1) - 4;
  // keep eras from building through the monument
  for (let u = -hf - 20; u <= hf + 20; u += 12) {
    const p = front(u, 0, 0);
    S.ground.markCircle(p[0], p[2], 34, OCC.KEEP);
  }
  S.markerFootprint = { u0: -hf, u1: hf, base };
  mb.detail(0);
  const vText = base + 4 + H * 0.2;
  const lines = layout(info, vText);

  if (i === 0 || i === 1) {
    // living rock: an outcrop with a roughly dressed face
    const rock = i === 0 ? [0.20, 0.145, 0.095] : [0.24, 0.225, 0.215];
    const topFn = (u) => vText + H * 1.24 + fbm2(u / 70 + i * 9, 3.3, 4) * H * 0.34 + noise2(u / 13, i) * 4 - smoothstep(hf - 70, hf, Math.abs(u)) * H * 0.62;
    const sdf = makeSDF(lines, i === 0 ? H * 0.092 : H * 0.082);
    for (const side of [1, -1]) {
      const map = mapper(side);
      const rough = (u, v) => 11 + fbm2(u / 55 + side * 31, v / 46, 4) * 5.5 + fbm2(u / 11, v / 9, 3) * 1.4 - smoothstep(0, 1, (v - topFn(u * side) + 16) / 16) * 7;
      const pecks = (u, v) => {
        // dense pecked pits
        const cx = Math.floor(u / 2.4), cy = Math.floor(v / 2.4);
        let m = 9;
        for (let a = -1; a <= 1; a++)
          for (let b = -1; b <= 1; b++) {
            const h1 = noise2((cx + a) * 7.31, (cy + b) * 3.17), h2 = noise2((cx + a) * 2.77 + 5, (cy + b) * 8.9 + 1);
            m = Math.min(m, Math.hypot(u - (cx + a + 0.5 + h1) * 2.4, v - (cy + b + 0.5 + h2) * 2.4));
          }
        return m;
      };
      let depth, color;
      if (i === 0) {
        // clawed grooves: three parallel scratches inside each stroke
        const scratch = (u, v) => {
          const jag = fbm2(u / 9, v / 9, 3) * 3.2 + noise2(u / 2.3, v / 2.3) * 0.7;
          const d = sdf(u, v) + jag;
          const groove = d < 0 ? 1 - Math.pow(Math.abs(Math.sin(sdf(u, v) * (Math.PI / (H * 0.062)))), 6) * 0.55 : 0;
          return { d, groove };
        };
        depth = (u, v) => {
          const s = scratch(u, v);
          return rough(u, v) - 7.0 * smoothstep(1.2, -2.2, s.d) * s.groove;
        };
        color = (u, v) => {
          const s = scratch(u, v);
          const k = smoothstep(0.9, -1.2, s.d) * (0.35 + 0.65 * s.groove);
          const n = 0.85 + noise2(u / 21, v / 6) * 0.25;
          return [lerp(rock[0] * n, 0.86, k), lerp(rock[1] * n, 0.68, k), lerp(rock[2] * n, 0.43, k)];
        };
      } else {
        depth = (u, v) => {
          const d = sdf(u, v);
          const inK = smoothstep(1.4, -1.0, d);
          return rough(u, v) - inK * (2.4 + 1.5 * smoothstep(1.5, 0.2, pecks(u, v)));
        };
        color = (u, v) => {
          const d = sdf(u, v) + (pecks(u, v) - 0.8) * 1.5;
          const k = smoothstep(0.8, -0.8, d);
          const n = 0.84 + noise2(u / 27, v / 8) * 0.28;
          // red ochre rubbed into the pecked marks, rimmed with pale fresh stone
          const rim = smoothstep(3.6, 0.8, Math.abs(d - 2.0)) * 0.55;
          return [lerp(lerp(rock[0] * n, 0.55, rim), 0.52, k), lerp(lerp(rock[1] * n, 0.52, rim), 0.075, k), lerp(lerp(rock[2] * n, 0.48, rim), 0.025, k)];
        };
      }
      const flipTop = (u) => topFn(u * side);
      carvedFace(mb, map, -hf, hf, base, flipTop, 1.35, depth, color, M.ROCK);
    }
    mb.set(M.ROCK, rock);
    slabEdges(mb, -hf, hf, base, (u) => topFn(u), 9.5, 9.5, 5);
    // fallen boulders and scree along the foot
    for (let k = 0; k < 220; k++) {
      const u = r.range(-hf - 18, hf + 18);
      const side = r() < 0.7 ? 1 : -1;
      const w = side * r.range(11, 24);
      const s = r.range(1.2, 4.5) * (k % 23 === 0 ? 2.4 : 1);
      const p = front(u, 0, w);
      mb.set(M.ROCK, [rock[0] * r.range(0.8, 1.2), rock[1] * r.range(0.8, 1.2), rock[2] * r.range(0.8, 1.2)]);
      mb.push(p[0], S.ground.height(p[0], p[2]) - s * 0.25, p[2], r.range(0, 6), r.range(-0.5, 0.5), r.range(-0.5, 0.5), s);
      mb.ellipsoid(0, 0.35, 0, 1, 0.7, 0.85, 7, 5);
      mb.pop();
    }
  } else if (i === 2) {
    // a mud-brick wall, the numerals pressed in with wedge ends and glazed blue
    const top = vText + H * 1.18;
    const topFn = () => top;
    const sdf = makeSDF(lines, H * 0.085);
    const ends = [];
    for (const l of lines) {
      const a = l[0], b = l[l.length - 1];
      if (Math.hypot(a[0] - b[0], a[1] - b[1]) > 3) ends.push([a, l[1]], [b, l[l.length - 2]]);
    }
    const wedge = (u, v) => {
      let d = 1e9;
      for (const [p, q] of ends) {
        const dx = q[0] - p[0], dy = q[1] - p[1];
        const L = Math.hypot(dx, dy) || 1;
        const t = ((u - p[0]) * dx + (v - p[1]) * dy) / L;
        const n = Math.abs((u - p[0]) * -dy + (v - p[1]) * dx) / L;
        if (t > -H * 0.08 && t < H * 0.2) d = Math.min(d, n - H * 0.15 * (1 - (t + H * 0.08) / (H * 0.28)));
      }
      return d;
    };
    const full = (u, v) => Math.min(sdf(u, v), wedge(u, v));
    for (const side of [1, -1]) {
      carvedFace(
        mb, mapper(side), -hf, hf, base, topFn, 1.25,
        (u, v) => 9 - 3.6 * smoothstep(0.7, -0.7, full(u, v)),
        (u, v) => {
          const d = full(u, v);
          if (d < -1.6) return [0.012, 0.075, 0.30];
          if (d < 0.4) return [0.66, 0.40, 0.045];
          return [0.50, 0.29, 0.13];
        },
        M.MUDBRICK,
      );
    }
    mb.set(M.MUDBRICK, [0.46, 0.27, 0.12]);
    slabEdges(mb, -hf, hf, base, topFn, 9, 9);
    // buttresses and stepped crenels like a temple precinct
    for (let u = -hf; u <= hf + 0.1; u += (hf * 2) / 12) {
      mb.set(M.MUDBRICK, [0.52, 0.31, 0.14]);
      if (Math.abs(u) > hf - 2) course(mb, u - 9, u + 9, base, top + 14, -13, 13);
    }
    for (let u = -hf + 12; u < hf - 8; u += 26) {
      course(mb, u, u + 15, top, top + 7, -9, 9);
      course(mb, u + 3.5, u + 11.5, top + 7, top + 13, -9, 9);
    }
    mb.set(M.BRICK, [0.02, 0.10, 0.34]);
    course(mb, -hf, hf, top - 7, top - 3.5, -9.6, 9.6);
    course(mb, -hf, hf, base + 5, base + 9, -9.6, 9.6);
    mb.set(M.PLAIN, [0.72, 0.45, 0.05]);
    for (let u = -hf + 8; u < hf; u += 14) {
      panel(mb, 1, u, u + 5, top - 6.7, top - 3.8, 9.7);
      panel(mb, -1, u, u + 5, top - 6.7, top - 3.8, 9.7);
    }
  } else if (i === 3) {
    // white marble with bronze letters, between engaged columns under a pediment
    const top = vText + H * 1.18;
    mb.set(M.MARBLE, [0.74, 0.69, 0.60], 1);
    course(mb, -hf, hf, base + 8, top, -7, 7);
    mb.set(M.MARBLE, [0.62, 0.57, 0.50]);
    for (const [a, b, out] of [[base, base + 4, 16], [base + 4, base + 8, 12], [top, top + 5, 10], [top + 5, top + 11, 13], [top + 11, top + 14, 16]]) course(mb, -hf - out + 7, hf + out - 7, a, b, -out, out);
    mb.set(M.MARBLE, [0.30, 0.055, 0.045]);
    course(mb, -hf + 8, hf - 8, vText - H * 0.16, vText - H * 0.13, 7, 7.6);
    course(mb, -hf + 8, hf - 8, vText + H * 1.07, vText + H * 1.1, 7, 7.6);
    for (const side of [1, -1]) {
      mb.set(M.BRONZE, side > 0 ? [0.30, 0.17, 0.045] : [0.28, 0.16, 0.045], 0);
      strokeSolid(mb, mapper(side), lines, H * 0.135, 7, 10);
      mb.set(M.GOLD, [0.95, 0.62, 0.22]);
      strokeSolid(mb, mapper(side), lines, H * 0.055, 10, 10.7);
      // serifs
      mb.set(M.BRONZE, [0.32, 0.18, 0.05]);
      for (const l of lines) {
        if (Math.hypot(l[0][0] - l[l.length - 1][0], l[0][1] - l[l.length - 1][1]) < 3) continue;
        for (const p of [l[0], l[l.length - 1]]) strokeSolid(mb, mapper(side), [[[p[0] - H * 0.1, p[1]], [p[0] + H * 0.1, p[1]]]], H * 0.045, 7, 9.6);
      }
    }
    for (const u of [-hf - 4, hf + 4]) {
      for (const side of [8, -8]) {
        const p = front(u, 0, side);
        mb.set(M.MARBLE, [0.78, 0.74, 0.66]);
        mb.cyl(p[0], base + 8, p[2], 6.4, 5.4, top - base - 8, 20, 0);
        mb.cyl(p[0], top - 7, p[2], 5.4, 8.2, 7, 12, 3);
        mb.cyl(p[0], base + 4, p[2], 8.4, 7, 5, 16, 3);
      }
    }
    // pediment
    mb.set(M.MARBLE, [0.72, 0.67, 0.58]);
    const ph = H * 0.34;
    const f = front;
    const n = 24;
    for (let k = 0; k < n; k++) {
      const a = lerp(-hf - 9, hf + 9, k / n), b = lerp(-hf - 9, hf + 9, (k + 1) / n);
      const ya = top + 14 + ph * (1 - Math.abs(a) / (hf + 9)), yb = top + 14 + ph * (1 - Math.abs(b) / (hf + 9));
      mb.quad(f(a, top + 14, 9), f(b, top + 14, 9), f(b, yb, 9), f(a, ya, 9));
      mb.quad(f(b, top + 14, -9), f(a, top + 14, -9), f(a, ya, -9), f(b, yb, -9));
      mb.set(M.TILE, [0.36, 0.09, 0.035]);
      mb.quad(f(a, ya + 2, 13), f(b, yb + 2, 13), f(b, yb + 2, -13), f(a, ya + 2, -13));
      mb.set(M.MARBLE, [0.74, 0.69, 0.60]);
      mb.quad(f(a, ya, 13), f(b, yb, 13), f(b, yb + 2, 13), f(a, ya + 2, 13));
      mb.quad(f(b, yb, -13), f(a, ya, -13), f(a, ya + 2, -13), f(b, yb + 2, -13));
    }
  } else if (i === 4) {
    // a great gatehouse: the year carved in stone above the arch
    const gateH = 42;
    const vt = base + gateH + 26;
    const tl = layout(info, vt);
    const top = vt + H * 1.16;
    const sdf = makeSDF(tl, H * 0.078);
    const gateW = 30;
    for (const side of [1, -1]) {
      carvedFace(
        mb, mapper(side), -hf, hf, vt - H * 0.18, () => top, 1.35,
        (u, v) => 9 - 3.2 * smoothstep(0.8, -0.8, sdf(u, v)),
        (u, v) => {
          const d = sdf(u, v);
          if (d < -1.2) return [0.055, 0.032, 0.020];
          if (d < 1.6) return [0.80, 0.72, 0.52];
          return [0.36, 0.30, 0.22];
        },
        M.ASHLAR,
      );
    }
    mb.set(M.ASHLAR, [0.34, 0.28, 0.20]);
    // the wall below, pierced by a pointed arch
    const archY = (u) => (Math.abs(u) >= gateW ? base : base + gateH * 0.5 + Math.sqrt(Math.max(0, (gateW * 1.7) ** 2 - (Math.abs(u) + gateW * 0.7) ** 2)) * 0.62);
    const n = Math.ceil((hf * 2) / 3);
    for (let k = 0; k < n; k++) {
      const a = lerp(-hf, hf, k / n), b = lerp(-hf, hf, (k + 1) / n);
      for (const side of [1, -1]) {
        const m = mapper(side);
        mb.quad(m(a, archY(a * side), 9), m(b, archY(b * side), 9), m(b, vt - H * 0.18, 9), m(a, vt - H * 0.18, 9), [[a, archY(a * side)], [b, archY(b * side)], [b, vt - H * 0.18], [a, vt - H * 0.18]]);
      }
      if (Math.abs((a + b) / 2) < gateW) mb.quad(front(a, archY(a), 9), front(a, archY(a), -9), front(b, archY(b), -9), front(b, archY(b), 9));
    }
    mb.quad(front(-gateW, base, -9), front(-gateW, base, 9), front(-gateW, archY(-gateW + 0.01), 9), front(-gateW, archY(-gateW + 0.01), -9));
    mb.quad(front(gateW, base, 9), front(gateW, base, -9), front(gateW, archY(gateW - 0.01), -9), front(gateW, archY(gateW - 0.01), 9));
    slabEdges(mb, -hf, hf, base, () => top, 9, 9);
    // voussoirs and portcullis
    mb.set(M.ASHLAR, [0.50, 0.43, 0.30]);
    for (let u = -gateW; u < gateW; u += 4) course(mb, u, u + 3.7, archY(u + 2) - 0.5, archY(u + 2) + 5, 8.5, 10.6);
    mb.set(M.IRON, [0.05, 0.045, 0.04]);
    for (let u = -gateW + 4; u < gateW; u += 6) course(mb, u, u + 1.1, base + 24, archY(u) - 0.3, -2, -0.9);
    for (let v = base + 26; v < base + gateH; v += 6) course(mb, -gateW + 2, gateW - 2, v, v + 1, -2.2, -1.1);
    // merlons, string courses, flanking towers with conical roofs and banners
    mb.set(M.ASHLAR, [0.40, 0.34, 0.24]);
    course(mb, -hf, hf, top, top + 5, -11, 11);
    for (let u = -hf; u < hf - 6; u += 15) course(mb, u, u + 8, top + 5, top + 14, 6.5, 11);
    for (let u = -hf; u < hf - 6; u += 15) course(mb, u, u + 8, top + 5, top + 14, -11, -6.5);
    course(mb, -hf, hf, vt - H * 0.22, vt - H * 0.18, -10.5, 10.5);
    for (const u of [-hf - 17, hf + 17]) {
      const p = front(u, 0, 0);
      mb.set(M.ASHLAR, [0.38, 0.32, 0.23]);
      mb.cyl(p[0], base, p[2], 25, 22, top - base + 22, 24, 0, true);
      mb.cyl(p[0], top + 22, p[2], 22, 25, 5, 24, 0);
      mb.cyl(p[0], top + 27, p[2], 25, 25, 3, 24, 3);
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * Math.PI * 2;
        mb.box(p[0] + Math.cos(a) * 23, top + 30, p[2] + Math.sin(a) * 23, 6, 8, 6, 63);
      }
      mb.set(M.SLATE, [0.055, 0.075, 0.10]);
      mb.cyl(p[0], top + 30, p[2], 20, 0.4, 40, 24, 0);
      mb.set(M.DARKGLASS, [0.02, 0.015, 0.01], 0, 0, 0.35);
      for (let k = 0; k < 3; k++) mb.box(p[0] + Math.cos(MARKER_ANGLE) * 23.4, base + 30 + k * 36, p[2] + Math.sin(MARKER_ANGLE) * 23.4, 3, 11, 3, 63);
      mb.set(M.TIMBER, [0.08, 0.05, 0.03]);
      mb.cyl(p[0], top + 68, p[2], 0.8, 0.6, 22, 6, 1);
      mb.set(M.FABRIC, [0.55, 0.02, 0.015], 1, 0, 0.55);
      const by = top + 86;
      for (let s = 0; s < 8; s++) mb.quad([p[0] + s * 3, by - 9 + s * 0.35, p[2]], [p[0] + (s + 1) * 3, by - 9 + (s + 1) * 0.35, p[2]], [p[0] + (s + 1) * 3, by - (s + 1) * 0.35, p[2]], [p[0] + s * 3, by - s * 0.35, p[2]], [[s * 3, 0], [(s + 1) * 3, 0], [(s + 1) * 3, 9], [s * 3, 9]]);
    }
  } else if (i === 5) {
    // cast iron letters bolted to a painted lattice girder on brick piers
    const v0 = vText - H * 0.17, v1 = vText + H * 1.14;
    mb.set(M.STEEL, [0.045, 0.145, 0.105], 1, 40);
    course(mb, -hf, hf, v0, v0 + 7, -8, 8);
    course(mb, -hf, hf, v1, v1 + 7, -8, 8);
    // the field behind the numerals is painted a deep oxblood so the cream reads
    mb.set(M.STEEL, [0.085, 0.018, 0.014], 1, 25);
    course(mb, -hf + 2, hf - 2, v0 + 7, v1, -2, 2);
    const bay = 34;
    const nb = Math.round((hf * 2) / bay);
    for (let k = 0; k <= nb; k++) {
      const u = -hf + (k / nb) * hf * 2;
      mb.set(M.STEEL, [0.04, 0.13, 0.095], 1, 60);
      course(mb, u - 2, u + 2, v0, v1, -5, 5);
      if (k < nb) {
        const u2 = -hf + ((k + 1) / nb) * hf * 2;
        for (const w of [3.4, -3.4]) {
          mb.beam(front(u, v0 + 6, w), front(u2, v1 - 1, w), 2.0);
          mb.beam(front(u2, v0 + 6, w), front(u, v1 - 1, w), 2.0);
        }
      }
    }
    for (const side of [1, -1]) {
      // sign-writer's work: cream enamel, a black shadow line and a gilt keyline
      mb.set(M.PAINT, [0.86, 0.76, 0.52]);
      strokeSolid(mb, mapper(side), lines, H * 0.15, 5, 9);
      mb.set(M.GOLD, [0.95, 0.66, 0.24]);
      strokeSolid(mb, mapper(side), lines, H * 0.045, 9, 9.5);
      mb.set(M.IRON, [0.018, 0.012, 0.01]);
      strokeSolid(mb, mapper(side), lines, H * 0.205, 4, 6.5);
      // a row of gas lamps washing the lettering from below
      for (let u = -hf + 10; u < hf - 8; u += 22) {
        mb.set(M.IRON, [0.04, 0.035, 0.03]);
        course(mb, u - 0.5, u + 0.5, v0 + 7, v0 + 12, side * 9, side * 9 + 1);
        mb.set(M.EMIT, [1.0, 0.66, 0.26], 1, u & 255, 1.4);
        const p = mapper(1)(u, v0 + 13.4, side * 9.5);
        mb.ellipsoid(p[0], p[1], p[2], 1.5, 1.9, 1.5, 8, 6);
      }
    }
    // rivets
    mb.set(M.IRON, [0.22, 0.17, 0.12]);
    for (let u = -hf + 3; u < hf; u += 6)
      for (const v of [v0 + 3.5, v1 + 3.5])
        for (const side of [1, -1]) {
          const p = front(u, v, 8.2 * side);
          mb.ellipsoid(p[0], p[1], p[2], 1.1, 1.1, 1.1, 6, 4);
        }
    // piers
    for (const u of [-hf + 14, -hf / 3, hf / 3, hf - 14]) {
      mb.set(M.BRICK, [0.22, 0.062, 0.034], 1);
      course(mb, u - 11, u + 11, base, v0, -12, 12);
      mb.set(M.ASHLAR, [0.30, 0.27, 0.23]);
      course(mb, u - 13, u + 13, v0 - 4, v0, -14, 14);
      course(mb, u - 13, u + 13, base, base + 6, -14, 14);
    }
  } else if (i === 6) {
    // steel frame, dark panels, and numerals made of thousands of LEDs
    const v0 = vText - H * 0.18, v1 = vText + H * 1.16;
    mb.set(M.DARKGLASS, [0.008, 0.012, 0.022]);
    course(mb, -hf, hf, v0, v1, -3, 3);
    mb.set(M.STEEL, [0.40, 0.42, 0.45], 1);
    for (let u = -hf; u <= hf + 0.1; u += (hf * 2) / 14) {
      course(mb, u - 0.9, u + 0.9, v0, v1, -5.5, -4);
      const p = front(u, base, -5);
      mb.cyl(p[0], base, p[2], 2.0, 2.0, v1 - base, 10, 3);
      mb.beam(front(u, base, -34), front(u, v1 - 10, -6), 2.2);
      mb.beam(front(u, base, -34), front(u, v0, -6), 1.4);
    }
    course(mb, -hf - 2, hf + 2, v0 - 3, v0, -6, 6);
    course(mb, -hf - 2, hf + 2, v1, v1 + 3, -6, 6);
    const pitch = 4.6;
    for (const side of [1, -1]) {
      const map = mapper(side);
      const sdf = makeSDF(lines, H * 0.082);
      for (let v = v0 + 3; v < v1 - 2; v += pitch)
        for (let u = -hf + 3; u < hf - 2; u += pitch) {
          const d = sdf(u, v);
          if (d > 0) continue;
          const edge = d > -pitch;
          mb.set(M.EMIT, edge ? [0.35, 0.80, 1.0] : [0.92, 0.97, 1.0], 0, 0, edge ? 0.5 : 0.62);
          const h = 1.9;
          const w = side > 0 ? 3.5 : 3.5;
          mb.quad(map(u - h, v - h, w), map(u + h, v - h, w), map(u + h, v + h, w), map(u - h, v + h, w));
        }
    }
    mb.set(M.EMIT, [1.0, 0.12, 0.06], 2, 0, 0.8);
    for (const u of [-hf, -hf / 2, 0, hf / 2, hf]) {
      const p = front(u, v1 + 6, 0);
      mb.ellipsoid(p[0], p[1], p[2], 2.2, 2.2, 2.2, 8, 6);
    }
    for (let u = -hf; u < hf; u += 40) S.light(front(u + 20, 0, 24)[0], front(u + 20, 0, 24)[2], 60, 0x66bbff, 0.35);
  } else if (i === 7) {
    // sheets of etched glass, lit along their edges
    const v0 = vText - H * 0.18, v1 = vText + H * 1.16;
    const n = 13;
    for (let k = 0; k < n; k++) {
      const a = -hf + (k / n) * hf * 2 + 1.2, b = -hf + ((k + 1) / n) * hf * 2 - 1.2;
      mb.set(M.DARKGLASS, [0.010, 0.055, 0.070], 0, 0, 0.06);
      course(mb, a, b, v0, v1 + Math.sin(k * 1.7) * 5, -1.4, 1.4);
      mb.set(M.EMIT, [0.10, 0.75, 0.95], 3, k * 19, 0.30);
      course(mb, a, b, v1 + Math.sin(k * 1.7) * 5, v1 + Math.sin(k * 1.7) * 5 + 0.9, -1.6, 1.6);
      course(mb, a, a + 0.7, v0, v1 + Math.sin(k * 1.7) * 5, -1.7, 1.7);
    }
    for (const side of [1, -1]) {
      mb.set(M.EMIT, [0.45, 0.97, 1.0], 0, 0, 0.55);
      strokeSolid(mb, mapper(side), lines, H * 0.105, 1.4, 2.6, 6);
      mb.set(M.EMIT, [0.05, 0.38, 0.55], 0, 0, 0.35);
      strokeSolid(mb, mapper(side), lines, H * 0.17, 1.4, 1.75, 6);
    }
    mb.set(M.FUTURE, [0.55, 0.60, 0.62], 0, 0, 0.5);
    course(mb, -hf - 6, hf + 6, base, base + 6, -14, 14);
    course(mb, -hf - 2, hf + 2, base + 6, v0, -6, 6);
    for (let u = -hf; u < hf; u += 30) S.light(front(u + 15, 0, 26)[0], front(u + 15, 0, 26)[2], 55, 0x40e0ff, 0.4);
  } else if (i === 8) {
    // grown: thick living limbs twisting along every stroke
    const lift = base + 4;
    // a dark woven screen between the two faces, so each side reads correctly
    const topV = vText + H * 1.2;
    mb.set(M.LIVING, [0.012, 0.045, 0.040], 0, 0, 0.05);
    course(mb, -hf, hf, base, topV, -1.2, 1.2);
    for (let u = -hf; u <= hf; u += 26) {
      mb.set(M.LIVING, [0.07, 0.34, 0.27], 0, 0, 0.35);
      course(mb, u - 0.35, u + 0.35, base, topV, -1.7, 1.7);
      mb.set(M.LIVING, [0.10, 0.20, 0.09], 0, 0, 0.08);
      for (const w of [-2.5, 2.5]) mb.ellipsoid(...front(u, topV, w), 9, 4.5, 5, 9, 6);
    }
    mb.set(M.LIVING, [0.08, 0.45, 0.36], 0, 0, 0.45);
    for (let v = base + 14; v < topV; v += 24) course(mb, -hf, hf, v - 0.25, v + 0.25, -1.6, 1.6);
    for (const side of [1, -1]) {
      const face = mapper(side);
      for (let li = 0; li < lines.length; li++) {
        const l = lines[li];
        const pts = [];
        for (let k = 0; k < l.length - 1; k++) {
          const len = Math.hypot(l[k + 1][0] - l[k][0], l[k + 1][1] - l[k][1]);
          const n = Math.max(1, Math.ceil(len / 6));
          for (let q = 0; q < n; q++) pts.push([lerp(l[k][0], l[k + 1][0], q / n), lerp(l[k][1], l[k + 1][1], q / n)]);
        }
        pts.push(l[l.length - 1]);
        if (pts.length < 2) continue;
        const core = pts.map(([u, v], k) => face(u, v, 7.5 + Math.sin(k * 0.7 + li) * 1.2));
        mb.set(M.LIVING, [0.30, 0.80, 0.56], 0, 0, 0.42);
        mb.tube(core, (t) => H * 0.062 * (1 + 0.18 * Math.sin(t * 40 + li)), 12, true);
        for (let strand = 0; strand < 3; strand++) {
          const sp = pts.map(([u, v], k) => {
            const a = k * 0.62 + (strand * Math.PI * 2) / 3 + li;
            const prev = pts[Math.max(0, k - 1)], next = pts[Math.min(pts.length - 1, k + 1)];
            const tx = next[0] - prev[0], ty = next[1] - prev[1];
            const tl = Math.hypot(tx, ty) || 1;
            const off = Math.cos(a) * H * 0.082;
            return face(u - (ty / tl) * off, v + (tx / tl) * off, 7.5 + Math.sin(a) * H * 0.062);
          });
          if (strand === 0) mb.set(M.LIVING, [0.55, 1.0, 0.85], 0, 0, 1.0);
          else mb.set(M.LIVING, strand === 1 ? [0.14, 0.30, 0.09] : [0.28, 0.18, 0.42], 0, 0, 0.22);
          mb.tube(sp, H * (strand === 0 ? 0.017 : 0.024), 6, true);
        }
        for (let k = 0; k < pts.length; k += 2) {
          mb.detail(0);
          mb.set(M.LIVING, r.pick([[0.12, 0.34, 0.07], [0.06, 0.24, 0.10], [0.45, 0.16, 0.50], [0.10, 0.55, 0.55]]), 0, 0, r() < 0.18 ? 0.8 : 0.08);
          for (let q = 0; q < 3; q++) {
            const p = face(pts[k][0] + r.range(-7, 7), pts[k][1] + r.range(-7, 7), r.range(4, 13));
            const s = r.range(1.2, 3.4);
            mb.ellipsoid(p[0], p[1], p[2], s, s * 0.45, s * 0.8, 7, 4);
          }
        }
      }
    }
    // roots anchoring the numerals into the ground
    mb.set(M.LIVING, [0.09, 0.14, 0.08], 0, 0, 0.1);
    for (let u = -hf; u <= hf; u += 17) {
      const pts = [];
      const w = r.range(-26, 26);
      const tu = u + r.range(-14, 14);
      for (let k = 0; k <= 8; k++) {
        const t = k / 8;
        pts.push(front(lerp(u, tu, t), lerp(vText + r.range(0, 4), lift - 4, t * t) + Math.sin(t * 5) * 2, w * t * t + Math.sin(t * 7 + u) * 3));
      }
      mb.tube(pts, (t) => 2.8 - t * 2.0, 7, true);
    }
    for (let u = -hf; u < hf; u += 34) S.light(front(u + 17, 0, 24)[0], front(u + 17, 0, 24)[2], 55, 0x30ffb0, 0.28);
  } else {
    // written in light: nothing holds it up
    // high enough to clear the crowns of the forest that now stands in front
    const lift = vText + 44;
    const raised = layout(info, lift);
    // there is no slab to hide behind, so each side of the rim gets its own copy
    const copies = [1, -1].map((side) => {
      const face = mapper(side);
      const own = new MB();
      for (const [wd, col, a] of [[H * 0.052, [1.0, 0.98, 0.92], 0.8], [H * 0.018, [0.55, 0.85, 1.0], 0.4]]) {
        own.set(M.LIGHT, col, 0, 0, a);
        let li = 0;
        for (const l of raised) {
          const pts = [];
          for (let k = 0; k < l.length - 1; k++) {
            const len = Math.hypot(l[k + 1][0] - l[k][0], l[k + 1][1] - l[k][1]);
            const n = Math.max(1, Math.ceil(len / 6));
            for (let q = 0; q < n; q++) pts.push([lerp(l[k][0], l[k + 1][0], q / n), lerp(l[k][1], l[k + 1][1], q / n)]);
          }
          pts.push(l[l.length - 1]);
          if (pts.length < 2) continue;
          if (wd > H * 0.03) own.tube(pts.map(([u, v]) => face(u, v, 0)), wd, 10, true);
          else
            for (let s = -1; s <= 1; s += 2) {
              const hp = pts.map(([u, v], k) => face(u, v, s * H * 0.09 + Math.sin(k * 0.5 + li) * 1.5));
              own.tube(hp, 0.9, 5, false);
            }
          li++;
        }
      }
      return S.flush(own, S.mats);
    });
    S.animate((t, cam) => {
      const outer = cam.x * Math.cos(MARKER_ANGLE) + cam.z * Math.sin(MARKER_ANGLE) > R0;
      for (const m of copies[0]) m.layers.set(outer ? 0 : 7);
      for (const m of copies[1]) m.layers.set(outer ? 7 : 0);
    });
    for (let k = 0; k < 90; k++) {
      const u = r.range(-hf, hf), v = r.range(lift, lift + H);
      S.glints.emit({ pos: front(u, v, r.range(-14, 14)), vel: [0, 1.2, 0], count: 3, life: 5, size: [1.6, 0.4], type: PT.FIREFLY, spread: 9, alpha: 0.8 });
    }
    mb.set(M.NANOWHITE, [0.80, 0.82, 0.84]);
    course(mb, -hf, hf, base, base + 3, -9, 9);
    for (let u = -hf; u < hf; u += 34) S.light(front(u + 17, 0, 14)[0], front(u + 17, 0, 14)[2], 60, 0xbfe6ff, 0.4);
  }
}
