// node variant.mjs out.html "from=>to" ["from=>to" ...]   applies literal substitutions to the built page (each must match once or more)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let html = fs.readFileSync(path.join(ROOT, 'the-clockmaker.html'), 'utf8');
const [out, ...subs] = process.argv.slice(2);
for (const s of subs) {
  const i = s.indexOf('=>');
  const a = s.slice(0, i), b = s.slice(i + 2);
  if (!html.includes(a)) { console.error('NO MATCH:', a); process.exit(1); }
  html = html.split(a).join(b);
}
fs.writeFileSync(path.resolve(out), html);
console.log('variant', out, subs.length, 'substitutions');
