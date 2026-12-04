// Render single frames of disney-world.html for inspection.
// usage: node tools/shot.mjs --t=0 --ss=1 --out=shots/a.png [--w=1080 --h=1080] [--cam=az,el,dist,tx,ty,tz] [--fov=28] [--eval="js"]
//        several --t values allowed: --t=0,3,6  (writes out with the time suffix)
import fs from 'node:fs';
import path from 'node:path';
import { root, startServer, launch, openPage } from './common.mjs';

const args = Object.fromEntries(process.argv.slice(2).map((a) => { const m = a.match(/^--([^=]+)=(.*)$/s); return m ? [m[1], m[2]] : [a.replace(/^--/, ''), '1']; }));
const ss = parseFloat(args.ss || '1');
const w = parseInt(args.w || '1080', 10), h = parseInt(args.h || '1080', 10);
const times = (args.t || '0').split(',').map(Number);
const out = path.resolve(root, args.out || 'shots/shot.png');
fs.mkdirSync(path.dirname(out), { recursive: true });

const { server, port } = await startServer();
const browser = await launch();
let code = 0;
try {
  const { page, logs, ready, loadMs } = await openPage(browser, port, `render=1&ss=${ss}${args.nopost ? '&nopost=1' : ''}`, { width: w, height: h });
  if (!ready) { console.log('NOT READY\n' + logs.join('\n')); code = 1; }
  else {
    const gpu = await page.evaluate(() => window.__gpu);
    const info = await page.evaluate(() => window.__info);
    console.log(`ready in ${loadMs} ms  gpu=${gpu}  info=${JSON.stringify(info)}`);
    if (args.cam) {
      const c = args.cam.split(',').map(Number);
      await page.evaluate(([c, fov]) => window.__cam(c[0], c[1], c[2], c[3] || 0, c[4] || 0, c[5] || 0, fov), [c, args.fov ? parseFloat(args.fov) : 0]);
    }
    if (args.evalfile) { const r = await page.evaluate(fs.readFileSync(path.resolve(root, args.evalfile), 'utf8')); if (r !== undefined) console.log('eval: ' + JSON.stringify(r)); }
    if (args.eval) { const r = await page.evaluate(args.eval); if (r !== undefined) console.log('eval: ' + JSON.stringify(r)); }
    for (const t of times) {
      const t0 = Date.now();
      const data = await page.evaluate((tt) => { window.renderAt(tt); return document.getElementById('c').toDataURL('image/png'); }, t);
      const file = times.length > 1 ? out.replace(/\.png$/, `_t${String(t).replace('.', 'p')}.png`) : out;
      fs.writeFileSync(file, Buffer.from(data.slice(data.indexOf(',') + 1), 'base64'));
      console.log(`t=${t}  ${Date.now() - t0} ms  -> ${path.relative(root, file)}`);
    }
    const errs = logs.filter((l) => !/404|GPU stall|GL Driver Message/.test(l));
    if (errs.length) console.log('console:\n' + errs.slice(0, 40).join('\n'));
  }
} finally {
  await browser.close();
  server.close();
}
process.exit(code);
