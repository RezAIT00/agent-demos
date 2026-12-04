const fs = require('fs');
const path = require('path');
const DIR = __dirname;
const PARTS = fs.readdirSync(path.join(DIR, 'parts')).filter(f => f.endsWith('.js') || f.endsWith('.html')).sort();
let out = '';
for (const p of PARTS) out += fs.readFileSync(path.join(DIR, 'parts', p), 'utf8') + '\n';
fs.writeFileSync(path.join(DIR, 'tokyo.html'), out);
console.log('wrote tokyo.html', (out.length / 1024).toFixed(1), 'KB from', PARTS.length, 'parts:', PARTS.join(', '));
