// Concatenates src/*.js into the single self-contained paris.html
import fs from 'node:fs';
import path from 'node:path';
const dir = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const files = fs.readdirSync(path.join(dir, 'src')).filter((f) => f.endsWith('.js')).sort();
let imports = new Set(), body = [];
for (const f of files) {
  const src = fs.readFileSync(path.join(dir, 'src', f), 'utf8');
  const lines = src.split('\n');
  const keep = [];
  let i = 0;
  while (i < lines.length) {
    if (/^import .* from .*;\s*$/.test(lines[i])) { imports.add(lines[i].trim()); } else keep.push(lines[i]);
    i++;
  }
  body.push(`// ---- ${f}\n` + keep.join('\n'));
}
const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Paris 1888 - voxel diorama</title>
<meta name="viewport" content="width=device-width,initial-scale=1">
<style>
  html,body{margin:0;height:100%;background:#000;overflow:hidden}
  body{display:flex;align-items:center;justify-content:center}
  #c{display:block;width:min(100vw,calc(100vh*16/9))!important;height:min(100vh,calc(100vw*9/16))!important}
  body.capture #c{width:1280px!important;height:720px!important}
  body.capture{display:block}
</style>
<script type="importmap">
{ "imports": {
  "three": "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js",
  "three/addons/": "https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/"
} }
</script>
</head>
<body>
<script type="module">
if (new URLSearchParams(location.search).has('capture')) document.body.classList.add('capture');
${[...imports].join('\n')}
${body.join('\n\n')}
</script>
</body>
</html>
`;
fs.writeFileSync(path.join(dir, 'paris.html'), html);
console.log('paris.html', (html.length / 1024).toFixed(0) + ' KB');
