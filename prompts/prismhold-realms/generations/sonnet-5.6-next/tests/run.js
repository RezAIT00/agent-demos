// Playwright test runner for Prismhold.  usage: node tests/run.js [filter] [--shots]
// Uses the same Edge-over-ANGLE/D3D11 setup as the render tools.
const path = require('path'), fs = require('fs');
const ROOT = path.resolve(__dirname, '..');
const { open } = require(path.join(ROOT, 'tools', 'harness.js'));
(async () => {
  const filter = process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : '';
  const shots = process.argv.includes('--shots');
  const outDir = path.join(ROOT, 'tests', 'output'); fs.mkdirSync(outDir, { recursive: true });
  const { browser, page, bootMs, logs } = await open({ width: 1280, height: 720 });
  page.setDefaultTimeout(240000);
  await page.addScriptTag({ content: fs.readFileSync(path.join(__dirname, 'cases.js'), 'utf8') });
  await page.addScriptTag({ content: fs.readFileSync(path.join(__dirname, 'realm_cases.js'), 'utf8') });
  const names = await page.evaluate(() => window.TESTS.map(t => t.name));
  const results = [];
  const started = Date.now();
  for (let i = 0; i < names.length; i++) {
    if (process.env.RE ? !new RegExp(process.env.RE, 'i').test(names[i]) : (filter && !names[i].toLowerCase().includes(filter.toLowerCase()))) continue; // RE="a|b" runs several cases in suite order
    const t0 = Date.now();
    const r = await page.evaluate(async (i) => { try { const d = await window.TESTS[i].fn(); return { ok: true, detail: String(d || '') }; } catch (e) { return { ok: false, detail: String(e && e.message || e).slice(0, 600), stack: String(e && e.stack || '').split('\n').slice(0, 3).join(' | ') }; } }, i);
    const ms = Date.now() - t0;
    results.push({ name: names[i], ok: r.ok, ms, detail: r.detail });
    console.log((r.ok ? 'PASS' : 'FAIL') + '  ' + names[i] + '  (' + ms + ' ms)  ' + r.detail + (r.ok ? '' : '\n      ' + (r.stack || '')));
    if (shots) { try { await page.screenshot({ path: path.join(outDir, String(i + 1).padStart(2, '0') + '_' + names[i].replace(/[^a-z0-9]+/gi, '_').slice(0, 40) + '.png') }); } catch (e) { /* ignore */ } }
  }
  if (process.env.AFTER) { const src = fs.readFileSync(process.env.AFTER, 'utf8'); const out = await page.evaluate((src) => (new Function('G', 'D', 'return (async () => {' + src + '})()'))(window.PH_GAME, window.PH_GAME.debug), src); console.log('AFTER:', typeof out === 'string' ? out : JSON.stringify(out)); }
  const glErrors = logs.filter(l => /\[error\]|pageerror/i.test(l) && !/X4000/.test(l));
  const pass = results.filter(r => r.ok).length;
  console.log('\n' + pass + ' / ' + results.length + ' passed in ' + ((Date.now() - started) / 1000).toFixed(0) + ' s; console errors: ' + glErrors.length);
  for (const e of glErrors.slice(0, 8)) console.log('  ' + e.slice(0, 300));
  fs.writeFileSync(path.join(outDir, 'results.json'), JSON.stringify({ when: new Date().toISOString(), pass, total: results.length, results, consoleErrors: glErrors.length }, null, 2));
  await browser.close();
  process.exit(pass === results.length ? 0 : 1);
})();
