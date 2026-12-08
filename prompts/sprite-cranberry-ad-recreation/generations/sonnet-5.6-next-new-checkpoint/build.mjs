// Inlines src/*.js (in file-name order) into one self-contained index.html.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const src = path.join(dir, 'src');
const template = fs.readFileSync(path.join(src, 'template.html'), 'utf8');
const files = fs.readdirSync(src).filter((f) => f.endsWith('.js')).sort();
const code = files
  .map((f) => `// ===== ${f} =====\n${fs.readFileSync(path.join(src, f), 'utf8')}`)
  .join('\n');
if (code.includes('</script')) throw new Error('source contains </script');
fs.writeFileSync(path.join(dir, 'index.html'), template.replace('/*__CODE__*/', () => code));
console.log(`index.html built from ${files.length} files, ${(code.length / 1024).toFixed(0)} KB of code`);
