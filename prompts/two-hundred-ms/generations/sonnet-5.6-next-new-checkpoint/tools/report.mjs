// Build audio_report/ from a finished audio file (WAV or the MP4 itself).
//   node tools/report.mjs <file> [outDir]
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const input = path.resolve(process.argv[2] || path.join(ROOT, 'work', 'audio.wav'));
const OUT = path.resolve(process.argv[3] || path.join(ROOT, 'audio_report'));
fs.mkdirSync(OUT, { recursive: true });

const ff = (args, opts = {}) => {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-threads', '8', ...args], { maxBuffer: 1 << 29, ...opts });
  if (r.status !== 0) throw new Error(String(r.stderr).slice(-2000));
  return r;
};

// ---- decode
const raw = ff(['-v', 'error', '-i', input, '-map', 'a:0', '-ac', '2', '-ar', '48000', '-f', 'f32le', '-']).stdout;
const N = Math.floor(raw.length / 8);
const L = new Float32Array(N), R = new Float32Array(N);
for (let i = 0; i < N; i++) { L[i] = raw.readFloatLE(i * 8); R[i] = raw.readFloatLE(i * 8 + 4); }

// ---- ffmpeg's own measurements
const ebu = String(ff(['-nostats', '-i', input, '-map', 'a:0', '-af', 'ebur128=peak=true:framelog=info', '-f', 'null', '-']).stderr);
fs.writeFileSync(path.join(OUT, 'ebur128.txt'), ebu);
const series = [...ebu.matchAll(/t:\s*([\d.]+)\s+TARGET.*?M:\s*(-?[\d.]+)\s+S:\s*(-?[\d.]+)/g)].map((m) => ({ t: +m[1], M: +m[2], S: +m[3] }));
const summary = ebu.slice(ebu.lastIndexOf('Summary:'));
const I = +summary.match(/I:\s*(-?[\d.]+) LUFS/)[1];
const LRA = +summary.match(/LRA:\s*(-?[\d.]+) LU/)[1];
const TP = +summary.match(/Peak:\s*(-?[\d.]+) dBFS/)[1];
const astats = String(ff(['-nostats', '-i', input, '-map', 'a:0', '-af', 'astats=metadata=0:measure_perchannel=all:measure_overall=all', '-f', 'null', '-']).stderr);
fs.writeFileSync(path.join(OUT, 'astats.txt'), astats.slice(astats.indexOf('[Parsed_astats')));
const QUICK = !!process.env.QUICK;   // decode-only measurements, no images
if (!QUICK) {
ff(['-y', '-v', 'error', '-i', input, '-lavfi', 'showspectrumpic=s=1600x800:legend=1:scale=log:fscale=log:color=magma:drange=96:limit=0', path.join(OUT, 'spectrogram.png')]);
ff(['-y', '-v', 'error', '-i', input, '-lavfi', 'showspectrumpic=s=1600x800:legend=1:scale=log:fscale=lin:color=magma:drange=96:limit=0', path.join(OUT, 'spectrogram_linear_hz.png')]);
}

// ---- spectra
function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const a = (-2 * Math.PI) / len, wr = Math.cos(a), wi = Math.sin(a);
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const ur = re[i + k], ui = im[i + k];
        const vr = re[i + k + len / 2] * cr - im[i + k + len / 2] * ci, vi = re[i + k + len / 2] * ci + im[i + k + len / 2] * cr;
        re[i + k] = ur + vr; im[i + k] = ui + vi; re[i + k + len / 2] = ur - vr; im[i + k + len / 2] = ui - vi;
        [cr, ci] = [cr * wr - ci * wi, cr * wi + ci * wr];
      }
    }
  }
}
const NF = 8192, HOP = 2048;
const hann = Float64Array.from({ length: NF }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / NF));
const avg = new Float64Array(NF / 2);
const frames = [];
for (let s = 0; s + NF <= N; s += HOP) {
  const re = new Float64Array(NF), im = new Float64Array(NF);
  for (let i = 0; i < NF; i++) re[i] = (L[s + i] + R[s + i]) * 0.5 * hann[i];
  fft(re, im);
  const p = new Float32Array(NF / 2);
  for (let k = 0; k < NF / 2; k++) { p[k] = (re[k] * re[k] + im[k] * im[k]) / (NF * NF * 0.140625); avg[k] += p[k]; }
  frames.push(p);
}
for (let k = 0; k < NF / 2; k++) avg[k] /= frames.length;
const binHz = 48000 / NF;
const centres = [63, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];
const bands = centres.map((c) => {
  let e = 0;
  for (let k = Math.ceil(c / Math.SQRT2 / binHz); k < Math.min(NF / 2, (c * Math.SQRT2) / binHz); k++) e += avg[k];
  return 10 * Math.log10(e + 1e-20);
});
// least-squares slope of octave-band level against octave number
const xs = centres.map((c) => Math.log2(c / 1000));
const mx = xs.reduce((a, b) => a + b) / xs.length, my = bands.reduce((a, b) => a + b) / bands.length;
const slope = xs.reduce((a, x, i) => a + (x - mx) * (bands[i] - my), 0) / xs.reduce((a, x) => a + (x - mx) ** 2, 0);

// ---- sustained narrow tones above 2 kHz (alarm / whistle detector)
const tones = [];
{
  const active = new Map();
  frames.forEach((p, f) => {
    const found = new Set();
    for (let k = Math.ceil(2000 / binHz); k < Math.floor(12000 / binHz); k++) {
      if (!(p[k] > p[k - 1] && p[k] >= p[k + 1])) continue;
      const w = Math.max(8, Math.round(k * 0.12));
      const around = Array.from(p.subarray(k - w, Math.min(p.length, k + w))).sort((a, b) => a - b);
      const med = around[Math.floor(around.length / 2)];
      if (10 * Math.log10(p[k] / (med + 1e-20)) > 18 && 10 * Math.log10(p[k] + 1e-20) > -55) found.add(k);
    }
    const next = new Map();
    for (const k of found) {
      const prev = active.get(k) ?? active.get(k - 1) ?? active.get(k + 1);
      next.set(k, prev === undefined ? f : prev);
    }
    for (const [k, start] of next) {
      const dur = ((f - start) * HOP) / 48000;
      if (dur > 0.5) tones.push({ hz: Math.round(k * binHz), at: +((start * HOP) / 48000).toFixed(2), seconds: +dur.toFixed(2) });
    }
    active.clear();
    for (const [k, v] of next) active.set(k, v);
  });
}
const longTones = Object.values(tones.reduce((m, t) => { const key = `${t.hz}@${t.at}`; if (!m[key] || m[key].seconds < t.seconds) m[key] = t; return m; }, {}));

// ---- clicks, clipping, DC, mono compatibility
let clipped = 0, maxStep = 0, maxStepAt = 0, dcL = 0, dcR = 0, sll = 0, srr = 0, slr = 0, mono = 0;
for (let i = 0; i < N; i++) {
  if (Math.abs(L[i]) >= 0.999 || Math.abs(R[i]) >= 0.999) clipped++;
  if (i) { const d = Math.max(Math.abs(L[i] - L[i - 1]), Math.abs(R[i] - R[i - 1])); if (d > maxStep) { maxStep = d; maxStepAt = i / 48000; } }
  dcL += L[i]; dcR += R[i]; sll += L[i] * L[i]; srr += R[i] * R[i]; slr += L[i] * R[i];
  mono += ((L[i] + R[i]) / 2) ** 2;
}
const corr = slr / Math.sqrt(sll * srr);
const monoLossDb = 10 * Math.log10(mono / ((sll + srr) / 2));
const edge = Math.max(...[0, 1, 2, N - 3, N - 2, N - 1].map((i) => Math.max(Math.abs(L[i]), Math.abs(R[i]))));
// largest short-term loudness changes (3 s window, compared one second apart)
let rise = 0, riseAt = 0, fall = 0, fallAt = 0;
const inside = series.filter((p) => p.t >= 3.0 && p.t <= 58.5);
for (let i = 10; i < inside.length; i++) {
  const d = inside[i].S - inside[i - 10].S;
  if (d > rise) { rise = d; riseAt = inside[i].t; }
  if (d < fall) { fall = d; fallAt = inside[i].t; }
}
const sRange = [Math.min(...inside.map((p) => p.S)), Math.max(...inside.map((p) => p.S))];

fs.writeFileSync(path.join(OUT, 'octave_bands.txt'),
  'Octave-band levels of the mono mix, long-term average (dB re full scale)\n' +
  centres.map((c, i) => `${String(c).padStart(6)} Hz  ${bands[i].toFixed(1)} dB`).join('\n') +
  `\nLeast-squares slope: ${slope.toFixed(2)} dB per octave (pink noise = 0 dB/octave in octave bands; negative is warmer than pink).\n`);

const md = `# Audio report

Measured on \`${path.relative(ROOT, input).replace(/\\/g, '/')}\` (decoded to 48 kHz stereo).

| Check | Result | Requirement |
|---|---|---|
| Integrated loudness (ffmpeg ebur128) | **${I.toFixed(1)} LUFS** | -14 LUFS ±1 |
| True peak (ffmpeg ebur128, oversampled) | **${TP.toFixed(1)} dBTP** | ≤ -1 dBTP |
| Loudness range | ${LRA.toFixed(1)} LU | - |
| Samples at or above full scale | ${clipped} | 0 |
| DC offset (L / R) | ${(dcL / N).toExponential(1)} / ${(dcR / N).toExponential(1)} | none |
| Largest sample-to-sample step | ${maxStep.toFixed(3)} at ${maxStepAt.toFixed(2)} s | no clicks |
| First/last samples | ${edge.toExponential(1)} | silent edges |
| Short-term loudness range, 3.0-58.5 s | ${sRange[0].toFixed(1)} to ${sRange[1].toFixed(1)} LUFS | - |
| Largest short-term rise within 1 s | ${rise.toFixed(1)} dB at ${riseAt.toFixed(1)} s | ≤ ~8 dB |
| Largest short-term fall within 1 s | ${fall.toFixed(1)} dB at ${fallAt.toFixed(1)} s | ≤ ~8 dB |
| Left/right correlation | ${corr.toFixed(2)} | mono compatible (> 0) |
| Level change when folded to mono | ${monoLossDb.toFixed(1)} dB | small |
| Narrow tones above 2 kHz held > 0.5 s | ${longTones.length ? longTones.map((t) => `${t.hz} Hz at ${t.at} s for ${t.seconds} s`).join('; ') : 'none'} | none |
| Octave-band slope, 63 Hz-16 kHz | ${slope.toFixed(2)} dB/octave | gentle, pink-like |

Files: \`spectrogram.png\` (log frequency), \`spectrogram_linear_hz.png\`, \`shortterm_loudness.png\`, \`octave_bands.png\`, \`ebur128.txt\`, \`astats.txt\`, \`octave_bands.txt\`.

The score is in D major at 96 BPM, so the downbeat of bar 22 falls on 52.5 s, where the pixel turns red and the harmony resolves from the dominant to the tonic. All sounds are synthesised in the page (no samples, no speech).
`;
fs.writeFileSync(path.join(OUT, 'README.md'), md);

console.log(md);
console.log(centres.map((c, i) => `${c}:${bands[i].toFixed(1)}`).join('  '));
if (QUICK) process.exit(0);

// ---- plots
const browser = await chromium.launchPersistentContext(path.join(ROOT, 'work', 'edge-report'), {
  executablePath: 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', headless: true, args: ['--disable-gpu', '--no-first-run'],
});
const page = await browser.newPage();
await page.setContent('<canvas id="c" width="1600" height="700"></canvas>');
const draw = async (fn, data, file) => {
  const url = await page.evaluate(([src, d]) => {
    const c = document.getElementById('c'), g = c.getContext('2d');
    g.fillStyle = '#101216'; g.fillRect(0, 0, c.width, c.height);
    g.font = '20px Segoe UI, sans-serif';
    // eslint-disable-next-line no-new-func
    new Function(`return (${src})`)()(g, c, d);
    return c.toDataURL('image/png');
  }, [fn.toString(), data]);
  fs.writeFileSync(path.join(OUT, file), Buffer.from(url.split(',')[1], 'base64'));
};

await draw((g, c, d) => {
  const X = (t) => 90 + (t / 60) * (c.width - 130), Y = (v) => 60 + ((-6 - v) / 34) * (c.height - 130);
  g.strokeStyle = '#2b3038'; g.fillStyle = '#9aa3ad';
  for (let v = -8; v >= -40; v -= 4) { g.beginPath(); g.moveTo(X(0), Y(v)); g.lineTo(X(60), Y(v)); g.stroke(); g.fillText(`${v}`, 40, Y(v) + 6); }
  for (let t = 0; t <= 60; t += 5) { g.beginPath(); g.moveTo(X(t), 60); g.lineTo(X(t), c.height - 70); g.stroke(); g.fillText(`${t}s`, X(t) - 12, c.height - 40); }
  g.strokeStyle = '#4caf7d'; g.setLineDash([8, 6]); g.beginPath(); g.moveTo(X(0), Y(-14)); g.lineTo(X(60), Y(-14)); g.stroke(); g.setLineDash([]);
  const line = (key, colour, w) => { g.strokeStyle = colour; g.lineWidth = w; g.beginPath(); let on = false; for (const p of d.series) { if (p[key] < -40) { on = false; continue; } if (on) g.lineTo(X(p.t), Y(p[key])); else { g.moveTo(X(p.t), Y(p[key])); on = true; } } g.stroke(); g.lineWidth = 1; };
  line('M', '#5b6b80', 1); line('S', '#ffb347', 3);
  g.strokeStyle = '#e0575f'; g.beginPath(); g.moveTo(X(52.5), 60); g.lineTo(X(52.5), c.height - 70); g.stroke();
  g.fillStyle = '#e8eaed';
  g.fillText(`Loudness over the film (LUFS): short-term (orange), momentary (grey). Integrated ${d.I.toFixed(1)} LUFS, true peak ${d.TP.toFixed(1)} dBTP. Red line: 52.5 s.`, 90, 36);
}, { series, I, TP }, 'shortterm_loudness.png');

await draw((g, c, d) => {
  const top = Math.max(...d.bands) + 6, span = 42;
  const Y = (v) => 70 + ((top - v) / span) * (c.height - 150);
  g.strokeStyle = '#2b3038'; g.fillStyle = '#9aa3ad';
  for (let v = Math.floor(top / 6) * 6; v > top - span; v -= 6) { g.beginPath(); g.moveTo(80, Y(v)); g.lineTo(c.width - 40, Y(v)); g.stroke(); g.fillText(`${v} dB`, 12, Y(v) + 6); }
  const w = (c.width - 160) / d.bands.length;
  d.bands.forEach((v, i) => {
    g.fillStyle = '#6aa9ff'; g.fillRect(100 + i * w, Y(v), w * 0.6, c.height - 80 - Y(v));
    g.fillStyle = '#e8eaed'; g.fillText(`${v.toFixed(1)}`, 100 + i * w + 8, Y(v) - 10);
    g.fillStyle = '#9aa3ad'; g.fillText(d.centres[i] >= 1000 ? `${d.centres[i] / 1000} kHz` : `${d.centres[i]} Hz`, 100 + i * w + 8, c.height - 48);
  });
  // gentle pink-like guide: level per octave (pink noise) up to 1 kHz, then easing down 4.5 dB per octave
  const ref = (d.bands[1] + d.bands[2] + d.bands[3] + d.bands[4]) / 4;
  g.strokeStyle = '#ffb347'; g.lineWidth = 3; g.beginPath();
  d.bands.forEach((_, i) => { const v = ref - 4.5 * Math.max(0, i - 4); const x = 100 + i * w + w * 0.3; if (i) g.lineTo(x, Y(v)); else g.moveTo(x, Y(v)); });
  g.stroke(); g.lineWidth = 1;
  g.fillStyle = '#e8eaed';
  g.fillText(`Octave-band levels, long-term average. Orange: pink (equal per octave) to 1 kHz, then -4.5 dB/octave. Fitted slope ${d.slope.toFixed(2)} dB/octave.`, 90, 36);
}, { bands, centres, slope }, 'octave_bands.png');
await browser.close();
