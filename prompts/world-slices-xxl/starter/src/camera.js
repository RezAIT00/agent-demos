function place(ref,p){return V(...p).applyMatrix4(ref.matrixWorld)}
function route(t,vert=false){
 let keys=[],K=(a,ref,p,o,f=53,up=Y)=>{let v=place(ref,p),w=place(ref,o),q=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().lookAt(v,w,up));keys.push({a,v,q,f})}
 let w=(a,p,o,f)=>K(a,scene,p,o,f),railKey=(a,p,o,f)=>K(a,rail,p,o,f),tr=(a,p,o,f,up=Y)=>K(a,railCars[0],p,o,f,up)
 let overview=[1250,7100,5720],focus=[0,0,0]
 if(vert){
 if(t<6){
 tr(0,[24,16,22],[0,-3,-3],69);tr(2,[54,34,29],[0,-4,-22],71);railKey(4.65,[330,190,4009],[0,99,3530],65);railKey(6,[590,48,4550],[0,0,3330],62)
 }else if(t<12){
 w(6,[3380,4610,13100],[0,0,300],66);w(9,[0,7990,14420],focus,72);w(12,[-4470,2090,12028],[0,0,830],63)
 }else if(t<18){
 w(12,[58,49,482],[0,0,318],57);w(13.88,[4,3,369],[0,0,332],58);w(15.8,[0,-.15,345],[0,0,334],62);w(18,[-4,1.2,343],[1,0,335],64)
 }else{tr(18,[4.48,2.84,1.15],[1.34,2.41,0],53);tr(20,[3.52,2.97,.38],[1.36,2.38,0],56);tr(24,[3.38,2.91,-.11],[1.45,2.42,.037],57)}
 }else{
 tr(0,[24.7,17.3,7.1],[3.1,-3.9,2.06],55);tr(.65,[7,5.1,.77],[1.3,1.6,0],51)
 tr(1.44,[3.23,2.68,.32],[1.39,2.41,-.04],42);tr(2.19,[3.53,2.92,.28],[1.41,2.43,.08],44)
 tr(3.25,[28,24,18],[3,-4,-4],60);railKey(4.72,[218,215,3870],[0,108,3500],64);railKey(6,[760,-135,4280],[0,-110,3390],66)
 w(7.68,[2040,3400,8390],focus,55);w(9.25,overview,focus,49);w(10.89,[880,7070,5860],focus,49);w(11.82,[480,2190,4660],[0,470,2920],55)
 for(let i=0;i<8;i++)pass(i,12+i*8)
 w(78,[5300,3900,6290],focus,65);w(82,[2550,8440,8150],focus,60);w(86,[-580,11000,9250],focus,58)
 w(88,[-1620,8330,9300],[0,0,300],68);w(90,[-1260,3550,1970],[0,0,5250],61);w(92,[12,460,1600],[0,0,5120],64)
 w(94,[690,320,970],[-2600,0,3530],71);w(96,[610,3210,1470],[-240,0,-2750],73)
 w(97.5,[110,385,455],[0,0,0],68);w(98.82,[24,33,402],[0,1,321],59);w(99.86,[2,2,359],[0,0,331],49)
 w(101.08,[.16,.03,341.95],[-.34,0,336],47);w(102.21,[-1,.41,344],[1,0,331],51)
 w(103.39,[-13,17,395],[0,0,294],61);w(104.94,[-291,176,799],[2820,20,-2940],73);w(106,[-680,266,1020],[4320,0,-1890],73)
 w(109,[-1170,390,1590],[4200,0,2110],67);w(112,[-1184,835,2150],[0,0,6330],69)
 w(116,[2550,9950,9430],focus,60);w(119.5,[2060,9350,7900],focus,56);w(122.32,overview,focus,49);w(123.09,[1090,7460,6100],focus,51)
 for(let i=15;i>8;i--)pass(i,124+8*(15-i))
 let italy=(a,p,o,f)=>K(a,faces[8],p,o,f)
 italy(180,[390,490,4070],[0,55,3000],54);italy(181.39,[202,109,3370],[32,37,2930],51)
 italy(182.84,[-68,16,3290],[0,8,3160],55)
 tr(184.34,[31,12,18],[0,2,0],51);tr(185.52,[5.74,3,1.37],[1.35,2.41,0],44)
 tr(186.48,[3.22,2.99,.43],[1.33,2.42,-.066],40)
 tr(189.27,[3.09,2.87,.17],[1.40,2.42,.03],39);tr(192,[3.13,2.85,-.16],[1.43,2.42,.036],39)
 }
 function pass(i,a){
 let k=(dt,p,o,f=52)=>K(a+dt,faces[i],p,o,f),face=faces[i],b=blades[i%8],B=i>7
 k(.23,[180,475,4130],[0,82,2740],62)
 let near=[
 [[-18,2,3199],[-23,.58,3186]],
 [[12,3.1,3198],[2.65,2.59,3191]],
 [[27,9,3148],[0,17,3058]],
 [[27,51,3026],[21,48,3015]],
 [[10,8,3042],[2,5,3031]],
 [[5,6,3038],[0,5,3026]],
 [[26,8,3215],[1,4,3192]],
 [[14,6,3096],[0,3.6,3068]],null,
 [[21,7,3227],[0,3,3190]],
 [[12,6,3054],[0,4.3,3034]],
 [[11,12,3061],[1,8,2984]],
 [[41,40,3071],[0,31,3000]],
 [[18,4.8,3221],[1,3,3190]],
 [[4,6,3035],[0,4.7,3029]],
 [[17,5,3222],[0,1,3190]]][i]
 let [p,o]=near,close=p.map((x,j)=>mix(x,o[j],.49))
 k(1.62,[73,77,3378],[0,19,3010],55)
 k(2.76,p,o,49);k(3.71,close,o,50)
 if(i===11)k(4.24,[6,36,3120],[1,13,2990],55)
 let x=i===0?-85:i===14?-144:i===11?94:0
 k(4.91,[x+69,i===14?166:i===0?87:i===3?175:94,i===0?3129:3166],[x,i===14||i===11?125:i===0?108:i===3?151:51,i===0?2550:2812],54)
 if([1,2,3,4,5,6,7,9,13,15].includes(i)){
 k(5.79,[34,69,3761],[0,-250,3540],60)
 k(6.64,[15,-446,3633],[0,-450,3551],53)
 k(7.07,[-5,-449,3607],[0,-450,3558],52)
 k(7.30,[-20,-340,3900],[0,-398,3510],57)
 }else k(6.7,[-220,278,3610],[0,82,2699],52)
 k(7.64,[-125,514,4480],[0,16,2863],63)
 }
 let n=keys.length
 for(let i=1;i<n;i++)if(keys[i-1].q.dot(keys[i].q)<0){let q=keys[i].q;q.set(-q.x,-q.y,-q.z,-q.w)}
 let j=0;while(j<n-2&&keys[j+1].a<t)j++
 let a=keys[j],b=keys[j+1],dt=b.a-a.a,u=cl((t-a.a)/dt)
 function interp(i,l,prop){
 let get=k=>prop?keys[k][l][prop]:keys[k][l],s=k=>(get(k+1)-get(k))/(keys[k+1].a-keys[k].a),slope=k=>{if(k===0||k===n-1)return 0;let p=s(k-1),q=s(k);return p*q<=0?0:2*p*q/(p+q)}
 let f=u*u*(3-2*u)
 return mix(get(i),get(i+1),f)+dt*u*(1-u)*((1-u)*slope(i)-u*slope(i+1))}
 for(let l of ['x','y','z'])cam.position[l]=interp(j,'v',l)
 for(let l of ['x','y','z','w'])cam.quaternion[l]=interp(j,'q',l)
 cam.quaternion.normalize();cam.fov=interp(j,'f')
}
function vtime(t){return t<6?t:t<12?76+(t-6)*3.33:t<18?98+(t-12):t+168}
function state(t,phi=turnShape(t)){
 clock=t;phase=phi;uniforms.tm.value=t
 turn(t,phi);placeTrain(t);whales(t)
 for(let {g,fn} of actors)fn(t)
 scene.updateMatrixWorld()
}
const camDir=()=>cam.getWorldDirection(V()),dist=g=>g.getWorldPosition(V()).distanceTo(cam.position)
function draw(){
 let d=dist(girl),D=cam.position.length(),h=abs(cam.position.y)-450,high=max(0,D-6340,h-1050),ringD=abs(Math.hypot(cam.position.x,cam.position.z)-325)+abs(cam.position.y)
 for(let [g,limit] of lods)g.visible=dist(g)<limit
 let z=cl(high/3100),cn=cl(d/15)
 cam.near=!capture&&d>=10&&high<=400?.025:d<10?.035:high>400?3:.32;cam.far=46000;cam.updateProjectionMatrix();cam.updateMatrixWorld()
 uniforms.clip.value.set(cam.near,cam.far);uniforms.fog.value=mix(2.36,.26,max(z,ss(4000,5850,D)))
 uniforms.fog.value=mix(uniforms.fog.value,mix(.43,.26,z),ss(.1,.26,min(phase,1-phase)));uniforms.glow.value=1-ss(38,57,Math.hypot(Math.hypot(cam.position.x,cam.position.z)-325,cam.position.y))
 sky.position.copy(cam.position)
 pane.visible=d<44;if(d<44)drawing(clock)
 let span=d<10?9:ringD<120?47:high>300?0:225
 if(span){
 let focus=cam.position.clone().addScaledVector(camDir(),span*.63)
 lightCam.left=-span;lightCam.right=span;lightCam.bottom=-span;lightCam.top=span;lightCam.position.copy(focus).addScaledVector(sun,2030);lightCam.lookAt(focus);lightCam.updateProjectionMatrix();lightCam.updateMatrixWorld()
 sm.multiplyMatrices(lightCam.projectionMatrix,lightCam.matrixWorldInverse)
 sky.visible=false;scene.overrideMaterial=depth;renderer.setRenderTarget(shadow)
 for(let k of [water,glass,mist,windowPane])if(mats[k])mats[k].visible=false
 renderer.render(scene,lightCam);for(let k of [water,glass,mist,windowPane])if(mats[k])mats[k].visible=true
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
 railCars.forEach(g=>g.visible=false);renderer.setRenderTarget(refl);renderer.render(scene,rcam);railCars.forEach(g=>g.visible=true)
 }else if(!uniforms.drawMap.value.userData.init){drawing(0);uniforms.drawMap.value.userData.init=1}
 renderer.setRenderTarget(rt);renderer.render(scene,cam);renderer.setRenderTarget(masterTarget);renderer.render(post,pcam)
}
window.renderAt=async function(t,mode='wide'){portrait=mode==='vertical';if(capture&&(portrait?W>H:H>W))resize(H,W);let time=portrait?vtime(t):t;state(time);route(t,portrait);draw()}
