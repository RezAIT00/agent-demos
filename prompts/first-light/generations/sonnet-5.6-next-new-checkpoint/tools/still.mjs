// node tools/still.mjs <seconds[,seconds...]> <out.png> [options]
// Options: --stub-world --stub-film --scale 0.5
//          --cam x,y,z --target x,y,z --fov deg --assembly p --power p --clamps p   (stub film only)
//          --q "key=value&..."   extra URL params, readable from location.search
// With several times, "_<t>" is appended to the file name.
import fs from 'node:fs';
import path from 'node:path';
import { startServer, launchBrowser, openPage, parseArgs, pageQuery } from './lib.mjs';

const { pos, opt } = parseArgs(process.argv.slice(2));
if (pos.length < 2) {
  console.error('usage: node tools/still.mjs <seconds[,seconds...]> <out.png> [--stub-world] [--stub-film] [--scale 0.5]');
  process.exit(2);
}
const times = pos[0].split(',').map(Number);
const out = path.resolve(pos[1]);
fs.mkdirSync(path.dirname(out), { recursive: true });

const { server, base } = await startServer();
const browser = await launchBrowser();
let failed = false;
try {
  const { page, info, problems } = await openPage(browser, base, pageQuery(opt));
  console.log(`gpu: ${info.gpu}`);
  console.log(`world: ${info.world} (${info.worldMs} ms)  film: ${info.film} (${info.filmMs} ms)  ${info.width}x${info.height}  cues: ${info.cues}`);
  for (const t of times) {
    const { url, ms, calls, tris } = await page.evaluate(async (t) => {
      const s = performance.now();
      await window.renderFrame(t);
      window.gpuSync();
      const ms = performance.now() - s;
      const url = window.viewCanvas.toDataURL('image/png');
      const r = window.debug.renderer.info.render;
      return { url, ms, calls: r.calls, tris: r.triangles };
    }, t);
    const ext = path.extname(out) || '.png';
    const file = times.length === 1 ? out : out.slice(0, -ext.length) + `_${t.toFixed(2)}` + ext;
    fs.writeFileSync(file, Buffer.from(url.split(',')[1], 'base64'));
    console.log(`t=${t}s -> ${file}  (${ms.toFixed(0)} ms; last pass: ${calls} calls, ${tris} tris)`);
  }
  if (problems.some((p) => p.startsWith('[pageerror]') || p.startsWith('[error]'))) failed = true;
} catch (e) {
  console.error(e.stack || e);
  failed = true;
} finally {
  await browser.close();
  server.close();
}
process.exit(failed ? 1 : 0);
