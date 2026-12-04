// Audio/picture sync check: 1 fps thumbnail strip of titan-mech.mp4 over a showwavespic of its audio track,
// with a colored tick at every cue time from audio/cue-list.json (red = footfalls, amber = clamps/locks/impacts,
// cyan = steam/power/servo, green = beds & ambience) and a 0.5 s ruler. -> capture/checks/sync-check.png
import fs from 'fs'; import path from 'path'; import { execFileSync } from 'child_process';
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1')), '..');
const cues = JSON.parse(fs.readFileSync(path.join(ROOT, 'audio', 'cue-list.json'), 'utf8')).cues;
const W = 1800, WH = 300, X = (t) => Math.round(t / 15 * W);
const col = (f) => /^foot/.test(f) ? 'red' : /slam|lock|clunk|torso|hydraulic/.test(f) ? 'orange' : /vent|power|servo|arc|cockpit-(chirp|advisory)|buzzer/.test(f) ? 'cyan' : 'lime';
const marks = cues.map(c => `drawbox=x=${X(c.t)}:y=0:w=2:h=${/bed|wind|welding|thunder|rumble/.test(c.file) ? 40 : WH}:color=${col(c.file)}@0.85:t=fill`);
for (let k = 0; k <= 30; k++) marks.push(`drawbox=x=${Math.min(W - 2, X(k / 2))}:y=${WH - (k % 2 ? 12 : 28)}:w=2:h=${k % 2 ? 12 : 28}:color=white@0.9:t=fill`);
const out = path.join(ROOT, 'capture', 'checks', 'sync-check.png');
const fc = `[0:v]fps=1,scale=120:68,tile=15x1[th];[0:a]aformat=channel_layouts=mono,showwavespic=s=${W}x${WH}:colors=0x5ab4ff:scale=lin[wraw];color=c=0x0d1117:s=${W}x${WH}:d=1[bg];[bg][wraw]overlay=format=auto,format=rgb24,${marks.join(',')}[wv];[th]format=rgb24[t2];[t2][wv]vstack[o]`;
execFileSync('ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error', '-i', path.join(ROOT, 'titan-mech.mp4'), '-filter_complex', fc, '-map', '[o]', '-frames:v', '1', out], { stdio: 'inherit' });
console.log('wrote', out, cues.length, 'cue marks');
