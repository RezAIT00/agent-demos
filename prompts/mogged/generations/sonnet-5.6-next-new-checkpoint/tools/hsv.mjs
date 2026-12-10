// Quick colour/brightness metric for stills: node tools/hsv.mjs a.png b.png ...
// Counts 30-degree hue bins holding >=3 % of pixels with S>=0.35 and V>=0.25, and mean V.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

export function frameStats(buf) {
  const n = buf.length / 3;
  const bins = new Array(12).fill(0);
  let vsum = 0, lsum = 0;
  for (let i = 0; i < buf.length; i += 3) {
    const r = buf[i] / 255, g = buf[i + 1] / 255, b = buf[i + 2] / 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
    vsum += mx; lsum += 0.2126 * r + 0.7152 * g + 0.0722 * b;
    if (mx >= 0.25 && d / mx >= 0.35) {
      let h = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
      bins[Math.min(11, Math.floor(h * 2))]++;
    }
  }
  return { bins: bins.map((c) => c / n), count: bins.filter((c) => c / n >= 0.03).length, v: vsum / n, luma: lsum / n };
}

if (process.argv[1] && process.argv[1].endsWith('hsv.mjs')) {
  for (const f of process.argv.slice(2)) {
    const raw = execFileSync('ffmpeg', ['-v', 'error', '-i', f, '-vf', 'scale=216:270', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer: 1 << 26 });
    const s = frameStats(raw);
    console.log(f.split(/[\\/]/).pop(), 'bins', s.count, 'V', s.v.toFixed(3), s.bins.map((x) => (x * 100).toFixed(0)).join(' '));
  }
}
