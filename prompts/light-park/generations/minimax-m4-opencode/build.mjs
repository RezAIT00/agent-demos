// Build light-park.html from src/index.html + src/js/*.js
//   node build.mjs          -> fully self-contained page (three.js bundled inline, no network)
//   node build.mjs --cdn    -> smaller page that imports three@0.170.0 from jsdelivr
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = path.dirname(fileURLToPath(import.meta.url));
const src = path.join(root, 'src');
const cdn = process.argv.includes('--cdn');
const outArg = process.argv.indexOf('--out');
const outFile = path.resolve(root, outArg >= 0 ? process.argv[outArg + 1] : 'light-park.html');
const tpl = fs.readFileSync(path.join(src, 'index.html'), 'utf8');
const files = fs.readdirSync(path.join(src, 'js')).filter((f) => f.endsWith('.js')).sort();
const js = files.map((f) => `// ===== ${f} =====\n` + fs.readFileSync(path.join(src, 'js', f), 'utf8')).join('\n');

let code = js, html = tpl;
if (!cdn) {
  const entry = path.join(src, '_entry.js');
  fs.writeFileSync(entry, js);
  const r = await build({
    entryPoints: [entry], bundle: true, format: 'esm', minify: true, write: false,
    legalComments: 'inline', target: 'es2022', absWorkingDir: root, logLevel: 'warning',
  });
  fs.rmSync(entry);
  code = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
  html = tpl.replace(/<script type="importmap">[\s\S]*?<\/script>\r?\n?/, '');
}
const out = html.replace('/*__JS__*/', () => code);
fs.writeFileSync(outFile, out);
console.log(`built ${path.basename(outFile)} (${(out.length / 1024).toFixed(1)} KB, ${cdn ? 'three from CDN' : 'three inlined'}) from ${files.length} modules`);
