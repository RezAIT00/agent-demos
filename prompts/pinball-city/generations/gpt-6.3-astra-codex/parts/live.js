const btn=document.querySelector('button'),surface=rr.domElement;
let mode='intro',paused=false,ctxAudio,source,stamp=0,time=0,table=null,pull=0,keys=new Set(),ride=false,sourceTime=0,drag=null,clock=0,rot=.32,til=.68,dist=370,anchor=v3(-53,14,400),gameAudio=null;
function sound(){
 if(!ctxAudio)ctxAudio=new AudioContext({sampleRate:sr});ctxAudio.resume();
}
function stopMusic(){if(source){source.stop();source=null}}
function runMusic(){
 sound();stopMusic();if(!gameAudio){let audio=compose();gameAudio=ctxAudio.createBuffer(2,samples,sr);for(let i=0;i<2;i++)gameAudio.copyToChannel(audio[i],i)}
 source=ctxAudio.createBufferSource();source.buffer=gameAudio;source.connect(ctxAudio.destination);source.start(0,time);
 sourceTime=ctxAudio.currentTime-time;
}
function tap(id,n,x){
 sound();let [len,gain]=profile(id),a=ctxAudio.createBuffer(2,Math.ceil(len*sr),sr);
 voice(id,n,len,gain*.66,0,cl(x/505,-.41,.41),a.getChannelData(0),a.getChannelData(1),600);
 let s=ctxAudio.createBufferSource();s.buffer=a;s.connect(ctxAudio.destination);s.start()
}
function enter(m){
 stopMusic();sound();districts.visible=false;U.warning.value=0;btn.hidden=true;paused=false;mode=m;time=clock=0;
 if(m==='film')runMusic();
 if(m==='play'){table=init(false);table.balls[0].waiting=true;table.awards=0;table.strike=0;table.tilted=0;table.spinStart=-20;pull=0;keys.clear()}
 if(m==='explore'){til=.63;rot=.36;dist=290;anchor.set(-60,17,404)}
 stamp=performance.now();
}
function pause(){if(mode==='intro')return;paused=!paused;if(mode==='film'){if(paused)stopMusic();else runMusic()}stamp=performance.now()}
function nudge(){
 if(mode!=='play'||paused)return;
 table.tilt+=.4;if(table.tilt>1){table.tilted=table.t+2.5;table.keys=[false,false];return}
 for(let b of table.balls)if(!b.waiting&&b.alive){b.v+=b.x>0?-137:137;b.w-=102}
}
function fire(){if(!table||mode!=='play'||paused)return;
 let b=table.balls.find(b=>b.waiting);
 if(b){b.waiting=false;b.w=-(890+pull*3070);logHit(table,b,'launch');tap('launch',tune('launch',table.t),235)}
 pull=0
}
function press(code,on){
 let before=keys.has(code);if(before===on)return;
 if(on)keys.add(code);else keys.delete(code);
 if(mode==='play'){
 if(code==='ArrowDown'&&!on)fire();
 if(code==='KeyN'&&on)nudge();
 if(code==='KeyC'&&on)ride=!ride;
 if(code==='ShiftLeft'||code==='KeyZ')table.keys[0]=on;
 if(code==='ShiftRight'||code==='Slash')table.keys[1]=on
 }}
function controls(e){if(e.repeat)return;let on=e.type==='keydown';
 if(['Space','ArrowDown','Slash','ShiftLeft','ShiftRight'].includes(e.code))e.preventDefault();
 if(on){if(e.code==='KeyT')return enter('film');if(e.code==='KeyE')return enter('explore');if(e.code==='KeyP')return enter('play');if(e.code==='Space')return mode==='intro'?enter('film'):pause()}
 press(e.code,on)
}
function pickNote(e){
 let r=surface.getBoundingClientRect(),ray=new T.Raycaster();ray.setFromCamera(new T.Vector2(2*(e.clientX-r.left)/r.width-1,1-2*(e.clientY-r.top)/r.height),cam);
 let res=ray.intersectObjects(scene.children,true).find(h=>h.object.isMesh&&h.object.material!==glMat);
 if(!res)return;
 let p=res.point;anchor.copy(p);let entries=[...pops.map(([x,z],i)=>[x,z,'crown'+i]),...drops.map(([x,z],i)=>[x,z,'spire'+i]),[178,312,'turbine'],[-52,947,'gate0'],[52,947,'gate1'],[27,161,'stadium'],[-26,617,'socket'],[-173,512,'hangar'],[235,904,'launch'],[37,536,'highway'],[-93,795,'sling'],[93,795,'sling'],...gateX.map((x,i)=>[x,61,'arch'+i])];
 let near=h=>hypot(h[0]-p.x,h[1]-p.z),best=entries.sort((a,b)=>near(a)-near(b))[0],id=near(best)<63?best[2]:'orbit';
 if(p.x>10&&p.x<63&&p.z>208&&p.z<671&&p.y>10)id='highway';
 tap(id,tune(id,lo),p.x)
}
function manualCam(pos,target,fov){
 cam.position.copy(pos);focus=pos.distanceTo(target);cam.fov=fov;cam.near=cl(focus*.004,.16,3);cam.far=7500;cam.lookAt(target);cam.updateProjectionMatrix()
}
function freeCam(){
 let v=v3(sin(rot)*cos(til),sin(til),cos(rot)*cos(til)).multiplyScalar(dist);manualCam(v.add(anchor),anchor,52)
}
function liveCam(){
 let b=table.balls.find(h=>h.alive)||table.balls[0];
 if(ride)manualCam(v3(b.x*.82,b.y+79,b.z+125),v3(b.x,b.y,b.z-16),58);
 else manualCam(v3(0,967,1302),v3(0,4,616),49)
}
let previousButtons=[];
function padPoll(){
 let pad=navigator.getGamepads?.().find(x=>x);if(!pad)return;
 for(let [i,key] of [[4,'ShiftLeft'],[5,'ShiftRight'],[0,'ArrowDown'],[2,'KeyN'],[3,'KeyC']]){
 let on=!!pad.buttons[i]?.pressed;if(on!==!!previousButtons[i]){press(key,on);previousButtons[i]=on}}
}
let districts=build(sub(0,0,0),()=>{for(let i=0;i<4;i++)box(-215+15*i,18,670,12,38+7*i,13,palette[i],facade)});
compile();districts.visible=false;
function simulateGame(delta){
 let a=table;padPoll();if(keys.has('ArrowDown'))pull=min(1,pull+delta*1.09);
 a.tilt=max(0,a.tilt-delta*.32);if(a.t<a.tilted)a.keys.fill(false);
 U.warning.value=max(smooth(.26,.95,a.tilt),a.t<a.tilted?1:0);
 let mark=a.events.length;clock+=delta;
 while(clock>=dt){tick(a);clock-=dt}
 for(let e of a.events.slice(mark)){
 if(e.id==='turbine')a.spinStart=e.t;
 if(a.reset&&a.reset!==a.lastReset){a.lastReset=a.reset;a.awards++}
 if(e.id!=='drain')a.strike++;
 tap(e.id,tune(e.id,e.t%hi),e.x)}
 if(a.balls.every(b=>!b.alive)){a.balls=[orb(...launch)];a.balls[0].waiting=true;pull=0}
 let state=snapshot(a);state.film=false;state.t=a.t;state.q=a.flips;state.bank=a.bank;
 if(state.balls[0]&&a.balls[0].waiting)state.balls[0].z=launch[1]+pull*33;
 districts.visible=a.awards>0;districts.scale.y=cl(.7+.12*a.awards,0,1.74);
 draw(time,state,liveCam)
}
let liveFrames=0,nextDraw=0;
function loop(now){
 if(document.hidden||mode==='intro'||paused){nextDraw=0;requestAnimationFrame(loop)}else{nextDraw=max(now,nextDraw)+1000/60;setTimeout(()=>loop(performance.now()),max(0,nextDraw-performance.now()-.55))}let d=cl((now-stamp)/1000,0,.1);stamp=now;
 if(paused||mode==='intro')return;
 liveFrames++;time+=d;
 if(mode==='film'){
 time=ctxAudio.currentTime-sourceTime;
 if(time>=40){enter('explore');return}
 renderAt(time)
 }else if(mode==='explore'){let a=pose(0);draw(time%end,a,freeCam)}
 else simulateGame(d)
}
if(!offline){
 btn.classList.remove('loading');btn.onclick=()=>enter('film');
 window.addEventListener('keydown',controls);window.addEventListener('keyup',controls);
 window.addEventListener('blur',()=>{if(mode==='play'){keys.clear();table.keys.fill(false)}});
 surface.onpointerdown=e=>{if(mode==='intro')return enter('film');if(mode==='film')return pause();
 if(mode==='explore'){surface.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY,rot,til]}};
 surface.onpointermove=e=>{if(drag){rot=drag[2]-(e.clientX-drag[0])*.006;til=cl(drag[3]+(e.clientY-drag[1])*.005,.034,1.563)}};
 surface.onpointerup=e=>{if(drag&&hypot(e.clientX-drag[0],e.clientY-drag[1])<5)pickNote(e);drag=null};
 surface.onwheel=e=>{if(mode==='explore'){e.preventDefault();dist=cl(dist*exp(e.deltaY*.0014),6,2850)}};
 requestAnimationFrame(loop)
}
window.stats=()=>({mode,time,paused,ride,pull,liveFrames,game:table?.t,hits:table?.events.length,balls:table?.balls.map(b=>[b.x,b.y,b.z]),tilt:table?.tilt});

