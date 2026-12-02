// VRAM and /bench command check: node tools/vram.js
const { open } = require('./harness');
const { execSync } = require('child_process');
const used = () => +execSync('nvidia-smi --query-gpu=memory.used --format=csv,noheader,nounits').toString().trim();
(async () => {
  const base = used();
  const { browser, page } = await open({ width: 1920, height: 1080 });
  page.setDefaultTimeout(600000);
  const out = { baselineMiB: base };
  await page.evaluate(async () => { const G = PH_GAME; G.noPointerLock = true; G.noUnloadPrompt = true; await G.createWorld({ name: 'vram', seed: 1234, mode: 'creative', difficulty: 'peaceful' }); G.applyPreset('high'); await G.world.waitReady(G.player.x, G.player.z, 10); });
  await new Promise(r => setTimeout(r, 1500));
  out.classicOnlyAtHighMiB = used() - base;
  const r = await page.evaluate(async () => { const G = PH_GAME; await G.prepareAllLenses(); await G.switchLens('photoreal', { style: 'instant', silent: true }); await new Promise(r => setTimeout(r, 2500)); return { geometries: G.gfx.r.info.memory.geometries, textures: G.gfx.r.info.memory.textures }; });
  await new Promise(r => setTimeout(r, 1000));
  out.allLensesPreparedPhotorealHighMiB = used() - base; Object.assign(out, r);
  const msg = await page.evaluate(async () => { const G = PH_GAME; G.lastBench = null; const m = await G.command('/bench 1'); const t0 = performance.now(); while (!G.lastBench && performance.now() - t0 < 120000) await new Promise(r => setTimeout(r, 500)); return { reply: String(m).slice(0, 80), results: G.lastBench ? G.lastBench.length : 0, text: G.lastBench ? G.benchText(G.lastBench).split('\n').slice(0, 3).join(' | ') : '' }; });
  out.benchCommand = msg;
  console.log(JSON.stringify(out, null, 1));
  await browser.close();
})();
