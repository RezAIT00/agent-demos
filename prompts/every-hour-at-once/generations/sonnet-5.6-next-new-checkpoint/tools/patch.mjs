// tiny exact-string patcher: node tools/patch.mjs file <<< JSON [[old,new],...]
import fs from 'node:fs';
const [file] = process.argv.slice(2);
const pairs = JSON.parse(fs.readFileSync(0, 'utf8'));
let s = fs.readFileSync(file, 'utf8');
for (const [a, b] of pairs) {
  if (!s.includes(a)) { console.error('NOT FOUND:', a.slice(0, 80)); process.exit(1); }
  s = s.split(a).join(b);
}
fs.writeFileSync(file, s);
console.log('patched', file);
