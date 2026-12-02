// "Brass Orrery" - an original 45 s piece in D minor, 96 BPM, 18 bars of 4/4.
// Bars 0-1 bell call, 2-5 theme over Dm-Bb-F-C, 6-11 full groove, 12-14 build, 15 climax, 16-17 resolution.
export const BPM = 96;
export const BEAT = 60 / BPM;
export const at = (bar, beat) => (bar * 4 + beat) * BEAT;
export const DURATION = 45;

const notes = [];
function N(bar, beat, key, v, extra = {}) { notes.push({ t: at(bar, beat), key, v, ...extra }); }
function line(bar, key, list, v, accent = []) {
  list.forEach(([beat, pitch]) => N(bar, beat, key + ':' + pitch, v + (accent.includes(beat) ? 0.14 : 0)));
}

// ---- intro: one bell, a second, then the motif A-D-F-E-D
N(0, 2, 'bell:A4', 0.50);
N(1, 0, 'bell:D5', 0.58);
N(1, 1, 'bell:F5', 0.50);
N(1, 1.5, 'bell:E5', 0.40);
N(1, 2, 'tongue:D4', 0.45);
N(1, 2.5, 'bell:D5', 0.46);
N(1, 3, 'tongue:A4', 0.35);

// ---- theme: marimba over tuned-tom bass (Dm - Bb - F - C)
line(2, 'mar', [[0, 'D5'], [0.5, 'F5'], [1, 'A5'], [1.5, 'F5'], [2, 'E5'], [2.5, 'D5'], [3, 'E5'], [3.5, 'F5']], 0.55, [0, 1]);
line(3, 'mar', [[0, 'D5'], [0.5, 'F5'], [1, 'Bb5'], [1.5, 'A5'], [2, 'F5'], [2.75, 'D5'], [3.25, 'F5']], 0.57, [0, 1]);
line(4, 'mar', [[0, 'C5'], [0.5, 'F5'], [1, 'A5'], [1.5, 'C6'], [2, 'Bb5'], [2.5, 'A5'], [3, 'G5'], [3.5, 'F5']], 0.62, [0, 1.5]);
line(5, 'mar', [[0, 'E5'], [0.5, 'G5'], [1, 'C6'], [1.5, 'G5'], [2, 'E5'], [2.5, 'F5'], [3, 'G5'], [3.5, 'A5']], 0.64, [0, 1]);
line(2, 'tom', [[0, 'D3'], [1.5, 'A2'], [2, 'D3'], [3.5, 'C3']], 0.55, [0]);
line(3, 'tom', [[0, 'Bb2'], [1.5, 'F2'], [2, 'Bb2'], [3.5, 'A2']], 0.55, [0]);
line(4, 'tom', [[0, 'F2'], [1.5, 'C3'], [2, 'F2'], [3.5, 'G2']], 0.57, [0]);
line(5, 'tom', [[0, 'C3'], [1.5, 'G2'], [2, 'C3'], [3, 'A2'], [3.5, 'C3']], 0.60, [0]);
N(3, 0, 'tongue:F4', 0.40);
N(4, 1, 'zith:A4', 0.45); N(4, 3, 'zith:C5', 0.45);
N(5, 1, 'zith:G4', 0.48); N(5, 3, 'zith:E5', 0.48);

// ---- groove: drums enter (bars 6-11)
const KICK = (bar, beats, v = 0.72) => beats.forEach((b) => N(bar, b, 'kick', v));
const SNARE = (bar, beats, v = 0.62) => beats.forEach((b) => N(bar, b, 'snare', v));
const HAT = (bar, beats, v = 0.40) => beats.forEach((b) => N(bar, b, 'hat', v));
N(6, 0, 'crash1', 0.85);
KICK(6, [0, 2, 2.5]); KICK(7, [0, 2]); KICK(8, [0, 2, 2.5]); KICK(9, [0, 2]); KICK(10, [0, 2, 2.5]); KICK(11, [0, 2]);
for (let b = 6; b <= 11; b++) { SNARE(b, [1, 3]); HAT(b, [0.5, 1.5, 2.5, 3.5]); }
line(6, 'mar', [[0, 'D5'], [0.5, 'F5'], [1, 'A5'], [1.5, 'D6'], [2, 'C6'], [2.5, 'A5'], [3, 'F5'], [3.25, 'G5'], [3.5, 'A5']], 0.70, [0, 1.5]);
line(7, 'mar', [[0, 'Bb5'], [0.5, 'F5'], [1, 'D5'], [1.5, 'F5'], [2, 'A5'], [2.5, 'Bb5'], [3, 'C6'], [3.5, 'D6']], 0.70, [0, 3.5]);
line(6, 'tom', [[0, 'D3'], [1.5, 'A2'], [2, 'D3'], [3.5, 'C3']], 0.66, [0]);
line(7, 'tom', [[0, 'Bb2'], [1.5, 'F2'], [2, 'Bb2'], [3.5, 'C3']], 0.66, [0]);
line(8, 'tom', [[0, 'F2'], [1.5, 'C3'], [2, 'F2'], [3.5, 'A2']], 0.62, [0]);
line(9, 'tom', [[0, 'C3'], [1.5, 'G2'], [2, 'C3'], [3.5, 'A2']], 0.62, [0]);
line(10, 'tom', [[0, 'G2'], [1.5, 'D3'], [2, 'G2'], [3.5, 'Bb2']], 0.68, [0]);
line(11, 'tom', [[0, 'C3'], [1.5, 'G2'], [2, 'C3'], [2.75, 'D3'], [3.5, 'A2']], 0.68, [0]);
// the staircase solo: a two-octave D minor scale played by one bouncing ball, 20.0 - 24.375 s
export const STAIR_T0 = at(8, 0);
const SCALE = ['D7', 'C7', 'Bb6', 'A6', 'G6', 'F6', 'E6', 'D6', 'C6', 'Bb5', 'A5', 'G5', 'F5', 'E5', 'D5'];
SCALE.forEach((p, i) => notes.push({ t: STAIR_T0 + i * BEAT * 0.5, key: 'stair:' + i, pitch: p, v: 0.6, chain: 'stair' }));
// a second ball takes the same staircase as a countermelody through the build (31.25 - 35.625 s)
export const STAIR_T1 = at(12, 2);
SCALE.forEach((p, i) => notes.push({ t: STAIR_T1 + i * BEAT * 0.5, key: 'stair:' + i, pitch: p, v: 0.6, chain: 'stair2' }));
N(8, 0, 'crash2', 0.80);
line(8, 'mar', [[1, 'A5'], [3, 'F5']], 0.50);
line(9, 'mar', [[1, 'G5'], [3, 'E5']], 0.50);
line(10, 'mar', [[0, 'D5'], [0.5, 'G5'], [1, 'Bb5'], [1.5, 'D6'], [2, 'Bb5'], [2.5, 'G5'], [3, 'A5'], [3.5, 'Bb5']], 0.72, [0, 1.5]);
line(11, 'mar', [[0, 'C6'], [0.5, 'G5'], [1, 'E5'], [1.5, 'G5'], [2, 'C6'], [2.5, 'D6'], [3, 'C6'], [3.5, 'A5']], 0.74, [0, 2.5]);
N(10, 0, 'crash1', 0.82);
N(7, 0.25, 'zith:Bb4', 0.5); N(7, 1.25, 'zith:D5', 0.5); N(7, 2.25, 'zith:F5', 0.5); N(7, 3.25, 'zith:Bb5', 0.55);
N(10, 0.25, 'zith:G4', 0.55); N(10, 0.75, 'zith:Bb4', 0.55); N(10, 1.25, 'zith:D5', 0.57); N(10, 1.75, 'zith:G5', 0.6);
N(11, 0.25, 'zith:C5', 0.58); N(11, 0.75, 'zith:E5', 0.6); N(11, 1.25, 'zith:G5', 0.62); N(11, 1.75, 'zith:A5', 0.64);
N(6, 2.25, 'tongue:A4', 0.5); N(9, 0, 'tongue:G4', 0.55); N(11, 3, 'tongue:C5', 0.55);

// ---- build (bars 12-14)
line(12, 'mar', [[0, 'G5'], [0.5, 'D5'], [1, 'Bb5'], [1.5, 'D5'], [2, 'G5'], [2.5, 'Bb5'], [3, 'D6'], [3.5, 'Bb5']], 0.66, [0, 2]);
line(12, 'tom', [[0, 'G2'], [1, 'D3'], [2, 'G2'], [3, 'D3'], [3.5, 'A2']], 0.64, [0, 2]);
KICK(12, [0, 1, 2, 3], 0.70); SNARE(12, [1.5, 3], 0.58); HAT(12, [0.5, 2.5], 0.45);
N(12, 0, 'bell:G4', 0.65); N(12, 2, 'bell:D5', 0.55);
N(12, 1.25, 'zith:G4', 0.55); N(12, 2.25, 'zith:Bb4', 0.57); N(12, 3.25, 'zith:D5', 0.6);

line(13, 'mar', [[0, 'F5'], [0.5, 'Bb5'], [1, 'D6'], [1.5, 'Bb5'], [2, 'F5'], [2.25, 'G5'], [2.5, 'A5'], [2.75, 'Bb5'], [3, 'C6'], [3.25, 'D6'], [3.5, 'C6'], [3.75, 'Bb5']], 0.70, [0, 2, 3]);
line(13, 'tom', [[0, 'Bb2'], [0.5, 'Bb2'], [1, 'F2'], [1.5, 'Bb2'], [2, 'Bb2'], [2.5, 'F2'], [3, 'C3'], [3.5, 'D3']], 0.66, [0, 2]);
KICK(13, [0, 1, 2, 3], 0.74); SNARE(13, [0.75, 1.75, 2.75, 3.25, 3.75], 0.60); HAT(13, [0.25, 1.25, 2.25], 0.48);
N(13, 0, 'crash2', 0.72); N(13, 0.25, 'bell:F5', 0.55); N(13, 2, 'bell:A4', 0.65);
N(13, 0.75, 'zith:D5', 0.6); N(13, 1.25, 'zith:F5', 0.62); N(13, 1.75, 'zith:Bb5', 0.65);
N(13, 3, 'tongue:D5', 0.6);

line(14, 'mar', [[0, 'C5'], [0.25, 'D5'], [0.5, 'E5'], [0.75, 'F5'], [1, 'G5'], [1.25, 'A5'], [1.5, 'Bb5'], [1.75, 'C6'], [2, 'E5'], [2.25, 'G5'], [2.5, 'Bb5'], [2.75, 'C6'], [3, 'D6']], 0.74, [0, 1, 2, 3]);
line(14, 'tom', [[0, 'F2'], [0.5, 'G2'], [1, 'A2'], [1.5, 'Bb2'], [2, 'C3'], [2.5, 'C3'], [3, 'D3']], 0.72, [2, 3]);
SNARE(14, [0.5, 1.5], 0.55); SNARE(14, [2, 2.25, 2.5, 2.75, 3, 3.25], 0.66);
KICK(14, [0, 1, 2, 3], 0.76);
N(14, 0, 'bell:E5', 0.65); N(14, 1, 'bell:G4', 0.68); N(14, 2, 'bell:C5', 0.7);
N(14, 0.25, 'zith:C5', 0.62); N(14, 0.75, 'zith:E5', 0.64); N(14, 1.25, 'zith:G5', 0.66); N(14, 1.75, 'zith:A5', 0.68); N(14, 2.25, 'zith:Bb5', 0.7);
N(14, 0, 'crash1', 0.7);

// ---- climax: the gong, and every voice of the machine at once (37.5 s)
export const T_CLIMAX = at(15, 0);
N(15, 0, 'gong', 1.0, { heavy: true });
N(15, 0, 'kick', 1.0);
N(15, 0, 'crash1', 1.0);
N(15, 0, 'crash2', 1.0);
N(15, 0, 'bell:D4', 0.9);
N(15, 0, 'bell:A4', 0.85);
N(15, 0, 'bell:D5', 0.85);
N(15, 0, 'mar:D5', 0.9);
N(15, 0, 'mar:A5', 0.9);
N(15, 0, 'mar:D6', 0.9);
N(15, 0, 'tom:D3', 0.95);
N(15, 0, 'snare', 0.9);
N(15, 0, 'zith:D5', 0.85);
N(15, 0, 'zith:A5', 0.85);
N(15, 0, 'tom:A2', 0.9);
N(15, 0, 'hat', 0.8);
line(15, 'mar', [[1, 'F5'], [1.5, 'E5'], [2, 'D5']], 0.46);
N(15, 1.5, 'tom:A2', 0.4); N(15, 2.5, 'tom:D3', 0.40);
N(15, 3, 'zith:F5', 0.4); N(15, 3.5, 'zith:D5', 0.36);

// ---- resolution: the balls roll home; the motif returns on bells and one last soft D
N(16, 0, 'tongue:D4', 0.42);
N(16, 0.5, 'bell:A4', 0.36);
N(16, 1.5, 'bell:F5', 0.30);
N(16, 2.5, 'bell:E5', 0.27);
N(16, 3.5, 'tongue:A3', 0.16);
N(17, 0, 'bell:D5', 0.26, { final: true });

export const SCORE = notes.sort((a, b) => a.t - b.t);
