// Code-generated textures: tiling hull-detail maps (panel + micro layers) and the
// decal atlas (lettering, stencils, hazard stripes). All drawn here, nothing loaded.
import * as THREE from 'three';
import { makeRng } from './util.js';

function canvas2d(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return { c, g: c.getContext('2d', { willReadFrequently: true }) };
}

const grey = (v, a = 1) => `rgba(${v | 0},${v | 0},${v | 0},${a})`;

// Draw something so that it wraps around the tile edges.
function wrapped(size, x, y, r, fn) {
  const xs = [0];
  const ys = [0];
  if (x - r < 0) xs.push(size);
  if (x + r > size) xs.push(-size);
  if (y - r < 0) ys.push(size);
  if (y + r > size) ys.push(-size);
  for (const dx of xs) for (const dy of ys) fn(x + dx, y + dy);
}

// height -> tangent-space normal map, wrapping.
function normalFromHeight(height, size, strength) {
  const out = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    const ym = ((y - 1 + size) % size) * size;
    const yp = ((y + 1) % size) * size;
    const yr = y * size;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      const dx = (height[yr + xp] - height[yr + xm]) * strength;
      const dy = (height[yp + x] - height[ym + x]) * strength;
      const l = Math.sqrt(dx * dx + dy * dy + 1);
      const i = (yr + x) * 4;
      out[i] = (-dx / l) * 127.5 + 127.5;
      out[i + 1] = (-dy / l) * 127.5 + 127.5;
      out[i + 2] = (1 / l) * 127.5 + 127.5;
      out[i + 3] = 255;
    }
  }
  return out;
}

function dataTexture(data, size, anisotropy) {
  const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = anisotropy;
  t.needsUpdate = true;
  return t;
}

function pack(size, layers) {
  const px = layers.map((l) => l.getImageData(0, 0, size, size).data);
  const out = new Uint8Array(size * size * 4);
  const height = new Float32Array(size * size);
  for (let i = 0; i < size * size; i++) {
    const j = i * 4;
    out[j] = px[0][j]; // albedo multiplier (128 = 1)
    out[j + 1] = px[1][j]; // roughness offset (128 = 0)
    out[j + 2] = px[2][j]; // grime
    out[j + 3] = px[3][j]; // height
    height[i] = px[3][j] / 255;
  }
  return { out, height };
}

function layers(size) {
  const A = canvas2d(size, size).g;
  const R = canvas2d(size, size).g;
  const D = canvas2d(size, size).g;
  const H = canvas2d(size, size).g;
  A.fillStyle = grey(128);
  A.fillRect(0, 0, size, size);
  R.fillStyle = grey(128);
  R.fillRect(0, 0, size, size);
  D.fillStyle = grey(0);
  D.fillRect(0, 0, size, size);
  H.fillStyle = grey(128);
  H.fillRect(0, 0, size, size);
  return { A, R, D, H };
}

// Large layer: sub-panels, seam grooves, rivet rows, hatches, vents, streaks.
function panelLayer(seed, anisotropy) {
  const S = 2048;
  const r = makeRng(seed, 'panelTex');
  const { A, R, D, H } = layers(S);

  const leaves = [];
  const split = (x, y, w, h, depth) => {
    const canW = w > 120;
    const canH = h > 90;
    if (depth < 4 && (canW || canH) && (depth < 2 || r() < 0.62)) {
      if (canW && (w > h || !canH)) {
        const s = Math.round(w * r.range(0.3, 0.7));
        split(x, y, s, h, depth + 1);
        split(x + s, y, w - s, h, depth + 1);
      } else {
        const s = Math.round(h * r.range(0.3, 0.7));
        split(x, y, w, s, depth + 1);
        split(x, y + s, w, h - s, depth + 1);
      }
    } else leaves.push([x, y, w, h]);
  };
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) split(i * 512, j * 512, 512, 512, 0);

  for (const [x, y, w, h] of leaves) {
    const tone = r() < 0.08 ? r.range(92, 106) : r() < 0.1 ? r.range(142, 154) : r.range(119, 136);
    A.fillStyle = grey(tone);
    A.fillRect(x, y, w, h);
    R.fillStyle = grey(r.range(104, 156));
    R.fillRect(x, y, w, h);
    const lift = r.range(-9, 9);
    H.fillStyle = grey(128 + lift);
    H.fillRect(x, y, w, h);
    // seam groove
    H.strokeStyle = grey(66);
    H.lineWidth = 3;
    H.strokeRect(x, y, w, h);
    A.strokeStyle = grey(62, 0.85);
    A.lineWidth = 2.4;
    A.strokeRect(x, y, w, h);
    D.strokeStyle = grey(255, 0.28);
    D.lineWidth = 7;
    D.strokeRect(x, y, w, h);
    // rivet rows
    if (r() < 0.55 && w > 60 && h > 60) {
      const step = r.range(15, 24);
      const dot = (px, py) => {
        H.fillStyle = grey(168);
        H.beginPath();
        H.arc(px, py, 2.3, 0, 7);
        H.fill();
        A.fillStyle = grey(96, 0.7);
        A.beginPath();
        A.arc(px, py, 2.6, 0, 7);
        A.fill();
      };
      for (let px = x + 10; px < x + w - 8; px += step) {
        dot(px, y + 8);
        dot(px, y + h - 8);
      }
      if (r() < 0.5)
        for (let py = y + 10; py < y + h - 8; py += step) {
          dot(x + 8, py);
          dot(x + w - 8, py);
        }
    }
    // access hatch
    if (r() < 0.2 && w > 90 && h > 80) {
      const hw = r.range(36, Math.min(110, w - 30));
      const hh = r.range(30, Math.min(80, h - 30));
      const hx = x + r.range(12, w - hw - 12);
      const hy = y + r.range(12, h - hh - 12);
      H.fillStyle = grey(150);
      H.strokeStyle = grey(70);
      H.lineWidth = 3;
      H.beginPath();
      H.roundRect(hx, hy, hw, hh, 8);
      H.fill();
      H.stroke();
      A.fillStyle = grey(r() < 0.5 ? 114 : 140);
      A.beginPath();
      A.roundRect(hx, hy, hw, hh, 8);
      A.fill();
      for (const [sx, sy] of [
        [hx + 7, hy + 7],
        [hx + hw - 7, hy + 7],
        [hx + 7, hy + hh - 7],
        [hx + hw - 7, hy + hh - 7],
      ]) {
        H.fillStyle = grey(100);
        H.beginPath();
        H.arc(sx, sy, 3, 0, 7);
        H.fill();
        A.fillStyle = grey(70);
        A.beginPath();
        A.arc(sx, sy, 2.4, 0, 7);
        A.fill();
      }
    }
    // vent slots
    if (r() < 0.09 && w > 80 && h > 60) {
      const n = r.int(4, 9);
      const vx = x + 18;
      const vy = y + 16;
      const len = Math.min(w - 36, r.range(40, 120));
      for (let k = 0; k < n && vy + k * 9 < y + h - 12; k++) {
        H.fillStyle = grey(58);
        H.fillRect(vx, vy + k * 9, len, 4);
        A.fillStyle = grey(46);
        A.fillRect(vx, vy + k * 9, len, 4);
        D.fillStyle = grey(255, 0.4);
        D.fillRect(vx, vy + k * 9 + 4, len, 5);
      }
    }
    // small stencil marks
    if (r() < 0.12 && w > 90) {
      A.fillStyle = r() < 0.7 ? grey(52, 0.85) : grey(215, 0.85);
      A.font = `bold ${r.int(11, 17)}px Consolas, monospace`;
      A.fillText(`${r.pick(['PNL', 'ACC', 'FR', 'HB', 'LN'])}-${r.int(10, 99)}.${r.int(0, 9)}`, x + 12, y + h - 14);
      if (r() < 0.5) A.fillRect(x + 12, y + h - 38, r.int(20, 60), 4);
    }
  }
  // grime: soft blotches
  for (let i = 0; i < 520; i++) {
    const x = r() * S;
    const y = r() * S;
    const rad = r.range(14, 110);
    const a = r.range(0.05, 0.2);
    wrapped(S, x, y, rad, (px, py) => {
      const gr = D.createRadialGradient(px, py, 0, px, py, rad);
      gr.addColorStop(0, grey(255, a));
      gr.addColorStop(1, grey(255, 0));
      D.fillStyle = gr;
      D.fillRect(px - rad, py - rad, rad * 2, rad * 2);
    });
  }
  // streaks trailing from seams
  for (let i = 0; i < 900; i++) {
    const x = r() * S;
    const y = r() * S;
    const len = r.range(18, 130);
    const w = r.range(1, 4.5);
    wrapped(S, x, y, len, (px, py) => {
      const gr = D.createLinearGradient(px, py, px, py + len);
      gr.addColorStop(0, grey(255, 0.42));
      gr.addColorStop(1, grey(255, 0));
      D.fillStyle = gr;
      D.fillRect(px, py, w, len);
    });
  }
  // scratches
  for (let i = 0; i < 1600; i++) {
    const x = r() * S;
    const y = r() * S;
    const a = r() * Math.PI * 2;
    const len = r.range(4, 36);
    A.strokeStyle = r() < 0.6 ? grey(185, 0.5) : grey(70, 0.45);
    A.lineWidth = r.range(0.7, 1.4);
    A.beginPath();
    A.moveTo(x, y);
    A.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
    A.stroke();
  }

  const { out, height } = pack(S, [A, R, D, H]);
  return {
    data: dataTexture(out, S, anisotropy),
    normal: dataTexture(normalFromHeight(height, S, 3.2), S, anisotropy),
  };
}

// Fine layer for close-ups: scratches, pitting, dust, brushed grain, paint chips.
function microLayer(seed, anisotropy) {
  const S = 1024;
  const r = makeRng(seed, 'microTex');
  const { A, R, D, H } = layers(S);

  // cloudy tone / roughness variation
  for (let i = 0; i < 700; i++) {
    const x = r() * S;
    const y = r() * S;
    const rad = r.range(8, 70);
    const dark = r() < 0.5;
    const a = r.range(0.06, 0.2);
    wrapped(S, x, y, rad, (px, py) => {
      for (const [g, v] of [
        [A, dark ? 90 : 168],
        [R, r() < 0.5 ? 60 : 200],
      ]) {
        const gr = g.createRadialGradient(px, py, 0, px, py, rad);
        gr.addColorStop(0, grey(v, a));
        gr.addColorStop(1, grey(v, 0));
        g.fillStyle = gr;
        g.fillRect(px - rad, py - rad, rad * 2, rad * 2);
      }
    });
  }
  // brushed grain
  for (let i = 0; i < 5000; i++) {
    const x = r() * S;
    const y = r() * S;
    R.fillStyle = grey(r() < 0.5 ? 70 : 190, 0.22);
    R.fillRect(x, y, r.range(10, 70), 1);
  }
  // pits and dust
  for (let i = 0; i < 9000; i++) {
    const x = r() * S;
    const y = r() * S;
    const s = r.range(0.6, 2.1);
    H.fillStyle = grey(r() < 0.65 ? 96 : 158, 0.8);
    H.beginPath();
    H.arc(x, y, s, 0, 7);
    H.fill();
    if (r() < 0.35) {
      A.fillStyle = grey(r() < 0.6 ? 70 : 190, 0.55);
      A.fillRect(x, y, s, s);
    }
  }
  // scratches
  for (let i = 0; i < 900; i++) {
    const x = r() * S;
    const y = r() * S;
    const a = r() * Math.PI * 2;
    const len = r() < 0.05 ? r.range(80, 260) : r.range(6, 50);
    const bright = r() < 0.7;
    const draw = (g, style, w) => {
      wrapped(S, x, y, len, (px, py) => {
        g.strokeStyle = style;
        g.lineWidth = w;
        g.beginPath();
        g.moveTo(px, py);
        g.quadraticCurveTo(
          px + Math.cos(a) * len * 0.5 + 3,
          py + Math.sin(a) * len * 0.5 - 3,
          px + Math.cos(a) * len,
          py + Math.sin(a) * len
        );
        g.stroke();
      });
    };
    const w = r.range(0.6, 1.6);
    draw(A, bright ? grey(205, 0.55) : grey(60, 0.5), w);
    draw(R, grey(50, 0.7), w);
    draw(H, grey(100, 0.8), w);
  }
  // paint chips
  for (let i = 0; i < 55; i++) {
    const x = r() * S;
    const y = r() * S;
    const rad = r() < 0.9 ? r.range(1.5, 6) : r.range(7, 15);
    const pts = [];
    const n = r.int(6, 11);
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2;
      const rr = rad * r.range(0.4, 1.25);
      pts.push([Math.cos(a) * rr, Math.sin(a) * rr]);
    }
    wrapped(S, x, y, rad * 1.4, (px, py) => {
      for (const [g, style] of [
        [A, grey(92, 0.6)],
        [H, grey(108)],
        [R, grey(70, 0.9)],
        [D, grey(255, 0.25)],
      ]) {
        g.fillStyle = style;
        g.beginPath();
        pts.forEach(([ox, oy], k) => (k ? g.lineTo(px + ox, py + oy) : g.moveTo(px + ox, py + oy)));
        g.closePath();
        g.fill();
      }
    });
  }
  // grime speckle
  for (let i = 0; i < 300; i++) {
    const x = r() * S;
    const y = r() * S;
    const rad = r.range(5, 40);
    wrapped(S, x, y, rad, (px, py) => {
      const gr = D.createRadialGradient(px, py, 0, px, py, rad);
      gr.addColorStop(0, grey(255, 0.22));
      gr.addColorStop(1, grey(255, 0));
      D.fillStyle = gr;
      D.fillRect(px - rad, py - rad, rad * 2, rad * 2);
    });
  }

  const { out, height } = pack(S, [A, R, D, H]);
  return {
    data: dataTexture(out, S, anisotropy),
    normal: dataTexture(normalFromHeight(height, S, 2.2), S, anisotropy),
  };
}

export function makeDetailMaps(renderer, seed) {
  const an = Math.min(16, renderer.capabilities.getMaxAnisotropy());
  return { panel: panelLayer(seed, an), micro: microLayer(seed, an), anisotropy: an };
}

// ---------------------------------------------------------------------------
// Decal atlas
// ---------------------------------------------------------------------------
const ATLAS = 2048;

export function makeDecalAtlas(renderer) {
  const { c, g } = canvas2d(ATLAS, ATLAS);
  g.clearRect(0, 0, ATLAS, ATLAS);
  const rects = {};
  let cx = 0;
  let cy = 0;
  let rowH = 0;
  const alloc = (name, w, h, draw) => {
    if (cx + w > ATLAS) {
      cx = 0;
      cy += rowH + 8;
      rowH = 0;
    }
    g.save();
    g.translate(cx, cy);
    g.beginPath();
    g.rect(0, 0, w, h);
    g.clip();
    draw(g, w, h);
    g.restore();
    // uv rect with flipY=false: v measured from top of the canvas
    rects[name] = { u0: cx / ATLAS, v0: cy / ATLAS, u1: (cx + w) / ATLAS, v1: (cy + h) / ATLAS, aspect: w / h };
    cx += w + 8;
    rowH = Math.max(rowH, h);
  };

  const label = (text, font, color, w, h, align = 'center') => (g) => {
    g.font = font;
    g.fillStyle = color;
    g.textBaseline = 'middle';
    g.textAlign = align;
    g.fillText(text, align === 'center' ? w / 2 : 8, h / 2 + 4, w - 12);
  };

  const white = '#e9ecef';
  const ink = '#1a1d22';
  const orange = '#e0651f';
  alloc('name', 2040, 232, (g, w, h) => {
    g.font = '900 190px "Arial Black", "Segoe UI", Arial, sans-serif';
    g.textBaseline = 'middle';
    g.textAlign = 'left';
    g.fillStyle = ink;
    if ('letterSpacing' in g) g.letterSpacing = '26px';
    g.fillText('FIRST LIGHT', 20, h / 2 + 8, w - 40);
    g.fillStyle = orange;
    g.fillRect(20, h - 26, w - 40, 16);
    // stencil breaks
    g.globalCompositeOperation = 'destination-out';
    for (let x = 70; x < w; x += 148) g.fillRect(x, 0, 5, h - 30);
  });
  alloc('registry', 900, 220, (g, w, h) => {
    g.font = '900 176px "Arial Black", Arial, sans-serif';
    g.textBaseline = 'middle';
    g.textAlign = 'center';
    g.fillStyle = ink;
    g.fillText('FL-01', w / 2, h / 2 + 8, w - 20);
  });
  alloc('emblem', 256, 256, (g) => {
    g.translate(128, 128);
    g.strokeStyle = white;
    g.lineWidth = 10;
    g.beginPath();
    g.arc(0, 0, 112, 0, 7);
    g.stroke();
    g.fillStyle = orange;
    g.beginPath();
    g.arc(0, 26, 58, Math.PI, 0);
    g.fill();
    g.strokeStyle = orange;
    g.lineWidth = 8;
    for (let i = 0; i < 7; i++) {
      const a = Math.PI + (i / 6) * Math.PI;
      g.beginPath();
      g.moveTo(Math.cos(a) * 70, 26 + Math.sin(a) * 70);
      g.lineTo(Math.cos(a) * 96, 26 + Math.sin(a) * 96);
      g.stroke();
    }
    g.fillStyle = white;
    g.fillRect(-96, 34, 192, 10);
    g.fillRect(-60, 56, 120, 8);
  });
  alloc('hazard', 1024, 96, (g, w, h) => {
    g.fillStyle = '#d99a16';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#17181a';
    for (let x = -h; x < w + h; x += 64) {
      g.beginPath();
      g.moveTo(x, h);
      g.lineTo(x + 32, h);
      g.lineTo(x + 32 + h, 0);
      g.lineTo(x + h, 0);
      g.fill();
    }
  });
  alloc('chevrons', 512, 96, (g, w, h) => {
    g.fillStyle = orange;
    for (let x = 0; x < w; x += 88) {
      g.beginPath();
      g.moveTo(x, 6);
      g.lineTo(x + 34, 6);
      g.lineTo(x + 76, h / 2);
      g.lineTo(x + 34, h - 6);
      g.lineTo(x, h - 6);
      g.lineTo(x + 42, h / 2);
      g.fill();
    }
  });
  alloc('seam', 760, 110, (g, w, h) => {
    g.fillStyle = ink;
    g.font = 'bold 46px Consolas, monospace';
    g.fillText('SEAM 07-114  /  WELD ZONE', 12, 48, w - 20);
    g.font = '28px Consolas, monospace';
    g.fillText('HULL PL. 22B  ·  6.4 mm FILLET  ·  QC PENDING', 12, 90, w - 20);
    g.fillRect(12, 60, w - 24, 4);
  });
  alloc('caution', 620, 130, (g, w, h) => {
    g.fillStyle = '#d99a16';
    g.fillRect(0, 0, w, h);
    g.fillStyle = ink;
    g.fillRect(10, 10, w - 20, h - 20);
    g.fillStyle = '#e8aa1e';
    g.textAlign = 'center';
    g.font = 'bold 54px Arial';
    g.fillText('⚠ CAUTION', w / 2, 66);
    g.font = '30px Arial';
    g.fillText('THRUSTER EXHAUST PORT', w / 2, 108);
  });
  alloc('nostep', 340, 100, (g, w, h) => {
    g.strokeStyle = '#a5271b';
    g.lineWidth = 8;
    g.strokeRect(6, 6, w - 12, h - 12);
    g.fillStyle = '#a5271b';
    g.font = 'bold 60px Arial';
    g.textAlign = 'center';
    g.fillText('NO STEP', w / 2, 72);
  });
  alloc('arrow', 200, 100, (g) => {
    g.fillStyle = ink;
    g.fillRect(10, 40, 120, 20);
    g.beginPath();
    g.moveTo(120, 14);
    g.lineTo(190, 50);
    g.lineTo(120, 86);
    g.fill();
  });
  alloc('wld', 420, 120, (g, w, h) => {
    g.fillStyle = white;
    g.fillRect(0, 0, w, h);
    g.fillStyle = ink;
    g.font = '900 78px "Arial Black", Arial';
    g.textAlign = 'center';
    g.fillText('WLD-07', w / 2, 88);
  });
  alloc('wldSmall', 360, 90, label('ARC UNIT · 440V · S/N 0719', 'bold 28px Consolas, monospace', ink, 360, 90));
  alloc('airlock', 360, 90, label('AIRLOCK 04', 'bold 52px Arial', white, 360, 90));
  alloc('dock', 900, 180, label('DOCK 7', '900 140px "Arial Black", Arial', white, 900, 180));
  alloc('yardname', 1500, 120, label('HELIOS ORBITAL YARDS', '900 84px "Arial Black", Arial', white, 1500, 120));
  alloc('num1', 300, 180, label('01', '900 150px "Arial Black", Arial', white, 300, 180));
  alloc('num2', 300, 180, label('02', '900 150px "Arial Black", Arial', white, 300, 180));
  alloc('num3', 300, 180, label('03', '900 150px "Arial Black", Arial', white, 300, 180));
  alloc('num4', 300, 180, label('04', '900 150px "Arial Black", Arial', white, 300, 180));
  alloc('danger', 520, 100, label('DANGER · CLAMP SWING', 'bold 42px Arial', '#f0b020', 520, 100));
  alloc('lines', 400, 100, (g, w) => {
    g.fillStyle = 'rgba(30,33,40,0.62)';
    for (let i = 0; i < 6; i++) g.fillRect(8, 12 + i * 14, w * (0.5 + 0.45 * Math.abs(Math.sin(i * 2.7))), 6);
  });
  alloc('bolt-ring', 128, 128, (g) => {
    g.strokeStyle = ink;
    g.lineWidth = 8;
    g.beginPath();
    g.arc(64, 64, 52, 0, 7);
    g.stroke();
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(64, 0);
    g.lineTo(64, 128);
    g.moveTo(0, 64);
    g.lineTo(128, 64);
    g.stroke();
  });
  // hand-written inspection chalk and scribe marks around the weld
  const chalk = (name, w, h, color, draw) =>
    alloc(name, w, h, (g) => {
      g.strokeStyle = color;
      g.fillStyle = color;
      g.lineWidth = 5;
      g.lineCap = 'round';
      g.font = 'italic bold 46px "Segoe Print", "Comic Sans MS", cursive';
      draw(g, w, h);
    });
  chalk('chalkOk', 330, 150, 'rgba(236,190,40,0.9)', (g) => {
    g.fillText('WPS-114 ok', 14, 62);
    g.fillText('A.R.  07/3', 40, 122);
  });
  chalk('chalkRing', 200, 170, 'rgba(238,240,242,0.75)', (g) => {
    g.beginPath();
    g.ellipse(100, 82, 82, 66, 0.12, 0.25, 6.4);
    g.stroke();
    g.fillText('X', 84, 98);
  });
  chalk('chalkTicks', 520, 70, 'rgba(238,240,242,0.7)', (g) => {
    for (let i = 0; i < 17; i++) {
      g.beginPath();
      g.moveTo(14 + i * 30, 10);
      g.lineTo(16 + i * 30, i % 5 === 0 ? 58 : 34);
      g.stroke();
    }
  });

  // heat tint / scorch blob used around welds
  alloc('scorch', 256, 256, (g) => {
    const gr = g.createRadialGradient(128, 128, 4, 128, 128, 126);
    gr.addColorStop(0, 'rgba(20,14,10,0.9)');
    gr.addColorStop(0.45, 'rgba(42,28,18,0.5)');
    gr.addColorStop(1, 'rgba(40,30,20,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 256, 256);
  });

  const tex = new THREE.CanvasTexture(c);
  tex.flipY = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(16, renderer.capabilities.getMaxAnisotropy());
  tex.needsUpdate = true;
  return { texture: tex, rects };
}
