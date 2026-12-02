// Hold W with no steering through the ceiling door and through the stair join, and see where one ends up.
import fs from 'node:fs';
import path from 'node:path';
import { launch, startServer, ROOT } from './browser.mjs';
const out = path.join(ROOT, 'checks', 'interactive');
const { srv, url } = await startServer();
const { browser, page, logs } = await launch({ width: 1280, height: 720 });
await page.goto(url + 'house.html');
await page.waitForFunction('window.__audioReady || window.__error', null, { timeout: 240000 });
await page.waitForTimeout(500);
const where = () => page.evaluate(() => { const w = window.walker; return { cell: w.cell.name, p: w.pos.toArray().map((v) => +v.toFixed(2)), heading: w.head.toArray().map((v) => +v.toFixed(2)) }; });
const lines = [];
const say = (s) => { lines.push(s); console.log(s); };
const straight = async (t, until, extraMs, name) => {
  await page.keyboard.press('KeyR');
  await page.evaluate((t) => { window.__live.tau = t; window.__live.paused = true; }, t);
  await page.waitForTimeout(250);
  await page.keyboard.down('KeyW');
  const s = Date.now();
  let w = await where();
  while (Date.now() - s < 9000) { w = await where(); if (await page.evaluate(until)) break; await page.waitForTimeout(40); }
  await page.waitForTimeout(extraMs);
  await page.keyboard.up('KeyW');
  await page.waitForTimeout(500);
  say(`${name}: ${JSON.stringify(await where())}`);
  await page.screenshot({ path: path.join(out, name + '.png') });
};
await straight(18.2, 'window.walker.cell.name === "roof"', 500, '11_straight_through_ceiling_door');
await straight(29.9, 'window.walker.cell.name === "roof" && window.walker.pos.x > -3.9', 2500, '12_straight_through_stair_join');
const bad = logs.filter((l) => /\[error\]|pageerror/i.test(l) && !/404/.test(l));
say('page errors: ' + (bad.length ? bad.join(' | ') : 'none'));
fs.writeFileSync(path.join(out, 'report_straight.txt'), lines.join('\n') + '\n');
await browser.close(); srv.close();
