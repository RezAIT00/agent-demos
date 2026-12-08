// Bundles src/ into the single self-contained page, the-strike.html.
import * as esbuild from 'esbuild';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const THREE_URL = 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';

// the sound synthesiser runs in a worker, embedded as a string
const worker = await esbuild.build({
  entryPoints: [join(here, 'src/audio-worker.js')],
  bundle: true,
  format: 'iife',
  target: 'es2022',
  write: false,
  legalComments: 'none',
  charset: 'utf8',
  minify: true,
});

const result = await esbuild.build({
  entryPoints: [join(here, 'src/main.js')],
  bundle: true,
  format: 'esm',
  target: 'es2022',
  external: ['three'],
  define: { __AUDIO_WORKER__: JSON.stringify(worker.outputFiles[0].text) },
  write: false,
  legalComments: 'none',
  charset: 'utf8',
});
const code = result.outputFiles[0].text.replace(/<\/script/g, '<\\/script');

const icon = encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="6" fill="#0b0b16"/><path d="M18 3 8 18h7l-3 11 12-16h-7z" fill="#cfc6ff"/></svg>');

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>&#9889;</title>
<link rel="icon" href="data:image/svg+xml,${icon}">
<style>
  html, body { margin: 0; height: 100%; background: #000; overflow: hidden; }
  body { display: grid; place-items: center; -webkit-user-select: none; user-select: none; }
  #c { display: block; width: 100vw; height: 56.25vw; max-height: 100vh; max-width: 177.7778vh; touch-action: none; outline: none; }
  body.render { display: block; }
  body.render #c { width: auto; height: auto; max-width: none; max-height: none; }
  #load { --f: 0; position: fixed; left: 50%; top: 50%; width: 64px; height: 64px; margin: -32px 0 0 -32px; pointer-events: none; }
  #load circle { fill: none; stroke-width: 1.5; }
  #load .bg { stroke: rgba(255,255,255,0.1); }
  #load .fg { stroke: rgba(214,208,255,0.85); stroke-dasharray: 188.5; stroke-dashoffset: calc(188.5px * (1 - var(--f))); transform: rotate(-90deg); transform-origin: 32px 32px; }
  #load svg { animation: spin 2.4s linear infinite; }
  @keyframes spin { to { transform: rotate(360deg); } }
  .btn { position: fixed; border: 0; background: transparent; padding: 0; cursor: pointer; }
  #play { left: 50%; top: 50%; width: 112px; height: 112px; margin: -56px 0 0 -56px; transition: opacity .5s; }
  #play svg { width: 100%; height: 100%; filter: drop-shadow(0 0 18px rgba(0,0,0,.6)); }
  .gone { opacity: 0; pointer-events: none; }
  #bar { position: fixed; left: 8vw; right: 8vw; bottom: 26px; height: 22px; cursor: pointer; transition: opacity .4s; touch-action: none; }
  #bar i, #bar b, #bar u { position: absolute; top: 10px; height: 2px; border-radius: 2px; }
  #bar i { left: 0; right: 0; background: rgba(255,255,255,.18); }
  #bar b { left: 0; width: 0; background: rgba(214,208,255,.85); }
  #bar u { width: 12px; height: 12px; top: 5px; margin-left: -6px; border-radius: 50%; background: #e8e4ff; left: 0; }
</style>
<script type="importmap">{"imports":{"three":"${THREE_URL}"}}</script>
</head>
<body>
<canvas id="c" tabindex="0" width="1920" height="1080"></canvas>
<div id="load"><svg viewBox="0 0 64 64" width="64" height="64"><circle class="bg" cx="32" cy="32" r="30"/><circle class="fg" cx="32" cy="32" r="30"/></svg></div>
<script type="module">
${code}
</script>
</body>
</html>
`;
writeFileSync(join(here, 'the-strike.html'), html);
console.log('the-strike.html', (html.length / 1024).toFixed(0), 'KB');
