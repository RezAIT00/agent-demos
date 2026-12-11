// Producer's inspection index. Original files are left with each scene owner.
import fs from 'node:fs';
import sharp from 'sharp';
import { grid } from './capture.mjs';
const file='out/qa/seen.json';fs.mkdirSync('out/qa',{recursive:true});
const seen=fs.existsSync(file)?JSON.parse(fs.readFileSync(file)):{};
const paths=fs.readdirSync('src',{recursive:true}).map(s=>'src/'+s.replaceAll('\\','/')).filter(s=>/\.(png|jpe?g)$/i.test(s));
const todo=paths.map(s=>[s,fs.statSync(s)]).filter(([s,st])=>seen[s]!==st.mtimeMs&&st.size>0).sort((a,b)=>a[1].mtimeMs-b[1].mtimeMs);
const files=todo.slice(0,30),tiles=[];
for(const [s,st] of files){
 try {
   const image=await sharp(s).resize(184,217,{fit:'contain',background:'#111'}).png().toBuffer();
   tiles.push(image);console.log(s);seen[s]=st.mtimeMs;
 } catch {}
}
if(tiles.length){await grid(tiles,Math.min(6,tiles.length),184,217,'out/qa/queue.jpg');fs.writeFileSync(file,JSON.stringify(seen))}
console.log('remaining',todo.length-tiles.length);
