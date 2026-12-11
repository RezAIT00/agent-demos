const a=init(),logs=[];
function advance(to,from=0){for(let i=from;i<to;i++){input(a,i);tick(a)}}
advance(4800)
let spires=a.events.filter(e=>e.id.startsWith('spire')).map(e=>e.id)
if(spires.join()!=='spire0,spire1,spire2,spire3,spire4')throw Error("target bank")
let ramp=[]
for(let j=5200;j<5670;j+=5){
 const c=structuredClone(a),b=c.balls[0];c.events=[]
 for(let i=4800;i<j+960;i++){
 c.keys[1]=i>=j&&i<j+145;tick(c)
 if(!b.alive||c.events.some(e=>e.id==='stadium'))break
 }
 if(!c.events.some(e=>e.id==='stadium'))continue
 let contacts=c.events.filter(e=>e.id=='wire').length
 ramp.push({step:j,wires:contacts,mmFromCenter:abs(b.x-27),cost:abs(b.x-27)+contacts*10+abs(c.t-2.9875)*100})
}
advance(9692,4800)
const ret=[]
for(let j=9692;j<10220;j++){
 const c=structuredClone(a),b=c.balls[2];c.events=[]
 for(let i=9692;i<j+490&&b.alive&&!b.caught&&b.z>=615;i++){c.keys[1]=i>=j&&i<j+180;tick(c)}
 if(b.caught)ret.push({step:j,capture:c.t,lateralErrorMm:abs(b.x-cup[0])})
}
let sort=(a,b)=>a.cost-b.cost;ramp.sort(sort);ret.sort((a,b)=>a.lateralErrorMm-b.lateralErrorMm)
let selected={highway:ramp.find(q=>q.step===5355),return:ret.find(q=>q.step===10120)}
if(!selected.highway||!selected.return)throw Error('Chosen inputs failed to reproduce')
advance(10679,9692)
let b=a.balls[2];console.log(ramp.length,ret.length,selected,b.x,b.z)
fs.writeFileSync('pinball/search.json',JSON.stringify({selected,ramp,ret},null,2))
