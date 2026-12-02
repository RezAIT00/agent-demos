// /bench for every lens and every preset at 1920x1080: node tools/bench.js [seconds] [presets,comma]
const { open } = require('./harness');
const path = require('path'), fs = require('fs'), { execSync } = require('child_process');
(async () => {
  const secs = +(process.argv[2] || 4), presets = (process.argv[3] || 'low,medium,high,ultra').split(',');
  let gpu = ''; try { gpu = execSync('nvidia-smi --query-gpu=name,utilization.gpu,memory.used,memory.total --format=csv,noheader').toString().trim(); } catch (e) { gpu = 'nvidia-smi unavailable'; }
  const { browser, page, logs } = await open({ width: 1920, height: 1080 });
  page.setDefaultTimeout(1800000);
  const all = {};
  await page.evaluate(async () => { PH_GAME.noPointerLock = true; PH_GAME.noUnloadPrompt = true; await PH_GAME.createWorld({ name: 'bench', seed: 1234, mode: 'creative', difficulty: 'peaceful' }); });
  for (const preset of presets) {
    const res = await page.evaluate(async ({ preset, secs, salt }) => {
      PH_GAME.applyPreset(preset); const rd = PH_GAME.state.renderDist;
      const r = await PH_GAME.bench(secs, { w: 1920, h: 1080, salt });
      const vram = PH_GAME.gfx.r.info.memory;
      return { rd, r, geometries: vram.geometries, textures: vram.textures };
    }, { preset, secs, salt: presets.indexOf(preset) });
    all[preset] = res; console.log(preset, 'rd', res.rd, res.r.map(x => x.lens + ' ' + x.fps + '/' + x.low1 + ' worst ' + x.worstMs + 'ms').join(' | '));
      for (const x of res.r) if (x.spikes && x.spikes.length) console.log('  spikes ' + x.lens + ' ' + JSON.stringify(x.spikes));
  }
  const out = { when: new Date().toISOString(), gpu, resolution: '1920x1080', seconds: secs, presets: all };
  fs.writeFileSync(path.resolve(__dirname, '..', 'work', 'bench.json'), JSON.stringify(out, null, 2));
  const errs = logs.filter(l => /\[error\]|pageerror/i.test(l) && !/X4000/.test(l)); if (errs.length) console.log(errs.slice(0, 4).join('\n').slice(0, 1500));
  await browser.close();
})();
