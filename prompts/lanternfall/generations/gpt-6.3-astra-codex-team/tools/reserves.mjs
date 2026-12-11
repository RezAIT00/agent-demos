import {reserves} from '../src/stubs/reserves.js';
import {createWarden} from '../src/warden/index.js';
import {createHollow} from '../src/hollow/index.js';
import {evaluate,capitals} from '../src/film/flight.js';
import {groupPath} from '../src/film/wings/index.js';
import {buildEvents} from '../src/film/events.js';
import {Box3,Sphere,Scene,PerspectiveCamera} from 'three';
import assert from 'node:assert/strict';
const services={scenes:{near:new Scene()},modules:{warden:await createWarden({}),hollow:await createHollow({})}};
const film={actors:{update(){}}};
reserves(services,film);
const cam=new PerspectiveCamera(50,.8,.058,2e7);
const {flights}=buildEvents({});
const result=film.actors.reserves.map(o=>{
 let instances=0;
 o.visible=true;o.traverseVisible(q=>{if(q.isInstancedMesh)instances+=q.count});
 o.visible=false;
 assert.ok(instances>=20000);
 const radius=new Box3().setFromObject(o).getBoundingSphere(new Sphere()).radius;
 return {name:o.name,instances,radius,closest:{},centresInFrame:0,intervals:[]};
});
for(let i=0;i<2880;i++){
 const t=i/60,shot=evaluate(t);
 film.actors.update(t,shot);
 if(t<24.25||t>=41){assert.ok(film.actors.reserves.every(o=>!o.visible));continue}
 const p=capitals(t,shot),c=shot.camera;
 cam.position.copy(c.pos);cam.up.copy(c.up);cam.lookAt(c.target);cam.fov=c.fov;cam.updateProjectionMatrix();cam.updateMatrixWorld(true);
 const bodies=[['camera',cam.position,1],['hero',shot.hero.pos,11],['flagship',p.flagship.pos,1500],['carrier',p.carrier.pos,900]];
 for(const escort of [...p.frigates,...p.escorts])bodies.push(['picket',escort.pos,320]);
 for(const [n,side,k] of [[52,1,0],[44,-1,0],[44,1,84]]) for(let j=0;j<n;j++){
  const q=groupPath(k+j,t,side,false); if(q.show)bodies.push(['swarm',q.pos,15]);
 }
 for(const m of flights)if(t>=m.t0&&t<m.t0+m.duration)bodies.push(['missiles',m.motion(t).pos,3]);
 film.actors.reserves.forEach((s,k)=>{
  assert.ok(s.visible);
  const r=result[k];
  for(const [what,x,radius] of bodies){
    const margin=x.distanceTo(s.position)-radius-r.radius;
    if(!r.closest[what]||r.closest[what].margin>margin)r.closest[what]={margin,t};
  }
  const loc=s.position.clone().project(cam);
  if(Math.abs(loc.x)<=1&&Math.abs(loc.y)<=1&&Math.abs(loc.z)<=1){
   r.centresInFrame++;
   if(r.intervals.at(-1)?.[1]===i-1)r.intervals.at(-1)[1]=i;
   else r.intervals.push([i,i]);
  }
 });
}
for(const item of result)item.intervals=item.intervals.map(pair=>pair.map(i=>i/60));
console.log(JSON.stringify(result,(_,n)=>typeof n==='number'?+n.toFixed(3):n,2));
for(const item of result){
 assert.ok(item.centresInFrame>30);
 assert.ok(Object.values(item.closest).every(c=>c.margin>0));
}
