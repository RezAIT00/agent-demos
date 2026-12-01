// Assemble castle.html: src/page.html with the JS modules from src/ concatenated
// (in file-name order) into its single <script type="module">. Plain text
// concatenation only - no bundler, no minifier, no asset embedding.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './server.mjs';

export function build({ quiet = false } = {}) {
  const src = path.join(ROOT, 'src');
  const page = fs.readFileSync(path.join(src, 'page.html'), 'utf8');
  const parts = fs.readdirSync(src).filter((f) => f.endsWith('.js')).sort();
  const js = parts
    .map((f) => `\n// ===================== ${f} =====================\n` + fs.readFileSync(path.join(src, f), 'utf8'))
    .join('\n');
  if (!page.includes('/*__SCRIPT__*/')) throw new Error('page.html is missing the script marker');
  const out = page.replace('/*__SCRIPT__*/', () => js).replace(/\r\n/g, '\n');
  fs.writeFileSync(path.join(ROOT, 'castle.html'), out);
  if (!quiet) {
    console.log(`castle.html  ${(out.length / 1024).toFixed(0)} KB  ${out.split('\n').length} lines  from ${parts.length} modules`);
  }
  return out;
}

if (process.argv[1] && path.basename(process.argv[1]) === 'build.mjs') build();
