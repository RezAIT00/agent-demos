// Spectrogram and waveform of the soundtrack, plain and with the cue sheet drawn on top.
//   node audio/plots.mjs [input] [suffix]
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const input = path.resolve(HERE, '..', process.argv[2] || 'audio/army-ants.wav');
const suffix = process.argv[3] || '';
const C = JSON.parse(fs.readFileSync(path.join(HERE, 'cues.json'), 'utf8'));
const sheet = JSON.parse(fs.readFileSync(path.join(HERE, 'cue-sheet.json'), 'utf8'));
const ff = args => execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], { cwd: HERE, stdio: ['ignore', 'inherit', 'inherit'] });
const rel = p => path.relative(HERE, p).replaceAll('\\', '/');

// Keep the spectrum picture's legend: without it, showspectrumpic's log-frequency layout comes out mirrored.
const spec = `spectrogram${suffix}.png`, wave = `waveform${suffix}.png`;
ff(['-i', rel(input), '-lavfi', `showspectrumpic=s=1600x800:legend=1:scale=log:fscale=log:start=40:stop=16000:drange=100`, spec]);
ff(['-i', rel(input), '-lavfi', `showwavespic=s=1920x420:split_channels=1:colors=0x7fd1ff|0xffc27f:scale=lin`, wave]);

// headline events: [frame, label, label row]
const first = (pred) => (sheet.find(pred) || {}).frame;
const marks = [
  [first(s => s.label.startsWith('cricket 2 leaps')), 'cricket leaps', 1],
  [C.heroJaws[3].frame, 'jaws snap', 2],
  [150, 'CUT to bridge', 0],
  [C.spanFrame, 'span closes', 1],
  [C.firstCrossingFrame, 'first crossing', 2],
  [C.dissolveFrames[0], 'dissolve in', 0],
  [C.dissolveFrames[1], 'dissolve out', 1],
  [C.marks.firstFireflyFrame, 'first firefly', 2],
  [C.marks.curtainFullFrame, 'bivouac full', 1],
  [C.window.firstOpenFrame, 'wall parts', 0],
  [C.window.wideFrame, 'window open', 2],
  [C.queenBreaths[0].frame, 'queen breath', 1],
  [C.window.closingFrame, 'wall closes', 3],
  [C.window.sealedFrame, 'sealed', 4],
].filter(m => m[0] !== undefined);
const font = "fontfile='C\\:/Windows/Fonts/arial.ttf'";
// area = the rectangle of the picture that spans 0-24 s
function overlay(src, dst, area, ruler) {
  const { x0, y0, w, h } = area, X = frame => x0 + Math.round(frame / 720 * w), f = [];
  if (ruler) for (let s = 0; s <= 24; s += 1) f.push(`drawbox=x=${Math.min(x0 + w - 1, X(s * 30))}:y=${y0 + h - 14}:w=1:h=14:color=white@0.8:t=fill`, `drawtext=${font}:text='${s}':fontcolor=white:fontsize=15:x=${Math.min(x0 + w - 18, X(s * 30) + 3)}:y=${y0 + h - 17}`);
  for (const [frame, label, row] of marks) {
    const x = Math.min(x0 + w - 2, X(frame));
    f.push(`drawbox=x=${x}:y=${y0}:w=2:h=${h - (ruler ? 18 : 0)}:color=0x39ff88@0.75:t=fill`, `drawtext=${font}:text='${label} f${frame}':fontcolor=white:fontsize=16:box=1:boxcolor=black@0.72:boxborderw=3:x=${x > x0 + w - 175 ? x - 168 : x + 5}:y=${y0 + 8 + row * 25}`);
  }
  ff(['-i', src, '-vf', f.join(','), '-frames:v', '1', dst]);
}
// with its legend, the 1600x800 plot sits at (141, 64) inside a 1884x928 picture
overlay(spec, `spectrogram-cues${suffix}.png`, { x0: 141, y0: 64, w: 1600, h: 800 }, false);
ff(['-f', 'lavfi', '-i', 'color=c=0x101418:s=1920x420', '-i', wave, '-filter_complex', '[0][1]overlay=format=auto', '-frames:v', '1', `waveform-bg${suffix}.png`]);
overlay(`waveform-bg${suffix}.png`, `waveform-cues${suffix}.png`, { x0: 0, y0: 0, w: 1920, h: 420 }, true);
fs.rmSync(path.join(HERE, `waveform-bg${suffix}.png`));
console.log(`wrote ${spec}, ${wave}, spectrogram-cues${suffix}.png, waveform-cues${suffix}.png`);
