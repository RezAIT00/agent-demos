// smoke test of the real game: title, new world, a few seconds of play, screenshots
const { open, ROOT } = require('./harness');
const path = require('path');
(async () => {
  const { browser, page, bootMs, logs } = await open({ width: 1600, height: 900 });
  page.setDefaultTimeout(120000);
  const shot = (n) => page.screenshot({ path: path.join(ROOT, 'work', n + '.png') });
  console.log('boot ms', bootMs);
  await page.waitForTimeout(4500);
  await shot('play_title');
  const t0 = Date.now();
  await page.evaluate(async () => { PH_GAME.noPointerLock = true; PH_GAME.noUnloadPrompt = true; await PH_GAME.createWorld({ name: 'Smoke', seed: 1234, mode: 'survival', difficulty: 'normal' }); });
  console.log('world created in', Date.now() - t0, 'ms');
  await page.waitForTimeout(3000);
  await shot('play_spawn');
  const st = await page.evaluate(() => ({ p: [PH_GAME.player.x, PH_GAME.player.y, PH_GAME.player.z], ents: PH_GAME.entities.list.length, ticks: PH_GAME.state.ticks, onGround: PH_GAME.player.onGround, errs: PH_GAME.pool.errors }));
  console.log(JSON.stringify(st));
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(700);
  await shot('play_inventory');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(500);
  const errors = logs.filter(l => /error|pageerror/i.test(l) && !/favicon/.test(l));
  console.log('errors:', errors.length); for (const e of errors.slice(0, 12)) console.log(e.slice(0, 600));
  await browser.close();
})();
