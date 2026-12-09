// Concatenates src/*.js (one module scope) into the single self-contained the-pilot.html.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const files = fs.readdirSync(path.join(root, 'src')).filter((f) => f.endsWith('.js')).sort();
const code = files.map((f) => `// ===== ${f} =====\n${fs.readFileSync(path.join(root, 'src', f), 'utf8')}`).join('\n');

const CDN = 'https://cdn.jsdelivr.net/npm/three@0.180.0';
const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>The Pilot</title>
<style>
  html,body{margin:0;padding:0;background:#000;height:100%;overflow:hidden}
  #stage{position:fixed;inset:0;display:flex;align-items:center;justify-content:center}
  #frame{position:relative;width:min(100vw,80vh);height:min(125vw,100vh);overflow:hidden}
  canvas#c{width:100%;height:100%;display:block;opacity:0;transition:opacity .6s ease;touch-action:none}
  body.ready canvas#c{opacity:1}
  .ui{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%)}
  #ring{width:56px;height:56px;transition:opacity .4s}
  #ring circle{fill:none;stroke-width:2}
  body.ready #ring{opacity:0;pointer-events:none}
  #play{width:104px;height:104px;cursor:pointer;opacity:0;transition:opacity .5s,transform .25s;pointer-events:none;border:0;padding:0;background:transparent}
  body.ready #play.on{opacity:1;pointer-events:auto}
  #play:hover{transform:translate(-50%,-50%) scale(1.07)}
  #bar{position:absolute;left:50%;bottom:2.2%;transform:translateX(-50%);display:flex;gap:14px;opacity:0;pointer-events:none;transition:opacity .5s}
  #bar.on{opacity:.55;pointer-events:auto}
  #bar.on:hover{opacity:.95}
  #bar button{width:40px;height:40px;border-radius:50%;border:1px solid rgba(255,255,255,.4);background:rgba(8,10,18,.4);padding:0;cursor:pointer;display:flex;align-items:center;justify-content:center}
  #bPause .go{display:none}
  #bar.paused #bPause .go{display:block}
  #bar.paused #bPause .stop{display:none}
  body.render #bar{display:none}
  body.render #stage{display:block}
  body.render #frame{width:1080px;height:1350px}
  body.render canvas#c{opacity:1;transition:none;width:1080px;height:1350px}
  body.render .ui{display:none}
</style>
<script type="importmap">{"imports":{"three":"${CDN}/build/three.module.js"}}</script>
</head>
<body>
<div id="stage"><div id="frame">
  <canvas id="c" width="1080" height="1350"></canvas>
  <svg id="ring" class="ui" viewBox="0 0 48 48" aria-hidden="true">
    <circle cx="24" cy="24" r="22" stroke="rgba(255,255,255,.14)"/>
    <circle id="ringArc" cx="24" cy="24" r="22" stroke="rgba(255,255,255,.75)" stroke-dasharray="138.2" stroke-dashoffset="138.2" transform="rotate(-90 24 24)"/>
  </svg>
  <button id="play" class="ui" aria-label="play">
    <svg viewBox="0 0 104 104" width="104" height="104">
      <circle cx="52" cy="52" r="50" fill="rgba(8,10,18,.38)" stroke="rgba(255,255,255,.55)" stroke-width="1.5"/>
      <path d="M43 34 L72 52 L43 70 Z" fill="rgba(255,255,255,.9)" stroke="rgba(255,255,255,.9)" stroke-width="3" stroke-linejoin="round"/>
    </svg>
  </button>
  <div id="bar">
    <button id="bReplay" aria-label="replay"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 12a7.5 7.5 0 1 0 2.4-5.5"/><path d="M6.6 2.8v4h4"/></svg></button>
    <button id="bPause" aria-label="pause"><svg class="stop" viewBox="0 0 24 24" width="20" height="20" stroke="white" stroke-width="2.6" stroke-linecap="round"><path d="M9 6v12M15 6v12"/></svg><svg class="go" viewBox="0 0 24 24" width="20" height="20" fill="white"><path d="M8 5l11 7-11 7z"/></svg></button>
    <button id="bHand" aria-label="gesture"><svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="white" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M7 11.5V6.2a1.4 1.4 0 0 1 2.8 0V10M9.8 9.5V4.4a1.4 1.4 0 0 1 2.8 0V10M12.6 10V5.4a1.4 1.4 0 0 1 2.8 0V11M15.4 11V7.8a1.4 1.4 0 0 1 2.8 0v6.4c0 4-2.4 6.800-6 6.8-2.6 0-4-1.1-5.2-3L4.600 14c-.8-1.400.8-2.700 2-1.6l1.9 2"/></svg></button>
  </div>
</div></div>
<script type="module">
import * as THREE from 'three';
${code}
</script>
</body>
</html>
`;
fs.writeFileSync(path.join(root, 'the-pilot.html'), html);
console.log('the-pilot.html', (html.length / 1024).toFixed(0), 'KB from', files.length, 'modules');
// syntax check of the module body
fs.writeFileSync(path.join(root, 'tmp', 'bundle_check.mjs'), `import * as THREE from 'three';\n${code}\n`);
