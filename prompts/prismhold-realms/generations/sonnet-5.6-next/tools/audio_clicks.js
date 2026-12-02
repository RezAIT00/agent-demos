// scans prismhold-realms.wav (24-bit stereo 48k) for clicks: a sample whose second difference is far above the local noise floor. node tools/audio_clicks.js
const fs = require('fs');
const b = fs.readFileSync(require('path').resolve(__dirname, '..', 'prismhold-realms.wav'));
let off = 12, fmt = null, data = null;
while (off < b.length - 8) { const id = b.toString('ascii', off, off + 4), sz = b.readUInt32LE(off + 4); if (id === 'fmt ') fmt = { ch: b.readUInt16LE(off + 10), sr: b.readUInt32LE(off + 12), bits: b.readUInt16LE(off + 22) }; if (id === 'data') { data = b.subarray(off + 8, off + 8 + sz); break; } off += 8 + sz + (sz & 1); }
const n = data.length / (fmt.bits / 8) / fmt.ch, ch = [new Float32Array(n), new Float32Array(n)];
for (let i = 0; i < n; i++) for (let c = 0; c < 2; c++) { const p = (i * 2 + c) * 3; let v = data[p] | (data[p + 1] << 8) | (data[p + 2] << 16); if (v & 0x800000) v -= 0x1000000; ch[c][i] = v / 8388608; }
const sr = fmt.sr, win = Math.round(sr * 0.05); const clicks = [];
for (let c = 0; c < 2; c++) {
  const x = ch[c], d2 = new Float32Array(n); for (let i = 2; i < n; i++) d2[i] = x[i] - 2 * x[i - 1] + x[i - 2];
  for (let s = 0; s + win < n; s += win) {
    let e = 0; for (let i = s; i < s + win; i++) e += d2[i] * d2[i]; const rms = Math.sqrt(e / win) + 1e-6;
    let mx = 0, at = 0; for (let i = s; i < s + win; i++) if (Math.abs(d2[i]) > mx) { mx = Math.abs(d2[i]); at = i; }
    if (mx > 14 * rms && mx > 0.05) clicks.push({ ch: c, t: +(at / sr).toFixed(3), ratio: +(mx / rms).toFixed(1), mag: +mx.toFixed(3) });
  }
}
let peak = 0, dc = [0, 0], zeroRun = 0, maxZero = 0;
for (let i = 0; i < n; i++) { for (let c = 0; c < 2; c++) { peak = Math.max(peak, Math.abs(ch[c][i])); dc[c] += ch[c][i]; } if (ch[0][i] === 0 && ch[1][i] === 0) { zeroRun++; if (zeroRun > maxZero) maxZero = zeroRun; } else zeroRun = 0; }
console.log(JSON.stringify({ seconds: n / sr, rate: sr, bits: fmt.bits, channels: fmt.ch, peakDbfs: +(20 * Math.log10(peak)).toFixed(2), dc: dc.map(v => +(v / n).toExponential(2)), longestExactSilenceMs: +(maxZero / sr * 1000).toFixed(1), clickCandidates: clicks.length, times: [...new Set(clicks.map(c => Math.round(c.t)))].sort((a, b) => a - b), worst: clicks.sort((a, b) => b.ratio - a.ratio).slice(0, 3) }, null, 1));
