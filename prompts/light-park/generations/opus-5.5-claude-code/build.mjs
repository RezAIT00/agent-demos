// Concatenates src/ into the single self-contained light-park.html
import fs from 'fs';
import path from 'path';
const dir = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const src = path.join(dir, 'src');
const parts = fs.readdirSync(src).filter(f => /^\d\d_/.test(f)).sort();
const out = parts.map(f => fs.readFileSync(path.join(src, f), 'utf8')).join('\n');
fs.writeFileSync(path.join(dir, 'light-park.html'), out);
console.log('built light-park.html', (out.length / 1024).toFixed(1) + ' KB from', parts.join(', '));
