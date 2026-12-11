const fs=require('fs');
const read=p=>fs.readFileSync(p,'utf8');
const suppressed=[],skirt=[],ledger=JSON.parse(read('pinball/hits.json'));
let code=read('parts/game.js')
.replace("if(-vn>58)logHit(a,b,id,-vn);","if(-vn>58)logHit(a,b,id,-vn);else suppressed.push({t:a.t,id,ball:a.balls.indexOf(b),speed:-vn,reason:'low speed'});")
.replace("if(a.t-(b.prior[id]??-1)<.016)return;","if(a.t-(b.prior[id]??-1)<.016){suppressed.push({t:a.t,id,ball:a.balls.indexOf(b),speed:energy,reason:'debounce'});return}")
.replace('b.fire=a.t+.018;b.tower=j;', "skirt.push({t:a.t,id:'crown'+j,ball:a.balls.indexOf(b)});b.fire=a.t+.018;b.tower=j;");
eval(code+'\n'+read('parts/play.js')+'\n('+function(){
 const classify=id=>/^(arch[0-2]|highway|drain)$/.test(id)?'switch':/^(eject|relay|hangar|launch)$/.test(id)?'release':'contact';
 const events=hits.map((e,i)=>{
 const a=ledger[i];if(a.frame!==e.frame||a.midi!==e.note||a.element!==e.id||Math.abs(a.gameTime-e.t)>1e-6)throw Error('Run mismatch at '+i);
 let t=e.t;
 if(e.id.startsWith('crown'))t=skirt.find(k=>k.id===e.id&&k.ball===e.i&&Math.abs(e.t-k.t-.018)<.00001).t;
 return {type:classify(e.id),element:e.id,frame:e.frame,sourceTime:film(t),voiceFrameTime:e.frame/60,voiceMinusInitialContactMs:1000*(e.frame/60-film(t)),voiceMinusEventMs:a.offsetMs}
 });
 const extra=suppressed.filter(v=>v.t>=lo-1e-8&&v.t<hi-1e-8).map(v=>({...v,filmTime:film(v.t)}));
 const metrics=key=>{let h=events.filter(x=>x.type===key);return {count:h.length,onTime:h.filter(x=>abs(x.voiceMinusEventMs)<=1000/60).length,largestErrorMs:max(...h.map(x=>abs(x.voiceMinusEventMs))),initialContactOnTime:h.filter(x=>abs(x.voiceMinusInitialContactMs)<=1000/60).length,largestInitialOffsetMs:max(...h.map(x=>abs(x.voiceMinusInitialContactMs)))}};
 const summary={contacts:metrics('contact'),switches:metrics('switch'),releases:metrics('release'),quietSolverSteps:extra.filter(x=>x.reason==='low speed').length,debouncedSteps:extra.filter(x=>x.reason==='debounce').length};
 console.log(summary);
 fs.writeFileSync('pinball/contact-audit.json',JSON.stringify({summary,method:'The reference is the firing ring for a pop bumper. Initial contact uses the first skirt touch instead. Low-speed and debounced solver steps include resting contact, not necessarily new collision episodes. Suppressed speeds are in mm/s.',events,suppressed:extra},null,2));
}.toString()+')()');
