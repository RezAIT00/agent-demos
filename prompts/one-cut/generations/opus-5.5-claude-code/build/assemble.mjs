// Concatenates the source modules into the single self-contained one-cut.html
import fs from 'fs';
const parts = fs.readdirSync('src').filter(f => /^\d\d_/.test(f)).sort();
let out = '';
for (const f of parts) out += fs.readFileSync('src/' + f, 'utf8') + (f.endsWith('.js') ? '\n' : '');
fs.writeFileSync('../one-cut.html', out);
console.log('one-cut.html', (out.length / 1024).toFixed(1), 'KB from', parts.join(' '));
