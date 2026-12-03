// Inlines src/*.js (in name order) into one self-contained post-asi.html
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const files = readdirSync(join(root, 'src')).filter((f) => f.endsWith('.js')).sort();
const code = files.map((f) => readFileSync(join(root, 'src', f), 'utf8')).join('\n');
const V = '0.170.0';
const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Post-ASI Island</title>
<style>
  html, body { margin: 0; padding: 0; height: 100%; overflow: hidden; background: linear-gradient(#2452b4, #93bdf4 45%, #ffc9a4 62%, #8f9ee0); }
  body { display: flex; align-items: center; justify-content: center; }
  canvas { display: block; }
</style>
<script type="importmap">
{ "imports": {
  "three": "https://cdn.jsdelivr.net/npm/three@${V}/build/three.module.js",
  "three/addons/": "https://cdn.jsdelivr.net/npm/three@${V}/examples/jsm/"
} }
</script>
</head>
<body>
<canvas id="view"></canvas>
<script type="module">
${code}
</script>
</body>
</html>
`;
writeFileSync(join(root, 'post-asi.html'), html);
console.log(`built post-asi.html from ${files.length} modules, ${(html.length / 1024).toFixed(0)} KB`);
