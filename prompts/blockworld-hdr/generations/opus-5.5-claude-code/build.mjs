// Concatenates src/* into the single self-contained blockworld-hdr.html
import fs from 'node:fs';
import path from 'node:path';
const dir = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const src = path.join(dir, 'src');
const files = fs.readdirSync(src).filter(f => /^\d\d_.*\.(js|html)$/.test(f)).sort();
let out = '';
for (const f of files) out += fs.readFileSync(path.join(src, f), 'utf8') + '\n';
fs.writeFileSync(path.join(dir, 'blockworld-hdr.html'), out);
console.log('built', files.length, 'parts,', out.length, 'bytes');
