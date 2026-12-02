// Concatenates src/*.js (in filename order) + src/style.css into the single self-contained ship.html.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const srcDir = path.join(root, 'src');
const THREE_VER = '0.170.0';

export function build() {
  const files = fs.readdirSync(srcDir).filter(f => f.endsWith('.js')).sort();
  const css = fs.readFileSync(path.join(srcDir, 'style.css'), 'utf8');
  const js = files.map(f => `\n// ==================== ${f} ====================\n` + fs.readFileSync(path.join(srcDir, f), 'utf8')).join('\n');
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Storm Petrel</title>
<style>
${css}
</style>
</head>
<body>
<canvas id="view"></canvas>
<div id="ui"></div>
<div id="boot"><div class="boot-title">STORM PETREL</div><div id="boot-msg">building the ship&hellip;</div></div>
<script type="importmap">
{ "imports": {
  "three": "https://cdn.jsdelivr.net/npm/three@${THREE_VER}/build/three.module.js"
} }
</script>
<script type="module">
${js}
</script>
</body>
</html>
`;
  fs.writeFileSync(path.join(root, 'ship.html'), html);
  return { files: files.length, bytes: html.length };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const r = build();
  console.log(`built ship.html from ${r.files} modules, ${(r.bytes / 1024).toFixed(0)} KB`);
}
