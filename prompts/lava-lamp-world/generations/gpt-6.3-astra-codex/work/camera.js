// Cinematic spline. Positions and eye lines in the reference frame of each island.
const track=[
[0,'m',[.824,4.48,9.88],[0,-.96,1.15],57,-.053],
[.77,'m',[.55,3.32,7.81],[0,-.54,.27],56,-.02],
[1.65,'m',[.08,1.36,4.44],[-.27,-.29,.04],62,.03],
[2.35,'m',[.07,.39,1.85],[.03,.036,.04],64,.065],
[3.44,'m',[-.05,.664,1.38],[.5,-.15,-.271],65,.052],
[4.09,'m',[-.39,2.18,3.21],[.7,-.22,-.56],64,-.022],
[4.39,'m',[-1.2,5.86,10.71],[.19,-.6,.04],67,-.055],
[4.89,'m',[-3.3,15.5,29],[.73,-4.5,.9],67,-.079],
[5.21,'m',[-1.3,20.4,14],[0,-5.,-9],68,-.031],
[5.59,2,[1.4,12.4,15.1],[.4,.6,-.2],61,.07],
[5.93,2,[.29,2.65,9.2],[0,.58,.2],63,.036],
[6.93,2,[.04,.91,5.42],[.02,.53,2.2],63,-.02],
[8.24,2,[-.31,.68,2.8],[.33,.53,.28],69,-.042],
[9.57,2,[.07,.98,.2],[-.15,.64,-3.5],68,.03],
[10.54,2,[.067,.82,-3.89],[.11,.38,-6.65],72,.085],
[11.27,2,[.08,1.73,-7.81],[.017,-.4,-12.72],67,.08],
[11.65,2,[.28,5.6,-13.9],[3.7,-18.,-18.42],78,.072],
[12.09,'w',[14,17,-46],[38,2,-36],79,-.058],
[12.52,'w',[43,14,-17],[34,2,6],73,.01],
[12.94,'w',[39,15,30],[7,4,9],71,-.097],
[13.41,'b',[8.1,6.47,18.8],[.24,.12,-.08],72,-.063],
[13.89,'b',[1.99,1.7,4.76],[-1.45,.18,.02],65,-.043],
[14.68,'b',[.77,.79,3.09],[-1.49,.04,.02],59,-.022],
[15.73,'b',[-2.53,.88,2.67],[.13,-.14,0],63,.063],
[16.53,'b',[-1.62,.183,.73],[.52,-.155,-.1],66,.06],
[17.37,'b',[.45,.231,.706],[2.0,-.15,0],65,.017],
[18.06,'b',[.35,1.09,3.79],[.12,-.54,.01],69,-.05],
[18.61,'b',[-.63,.65,10.15],[-.53,-1.97,.17],68,-.062],
[19.15,'b',[-2.44,1.23,19.4],[-1.21,-4.24,0],72,-.009],
[19.64,3,[9.18,6.71,12.4],[2.3,.12,.51],66,.053],
[19.97,3,[1.22,4.1,9.36],[.51,.99,2.22],62,.041],
[20.72,3,[.18,2.2,8.32],[.01,.79,2.21],61,.014],
[22.13,3,[.04,1.28,7.01],[0,.49,1.8],65,-.02],
[23.2,3,[-.12,.79,4.17],[.15,.61,.88],68,-.047],
[24.3,3,[.25,.628,2.16],[-.31,.49,-.3],66,-.01],
[25.16,3,[.09,.855,-.52],[-.1,.99,-3.33],69,.045],
[26.03,3,[-.16,1.26,-1.92],[.09,1.51,-6.21],69,.063],
[27.26,3,[-.44,1.91,-1.13],[.3,1.32,-5.46],68,.021],
[28.26,3,[-.56,2.62,2.21],[.4,.64,-1.97],66,.004],
[28.84,3,[-.76,3.82,6.47],[.063,.52,-1.57],71,-.034],
[29.72,'w',[-12,226,42],[-1,177,-1],90,-.082],
[30.93,'w',[-17,186,65],[0,131,0],103,-.084],
[32.15,'w',[-22,146,97],[0,116,0],101,-.05],
[33.64,'w',[-7,123,129],[0,119,0],98,-.021],
[34.5,'w',[19,119,196],[0,115,0],83,0],
[35.48,'w',[60,123,384],[1,90,0],64,.012],
[36.54,'w',[117,148,527],[0,76,1],59,.019],
[37.22,'w',[109,153,503],[0,85,0],58,.006],
[38,'w',[38,156,240],[0,124,5],67,-.043],
[38.65,'m',[6.7,22.6,57],[0,-5,1.4],66,-.066],
[39.14,'m',[1.23,5.1,11.5],[0,-.94,1.61],57,-.07],
[39.54,'m',[.98,4.82,10.84],[0,-.89,1.23],57,-.055],
[40,'m',[.824,4.48,9.88],[0,-.96,1.15],57,-.053]];
function spline(t,val){
 let i=0;while(i<track.length-2&&track[i+1][0]<=t)i++;
 let a=track[i],b=track[i+1],aa=track[i-1]||track.at(-2),bb=track[i+2]||track[1],l=b[0]-a[0],u=clamp((t-a[0])/l);
 let x=val(a),y=val(b),px=val(aa),ny=val(bb),v=(y-px)*l/(b[0]-aa[0]+(i?0:40)),q=(ny-x)*l/(bb[0]-a[0]+(i===track.length-2?40:0));
 let limit=abs(y-x)*1.38+.05;
 return mix(x,y,u*u*(3-2*u))+u*(1-u)*((1-u)*clamp(v,-limit,limit)-u*clamp(q,-limit,limit))
}
let gaze=V(),follow=-1,az=.08,el=.32,dist=308,orbitTarget=V(0,102,0),power=40;
function pose(t,explore=false,sim=0){
 const s=explore?sim:clock(t);
 locate(s);const M=islands[0].pos.clone().lerp(islands[1].pos,.5),B=islands[3].pos.clone().lerp(islands[4].pos,.5);
 ridge.position.copy(M);ridge.visible=abs(islands[0].pos.x)<14.95&&M.y>9;
 ridge.scale.set(1,sm(9,17,M.y),sm(9,17,M.y)*(.05+.95*sm(14.95,14.21,abs(islands[0].pos.x))));
 bridge.position.copy(B);cord.position.copy(B);
 let ph=wrap(s),active=ph>9&&ph<14.1;
 cord.visible=bridge.visible=active;
 let open=sm(10.27,10.81,ph)*(1-sm(12.57,14.1,ph));
 let swell=sm(0,1,islands[3].obj.scale.x);bridge.scale.set(.65+.35*swell,open,open);cord.scale.set(.63+.37*swell,open*(.41+.59*swell),open*(.38+.62*swell));bridge.visible=cord.visible=active&&open>.002;
 for(let i=0;i<2;i++){
   let p=islands[3+i].pos,st=throats[i],f=sm(4,14,p.y)*sm(42,22,p.y);
   st.visible=f>.001&&ph<19;st.position.copy(p);st.position.y*=.34;st.scale.set(18*f,p.y*.85,18*f);
 }
 function origin(a){return a[1]==='m'?M:a[1]==='b'?B:a[1]==='w'?V():islands[a[1]].pos}
 if(explore){
   if(follow>=0)orbitTarget.copy(islands[follow].pos).add(V(0,.42,0));
   gaze.copy(orbitTarget);camera.position.copy(gaze).add(V(sin(az)*cos(el),sin(el),cos(az)*cos(el)).multiplyScalar(dist));camera.fov=58
 }else{
  for(let i=0;i<3;i++){
   camera.position.setComponent(i,spline(t,a=>origin(a).getComponent(i)+a[2][i]));
   gaze.setComponent(i,spline(t,a=>origin(a).getComponent(i)+a[3][i]));
  }
  camera.fov=spline(t,a=>a[4]);
 }
 let p=camera.position,d=p.distanceTo(gaze),out=explore?sm(61,104,Math.hypot(p.x,p.z)):sm(33.16,34.89,t)*sm(38.8,37.95,t);
 uni.focus.value=d;uni.outside.value=out;uni.watt.value=power/40;
 interiorUniforms.glassStrength.value=out;
 camera.near=max(.018,d*.002);camera.updateProjectionMatrix();camera.lookAt(gaze);camera.rotateZ(explore?0:spline(t,a=>a[5]));
 camera.updateMatrixWorld();sky.position.copy(p);
 for(let o of islands){
  let rad=o.pos.distanceTo(p),id=o.id;
  o.near.visible=id<5&&rad<41&&o.obj.visible;
  if(id>=5&&rad<o.r+5&&(!explore||id!==follow))o.obj.visible=false;
  if(id>=5&&rad>148&&out<.05&&d<28)o.obj.visible=false;
 }
}

