const play=document.querySelector('button'),canvas=gpu.domElement;
// Warm the lens, glass and bedroom programs on offscreen targets before playback.
if(!renderMode){shoot(33.53,0,false,0);shoot(35.6,0,false,0)}
renderAt(0);
if(!renderMode){
 const wav=await renderAudio(),rates=Array.from({length:6},(_,i)=>cycle/orbit(14.5,.16,30+i*2).period);
 let zoom=520,ctx,src,buffer,playing=false,exploring=false,paused=false,started=0,t=0,s=0,previous=0,pointer=null,rate=1;
 const history=[],stats=window.stats={};
 function stop(){if(src){src.stop();src.disconnect();src=null}}
 async function begin(){
  play.hidden=true;stop();ctx??=new AudioContext({sampleRate:48000});await ctx.resume();buffer??=await ctx.decodeAudioData(wav.slice(0));
  src=ctx.createBufferSource();src.buffer=buffer;src.connect(ctx.destination);
  exploring=false;paused=false;playing=true;t=0;power=40;canvas.style.cursor='default';follow=-1;started=ctx.currentTime;src.start()
 }
 function free(){
  s=clock(t);stop();exploring=true;playing=true;paused=false;follow=-1;power=40;
  orbitTarget.set(0,101,0);dist=zoom=520;az=.18;el=.103;
  play.hidden=true;canvas.style.cursor='grab'
 }
 function loop(now){
  const delta=min(.1,(now-previous)*.001);previous=now;
  if(playing&&!paused){
   if(!exploring){
    t=min(40,ctx.currentTime-started);
    if(t>=40)free()
   }
   if(exploring){dist=mix(dist,zoom,1-exp(-delta*12));rate+=(rates[(power-30)/2]-rate)*min(1,delta*.58);s=wrap(s+delta*rate)}
   renderAt(t,exploring,s);
   history.push(now);while(history[0]<now-1800)history.shift();
   Object.assign(stats,{fps:(history.length-1)*1000/(now-history[0]),t,exploring,follow,power,dist})
  }
  requestAnimationFrame(loop)
 }
 play.onclick=begin;
 window.addEventListener('keydown',async e=>{
  let k=e.key.toLowerCase();
  if(k==='t')begin();
  if(k==='e')free();
  if(k===' '){
    e.preventDefault();if(!playing){begin();return}
    paused=!paused;
    if(ctx&&!exploring)await (paused?ctx.suspend():ctx.resume())
  }
  if(!exploring)return;
  if(k==='arrowup'||k==='arrowdown'){e.preventDefault();power=clamp(power+(k==='arrowup'?2:-2),30,40)}
 });
 canvas.onpointerdown=e=>{if(exploring){pointer=[e.clientX,e.clientY,az,el];canvas.setPointerCapture(e.pointerId);canvas.style.cursor='grabbing'}};
 canvas.onpointermove=e=>{if(!pointer)return;az=pointer[2]-(e.clientX-pointer[0])*.007;el=clamp(pointer[3]+(e.clientY-pointer[1])*.005,-1.34,1.54)};
 function pick(x,y){
  let r=canvas.getBoundingClientRect(),rx=(x-r.left)/r.width*2-1,ry=1-(y-r.top)/r.height*2,near=.14,id=-1;
  for(let o of islands)if(o.obj.visible){
   let a=o.pos.clone().add(V(0,-o.r*.35,0)).project(camera);
   let d=Math.hypot(a.x-rx,a.y-ry)/(1+o.r/max(1,o.pos.distanceTo(camera.position)));
   if(a.z<1&&d<near){near=d;id=o.id}
  }
  return id
 }
 canvas.onpointerup=e=>{
  if(!pointer)return;
  if(Math.hypot(e.clientX-pointer[0],e.clientY-pointer[1])<5){
   follow=pick(e.clientX,e.clientY);if(follow>=0){zoom=islands[follow].r*2;el=.57}
   else{orbitTarget.set(0,101,0);zoom=490;el=.13}
  }
  pointer=null;canvas.style.cursor='grab'
 };
 canvas.onwheel=e=>{
  if(!exploring)return;e.preventDefault();zoom=clamp(zoom*exp(clamp(e.deltaY*.0013,-.34,.34)),.57,1150);
  if(follow===-1&&zoom<123){
   follow=pick(e.clientX,e.clientY);if(follow===-1){let active=islands.slice(0,5).filter(o=>o.obj.visible).sort((a,b)=>a.pos.distanceTo(orbitTarget)-b.pos.distanceTo(orbitTarget));follow=active[0]?.id??0}el=max(el,.28);
  }
  if(follow>=0&&zoom>356){follow=-1;orbitTarget.set(0,101,0)}
 };
 document.querySelector('#wait').remove();play.hidden=false;requestAnimationFrame(loop)
}
done();
