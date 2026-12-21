const fs=require('fs');let s=fs.readFileSync('../src/g_audio.js','utf8');global.postMessage=()=>{};
s=s.replace(/^let FG = 1;.*$/m,'')+`
for(const k in SND){const f=SND[k];SND[k]=(...a)=>{const t=performance.now();const r=f(...a);tt[k]=(tt[k]||0)+performance.now()-t;return r;}}
const ce=cityEcho;const r=RNG(1);const S=[];for(let i=0;i<18;i++)S.push({type:['kiku','botan','kamuro','senrin'][i%4],tb:i*.9,t0:i*.9-1.8,rise:1.8,R:40+i*3,stars:70,from:[0,0,0],seed:i,sx:0});
const t0=performance.now();synthFilm({SHELLS:S,FANS:[{t:1,p:[0,0,0]},{t:4,p:[0,0,0]},{t:9,p:[0,0,0]}],NIA:{t:9.95,d:4.35},TAIKO:[0,.5,.75,1,1.5,2,2.5,2.75,3,3.5,3.6,3.75]});console.log('total',performance.now()-t0,tt);`;
global.tt={};new Function('tt','performance',s)(global.tt,performance);
