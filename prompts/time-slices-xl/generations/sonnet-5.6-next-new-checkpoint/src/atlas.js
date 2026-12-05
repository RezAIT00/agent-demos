// ───────────────────────────────────────────────────────────────────────────
// One painted atlas, generated in code: cave art, Victorian advertisements,
// Roman graffiti and frescoes, shop and pub signs, mosaics and billboards.
// Cells are drawn upside down so that a wall's v (up) maps straight onto them.
// ───────────────────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { rng, TAU } from './util.js';
import { drawText } from './font.js';

const S = 2048;
const rect = (x, y, w, h) => [(x + 2) / S, (y + 2) / S, (x + w - 2) / S, (y + h - 2) / S];

export const AT = {
  cave: rect(0, 0, 1024, 512),
  ad: (i) => rect(1024 + (i % 4) * 256, Math.floor((i % 8) / 4) * 256, 256, 256),
  graffiti: (i) => rect((i % 4) * 256, 512, 256, 128),
  fresco: (i) => rect(1024 + (i % 4) * 256, 512, 256, 128),
  shop: (i) => (i % 24 < 8 ? rect((i % 8) * 256, 640, 256, 128) : rect(((i - 8) % 8) * 256, 1280 + Math.floor(((i % 24) - 8) / 8) * 128, 256, 128)),
};

function cell(g, x, y, w, h, fn) {
  g.save();
  g.translate(x, y + h);
  g.scale(1, -1);
  g.beginPath();
  g.rect(0, 0, w, h);
  g.clip();
  fn(g, w, h);
  g.restore();
}

function speckle(g, w, h, r, n, color, size, alpha) {
  g.save();
  g.fillStyle = color;
  for (let i = 0; i < n; i++) {
    g.globalAlpha = alpha * r();
    g.beginPath();
    g.arc(r() * w, r() * h, size * (0.3 + r()), 0, TAU);
    g.fill();
  }
  g.restore();
}

function blob(g, pts) {
  g.beginPath();
  g.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 6) g.bezierCurveTo(pts[i], pts[i + 1], pts[i + 2], pts[i + 3], pts[i + 4], pts[i + 5]);
  g.closePath();
  g.fill();
}
function stroke(g, pts, w) {
  g.lineWidth = w;
  g.beginPath();
  g.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
  g.stroke();
}

// ── cave art ──────────────────────────────────────────────────────────────
function beast(g, kind, x, y, s, fill, line) {
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  g.fillStyle = fill;
  g.strokeStyle = line;
  g.lineCap = 'round';
  if (kind === 'bison') {
    blob(g, [-60, 4, -64, -34, -30, -52, 0, -44, 18, -40, 36, -22, 52, -14, 66, -10, 72, 6, 62, 20, 50, 30, 38, 8, 22, 16, 0, 28, -40, 26, -52, 14, -58, 12, -60, 8, -60, 4]);
    stroke(g, [-52, 12, -58, 46], 6);
    stroke(g, [-36, 20, -34, 48], 6);
    stroke(g, [14, 18, 12, 48], 6);
    stroke(g, [30, 14, 38, 46], 6);
    stroke(g, [60, -8, 70, -26, 62, -34], 4);
    stroke(g, [-60, -2, -76, 10, -78, 28], 3);
    for (let i = 0; i < 14; i++) stroke(g, [-40 + i * 5, -44 + Math.abs(i - 7), -38 + i * 5, -56 + Math.abs(i - 7) * 1.4], 2);
  } else if (kind === 'horse') {
    blob(g, [-52, -6, -48, -26, -10, -24, 14, -24, 28, -30, 40, -52, 52, -50, 66, -40, 72, -28, 62, -26, 52, -32, 44, -14, 34, 6, 20, 16, -20, 18, -40, 16, -56, 6, -52, -6]);
    stroke(g, [-44, 10, -54, 34, -52, 48], 4);
    stroke(g, [-30, 14, -26, 46], 4);
    stroke(g, [16, 12, 22, 46], 4);
    stroke(g, [28, 6, 44, 38], 4);
    stroke(g, [-52, -4, -70, 6, -74, 26], 5);
    for (let i = 0; i < 9; i++) stroke(g, [26 + i * 3, -30 - i * 2.6, 20 + i * 3, -36 - i * 2.8], 2.5);
  } else {
    // mammoth
    blob(g, [-56, 20, -66, -24, -36, -48, -10, -44, 6, -62, 38, -66, 48, -40, 58, -22, 56, 14, 66, 40, 58, 42, 48, 30, 46, 4, 34, -4, 28, 14, 14, 22, -30, 26, -56, 20]);
    stroke(g, [-44, 20, -46, 52], 9);
    stroke(g, [-24, 22, -22, 52], 9);
    stroke(g, [8, 20, 8, 52], 9);
    stroke(g, [28, 12, 30, 52], 9);
    g.strokeStyle = '#d8c8a0';
    g.beginPath();
    g.lineWidth = 4;
    g.moveTo(44, -6);
    g.bezierCurveTo(60, 26, 84, 22, 82, -6);
    g.stroke();
  }
  g.restore();
}

function hand(g, x, y, s, rot) {
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  g.scale(s, s);
  g.lineCap = 'round';
  g.beginPath();
  g.ellipse(0, 10, 15, 18, 0, 0, TAU);
  g.fill();
  const fingers = [[-12, 2, -23, -20, 7], [-6, -4, -9, -34, 7.5], [3, -5, 5, -37, 7.5], [11, -3, 17, -30, 7], [12, 14, 29, 2, 8]];
  for (const [a, b, c, d, w] of fingers) stroke(g, [a, b, c, d], w);
  g.restore();
}

function cave(g, w, h, r) {
  speckle(g, w, h, r, 2200, '#8a3a18', 2.6, 0.35);
  const ochre = 'rgba(112,40,18,0.93)';
  const char_ = 'rgba(35,24,18,0.95)';
  const yellow = 'rgba(132,78,24,0.9)';
  beast(g, 'bison', 190, 160, 1.9, ochre, char_);
  beast(g, 'bison', 400, 300, 1.35, yellow, char_);
  beast(g, 'horse', 560, 130, 1.7, char_, char_);
  beast(g, 'horse', 700, 250, 1.35, ochre, ochre);
  beast(g, 'horse', 840, 150, 1.1, yellow, char_);
  beast(g, 'mammoth', 820, 360, 1.75, char_, char_);
  beast(g, 'mammoth', 160, 380, 1.2, ochre, ochre);
  // hunters as thin figures
  g.strokeStyle = char_;
  for (let i = 0; i < 7; i++) {
    const x = 480 + i * 30 + r.range(-6, 6);
    const y = 420 + r.range(-14, 14);
    stroke(g, [x, y, x + 4, y - 30], 4);
    stroke(g, [x - 10, y + 24, x, y, x + 11, y + 22], 3.5);
    stroke(g, [x - 12, y - 14, x + 3, y - 22, x + 22, y - 36], 3);
    stroke(g, [x + 14, y - 52, x + 30, y - 4], 2);
    g.beginPath();
    g.arc(x + 5, y - 37, 5, 0, TAU);
    g.fillStyle = char_;
    g.fill();
  }
  // hand stencils: a halo of blown pigment around an unpainted hand
  for (let i = 0; i < 12; i++) {
    const x = 60 + r() * 900;
    const y = i < 6 ? 40 + r() * 90 : 300 + r() * 170;
    const rot = r.range(-0.4, 0.4);
    const s = r.range(0.85, 1.15);
    if (i % 4 === 3) {
      g.fillStyle = ochre;
      g.strokeStyle = ochre;
      hand(g, x, y, s, rot);
    } else {
      const gr = g.createRadialGradient(x, y, 8, x, y, 52 * s);
      gr.addColorStop(0, 'rgba(150,50,20,0.95)');
      gr.addColorStop(0.6, 'rgba(150,50,20,0.7)');
      gr.addColorStop(1, 'rgba(150,50,20,0)');
      g.fillStyle = gr;
      g.fillRect(x - 60, y - 60, 120, 120);
      g.globalCompositeOperation = 'destination-out';
      g.fillStyle = '#000';
      g.strokeStyle = '#000';
      hand(g, x, y, s, rot);
      g.globalCompositeOperation = 'source-over';
    }
  }
  // dots and signs
  g.fillStyle = ochre;
  for (let i = 0; i < 40; i++) {
    g.beginPath();
    g.arc(300 + (i % 10) * 17, 40 + Math.floor(i / 10) * 17, 4.5, 0, TAU);
    g.fill();
  }
}

// ── Victorian painted advertisements ──────────────────────────────────────
const ADS = [
  ['BRIGHTWELL', 'SOAP', 'PURE & BRIGHT', '#1d3a5f', '#f0e2bd'],
  ['EMPIRE', 'COCOA', 'DAILY STRENGTH', '#5a1c12', '#f2d79a'],
  ['DR. HOLLIS', 'PILLS', 'FOR THE LIVER', '#e8ddc0', '#7b1e16'],
  ['ATLAS', 'BOOTS', 'WEAR FOREVER', '#1c1b19', '#e6b33c'],
  ['STAR', 'MUSTARD', 'THE BEST', '#d9a521', '#2a1a10'],
  ['VESPER', 'TEA', 'FINEST LEAF', '#14432f', '#efe3c2'],
  ['IRONSIDE', 'ALE', 'ON DRAUGHT', '#6d2418', '#f1e6cf'],
  ['CROWN', 'INKS', 'NEVER FADE', '#e7dfc8', '#17264a'],
];
function ad(g, w, h, i) {
  const [a, b, c, bg, fg] = ADS[i];
  g.fillStyle = bg;
  g.fillRect(0, 0, w, h);
  g.strokeStyle = fg;
  g.lineWidth = 6;
  g.strokeRect(10, 10, w - 20, h - 20);
  g.lineWidth = 2;
  g.strokeRect(19, 19, w - 38, h - 38);
  drawText(g, a, w / 2, 72, 36, { color: fg, maxWidth: w - 52, weight: 0.17 });
  drawText(g, b, w / 2, 158, 66, { color: fg, maxWidth: w - 46, weight: 0.2 });
  drawText(g, c, w / 2, 214, 21, { color: fg, maxWidth: w - 60 });
  g.fillStyle = fg;
  g.fillRect(44, 176, w - 88, 4);
  g.fillRect(44, 84, w - 88, 4);
}

function graffiti(g, w, h, i, r) {
  const col = ['#8c1f14', '#2b2420', '#8c1f14', '#4a1a10'][i];
  const words = [['SEVERVS FVR', 'EST'], ['AVE FELIX', 'XIIX IVL'], ['VINCE', 'CELADVS'], ['LABORA ASELLE', 'ET PRODERIT']][i];
  drawText(g, words[0], 12, 48, 28, { color: col, align: 'left', weight: 0.1, maxWidth: 230 });
  drawText(g, words[1], 34, 90, 24, { color: col, align: 'left', weight: 0.09, maxWidth: 200 });
  g.strokeStyle = col;
  g.lineCap = 'round';
  // a scratched gladiator
  const x = 214, y = 96;
  stroke(g, [x, y - 34, x, y], 3);
  stroke(g, [x - 12, y + 24, x, y, x + 12, y + 24], 3);
  stroke(g, [x - 20, y - 14, x, y - 24, x + 22, y - 34, x + 30, y - 56], 2.5);
  g.beginPath();
  g.arc(x, y - 42, 8, 0, TAU);
  g.stroke();
  g.strokeRect(x - 30, y - 24, 14, 28);
}

function fresco(g, w, h, i, r) {
  const bg = ['#8e2a1c', '#c88a2e', '#27455a', '#b9a074'][i];
  g.fillStyle = bg;
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#e8d6ac';
  g.fillRect(0, 6, w, 5);
  g.fillRect(0, h - 11, w, 5);
  g.strokeStyle = '#2a1a12';
  for (let x = 8; x < w; x += 16) stroke(g, [x, 22, x + 8, 14, x + 16, 22], 3);
  for (let x = 8; x < w; x += 16) stroke(g, [x, h - 22, x + 8, h - 14, x + 16, h - 22], 3);
  for (let k = 0; k < 5; k++) {
    const x = 28 + k * 50;
    const skin = k % 2 ? '#a5603a' : '#c9895c';
    const cloth = ['#e9e0c6', '#2f6f5b', '#d9a53a', '#7a2c3c', '#314e86'][(k + i) % 5];
    if (i === 3 && k % 2 === 0) {
      g.fillStyle = '#6a3a1c';
      beast(g, 'bison', x, 66, 0.34, '#6a3a1c', '#2a1a12');
      continue;
    }
    g.fillStyle = cloth;
    blob(g, [x - 11, 92, x - 8, 66, x - 7, 52, x, 50, x + 7, 52, x + 9, 66, x + 12, 92, x + 4, 94, x - 4, 94, x - 11, 92]);
    g.fillStyle = skin;
    g.beginPath();
    g.arc(x, 42, 8, 0, TAU);
    g.fill();
    g.strokeStyle = skin;
    stroke(g, [x - 6, 58, x - 17, 70, x - 12, 78], 3.5);
    stroke(g, [x + 6, 58, x + 18, 48, x + 20, 34], 3.5);
    g.fillStyle = '#2a1a12';
    g.beginPath();
    g.arc(x, 38, 8, Math.PI, TAU);
    g.fill();
  }
  speckle(g, w, h, r, 500, '#d8c9a8', 1.6, 0.35);
}

// ── shop and inn signs ────────────────────────────────────────────────────
const SHOPS = [
  ['CAFE LUNA', '#17301f', '#f4e7c4'], ['RAMEN', '#b3231b', '#fff3e0'], ['PHARMACY', '#ffffff', '#0c8a4c'], ['BOOKS', '#22304d', '#f2cf7a'],
  ['MARKET 24', '#f4f4f0', '#c0272d'], ['BAKERY', '#6b3a1d', '#ffe2b0'], ['METRO', '#14428f', '#ffffff'], ['FLOWERS', '#f6dfe4', '#7c2450'],
  ['CINEMA', '#101018', '#ff5a8a'], ['BIKE HUB', '#e7f25a', '#16202a'], ['SUSHI', '#0e0e0e', '#ff7a45'], ['COFFEE', '#2b1d16', '#f2c27c'],
  ['HOTEL', '#101c33', '#8fe3ff'], ['BANK', '#0b3b5c', '#ffffff'], ['GALLERY', '#eeeae2', '#111111'], ['PIZZA', '#c8431c', '#fff6d8'],
  ['J. HART BUTCHER', '#3a1410', '#e9d6a4'], ['T. VALE DRAPER', '#10261c', '#dcc27a'], ['THE ALE HOUSE', '#2a1b10', '#e0b25a'], ['CHEMIST', '#14223a', '#e8dcb8'],
  ['@crown', '#6a1d1d', '#e9bd45'], ['@boar', '#1f3a2a', '#e8dcc0'], ['@anchor', '#1b2e52', '#e5d49a'], ['@sheaf', '#40280f', '#eac35a'],
];
function shop(g, w, h, i, r) {
  const [name, bg, fg] = SHOPS[i];
  g.fillStyle = bg;
  g.fillRect(0, 0, w, h);
  if (name[0] === '@') {
    g.fillStyle = fg;
    g.strokeStyle = fg;
    g.lineCap = 'round';
    g.lineWidth = 6;
    g.strokeRect(6, 6, w - 12, h - 12);
    const cx = w / 2, cy = h / 2;
    if (name === '@crown') {
      g.beginPath();
      g.moveTo(cx - 52, cy + 34);
      [[-60, -22], [-30, 4], [0, -40], [30, 4], [60, -22], [52, 34]].forEach(([x, y]) => g.lineTo(cx + x, cy + y));
      g.closePath();
      g.fill();
    } else if (name === '@boar') beast(g, 'bison', cx, cy, 0.9, fg, fg);
    else if (name === '@anchor') {
      stroke(g, [cx, cy - 38, cx, cy + 38], 9);
      stroke(g, [cx - 30, cy - 20, cx + 30, cy - 20], 8);
      g.lineWidth = 9;
      g.beginPath();
      g.arc(cx, cy + 4, 38, 0.25, Math.PI - 0.25);
      g.stroke();
    } else {
      for (let k = -4; k <= 4; k++) {
        stroke(g, [cx + k * 3, cy + 40, cx + k * 12, cy - 30 + Math.abs(k) * 4], 3);
        g.beginPath();
        g.ellipse(cx + k * 12, cy - 36 + Math.abs(k) * 4, 5, 13, k * 0.13, 0, TAU);
        g.fill();
      }
      stroke(g, [cx - 18, cy + 14, cx + 18, cy + 14], 9);
    }
    return;
  }
  g.strokeStyle = fg;
  g.lineWidth = 4;
  g.strokeRect(7, 7, w - 14, h - 14);
  drawText(g, name, w / 2, h / 2 + 22, 44, { color: fg, maxWidth: w - 36, weight: 0.17 });
}

// ── mosaics (Roman floors) ────────────────────────────────────────────────
function mosaic(g, w, h, i, r) {
  const cream = '#d9ccae', black = '#26211e', red = '#8e3525', ochre = '#b98a3c', blue = '#3c5f72', green = '#4f6b45';
  g.fillStyle = cream;
  g.fillRect(0, 0, w, h);
  g.fillStyle = black;
  g.fillRect(6, 6, w - 12, h - 12);
  g.fillStyle = cream;
  g.fillRect(14, 14, w - 28, h - 28);
  // guilloche band
  for (let x = 26; x < w - 20; x += 22) {
    for (const y of [28, h - 28]) {
      g.strokeStyle = [red, ochre, blue][(x / 22) % 3 | 0];
      g.lineWidth = 6;
      g.beginPath();
      g.arc(x, y, 9, 0, TAU);
      g.stroke();
      g.fillStyle = black;
      g.beginPath();
      g.arc(x, y, 3, 0, TAU);
      g.fill();
    }
  }
  for (let y = 50; y < h - 40; y += 22)
    for (const x of [28, w - 28]) {
      g.strokeStyle = [red, ochre, blue][(y / 22) % 3 | 0];
      g.lineWidth = 6;
      g.beginPath();
      g.arc(x, y, 9, 0, TAU);
      g.stroke();
    }
  g.strokeStyle = black;
  g.lineWidth = 4;
  g.strokeRect(46, 46, w - 92, h - 92);
  // corner stepped triangles
  g.fillStyle = red;
  for (const [x, y, sx, sy] of [[48, 48, 1, 1], [w - 48, 48, -1, 1], [48, h - 48, 1, -1], [w - 48, h - 48, -1, -1]]) {
    for (let k = 0; k < 5; k++) g.fillRect(x + sx * k * 11 - (sx < 0 ? 11 : 0), y - (sy < 0 ? (5 - k) * 11 : 0), 11, (5 - k) * 11);
  }
  const cx = w / 2, cy = h / 2;
  const kind = i % 4;
  if (kind === 0) {
    for (let k = 0; k < 24; k++) {
      const a = (k / 24) * TAU;
      g.fillStyle = [red, ochre, black, blue][k % 4];
      g.beginPath();
      g.moveTo(cx, cy);
      g.arc(cx, cy, 70, a, a + TAU / 24);
      g.closePath();
      g.fill();
    }
    for (const [rr, c] of [[46, cream], [36, green], [24, cream], [12, red]]) {
      g.fillStyle = c;
      g.beginPath();
      g.arc(cx, cy, rr, 0, TAU);
      g.fill();
    }
  } else if (kind === 1) {
    // dolphins
    for (const s of [1, -1]) {
      g.save();
      g.translate(cx + s * 70, cy);
      g.scale(s, 1);
      g.fillStyle = blue;
      blob(g, [-52, 16, -30, -42, 28, -40, 56, 2, 74, 6, 70, 14, 52, 14, 26, -8, -10, -10, -30, 18, -40, 30, -52, 26, -52, 16]);
      blob(g, [-48, 18, -64, 14, -76, 36, -66, 34, -58, 32, -56, 46, -48, 38, -44, 32, -44, 22, -48, 18]);
      blob(g, [0, -30, 6, -56, 18, -50, 16, -26, 12, -26, 4, -28, 0, -30]);
      g.fillStyle = cream;
      g.beginPath();
      g.arc(44, -6, 3.5, 0, TAU);
      g.fill();
      g.restore();
    }
    g.strokeStyle = green;
    for (let k = 0; k < 4; k++) {
      g.lineWidth = 5;
      g.beginPath();
      for (let x = 70; x < w - 70; x += 6) g.lineTo(x, cy + 46 + k * 11 + Math.sin(x / 17 + k) * 5);
      g.stroke();
    }
  } else if (kind === 2) {
    // a bird among vines
    g.strokeStyle = green;
    g.lineWidth = 5;
    g.beginPath();
    for (let x = 70; x < w - 70; x += 5) g.lineTo(x, cy + Math.sin(x / 31) * 42);
    g.stroke();
    for (let k = 0; k < 30; k++) {
      const x = 74 + k * 12.5;
      g.fillStyle = k % 3 ? green : red;
      g.beginPath();
      g.ellipse(x, cy + Math.sin(x / 31) * 42 + (k % 2 ? 14 : -14), 9, 5, k, 0, TAU);
      g.fill();
    }
    g.fillStyle = ochre;
    blob(g, [cx - 40, cy + 10, cx - 20, cy - 40, cx + 30, cy - 30, cx + 40, cy - 6, cx + 56, cy - 8, cx + 50, cy + 6, cx + 36, cy + 8, cx + 20, cy + 34, cx - 20, cy + 30, cx - 40, cy + 10]);
    g.fillStyle = blue;
    blob(g, [cx - 38, cy + 8, cx - 80, cy - 4, cx - 96, cy + 30, cx - 70, cy + 24, cx - 60, cy + 22, cx - 44, cy + 22, cx - 38, cy + 8]);
  } else {
    for (let u = -6; u <= 6; u++)
      for (let v = -3; v <= 3; v++) {
        const x = cx + u * 30 + (v % 2) * 15, y = cy + v * 22;
        if (Math.abs(x - cx) > w / 2 - 70 || Math.abs(y - cy) > h / 2 - 62) continue;
        g.fillStyle = [black, red, ochre, blue][(u + v + 40) % 4];
        g.beginPath();
        g.moveTo(x, y - 13);
        g.lineTo(x + 14, y);
        g.lineTo(x, y + 13);
        g.lineTo(x - 14, y);
        g.closePath();
        g.fill();
      }
  }
  speckle(g, w, h, r, 900, '#8a7a60', 2, 0.35);
}

// ── billboards (2025 LED screens) ─────────────────────────────────────────
const BILL = [
  ['NOVA', 'SEE EVERYTHING', ['#0a1030', '#3b2ea8', '#e34fb0']],
  ['AERO COLA', 'ICE COLD', ['#b8121f', '#ef4136', '#ffb347']],
  ['LUMEN', 'LIGHT YOUR HOME', ['#041b22', '#0e7c86', '#b8fff2']],
  ['ORBIT AIR', 'FLY FURTHER', ['#06245c', '#1c7ed6', '#c5ecff']],
  ['VOLT', 'DRIVE ELECTRIC', ['#051a0f', '#12a150', '#d7ff3f']],
  ['PULSE', 'NEW SEASON', ['#2a0636', '#c0267a', '#ffcf5c']],
  ['SKYLINE', 'LIVE ABOVE IT', ['#1b1b2f', '#e2703a', '#ffe5b4']],
  ['MERIDIAN', 'TIME IS NOW', ['#101114', '#3b4252', '#f2f2f2']],
];
function billboard(g, w, h, i, r) {
  const [name, tag, c] = BILL[i];
  const gr = g.createLinearGradient(0, 0, w, h);
  gr.addColorStop(0, c[0]);
  gr.addColorStop(0.55, c[1]);
  gr.addColorStop(1, c[2]);
  g.fillStyle = gr;
  g.fillRect(0, 0, w, h);
  g.globalAlpha = 0.3;
  g.fillStyle = c[2];
  for (let k = 0; k < 7; k++) {
    g.beginPath();
    g.arc(w * (0.55 + r() * 0.45), h * r(), 14 + r() * 60, 0, TAU);
    g.fill();
  }
  g.globalAlpha = 1;
  // a product silhouette
  g.fillStyle = '#ffffff';
  if (i % 3 === 0) {
    g.beginPath();
    g.roundRect(w - 150, 34, 96, 188, 16);
    g.fill();
    g.fillStyle = c[0];
    g.beginPath();
    g.roundRect(w - 143, 46, 82, 164, 9);
    g.fill();
  } else if (i % 3 === 1) {
    g.beginPath();
    g.roundRect(w - 130, 50, 62, 170, 22);
    g.fill();
    g.fillRect(w - 112, 24, 26, 34);
    g.fillStyle = c[0];
    g.fillRect(w - 130, 108, 62, 52);
  } else {
    blob(g, [w - 230, 170, w - 200, 120, w - 130, 108, w - 90, 130, w - 50, 140, w - 30, 160, w - 36, 184, w - 100, 188, w - 190, 188, w - 230, 170]);
    g.fillStyle = c[0];
    for (const x of [w - 190, w - 76]) {
      g.beginPath();
      g.arc(x, 188, 22, 0, TAU);
      g.fill();
    }
  }
  drawText(g, name, 28, 128, 62, { color: '#ffffff', align: 'left', weight: 0.2, maxWidth: 300 });
  drawText(g, tag, 30, 178, 22, { color: '#ffffff', align: 'left', weight: 0.13, maxWidth: 270 });
}

export function buildAtlas(renderer) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = S;
  const g = canvas.getContext('2d');
  const r = rng(4242);
  cell(g, 0, 0, 1024, 512, (c, w, h) => cave(c, w, h, r));
  for (let i = 0; i < 8; i++) cell(g, 1024 + (i % 4) * 256, Math.floor(i / 4) * 256, 256, 256, (c, w, h) => ad(c, w, h, i));
  for (let i = 0; i < 4; i++) cell(g, i * 256, 512, 256, 128, (c, w, h) => graffiti(c, w, h, i, r));
  for (let i = 0; i < 4; i++) cell(g, 1024 + i * 256, 512, 256, 128, (c, w, h) => fresco(c, w, h, i, r));
  for (let i = 0; i < 24; i++) {
    const x = (i % 8) * 256;
    const y = i < 8 ? 640 : 1280 + Math.floor((i - 8) / 8) * 128;
    cell(g, x, y, 256, 128, (c, w, h) => shop(c, w, h, i, r));
  }
  for (let i = 0; i < 8; i++) cell(g, (i % 4) * 512, 768 + Math.floor(i / 4) * 256, 512, 256, (c, w, h) => mosaic(c, w, h, i, r));
  for (let i = 0; i < 8; i++) cell(g, (i % 4) * 512, 1536 + Math.floor(i / 4) * 256, 512, 256, (c, w, h) => billboard(c, w, h, i, r));

  const tex = new THREE.CanvasTexture(canvas);
  tex.flipY = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  tex.needsUpdate = true;
  return tex;
}
