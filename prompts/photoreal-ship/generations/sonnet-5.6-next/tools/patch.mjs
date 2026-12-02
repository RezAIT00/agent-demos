// Development helper: applies exact string replacements listed in a patch module.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const root = path.resolve(import.meta.dirname, '..');
const mod = await import(pathToFileURL(path.resolve(process.argv[2])).href);
for (const [file, from, to] of mod.default) {
  const p = path.join(root, file);
  const s = fs.readFileSync(p, 'utf8');
  if (!s.includes(from)) { console.error('MISSING in ' + file + ': ' + from.slice(0, 90)); process.exitCode = 1; continue; }
  fs.writeFileSync(p, s.replace(from, () => to));
}
console.log('patched', mod.default.length);
