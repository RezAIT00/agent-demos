const $=id=>document.getElementById(id)
const interaction=()=>{
 let status='preview',film='wide',t=0,paused=false,manual=null,playingTurn=null,anchor=null,follow=true,selected=0,seat=-1,poseStart=null,routeLength=192
 let held=new Set,grab=new Map,focus=V(),orbitRadius=220,prev=performance.now(),idle=prev,toast=0,menu=false,initAudio=false,muted=false,ctx,source,audioToken=0,walkingHeight=1.68,landing=null
 const ray=new T.Raycaster,ui=['open','bar','turner','pad'],label=$('label'),sel=$('country')
 const q=()=>cam.quaternion.clone(),now=()=>performance.now()
 const say=(s,d=2200)=>{label.textContent=s;label.hidden=false;toast=now()+d}
 const wake=()=>{idle=now();ui.forEach(k=>$(k).classList.remove('fade'))}
 const panel=open=>{menu=open;$('menu').hidden=!open;$('open').setAttribute('aria-expanded',String(open));wake()}
 const adjust=()=>{if(status==='film'&&film==='vertical'){let h=min(1920,Math.round(innerHeight*devicePixelRatio),Math.round(innerWidth*devicePixelRatio*16/9));resize(floor(h*9/16),h);canvas.style.objectFit='contain';return}canvas.style.objectFit='fill';let scale=min(devicePixelRatio,1.6,2048/max(innerWidth,innerHeight));resize(max(1,floor(innerWidth*scale)),max(1,floor(innerHeight*scale)))}
 adjust();addEventListener('resize',adjust)
 function makeAudio(){
 if(!ctx)ctx=new AudioContext({sampleRate:48000})
 ctx.resume()
 }
 function stop(){audioToken++;if(source){source.stop();source.disconnect();source=null}}
 async function listen(){
 stop()
 if(!ctx||muted||paused||status!=='film')return
 let token=audioToken
 let buf=await window.renderAudio(film)
 if(audioToken!==token||t>=buf.duration)return
 source=ctx.createBufferSource();source.buffer=buf;source.connect(ctx.destination);source.start(0,t)
 }
 function ambience(){
 if(!ctx)return
 const on=!muted&&!paused&&status!=='film'&&status!=='preview'
 window.updateWorldAudio(ctx,on,status==='aboard'?seat:-1)
 }
 function controls(){
 $('launch').hidden=status!=='preview'
 $('bar').hidden=status==='preview';$('seek').max=routeLength;$('seek').value=min(routeLength,t)
 $('stamp').textContent=floor(t/60)+':'+('0'+floor(t%60)).slice(-2)
 $('toggle').textContent=paused?'Resume':'Pause';$('mute').textContent=muted?'Muted':'Sound on'
 $('turner').hidden=!(status==='overview'||(menu&&status!=='film'&&status!=='preview'))
 $('pad').hidden=status!=='walk'&&status!=='fly'
 $('horizon').textContent=(follow?'Local':'Sky')+' horizon · L'
 let u=phase,deg=Math.round(180*u)
 $('handle').setAttribute('cx',77-62*cos(PI*u));$('handle').setAttribute('cy',74-62*sin(PI*u))
 $('degrees').textContent=deg+'°';$('turner').setAttribute('aria-valuenow',deg)
 if(now()>toast)label.hidden=true
 if(!menu&&now()-idle>3400&&status!=='preview'&&!paused&&grab.size===0&&document.activeElement?.tagName!=='INPUT')ui.forEach(k=>$(k).classList.add('fade'))
 }
 async function play(mode='wide',reset=true){
 makeAudio();panel(false);stop();let token=audioToken
 if(reset){t=0;switches.fill(false);operatedAt.fill(-999);film=mode;seat=-1;muted=false}
 routeLength=film==='vertical'?24:192
 status='film';adjust();manual=null;anchor=null;playingTurn=null;poseStart=null;paused=false;landing=null
 controls();wake()
 if(!musicCache[film]&&!muted){say('Preparing sound…',8000);paused=true;await window.renderAudio(film);if(token!==audioToken)return;paused=false;toast=0}
 prev=now();listen()
 }
 function exit(next='orbit'){
 if(status==='film'||status==='preview'){stop();let real=clock;t=real;film='wide';routeLength=192;anchor=null;focus=cam.position.clone().addScaledVector(camDir(),max(1.4,min(850,cam.position.length()*.24)));orbitRadius=focus.distanceTo(cam.position)}
 status=next;if(W<H&&innerWidth>innerHeight)adjust();poseStart=null;wake()
 }
 function toggle(){paused=!paused;if(!paused){prev=now();listen()}else stop();wake();controls()}
 function findFace(){
 let d=Infinity,idx=0
 for(let i=0;i<16;i++){let p=faces[i].worldToLocal(cam.position.clone()),v=abs(p.y)+max(0,abs(p.x)-p.z*.412)+max(0,500-p.z)+max(0,p.z-3600)
 if(v<d){d=v;idx=i}}
 return idx
 }
 function bind(m){anchor=m;follow=!!m}
 function localUp(){return anchor&&follow?Y.clone().transformDirection(anchor.matrixWorld):Y.clone()}
 function go(frame,eye,at,mode,name,instant=false){
 exit(mode);panel(false);bind(frame===scene?null:frame)
 let p=place(frame,eye),f=place(frame,at),target=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().lookAt(p,f,localUp()))
 orbitRadius=p.distanceTo(f);focus=f
 if(instant||cam.position.distanceTo(p)<10){cam.position.copy(p);cam.quaternion.copy(target);cam.fov=52}
 else{poseStart={t:now(),p:cam.position.clone(),q:q(),f:cam.fov,frame,eye,at,duration:mode==='overview'?1360:1040}}
 if(name)say(name)
 }
 function choose(i){
 selected=i;sel.value=i
 const hint=countries[i]?.interact||'Use object'
 document.querySelector('[data-act="use"]').textContent=hint
 document.querySelector('[data-act="ferry"]').textContent=i===11?'Star Ferry':'Sydney ferry'
 }
 // Walkable local rectangles on the moving transport. The side platform
 // has the same origin and orientation as the station in train.js.
 const midwayFrame=group(rail,0,0,3609)
 midwayFrame.rotation.x=PI/2;midwayFrame.updateWorldMatrix(true,false)
 const floors=new Map([[midwayFrame,[-5.73,-2.54,-106,106,1.31]],[hubs[0],[-1.9,1.9,-1.75,1.73,.04]]])
 railCars.forEach(g=>floors.set(g,[-.36,.36,-8.52,6.21,1.27]))
 for(let b of vessels)floors.set(b,b.parent===faces[11]?[-1.71,1.71,10.52,13.53,3.96]:[-3.73,3.73,9.01,12.1,4.94])
 const labelFrame=g=>g===midwayFrame?'station':g===hubs[0]?'lift':railCars.includes(g)?'train':vessels.includes(g)?'ferry':faces.includes(g)?names[faces.indexOf(g)]:'world'
 function boardWalk(){
  let on=anchor,local=on.worldToLocal(cam.position.clone()),[x0,x1,z0,z1,h]=floors.get(on)
  let x=min(x1,max(x0,local.x)),z=min(z1,max(z0,local.z))
  if(railCars.includes(on)){x=0;z=-4.8}
  go(on,[x,h+1.62,z],[x,h+1.48,z+8],'walk','Walking on the '+labelFrame(on),true)
 }
 function platform(){
  seat=-1
  let z=max(-98,min(98, -railCars[0].position.y-23.15))
  go(midwayFrame,[-2.71,2.985,z],[.16,2.86,z+7.89],'walk','Midway station',true)
 }
 let destination=''
 function arrive(which){
 let i=selected,c=countries[i],f=faces[i],name=names[i],label=which
 destination=which
 if(which==='platform'){platform();return}
 if(which==='lift'){
 seat=-1;choose(phase>.5?11:3)
 let g=hubs[0]
 if(g)go(g,[0,1.63,.31],[0,1.44,12],'aboard','Rio to Hong Kong',true)
 return
 }
 if(which==='ferry'){
 seat=-1
 let idx=i===11?11:6,vessel=vessels.find(g=>g.parent===faces[idx])
 if(vessel){
 choose(idx)
 let hk=idx===11
 go(vessel,hk?[1.14,5.6,12.45]:[2.12,6.57,10.49],hk?[1.1,5.4,39]:[5,5.28,36],'aboard',hk?'Star Ferry':'Sydney Harbour',true)
 }return
 }
 if(!c)return
 let room=which==='section'?junctions[i%8]:c,frame=which==='section'?sections[i%8]:f
 let key=({aerial:'match',sit:'inside',behind:'back'})[which]||which
 let v=room?.views?.[key]||room?.views?.match
 if(!v)return
 let [eye,at,lens,when]=v
 if(which==='sit'){eye=eye.slice();eye[1]-=.39;at=at.slice();at[1]-=.29}
 if(which==='aerial')label='Landscape'
 if(which==='inside')label=c.interact||'Interior'
 if(which==='section')name=names[i%8]+' / '+names[i%8+8]
 if(which==='action'||which==='moment'){
 exit();anchor=null;manual=i>=8?1:0;playingTurn=null
 t=when??visitTime(i)+3;state(t,manual)
 }
 let mode=which==='street'||which==='inside'?'walk':which==='macro'?'macro':'orbit'
 go(frame,eye,at,mode,name+'   /   '+label,which!=='aerial')
 if(poseStart)poseStart.lens=lens||52;else cam.fov=lens||52
 }
 function operate(i){choose(i);switches[i]=!switches[i];operatedAt[i]=clock
 say(names[i]+' / '+(switches[i]?countries[i]?.interact:'Reset'))
 if(ctx&&!muted){let o=ctx.createOscillator(),g=ctx.createGain();o.type='triangle';o.frequency.setValueAtTime(284,ctx.currentTime);o.frequency.exponentialRampToValueAtTime(71,ctx.currentTime+.38);g.gain.setValueAtTime(.048,ctx.currentTime);g.gain.exponentialRampToValueAtTime(.0001,ctx.currentTime+.43);o.connect(g);g.connect(ctx.destination);o.start();o.stop(ctx.currentTime+.5)}}
 function perform(a,shift=false){
 wake()
 if(a==='replay'||a==='v')return play(a==='v'?'vertical':'wide')
 if(a==='t'){t=min(191.99,t);film='wide';return play('wide',false)}
 if(a===' '){if(status==='preview')play();else toggle();return}
 if(a==='m'){makeAudio();muted=!muted;listen();controls();say(muted?'Muted':'Sound on');return}
 if(a==='use'){
 if(status==='film'||status==='preview'||dist(cabins[selected])>12)arrive('inside')
 panel(false);operate(selected);return}
 if(a==='0'){go(scene,phase>.13&&phase<.87?[1350,12380,10960]:[1250,7900,6450],[0,0,0],'overview','Drag the arc to turn the continents');return}
 if(/^[1-8]$/.test(a)){choose(+a-1+(shift?8:0));arrive('aerial');return}
 if(a==='c'){go(scene,[28,104,546],[0,0,77],'orbit','The central ocean');return}
 if(a==='r'){
 seat=(seat+1)%3;choose(phase>.5?8:0)
 let v=[[[.66,2.56,1.98],[2.6,2.49,1.86]],[[0,2.78,-7.26],[0,2.68,5.04]],[[.33,2.84,4.54],[.28,2.6,12.44]]][seat]
 go(railCars[seat===0?1:0],...v,'aboard',['Window seat','Aisle','Behind the cab'][seat],true);return
 }
 if(a==='b'){
 if(status==='preview'||status==='film'){exit('overview');go(scene,[1680,10640,10720],[0,0,0],'overview','The Great Turn')}
 let u=phase;manual=u;playingTurn={start:clock,u,end:u>.5?0:1};paused=false;panel(false);say('Turning toward '+(u>.5?'A':'B'));return
 }
 if(a==='l'){if(status==='film'||status==='preview')exit();if(!anchor){choose(findFace());anchor=faces[selected];follow=false}follow=!follow;say(follow?'Local horizon':'Sky horizon');return}
 if(a==='orbit'){exit();panel(false);say('Orbit');return}
 if(a==='f'){exit('fly');panel(false);say('Flight · WASD and Q / E');return}
 if(a==='step'){
 if(railCars.includes(anchor)&&abs(railCars[0].position.y)<109&&railCars[0].position.z>3608){platform();return}
 let vessel=vessels.includes(anchor)
 if(!vessel)choose(findFace())
 arrive('street');seat=-1;return
 }
 if(a==='g'){
 if(status==='aboard'&&floors.has(anchor)){boardWalk();return}
 exit('walk');panel(false);choose(findFace());bind(faces[selected])
 let p=anchor.worldToLocal(cam.position.clone());p.z=min(3499,max(650,p.z));p.x=max(-p.z*.39,min(p.z*.39,p.x));if(Math.hypot(p.x,p.z)>3560)p.multiplyScalar(3550/Math.hypot(p.x,p.z))
 let h=Ht(selected,p.x,p.z)
 if(h<0){let v=countries[selected]?.views?.street;if(v){arrive('street');return}}
 let feet=surfaceBelow(anchor,p,max(6,p.y-h+4))
 if(Number.isFinite(feet))h=feet
 p.y=h+walkingHeight;cam.position.copy(anchor.localToWorld(p));cam.up.copy(localUp());cam.lookAt(cam.position.clone().add(V(0,0,-1).transformDirection(anchor.matrixWorld)));say(names[selected]+' · On foot');return
 }
 arrive(a)
 }
 function setPhase(u){
 if(status==='preview'||status==='film')exit('overview')
 playingTurn=null;manual=cl(u);wake()
 }
 function surfaceBelow(ref,p,height=2.3){
 let ray=new T.Raycaster(place(ref,[p.x,p.y+.39,p.z]),V(0,-1,0).transformDirection(ref.matrixWorld),0,height+1)
 let hit=intersectScene(ray,ref,true)
 return hit?p.y+.39-hit.distance:NaN
 }
 function pickAt(x,y,only=false){
 cam.updateMatrixWorld();ray.setFromCamera({x:2*x/innerWidth-1,y:1-2*y/innerHeight},cam)
 ray.far=only?16:30000
 return intersectScene(ray,only?faces[selected]:scene,false)
 }
 function hitFocus(x,y){let hit=pickAt(x,y)
 if(hit){focus=hit.point;orbitRadius=hit.distance}
 else{orbitRadius=max(1.2,min(1300,cam.position.length()*.19));focus=cam.position.clone().addScaledVector(camDir(),orbitRadius)}
 }
 function rotate(dx,dy,orbit){
 let up=localUp(),dir=camDir(),diff=cam.position.clone().sub(focus),eye=asinSafe(dir.dot(up)),rot=new T.Quaternion().setFromAxisAngle(up,-dx*.004)
 let tilt=new T.Quaternion().setFromAxisAngle(X.clone().applyQuaternion(cam.quaternion),min(1.54-eye,max(-1.54-eye,-dy*.004)))
 rot.multiply(tilt)
 if(orbit)cam.position.copy(focus).add(diff.applyQuaternion(rot))
 cam.quaternion.premultiply(rot).normalize()
 }
 function asinSafe(v){return Math.asin(max(-1,min(1,v)))}
 function pan(dx,dy){let v=V(-dx,dy,0).multiplyScalar(orbitRadius*1.07/innerHeight).applyQuaternion(cam.quaternion);cam.position.add(v);focus.add(v)}
 function dolly(x,y,f){hitFocus(x,y);let next=max(.079,min(24500,orbitRadius*f));cam.position.sub(focus).setLength(next).add(focus);orbitRadius=next}
 canvas.addEventListener('contextmenu',e=>e.preventDefault())
 canvas.addEventListener('pointerdown',e=>{
 panel(false);makeAudio();if(status==='preview'||status==='film'||poseStart)exit()
 let x=e.clientX,y=e.clientY;canvas.setPointerCapture(e.pointerId);grab.set(e.pointerId,{x,y,x0:x,y0:y,button:e.button})
 if(grab.size===1)hitFocus(x,y)
 })
 canvas.addEventListener('pointermove',e=>{
 wake();let p=grab.get(e.pointerId);if(!p)return
 let x=e.clientX,y=e.clientY,dx=x-p.x,dy=y-p.y
 if(grab.size===2){
 let a=[...grab.values()].find(v=>v!==p),l=Math.hypot(a.x-p.x,a.y-p.y),d=Math.hypot(a.x-x,a.y-y)
 if(d>1&&l>1)dolly((a.x+x)*.5,(a.y+y)*.5,l/d)
 }else if(p.button===2||e.shiftKey)pan(dx,dy)
 else rotate(dx,dy,!['walk','fly','aboard'].includes(status))
 p.x=x;p.y=y
 })
 canvas.addEventListener('pointerup',e=>{let p=grab.get(e.pointerId);grab.delete(e.pointerId)
 if(p&&Math.hypot(p.x0-p.x,p.y0-p.y)<5&&p.button===0){
 let i=findFace()
 if(dist(cabins[i])<11){choose(i);let h=pickAt(p.x,p.y,true);if(h)operate(i)}
 }})
 canvas.addEventListener('pointercancel',e=>grab.delete(e.pointerId))
 canvas.addEventListener('wheel',e=>{e.preventDefault();if(['preview','film'].includes(status)||poseStart)exit();wake();dolly(e.clientX,e.clientY,exp(max(-1,min(1,e.deltaY*.0013))))},{passive:false})
 const handleArc=e=>{let b=$('turner').getBoundingClientRect(),a=atan2(max(0,b.top+74-e.clientY),b.left+b.width*.5-e.clientX);setPhase(a/PI)}
 $('turner').onpointerdown=e=>{$('turner').setPointerCapture(e.pointerId);handleArc(e)}
 $('turner').onpointermove=e=>{if($('turner').hasPointerCapture(e.pointerId))handleArc(e)}
 $('turner').onkeydown=e=>{if(e.key.startsWith('Arrow')){setPhase(phase+(e.key==='ArrowLeft'?-.025:.025));e.preventDefault()}}
 for(let i=0;i<16;i++)sel.add(new Option((i>7?'B':'A')+' '+(i%8+1)+'   ·   '+names[i],i))
 sel.onchange=()=>choose(+sel.value)
 $('launch').onclick=()=>play();$('open').onclick=()=>panel(!menu);$('toggle').onclick=toggle;$('return').onclick=()=>perform('t');$('restart').onclick=()=>play();$('mute').onclick=()=>perform('m')
 $('seek').oninput=e=>{stop();t=+e.target.value;status='film';anchor=null;poseStart=null;playingTurn=null;manual=null;paused=true;wake()}
 $('seek').onchange=()=>{if(!paused)listen()}
 document.querySelectorAll('[data-act]').forEach(b=>b.onclick=()=>perform(b.dataset.act))
 document.querySelectorAll('[data-key]').forEach(b=>{b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);held.add(b.dataset.key)};b.onlostpointercapture=()=>held.delete(b.dataset.key)})
 addEventListener('keydown',e=>{
 if(e.altKey||e.metaKey||e.ctrlKey||e.target===sel)return
 let a=e.shiftKey&&/^Digit[1-8]$/.test(e.code)?e.code.slice(-1):e.key.toLowerCase()
 if(a==='escape'){panel(false);return}
 if(a===' '&&e.target.tagName==='BUTTON'&&e.target.matches(':focus-visible'))return
 if(['w','a','s','d','q','e','shift'].includes(a)){if(a!=='shift'&&!['fly','walk'].includes(status))perform('f');held.add(a);wake();return}
 if(!e.repeat&&'012345678crfgbl tm'.includes(a)){e.preventDefault();perform(a,e.shiftKey)}
 })
 addEventListener('keyup',e=>held.delete(e.key.toLowerCase()));addEventListener('blur',()=>{held.clear();grab.clear()})
 document.addEventListener('focusin',wake);document.addEventListener('pointermove',wake)
 function move(dt){
 let right=X.clone().applyQuaternion(cam.quaternion),f=camDir(),up=localUp(),walk=status==='walk'
 if(walk){f.projectOnPlane(up).normalize();right.projectOnPlane(up).normalize()}
 let axis=(a,b)=>(held.has(a)?1:0)-(held.has(b)?1:0)
 let v=f.multiplyScalar(axis('w','s')).addScaledVector(right,axis('d','a')).addScaledVector(up,walk?0:axis('e','q'))
 if(!v.lengthSq())return
 let alt=abs(abs(cam.position.y)-450)
 if(anchor&&faces.includes(anchor)){
 let v=anchor.worldToLocal(cam.position.clone())
 alt=max(.5,v.y-max(0,Ht(faces.indexOf(anchor),v.x,v.z)))
 }
 let ring=abs(Math.hypot(cam.position.x,cam.position.z)-325)+abs(cam.position.y)
 alt=min(alt,max(.7,ring-74))
 let speed=walk?3.36:max(2.8,min(3200,alt*.74+4))
 if(dist(girl)<20||dist(cabins[selected])<35)speed=walk?2.2:4.4
 if(held.has('shift'))speed*=5
 let amount=speed*dt,dir=v.normalize(),next=cam.position.clone().addScaledVector(dir,amount)
 if(walk&&floors.has(anchor)){
 let p=anchor.worldToLocal(next),[x0,x1,z0,z1,h]=floors.get(anchor)
 p.x=min(x1,max(x0,p.x));p.z=min(z1,max(z0,p.z));p.y=h+1.62
 next=anchor.localToWorld(p)
 }else if(walk&&anchor){
 let p=anchor.worldToLocal(next)
 p.x=min(.412*p.z,max(-.412*p.z,p.x));p.z=max(502,min(sqrt(3599**2-p.x**2),p.z))
 let y=surfaceBelow(anchor,p,3.2)
 if(!Number.isFinite(y))y=Ht(selected,p.x,p.z)
 if(y+1.68>p.y+.46||y+1.68<p.y-1.27)return
 p.y=y+1.68
 next=anchor.localToWorld(p)
 }
 if(amount<440&&intersectScene(new T.Raycaster(cam.position,dir,.001,amount+.14),walk?anchor:scene,true))return
 cam.position.copy(next);focus.addScaledVector(dir,amount)
 }
 function frame(ms){
 let dt=min(.1,(ms-prev)*.001);prev=ms
 if(status==='preview'){let u=.14+.13*sin(ms*.00166-1.56);state(u);route(u)}
 else if(status==='film'){
 if(!paused)t=min(routeLength,t+dt)
 let v=film==='vertical';state(v?vtime(t):t);route(t,v)
 if(t>=routeLength&&!paused){seat=0;exit('aboard');bind(railCars[0]);say('Explore the world')}
 }else{
 if(!paused)t+=dt
 if(playingTurn){let u=cl((t-playingTurn.start)/40);manual=mix(playingTurn.u,playingTurn.end,turnShape(72+u*52));if(u===1)playingTurn=null}
 let before=anchor?.matrixWorld.clone()
 if(status==='overview'&&playingTurn&&!poseStart&&!held.size&&!grab.size){
  let part=manual??phase,length=cam.position.length(),needs=10100+5760*ss(0,.27,min(part,1-part))
  if(length<needs)cam.position.setLength(mix(length,needs,cl(dt*5)))
 }
 state(t,manual??turnShape(t))
 if(anchor&&before){
 let change=new T.Matrix4().multiplyMatrices(anchor.matrixWorld,before.invert())
 cam.position.applyMatrix4(change);focus.applyMatrix4(change);if(follow)cam.quaternion.premultiply(new T.Quaternion().setFromRotationMatrix(change))
 }
 if(poseStart){let a=poseStart,v=ss(0,1,(ms-a.t)/a.duration),to=place(a.frame,a.eye),at=place(a.frame,a.at)
 cam.position.copy(a.p).lerp(to,v);cam.position.y+=.28*sin(v*PI)*a.p.distanceTo(to)
 let q=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().lookAt(to,at,localUp()));cam.quaternion.copy(a.q).slerp(q,v);cam.fov=mix(a.f,a.lens||52,v);focus=at
 if(v===1)poseStart=null
 }else if(held.size)move(dt)
 }
 draw(status==="film"||status==="preview"?1000:orbitRadius);controls();ambience();requestAnimationFrame(frame)
 }
 choose(0)
 window.live={back:i=>{choose(i);arrive('behind')},perform,go,arrive,choose,setPhase,operate,details:()=>({status,film,t,paused,phase,selected,seat,follow,frame:labelFrame(anchor),position:cam.position.toArray(),local:anchor?.worldToLocal(cam.position.clone()).toArray(),switches:[...switches]})}
 requestAnimationFrame(frame)
}
