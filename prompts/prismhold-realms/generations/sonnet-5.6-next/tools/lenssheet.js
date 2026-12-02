// usage: node lenssheet.js '<json view without lens>' out.png [lens,lens,...]  → renders the same view in each lens and tiles them
const { open, grab, ROOT } = require('./harness');
const path = require('path'), fs = require('fs'), { execFileSync } = require('child_process');
(async () => {
  const base = JSON.parse(process.argv[2]); const outName = process.argv[3] || 'lenssheet.png';
  const ids = process.argv[4] ? process.argv[4].split(',') : ['photoreal', 'classic', 'neon', 'anime', 'clay', 'watercolor', 'woodblock', 'blueprint', 'paper', 'console', 'handheld', 'ascii'];
  const { browser, page, logs } = await open({});
  page.setDefaultTimeout(240000);
  const dir = path.join(ROOT, 'work', 'ls'); fs.mkdirSync(dir, { recursive: true });
  const files = [];
  for (const id of ids) {
    const v = Object.assign({ w: 640, h: 360, rd: 8 }, base, { lens: id });
    const t0 = Date.now();
    try { const info = await page.evaluate(async (v) => PH_GAME.view(v), v); const f = path.join(dir, id + '.png'); await grab(page, f); files.push(f); console.log(id, Date.now() - t0, 'ms', info.err ? 'GLERR ' + info.err : 'ok'); }
    catch (e) { console.log(id, 'FAILED', e.message.slice(0, 300)); }
  }
  const errs = logs.filter(l => /error/i.test(l) && !/X4000/.test(l)); if (errs.length) console.log(errs.slice(0, 5).join('\n').slice(0, 3000));
  await browser.close();
  if (files.length) {
    const cols = files.length <= 4 ? 2 : 3, rows = Math.ceil(files.length / cols);
    const inputs = files.flatMap(f => ['-i', f]);
    const rowsF = []; let filter = '';
    for (let r = 0; r < rows; r++) { const idx = []; for (let c = 0; c < cols; c++) { const i = r * cols + c; if (i < files.length) idx.push(`[${i}:v]`); } if (idx.length > 1) filter += idx.join('') + `hstack=inputs=${idx.length}[r${r}];`; else filter += idx[0] + `copy[r${r}];`; rowsF.push(`[r${r}]`); }
    filter += rowsF.length > 1 ? rowsF.join('') + `vstack=inputs=${rows}` : rowsF[0] + 'copy';
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...inputs, '-filter_complex', filter, path.join(ROOT, 'work', outName)]);
    console.log('wrote work/' + outName);
  }
})();
