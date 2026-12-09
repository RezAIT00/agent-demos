// The single source of truth for the gear train. The renderer turns every wheel from
// this table and tools/train_md.mjs proves horology/train.md from the same table.

export const BALANCE_HZ = 4;                 // 28,800 vibrations per hour
export const BALANCE_AMPLITUDE_DEG = 280;
export const LIFT_ANGLE_DEG = 52;
export const ESCAPE_TEETH = 20;

// Sidereal orbital periods in days (JPL "Planetary Physical Parameters", Julian years x 365.25).
export const SIDEREAL_DAYS = {
  mercury: 0.2408467 * 365.25, venus: 0.61519726 * 365.25, earth: 1.0000174 * 365.25,
  mars: 1.8808476 * 365.25, jupiter: 11.862615 * 365.25, saturn: 29.447498 * 365.25,
  uranus: 84.016846 * 365.25, neptune: 164.79132 * 365.25, moon: 27.321661,
};

// Every mesh in the chain, in driving order.
// from: driving arbor, to: driven arbor, drive: teeth on the driving gear, driven: teeth on the driven gear.
// period(to) = period(from) * driven / drive. Module m in mm (watch/clock) for geometry.
export const MESHES = [
  // ---- the watch (cycloidal) ----
  { from: 'escape', to: 'fourth', reverse: true, drive: 8, driven: 96, tier: 'watch', m: 0.09, label: 'escape pinion / fourth wheel' },
  { from: 'fourth', to: 'third', reverse: true, drive: 10, driven: 75, tier: 'watch', m: 0.11, label: 'fourth pinion / third wheel' },
  { from: 'third', to: 'centre', reverse: true, drive: 10, driven: 80, tier: 'watch', m: 0.12, label: 'third pinion / centre wheel' },
  { from: 'centre', to: 'barrel', reverse: true, drive: 12, driven: 90, tier: 'watch', m: 0.15, label: 'centre pinion / barrel' },
  // ---- the staircase out of the watch (cycloidal, module x4 per step) ----
  { from: 'barrel', to: 'link1', drive: 90, driven: 15, tier: 'link', m: 0.15, label: 'barrel teeth / link pinion' },
  { from: 'link1', to: 'link2', drive: 40, driven: 40, tier: 'link', m: 0.6, label: 'staircase step 1' },
  { from: 'link2', to: 'link3', drive: 40, driven: 40, tier: 'link', m: 2.4, label: 'staircase step 2' },
  { from: 'link3', to: 'link4', drive: 40, driven: 40, tier: 'link', m: 9.6, label: 'staircase step 3' },
  { from: 'link4', to: 'towerCentre', drive: 40, driven: 32, tier: 'link', m: 38.4, label: 'staircase / tower centre arbor' },
  // ---- the tower (cycloidal) ----
  { from: 'towerCentre', to: 'towerThird', drive: 160, driven: 10, tier: 'tower', m: 6, label: 'tower centre wheel / third pinion' },
  { from: 'towerThird', to: 'towerEscape', drive: 150, driven: 8, tier: 'tower', m: 5, label: 'tower third wheel / escape pinion' },
  { from: 'towerCentre', to: 'towerGreat', drive: 32, driven: 96, tier: 'tower', m: 10, label: 'centre pinion / great wheel' },
  // ---- the city (involute) ----
  { from: 'towerGreat', to: 'cityMaster', drive: 20, driven: 40, tier: 'city', m: 900, label: 'tower great arbor / city master gear' },
  { from: 'cityMaster', to: 'cityMid', drive: 72, driven: 12, tier: 'city', m: 700, label: 'master wheel / middle pinion' },
  { from: 'cityMid', to: 'cityEscape', drive: 72, driven: 12, tier: 'city', m: 500, label: 'middle wheel / city escape pinion' },
  // ---- the planet (involute) ----
  { from: 'cityMaster', to: 'planetDay', drive: 20, driven: 80, tier: 'planet', m: 4000, label: 'city master / day wheel' },
  // ---- the orrery: the year from the day ----
  { from: 'planetDay', to: 'yearA', drive: 13, driven: 60, tier: 'orrery', m: 0.05, label: 'day wheel / year step A' },
  { from: 'yearA', to: 'yearB', drive: 9, driven: 74, tier: 'orrery', m: 0.05, label: 'year step B' },
  { from: 'yearB', to: 'earth', drive: 8, driven: 77, tier: 'orrery', m: 0.05, label: 'year step C: the Earth arm' },
  // ---- the planets, from the Earth (year) arbor ----
  { from: 'earth', to: 'mercuryI', drive: 79, driven: 43, tier: 'orrery', m: 0.03, label: 'Mercury A' },
  { from: 'mercuryI', to: 'mercury', drive: 113, driven: 50, tier: 'orrery', m: 0.03, label: 'Mercury B' },
  { from: 'earth', to: 'venusI', drive: 52, driven: 29, tier: 'orrery', m: 0.03, label: 'Venus A' },
  { from: 'venusI', to: 'venus', drive: 97, driven: 107, tier: 'orrery', m: 0.03, label: 'Venus B' },
  { from: 'earth', to: 'marsI', drive: 41, driven: 85, tier: 'orrery', m: 0.03, label: 'Mars A' },
  { from: 'marsI', to: 'mars', drive: 97, driven: 88, tier: 'orrery', m: 0.03, label: 'Mars B' },
  { from: 'earth', to: 'jupiterI', drive: 11, driven: 68, tier: 'orrery', m: 0.03, label: 'Jupiter A' },
  { from: 'jupiterI', to: 'jupiter', drive: 37, driven: 71, tier: 'orrery', m: 0.03, label: 'Jupiter B' },
  { from: 'earth', to: 'saturnI', drive: 31, driven: 90, tier: 'orrery', m: 0.03, label: 'Saturn A' },
  { from: 'saturnI', to: 'saturn', drive: 14, driven: 142, tier: 'orrery', m: 0.03, label: 'Saturn B' },
  { from: 'earth', to: 'uranusI', drive: 13, driven: 86, tier: 'orrery', m: 0.03, label: 'Uranus A' },
  { from: 'uranusI', to: 'uranus', drive: 10, driven: 127, tier: 'orrery', m: 0.03, label: 'Uranus B' },
  { from: 'earth', to: 'neptuneI', drive: 8, driven: 41, tier: 'orrery', m: 0.03, label: 'Neptune A' },
  { from: 'neptuneI', to: 'neptuneJ', drive: 9, driven: 33, tier: 'orrery', m: 0.03, label: 'Neptune B' },
  { from: 'neptuneJ', to: 'neptune', drive: 13, driven: 114, tier: 'orrery', m: 0.03, label: 'Neptune C' },
  { from: 'planetDay', to: 'moonI', drive: 9, driven: 64, tier: 'orrery', m: 0.03, label: 'Moon A' },
  { from: 'moonI', to: 'moon', drive: 19, driven: 73, tier: 'orrery', m: 0.03, label: 'Moon B' },
];

// The escape arbor is set by the balance: one escape tooth per balance period.
export const ROOT = { arbor: 'escape', periodNum: BigInt(ESCAPE_TEETH), periodDen: BigInt(BALANCE_HZ) }; // 20 / 4 = 5 s

function gcd(a, b) { a = a < 0n ? -a : a; b = b < 0n ? -b : b; while (b) [a, b] = [b, a % b]; return a || 1n; }
function rat(n, d) { const g = gcd(n, d); return [n / g, d / g]; }

// Exact period (seconds per revolution) of every arbor, as a BigInt rational.
export function exactPeriods() {
  const P = { [ROOT.arbor]: rat(ROOT.periodNum, ROOT.periodDen) };
  for (const m of MESHES) {
    const p = P[m.from];
    if (!p) throw new Error('train order: ' + m.from);
    P[m.to] = rat(p[0] * BigInt(m.driven), p[1] * BigInt(m.drive));
  }
  return P;
}

// Floating-point periods for the renderer.
export function periods() {
  const P = exactPeriods(), out = {};
  for (const k in P) out[k] = Number(P[k][0]) / Number(P[k][1]);
  return out;
}
export const PERIOD = periods();

// Independent regulators (each must agree with the geared period).
export const REGULATORS = {
  towerPendulum: { period: 4, beat: 2, length: 9.80665 * 4 * 4 / (4 * Math.PI * Math.PI) },
  cityPendulum: { period: 20, beat: 10, length: 9.80665 * 20 * 20 / (4 * Math.PI * Math.PI) },
};
