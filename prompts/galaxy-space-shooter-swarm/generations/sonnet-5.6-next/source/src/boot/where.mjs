// Map a line number of the (non-minified) bundle back to its source module:  node src/boot/where.mjs 37143 [dist/ascendant.html]
// Stack traces from the shot/playtest tools print bundle line:col; esbuild marks every module with a "// src/..." comment.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const line = +process.argv[2];
const file = path.resolve(ROOT, process.argv[3] || 'dist/ascendant.html');
if (!line) { console.error('usage: node src/boot/where.mjs <bundle line> [file]'); process.exit(1); }
const lines = fs.readFileSync(file, 'utf8').split('\n');
for (let i = Math.min(line, lines.length) - 1; i >= 0; i--) {
  const m = /^\/\/ ((?:src|node_modules)\/\S+)/.exec(lines[i]);
  if (m) { console.log(`${m[1]}  (+${line - 1 - i} lines into the module, marker at bundle line ${i + 1})`); console.log('  ' + (lines[line - 1] || '').trim().slice(0, 200)); process.exit(0); }
}
console.log('no module marker found before line ' + line);
