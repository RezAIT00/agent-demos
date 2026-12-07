// World dimensions in metres. y is up; the avenue runs along +x in reading order and its
// last tower (the focus token) stands at (AVENUE_END, 0).

export const AVENUE_END = 1500;
export const avenueZ = (x) => 150 * Math.sin(Math.PI * (x - AVENUE_END) / 2600);
export const avenueSlope = (x) => 150 * Math.PI / 2600 * Math.cos(Math.PI * (x - AVENUE_END) / 2600);

export const BASE_Y = 120;               // podium: the foot of the token towers
export const LAYER_H = 160;
export const N_LAYERS = 8;
export const ROOF_Y = BASE_Y + N_LAYERS * LAYER_H;   // 1400

// inside one storey (relative heights)
export const LN1_Y = 6;                  // LayerNorm collar before attention
export const DECK0 = 14, DECK_STEP = 10.5;           // eight bridge decks, one per head
export const BEAM_LIFT = 4.2;            // a head's beams fly this far above its deck
export const ATTN_INJECT = 97;           // attention output joins the stream
export const LN2_Y = 101.5;              // LayerNorm collar before the MLP
export const MLP_FLOOR = 108;            // neuron forest / floor-light level
export const MLP_INJECT = 134;           // MLP output joins the stream
export const LENS_Y = 148;               // logit-lens word
// (the last floor's word hangs a little lower, clear of the roof grillage)
export const lensY = (l) => 120 + l * 160 + LENS_Y - (l === 7 ? 10 : 0);

export const layerY = (l) => BASE_Y + l * LAYER_H;
export const deckY = (l, h) => layerY(l) + DECK0 + DECK_STEP * h;
export const beamY = (l, h) => deckY(l, h) + BEAM_LIFT;

export const SHAFT_R = 11;               // radius of the glass shaft
export const FOOT = 24;                  // tower footprint
export const FIBRE_PITCH = 1.0;          // 16 x 16 fibres

// The residual stream has 17 states: after the embedding, then after each of 16 sublayers.
export const N_STATES = 2 * N_LAYERS + 1;
export function stateBounds(s) {
  const lo = s === 0 ? 0 : (s % 2 === 1 ? layerY((s - 1) / 2) + ATTN_INJECT : layerY(s / 2 - 1) + MLP_INJECT);
  const hi = s === N_STATES - 1 ? ROOF_Y : (s % 2 === 0 ? layerY(s / 2) + ATTN_INJECT : layerY((s - 1) / 2) + MLP_INJECT);
  return [Math.max(lo, BASE_Y), hi];
}
export function stateAt(y) {
  const l = Math.floor((y - BASE_Y) / LAYER_H);
  if (l < 0) return 0;
  if (l >= N_LAYERS) return N_STATES - 1;
  const r = y - layerY(l);
  return 2 * l + (r < ATTN_INJECT ? 0 : r < MLP_INJECT ? 1 : 2);
}

// Tower positions. The focus (last) token always stands at AVENUE_END.
export const MAX_AVENUE = 3560;
export const spacingFor = (n) => Math.min(40, MAX_AVENUE / Math.max(1, n - 1));
export function towerList(n, grown = 0) {
  // `grown` towers were appended by generation; they extend past AVENUE_END
  const base = n - grown;
  const s = spacingFor(base);
  const out = [];
  for (let i = 0; i < n; i++) {
    const x = AVENUE_END - (base - 1 - i) * s;
    out.push({ i, x, z: avenueZ(x), yaw: -Math.atan(avenueSlope(x)), scale: Math.min(1, s / 30) });
  }
  return out;
}

// Neuron forest around the focus shaft: 1,024 slender towers in rings out to ~250 m.
export const FOREST_R0 = 36, FOREST_DR = 13.4, FOREST_RINGS = 16, FOREST_OUTER = 256;
export function forestLayout(towers) {
  const focus = towers[towers.length - 1];
  const radii = [];
  for (let r = 0; r < FOREST_RINGS; r++) radii.push(FOREST_R0 + FOREST_DR * r);
  const circ = radii.reduce((a, r) => a + r, 0);
  const counts = radii.map((r) => Math.floor(1024 * r / circ));
  let left = 1024 - counts.reduce((a, c) => a + c, 0);
  for (let r = FOREST_RINGS - 1; left > 0; r = (r + FOREST_RINGS - 1) % FOREST_RINGS) { counts[r]++; left--; }
  const out = [];
  for (let r = 0; r < FOREST_RINGS; r++) {
    for (let k = 0; k < counts[r]; k++) {
      const a = (k + 0.5 * (r % 2)) / counts[r] * Math.PI * 2;
      let x = focus.x + Math.cos(a) * radii[r], z = focus.z + Math.sin(a) * radii[r];
      // step aside where a neighbouring token tower passes through the disc
      for (let j = towers.length - 2; j >= Math.max(0, towers.length - 9); j--) {
        const t = towers[j];
        const dx = x - t.x, dz = z - t.z;
        if (Math.abs(dx) < 15 && Math.abs(dz) < 17) z = t.z + (dz >= 0 ? 17 : -17);
      }
      out.push({ x, z, a, r: radii[r], ring: r });
    }
  }
  return { focus, neurons: out, radii, counts };
}

// Crown spire height: linear in log10(p) over five decades, with a short stub below.
export const SPIRE_FLOOR_P = 1e-5, SPIRE_MAX_H = 300, SPIRE_STUB = 5;
export const spireHeight = (p) => SPIRE_STUB + SPIRE_MAX_H * Math.max(0, Math.log10(Math.max(p, 1e-30) / SPIRE_FLOOR_P) / -Math.log10(SPIRE_FLOOR_P));

// Monolith height follows corpus frequency (logarithmic).
export const monolithHeight = (count, maxCount) =>
  3 + 26 * Math.pow(Math.max(0, Math.log10(count + 1) - 1.0) / (Math.log10(maxCount + 1) - 1.0), 1.6);
