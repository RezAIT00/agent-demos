// The two vertical-stripe whip transitions. Stripe positions per frame were measured from the reference.
import { C } from './stripes.js';
import { track } from '../core/util.js';

// stripes growing up from the bottom edge at fixed columns
function risers(g, f, list) {
  for (const [x0, x1, col, keys] of list) {
    if (f < keys[0][0] - 1) continue;
    const top = f < keys[0][0] ? 1080 : track(keys, f);
    if (top >= 1080) continue;
    g.fillStyle = col;
    g.fillRect(x0, Math.max(0, top), x1 - x0, 1080 - Math.max(0, top));
  }
}
// stripes leaving upward: visible from y = 0 down to `bottom` (shared easing curve)
const EXIT = [1080, 1062, 987, 897, 799, 699, 598, 499, 403, 312, 227, 151, 86, 0];
function leavers(g, f, list) {
  for (const [x0, x1, col, start] of list) {
    const k = f - start;
    const bottom = k <= 0 ? 1080 : k >= EXIT.length - 1 ? 0 : EXIT[k];
    if (bottom > 0) { g.fillStyle = col; g.fillRect(x0, 0, x1 - x0, bottom); }
  }
}

// motion-blurred whip: [x, colour, alpha] stops across the frame
function whip(g, stops) {
  const gr = g.createLinearGradient(0, 0, 1920, 0);
  for (const [x, col, a] of stops) {
    const n = parseInt(col.slice(1), 16);
    gr.addColorStop(Math.min(1, Math.max(0, x / 1920)), `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`);
  }
  g.fillStyle = gr;
  g.fillRect(0, 0, 1920, 1080);
}

const O = C.orange, R = C.red, B = C.brown, K = C.cream;
const hard = (x, a, b) => [[x - 1.5, a, 1], [x + 1.5, b, 1]];
const W1 = {
  346: [[0, O, 0], [1520, O, 0], [1700, O, 1], ...hard(1843, O, R), ...hard(1881, R, B), [1920, B, 1]],
  347: [[0, O, 0], [300, O, 0], [600, O, 1], [1330, O, 1], [1690, R, 1], ...hard(1881, R, B), [1920, B, 1]],
  348: [[0, O, 0], [45, O, 0.1], [118, O, 1], [393, O, 1], [622, R, 1], [1480, R, 1], [1724, B, 1], [1920, B, 1]],
  349: [[0, O, 1], [89, O, 1], [150, R, 1], [440, R, 1], [690, B, 1], [1920, B, 1]],
  350: [...hard(37.5, O, R), [125, R, 1], [190, B, 1], [1690, B, 1], [1780, B, 0.5], [1880, B, 0]],
  351: [...hard(37.5, O, R), ...hard(76, R, B), [470, B, 1], [610, B, 0.55], [770, B, 0]],
  352: [...hard(37.5, O, R), ...hard(76, R, B), [215, B, 1], [300, B, 0]],
  353: [...hard(37.5, O, R), ...hard(76, R, B), [142, B, 1], [185, B, 0]],
};
export function wipeRewindToWrap(g, f) {
  if (f >= 337 && f <= 345) {
    risers(g, f, [
      [1883, 1920, B, [[337, 1005], [338, 800], [339, 532], [340, 264], [341, 62], [342, -5]]],
      [1844, 1882, R, [[338, 1005], [339, 800], [340, 533], [341, 267], [342, 62], [343, -5]]],
      [1807, 1844, O, [[339, 1005], [340, 800], [341, 534], [342, 267], [343, 61], [344, -5]]],
    ]);
  } else if (W1[f]) whip(g, W1[f]);
  else if (f >= 354 && f <= 372) {
    leavers(g, f, [[0, 38, O, 359], [37, 76, R, 357], [75, 120, B, 355]]);
  }
}

const W2 = {
  519: [[0, K, 0], [1560, K, 0], [1700, K, 1], ...hard(1806, K, O), ...hard(1843, O, R), ...hard(1881, R, B), [1920, B, 1]],
  520: [[0, K, 0], [110, K, 0], [400, K, 1], ...hard(1806, K, O), ...hard(1843, O, R), ...hard(1881, R, B), [1920, B, 1]],
  521: [[0, K, 0.15], [74, K, 1], [1390, K, 1], [1668, O, 1], ...hard(1843, O, R), ...hard(1881, R, B), [1920, B, 1]],
  522: [[0, K, 1], [401, K, 1], [673, O, 1], [1470, O, 1], [1700, R, 1], ...hard(1879, R, B), [1920, B, 1]],
  523: [[0, K, 1], [118, K, 1], [188, O, 1], [484, O, 1], [698, R, 1], [1540, R, 1], [1732, B, 1], [1920, B, 1]],
  524: [...hard(74, K, O), [196, O, 1], [254, R, 1], [575, R, 1], [767, B, 1], [1920, B, 1]],
  525: [...hard(74, K, O), ...hard(150, O, R), [278, R, 1], [329, B, 1], [1920, B, 1]],
  526: [...hard(74, K, O), ...hard(150, O, R), ...hard(227, R, B), [1750, B, 1], [1830, B, 0.55], [1920, B, 0.05]],
  527: [...hard(74, K, O), ...hard(150, O, R), ...hard(227, R, B), [875, B, 1], [965, B, 0.6], [1060, B, 0]],
  528: [...hard(74, K, O), ...hard(150, O, R), ...hard(227, R, B), [535, B, 1], [640, B, 0.5], [770, B, 0]],
  529: [...hard(74, K, O), ...hard(150, O, R), ...hard(227, R, B), [350, B, 1], [430, B, 0]],
};
export function wipeEatToPorch(g, f) {
  if (f >= 508 && f <= 518) {
    risers(g, f, [
      [1883, 1920, B, [[508, 1005], [509, 800], [510, 533], [511, 265], [512, 60], [513, -5]]],
      [1844, 1882, R, [[509, 1005], [510, 800], [511, 533], [512, 267], [513, 60], [514, -5]]],
      [1807, 1844, O, [[510, 1005], [511, 800], [512, 533], [513, 268], [514, 60], [515, -5]]],
      [1768, 1806, K, [[511, 1005], [512, 800], [513, 533], [514, 266], [515, 61], [516, -5]]],
    ]);
  } else if (W2[f]) whip(g, W2[f]);
  else if (f >= 530 && f <= 549) {
    leavers(g, f, [[0, 74, K, 538], [73, 150, O, 536], [149, 227, R, 534], [226, 305, B, 532]]);
  }
}
