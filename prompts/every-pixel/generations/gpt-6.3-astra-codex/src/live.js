function startLive(){
 const canvas=renderer.domElement,button=document.querySelector('button'),ring=document.querySelector('#wait');
 let ac,buf,src,mode='idle',elapsed=0,started=0,paused=false,history=[],state,trip,drag,orbitClock=0,last=0,frameTimes=[];
 const eye=target(K,N,false,true);
 const dive=make(quad,`varying vec2 tx;uniform vec2 center;uniform float zoom;uniform sampler2D oldView,newView;
 void main(){vec2 d=(tx-center)*vec2(.8,1.)/zoom;
 if(max(abs(d.x),abs(d.y))<.5)gl_FragColor=vec4(texture(newView,d*vec2(1.25,1.)+.5).rgb,1.);
 else gl_FragColor=texture(oldView,tx);}`,{center:u(new T.Vector2),zoom:u(0),oldView:u(layers[1].texture),newView:u(eye.texture)});
 function stop(){if(src){src.stop();src=null}}
 function sound(){stop();src=ac.createBufferSource();src.buffer=buf;src.connect(ac.destination);src.start(0,elapsed);started=ac.currentTime-elapsed}
 async function play(){
  if(mode==='loading')return;mode='loading';button.hidden=true;
  if(!ac)ac=new AudioContext({sampleRate:48000});
  await ac.resume();if(!buf){ring.hidden=false;await new Promise(r=>requestAnimationFrame(r));buf=await ac.decodeAudioData(await renderAudio());ring.hidden=true}
  elapsed=0;paused=false;reset();frameTimes=[];mode='play';sound()
 }
 function release(st){
 if(!st||!st.own)return;
 st.w.sc.traverse(o=>{if(o.isInstancedMesh)o.dispose();else if(o.geometry)o.geometry.dispose()})
 }
 function reset(){if(trip)release(trip.rev?trip.st:trip.child);trip=null;drag=null;for(let h of history)release(h.st);history=[];release(state);state=null}
 function enter(i,w=worlds[i],own=false,angle=0){
 return {i,w,own,target:V(-.36,1.2,0),theta:angle,phi:.126,dist:3.45,dest:3.45}
 }
 function explore(){
 stop();button.hidden=true;mode='explore';paused=false;orbitClock=0;reset();
 let i=max(0,durations.findIndex(t=>t>elapsed)-1);state=enter(elapsed>=39.96?0:i);
 }
 function paintView(st,to){
 let temp=worlds[st.i];worlds[st.i]=st.w;
 cam.aspect=.8;const w=pose(st.i,durations[st.i]+.8+.71*sin(orbitClock*.57));worlds[st.i]=temp;
 st.dist=mix(st.dist,st.dest,.29);
 let r=st.dist*cos(st.phi);cam.position.set(r*sin(st.theta),st.dist*sin(st.phi),r*cos(st.theta)).add(st.target);
 cam.lookAt(st.target);cam.fov=49;cam.updateProjectionMatrix();cam.updateMatrixWorld();w.dome.position.copy(cam.position);
 U.little.value=0;U.portal.value=0;U.nextWorld.value=U.tiles.value=null;
 lit(w,rt);resolve(rt,to);
 }
 function frame(ms){
 let dt=min(.1,(ms-last)*.001);last=ms;
 if(mode==='play'&&!paused){
 elapsed=ac.currentTime-started;
 if(elapsed>=40){elapsed=40;explore()}else{renderAt(elapsed);frameTimes.push(ms)}
 }else if(mode==='explore'){
 if(!paused)orbitClock+=dt;
 if(trip){
  let p=s((ms-trip.start)/1260);if(trip.rev)p=1-p;
  paintView(trip.st,layers[1]);paintView(trip.child,eye);
  dive.uniforms.center.value.set(mix(trip.x,.5,p),mix(trip.y,.5,p));dive.uniforms.zoom.value=.003*pow(334,p);
  show(dive,layers[0]);
  if(ms-trip.start>=1260){if(trip.rev){release(trip.child);state=trip.st}else state=trip.child;trip=null}
 }else paintView(state,layers[0]);finish(0)
 }
 requestAnimationFrame(frame)
 }
 function next(x,y){
 const rgba=new Uint16Array(4);
 renderer.readRenderTargetPixels(layers[0],min(K-1,floor(x*K)),min(N-1,floor(y*N)),1,1,rgba);
 const color=C(0).setRGB(...Array.from(rgba.slice(0,3),v=>T.DataUtils.fromHalfFloat(v))),hsl={};color.getHSL(hsl);
 let i=hsl.l<.08?5:hsl.s<.2?0:hsl.h<.053||hsl.h>.93?1:hsl.h<.195?4:hsl.h<.451?3:hsl.h<.687?2:5;
 let key=(Math.imul(floor(x*K),9137)^Math.imul(floor(y*N),43229)^color.getHex()^history.length)>>>0;
 let temp=worlds[i],st=stats[i];setup(i,key);
 const child=enter(i,worlds[i],true,(key%200-100)*.0032);
 worlds[i]=temp;stats[i]=st;
 history.push({st:state,x,y});trip={st:state,x,y,start:performance.now(),child}
 }
 canvas.onpointerdown=e=>{if(mode==='explore'&&!trip){drag={x:e.clientX,y:e.clientY,yaw:state.theta,p:state.phi};canvas.setPointerCapture(e.pointerId)}};
 canvas.onpointermove=e=>{if(!drag||!state)return;state.theta=drag.yaw+(drag.x-e.clientX)*.006;state.phi=max(-.36,min(1.42,drag.p+(e.clientY-drag.y)*.006))};
 canvas.onpointerup=e=>{if(drag&&state&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<5){
  let r=canvas.getBoundingClientRect();next(cl((e.clientX-r.left)/r.width),cl(1-(e.clientY-r.top)/r.height))
 }drag=null};
 canvas.onwheel=e=>{if(mode!=='explore'||trip)return;e.preventDefault();
 if(e.deltaY<0&&state.dist>1.35){
 let r=canvas.getBoundingClientRect(),p=new T.Vector2((e.clientX-r.left)*2/r.width-1,1-(e.clientY-r.top)*2/r.height);
 let ray=new T.Raycaster;ray.setFromCamera(p,cam);let hit=ray.intersectObject(state.w.sc,true)[0];
 if(hit&&hit.distance<90)state.target.lerp(hit.point,.17)
 }
 state.dest=min(86,max(.083,state.dest*exp(e.deltaY*.00128)))};
 window.onkeydown=e=>{
 if(e.repeat)return;
 if(e.code==='KeyE')explore();else if(e.code==='KeyT')play();
 else if(e.code==='Backspace'){e.preventDefault();if(mode==='explore'&&!trip&&history.length)trip={...history.pop(),child:state,rev:true,start:performance.now()}}
 else if(e.code==='Space'){e.preventDefault();if(mode==='idle')play();else if(mode==='play'||mode==='explore'){paused=!paused;if(mode==='play'){if(paused)stop();else sound()}}}
 };
 if(opt.has('monitor'))window.observation=()=>({mode,elapsed,paused,depth:history.length,angle:state?.theta,distance:state?.dist,world:state?.i,transition:!!trip,n:frameTimes.length,first:frameTimes[0],last:frameTimes.at(-1),perSecond:Array.from({length:40},(_,j)=>frameTimes.filter(t=>Math.floor((t-frameTimes[0])/1000)===j).length)});
 window.testLive=async()=>{
  const wait=t=>new Promise(r=>setTimeout(r,t));
  await play();await wait(6200);console.log('live',frameTimes.length,1000*(frameTimes.length-1)/(frameTimes.at(-1)-frameTimes[0]));
  onkeydown({code:'Space',preventDefault(){}});console.log('pause',paused);
  explore();await wait(360);next(.4,.51);await wait(1600);console.log('dive',state.i,history.length);
  onkeydown({code:'Backspace',preventDefault(){}});await wait(1450);console.log('return',state.i,history.length)
 };
 button.onclick=play;button.hidden=false;ring.hidden=true;requestAnimationFrame(frame)
}


