// Proof that the sound is pleasant: spectrograms, ffmpeg ebur128 and astats, a short-term
// loudness plot, octave-band levels against a pink slope, and checks for clicks, steady
// high tones, hiss and sudden jumps. Writes audio_report/.
//   node tools/audio_report.mjs <audio file (wav or the mp4)>
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'audio_report');
const src = path.resolve(process.argv[2] || path.join(ROOT, '.tmp', 'score.wav'));
fs.mkdirSync(OUT, { recursive: true });

const ff = (args, opts = {}) => {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-threads', '8', ...args], { maxBuffer: 1 << 29, ...opts });
  if (r.status !== 0) throw new Error(String(r.stderr).slice(-2000));
  return r;
};

// ---------------------------------------------------------------- spectrograms
ff(['-y', '-i', src, '-lavfi', 'showspectrumpic=s=1800x900:legend=1:fscale=lin:scale=log:color=magma:drange=100', '-frames:v', '1', path.join(OUT, 'spectrogram.png')]);
ff(['-y', '-i', src, '-lavfi', 'showspectrumpic=s=1800x900:legend=1:fscale=log:scale=log:color=magma:drange=90', '-frames:v', '1', path.join(OUT, 'spectrogram_log.png')]);

// ---------------------------------------------------------------- ffmpeg meters
const e = ff(['-nostats', '-loglevel', 'verbose', '-i', src, '-vn', '-af', 'ebur128=peak=true:framelog=verbose', '-f', 'null', '-']);
const eLog = String(e.stderr);
const short = [], moment = [];
for (const line of eLog.split(/\r?\n/)) {
  const m = line.match(/t:\s*([\d.]+)\s+TARGET:.*?M:\s*(-?[\d.]+|nan|-inf)\s+S:\s*(-?[\d.]+|nan|-inf)/);
  if (m) { moment.push([+m[1], +m[2]]); short.push([+m[1], +m[3]]); }
}
const summary = eLog.slice(eLog.lastIndexOf('Summary:'));
fs.writeFileSync(path.join(OUT, 'ebur128.txt'), summary.trim() + '\n');
const a = ff(['-nostats', '-i', src, '-vn', '-af', 'astats=metadata=0:measure_perchannel=all', '-f', 'null', '-']);
const aLog = String(a.stderr);
fs.writeFileSync(path.join(OUT, 'astats.txt'), aLog.split(/\r?\n/).filter((l) => l.includes('astats')).map((l) => l.replace(/^\[.*?\]\s*/, '')).join('\n') + '\n');

// ---------------------------------------------------------------- samples
const raw = ff(['-v', 'error', '-i', src, '-vn', '-f', 'f32le', '-ac', '2', '-ar', '48000', '-']).stdout;
const pcm = new Float32Array(raw.buffer, raw.byteOffset, raw.byteLength / 4);
const N = pcm.length / 2, SR = 48000;
const mono = new Float32Array(N), L = new Float32Array(N), R = new Float32Array(N);
for (let i = 0; i < N; i++) { L[i] = pcm[2 * i]; R[i] = pcm[2 * i + 1]; mono[i] = 0.5 * (L[i] + R[i]); }

function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len, wr = Math.cos(ang), wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const ur = re[i + k], ui = im[i + k];
        const vr = re[i + k + len / 2] * cr - im[i + k + len / 2] * ci, vi = re[i + k + len / 2] * ci + im[i + k + len / 2] * cr;
        re[i + k] = ur + vr; im[i + k] = ui + vi; re[i + k + len / 2] = ur - vr; im[i + k + len / 2] = ui - vi;
        const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t;
      }
    }
  }
}

// STFT: octave energies and steady tones above 2 kHz
const W = 4096, H = 1024;
const win = Float64Array.from({ length: W }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / W));
const centres = [63, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];
const band = new Float64Array(centres.length);
const fine = new Float64Array(W / 2);
const runs = new Int32Array(W / 2);
const steady = [];
const frames = Math.floor((N - W) / H);
for (let f = 0; f < frames; f++) {
  const re = new Float64Array(W), im = new Float64Array(W);
  for (let i = 0; i < W; i++) re[i] = mono[f * H + i] * win[i];
  fft(re, im);
  const mag = new Float64Array(W / 2);
  for (let k = 1; k < W / 2; k++) {
    const p = re[k] * re[k] + im[k] * im[k];
    fine[k] += p;
    mag[k] = 20 * Math.log10((Math.sqrt(p) * 4) / W + 1e-12); // dBFS of a sinusoid
    const hzv = (k * SR) / W;
    for (let b = 0; b < centres.length; b++) if (hzv >= centres[b] / Math.SQRT2 && hzv < centres[b] * Math.SQRT2) { band[b] += p; break; }
  }
  for (let k = Math.ceil((2000 * W) / SR); k < W / 2 - 3; k++) {
    // a tone: loud enough to hear and standing well above its neighbourhood
    const local = (mag[k - 6] + mag[k - 4] + mag[k + 4] + mag[k + 6]) / 4;
    const tone = mag[k] > -55 && mag[k] - local > 14 && mag[k] >= mag[k - 1] && mag[k] >= mag[k + 1];
    if (tone) runs[k] = Math.max(runs[k], runs[k - 1], runs[k + 1]) + 1;
    else {
      if ((runs[k] * H) / SR > 0.5 && runs[k - 1] === 0 && runs[k + 1] === 0) steady.push({ hz: Math.round((k * SR) / W), seconds: +((runs[k] * H) / SR).toFixed(2), endsAt: +((f * H) / SR).toFixed(2) });
      runs[k] = 0;
    }
  }
}
const total = band.reduce((s, v) => s + v, 0);
const bandDb = Array.from(band, (v) => 10 * Math.log10(v / total + 1e-15));

// clicks: a second difference far above its surroundings
let clicks = 0, worst = 0;
const clickAt = [];
{
  const blockN = 480;
  for (let s = 2; s + blockN < N; s += blockN) {
    let rms = 0, max = 0;
    for (let i = s; i < s + blockN; i++) { const d = L[i] - 2 * L[i - 1] + L[i - 2]; rms += d * d; max = Math.max(max, Math.abs(d)); }
    rms = Math.sqrt(rms / blockN) + 1e-9;
    const ratio = max / rms;
    if (ratio > 9 && max > 0.06) { clicks++; clickAt.push(+(s / SR).toFixed(2)); }
    worst = Math.max(worst, max);
  }
}
// mono compatibility, DC, peaks
let ll = 0, rr = 0, lr = 0, dcL = 0, dcR = 0, peak = 0, mm = 0;
for (let i = 0; i < N; i++) { ll += L[i] * L[i]; rr += R[i] * R[i]; lr += L[i] * R[i]; dcL += L[i]; dcR += R[i]; mm += mono[i] * mono[i]; peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i])); }
const correlation = lr / Math.sqrt(ll * rr);
const monoLoss = 10 * Math.log10(mm / ((ll + rr) / 2));
// the loudest rise of short-term loudness within one second
let jump = 0, jumpAt = 0;
for (let i = 0; i < short.length; i++) {
  if (short[i][0] < 3.2) continue;
  for (let j = i + 1; j < short.length && short[j][0] - short[i][0] <= 1.0; j++) if (short[j][1] - short[i][1] > jump) { jump = short[j][1] - short[i][1]; jumpAt = short[j][0]; }
}
const seam = Math.max(Math.abs(L[0] - L[N - 1]), Math.abs(R[0] - R[N - 1]));

// ---------------------------------------------------------------- plots
const FONT = { 0: '111101101101111', 1: '010110010010111', 2: '111001111100111', 3: '111001111001111', 4: '101101111001001', 5: '111100111001111', 6: '111100111101111', 7: '111001001001001', 8: '111101111101111', 9: '111101111001111', '-': '000000111000000', '.': '000000000000010', k: '100101110101101', s: '011100010001110', d: '001001111101111', B: '110101110101110', L: '100100100100111', U: '101101101101111', F: '111100110100100', S: '011100010001110', H: '101101111101101', z: '000111010100111', ' ': '000000000000000' };
function canvas(w, h) {
  const px = Buffer.alloc(w * h * 3, 0);
  for (let i = 0; i < w * h; i++) { px[i * 3] = 14; px[i * 3 + 1] = 16; px[i * 3 + 2] = 22; }
  const set = (x, y, c) => { x |= 0; y |= 0; if (x < 0 || y < 0 || x >= w || y >= h) return; const i = (y * w + x) * 3; px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2]; };
  const rect = (x, y, rw, rh, c) => { for (let j = 0; j < rh; j++) for (let i = 0; i < rw; i++) set(x + i, y + j, c); };
  const line = (x0, y0, x1, y1, c, t = 1) => { const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))) || 1; for (let i = 0; i <= n; i++) rect(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, t, t, c); };
  const text = (x, y, str, c, s = 3) => { for (const ch of String(str)) { const g = FONT[ch] || FONT[' ']; for (let j = 0; j < 5; j++) for (let i = 0; i < 3; i++) if (g[j * 3 + i] === '1') rect(x + i * s, y + j * s, s, s, c); x += 4 * s; } };
  const save = (file) => { ff(['-y', '-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${w}x${h}`, '-i', '-', '-frames:v', '1', file], { input: px }); };
  return { rect, line, text, save };
}
{
  const w = 1800, h = 600, c = canvas(w, h);
  const X = (t) => 80 + (t / 100) * (w - 110), Y = (v) => 30 + ((-6 - v) / 30) * (h - 80);
  for (let v = -36; v <= -6; v += 6) { c.line(80, Y(v), w - 30, Y(v), [45, 50, 62]); c.text(12, Y(v) - 7, v, [150, 156, 170]); }
  for (let t = 0; t <= 100; t += 10) { c.line(X(t), 30, X(t), h - 50, [34, 38, 48]); c.text(X(t) - 10, h - 36, t, [150, 156, 170]); }
  c.line(80, Y(-14), w - 30, Y(-14), [90, 130, 90]);
  for (const [list, col, th] of [[moment, [90, 100, 140], 1], [short, [255, 176, 70], 2]]) {
    for (let i = 1; i < list.length; i++) {
      const [t0, v0] = list[i - 1], [t1, v1] = list[i];
      if (isFinite(v0) && isFinite(v1) && v0 > -40 && v1 > -40) c.line(X(t0), Y(v0), X(t1), Y(v1), col, th);
    }
  }
  c.text(w - 130, 8, 'LUFS', [200, 204, 214]);
  c.save(path.join(OUT, 'shortterm_loudness.png'));
}
{
  const w = 1200, h = 600, c = canvas(w, h);
  const Y = (v) => 40 + (-v / 48) * (h - 100);
  for (let v = 0; v >= -48; v -= 6) { c.line(80, Y(v), w - 30, Y(v), [45, 50, 62]); c.text(12, Y(v) - 7, v, [150, 156, 170]); }
  const bw = (w - 130) / centres.length;
  centres.forEach((f, i) => {
    const x = 90 + i * bw;
    c.rect(x, Y(Math.max(-48, bandDb[i])), bw - 24, h - 60 - Y(Math.max(-48, bandDb[i])), [90, 150, 230]);
    c.text(x + 10, h - 42, f >= 1000 ? `${f / 1000}k` : f, [200, 204, 214]);
    // pink noise carries equal energy per octave; the guide falls 3 dB per octave from 250 Hz
    const guide = bandDb[2] - Math.max(0, i - 2) * 3;
    c.rect(x - 4, Y(Math.max(-48, guide)), bw - 16, 3, [255, 176, 70]);
  });
  c.text(w - 100, 12, 'dB', [200, 204, 214]);
  c.save(path.join(OUT, 'octave_bands.png'));
}

const report = {
  file: path.basename(src),
  seconds: +(N / SR).toFixed(3),
  integratedLUFS: +(summary.match(/I:\s*(-?[\d.]+)/) || [])[1],
  truePeakdBTP: +(summary.match(/Peak:\s*(-?[\d.]+)/) || [])[1],
  loudnessRangeLU: +(summary.match(/LRA:\s*(-?[\d.]+)/) || [])[1],
  shortTermMinMaxLUFS: [Math.min(...short.filter(([t, v]) => t > 3 && isFinite(v)).map((s) => s[1])), Math.max(...short.filter(([, v]) => isFinite(v)).map((s) => s[1]))],
  largestShortTermRiseIn1sDb: +jump.toFixed(2),
  largestRiseAtSeconds: +jumpAt.toFixed(1),
  samplePeakdBFS: +(20 * Math.log10(peak)).toFixed(2),
  dcOffset: [+(dcL / N).toExponential(2), +(dcR / N).toExponential(2)],
  stereoCorrelation: +correlation.toFixed(3),
  monoFoldDownChangeDb: +monoLoss.toFixed(2),
  loopSeamStep: +seam.toFixed(5),
  clickLikeBlocks: clicks,
  clickLikeAtSeconds: clickAt.slice(0, 10),
  largestSecondDifference: +worst.toFixed(4),
  steadyTonesAbove2kHzLongerThanHalfSecond: steady.length,
  steadyToneList: steady.slice(0, 20),
  octaveBandsDbOfTotal: Object.fromEntries(centres.map((f, i) => [f, +bandDb[i].toFixed(1)])),
};
fs.writeFileSync(path.join(OUT, 'checks.json'), JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify(report, null, 1));
