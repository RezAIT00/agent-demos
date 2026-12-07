// Assemble the single self-contained inside-the-groove.html from src/.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, SRC } from './lib.mjs';

const files = fs.readdirSync(SRC).filter((f) => f.endsWith('.js')).sort();
const read = (f) => `// ---- ${f} ${'-'.repeat(Math.max(4, 70 - f.length))}\n` + fs.readFileSync(path.join(SRC, f), 'utf8');
const lib = files.filter((f) => /^(00|2)/.test(f)).map(read).join('\n');
const app = files.map(read).join('\n');
const THREE_V = '0.180.0';
const head = fs.readFileSync(path.join(SRC, 'page.html'), 'utf8');

for (const [name, code] of [['lib', lib], ['app', app]]) {
  if (code.includes('</script')) throw new Error(name + ' contains a closing script tag');
}
const html = head
  .replace('%IMPORTMAP%', () => JSON.stringify({ imports: {
    three: `https://cdn.jsdelivr.net/npm/three@${THREE_V}/build/three.module.js`,
    'three/addons/': `https://cdn.jsdelivr.net/npm/three@${THREE_V}/examples/jsm/`,
  } }))
  .replace('%LIB%', () => lib)
  .replace('%APP%', () => app);
fs.writeFileSync(path.join(ROOT, 'inside-the-groove.html'), html);
// syntax check of the assembled module
fs.writeFileSync(path.join(ROOT, '.tmp', 'check.mjs'), `import * as THREE from 'three';\n${app}`);
console.log('built inside-the-groove.html', (html.length / 1024).toFixed(0), 'KB,', files.length, 'source files');
