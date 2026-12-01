// Retro stripe graphics: crown-tipped stripes ("road" shapes), wipes and the gold foil texture.
import { rng, clamp } from '../core/util.js';

export const C = {
  maroon: '#371a15', brown: '#4f2314', brick: '#b01d15', red: '#d82301', orange: '#ff8733', amber: '#ffaa00', yellow: '#ffc941', cream: '#f5ebde',
};

// Crown tip for a stripe of width w whose apex is at (cx, topY), pointing up.
// Proportions traced from a 243 px wide stripe. Returns the shoulder height (relative to topY).
export function capSubpath(p, cx, topY, w, sq = 1) {
  const k = w / 243;
  const X = (dx) => cx + dx * k, Y = (dy) => topY + dy * k * sq;
  p.moveTo(X(-121.5), Y(222));
  p.bezierCurveTo(X(-92), Y(204), X(-52), Y(178), X(-43), Y(150));
  p.bezierCurveTo(X(-40), Y(141), X(-40), Y(136), X(-41), Y(132));
  p.bezierCurveTo(X(-58), Y(135), X(-71), Y(122), X(-71), Y(100));
  p.bezierCurveTo(X(-71), Y(78), X(-55), Y(65), X(-34), Y(66));
  p.bezierCurveTo(X(-40), Y(57), X(-42), Y(50), X(-42), Y(41));
  p.bezierCurveTo(X(-42), Y(17), X(-23), Y(0), X(0), Y(0));
  p.bezierCurveTo(X(23), Y(0), X(42), Y(17), X(42), Y(41));
  p.bezierCurveTo(X(42), Y(50), X(40), Y(57), X(34), Y(66));
  p.bezierCurveTo(X(55), Y(65), X(73), Y(78), X(73), Y(100));
  p.bezierCurveTo(X(73), Y(122), X(60), Y(135), X(43), Y(132));
  p.bezierCurveTo(X(42), Y(136), X(42), Y(141), X(45), Y(150));
  p.bezierCurveTo(X(54), Y(178), X(94), Y(204), X(121.5), Y(222));
  return 222 * k * sq;
}

const interp = (pts, y) => {
  if (y <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) {
    if (y <= pts[i][0]) { const [y0, x0] = pts[i - 1], [y1, x1] = pts[i]; return x0 + ((x1 - x0) * (y - y0)) / (y1 - y0); }
  }
  return pts[pts.length - 1][1];
};

// A vertical stripe between boundary curves L and R ([[y, x], ...]), visible from `top` (cap apex)
// down to `bottom`. cap=false gives a straight cut at the top.
export function roadStripe(g, L, R, top, bottom, fill, { cap = true, sq = 1, capW = 0, capX = null } = {}) {
  if (bottom <= top) return;
  const xl = interp(L, Math.max(top + 100, 0)), xr = interp(R, Math.max(top + 100, 0));
  const w = capW || xr - xl, cx = capX ?? (xl + xr) / 2;
  const p = new Path2D();
  let sh = top;
  if (cap && top > -w) sh = top + capSubpath(p, cx, top, w + 1, sq);
  else { p.moveTo(xl - 0.5, top); p.lineTo(xr + 0.5, top); }
  const ys = [];
  for (let y = sh; y < 1100; y += 10) ys.push(y);
  ys.push(1100);
  for (const y of ys) p.lineTo(interp(R, y) + 0.6, y);
  for (let i = ys.length - 1; i >= 0; i--) p.lineTo(interp(L, ys[i]) - 0.6, ys[i]);
  p.closePath();
  g.save();
  g.beginPath(); g.rect(-200, -200, 2320, bottom + 200); g.clip();
  g.fillStyle = fill; g.fill(p);
  g.restore();
}

// boundaries of the eight-colour wipe (measured)
const curve = (a) => a.map(([y, x]) => [y, x]);
export const RAIN_B = [
  curve([[0, -14], [1100, -14]]),
  curve([[690, 233], [750, 224], [780, 212], [810, 197], [840, 176], [870, 145], [900, 106], [930, 52], [960, -10], [990, -80], [1100, -330]]),
  curve([[690, 473], [750, 468], [780, 461], [810, 452], [840, 440], [870, 421], [900, 395], [930, 364], [960, 318], [990, 268], [1020, 200], [1050, 120], [1080, 43], [1100, 0]]),
  curve([[720, 715], [780, 711], [840, 704], [900, 690], [930, 679], [960, 664], [990, 649], [1020, 624], [1050, 598], [1080, 576], [1100, 560]]),
  curve([[0, 960], [1100, 960]]),
  curve([[720, 1204], [780, 1207], [840, 1216], [900, 1229], [930, 1238], [960, 1255], [990, 1270], [1020, 1294], [1050, 1322], [1080, 1344], [1100, 1362]]),
  curve([[690, 1444], [750, 1451], [780, 1457], [810, 1468], [840, 1480], [870, 1497], [900, 1522], [930, 1554], [960, 1603], [990, 1650], [1020, 1726], [1050, 1808], [1080, 1889], [1100, 1950]]),
  curve([[690, 1685], [750, 1696], [780, 1706], [810, 1723], [840, 1744], [870, 1774], [900, 1815], [930, 1869], [960, 1925], [1100, 2150]]),
  curve([[0, 1928], [600, 1932], [700, 1960], [1100, 2400]]),
];
export const RAIN_COLORS = [C.maroon, C.brown, C.brick, C.red, C.orange, C.amber, C.yellow, C.cream];

// the three-stripe "road" behind the first WHOPPER tray
export const ROAD_B = [
  [[0, 762], [780, 762], [850, 668], [870, 625], [910, 575], [950, 520], [1000, 440], [1040, 346], [1100, 235]],
  [[0, 893], [780, 892], [870, 868], [950, 855], [1000, 846], [1040, 831], [1100, 810]],
  [[0, 1025], [780, 1026], [870, 1047], [950, 1062], [1000, 1075], [1040, 1089], [1100, 1112]],
  [[0, 1158], [780, 1158], [850, 1235], [870, 1272], [950, 1380], [1000, 1470], [1040, 1600], [1100, 1730]],
];
// the four-stripe road that leads to the final tray
export const END_B = [
  [[0, 697], [780, 697], [880, 660], [940, 560], [1000, 393], [1040, 280], [1075, 166], [1100, 90]],
  [[0, 829], [830, 829], [900, 800], [950, 740], [1000, 639], [1040, 545], [1075, 464], [1100, 405]],
  [[0, 961], [900, 961], [950, 935], [1000, 873], [1040, 828], [1075, 779], [1100, 745]],
  [[0, 1093], [950, 1093], [1000, 1075], [1040, 1063], [1075, 1054], [1100, 1047]],
  [[0, 1219], [900, 1219], [1000, 1227], [1075, 1234], [1100, 1237]],
];

let gold = null;
export function goldPattern(g) {
  if (!gold) {
    const c = document.createElement('canvas'); c.width = 520; c.height = 1100;
    const q = c.getContext('2d');
    q.fillStyle = '#dfab45'; q.fillRect(0, 0, c.width, c.height);
    const r = rng(77);
    const cols = ['#f6ce63', '#c8902e', '#e9b94f', '#b78326', '#f9dd86', '#d29c38'];
    for (let i = 0; i < 9000; i++) {
      const x = r() * c.width, y = r() * c.height, rx = 2 + r() * r() * 16, ry = rx * (0.3 + r() * 0.5);
      q.globalAlpha = 0.18 + r() * 0.4;
      q.fillStyle = cols[(r() * cols.length) | 0];
      q.beginPath(); q.ellipse(x, y, rx, ry, (r() - 0.5) * 1.4, 0, Math.PI * 2); q.fill();
    }
    q.globalAlpha = 1;
    for (let i = 0; i < 26000; i++) {
      q.fillStyle = r() > 0.5 ? 'rgba(255,238,170,0.35)' : 'rgba(120,80,20,0.25)';
      q.fillRect(r() * c.width, r() * c.height, 1 + r() * 2, 1 + r() * 2);
    }
    gold = c;
  }
  return g.createPattern(gold, 'repeat');
}

// Bands that slide horizontally (three wide stripes with crown tips pointing right).
export function sideStripe(g, y0, h, x0, x1, fill, capRight) {
  if (x1 <= x0) return;
  g.save();
  g.fillStyle = fill;
  if (capRight && x1 < 1920 + h * 1.4) {
    // rotate the upward cap: apex at x1, axis along +x
    const p = new Path2D();
    const sh = capSubpath(p, 0, 0, h + 1);
    p.lineTo((h + 1) / 2, 6000); p.lineTo(-(h + 1) / 2, 6000); p.closePath();
    g.beginPath(); g.rect(x0, y0 - 1, 2400, h + 2); g.clip();
    g.translate(x1, y0 + h / 2);
    g.rotate(Math.PI / 2);
    g.fill(p);
    void sh;
  } else g.fillRect(x0, y0 - 0.5, Math.min(x1, 1925) - x0, h + 1);
  g.restore();
}

// frames 233-246: three bands sweep in from the left behind crown tips, then clear to the right
const ACROSS_OUT = { 241: [251, 72, -10], 242: [592, 413, 231], 243: [931, 752, 571], 244: [1271, 1093, 912], 245: [1612, 1432, 1252], 246: [1952, 1773, 1592] };
export function wipeAcross(g, f) {
  if (f < 234 || f > 246) return;
  const rows = [[0, 361, C.brown], [361, 361, C.red], [722, 359, C.cream]];
  rows.forEach(([y, h, col], i) => {
    if (f <= 239) sideStripe(g, y, h, -10, 325 + (f - 234) * 340 + (f === 239 ? 40 : 0), col, true);
    else if (f === 240) sideStripe(g, y, h, -10, 2600, col, false);
    else sideStripe(g, y, h, ACROSS_OUT[f][i], 1930, col, false);
  });
}

export { clamp };
