// Frames 520-578: golden-hour porch, a man eating a Whopper. This is an ILLUSTRATED REBUILD (an
// approximation of the live-action shot): outlines of pose, wardrobe and set were traced by hand as
// point lists; all shading is painted with gradients. Layers move on template-tracked offsets.
import * as THREE from 'three';
import { DATA } from '../core/data.js';
import { rng, noise3, track } from '../core/util.js';
import { wipeEatToPorch } from '../fx/wipes.js';
import { dirBlur, zoomBlur } from '../fx/post2d.js';
import { endStripes, creamRise, drawTrayShot } from './endcard.js';
import layers from './layers.js';
import { NOISE, CURVE } from '../core/glsl.js';
import { curveFor } from '../core/data.js';

// ---------- drawing helpers ----------
function smoothPath(g, pts, closed = true) {
  const n = pts.length;
  const at = (i) => (closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]);
  g.beginPath();
  g.moveTo(pts[0][0], pts[0][1]);
  const last = closed ? n : n - 1;
  for (let i = 0; i < last; i++) {
    const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2);
    if (p1[2] || p2[2]) { g.lineTo(p2[0], p2[1]); continue; }
    g.bezierCurveTo(p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6, p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6, p2[0], p2[1]);
  }
  if (closed) g.closePath();
}
function shape(g, pts, fill) { smoothPath(g, pts); g.fillStyle = fill; g.fill(); }
function lin(g, x0, y0, x1, y1, stops) { const gr = g.createLinearGradient(x0, y0, x1, y1); stops.forEach(([o, c]) => gr.addColorStop(o, c)); return gr; }
// soft painted light / shade, drawn inside the current clip
function soft(g, x, y, rx, ry, rgb, a, rot = 0) {
  g.save(); g.translate(x, y); g.rotate(rot); g.scale(rx, ry);
  const gr = g.createRadialGradient(0, 0, 0, 0, 0, 1);
  gr.addColorStop(0, `rgba(${rgb},${a})`); gr.addColorStop(0.6, `rgba(${rgb},${a * 0.55})`); gr.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 1, 0, Math.PI * 2); g.fill(); g.restore();
}
function clipTo(g, pts, fn) { g.save(); smoothPath(g, pts); g.clip(); fn(); g.restore(); }
function stroke(g, pts, color, width, blur = 0) {
  g.save(); if (blur) g.filter = `blur(${blur}px)`;
  smoothPath(g, pts, false); g.strokeStyle = color; g.lineWidth = width; g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke(); g.restore();
}
// speckle texture inside a shape
function speckle(g, pts, n, seed, colors, size) {
  const r = rng(seed);
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  pts.forEach(([x, y]) => { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); });
  clipTo(g, pts, () => {
    for (let i = 0; i < n; i++) {
      g.fillStyle = colors[(r() * colors.length) | 0];
      g.beginPath(); g.ellipse(x0 + r() * (x1 - x0), y0 + r() * (y1 - y0), size * (0.4 + r()), size * (0.3 + r() * 0.6), r() * 3.14, 0, 6.283); g.fill();
    }
  });
}

// ---------- background ----------
let bgCache = null;
function paintBackground() {
  const c = document.createElement('canvas'); c.width = 2200; c.height = 1300;
  const g = c.getContext('2d');
  g.translate(140, 110);
  g.fillStyle = lin(g, 0, 0, 1920, 600, [[0, '#6c6a54'], [0.45, '#6f684c'], [1, '#7c6e50']]);
  g.fillRect(-140, -110, 2200, 1300);
  const rect = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
  // sky and far trees, top left
  rect(228, -110, 270, 232, lin(g, 0, -100, 0, 120, [[0, '#b7bdbd'], [1, '#8f9a9c']]));
  soft(g, 250, 130, 150, 90, '48,56,40', 0.95); soft(g, 460, 150, 80, 60, '40,46,34', 0.9);
  // left porch pillar and siding
  rect(-140, -110, 230, 640, '#8c8670');
  rect(86, 130, 142, 400, lin(g, 86, 0, 228, 0, [[0, '#c8bc9c'], [0.5, '#b8ac8c'], [1, '#8c8268']]));
  rect(232, 190, 256, 340, '#2f2c22');
  // porch roof shadow
  rect(480, -110, 730, 120, '#211d14');
  // front wall, door and window
  rect(486, 40, 460, 500, '#7e7a5e');
  rect(650, 0, 296, 290, '#3b3524');
  rect(662, 18, 76, 250, '#8e968a'); rect(790, 6, 146, 110, '#4a3c1e'); rect(790, 140, 146, 130, '#8a8c74');
  for (const [x, y, w, h] of [[650, 0, 296, 14], [650, 190, 296, 12], [650, 268, 296, 18], [738, 0, 18, 286], [778, 0, 14, 286]]) rect(x, y, w, h, '#c2b490');
  rect(656, 244, 290, 60, '#8a5a1c');
  rect(586, -20, 66, 570, lin(g, 586, 0, 652, 0, [[0, '#d8ccaa'], [0.6, '#c6ba98'], [1, '#8c8268']]));
  rect(944, -110, 150, 640, lin(g, 944, 0, 1094, 0, [[0, '#d2c6a4'], [0.35, '#dcd0ae'], [1, '#a2987a']]));
  rect(1094, -110, 120, 640, '#3c372a');
  rect(1212, -110, 396, 650, lin(g, 1212, 0, 1600, 0, [[0, '#6e684e'], [1, '#7a7054']]));
  // chair by the door
  g.save(); g.fillStyle = '#4e3018'; g.beginPath(); g.roundRect(1486, 214, 106, 170, 16); g.fill(); g.restore();
  rect(1438, 318, 160, 20, '#33261a'); rect(1450, 438, 150, 22, '#5a3a1a'); rect(1460, 330, 16, 180, '#2e241a'); rect(1566, 330, 16, 180, '#2e241a');
  // clapboard siding on the right
  rect(1598, -110, 460, 640, '#8e8264');
  for (let y = -90; y < 520; y += 43) { rect(1598, y, 460, 5, '#5c523a'); rect(1598, y + 5, 460, 7, '#a89a78'); }
  rect(1742, -20, 220, 96, '#6e5c30'); rect(1770, 2, 170, 56, '#e0bc62');
  rect(1736, -26, 14, 110, '#2e2616');
  // people on the porch
  const person = () => {
    // standing figure in pale blue
    shape(g, [[330, 120], [372, 108], [416, 128], [442, 190], [440, 244], [478, 270], [482, 300], [440, 306], [420, 292], [428, 330], [350, 340], [300, 316], [286, 246], [296, 170]], lin(g, 290, 120, 450, 320, [[0, '#a9b0a2'], [1, '#7c8478']]));
    shape(g, [[316, 300], [420, 290], [452, 330], [470, 420], [484, 520], [452, 528], [420, 420], [404, 530], [370, 530], [366, 400], [322, 350]], '#a8a288');
    shape(g, [[322, 214], [352, 220], [388, 262], [470, 282], [480, 304], [450, 310], [370, 296], [334, 262]], '#8a5a34');
    shape(g, [[372, 62], [398, 56], [414, 76], [412, 108], [394, 122], [374, 108], [362, 88]], '#96623c');
    shape(g, [[340, 70], [356, 40], [388, 34], [402, 52], [396, 68], [370, 64], [362, 92], [346, 96]], '#221610');
    // seated woman
    shape(g, [[724, 214], [752, 202], [790, 212], [804, 250], [800, 296], [776, 270], [764, 232], [730, 236]], '#1f130c');
    shape(g, [[728, 230], [758, 224], [772, 252], [758, 282], [736, 278], [724, 254]], '#8c5430');
    shape(g, [[690, 300], [740, 282], [790, 290], [822, 330], [836, 420], [770, 440], [700, 410], [678, 350]], '#8e2818');
    shape(g, [[630, 372], [730, 380], [800, 420], [806, 470], [720, 480], [640, 440]], '#7a776a');
    shape(g, [[612, 440], [660, 436], [668, 476], [620, 482]], '#c9bfa4');
  };
  person();
  // porch floor and railing
  rect(-140, 520, 1750, 36, '#5c553e');
  const rail = lin(g, 0, 320, 0, 520, [[0, '#ddd1ae'], [1, '#bcae8c']]);
  for (let i = 0; i < 18; i++) {
    const x = 214 + i * 41.5 + (i > 8 ? 6 : 0);
    const top = 346 - (x - 100) * 0.082;
    rect(x, top, 17, 492 - top - (x - 100) * 0.012, rail);
  }
  shape(g, [[84, 334, 1], [912, 268, 1], [912, 294, 1], [84, 362, 1]], '#d8ccaa');
  shape(g, [[84, 486, 1], [912, 480, 1], [912, 506, 1], [84, 514, 1]], '#cabd9a');
  rect(190, 330, 34, 200, '#d6caa8'); rect(494, 300, 26, 216, '#d2c6a4'); rect(502, 506, 50, 40, '#b2a686');
  // porch skirt and steps
  rect(310, 540, 760, 190, lin(g, 0, 540, 0, 730, [[0, '#6e6a54'], [1, '#585440']]));
  for (let y = 566; y < 730; y += 40) rect(310, y, 760, 5, '#46422f');
  rect(1100, 530, 960, 200, '#4a4430');
  // shrubs, dry flower bed, lawn and walkway
  rect(-140, 716, 2200, 600, lin(g, 0, 716, 0, 1080, [[0, '#5a4c1e'], [0.35, '#4e4a1a'], [1, '#52471f']]));
  const r = rng(808);
  const leaves = (cx, cy, rx, ry, n, cols, s) => {
    for (let i = 0; i < n; i++) {
      const a = r() * 6.283, q = Math.sqrt(r());
      g.fillStyle = cols[(r() * cols.length) | 0];
      g.beginPath(); g.ellipse(cx + Math.cos(a) * q * rx, cy + Math.sin(a) * q * ry, s * (0.5 + r()), s * (0.3 + r() * 0.5), r() * 3.14, 0, 6.283); g.fill();
    }
  };
  leaves(120, 640, 220, 140, 900, ['#26340e', '#34460f', '#425412', '#1c260a', '#58661c'], 17);
  leaves(30, 560, 110, 70, 200, ['#34460f', '#4a5a16', '#1e2a0a'], 15);
  leaves(560, 770, 150, 80, 330, ['#8a621e', '#a87a28', '#5e4a16', '#6a5a1a'], 12);
  leaves(370, 770, 90, 60, 140, ['#7c5a1c', '#9a7226', '#4e4614'], 11);
  leaves(1790, 640, 190, 230, 700, ['#2c3c10', '#40521a', '#55661e', '#1e2c0c', '#6e7a26'], 20);
  leaves(1880, 840, 130, 140, 220, ['#40521a', '#55661e', '#2c3c10'], 22);
  leaves(260, 850, 460, 70, 700, ['#58561c', '#6a5e20', '#443e14'], 9);
  shape(g, [[-200, 1000, 1], [260, 962, 1], [668, 902, 1], [780, 912, 1], [660, 1200, 1], [-200, 1200, 1]], lin(g, 0, 900, 0, 1100, [[0, '#948462'], [1, '#7c6e54']]));
  // garden tool leaning on the right
  stroke(g, [[1612, 520], [1620, 492], [1650, 486], [1668, 506], [1670, 560]], '#9a6a22', 13);
  shape(g, [[1730, 600], [1800, 606], [1850, 636], [1846, 656], [1780, 646], [1736, 620]], '#8c5e24');
  // warm sun wash from the left
  g.globalCompositeOperation = 'soft-light';
  soft(g, 120, 220, 900, 600, '255,196,110', 0.8);
  soft(g, 1900, 900, 700, 500, '30,20,5', 0.6);
  g.globalCompositeOperation = 'source-over';
  const b = document.createElement('canvas'); b.width = c.width; b.height = c.height;
  const bg = b.getContext('2d'); bg.filter = 'blur(5.5px)'; bg.drawImage(c, 0, 0);
  return b;
}

// ---------- shirt ----------
const SHIRT = [[640, 1120], [720, 1000], [790, 900], [880, 840], [1000, 860], [1090, 800], [1170, 800], [1240, 860], [1330, 770], [1352, 640], [1346, 470], [1366, 420], [1420, 466], [1486, 544], [1590, 566], [1700, 604], [1780, 700], [1832, 766], [1884, 866], [1912, 970], [1930, 1140]];
function paintShirt(g) {
  shape(g, SHIRT, lin(g, 1100, 500, 1900, 1000, [[0, '#7e8a22'], [0.35, '#93a02a'], [0.7, '#7c8a20'], [1, '#56621a']]));
  clipTo(g, SHIRT, () => {
    soft(g, 1700, 700, 260, 200, '176,190,60', 0.55, 0.5);
    soft(g, 1560, 980, 140, 260, '45,55,10', 0.75, 0.15);
    soft(g, 880, 1030, 190, 200, '40,50,8', 0.85);
    soft(g, 1340, 900, 100, 240, '35,44,8', 0.7, -0.2);
    soft(g, 1820, 1000, 110, 190, '40,48,10', 0.65);
    soft(g, 1470, 760, 80, 220, '170,184,52', 0.5, 0.25);
    // pin stripes following the folds
    const stripes = [];
    for (let i = 0; i < 11; i++) stripes.push([[1420 + i * 54, 560 + i * 12], [1470 + i * 55, 690 + i * 10], [1486 + i * 56, 860], [1470 + i * 58, 1010], [1450 + i * 62, 1140]]);
    for (let i = 0; i < 9; i++) stripes.push([[800 + i * 54, 830 + (i % 3) * 22], [838 + i * 55, 940], [890 + i * 54, 1040], [920 + i * 56, 1140]]);
    for (const s of stripes) { stroke(g, s, 'rgba(190,206,62,0.78)', 7, 0.8); stroke(g, s.map(([x, y]) => [x + 9, y]), 'rgba(52,62,12,0.35)', 5, 2.5); }
    // folds
    for (const [pts, w] of [[[[1640, 640], [1700, 760], [1720, 900], [1700, 1080]], 28], [[[1780, 720], [1810, 860], [1880, 950]], 20], [[[1380, 880], [1440, 960], [1400, 1100]], 34]]) stroke(g, pts, 'rgba(34,42,6,0.45)', w, 14);
  });
  // collar
  const COL = [[1362, 418], [1404, 450], [1482, 546], [1502, 592], [1548, 680], [1580, 744], [1500, 786], [1408, 832], [1380, 888], [1330, 800], [1362, 700], [1372, 560], [1352, 470]];
  g.save(); g.shadowColor = 'rgba(30,38,5,0.6)'; g.shadowBlur = 22; g.shadowOffsetX = 8; g.shadowOffsetY = 12;
  shape(g, COL, lin(g, 1340, 430, 1580, 780, [[0, '#a6b232'], [0.6, '#98a52b'], [1, '#6e7c1e']]));
  g.restore();
  clipTo(g, COL, () => {
    for (let i = 0; i < 9; i++) stroke(g, [[1330, 470 + i * 44], [1430, 448 + i * 44], [1560, 450 + i * 42]], 'rgba(204,218,74,0.85)', 8, 0.7);
    soft(g, 1385, 520, 50, 110, '40,48,8', 0.5);
  });
  stroke(g, [[1482, 546], [1540, 668], [1580, 744], [1500, 786], [1408, 832]], 'rgba(190,200,80,0.7)', 4);
  // undershirt and left placket
  shape(g, [[1312, 760], [1362, 700], [1388, 880], [1340, 1000], [1330, 1140], [1190, 1140], [1150, 940], [1216, 860]], lin(g, 1150, 800, 1390, 1000, [[0, '#8c7a52'], [0.55, '#bfae82'], [1, '#6e5e3c']]));
  shape(g, [[1020, 866], [1092, 800], [1120, 830], [1150, 940], [1190, 1140], [1090, 1140], [1040, 980]], '#8f9c28');
  stroke(g, [[1096, 806], [1150, 950], [1186, 1140]], 'rgba(196,210,70,0.9)', 9, 0.6);
  g.fillStyle = '#d8cc9a'; g.beginPath(); g.ellipse(1074, 868, 9, 7, 0.5, 0, 6.283); g.fill();
  shape(g, [[1396, 836], [1410, 832], [1408, 886], [1394, 880]], '#c86a62');
}
function paintChain(g) {
  const pts = [[1108, 806], [1122, 880], [1146, 950], [1170, 1010], [1204, 1040], [1246, 1034]];
  stroke(g, pts, 'rgba(60,40,5,0.5)', 17, 2);
  for (let i = 0; i < pts.length - 1; i++) {
    for (let k = 0; k < 6; k++) {
      const t = k / 6, x = pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t, y = pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t;
      const a = Math.atan2(pts[i + 1][1] - pts[i][1], pts[i + 1][0] - pts[i][0]) + (k % 2 ? 0.7 : -0.7);
      g.save(); g.translate(x, y); g.rotate(a);
      g.strokeStyle = k % 2 ? '#e8c668' : '#b8902e'; g.lineWidth = 3.4; g.beginPath(); g.ellipse(0, 0, 8.5, 4.6, 0, 0, 6.283); g.stroke();
      g.fillStyle = 'rgba(255,244,200,0.9)'; g.fillRect(-2, -4.6, 4, 2.2); g.restore();
    }
  }
}

// ---------- head ----------
const SKIN = [[968, 136], [1000, 104], [1060, 90], [1150, 100], [1215, 140], [1270, 220], [1316, 300], [1346, 340], [1362, 404], [1352, 520], [1368, 600], [1330, 700], [1290, 830], [1190, 880], [1060, 860], [962, 800], [932, 720], [906, 620], [920, 540], [903, 458], [908, 392], [922, 318], [930, 236], [944, 180]];
const HAIR = [[945, 142], [968, 86], [1008, 46], [1066, 28], [1126, 34], [1190, 44], [1256, 74], [1308, 108], [1344, 150], [1372, 196], [1384, 244], [1380, 290], [1372, 322], [1354, 334], [1330, 322], [1306, 268], [1272, 228], [1232, 212], [1212, 192], [1198, 146], [1146, 121], [1096, 101], [1046, 95], [1000, 101], [970, 121]];
function paintHead(g, f) {
  // neck
  shape(g, [[1160, 520], [1340, 420], [1362, 560], [1356, 700], [1316, 800], [1180, 880], [1100, 760]], lin(g, 1180, 560, 1350, 760, [[0, '#7a421c'], [1, '#4e2810']]));
  shape(g, SKIN, lin(g, 920, 260, 1360, 560, [[0, '#a4622c'], [0.28, '#b06a30'], [0.62, '#955424'], [1, '#6e3a18']]));
  clipTo(g, SKIN, () => {
    soft(g, 1040, 170, 130, 70, '212,142,76', 0.75, -0.25);
    soft(g, 962, 235, 60, 90, '205,132,68', 0.5);
    soft(g, 1140, 470, 95, 70, '205,128,62', 0.7);
    soft(g, 1186, 250, 90, 120, '120,66,28', 0.5);
    soft(g, 1292, 480, 76, 170, '70,34,12', 0.5, -0.12);
    soft(g, 1005, 262, 130, 30, '60,28,10', 0.75, -0.14); // brow ridge
    soft(g, 1060, 352, 70, 56, '92,46,16', 0.55);         // under-glass shade
    soft(g, 1068, 452, 56, 70, '66,30,10', 0.55, -0.5);   // beside nose
    soft(g, 985, 505, 100, 24, '64,28,10', 0.6, 0.1);
    soft(g, 1100, 700, 190, 110, '58,28,10', 0.6);
  });
  // beard and stubble
  const BEARD = [[1262, 430], [1292, 452], [1296, 520], [1280, 580], [1250, 640], [1190, 690], [1100, 690], [1080, 640], [1150, 590], [1200, 540], [1236, 490]];
  g.save(); g.filter = 'blur(7px)'; shape(g, BEARD, 'rgba(52,24,8,0.72)'); g.restore();
  speckle(g, BEARD, 900, 31, ['rgba(26,12,4,0.8)', 'rgba(60,32,12,0.7)', 'rgba(120,74,34,0.35)'], 2.2);
  // nose
  const NOSE = [[952, 346], [978, 340], [990, 370], [1018, 404], [1048, 436], [1052, 456], [1030, 470], [1006, 468], [988, 482], [962, 480], [938, 470], [922, 450], [926, 424], [942, 392]];
  shape(g, NOSE, lin(g, 920, 350, 1050, 480, [[0, '#b46c30'], [0.55, '#a45c28'], [1, '#74401a']]));
  clipTo(g, NOSE, () => { soft(g, 962, 446, 30, 20, '226,150,80', 0.8); soft(g, 946, 396, 12, 56, '214,140,74', 0.7, 0.32); soft(g, 1038, 452, 26, 24, '70,32,12', 0.65); });
  stroke(g, [[944, 474], [962, 468], [982, 476]], 'rgba(46,18,6,0.85)', 7, 1.5);
  stroke(g, [[1030, 470], [1052, 452], [1042, 430], [1022, 428]], 'rgba(60,26,8,0.55)', 4, 1.5);
  // brow
  stroke(g, [[904, 304], [940, 282], [990, 270], [1052, 258], [1120, 266]], 'rgba(30,14,5,0.85)', 13, 2.2);
  speckle(g, [[904, 298], [960, 268], [1060, 250], [1124, 262], [1060, 272], [960, 290], [910, 314]], 160, 5, ['rgba(20,9,3,0.9)'], 2.6);
  // eyes behind the tinted lenses
  const eye = (x, y, w) => {
    shape(g, [[x - w, y], [x, y - 9], [x + w, y - 2], [x, y + 8]], '#caa678');
    g.fillStyle = '#25100a'; g.beginPath(); g.ellipse(x - 4, y - 1, 8, 8, 0, 0, 6.283); g.fill();
    stroke(g, [[x - w - 3, y], [x - 4, y - 12], [x + w + 4, y - 4]], 'rgba(26,10,4,0.9)', 5);
  };
  const lid = (x, y, w) => {
    stroke(g, [[x - w, y - 2], [x, y + 4], [x + w, y - 5]], 'rgba(30,12,4,0.9)', 5, 0.6);
    stroke(g, [[x - w + 3, y - 12], [x, y - 11], [x + w, y - 17]], 'rgba(74,34,12,0.55)', 4, 1.5);
    stroke(g, [[x - w + 4, y + 10], [x + 2, y + 15], [x + w - 4, y + 7]], 'rgba(190,118,62,0.45)', 5, 2);
  };
  lid(900, 338, 17); lid(1052, 324, 28);
  void eye;
  // mustache, lips and teeth
  stroke(g, [[932, 524], [962, 504], [994, 498], [1040, 506], [1080, 530]], 'rgba(32,14,5,0.62)', 15, 4);
  speckle(g, [[930, 522], [966, 496], [1004, 492], [1060, 510], [1082, 536], [1030, 522], [990, 516], [950, 528]], 260, 9, ['rgba(24,10,3,0.85)', 'rgba(70,40,18,0.6)'], 1.8);
  const open = 1 + 0.12 * Math.sin((f - 546) * 0.75) * (f < 552 ? 1 : 0.4);
  g.save(); g.translate(0, -6);
  const MOUTH = [[948, 532], [984, 516], [1024, 514], [1068, 530], [1092, 550], [1050, 566 + 6 * open], [990, 572 + 8 * open], [952, 556]];
  shape(g, MOUTH, '#2a0c06');
  const TEETH = [[956, 534], [986, 521], [1026, 519], [1066, 532], [1058, 546], [1016, 552], [976, 554], [958, 548]];
  shape(g, TEETH, lin(g, 956, 520, 960, 556, [[0, '#d9c49c'], [0.45, '#f0e2c2'], [1, '#b89c72']]));
  clipTo(g, TEETH, () => { for (let k = 0; k < 7; k++) stroke(g, [[976 + k * 14, 516], [973 + k * 14, 556]], 'rgba(120,90,56,0.45)', 2); });
  stroke(g, [[944, 532], [980, 510], [1000, 515], [1024, 508], [1070, 524], [1096, 552]], '#8a4426', 11, 1);
  stroke(g, [[960, 514], [996, 506], [1042, 510]], 'rgba(196,120,76,0.7)', 4, 1.5);
  g.restore();
  // ear
  const EAR = [[1285, 372], [1312, 334], [1342, 322], [1364, 338], [1374, 372], [1370, 412], [1346, 452], [1316, 466], [1298, 446], [1290, 412]];
  shape(g, EAR, lin(g, 1285, 330, 1374, 466, [[0, '#b46c32'], [1, '#7c431c']]));
  clipTo(g, EAR, () => { soft(g, 1328, 392, 22, 36, '70,28,10', 0.75, 0.25); soft(g, 1354, 344, 22, 16, '220,140,76', 0.65); });
  stroke(g, [[1304, 378], [1330, 346], [1352, 352], [1354, 384], [1338, 404], [1334, 430], [1316, 440]], 'rgba(214,138,76,0.7)', 6, 1.2);
  // hair: base mass, tight curls, faded temple
  const FADE = [[1198, 150], [1236, 214], [1276, 232], [1308, 272], [1330, 324], [1296, 346], [1262, 330], [1228, 270], [1196, 210]];
  g.save(); g.filter = 'blur(10px)'; shape(g, FADE, 'rgba(40,20,8,0.82)'); g.restore();
  speckle(g, FADE, 700, 77, ['rgba(24,11,4,0.8)', 'rgba(90,50,22,0.45)'], 2.4);
  shape(g, HAIR, '#1d0f07');
  const r = rng(515);
  for (let i = 0; i < 2600; i++) {
    const t = (r() * HAIR.length) | 0;
    const a = HAIR[t], b = HAIR[(t + 1) % HAIR.length], c = HAIR[(r() * HAIR.length) | 0];
    let u = r(), v = r(); if (u + v > 1) { u = 1 - u; v = 1 - v; }
    const x = a[0] + (b[0] - a[0]) * u + (c[0] - a[0]) * v * (i < 1500 ? 0.25 : 0.9), y = a[1] + (b[1] - a[1]) * u + (c[1] - a[1]) * v * (i < 1500 ? 0.25 : 0.9);
    if (i >= 1500 && !inPoly(HAIR, x, y)) continue;
    const lit = Math.max(0, 1 - Math.hypot(x - 1060, y - 40) / 330);
    g.strokeStyle = r() < 0.32 ? `rgba(${106 + lit * 80},${62 + lit * 42},${30 + lit * 20},0.75)` : 'rgba(14,7,3,0.85)';
    g.lineWidth = 2 + r() * 1.8;
    g.beginPath(); g.arc(x, y, 3 + r() * 4, r() * 6.28, r() * 6.28 + 3.6); g.stroke();
  }
  paintGlasses(g);
}
function inPoly(p, x, y) {
  let c = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > y !== p[j][1] > y && x < ((p[j][0] - p[i][0]) * (y - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) c = !c;
  return c;
}
const LENS_R = [[988, 322], [1002, 292], [1032, 266], [1075, 256], [1112, 260], [1131, 283], [1136, 320], [1130, 362], [1112, 394], [1082, 418], [1046, 421], [1018, 402], [996, 372]];
const LENS_L = [[831, 352], [846, 318], [882, 298], [925, 296], [950, 311], [946, 346], [930, 392], [914, 434], [886, 456], [856, 450], [837, 416], [830, 386]];
function paintGlasses(g) {
  for (const [lens, stops] of [[LENS_R, [[0, 'rgba(190,146,10,0.74)'], [0.5, 'rgba(196,112,4,0.74)'], [1, 'rgba(156,68,0,0.8)']]], [LENS_L, [[0, 'rgba(176,150,8,0.76)'], [0.55, 'rgba(216,178,4,0.82)'], [1, 'rgba(150,108,0,0.8)']]]]) {
    const xs = lens.map((p) => p[0]), ys = lens.map((p) => p[1]);
    shape(g, lens, lin(g, Math.min(...xs), Math.min(...ys), Math.min(...xs) + 50, Math.max(...ys), stops));
    clipTo(g, lens, () => {
      soft(g, Math.min(...xs) + 40, Math.min(...ys) + 40, 52, 24, '255,226,140', 0.42, -0.5);
      stroke(g, [[Math.min(...xs), Math.max(...ys) - 70], [Math.max(...xs), Math.min(...ys) + 90]], 'rgba(255,236,190,0.16)', 14, 4);
    });
    smoothPath(g, lens); g.strokeStyle = '#4a2008'; g.lineWidth = 8; g.stroke();
    smoothPath(g, lens); g.strokeStyle = 'rgba(214,140,60,0.8)'; g.lineWidth = 2.2; g.stroke();
  }
  stroke(g, [[944, 308], [966, 300], [996, 296]], '#d8b060', 6);
  stroke(g, [[918, 294], [962, 282], [1008, 270]], '#3a1806', 9);
  stroke(g, [[1131, 288], [1156, 292], [1208, 303]], '#c89c4c', 12);
  for (let i = 0; i < 8; i++) stroke(g, [[1146 + i * 8, 285 + i * 2], [1141 + i * 8, 297 + i * 2]], '#5a3410', 3);
  stroke(g, [[1134, 328], [1170, 322], [1230, 322], [1308, 338]], '#a87a34', 4.5);
  stroke(g, [[1068, 334], [1178, 326]], 'rgba(92,36,8,0.8)', 8, 1.2);
}

// ---------- hands and burger ----------
function skinShape(g, pts, light, dark, from, to) { shape(g, pts, lin(g, from[0], from[1], to[0], to[1], [[0, light], [1, dark]])); }
function finger(g, path, w, light = '#ad6a30', dark = '#6c3815') {
  // one finger: a tapered capsule with a lit top edge, shaded underside, knuckle creases and a nail
  const n = path.length;
  g.save(); g.shadowColor = 'rgba(48,18,4,0.42)'; g.shadowBlur = 16; g.shadowOffsetY = 8;
  stroke(g, path, '#8a4e22', w);
  g.restore();
  stroke(g, path.map(([x, y]) => [x, y - w * 0.08]), light, w * 0.74, 7);
  stroke(g, path.map(([x, y]) => [x, y - w * 0.24]), 'rgba(214,150,90,0.34)', w * 0.22, 6);
  void dark;
  for (let k = 1; k < n - 1; k++) stroke(g, [[path[k][0] - 6, path[k][1] - w * 0.28], [path[k][0] + 3, path[k][1]], [path[k][0] - 2, path[k][1] + w * 0.26]], 'rgba(82,38,14,0.45)', 3, 1);
  const [ax, ay] = path[0], [bx, by] = path[1];
  const ang = Math.atan2(by - ay, bx - ax);
  g.save(); g.translate(ax + Math.cos(ang) * w * 0.06, ay + Math.sin(ang) * w * 0.06 - w * 0.1); g.rotate(ang);
  g.fillStyle = '#c28a62'; g.beginPath(); g.ellipse(w * 0.16, 0, w * 0.38, w * 0.21, 0, 0, 6.283); g.fill();
  g.fillStyle = 'rgba(240,206,170,0.6)'; g.beginPath(); g.ellipse(w * 0.1, -w * 0.06, w * 0.22, w * 0.06, 0, 0, 6.283); g.fill();
  g.restore();
}
function paintBurger(g) {
  const BASE = [[826, 770], [900, 842], [970, 880], [1030, 856], [1080, 812], [1104, 760], [1080, 744], [1010, 800], [920, 826]];
  skinShape(g, BASE, '#b4702a', '#5e300c', [900, 780], [1060, 880]);
  const PATTY = [[828, 756], [870, 800], [930, 826], [1000, 796], [1060, 742], [1096, 752], [1060, 806], [1000, 846], [920, 858], [852, 836], [832, 800]];
  shape(g, PATTY, lin(g, 880, 750, 960, 860, [[0, '#5e2a0c'], [1, '#2c1204']]));
  speckle(g, PATTY, 500, 21, ['rgba(20,8,2,0.8)', 'rgba(150,82,36,0.7)', 'rgba(220,160,100,0.35)'], 3.2);
  shape(g, [[880, 802], [930, 784], [990, 776], [1000, 810], [960, 838], [900, 842], [868, 826]], lin(g, 880, 780, 990, 840, [[0, '#8c8216'], [1, '#585004']]));
  for (let i = 0; i < 7; i++) stroke(g, [[884 + i * 17, 838 - i * 3], [906 + i * 15, 786]], 'rgba(190,176,60,0.55)', 4, 1);
  stroke(g, [[846, 786], [890, 806], [940, 790], [1000, 774], [1060, 742]], '#8e1c06', 22, 2);
  shape(g, [[930, 740], [990, 720], [1056, 716], [1078, 734], [1040, 760], [972, 764], [930, 756]], lin(g, 940, 716, 1070, 760, [[0, '#c63a10'], [1, '#6e1604']]));
  stroke(g, [[806, 760], [826, 790], [870, 800], [905, 786], [912, 760]], '#d9ceac', 17);
  stroke(g, [[872, 794], [890, 820], [938, 812], [974, 782], [978, 764]], '#e4dab8', 19);
  stroke(g, [[874, 790], [893, 812], [934, 806], [966, 780]], 'rgba(255,248,225,0.8)', 6, 1.5);
  const LET = [[794, 716], [820, 710], [840, 726], [868, 720], [884, 742], [912, 730], [930, 746], [962, 736], [958, 758], [920, 768], [912, 794], [888, 772], [866, 790], [852, 772], [826, 784], [808, 760], [796, 740]];
  shape(g, LET, lin(g, 800, 710, 920, 790, [[0, '#b4ba38'], [1, '#5c6c10']]));
  speckle(g, LET, 120, 12, ['rgba(214,220,110,0.7)', 'rgba(60,78,8,0.6)'], 5);
  stroke(g, [[818, 736], [850, 752], [884, 756], [924, 750], [962, 738], [1010, 722]], 'rgba(232,224,196,0.92)', 12, 1.6);
  const BUN = [[834, 700], [850, 650], [878, 610], [906, 572], [950, 552], [1000, 545], [1030, 560], [1060, 600], [1070, 660], [1050, 706], [1000, 728], [940, 744], [880, 748], [842, 730]];
  shape(g, BUN, lin(g, 860, 560, 1040, 740, [[0, '#d79740'], [0.45, '#c07a26'], [1, '#82460e']]));
  clipTo(g, BUN, () => { soft(g, 906, 640, 66, 44, '255,214,140', 0.7, -0.7); soft(g, 1030, 700, 90, 70, '84,40,8', 0.7); soft(g, 880, 742, 90, 18, '236,200,140', 0.65, 0.1); });
  const r = rng(99);
  clipTo(g, BUN, () => {
    for (let i = 0; i < 70; i++) {
      const x = 840 + r() * 200, y = 550 + r() * 170, a = -0.8 + r() * 0.9;
      g.fillStyle = 'rgba(90,44,8,0.45)'; g.beginPath(); g.ellipse(x + 1.5, y + 2, 5.6, 2.9, a, 0, 6.283); g.fill();
      g.fillStyle = r() < 0.5 ? '#f6e3b4' : '#e8cd92'; g.beginPath(); g.ellipse(x, y, 6.2, 3.2, a, 0, 6.283); g.fill();
    }
  });
}
function paintLeftHand(g) {
  // forearm, palm and thumb
  const ARM = [[640, 1160], [652, 1000], [668, 905], [690, 840], [672, 762], [672, 700], [694, 652], [738, 596], [780, 564], [820, 566], [806, 620], [790, 700], [820, 760], [858, 800], [880, 842], [842, 850], [806, 886], [800, 940], [790, 1160]];
  skinShape(g, ARM, '#a9662d', '#5c2f10', [680, 640], [830, 960]);
  clipTo(g, ARM, () => {
    soft(g, 700, 760, 40, 130, '216,146,82', 0.65, 0.1); soft(g, 806, 800, 50, 130, '60,26,8', 0.7); soft(g, 722, 1000, 52, 150, '70,36,14', 0.5);
    const r = rng(4);
    for (let i = 0; i < 90; i++) { g.strokeStyle = `rgba(52,34,18,${0.1 + r() * 0.2})`; g.lineWidth = 2 + r() * 3; g.beginPath(); g.arc(660 + r() * 130, 930 + r() * 170, 6 + r() * 16, r() * 6, r() * 6 + 2); g.stroke(); }
  });
  finger(g, [[934, 556], [890, 558], [836, 578], [776, 602]], 38);
  finger(g, [[882, 602], [836, 594], [776, 604], [718, 652]], 48);
  finger(g, [[852, 646], [806, 636], [744, 645], [696, 696]], 50);
  finger(g, [[836, 690], [790, 678], [726, 684], [690, 724]], 46);
}
function paintRightHand(g) {
  const ARM = [[1292, 1160], [1236, 1030], [1190, 940], [1136, 860], [1100, 780], [1070, 726], [1060, 660], [1042, 604], [1090, 560], [1140, 556], [1196, 582], [1250, 622], [1284, 676], [1290, 750], [1306, 830], [1340, 900], [1384, 976], [1424, 1070], [1440, 1160]];
  skinShape(g, ARM, '#a8642b', '#5c2e0f', [1090, 600], [1340, 1020]);
  clipTo(g, ARM, () => {
    soft(g, 1170, 640, 110, 70, '218,146,80', 0.7, 0.4); soft(g, 1200, 860, 46, 190, '210,138,74', 0.45, -0.45);
    soft(g, 1330, 960, 52, 190, '58,24,6', 0.75, -0.45); soft(g, 1096, 770, 36, 90, '62,26,8', 0.65, -0.4);
    stroke(g, [[1140, 760], [1180, 820], [1210, 900]], 'rgba(96,46,18,0.35)', 6, 3);
  });
  finger(g, [[974, 544], [1014, 538], [1078, 548], [1140, 590]], 36);
  finger(g, [[968, 598], [1024, 582], [1098, 572], [1180, 612]], 44);
  finger(g, [[944, 632], [1000, 618], [1076, 618], [1180, 650]], 46);
  finger(g, [[956, 680], [1008, 668], [1078, 680], [1162, 718], [1226, 758]], 50);
}

let cache = null;
function layersCanvas() {
  if (cache) return cache;
  const mk = () => { const c = document.createElement('canvas'); c.width = 2200; c.height = 1400; const g = c.getContext('2d'); g.translate(140, 110); return [c, g]; };
  const [sc, sg] = mk(); paintShirt(sg); paintChain(sg);
  const [bc, bg] = mk(); paintBurger(bg); paintLeftHand(bg); paintRightHand(bg);
  const [hc, hg] = mk(); paintHead(hg, 546);
  // video softness is baked into each layer once
  const soften = (src) => { const c = document.createElement('canvas'); c.width = src.width; c.height = src.height; const q = c.getContext('2d'); q.filter = 'blur(0.8px)'; q.drawImage(src, 0, 0); return c; };
  cache = { bg: paintBackground(), shirt: soften(sc), hands: soften(bc), head: soften(hc) };
  return cache;
}

const GRADE = /* glsl */`
${NOISE}
${CURVE}
uniform float uFrame;
void main(){
  vec2 uv = gl_FragCoord.xy/uRes;
  vec3 c = texture(t, uv).rgb;
  // filmic warmth, gentle halation, vignette and grain
  vec3 b = vec3(0.0);
  for(int i=0;i<12;i++){ float a = float(i)*0.5236; b += max(texture(t, uv + vec2(cos(a),sin(a))*vec2(16.0)/uRes).rgb - 0.62, 0.0); }
  c += b/12.0*vec3(0.34,0.22,0.08);
  c = (c - 0.5)*1.04 + 0.5;
  c *= vec3(1.02, 0.99, 0.92);
  c = mix(c, vec3(0.16,0.12,0.05), 0.035);
  float v = length((uv - 0.5)*vec2(1.5,1.1));
  c *= 1.0 - 0.2*smoothstep(0.45, 1.05, v);
  c += (h12(gl_FragCoord.xy + uFrame*7.0) - 0.5)*0.035;
  outColor = vec4(shotCurve(clamp(c,0.0,1.0)), 1.0);
}`;

const offs = (name, f) => {
  const m = DATA.man[name];
  const v = m[String(Math.max(528, Math.min(571, f)))] || m['546'];
  if (f < 528) { const k = 528 - f; const a = m['528'], b = m['529']; return [a[0] - (b[0] - a[0]) * k * 0.6, a[1] - (b[1] - a[1]) * k * 0.6]; }
  return v;
};

function drawScene(E, g, f) {
  const L = layersCanvas();
  const [bx, by] = offs('bg', f), [hx, hy] = offs('head', f), [mx, my] = offs('hands', f), [sx, sy] = offs('shirt', f);
  const { c: scene, g: s } = E.layer('porchScene');
  // slow push towards the end of the shot
  const z = track([[546, 1.0], [560, 1.01], [567, 1.025], [571, 1.07]], f);
  s.setTransform(z, 0, 0, z, 960 * (1 - z), 560 * (1 - z));
  s.drawImage(L.bg, -140 + bx, -110 + by);
  s.save();
  s.drawImage(L.shirt, -140 + sx, -110 + sy);
  s.save();
  // head: follows its own track and tips a little as he leans into the bite
  const tip = track([[528, 0.02], [540, -0.012], [548, 0.0], [560, 0.025], [571, 0.02]], f);
  s.translate(1140 + hx, 360 + hy); s.rotate(tip); s.translate(-1140, -360);
  s.drawImage(L.head, -140, -110);
  s.restore();
  s.drawImage(L.hands, -140 + mx, -110 + my + 22);
  s.restore();
  g.drawImage(scene, 0, 0);
  E.fxPass(g, E.stage, GRADE, { uFrame: f, uLut: curveFor(f) }, 'porchGrade');
}

export default {
  id: 'porch',
  async render(f, E, g) {
    if (f <= 522) {
      await layers.render(Math.min(f, 519), E, g);
      wipeEatToPorch(g, f);
      return;
    }
    drawScene(E, g, Math.min(f, 571));
    if (f === 570) dirBlur(E, g, 0, 14);
    if (f === 571) { dirBlur(E, g, 4, 40); creamRise(E, g, f); }
    if (f >= 572) {
      const lift = track([[571, 0], [572, 130], [573, 265], [574, 385], [575, 520], [576, 610], [577, 660], [578, 700]], f);
      const { c, g: lg } = E.layer('porchTilt');
      lg.drawImage(E.stage, 0, 0);
      g.drawImage(c, 0, -lift);
      g.drawImage(c, 0, 760, 1920, 320, 0, 1080 - lift, 1920, 320 + lift);
      dirBlur(E, g, 5, track([[572, 60], [573, 105], [574, 100], [575, 80], [576, 60], [578, 46]], f));
      creamRise(E, g, f);
    }
    if (f >= 565) endStripes(g, f);
    if (f >= 576) drawTrayShot(E, g, f);
    if (f <= 549) wipeEatToPorch(g, f);
  },
};
export { THREE, noise3 };
