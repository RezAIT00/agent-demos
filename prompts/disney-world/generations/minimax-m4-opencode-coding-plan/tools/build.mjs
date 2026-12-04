// Concatenate src/* into the single self-contained disney-world.html
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const srcDir = path.join(root, 'src');
const files = fs.readdirSync(srcDir).sort();
let out = '';
for (const f of files) {
  const body = fs.readFileSync(path.join(srcDir, f), 'utf8');
  if (f.endsWith('.html')) out += body;
  else out += `\n// ===== ${f} =====\n` + body + '\n';
}
const target = path.join(root, 'disney-world.html');
fs.writeFileSync(target, out);
console.log(`built ${path.relative(root, target)}  ${(out.length / 1024).toFixed(1)} KB  from ${files.length} parts`);
