// Frame -> shot dispatch. Frame ranges are measured from the reference (inclusive).
import cards from './shots/cards.js';
import broiler from './shots/broiler.js';
import hero from './shots/hero.js';
import grilltop from './shots/grilltop.js';
import topbuild from './shots/topbuild.js';
import endcard from './shots/endcard.js';
import logo from './shots/logo.js';
import grill from './shots/grill.js';
import toppings from './shots/toppings.js';
import mayo from './shots/mayo.js';
import rewind from './shots/rewind.js';
import wrap from './shots/wrap.js';
import bacon from './shots/bacon.js';
import layers from './shots/layers.js';
import porch from './shots/porch.js';

import { loadTraced } from './text/traced.js';
import { loadData } from './core/data.js';

export const SHOTS = [
  { from: 0, to: 23, shot: broiler },
  { from: 24, to: 40, shot: hero },
  { from: 41, to: 134, shot: cards },
  { from: 135, to: 158, shot: grilltop },
  { from: 159, to: 190, shot: topbuild },
  { from: 191, to: 239, shot: grill },
  { from: 240, to: 257, shot: toppings },
  { from: 258, to: 271, shot: mayo },
  { from: 272, to: 303, shot: toppings },
  { from: 304, to: 345, shot: rewind },
  { from: 346, to: 379, shot: wrap },
  { from: 380, to: 435, shot: bacon },
  { from: 436, to: 510, shot: layers },
  { from: 511, to: 578, shot: porch },
  { from: 579, to: 658, shot: endcard },
  { from: 659, to: 721, shot: logo },
];

export function shotAt(f) {
  const entry = SHOTS.find((s) => f >= s.from && f <= s.to);
  if (!entry) return { shot: { render() {} }, entry: { from: f, to: f } };
  return { shot: entry.shot, entry };
}

export async function loadFonts() {
  for (const [fam, file, weight] of [['Figtree', 'Figtree-500', '500'], ['Figtree', 'Figtree-800', '800'], ['Caveat', 'Caveat-500', '500']]) {
    const face = new FontFace(fam, `url(./assets/fonts/${file}.woff2)`, { weight });
    document.fonts.add(await face.load());
  }
  await loadTraced();
  await loadData();
}
