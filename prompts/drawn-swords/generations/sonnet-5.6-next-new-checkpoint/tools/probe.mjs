// Evaluate a snippet inside the film's own scope and save what it returns: [[name, dataURL], ...]
//   node tools/probe.mjs .tmp/probe.js .tmp/outdir
import fs from 'node:fs';
import path from 'node:path';
import { openPage, saveDataURL, ROOT } from './cdp.mjs';

const [src, out = '.tmp/probe'] = process.argv.slice(2);
const page = await openPage();
try {
  const code = fs.readFileSync(path.resolve(ROOT, src), 'utf8');
  const res = await page.evaluate(`window.probe(${JSON.stringify(code)})`);
  for (const [name, v] of res) {
    if (String(v).startsWith('data:')) saveDataURL(v, path.resolve(ROOT, out, name + (v.startsWith('data:image/png') ? '.png' : '.jpg')));
    else console.log(name, v);
  }
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
} finally {
  await page.close();
}
