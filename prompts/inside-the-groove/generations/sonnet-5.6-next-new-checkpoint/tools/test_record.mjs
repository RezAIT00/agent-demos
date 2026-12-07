// Quick check of synth -> cut -> trace -> play (not the final report).
import path from 'node:path';
import { loadAudioLib, writeWav, ROOT } from './lib.mjs';

const { K, TM, Synth, Rec } = await loadAudioLib();
const T = () => performance.now();
let t0 = T();
const mix = Synth.renderSong(28);
console.log('synth 28 s:', ((T() - t0) / 1000).toFixed(2), 's');
const stats = (x, a = 0, b = x.length) => {
  let p = 0, s = 0;
  for (let i = a; i < b; i++) { const v = Math.abs(x[i]); if (v > p) p = v; s += x[i] * x[i]; }
  return { peak: p, rms: Math.sqrt(s / (b - a)) };
};
console.log('mix L', stats(mix.L), 'first 10 s', stats(mix.L, 0, 480000));
t0 = T();
const g0 = -2.0, g1 = 26.0;
const cut = Rec.cut(mix.L, mix.R, g0, g1);
console.log('cut:', ((T() - t0) / 1000).toFixed(2), 's', 'dL', stats(cut.dL), 'dR', stats(cut.dR));
t0 = T();
const spiral = Rec.buildSpiral(cut.dL, cut.dR, g0, g1);
console.log('spiral:', ((T() - t0) / 1000).toFixed(2), 's  phiE turns', spiral.phiE / (2 * Math.PI), 'r(edge)', spiral.rOfG(0), 'r(t=0 needle)', spiral.rOfG(-TM.TAU_E), 'r(+1.8)', spiral.rOfG(1.8), 'r(+10)', spiral.rOfG(10), 'phiMax turns', spiral.phiMax / (2 * Math.PI), 'rEnd', spiral.rOfPhi(spiral.phiMax));
for (let j = 0; j < 12; j++) {
  const g = -TM.TAU_E + j * K.TREV;
  process.stdout.write(`pitch@turn${j}: ${(spiral.rOfG(g) - spiral.rOfG(g + K.TREV)).toFixed(1)}  `);
}
console.log();
t0 = T();
const yL = Rec.trace(cut.dL, +1, g0, spiral), yR = Rec.trace(cut.dR, -1, g0, spiral);
console.log('trace:', ((T() - t0) / 1000).toFixed(2), 's');
t0 = T();
const n = 12 * K.FS;
const dec = [Rec.play(yL, g0, (t) => t, n), Rec.play(yR, g0, (t) => t, n)];
console.log('play 12 s:', ((T() - t0) / 1000).toFixed(2), 's');
// agreement with the mix
const snr = (ref, sig) => {
  let best = { snr: -999 };
  for (let lag = -8; lag <= 8; lag += 0.25) {
    let rr = 0, rs = 0, ss = 0;
    for (let i = 4800; i < n - 4800; i++) {
      const x = i + lag, k = Math.floor(x), f = x - k;
      const s = sig[k] * (1 - f) + sig[k + 1] * f;
      rr += ref[i] * ref[i]; rs += ref[i] * s; ss += s * s;
    }
    const a = rs / rr, err = ss - 2 * a * rs + a * a * rr;
    const v = 10 * Math.log10((a * a * rr) / err);
    if (v > best.snr) best = { snr: v, lag, gain: a };
  }
  return best;
};
console.log('SNR L', snr(mix.L, dec[0]), 'R', snr(mix.R, dec[1]));
console.log('decoded', stats(dec[0]), stats(dec[1]));
writeWav(path.join(ROOT, '.tmp', 'mix.wav'), [mix.L.subarray(0, 28 * K.FS), mix.R.subarray(0, 28 * K.FS)]);
writeWav(path.join(ROOT, '.tmp', 'decoded12.wav'), dec);
console.log('TAU_E', TM.TAU_E, 'kShape', TM.kShape, 'g(40)', TM.g(40), 'g(45)', TM.g(45), 'g(47)', TM.g(47), 'g(49)', TM.g(49), 'g(50)', TM.g(50));
for (const t of [40, 41, 42, 43, 44, 45, 46, 47, 48, 49, 50]) process.stdout.write(`t${t}: ${(1 / TM.rate(t)).toFixed(1)}x  `);
console.log();
