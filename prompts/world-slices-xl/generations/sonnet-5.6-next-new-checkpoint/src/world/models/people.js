// People: 1.75 m, facing +x. Bone ids drive the vertex rig in render/rig.js:
// 0 torso, 1 head, 2/3 left arm, 4/5 right arm, 6/7 left leg, 8/9 right leg.
// Colour channels (param*10): 1 skin, 2 tinted top, 3 trousers, 4 hair, 5 accent.
import { Geo, M } from '../geo.js';
import { TAU } from '../../lib/math.js';

const skin = (b) => ({ c: [0.4, 0.2, 0.1], m: M.PLAIN, p: 0.1, b });
const top = (b) => ({ c: [0.86, 0.86, 0.86], m: M.FABRIC, p: 0.2, b });
const bot = (b) => ({ c: [0.2, 0.2, 0.2], m: M.FABRIC, p: 0.3, b });
const hair = (b) => ({ c: [0.02, 0.015, 0.01], m: M.PLAIN, p: 0.4, b });
const accent = (b) => ({ c: [0.55, 0.45, 0.4], m: M.FABRIC, p: 0.5, b });
const flat = (c, b = 0, m = M.PLAIN) => ({ c, m, p: 0, b });

const ring = (cx, y, cz, rx, rz, n) => {
  const out = [];
  for (let k = 0; k < n; k++) {
    const a = (k / n) * TAU;
    out.push([cx + Math.cos(a) * rx, y, cz + Math.sin(a) * rz]);
  }
  return out;
};
const loft = (g, specs, n, caps = true) => g.loft(specs.map(([y, rx, rz, cx = 0]) => ring(cx, y, 0, rx, rz, n)), { flip: true, caps });

export const PEOPLE = ['man', 'woman', 'robe', 'sari', 'sariveil', 'kurta', 'hiker', 'farmer', 'rafter', 'shuka', 'beach', 'beachm', 'photog', 'kimono'];

// hidden: under cloth that reaches the ankles only the feet and the foot of the shin exist, so
// nothing can poke through it. under: thighs slimmed to stay inside a knee-length hem.
function legs(g, lod, { bare = false, shorts = false, hidden = false, under = false, shoes = [0.025, 0.022, 0.02] } = {}) {
  const sides = lod === 0 ? 9 : 4;
  const naked = bare || shorts;
  const k = under ? 0.8 : 1;
  for (const [s, up, low] of [[-1, 6, 7], [1, 8, 9]]) {
    const z = 0.095 * s;
    if (hidden) {
      g.style(naked ? skin(low) : bot(low));
      g.tube([[0, 0.34, z * 0.85], [0, 0.2, z * 0.85], [0, 0.07, z * 0.85]], [0.042, 0.04, 0.036], sides);
      g.style(bare ? skin(low) : flat(shoes, low));
      if (lod === 0) g.rbox(0.05, 0.0, z * 0.85, bare ? 0.24 : 0.25, bare ? 0.065 : 0.08, bare ? 0.09 : 0.1, bare ? 0.024 : 0.032);
      else g.box(0.04, 0.0, z * 0.85, 0.23, 0.08, 0.095);
      continue;
    }
    g.style(bare ? skin(up) : bot(up));
    // bare legs follow the muscle; trouser legs hang almost straight
    if (naked) g.tube([[0, 0.96, z], [0.006, 0.82, z], [0.006, 0.66, z], [0.002, 0.55, z], [0, 0.488, z]], [0.083 * k, 0.078 * k, 0.064 * k, 0.054, 0.052], sides);
    else g.tube([[0, 0.96, z], [0.004, 0.76, z], [0, 0.58, z], [0, 0.482, z]], [0.086 * k, 0.074 * k, 0.064 * k, 0.061 * k], sides);
    if (shorts) {
      g.style(bot(up));
      g.tube([[0, 0.97, z], [0.002, 0.70, z]], [0.092, 0.08], sides);
    }
    // a round knee on the pivot keeps the leg whole however far it bends
    if (lod === 0) {
      g.style(naked ? skin(up) : bot(up));
      const kr = naked ? 0.0525 : 0.0605;
      g.sphere(0.001, 0.502, z, kr, kr * 1.08, kr, 9, 6);
    }
    g.style(naked ? skin(low) : bot(low));
    if (naked) g.tube([[0, 0.522, z], [0, 0.45, z], [-0.012, 0.36, z], [-0.006, 0.22, z], [0, 0.07, z]], [0.0515, 0.05, 0.054, 0.041, 0.035], sides);
    else g.tube([[0, 0.526, z], [0, 0.4, z], [-0.002, 0.22, z], [0, 0.075, z]], [0.06, 0.058, 0.052, 0.05], sides);
    g.style(bare ? skin(low) : flat(shoes, low));
    if (lod === 0) g.rbox(0.05, 0.0, z, bare ? 0.25 : 0.265, bare ? 0.065 : 0.085, bare ? 0.092 : 0.108, bare ? 0.024 : 0.034);
    else g.box(0.04, 0.0, z, 0.24, 0.08, 0.1);
  }
}

function arms(g, lod, { sleeve = 'long' } = {}) {
  const sides = lod === 0 ? 7 : 4;
  for (const [s, up, low] of [[-1, 2, 3], [1, 4, 5]]) {
    const z = 0.228 * s;
    g.style(sleeve === 'none' ? skin(up) : top(up));
    if (lod === 0) g.sphere(0, 1.415, z * 0.9, 0.058, 0.062, 0.058, 8, 6);
    g.tube([[0, 1.43, z * 0.9], [0, 1.28, z * 1.07], [0, 1.115, z * 1.09]], [0.058, 0.043, 0.036], sides);
    if (lod === 0) {
      g.style(sleeve === 'none' ? skin(up) : sleeve === 'long' ? top(up) : skin(up));
      g.sphere(0, 1.121, z * 1.09, 0.0368, 0.04, 0.0368, 7, 5);
    }
    g.style(sleeve === 'long' ? top(low) : skin(low));
    g.tube([[0, 1.13, z * 1.09], [0.006, 0.99, z * 1.11], [0.014, 0.865, z * 1.12]], [0.037, 0.033, 0.025], sides);
    g.style(skin(low));
    if (lod === 0) {
      g.sphere(0.018, 0.815, z * 1.12, 0.028, 0.055, 0.02, 7, 5);
      g.tube([[0.03, 0.84, z * 1.12], [0.052, 0.80, z * 1.1]], 0.011, 4);
    } else g.box(0.016, 0.77, z * 1.12, 0.045, 0.09, 0.035);
  }
}

function torso(g, lod, { bare = false, hips = bot, slim = 1 } = {}) {
  const n = lod === 0 ? 12 : 6;
  g.style(hips(0));
  loft(g, [[0.88, 0.092 * slim, 0.14 * slim], [0.95, 0.108 * slim, 0.158 * slim], [1.02, 0.096 * slim, 0.146 * slim]], n);
  g.style(bare ? skin(0) : top(0));
  if (lod === 0) loft(g, [[1.0, 0.098, 0.15], [1.12, 0.098, 0.152], [1.27, 0.122, 0.18], [1.38, 0.115, 0.208], [1.45, 0.085, 0.19], [1.49, 0.05, 0.09]], n);
  else loft(g, [[1.0, 0.1, 0.15], [1.3, 0.12, 0.185], [1.43, 0.095, 0.205], [1.49, 0.05, 0.08]], n);
}

function head(g, lod, { hairStyle = 'short', hat = null } = {}) {
  g.style(skin(1));
  g.tube([[0, 1.45, 0], [0.006, 1.56, 0]], [0.05, 0.047], lod === 0 ? 8 : 5);
  g.sphere(0.008, 1.64, 0, 0.098, 0.122, 0.09, lod === 0 ? 14 : 7, lod === 0 ? 10 : 5);
  if (lod === 0) {
    g.sphere(0.104, 1.625, 0, 0.018, 0.026, 0.016, 6, 4);
    for (const s of [-1, 1]) {
      g.sphere(0.008, 1.635, s * 0.089, 0.018, 0.028, 0.01, 6, 4);
      g.style(flat([0.012, 0.008, 0.006], 1));
      g.sphere(0.097, 1.652, s * 0.031, 0.006, 0.007, 0.012, 5, 3);
      g.box(0.095, 1.668, s * 0.031, 0.008, 0.007, 0.03);
      g.style(skin(1));
    }
    g.style(flat([0.14, 0.04, 0.035], 1));
    g.box(0.092, 1.578, 0, 0.012, 0.01, 0.036);
  }
  if (hairStyle) {
    g.style(hair(1));
    const seg = lod === 0 ? 14 : 7;
    g.sphere(-0.006, 1.652, 0, 0.109, 0.125, 0.101, seg, lod === 0 ? 6 : 3, 0.22, Math.PI / 2);
    g.sphere(-0.036, 1.64, 0, 0.082, 0.108, 0.1, seg, lod === 0 ? 7 : 3);
    if (hairStyle === 'long') loft(g, [[1.36, 0.035, 0.09, -0.11], [1.47, 0.05, 0.112, -0.085], [1.6, 0.075, 0.108, -0.05], [1.68, 0.07, 0.095, -0.035]], lod === 0 ? 10 : 5);
    if (hairStyle === 'bun') g.sphere(-0.105, 1.69, 0, 0.055, 0.05, 0.055, 8, 5);
  }
  const seg = lod === 0 ? 16 : 7;
  if (hat === 'conical') {
    g.style({ c: [0.5, 0.36, 0.13], m: M.THATCH, b: 1 });
    g.lathe(0, 1.72, 0, [[0.27, -0.015], [0.17, 0.06], [0.07, 0.125], [0.0, 0.15]], seg);
    g.style(flat([0.22, 0.15, 0.05], 1));
    g.lathe(0, 1.712, 0, [[0.02, 0.05], [0.26, -0.012]], seg);
  } else if (hat === 'sun') {
    g.style(accent(1));
    g.lathe(0, 1.718, 0, [[0.19, -0.02], [0.112, 0.012], [0.105, 0.075], [0.06, 0.1], [0, 0.105]], seg);
  } else if (hat === 'cap') {
    g.style(accent(1));
    g.sphere(0.0, 1.69, 0, 0.112, 0.085, 0.105, seg, 4, 0.0, Math.PI / 2);
    g.box(0.135, 1.69, 0, 0.1, 0.012, 0.12);
  } else if (hat === 'helmet') {
    g.style({ c: [0.9, 0.9, 0.9], m: M.PAINT, p: 0.2, b: 1 });
    g.sphere(-0.002, 1.665, 0, 0.132, 0.112, 0.122, seg, 6, -0.1, Math.PI / 2);
  } else if (hat === 'hood') {
    g.style(top(1));
    g.sphere(-0.02, 1.655, 0, 0.122, 0.135, 0.116, seg, 6, 0.1, Math.PI / 2);
    loft(g, [[1.32, 0.045, 0.17, -0.115], [1.47, 0.065, 0.16, -0.085], [1.62, 0.088, 0.122, -0.04], [1.69, 0.08, 0.1, -0.03]], lod === 0 ? 10 : 5);
  } else if (hat === 'turban') {
    g.style(accent(1));
    g.sphere(-0.005, 1.705, 0, 0.122, 0.082, 0.118, seg, 6);
    g.sphere(0.0, 1.75, 0, 0.082, 0.052, 0.082, seg, 4);
  } else if (hat === 'keffiyeh') {
    g.style({ c: [0.8, 0.77, 0.68], m: M.FABRIC, b: 1 });
    g.sphere(-0.012, 1.665, 0, 0.12, 0.118, 0.112, seg, 5, 0.12, Math.PI / 2);
    loft(g, [[1.44, 0.04, 0.13, -0.1], [1.57, 0.062, 0.12, -0.062], [1.69, 0.07, 0.102, -0.034]], lod === 0 ? 10 : 5);
  }
}

// draped cloth uses bone 10 so the vertex shader can stretch it with the stride
function skirt(g, lod, hem, rx, rz, style = top) {
  g.style({ ...style(0), b: 10 });
  const n = lod === 0 ? 14 : 7;
  loft(g, [[hem, rx, rz], [(hem + 1.02) * 0.5, rx * 0.74, rz * 0.8], [0.9, 0.12, 0.17], [1.06, 0.105, 0.156]], n, false);
}

export function personGeometry(kind, lod) {
  const g = new Geo();
  if (lod === 2) return farPerson(g, kind);
  // legs hidden under long cloth take shorter steps (bones 16..19)
  const drape = (from) => { for (let i = from; i < g.count; i++) if (g.bone[i] >= 6 && g.bone[i] <= 9) g.bone[i] += 10; };
  switch (kind) {
    case 'man':
      legs(g, lod); torso(g, lod); arms(g, lod, { sleeve: 'short' }); head(g, lod);
      break;
    case 'woman':
      legs(g, lod, { bare: true, under: true }); torso(g, lod, { hips: accent, slim: 0.9 }); arms(g, lod, { sleeve: 'short' }); head(g, lod, { hairStyle: 'long' });
      skirt(g, lod, 0.56, 0.205, 0.232, accent);
      break;
    case 'robe':
      legs(g, lod, { hidden: true }); drape(0); torso(g, lod, { hips: top, slim: 0.9 }); arms(g, lod); head(g, lod, { hat: 'keffiyeh', hairStyle: null });
      skirt(g, lod, 0.13, 0.19, 0.23);
      // what makes a galabeya read: a sash, wide cuffs, the neck placket, the cord on the headcloth
      g.style(accent(0));
      loft(g, [[0.975, 0.122, 0.174], [1.055, 0.114, 0.165]], lod === 0 ? 14 : 7, false);
      g.style(flat([0.012, 0.01, 0.009], 1, M.FABRIC));
      g.tube(ring(-0.012, 1.727, 0, 0.107, 0.1, 14).concat([[0.095, 1.727, 0]]), 0.009, 4, { caps: false });
      if (lod === 0) {
        g.style(flat([0.05, 0.028, 0.016], 0, M.FABRIC));
        g.tube([[0.074, 1.468, 0], [0.121, 1.37, 0], [0.126, 1.27, 0], [0.108, 1.15, 0]], 0.007, 4);
        for (const [s, low] of [[-1, 3], [1, 5]]) {
          g.style(top(low));
          g.tube([[0.002, 1.1, s * 0.248], [0.01, 0.9, s * 0.255]], [0.044, 0.052], 8, { caps: false });
        }
        // a shawl slung over one shoulder and hanging front and back
        g.style(accent(0));
        g.tube([[0.12, 1.03, -0.1], [0.14, 1.24, -0.13], [0.09, 1.45, -0.15], [-0.04, 1.485, -0.155], [-0.135, 1.33, -0.14], [-0.14, 1.1, -0.12]], [[0.036, 0.009], [0.042, 0.009], [0.046, 0.011], [0.048, 0.012], [0.05, 0.009], [0.052, 0.008]], 5);
      }
      break;
    case 'kimono':
      legs(g, lod, { hidden: true, shoes: [0.3, 0.2, 0.1] }); drape(0); torso(g, lod, { hips: top, slim: 0.9 }); arms(g, lod); head(g, lod, { hairStyle: 'bun' });
      skirt(g, lod, 0.1, 0.15, 0.185);
      // obi sash, knot and the long hanging sleeves
      g.style(accent(0));
      loft(g, [[0.98, 0.118, 0.172], [1.16, 0.124, 0.18]], lod === 0 ? 12 : 6, false);
      g.rbox(-0.145, 1.0, 0, 0.07, 0.17, 0.22, 0.03);
      for (const [s, low] of [[-1, 3], [1, 5]]) {
        g.style(top(low));
        g.rbox(-0.005, 0.82, s * 0.256, 0.07, 0.3, 0.07, 0.03);
      }
      break;
    case 'kurta':
      // a long loose shirt over pyjama trousers, with a bright turban
      legs(g, lod, { under: true, shoes: [0.1, 0.05, 0.025] }); torso(g, lod, { hips: top, slim: 0.9 }); arms(g, lod); head(g, lod, { hat: 'turban', hairStyle: 'short' });
      skirt(g, lod, 0.52, 0.15, 0.2);
      break;
    case 'sari':
    case 'sariveil':
      legs(g, lod, { hidden: true, shoes: [0.1, 0.05, 0.025] }); drape(0); torso(g, lod, { hips: top, slim: 0.9 }); arms(g, lod, { sleeve: 'short' }); head(g, lod, { hairStyle: 'bun' });
      if (kind === 'sariveil') {
        // the end of the sari drawn up over the head
        g.style(accent(1));
        g.sphere(-0.018, 1.655, 0, 0.118, 0.128, 0.116, lod === 0 ? 12 : 6, 5, 0.28, Math.PI / 2);
        loft(g, [[1.33, 0.03, 0.16, -0.12], [1.48, 0.052, 0.15, -0.095], [1.6, 0.072, 0.118, -0.058], [1.69, 0.062, 0.095, -0.04]], lod === 0 ? 10 : 5);
      }
      skirt(g, lod, 0.075, 0.17, 0.215);
      // the pallu over one shoulder, with its bright border
      g.style(accent(0));
      g.tube([[0.1, 1.0, 0.14], [0.138, 1.2, 0.03], [0.1, 1.40, -0.12], [-0.03, 1.47, -0.15], [-0.14, 1.25, -0.12], [-0.17, 0.85, -0.08]], [[0.045, 0.012], [0.055, 0.012], [0.06, 0.012], [0.065, 0.02], [0.08, 0.012], [0.09, 0.01]], lod === 0 ? 6 : 4);
      g.style({ c: [0.9, 0.62, 0.12], m: M.GOLD, b: 0 });
      g.tube(ring(0, 0.09, 0, 0.172, 0.217, 14).concat([[0.172, 0.09, 0]]), 0.012, 3, { caps: false });
      break;
    case 'hiker':
      legs(g, lod, { shorts: true, shoes: [0.12, 0.07, 0.035] }); torso(g, lod); arms(g, lod, { sleeve: 'short' }); head(g, lod, { hat: 'sun' });
      g.style(accent(0));
      g.rbox(-0.185, 1.03, 0, 0.17, 0.44, 0.3, 0.06);
      g.rbox(-0.19, 1.46, 0, 0.15, 0.1, 0.27, 0.045);
      g.style(flat([0.03, 0.03, 0.035]));
      for (const s of [-1, 1]) g.tube([[-0.1, 1.45, s * 0.11], [0.04, 1.49, s * 0.12], [0.13, 1.32, s * 0.11], [0.105, 1.12, s * 0.12]], 0.018, 4);
      break;
    case 'farmer':
      legs(g, lod, { shoes: [0.03, 0.025, 0.02] }); torso(g, lod); arms(g, lod); head(g, lod, { hat: 'conical' });
      break;
    case 'rafter':
      legs(g, lod, { shorts: true }); torso(g, lod); arms(g, lod, { sleeve: 'short' }); head(g, lod, { hat: 'helmet' });
      g.style(flat([0.8, 0.2, 0.012], 0, M.FABRIC));
      loft(g, [[1.07, 0.125, 0.175], [1.25, 0.152, 0.205], [1.41, 0.13, 0.2]], lod === 0 ? 12 : 6);
      g.style(flat([0.02, 0.02, 0.02]));
      loft(g, [[1.13, 0.138, 0.19], [1.155, 0.141, 0.193]], lod === 0 ? 12 : 6, false);
      // paddle held in the right hand
      g.style(flat([0.25, 0.15, 0.06], 5, M.WOOD));
      g.tube([[0.03, 1.25, 0.25], [0.03, 0.45, 0.28]], 0.014, 5);
      g.style(flat([0.75, 0.55, 0.05], 5, M.PAINT));
      g.rbox(0.03, 0.15, 0.28, 0.03, 0.34, 0.17, 0.015);
      break;
    case 'shuka': {
      legs(g, lod, { bare: true, under: true }); torso(g, lod, { bare: true, slim: 0.9 }); arms(g, lod, { sleeve: 'none' }); head(g, lod, { hairStyle: 'short' });
      drape(0);
      // the wrap takes its colour from the instance: mostly red, some blue and purple
      g.style({ c: [1, 1, 1], m: M.FABRIC, p: 0.2, b: 10 });
      const n = lod === 0 ? 12 : 6;
      loft(g, [[0.4, 0.17, 0.22], [0.75, 0.145, 0.19], [1.0, 0.118, 0.17], [1.25, 0.138, 0.2], [1.4, 0.125, 0.22]], n, false);
      g.style({ c: [0.02, 0.03, 0.18], m: M.FABRIC, b: 0 });
      for (const y of [0.52, 0.68]) loft(g, [[y, 0.168 - (y - 0.4) * 0.07, 0.218 - (y - 0.4) * 0.09], [y + 0.025, 0.167 - (y - 0.4) * 0.07, 0.216 - (y - 0.4) * 0.09]], n, false);
      // beadwork: stacked collars, headband, wrist bands
      const beads = [[0.8, 0.8, 0.75], [0.02, 0.1, 0.5], [0.85, 0.55, 0.02], [0.55, 0.02, 0.02], [0.02, 0.28, 0.08]];
      for (let i = 0; i < 4; i++) {
        g.style(flat(beads[i], 0, M.PAINT));
        const r = 0.065 + i * 0.022;
        g.tube(ring(0.012, 1.492 - i * 0.017, 0, r, r * 1.15, 18).concat([[0.012 + r, 1.492 - i * 0.017, 0]]), 0.009, 4, { caps: false });
      }
      g.style(flat(beads[0], 1, M.PAINT));
      g.tube(ring(0.008, 1.705, 0, 0.096, 0.09, 16).concat([[0.104, 1.705, 0]]), 0.008, 4, { caps: false });
      for (const [s, b] of [[-1, 3], [1, 5]]) {
        g.style(flat(beads[1], b, M.PAINT));
        g.tube(ring(0.013, 0.875, s * 0.255, 0.032, 0.032, 10).concat([[0.045, 0.875, s * 0.255]]), 0.008, 4, { caps: false });
      }
      g.style(flat([0.16, 0.09, 0.04], 5, M.WOOD));
      g.tube([[0.04, 0.02, 0.29], [0.04, 1.86, 0.27]], 0.016, 5);
      break;
    }
    case 'beach':
      legs(g, lod, { bare: true, shorts: false }); torso(g, lod, { bare: true }); arms(g, lod, { sleeve: 'none' }); head(g, lod, { hairStyle: 'bun' });
      g.style(accent(0));
      loft(g, [[0.86, 0.1, 0.15], [0.96, 0.118, 0.166], [1.04, 0.103, 0.153]], lod === 0 ? 12 : 6, false);
      g.style(top(0));
      loft(g, [[1.23, 0.125, 0.183], [1.35, 0.128, 0.205]], lod === 0 ? 12 : 6, false);
      break;
    case 'beachm':
      legs(g, lod, { bare: true }); torso(g, lod, { bare: true }); arms(g, lod, { sleeve: 'none' }); head(g, lod, { hairStyle: 'short' });
      // swimming trunks
      g.style(accent(0));
      loft(g, [[0.82, 0.098, 0.148], [0.95, 0.116, 0.166], [1.05, 0.103, 0.153]], lod === 0 ? 12 : 6, false);
      for (const [s, up] of [[-1, 6], [1, 8]]) {
        g.style(accent(up));
        g.tube([[0, 0.93, s * 0.095], [0.002, 0.66, s * 0.095]], [0.089, 0.074], lod === 0 ? 8 : 4);
      }
      break;
    case 'photog':
      legs(g, lod, { shorts: true, shoes: [0.09, 0.08, 0.07] }); torso(g, lod); arms(g, lod, { sleeve: 'short' }); head(g, lod, { hat: 'cap' });
      g.style(flat([0.012, 0.012, 0.014], 5, M.METAL));
      g.rbox(0.045, 0.77, 0.205, 0.07, 0.09, 0.15, 0.012);
      g.tube([[0.075, 0.815, 0.205], [0.14, 0.815, 0.205]], 0.032, 8);
      break;
    default:
      throw new Error('unknown person ' + kind);
  }
  return g.build({ bones: true });
}

// distant version: a handful of boxes that still swing as they walk
function farPerson(g, kind) {
  const long = kind === 'robe' || kind === 'sari' || kind === 'sariveil' || kind === 'shuka' || kind === 'kimono';
  for (const [s, up] of [[-1, 6], [1, 8]]) {
    g.style(kind === 'beach' || kind === 'beachm' ? skin(up) : bot(up));
    g.box(0, 0, s * 0.095, 0.13, 0.94, 0.12, 'yY');
  }
  if (kind === 'shuka') g.style({ c: [1, 1, 1], m: M.FABRIC, p: 0.2, b: 0 });
  else g.style(kind === 'beach' || kind === 'beachm' ? skin(0) : top(0));
  g.box(0, 0.9, 0, 0.2, 0.58, 0.36, 'y');
  if (kind === 'beach' || kind === 'beachm') { g.style(accent(0)); g.box(0, 0.78, 0, 0.215, 0.27, 0.375, 'y'); }
  if (long && kind === 'shuka') g.style({ c: [1, 1, 1], m: M.FABRIC, p: 0.2, b: 0 });
  if (long) g.box(0, kind === 'shuka' ? 0.42 : 0.1, 0, 0.27, kind === 'shuka' ? 0.55 : 0.85, 0.36, 'y');
  if (kind === 'woman') { g.style(accent(0)); g.box(0, 0.56, 0, 0.24, 0.45, 0.34, 'y'); }
  if (kind === 'robe') { g.style(accent(0)); g.box(0, 0.97, 0, 0.285, 0.085, 0.375, 'y'); }
  if (kind === 'kurta') { g.style(top(0)); g.box(0, 0.54, 0, 0.23, 0.38, 0.35, 'y'); }
  if (kind === 'rafter') { g.style(flat([0.8, 0.2, 0.012])); g.box(0, 1.07, 0, 0.26, 0.34, 0.4, 'y'); }
  if (kind === 'hiker') { g.style(accent(0)); g.box(-0.17, 1.05, 0, 0.15, 0.46, 0.3); }
  for (const [s, up] of [[-1, 2], [1, 4]]) {
    g.style(kind === 'beach' || kind === 'beachm' || kind === 'shuka' ? skin(up) : top(up));
    g.box(0, 0.82, s * 0.245, 0.085, 0.62, 0.085, 'y');
  }
  g.style(skin(1));
  g.box(0, 1.52, 0, 0.17, 0.2, 0.17, 'y');
  if (kind === 'farmer') { g.style(flat([0.5, 0.36, 0.13], 1)); g.lathe(0, 1.7, 0, [[0.28, 0], [0, 0.17]], 6); }
  else { g.style(kind === 'rafter' ? flat([0.8, 0.8, 0.8], 1) : hair(1)); g.box(-0.012, 1.7, 0, 0.19, 0.06, 0.18, 'y'); }
  return g.build({ bones: true });
}
