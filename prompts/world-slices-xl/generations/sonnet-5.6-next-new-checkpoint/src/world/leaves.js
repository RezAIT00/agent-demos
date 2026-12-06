// Leaf and blade textures drawn in code into one 4x4 atlas.
import * as THREE from 'three';
import { rng, TAU } from '../lib/math.js';

export const LEAF = {
  BROAD: 0, CONIFER: 1, BLOSSOM: 2, MAPLE: 3, BAMBOO: 4, PALM: 5, ACACIA: 6, EUCALYPT: 7,
  JUNIPER: 8, TROPIC: 9, GRASS: 10, LUPIN: 11, REED: 12, FERN: 13, CROP: 14, FLOWER: 15,
};

const TILE = 512;

function leaf(g, x, y, len, wid, ang, fill, rib = true) {
  g.save();
  g.translate(x, y);
  g.rotate(ang);
  g.fillStyle = fill;
  g.beginPath();
  g.moveTo(0, 0);
  g.quadraticCurveTo(len * 0.35, -wid, len, 0);
  g.quadraticCurveTo(len * 0.35, wid, 0, 0);
  g.fill();
  if (rib) {
    g.strokeStyle = 'rgba(255,255,230,0.20)';
    g.lineWidth = Math.max(1, wid * 0.09);
    g.beginPath();
    g.moveTo(len * 0.05, 0);
    g.lineTo(len * 0.9, 0);
    g.stroke();
  }
  g.restore();
}

function twig(g, x0, y0, x1, y1, w, color = '#4a3524') {
  g.strokeStyle = color;
  g.lineWidth = w;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(x0, y0);
  g.quadraticCurveTo((x0 + x1) / 2 + (y1 - y0) * 0.08, (y0 + y1) / 2, x1, y1);
  g.stroke();
}

const hsl = (h, s, l) => `hsl(${h},${s}%,${l}%)`;

const painters = [
  // broadleaf cluster
  (g, r) => {
    for (let i = 0; i < 6; i++) twig(g, 256, 256, r.range(70, 440), r.range(70, 440), 5);
    for (let i = 0; i < 230; i++) {
      const a = r() * TAU, d = Math.sqrt(r()) * 205;
      leaf(g, 256 + Math.cos(a) * d, 256 + Math.sin(a) * d, r.range(34, 56), r.range(13, 21), a + r.range(-1.2, 1.2), hsl(r.range(78, 112), r.range(42, 62), r.range(20, 40)));
    }
  },
  // cedar / fir sprig
  (g, r) => {
    for (let b = 0; b < 34; b++) {
      const x = r.range(80, 430), y = r.range(60, 450), a = r.range(-0.5, 0.5) + (r.chance(0.5) ? 0 : Math.PI);
      const L = r.range(60, 120);
      twig(g, x, y, x + Math.cos(a) * L, y + Math.sin(a) * L + 18, 3);
      for (let i = 0; i < 34; i++) {
        const t = r(), px = x + Math.cos(a) * L * t, py = y + (Math.sin(a) * L + 18) * t;
        leaf(g, px, py, r.range(15, 28), r.range(2.6, 4.5), a + r.sign() * r.range(0.5, 1.2), hsl(r.range(100, 140), r.range(30, 48), r.range(14, 30)), false);
      }
    }
  },
  // cherry blossom
  (g, r) => {
    for (let i = 0; i < 9; i++) twig(g, 256, 300, r.range(70, 440), r.range(70, 420), r.range(3, 7), '#3b241f');
    for (let i = 0; i < 250; i++) {
      const a = r() * TAU, d = Math.sqrt(r()) * 200;
      const x = 256 + Math.cos(a) * d, y = 250 + Math.sin(a) * d * 0.92;
      const s = r.range(9, 17), rot = r() * TAU;
      const col = hsl(r.range(335, 352), r.range(55, 88), r.range(76, 93));
      for (let p = 0; p < 5; p++) {
        const pa = rot + (p / 5) * TAU;
        g.fillStyle = col;
        g.beginPath();
        g.ellipse(x + Math.cos(pa) * s * 0.7, y + Math.sin(pa) * s * 0.7, s * 0.75, s * 0.5, pa, 0, TAU);
        g.fill();
      }
      g.fillStyle = hsl(345, 70, 52);
      g.beginPath();
      g.arc(x, y, s * 0.28, 0, TAU);
      g.fill();
    }
  },
  // maple
  (g, r) => {
    for (let i = 0; i < 6; i++) twig(g, 256, 256, r.range(90, 420), r.range(90, 420), 4);
    for (let i = 0; i < 130; i++) {
      const a = r() * TAU, d = Math.sqrt(r()) * 200;
      const x = 256 + Math.cos(a) * d, y = 256 + Math.sin(a) * d;
      const rot = r() * TAU, s = r.range(24, 40);
      const col = hsl(r.range(6, 34), r.range(46, 66), r.range(24, 38));
      for (let p = 0; p < 5; p++) leaf(g, x, y, s * (p === 0 ? 1.15 : 0.85), s * 0.22, rot + (p - 2) * 0.75, col, false);
    }
  },
  // bamboo leaves
  (g, r) => {
    for (let i = 0; i < 7; i++) twig(g, r.range(180, 330), r.range(40, 200), r.range(100, 420), r.range(220, 460), 3, '#7d8a3c');
    for (let i = 0; i < 150; i++) {
      const x = r.range(80, 430), y = r.range(50, 400);
      leaf(g, x, y, r.range(60, 100), r.range(7, 11), r.range(0.5, 2.6), hsl(r.range(68, 100), r.range(45, 62), r.range(28, 48)));
    }
  },
  // palm frond: stem along the bottom-to-top axis
  (g, r) => {
    for (let i = 0; i < 74; i++) {
      const t = i / 74, y = 500 - t * 480;
      const L = 235 * Math.pow(Math.sin(Math.PI * Math.min(0.96, 0.1 + t * 0.86)), 0.7);
      for (const side of [-1, 1]) {
        const a = side > 0 ? -0.62 + r.range(-0.08, 0.08) : Math.PI + 0.62 + r.range(-0.08, 0.08);
        leaf(g, 256, y, L * r.range(0.9, 1.08), r.range(6.5, 10), a, hsl(r.range(74, 100), r.range(40, 55), r.range(24, 40)));
      }
    }
    twig(g, 256, 508, 256, 20, 9, '#8a7a3a');
  },
  // acacia: fine bipinnate leaves, little fans of feathery pinnae with air between them
  (g, r) => {
    for (let i = 0; i < 14; i++) twig(g, 256, 300, r.range(30, 480), r.range(90, 420), 3, '#4d3a28');
    for (let c = 0; c < 125; c++) {
      const x = r.range(55, 455), y = 256 + r.gauss() * 74;
      const base = r() * TAU;
      const col = hsl(r.range(70, 100), r.range(34, 52), r.range(18, 38));
      for (let k = 0; k < 4; k++) {
        const a = base + (k - 1.5) * 0.72 + r.range(-0.2, 0.2), L = r.range(30, 48);
        twig(g, x, y, x + Math.cos(a) * L, y + Math.sin(a) * L, 1.6, col);
        for (let i = 1; i <= 8; i++) {
          const t = i / 8, px = x + Math.cos(a) * L * t, py = y + Math.sin(a) * L * t;
          leaf(g, px, py, 11 - t * 3, 2.7, a + 1.15, col, false);
          leaf(g, px, py, 11 - t * 3, 2.7, a - 1.15, col, false);
        }
      }
    }
  },
  // eucalyptus: hanging sickle leaves
  (g, r) => {
    for (let i = 0; i < 8; i++) twig(g, r.range(200, 310), 30, r.range(80, 430), r.range(150, 360), 3, '#8a6b52');
    for (let i = 0; i < 190; i++) {
      const x = r.range(60, 450), y = r.range(40, 380);
      leaf(g, x, y, r.range(58, 96), r.range(7, 12), r.range(1.15, 2.0), hsl(r.range(80, 130), r.range(18, 36), r.range(28, 46)));
    }
  },
  // juniper / pinyon clump
  (g, r) => {
    for (let c = 0; c < 130; c++) {
      const a = r() * TAU, d = Math.sqrt(r()) * 190;
      const x = 256 + Math.cos(a) * d, y = 256 + Math.sin(a) * d;
      const col = hsl(r.range(88, 135), r.range(22, 40), r.range(16, 34));
      for (let i = 0; i < 18; i++) leaf(g, x, y, r.range(14, 30), r.range(2.4, 4), r() * TAU, col, false);
    }
  },
  // big tropical leaves
  (g, r) => {
    for (let i = 0; i < 7; i++) twig(g, 256, 256, r.range(80, 430), r.range(80, 430), 4);
    for (let i = 0; i < 205; i++) {
      const a = r() * TAU, d = Math.sqrt(r()) * 196;
      leaf(g, 256 + Math.cos(a) * d, 256 + Math.sin(a) * d, r.range(36, 66), r.range(12, 22), a + r.range(-0.9, 0.9), hsl(r.range(88, 142), r.range(42, 62), r.range(16, 39)));
    }
  },
  // grass tuft, rooted at the bottom edge
  (g, r) => {
    for (let i = 0; i < 90; i++) {
      const x = 256 + r.gauss() * 70, h = r.range(190, 490), bend = r.gauss() * 85;
      g.fillStyle = hsl(r.range(70, 100), r.range(30, 52), r.range(34, 60));
      g.beginPath();
      g.moveTo(x - 6, 512);
      g.quadraticCurveTo(x - 3 + bend * 0.3, 512 - h * 0.6, x + bend, 512 - h);
      g.quadraticCurveTo(x + 4 + bend * 0.3, 512 - h * 0.6, x + 6, 512);
      g.fill();
    }
  },
  // lupin spikes, rooted at the bottom
  (g, r) => {
    for (let i = 0; i < 38; i++) leaf(g, r.range(150, 360), r.range(420, 505), r.range(50, 90), r.range(9, 15), -Math.PI / 2 + r.range(-1.3, 1.3), hsl(105, 38, r.range(26, 40)));
    for (let s = 0; s < 8; s++) {
      const x = 90 + s * 48 + r.range(-16, 16), top = r.range(30, 170);
      twig(g, x, 505, x + r.range(-12, 12), top + 40, 5, '#4d6b30');
      const hue = r.chance(0.12) ? 320 : r.range(250, 278);
      for (let k = 0; k < 90; k++) {
        const t = r(), y = top + t * 230;
        g.fillStyle = hsl(hue + r.range(-8, 8), r.range(30, 50), r.range(36, 62) + (1 - t) * 12);
        g.beginPath();
        g.ellipse(x + r.gauss() * (4 + t * 13), y, 7, 9, 0, 0, TAU);
        g.fill();
      }
    }
  },
  // reeds / papyrus
  (g, r) => {
    for (let i = 0; i < 46; i++) {
      const x = 256 + r.gauss() * 96, h = r.range(150, 250) + (r() < 0.45 ? r.range(80, 250) : 0), bend = r.gauss() * 80 + (x - 256) * 0.35;
      twig(g, x, 512, x + bend, 512 - h, r.range(4, 7), hsl(r.range(70, 92), 38, r.range(30, 44)));
      if (r.chance(0.5)) for (let k = 0; k < 34; k++) leaf(g, x + bend, 512 - h, r.range(24, 52), 2.2, -Math.PI / 2 + r.range(-1.5, 1.5), hsl(r.range(55, 80), 42, r.range(40, 58)), false);
      else leaf(g, x + bend * 0.5, 512 - h * 0.6, 70, 7, r.range(-2.4, -0.7), hsl(80, 40, 36));
    }
  },
  // fern
  (g, r) => {
    for (let f = 0; f < 9; f++) {
      const a = -Math.PI / 2 + (f - 4) * 0.34 + r.range(-0.1, 0.1), L = r.range(250, 420);
      for (let i = 2; i < 34; i++) {
        const t = i / 34;
        const x = 256 + Math.cos(a) * L * t + t * t * Math.sign(Math.cos(a)) * 60, y = 500 + Math.sin(a) * L * t + t * t * 130;
        for (const side of [-1, 1]) leaf(g, x, y, 46 * (1 - t) + 10, 7, a + side * 1.25, hsl(r.range(92, 125), r.range(45, 62), r.range(22, 38)), false);
      }
    }
  },
  // crop plants (maize / cane), rooted at the bottom
  (g, r) => {
    for (let s = 0; s < 9; s++) {
      const x = 50 + s * 51 + r.range(-12, 12), top = r.range(60, 160);
      twig(g, x, 512, x + r.range(-10, 10), top, 7, '#6f7f2e');
      for (let k = 0; k < 8; k++) leaf(g, x, 500 - k * 44, r.range(60, 110), r.range(9, 14), r.chance(0.5) ? r.range(-1.1, -0.4) : Math.PI + r.range(0.4, 1.1), hsl(r.range(74, 98), r.range(44, 60), r.range(28, 46)));
    }
  },
  // small flowers in foliage
  (g, r) => {
    for (let i = 0; i < 120; i++) leaf(g, r.range(70, 440), r.range(200, 500), r.range(30, 60), r.range(8, 13), -Math.PI / 2 + r.range(-1.4, 1.4), hsl(r.range(85, 115), 42, r.range(24, 40)));
    for (let i = 0; i < 90; i++) {
      const x = 256 + r.gauss() * 80, y = 230 + r.gauss() * 80;
      for (let p = 0; p < 6; p++) {
        const a = (p / 6) * TAU;
        g.fillStyle = '#f4f4f4';
        g.beginPath();
        g.ellipse(x + Math.cos(a) * 9, y + Math.sin(a) * 9, 9, 5.5, a, 0, TAU);
        g.fill();
      }
      g.fillStyle = '#e0a81e';
      g.beginPath();
      g.arc(x, y, 5, 0, TAU);
      g.fill();
    }
  },
];

// build mip levels that keep alpha-tested coverage instead of thinning out
function mipChain(base, size) {
  const levels = [base];
  let src = base, s = size;
  while (s > 1) {
    const n = s >> 1;
    const out = new Uint8Array(n * n * 4);
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        let r = 0, g = 0, b = 0, a = 0, wsum = 0;
        for (let k = 0; k < 4; k++) {
          const p = ((y * 2 + (k >> 1)) * s + x * 2 + (k & 1)) * 4;
          const w = src.data[p + 3] + 0.5;
          r += src.data[p] * w; g += src.data[p + 1] * w; b += src.data[p + 2] * w;
          a += src.data[p + 3];
          wsum += w;
        }
        const q = (y * n + x) * 4;
        out[q] = r / wsum; out[q + 1] = g / wsum; out[q + 2] = b / wsum;
        out[q + 3] = Math.min(255, (a / 4) * 1.07);
      }
    }
    src = { data: out, width: n, height: n };
    levels.push(src);
    s = n;
  }
  return levels;
}

export function makeLeafAtlas() {
  const size = TILE * 4;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const g = canvas.getContext('2d', { willReadFrequently: true });
  painters.forEach((paint, i) => {
    g.save();
    g.translate((i % 4) * TILE, Math.floor(i / 4) * TILE);
    g.beginPath();
    g.rect(3, 3, TILE - 6, TILE - 6);
    g.clip();
    paint(g, rng(500 + i * 13));
    g.restore();
  });
  const img = g.getImageData(0, 0, size, size).data;
  // bleed leaf colour into transparent texels so filtering never darkens the edges
  const data = new Uint8Array(img.length);
  const avg = [];
  for (let t = 0; t < 16; t++) {
    let r = 0, gg = 0, b = 0, n = 0;
    for (let y = 0; y < TILE; y += 3) {
      for (let x = 0; x < TILE; x += 3) {
        const p = ((Math.floor(t / 4) * TILE + y) * size + (t % 4) * TILE + x) * 4;
        if (img[p + 3] > 200) { r += img[p]; gg += img[p + 1]; b += img[p + 2]; n++; }
      }
    }
    avg.push([r / n, gg / n, b / n]);
  }
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const p = (y * size + x) * 4;
      const a = img[p + 3];
      if (a < 8) {
        const c = avg[Math.floor(y / TILE) * 4 + Math.floor(x / TILE)];
        data[p] = c[0]; data[p + 1] = c[1]; data[p + 2] = c[2];
      } else {
        data[p] = img[p]; data[p + 1] = img[p + 1]; data[p + 2] = img[p + 2];
      }
      data[p + 3] = a;
    }
  }
  const levels = mipChain({ data, width: size, height: size }, size);
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.mipmaps = levels;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}
