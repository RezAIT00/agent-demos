// Concatenate src/js/*.js into the single self-contained mogged.html
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dir = path.join(root, 'src', 'js');
const files = fs.readdirSync(dir).filter((f) => f.endsWith('.js')).sort();
let js = "import * as THREE from 'three';\n";
for (const f of files) js += `\n// ============ ${f} ============\n` + fs.readFileSync(path.join(dir, f), 'utf8');
const html = fs.readFileSync(path.join(root, 'src', 'index.html'), 'utf8').replace('/*SCRIPT*/', () => js);
fs.writeFileSync(path.join(root, 'mogged.html'), html);
// syntax check of the module body
fs.writeFileSync(path.join(root, 'tmp', 'check.mjs'), js);
console.log(`mogged.html ${(html.length / 1024).toFixed(0)} KB from ${files.length} files`);
