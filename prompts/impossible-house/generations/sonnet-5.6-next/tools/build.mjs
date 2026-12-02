// Concatenates the hand-written source modules into the single self-contained house.html.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './browser.mjs';
const src = path.join(ROOT, 'src');
const files = fs.readdirSync(src).filter((f) => f.endsWith('.js')).sort();
let out = fs.readFileSync(path.join(src, '00_head.html'), 'utf8');
for (const f of files) out += `\n// ======== ${f} ========\n` + fs.readFileSync(path.join(src, f), 'utf8');
out += '\n</script>\n</body>\n</html>\n';
fs.writeFileSync(path.join(ROOT, 'house.html'), out);
console.log(`house.html: ${files.length} modules, ${(out.length / 1024).toFixed(1)} KiB, ${out.split('\n').length} lines`);
