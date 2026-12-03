// Development helper: render a few frames to PNG and report console errors.
// usage: node tools/shot.mjs [--ss=1] [--tag=name] [--audio] t1 t2 ...
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch, serve } from './browser.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (k, d) => { const a = args.find((s) => s.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const ss = opt('ss', '1');
const tag = opt('tag', 'shot');
const evalExpr = opt('eval', null);
const times = args.filter((s) => !s.startsWith('--')).map(Number);
const outDir = join(root, 'work', 'shots');
mkdirSync(outDir, { recursive: true });

const { server, url } = await serve(root);
const browser = await launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const logs = [];
page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) || m.text().startsWith('[dbg]')) logs.push(`${m.type()}: ${m.text()}`); });
page.on('pageerror', (e) => logs.push('pageerror: ' + e.message + '\n' + e.stack));
const t0 = Date.now();
await page.goto(`${url}/ten-thousand-years.html?capture&ss=${ss}`);
try {
  await page.waitForFunction(() => window.__SCENE_READY__ || window.__SCENE_ERROR__, null, { timeout: 300000, polling: 200 });
  const err = await page.evaluate(() => window.__SCENE_ERROR__);
  if (err) throw new Error(err);
  console.log(`ready in ${((Date.now() - t0) / 1000).toFixed(1)} s`, JSON.stringify(await page.evaluate(() => window.__glInfo())));
  if (evalExpr) console.log(await page.evaluate(evalExpr));
  for (const t of times) {
    const s = Date.now();
    const data = await page.evaluate((tt) => { window.renderAt(tt); return document.querySelector('canvas').toDataURL('image/png'); }, t);
    const file = join(outDir, `${tag}_${t.toFixed(2).padStart(5, '0')}.png`);
    writeFileSync(file, Buffer.from(data.split(',')[1], 'base64'));
    console.log(`t=${t} ${Date.now() - s} ms -> ${file}`);
  }
  if (args.includes('--audio')) {
    const s = Date.now();
    const b64 = await page.evaluate(async () => {
      const wav = new Uint8Array(await window.renderAudio());
      let out = '';
      for (let i = 0; i < wav.length; i += 0x8000) out += String.fromCharCode.apply(null, wav.subarray(i, i + 0x8000));
      return btoa(out);
    });
    writeFileSync(join(root, 'work', 'audio_test.wav'), Buffer.from(b64, 'base64'));
    console.log(`audio ${Date.now() - s} ms -> work/audio_test.wav`);
  }
} catch (e) {
  console.log('FAILED', e.message.slice(0, 6000));
}
console.log([...new Set(logs)].slice(0, 30).join('\n').slice(0, 9000));
await browser.close();
server.close();
