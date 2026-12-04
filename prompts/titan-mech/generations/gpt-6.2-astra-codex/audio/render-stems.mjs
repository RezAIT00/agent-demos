import {spawnSync} from 'node:child_process';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import fs from 'node:fs';
const dest=path.dirname(fileURLToPath(import.meta.url));
const studio='<lumina-sfx>';
export const palette=[
 ['air','truck-air-brake-release','--pitchShift=-4 --space outdoor_open --wetness 0.20'],
 ['wrench','ratchet-at-workbench-short-tightening-stroke','--speed 1.38 --pitchShift=-2'],
 ['welder','electrical-arc-loop','--pitchShift=-4 --space hallway --wetness 0.18'],
 ['gravel','stone-cairn-debris-shifted-under-load','--pitchShift=-4 --space outdoor_open --wetness 0.16'],
 ['cable','overloaded-cable-loop','--pitchShift=-6 --space hallway --wetness 0.22'],
 ['hoist','mobile-crane-hydraulic-tension-hold-loop','--pitchShift=-5 --space hallway --wetness 0.30'],
 ['steel','heavy-metal-door-slam','--pitchShift=-9 --size 0.88 --space hallway --wetness 0.34'],
 ['latch','heavy-cabinet-closes-on-a-latch','--pitchShift=-5 --space hallway --wetness 0.20'],
 ['servo','soft-servo-work-arm-connects','--pitchShift=-7 --size 0.8'],
 ['arc','beam-cutter-strike','--pitchShift=-3 --space hallway --wetness 0.30'],
 ['vent','capacitor-bleed-valve-open','--pitchShift=-5 --size 0.8'],
 ['chain','chain-rattle-short','--pitchShift=-5 --speed 0.84'],
 ['rock','rock-pile-impact','--pitchShift=-7 --size 0.87 --space outdoor_open --wetness 0.18'],
 ['thump','deep-quarry-explosion-rock-slap','--pitchShift=-6 --size 0.9 --space outdoor_open --wetness 0.22'],
 ['sub','distant-blast-roll','--pitchShift=-7 --distance 0.38'],
 ['hull','jet-interior-takeoff-rumble','--pitchShift=-4 --distance 0.16'],
 ['tick','cockpit-headset-switch-and-cup-shift','--distance 0.12'],
 ['warn','garage-door-ajar-panel-chime','--pitchShift=-4 --distance 0.23'],
 ['wind','draft-across-an-empty-station-platform-sustained-current-loop','--pitchShift=-4 --distance 0.18'],
 ['ratchet','tractor-hydraulic-lift-lowering','--speed 1.35 --pitchShift=-4']
];
const receipt=[];
for(const [name,id,options] of palette){
 let success=false;
 for(const opt of [options,'']){
  const argv=['scripts/remix.mjs',id,'--id',name,...opt.split(' ').filter(Boolean),'--format','wav','--dest',dest];
  const p=spawnSync(process.execPath,argv,{cwd:studio,encoding:'utf8'});
  if(p.status===0){receipt.push({name,id,argv});success=true;break;}
 }
 console.log(name,success);
}
fs.writeFileSync(path.join(dest,'render-commands.json'),JSON.stringify(receipt,null,2));

