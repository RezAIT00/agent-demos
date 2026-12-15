const A=(...a)=>H(...a).toArray();
let path=[
[0,[-125,-128,-36],[-25,-11,37],77,0],
[1.8,[-113,-111,-21],[-18,-6,26],74,-2],
[3.17,[-77,-73,-8],[13,-14,5],82,-4],
[4.53,A(-20,-51,-29),A(8,-50,-35),76,0],
[6.8,A(12,-51.19,-31.4),A(23,-51.6,-37),74,2],
[8.4,A(38,-50.22,-30),A(56,-51,-37),78,0],
[10,A(66,-51.15,-31),A(75,-51.6,-37),72,-4],
[12.11,A(92,-50.87,-30),A(112,-50,-32),76,0],
[12.55,A(101,-51,-30.5),A(113,-45,-19),78,1],
[12.95,A(103,-49,-26),[83,-20,46],82,2],
[13.21,A(103,-42,-15),[79,-12,60],81,3],
[13.68,[102,-19,8],[68,8,82],77,4],
[14.38,A(111,18.5,46),A(97,20,53),80,0],
[14.9,A(100,17.92,49.4),A(91,19.46,52.5),76,1],
[18.33,A(90,17.95,49.45),A(84,19.36,52.7),74,-2],
[18.94,A(85,19.5,49.2),[62,7,81],78,-4],
[20.01,[79,2,62],[60,6,94],65,-6],
[20.68,[84,6,51],[55,4,83],82,-4],
[21.44,[36,35,34],[-37,101,56],85,0],
[22.09,A(14,150.8,-23),A(-8,151.35,-25),76,0],
[22.75,A(-4,151.63,-24.8),A(-20,151.4,-25),75,0],
[25.11,A(-32,151.42,-25),A(-45,152.6,-23),78,-2],
[25.64,A(-53,155,-23),[-62,126,72],90,6],
[26.27,[-67,233,47],[-19,138,39],88,6],
[26.93,[-58,155,40],[-41,4,23],83,2],
[27.4,[-73,84,35],[-61,28,69],82,1],
[28,[-65,29,56],[-60,17,88],88,-1],
[28.5,[-63,18,72],[-60,15,108],92,0],
[29,[-65,14,109],[0,38,163],83,0],
[30,[-48,-65,317],[0,19,132],58,0],
[31.3,[-166,-157,647],[0,32,82],54,0],
[33,[-304,-135,1105],[0,9,3],44,2],
[34.6,[48,-39,1220],[0,33,0],43,0],
[35.8,[330,44,1029],[0,44,22],46,-3],
[36.6,[364,90,468],[49,24,95],57,-3],
[37.4,[95,27,188],[65,3,56],69,0],
[38,[68,2,91],[64,1,17],84,0],
[38.25,[67,1,66],[50,-7,-9],82,0],
[38.8,[28,-36,6],[-36,-54,-47],82,1],
[39.35,[-93,-79,-19],[-34,-22,22],85,1],
[39.85,[-126,-129,-37],[-25,-11,37],77,.1],
[40,[-125,-128,-36],[-25,-11,37],77,0]];
function interpolate(t){
 let i=clamp(path.findIndex(r=>r[0]>t)-1,0,path.length-2),[a,b,c,d]=[-1,0,1,2].map(n=>path[clamp(i+n,0,path.length-1)]),dt=c[0]-b[0],u=(t-b[0])/dt;
 function val(k){let B=b.flat()[k],C=c.flat()[k],da=(C-a.flat()[k])/(c[0]-a[0]),db=(d.flat()[k]-B)/(d[0]-b[0]);if(k<4){let m=abs(C-B)/dt;da=clamp(da,-m*2,m*2);db=clamp(db,-m*2,m*2);if((C-B)*da<0)da=0;if((C-B)*db<0)db=0}return mix(B,C,u*u*(3-2*u))+dt*u*(1-u)*(da*(1-u)-db*u)}
 return [V(val(1),val(2),val(3)),V(val(4),val(5),val(6)),val(7),val(8)]
}
const aimKeys=path.map(([t,p,a,f,b])=>{
 let rot=mix(1.4,lean,smooth(1.3,5,t)*smooth(39.91,39.05,t));
 let m=new T.Matrix4().lookAt(V(...p),V(...a),V(0,cos(rot),sin(rot)));
 return new T.Quaternion().setFromRotationMatrix(m).multiply(new T.Quaternion().setFromAxisAngle(Z,b*PI/180))
});
for(let i=1;i<aimKeys.length;i++)if(aimKeys[i-1].dot(aimKeys[i])<0){let q=aimKeys[i];q.set(-q.x,-q.y,-q.z,-q.w)}
function orientation(t){
 let j=clamp(path.findIndex(k=>k[0]>t)-1,0,path.length-2);
 let [a,b,c,d]=[-1,0,1,2].map(i=>clamp(j+i,0,path.length-1));
 let duration=path[c][0]-path[b][0],u=(t-path[b][0])/duration;
 const scalar=k=>{let A=aimKeys[a][k],B=aimKeys[b][k],C=aimKeys[c][k],D=aimKeys[d][k];
 let da=(C-A)/(path[c][0]-path[a][0]),db=(D-B)/(path[d][0]-path[b][0]);
 return mix(B,C,u*u*(3-2*u))+duration*u*(1-u)*(da*(1-u)-db*u)};
 return new T.Quaternion(...['x','y','z','w'].map(scalar)).normalize()
}
window.survey=(v)=>{path[0]=v};
function pose(t,explore=false){
 let [p,a,fov,bank]=interpolate(t);
 if(!explore){
 cam.position.copy(p);cam.fov=fov;let rot=path[0][5]??mix(1.4,lean,smooth(1.3,5,t)*smooth(39.91,39.05,t));cam.up.set(0,cos(rot),sin(rot));cam.lookAt(a);cam.rotateZ(bank*PI/180);cam.quaternion.slerp(orientation(t),max(smooth(11.6,12.11,t)*smooth(13.35,13.2,t),smooth(21.71,22.09,t)*smooth(27.4,26.93,t),smooth(37.6,38,t)));cam.updateProjectionMatrix()}
 let ext=smooth(28.44,28.73,t)*smooth(38.19,38.029,t);
 uniforms.ext.value=ext;uniforms.sky.value=.5-.5*cos(t*TAU/20);uniforms.day.value=.5-.5*cos(t*TAU/40);
 uniforms.tm.value=t;uniforms.focus.value=p.distanceTo(a);let focal=18/Math.tan(fov*PI/360),s=p.distanceTo(a),fstop=mix(14,5.6,smooth(110,780,s));
 uniforms.aperture.value=focal*focal/(72*fstop*max(1,mix(1000,1,ext)*s-focal));
 performance(t);pavement(t)
}
flush();window.stats=()=>renderer.info.render;
window.resize=size;
function renderAt(t){t=t>=2399/60?0:(t+40)%40;if(sim&&canvas.width>=1024)draw(t);else{pose(t);draw()}}
window.renderAt=renderAt;window.renderAudio=async()=>wave(renderAudio());window.notes=notes;
size(sim?Number(new URLSearchParams(location.search).get('w')||1620):1080);
shadows();innerMat.copy(uniforms.shadowMat.value);renderAt(0);
await renderer.compileAsync(scene,cam);renderAt(0);
if(!sim)await preparePlayer();
document.getElementById('wait').hidden=true;
window.finish(true);
