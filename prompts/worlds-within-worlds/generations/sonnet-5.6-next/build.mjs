// Concatenates the hand-written source modules in src/ into the single
// self-contained worlds.html (no bundler, no transforms, no assets).
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const src = join(root, 'src');
const only = readdirSync(src).filter((f) => f.endsWith('.js')).sort();
const files = only.filter((f) => !(f === '40_stubs.js' && process.argv.includes('--nostubs')));
let code = '';
let imports = '';
for (const f of files) {
  let s = readFileSync(join(src, f), 'utf8');
  s = s.replace(/^import .*$/gm, (m) => { if (!imports.includes(m)) imports += m + '\n'; return ''; });
  code += `\n/* ==================== ${f} ==================== */\n` + s;
}
const html = readFileSync(join(src, 'head.html'), 'utf8').replace('//__SOURCE__', () => imports + code);
writeFileSync(join(root, 'worlds.html'), html);
console.log('worlds.html', (html.length / 1024).toFixed(0) + ' KB from', files.join(' '));

// syntax check of the module body
import('node:vm').then(() => {});
writeFileSync(join(root, 'work', 'bundle.mjs'), imports + code);
