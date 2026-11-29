// Concatenates src/*.js (plain script fragments sharing one module scope) into the single self-contained index.html
import fs from 'fs'; import path from 'path';
const dir = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const srcDir = path.join(dir, 'src');
const files = fs.readdirSync(srcDir).filter(f => f.endsWith('.js')).sort();
const code = files.map(f => `\n// ======== ${f} ========\n` + fs.readFileSync(path.join(srcDir, f), 'utf8')).join('\n');
const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>LEVIATHAN ENGINE</title>
<meta name="viewport" content="width=device-width,initial-scale=1">
<style>html,body{margin:0;height:100%;background:#000;overflow:hidden}canvas{display:block}
#hint{position:fixed;left:14px;bottom:12px;color:#c9a46a;font:12px/1.4 system-ui,sans-serif;opacity:.65;letter-spacing:.08em;pointer-events:none;text-shadow:0 0 6px #000}
body.capture #hint{display:none}</style>
<script type="importmap">{"imports":{"three":"https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js","three/addons/":"https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/"}}</script>
</head><body><div id="hint">LEVIATHAN ENGINE &middot; press O for free orbit camera</div>
<script type="module">
${code}
</script></body></html>`;
fs.writeFileSync(path.join(dir, 'index.html'), html);
console.log('index.html', (html.length / 1024).toFixed(0) + ' KB from', files.length, 'parts');
