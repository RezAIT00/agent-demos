// Concatenates src/*.js (in name order) into the single self-contained ouroboros.html
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';

const root = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '..');
const src = path.join(root, 'src');
const head = fs.readFileSync(path.join(src, 'head.html'), 'utf8');
const files = fs.readdirSync(src).filter(f => f.endsWith('.js')).sort();
let code = '';
for (const f of files) code += `\n// ===================== ${f} =====================\n` + fs.readFileSync(path.join(src, f), 'utf8');
if (code.includes('</script')) throw new Error('script close tag inside code');
const html = head.replace('/*__SCRIPT__*/', () => code);
fs.writeFileSync(path.join(root, 'ouroboros.html'), html);
console.log(`built ouroboros.html: ${(html.length / 1024).toFixed(0)} KB from ${files.length} modules`);
