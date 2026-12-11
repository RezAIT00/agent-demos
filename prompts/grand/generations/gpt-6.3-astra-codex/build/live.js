// Web Audio transport, orbit and polyphonic manual action.
if(!offline){
 const play=document.getElementById('p'),dial=document.getElementById('dial'),needle=document.getElementById('needle')
 let ctx,movie,filmStart,mode='cover',buffer,em,orbit,prev=performance.now(),drag=null,angle=0,rate=1,active=new Map(),voices=[],sounding=new Map(),sustain=false,softHeld=false
 function soundContext(){
 if(!ctx){ctx=new AudioContext({sampleRate:SR,latencyHint:'interactive'});buffer=ctx.createBuffer(2,SR*50,SR);stereo.forEach((a,i)=>buffer.copyToChannel(a,i))}
 ctx.resume()
 }
 function cut(){
 if(movie){movie.stop();movie.disconnect();movie=null}
 for(let v of voices){try{v.src.stop()}catch{}}
 voices=[];sounding.clear();active.clear()
 }
 function playFilm(){
 if(!stereo)return
 soundContext();cut();mode='film'
 if(W!==1080)resize(1080)
 play.hidden=dial.hidden=true
 movie=ctx.createBufferSource();movie.buffer=buffer;movie.connect(ctx.destination)
 filmStart=ctx.currentTime+.055;movie.start(filmStart)
 }
 function explore(){
 if(!stereo)return
 soundContext();cut();mode='explore';dial.hidden=false;play.hidden=true
 em={time:0,soft:0,sustain:0,notes:Q.map(()=>[])}
 orbit={radius:2300,az:.45,el:.41}
 rate=1;angle=0;needle.removeAttribute('transform')
 }
 function pedalOff(){
 sustain=false
 for(let voice of voices)if(voice.released)stopVoice(voice)
 }
 function stopVoice(v){
 if(v.stopped)return;v.stopped=true;v.e.free=em.time
 v.amp.gain.setTargetAtTime(.00001,ctx.currentTime,.045/max(.01,rate))
 }
 function hit(q,id){
 if(!q||active.has(id))return
 let start=em.time+.044,u=softHeld,ids=q.str.filter(s=>!(u&&q.N===3&&!s.j)).map(s=>s.id)
 let e={q,start,off:Infinity,free:Infinity,v:.8,vel:80,hand:'R',ids,u,contact:.89*(.00066+.00335*(1-q.i/87)**1.55)}
 em.notes[q.i].push(e)
 let cache=q.i*2+Number(u),b=sounding.get(cache)
 if(!b){
 let data=F(SR*4)
 bank(e,(s,n,f,g,loss,direct)=>{
 modeAdd(data,f,g,loss,direct)
 })
 function modeAdd(a,f,g,loss,direct){
 // The same modal frequencies and contact transfer as in the film.
 ringMode(a,0,4,f,g*.71,loss*1.61,3.7,direct?.0027:.022)
 ringMode(a,0,4,f,g*.29,loss*.49,3.7,direct?.0027:.022)
 }
 board(data);shapeFilter(data,56,.68,1,true)
 for(let i=0;i<data.length;i++)data[i]=.53*Math.tanh(.52*data[i])*step(4,3.85,i/SR)
 b=ctx.createBuffer(1,data.length,SR);b.copyToChannel(data,0);sounding.set(cache,b)
 }
 let src=ctx.createBufferSource(),amp=ctx.createGain()
 src.buffer=b;src.playbackRate.value=rate;src.connect(amp).connect(ctx.destination)
 let voice={src,amp,e,started:false}
 active.set(id,voice);voices.push(voice)
 }
 function lift(id){
 let v=active.get(id);if(!v)return;active.delete(id)
 v.e.off=max(v.e.start+.042,em.time);v.released=true
 if(!sustain&&v.e.q.i<71)stopVoice(v)
 }
 function turn(ev){
 angle=cl((ev.clientX-drag.x-drag.y+ev.clientY)/178+drag.a)
 rate=10**(-3*angle)
 needle.setAttribute('transform','rotate('+(-266*angle)+' 20 20)')
 for(let v of voices)if(!v.stopped)v.src.playbackRate.setTargetAtTime(rate,ctx.currentTime,.015)
 }
 dial.onpointerdown=e=>{drag={x:e.clientX,y:e.clientY,a:angle,dial:true};dial.setPointerCapture(e.pointerId)}
 dial.onpointermove=e=>{if(drag?.dial)turn(e)}
 dial.onpointerup=()=>drag=null
 dial.onwheel=e=>{drag={x:0,y:0,a:angle};turn({clientX:-Math.sign(e.deltaY)*14,clientY:0});drag=null}
 const bindings=['KeyZ','KeyS','KeyX','KeyD','KeyC','KeyV','KeyG','KeyB','KeyH','KeyN','KeyJ','KeyM','KeyQ','Digit2','KeyW','Digit3','KeyR','KeyY','Digit6','KeyU','Digit7','KeyI','Digit8','KeyO','KeyP']
 window.onkeydown=e=>{
 if(e.repeat)return
 if(e.code==='KeyE'){explore();return}
 if(e.code==='KeyT'){playFilm();return}
 if(mode!=='explore')return
 if(e.code==='Space'){e.preventDefault();sustain=true}
 if(e.key==='Shift')softHeld=true
 let k=bindings.indexOf(e.code);if(k>=0)hit(Q[k+27],e.code)
 }
 window.onkeyup=e=>{
 if(mode!=='explore')return
 if(e.code==='Space')pedalOff()
 if(e.key==='Shift')softHeld=false
 lift(e.code)
 }
 window.onblur=()=>{if(mode==='explore'){for(let k of active.keys())lift(k);pedalOff();softHeld=false;drag=null}}
 canvas.onwheel=e=>{if(mode==='explore'){e.preventDefault();orbit.radius=max(3.1,min(5600,orbit.radius*exp(.0016*e.deltaY)))}}
 canvas.onpointerdown=e=>{
 if(mode!=='explore')return
 canvas.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY,a:orbit.az,b:orbit.el}
 }
 canvas.onpointermove=e=>{
 if(!drag||drag.dial)return
 orbit.az=drag.a-(e.clientX-drag.x)*.006;orbit.el=max(-.77,min(1.52,drag.b+.005*(e.clientY-drag.y)))
 }
 canvas.onpointerup=e=>{
 if(!drag||drag.dial)return
 if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<6){
 let rect=canvas.getBoundingClientRect(),p=new T.Vector2((e.clientX-rect.left)/rect.width*2-1,1-2*(e.clientY-rect.top)/rect.height),ray=new T.Raycaster()
 ray.setFromCamera(p,cam)
 let best=Infinity,q0
 for(let q of Q){
 let k=q.key,h=q.hammer
 for(let [x,y,z,w,ht,d] of [[k.x,-85,q.black?434:461,q.black?14:22,q.black?52:22,q.black?112:152],[h.x,h.y-19,h.z,11,44,23]]){
 let center=V(x,y,z).sub(em.eye),point=ray.ray.intersectBox(new T.Box3().setFromCenterAndSize(center,V(w,ht,d)),V())
 if(point&&point.length()<best){best=point.length();q0=q}
 }}
 if(q0){let id=Symbol();hit(q0,id);let v=active.get(id);v.pointer=true}
 }
 drag=null
 }
 let lag=16,ticks=0
 function animate(now){
 requestAnimationFrame(animate)
 let elapsed=(now-prev)/1000;prev=now
 if(mode==='film'){
 let t=ctx.currentTime-filmStart
 if(t>=50){explore();return}
 draw(max(0,t))
 }else if(mode==='explore'){
 em.time+=min(.09,elapsed)*rate
 for(let v of voices)if(!v.started&&v.e.start<=em.time){v.src.start();v.started=true}
 for(let [k,v] of active)if(v.pointer&&em.time>v.e.start+.7)lift(k)
 em.sustain=mix(em.sustain,sustain?1:0,cl(elapsed*rate*17));em.soft=mix(em.soft,softHeld?1:0,cl(elapsed*rate*11))
 let {radius:r,az:a,el:h}=orbit
 let to=V(hx,27.6,-.08).lerp(V(0,-43,-196),step(80,1950,r))
 em.eye=to.clone().add(V(sin(a)*cos(h),sin(h),cos(a)*cos(h)).multiplyScalar(r));em.to=to;em.fov=57
 draw(0,em)
 lag=.94*lag+.06*min(100,elapsed*1000)
 if(++ticks>95){if(lag>26&&W>608)resize(max(608,W-128));else if(lag<15&&W<1080)resize(min(1080,W+64));ticks=0}
 }}
 play.onclick=playFilm
 draw(0)
 await new Promise(y=>requestAnimationFrame(()=>requestAnimationFrame(y)))
 stereo=buildMusic()
 play.className=''
 requestAnimationFrame(animate)
}

