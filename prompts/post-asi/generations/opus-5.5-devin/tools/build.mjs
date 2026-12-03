// Concatenates src/* (sorted by name) into the single self-contained post-asi.html
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const srcDir = path.join(root, 'src');
const files = fs.readdirSync(srcDir).filter(f => /\.(html|js)$/.test(f)).sort();
let out = '';
for (const f of files) {
  const txt = fs.readFileSync(path.join(srcDir, f), 'utf8');
  out += f.endsWith('.js') ? `\n// ===== ${f} =====\n${txt}\n` : txt;
}
fs.writeFileSync(path.join(root, 'post-asi.html'), out);
console.log(`built post-asi.html from ${files.length} parts, ${(out.length / 1024).toFixed(1)} KB`);
