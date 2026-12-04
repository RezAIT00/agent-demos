// Review pass over the harder states: both wave directions, macro view, small screens.
import { open, run, settle, here } from './lib.mjs';
import fs from 'node:fs';
import path from 'node:path';

const out = path.join(here, '_review');
fs.mkdirSync(out, { recursive: true });
const which = process.argv[2] || 'all';
const shot = async (page, name) => { await settle(page); await page.screenshot({ path: path.join(out, `${name}.png`) }); };

if (which === 'all' || which === 'wide') {
  const { browser, page } = await open({ width: 1280, height: 720, dsf: 1 });
  await run(page, 4, 30);
  await shot(page, 's-720-light');
  await page.keyboard.press('t');
  await run(page, 0.55, 60);
  await shot(page, 's-720-wave-early');
  await run(page, 0.55, 60);
  await shot(page, 's-720-wave-late');
  await run(page, 2.5, 60);
  await page.keyboard.press('t');
  await run(page, 0.85, 60);
  await shot(page, 's-720-dawn');
  await run(page, 2.5, 60);
  await page.evaluate(() => window.__sidera.macro(true));
  await run(page, 2.2, 60);
  await shot(page, 's-720-macro-light');
  await page.keyboard.press('t');
  await run(page, 3.0, 60);
  await shot(page, 's-720-macro-dark');
  await browser.close();
}

if (which === 'all' || which === 'small') {
  for (const [w, h, name] of [[390, 844, 's-phone'], [1920, 1080, 's-1080'], [900, 700, 's-900']]) {
    const { browser, page } = await open({ width: w, height: h, dsf: 1 });
    await run(page, 4, 30);
    await shot(page, `${name}-light`);
    if (name === 's-phone') {
      await page.keyboard.press('t');
      await run(page, 3.2, 60);
      await shot(page, `${name}-dark`);
    }
    await browser.close();
  }
}
