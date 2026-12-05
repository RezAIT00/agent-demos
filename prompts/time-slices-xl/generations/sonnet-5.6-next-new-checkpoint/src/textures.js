// ───────────────────────────────────────────────────────────────────────────
// Every texture is generated here in code: tiling noise, cloud volume, leaf
// atlas. (Sign / mural atlas lives in atlas.js.)
// ───────────────────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { rng, TAU, clamp, hash2, hash3 } from './util.js';

function periodicValue(period, seed) {
  const g = new Float32Array(period * period);
  for (let y = 0; y < period; y++) for (let x = 0; x < period; x++) g[y * period + x] = hash2(x, y, seed);
  return (x, y) => {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    let fx = x - xi;
    let fy = y - yi;
    fx = fx * fx * (3 - 2 * fx);
    fy = fy * fy * (3 - 2 * fy);
    const x0 = ((xi % period) + period) % period;
    const y0 = ((yi % period) + period) % period;
    const x1 = (x0 + 1) % period;
    const y1 = (y0 + 1) % period;
    const a = g[y0 * period + x0] + (g[y0 * period + x1] - g[y0 * period + x0]) * fx;
    const b = g[y1 * period + x0] + (g[y1 * period + x1] - g[y1 * period + x0]) * fx;
    return a + (b - a) * fy;
  };
}

function dataTex(data, size, aniso = 8) {
  const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = aniso;
  t.needsUpdate = true;
  return t;
}

export function makeNoiseTextures() {
  const S = 512;
  const A = new Float32Array(S * S);
  const B = new Float32Array(S * S);
  const Cc = new Float32Array(S * S);
  const D = new Float32Array(S * S);
  const octs = (seed, base) => {
    const o = [];
    for (let i = 0; i < 6; i++) o.push(periodicValue(base << i, seed + i * 7));
    return o;
  };
  const oa = octs(11, 8);
  const ob = octs(97, 8);
  const od = octs(233, 6);
  const fb = (o, base, x, y) => {
    let f = 0;
    let amp = 0.5;
    let n = 0;
    for (let i = 0; i < 6; i++) {
      const fr = (base << i) / S;
      f += amp * o[i](x * fr, y * fr);
      n += amp;
      amp *= 0.55;
    }
    return f / n;
  };
  // cellular
  const CN = 24;
  const fx = new Float32Array(CN * CN * 2);
  for (let y = 0; y < CN; y++)
    for (let x = 0; x < CN; x++) {
      fx[(y * CN + x) * 2] = hash2(x, y, 5);
      fx[(y * CN + x) * 2 + 1] = hash2(x, y, 6);
    }
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const i = y * S + x;
      A[i] = fb(oa, 8, x, y);
      B[i] = fb(ob, 8, x, y);
      const cx = (x / S) * CN;
      const cy = (y / S) * CN;
      const ix = Math.floor(cx);
      const iy = Math.floor(cy);
      let d1 = 9;
      let d2 = 9;
      for (let j = -1; j <= 1; j++)
        for (let k = -1; k <= 1; k++) {
          const gx = (((ix + k) % CN) + CN) % CN;
          const gy = (((iy + j) % CN) + CN) % CN;
          const px = ix + k + fx[(gy * CN + gx) * 2];
          const py = iy + j + fx[(gy * CN + gx) * 2 + 1];
          const d = (px - cx) * (px - cx) + (py - cy) * (py - cy);
          if (d < d1) {
            d2 = d1;
            d1 = d;
          } else if (d < d2) d2 = d;
        }
      Cc[i] = clamp(Math.sqrt(d2) - Math.sqrt(d1), 0, 1); // F2-F1: thin dark cell borders at 0
      const r = Math.abs(fb(od, 6, x, y) * 2 - 1);
      D[i] = clamp(1 - r * 2.4, 0, 1);
    }
  }
  // normalise contrast of the fbm channels
  const norm = (arr) => {
    let lo = 1e9;
    let hi = -1e9;
    for (const v of arr) {
      lo = Math.min(lo, v);
      hi = Math.max(hi, v);
    }
    for (let i = 0; i < arr.length; i++) arr[i] = (arr[i] - lo) / (hi - lo);
  };
  norm(A);
  norm(B);
  const d0 = new Uint8Array(S * S * 4);
  const d1 = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const i = y * S + x;
      d0[i * 4] = A[i] * 255;
      d0[i * 4 + 1] = B[i] * 255;
      d0[i * 4 + 2] = Cc[i] * 255;
      d0[i * 4 + 3] = D[i] * 255;
      const xp = y * S + ((x + 1) % S);
      const xm = y * S + ((x + S - 1) % S);
      const yp = ((y + 1) % S) * S + x;
      const ym = ((y + S - 1) % S) * S + x;
      d1[i * 4] = clamp(128 + (A[xp] - A[xm]) * 900, 0, 255);
      d1[i * 4 + 1] = clamp(128 + (A[yp] - A[ym]) * 900, 0, 255);
      d1[i * 4 + 2] = clamp(128 + (Cc[xp] - Cc[xm]) * 420, 0, 255);
      d1[i * 4 + 3] = clamp(128 + (Cc[yp] - Cc[ym]) * 420, 0, 255);
    }
  return { noise: dataTex(d0, S), noiseN: dataTex(d1, S) };
}

// 3-D tiling noise for the cloud sea: r = perlin-worley shape, g = detail worley
export function makeCloudVolume() {
  const S = 64;
  const data = new Uint8Array(S * S * S * 4);
  const worley = (cells, seed) => {
    const pts = new Float32Array(cells * cells * cells * 3);
    for (let z = 0; z < cells; z++)
      for (let y = 0; y < cells; y++)
        for (let x = 0; x < cells; x++) {
          const k = (z * cells * cells + y * cells + x) * 3;
          pts[k] = hash3(x, y, z, seed);
          pts[k + 1] = hash3(x, y, z, seed + 1);
          pts[k + 2] = hash3(x, y, z, seed + 2);
        }
    return (u, v, w) => {
      const cx = u * cells;
      const cy = v * cells;
      const cz = w * cells;
      const ix = Math.floor(cx);
      const iy = Math.floor(cy);
      const iz = Math.floor(cz);
      let d = 9;
      for (let k = -1; k <= 1; k++)
        for (let j = -1; j <= 1; j++)
          for (let i = -1; i <= 1; i++) {
            const x = ix + i;
            const y = iy + j;
            const z = iz + k;
            const gx = (x + cells) % cells;
            const gy = (y + cells) % cells;
            const gz = (z + cells) % cells;
            const p = (gz * cells * cells + gy * cells + gx) * 3;
            const dx = x + pts[p] - cx;
            const dy = y + pts[p + 1] - cy;
            const dz = z + pts[p + 2] - cz;
            const dd = dx * dx + dy * dy + dz * dz;
            if (dd < d) d = dd;
          }
      return 1 - Math.min(1, Math.sqrt(d));
    };
  };
  const w1 = worley(4, 21);
  const w2 = worley(8, 51);
  const w3 = worley(16, 81);
  let i = 0;
  for (let z = 0; z < S; z++)
    for (let y = 0; y < S; y++)
      for (let x = 0; x < S; x++) {
        const u = x / S;
        const v = y / S;
        const w = z / S;
        const a = w1(u, v, w);
        const b = w2(u, v, w);
        const c = w3(u, v, w);
        data[i++] = clamp(a * 0.62 + b * 0.26 + c * 0.12, 0, 1) * 255;
        data[i++] = clamp(b * 0.6 + c * 0.4, 0, 1) * 255;
        data[i++] = c * 255;
        data[i++] = 255;
      }
  const t = new THREE.Data3DTexture(data, S, S, S);
  t.format = THREE.RGBAFormat;
  t.type = THREE.UnsignedByteType;
  t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping;
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.unpackAlignment = 1;
  t.needsUpdate = true;
  return t;
}

// ── Leaf / frond / blade atlas ────────────────────────────────────────────
// 4×4 cells of 256 px. Each cell's anchor (stem) is at bottom centre.
export const LEAF = {
  BROAD: 0, SMALL: 1, PINE: 2, FERN: 3,
  CYCAD: 4, PALM: 5, GRASS: 6, REED: 7,
  GRAIN: 8, VINE: 9, FLOWER: 10, CYPRESS: 11,
  GINKGO: 12, MOSS: 13, HORSETAIL: 14, LILY: 15,
};

function leafShape(g, len, wid, color, vein) {
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(0, 0);
  g.bezierCurveTo(wid * 0.7, -len * 0.15, wid * 0.55, -len * 0.7, 0, -len);
  g.bezierCurveTo(-wid * 0.55, -len * 0.7, -wid * 0.7, -len * 0.15, 0, 0);
  g.fill();
  if (vein) {
    g.strokeStyle = vein;
    g.lineWidth = Math.max(0.6, wid * 0.05);
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(0, -len * 0.9);
    for (let i = 1; i < 4; i++) {
      const y = -len * (i / 4.5);
      g.moveTo(0, y);
      g.lineTo(wid * 0.3, y - len * 0.12);
      g.moveTo(0, y);
      g.lineTo(-wid * 0.3, y - len * 0.12);
    }
    g.stroke();
  }
}
const hsl = (h, s, l) => `hsl(${h},${s}%,${l}%)`;

export function makeLeafAtlas(renderer) {
  const S = 1024;
  const cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const g = cv.getContext('2d');
  const cell = (i, fn) => {
    g.save();
    const cx = (i % 4) * 256;
    const cy = Math.floor(i / 4) * 256;
    g.beginPath();
    g.rect(cx + 2, cy + 2, 252, 252);
    g.clip();
    g.translate(cx + 128, cy + 250);
    fn(rng(1000 + i));
    g.restore();
  };
  const cluster = (r, n, len, wid, hue, sat, li, spread = 1) => {
    // twigs
    g.strokeStyle = '#4a3a22';
    g.lineWidth = 3;
    for (let k = 0; k < 7; k++) {
      g.beginPath();
      g.moveTo(0, 0);
      g.quadraticCurveTo(r.range(-30, 30), -60, r.range(-90, 90), r.range(-210, -80));
      g.stroke();
    }
    for (let k = 0; k < n; k++) {
      const a = r() * TAU;
      const rr = Math.sqrt(r()) * 105 * spread;
      const x = Math.cos(a) * rr;
      const y = -125 + Math.sin(a) * rr;
      g.save();
      g.translate(x, y);
      g.rotate(Math.atan2(x, -(y + 100)) + r.range(-0.9, 0.9));
      const l = li + r.range(-9, 11) + (-(y + 125) / 105) * 7;
      leafShape(g, len * r.range(0.75, 1.2), wid * r.range(0.8, 1.2), hsl(hue + r.range(-9, 9), sat, l), hsl(hue, sat, l + 12));
      g.restore();
    }
  };
  cell(LEAF.BROAD, (r) => cluster(r, 190, 34, 24, 88, 48, 30));
  cell(LEAF.SMALL, (r) => cluster(r, 380, 20, 14, 78, 52, 34));
  cell(LEAF.PINE, (r) => {
    g.strokeStyle = '#3d2f1c';
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(0, -235);
    g.stroke();
    for (let k = 0; k < 24; k++) {
      const y = -12 - k * 9.4;
      const L = (1 - k / 27) * 105 + 14;
      for (const side of [-1, 1]) {
        const ex = side * L;
        const ey = y - L * 0.28;
        g.lineWidth = 2.2;
        g.strokeStyle = '#3d2f1c';
        g.beginPath();
        g.moveTo(0, y);
        g.lineTo(ex, ey);
        g.stroke();
        for (let n = 0; n < L / 3.2; n++) {
          const t = n / (L / 3.2);
          const px = ex * t;
          const py = y + (ey - y) * t;
          g.strokeStyle = hsl(140 + r.range(-16, 12), 34, 18 + r.range(0, 20));
          g.lineWidth = 2;
          for (const s2 of [-1, 1]) {
            g.beginPath();
            g.moveTo(px, py);
            g.lineTo(px + side * 9 + r.range(-3, 3), py + s2 * 15 + r.range(-3, 3));
            g.stroke();
          }
        }
      }
    }
  });
  const frond = (r, len, pinLen, pinW, hue, sat, li, n, droop) => {
    g.strokeStyle = hsl(hue - 20, sat, li - 8);
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(0, -len);
    g.stroke();
    for (let k = 0; k < n; k++) {
      const t = (k + 1) / (n + 1);
      const y = -len * t;
      const sc = Math.sin(Math.PI * Math.min(0.96, t * 0.86 + 0.1));
      for (const side of [-1, 1]) {
        g.save();
        g.translate(0, y);
        g.rotate(side * (droop - t * 0.55));
        leafShape(g, pinLen * sc * r.range(0.9, 1.08), pinW * sc, hsl(hue + r.range(-6, 8), sat, li + r.range(-5, 8)), hsl(hue, sat, li + 14));
        g.restore();
      }
    }
    g.save();
    g.translate(0, -len);
    leafShape(g, 18, 8, hsl(hue, sat, li + 5));
    g.restore();
  };
  cell(LEAF.FERN, (r) => frond(r, 232, 112, 21, 94, 52, 31, 22, 1.45));
  cell(LEAF.CYCAD, (r) => frond(r, 238, 116, 10, 106, 44, 25, 34, 1.18));
  cell(LEAF.PALM, (r) => frond(r, 240, 128, 13, 84, 40, 31, 30, 0.98));
  const blades = (r, n, hMin, hMax, w, hue, sat, li, spread) => {
    for (let k = 0; k < n; k++) {
      const x = r.range(-spread, spread);
      const h = r.range(hMin, hMax);
      const bend = r.range(-45, 45) + x * 0.35;
      g.fillStyle = hsl(hue + r.range(-12, 12), sat, li + r.range(-10, 14));
      g.beginPath();
      g.moveTo(x - w, 4);
      g.quadraticCurveTo(x - w * 0.4 + bend * 0.2, -h * 0.65, x + bend, -h);
      g.quadraticCurveTo(x + w * 0.4 + bend * 0.2, -h * 0.65, x + w, 4);
      g.fill();
    }
  };
  cell(LEAF.GRASS, (r) => blades(r, 90, 90, 238, 3.6, 76, 46, 34, 92));
  cell(LEAF.REED, (r) => {
    blades(r, 34, 150, 244, 4.5, 70, 38, 36, 80);
    for (let k = 0; k < 9; k++) {
      const x = r.range(-80, 80);
      const h = r.range(170, 236);
      g.strokeStyle = '#8a7a45';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x, -h);
      g.stroke();
      g.fillStyle = '#6b4a27';
      g.beginPath();
      g.ellipse(x, -h + 16, 5.5, 20, 0, 0, TAU);
      g.fill();
    }
  });
  cell(LEAF.GRAIN, (r) => {
    // a ragged mat of lower stems and blades keeps coverage when mipped down
    for (let k = 0; k < 190; k++) {
      const x = r.range(-112, 112);
      const h = r.range(50, 135);
      g.strokeStyle = hsl(46 + r.range(-8, 8), 48, 44 + r.range(-8, 10));
      g.lineWidth = r.range(3, 5.5);
      g.beginPath();
      g.moveTo(x, 2);
      g.quadraticCurveTo(x + r.range(-8, 8), -h * 0.55, x + r.range(-20, 20), -h);
      g.stroke();
    }
    for (let k = 0; k < 82; k++) {
      const x = r.range(-106, 106);
      const h = r.range(140, 215);
      const bend = r.range(-18, 18);
      g.strokeStyle = hsl(46 + r.range(-6, 6), 55, 52 + r.range(-8, 8));
      g.lineWidth = 3.2;
      g.beginPath();
      g.moveTo(x, 2);
      g.quadraticCurveTo(x, -h * 0.5, x + bend, -h);
      g.stroke();
      g.save();
      g.translate(x + bend, -h);
      g.rotate(bend * 0.012);
      for (let s = 0; s < 6; s++)
        for (const side of [-1, 1]) {
          g.save();
          g.translate(side * 3, -s * 6);
          g.rotate(side * 0.35);
          leafShape(g, 12, 7, hsl(43 + r.range(-5, 5), 66, 55 + r.range(-6, 10)));
          g.restore();
        }
      g.strokeStyle = 'rgba(214,184,100,0.85)';
      g.lineWidth = 1;
      for (let s = 0; s < 5; s++) {
        g.beginPath();
        g.moveTo(0, -24);
        g.lineTo(r.range(-12, 12), -r.range(46, 62));
        g.stroke();
      }
      g.restore();
    }
  });
  cell(LEAF.VINE, (r) => {
    cluster(r, 95, 40, 38, 86, 50, 29);
    for (let k = 0; k < 9; k++) {
      const cx = r.range(-70, 70);
      const cy = r.range(-150, -50);
      for (let n = 0; n < 16; n++) {
        g.fillStyle = hsl(278 + r.range(-14, 14), 40, 18 + r.range(0, 18));
        g.beginPath();
        g.arc(cx + r.range(-8, 8) * (1 - n / 20), cy + n * 1.7, 4.4, 0, TAU);
        g.fill();
      }
    }
  });
  cell(LEAF.FLOWER, (r) => {
    blades(r, 40, 50, 150, 3, 92, 45, 28, 90);
    for (let k = 0; k < 40; k++) {
      const x = r.range(-95, 95);
      const y = r.range(-185, -55);
      const col = r.pick(['#fff3f0', '#f6d23c', '#e8637d', '#c58cf0', '#ffffff', '#f19a3e']);
      g.fillStyle = col;
      for (let p = 0; p < 5; p++) {
        const a = (p / 5) * TAU + r();
        g.beginPath();
        g.ellipse(x + Math.cos(a) * 7, y + Math.sin(a) * 7, 6.5, 4.2, a, 0, TAU);
        g.fill();
      }
      g.fillStyle = '#d29a1c';
      g.beginPath();
      g.arc(x, y, 3.4, 0, TAU);
      g.fill();
    }
  });
  cell(LEAF.CYPRESS, (r) => {
    for (let k = 0; k < 520; k++) {
      const t = r();
      const y = -t * 232;
      const half = Math.sin(Math.PI * Math.min(0.97, t * 0.82 + 0.14)) * 92;
      const x = r.range(-half, half);
      g.save();
      g.translate(x, y);
      g.rotate(r.range(-0.45, 0.45) + x * 0.003);
      leafShape(g, 25, 11, hsl(128 + r.range(-18, 10), 33, 15 + r.range(0, 17)));
      g.restore();
    }
  });
  cell(LEAF.GINKGO, (r) => {
    for (let k = 0; k < 150; k++) {
      const a = r() * TAU;
      const rr = Math.sqrt(r()) * 100;
      g.save();
      g.translate(Math.cos(a) * rr, -122 + Math.sin(a) * rr);
      g.rotate(r.range(-3, 3));
      g.fillStyle = hsl(74 + r.range(-12, 12), 55, 36 + r.range(-8, 14));
      g.beginPath();
      g.moveTo(0, 0);
      g.arc(0, 0, 24, -Math.PI / 2 - 0.85, -Math.PI / 2 + 0.85);
      g.closePath();
      g.fill();
      g.restore();
    }
  });
  cell(LEAF.MOSS, (r) => {
    for (let k = 0; k < 900; k++) {
      const a = r() * TAU;
      const rr = Math.sqrt(r()) * 112;
      g.fillStyle = hsl(80 + r.range(-18, 18), 50, 20 + r.range(0, 24));
      g.beginPath();
      g.arc(Math.cos(a) * rr, -118 + Math.sin(a) * rr * 0.9, r.range(2.5, 7), 0, TAU);
      g.fill();
    }
  });
  cell(LEAF.HORSETAIL, (r) => {
    for (let k = 0; k < 9; k++) {
      const x = r.range(-85, 85);
      const h = r.range(150, 242);
      g.strokeStyle = hsl(100 + r.range(-10, 10), 40, 30 + r.range(-6, 10));
      g.lineWidth = 6;
      g.beginPath();
      g.moveTo(x, 4);
      g.lineTo(x, -h);
      g.stroke();
      for (let y = 20; y < h; y += 20) {
        g.lineWidth = 2;
        for (let s = -3; s <= 3; s++) {
          g.beginPath();
          g.moveTo(x, -y);
          g.lineTo(x + s * 9, -y - 18 + Math.abs(s) * 3);
          g.stroke();
        }
        g.fillStyle = '#2c3318';
        g.fillRect(x - 4, -y - 1.5, 8, 3);
      }
    }
  });
  cell(LEAF.LILY, (r) => {
    for (let k = 0; k < 8; k++) {
      const x = r.range(-80, 80);
      const y = -125 + r.range(-90, 90);
      const rr = r.range(24, 44);
      const a0 = r() * TAU;
      g.fillStyle = hsl(105 + r.range(-14, 14), 46, 27 + r.range(-5, 9));
      g.beginPath();
      g.moveTo(x, y);
      g.arc(x, y, rr, a0 + 0.28, a0 + TAU - 0.28);
      g.closePath();
      g.fill();
      if (r() < 0.45) {
        g.fillStyle = '#f4e8ee';
        for (let p = 0; p < 8; p++) {
          g.save();
          g.translate(x, y);
          g.rotate((p / 8) * TAU);
          leafShape(g, 17, 9, p % 2 ? '#f7dbe5' : '#fff6f8');
          g.restore();
        }
      }
    }
  });
  return alphaCoverageTexture(cv, renderer);
}

// Build a texture with mip levels whose alpha coverage is preserved, so foliage
// does not thin out with distance.
export function alphaCoverageTexture(canvas, renderer, cutoff = 0.5) {
  const S = canvas.width;
  const levels = [];
  let cur = canvas.getContext('2d').getImageData(0, 0, S, S);
  const coverage = (d, scale) => {
    let c = 0;
    for (let i = 3; i < d.length; i += 4) if ((d[i] / 255) * scale > cutoff) c++;
    return c / (d.length / 4);
  };
  // dilate colour into transparent texels to avoid dark fringes
  const dilate = (img) => {
    const d = img.data;
    const w = img.width;
    for (let pass = 0; pass < 4; pass++) {
      const src = d.slice();
      for (let y = 1; y < img.height - 1; y++)
        for (let x = 1; x < w - 1; x++) {
          const i = (y * w + x) * 4;
          if (src[i + 3] > 20) continue;
          let r = 0, gg = 0, b = 0, n = 0;
          for (const o of [-4, 4, -w * 4, w * 4]) {
            if (src[i + o + 3] > 20 || src[i + o] + src[i + o + 1] + src[i + o + 2] > 0) {
              r += src[i + o];
              gg += src[i + o + 1];
              b += src[i + o + 2];
              n++;
            }
          }
          if (n) {
            d[i] = r / n;
            d[i + 1] = gg / n;
            d[i + 2] = b / n;
          }
        }
    }
  };
  dilate(cur);
  const base = coverage(cur.data, 1);
  levels.push({ data: new Uint8Array(cur.data.buffer.slice(0)), width: S, height: S });
  let prev = levels[0];
  let size = S >> 1;
  while (size >= 1) {
    const out = new Uint8Array(size * size * 4);
    const pw = prev.width;
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        let r = 0, g2 = 0, b = 0, a = 0, wsum = 0;
        for (let j = 0; j < 2; j++)
          for (let k = 0; k < 2; k++) {
            const s = ((y * 2 + j) * pw + (x * 2 + k)) * 4;
            const w = prev.data[s + 3] + 1;
            r += prev.data[s] * w;
            g2 += prev.data[s + 1] * w;
            b += prev.data[s + 2] * w;
            a += prev.data[s + 3];
            wsum += w;
          }
        const o = (y * size + x) * 4;
        out[o] = r / wsum;
        out[o + 1] = g2 / wsum;
        out[o + 2] = b / wsum;
        out[o + 3] = a / 4;
      }
    // scale alpha to match base coverage
    let lo = 0.3, hi = 4;
    for (let it = 0; it < 8; it++) {
      const mid = (lo + hi) / 2;
      if (coverage(out, mid) < base) lo = mid;
      else hi = mid;
    }
    const sc = (lo + hi) / 2;
    const scaled = out.slice();
    for (let i = 3; i < scaled.length; i += 4) scaled[i] = Math.min(255, scaled[i] * sc);
    levels.push({ data: scaled, width: size, height: size });
    prev = { data: out, width: size, height: size };
    size >>= 1;
  }
  const tex = new THREE.DataTexture(levels[0].data, S, S, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.mipmaps = levels;
  tex.generateMipmaps = false;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.flipY = false;
  tex.needsUpdate = true;
  return tex;
}
