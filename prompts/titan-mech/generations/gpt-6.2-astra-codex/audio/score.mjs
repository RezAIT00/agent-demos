import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const dir=path.dirname(fileURLToPath(import.meta.url)),root=path.dirname(dir);
const receipt=JSON.parse(fs.readFileSync(path.join(dir,'render-commands.json'),'utf8'));
const cues=[];
function cue(visual,arrival,name,event,gain,pan=0,opts={}){cues.push({visual,arrival,name,event,gain,pan,dur:1,rate:1,trim:0,lp:16000,hp:22,fade:.055,...opts});}
cue(0,0,'hoist','Overhead winches under load',.60,-.20,{dur:4.73,lp:4300,fade:.44});
cue(0,0,'cable','Cable tension above the dock listener',.35,.28,{dur:2.21,trim:1.48,lp:3500,fade:.34});
cue(0,0,'welder','Live welding arc on the far foot',.42,-.53,{dur:.42,trim:.55,hp:250,lp:5800,fade:.13});
cue(.40,.433,'steel','Near forefoot seats on the deck',1.27,.22,{dur:1.06,trim:.023,lp:13500});
cue(.40,.448,'sub','Mass transmitted through the wet steel deck',.55,.1,{dur:1.15,lp:123,fade:.40});
cue(.40,.48,'chain','Near crane sling unloads',.37,.36,{dur:.72,trim:.12});
cue(.72,.771,'steel','Far foot seats',.79,-.34,{dur:1.03,trim:.026,rate:.87,lp:6900});
cue(.72,.80,'air','Air escaping from the foot coupler',.36,-.34,{dur:.69,trim:.04,hp:240,fade:.15});
cue(1.03,1.065,'servo','Tarsal carriers descend',.67,-.14,{dur:.73,rate:.85,lp:6500});
cue(1.35,1.40,'latch','Port hock lock closes',.85,-.28,{dur:.55,trim:.34});
cue(1.35,1.426,'arc','Port coupling spark shower',.54,-.29,{dur:.42,hp:280,lp:10000});
cue(1.55,1.60,'steel','Starboard strut seats',.60,.26,{dur:.77,trim:.031,rate:1.12});
cue(1.55,1.636,'wrench','Joint retention bolts torque down',.50,.28,{dur:.44,trim:.055,rate:1.1,hp:200});
cue(1.90,1.94,'ratchet','Pelvis platform hydraulic lock',.69,.06,{dur:.63,rate:.89});
cue(2.14,2.20,'steel','Pelvis settles between hip trunnions',.91,-.07,{dur:.87,trim:.024,rate:.83,lp:8900});
cue(2.14,2.235,'arc','Pelvis pins throw sparks',.38,-.11,{dur:.38,rate:1.08,hp:510});
cue(2.34,2.39,'cable','Torso drum pays out',.37,.14,{dur:.63,trim:4.09,lp:4500,fade:.18});
cue(3.00,3.058,'steel','Torso bears down on the waist collar',1.26,.02,{dur:1.16,trim:.024,rate:.79,lp:13200});
cue(3.00,3.078,'sub','Torso seating resonance',.56,.02,{dur:.91,lp:210,fade:.33});
cue(3.00,3.05,'welder','Chest collar connection flares',.66,-.09,{dur:.48,trim:.44,hp:400,fade:.14});
cue(3.13,3.185,'latch','First locking clamp',.70,-.29,{dur:.42,trim:.34,rate:1.18});
cue(3.21,3.263,'wrench','Opposite locking jaw runs home',.81,.28,{dur:.44,trim:.045,rate:1.14});
cue(3.36,3.40,'air','Collar discharges pressure',.48,.02,{dur:.78,lp:6900,fade:.21});
cue(3.70,3.77,'steel','Port arm carriage reaches the socket',.93,-.44,{dur:.73,trim:.035,rate:1.09,lp:7400});
cue(3.70,3.80,'chain','Port arm sling releases',.44,-.49,{dur:.50,trim:.1,lp:8500});
cue(4.02,4.075,'steel','Starboard arm engages',1.03,.42,{dur:.82,trim:.025,rate:.94,lp:10200});
cue(4.02,4.10,'arc','Starboard contact spark',.46,.44,{dur:.38,rate:1.14});
cue(4.20,4.24,'servo','Sensor head lowers',.52,.04,{dur:.40,rate:1.05});
cue(4.47,4.525,'latch','Head lock seats as the visor powers on',.91,.01,{dur:.47,trim:.32,rate:.91});
cue(4.47,4.56,'vent','Cooling stack valves open',.53,-.08,{dur:.70,trim:.055});
cue(5.01,5.035,'ratchet','Door interlocks release',.68,.23,{dur:.48,rate:.88});
cue(5.01,5.045,'hoist','Powered dock doors travel apart',1.05,.14,{dur:1.29,trim:.53,rate:.71,lp:5500,fade:.18});
cue(5.01,5.08,'chain','Door rail links and sheave',.59,-.30,{dur:1.17,rate:.78});
cue(5.10,5.13,'wind','Ash wind enters the doorway',.63,0,{dur:5.86,trim:.69,lp:7800,fade:.08});
cue(6.34,6.405,'steel','Door carriages meet their stops',.48,.50,{dur:.60,rate:.86,lp:4100});
const steps=[
 [6.10,25,-.32,.80],[7.10,10,.28,1.48],[8.10,63,.12,.77],[9.10,67,-.12,.75],
 [10.10,62,.20,.80],[11.10,4,.06,.61],[12.10,4,-.07,.66],[13.10,141,.04,.50]];
steps.forEach(([t,d,pan,vol],i)=>{
 const cockpit=t>11&&t<13,wide=t>13,delay=d/343,arrival=t+delay,landing=(i%2?'Starboard':'Port')+' foot plant';
 cue(t,arrival,'thump',landing+(cockpit?' heard through the hull':wide?' heard from the ridge camera':''),vol,pan,{dur:wide?1.48:cockpit?.82:1.21,trim:.021,rate:[.91,.81,1.04,.88,.97,.86,.91,.82][i],lp:cockpit?410:wide?1560:d>45?3550:10500,fade:.25});
 cue(t,arrival+.020,'sub','Low ground and air pressure arrival',vol*(wide?.93:.66),pan*.44,{dur:wide?1.48:1.07,rate:.88+i*.012,lp:wide?175:138,fade:.32});
 if(!cockpit){
  cue(t,arrival+.008,'rock','Basalt fractures under the toes',vol*.74,pan+.05,{dur:.48,rate:.90+(i%3)*.097,lp:wide?2400:d>45?5300:13700});
  cue(t+.24,arrival+.24,'gravel','Ejected basalt scatters and bounces',vol*.67,pan-.09,{dur:wide?1.04:.91,trim:.03*(i%3),rate:.86+.07*(i%3),lp:wide?1850:d>45?4650:10800,fade:.21});
  cue(t+.24,arrival+.21,'chain','Suspension and cable aftershock',vol*.29,pan*.6,{dur:.57,trim:.16,rate:.85+(i%3)*.07,lp:wide?1350:5300});
 }else cue(t,arrival+.03,'latch','Muted structure-borne console rattle',.26,pan,{dur:.42,trim:.33,lp:1280});
 if(t<12.2)cue(t-.32,t-.32+(cockpit?.008:delay),'servo','Leg drive loads before contact',cockpit?.26:.40,pan,{dur:.46,rate:.83+i*.027,lp:cockpit?1150:4300,fade:.11});
});
cue(11,11,'hull','Camera crosses into the pressurized cockpit',.97,0,{dur:2.02,trim:1.89,lp:2350,hp:33,fade:.065});
cue(11.22,11.22,'tick','Instrument relay at the first weight transfer',.37,.39,{dur:.44,trim:.07,hp:418,lp:5900});
cue(11.75,11.75,'warn','Load annunciator pulse',.42,-.27,{dur:.59,trim:.014,lp:5300});
cue(12.22,12.22,'tick','Second load relay',.34,.32,{dur:.34,trim:.08,rate:1.11,hp:440,lp:5900});
cue(13,13,'wind','Open-air ridge perspective',.94,-.10,{dur:2.0,trim:3.64,lp:5500,fade:.16});
cue(13.25,13.66,'air','Twin stack purge reaches the distant listener',.62,.04,{dur:1.30,trim:.042,rate:.83,hp:125,lp:2100,fade:.20});
cues.sort((a,b)=>a.arrival-b.arrival);
const inputs=receipt.filter(r=>cues.some(c=>c.name===r.name));
const filters=[],tags=[];
const fmt=n=>Number(n.toFixed(5)).toString();
for(let i=0;i<inputs.length;i++){const r=inputs[i],indexes=cues.map((c,k)=>c.name===r.name?k:-1).filter(k=>k>=0);let base='['+i+':a]aresample=48000,aformat=channel_layouts=mono';if(indexes.length>1)base+=',asplit='+indexes.length;filters.push(base+indexes.map(k=>'[src'+k+']').join(''))}
for(let i=0;i<cues.length;i++){
 const c=cues[i],gainL=c.gain*Math.sqrt((1-c.pan)/2),gainR=c.gain*Math.sqrt((1+c.pan)/2);let raw=c.name==='hoist'&&c.dur>3.4?',aloop=loop=1:size=163200':'';
 const renderDur=Math.min(c.dur,15-c.arrival);
 filters.push('[src'+i+']atrim=start='+fmt(c.trim)+',asetpts=PTS-STARTPTS'+raw+',asetrate='+Math.round(48000*c.rate)+',aresample=48000,apad=whole_len='+Math.round(renderDur*48000)+',atrim=end_sample='+Math.round(renderDur*48000)+',highpass=f='+c.hp+',lowpass=f='+c.lp+',afade=t=in:d=.002,afade=t=out:st='+fmt(Math.max(.001,renderDur-c.fade))+':d='+fmt(c.fade)+',pan=stereo|c0='+fmt(gainL)+'*c0|c1='+fmt(gainR)+'*c0,adelay='+Math.round(c.arrival*48000)+'S:all=1[c'+i+']');
 tags.push('[c'+i+']');
}
filters.push(tags.join('')+'amix=inputs='+cues.length+':normalize=0:dropout_transition=0,apad=whole_len=720000,atrim=end_sample=720000,asetpts=N/SR/TB,afade=t=out:st=14.87:d=0.13[out]');
const graph=filters.join(';\n').replaceAll('d=.002','d=0.002');
fs.writeFileSync(path.join(dir,'cue-mix.ffgraph'),graph);
function ff(args){let p=spawnSync('ffmpeg',args,{cwd:root,encoding:'utf8',maxBuffer:8000000,windowsHide:true});if(p.status!==0)throw Error(p.stderr);return p.stderr;}
const mixArgs=['-hide_banner','-y',...inputs.flatMap(r=>['-i','audio/'+r.name+'.wav']),'-filter_complex_threads','2','-/filter_complex','audio/cue-mix.ffgraph','-map','[out]','-t','15','-fs','6400000','-c:a','pcm_f32le','audio/premix.wav'];
ff(mixArgs);
const measure=ff(['-hide_banner','-i','audio/premix.wav','-af','loudnorm=I=-16:TP=-1.7:LRA=11:print_format=json','-f','null','-']);
const ln=JSON.parse(measure.slice(measure.lastIndexOf('{'),measure.lastIndexOf('}')+1));const filter='loudnorm=I=-16:TP=-1.7:LRA=11:measured_I='+ln.input_i+':measured_TP='+ln.input_tp+':measured_LRA='+ln.input_lra+':measured_thresh='+ln.input_thresh+':offset='+ln.target_offset+':linear=true:print_format=json';
const normArgs=['-hide_banner','-y','-i','audio/premix.wav','-af',filter+',aresample=48000,atrim=end_sample=720000','-c:a','pcm_s24le','audio/final-mix.wav'];console.log(ff(normArgs).split('Parsed_loudnorm').at(-1));
const q=s=>s.includes(' ')?'"'+s+'"':s;
const command=r=>'node '+r.argv.map(q).join(' ');
const table=cues.map(c=>{let r=receipt.find(r=>r.name===c.name);return '| '+c.visual.toFixed(3)+' | '+c.arrival.toFixed(3)+' | '+c.event+' | '+r.id+' | '+r.name+' |'}).join('\n');
fs.writeFileSync(path.join(dir,'cue-sheet.md'),'# Talus sound cue sheet\n\nTimes are seconds on the 60 fps picture clock. Exterior contacts use the distance from the camera at the instant of contact, with air travel at 343 m/s. The cockpit uses a short structure-borne path. The low-frequency pressure layer follows the first fracture. Each render key points to its exact studio command below.\n\n| Picture | Sound onset | On-screen event and perspective | Lumina ID | Render key |\n|---:|---:|---|---|---|\n'+table+'\n\n## Original Lumina renders\n\nRun from the Lumina SFX checkout.\n\n'+inputs.map(r=>'### '+r.name+'\n\n\`\`\`powershell\n'+command(r)+'\n\`\`\`').join('\n\n')+'\n\n## Mix and mastering\n\nThe FFmpeg graph retains each source trim, speed, filter, pan, gain, delay and fade. Run the following commands in the film directory.\n\n\`\`\`powershell\nffmpeg '+mixArgs.map(q).join(' ')+'\nffmpeg '+normArgs.map(q).join(' ')+'\n\`\`\`\n');
fs.writeFileSync(path.join(dir,'cue-timing.json'),JSON.stringify(cues,null,2));console.log(cues.length+' timed layers from '+inputs.length+' masters');

