/* Bundle the entire drawing program and its synthesized sound into one offline HTML file. */
const fs=require('node:fs');
const path=require('node:path');
const {execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'..');
const scratch=path.join(root,'.work');
fs.mkdirSync(scratch,{recursive:true});
const audio=path.join(scratch,'soundtrack.m4a');
execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-y','-i',path.join(root,'assets','soundtrack.wav'),'-c:a','aac','-b:a','224k','-movflags','+faststart',audio],{windowsHide:true});
const modules=['ink','valley','swordswoman','guardian','impact','accents','film'];
const drawing=modules.map(file=>fs.readFileSync(path.join(root,'src',file+'.js'),'utf8')).join('\n');
const template=fs.readFileSync(path.join(__dirname,'player.html'),'utf8');
const result=template.replace('{{DRAWING}}',()=>drawing).replace('{{AUDIO}}',()=>fs.readFileSync(audio).toString('base64'));
fs.writeFileSync(path.join(root,'index.html'),result);
console.log('Built self-contained index.html');