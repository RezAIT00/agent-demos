// Concatenates src/*.js (in name order) into the single self-contained army-ants.html.
import fs from 'node:fs';
const src = new URL('../src/', import.meta.url);
const files = fs.readdirSync(src).filter(f => f.endsWith('.js')).sort();
const js = files.map(f => `// ============================== ${f} ==============================\n` + fs.readFileSync(new URL(f, src), 'utf8')).join('\n');
const html = fs.readFileSync(new URL('shell.html', src), 'utf8').replace('/*__APP__*/', () => js);
fs.writeFileSync(new URL('../army-ants.html', import.meta.url), html);
console.log(`built army-ants.html: ${files.length} modules, ${(html.length / 1024).toFixed(0)} KB`);
