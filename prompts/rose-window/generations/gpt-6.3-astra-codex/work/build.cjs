const fs=require('fs'),read=f=>fs.readFileSync('work/'+f,'utf8')
fs.writeFileSync('rose-window.html',`<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,user-scalable=no"><title></title>
<style>html,body{margin:0;width:100%;height:100%;background:#08070b;overflow:hidden}body{display:grid;place-items:center}canvas{width:min(100vw,80vh);height:min(125vw,100vh);touch-action:none}button{position:absolute;border:none;background:rgba(255,245,225,.18);height:clamp(60px,13vmin,100px);aspect-ratio:1;border-radius:50%;box-shadow:0 0 36px #11081388,inset 0 0 0 1px #fff7;backdrop-filter:blur(8px);cursor:pointer}button:before{content:'';position:absolute;inset:30% 28% 30% 36%;background:#fff9eede;clip-path:polygon(0 0,100% 50%,0 100%)}button:hover{background:#fff6}</style>
<script type="importmap">{"imports":{"three":"https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.js"}}</script></head>
<body><script>window.ready=new Promise((yes,no)=>{window.built=yes;window.failed=no});window.addEventListener('error',e=>failed(e.message))</script>
<script type="module">
import * as T from 'three';
const [sky,dates]=${read('sky.json')};
${read('film.js')}
${read('town.js')}
${read('play.js')}
${read('sound.js')}
</script></body></html>`)
