// Concatenate src/*.js into the single self-contained spectrum-slices.html
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..');
const ORDER = ['core', 'optics', 'camera', 'layout', 'geom', 'textures', 'shaders', 'terrain', 'veg', 'structures',
  'creatures', 'scatter', 'populate', 'actors', 'sky', 'water', 'particles', 'prism', 'render', 'audio', 'live', 'app'];
const THREE_VERSION = '0.180.0';

const parts = ORDER.map((n) => {
  const f = path.join(root, 'src', n + '.js');
  return fs.existsSync(f) ? `// ═════ ${n} ═════\n` + fs.readFileSync(f, 'utf8') : '';
});
const js = "import * as THREE from 'three';\n" + parts.join('\n');

const tmp = path.join(root, 'test', '_check.mjs');
fs.mkdirSync(path.dirname(tmp), { recursive: true });
fs.writeFileSync(tmp, js);
try { execFileSync(process.execPath, ['--check', tmp], { stdio: 'pipe' }); }
catch (e) { console.error(String(e.stderr).slice(0, 3000)); process.exit(1); }
fs.rmSync(tmp);

const css = fs.readFileSync(path.join(root, 'src', 'page.css'), 'utf8');
const body = fs.readFileSync(path.join(root, 'src', 'page.html'), 'utf8');
const html = `<!doctype html>
<html>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>&#9650;</title>
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Cpath d='M16 4 29 27H3Z' fill='%23cfe6ff'/%3E%3C/svg%3E">
<style>
${css}</style>
<script type="importmap">
{ "imports": {
  "three": "https://cdn.jsdelivr.net/npm/three@${THREE_VERSION}/build/three.module.js",
  "three/addons/": "https://cdn.jsdelivr.net/npm/three@${THREE_VERSION}/examples/jsm/"
} }
</script>
</head>
<body>
${body}<script type="module">
${js}
</script>
</body>
</html>
`;
fs.writeFileSync(path.join(root, 'spectrum-slices.html'), html);
console.log('built spectrum-slices.html', (html.length / 1024).toFixed(0), 'KB');
