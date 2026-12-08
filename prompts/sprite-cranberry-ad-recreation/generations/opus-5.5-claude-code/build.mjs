// Concatenates src/ fragments (one ES module scope) into the self-contained index.html
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const dir = path.dirname(fileURLToPath(import.meta.url));
const src = path.join(dir, 'src');
const files = fs.readdirSync(src).filter((f) => /\.(js|html)$/.test(f)).sort();
let out = '';
for (const f of files) {
  const body = fs.readFileSync(path.join(src, f), 'utf8');
  out += f.endsWith('.js') ? `\n// ---- ${f} ----\n${body}\n` : body;
}
fs.writeFileSync(path.join(dir, 'index.html'), out);
console.log('index.html', (out.length / 1024).toFixed(0) + ' KB from', files.length, 'fragments');
