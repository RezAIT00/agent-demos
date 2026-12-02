// /bench for realms at 1920x1080, High preset, render distance 12: node tools/bench_realms.js [seconds] [preset]
const { open } = require('./harness'); const path = require('path'), fs = require('fs'), { execSync } = require('child_process');
(async () => {
  const secs = +(process.argv[2] || 24), preset = process.argv[3] || 'high';
  let gpu = ''; try { gpu = execSync('nvidia-smi --query-gpu=name,utilization.gpu,memory.used --format=csv,noheader').toString().trim(); } catch (e) { gpu = 'nvidia-smi unavailable'; }
  const { browser, page, logs } = await open({ width: 1920, height: 1080 });
  page.setDefaultTimeout(1800000);
  await page.evaluate(async () => { PH_GAME.noPointerLock = true; PH_GAME.noUnloadPrompt = true; await PH_GAME.createWorld({ name: 'bench', seed: 1234, mode: 'creative', difficulty: 'peaceful' }); });
  const res = await page.evaluate(async ({ secs, preset }) => { PH_GAME.applyPreset(preset); const r = await PH_GAME.benchRealms(secs, { w: 1920, h: 1080 }); return { rd: PH_GAME.state.renderDist, r }; }, { secs, preset });
  console.log(JSON.stringify(res, null, 1));
  const out = { when: new Date().toISOString(), gpu, preset, resolution: '1920x1080', seconds: secs, rd: res.rd, result: res.r };
  fs.writeFileSync(path.resolve(__dirname, '..', 'work', 'bench_realms_' + preset + '.json'), JSON.stringify(out, null, 2));
  const errs = logs.filter(l => /\[error\]|pageerror/i.test(l) && !/X4000/.test(l)); if (errs.length) console.log(errs.slice(0, 4).join('\n').slice(0, 1500));
  await browser.close();
})();
