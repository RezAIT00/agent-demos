// ───────────────────────────────────────────────────────────────────────────
// Per-era ground model: a copy of the shared heightfield that an era may grade,
// terrace and carve, plus painted material layers (splat), field furrows, and
// the occupancy grid used to place buildings, plants and people.
// ───────────────────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { baseGrid, sampleGrid, GN, GS, G0, riverDist } from './landform.js';
import { clamp, lerp, smoothstep, fbm2, Polyline, PolyField, pointInPoly, rng, saturate } from './util.js';
import { R_SLICE } from './config.js';

// ground material ids (match terrain shader)
export const GM = {
  GRASS: 0, DRY: 1, SOIL: 2, MUD: 3, SAND: 4, ROCK: 5, SNOW: 6, ICE: 7, GRAVEL: 8, FOREST: 9,
  FARM: 10, COBBLE: 11, PAVING: 12, ASPHALT: 13, CONCRETE: 14, LAWN: 15, TUNDRA: 16, ASH: 17,
  MARSH: 18, MOSS: 19, NANO: 20, PLAZA: 21, PATH: 22, CROP: 23, MARBLE: 24, BIOMOSS: 25,
};

export const OCC = { FREE: 0, WATER: 1, ROAD: 2, BUILD: 4, FIELD: 8, KEEP: 16, PLAZA: 32 };
const ON = 1024;
const OS = 2048 / ON;

const SP = 1024; // splat resolution

let BASE_OCC = null;
function baseOcc() {
  if (BASE_OCC) return BASE_OCC;
  BASE_OCC = new Uint8Array(ON * ON);
  for (let j = 0; j < ON; j++) {
    const z = -1024 + (j + 0.5) * OS;
    for (let i = 0; i < ON; i++) {
      const x = -1024 + (i + 0.5) * OS;
      // the river only runs through the middle band: skip the rest cheaply
      if (z > -520 && z < 720 && riverDist(x, z).edge < 2.5) BASE_OCC[j * ON + i] |= OCC.WATER;
      if (x * x + z * z > (R_SLICE - 6) ** 2) BASE_OCC[j * ON + i] |= OCC.KEEP;
    }
  }
  return BASE_OCC;
}

export class Ground {
  constructor(slice, opts = {}) {
    this.slice = slice;
    this.h = new Float32Array(baseGrid());
    this.baseMat = opts.baseMat ?? GM.GRASS;
    this.layers = []; // {mat, canvas, ctx}
    this.layerBy = new Map();
    this.occ = new Uint8Array(ON * ON);
    this.fieldData = null;
    this.ringCentres = [];
    this.rand = rng(555 + slice * 77);
    // water always occupies the occupancy grid (the river is shared: compute once)
    this.occ.set(baseOcc());
  }

  height(x, z) {
    return sampleGrid(this.h, x, z);
  }
  normal(x, z, out = new THREE.Vector3()) {
    const e = 2;
    return out.set(this.height(x - e, z) - this.height(x + e, z), 2 * e, this.height(x, z - e) - this.height(x, z + e)).normalize();
  }
  slope(x, z) {
    return 1 - this.normal(x, z).y;
  }

  // ── height editing ──────────────────────────────────────────────────────
  edit(x0, z0, x1, z1, fn) {
    const i0 = Math.max(0, Math.floor((x0 - G0) / GS));
    const i1 = Math.min(GN - 1, Math.ceil((x1 - G0) / GS));
    const j0 = Math.max(0, Math.floor((z0 - G0) / GS));
    const j1 = Math.min(GN - 1, Math.ceil((z1 - G0) / GS));
    for (let j = j0; j <= j1; j++) {
      const z = G0 + j * GS;
      for (let i = i0; i <= i1; i++) {
        const x = G0 + i * GS;
        const k = j * GN + i;
        const v = fn(x, z, this.h[k]);
        if (v !== undefined) this.h[k] = v;
      }
    }
  }
  flattenCircle(cx, cz, r, y, blend = 12) {
    this.edit(cx - r - blend, cz - r - blend, cx + r + blend, cz + r + blend, (x, z, h) => {
      const d = Math.hypot(x - cx, z - cz);
      const t = 1 - smoothstep(r, r + blend, d);
      return t > 0 ? lerp(h, y, t) : undefined;
    });
  }
  flattenPoly(poly, y, blend = 6) {
    const xs = poly.map((p) => p[0]);
    const zs = poly.map((p) => p[1]);
    const closed = new Polyline([...poly, poly[0]].map((p) => new THREE.Vector3(p[0], 0, p[1])));
    this.edit(Math.min(...xs) - blend, Math.min(...zs) - blend, Math.max(...xs) + blend, Math.max(...zs) + blend, (x, z, h) => {
      const inside = pointInPoly(x, z, poly);
      let t = 1;
      if (!inside) {
        const d = closed.nearest(x, z).d;
        t = 1 - smoothstep(0, blend, d);
      }
      return t > 0 ? lerp(h, y, t) : undefined;
    });
  }
  // grade the ground along a road so the road surface sits cleanly on it
  gradeAlong(points, halfWidth, blend = 8, smoothWindow = 6, raise = 0) {
    const line = points instanceof Polyline ? points : new Polyline(points.map((p) => new THREE.Vector3(p[0], 0, p[1])));
    const n = Math.max(2, Math.ceil(line.length / 4));
    const hs = [];
    const tmp = new THREE.Vector3();
    for (let i = 0; i <= n; i++) {
      line.at((i / n) * line.length, tmp);
      hs.push(Math.max(this.height(tmp.x, tmp.z), 1.3));
    }
    for (let pass = 0; pass < smoothWindow; pass++)
      for (let i = 1; i < hs.length - 1; i++) hs[i] = (hs[i - 1] + hs[i] * 2 + hs[i + 1]) / 4;
    const profile = (s) => {
      const f = clamp((s / line.length) * n, 0, n - 1e-3);
      const i = f | 0;
      return lerp(hs[i], hs[i + 1], f - i) + raise;
    };
    const field = new PolyField(line, halfWidth + blend + 3, 24);
    const xs = line.pts.map((p) => p.x);
    const zs = line.pts.map((p) => p.z);
    const m = halfWidth + blend;
    this.edit(Math.min(...xs) - m, Math.min(...zs) - m, Math.max(...xs) + m, Math.max(...zs) + m, (x, z, h) => {
      const q = field.query(x, z);
      if (!q || q.d > halfWidth + blend) return undefined;
      const t = 1 - smoothstep(halfWidth, halfWidth + blend, q.d);
      // never fill in the river channel
      const r = riverDist(x, z);
      if (r.edge < 1.5) return undefined;
      return lerp(h, profile(q.s), t);
    });
    return { line, profile };
  }
  carveAlong(points, halfWidth, floorY, blend = 3) {
    const line = points instanceof Polyline ? points : new Polyline(points.map((p) => new THREE.Vector3(p[0], 0, p[1])));
    const field = new PolyField(line, halfWidth + blend + 3, 24);
    const xs = line.pts.map((p) => p.x);
    const zs = line.pts.map((p) => p.z);
    const m = halfWidth + blend;
    this.edit(Math.min(...xs) - m, Math.min(...zs) - m, Math.max(...xs) + m, Math.max(...zs) + m, (x, z, h) => {
      const q = field.query(x, z);
      if (!q || q.d > halfWidth + blend) return undefined;
      const t = 1 - smoothstep(halfWidth, halfWidth + blend, q.d);
      return Math.min(h, lerp(h, floorY, t));
    });
    this.markLine(line, halfWidth + blend, OCC.WATER);
    return line;
  }
  carvePool(cx, cz, rx, rz, ang, floorY, blend = 6) {
    const c = Math.cos(ang);
    const s = Math.sin(ang);
    const R = Math.max(rx, rz) + blend + 4;
    this.edit(cx - R, cz - R, cx + R, cz + R, (x, z, h) => {
      const dx = x - cx;
      const dz = z - cz;
      const u = dx * c + dz * s;
      const v = -dx * s + dz * c;
      const d = (Math.hypot(u / rx, v / rz) - 1) * Math.min(rx, rz) + fbm2(x / 13, z / 13, 3) * 3;
      const t = 1 - smoothstep(-2, blend, d);
      return t > 0 ? Math.min(h, lerp(h, floorY, t)) : undefined;
    });
    for (let a = 0; a < 1; a += 0.5) {
      this.mark(cx - R, cz - R, cx + R, cz + R, OCC.WATER, (x, z) => {
        const dx = x - cx;
        const dz = z - cz;
        const u = dx * c + dz * s;
        const v = -dx * s + dz * c;
        return Math.hypot(u / (rx + 2), v / (rz + 2)) < 1;
      });
    }
  }

  // ── occupancy ───────────────────────────────────────────────────────────
  mark(x0, z0, x1, z1, bit, test) {
    const i0 = Math.max(0, Math.floor((x0 + 1024) / OS));
    const i1 = Math.min(ON - 1, Math.floor((x1 + 1024) / OS));
    const j0 = Math.max(0, Math.floor((z0 + 1024) / OS));
    const j1 = Math.min(ON - 1, Math.floor((z1 + 1024) / OS));
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        if (!test || test(-1024 + (i + 0.5) * OS, -1024 + (j + 0.5) * OS)) this.occ[j * ON + i] |= bit;
      }
  }
  markRect(cx, cz, hw, hd, ang, bit = OCC.BUILD) {
    const c = Math.cos(ang);
    const s = Math.sin(ang);
    const R = Math.hypot(hw, hd) + 1;
    // ang is a yaw about +y: local x -> (c, -s), local z -> (s, c)
    this.mark(cx - R, cz - R, cx + R, cz + R, bit, (x, z) => {
      const dx = x - cx;
      const dz = z - cz;
      return Math.abs(dx * c - dz * s) <= hw + 0.8 && Math.abs(dx * s + dz * c) <= hd + 0.8;
    });
  }
  markCircle(cx, cz, r, bit = OCC.BUILD) {
    this.mark(cx - r, cz - r, cx + r, cz + r, bit, (x, z) => (x - cx) ** 2 + (z - cz) ** 2 <= r * r);
  }
  markPoly(poly, bit) {
    const xs = poly.map((p) => p[0]);
    const zs = poly.map((p) => p[1]);
    this.mark(Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs), bit, (x, z) => pointInPoly(x, z, poly));
  }
  markLine(line, hw, bit = OCC.ROAD) {
    const l = line instanceof Polyline ? line : new Polyline(line.map((p) => new THREE.Vector3(p[0], 0, p[1])));
    const tmp = new THREE.Vector3();
    for (let s = 0; s <= l.length; s += Math.max(1, hw * 0.6)) {
      l.at(s, tmp);
      this.markCircle(tmp.x, tmp.z, hw, bit);
    }
  }
  occAt(x, z) {
    const i = clamp(Math.floor((x + 1024) / OS), 0, ON - 1);
    const j = clamp(Math.floor((z + 1024) / OS), 0, ON - 1);
    return this.occ[j * ON + i];
  }
  freeRect(cx, cz, hw, hd, ang, mask = OCC.WATER | OCC.ROAD | OCC.BUILD | OCC.KEEP) {
    const c = Math.cos(ang);
    const s = Math.sin(ang);
    const nu = Math.max(1, Math.ceil(hw / 1.6));
    const nv = Math.max(1, Math.ceil(hd / 1.6));
    for (let a = -nu; a <= nu; a++)
      for (let b = -nv; b <= nv; b++) {
        const u = (a / nu) * hw;
        const v = (b / nv) * hd;
        const x = cx + u * c + v * s;
        const z = cz - u * s + v * c;
        if (this.occAt(x, z) & mask) return false;
      }
    return true;
  }
  free(x, z, mask = OCC.WATER | OCC.ROAD | OCC.BUILD | OCC.KEEP) {
    return (this.occAt(x, z) & mask) === 0;
  }

  // ── painted material layers (later layers cover earlier ones) ───────────
  layer(mat) {
    let l = this.layerBy.get(mat);
    if (!l) {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = SP;
      const g = canvas.getContext('2d', { willReadFrequently: true });
      g.setTransform(SP / 2048, 0, 0, SP / 2048, SP / 2, SP / 2);
      g.fillStyle = '#fff';
      g.strokeStyle = '#fff';
      g.lineCap = 'round';
      g.lineJoin = 'round';
      l = { mat, canvas, g };
      this.layerBy.set(mat, l);
      this.layers.push(l);
    }
    return l.g;
  }
  paintPoly(mat, poly, alpha = 1) {
    const g = this.layer(mat);
    g.globalAlpha = alpha;
    g.beginPath();
    poly.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])));
    g.closePath();
    g.fill();
    g.globalAlpha = 1;
  }
  paintLine(mat, pts, width, alpha = 1) {
    const g = this.layer(mat);
    g.globalAlpha = alpha;
    g.lineWidth = width;
    g.beginPath();
    pts.forEach((p, i) => {
      const x = p.isVector3 ? p.x : p[0];
      const z = p.isVector3 ? p.z : p[1];
      if (i) g.lineTo(x, z);
      else g.moveTo(x, z);
    });
    g.stroke();
    g.globalAlpha = 1;
  }
  paintBlob(mat, x, z, r, alpha = 1) {
    const g = this.layer(mat);
    const gr = g.createRadialGradient(x, z, r * 0.25, x, z, r);
    gr.addColorStop(0, `rgba(255,255,255,${alpha})`);
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.beginPath();
    g.arc(x, z, r, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#fff';
  }
  scatterBlobs(mat, count, rMin, rMax, alpha, where) {
    const r = this.rand;
    let n = 0;
    for (let k = 0; k < count * 4 && n < count; k++) {
      const x = r.range(-1000, 1000);
      const z = r.range(-1000, 1000);
      if (x * x + z * z > 1000 * 1000) continue;
      if (where && !where(x, z)) continue;
      this.paintBlob(mat, x, z, r.range(rMin, rMax), alpha * r.range(0.6, 1));
      n++;
    }
  }
  // paint by procedural function: fn(x, z) -> alpha 0..1
  paintFn(mat, fn) {
    const g = this.layer(mat);
    const img = g.getImageData(0, 0, SP, SP);
    const d = img.data;
    const s = 2048 / SP;
    for (let j = 0; j < SP; j++) {
      const z = -1024 + (j + 0.5) * s;
      for (let i = 0; i < SP; i++) {
        const x = -1024 + (i + 0.5) * s;
        if (x * x + z * z > 1030 * 1030) continue;
        const a = saturate(fn(x, z));
        if (a <= 0) continue;
        const k = (j * SP + i) * 4;
        const prev = d[k + 3] / 255;
        const na = a + prev * (1 - a);
        d[k] = d[k + 1] = d[k + 2] = 255;
        d[k + 3] = na * 255;
      }
    }
    g.putImageData(img, 0, 0);
  }

  // cultivated strip / plot with furrow direction and crop type (0..15).
  // Written texel by texel: an anti-aliased canvas fill would blend the crop
  // number at plot edges into a different crop (a purple fringe round yellow).
  // With `centre` given, the furrows run in circles round that point.
  field(poly, angle, crop, mat = GM.FARM, centre = null) {
    if (!this.fieldData) {
      this.fieldData = new Uint8Array(SP * SP * 4);
      this.ringCentres = [];
    }
    const d = this.fieldData;
    const a = ((angle % Math.PI) + Math.PI) % Math.PI;
    let ri = 0;
    if (centre) {
      ri = this.ringCentres.findIndex((c) => c[0] === centre[0] && c[1] === centre[1]) + 1;
      if (!ri && this.ringCentres.length < 15) ri = this.ringCentres.push([centre[0], centre[1]]);
    }
    const red = Math.round((a / Math.PI) * 255), green = crop * 16 + 8;
    const k = SP / 2048;
    const xs = poly.map((p) => (p[0] + 1024) * k), zs = poly.map((p) => (p[1] + 1024) * k);
    // grow by a texel so the weights' soft edge always finds a crop under it
    const j0 = Math.max(0, Math.floor(Math.min(...zs)) - 1), j1 = Math.min(SP - 1, Math.ceil(Math.max(...zs)) + 1);
    const i0 = Math.max(0, Math.floor(Math.min(...xs)) - 1), i1 = Math.min(SP - 1, Math.ceil(Math.max(...xs)) + 1);
    const n = poly.length;
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        const px = i + 0.5, pz = j + 0.5;
        let inside = false, near = 1e9;
        for (let p = 0, q = n - 1; p < n; q = p++) {
          const ax = xs[q], az = zs[q], bx = xs[p], bz = zs[p];
          if (az > pz !== bz > pz && px < ((bx - ax) * (pz - az)) / (bz - az) + ax) inside = !inside;
          const ex = bx - ax, ez = bz - az, l2 = ex * ex + ez * ez || 1;
          const t = Math.max(0, Math.min(1, ((px - ax) * ex + (pz - az) * ez) / l2));
          near = Math.min(near, Math.hypot(px - ax - ex * t, pz - az - ez * t));
        }
        const o = (j * SP + i) * 4;
        if (!inside && (near > 1.2 || d[o + 3])) continue;
        d[o] = red;
        d[o + 1] = green;
        d[o + 2] = ri;
        d[o + 3] = inside ? 255 : 128;
      }
    this.paintPoly(mat, poly, 1);
    this.markPoly(poly, OCC.FIELD);
  }

  // ── GPU textures ────────────────────────────────────────────────────────
  buildTextures() {
    // height
    const ht = new THREE.DataTexture(this.h, GN, GN, THREE.RedFormat, THREE.FloatType);
    ht.magFilter = ht.minFilter = THREE.LinearFilter;
    ht.needsUpdate = true;
    // normals + cavity
    const nd = new Uint8Array(GN * GN * 4);
    const h = this.h;
    for (let j = 0; j < GN; j++)
      for (let i = 0; i < GN; i++) {
        const k = j * GN + i;
        const xm = h[j * GN + Math.max(0, i - 1)];
        const xp = h[j * GN + Math.min(GN - 1, i + 1)];
        const zm = h[Math.max(0, j - 1) * GN + i];
        const zp = h[Math.min(GN - 1, j + 1) * GN + i];
        let nx = xm - xp;
        let ny = 2 * GS;
        let nz = zm - zp;
        const l = Math.hypot(nx, ny, nz);
        nx /= l;
        ny /= l;
        nz /= l;
        // cavity: how far below a wide-radius average we are
        let avg = 0;
        const R = 5;
        avg += h[j * GN + Math.max(0, i - R)] + h[j * GN + Math.min(GN - 1, i + R)];
        avg += h[Math.max(0, j - R) * GN + i] + h[Math.min(GN - 1, j + R) * GN + i];
        avg /= 4;
        const cav = clamp(1 - Math.max(0, avg - h[k]) * 0.14, 0.45, 1);
        nd[k * 4] = (nx * 0.5 + 0.5) * 255;
        nd[k * 4 + 1] = (ny * 0.5 + 0.5) * 255;
        nd[k * 4 + 2] = (nz * 0.5 + 0.5) * 255;
        nd[k * 4 + 3] = cav * 255;
      }
    const nt = new THREE.DataTexture(nd, GN, GN, THREE.RGBAFormat);
    nt.magFilter = THREE.LinearFilter;
    nt.minFilter = THREE.LinearMipmapLinearFilter;
    nt.generateMipmaps = true;
    nt.anisotropy = 4;
    nt.needsUpdate = true;

    // splat weights: composite layers into two RGBA textures (max 8 materials)
    const used = this.layers.slice(0, 7);
    const N = SP * SP;
    const W = Array.from({ length: 8 }, () => new Uint8Array(N));
    const masks = used.map((l) => l.g.getImageData(0, 0, SP, SP).data);
    const w = new Float32Array(8);
    for (let p = 0; p < N; p++) {
      // most texels are untouched ground: skip the compositing for them
      let any = 0;
      for (let k = 0; k < masks.length; k++) any |= masks[k][p * 4 + 3];
      if (!any) {
        W[0][p] = 255;
        continue;
      }
      w.fill(0);
      w[0] = 1;
      for (let k = 0; k < masks.length; k++) {
        const a = masks[k][p * 4 + 3] / 255;
        if (a <= 0) continue;
        const keep = 1 - a;
        for (let q = 0; q <= k; q++) w[q] *= keep;
        w[k + 1] = a;
      }
      for (let q = 0; q < 8; q++) W[q][p] = (w[q] * 255 + 0.5) | 0;
    }
    const pack = (a, b, c, d) => {
      const out = new Uint8Array(N * 4);
      for (let p = 0; p < N; p++) {
        out[p * 4] = W[a][p];
        out[p * 4 + 1] = W[b][p];
        out[p * 4 + 2] = W[c][p];
        out[p * 4 + 3] = W[d][p];
      }
      const t = new THREE.DataTexture(out, SP, SP, THREE.RGBAFormat);
      t.magFilter = THREE.LinearFilter;
      t.minFilter = THREE.LinearMipmapLinearFilter;
      t.generateMipmaps = true;
      t.anisotropy = 4;
      t.needsUpdate = true;
      return t;
    };
    const splat0 = pack(0, 1, 2, 3);
    const splat1 = pack(4, 5, 6, 7);
    this.splatWeights = W;
    const ids = [this.baseMat, ...used.map((l) => l.mat)];
    while (ids.length < 8) ids.push(this.baseMat);

    let field = null;
    if (this.fieldData) {
      field = new THREE.DataTexture(this.fieldData, SP, SP, THREE.RGBAFormat);
      field.magFilter = field.minFilter = THREE.NearestFilter;
      field.needsUpdate = true;
    }
    this.tex = { height: ht, normal: nt, splat0, splat1, field, ids };
    return this.tex;
  }

  // weight of a ground material at a point (after buildTextures)
  weight(mat, x, z) {
    const idx = this.tex.ids.indexOf(mat);
    if (idx < 0) return 0;
    const i = clamp(Math.floor(((x + 1024) / 2048) * SP), 0, SP - 1);
    const j = clamp(Math.floor(((z + 1024) / 2048) * SP), 0, SP - 1);
    return this.splatWeights[idx][j * SP + i] / 255;
  }
}
