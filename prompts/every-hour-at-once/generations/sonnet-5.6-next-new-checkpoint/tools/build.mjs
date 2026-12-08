// Bundle src/ into the single self-contained HTML file. three.js stays external (pinned CDN).
import * as esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const THREE_V = '0.185.1';

const result = await esbuild.build({
  entryPoints: [path.join(ROOT, 'src', 'main.js')],
  bundle: true,
  format: 'esm',
  target: 'es2022',
  external: ['three', 'three/*'],
  write: false,
  minify: false,
  charset: 'utf8',
  legalComments: 'none',
});
let js = result.outputFiles[0].text;
if (js.includes('</script')) js = js.replaceAll('</script', '<\\/script');

// the synthesiser as a worker, carried inside the page
const worker = await esbuild.build({ entryPoints: [path.join(ROOT, 'src', 'audio-worker.js')], bundle: true, format: 'iife', target: 'es2022', write: false, charset: 'utf8', legalComments: 'none' });
const workerJs = worker.outputFiles[0].text.replaceAll('</script', '<\\/script');

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>&#8203;</title>
<link rel="icon" href="data:,">
<style>
  html,body{margin:0;height:100%;background:#05070d;overflow:hidden}
  #view{position:fixed;inset:0;width:100vw;height:100vh;display:block;touch-action:none;outline:none}
  #ui{position:fixed;inset:0;display:flex;align-items:center;justify-content:center;pointer-events:none}
  #ui svg{overflow:visible}
  #ring{transition:opacity .5s}
  #play{position:absolute;opacity:0;transition:opacity .6s;pointer-events:none;cursor:pointer;filter:drop-shadow(0 2px 14px rgba(0,0,0,.45))}
  #play.on{opacity:1;pointer-events:auto}
  #play:hover circle{fill:rgba(255,255,255,.2)}
</style>
<script type="importmap">{"imports":{"three":"https://cdn.jsdelivr.net/npm/three@${THREE_V}/build/three.module.js","three/addons/":"https://cdn.jsdelivr.net/npm/three@${THREE_V}/examples/jsm/"}}</script>
</head>
<body>
<canvas id="view" tabindex="0"></canvas>
<div id="ui">
  <svg id="ring" width="64" height="64" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="28" fill="none" stroke="rgba(255,255,255,.14)" stroke-width="1.5"/><circle id="arc" cx="32" cy="32" r="28" fill="none" stroke="rgba(255,255,255,.8)" stroke-width="1.5" stroke-dasharray="176" stroke-dashoffset="176" transform="rotate(-90 32 32)"/></svg>
  <svg id="play" width="104" height="104" viewBox="0 0 104 104" role="button" aria-label="play"><circle cx="52" cy="52" r="48" fill="rgba(255,255,255,.1)" stroke="rgba(255,255,255,.75)" stroke-width="1.5"/><path d="M42 34 L74 52 L42 70 Z" fill="rgba(255,255,255,.92)"/></svg>
</div>
<script type="text/js-worker" id="synth">
${workerJs}</script>
<script type="module">
${js}
</script>
</body>
</html>
`;
fs.writeFileSync(path.join(ROOT, 'every-hour-at-once.html'), html);
console.log('built every-hour-at-once.html', (html.length / 1024).toFixed(0), 'KB');
