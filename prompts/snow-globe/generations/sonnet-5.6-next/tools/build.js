// Concatenates src/*.js (sorted) into the single self-contained snowglobe.html
const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const src = path.join(root, 'src');
const tpl = fs.readFileSync(path.join(src, 'index.html'), 'utf8');
const files = fs.readdirSync(src).filter(f => f.endsWith('.js')).sort();
let js = '';
for (const f of files) js += `\n// ───────────────────────── ${f} ─────────────────────────\n` + fs.readFileSync(path.join(src, f), 'utf8');
if (js.includes('Math.' + 'random(')) throw new Error('Math random is not allowed');
const out = tpl.replace('/*__SCRIPT__*/', () => js);
fs.writeFileSync(path.join(root, 'snowglobe.html'), out);
// syntax check of the module body
const check = path.join(root, 'tools', 'bundle_check.mjs');
fs.writeFileSync(check, js);
try { require('child_process').execFileSync(process.execPath, ['--check', check], { stdio: 'inherit' }); }
finally { fs.unlinkSync(check); }
console.log('built snowglobe.html', (out.length / 1024).toFixed(0), 'KB from', files.length, 'modules,', out.split('\n').length, 'lines');
