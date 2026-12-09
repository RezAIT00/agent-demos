// Render stills at given times: node tools/shot.mjs <outDir> t1 t2 ... [--q=key=val&...] [--half]
import { launch, serve, ROOT } from './browser.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const args = process.argv.slice(2);
const q = args.find((a) => a.startsWith('--q='))?.slice(4) || '';
const half = args.includes('--half');
const evalArg = args.find((a) => a.startsWith('--eval='))?.slice(7) || (args.find((a) => a.startsWith('--evalf=')) ? fs.readFileSync(args.find((a) => a.startsWith('--evalf=')).slice(8), 'utf8') : undefined);
const rest = args.filter((a) => !a.startsWith('--'));
const outDir = path.resolve(ROOT, rest[0]);
const times = rest.slice(1).filter((a) => !a.startsWith('p')).map(Number);
const placeShots = rest.slice(1).filter((a) => a.startsWith('p'));  // p<idx>@<t> or pg@<t> (grid)
fs.mkdirSync(outDir, { recursive: true });

let pending = null;
const server = await serve(async (url, body) => { pending = body; });
const { page, close } = await launch();
try {
  const t0 = Date.now();
  await page.goto(`${server.url}/kaleidoscope.html?render=1${q ? '&' + q : ''}`);
  await page.waitForFunction(() => window.ready, null, { timeout: 120000 });
  await page.evaluate(() => window.ready);
  console.log('ready in', ((Date.now() - t0) / 1000).toFixed(1), 's, build ms', await page.evaluate(() => Math.round(App.buildMs)));
  if (evalArg) { try { console.log(JSON.stringify(await page.evaluate(evalArg))); } catch (e) { console.log('eval failed', e.message); } }
  const save = (name) => {
    const vf = half ? 'vflip,scale=540:675:flags=lanczos' : 'vflip';
    const r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', '1080x1350', '-i', '-', '-vf', vf, '-frames:v', '1', '-pix_fmt', 'rgb24', path.join(outDir, name)], { input: pending });
    if (r.status) console.log(String(r.stderr));
  };
  for (const ps of placeShots) {
    const [what, at] = ps.slice(1).split('@');
    const t1 = Date.now();
    pending = null;
    if (what === 'g') await page.evaluate(([t, u]) => window.debugPlaces(t, u), [+at || 0, `${server.url}/frame`]);
    else await page.evaluate(([i, t, u]) => window.debugPlace(i, t, u), [+what, +at || 0, `${server.url}/frame`]);
    save(`p${what}_${(+at || 0).toFixed(1)}.png`);
    console.log(ps, Date.now() - t1, 'ms');
  }
  for (const t of times) {
    const t1 = Date.now();
    pending = null;
    await page.evaluate(([t, u]) => window.capture(t, u), [t, `${server.url}/frame`]);
    const name = `t${t.toFixed(2).padStart(5, '0')}.png`;
    const vf = half ? 'vflip,scale=540:675:flags=lanczos' : 'vflip';
    const r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', '1080x1350', '-i', '-', '-vf', vf, '-frames:v', '1', '-pix_fmt', 'rgb24', path.join(outDir, name)], { input: pending });
    if (r.status) console.log(String(r.stderr));
    console.log(name, (Date.now() - t1), 'ms');
  }
} finally {
  await close();
  server.close();
}
