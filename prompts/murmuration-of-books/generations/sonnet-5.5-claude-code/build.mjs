// Concatenates src/ into the single self-contained book-murmuration.html
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const src = join(root, 'src');
const files = readdirSync(src).filter((f) => f.endsWith('.js')).sort();
const js = files.map((f) => `/* ----- ${f} ----- */\n` + readFileSync(join(src, f), 'utf8')).join('\n');
const html = readFileSync(join(src, '00_head.html'), 'utf8') + '<script type="module">\n' + js + '\n</script>\n</body>\n</html>\n';
writeFileSync(join(root, 'book-murmuration.html'), html);
console.log(`book-murmuration.html  ${(html.length / 1024).toFixed(1)} KB from ${files.length} modules`);
