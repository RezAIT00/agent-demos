// The rim, raised lid, and the hall
for(let j=-16;j<=16;j++)for(let i=0;i<3;i++){
 let x=hx+9.1*j,z=-30.5-10.5*i
 home(x,z,rr(5.9,8.3),rr(8,15.55),rr(5,7.3),true)
}
for(let j=-14;j<=14;j++){
 let x=hx+j*12
 cyl(x,16,-31,.24,5,gold,gilt)
 fest([x,18,-31],[x+12,18,-31],2.9,7)
}
for(let k=0;k<6;k++){
 let z=-108-42*k
 arch(-79,22,z,16,8,gold,gilt,null,PI/2)
 for(let a of [-1,1])box(-79,10,z+a*18,8,23,5,gold,gilt)
 pillow(-79,43,z,12,6,43,gold,gilt)
 for(let j=0;j<7;j++){let z1=z-17+j*5.7
 cyl(-79,46.5,z1,.22,2.2,gold,gilt);lamp(-79,47.8,z1,.68,pick(bulbs))}
}
bake(920,V(0,0,-34))
const shell=new T.Shape()
shell.moveTo(-757,-518);shell.lineTo(757,-518);shell.lineTo(757,296)
shell.bezierCurveTo(748,643,589,719,338,775)
shell.bezierCurveTo(79,833,167,1261,78,1644)
shell.bezierCurveTo(-12,2052,-196,2214,-409,2214)
shell.bezierCurveTo(-596,2214,-746,2138,-757,1881);shell.closePath()
function slab(shape,thick,y,mat,c){
 let g=new T.ExtrudeGeometry(shape,{depth:thick,bevelSize:3,bevelThickness:3,bevelSegments:3,curveSegments:32}).rotateX(-PI/2)
 obj(g,mat,c,0,y,0,1,1,1)
}
slab(shell,19,-213,ebony,ink)
let profile=shell.getPoints(44)
for(let j=1;j<profile.length;j++){
 let a=profile[j-1],b=profile[j];if(a.y===-518&&b.y===-518)continue
 let u=(a.x+b.x)/2,v=-(a.y+b.y)/2,ang=Math.atan2(b.y-a.y,b.x-a.x),len=a.distanceTo(b)
 box(u,-24,v,len+4,338,51,ebony,0x070b18,null,ang)
 box(u,145,v,len+4,2.6,52,gold,0xe7ac46,null,ang)
 box(u,-180,v,len+3,4,51,gold,brass,null,ang)
}
for(let i=-30;i<30;i++){
 let x=(i+.5)*23.3
 let depth=x>140?711-.45*(x-140):x>70?1460:2020-max(0,abs(x+311)-202)
 box(x,-5.5,-32-depth/2,23.3,11,depth,timber,pick([0xba743a,0xb57032,0xbe7c3f]))
}
for(let j=0;j<20;j++)box(-140,-21,-61-j*82,1100,26,25,timber,0xe6af66,null,.23)
box(0,-165,218,1465,94,637,ebony,ink)
box(0,-120,418,1350,14,242,timber,0x6a281b)
pillow(0,-9,359,1394,172,38,ebony,0x050815)
pillow(0,76,351,1420,18,81,ebony,0x0b0d17)
box(0,-52,380,1242,5,5,wool,ruby)
box(0,-132,533,1358,4,7,gold,brass)
for(let a of [-1,1])pillow(a*672,-79,436,116,94,210,ebony,ink)
for(let [x,z] of [[-642,410],[642,410],[-378,-1875]]){
 box(x,-459,z,108,553,113,ebony,0x090c16)
 pillow(x,-215,z,151,92,156,ebony,ink)
 box(x,-718,z,116,43,121,gold,gilt)
 rod([x-64,-769,z],[x+64,-769,z],109,metal,0x191726,null,tubeG)
}
pillow(0,-479,367,78,553,65,ebony,ink)
pillow(0,-717,393,319,88,138,ebony,ink)
for(let d of [-1,0,1])pillow(83*d,-745,494,41,26,169,gold,gilt)
rod([663,105,-367],[359,790,-468],34,ebony,ink,null,tubeG)
let lidShape=shell.clone(),lidNode=node(-754,158,0);lidNode.rz=.525
let lidGeo=new T.ExtrudeGeometry(lidShape,{depth:38,bevelSize:3,bevelThickness:3,bevelSegments:4,curveSegments:42}).rotateX(-PI/2).translate(757,0,0)
obj(lidGeo,ebony,0x050716,0,0,-95,1,1,1,0,0,0,lidNode)
let panelGeo=new T.ShapeGeometry(lidShape,38).rotateX(-PI/2)
let positions=panelGeo.attributes.position,uvs=panelGeo.attributes.uv
for(let i=0;i<positions.count;i++)uvs.setXY(i,positions.getX(i)/1514+.5,(518-positions.getZ(i))/2732)
let mirrorMap=new T.WebGLRenderTarget(1024,1792,{type:T.HalfFloatType,generateMipmaps:true,minFilter:T.LinearMipMapLinearFilter})
let mirror=new T.Mesh(panelGeo,new T.MeshBasicMaterial({map:mirrorMap.texture,side:T.DoubleSide,color:0x9594aa}))
mirror.rotation.z=.525;mirror.position.set(-754+757*cos(.525),152+757*sin(.525),-95);world.add(mirror)
bake()
function reflect(){
 let c=new T.OrthographicCamera(-757,757,1366,-1366,5,1750)
 c.position.set(0,390,-848);c.up.set(0,0,-1);c.lookAt(0,0,-848)
 mirror.visible=false;world.position.set(0,0,0);syncGroups(V(0,0,-379));renderer.setRenderTarget(mirrorMap);renderer.render(S,c);renderer.setRenderTarget(null);mirror.visible=true
}
for(let i=0;i<68;i++){
 let x=(i-34)*182
 box(x,-850,0,181,42,11500,timber,pick([0x612f2a,0x59212a,0x4e3029,0x5d3628]))
}
for(let j=0;j<64;j++){
 let a=(j/63-.5)*4.18,x=5100*sin(a),z=500-5250*cos(a)
 let col=pick([0x280e1b,0x1b0c25,0x100c1c,0x380f1a])
 box(x,913,z,372,3850,190,wool,col,null,-a)
 for(let k of [-1,0,1])cyl(x+k*116*cos(a),730,z+k*116*sin(a),128,3630,wool,col)
 for(let k=0;k<5;k++){
 let y=155+456*k
 if(j%2===0)lamp(x*.96,y,z*.96,rr(12,46),pick([0xff9836,0xffdd89,0x2379ed]))
 }}
for(let j=0;j<27;j++){
 let x=rr(-3900,4400),y=rr(500,2300),z=rr(-3700,-2700)
 lamp(x,y,z,rr(23,118),pick([0xfba34f,0x368afe,0xffc460]))
}
for(let x of [-2060,1740]){lamp(x,1690,-1850,236,x>0?0x4199ff:0xffb54e)}
// Front row, with a parent holding a phone in landscape orientation.
for(let j=0;j<3;j++)for(let i=-7;i<=7;i++){
 let x=2150+750*j,z=544+i*536
 if((i===2||i===1||i===3)&&j===0)continue
 pillow(x+133,-416,z,139,615,486,wool,0x6d0a29)
 ball(x,-233,z,318,512,383,wool,pick([0x192134,0x161127,0x291a35]))
 ball(x-40,76,z,228,297,227,paint,pick(skin))
 ball(x-11,128,z,214,217,245,wool,0x1b1111)
}
bake()
// Seat with stitched cushion and brass fittings
pillow(0,-347,969,585,103,369,ebony,0x110e18)
for(let a of [-1,1])for(let b of [-1,1]){pillow(a*248,-603,943+b*135,54,443,54,ebony,ink);cyl(a*248,-796,943+b*135,56,45,gold,brass)}
let child=node(0,-291,852),body=node(0,0,0,0,child),head=node(0,474,-68,0,body)
const silk=material(.23,.36,1),complexion=material(.01,.58),dress=0x00899b,velvet=0x003854,peach=0xec9566,hair=0x220d12
function sculpt(rows,mat,col,n,fold=0,sides=64){
 let points=[],ix=[]
 for(let [j,[y,w,d,z=0]] of rows.entries()){
 for(let i=0;i<sides;i++){
 let a=TAU*i/sides,r=1+fold*(sin(a*14+y*.003)+.43*cos(a*23+y*.002))
 points.push(w*cos(a)*r,y,z+d*sin(a)*r)
 if(j){let k=j*sides+i,b=j*sides+(i+1)%sides;ix.push(k-sides,k,b,b,b-sides,k-sides)}
 }}
 let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(points,3));g.setIndex(ix);g.computeVertexNormals()
 obj(g,mat,col,0,0,0,1,1,1,0,0,0,n)
}
sculpt([[-5,113,96],[69,113,89],[132,97,82],[231,122,94,-9],[290,133,83,-14],[325,106,77,-18],[339,46,56,-16]],silk,dress,body,.021,96)
sculpt([[-129,242,189,-93],[-110,255,202,-91],[2,203,173,-76],[57,144,123,-34],[112,102,85]],silk,velvet,child,.063,224)
sculpt([[-115,246,193,-93],[-107,253,200,-91]],gold,gilt,child,.064,224)
sculpt([[96,111,91],[119,109,92],[143,105,88]],silk,0xc51634,body,.015)
let legsOfChild=[]
for(let a of [-1,1]){
 ball(a*51,116,85,116,62,76,silk,ruby,body,0,0,.38*a)
 let thigh=node(),calf=node(),shoe=node();legsOfChild.push({thigh,calf,shoe,a})
 ball(0,0,0,108,1.23,114,wool,0xffe0bc,thigh)
 ball(0,0,0,82,1.25,93,wool,0xffebd1,calf)
 pillow(0,0,0,91,65,169,ebony,0x0a0c18,shoe)
 ball(0,17,-41,67,28,48,silk,ruby,shoe)
}
cyl(0,355,-29,91,111,complexion,peach,body)
sculpt([[-104,7,23,-45],[-98,35,46,-39],[-78,62,62,-25],[-47,80,84,-12],[-16,88,93,-5],[21,90,97,1],[45,87,94,3],[84,73,77,8],[105,44,47,8],[116,7,9,10]],complexion,peach,head)
ball(0,-28,-97,26,23,23,complexion,0xef966b,head)
ball(0,-16,-93,16,32,12,complexion,peach,head)
ball(0,-59,-91,35,5,6,paint,0x953833,head)
ball(0,-63,-90,30,5,6,paint,0xda6550,head)
for(let a of [-1,1]){
 ball(a*83,-25,0,24,44,26,complexion,peach,head)
 ball(a*89,-40,-3,7,9,7,gold,gilt,head)
 ball(a*35,-9,-90,25,7,5,paint,hair,head,-a*.27,0,a*.12)
 ball(a*35,7,-89,31,5.4,7,wool,hair,head,-a*.31,0,a*.14)
 for(let k=0;k<8;k++)rod([a*(34+k*2),-10,-93+k*.8],[a*(36+k*2),-12,-98+k*.8],1.26,paint,hair,head)
}
ball(0,33,24,196,207,212,wool,hair,head)
ball(0,-24,57,175,166,120,wool,hair,head)
for(let j=0;j<75;j++){
 let a=rr(-1.45,1.45)
 let x=sin(a)*90
 ball(x,62-abs(x)*.45,26-92*cos(a),rr(22,44),rr(81,108),33,wool,pick([0x2e1515,0x190d12,0x391711]),head,-a,.14,.21+sin(a)*.32)
}
for(let j=0;j<42;j++){
 let a=rr(-PI,PI),h=rr(-.95,.95)
 ball(39*cos(a),100+h*36,110+42*sin(a),59,69,64,wool,pick([hair,0x311817,0x100a0e]),head)
}
for(let i=0;i<6;i++)ball(71,87+sin(i*PI/3)*21,79+cos(i*PI/3)*21,24,32,29,silk,ruby,head)
ball(83,87,79,21,19,19,gold,gilt,head)
let arms=[]
for(let side of [-1,1]){
 let u=node(),f=node(),p=node(),sleeve=node(),fingers=[]
 ball(0,0,0,89,1.22,93,complexion,peach,u)
 ball(0,0,0,69,1.16,68,complexion,peach,f)
 ball(0,0,0,129,1.51,132,silk,dress,sleeve)
 ball(0,0,0,86,38,86,complexion,peach,p)
 for(let i=0;i<5;i++){let ph=node(),tip=node();fingers.push([ph,tip]);ball(0,0,0,14.5,1.31,15,complexion,peach,ph);ball(0,0,0,13.8,1.42,14.3,complexion,peach,tip)}
 arms.push({side,u,f,p,sleeve,fingers})
}
bake()
const parent=node(2007,-562,1455,-1.91)
ball(0,246,0,487,642,342,wool,0x142641,parent)
ball(0,565,-6,222,283,228,complexion,0xbe805a,parent)
ball(0,631,27,252,226,248,wool,hair,parent)
let phone=node(203,709,387,0,parent)
pillow(0,0,0,187,94,12,metal,ink,phone)





for(let a of [-1,1]){
 rod([a*147,339,48],[a*168+97,316,227],98,wool,0x142641,parent,tubeG)
 rod([a*168+97,316,227],[a*103+203,675,369],77,wool,0x142641,parent,tubeG)
 ball(a*97+203,690,379,51,89,57,complexion,0xbe805a,parent)
}
bake()
function link(n,a,b){
 let m=a.clone().lerp(b,.5),d=b.clone().sub(a)
 n.x=m.x;n.y=m.y;n.z=m.z;n.length=d.length()
 let rot=new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(vY,d.normalize()),'YXZ')
 n.rx=rot.x;n.rz=rot.z;n.yaw=rot.y
}
function players(t,tau,live){
 let stand=span(42.5,43.54,45.08,45.97,t),bow=span(43.63,44.22,44.44,45.07,t)
 child.y=-291+stand*132;child.z=852-stand*122
 for(let {thigh,calf,shoe,a} of legsOfChild){
 let h=V(a*69,child.y-22,child.z-58),k=V(a*78,mix(-416,-460,stand),mix(587,645,stand)),f=V(a*85,mix(-745,-783,stand),mix(579,674,stand))
 link(thigh,h,k);link(calf,k,f);shoe.x=f.x;shoe.y=f.y-10;shoe.z=f.z-42
 }
 body.rx=-.04-.83*bow+.021*sin(tau*3.4)
 head.rx=-.15+.046*cos(4*tau)-.17*bow;head.yaw=.065*sin(tau*1.7)+stand*.65
 for(let {side,u,f,p,sleeve,fingers} of arms){
 let name=side===1?'R':'L',seq=notes.filter(e=>e.hand===name),now=seq.filter(e=>tau>=e.start-.092&&tau<e.off+.083)
 let next=seq.find(e=>e.start>=tau)||seq.at(-1),last=seq.filter(e=>e.start<=tau).at(-1)||next
 let aim=now.length?now.reduce((a,e)=>a+e.q.nx,0)/now.length:mix(last.q.nx,next.q.nx,step(next.start-.32,next.start-.085,tau))
 let rest=span(42,42.61,46,47.3,t)
 if(t>46.5)aim=side===1?main.nx:-119
 let hand=V(mix(aim,side*234,rest),mix(-22+8*sin(tau*3.2),child.y-72,rest),mix(538,child.z-137,rest))
 let shoulder=V(137*side,child.y+293*cos(body.rx),child.z+293*sin(body.rx)-27)
 let elbow=shoulder.clone().lerp(hand,.53).add(V(side*43,-118,72))
 link(u,shoulder,elbow);link(f,elbow,hand);link(sleeve,shoulder,shoulder.clone().lerp(elbow,.54))
 p.x=hand.x;p.y=hand.y;p.z=hand.z
 let used={}
 for(let e of now){
 let j=round(cl((e.q.nx-hand.x)/122+.5)*4);while(used[j]&&j<4)j++;used[j]=e
 }
 for(let [i,[ph,tip]] of fingers.entries()){
 let a=hand.clone().add(V((i-2)*15,-2,-21)),e=used[i],x=e?e.q.nx:aim+(i-2)*18
 let b=V(mix(x,a.x,rest),mix(e?-71-10*e.q.key.rx/.042:-44,hand.y-64,rest),mix(503-abs(2-i)*1.8,a.z-4,rest))
 let mid=a.clone().lerp(b,.52).add(V(0,13,-13))
 link(ph,a,mid);link(tip,mid,b)
 }
 }
}
const foot=new T.PointLight(0xffcb8c,0,1950,2),back=new T.PointLight(0x129dff,0,2260,2),bounce=new T.PointLight(0xffce92,0,96,2)
S.add(foot,back,bounce)
for(let i=0;i<220;i++){
 let z=rr(-1700,2270),x=rr(-3380,-2500)
 let c=pick([0xffcd56,0x188bff,0xff5064,0xffab46])
 lamp(x,rr(-100,1680),z,rr(8,30),c)
}
bake()

let lcdTarget=new T.WebGLRenderTarget(256,128,{type:T.HalfFloatType}),lcd=new T.Mesh(new T.PlaneGeometry(174,84),new T.MeshBasicMaterial({map:lcdTarget.texture,side:T.DoubleSide}))
world.add(lcd);lcd.matrixAutoUpdate=false
const miniCam=new T.PerspectiveCamera(42,2,20,7800)
function livePhone(state,t){
 lcd.visible=false
 if(t<41||t>46.5)return
 miniCam.position.set(1440,335,1023).sub(state.eye);miniCam.lookAt(V(0,44,766).sub(state.eye))
 renderer.setRenderTarget(lcdTarget);renderer.autoClear=true;renderer.render(S,miniCam)
 lcd.visible=true;lcd.matrix.copy(phone.w).multiply(M().makeTranslation(0,0,-7.4)).multiply(M().makeRotationY(PI))
 lcd.matrixWorldNeedsUpdate=true
}

// Above the top octave, tiny cool lamps on the stationary rail.
for(let x=392;x<645;x+=11){
 for(let i=0;i<2;i++){
 let z=i?86:-145
 cyl(x,13,z,.47,26,metal,brass)
 ball(x,26,z,2.1,3,2.1,glow,C(i?0x51c8ff:0xff9041).multiplyScalar(4))
 }
}
bake()
const iceSpot=new T.PointLight(0x2198ff,0,620,2),stageSpill=new T.PointLight(0x167cff,0,3500,2)
S.add(iceSpot,stageSpill)

