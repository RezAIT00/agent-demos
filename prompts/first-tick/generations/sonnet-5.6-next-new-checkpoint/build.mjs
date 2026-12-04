// build.mjs : bundle src/ into one self-contained first-tick.html.
// The only external dependency left is three.js 0.170.0, through an import map.
import * as esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const result = await esbuild.build({
  entryPoints: [path.join(root, 'src', 'main.js')],
  bundle: true,
  format: 'esm',
  target: 'es2022',
  external: ['three', 'three/addons/*'],
  charset: 'utf8',
  write: false,
  legalComments: 'inline',
});
const js = result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');

const CDN = 'https://cdn.jsdelivr.net/npm/three@0.170.0';
const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>The First Tick</title>
<style>
html,body{margin:0;height:100%;background:#000;overflow:hidden}
body{display:flex;align-items:center;justify-content:center}
canvas{display:block;width:min(100vw,177.7778vh);height:auto}
</style>
<script type="importmap">{"imports":{"three":"${CDN}/build/three.module.js","three/addons/":"${CDN}/examples/jsm/"}}</script>
</head>
<body>
<canvas id="view" width="1920" height="1080"></canvas>
<script type="module">
${js}
</script>
</body>
</html>
`;
fs.writeFileSync(path.join(root, 'first-tick.html'), html);
const imports = [...js.matchAll(/^import[^;]*?from\s+"([^"]+)"/gm)].map((m) => m[1]);
console.log('first-tick.html', (html.length / 1024).toFixed(0), 'KB; module imports:', [...new Set(imports)].join(', '));
