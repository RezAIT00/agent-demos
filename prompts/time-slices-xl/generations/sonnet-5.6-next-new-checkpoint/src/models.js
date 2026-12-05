// ───────────────────────────────────────────────────────────────────────────
// The cast: people dressed for their age, beasts, dinosaurs and flyers, each a
// loft around a skeleton with three levels of detail, plus their gaits.
// Everything faces +x and stands on y = 0 at true size in metres.
// ───────────────────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { Body, SKIN, CLOTH, FUR, SCALE, FEATHER, GLOSS, GLOW, MEMBRANE, HIDE, HORN } from './rigs.js';
import { rng, clamp, TAU } from './util.js';

const SEG = [9, 6, 4];

// ── people (1.75 m) ───────────────────────────────────────────────────────
// o: { torso: shirt|bare|tunic|robe|dress|coat|fur|suit|armor, hat, hold, cape, legs: skin|cloth }
export function human(o = {}) {
  return (lod) => {
    const b = new Body();
    const seg = [8, 5, 3][lod];
    const pelvis = b.joint([0, 0.95, 0]);
    const chest = b.joint([0, 1.02, 0], pelvis);
    const head = b.joint([0, 1.50, 0], chest);
    const arm = [], fore = [], thigh = [], shin = [];
    for (const s of [1, -1]) {
      const a = b.joint([0, 1.42, 0.19 * s], chest);
      arm.push(a);
      fore.push(b.joint([0, 1.13, 0.23 * s], a));
    }
    for (const s of [1, -1]) {
      const t = b.joint([0, 0.93, 0.095 * s], pelvis);
      thigh.push(t);
      shin.push(b.joint([0.005, 0.50, 0.10 * s], t));
    }
    const kind = o.torso || 'shirt';
    const white = 0xffffff;
    const cloth = (slot = 1, shade = white) => b.paint(shade, CLOTH, slot);
    const skin = () => b.paint(white, SKIN, 3);
    const torsoPaint = () => {
      if (kind === 'bare') skin();
      else if (kind === 'fur') b.paint(0x6b4a2c, FUR, 0);
      else if (kind === 'armor') b.paint(0x9aa0a6, GLOSS, 0);
      else if (kind === 'suit') b.paint(white, GLOSS, 1);
      else cloth(1);
    };
    // trunk
    b.bone(pelvis);
    if (kind === 'bare') cloth(2);
    else torsoPaint();
    b.loft([{ p: [0, 0.85, 0], ry: 0.095, rz: 0.135 }, { p: [0, 0.95, 0], ry: 0.11, rz: 0.158 }, { p: [0, 1.05, 0], ry: 0.095, rz: 0.135 }], seg + 1);
    b.bone(chest);
    torsoPaint();
    b.loft([{ p: [0, 1.03, 0], ry: 0.095, rz: 0.135 }, { p: [0.005, 1.20, 0], ry: 0.115, rz: 0.158 }, { p: [0.01, 1.36, 0], ry: 0.12, rz: 0.185 }, { p: [0, 1.45, 0], ry: 0.085, rz: 0.165 }, { p: [0, 1.49, 0], ry: 0.055, rz: 0.07 }], seg + 1);
    // neck and head
    skin();
    b.bone(head);
    if (lod < 2) b.limb([0, 1.46, 0], [0.008, 1.56, 0], 0.052, 0.048, seg);
    b.ball([0.012, 1.625, 0], 0.098, 0.12, 0.09, [10, 6, 4][lod], [8, 5, 3][lod]);
    if (lod === 0) {
      b.cone([0.095, 1.625, 0], [0.128, 1.605, 0], 0.016, 4);
      b.paint(0x14100c, GLOSS);
      for (const s of [1, -1]) b.ball([0.099, 1.64, 0.032 * s], 0.008, 0.008, 0.011, 4, 3);
      skin();
      for (const s of [1, -1]) b.ball([0.0, 1.62, 0.092 * s], 0.017, 0.028, 0.01, 4, 3);
    }
    const hat = o.hat || 'hair';
    const hairBall = () => {
      b.paint(white, FUR, 4);
      b.ball([-0.018, 1.665, 0], 0.108, 0.095, 0.103, [9, 6, 4][lod], [6, 4, 3][lod]);
    };
    if (hat === 'hair') hairBall();
    else if (hat === 'long') {
      hairBall();
      b.loft([{ p: [-0.06, 1.67, 0], ry: 0.06, rz: 0.095 }, { p: [-0.085, 1.54, 0], ry: 0.05, rz: 0.11 }, { p: [-0.1, 1.40, 0], ry: 0.025, rz: 0.08 }], seg);
    } else if (hat === 'top') {
      hairBall();
      b.paint(0x15131a, CLOTH, 0);
      b.loft([{ p: [0, 1.71, 0], ry: 0.15, rz: 0.15 }, { p: [0, 1.725, 0], ry: 0.15, rz: 0.15 }], seg + 2);
      b.loft([{ p: [0, 1.72, 0], ry: 0.095, rz: 0.095 }, { p: [0, 1.92, 0], ry: 0.1, rz: 0.1 }], seg + 2);
    } else if (hat === 'cap') {
      hairBall();
      cloth(2, 0x9a9a9a);
      b.ball([0.005, 1.715, 0], 0.12, 0.055, 0.115, seg + 2, 4);
      b.box([0.12, 1.70, 0], 0.07, 0.014, 0.11);
    } else if (hat === 'hood') {
      cloth(1, 0xcccccc);
      b.ball([-0.022, 1.65, 0], 0.128, 0.14, 0.122, seg + 2, 6);
      b.cone([-0.1, 1.68, 0], [-0.2, 1.55, 0], 0.05);
    } else if (hat === 'wide') {
      hairBall();
      b.paint(0xc8a860, HIDE, 0);
      b.loft([{ p: [0, 1.715, 0], ry: 0.23, rz: 0.23 }, { p: [0, 1.73, 0], ry: 0.2, rz: 0.2 }], seg + 3);
      b.ball([0, 1.74, 0], 0.105, 0.07, 0.105, seg + 2, 4);
    } else if (hat === 'headcloth') {
      cloth(2);
      b.ball([-0.01, 1.675, 0], 0.115, 0.098, 0.108, seg + 2, 5);
      b.loft([{ p: [-0.07, 1.68, 0], ry: 0.04, rz: 0.1 }, { p: [-0.11, 1.52, 0], ry: 0.015, rz: 0.12 }], seg);
    } else if (hat === 'helmet' || hat === 'crest') {
      b.paint(0xb58a45, GLOSS, 0);
      b.ball([0, 1.675, 0], 0.118, 0.095, 0.112, seg + 2, 6);
      b.box([-0.08, 1.60, 0], 0.07, 0.02, 0.19);
      for (const s of [1, -1]) b.box([0.045, 1.58, 0.092 * s], 0.05, 0.09, 0.012);
      if (hat === 'crest') {
        b.paint(0xb3241a, FEATHER, 0);
        b.loft([{ p: [0.09, 1.76, 0], ry: 0.02, rz: 0.018 }, { p: [0.0, 1.84, 0], ry: 0.055, rz: 0.022 }, { p: [-0.12, 1.75, 0], ry: 0.025, rz: 0.018 }], 5);
      }
    }
    // arms
    for (let k = 0; k < 2; k++) {
      const s = k === 0 ? 1 : -1;
      if (lod === 2) {
        b.bone(arm[k]);
        torsoPaint();
        b.limb([0, 1.41, 0.19 * s], [0.01, 0.88, 0.25 * s], 0.045, 0.03, 3);
        continue;
      }
      b.bone(arm[k]);
      if (kind === 'bare' || kind === 'fur') skin();
      else torsoPaint();
      b.limb([0, 1.415, 0.185 * s], [0, 1.125, 0.232 * s], 0.052, 0.04, seg);
      b.bone(fore[k]);
      if (kind === 'coat' || kind === 'robe' || kind === 'suit') torsoPaint();
      else skin();
      b.limb([0, 1.135, 0.232 * s], [0.022, 0.875, 0.248 * s], 0.04, 0.027, seg);
      skin();
      b.ball([0.028, 0.835, 0.25 * s], 0.032, 0.048, 0.022, 6, 4);
    }
    // legs and feet
    const bareLegs = o.legs === 'skin' || kind === 'bare' || kind === 'fur' || kind === 'tunic' || kind === 'armor';
    for (let k = 0; k < 2; k++) {
      const s = k === 0 ? 1 : -1;
      b.bone(thigh[k]);
      if (bareLegs) skin();
      else if (kind === 'suit') torsoPaint();
      else cloth(2);
      b.limb([0, 0.94, 0.095 * s], [0.008, 0.50, 0.1 * s], 0.085, 0.054, seg);
      b.bone(shin[k]);
      if (bareLegs) skin();
      else if (kind !== 'suit') cloth(2);
      b.limb([0.008, 0.51, 0.1 * s], [-0.005, 0.085, 0.1 * s], 0.056, 0.036, seg);
      if (lod < 2) {
        b.paint(kind === 'fur' ? 0x5a3d24 : 0x241a12, kind === 'fur' ? FUR : HIDE, 0);
        b.loft([{ p: [-0.06, 0.045, 0.1 * s], ry: 0.045, rz: 0.048 }, { p: [0.05, 0.05, 0.1 * s], ry: 0.048, rz: 0.055 }, { p: [0.165, 0.03, 0.1 * s], ry: 0.028, rz: 0.045 }], 6);
      }
    }
    // skirts, robes, coats
    const skirt = (hem, r1, r2, slotShade, mat) => {
      b.bone(pelvis);
      if (mat === 'fur') b.paint(0x5e3f24, FUR, 0);
      else if (mat === 'leather') b.paint(0x6a3a22, HIDE, 0);
      else cloth(slotShade);
      const mid = (1.05 + hem) / 2;
      b.loft([{ p: [0, 1.05, 0], ry: 0.108, rz: 0.15 }, { p: [0, mid, 0], ry: lerpR(0.12, r1, 0.65), rz: lerpR(0.165, r2, 0.65) }, { p: [0, hem, 0], ry: r1, rz: r2 }], seg + 3, false, false);
    };
    if (kind === 'tunic') skirt(0.60, 0.15, 0.2, 1);
    if (kind === 'bare') skirt(0.56, 0.14, 0.19, 2);
    if (kind === 'fur') skirt(0.58, 0.16, 0.21, 0, 'fur');
    if (kind === 'robe') skirt(0.09, 0.19, 0.235, 1);
    if (kind === 'dress') {
      // a gown with hips, a fall to the knee and a modest flare, not a cone
      b.bone(pelvis);
      cloth(1);
      b.loft(
        [
          { p: [0, 1.06, 0], ry: 0.104, rz: 0.145 },
          { p: [0, 0.91, 0], ry: 0.15, rz: 0.19 },
          { p: [0.012, 0.74, 0], ry: 0.163, rz: 0.19 },
          { p: [0.004, 0.50, 0], ry: 0.212, rz: 0.212 },
          { p: [-0.012, 0.25, 0], ry: 0.232, rz: 0.242 },
          { p: [-0.02, 0.07, 0], ry: 0.262, rz: 0.282 },
        ],
        seg + 4, false, false,
      );
      if (lod < 2) {
        // hem band, and an apron down the front
        cloth(2, 0xd8d8d8);
        b.loft([{ p: [-0.019, 0.125, 0], ry: 0.259, rz: 0.274 }, { p: [-0.02, 0.068, 0], ry: 0.268, rz: 0.288 }], seg + 4, false, false);
        if (lod === 0) {
          cloth(2);
          b.loft([{ p: [0.097, 1.03, 0], ry: 0.022, rz: 0.088 }, { p: [0.163, 0.78, 0], ry: 0.022, rz: 0.1 }, { p: [0.205, 0.52, 0], ry: 0.024, rz: 0.112 }, { p: [0.228, 0.3, 0], ry: 0.016, rz: 0.118 }], 6);
        }
      }
    }
    // a belt where the garment is gathered
    if ((kind === 'dress' || kind === 'tunic' || kind === 'robe') && lod < 2) {
      b.bone(pelvis);
      b.paint(0x4a2c1a, HIDE, 0);
      b.loft([{ p: [0, 1.02, 0], ry: 0.116, rz: 0.162 }, { p: [0, 1.07, 0], ry: 0.112, rz: 0.158 }], seg + 4, false, false);
    }
    if (kind === 'coat') skirt(0.52, 0.17, 0.22, 1);
    if (kind === 'armor') {
      skirt(0.62, 0.15, 0.2, 0, 'leather');
      b.bone(chest);
      b.paint(0xa8adb4, GLOSS, 0);
      for (let i = 0; i < 4 && lod < 2; i++) b.loft([{ p: [0.004, 1.11 + i * 0.082, 0], ry: 0.13, rz: 0.175 }, { p: [0.004, 1.175 + i * 0.082, 0], ry: 0.126, rz: 0.17 }], seg + 2, false, false);
      for (const s of [1, -1]) b.ball([0, 1.43, 0.2 * s], 0.09, 0.05, 0.075, 6, 4);
    }
    if (kind === 'fur' && lod < 2) {
      b.bone(chest);
      b.paint(0x7a5a36, FUR, 0);
      b.ball([-0.02, 1.40, 0], 0.15, 0.1, 0.23, seg + 2, 5);
    }
    if (o.cape) {
      b.bone(chest);
      cloth(2);
      b.loft([{ p: [-0.09, 1.45, 0], ry: 0.03, rz: 0.18 }, { p: [-0.17, 1.05, 0], ry: 0.025, rz: 0.22 }, { p: [-0.22, 0.58, 0], ry: 0.012, rz: 0.26 }], seg + 1);
    }
    // what they carry
    const hold = o.hold;
    if (hold && lod < 2) {
      const hy = 0.835;
      if (hold === 'spear' || hold === 'staff' || hold === 'pike') {
        b.bone(fore[1]);
        b.paint(0x6b4a28, HIDE, 0);
        const top = hold === 'staff' ? 1.7 : hold === 'pike' ? 3.1 : 2.25;
        b.limb([0.05, 0.1, -0.265], [0.05, top, -0.265], 0.018, 0.015, 5);
        if (hold !== 'staff') {
          b.paint(hold === 'pike' ? 0x9aa0a6 : 0x3a3838, GLOSS, 0);
          b.cone([0.05, top, -0.265], [0.05, top + 0.26, -0.265], 0.045, 4);
        }
      } else if (hold === 'basket') {
        b.bone(head);
        b.paint(0xb88c4a, HIDE, 0);
        b.loft([{ p: [0, 1.76, 0], ry: 0.13, rz: 0.13 }, { p: [0, 1.92, 0], ry: 0.2, rz: 0.2 }], seg + 2);
        b.paint(0xd6b050, FEATHER, 0);
        b.ball([0, 1.93, 0], 0.17, 0.06, 0.17, 8, 4);
      } else if (hold === 'sack') {
        b.bone(chest);
        b.paint(0xa08a62, CLOTH, 0);
        b.ball([-0.2, 1.36, 0.1], 0.19, 0.24, 0.2, seg + 2, 6);
      } else if (hold === 'bag') {
        b.bone(fore[0]);
        b.paint(0x5a2e20, HIDE, 0);
        b.box([0.03, hy - 0.2, 0.27], 0.26, 0.24, 0.09);
      } else if (hold === 'backpack') {
        b.bone(chest);
        cloth(2);
        b.ball([-0.17, 1.25, 0], 0.1, 0.2, 0.15, seg + 2, 6);
      } else if (hold === 'tool') {
        b.bone(fore[1]);
        b.paint(0x6b4a28, HIDE, 0);
        b.limb([0.03, hy, -0.25], [0.55, hy + 0.2, -0.25], 0.018, 0.018, 4);
        b.paint(0x55585c, GLOSS, 0);
        b.box([0.57, hy + 0.17, -0.25], 0.06, 0.2, 0.09);
      } else if (hold === 'shield') {
        b.bone(fore[0]);
        b.paint(0xa8261c, HIDE, 0);
        b.box([0.12, hy + 0.1, 0.31], 0.07, 1.0, 0.52);
        b.paint(0xc9a040, GLOSS, 0);
        b.ball([0.17, hy + 0.1, 0.31], 0.04, 0.1, 0.1, 8, 5);
        b.box([0.158, hy + 0.1, 0.31], 0.006, 0.9, 0.025);
        b.bone(fore[1]);
        b.paint(0x6b4a28, HIDE, 0);
        b.limb([0.05, 0.3, -0.265], [0.05, 2.3, -0.265], 0.016, 0.012, 4);
        b.paint(0x8c9096, GLOSS, 0);
        b.cone([0.05, 2.3, -0.265], [0.05, 2.55, -0.265], 0.03, 4);
      } else if (hold === 'phone') {
        b.bone(fore[1]);
        b.paint(0x24384c, GLOW, 0);
        b.box([0.07, hy + 0.01, -0.25], 0.012, 0.14, 0.07);
      } else if (hold === 'torch') {
        b.bone(fore[1]);
        b.paint(0x5a3d22, HIDE, 0);
        b.limb([0.04, hy - 0.2, -0.26], [0.1, hy + 0.35, -0.26], 0.022, 0.028, 5);
        b.paint(0xff8a20, GLOW, 0);
        b.cone([0.1, hy + 0.33, -0.26], [0.12, hy + 0.62, -0.26], 0.06, 5);
      } else if (hold === 'lampPole') {
        b.bone(fore[1]);
        b.paint(0x5a3d22, HIDE, 0);
        b.limb([0.05, hy - 0.1, -0.26], [0.35, 2.7, -0.26], 0.018, 0.014, 4);
        b.paint(0xffb040, GLOW, 0);
        b.ball([0.35, 2.74, -0.26], 0.035, 0.07, 0.035, 5, 4);
      } else if (hold === 'papers') {
        b.bone(fore[1]);
        b.paint(0xe8e2d2, CLOTH, 0);
        b.box([0.09, hy + 0.02, -0.25], 0.03, 0.3, 0.22);
        b.bone(chest);
        b.box([-0.02, 1.15, -0.22], 0.26, 0.28, 0.1);
      }
    }
    if (o.glowTrim && lod < 2) {
      b.paint(o.glowTrim, GLOW, 0);
      b.bone(chest);
      b.box([0.122, 1.28, 0], 0.006, 0.34, 0.016);
      b.box([0.118, 1.40, 0.07], 0.006, 0.016, 0.09);
    }
    return b;
  };
}
const lerpR = (a, b, t) => a + (b - a) * t;

// bones: 0 pelvis, 1 chest, 2 head, 3/4 L arm, 5/6 R arm, 7/8 L leg, 9/10 R leg
const HEADLOOK = [0, 0, 0, 2, 0, 0, 0.45, 0.55];
export const ANIM = {
  walk: { stride: 1.42, bob: 0.022, bobPhase: 0.125, bones: { 1: [-0.05, 0, 0, 0], 2: HEADLOOK, 3: [0.04, 0.34, 0.5, 0], 4: [0.28, 0.2, 0.55, 0], 5: [0.04, 0.34, 0.0, 0], 6: [0.28, 0.2, 0.05, 0], 7: [0.02, 0.44, 0, 0], 8: [-0.07, -0.9, 0.25, 10], 9: [0.02, 0.44, 0.5, 0], 10: [-0.07, -0.9, 0.75, 10] } },
  run: { stride: 2.5, bob: 0.06, bobPhase: 0.125, bones: { 1: [-0.24, 0, 0, 0], 3: [0.1, 0.85, 0.5, 0], 4: [1.35, 0.25, 0.5, 0], 5: [0.1, 0.85, 0.0, 0], 6: [1.35, 0.25, 0, 0], 7: [0.15, 0.78, 0, 0], 8: [-0.35, -1.5, 0.22, 10], 9: [0.15, 0.78, 0.5, 0], 10: [-0.35, -1.5, 0.72, 10] } },
  carry: { stride: 1.35, bob: 0.014, bobPhase: 0.125, bones: { 2: [0, 0, 0, 0], 3: [2.55, 0.03, 0, 0], 4: [0.75, 0, 0, 0], 5: [0.04, 0.3, 0.0, 0], 6: [0.2, 0.18, 0, 0], 7: [0.02, 0.4, 0, 0], 8: [-0.07, -0.85, 0.25, 10], 9: [0.02, 0.4, 0.5, 0], 10: [-0.07, -0.85, 0.75, 10] } },
  spearwalk: { stride: 1.42, bob: 0.022, bobPhase: 0.125, bones: { 1: [-0.05, 0, 0, 0], 2: HEADLOOK, 3: [0.04, 0.34, 0.5, 0], 4: [0.28, 0.2, 0.55, 0], 5: [0.25, 0.08, 0.0, 0], 6: [0.55, 0.05, 0.05, 0], 7: [0.02, 0.44, 0, 0], 8: [-0.07, -0.9, 0.25, 10], 9: [0.02, 0.44, 0.5, 0], 10: [-0.07, -0.9, 0.75, 10] } },
  stand: { rate: 0.2, bones: { 1: [0, 0, 0, 0, 0, 0, 0.035, 0.9], 2: [0, 0, 0, 2, 0, 0, 0.6, 0.45], 3: [0.05, 0, 0, 0, 0, 0, 0.07, 0.8], 4: [0.2, 0, 0, 0, 0, 0, 0.1, 1.1], 5: [0.05, 0, 0, 0, 0, 0, 0.07, 0.7], 6: [0.2, 0, 0, 0, 0, 0, 0.1, 0.95] } },
  talk: { rate: 0.45, bones: { 1: [0, 0, 0, 0, 0, 0, 0.06, 1.3], 2: [0, 0.06, 0, 0, 0, 0, 0.35, 0.9], 3: [0.25, 0.2, 0, 0], 4: [1.1, 0.45, 0.2, 0], 5: [0.1, 0, 0, 0, 0, 0, 0.12, 1.4], 6: [0.5, 0.2, 0.6, 0] } },
  sit: { y: -0.46, rate: 0.25, bones: { 1: [0.02, 0, 0, 0, 0, 0, 0.07, 0.8], 2: [0, 0, 0, 2, 0, 0, 0.55, 0.6], 3: [0.45, 0, 0, 0, 0, 0, 0.18, 1.3], 4: [0.9, 0.12, 0, 0], 5: [0.45, 0, 0, 0, 0, 0, 0.15, 1.0], 6: [0.9, 0.12, 0.5, 0], 7: [1.5, 0, 0, 0], 8: [-1.5, 0, 0, 0], 9: [1.5, 0, 0, 0], 10: [-1.5, 0, 0, 0] } },
  work: { rate: 0.55, bones: { 1: [-0.5, 0.22, 0, 0], 2: [0.25, 0, 0, 0], 3: [1.0, 0.45, 0.05, 0], 4: [0.45, 0.3, 0.15, 0], 5: [1.15, 0.55, 0.0, 0], 6: [0.35, 0.35, 0.1, 0], 7: [0.28, 0, 0, 0], 8: [-0.3, 0, 0, 0], 9: [-0.12, 0, 0, 0], 10: [-0.12, 0, 0, 0] } },
  kneel: { y: -0.45, rate: 0.7, bones: { 1: [-0.35, 0.12, 0, 0], 2: [0.1, 0, 0, 0], 3: [0.95, 0.3, 0, 0], 4: [0.7, 0.35, 0.2, 0], 5: [0.95, 0.3, 0.5, 0], 6: [0.7, 0.35, 0.7, 0], 7: [0.15, 0, 0, 0], 8: [-1.75, 0, 0, 0], 9: [1.45, 0, 0, 0], 10: [-1.7, 0, 0, 0] } },
  hammer: { rate: 1.1, bones: { 1: [-0.22, 0.1, 0.5, 0], 3: [0.8, 0, 0, 0], 4: [0.7, 0, 0, 0], 5: [1.45, 0.8, 0.0, 0], 6: [0.75, 0.55, 0.12, 0], 7: [0.2, 0, 0, 0], 8: [-0.22, 0, 0, 0], 9: [-0.15, 0, 0, 0] } },
  cheer: { rate: 0.8, bones: { 1: [0, 0.05, 0, 0], 2: [0.1, 0.1, 0, 0], 3: [2.5, 0.35, 0, 0], 4: [0.5, 0.4, 0, 0], 5: [2.5, 0.35, 0.4, 0], 6: [0.5, 0.4, 0.4, 0] } },
  cycle: { stride: 4.6, y: -0.02, bones: { 1: [-0.55, 0.02, 0, 0], 2: [0.42, 0, 0, 0], 3: [1.05, 0, 0, 0], 4: [0.25, 0, 0, 0], 5: [1.05, 0, 0, 0], 6: [0.25, 0, 0, 0], 7: [1.0, 0.42, 0, 0], 8: [-1.25, 0.5, 0.22, 0], 9: [1.0, 0.42, 0.5, 0], 10: [-1.25, 0.5, 0.72, 0] } },
  scoot: { stride: 30, bones: { 1: [-0.08, 0, 0, 0], 3: [0.75, 0, 0, 0], 4: [0.5, 0, 0, 0], 5: [0.75, 0, 0, 0], 6: [0.5, 0, 0, 0], 7: [0.1, 0, 0, 0], 9: [-0.12, 0, 0, 0] } },
  row: { y: -0.46, rate: 0.5, bones: { 1: [0.02, 0.38, 0, 0], 3: [1.25, 0.4, 0.5, 0], 4: [0.35, 0.5, 0.25, 0], 5: [1.25, 0.4, 0.5, 0], 6: [0.35, 0.5, 0.25, 0], 7: [1.45, 0, 0, 0], 8: [-1.2, 0.25, 0, 0], 9: [1.45, 0, 0, 0], 10: [-1.2, 0.25, 0, 0] } },
  ride: { y: 0.0, rate: 1.3, bob: 0.03, bones: { 1: [-0.08, 0.03, 0, 0], 3: [0.55, 0, 0, 0], 4: [0.8, 0, 0, 0], 5: [0.55, 0, 0, 0], 6: [0.8, 0, 0, 0], 7: [1.15, 0, 0, 1], 8: [-1.1, 0, 0, 0], 9: [1.15, 0, 0, 0], 10: [-1.1, 0, 0, 0] } },
};

// ── four-legged animals ───────────────────────────────────────────────────
// bones: 0 body, 1 neck, 2 head, 3 tail, 4/5 FL, 6/7 FR, 8/9 HL, 10/11 HR, 12/13 trunk
export function quadruped(d) {
  return (lod) => {
    const b = new Body();
    b.sub = [4, 2, 1][lod];
    const seg = [18, 10, 5][lod];
    const { len, hip, shoulder, girth, wide = girth * 0.8 } = d;
    const hx = -len / 2, sx = len / 2;
    const body = b.joint([0, (hip + shoulder) / 2 - girth * 0.4, 0]);
    const neckBase = [sx + girth * 0.25, shoulder - girth * (d.neckDrop ?? 0.45), 0];
    const neck = b.joint(neckBase, body);
    const na = d.neckAngle ?? 0.5;
    const nl = d.neck;
    const headBase = [neckBase[0] + Math.cos(na) * nl, neckBase[1] + Math.sin(na) * nl, 0];
    const head = b.joint(headBase, neck);
    const tailBase = [hx - girth * 0.7, hip - girth * 0.35, 0];
    const tail = b.joint(tailBase, body);
    const legs = [];
    const knee = [];
    const lx = [sx - 0.05, sx - 0.05, hx + 0.05, hx + 0.05];
    const lz = [wide * 0.72, -wide * 0.72, wide * 0.72, -wide * 0.72];
    for (let k = 0; k < 4; k++) {
      const top = k < 2 ? shoulder - girth * 0.8 : hip - girth * 0.7;
      const u = b.joint([lx[k], top, lz[k]], body);
      legs.push(u);
      knee.push(b.joint([lx[k] + (k < 2 ? 0.02 : -0.06) * len, top * 0.52, lz[k]], u));
    }
    const t1 = b.joint([headBase[0] + d.headLen * 0.75, headBase[1] - d.headR * 0.4, 0], head);
    const t2 = b.joint([headBase[0] + d.headLen * 0.95, headBase[1] - d.headR * 0.4 - (d.trunk || 0) * 0.45, 0], t1);
    const coat = () => b.paint(d.color, d.kind ?? FUR, 0);
    // trunk of the body
    b.bone(body);
    coat();
    const hump = d.hump ?? 0;
    b.loft(
      [
        { p: [hx - girth * 0.85, hip - girth * 0.75, 0], ry: girth * 0.45, rz: wide * 0.5 },
        { p: [hx - girth * 0.3, hip - girth * 0.72, 0], ry: girth * 0.82, rz: wide * 0.92 },
        { p: [hx * 0.35, (hip * 0.65 + shoulder * 0.35) - girth * 0.85, 0], ry: girth * 0.95, rz: wide },
        { p: [sx * 0.45, (hip * 0.3 + shoulder * 0.7) - girth * 0.82 + hump * 0.5, 0], ry: girth * 1.0 + hump * 0.5, rz: wide * 1.02 },
        { p: [sx + girth * 0.15, shoulder - girth * 0.8 + hump * 0.3, 0], ry: girth * 0.9 + hump * 0.35, rz: wide * 0.85 },
        { p: [sx + girth * 0.6, shoulder - girth * 0.75, 0], ry: girth * 0.5, rz: wide * 0.5 },
      ],
      seg + 2,
    );
    if (d.shag && lod < 2) {
      // guard hair: ragged locks hanging from flanks, belly and chest
      const hr = rng(4177);
      const locks = lod === 0 ? 520 : 140;
      const tone = new THREE.Color(d.color);
      for (let k = 0; k < locks; k++) {
        const u = hr.range(-0.08, 1.06);
        const x = lerpR(hx - girth * 0.55, sx + girth * 0.45, u);
        const side = hr.sign();
        const a = hr.range(-1.25, 0.15); // angle down the flank
        const bulge = Math.sin(clamp(u, 0.05, 0.95) * Math.PI) * 0.25 + 0.78;
        const cy = lerpR(hip, shoulder, clamp(u, 0, 1)) - girth * 0.8;
        const y = cy + Math.sin(a) * girth * 0.96 * bulge;
        const z = side * Math.cos(a) * wide * 0.99 * bulge;
        const drop = girth * hr.range(0.28, 0.72) * (lod === 0 ? 1 : 1.25);
        const w = girth * hr.range(0.035, 0.085) * (lod === 0 ? 1 : 1.9);
        b.paint(tone.clone().multiplyScalar(hr.range(0.6, 1.2)), FUR, 0);
        const out = side * 0.05;
        const p0 = [x - w, y + 0.05, z + out * 0.3], p1 = [x + w, y + 0.05, z + out * 0.3], p2 = [x - drop * 0.12 + hr.range(-0.05, 0.05), y - drop, z + out];
        if (side > 0) b.sheet([p0, p2, p1]);
        else b.sheet([p0, p1, p2]);
      }
    }
    // neck and head
    coat();
    b.bone(neck);
    const nm = [(neckBase[0] + headBase[0]) / 2, (neckBase[1] + headBase[1]) / 2 + (d.neckCrest || 0), 0];
    b.loft([{ p: [neckBase[0] - girth * 0.35, neckBase[1] - girth * 0.12, 0], ry: girth * 0.7, rz: wide * 0.62 }, { p: nm, ry: (girth * 0.55 + d.headR) / 2, rz: (wide * 0.45 + d.headR * 0.8) / 2 }, { p: headBase, ry: d.headR * 0.92, rz: d.headR * 0.82 }], seg);
    b.bone(head);
    const hd = d.headDrop ?? 0.35;
    const muzzle = [headBase[0] + d.headLen * Math.cos(hd), headBase[1] - d.headLen * Math.sin(hd), 0];
    b.loft([{ p: [headBase[0] - d.headR * 0.5, headBase[1] + d.headR * 0.1, 0], ry: d.headR * 0.9, rz: d.headR * 0.8 }, { p: [headBase[0] + d.headLen * 0.3, headBase[1] - d.headLen * 0.3 * Math.sin(hd), 0], ry: d.headR, rz: d.headR * 0.85 }, { p: muzzle, ry: d.headR * (d.snout ?? 0.5), rz: d.headR * (d.snout ?? 0.5) }], seg);
    if (lod < 2) {
      // eyes and ears
      b.paint(0x0c0806, GLOSS);
      for (const s of [1, -1]) b.ball([headBase[0] + d.headLen * 0.32, headBase[1] + d.headR * 0.2 - d.headLen * 0.1, s * d.headR * 0.82], d.headR * 0.09, d.headR * 0.09, d.headR * 0.06, 6, 4);
      b.paint(d.color, d.kind ?? FUR, 0);
      if (d.ears) for (const s of [1, -1]) {
        const e = [headBase[0] - d.headR * 0.1, headBase[1] + d.headR * 0.75, s * d.headR * 0.65];
        if (d.earFlap) b.ball([e[0] - d.headR * 0.25, e[1] - d.headR * 0.5, s * d.headR * 1.0], d.ears * 0.5, d.ears * 0.75, d.ears * 0.12, 7, 5);
        else b.cone(e, [e[0] - d.ears * 0.15, e[1] + d.ears, e[2] + s * d.ears * 0.35], d.ears * 0.3, 5);
      }
    }
    if (d.mane && lod < 2) {
      b.bone(neck);
      b.paint(d.mane, FUR, 0);
      b.loft([{ p: [neckBase[0] - girth * 0.45, neckBase[1] + girth * 0.55, 0], ry: girth * 0.1, rz: 0.04 }, { p: [nm[0] - 0.05, nm[1] + (girth * 0.55 + d.headR) / 2, 0], ry: girth * 0.22, rz: 0.05 }, { p: [headBase[0] - d.headR * 0.4, headBase[1] + d.headR * 0.9, 0], ry: 0.05, rz: 0.03 }], 5);
    }
    // horns, antlers, tusks, trunk, frill
    if (d.horns) {
      b.bone(head);
      b.paint(d.hornColor ?? 0xcfc2a0, HORN, 0);
      for (const s of [1, -1]) {
        const o = [headBase[0] + d.headLen * 0.12, headBase[1] + d.headR * 0.65, s * d.headR * 0.55];
        b.loft([{ p: o, ry: d.horns * 0.1, rz: d.horns * 0.1 }, { p: [o[0] + d.horns * 0.1, o[1] + d.horns * 0.45, o[2] + s * d.horns * 0.55], ry: d.horns * 0.07, rz: d.horns * 0.07 }, { p: [o[0] + d.horns * 0.45, o[1] + d.horns * 0.75, o[2] + s * d.horns * 0.5], ry: 0.01, rz: 0.01 }], 6);
      }
    }
    if (d.noseHorn) {
      b.bone(head);
      b.paint(d.hornColor ?? 0x6a5c48, HORN, 0);
      b.cone([muzzle[0] - d.headLen * 0.12, muzzle[1] + d.headR * 0.35, 0], [muzzle[0] + d.noseHorn * 0.25, muzzle[1] + d.headR * 0.35 + d.noseHorn, 0], d.noseHorn * 0.17, 7);
      b.cone([muzzle[0] - d.headLen * 0.36, muzzle[1] + d.headR * 0.65, 0], [muzzle[0] - d.headLen * 0.3, muzzle[1] + d.headR * 0.65 + d.noseHorn * 0.45, 0], d.noseHorn * 0.1, 6);
    }
    if (d.antlers) {
      b.bone(head);
      b.paint(0xb59a72, HORN, 0);
      const A = d.antlers;
      for (const s of [1, -1]) {
        const o = [headBase[0], headBase[1] + d.headR * 0.8, s * d.headR * 0.4];
        const m = [o[0] - A * 0.35, o[1] + A * 0.55, o[2] + s * A * 0.28];
        const e = [o[0] + A * 0.1, o[1] + A * 1.0, o[2] + s * A * 0.4];
        b.limb(o, m, A * 0.035, A * 0.027, 5);
        b.limb(m, e, A * 0.027, A * 0.008, 5);
        if (lod === 0) {
          b.limb(o, [o[0] + A * 0.4, o[1] + A * 0.12, o[2]], A * 0.02, A * 0.006, 4);
          b.limb(m, [m[0] + A * 0.28, m[1] + A * 0.22, m[2] + s * A * 0.05], A * 0.02, A * 0.006, 4);
          b.limb(m, [m[0] - A * 0.3, m[1] + A * 0.18, m[2]], A * 0.018, A * 0.006, 4);
          b.limb(e, [e[0] + A * 0.18, e[1] + A * 0.08, e[2]], A * 0.012, A * 0.005, 4);
        }
      }
    }
    if (d.tusks) {
      b.bone(head);
      b.paint(0x9a8662, HORN, 0);
      const T = d.tusks;
      for (const s of [1, -1]) {
        const o = [headBase[0] + d.headLen * 0.5, headBase[1] - d.headR * 0.8, s * d.headR * 0.42];
        const at = (fx, fy, fz, r) => ({ p: [o[0] + T * fx, o[1] + T * fy, o[2] + s * T * fz], ry: T * r, rz: T * r });
        b.loft([at(0, 0, 0, 0.052), at(0.1, -0.24, 0.07, 0.047), at(0.27, -0.42, 0.14, 0.041), at(0.5, -0.46, 0.18, 0.034), at(0.68, -0.35, 0.16, 0.027), at(0.76, -0.18, 0.08, 0.019), at(0.74, -0.04, -0.01, 0.009)], [10, 7, 4][lod]);
      }
    }
    if (d.trunk) {
      coat();
      const T = d.trunk;
      const a = [headBase[0] + d.headLen * 0.62, headBase[1] - d.headR * 0.35, 0];
      const m = [a[0] + T * 0.22, a[1] - T * 0.42, 0];
      const e = [a[0] + T * 0.14, a[1] - T * 0.94, 0];
      b.loft([{ p: a, ry: d.headR * 0.45, rz: d.headR * 0.45, b: head }, { p: [(a[0] + m[0]) / 2 + 0.05, (a[1] + m[1]) / 2, 0], ry: d.headR * 0.34, rz: d.headR * 0.34, b: head, b2: t1, w: 0.6 }, { p: m, ry: d.headR * 0.27, rz: d.headR * 0.27, b: t1 }, { p: [(m[0] + e[0]) / 2, (m[1] + e[1]) / 2, 0], ry: d.headR * 0.2, rz: d.headR * 0.2, b: t1, b2: t2, w: 0.6 }, { p: e, ry: d.headR * 0.13, rz: d.headR * 0.13, b: t2 }, { p: [e[0] + T * 0.14, e[1] - T * 0.02, 0], ry: d.headR * 0.09, rz: d.headR * 0.09, b: t2 }], [12, 8, 5][lod]);
    }
    if (d.frill) {
      b.bone(head);
      const F = d.frill;
      b.paint(d.frillColor ?? d.color, d.kind ?? SCALE, 0);
      b.loft([{ p: [headBase[0] + d.headR * 0.1, headBase[1] + d.headR * 0.3, 0], ry: F * 0.16, rz: F * 0.5 }, { p: [headBase[0] - F * 0.32, headBase[1] + F * 0.42, 0], ry: F * 0.08, rz: F * 0.85 }, { p: [headBase[0] - F * 0.55, headBase[1] + F * 0.78, 0], ry: F * 0.035, rz: F * 0.72 }], seg + 4);
      b.paint(0xd9cba8, HORN, 0);
      if (lod < 2) {
        for (let i = -4; i <= 4; i++) b.cone([headBase[0] - F * 0.55, headBase[1] + F * 0.78 - Math.abs(i) * F * 0.03, i * F * 0.17], [headBase[0] - F * 0.66, headBase[1] + F * 0.95 - Math.abs(i) * F * 0.05, i * F * 0.2], F * 0.05, 4);
        for (const s of [1, -1]) b.loft([{ p: [headBase[0] + d.headLen * 0.2, headBase[1] + d.headR * 0.7, s * d.headR * 0.5], ry: F * 0.12, rz: F * 0.12 }, { p: [headBase[0] + d.headLen * 0.75, headBase[1] + d.headR * 1.45, s * d.headR * 0.75], ry: F * 0.07, rz: F * 0.07 }, { p: [headBase[0] + d.headLen * 1.35, headBase[1] + d.headR * 1.5, s * d.headR * 0.72], ry: 0.012, rz: 0.012 }], 6);
      }
    }
    // tail
    b.bone(tail);
    coat();
    const tl = d.tail;
    b.loft([{ p: [tailBase[0] + girth * 0.15, tailBase[1], 0], ry: girth * (d.tailR ?? 0.2), rz: girth * (d.tailR ?? 0.2) }, { p: [tailBase[0] - tl * 0.45, tailBase[1] - tl * (d.tailDroop ?? 0.55) * 0.4, 0], ry: girth * (d.tailR ?? 0.2) * 0.65, rz: girth * (d.tailR ?? 0.2) * 0.65 }, { p: [tailBase[0] - tl * 0.7, tailBase[1] - tl * (d.tailDroop ?? 0.55), 0], ry: girth * 0.04 + (d.tuft || 0), rz: girth * 0.04 + (d.tuft || 0) }], Math.max(4, seg - 3));
    // legs
    for (let k = 0; k < 4; k++) {
      const u = b.bones[legs[k]].pivot, kn = b.bones[knee[k]].pivot;
      const r = d.legR * (k < 2 ? 1 : 1.04);
      b.bone(legs[k]);
      coat();
      b.loft([{ p: [u[0], u[1] + girth * 0.4, u[2] * 0.85], ry: r * 2.0, rz: r * 1.35 }, { p: [(u[0] + kn[0]) / 2, (u[1] + kn[1]) / 2, u[2]], ry: r * 1.3, rz: r * 1.1 }, { p: kn, ry: r * 0.92, rz: r * 0.9 }], seg - 2);
      b.bone(knee[k]);
      const foot = [u[0], d.hoofH ?? r * 0.8, u[2]];
      b.loft([{ p: kn, ry: r * 0.92, rz: r * 0.9 }, { p: [(kn[0] + foot[0]) / 2, (kn[1] + foot[1]) / 2, u[2]], ry: r * (d.column ? 0.9 : 0.62), rz: r * (d.column ? 0.9 : 0.62) }, { p: foot, ry: r * (d.column ? 1.05 : 0.66), rz: r * (d.column ? 1.05 : 0.66) }], seg - 2);
      b.paint(d.hoof ?? 0x2a2018, HORN, 0);
      b.loft([{ p: [foot[0] + r * 0.1, foot[1] + 0.01, u[2]], ry: r * (d.column ? 1.1 : 0.8), rz: r * (d.column ? 1.1 : 0.8) }, { p: [foot[0] + r * 0.18, 0, u[2]], ry: r * (d.column ? 1.2 : 0.95), rz: r * (d.column ? 1.2 : 0.95) }], seg - 2);
      if (d.shag && lod === 0) {
        b.bone(legs[k]);
        const hr = rng(911 + k);
        const tone = new THREE.Color(d.color);
        for (let h = 0; h < 46; h++) {
          const a = hr.range(0, TAU), t = hr.range(0, 0.75);
          const rad = lerpR(r * 1.55, r * 1.0, t);
          const x = lerpR(u[0], kn[0], t) + Math.cos(a) * rad, y = lerpR(u[1] + girth * 0.1, kn[1], t), z = u[2] + Math.sin(a) * rad;
          const w = r * hr.range(0.14, 0.3);
          const tx = -Math.sin(a) * w, tz = Math.cos(a) * w;
          b.paint(tone.clone().multiplyScalar(hr.range(0.6, 1.15)), FUR, 0);
          b.sheet([[x + tx, y, z + tz], [x + Math.cos(a) * r * 0.14, y - girth * hr.range(0.25, 0.55), z + Math.sin(a) * r * 0.14], [x - tx, y, z - tz]]);
        }
      }
    }
    if (d.saddle && lod < 2) {
      b.bone(body);
      b.paint(d.saddle, CLOTH, 0);
      b.loft([{ p: [-len * 0.22, shoulder - girth * 0.8, 0], ry: girth * 0.98, rz: wide * 1.08 }, { p: [len * 0.16, shoulder - girth * 0.8, 0], ry: girth * 1.02, rz: wide * 1.1 }], seg + 2, false, false);
    }
    return b;
  };
}

// lateral-sequence walk; amp scales swing
export function quadWalk(stride, amp = 0.34, extra = {}) {
  const leg = (ph) => [0, amp, ph, 0];
  const knee = (ph) => [0, -amp * 1.7, ph + 0.25, 10];
  return {
    stride,
    bob: stride * 0.008,
    bones: {
      1: [0, 0.05, 0.1, 0, 0, 0, 0.06, 0.6],
      2: [0, 0.05, 0.35, 0, 0, 0, 0.18, 0.43],
      3: [0, 0.2, 0.2, 1, 0, 0, 0.15, 1.3],
      4: leg(0.25), 5: knee(0.25), 6: leg(0.75), 7: knee(0.75), 8: leg(0.0), 9: knee(0.0), 10: leg(0.5), 11: knee(0.5),
      12: [0, 0.14, 0.0, 0, 0, 0, 0.18, 0.8],
      13: [0, 0.2, 0.2, 0, 0, 0, 0.3, 1.1],
      ...extra,
    },
  };
}
// head down, cropping the ground, now and then looking up
export function quadGraze(neckDown = -1.0, extra = {}) {
  return {
    rate: 0.14,
    bones: {
      1: [neckDown, 0.06, 0, 0, 0, 0, 0.13, 0.35],
      2: [neckDown * -0.25, 0.09, 0.3, 0, 0, 0, 0.1, 2.6],
      3: [0, 0, 0, 1, 0, 0, 0.35, 2.1],
      4: [0.06, 0, 0, 0], 6: [-0.05, 0, 0, 0], 8: [-0.04, 0, 0, 0], 10: [0.07, 0, 0, 0],
      12: [0.1, 0, 0, 0, 0, 0, 0.25, 1.0],
      13: [0.15, 0, 0, 0, 0, 0, 0.45, 1.4],
      ...extra,
    },
  };
}
export const quadStand = (extra = {}) => quadGraze(0.02, extra);

export const BEASTS = {
  mammoth: { len: 2.7, hip: 3.0, shoulder: 3.5, girth: 1.05, wide: 0.95, neck: 0.8, neckAngle: 0.45, headLen: 1.05, headR: 0.62, headDrop: 0.9, hump: 0.35, color: 0x40281a, kind: FUR, shag: true, trunk: 2.5, tusks: 2.6, ears: 0.5, earFlap: true, legR: 0.27, column: true, tail: 1.1, tuft: 0.08, hoof: 0x2c2218 },
  rhino: { len: 2.0, hip: 1.65, shoulder: 1.95, girth: 0.72, wide: 0.66, neck: 0.7, neckAngle: -0.05, headLen: 0.95, headR: 0.36, headDrop: 0.35, hump: 0.28, color: 0x7a5634, kind: FUR, shag: true, noseHorn: 0.95, ears: 0.24, legR: 0.2, column: true, tail: 0.6, tuft: 0.05 },
  reindeer: { len: 1.05, hip: 1.12, shoulder: 1.2, girth: 0.34, wide: 0.28, neck: 0.55, neckAngle: 0.75, headLen: 0.42, headR: 0.13, color: 0x5f4d3c, kind: FUR, antlers: 0.8, ears: 0.14, legR: 0.062, tail: 0.25, tuft: 0.03, mane: 0xd8d0c0 },
  deer: { len: 1.0, hip: 1.05, shoulder: 1.1, girth: 0.3, wide: 0.24, neck: 0.52, neckAngle: 0.9, headLen: 0.34, headR: 0.11, color: 0x85572f, kind: FUR, antlers: 0.62, ears: 0.16, legR: 0.05, tail: 0.2, tuft: 0.03 },
  hind: { len: 0.95, hip: 0.98, shoulder: 1.02, girth: 0.27, wide: 0.22, neck: 0.48, neckAngle: 0.9, headLen: 0.31, headR: 0.1, color: 0x946640, kind: FUR, ears: 0.17, legR: 0.045, tail: 0.2, tuft: 0.03 },
  dog: { len: 0.55, hip: 0.55, shoulder: 0.6, girth: 0.17, wide: 0.14, neck: 0.22, neckAngle: 0.8, headLen: 0.24, headR: 0.095, color: 0x8a7458, kind: FUR, ears: 0.1, legR: 0.036, tail: 0.5, tailDroop: -0.6, tailR: 0.3 },
  horse: { len: 1.25, hip: 1.6, shoulder: 1.62, girth: 0.45, wide: 0.34, neck: 0.78, neckAngle: 0.95, headLen: 0.62, headR: 0.17, headDrop: 0.85, color: 0x5a3018, kind: HIDE, mane: 0x14100c, ears: 0.17, legR: 0.075, tail: 1.2, tailDroop: 0.75, tailR: 0.3, tuft: 0.1 },
  ox: { len: 1.45, hip: 1.45, shoulder: 1.55, girth: 0.55, wide: 0.46, neck: 0.55, neckAngle: 0.2, headLen: 0.52, headR: 0.22, headDrop: 0.7, hump: 0.2, color: 0x9a7a54, kind: HIDE, horns: 0.55, ears: 0.17, legR: 0.1, tail: 1.15, tailDroop: 0.85, tailR: 0.1, tuft: 0.07 },
  cow: { len: 1.35, hip: 1.38, shoulder: 1.4, girth: 0.52, wide: 0.44, neck: 0.5, neckAngle: 0.35, headLen: 0.5, headR: 0.19, headDrop: 0.7, color: 0x7a3c1c, kind: HIDE, horns: 0.28, ears: 0.18, legR: 0.085, tail: 1.1, tailDroop: 0.85, tailR: 0.09, tuft: 0.07 },
  donkey: { len: 0.95, hip: 1.12, shoulder: 1.1, girth: 0.34, wide: 0.27, neck: 0.5, neckAngle: 0.8, headLen: 0.46, headR: 0.13, headDrop: 0.8, color: 0x807466, kind: FUR, mane: 0x2a241e, ears: 0.32, legR: 0.055, tail: 0.7, tailDroop: 0.8, tuft: 0.06 },
  goat: { len: 0.6, hip: 0.68, shoulder: 0.7, girth: 0.2, wide: 0.17, neck: 0.3, neckAngle: 0.85, headLen: 0.24, headR: 0.08, headDrop: 0.8, color: 0xc4b49a, kind: FUR, horns: 0.28, ears: 0.12, legR: 0.032, tail: 0.18, tailDroop: -0.7 },
  sheep: { len: 0.65, hip: 0.72, shoulder: 0.74, girth: 0.3, wide: 0.27, neck: 0.24, neckAngle: 0.6, headLen: 0.24, headR: 0.095, color: 0xd9d0bc, kind: FUR, shag: true, ears: 0.1, legR: 0.038, tail: 0.15, tailR: 0.4 },
  pig: { len: 0.75, hip: 0.68, shoulder: 0.66, girth: 0.3, wide: 0.26, neck: 0.18, neckAngle: 0.1, headLen: 0.34, headR: 0.15, headDrop: 0.55, snout: 0.45, color: 0xc08a74, kind: HIDE, ears: 0.13, legR: 0.055, tail: 0.25 },
  ceratops: { len: 3.2, hip: 2.75, shoulder: 2.35, girth: 1.05, wide: 1.0, neck: 0.75, neckAngle: 0.0, headLen: 1.45, headR: 0.55, headDrop: 0.45, snout: 0.35, color: 0x6e6238, kind: SCALE, frill: 1.25, frillColor: 0x8a5a2c, noseHorn: 0.55, legR: 0.33, column: true, tail: 2.8, tailR: 0.55, tailDroop: 0.45, hoof: 0x3a3022 },
};

// ── tyrannosaur and its smaller kin (length ≈ 12 m at scale 1) ───────────
// bones: 0 hips, 1 neck, 2 head, 3 jaw, 4 5 6 tail, 7 8 9 L leg, 10 11 12 R leg, 13 14 arms
export function theropod({ color = 0x5c4a2a, feathers = null, scale = 1 } = {}) {
  return (lod) => {
    const b = new Body();
    b.sub = [4, 2, 1][lod];
    const seg = [20, 11, 6][lod];
    const S = (p) => [p[0] * scale, p[1] * scale, p[2] * scale];
    const hips = b.joint(S([0, 3.55, 0]));
    const neck = b.joint(S([2.3, 3.95, 0]), hips);
    const head = b.joint(S([3.55, 4.85, 0]), neck);
    const jaw = b.joint(S([3.8, 4.5, 0]), head);
    const t1 = b.joint(S([-1.0, 3.65, 0]), hips);
    const t2 = b.joint(S([-3.2, 3.6, 0]), t1);
    const t3 = b.joint(S([-5.0, 3.5, 0]), t2);
    const legs = [];
    for (const s of [1, -1]) {
      const th = b.joint(S([0.0, 3.35, 0.62 * s]), hips);
      const sh = b.joint(S([0.75, 2.05, 0.72 * s]), th);
      const ft = b.joint(S([-0.2, 0.75, 0.72 * s]), sh);
      legs.push([th, sh, ft]);
    }
    const arms = [b.joint(S([2.35, 3.35, 0.55]), hips), b.joint(S([2.35, 3.35, -0.55]), hips)];
    const R = (p, ry, rz, bn, b2, w) => ({ p: S(p), ry: ry * scale, rz: rz * scale, b: bn, b2: b2 ?? bn, w: w ?? 0 });
    const hide = () => b.paint(color, SCALE, 0);
    hide();
    // one continuous loft from snout of the neck to the tip of the tail
    b.loft(
      [
        R([3.75, 4.72, 0], 0.4, 0.34, head),
        R([3.15, 4.5, 0], 0.55, 0.42, neck, head, 0.4),
        R([2.5, 4.0, 0], 0.72, 0.55, neck),
        R([1.8, 3.62, 0], 1.0, 0.75, hips, neck, 0.35),
        R([0.8, 3.45, 0], 1.12, 0.82, hips),
        R([-0.2, 3.55, 0], 1.02, 0.8, hips),
        R([-1.2, 3.68, 0], 0.76, 0.6, t1, hips, 0.4),
        R([-2.4, 3.68, 0], 0.55, 0.42, t1),
        R([-3.4, 3.62, 0], 0.4, 0.3, t2),
        R([-4.5, 3.55, 0], 0.29, 0.21, t2, t3, 0.4),
        R([-5.7, 3.52, 0], 0.18, 0.13, t3),
        R([-6.8, 3.6, 0], 0.05, 0.04, t3),
      ],
      seg,
    );
    // skull: deep, blunt, heavy
    b.bone(head);
    hide();
    b.loft([R([3.4, 4.9, 0], 0.5, 0.45, head), R([4.1, 5.02, 0], 0.55, 0.47, head), R([4.8, 4.85, 0], 0.4, 0.3, head), R([5.55, 4.72, 0], 0.3, 0.2, head), R([5.8, 4.68, 0], 0.14, 0.12, head)], seg);
    b.bone(jaw);
    hide();
    b.loft([R([3.7, 4.42, 0], 0.3, 0.4, jaw), R([4.5, 4.22, 0], 0.21, 0.3, jaw), R([5.2, 4.2, 0], 0.15, 0.2, jaw), R([5.6, 4.24, 0], 0.07, 0.1, jaw)], seg - 4);
    if (lod < 2) {
      b.paint(0x7a1c14, HIDE, 0);
      b.loft([R([3.9, 4.46, 0], 0.07, 0.26, jaw), R([5.3, 4.36, 0], 0.04, 0.12, jaw)], 6);
      b.paint(0xefe4c4, HORN, 0);
      for (const s of [1, -1])
        for (let i = 0; i < 9; i++) {
          const x = 4.2 + i * 0.165;
          const z = (0.31 - i * 0.021) * s;
          b.bone(head);
          b.cone(S([x, 4.56 + i * 0.004, z]), S([x - 0.02, 4.36 - (i % 3) * 0.02, z * 1.02]), 0.035 * scale, 4);
          b.bone(jaw);
          b.cone(S([x + 0.07, 4.34, z * 0.92]), S([x + 0.06, 4.52 + (i % 2) * 0.02, z * 0.9]), 0.028 * scale, 4);
        }
      b.bone(head);
      for (const s of [1, -1]) {
        b.paint(0xd9a014, GLOSS, 0);
        b.ball(S([4.28, 5.16, 0.43 * s]), 0.09 * scale, 0.09 * scale, 0.05 * scale, 8, 5);
        b.paint(0x050402, GLOSS, 0);
        b.ball(S([4.3, 5.16, 0.475 * s]), 0.022 * scale, 0.06 * scale, 0.02 * scale, 5, 4);
        b.paint(color, SCALE, 0);
        b.ball(S([4.2, 5.33, 0.36 * s]), 0.3 * scale, 0.12 * scale, 0.14 * scale, 8, 5);
        b.paint(0x120c06, HIDE, 0);
        b.ball(S([5.6, 4.86, 0.11 * s]), 0.05 * scale, 0.035 * scale, 0.04 * scale, 5, 4);
      }
    }
    // legs
    for (let k = 0; k < 2; k++) {
      const s = k === 0 ? 1 : -1;
      const [th, sh, ft] = legs[k];
      hide();
      b.loft([R([-0.2, 3.75, 0.55 * s], 0.7, 0.4, th), R([0.35, 2.85, 0.72 * s], 0.62, 0.42, th), R([0.78, 2.05, 0.74 * s], 0.34, 0.3, th)], seg - 4);
      b.loft([R([0.78, 2.1, 0.74 * s], 0.34, 0.28, sh), R([0.25, 1.45, 0.73 * s], 0.28, 0.22, sh), R([-0.22, 0.75, 0.72 * s], 0.17, 0.16, sh)], seg - 5);
      b.loft([R([-0.22, 0.8, 0.72 * s], 0.18, 0.17, ft), R([0.1, 0.3, 0.72 * s], 0.15, 0.2, ft), R([0.28, 0.13, 0.72 * s], 0.13, 0.26, ft)], seg - 5);
      b.bone(ft);
      for (const t of [-0.28, 0, 0.28]) {
        b.paint(color, SCALE, 0);
        b.loft([R([0.2, 0.15, 0.72 * s + t * 0.4], 0.11, 0.1, ft), R([0.8 - Math.abs(t) * 0.4, 0.09, 0.72 * s + t], 0.08, 0.07, ft)], 5);
        b.paint(0x1c140c, HORN, 0);
        b.cone(S([0.78 - Math.abs(t) * 0.4, 0.11, 0.72 * s + t]), S([1.1 - Math.abs(t) * 0.4, 0.0, 0.72 * s + t * 1.1]), 0.065 * scale, 5);
      }
      // small arms
      hide();
      b.bone(arms[k]);
      b.limb(S([2.35, 3.35, 0.56 * s]), S([2.5, 2.75, 0.66 * s]), 0.14 * scale, 0.09 * scale, 6);
      b.limb(S([2.5, 2.75, 0.66 * s]), S([3.05, 2.7, 0.62 * s]), 0.09 * scale, 0.06 * scale, 6);
      if (lod < 2) {
        b.paint(0x1c140c, HORN, 0);
        for (const t of [0.07, -0.05]) b.cone(S([3.05, 2.7, 0.62 * s + t]), S([3.3, 2.55, 0.62 * s + t * 1.6]), 0.035 * scale, 4);
      }
    }
    // osteoderm ridge and, for the small hunters, a crest of feathers
    if (lod === 0) {
      const spine = [[3.0, 5.06, neck], [2.4, 4.72, neck], [1.5, 4.55, hips], [0.5, 4.57, hips], [-0.5, 4.5, hips], [-1.6, 4.25, t1], [-2.7, 4.12, t1], [-3.8, 3.97, t2], [-5.0, 3.76, t2]];
      for (let i = 0; i < spine.length - 1; i++)
        for (let j = 0; j < 4; j++) {
          const t = j / 4;
          const x = spine[i][0] * (1 - t) + spine[i + 1][0] * t, y = spine[i][1] * (1 - t) + spine[i + 1][1] * t;
          b.bone(spine[i][2]);
          if (feathers) {
            b.paint(feathers, FEATHER, 0);
            b.cone(S([x, y - 0.08, 0]), S([x - 0.55, y + 0.45, (j % 2 ? 0.08 : -0.08)]), 0.09 * scale, 4);
          } else {
            b.paint(0x3a2c18, HORN, 0);
            b.cone(S([x, y - 0.06, 0]), S([x - 0.1, y + 0.13, 0]), 0.075 * scale, 4);
          }
        }
    }
    return b;
  };
}
export const THERO_ANIM = {
  walk: { stride: 5.2, bob: 0.09, bobPhase: 0.125, bones: { 0: [0, 0.02, 0.25, 0], 1: [0, 0.06, 0.0, 0, 0, 0, 0.14, 0.5], 2: [0, 0.05, 0.25, 0, 0, 0, 0.16, 0.7], 3: [-0.03, 0, 0, 0, 0, 0, 0.05, 1.3], 4: [0, 0.07, 0.0, 2], 5: [0, 0.1, 0.1, 2], 6: [0, 0.14, 0.2, 2], 7: [0, 0.38, 0.0, 0], 8: [0, -0.55, 0.25, 10], 9: [0, 0.6, 0.3, 10], 10: [0, 0.38, 0.5, 0], 11: [0, -0.55, 0.75, 10], 12: [0, 0.6, 0.8, 10], 13: [0, 0, 0, 0, 0, 0, 0.12, 1.1], 14: [0, 0, 0, 0, 0, 0, 0.12, 1.3] } },
  roar: { rate: 0.12, bones: { 0: [0.02, 0, 0, 0, 0, 0, 0.02, 0.7], 1: [0.18, 0.2, 0, 10], 2: [0.08, 0.25, 0.04, 10, 0, 0, 0.05, 9.0], 3: [-0.08, -0.5, 0.06, 10, 0, 0, 0.04, 11.0], 4: [0, 0, 0, 2, 0, 0, 0.12, 0.8], 5: [0, 0, 0, 2, 0, 0, 0.18, 0.8], 6: [0, 0, 0, 2, 0, 0, 0.25, 0.8], 13: [0, 0, 0, 0, 0, 0, 0.2, 2.1], 14: [0, 0, 0, 0, 0, 0, 0.2, 2.4] } },
  feed: { rate: 0.55, bones: { 0: [-0.14, 0.02, 0, 0], 1: [-0.75, 0.18, 0, 0], 2: [-0.35, 0.22, 0.2, 0, 0, 0, 0.1, 5.0], 3: [-0.2, -0.22, 0.4, 0], 4: [0.1, 0, 0, 0], 5: [0, 0, 0, 2, 0, 0, 0.16, 1.1], 7: [0.15, 0, 0, 0], 8: [-0.3, 0, 0, 0], 9: [0.18, 0, 0, 0] } },
};

// ── titanosaur: 30 m of neck, barrel and tail ─────────────────────────────
// bones: 0 body, 1 2 3 neck, 4 head, 5 6 7 tail, 8..15 legs
export function sauropod({ color = 0x6a6a58 } = {}) {
  return (lod) => {
    const b = new Body();
    b.sub = [4, 2, 1][lod];
    const seg = [22, 12, 7][lod];
    const body = b.joint([0, 5.0, 0]);
    const n1 = b.joint([4.0, 6.4, 0], body);
    const n2 = b.joint([6.9, 8.6, 0], n1);
    const n3 = b.joint([9.1, 11.0, 0], n2);
    const head = b.joint([11.0, 13.2, 0], n3);
    const t1 = b.joint([-4.0, 5.9, 0], body);
    const t2 = b.joint([-8.2, 4.9, 0], t1);
    const t3 = b.joint([-12.2, 3.6, 0], t2);
    const legs = [];
    for (const [x, s] of [[2.9, 1], [2.9, -1], [-3.0, 1], [-3.0, -1]]) {
      const u = b.joint([x, 4.9, 1.65 * s], body);
      legs.push([u, b.joint([x + (x > 0 ? 0.15 : -0.2), 2.45, 1.7 * s], u), x, s]);
    }
    const R = (p, ry, rz, bn, b2, w) => ({ p, ry, rz, b: bn, b2: b2 ?? bn, w: w ?? 0 });
    b.paint(color, SCALE, 0);
    b.loft(
      [
        R([11.15, 13.3, 0], 0.4, 0.34, head),
        R([10.3, 12.45, 0], 0.42, 0.38, n3, head, 0.4),
        R([9.1, 11.0, 0], 0.55, 0.5, n3, n2, 0.5),
        R([8.0, 9.75, 0], 0.7, 0.62, n2),
        R([6.9, 8.55, 0], 0.85, 0.76, n2, n1, 0.5),
        R([5.4, 7.25, 0], 1.18, 1.0, n1),
        R([4.0, 6.2, 0], 1.75, 1.45, body, n1, 0.35),
        R([2.4, 5.55, 0], 2.3, 2.05, body),
        R([0, 5.3, 0], 2.45, 2.2, body),
        R([-2.4, 5.6, 0], 2.1, 1.9, body),
        R([-4.2, 5.7, 0], 1.35, 1.2, t1, body, 0.4),
        R([-6.2, 5.35, 0], 0.88, 0.76, t1),
        R([-8.2, 4.9, 0], 0.62, 0.52, t2, t1, 0.5),
        R([-10.3, 4.25, 0], 0.43, 0.35, t2),
        R([-12.2, 3.6, 0], 0.3, 0.24, t3, t2, 0.5),
        R([-14.6, 2.95, 0], 0.17, 0.13, t3),
        R([-17.0, 2.7, 0], 0.045, 0.035, t3),
      ],
      seg,
    );
    b.bone(head);
    b.loft([R([10.95, 13.35, 0], 0.4, 0.34, head), R([11.65, 13.45, 0], 0.46, 0.4, head), R([12.25, 13.12, 0], 0.3, 0.28, head), R([12.65, 12.98, 0], 0.17, 0.2, head)], seg - 4);
    if (lod < 2) {
      for (const s of [1, -1]) {
        b.paint(0x1a1208, GLOSS, 0);
        b.ball([11.75, 13.58, 0.37 * s], 0.08, 0.08, 0.05, 6, 4);
        b.paint(color, SCALE, 0);
        b.ball([11.72, 13.72, 0.3 * s], 0.2, 0.08, 0.11, 6, 4);
      }
      // a row of bony plates along the back
      b.paint(0x4c4a38, HORN, 0);
      const spine = [[5.6, 8.35, n1], [3.8, 7.85, body], [2.2, 7.8, body], [0.5, 7.75, body], [-1.2, 7.72, body], [-2.9, 7.5, body], [-4.6, 6.95, t1], [-6.4, 6.15, t1]];
      for (let i = 0; i < spine.length - 1; i++)
        for (let j = 0; j < 3; j++) {
          const t = j / 3;
          b.bone(spine[i][2]);
          const x = spine[i][0] * (1 - t) + spine[i + 1][0] * t, y = spine[i][1] * (1 - t) + spine[i + 1][1] * t;
          for (const z of [-0.4, 0.4]) b.ball([x, y - 0.12, z], 0.17, 0.15, 0.13, 5, 3);
        }
    }
    for (const [u, kn, x, s] of legs) {
      b.paint(color, SCALE, 0);
      b.loft([R([x, 5.4, 1.35 * s], 1.15, 0.75, u), R([x + (x > 0 ? 0.1 : -0.12), 3.7, 1.68 * s], 0.72, 0.62, u), R([x + (x > 0 ? 0.15 : -0.2), 2.45, 1.7 * s], 0.52, 0.5, u)], seg - 5);
      b.loft([R([x + (x > 0 ? 0.15 : -0.2), 2.55, 1.7 * s], 0.52, 0.5, kn), R([x, 1.3, 1.7 * s], 0.43, 0.43, kn), R([x, 0.18, 1.7 * s], 0.56, 0.58, kn), R([x + 0.05, 0.0, 1.7 * s], 0.6, 0.62, kn)], seg - 5);
      if (lod === 0) {
        b.bone(kn);
        b.paint(0x2c2820, HORN, 0);
        for (const t of [-0.3, 0, 0.3]) b.ball([x + 0.55 - Math.abs(t) * 0.3, 0.14, 1.7 * s + t], 0.14, 0.14, 0.11, 6, 4);
      }
    }
    return b;
  };
}
export const SAURO_ANIM = {
  walk: { stride: 6.8, bob: 0.07, bones: { 0: [0, 0.012, 0, 0], 1: [0, 0.035, 0.2, 0, 0, 0, 0.07, 0.31], 2: [0, 0.035, 0.3, 0, 0, 0, 0.06, 0.23], 3: [0, 0.03, 0.4, 0, 0, 0, 0.07, 0.4], 4: [0, 0.04, 0.5, 0, 0, 0, 0.16, 0.5], 5: [0, 0.05, 0.0, 2], 6: [0, 0.09, 0.12, 2], 7: [0, 0.13, 0.24, 2], 8: [0, 0.25, 0.25, 0], 9: [0, -0.4, 0.5, 10], 10: [0, 0.25, 0.75, 0], 11: [0, -0.4, 1.0, 10], 12: [0, 0.25, 0.0, 0], 13: [0, -0.4, 0.25, 10], 14: [0, 0.25, 0.5, 0], 15: [0, -0.4, 0.75, 10] } },
  browse: { rate: 0.07, bones: { 1: [-0.1, 0.12, 0, 0, 0, 0, 0.1, 0.27], 2: [-0.14, 0.12, 0.1, 0], 3: [-0.12, 0.12, 0.2, 0, 0, 0, 0.1, 0.4], 4: [0.2, 0.16, 0.3, 0, 0, 0, 0.1, 2.2], 5: [0, 0, 0, 2, 0, 0, 0.1, 0.5], 6: [0, 0, 0, 2, 0, 0, 0.16, 0.45], 7: [0, 0, 0, 2, 0, 0, 0.24, 0.6] } },
  drink: { rate: 0.06, bones: { 1: [-0.75, 0.05, 0, 0], 2: [-0.55, 0.06, 0.1, 0], 3: [-0.4, 0.06, 0.2, 0], 4: [0.65, 0.1, 0.3, 0, 0, 0, 0.08, 1.7], 5: [0, 0, 0, 2, 0, 0, 0.1, 0.5], 6: [0, 0, 0, 2, 0, 0, 0.18, 0.45], 7: [0, 0, 0, 2, 0, 0, 0.25, 0.6] } },
};

// ── things that fly ───────────────────────────────────────────────────────
// bones: 0 body, 1 2 left wing, 3 4 right wing, 5 head
export function flyer({ span = 1.4, body = 0.4, color = 0xe8e8e6, wing = null, beak = 0xd89020, kind = FEATHER, crest = 0, neck = 0.15, tail = 0.2 } = {}) {
  return (lod) => {
    const b = new Body();
    const seg = [9, 6, 4][lod];
    const half = span / 2;
    const r = body * 0.28;
    const core = b.joint([0, 0, 0]);
    const wings = [];
    for (const s of [1, -1]) {
      const a = b.joint([0.05 * body, r * 0.4, s * r * 0.8], core);
      wings.push([a, b.joint([0.05 * body, r * 0.4, s * (r * 0.8 + half * 0.44)], a)]);
    }
    const head = b.joint([body * 0.5, r * 0.3, 0], core);
    b.paint(color, kind === MEMBRANE ? HIDE : kind, 0);
    b.loft([{ p: [-body * 0.55, 0, 0], ry: r * 0.2, rz: r * 0.2 }, { p: [-body * 0.2, 0, 0], ry: r * 0.8, rz: r * 0.8 }, { p: [body * 0.18, r * 0.05, 0], ry: r, rz: r }, { p: [body * 0.48, r * 0.3, 0], ry: r * 0.5, rz: r * 0.5 }], seg);
    b.bone(head);
    const hx = body * 0.5 + neck * span * 0.3, hy = r * 0.3 + neck * span * 0.12;
    b.limb([body * 0.46, r * 0.3, 0], [hx, hy, 0], r * 0.45, r * 0.35, seg - 2);
    b.ball([hx + r * 0.25, hy + r * 0.05, 0], r * 0.55, r * 0.46, r * 0.42, seg, Math.max(3, seg - 3));
    b.paint(beak, HORN, 0);
    const bl = kind === MEMBRANE ? span * 0.17 : r * 1.1;
    b.cone([hx + r * 0.65, hy, 0], [hx + r * 0.65 + bl, hy - r * 0.2, 0], r * 0.22, 5);
    if (crest) {
      b.paint(0xc2451c, HIDE, 0);
      b.cone([hx + r * 0.1, hy + r * 0.3, 0], [hx - crest, hy + r * 0.3 + crest * 0.55, 0], r * 0.28, 5);
    }
    if (lod < 2) {
      b.paint(0x0a0806, GLOSS);
      for (const s of [1, -1]) b.ball([hx + r * 0.45, hy + r * 0.18, s * r * 0.38], r * 0.09, r * 0.09, r * 0.07, 4, 3);
    }
    // wings: leading bone plus a membrane / feather sheet in two sections
    for (let k = 0; k < 2; k++) {
      const s = k === 0 ? 1 : -1;
      const [a, o] = wings[k];
      const z0 = s * r * 0.7, z1 = s * (r * 0.8 + half * 0.44), z2 = s * half;
      const y = r * 0.4;
      const chord = kind === MEMBRANE ? span * 0.17 : span * 0.15;
      b.paint(wing ?? color, kind, 0);
      b.bone(a);
      b.sheet([[body * 0.24, y, z0], [body * 0.1 + span * 0.05, y + 0.01, z1], [-chord * 0.75, y, z1], [-body * 0.3, y - 0.01, z0]]);
      b.bone(o);
      if (kind === MEMBRANE) {
        b.sheet([[body * 0.1 + span * 0.05, y + 0.01, z1], [0.02, y, z2], [-chord * 0.35, y, s * (half * 0.78)], [-chord * 0.75, y, z1]]);
      } else {
        b.sheet([[body * 0.1 + span * 0.05, y + 0.01, z1], [-span * 0.02, y, z2], [-span * 0.1, y, s * half * 0.9], [-chord * 0.75, y, z1]]);
        if (lod === 0) for (let i = 0; i < 4; i++) b.sheet([[-span * 0.03 - i * 0.02 * span, y, z2 * 0.88], [-span * 0.09 - i * 0.032 * span, y, z2 * (1.03 - i * 0.05)], [-span * 0.07 - i * 0.026 * span, y, z2 * (0.86 - i * 0.03)]]);
      }
      if (lod < 2) {
        b.paint(color, HIDE, 0);
        b.bone(a);
        b.limb([body * 0.22, y, z0], [body * 0.1 + span * 0.05, y + 0.012, z1], r * 0.22, r * 0.14, 4);
        b.bone(o);
        b.limb([body * 0.1 + span * 0.05, y + 0.012, z1], [0.01, y, z2], r * 0.13, r * 0.03, 4);
      }
    }
    b.bone(core);
    b.paint(wing ?? color, kind === MEMBRANE ? HIDE : kind, 0);
    if (tail) b.sheet([[-body * 0.45, 0.01, r * 0.2], [-body * 0.45 - tail, 0.0, r * 0.9], [-body * 0.45 - tail, 0.0, -r * 0.9], [-body * 0.45, 0.01, -r * 0.2]]);
    // feet trail behind
    if (lod === 0) {
      b.paint(beak, HORN, 0);
      for (const s of [1, -1]) b.limb([-body * 0.2, -r * 0.6, s * r * 0.35], [-body * 0.7, -r * 0.8, s * r * 0.35], r * 0.1, r * 0.06, 4);
    }
    return b;
  };
}
// rate in wing beats per second; glide = fraction of time held still
export function flyAnim(rate = 2.2, amp = 0.55, bank = 0.18) {
  return {
    rate,
    stride: 1000,
    bones: { 1: [0.02, amp * 0.75, 0, 1], 2: [0.0, amp * 0.65, -0.17, 1], 3: [-0.02, -amp * 0.75, 0, 1], 4: [0.0, -amp * 0.65, -0.17, 1], 5: [0, 0, 0, 2, 0, 0, 0.25, 0.8] },
    bob: amp * 0.06,
    roll: bank,
  };
}
// birds on a path cover ground by speed, so the beat is tied to time
export function flockAnim(rate, amp, bank) {
  const a = flyAnim(rate, amp, bank);
  a.stride = 1e6;
  return a;
}

export function dragonfly() {
  return (lod) => {
    const b = new Body();
    const core = b.joint([0, 0, 0]);
    const w = [b.joint([0.03, 0.02, 0.015], core), b.joint([0.03, 0.02, -0.015], core), b.joint([-0.03, 0.02, 0.015], core), b.joint([-0.03, 0.02, -0.015], core)];
    b.paint(0x1c9fb0, GLOSS, 0);
    b.loft([{ p: [-0.34, 0, 0], ry: 0.008, rz: 0.008 }, { p: [-0.05, 0.005, 0], ry: 0.018, rz: 0.018 }, { p: [0.05, 0.012, 0], ry: 0.035, rz: 0.032 }, { p: [0.11, 0.01, 0], ry: 0.022, rz: 0.022 }], 6);
    b.paint(0x2a7a2a, GLOSS, 0);
    for (const s of [1, -1]) b.ball([0.12, 0.022, s * 0.022], 0.022, 0.022, 0.022, 6, 4);
    b.paint(0xbfe8ee, MEMBRANE, 0);
    const wing = (k, x, s) => {
      b.bone(w[k]);
      b.sheet([[x + 0.012, 0.025, 0.015 * s], [x + 0.045, 0.027, 0.2 * s], [x + 0.01, 0.027, 0.33 * s], [x - 0.035, 0.025, 0.2 * s], [x - 0.018, 0.025, 0.015 * s]]);
    };
    wing(0, 0.04, 1);
    wing(1, 0.04, -1);
    wing(2, -0.035, 1);
    wing(3, -0.035, -1);
    return b;
  };
}
export const DRAGON_ANIM = { rate: 9, stride: 1e6, bob: 0.03, bones: { 1: [0, 0.5, 0, 1], 2: [0, -0.5, 0, 1], 3: [0, 0.5, 0.5, 1], 4: [0, -0.5, 0.5, 1] } };

// a closed circling route in the air, as path points
export function orbit(cx, cy, cz, rx, rz, wobble = 6, n = 24, phase = 0, dir = 1) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = phase + dir * (i / n) * Math.PI * 2;
    pts.push([cx + Math.cos(a) * rx, cy + Math.sin(a * 2 + phase) * wobble, cz + Math.sin(a) * rz]);
  }
  return pts;
}
