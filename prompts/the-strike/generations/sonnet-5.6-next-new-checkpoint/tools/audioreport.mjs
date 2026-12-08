// Prove the sound: spectrogram, EBU R128, astats, short-term loudness plot and
// octave-band levels. usage: node tools/audioreport.mjs <audio file> [outDir]
import { spawnSync } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';
import { join, isAbsolute } from 'node:path';
import { Canvas } from './plot.mjs';
import { ROOT } from './lib.mjs';

const abs = (p) => (isAbsolute(p) ? p : join(ROOT, p));
const input = abs(process.argv[2] || '.tmp/soundtrack.wav');
const out = abs(process.argv[3] || 'audio_report');
mkdirSync(out, { recursive: true });
const ff = (args, opts = {}) => spawnSync('ffmpeg', ['-hide_banner', '-threads', '8', ...args], { maxBuffer: 1 << 28, ...opts });

// spectrograms: linear frequency to 16 kHz, and a log view of the whole band
ff(['-y', '-i', input, '-lavfi', 'showspectrumpic=s=1600x900:legend=1:scale=log:fscale=lin:stop=16000:color=magma:drange=96', join(out, 'spectrogram.png')]);
ff(['-y', '-i', input, '-lavfi', 'showspectrumpic=s=1600x900:legend=1:scale=log:fscale=log:color=magma:drange=96', join(out, 'spectrogram_log.png')]);

const eb = ff(['-nostats', '-i', input, '-af', 'ebur128=peak=true', '-f', 'null', '-']).stderr.toString();
const summary = eb.slice(eb.lastIndexOf('Summary:'));
writeFileSync(join(out, 'ebur128.txt'), summary);
const st = ff(['-nostats', '-i', input, '-af', 'astats=measure_perchannel=Peak_level+RMS_level+DC_offset+Flat_factor+Peak_count', '-f', 'null', '-']).stderr.toString();
writeFileSync(join(out, 'astats.txt'), st.split('\n').filter((l) => /astats|Parsed_astats/.test(l)).map((l) => l.replace(/^\[.*?\] /, '')).join('\n'));

// short-term and momentary loudness over time, from the ebur128 frame log
const pts = [];
for (const m of eb.matchAll(/t:\s*([\d.]+)\s+TARGET:.*?M:\s*(-?[\d.]+)\s+S:\s*(-?[\d.]+)/g)) pts.push([+m[1], +m[2], +m[3]]);
const W = 1600, H = 640, L = 80, B = 50;
const cv = new Canvas(W, H);
const X = (t) => L + (t / 60) * (W - L - 20);
const Y = (v) => 20 + ((-5 - Math.max(-60, v)) / 55) * (H - B - 20);
for (let v = -60; v <= -5; v += 5) {
  cv.line(L, Y(v), W - 20, Y(v), [52, 56, 70], 1);
  cv.text(10, Y(v) - 6, String(v));
}
for (let t = 0; t <= 60; t += 5) {
  cv.line(X(t), 20, X(t), H - B, [44, 48, 60], 1);
  cv.text(X(t) - 8, H - B + 10, String(t));
}
cv.line(L, Y(-14), W - 20, Y(-14), [120, 120, 90], 1);
for (let i = 1; i < pts.length; i++) {
  cv.line(X(pts[i - 1][0]), Y(pts[i - 1][1]), X(pts[i][0]), Y(pts[i][1]), [90, 130, 200], 1, 0.7);
  cv.line(X(pts[i - 1][0]), Y(pts[i - 1][2]), X(pts[i][0]), Y(pts[i][2]), [240, 200, 110], 2.4);
}
cv.text(L + 10, 28, 'LOUDNESS LUFS   AMBER = SHORT-TERM (3 S)   BLUE = MOMENTARY (400 MS)   X = SECONDS');
cv.save(join(out, 'loudness_shortterm.png'));

// largest rise of short-term loudness within one second, after the opening
let jump = { d: 0, t: 0 };
for (const [t, , s] of pts) {
  if (t < 4 || s < -50) continue;
  const before = pts.find((p) => Math.abs(p[0] - (t - 1)) < 0.051);
  if (before && before[2] > -50 && s - before[2] > jump.d) jump = { d: s - before[2], t };
}

// octave bands from a long-term FFT
const raw = ff(['-v', 'error', '-i', input, '-f', 'f32le', '-ac', '2', '-ar', '48000', '-'], {}).stdout;
const f32 = new Float32Array(raw.buffer, raw.byteOffset, raw.byteLength >> 2);
const N = 16384;
function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len;
    for (let i = 0; i < n; i += len) {
      for (let k = 0; k < len / 2; k++) {
        const c = Math.cos(ang * k), s = Math.sin(ang * k);
        const a = i + k, b = a + len / 2;
        const tr = re[b] * c - im[b] * s, ti = re[b] * s + im[b] * c;
        re[b] = re[a] - tr; im[b] = im[a] - ti;
        re[a] += tr; im[a] += ti;
      }
    }
  }
}
const power = new Float64Array(N / 2);
let frames = 0, mono = 0, stereo = 0;
for (let s = 0; (s + N) * 2 <= f32.length; s += N) {
  for (let ch = 0; ch < 2; ch++) {
    const re = new Float64Array(N), im = new Float64Array(N);
    for (let i = 0; i < N; i++) re[i] = f32[(s + i) * 2 + ch] * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N));
    fft(re, im);
    for (let k = 0; k < N / 2; k++) power[k] += re[k] * re[k] + im[k] * im[k];
  }
  frames++;
}
for (let i = 0; i + 1 < f32.length; i += 2) {
  const m = (f32[i] + f32[i + 1]) / 2;
  mono += m * m;
  stereo += (f32[i] * f32[i] + f32[i + 1] * f32[i + 1]) / 2;
}
const norm = frames * 2 * (N * N * 3) / 16;
const band = (lo, hi) => {
  let p = 0;
  for (let k = Math.ceil((lo * N) / 48000); k < Math.min(N / 2, (hi * N) / 48000); k++) p += power[k];
  return 10 * Math.log10((2 * p) / norm + 1e-20);
};
const centres = [63, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];
const levels = centres.map((c) => band(c / Math.SQRT2, c * Math.SQRT2));
const sub = band(10, 44), above12 = band(12000, 24000), total = band(10, 24000);
const cv2 = new Canvas(1200, 640);
const y2 = (v) => 40 + ((-10 - Math.max(-90, v)) / 80) * 540;
for (let v = -90; v <= -10; v += 10) {
  cv2.line(90, y2(v), 1180, y2(v), [52, 56, 70], 1);
  cv2.text(14, y2(v) - 6, String(v));
}
centres.forEach((c, i) => {
  const x = 110 + i * 118;
  cv2.rect(x, y2(levels[i]), 80, y2(-90) - y2(levels[i]), [120, 140, 220], 0.9);
  cv2.text(x + 6, 596, c >= 1000 ? `${c / 1000}K` : String(c));
  cv2.text(x + 8, y2(levels[i]) - 20, levels[i].toFixed(0));
});
// pink-like reference: gently falling, -3 dB per octave from the 250 Hz band
for (let i = 1; i < centres.length; i++) {
  const ref = (k) => levels[2] - 3 * (k - 2);
  cv2.line(150 + (i - 1) * 118, y2(ref(i - 1)), 150 + i * 118, y2(ref(i)), [240, 200, 110], 2.4);
}
cv2.text(100, 14, 'OCTAVE BAND LEVELS DB RMS   AMBER = -3 DB/OCT FROM 250 HZ');
cv2.save(join(out, 'octave_bands.png'));

const report = {
  octaveBandsDb: Object.fromEntries(centres.map((c, i) => [c, +levels[i].toFixed(1)])),
  below44HzDb: +sub.toFixed(1),
  above12kHzDb: +above12.toFixed(1),
  totalDb: +total.toFixed(1),
  monoFoldDownDb: +(10 * Math.log10(mono / stereo)).toFixed(2),
  largestShortTermRisePerSecondLU: +jump.d.toFixed(1),
  atSecond: +jump.t.toFixed(1),
};
writeFileSync(join(out, 'bands.json'), JSON.stringify(report, null, 2));
console.log(summary.replace(/\n\s*\n/g, '\n'));
console.log(JSON.stringify(report));
