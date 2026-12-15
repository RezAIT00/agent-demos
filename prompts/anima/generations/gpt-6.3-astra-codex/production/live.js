async function preparePlayer(){
 const button=document.getElementById('play'),timer=()=>window.performance.now()*.001;
 let context,buffer,sound,mode='ready',clock=0,offset=0,start=0,paused=false,follow=null,drag=null,pivot,distance=100,manual=null;
 let imageStart=timer(),frames=0,total=0,last=0,started=0,liveWidth=1080;
 const audio=renderAudio(),raycaster=new T.Raycaster();
 window.liveStats={gpu:window.gpu,mode,clock};
 function init(){
 if(!context){
 context=new AudioContext({sampleRate:SR});buffer=context.createBuffer(2,N,SR);
 buffer.copyToChannel(audio[0],0);buffer.copyToChannel(audio[1],1);
 }
 context.resume();button.hidden=true;
 }
 function stop(){if(sound){sound.stop();sound=null}if(manual)release()}
 function play(at=0){
 init();stop();paused=false;mode='movie';follow=null;offset=at;
 if(liveWidth!==1080){size(1080);liveWidth=1080}
 sound=context.createBufferSource();sound.buffer=buffer;sound.connect(context.destination);
 start=context.currentTime+.035;sound.start(start,offset);started=timer();total=0;clock=at
 }
 function explore(){
 init();stop();mode='free';paused=false;follow=null;
 let p=interpolate(clock%40);pivot=p[1].clone();distance=cam.position.distanceTo(pivot);
 if(distance>450){pivot.set(0,50,0);distance=cam.position.distanceTo(pivot)}
 }
 function pause(){
 if(mode==='ready'){play();return}
 paused=!paused;
 if(paused){if(mode==='movie')stop()}else if(mode==='movie')play(clock)
 }
 function release(){
 if(!manual)return;
 let {gain,osc}=manual;gain.gain.setTargetAtTime(0,context.currentTime,.048);osc.stop(context.currentTime+.29);manual=null
 }
 function pitchBend(delta){
 if(!manual)return;
 manual.stop=clamp(manual.stop+delta,0,470);
 const s=strings[manual.k],f=500*sqrt(s.T/s.mu)/(690-manual.stop);
 manual.osc.frequency.setTargetAtTime(f,context.currentTime,.024);
 window.liveStats.frequency=f
 }
 function bowStart(ev){
 init();release();
 let k=0,dist=Infinity,pt=V(),v=V();
 raycaster.setFromCamera(pointer(ev),cam);
 for(let j=0;j<4;j++){let ds=raycaster.ray.distanceSqToSegment(stringP(j,0),stringP(j,690),pt,v);
 if(ds<dist){dist=ds;k=j}}
 let osc=context.createOscillator(),gain=context.createGain(),re=new Float32Array(40),im=new Float32Array(40);
 for(let h=1;h<40;h++){
 let f=strings[k].f*h;
 im[h]=exp(-f/1860)*(.18+modes.reduce((g,[fo,q,a])=>g+a/(1+((f-fo)*q/fo)**2),0))/h
 }
 osc.setPeriodicWave(context.createPeriodicWave(re,im));osc.connect(gain);gain.connect(context.destination);
 gain.gain.value=0;manual={k,gain,osc,stop:0,x:0,speed:0};pitchBend(0);osc.start()
 }
 function pointer(ev){
 const rect=canvas.getBoundingClientRect();return new T.Vector2((ev.clientX-rect.left)/rect.width*2-1,1-2*(ev.clientY-rect.top)/rect.height)
 }
 canvas.onpointerdown=e=>{
 if(mode!=='free')return;canvas.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY,amount:0};follow=null;
 if(e.shiftKey)bowStart(e)
 };
 canvas.onpointermove=e=>{
 if(!drag||mode!=='free')return;
 let dx=e.clientX-drag.x,dy=e.clientY-drag.y;
 drag.x=e.clientX;drag.y=e.clientY;drag.amount+=abs(dx)+abs(dy);
 if(manual){
 manual.gain.gain.cancelScheduledValues(context.currentTime);
 manual.gain.gain.setTargetAtTime(min(.36,abs(dx+dy*.25)*.037),context.currentTime,.014);
 manual.gain.gain.setTargetAtTime(0,context.currentTime+.09,.19);
 manual.x=clamp(manual.x+dx*.78,-215,235);manual.speed=abs(dx)*44;return
 }
 const rel=local(cam.position.clone().sub(pivot)),s=new T.Spherical().setFromVector3(rel);
 s.theta-=dx*.005;s.phi=clamp(s.phi-dy*.005,.06,PI-.06);
 cam.position.copy(V().setFromSpherical(s).applyAxisAngle(X,lean)).add(pivot);
 cam.up.copy(H(0,1,0));cam.lookAt(pivot)
 };
 function up(e){
 if(!drag)return;
 if(manual)release();
 else if(mode==='free'&&drag.amount<5){
 raycaster.setFromCamera(pointer(e),cam);
 let o=local(raycaster.ray.origin),d=local(raycaster.ray.direction);
 let best=Infinity;
 for(let [x,h,z,w,l] of plazas){
 let f=(h-o.y)/d.y,a=o.x+d.x*f,b=o.z+d.z*f;
 if(f>.1&&f<best&&abs(a-x)<w/2&&abs(b-z)<l/2){
 best=f;follow={a,h,b,z,w,x,l,time:clock,from:cam.position.clone(),aim:pivot.clone()};let bestR=Infinity;for(let r of residents){if(abs(r.y-h)>.31||abs(r.x-x)>w*.52||abs(r.z-z)>l*.56)continue;let dx=r.x+r.pose*sin(.314159*clock+r.ph)-a,D=dx*dx+(r.z-b)**2;if(D<bestR){bestR=D;follow.person=r}}
 }}
 if(!follow){
 let p=raycaster.ray.at(distance,V());pivot.copy(p)
 }
 }
 drag=null
 }
 canvas.onpointerup=up;canvas.onpointercancel=()=>{release();drag=null};
 canvas.addEventListener('wheel',e=>{
 e.preventDefault();if(mode!=='free')return;
 follow=null;let d=distance;distance=clamp(d*exp(clamp(e.deltaY,-170,170)*.00195),.45,3150);
 cam.position.sub(pivot).setLength(distance).add(pivot);cam.lookAt(pivot)
 },{passive:false});
 window.addEventListener('keydown',e=>{
 if(e.code==='Space'){e.preventDefault();if(!e.repeat)pause()}
 if(e.code==='KeyE'&&mode!=='free'){if(mode==='ready')pose(0);explore()}
 if(e.code==='KeyT'&&!e.repeat)play();
 if(e.code==='ArrowUp'||e.code==='ArrowDown'){e.preventDefault();pitchBend(e.code==='ArrowUp'?12:-12)}
 });
 button.onclick=()=>play();
 function tick(){
 let now=timer(),dt=min(.06,now-last);last=now;
 if(mode==='movie'&&!paused){
 clock=clamp(context.currentTime-start+offset,0,40);
 if(clock>=40){clock=0;pose(0);explore()}
 else renderAt(clock)
 }
 if(mode==='free'&&!paused){
 clock+=dt;pose(clock%40,true);
 if(follow){
 let {a,h,b,z,w,x,l,time,from,aim,person}=follow,t=clock-time,s=smooth(0,1.3,t),path=person?person.x+person.pose*sin(.314159*clock+person.ph):clamp(a+6*sin(.25*t),x-w*.45,x+w*.45);
 if(person)b=person.z;
 pivot.copy(aim).lerp(H(path,h+1.24,clamp(b,z-l*.4,z+l*.4)),s);
 cam.position.copy(from).lerp(H(path-4.95,h+3.72,b+2.34),s);
 distance=cam.position.distanceTo(pivot);cam.up.copy(H(0,1,0));cam.lookAt(pivot)
 }
 if(manual){
 const {k,stop,x,speed}=manual;let ang=Math.atan(.0182*sx(k));
 bow.rotation.y=ang;bow.position.copy(stringP(k,49)).add(V(x*cos(ang),0,-x*sin(ang)));
 grip.position.copy(V(-283,0,14).applyQuaternion(bow.quaternion)).add(bow.position);grip.rotation.copy(bow.rotation);
 fingertip.position.copy(stringP(k,690-stop));fingertip.position.y+=11;fingertip.position.z+=3;
 for(let j=0;j<4;j++)ribbons[j].visible=j==k;
 ribbons[k].material.uniforms.part.value=(690-stop)/690;
 ribbons[k].material.uniforms.width.value=min(speed,680)*(690-stop)/(49*max(65,manual.osc.frequency.value));
 manual.speed*=exp(-dt*8)
 }
 uniforms.ext.value=smooth(72,98,cam.position.z);uniforms.aperture.value=0;draw()
 }
 if(mode!=='ready'&&!paused){frames++;total++;if(now-imageStart>1){
 let fps=frames/(now-imageStart);
 window.liveStats={...window.liveStats,fps,mode,clock,width:canvas.width,average:total/(now-started)};
 if(mode==='free'&&fps<38&&liveWidth>672){liveWidth=Math.round(liveWidth*.85/8)*8;size(liveWidth)}
 imageStart=now;frames=0}}
 requestAnimationFrame(tick)
 }
 window.state=()=>({mode,clock,paused,following:!!follow,tracking:!!follow?.person,bowing:!!manual,distance,frames:total});
 requestAnimationFrame(tick);button.hidden=false
}
