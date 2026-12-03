// Concatenates src/*.js into the single self-contained ten-thousand-years.html
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const files = readdirSync(join(root, 'src')).filter((f) => f.endsWith('.js')).sort();
const body = files.map((f) => `\n// ===================== ${f} =====================\n` + readFileSync(join(root, 'src', f), 'utf8')).join('\n');

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Ten Thousand Years, One Spot</title>
<style>
  html, body { margin: 0; padding: 0; background: #000; overflow: hidden; width: 100%; height: 100%; }
  canvas { display: block; position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); }
  #overlay { position: fixed; inset: 0; display: flex; align-items: center; justify-content: center; flex-direction: column;
    background: radial-gradient(ellipse at 40% 45%, rgba(60,36,14,0.82), rgba(6,4,3,0.96)); color: #f3dcae;
    font: 300 18px/1.6 Georgia, 'Times New Roman', serif; letter-spacing: .18em; cursor: pointer; text-align: center; z-index: 5; }
  #overlay h1 { font-weight: 300; font-size: clamp(20px, 3.2vw, 40px); margin: 0 0 12px; text-transform: uppercase; }
  #overlay p { margin: 0; opacity: .75; font-size: 13px; text-transform: uppercase; }
  .hidden { display: none !important; }
</style>
<script type="importmap">
{ "imports": {
  "three": "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js",
  "three/addons/": "https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/"
} }
</script>
</head>
<body>
<div id="overlay" class="hidden"><h1>Ten Thousand Years, One Spot</h1><p id="ovmsg">preparing the valley&hellip;</p></div>
<script type="module">
${body}
</script>
</body>
</html>
`;
writeFileSync(join(root, 'ten-thousand-years.html'), html);
console.log(`built ten-thousand-years.html (${(html.length / 1024).toFixed(0)} KB from ${files.length} modules)`);
