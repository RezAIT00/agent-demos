// Every sign, plaque and painted wall in the world, drawn stroke by stroke into one atlas.
// No system or downloaded fonts: the glyphs below are the font.
import * as THREE from 'three';
import { rng, TAU } from '../lib/math.js';

const O = '1,0 3,0 4,1 4,5 3,6 1,6 0,5 0,1 1,0';
const P = '0,6 0,0 3,0 4,1 4,2 3,3 0,3';
const E = '4,0 0,0 0,6 4,6;0,3 3,3';
// latin and kana on a 4 x 6 cell
const GLYPH = {
  A: '0,6 2,0 4,6;1,4 3,4', B: '0,0 0,6 3,6 4,5 4,4 3,3 0,3;0,0 3,0 4,1 4,2 3,3', C: '4,1 3,0 1,0 0,1 0,5 1,6 3,6 4,5',
  D: '0,0 0,6 2,6 4,4 4,2 2,0 0,0', E, F: '4,0 0,0 0,6;0,3 3,3', G: '4,1 3,0 1,0 0,1 0,5 1,6 3,6 4,5 4,3 2,3',
  H: '0,0 0,6;4,0 4,6;0,3 4,3', I: '1,0 3,0;2,0 2,6;1,6 3,6', J: '3,0 3,5 2,6 1,6 0,5', K: '0,0 0,6;4,0 0,4;1,3 4,6', L: '0,0 0,6 4,6',
  M: '0,6 0,0 2,3 4,0 4,6', N: '0,6 0,0 4,6 4,0', O, P, Q: `${O};2,4 4,6`, R: `${P};2,3 4,6`,
  S: '4,1 3,0 1,0 0,1 0,2 1,3 3,3 4,4 4,5 3,6 1,6 0,5', T: '0,0 4,0;2,0 2,6', U: '0,0 0,5 1,6 3,6 4,5 4,0', V: '0,0 2,6 4,0',
  W: '0,0 1,6 2,3 3,6 4,0', X: '0,0 4,6;4,0 0,6', Y: '0,0 2,3 4,0;2,3 2,6', Z: '0,0 4,0 0,6 4,6',
  'É': `${E};1.5,-0.6 3,-1.6`, 'Â': '0,6 2,0 4,6;1,4 3,4;1,-0.5 2,-1.5 3,-0.5', 'Ö': `${O};1,-1.2 1.2,-1.2;2.8,-1.2 3,-1.2`, 'Ã': '0,6 2,0 4,6;1,4 3,4;0.8,-0.8 1.6,-1.4 2.4,-0.8 3.2,-1.4',
  0: `${O};3,1.5 1,4.5`, 1: '1,1 2,0 2,6;1,6 3,6', 2: '0,1 1,0 3,0 4,1 4,2 0,6 4,6', 3: '0,0 4,0 2,2.5 3,2.5 4,3.5 4,5 3,6 1,6 0,5',
  4: '3,6 3,0 0,4 4,4', 5: '4,0 0,0 0,3 3,3 4,4 4,5 3,6 1,6 0,5', 6: '3,0 1,0 0,2 0,5 1,6 3,6 4,5 4,4 3,3 0,3', 7: '0,0 4,0 1.5,6',
  8: '1,0 3,0 4,1 4,2 3,3 1,3 0,2 0,1 1,0;1,3 0,4 0,5 1,6 3,6 4,5 4,4 3,3', 9: '1,6 3,6 4,4 4,1 3,0 1,0 0,1 0,2 1,3 4,3',
  '-': '0.5,3 3.5,3', '.': '1.8,5.8 2.2,6', ':': '2,1.8 2,2.1;2,4.6 2,4.9', '&': '4,6 1,2 1,1 2,0 3,1 3,2 0,4 0,5 1,6 2,6 4,3.5', '!': '2,0 2,4;2,5.7 2,6', "'": '2,0 2,1.4', '¥': '0,0 2,2.5 4,0;2,2.5 2,6;0.8,3.2 3.2,3.2;0.8,4.4 3.2,4.4',
  'コ': '0,1 4,1 4,5;0,5 4,5', 'ン': '0,1 1.3,1.9;0,6 2,5 3.4,3 4,0.8', 'ビ': '0,0.8 0,5 1,5.8 4,5.4;0,3 2.8,2.2;3,0 3.4,0.9;3.9,-0.3 4.3,0.6', 'ニ': '0.6,1.5 3.4,1.5;0,5 4,5',
  'ラ': '0.8,0.4 3.4,0.4;0,2 4,2 3.2,4.2 1.2,6', 'ー': '0,3 4,3', 'メ': '3.4,0 2.2,3.4 0,6;0.9,1.4 4,5.6', 'ス': '0.5,0.8 3.6,0.8 2.2,3.8 0,6;2.2,3.8 4,6',
  'ホ': '0,1.6 4,1.6;2,0 2,6 1.3,5.4;1,3 0,5;3,3 4,5', 'テ': '0.8,0.4 3.4,0.4;0,2 4,2;2.4,2 2,4.4 0.8,6', 'ル': '1.1,0.8 1.1,3.4 0,6;2.5,0.4 2.5,6 4,4.2',
  'パ': '1.1,1.6 0,5.4;2.8,1.4 4,5.4;3.6,-0.2 4.1,-0.2 4.1,0.4 3.6,0.4 3.6,-0.2', 'タ': '2,0 0,3;1.4,0.9 3.8,0.9 2.8,3.6 0.6,6;1.4,2.6 3.2,4', 'ク': '1.8,0 0,3;1.4,1 3.8,1 2.8,3.6 0.6,6',
  'シ': '0.2,0.6 1.4,1.4;0,2.6 1.2,3.4;0,6 2,5 3.4,3 4,1', 'ト': '1,0 1,6;1,2.2 3.6,4', 'ア': '0,0.6 4,0.6 2.4,2.8;2,1.8 2,4 0.8,6', 'イ': '3.4,0 0,3.6;2,2 2,6',
  'Ç': '4,1 3,0 1,0 0,1 0,5 1,6 3,6 4,5;2,6 1.9,7.2 1.2,7.5', 'Í': '1,0 3,0;2,0 2,6;1,6 3,6;2,-0.6 3,-1.6',
};
// kanji on an 8 x 8 cell
const KANJI = {
  '店': '4,0 4,1;0.8,1.2 7.8,1.2;1.4,1.2 1.3,5 0.2,7.8;4.6,2.4 4.6,4.8;4.6,3.5 7,3.5;3,4.8 7,4.8 7,7.7 3,7.7 3,4.8',
  '富': '4,0 4,0.8;0.6,2.1 0.6,1 7.4,1 7.4,2.1;2,2.1 6,2.1;2.6,2.9 5.4,2.9 5.4,4.3 2.6,4.3 2.6,2.9;1.5,5 6.5,5 6.5,8 1.5,8 1.5,5;1.5,6.5 6.5,6.5;4,5 4,8',
  '見': '2,0.3 6,0.3 6,4.8 2,4.8 2,0.3;2,1.8 6,1.8;2,3.3 6,3.3;3.2,4.8 2.5,6.8 0.5,8;4.9,4.8 4.9,7.2 7.7,7.2 7.7,6',
  '湯': '0.4,0.8 1.4,1.6;0,3.2 1.1,3.9;0,7.4 1.5,5.4;3.2,0.3 7,0.3 7,2.8 3.2,2.8 3.2,0.3;3.2,1.55 7,1.55;2.4,3.9 8,3.9;4.2,3.9 2.4,5.9;3.7,5 7.7,5 7.3,7.4 6.3,8;5.2,5 3,7.8;6.5,5 4.6,7.8',
  '酒': '0.4,0.8 1.4,1.6;0,3.2 1.1,3.9;0,7.4 1.5,5.4;2.4,0.9 8,0.9;3,2.4 7.5,2.4 7.5,7.8 3,7.8 3,2.4;4.4,0.9 4.4,4.2 3.4,5;6.1,0.9 6.1,4.4 7.5,4.6;3,6.2 7.5,6.2',
  '茶': '0.8,1.1 7.2,1.1;2.7,0 2.7,2.2;5.3,0 5.3,2.2;4,2.2 2,4.2 0,5.2;4,2.2 6,4.2 8,5.2;2.2,4.9 5.8,4.9;4,3.7 4,8 3.1,7.5;2.5,5.9 1.2,7.4;5.5,5.9 6.8,7.4',
  '山': '4,0.4 4,7;0.9,2.8 0.9,7 7.1,7 7.1,2.8', '士': '0.4,2.6 7.6,2.6;4,0.2 4,7.5;1.8,7.5 6.2,7.5', '大': '0.5,2.8 7.5,2.8;4,0.2 4,2.8 3,5.6 0.4,8;4,2.8 5.4,5.6 7.8,8',
  '中': '1,2 7,2 7,5.4 1,5.4 1,2;4,0 4,8', '本': '0.6,2.2 7.4,2.2;4,0 4,8;4,2.2 2.4,4.8 0.4,6.4;4,2.2 5.6,4.8 7.6,6.4;2.5,6 5.5,6', '日': '1.5,0.6 6.5,0.6 6.5,7.4 1.5,7.4 1.5,0.6;1.5,4 6.5,4',
  '天': '1.3,1.2 6.7,1.2;0.5,3.7 7.5,3.7;4,1.2 4,3.7 3,6 0.6,8;4,3.7 5.4,6 7.6,8', '川': '1.4,0.6 1.4,5 0.4,7.8;4,1 4,7;6.8,0.4 6.8,8', '口': '1.2,1.4 6.8,1.4 6.8,6.8 1.2,6.8 1.2,1.4',
  '米': '1.4,0.8 2.8,2.6;6.6,0.8 5.2,2.6;0.4,3.6 7.6,3.6;4,0.2 4,8;4,3.6 2.4,6 0.6,7.4;4,3.6 5.6,6 7.4,7.4',
};

export function drawText(g, text, x, y, h, { color = '#111', weight = 0.13, align = 'center', vertical = false, spacing = 0.28 } = {}) {
  const chars = [...text];
  const widths = chars.map((c) => (KANJI[c] ? h : c === ' ' ? h * 0.36 : h * 0.66));
  const total = vertical ? chars.length * h * 1.12 : widths.reduce((a, w) => a + w, 0) + (chars.length - 1) * h * spacing * 0.6;
  let cx = vertical ? x : align === 'center' ? x - total / 2 : x;
  let cy = vertical ? (align === 'center' ? y - total / 2 : y) : y - h / 2;
  g.save();
  g.strokeStyle = color;
  g.lineWidth = h * weight;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  chars.forEach((c, i) => {
    const kanji = KANJI[c];
    const src = kanji || GLYPH[c];
    const w = widths[i];
    if (src) {
      const sx = kanji ? h / 8 : (h * 0.66) / 4, sy = kanji ? h / 8 : h / 6;
      const ox = vertical ? cx - w / 2 : cx, oy = cy;
      g.lineWidth = h * (kanji ? weight * 0.72 : weight);
      for (const stroke of src.split(';')) {
        const pts = stroke.trim().split(' ');
        if (pts.length < 2) continue;
        g.beginPath();
        pts.forEach((p, k) => {
          const [px, py] = p.split(',').map(Number);
          if (k) g.lineTo(ox + px * sx, oy + py * sy);
          else g.moveTo(ox + px * sx, oy + py * sy);
        });
        g.stroke();
      }
    }
    if (vertical) cy += h * 1.12;
    else cx += w + h * spacing * 0.6;
  });
  g.restore();
}

// ---- Egyptian painting -----------------------------------------------------
const INK = '#1c120c', RED = '#9a3b1c', BLUE = '#1f5d8c', GREEN = '#3f7a54', YELLOW = '#d29a22', WHITE = '#efe3c4';

function hieroglyph(g, r, x, y, s, kind) {
  g.save();
  g.translate(x, y);
  g.lineWidth = s * 0.07;
  g.strokeStyle = INK;
  g.fillStyle = r.pick([RED, BLUE, GREEN, INK, YELLOW]);
  const P2 = (pts, close = true, fill = true) => {
    g.beginPath();
    pts.forEach(([a, b], i) => (i ? g.lineTo(a * s, b * s) : g.moveTo(a * s, b * s)));
    if (close) g.closePath();
    if (fill) g.fill();
    g.stroke();
  };
  const E2 = (a, b, rx, ry, fill = true) => {
    g.beginPath();
    g.ellipse(a * s, b * s, rx * s, ry * s, 0, 0, TAU);
    if (fill) g.fill();
    g.stroke();
  };
  switch (kind) {
    case 0: E2(0.5, 0.45, 0.26, 0.18); E2(0.68, 0.22, 0.11, 0.1); P2([[0.77, 0.22], [0.96, 0.27]], false, false); P2([[0.28, 0.48], [0.05, 0.68], [0.3, 0.6]]); P2([[0.45, 0.62], [0.45, 0.95], [0.58, 0.95]], false, false); break;
    case 1: g.beginPath(); g.moveTo(0.05 * s, 0.45 * s); g.quadraticCurveTo(0.5 * s, 0.08 * s, 0.95 * s, 0.45 * s); g.quadraticCurveTo(0.5 * s, 0.75 * s, 0.05 * s, 0.45 * s); g.stroke(); E2(0.5, 0.43, 0.13, 0.13); P2([[0.35, 0.65], [0.3, 0.92]], false, false); P2([[0.6, 0.65], [0.8, 0.9], [0.9, 0.82]], false, false); break;
    case 2: E2(0.5, 0.22, 0.17, 0.2, false); P2([[0.18, 0.46], [0.82, 0.46]], false, false); P2([[0.5, 0.42], [0.5, 0.97]], false, false); break;
    case 3: P2([[0.45, 0.95], [0.45, 0.1], [0.72, 0.35], [0.5, 0.55]]); break;
    case 4: for (let k = 0; k < 3; k++) { P2([[0.05, 0.25 + k * 0.24], [0.2, 0.15 + k * 0.24], [0.35, 0.25 + k * 0.24], [0.5, 0.15 + k * 0.24], [0.65, 0.25 + k * 0.24], [0.8, 0.15 + k * 0.24], [0.95, 0.25 + k * 0.24]], false, false); } break;
    case 5: g.fillStyle = RED; E2(0.5, 0.5, 0.3, 0.3); E2(0.5, 0.5, 0.06, 0.06, false); break;
    case 6: g.lineWidth = s * 0.1; g.beginPath(); g.moveTo(0.05 * s, 0.7 * s); g.bezierCurveTo(0.3 * s, 0.95 * s, 0.45 * s, 0.35 * s, 0.7 * s, 0.6 * s); g.quadraticCurveTo(0.95 * s, 0.7 * s, 0.85 * s, 0.25 * s); g.stroke(); E2(0.83, 0.22, 0.09, 0.07); break;
    case 7: E2(0.5, 0.52, 0.22, 0.3); E2(0.5, 0.18, 0.12, 0.09); for (const d of [-1, 1]) for (let k = 0; k < 3; k++) P2([[0.5 + d * 0.2, 0.35 + k * 0.18], [0.5 + d * 0.4, 0.28 + k * 0.24]], false, false); P2([[0.5, 0.25], [0.5, 0.8]], false, false); break;
    case 8: P2([[0.1, 0.5], [0.9, 0.5], [0.75, 0.8], [0.25, 0.8]]); break;
    case 9: P2([[0.3, 0.95], [0.42, 0.55], [0.38, 0.2], [0.55, 0.05], [0.7, 0.2], [0.58, 0.6], [0.55, 0.95]]); break;
    case 10: E2(0.5, 0.2, 0.13, 0.13); P2([[0.42, 0.32], [0.62, 0.34], [0.64, 0.62], [0.9, 0.62], [0.9, 0.92], [0.78, 0.92], [0.76, 0.76], [0.4, 0.78], [0.2, 0.94], [0.18, 0.8], [0.38, 0.6]]); break;
    default: g.beginPath(); g.arc(0.5 * s, 0.75 * s, 0.35 * s, Math.PI, TAU); g.closePath(); g.fill(); g.stroke();
  }
  g.restore();
}

function egyptian(g, r, x, y, h, facing, role) {
  // composite Egyptian profile figure, feet at (x, y)
  const s = h / 100;
  g.save();
  g.translate(x, y);
  g.scale(facing * s, s);
  g.lineWidth = 1.1;
  g.strokeStyle = INK;
  const poly = (pts, fill) => {
    g.beginPath();
    pts.forEach(([a, b], i) => (i ? g.lineTo(a, b) : g.moveTo(a, b)));
    g.closePath();
    g.fillStyle = fill;
    g.fill();
    g.stroke();
  };
  const skin = role === 'queen' ? '#d89a4e' : '#a4512a';
  poly([[-11, 0], [-4, 0], [-1, -40], [-8, -42]], skin);
  poly([[6, 0], [16, 0], [10, -4], [6, -42], [-1, -40]], skin);
  if (role === 'queen') poly([[-9, -4], [9, -4], [7, -60], [-7, -60]], WHITE);
  else { poly([[-10, -52], [9, -52], [13, -30], [-9, -32]], WHITE); for (let i = -8; i < 12; i += 3) { g.beginPath(); g.moveTo(i * 0.5, -51); g.lineTo(i, -31); g.stroke(); } }
  poly([[-8, -52], [8, -52], [16, -76], [-15, -76]], skin);
  poly([[-14, -76], [14, -76], [9, -69], [-9, -69]], BLUE);
  poly([[-8, -52], [9, -52], [9, -56], [-8, -56]], YELLOW);
  poly([[14, -75], [30, -66], [40, -70], [39, -66], [30, -61], [12, -69]], skin);
  poly([[-14, -75], [-18, -52], [-14, -46], [-11, -52], [-11, -70]], skin);
  poly([[-3, -78], [4, -78], [4, -80], [8, -82], [8, -90], [2, -95], [-4, -92], [-4, -80]], skin);
  poly([[4, -95], [-6, -97], [-11, -88], [-10, -74], [-4, -76], [-4, -88]], role === 'god' ? BLUE : INK);
  g.fillStyle = INK;
  g.beginPath(); g.ellipse(4, -88, 2.4, 1.2, 0, 0, TAU); g.fill();
  if (role === 'god') { poly([[4, -92], [17, -87], [16, -85], [6, -83], [2, -86]], INK); poly([[-2, -95], [0, -112], [4, -95]], INK); }
  if (role === 'king') { poly([[-6, -96], [-3, -114], [3, -115], [6, -96]], WHITE); poly([[-9, -92], [-7, -100], [7, -97], [6, -93]], RED); }
  if (role === 'queen') { g.beginPath(); g.arc(0, -105, 6, 0, TAU); g.fillStyle = RED; g.fill(); g.stroke(); }
  g.beginPath(); g.moveTo(40, -102); g.lineTo(38, 0); g.stroke();
  g.restore();
}

function paintTombWall(g, w, h, seed) {
  const r = rng(seed);
  g.fillStyle = '#cfae72';
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 2600; i++) {
    g.fillStyle = `rgba(${r.int(70, 140)},${r.int(50, 100)},${r.int(30, 60)},0.12)`;
    g.fillRect(r() * w, r() * h, r.range(1, 7), r.range(1, 7));
  }
  const band = (y, hh, color) => { g.fillStyle = color; g.fillRect(0, y, w, hh); };
  // star ceiling and borders
  band(0, h * 0.09, '#15213c');
  g.fillStyle = YELLOW;
  for (let x = 8; x < w; x += 22) for (let k = 0; k < 2; k++) { g.beginPath(); for (let p = 0; p < 10; p++) { const a = (p / 10) * TAU - Math.PI / 2, rad = p % 2 ? 2 : 5; g.lineTo(x + k * 11 + Math.cos(a) * rad, h * (0.025 + k * 0.04) + Math.sin(a) * rad); } g.fill(); }
  const stripe = (y) => { for (let x = 0; x < w; x += 14) { g.fillStyle = [RED, BLUE, YELLOW, GREEN][(x / 14) % 4]; g.fillRect(x, y, 13, h * 0.025); } };
  stripe(h * 0.09);
  // hieroglyph columns
  const gy = h * 0.13, gh = h * 0.2, s = gh / 4.3;
  for (let x = 6; x < w - s; x += s * 1.25) {
    g.strokeStyle = RED;
    g.lineWidth = 2;
    g.beginPath(); g.moveTo(x - 4, gy); g.lineTo(x - 4, gy + gh); g.stroke();
    for (let k = 0; k < 4; k++) hieroglyph(g, r, x, gy + k * s * 1.05, s, r.int(0, 11));
  }
  stripe(h * 0.34);
  // offering procession
  const base = h * 0.8, fh = h * 0.4;
  const roles = ['god', 'god', 'king', 'queen', 'man', 'man', 'man', 'queen', 'man', 'man'];
  const n = Math.floor(w / (fh * 0.62));
  for (let i = 0; i < n; i++) {
    const x = (i + 0.5) * (w / n);
    egyptian(g, r, x, base, fh * 0.86, i < 2 ? 1 : -1, roles[i % roles.length]);
  }
  band(base, h * 0.018, INK);
  stripe(base + h * 0.022);
  for (let x = 6; x < w - 20; x += h * 0.075) hieroglyph(g, r, x, base + h * 0.06, h * 0.062, r.int(0, 11));
  band(h * 0.93, h * 0.07, '#6e2b16');
  // age: flaked plaster
  for (let i = 0; i < 240; i++) {
    g.fillStyle = `rgba(190,160,115,${r.range(0.25, 0.7)})`;
    g.beginPath();
    g.ellipse(r() * w, r() * h, r.range(1, 9), r.range(1, 6), r() * 3, 0, TAU);
    g.fill();
  }
}

// flowing script-like ornament for the Taj's framing bands
function calligraphy(g, w, h, seed, ink = '#14171c') {
  const r = rng(seed);
  g.fillStyle = '#e8e2d6';
  g.fillRect(0, 0, w, h);
  g.strokeStyle = ink;
  g.fillStyle = ink;
  g.lineCap = 'round';
  g.lineWidth = 3;
  g.strokeRect(4, 4, w - 8, h - 8);
  let x = w - 16;
  const base = h * 0.66;
  while (x > 18) {
    const kind = r.int(0, 4);
    const step = r.range(h * 0.2, h * 0.5);
    g.lineWidth = r.range(h * 0.05, h * 0.085);
    g.beginPath();
    g.moveTo(x, base);
    if (kind === 0) g.bezierCurveTo(x + 2, base - h * 0.3, x - 2, base - h * 0.4, x - 3, h * 0.14);
    else if (kind === 1) { g.bezierCurveTo(x - step * 0.2, base - h * 0.36, x - step * 0.8, base - h * 0.3, x - step * 0.6, base); g.lineTo(x - step, base); }
    else if (kind === 2) { g.quadraticCurveTo(x - step * 0.5, base + h * 0.28, x - step, base - h * 0.04); }
    else if (kind === 3) { g.lineTo(x - step * 0.4, base); g.bezierCurveTo(x - step, base - h * 0.55, x - step * 1.2, base - h * 0.2, x - step * 0.7, base - h * 0.5); }
    else g.lineTo(x - step, base);
    g.stroke();
    if (r.chance(0.5)) { g.beginPath(); g.arc(x - step * 0.5, r.chance(0.5) ? h * 0.2 : h * 0.84, h * 0.04, 0, TAU); g.fill(); }
    x -= step * (kind === 0 ? 0.45 : 1.02);
  }
}

// ---- atlas ---------------------------------------------------------------------
export function makeAtlas() {
  const W = 2048, H = 2048;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const g = canvas.getContext('2d');
  g.fillStyle = '#888';
  g.fillRect(0, 0, W, H);
  const rects = {};
  const items = [];
  const add = (name, w, h, paint) => items.push({ name, w, h, paint });
  // shelf packing, tallest first
  const pack = () => {
    const shelves = [];
    let top = 0;
    for (const it of items.slice().sort((a, b) => b.h - a.h || b.w - a.w)) {
      let shelf = shelves.find((q) => it.h <= q.h && q.x + it.w <= W);
      if (!shelf) {
        if (top + it.h > H) throw new Error('atlas full at ' + it.name);
        shelves.push((shelf = { x: 0, y: top, h: it.h }));
        top += it.h + 4;
      }
      g.save();
      g.translate(shelf.x, shelf.y);
      g.beginPath();
      g.rect(0, 0, it.w, it.h);
      g.clip();
      it.paint(g, it.w, it.h);
      g.restore();
      rects[it.name] = { u0: (shelf.x + 1) / W, v0: (shelf.y + 1) / H, u1: (shelf.x + it.w - 1) / W, v1: (shelf.y + it.h - 1) / H, aspect: it.w / it.h };
      shelf.x += it.w + 4;
    }
  };
  const fill = (c, w, h) => { g.fillStyle = c; g.fillRect(0, 0, w, h); };
  const board = (name, text, { bg = '#f2ead8', ink = '#141414', w = 384, h = 96, frame = null, size = 0.56, weight = 0.14, vertical = false } = {}) =>
    add(name, w, h, () => {
      fill(bg, w, h);
      if (frame) { g.strokeStyle = frame; g.lineWidth = 8; g.strokeRect(5, 5, w - 10, h - 10); }
      drawText(g, text, w / 2, h / 2, vertical ? Math.min(w * 0.68, (h * 0.86) / (text.length * 1.12)) : h * size, { color: ink, weight, vertical });
    });

  add('tomb', 1020, 512, (g2, w, h) => paintTombWall(g2, w, h, 7));
  add('tomb2', 1020, 512, (g2, w, h) => paintTombWall(g2, w, h, 19));
  add('calligraphy', 1020, 96, (g2, w, h) => calligraphy(g2, w, h, 5));
  add('calligraphyRed', 512, 96, (g2, w, h) => calligraphy(g2, w, h, 9, '#3a1508'));

  // vending machines
  const vending = (name, body, seed) => add(name, 200, 366, (g2, w, h) => {
    const r = rng(seed);
    fill(body, w, h);
    g.fillStyle = '#f4f8ff';
    g.fillRect(12, 34, w - 24, 214);
    for (let row = 0; row < 3; row++) {
      for (let k = 0; k < 6; k++) {
        const x = 18 + k * 28, y = 42 + row * 70;
        g.fillStyle = r.pick(['#c8241c', '#1b6fc2', '#2f9a4a', '#e0a31a', '#6a3c1e', '#e8e8ea', '#d85a1e', '#222a55']);
        g.fillRect(x + 3, y + 10, 17, 40);
        g.fillRect(x + 7, y, 9, 12);
        g.fillStyle = '#eee';
        g.fillRect(x + 3, y + 24, 17, 12);
        g.fillStyle = row === 2 && k > 2 ? '#d83a2a' : '#2a62d8';
        g.fillRect(x + 4, y + 54, 15, 7);
      }
      g.fillStyle = '#b9c2cc';
      g.fillRect(12, 106 + row * 70, w - 24, 4);
    }
    drawText(g, 'DRINK', w / 2, 18, 18, { color: '#fff', weight: 0.17 });
    g.fillStyle = '#10141a';
    g.fillRect(140, 262, 40, 52);
    g.fillRect(24, 322, 120, 30);
    g.fillStyle = '#9aa4ae';
    g.fillRect(146, 268, 28, 6);
    g.fillStyle = '#31c06a';
    g.fillRect(146, 282, 28, 12);
    drawText(g, '¥130', 74, 286, 20, { color: '#fff' });
  });
  vending('vendRed', '#b61f1a', 3);
  vending('vendBlue', '#1d4f9e', 4);
  vending('vendWhite', '#c9ced6', 5);

  add('konbiniFront', 768, 256, (g2, w, h) => {
    const r = rng(11);
    fill('#fff4d8', w, h);
    for (let shelf = 0; shelf < 4; shelf++) {
      const y = 30 + shelf * 52;
      for (let x = 6; x < w - 6; x += r.range(9, 18)) {
        g.fillStyle = `hsl(${r.int(0, 360)},${r.int(40, 85)}%,${r.int(38, 72)}%)`;
        const hh = r.range(18, 38);
        g.fillRect(x, y + 40 - hh, r.range(7, 14), hh);
      }
      g.fillStyle = '#8d8472';
      g.fillRect(0, y + 40, w, 4);
    }
    // glass doors and mullions
    g.strokeStyle = '#3b4650';
    g.lineWidth = 7;
    for (let x = 0; x <= w; x += w / 6) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
    g.beginPath(); g.moveTo(w / 2, 0); g.lineTo(w / 2, h); g.stroke();
    g.fillStyle = 'rgba(30,40,60,0.18)';
    g.fillRect(w * 0.42, 70, 40, 170);
    g.beginPath(); g.arc(w * 0.42 + 20, 56, 17, 0, TAU); g.fill();
  });
  add('konbiniSign', 768, 128, (g2, w, h) => {
    fill('#f6f6f2', w, h);
    g.fillStyle = '#e46a12'; g.fillRect(0, 0, w, 20);
    g.fillStyle = '#17894a'; g.fillRect(0, 20, w, 13);
    g.fillStyle = '#e46a12'; g.fillRect(0, h - 22, w, 22);
    drawText(g, 'コンビニ', w * 0.36, 72, 56, { color: '#14603a', weight: 0.17 });
    drawText(g, '24', w * 0.82, 72, 56, { color: '#c4401a', weight: 0.19 });
  });
  board('ramen', 'ラーメン', { bg: '#a51d17', ink: '#fff2d8', w: 384, h: 96 });
  board('sake', '酒', { bg: '#f0e6cc', ink: '#161616', w: 128, h: 128, size: 0.72, frame: '#5a3a22' });
  board('tea', '茶', { bg: '#274a35', ink: '#f1ead2', w: 128, h: 128, size: 0.72 });
  board('yu', '湯', { bg: '#1d3b6e', ink: '#f3efe2', w: 192, h: 192, size: 0.7 });
  board('hotelJ', 'ホテル', { bg: '#233048', ink: '#ffe9ae', w: 288, h: 96 });
  board('izakaya', '大川本店', { bg: '#2b1d14', ink: '#f5dfae', w: 384, h: 96, size: 0.66 });
  board('rice', '米', { bg: '#e9dcc0', ink: '#1a1a1a', w: 128, h: 128, size: 0.7 });
  board('vsign1', '天中本店', { bg: '#f2ead8', ink: '#9a1d14', w: 96, h: 384, vertical: true });
  board('vsign2', 'ラーメン', { bg: '#e7b418', ink: '#20120a', w: 96, h: 384, vertical: true });
  board('vsign3', '酒米大山', { bg: '#1b2740', ink: '#f2ead8', w: 96, h: 384, vertical: true });
  board('station', 'FUJIMI', { bg: '#f7f7f4', ink: '#121212', w: 512, h: 128, frame: '#1c5bb5', size: 0.5 });
  board('stationK', '富士見山口', { bg: '#1c5bb5', ink: '#fff', w: 384, h: 80, size: 0.6 });
  add('ema', 192, 160, (g2, w, h) => {
    const r = rng(31);
    fill('#c89a5e', w, h);
    for (let i = 0; i < 60; i++) { g.strokeStyle = 'rgba(90,55,25,0.25)'; g.beginPath(); const y = r() * h; g.moveTo(0, y); g.bezierCurveTo(60, y + r.range(-4, 4), 120, y + r.range(-4, 4), w, y); g.stroke(); }
    drawText(g, '大山', 48, 80, 38, { color: '#1c1008', vertical: true });
    drawText(g, '本日', 100, 84, 30, { color: '#1c1008', vertical: true });
    drawText(g, '天中', 146, 88, 30, { color: '#8c1c12', vertical: true });
  });
  board('stele', '山川大本', { bg: '#8b867c', ink: '#2a2822', w: 96, h: 384, vertical: true });

  // Latin signage
  board('lodge', 'RIM LODGE', { bg: '#4a2f1d', ink: '#f2dfb4', w: 512, h: 128, frame: '#c9a46a' });
  board('trail', 'BRIGHT ANGEL TRAIL', { bg: '#5b3b24', ink: '#f3e6c8', w: 640, h: 96, size: 0.46 });
  board('harbour', 'HÖFN HARBOUR', { bg: '#f1efe6', ink: '#12355e', w: 512, h: 96 });
  board('viewpoint', 'FOSS VIEWPOINT', { bg: '#20262b', ink: '#fff', w: 512, h: 80 });
  board('desert', 'DESERT VIEW', { bg: '#4a2a17', ink: '#f3e6c8', w: 512, h: 80 });
  board('geysir', 'STROKKUR  ·  HOT WATER', { bg: '#f0d34a', ink: '#1a1a12', w: 512, h: 80, size: 0.48 });
  board('ring1', '1   VÍK 14   HÖFN 6', { bg: '#1c4f9e', ink: '#fff', w: 448, h: 96, size: 0.46, frame: '#fff' });
  board('cafe', 'QUAY CAFÉ', { bg: '#143d31', ink: '#f5ecd2', w: 384, h: 96 });
  board('wharf', 'WHARF 3', { bg: '#0f5a3a', ink: '#ffd23c', w: 320, h: 96 });
  board('ferryName', 'LADY WARATAH', { bg: '#f3ead0', ink: '#0e4a30', w: 512, h: 72 });
  board('circular', 'CIRCULAR QUAY', { bg: '#0f3f5c', ink: '#f4f1e4', w: 640, h: 96, size: 0.5 });
  board('milkbar', 'MILK BAR', { bg: '#b8241c', ink: '#fff2cf', w: 320, h: 80 });
  board('pub', 'THE FERRYMAN HOTEL', { bg: '#1f2d22', ink: '#e7c25a', w: 640, h: 96, size: 0.46 });
  board('bakery', 'ROCKS BAKEHOUSE', { bg: '#efe3c4', ink: '#5a2a14', w: 512, h: 80, size: 0.5 });
  board('coco', 'COCO GELADO', { bg: '#f4c11f', ink: '#1c5c2c', w: 384, h: 96 });
  board('suco', 'SUCOS & AÇAÍ', { bg: '#1f7f8c', ink: '#fff6d8', w: 384, h: 96 });
  board('hotelBR', 'HOTEL ATLÂNTICO', { bg: '#efe8d8', ink: '#6d5416', w: 640, h: 96, size: 0.5 });
  board('bondinho', 'BONDINHO  PÃO DE AÇÚCAR', { bg: '#8a1712', ink: '#fff3d6', w: 640, h: 96, size: 0.46 });
  board('padaria', 'PADARIA IPANEMA', { bg: '#f1e6cc', ink: '#7a2414', w: 448, h: 80, size: 0.5 });
  board('bar', 'BAR DO ZÉ', { bg: '#17456b', ink: '#ffe27a', w: 320, h: 80 });
  board('merc', 'MERCADINHO', { bg: '#1f6b34', ink: '#ffffff', w: 384, h: 80 });
  board('chai', 'CHAI STALL',{ bg: '#c0392b', ink: '#fff1c8', w: 320, h: 96 });
  board('masala', 'MASALA & SPICE', { bg: '#e7a11c', ink: '#4a1408', w: 448, h: 96, size: 0.5 });
  board('saree', 'SAREE HOUSE', { bg: '#a0185f', ink: '#ffe8b8', w: 384, h: 96 });
  board('sweets', 'SWEETS', { bg: '#14776a', ink: '#fff4d0', w: 288, h: 96 });
  board('cycle', 'RAJU CYCLE WORKS', { bg: '#1d4e9c', ink: '#fff', w: 512, h: 80 });
  board('bus1', '12 COPACABANA', { bg: '#101418', ink: '#ffb52a', w: 384, h: 72, weight: 0.16 });
  board('roo', 'ULURU 8', { bg: '#6a4a26', ink: '#fff', w: 288, h: 96, frame: '#fff' });
  board('safari', 'MARA SAFARI', { bg: '#4d5b32', ink: '#f2e8c4', w: 384, h: 80 });
  board('marketE', 'BAZAAR', { bg: '#1c4f63', ink: '#f0d48a', w: 320, h: 96 });
  add('roadsignRoo', 160, 160, (g2, w, h) => {
    fill('#f2bd16', w, h);
    g.strokeStyle = '#111'; g.lineWidth = 8; g.strokeRect(8, 8, w - 16, h - 16);
    g.fillStyle = '#111';
    g.beginPath();
    for (const [x, y] of [[40, 112], [62, 90], [70, 66], [90, 56], [100, 40], [112, 36], [108, 48], [122, 54], [104, 60], [100, 74], [114, 84], [104, 88], [92, 80], [88, 96], [104, 122], [118, 124], [92, 126], [74, 102], [58, 112], [30, 130]]) g.lineTo(x, y);
    g.fill();
  });
  add('solar', 128, 128, (g2, w, h) => {
    fill('#101c33', w, h);
    g.strokeStyle = '#8fa4c8'; g.lineWidth = 2;
    for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo((i * w) / 4, 0); g.lineTo((i * w) / 4, h); g.stroke(); g.beginPath(); g.moveTo(0, (i * h) / 4); g.lineTo(w, (i * h) / 4); g.stroke(); }
  });

  pack();
  const tex = new THREE.CanvasTexture(canvas);
  tex.flipY = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  return { texture: tex, rects, canvas };
}
