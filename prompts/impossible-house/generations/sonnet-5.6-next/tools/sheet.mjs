// Contact sheet of the loop through renderAt:  node sheet.mjs out_name t1,t2,... [cols]
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { launch, startServer, ROOT } from './browser.mjs';
const [name, list, colsArg] = process.argv.slice(2);
const times = list.includes(':') ? (() => { const [a, b, s] = list.split(':').map(Number); const o = []; for (let t = a; t <= b + 1e-9; t += s) o.push(+t.toFixed(3)); return o; })() : list.split(',').map(Number);
const cols = Number(colsArg || 4);
const out = path.join(ROOT, 'checks', 'sheet');
fs.mkdirSync(out, { recursive: true });
for (const f of fs.readdirSync(out)) if (f.startsWith('_f')) fs.unlinkSync(path.join(out, f));
const { srv, url } = await startServer();
const { browser, page, logs } = await launch({ width: 1920, height: 1080 });
await page.goto(url + 'house.html');
await page.waitForFunction('window.__ready || window.__error', null, { timeout: 180000 });
const err = await page.evaluate('window.__error || null');
if (err) console.log(err);
else {
  console.log(await page.evaluate('JSON.stringify(window.camPath.crossings)'));
  let i = 0;
  for (const t of times) {
    const res = await page.evaluate((t) => { const st = window.renderAt(t); return { st, png: document.querySelector('canvas').toDataURL('image/png') }; }, t);
    fs.writeFileSync(path.join(out, `_f${String(i).padStart(3, '0')}.png`), Buffer.from(res.png.split(',')[1], 'base64'));
    fs.writeFileSync(path.join(out, `${name}_t${t.toFixed(2)}.png`), Buffer.from(res.png.split(',')[1], 'base64'));
    i++;
  }
  const rows = Math.ceil(times.length / cols);
  const w = cols >= 4 ? 480 : 640, h = Math.round(w * 9 / 16);
  execFileSync('ffmpeg', ['-y', '-v', 'error', '-framerate', '1', '-i', path.join(out, '_f%03d.png'), '-vf', `scale=${w}:${h},tile=${cols}x${rows}:padding=4:color=black`, '-frames:v', '1', path.join(out, name + '.png')]);
  console.log('sheet', name, times.length, 'frames:', times.join(' '));
}
const bad = logs.filter((l) => /\[error\]|pageerror|does not cross/i.test(l) && !/404/.test(l)).slice(0, 8);
if (bad.length) console.log(bad.join('\n').slice(0, 4000));
await browser.close(); srv.close();
