// ================= THE TOWER : lattice =================
const T = TOWER_POS;
const TX = T.x, TZ = T.z;

function legHW(y) {
  if (y <= 16) { const u = y / 16; return 8.6 + 3.4 * Math.pow(1 - u, 1.55); }
  if (y <= 32) { const u = (y - 16) / 16; return 4.6 + 4.0 * Math.pow(1 - u, 1.2); }
  const u = (y - 32) / 20; return 1.7 + 2.9 * Math.pow(1 - u, 1.05);
}
function legCS(y) {
  if (y <= 16) { const u = y / 16; return 1.45 + 0.75 * (1 - u); }
  if (y <= 32) { const u = (y - 16) / 16; return 0.95 + 0.5 * (1 - u); }
  const u = (y - 32) / 20; return 0.42 + 0.42 * (1 - u);
}
function chordPoint(sx, sz, qx, qz, y) {
  return new THREE.Vector3(TX + sx * legHW(y) + qx * legCS(y), y, TZ + sz * legHW(y) + qz * legCS(y));
}

const ironBatch = new Batch(BOX, MAT.iron);
const CHORDS = [[-1, -1], [1, -1], [-1, 1], [1, 1]];

function tintIron() { return pick(IRON_TINTS); }

// one lattice leg column between two heights
function legColumn(sx, sz, levels, opts = {}) {
  const chordT = opts.chordT || 0.4;
  for (let i = 0; i < levels.length - 1; i++) {
    const y0 = levels[i], y1 = levels[i + 1];
    for (const [qx, qz] of CHORDS) {
      ironBatch.addBeam(chordPoint(sx, sz, qx, qz, y0), chordPoint(sx, sz, qx, qz, y1), chordT, tintIron());
    }
    if (opts.noRing !== true) {
      const c = CHORDS.map(([qx, qz]) => chordPoint(sx, sz, qx, qz, y1));
      for (let k = 0; k < 4; k++) ironBatch.addBeam(c[k], c[(k + 1) % 4], chordT * 0.55, tintIron());
    }
    if (opts.bare) continue;
    for (let k = 0; k < 4; k++) {
      const [q1x, q1z] = CHORDS[k], [q2x, q2z] = CHORDS[(k + 1) % 4];
      const a0 = chordPoint(sx, sz, q1x, q1z, y0), a1 = chordPoint(sx, sz, q1x, q1z, y1);
      const b0 = chordPoint(sx, sz, q2x, q2z, y0), b1 = chordPoint(sx, sz, q2x, q2z, y1);
      ironBatch.addBeam(a0, b1, chordT * 0.5, tintIron());
      ironBatch.addBeam(b0, a1, chordT * 0.5, tintIron());
    }
  }
}

const LEGS = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
// lower legs: ground -> first platform
for (const [sx, sz] of LEGS) legColumn(sx, sz, [0, 3.2, 6.4, 9.6, 12.8, 16], { chordT: 0.5 });
// middle section: platform1 -> platform2 (fully braced shaft)
for (const [sx, sz] of LEGS) legColumn(sx, sz, [16, 20, 24, 28, 32], { chordT: 0.4 });
// top skeleton: chords + sparse rings, NO face bracing on the column itself
for (const [sx, sz] of LEGS) legColumn(sx, sz, [32, 38, 44, 52], { chordT: 0.3, noRing: false, bare: true });

// inter-leg face bracing: big X between adjacent legs
function faceSpan(s1, s2, y0, y1, brace, thick) {
  // inner chords of the two legs facing each other
  const q1 = [-s1[0], -s1[1]], q2 = [-s2[0], -s2[1]];
  const a0 = chordPoint(s1[0], s1[1], q1[0], q1[1], y0);
  const a1 = chordPoint(s1[0], s1[1], q1[0], q1[1], y1);
  const b0 = chordPoint(s2[0], s2[1], q2[0], q2[1], y0);
  const b1 = chordPoint(s2[0], s2[1], q2[0], q2[1], y1);
  if (brace) {
    ironBatch.addBeam(a0, b1, thick, tintIron());
    ironBatch.addBeam(b0, a1, thick, tintIron());
    ironBatch.addBeam(a1, b1, thick * 0.8, tintIron()); // horizontal girder at top
  } else {
    ironBatch.addBeam(a1, b1, thick * 0.7, tintIron()); // girder only, no X
  }
}
const FACE_PAIRS = [[[-1, -1], [1, -1]], [[1, -1], [1, 1]], [[1, 1], [-1, 1]], [[-1, 1], [-1, -1]]];
// platform1 -> platform2: full X bracing on all four faces
for (const [f1, f2] of FACE_PAIRS) {
  faceSpan(f1, f2, 16, 20, true, 0.26);
  faceSpan(f1, f2, 20, 24, true, 0.26);
  faceSpan(f1, f2, 24, 28, true, 0.26);
  faceSpan(f1, f2, 28, 32, true, 0.26);
}
// top skeleton: only two opposite faces get partial X bracing (unfinished look)
faceSpan(FACE_PAIRS[0][0], FACE_PAIRS[0][1], 32, 38, true, 0.2);
faceSpan(FACE_PAIRS[0][0], FACE_PAIRS[0][1], 38, 44, false, 0.2);
faceSpan(FACE_PAIRS[0][0], FACE_PAIRS[0][1], 44, 52, true, 0.2);
faceSpan(FACE_PAIRS[2][0], FACE_PAIRS[2][1], 32, 38, true, 0.2);
faceSpan(FACE_PAIRS[2][0], FACE_PAIRS[2][1], 38, 44, true, 0.2);
faceSpan(FACE_PAIRS[2][0], FACE_PAIRS[2][1], 44, 52, false, 0.2);