function place(ref,p){return V(...p).applyMatrix4(ref.matrixWorld)}
function route(t,vert=false){
 let keys=[],K=(a,ref,p,o,f=53,up=Y)=>{let v=place(ref,p),w=place(ref,o),q=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().lookAt(v,w,up));keys.push({a,v,q,f})}
 let w=(a,p,o,f)=>K(a,scene,p,o,f),railKey=(a,p,o,f)=>K(a,rail,p,o,f),tr=(a,p,o,f,up=Y)=>K(a,railCars[0],p,o,f,up)
 let overview=[1250,7510,5960],focus=[0,0,0]
 if(vert){
 if(t<6){
 tr(0,[29,7.7,31],[5.1,-6.85,-2.64],72);tr(2,[66,19,34],[4,-4,-22],69);railKey(4.65,[330,190,4009],[0,99,3530],65);railKey(6,[590,48,4550],[0,0,3330],62)
 }else if(t<12){
 w(6,[3380,5780,14270],[0,160,300],67);w(9,[0,10700,17000],[0,290,90],71);w(10.37,[-1400,9740,17400],[0,190,50],71);w(12,[-4470,2090,12028],[0,0,830],63)
 }else if(t<18){
 if(typeof eclipsePortrait!=='undefined'){for(let key of eclipsePortrait)w(...key)}else {w(12,[58,49,482],[0,0,318],57);w(13.88,[4,3,369],[0,0,332],58);w(15.8,[0,-.15,345],[0,0,334],62);w(18,[-4,1.2,343],[1,0,335],64)}
 }else{tr(18,[3.83,2.94,.35],[1.35,2.39,0],51);tr(20,[3.52,2.916,.06],[1.36,2.38,0],56);tr(24,[3.38,2.914,-.033],[1.45,2.42,.037],57)}
 }else{
 tr(0,[20.83,7.4,30.43],[4.91,-6.19,.21],55.9);tr(.56,[12.8,5.7,10.7],[2.1,-2.3,.8],53)
 tr(1.34,[3.036,3.479,-.033],[1.63,2.461,.011],43);tr(2.19,[2.96,3.436,-.14],[1.63,2.44,.03],43)
 tr(3.13,[22,20,17],[4,-4,-2],59)
 railKey(3.75,[109,128,3804],[3,145,3558],63)
 railKey(4.22,[94,-88,3830],[2,-160,3544],66)
 railKey(4.73,[81,-470,3810],[13,-418,3491],58)
 railKey(5.15,[106,-557,3624],[103,-464,3280],49)
 railKey(5.64,[136,-552,3450],[158,-497,3130],46)
 railKey(6.06,[198,-558,3432],[156,-497,3132],45)
 railKey(6.51,[492,-651,4073],[138,-347,3290],61)
 railKey(6.77,[793,-322,5020],[93,-144,3191],64)
 w(7.83,[2040,3610,8390],focus,55);w(9.25,overview,focus,49);w(10.89,[880,7460,6100],focus,49);w(11.82,[480,2190,4660],[0,470,2920],55)
 for(let i=0;i<8;i++)pass(i,12+i*8)
 w(78,[5300,4100,6290],focus,65);w(82,[2850,9340,8460],[0,-240,0],61);w(86,[-470,11760,9360],[0,-250,0],59)
 w(88,[-900,9890,8960],focus,66)
 w(89.42,[806,5050,5150],[1300,340,5450],66)
 w(90.8,[1790,1650,4500],[1380,255,6130],68)
 w(92,[2110,540,5080],[1560,20,6450],70)
 w(93.48,[1095,295,7150],[138,20,6940],59)
 w(94.03,[318,129,7250],[62,-10,7000],53)
 w(94.43,[132,62,7146],[35,-1,7006],52)
 w(94.83,[80,124,7300],[15,1,6950],58)
 w(95.43,[550,2790,7900],[0,50,2650],68)
 w(96.05,[710,12060,4666],[0,-300,0],69)
 w(96.47,[570,12120,4160],[0,-260,0],70)
 w(97.03,[592,3230,1560],[0,0,0],71)
 if(typeof eclipseKeys!=='undefined'){for(let key of eclipseKeys)w(...key)}else {w(97.5,[110,385,455],[0,0,0],68);w(98.82,[24,33,402],[0,1,321],59);w(99.86,[2,2,359],[0,0,331],49)
 w(101.08,[.16,.03,341.95],[-.34,0,336],47);w(102.21,[-1,.41,344],[1,0,331],51)
 w(103.39,[-13,17,395],[0,0,294],61);w(104.94,[-291,176,799],[2820,20,-2940],73)}w(106,[-680,266,1020],[4320,0,-1890],73)
 w(107,[-1190,420,2460],[0,20,4300],68)
 w(108.36,[-1850,320,4380],[-3830,0,5190],65)
 K(109.29,faces[9],[347,222,3491],[13,39,3110],60)
 K(109.92,faces[9],[119,42,3236],[84,13,3171],54)
 K(110.54,faces[9],[95,17,3199],[84,14,3171],52)
 K(111.15,faces[9],[75,23,3224],[56,16,3156],55)
 K(111.82,faces[9],[242,285,3735],[44,72,3050],57)
 w(112.65,[-2080,1350,7030],[0,265,6530],62)
 w(113.87,[-60,1800,7050],[22,255,5000],63)
 w(115,[524,7760,9610],[0,0,1300],65)
 w(116,[2390,12130,10420],[0,-200,0],61);w(119.5,[2060,9860,8350],focus,58);w(122.32,overview,focus,49);w(123.09,[1090,7460,6100],focus,51)
 for(let i=15;i>8;i--)pass(i,124+8*(15-i))
 let italy=(a,p,o,f)=>K(a,faces[8],p,o,f)
 if(countries[8]?.keys?.length){italy(180,...(countries[8].entry||[[390,490,4070],[0,55,3000],54]));for(let [s,...v] of countries[8].keys)italy(180+s,...v)}else{italy(180,[390,490,4070],[0,55,3000],54);italy(181.39,[202,109,3370],[32,37,2930],51)
 italy(182.84,[-68,16,3290],[0,8,3160],55)}
 tr(184.34,[31,12,18],[0,2,0],51);tr(185.52,[5.74,3,1.37],[1.35,2.41,0],44)
 tr(186.48,[3.26,2.96,.163],[1.33,2.45,-.066],40)
 tr(189.27,[3.066,2.82,.047],[1.40,2.42,.03],39);tr(192,[3.048,2.818,-.017],[1.43,2.42,.036],39)
 }
 function pass(i,a){
 let f=faces[i],c=countries[i],h=junctions[i%8],k=(dt,...v)=>K(a+dt,f,...v)
 k(.18,...(c?.entry||[[160,505,4120],[0,82,2740],62]))
 for(let key of c?.keys||[[2,[100,180,3550],[0,20,3050],52],[4.91,[28,126,3320],[0,39,2730],50]]){if(i===14&&key[0]===.96)k(.96,[127,62,3410],...key.slice(2));else k(...key)}
 let back=i>7,keys=back?h?.reverse:h?.keys
 if(keys?.length){
 // Clear the landward lip before descending a sheer face. The section's
 // exterior approach then controls the slow half of the dive.
 let end=c?.keys?.at(-1),enter=keys[0]
 if(end&&end[1][2]<3590&&end[0]+.13<enter[0]){
 let y=max(92,min(330,end[1][1]+40))
 k(end[0]+.49*(enter[0]-end[0]),[.27*end[1][0],y,3690],[.1*end[1][0],-88,3270],59)
 }
 for(let [dt,...v] of keys)K(a+dt,blades[i%8],...v)
 }
 k(7.73,[-125,514,4480],[0,16,2863],63)
 }
  keys.sort((a,b)=>a.a-b.a)
 let n=keys.length
 for(let i=1;i<n;i++)if(keys[i-1].q.dot(keys[i].q)<0){let q=keys[i].q;q.set(-q.x,-q.y,-q.z,-q.w)}
 let j=0;while(j<n-2&&keys[j+1].a<t)j++
 let a=keys[j],b=keys[j+1],dt=b.a-a.a,u=cl((t-a.a)/dt)
 function interp(i,l,prop){
 let get=k=>prop?keys[k][l][prop]:keys[k][l],s=k=>(get(k+1)-get(k))/(keys[k+1].a-keys[k].a),slope=k=>{if(k===0||k===n-1)return 0;let p=s(k-1),q=s(k);return p*q<=0?0:2*p*q/(p+q)}
 let f=u*u*(3-2*u),h=1-u,m0=dt*slope(i),m1=dt*slope(i+1),gap=get(i+1)-get(i)
 // Harmonic tangents use speed along each axis, accounting for uneven key spacing.
 // Cancel the two endpoint accelerations while preserving speed and position.
 let c=3*gap-2*m0-m1,e=m0+2*m1-3*gap
 return mix(get(i),get(i+1),f)+u*h*(h*m0-u*m1)-c*u*u*h**9-e*h*h*u**9}
 for(let l of ['x','y','z'])cam.position[l]=interp(j,'v',l)
 for(let l of ['x','y','z','w'])cam.quaternion[l]=interp(j,'q',l)
 cam.quaternion.normalize();cam.fov=interp(j,'f')
 // Keep the horizon level in long-travel bends. The roadbeds and aircraft
 // rotate in view while the world up vector remains fixed.
 const look=V(0,0,-1).applyQuaternion(cam.quaternion)
 if(abs(look.y)<.99995){
 let horizontal=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().lookAt(V(),look,Y))
 let roll=cam.quaternion.angleTo(horizontal)
 if(roll>1.e-5)cam.quaternion.slerp(horizontal,(1-min(1.,.125/roll))*ss(.99995,.997,abs(look.y)))
 }
}
function vtime(t){return t<6?t:t<12?76+(t-6)*3.33:t<18?98+(t-12):t+168}
// Independent animation clocks allow whole distant districts to update less
// often in live flight. Keep transforms, transit, weather and physics local.
// Capture and geometry verification always evaluate the complete cast.
let liveTick=0,activeDistrict=new Uint8Array(16),locate=new T.Matrix4(),here=V()
for(let actor of actors){
 let g=actor.g
 while(g&&g!==scene&&!faces.includes(g))g=g.parent
 actor.district=faces.indexOf(g)
 actor.serial=actors.indexOf(actor)
}
function stageDistricts(){
 for(let i=0;i<8;i++){
  let p=here.copy(cam.position).applyMatrix4(locate.copy(blades[i].matrixWorld).invert())
  let depth=max(0,500-p.z,p.z-3600,abs(p.x)-.414*p.z)
  let rate=depth<220?1:depth<720?2:depth<1650?4:depth<3100?8:16
  for(let back of [0,8]){
   let h=p.y*(back===0?1:-1)
   let r=h<0?16:h>2800?16:h>1250?8:h>920?max(rate,3):rate
   activeDistrict[i+back]=r
  }
 }
}
function state(t,phi=turnShape(t)){
 clock=t;phase=phi;uniforms.tm.value=t
 turn(t,phi);placeTrain(t);whales(t)
 if(capture||!liveTick){
  for(let {g,fn} of actors)fn(t)
 }else{
  stageDistricts()
  for(let a of actors){
   if(a.district<0||(liveTick+a.serial)%activeDistrict[a.district]===0)a.fn(t)
  }
 }
 liveTick++
 scene.updateMatrixWorld();scene.matrixWorldAutoUpdate=false
}
const camDir=()=>cam.getWorldDirection(V()),dist=g=>g.getWorldPosition(V()).distanceTo(cam.position)
function draw(lensRange=1000){
 let d=dist(girl),D=cam.position.length(),h=abs(cam.position.y)-450,high=max(0,D-6340,h-1050),ringD=abs(Math.hypot(cam.position.x,cam.position.z)-325)+abs(cam.position.y)
 for(let [g,limit] of lods)g.visible=here.setFromMatrixPosition(g.matrixWorld).distanceToSquared(cam.position)<limit*limit
 let z=cl(high/3100),cn=cl(d/15)
 cam.near=!capture&&d>=10&&high<=400?.025:d<10?.035:high>400?3:.045;cam.far=46000;cam.updateProjectionMatrix();cam.updateMatrixWorld()
 uniforms.clip.value.set(cam.near,cam.far);uniforms.fog.value=mix(2.36,.26,max(z,ss(4000,5850,D)))
 uniforms.fog.value=mix(uniforms.fog.value,mix(.43,.26,z),ss(.1,.26,min(phase,1-phase)));uniforms.glow.value=1-ss(38,57,Math.hypot(Math.hypot(cam.position.x,cam.position.z)-325,cam.position.y))
 // Stop drawing through a kilometre of ridge mist into a neighbouring climate.
 let nearBlade=-1,loc=V(),invBlade=new T.Matrix4()
 if(phase<.2||phase>.8)for(let i=0;i<8;i++){
 let p=loc.copy(cam.position).applyMatrix4(invBlade.copy(blades[i].matrixWorld).invert())
 if(p.z>1280&&p.z<3800&&abs(p.x)<p.z*.414-287&&abs(p.y)<1060)nearBlade=i
 }
 // Grazing an inner corner during a high-speed transit must keep both horizons.
 const crossing=(clock>=19&&clock<=69||clock>=131&&clock<=181)&&abs(mod(clock,8)-4)<.18
 for(let i=0;i<8;i++)blades[i].parent.visible=nearBlade<0||nearBlade===i||crossing
 if(nearBlade>=0){
 let p=loc.copy(cam.position).applyMatrix4(invBlade.copy(blades[nearBlade].matrixWorld).invert())
 if(abs(p.y)>280&&p.z<3600&&Math.hypot(p.x,p.z)<3600){
 let surface=Ht(nearBlade+(p.y<0?8:0),p.y<0?-p.x:p.x,p.z)
 h=abs(p.y)-450-max(0,surface);high=max(0,D-6340,h-1050)
 }}
 visibility.select()
 sky.position.copy(cam.position);sky.updateMatrixWorld()
 pane.visible=d<44;if(d<44){drawing(clock);girl.updateMatrixWorld(true)}
 let span=d<10?9:ringD<120?47:high>220?min(7400,570+(high-220)*2.65):h<-33?79:92+ss(4,61,h)*215+ss(60,510,h)*372
 if(phase>.27&&phase<.73&&ringD>120||!capture&&high>1680)span=0
 if(h>50&&h<245&&ringD>300&&d>50)cam.near=.47
 if(h>=245&&d>50)cam.near=1.4
 if(h<50&&d>50&&ringD>120&&h>3)cam.near=.155
 cam.near=min(cam.near,max(.015,lensRange*.041))
 if(lensRange<6)span=min(span,8+6*lensRange)
 cam.updateProjectionMatrix();uniforms.clip.value.set(cam.near,cam.far)
 if(span){
 let focus=cam.position.clone().addScaledVector(camDir(),span*.63)
 if(high>1900)focus.lerp(V(0,380,0),ss(1900,4700,high))
 let lightRange=max(2030,span*1.78);lightCam.far=lightRange*2+100
 let step=2*span/sz,la=V().crossVectors(sun,Y).normalize(),lb=V().crossVectors(la,sun).normalize()
 for(let ax of [la,lb]){let v=focus.dot(ax);focus.addScaledVector(ax,Math.round(v/step)*step-v)}
 lightCam.left=-span;lightCam.right=span;lightCam.bottom=-span;lightCam.top=span;lightCam.position.copy(focus).addScaledVector(sun,lightRange);lightCam.lookAt(focus);lightCam.updateProjectionMatrix();lightCam.updateMatrixWorld()
 sm.multiplyMatrices(lightCam.projectionMatrix,lightCam.matrixWorldInverse)
 sky.visible=false;scene.overrideMaterial=depth;renderer.setRenderTarget(shadow)
 let visibleClear=Object.values(mats).filter(m=>m.transparent&&m.visible);for(let m of visibleClear)m.visible=false
 renderer.render(scene,lightCam);for(let m of visibleClear)m.visible=true
 scene.overrideMaterial=null;sky.visible=true
 }
 uniforms.detail.value=span
 if(d<44){
 let car=railCars[0],normal=X.clone().transformDirection(car.matrixWorld),plane=place(car,[1.653,2.41,0]),delta=cam.position.clone().sub(plane).dot(normal)
 rcam.copy(cam);rcam.position.addScaledVector(normal,-2*delta)
 rcam.up.copy(Y).applyQuaternion(cam.quaternion).reflect(normal)
 rcam.lookAt(rcam.position.clone().add(camDir().reflect(normal)))
 rcam.near=max(.041,delta*.95);rcam.updateProjectionMatrix();rcam.updateMatrixWorld()
 uniforms.mirrorMatrix.value.multiplyMatrices(rcam.projectionMatrix,rcam.matrixWorldInverse)
 railCars.forEach(g=>g.visible=false);renderer.setRenderTarget(refl)
 renderer.render(scene,rcam);railCars.forEach(g=>g.visible=true)
 }else if(!uniforms.drawMap.value.userData.init){drawing(0);uniforms.drawMap.value.userData.init=1}
 renderer.info.reset();renderer.info.autoReset=false;renderer.setRenderTarget(rt);renderer.render(scene,cam);window.stats={...renderer.info.render,tri:renderer.info.render.triangles};renderer.info.autoReset=true;renderer.setRenderTarget(masterTarget);renderer.render(post,pcam)
 visibility.restore()
}
window.renderAt=async function(t,mode='wide'){portrait=mode==='vertical';if(capture&&(portrait?W>H:H>W))resize(H,W);let time=portrait?vtime(t):t;state(time);route(t,portrait);draw()}
