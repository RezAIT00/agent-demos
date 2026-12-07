// Render stills.
//   node tools/shot.mjs frames 0,43,264 [outdir] [scale]
//   node tools/shot.mjs js "renderSheet('characters')" out.png
import path from 'node:path';
import { openPage, saveDataURL, ROOT } from './cdp.mjs';

const [mode, arg, out, scale] = process.argv.slice(2);
const page = await openPage();
try {
  const t0 = Date.now();
  if (mode === 'frames') {
    const dir = path.resolve(ROOT, out || '.tmp/shots');
    for (const f of arg.split(',').map(Number)) {
      const url = await page.evaluate(`snapshot(${f}, ${Number(scale || 1)})`);
      saveDataURL(url, path.join(dir, `f${String(f).padStart(4, '0')}.jpg`));
    }
  } else {
    // semicolon separated list of  expression>file
    const jobs = mode === 'js' ? [[arg, out]] : arg.split(';').map((s) => s.split('>'));
    for (const [expr, file] of jobs) saveDataURL(await page.evaluate(expr), path.resolve(ROOT, file));
  }
  console.log(`done in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
} finally {
  await page.close();
}
