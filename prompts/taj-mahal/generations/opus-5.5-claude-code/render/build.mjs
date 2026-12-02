// Concatenate src/* into the single self-contained taj.html
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dir = path.join(ROOT, 'src');
const files = fs.readdirSync(dir).filter((f) => /^\d\d[a-z]?_/.test(f)).sort();
let out = '';
for (const f of files) out += (f.endsWith('.html') ? '' : `\n// ---- ${f}\n`) + fs.readFileSync(path.join(dir, f), 'utf8');
out += '\n</script>\n</body>\n</html>\n';
fs.writeFileSync(path.join(ROOT, 'taj.html'), out);
console.log('taj.html', (out.length / 1024).toFixed(1) + ' KB from', files.join(', '));
