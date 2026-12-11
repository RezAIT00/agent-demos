console.log('parts',count,'batches',batches.length)
// seconds, lens position in metres, heading east clockwise, elevation, vertical FOV, focus, f-stop, exposure compensation
const path=[
[0,ox+.076,.258,-6.641,-11,-25,54,.439,5,1.66],
[1,ox+.036,.262,-6.657,-6,-27,54,.429,5,1.64],
[2,ox-.066,.386,-6.633,7,-33,57,.527,6,1.51],
[2.65,ox-.172,.71,-6.36,13,-23,62,1.07,10,1.19],
[3.4,-1.68,1.62,-5.88,10,9,72,6.82,7,1.21],
[4.6,-.71,5.47,-4.35,6,24,76,10.5,7,1.27],
[5.6,.22,7.87,-3.85,-8,3,71,9.8,7,1.26],
[6.76,-1.61,4.1,-3.05,-43,-32,76,5.28,8,1.38],
[7.61,-3.59,1.02,-3.48,-71,-41,73,.61,8,1.26],
[8.33,-3.03,1.47,-3.15,-116,-31,69,2.6,9,1.3],
[9.34,-.328,.239,-1.97,-189,-15,64,.624,8,1.25],
[9.87,-.396,.455,-1.58,-192,-7,68,1.79,8,1.29],
[10.81,-1.91,1.84,.46,-170,-43,67,2.82,9,1.33],
[11.82,-.28,2.8,2.9,-104,-14,74,7.5,8,1.28],
[12.65,1.3,1.72,.62,-92,14,79,7,8,1.25],
[13.71,.56,.623,.27,-90,-29,67,1.07,11,1.13],
[14.72,.116,.301,.526,-47,-26,56,.43,12,1.1],
[15.45,.013,.249,.984,-6,-28,67,.41,10,1.17],
[16.08,0,.088,1.073,0,1,76,.126,13,1.01],
[17.34,0,.079,.772,0,2,78,.094,13,1.02],
[18.41,-.003,.091,.5,-3,-4,79,.13,13,1.06],
[19.38,-.004,.108,.265,-24,-12,78,.131,13,1.09],
[20.46,0,.084,-.005,1,1,78,.106,14,1.08],
[21.2,0,.075,-.183,0,1,77,.11,16,1.17],
[22.84,0,.077,-.59,0,1,78,.133,14,1.14],
[23.51,0,.098,-.766,5,-17,77,.18,13,1.27],
[24.13,-.056,.207,-.959,33,-41,74,.281,10,1.29],
[25.26,-.94,1.84,-2.21,107,-36,71,3.06,8,1.28],
[26.56,-2.61,2.83,-4.84,165,-13,71,7.12,8,1.25],
[27.82,-1.52,1.59,-4.11,172,-7,56,8.71,8,1.25],
[29.32,.43,5.71,-3.61,185,-20,68,12,9,1.23],
[30.24,1.86,6.83,.91,210,-34,68,10,8,1.2],
[31.62,2.34,5.61,3.1,301,-3,80,15,7,1.19],
[32.65,.23,4.5,3.43,357,7,71,13,7,1.26],
[33.7,-.716,1.59,-2.42,361,-20,71,4,7,1.32],
[34.73,-.654,.28,-6.61,342,-22,58,.46,10,1.66],
[35.4,-1.09,.677,-6.37,379,-16,67,1.24,9,1.42],
[36.63,-.65,2.93,-3.61,366,17,74,10,7,1.27],
[37.59,-.71,2.32,-4.39,361,10,74,8,7,1.24],
[38.63,-1.06,.78,-6.36,369,-18,62,1.11,8,1.24],
[39.5,ox+.02,.279,-6.649,355,-25,54,.44,5,1.59],
[39.976,ox+.076,.258,-6.641,349,-25,54,.439,5,1.66],
[40,ox+.076,.258,-6.641,349,-25,54,.439,5,1.66]]
function pose(t){
 let a=path[0].map((v,i)=>spline(path,t,i))
 return {pos:V(...a.slice(1,4)),yaw:a[4]*D,pitch:a[5]*D,fov:a[6],focus:a[7],stop:a[8],ev:a[9]}
}
function drawPass(m,target){quad.material=m;R.setRenderTarget(target);R.render(post,C)}
function render(t,custom=null,first=false,weight=1){
 let p=custom||pose(t),{dir,s,l,night,EV}=skyAt(t,custom?.hour,custom?.day)
 C.position.copy(p.pos);C.rotation.set(p.pitch,-p.yaw,0,'YXZ');C.near=max(.0015,min(.21,p.focus*.038));C.fov=p.fov;C.updateProjectionMatrix();C.updateMatrixWorld()
 for(let o of batches)o.visible=!(o.userData.limit<10&&o.geometry.boundingSphere.distanceToPoint(C.position)>o.userData.limit)
 let direct=night>.52?(1/400000)*pow(2,EV):1
 let f=.012/Math.tan(p.fov*D*.5),coef=f*f*h/(.048*p.stop*max(.003,p.focus-f))
 let center=C.getWorldDirection(V()).multiplyScalar(min(p.focus,9)).add(C.position),span=min(38,max(1.06,p.focus*3.6))
 S.left=S.bottom=-span*.5;S.top=S.right=span*.5;S.position.copy(center).addScaledVector(dir,33);S.lookAt(center);S.updateProjectionMatrix();S.updateMatrixWorld()
 let invRot=new T.Matrix4().extractRotation(C.matrixWorld)
 uniforms.rayMat.value.multiplyMatrices(invRot,C.projectionMatrixInverse)
 uniforms.smat.value.multiplyMatrices(S.projectionMatrix,S.matrixWorldInverse)
 for(let [n,v] of Object.entries({nearZ:C.near,dir,sun:s,moon:l,span,clock:t,eye:p.pos,night,illum:direct*(.64+.36*sm(.01,.21,dir.y))*(1-night*.55)*sm(.0,.034,dir.y),focus:p.focus,coef,weight,ev:p.ev,grain:t*3.1}))uniforms[n].value=v
 scene.overrideMaterial=depthMat;R.setRenderTarget(shadow);R.render(scene,S);scene.overrideMaterial=null
 // Reflect the actual city across the nearest horizontal reach of the canal.
 let waterline=level(p.pos.z)+.00072
 uniforms.mirrorHeight.value=waterline
 uniforms.mirrorTexture.value=null
 uniforms.mirrorCut.value=1
 reflectionCam.copy(C);reflectionCam.position.y=waterline*2-C.position.y
 reflectionCam.rotation.set(-p.pitch,-p.yaw,0,'YXZ')
 reflectionCam.updateMatrixWorld()
 R.setRenderTarget(mirror);R.render(scene,reflectionCam)
 uniforms.mirrorCut.value=0;uniforms.mirrorTexture.value=mirror.texture
 R.setRenderTarget(frame);R.render(scene,C)
 drawPass(scatter,lightmap);drawPass(finish,first===true?prev:lens)
 if(!first)drawPass(output,null)
}
const sample=t=>t>=2399/60||t<.000001?0:t
function renderAt(t){
 t=sample(t)
 let aa=offline&&!search.has('draft')
 if(!aa){render(t);return}
 let high=max(sm(2.23,2.66,t)*sm(3.97,3.38,t),sm(6.04,6.43,t)*sm(12.25,11.79,t),sm(14.58,15.24,t)*sm(16.17,15.86,t),sm(23.41,23.87,t)*sm(26.3,25.97,t),sm(30.07,30.58,t)*sm(32.89,32.18,t),sm(33.07,33.86,t)*sm(36.92,36.08,t),sm(38,38.52,t)*sm(39.77,39.29,t))
 let samples=high>.05?4:2,shutter=mix(1/120,1/328,high)
 let source=prev,target=scratch
 for(let j=0;j<samples;j++){
  let dt=shutter*((j+.5)/samples-.5),first=j===0,last=j===samples-1
  uniforms.previous.value=source.texture
  render((t+dt+40)%40,null,first?true:(last?false:'accumulate'),1/(j+1))
  if(!first&&!last){drawPass(accumulator,target);let buf=source;source=target;target=buf}
 }
}
window.renderAt=renderAt;window.skyAt=skyAt;window.pose=pose;window.renderAudio=renderAudio
renderAt(0);built(true)


if(!offline){
 const button=document.body.appendChild(document.createElement('button')),keys=new Set()
 let mode='start',time=0,last=0,context,player,began=0,stopTime=0,paused=false,focus=V(),distance=1,live=pose(0),drag=null,pending=false
 const stop=()=>{if(player){player.stop();player=null}}
 function current(){return context&&player?min(40,context.currentTime-began):time}
 async function film(t=0){
  if(pending)return;pending=true
  context??=new AudioContext({sampleRate:48000})
  await context.resume()
  let buf=await renderAudio()
  stop();player=context.createBufferSource();player.buffer=buf;player.connect(context.destination)
  player.start(0,t);began=context.currentTime-t;time=t;button.hidden=true
  mode='film';paused=false;pending=false
 }
 button.onclick=()=>film()
 function explore(){
  time=current()%40;stop();button.hidden=true
  mode='orbit';paused=false
  let p=pose(time);live={...p,hour:skyAt(time).hour%24,day:0,ev:1.39,stop:11}
  if(time<.04){live.pos=V(.6,4.8,6);live.pitch=-.45;live.yaw=-.045;live.fov=66;live.focus=10}
  distance=live.focus
  focus.copy(live.pos).addScaledVector(direction(),distance)
 }
 function direction(){return V(cos(live.pitch)*sin(live.yaw),sin(live.pitch),-cos(live.pitch)*cos(live.yaw))}
 function orbit(){live.pos.copy(focus).addScaledVector(direction(),-distance);live.pos.y=max(level(live.pos.z)+.01,live.pos.y);live.focus=distance}
 const clamp=(x,a,b)=>min(b,max(a,x))
 window.addEventListener('keydown',async e=>{
  let k=e.code;keys.add(k)
  if(e.repeat&&['Space','KeyE','KeyT'].includes(k))return
  if(k==='KeyT')return film()
  if(k==='KeyE'){if(mode==='fly'){focus.copy(live.pos).addScaledVector(direction(),.23);distance=.23;mode='orbit'}else explore();return}
  if(k==='Space'){
   e.preventDefault()
   if(mode==='start')return film()
   if(mode==='film'){if(paused)return film(time);time=current();stop()}
   paused=!paused
  }
  if(mode==='orbit'||mode==='fly'){
   if(k==='ArrowUp'||k==='ArrowDown')live.hour=(live.hour+24+(k==='ArrowUp'?1:-1)/12)%24
   if(k==='ArrowLeft'||k==='ArrowRight'){live.day+=(k==='ArrowRight'?1:-1)*(e.shiftKey?14:1);if(live.day>365||live.day< -365)live.day=0}
  }
 })
 window.onkeyup=e=>keys.delete(e.code)
 window.onblur=()=>{keys.clear();drag=null}
 canvas.onpointerdown=e=>{if(mode==='fly'||mode==='orbit'){drag={x:e.clientX,y:e.clientY,len:0};canvas.setPointerCapture(e.pointerId)}}
 canvas.onpointermove=e=>{
  if(!drag&&mode!=='fly')return
  let dx=drag?e.clientX-drag.x:e.movementX,dy=drag?e.clientY-drag.y:e.movementY
  if(drag){drag.x=e.clientX;drag.y=e.clientY;drag.len+=abs(dx)+abs(dy)}
  if(mode==='orbit'||mode==='fly'){
   live.yaw+=dx*.004*(mode==='orbit'?-1:1)
   live.pitch=clamp(live.pitch+dy*.004*(mode==='orbit'?1:-1),-1.538,1.53)
   if(mode==='orbit')orbit()
  }
 }
 canvas.onpointerup=e=>{
  if(mode==='orbit'&&drag&&drag.len<5){
   let b=canvas.getBoundingClientRect()
   let q=V((e.clientX-b.left)/b.width*2-1,1-(e.clientY-b.top)/b.height*2,.5).unproject(C).sub(C.position).normalize()
   let d=-C.position.y/q.y,p=C.position.clone().addScaledVector(q,d)
   if(d>0){
    p=C.position.clone().addScaledVector(q,(level(p.z)-C.position.y)/q.y)
    if(abs(p.x)<8&&p.z<22&&p.z>-14){
     mode='fly';live.pos=p;live.pos.y=level(p.z)+.022;live.pitch=-.045;live.fov=77;live.focus=.144;live.stop=14
    }
   }
  }
  drag=null
 }
 canvas.onwheel=e=>{
  e.preventDefault()
  if(mode==='orbit'){distance=clamp(distance*exp(.00158*e.deltaY),.023,29);orbit()}
  if(mode==='fly')live.pos.y=clamp(live.pos.y*exp(-.0015*e.deltaY),level(live.pos.z)+.006,16)
 }
 function animate(now){
  let dt=min(.085,(now-last)*.001);last=now
  if(mode==='film'&&!paused){
   time=current()
   if(time>=40)explore()
   else renderAt(time)
  }
  if(mode==='orbit'||mode==='fly'){
   if(!paused)time=(time+dt)%40
   if(mode==='fly'){
    let q=direction(),dx=(+keys.has('KeyD'))-(+keys.has('KeyA')),dz=(+keys.has('KeyW'))-(+keys.has('KeyS')),ds=dt*(keys.has('ShiftLeft')?1.12:.094)
    live.pos.addScaledVector(q,ds*dz).addScaledVector(V(cos(live.yaw),0,sin(live.yaw)),ds*dx)
   }
   live.pos.x=clamp(live.pos.x,-7.84,7.84);live.pos.z=clamp(live.pos.z,-13.86,21.86);live.pos.y=clamp(live.pos.y,level(live.pos.z)+.006,17.1)
   render(time,live)
  }
  requestAnimationFrame(animate)
 }
 requestAnimationFrame(animate)
}

