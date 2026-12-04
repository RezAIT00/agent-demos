<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Tokyo — Floating Island Diorama</title>
<style>
  html,body{margin:0;padding:0;height:100%;background:#0a1626;overflow:hidden}
  canvas{display:block}
</style>
<script type="importmap">
{"imports":{
  "three":"https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js",
  "three/addons/":"https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/"
}}
</script>
</head>
<body>
<script type="module">
console.log('MODULE-START');
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

/* ============================== CORE UTILS ============================== */
const LOOP = 12.0;                       // seconds per loop
const TAU12 = Math.PI * 2 / LOOP;        // radians per second, so T*TAU12*n loops seamlessly
const RENDER = new URLSearchParams(location.search).has('render');

// deterministic RNG (fixed seed => identical build every run)
function mulberry32(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
const rnd = mulberry32(0x5EED1204);
const rr = (a,b)=>a+(b-a)*rnd();
const ri = (a,b)=>Math.floor(a+(b-a+1)*rnd())% (b-a+1) + a;
const pick = a=>a[Math.floor(rnd()*a.length)];
const TAU = Math.PI*2;
const clamp = (x,a,b)=>x<a?a:(x>b?b:x);
const smooth = x=>x*x*(3-2*x);
// wrapped cycle: 0..1 repeating, integer n cycles per loop
const cyc = (T,n,off=0)=>{let v=(T*TAU12/(TAU)*n+off)%1;return v<0?v+1:v;};
// triangle wave 0->1->0 over one loop (seamless ping-pong)
const tri = (T)=>{const f=(T/LOOP)%1;return 1-Math.abs(2*(f<0?f+1:f)-1);};

/* value noise, deterministic */
function hash2(x,y){let h=Math.sin(x*127.1+y*311.7)*43758.5453;return h-Math.floor(h);}
function vnoise(x,y){
  const xi=Math.floor(x), yi=Math.floor(y), xf=x-xi, yf=y-yi;
  const u=smooth(xf), v=smooth(yf);
  const a=hash2(xi,yi), b=hash2(xi+1,yi), c=hash2(xi,yi+1), d=hash2(xi+1,yi+1);
  return a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v;
}
function fbm(x,y,oct=4){let s=0,amp=0.5,f=1;for(let i=0;i<oct;i++){s+=amp*vnoise(x*f,y*f);f*=2.03;amp*=0.5;}return s;}

/* ============================== TEXTURES ============================== */
function makeTex(w,h,draw,{srgb=true,rep=null}={}){
  const c=document.createElement('canvas'); c.width=w; c.height=h;
  const g=c.getContext('2d'); draw(g,w,h);
  const t=new THREE.CanvasTexture(c);
  if(srgb) t.colorSpace=THREE.SRGBColorSpace;
  t.anisotropy=8; t.wrapS=t.wrapT=THREE.RepeatWrapping;
  if(rep) t.repeat.set(rep[0],rep[1]);
  return t;
}
const TEX = {};
TEX.grass = makeTex(256,256,(g,w,h)=>{
  g.fillStyle='#4e8c34'; g.fillRect(0,0,w,h);
  for(let i=0;i<5200;i++){const x=rnd()*w,y=rnd()*h;const s=rr(1,3.4);
    const t=rnd(); g.fillStyle=`rgba(${(60+t*70)|0},${(120+t*80)|0},${(38+t*40)|0},${rr(.25,.7)})`;
    g.fillRect(x,y,s,s);}
});
TEX.grass.repeat.set(26,26);
TEX.rock = makeTex(256,256,(g,w,h)=>{
  g.fillStyle='#b0a79a'; g.fillRect(0,0,w,h);
  for(let i=0;i<3000;i++){const x=rnd()*w,y=rnd()*h;g.fillStyle=`rgba(${(140+rnd()*90)|0},${(128+rnd()*85)|0},${(112+rnd()*75)|0},${rr(.2,.6)})`;g.fillRect(x,y,rr(2,7),rr(2,5));}
});
TEX.gravel = makeTex(256,256,(g,w,h)=>{
  g.fillStyle='#e8e2d4'; g.fillRect(0,0,w,h);
  g.strokeStyle='rgba(150,142,126,0.5)'; g.lineWidth=2;
  for(let y=4;y<h;y+=9){g.beginPath();for(let x=0;x<=w;x+=8){g.lineTo(x,y+Math.sin(x*0.08)*1.6);}g.stroke();}
  for(let i=0;i<1400;i++){g.fillStyle=`rgba(${(200+rnd()*55)|0},${(195+rnd()*55)|0},${(180+rnd()*55)|0},.6)`;g.fillRect(rnd()*w,rnd()*h,2,2);}
});
TEX.waterN = null; // water uses procedural shader
