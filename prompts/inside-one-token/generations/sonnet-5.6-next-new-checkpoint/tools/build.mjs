// Bundle everything into the single self-contained inside-one-token.html.
// Our own modules are bundled with esbuild; three.js stays external, loaded from jsDelivr
// at a pinned version through an import map. Weights, tokenizer, neuron table, layout and
// corpus frequencies are embedded as base64.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import * as esbuild from 'esbuild';
import { ROOT } from './common.mjs';

const THREE_VERSION = '0.180.0';
const OUT = path.join(ROOT, 'inside-one-token.html');
const read = (p) => fs.readFileSync(path.join(ROOT, p));
const exists = (p) => fs.existsSync(path.join(ROOT, p));

const common = { bundle: true, write: false, charset: 'utf8', legalComments: 'none', target: 'es2022',
  minify: process.argv.includes('--min'), logLevel: 'warning' };

const main = (await esbuild.build({ ...common, entryPoints: [path.join(ROOT, 'src/main.js')], format: 'esm',
  external: ['three', 'three/addons/*'] })).outputFiles[0].text;
const worker = (await esbuild.build({ ...common, entryPoints: [path.join(ROOT, 'src/model/worker.js')], format: 'iife' }))
  .outputFiles[0].text;

const gz = (buf) => zlib.gzipSync(buf, { level: 9 }).toString('base64');
const data = {
  meta: gz(read('model/weights_meta.json')),
  weights: read('model/weights.bin').toString('base64'),
  tokenizer: gz(Buffer.from(JSON.stringify(JSON.parse(read('model/tokenizer.json')).merges))),
  neurons: gz(read('model/neurons.json')),
  layout: gz(Buffer.from(JSON.stringify(JSON.parse(read('model/layout.json')).xz))),
  freq: gz(read('model/freq.json')),
  film: gz(read('model/sentence.json')),
};
const style = read('src/style.css').toString();
const body = read('src/body.html').toString();

const safe = (s) => s.replace(/<\/(script)/gi, '<\\/$1');
let html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Inside One Token</title>
<link rel="icon" href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'><rect width='16' height='16' fill='%230b0a09'/><rect x='7' y='2' width='2' height='12' fill='%23ffd38a'/></svg>">
<style>${style}</style>
<script type="importmap">
{"imports":{"three":"https://cdn.jsdelivr.net/npm/three@${THREE_VERSION}/build/three.module.js","three/addons/":"https://cdn.jsdelivr.net/npm/three@${THREE_VERSION}/examples/jsm/"}}
</script>
</head>
<body>
${body}
`;
for (const [k, v] of Object.entries(data)) html += `<script type="application/octet-stream" id="d-${k}">${v}</script>\n`;
html += `<script type="text/plain" id="worker-src">${safe(worker)}</script>\n`;
html += `<script type="module">\n${safe(main)}\n</script>\n</body>\n</html>\n`;
fs.writeFileSync(OUT, html);
const mb = (n) => (n / 1048576).toFixed(2);
console.log(`built ${path.basename(OUT)}: ${mb(Buffer.byteLength(html))} MB  (weights ${mb(data.weights.length)}, neurons ${mb(data.neurons.length)}, code ${mb(main.length + worker.length)})`);
if (Buffer.byteLength(html) > 20 * 1000 * 1000) { console.error('OVER the 20 MB limit'); process.exit(1); }
if (!exists('model/sentence.json')) process.exit(1);
