import fs from 'node:fs'; import {LAYERS} from './a_layers.mjs';
const H={'user-agent':'asset-fetch/1.0'}; const D='downloads/a/mat/'; fs.mkdirSync(D,{recursive:true});
const get=async(u,f)=>{ if(fs.existsSync(f)&&fs.statSync(f).size>1000)return; for(let k=0;k<4;k++){try{const r=await fetch(u,{headers:H});if(!r.ok)throw new Error(r.status);const b=Buffer.from(await r.arrayBuffer());fs.writeFileSync(f+'.part',b);fs.renameSync(f+'.part',f);return;}catch(e){console.log('retry',f,e.message);await new Promise(r=>setTimeout(r,500*(k+1)));}} console.log('FAILED',f); };
const ids=[...new Set(LAYERS.map(l=>l[1]))]; let i=0,bytes=0;
const work=async()=>{ while(i<ids.length){const id=ids[i++]; const j=await (await fetch('https://api.polyhaven.com/files/'+id,{headers:H})).json(); const p=[];
  for(const [k,s] of [['Diffuse','diff'],['nor_gl','nor'],['arm','arm'],['Displacement','disp'],['Rough','rough'],['AO','ao']]){ if((k==='Rough'||k==='AO')&&j.arm)continue; const x=j[k]?.['2k']?.jpg; if(x)p.push(get(x.url,D+id+'_'+s+'.jpg')); else console.log('missing',id,k); }
  await Promise.all(p); console.log('ok',id);} };
await Promise.all(Array.from({length:8},work)); console.log('DONE');
