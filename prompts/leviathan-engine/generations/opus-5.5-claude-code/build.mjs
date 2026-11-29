// Concatenates src/ fragments into the single self-contained index.html
import fs from 'fs';
import path from 'path';
const dir = path.join(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), 'src');
const files = fs.readdirSync(dir).filter(f => /^\d\d_/.test(f)).sort();
let out = '';
for (const f of files) out += (f.endsWith('.js') ? `\n// ==== ${f} ====\n` : '') + fs.readFileSync(path.join(dir, f), 'utf8');
fs.writeFileSync(path.join(dir, '..', 'index.html'), out);
console.log('built index.html', (out.length / 1024).toFixed(1) + ' KB from', files.length, 'files');
