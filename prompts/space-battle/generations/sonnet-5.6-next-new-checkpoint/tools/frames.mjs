// Render stills at given times from the built page.
// node tools/frames.mjs [--q preview|film|half] [--out dir] [--prefix p] t1 t2 ...
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { startServer, launch, openPage, root } from './lib.mjs';

const args = process.argv.slice(2);
const opt = (name, def) => {
  const i = args.indexOf('--' + name);
  if (i < 0) return def;
  const v = args[i + 1];
  args.splice(i, 2);
  return v;
};
const quality = opt('q', 'half');
const outDir = path.resolve(root, opt('out', 'work'));
const prefix = opt('prefix', 'f');
const noBuild = args.includes('--no-build');
const times = args.filter((a) => !a.startsWith('--')).map(Number);

const Q = {
  preview: { width: 960, height: 540, scale: 1, samples: 1, shadow: 2048, bgSteps: 14, aoSteps: 8 },
  half: { width: 1280, height: 720, scale: 1.5, samples: 3, shadow: 4096 },
  full: { width: 1920, height: 1080, scale: 1, samples: 2, shadow: 4096 },
  film: {},
}[quality];

if (!noBuild) execSync('node tools/build.mjs', { cwd: root, stdio: 'inherit' });
fs.mkdirSync(outDir, { recursive: true });
const srv = await startServer();
const { browser, page, logs } = await launch();
try {
  const t0 = Date.now();
  await openPage(page, srv.url + '/battle.html');
  console.log('init', Date.now() - t0, 'ms');
  const pre = args.find((x) => x.startsWith('--pre='));
  if (pre) await page.evaluate((code) => new Function(code)(), fs.readFileSync(path.resolve(root, pre.slice(6)), 'utf8'));
  for (const t of times) {
    const t1 = Date.now();
    const r = await page.evaluate(([t, q]) => {
      window.renderAt(t, q);
      const url = document.getElementById('view').toDataURL('image/png');
      const gl = document.getElementById('view').getContext('webgl2');
      return { url, err: gl.getError() };
    }, [t, Q]);
    const file = path.join(outDir, `${prefix}${t.toFixed(2).padStart(5, '0')}.png`);
    fs.writeFileSync(file, Buffer.from(r.url.split(',')[1], 'base64'));
    console.log(t, '->', path.basename(file), Date.now() - t1, 'ms', r.err ? 'GLERR ' + r.err : '');
  }
  const errs = logs.filter((l) => /error|warn/i.test(l) && !/X3595|X4122|X4000|404/.test(l));
  if (errs.length) console.log(errs.slice(0, 12).join('\n').slice(0, 5000));
} finally {
  await browser.close();
  srv.close();
}
