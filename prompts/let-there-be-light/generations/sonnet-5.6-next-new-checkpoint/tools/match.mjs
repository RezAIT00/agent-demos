// Renders chosen frames from the current index.html and compares them byte for byte with the frames
// stored in a render:  node tools/match.mjs <name> <frame>...
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { launch, ROOT } from './cdp.mjs';

// stored frames always come from the main project, so a helper's sandbox can check its guard frames against them
const MAIN = 'C:/Users/sukhl/demos/sonnet-creates-everything';

const [name, ...frames] = process.argv.slice(2);
const FRAME = 1920 * 1080 * 3 / 2;
const stored = f => {
  const a = Math.floor(f / 300) * 300;
  const r = spawnSync('ffmpeg', ['-v', 'error', '-threads', '4', '-i', path.join(MAIN, 'work', name, `seg_${String(a).padStart(4, '0')}.mkv`),
    '-vf', `select='eq(n\\,${f - a})'`, '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'yuv420p', '-'], { maxBuffer: 2 * FRAME });
  if (r.stdout.length !== FRAME) throw new Error(`frame ${f}: stored frame unreadable ${r.stderr}`);
  return r.stdout;
};
const browser = await launch({ echo: false });
let bad = 0;
try {
  await browser.goto(path.join(ROOT, 'index.html'), '?capture=1');
  await browser.evaluate('window.ready.then(()=>true)', 300000);
  for (const f of frames.map(Number)) {
    const now = Buffer.from(await browser.evaluate(`window.captureYUV(${f}/60, 32)`, 240000), 'base64');
    const was = stored(f);
    let diff = 0;
    for (let i = 0; i < FRAME; i++) if (now[i] !== was[i]) diff++;
    if (diff) bad++;
    console.log(`frame ${f} (t=${(f / 60).toFixed(3)}): ${diff ? diff + ' bytes differ' : 'identical'}`);
  }
} finally { await browser.close(); }
process.exitCode = bad ? 1 : 0;
