// Concatenate src/ into the single self-contained HTML file.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const jsDir = path.join(ROOT, 'src', 'js');
const files = fs.readdirSync(jsDir).filter((f) => f.endsWith('.js')).sort();
let js = '';
for (const f of files) js += `\n//#region ${f}\n` + fs.readFileSync(path.join(jsDir, f), 'utf8') + `\n//#endregion ${f}\n`;
const html = fs.readFileSync(path.join(ROOT, 'src', 'index.html'), 'utf8').replace('/*__JS__*/', () => js);
fs.writeFileSync(path.join(ROOT, 'every-fruit-is-a-world.html'), html);
console.log(`built every-fruit-is-a-world.html (${(html.length / 1024).toFixed(0)} KB, ${files.length} modules)`);
