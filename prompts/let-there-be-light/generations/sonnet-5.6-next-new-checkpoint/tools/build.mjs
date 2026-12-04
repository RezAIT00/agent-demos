// Concatenates the sources into one self-contained index.html
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { ROOT } from './cdp.mjs';

const src = path.join(ROOT, 'src');
const wgslDir = path.join(src, 'wgsl');
const shaders = {};
for (const f of readdirSync(wgslDir).filter(f => f.endsWith('.wgsl')).sort()) shaders[f.slice(0, -5)] = readFileSync(path.join(wgslDir, f), 'utf8');
const files = readdirSync(src).filter(f => f.endsWith('.js')).sort();
let js = "'use strict_off';\nconst SHADERS = " + JSON.stringify(shaders) + ';\n';
for (const f of files) js += `\n// ======================================== ${f}\n` + readFileSync(path.join(src, f), 'utf8');
if (/<\/script/i.test(js)) throw new Error('script terminator inside sources');
writeFileSync(path.join(ROOT, 'work', 'bundle.js'), js);
execFileSync(process.execPath, ['--check', path.join(ROOT, 'work', 'bundle.js')], { stdio: 'inherit' });

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Eight Lines to Everything</title>
<style>
  html, body { margin: 0; height: 100%; background: #000; overflow: hidden; }
  body { display: flex; align-items: center; justify-content: center; font: 14px/1.4 system-ui, sans-serif; color: #cfc8bb; }
  canvas { width: min(100vw, 177.78vh); height: min(56.25vw, 100vh); display: block; background: #000; }
  #status { position: fixed; left: 16px; bottom: 12px; opacity: .7; }
  #play { position: fixed; right: 16px; bottom: 12px; background: #151515; color: #eee; border: 1px solid #555; padding: 8px 14px; border-radius: 4px; cursor: pointer; }
</style>
</head>
<body>
<canvas id="film" width="1920" height="1080"></canvas>
<div id="status"></div>
<button id="play" hidden>play with sound</button>
<script>
${js}
</script>
</body>
</html>
`;
writeFileSync(path.join(ROOT, 'index.html'), html);
console.log(`index.html ${(html.length / 1024).toFixed(0)} KiB from ${files.length} js + ${Object.keys(shaders).length} wgsl files`);
