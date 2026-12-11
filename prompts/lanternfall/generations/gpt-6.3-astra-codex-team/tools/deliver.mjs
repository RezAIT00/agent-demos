// Run after owner signoff, full-resolution review and shot corrections.
// Each stage can be re-run independently without overwriting raw scene work.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {createHash} from 'node:crypto';
import sharp from 'sharp';
import {probe} from './transport/stream.mjs';
let selected=process.argv.slice(2);
const pending=['atmosphere','fighters','film','hollow','planets','sky','sound','vfx','warden'].filter(k=>!fs.existsSync('status/'+k+'.done'));
if(pending.length)throw Error('Waiting for owners: '+pending);
const work='out/.render', mix=work+'/mix',film='out/space-battle.mp4';
if(!selected.length||selected.some(s=>s==='audio'||s==='render'))fs.mkdirSync(work,{recursive:true});
const read=file=>JSON.parse(fs.readFileSync(file));
const run=(name,...args)=>new Promise((resolve,reject)=>{
 console.log('node',name,...args);
 const child=spawn(process.execPath,[name,...args],{windowsHide:true,stdio:'inherit'});
 child.on('error',reject);child.on('exit',code=>code===0?resolve():reject(Error(name+' exited '+code)));
});
async function printAudio(){
 const {cues}=await import('../src/film/cues.js');
 fs.writeFileSync(work+'/source-cues.json',JSON.stringify(cues,null,2));
 await run('tools/master/export.mjs',work+'/source-cues.json',mix+'.wav');
 await run('tools/master/audio.mjs','master',mix+'.wav',mix+'.m4a');
}
async function prepareStills(){
 const folder='out/stills';
 fs.mkdirSync(folder,{recursive:true});
 const source='out/qa/approved';
 const check=read(source+'/inspect.json');
 assert(check.checks.length>=4&&check.checks.every(q=>q.rawMatch),'Review determinism before delivery');
 for(const m of check.metrics)fs.copyFileSync(source+'/stills/'+m.file,folder+'/'+m.file);
 fs.copyFileSync(source+'/inspect.json','out/readbacks.json');
 await run('tools/inserts.mjs',folder);
}
async function verify(){
 const meta=probe(film),[v,a]=meta.streams;
 assert.equal(+v.duration,48);assert.equal(+meta.format.duration,48);assert.equal(v.width,1080);assert.equal(v.height,1350);
 assert.equal(v.r_frame_rate,'60/1');assert.equal(v.avg_frame_rate,'60/1');assert.equal(+v.nb_frames,2880);
 assert.equal(v.profile,'High');assert.equal(v.codec_name,'h264');assert.equal(v.pix_fmt,'yuv420p');
 for(const key of ['color_transfer','color_space','color_primaries'])assert.equal(v[key],'bt709');
 assert.equal(a.codec_name,'aac');assert.equal(+a.duration,48);assert.equal(a.channels,2);assert.equal(+a.sample_rate,48000);
 const bytes=fs.readFileSync(film);
 assert(bytes.indexOf('moov')>=0 && bytes.indexOf('moov')<bytes.indexOf('mdat'),'Fast start missing');
 if(fs.existsSync(work+'/cues.json')){
   assert.deepEqual(read(work+'/source-cues.json'),read(work+'/cues.json'),'Cue list mismatch');
   fs.copyFileSync(work+'/cues.json','out/cues.json');
   fs.copyFileSync(work+'/render.log','out/render.log');
   fs.copyFileSync(mix+'.m4a.json','out/audio_report/master.json');
 }
 const {cues}=await import('../src/film/cues.js');
 assert.deepEqual(JSON.parse(JSON.stringify(cues)),read('out/cues.json'),'Post-delivery cue drift');
 const readbacks=read('out/readbacks.json'),matches=read('out/matches.json');
 assert.equal(matches.length,readbacks.metrics.length);
 assert(readbacks.metrics.every(m=>matches.some(q=>q.frame===m.n&&q.match&&q.sha===m.sha)),'Retake segments whose readbacks differ from the approved images.');
 assert(readbacks.checks.every(c=>c.rawMatch));
 const hashes=read('out/loop.json');
 assert(hashes.rgb24?.length===64&&hashes.yuv420p?.length===64);
 const audio=read('out/audio_report/summary.json'),visual=read('out/hook/flashes.json');
 assert(audio.pass && audio.truePeakDBTP<=-1 && Math.abs(audio.integratedLUFS+14)<.25);
 assert.equal(audio.pcmSHA256,read('out/audio_report/master.json').output.pcmSHA256);
 assert.equal(visual.decodedFrames,2880);assert.equal(visual.failures.length,0);assert(visual.flashes.peakPerSecond<=3);
 for(const file of ['out/contact_sheet.jpg','out/hook/luma.png','out/space-battle.html','out/audio_report/astats.txt','out/audio_report/ebur128.txt','out/audio_report/spectrogram.png','out/audio_report/short_term_loudness.png'])assert(fs.statSync(file).size>200,file);
 const shots=fs.readdirSync('out/stills').filter(p=>p.endsWith('.png'));
 assert(shots.length>=23);
 for(const name of shots){
   const {width,height}=await sharp(path.join('out/stills',name)).metadata();
   assert.equal(width,1080);assert.equal(height,1350);
 }
 for(const t of [0,2]){
  const {width,height}=await sharp('out/hook/phone_'+t+'s.png').metadata();
  assert.equal(width,432);assert.equal(height,540);
 }
 const summary={sha256:createHash('sha256').update(bytes).digest('hex'),bytes:bytes.length,frames:+v.nb_frames,faststart:true,seconds:48,stills:shots.length,
  reviewed:matches.length,identical:matches.filter(x=>x.match).length,decodedLoopSHA256:hashes,LUFS:audio.integratedLUFS,dBTP:audio.truePeakDBTP,peakFlashesPerSecond:visual.flashes.peakPerSecond,seam:visual.seam,review:visual.review};
 fs.writeFileSync('out/verification.json',JSON.stringify(summary,null,2));console.log(summary);
}
const stages={
  audio:printAudio,
  stills:prepareStills,
  render:()=>run('tools/render.mjs'),
  player:()=>run('tools/playback/build.mjs'),
  measure:()=>Promise.all([run('tools/master/audio.mjs','report',film,'out/audio_report'),run('tools/qc/check.mjs',film,'out')]),
  verify
};
if(!selected.length)selected=Object.keys(stages);
for(const s of selected)await stages[s]();
