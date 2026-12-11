// From project root: node tools/continuity/check.mjs [--json] [--csv]
import {writeFileSync} from 'node:fs';
import {probe,measureOutline} from './probe.mjs';
import {evaluate} from '../../src/film/index.js';
import {local} from '../../src/film/math.js';

const {film,hero,camera,run}=await probe();
const outline=measureOutline(hero);
const fps=60,N=48*fps,deg=180/Math.PI,W=1080,H=1350;
const round=n=>Number(n.toFixed(6)),frames=[];
const shotTimes=[];
const eventSpecs=[];
for (const [type,t0,seconds] of [['ice',.7],['impact',7.85],['lava',9.6],['explosion',19.4],
   ['reactor',37.1,[37.1,37.3,38.1,39,40]]]){
  const event=film.events.find(e=>e.type===type&&Math.abs(e.t0-t0)<.05);
  if(!event?.pos)throw Error('Check event timing for '+type+' at '+t0);
  for(const t of seconds??[event.t0]){
    const pos=typeof event.pos==='function'?event.pos(t):event.pos.clone();
    if(event.vel?.isVector3)pos.addScaledVector(event.vel,t-event.t0);
    eventSpecs.push([type,t,pos]);
  }
}
const errors=[];
function uv(point){
  const s=point.clone().project(camera);
  return {u:.5+.5*s.x,v:.5-.5*s.y,depth:s.z};
}
function frame(i){
  const t=i/fps;
  const passes=run(t);
  // The fold interleaves a pair of exposures at each offset. Evaluate
  // the dominant world at mid-shutter until the incoming world takes over.
  const mid=passes.length>>1;
  const c=passes[mid-(passes.length%2===0 && t<Math.round(t)?1:0)];
  if(!passes.every(row=>row.slice(0,16).concat(row.slice(18)).every(Number.isFinite)))throw Error('Non-finite frame '+i);
  const time=c[0];
  const {hero:h,camera:lens}=evaluate(time);
  const fov=c[8];
  // Return to the actual centre of the integration window, not its final bin.
  camera.position.fromArray(c,1);camera.quaternion.fromArray(c,4);camera.fov=fov;
  camera.projectionMatrix.fromArray(c,18);camera.updateMatrixWorld(true);
  hero.position.fromArray(c,9);hero.quaternion.fromArray(c,12);
  const set=hero.userData.set;
  set.wings(h.wings);set.bayDoors(h.doors??0);set.throttle(h.throttle);
  if(hero.position.distanceTo(h.pos)>1e-5||camera.position.distanceTo(lens.pos)>1e-5)errors.push('Evaluator / draw mismatch '+i);
  if(!c[16])errors.push('Hidden hero '+i);
  const a=uv(h.pos),b=uv(local(h,hero.userData.anchors.cockpit));
  const offset=camera.position.clone().sub(h.pos),range=offset.length();
  // At close range Film's lens frames the pilot, intentionally cropping airframe.
  const close=range<14,subject=close?b:a;
  const bounds=outline.bounds(camera);
  for(const [name,when,p] of eventSpecs)if(i===Math.round(when*fps)){
    const {u,v,depth}=uv(p);
    shotTimes.push({name,t:when,u,v,inSafePicture:u>=0&&u<=1&&v>=0&&v<=.88&&Math.abs(depth)<=1});
  }
  return {i,t,stamp:time,close,x:subject.u,y:subject.v,z:subject.depth,centreX:a.u,centreY:a.v,
    pilotX:b.u,pilotY:b.v,fov,range,altitude:h.pos.y,eyeAltitude:camera.position.y,...bounds,
    offset,eye:camera.position.clone(),pos:h.pos.clone(),view:camera.quaternion.clone(),rot:h.quat.clone(),passes};
}
function compare(a,b){
  const turn=deg*b.view.angleTo(a.view),pitch=deg*b.rot.angleTo(a.rot);
  return {turn,heroAngle:pitch,offsetDelta:b.offset.distanceTo(a.offset),
    heroTravel:b.pos.distanceTo(a.pos),eyeTravel:b.eye.distanceTo(a.eye),
    fovChange:Math.abs(b.fov-a.fov),relativeZoom:Math.abs(Math.log(b.range/a.range)),
    centrePixels:Math.hypot((b.centreX-a.centreX)*W,(b.centreY-a.centreY)*H),
    pilotPixels:Math.hypot((b.pilotX-a.pilotX)*W,(b.pilotY-a.pilotY)*H)};
}
for(let i=0;i<N;i++)frames.push(frame(i));
for(const f of frames){
  Object.assign(f,compare(frames[(f.i-1+N)%N],f));
  f.transition=[5,11,41].includes(f.t);
}
const stable=frames.filter(f=>!f.transition);
// Second differences catch velocity reversals, even when the two step lengths match.
const rates=[];
for(const f of frames.slice(1,-2)){
  const a=frames[f.i-1],b=frames[f.i+1];
  if(f.transition||b.transition)continue;
  const change=(p,q,r)=>q.clone().multiplyScalar(-2).add(p).add(r).length();
  const turnChange=a.view.clone().invert().multiply(f.view).angleTo(f.view.clone().invert().multiply(b.view))*deg;
  const pilotAccel=Math.hypot(W*(a.pilotX+b.pilotX-2*f.pilotX),H*(a.pilotY+b.pilotY-2*f.pilotY));
  const zoomChange=Math.abs(Math.log(b.range*a.range/(f.range*f.range)));
  rates.push({i:f.i,t:f.t,turnChange,pilotAccel,zoomChange,heroStepChange:change(a.pos,f.pos,b.pos)});
}
const ascent=frames.filter(f=>f.t>=20&&f.t<=27);
const extremum=(arr,key,sign=1)=>{
  const a=arr.reduce((a,b)=>sign*b[key]>sign*a[key]?b:a);
  return {frame:a.i,t:a.t,value:a[key]};
};
const peaks=(arr,keys)=>Object.fromEntries(keys.map(k=>[k,extremum(arr,k)]));
const windows=(arr,test)=>{
  const windows=[];
  for(const f of arr)if(test(f)){
    let last=windows.at(-1);
    if(last&&last[1]===f.i-1)last[1]=f.i;else windows.push([f.i,f.i]);
  }
  return windows.map(([a,b])=>[a/fps,b/fps]);
};
const output=frames.at(-1);
const loop={
  evaluator47_983vs0:{
    eye:evaluate(2879/60).camera.pos.distanceTo(evaluate(0).camera.pos),
    hero:evaluate(2879/60).hero.pos.distanceTo(evaluate(0).hero.pos)
  },
  lastDrawTime:output.stamp,
  identicalShutterPoses:JSON.stringify(output.passes)===JSON.stringify(frames[0].passes),
  penultimateToLast:compare(frames.at(-2),output),
  lastToFirst:compare(output,frames[0]),
  firstToNext:compare(frames[0],frames[1])
};
const replays=[];
for(let i=0;i<N;i++){
  const n=i*1211%N;
  if(JSON.stringify(run(n/fps))!==JSON.stringify(frames[n].passes))replays.push(n);
}
const checks={
  frameCount:N,shutterSamples:[...new Set(frames.map(f=>f.passes.length))],sourceVertices:outline.vertices,sampledVertices:outline.retained,
  replayMismatch:replays,errors,loop,
  subjectSafeRegions:{
    closePass:windows(frames,f=>f.close),
    heroOrPilotOffscreen:windows(frames,f=>f.x<0||f.x>1||f.y<0||f.y>1||Math.abs(f.z)>1),
    heroOrPilotBelowTwoThirds:windows(frames,f=>f.y>2/3),
    centreBelowTwoThirds:windows(frames,f=>f.centreY>2/3),
    pilotBelowTwoThirds:windows(frames,f=>f.pilotY>2/3),
    pilotOffscreen:windows(frames,f=>f.pilotX<0||f.pilotX>1||f.pilotY<0||f.pilotY>1),
    lowAirframe:windows(frames,f=>!f.close&&f.bottom>.88),
    croppedAirframe:windows(frames,f=>!f.close&&(f.left<0||f.right>1||f.top<0||f.bottom>1||f.behind)),
    largestBottomOutsideReturnCloseup:extremum(frames.filter(f=>f.t<42.6||f.t>45.4),'bottom'),
    smallestView:extremum(frames.map(f=>({...f,span:Math.max(W*(f.right-f.left),H*(f.bottom-f.top))})),'span',-1)
  },
  nonFoldPeaks:peaks(stable,['turn','heroAngle','centrePixels','pilotPixels','relativeZoom','fovChange']),
  nonFoldAccelerationPeaks:peaks(rates,['turnChange','pilotAccel','zoomChange','heroStepChange']),
  possibleJolts:windows(rates,f=>f.turnChange>1||f.pilotAccel>24||f.zoomChange>.05),
  fastView:windows(stable,f=>f.turn>3),
  fastZoom:windows(stable,f=>f.relativeZoom>.1),
  ascent:{
    checkpoints:[20,21.37,22.88,23.98,24.27,25.4,25.8,26.42,27].map(t=>[t,evaluate(t).hero.pos.y]),
    negativeClimb:windows(ascent,f=>f.i>1200&&f.altitude<frames[f.i-1].altitude-1e-3),
    extrema:peaks(ascent,['turn','heroAngle','centrePixels','pilotPixels','relativeZoom','bottom']),
    joins:[1200,1620].map(i=>({t:i/fps,before:compare(frames[i-1],frames[i]),after:compare(frames[i],frames[i+1])}))
  },
  eventProjections:shotTimes
};
const text=JSON.stringify(checks,(_,value)=>typeof value==='number'?round(value):value,2);
if(process.argv.includes('--json'))writeFileSync(new URL('report.json',import.meta.url),text+'\n');
if(process.argv.includes('--csv')){
  const columns=Object.keys(frames[0]).filter(k=>['boolean','number'].includes(typeof frames[0][k]));
  const rows=frames.map(f=>columns.map(k=>typeof f[k]==='number'?round(f[k]):+f[k]).join(','));
  writeFileSync(new URL('frames.csv',import.meta.url),[columns.join(','),...rows,''].join('\n'));
}
console.log(text);
film.dispose();
if(replays.length||errors.length||!loop.identicalShutterPoses||checks.subjectSafeRegions.heroOrPilotOffscreen.length||
   checks.subjectSafeRegions.heroOrPilotBelowTwoThirds.length||checks.ascent.negativeClimb.length||
   checks.ascent.extrema.turn.value>5||checks.possibleJolts.length||checks.eventProjections.some(e=>!e.inSafePicture))process.exitCode=1;