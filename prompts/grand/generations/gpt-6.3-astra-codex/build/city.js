const houseColors=[0xe64934,0x059f9f,0x166c9b,0xffb51c,0xcb3752,0xad67cd,0x4ac9a3,0xff7538,0xf3756c],tiles=[0x9b1b34,0x137680,0x193f65,0xaa3822,0x427d94,0x344258,0xea4537],leaves=[0x13775b,0x7bac3c,0x268265,0x15544e]
let marketQ=Q[45],market=nearPos(marketQ,marketQ.L-marketQ.H),lamps=[],commute=[],cars=[],dusts=[]
function fest(a,b,depth,count){
 let p=a
 for(let j=1;j<=count;j++){
 let t=j/count,pt=a.map((v,k)=>mix(v,b[k],t)-(k===1?sin(t*PI)*depth:0))
 rod(p,pt,.048,paint,ink)
 lamp(...pt,.37,pick(bulbs));p=pt
 }}
function tree(x,z){
 let h=rr(1.5,4.6);cyl(x,h*.45,z,.32,h,paint,walnut,null,fineG)
 ball(x,h,z,h*.76,h*1.22,h*.71,paint,pick(leaves),null,0,0,0,miniG)
}
function home(x,z,w,h,d,detail){
 let body=pick(houseColors),roof=pick(tiles),trim=pick([0xffdc94,0xf6e4d0,0xf89541]),floors=floor(h/3),tower=R()<.13
 box(x,.105,z,w+1,.21,d+1,paint,0x886755)
 box(x,h*.5,z,w,h,d,paint,body)
 box(x,h-.18,z,w+.51,.46,d+.51,paint,trim)
 if(tower){
 cyl(x,h+1,z,w*.67,2,paint,body)
 cyl(x,h+2,z,w*.72,.5,gold,gilt)
 ball(x,h+2.05,z,w*.69,w*.81,w*.69,R()<.65?gold:paint,R()<.6?gilt:roof)
 cyl(x,h+2+w*.48,z,.12,2.1,gold,gilt,null,fineG);lamp(x,h+3+w*.48,z,.45)
 }else{
 box(x,h+1.19,z,w+.66,2.85,d+.66,paint,roof,null,0,0,0,roofG)
 box(x+w*.24,h+1.57,z+.12*d,.68,2.3,.72,timber,0x9b4527)
 }
 let lit=C(pick([0xffd16f,0xff7a2b,0xffea9e,0xffbc49,0x8ceafa])).multiplyScalar(rr(1.5,4))
 for(let j=0;j<floors;j++){
 let y=1.72+3*j
 for(let k of [-1,1]){
 let dx=x+k*w*.249
 box(dx,y,z+d*.505,w*.17,1.41,.15,glow,R()<.81?lit:C(0x282339))
 if(detail){
 box(dx,y-.73,z+d*.51,w*.25,.17,.37,paint,trim)
 box(dx,y,z+d*.518,.077,1.4,.08,paint,ink)
 for(let sign of [-1,1])box(dx+sign*w*.12,y,z+d*.511,w*.054,1.52,.18,paint,roof)
 }
 }
 let side=x+(x<0?1:-1)*w*.505
 box(side,y,z,.15,1.33,d*.46,glow,lit)
 if(detail){box(side,y,z,.21,1.43,.24,paint,ink);box(x,y-1.32,z,w+.16,.13,d+.16,paint,trim)}
 }
 if(detail){
 box(x,1.1,z+d*.51,1.1,2.2,.24,paint,ink)
 lamp(x+.8,2.25,z+d*.54,.24)
 if(R()<.24){
 let z0=z+d*.5+1
 box(x,3.05,z0,w,.24,1.9,timber,walnut)
 rod([x-w/2,4.15,z0+.9],[x+w/2,4.15,z0+.9],.084,metal,brass)
 for(let j=-4;j<=4;j++)cyl(x+w*j/8,3.6,z0+.9,.06,1.1,metal,ink,null,fineG)
 }
 if(R()<.32)tree(x+w*.65,z+d*.45)
 if(R()<.19){let y=h+3;rod([x,y-1,z],[x,y+1,z],.17,metal,chrome)
 rod([x-.8,y+.53,z],[x+.9,y+1.63,z],.38,gold,brass)
 rod([x+.68,y+1.52,z],[x+.96,y+1.68,z],.56,metal,ink)}
 }}
function bazaar(x,z,rot){
 let shade=pick([ruby,0x037a91,0xf55c2d,0x2caa72])
 let n=node(x,0,z,rot)
 box(0,.7,0,4.7,1.4,1.7,timber,walnut,n)
 for(let i=-4;i<=4;i++){
 let c=i%2?linen:shade
 box(i*.58,3.6,0,.58,.14,3.7,paint,c,n,0,.27)
 box(i*.58,2.93,1.76,.58,.51,.18,paint,c,n)
 for(let j=0;j<3;j++)ball(i*.52,1.55,j*.37,.36,.43,.4,paint,pick([0xff5424,0xffbd06,0x3c9d54]),n,0,0,0,miniG)
 }
 for(let j of [-1,1]){cyl(j*2.4,1.82,0,.15,3.64,paint,ink,n,fineG);lamp(j*2,2.55,1.7,.44,pick(bulbs),n)}
}
// The spruce field. Discrete neighbourhoods leave the bridge caps and roadways clear.
for(let [cx,cz,cols,rows,rich] of [[42,-126,32,12,1],[-305,-200,26,20,0],[353,-112,22,8,0],[hx,-341,31,17,0],[-270,-535,29,14,0],[market[0],market[2]+54,13,8,1],[-264,-920,22,21,0],[-170,-1330,26,15,0],[-455,-1280,15,18,0],[498,-61,11,4,1],[554,-137,17,6,1],[-260,-707,30,13,0],[-481,-537,11,18,0],[-315,-391,19,10,0]]){
 for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){
 let x=cx+(i-(cols-1)/2)*11+rr(-.9,.9),z=cz+(j-(rows-1)/2)*12+rr(-.9,.9)
 if(R()<.15||z>-28||abs(z+70)<5||abs(x-110)<6||abs(x+117)<5||abs(x-market[0])<10&&abs(z-market[2])<67)continue
 let near=Q.slice(20).some(q=>{let p=nearPos(q,q.L-q.H);return abs(x-p[0])<15&&abs(z-p[2])<22})
 if(near||abs(x-market[0])<65&&abs(z-market[2])<96&&abs((z-market[2])-1.44*(x-market[0]))<58)continue
 home(x,z,rr(5.8,9.1),rr(5.2,15.7),rr(6,9.5),rich)
 }
 bake(1650,V(cx,0,cz))
}
for(let i=0;i<26;i++){
 let q=Q[35+i],b=nearPos(q,q.L-q.H),r=nearPos(Q[36+i],Q[36+i].L-Q[36+i].H)
 for(let t of [.2,.7])bazaar(mix(b[0],r[0],t)-11,mix(b[2],r[2],t)+12,-.82)
}
for(let i=-5;i<=5;i++){
 let x=market[0]+i*8,z=market[2]+44+i*10
 fest([x-26,9,z],[x+1,10,z+2],3,12)
 if(i%2){for(let k=-4;k<4;k++){box(x+k*1.45,5.6+.12*k*k,z,1.02,1.48,.07,wool,pick(party),null,0,.08,k*.045)}}
 }
for(let i=-14;i<14;i++)fest([hx+i*13,16,-79],[hx+(i+1)*13,16,-79],3,7)
for(let i=0;i<220;i++){
 let x=rr(-420,410),z=rr(-890,-38)
 cyl(x,3,z,.18,6,metal,ink,null,fineG);lamp(x,6,z,.58,pick(bulbs))}
for(let i=0;i<32;i++)rod([hx+5*sin(.21*i),.16,-66+i*.56],[hx+5*sin(.21*(i+1)),.16,-66+(i+1)*.56],.095,paint,0x3b211b)
bake(1140,V(0,0,-309))
// Gold structural rails, recessed borders, cast apertures and flange bosses.
function crest(x,z,y,w,d){
 pillow(x,y,z,w,9,d,gold,gilt)
 pillow(x,y+4.4,z,w*.88,2,d*.97,gold,0xf49125)
 for(let v of [-1,1])pillow(x+v*w*.42,y+5.5,z,1.8,1.9,d*.97,gold,gilt)
 for(let i=0;i<floor(d/40);i++){
 let zz=z-d*.46+i*40;cyl(x,y+6,zz,w*.55,2.5,gold,gilt);cyl(x,y+9,zz,w*.32,5,metal,chrome,null,fineG)
 }}
for(let [x,len] of [[-652,1840],[131,405],[386,245],[651,184]]){
 let base=x<0?53:31
 crest(x,83-len/2,base+25,22,len+180)
 for(let i=0;i<len-30;i+=72){
 arch(x,base-11,60-i,27.5,16,gold,gilt,null,PI/2)
 for(let j of [-1,1])box(x,base*.5-5,60-i+j*33,16,base-10,10,gold,gilt)
 }}
for(let [z,x,count,height] of [[-611,22,6,41],[-240,396,3,35],[-1070,-160,5,38],[-1710,-366,4,42],[-449,160,3,37]]){
 for(let j=0;j<count;j++){
 let xx=x+(j-(count-1)/2)*91
 arch(xx,height-23,z,34.9,21,gold,gilt)
 for(let a of [-1,1])box(xx+a*40,(height-23)*.5,z,11,height-23,21,gold,gilt)
 pillow(xx,height+23,z,93,8,27,gold,gilt)
 cyl(xx,height+28,z,14,3,gold,brass);cyl(xx,height+31,z,9,6,metal,chrome,null,fineG)
 for(let k=-3;k<=3;k++){cyl(xx+12*k,height+30,z,.27,6,metal,ink,null,fineG);lamp(xx+12*k,height+33,z,1.2,pick(bulbs))}
 }}
// Overpass on the pin side.
for(let i=0;i<68;i++){
 let y=5+.69*i,x=-331+.89*i,z=-29-i*.72
 box(x,y,z,5,.35,1.3,timber,0xe98e36,null,-.89)
 for(let a of [-1,1]){
 cyl(x+a*1.62,y+.55,z+a*1.86,.12,1.1,metal,ink,null,fineG)
 rod([x+a*1.62,y+1.2,z+a*1.86],[x+a*1.62+.89,y+1.89,z+a*1.86-.72],.16,gold,gilt)
 if(i%4===0)lamp(x+a*1.62,y+1.4,z+a*1.86,.5)
 }}
bake()
const cloth=[0xe8282a,0x1680c4,0xffa908,0x00ab96,0xde2260,0x4146bd,0xed5321],skin=[0xffb780,0xb55f3f,0x824128,0xf6a877],lost=[]
function walker(n,hero,hat=false,offset=0,choir=false){
 let coat=pick(cloth),face=pick(skin),trous=pick([0x183251,0x331c34,0x172b2c]),cap=pick([0xffb31b,0xe32522,0x00a9b1,0xff5c29]),scarf=pick([0xe41c23,0xff9d17,0x19e5cc])
 let mesh=hero?ballG:miniG
 let torso=node(0,.75,0,0,n)
 ball(0,.27,0,.48,.69,.33,wool,coat,torso,0,.16,0,mesh)
 ball(0,.65,.078,.291,.354,.295,paint,face,torso,0,.22,0,mesh)
 ball(0,.723,.023,.315,.26,.306,wool,trous,torso,0,.2,0,mesh)
 let capnode=hat?node(0,.812,.035,0,torso):torso
 if(hat)lost.push(capnode)
 let top=hat?0:.812
 ball(0,top,.035,.354,.213,.338,wool,cap,capnode,0,0,0,mesh)
 cyl(0,top-.06,.049,.465,.031,wool,cap,capnode)
 if(hero){
 ball(0,.645,.218,.066,.075,.067,paint,face,torso)
 for(let a of [-1,1]){
 ball(a*.068,.69,.207,.036,.026,.022,paint,ink,torso)
 ball(a*.147,.648,.058,.055,.081,.06,paint,face,torso)
 ball(a*.208,.305,0,.112,.49,.347,wool,coat,torso)
 }
 for(let i=0;i<4;i++)ball(0,.14+i*.083,.19,.036,.036,.035,gold,gilt,torso)
 ball(0,.492,.063,.419,.118,.375,wool,scarf,torso)
 rod([-.09,.5,-.04],[-.49,.53,-.39],.092,wool,scarf,torso)
 rod([-.49,.53,-.39],[-.83,.6,-.68],.082,wool,scarf,torso)
 pillow(0,.282,-.18,.362,.434,.203,timber,0x774126,torso)
 for(let a of [-1,1])rod([.13*a,.49,-.18],[.13*a,.03,-.19],.038,wool,linen,torso)
 }
 let legs=[]
 for(let a of [-1,1]){
 let hand=[a*.558,.132+offset*a,.255],elbow=[a*.365,.248+offset*a,.105]
 rod([a*.162,.427,.05],elbow,.159,wool,coat,torso)
 rod(elbow,hand,.132,wool,coat,torso)
 ball(...hand,.108,.13,.122,paint,face,torso,0,0,0,mesh)
 let leg=node(a*.09,.78,0,0,n),shin=node(0,-.365,0,0,leg)
 rod([0,0,0],[0,-.37,0],.194,wool,trous,leg)
 rod([0,0,0],[0,-.352,0],.145,wool,trous,shin)
 ball(0,-.35,.067,.182,.155,.341,paint,0x361919,shin,0,0,0,mesh)
 legs.push([leg,shin,a])
 }
 if(!choir){
 let l=hero?1.47:1.31
 rod([-l,.132-offset*l/.558,.255],[l,.132+offset*l/.558,.255],.056,metal,0xffd36e,torso)
 for(let j of [-1,1]){ball(j*l,.132+offset*l/.558*j,.255,.113,.113,.113,gold,gilt,torso);lamp(j*l,.132+offset*l/.558*j,.255,.073,0xff8134,torso)}
 }
 return {legs,torso}
}
for(let q of Q){
 if(q.i%4&&abs(q.i-main.i)>1&&q.i!==3&&q.i!==55)continue
 for(let s of q.str){
 let close=q===main,lst=close?[-12,-5.2,-.95,4.36,10.3,15,24,33,74,85,96,107,115,121,135,151,169,180,193,207,222,243,271,296]:[6,17,81,111,129,172,237,314,430,617,790,903]
 if(q.i===3)lst=[12,110,259,365,381,406,427,462,480,493,514,527,538,550,569,583,599,610,650,676,707,770,860,995]
 for(let [k,l] of lst.entries()){
 if(l>q.L-q.H-5)continue
 let at=l+(close?s.j*.89:rr(0,6)),hero=close||q.i===3, n=node(...wirePos(s,at),-q.ang+(q.i%3===0?PI:0))
 let actor=walker(n,hero,close&&s.j===1&&k===2,rr(-.14,.14))
 commute.push({...actor,n,s,at,hero,phase:rr(0,6)})
 }}
 bake(q===main||q.i===3?920:385,V(q.x,q.y,-min(120,q.L*.3)))
}
function tram(s,l){
 let n=node(...wirePos(s,l),-s.q.ang)
 let c=pick([0xc72228,0xffaa1b,0x028f96,0xe64425])
 pillow(0,1.91,0,3.04,2.86,6,paint,c,n)
 pillow(0,3.4,0,3.29,.36,6.31,ebony,ink,n)
 box(0,1.52,0,3.14,.12,6.04,gold,gilt,n)
 for(let a of [-1,1]){
 for(let k=-2;k<=2;k++)pillow(a*1.525,2.43,k*1.05,.13,1.23,.92,glow,C(0xffb546).multiplyScalar(2.6),n)
 for(let b of [-1,1]){pillow(.68*b,2.4,a*3,1.21,1.26,.12,ebony,0x18435a,n);lamp(.78*b,1.03,a*3,.39,0xffdb83,n)}
 for(let z of [-1.89,1.89])rod([a*.94,.51,z],[a*1.29,.51,z],1,metal,ink,n,tubeG)
 }
 cars.push({s,l,n})
}
for(let q of Q.slice(0,12))for(let j=0;j<5;j++)tram(q.str[0],q.i===3?[82,264,446,561,704][j]:rr(50,1240))
bake()
for(let i=0;i<122;i++){
 let z=rr(-10,10),x=rr(-8,8)
 let n=node(market[0]+x-1,0,market[2]+z+43,rr(-3,3))
 if(i<26){n.x=144+rr(-8,8);n.z=-i*4;n.y=62}
 walker(n,false,false,.09,true)
 }
bake(850,V(22,0,-270))
for(let j=0;j<24;j++){
 let x=market[0]+rr(6,22),z=market[2]+rr(30,60)
 ball(x,.46,z,.35,.52,.74,wool,walnut)
 ball(x,.69,z+.31,.38,.38,.37,wool,0x5b2519)
 for(let a of [-1,1])for(let b of [-1,1])cyl(x+a*.117,.18,z+b*.216,.081,.39,wool,walnut,null,fineG)
 rod([x,.48,z-.3],[x+.17,.82,z-.54],.07,wool,walnut)
}
bake(190,V(...market))
for(let i=0;i<2600;i++){
 let x=rr(-575,595),y=rr(0,117),z=rr(-1290,118)
 if(i<520){x=hx+rr(-64,63);y=rr(0,62);z=rr(-132,14)}
 let n=node(x,y,z),r=rr(.019,.104)
 ball(0,0,0,r,r,r,glow,C(pick(bulbs)).multiplyScalar(rr(1,5)),n,0,0,0,miniG)
 dusts.push({n,x,y,z,f:R()})
}
bake()
function life(t,wrap){
 let motion=t*wrap
 let jump=span(.00013,.003,.024,.195,motion),lean=1-step(.00024,.0034,motion)
 for(let {n,s,at,hero,phase,torso,legs} of commute){
 let q=s.q,l=at+sin(motion*.37+phase)*min(3,motion*.8),u=(l+q.H)/q.L
 let p=wirePos(s,l),rise=wave(s,u,t,q.active),k=jump*(q===main?1:0)
 n.x=p[0];n.y=p[1]+q.D*.5+rise+k*(.76+.45*sin(phase));n.z=p[2]
 n.rz=.067*sin(phase+motion*3)+k*.55*sin(phase*2)
 let crouch=(q===main?lean:0)*.32+.11
 torso.rx=.12+crouch*.69-k*.41;torso.y=.78-.66*crouch
 for(let [leg,shin,a] of legs){
 leg.y=torso.y;leg.rx=-crouch*1.43+a*(.25*cos(phase+5*motion)+.26*k);shin.rx=crouch*2.65+.13+.29*k
 }}
 for(let n of lost){let f=step(0,.012,motion);n.y=1.33+f*1.21+sin(motion*7)*.1;n.x=.44+f*1.28;n.z=-.14+f*.73;n.rx=.54+f*4;n.rz=.38+f*2}
 for(let {n,s,l} of cars){
 let d=l+motion*2.45,p=wirePos(s,d)
 n.x=p[0];n.z=p[2];n.y=p[1]+s.q.D*.5+wave(s,(d+s.q.H)/s.q.L,t,s.q.active)
 n.rz=.036*sin(motion*3+l)
 }
 for(let {n,x,y,f} of dusts){n.x=x+sin(motion+f*418)*1.5;n.y=y+sin(.7*motion+f*684)*1.25+7*f*span(tm(26),tm(29.2),tm(36),tm(40),t)}
}
