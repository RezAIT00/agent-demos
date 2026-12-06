// Concatenates build/src/*.js into the single self-contained music-box-city.html
const fs = require('fs');
const path = require('path');
const src = path.join(__dirname, 'src');
const head = fs.readFileSync(path.join(src, 'head.html'), 'utf8');
const parts = fs.readdirSync(src).filter(f => /^\d\d_.*\.js$/.test(f)).sort();
let js = '';
for (const p of parts) js += `\n// ===== ${p} =====\n` + fs.readFileSync(path.join(src, p), 'utf8');
if (/<\/script/i.test(js)) throw new Error('script close tag inside sources');
const out = head.replace('/*__APP__*/', () => js);
const dest = path.join(__dirname, '..', 'music-box-city.html');
fs.writeFileSync(dest, out);
console.log('built', dest, (out.length / 1024).toFixed(0) + ' KB', parts.length, 'modules');
