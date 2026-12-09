// several variants of one time in one session: node tools/multi.mjs t '[{"tag":"a",...q}]' dir
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, startServer, launch } from './common.mjs';
const t = Number(process.argv[2]);
const variants = JSON.parse(fs.readFileSync(path.resolve(ROOT, process.argv[3]), 'utf8'));
const dir = path.resolve(ROOT, process.argv[4] || 'tmp/s');
fs.mkdirSync(dir, { recursive: true });
const { server, base } = await startServer(async () => {});
const { ctx, page, errors } = await launch('edge-shot');
try {
  await page.goto(`${base}/the-pilot.html?render=1`);
  await page.waitForFunction(() => !!window.ready, null, { timeout: 60000 });
  await page.evaluate(() => window.ready);
  for (const v of variants) {
    const url = await page.evaluate(([t, v]) => { window.renderAt(v.t === undefined ? t : v.t, v); return document.getElementById('c').toDataURL('image/png'); }, [t, v]);
    fs.writeFileSync(path.join(dir, v.tag + '.png'), Buffer.from(url.split(',')[1], 'base64'));
    console.log(v.tag);
  }
} finally { await ctx.close(); server.close(); if (errors.length) process.exitCode = 1; }
