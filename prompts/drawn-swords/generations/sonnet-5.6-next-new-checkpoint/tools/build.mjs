// Concatenate src/*.js into the single self-contained index.html.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const names = ['core', 'tex', 'palette', 'geom', 'shaders', 'engine', 'world', 'faces', 'fighters', 'fx', 'fx3d', 'eyes', 'film', 'compose', 'sheets', 'main'];
const parts = names.map((n) => `// ===== src/${n}.js =====\n` + fs.readFileSync(path.join(root, 'src', n + '.js'), 'utf8').replace(/^'use strict';\r?\n/m, ''));
const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Drawn Swords</title>
<style>
html,body{margin:0;padding:0;background:#000;height:100%;overflow:hidden}
canvas#view{display:block;width:100vw;height:56.25vw;max-height:100vh;max-width:177.78vh;margin:auto}
</style>
</head>
<body>
<canvas id="view" width="1920" height="1080"></canvas>
<script type="importmap">
{ "imports": { "three": "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js" } }
</script>
<script type="module">
import * as THREE from 'three';
${parts.join('\n')}
</script>
</body>
</html>
`;
fs.writeFileSync(path.join(root, 'index.html'), html);
console.log(`index.html ${(html.length / 1024).toFixed(0)} KB from ${names.join(' ')}`);
