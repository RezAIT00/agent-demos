// title.js : the end card. No font is used for the title; every stroke is
// painted with a pressure-sensitive brush.
'use strict';

const TITLE = newCanvas(760, 900);
let titleReady = false;
// kind: h = even stroke with pressed ends, s = sweeping flick, p = swelling press, v = hooked
const KANJI_ICHI = [['h', 76, [[-182, 20], [-96, 6], [20, -6], [178, -22]]]];
const KANJI_GEKI = [
  ['h', 21, [[-150, -158], [-84, -164], [-12, -170]]],
  ['h', 21, [[-142, -130], [-138, -92], [-134, -50]]],
  ['h', 21, [[-142, -128], [-84, -132], [-24, -138, 1], [-28, -96], [-32, -52]]],
  ['h', 17, [[-136, -91], [-84, -93], [-32, -96]]],
  ['h', 18, [[-136, -52], [-84, -54], [-32, -58]]],
  ['h', 24, [[-178, -12], [-84, -18], [10, -24]]],
  ['h', 27, [[-82, -198], [-83, -92], [-86, 38]]],
  ['s', 24, [[66, -178], [64, -132], [50, -106], [24, -86]]],
  ['h', 21, [[66, -170], [100, -173], [130, -176, 1], [128, -120], [142, -106], [160, -106], [168, -128, 1]]],
  ['s', 22, [[42, -66], [88, -69], [136, -74, 1], [112, -24], [78, 10], [32, 38]]],
  ['p', 31, [[56, -48], [84, -16], [124, 14], [182, 32]]],
  ['s', 27, [[78, 50], [34, 68], [-24, 78], [-96, 86]]],
  ['h', 25, [[-122, 118], [-4, 110], [112, 101]]],
  ['h', 29, [[-176, 162], [-6, 150], [174, 138]]],
  ['v', 31, [[-8, 74], [12, 112], [16, 166], [6, 210], [-18, 214], [-60, 190, 1]]]
];
function brushStroke(c, kind, w, pts, grow, color) {
  const line = sample(pts, false, 22), n = line.length, L = [], R = [];
  for (let i = 0; i < n; i++) {
    const a = line[Math.max(0, i - 1)], b = line[Math.min(n - 1, i + 1)];
    let tx = b[0] - a[0], ty = b[1] - a[1];
    const d = Math.hypot(tx, ty) || 1; tx /= d; ty /= d;
    const u = i / (n - 1);
    let k = kind === 'h' ? .86 + .34 * Math.pow(Math.abs(u - .46) * 2, 3)
      : kind === 's' ? 1.22 * Math.pow(1 - u * .93, .72)
      : kind === 'p' ? (u < .76 ? .34 + 1.25 * u : 1.29 * Math.pow(Math.max(0, 1 - (u - .76) / .24), .8) + .06)
      : (u < .7 ? .95 + .12 * u : 1.03 * Math.max(0, 1 - (u - .7) / .3) + .08);
    k *= 1 + noise1(i * .23, w) * .07;
    const hw = (w * k + grow) * .5;
    L.push([line[i][0] - ty * hw, line[i][1] + tx * hw]);
    R.push([line[i][0] + ty * hw, line[i][1] - tx * hw]);
  }
  c.fillStyle = color;
  c.fill(poly(L.concat(R.reverse())));
  // where the brush lands and lifts, the ink pools
  const cap = (i, k, ang) => {
    c.beginPath(); c.ellipse(line[i][0], line[i][1], (w * k + grow) * .62, (w * k + grow) * .47, ang, 0, TAU); c.fill();
  };
  const dir = (i, j) => Math.atan2(line[j][1] - line[i][1], line[j][0] - line[i][0]);
  if (kind !== 'p') cap(1, kind === 'h' ? .98 : 1.04, dir(0, 3) + .75);
  if (kind === 'h') cap(n - 2, 1.04, dir(n - 4, n - 1) + .75);
}
function prepareTitle() {
  if (titleReady) return;
  const c = TITLE.getContext('2d');
  const chars = [[KANJI_ICHI, 380, 190, 1.06], [KANJI_GEKI, 382, 502, 1.02]];
  for (const [grow, color] of [[24, '#17040e'], [0, '#fff5e2']]) {
    for (const [strokes, ox, oy, sc] of chars) {
      c.save(); c.translate(ox, oy); c.scale(sc, sc);
      for (const [kind, w, pts] of strokes) brushStroke(c, kind, w, pts, grow, color);
      c.restore();
    }
  }
  // dry brush: a few hairline gaps where the bristles ran out of ink
  c.globalCompositeOperation = 'source-atop';
  const r = rng(1234);
  for (const [strokes, ox, oy, sc] of chars) {
    for (const [kind, w, pts] of strokes) {
      const line = sample(pts, false, 22);
      const count = (kind === 'h' && w < 40 ? 2 : 4) + (w > 40 ? 14 : 0);
      for (let i = 0; i < count; i++) {
        const off = (r() - .5) * w * .72, from = Math.floor(line.length * (kind === 'h' ? .3 + r() * .35 : .4 + r() * .3));
        const bit = line.slice(from, Math.min(line.length, from + 14 + Math.floor(r() * 30))).map(([a, b]) => [ox + a * sc, oy + (b + off) * sc]);
        brush(c, bit, .8 + r() * (w > 40 ? 3.2 : 1.6), 'rgba(122,64,70,.62)', .35, .45);
      }
    }
  }
  titleReady = true;
}
function drawTitle(g, f0) {
  const k = g.f - f0;
  if (k < 0) return;
  prepareTitle();
  const x = g.x, cx = 1456, cy = 502;
  const s = 1 + .85 * Math.pow(1 - clamp(k / 5), 2.2);
  x.save();
  // one loaded swipe of crimson behind the characters
  const grow = E.out5(inv(0, 8, k));
  const sw = sample([[cx + 62, 168], [cx - 18, 340], [cx + 14, 560], [cx - 46, 776]], false, 30);
  const swipe = sw.slice(0, Math.max(3, Math.floor(sw.length * grow)));
  brush(x, swipe, 344, 'rgba(112,6,34,.84)', .13, .3, .12, 4);
  for (let i = 0; i < 15; i++) {
    const off = (i - 7) * 25 + hs(i * 3) * 9;
    brush(x, swipe.map(([a, b]) => [a + off, b + hs(i * 7) * 46]), 6 + hash(i) * 17, i % 3 === 0 ? 'rgba(34,0,14,.55)' : 'rgba(150,12,40,.7)', .12, .4, .2, i + 9);
  }
  const fl = rng(303);
  x.fillStyle = 'rgba(112,6,32,.8)';
  for (let i = 0; i < 40 * grow; i++) {
    const a = fl() * TAU, d = 190 + fl() * 230, sz = 1.5 + fl() * fl() * 7;
    x.beginPath(); x.ellipse(cx + Math.cos(a) * d * .8, cy + Math.sin(a) * d, sz * 1.6, sz * .8, a, 0, TAU); x.fill();
  }
  x.restore();
  x.save();
  x.translate(cx, cy); x.scale(s, s); x.rotate(-.015 * (s - 1));
  x.globalAlpha = clamp(k / 2);
  x.shadowColor = 'rgba(30,0,16,.75)'; x.shadowBlur = 26; x.shadowOffsetY = 10;
  x.drawImage(TITLE, -380, -380);
  x.restore();
  // the glow layer must not bleed through the lettering
  g.e.save(); g.e.translate(cx, cy); g.e.scale(s, s); g.e.globalCompositeOperation = 'destination-out';
  g.e.globalAlpha = clamp(k / 2) * .8; g.e.drawImage(TITLE, -380, -380); g.e.restore();
  if (k >= 9) {
    const a = clamp((k - 9) / 4);
    const hk = 1 + .5 * (1 - E.out5(inv(9, 14, k)));
    x.save(); x.translate(1672, 696); x.scale(hk, hk); x.rotate(-.05); x.globalAlpha = a;
    const seal = poly(jitterPts([[-46, -48], [46, -46], [48, 47], [-47, 46]], 4, 8));
    fill(x, seal, '#c8102a');
    stroke(x, poly([[-37, -38], [37, -37], [38, 37], [-37, 37]]), '#ffe8dc', 3);
    x.font = "900 58px 'Yu Mincho','MS Mincho','Yu Gothic','Meiryo',serif"; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#ffe8dc';
    x.fillText('拳', 0, 3);
    x.restore();
    x.save(); x.globalAlpha = clamp((k - 13) / 12);
    x.font = "700 34px 'Palatino Linotype','Book Antiqua',Georgia,serif"; x.textAlign = 'center';
    x.lineJoin = 'round'; x.lineWidth = 6; x.strokeStyle = 'rgba(30,2,16,.85)'; x.fillStyle = '#fff6e6';
    const word = 'ICHIGEKI', sp = 52;
    for (let i = 0; i < word.length; i++) {
      const px = cx - (word.length - 1) * sp / 2 + i * sp;
      x.strokeText(word[i], px, 915);
      x.fillText(word[i], px, 915);
    }
    x.restore();
  }
}
