function city(o){
 let {r,id}=o,b=batch(o),{put,rod,flush}=b,R=rng(29031+6513*id),hero=id<5,side=id===0||id===3?1:-1,
 choose=ar=>ar[floor(R()*ar.length)],jitter=d=>rs(R,-d,d),tone=(hex,t)=>rgb(hex).multiplyScalar(t).getHex(),
 roofs=[0x12a3a2,0x3e48af,0xca452e,0x25879b,0x99569e,0x825ace,0x196677],lots=[];
 let treeR=rng(7822+id*31);let stone=[0xf5b879,0xe5d4ac,0xffdeb4,0xa4735b,0xbc6149,0xd18258,0xdcb6a8,0xb98c6e],roof=roofs[id%7],flora=[0x31974a,0x5ca840,0x117c57,0x2ab362,0x94ad20,0x12876a];
 function tree(x,z,h,full){
  let t=choose(flora),radius=h*rs(R,.16,.34);
  put('pole',7,0x6b321d,x,h*.32,z,.067,h*.65,.067);
  put('dot',9,t,x,h*.67,z,radius*1.47,h*.81,radius*1.42);
  if(hero){
    let a0=treeR()*TAU;
    for(let j=0;j<10;j++){
      let a=a0+j*2.4,rr=radius*(.29+treeR()*.4),y=h*(.41+.56*treeR()),w=radius*(.66+.58*treeR());
      let u=x+rr*cos(a),v=z+rr*sin(a);
      put('bud',9,tone(t,.53+treeR()*.7),u,y,v,w,h*(.18+treeR()*.19),w*.76,[.3,a,.18]);
      if(j<4)rod(7,0x563628,[x,h*.31,z],[u,y,v],.017)
    }
  }
  if(full){
   for(let j=0;j<7;j++){
    let a=j*2.4,u=x+cos(a)*radius*.68,v=z+sin(a)*radius*.68,y=h*(.47+.055*j);
    put('bud',9,choose(flora),u,y,v,radius*1.22,h*.4,radius*1.19,a);
    for(let l=0;l<13;l++){
      let col=choose(flora),X=u+jitter(radius*.75),Y=y+jitter(.18*h),Z=v+jitter(radius*.75),A=[R(),R()*6,R()];
      let W=rs(treeR,.023,.058);
      put('leaf',16,col,X,Y,Z,W,.012,W*1.94,A);
      put('leaf',16,tone(t,1.22),X+.013,Y+.017,Z-.019,W*.95,.012,W*1.75,[A[0]+.42,A[1]-.79,A[2]]);
    }
   }
  }
 }
 function home(x,z,h,a,d,style,i,baseOnly){
  let walls=stone[(i+id)%stone.length],cap=i%5===0?roofs[(i+1)%7]:roof,angle=.05*sin(i*7.321)*(1+id%3),tower=style<2,wide=max(a,d),vx=2+i%3,vy=max(2,Math.round(h/.43)),t=style===0?.56:style===1?1.13:.42;
  if(baseOnly){
   put(tower?'cyl':'box',tower?4:3,tone(walls,.62+.4*R()),x,h/2-.093,z,a,h+.186,d,angle,i*.181,vx,vy);
   put(style===0?'ball':style===1?'cone':'tent',5,tone(cap,.66+.51*R()),x,h+t*wide*(style===0?.09:.5),z,a*1.19,t*wide*(style===0?1.81:1),d*1.19,angle);
   if(hero||i%3===0)put('dot',6,light,x,h+t*wide+.038,z,.073,.106,.073);
   return
  }
  for(let [yy,k,m] of [[h-.044,black,1.093],[h+.014,gold,1.14],[h*.14,0x7b443a,1.045]])
    put(tower?'cyl':'box',8,k,x,yy,z,a*m,.052,d*m,angle);
  if(tower){
    put('pole',8,gold,x,h+t*wide+.167,z,.031,.43,.031);
    put('dot',8,gold,x,h+t*wide+.22,z,.103,.121,.103);
    for(let j=0;j<8;j++){
      let q=j*PI/4;
      put('pole',8,i%2?gold:cream,x+cos(q)*a*.485,h*.5,z+sin(q)*d*.485,.057,h,.057,q);
      if(style===0)rod(8,gold,[x+cos(q)*a*.565,h+.09,z+sin(q)*d*.565],[x+cos(q)*a*.28,h+t*wide*.9,z+sin(q)*d*.28],.022)
    }
    put('cyl',8,cream,x,h*.68,z,a*1.11,.097,d*1.11);
    put('cyl',8,gold,x,h*.64,z,a*1.14,.044,d*1.14)
  }else{
   for(let u of [-1,1]){
    put('box',7,cream,x+u*a*.476,h/2,z+d*.48,.067,h,.087,angle);
    put('box',7,0x452136,x,h*.57,z+u*d*.53,a*.79,.048,.31,angle);
    for(let l=-2;l<=2;l++)put('pole',8,gold,x+l*a*.154,h*.646,z+u*d*.634,.022,.176,.024);
    put('box',8,gold,x,h*.646+.084,z+u*d*.634,a*.81,.026,.032,angle)
   }
   put('box',7,black,x,.2,z+d*.52,.21,.41,.059,angle);
   put('tent',5,i%3?cap:0xf79416,x,.54,z+d*.54,.63,.18,.38,angle);
   put('box',8,0x673131,x+.29*a,h+.17,z-.25*d,.16,.49,.15);
   put('box',7,black,x+.29*a,h+.394,z-.25*d,.21,.057,.195);
   if(i%9===1)for(let f=0;f<9;f++)put('dot',14,cream,x+.29*a,h+.48,z-.25*d,.121+f*.021,.28,.18+f*.02,0,f/9);
  }
 }
 put(hero?'wax':'lump',1,0xffffff,0,0,0,1,1,1);
 let size=hero?1.57:1.29;
 let lim=Math.ceil(r/size);
 for(let i=-lim;i<=lim;i++)for(let j=-lim;j<=lim;j++){
   let x=i*size+Math.sign(i)*(hero?.31:.03)+jitter(.108),z=j*size+Math.sign(j)*(hero?.29:.04)+jitter(.099),rad=Math.hypot(x,z);
   if(id<2&&x*side>11.7&&abs(z)<5.2)continue;
   if(rad>r*.931||!i||!j||hero&&abs(i)<=1&&abs(j)<=1)continue;
   let h=(.77+R()**1.6*1.45)*(.95+.35*(1-rad/r)),a=rs(R,.86,1.31),d=rs(R,.76,1.17),style=R()<(id===1?.38:.23)?id%2:2;
   if((abs(i)===2&&abs(j)===2)||abs(i)===6&&abs(j)===1||i*j===4){style=id%2;h=rs(R,2.41,4.23)}
   if(!hero){h*=.82;a*=.81;d*=.84}
   lots.push([x,z,h,a,d,style,o.buildings++]);
 }
 for(let lot of lots)home(...lot,true);
 for(let i=-2;i<=2;i++){
   let z=i*size*2+(i?Math.sign(i)*1.085:0),D=sqrt(max(0,r*r*.9-z*z));
   if(!D)continue;
   if(!hero||i!==0||id===2)put('road',2,0x9a6061,0,0,z,D*2,.107,i?.43:1.58);
   put('road',2,0xb97c67,z,.008,0,D*2,.12,i?.43:1.62,PI/2);
   for(let u=-D;u<D;u+=hero?1.22:1.06){
    put('dot',6,light,z+(i?.17:.73),hero?.558:.34,u,hero?.092:.135,.131,.094);
    if(i||id===2)put('dot',6,light,u,.43,z+(i?.17:.73),.099,.13,.091)
   }
 }
 for(let j=0;j<(hero?166:54);j++){
  let a=j*2.4+.26,r0=(.834+R()*.133)*r,x=cos(a)*r0,z=sin(a)*r0;
  if(abs(x)<.98||abs(z)<1.12||hero&&side*x>10.4&&abs(z)<5)continue;
  tree(x,z,rs(R,.53,1.74),false)
 }
 if(!hero){
   ship(o,b,r*.65,r*.57,1,.6,false);
   for(let i=0;i<55;i++)person(o,b,R,jitter(.38),jitter(r*.87),0);
   flush(o.far);return
 }
 flush(o.far);
 for(let lot of lots)home(...lot,false);
 if(id!==2){
   for(let j=-12;j<=12;j++){
    let u=j*1.025;
    put('box',2,0xd58c63,u,.011,0,1.04,.111,1.38)
   }
   if(id<2){
    for(let j=0;j<10;j++){
     let x=side*(10.42+j*.331);
     put('road',33,0xea985a,x,.027,0,.337,.127,1.092);
     for(let d of [-1,1])put('box',35,light,x,.104,d*.523,.28,.04,.036);
    }
   }
 }
 for(let j=-2;j<=2;j++){
  let z=j*size*2+(j?Math.sign(j)*1.085:0),D=sqrt(r*r*.9-z*z);
  for(let u=-D;u<D;u+=1.22){
   let x=z+(j?.17:.73);
   for(let a of [0,1]){
    if(a&&!j&&id!==2)continue;
    let X=a?u:x,Z=a?x:u,Y=a?.43:.56;
    put('pole',8,black,X,Y*.44,Z,.028,Y*.97,.028);
    put('pole',8,gold,X,.12,Z,.072,.24,.072);
    put('cone',8,black,X,Y+.091,Z,.151,.077,.151)
   }
  }
 }
 for(let i=0;i<124;i++){
  let x=(i%2?-1:1)*(i<74?.96:rs(R,9,12.5)),z=jitter(i<74?12:5);
  if(abs(z)>1.17){
   if(id===3){
    let h=rs(R,.63,1.63);
    put('pole',7,black,x,h*.31,z,.064,h*.62,.064);
    for(let j=0;j<6;j++){
      let w=(1-j*.126)*h*.54;
      let y=h*(.34+.12*j);
      put('cone',9,0x09483e,x,y,z,w*.71,h*.47,w*.71);
      for(let f=0;f<12;f++){
        let a=f*2.4+j+treeR()*.28,C=cos(a),S=sin(a),D=w*(.31+.12*treeR());
        let u=x+D*C,v=z+D*S,Y=y-h*(.12+treeR()*.07);
        let center=V((u+x)*.5,(Y+y)*.5,(v+z)*.5),axis=V(u-x,Y-y,v-z),L=axis.length();
        let Q=quat.clone().setFromUnitVectors(up,axis.normalize());
        put('sprig',9,0x146956,...center.toArray(),w*.47,L*1.32,w*.33,Q);
        put('leaf',18,cream,center.x,center.y+h*.043,center.z,w*.246,L*1.22,w*.26,Q);
        for(let r of [-1,1]){
          let q=V(C-.62*r*S,-.58,S+.62*r*C).normalize();
          put('sprig',9,0x11745d,u-.052*C*w,Y+.028*h,v-.052*S*w,w*.156,w*.47,w*.137,quat.clone().setFromUnitVectors(up,q))
        }
      }
    }
   }else tree(x,z,rs(R,.43,1.26),true)
  }
 }
 for(let l=0;l<5;l++)for(let j=0;j<23;j++){
  let a=2.03+j*.029,rr=r*.92+l*.213;
  put('box',17,flora[(l+id)%6],cos(a)*rr,.09+l*.033,sin(a)*rr,.25,.24,.422,-a)
 }
 for(let i=-3;i<=3;i++){
   if(id===3&&(i===-1||i===2)||id===2&&(i===-1||i===-3))continue;
   let z=i*(id===3?2.86:2.45)+.42;
   for(let d of [-1,1])put('pole',8,0x693e28,d*1.02,.99,z,.052,2.12,.052);
   for(let j=-6;j<6;j++){
    let q=j/6,u=(j+1)/6;
    rod(7,black,[q,1.62+.39*q*q,z],[u,1.62+.39*u*u,z],.014);
    if(!(j%2))put('ball',12,id===3?(j%4?0xff9d29:0xff4214):choose([0xff8b16,0xffcc48,0xfa251a,0x3cdddb]),q,1.51+.39*q*q,z,.124,.163,.12,0,j+i);
   }
 }
 for(let i=0;i<9;i++){
   let a=i*TAU/9+.2,x=cos(a)*2.18,z=sin(a)*2.18;
   if(abs(x)<.78||abs(z)<.77)continue;
   put('cyl',7,0x734034,x,.19,z,.57,.38,.57);
   put('pole',7,black,x,.53,z,.059,1,.059);
   put('cone',5,id===3?0x585797:i%2?0xfb5025:0xffb01e,x,.97,z,1.17,.39,1.17);
   for(let j=0;j<21;j++)put('bud',9,choose([0xdd3224,0xff9716,0x6faa14]),x+jitter(.208),.407+R()*.06,z+jitter(.2),.078,.079,.076)
 }
 for(let i=0;i<4;i++){
   let a=[.82,2.12,3.47,5.17][i],x=cos(a)*r*.92,z=sin(a)*r*.92;
   for(let j=0;j<10;j++){
    let rr=r*.84+j*.173;
    put('box',7,0x814126,rr*cos(a),.64,rr*sin(a),.166,.117,1.02,-a);
    for(let sign of [-1,1])put('pole',8,gold,rr*cos(a)-.46*sign*sin(a),.38,rr*sin(a)+sign*.46*cos(a),.046,1.52,.046)
   }
   ship(o,b,x,z,i*.8+id,rs(R,.69,1.08),i%2)
 }
 for(let j=0;j<9;j++){
  let x=side*(10.95+j*.285);
  put('box',7,0x9e5c38,x,.035+j*.024,3.12,.273,.13,1.31);for(let sign of [-1,1]){put('pole',8,black,x,.18+j*.024,3.12+sign*.613,.041,.41,.042);if(j%2===0)put('dot',6,light,x,.412+j*.024,3.12+sign*.613,.091,.081,.091)}
 }
 ship(o,b,side*10.15,4.11,1.26,1,false);
 if(id===3){
  for(let j=0;j<1125;j++)put('bud',15,0xffdebc,jitter(11),R()*9,jitter(12),.023,.018,.024,0,R());
 }
 if(id<2){
   for(let d of [-1,1])for(let i=0;i<17;i++){
    let x=side*(8.44+.307*i),z=d*3.85;
    put('box',7,0x804e35,x,.15,z,.301,.128,.9);
    put('pole',8,black,x,.07,z+.36*d,.048,.69,.048);
    if(i%3===0)put('dot',6,light,x,.45,z+.36*d,.086,.11,.086);
    if(i%2===0)person(o,b,R,x,z+jitter(.18),0)
   }
 }
 for(let j=0;j<398;j++){
   let X,Z,mode;
   if(j<129){X=jitter(.62);Z=jitter(12.6);mode=0}
   else if(j<240){X=jitter(11.6);Z=jitter(.53);mode=1}
   else if(j<296&&id<2){X=side*rs(R,10.31,13.42);Z=jitter(.199)+side*.222;mode=2}
   else if(j<320){X=jitter(1.93);Z=jitter(1.82);mode=0}
   else{X=choose([-1,1])*(1.086+choose([3.14,6.28]))+jitter(.19);Z=jitter(9.34);mode=0}
   person(o,b,R,X,Z,mode)
 }
 flush(o.near)
}
for(let o of islands)city(o);
const ridge=new G.Group,bridge=new G.Group,cord=new G.Group;
sea.add(ridge,bridge,cord);
{
 let b=batch(),R=rng(71);
 b.put('ridge',45,0xff0066,0,0,0,1.4,1.43,21);b.flush(ridge);
 b.put('ridge',46,0xff0066,0,0,0,2,2.7,4.3);b.flush(cord);
 for(let i=0;i<58;i++){
   let x=(i-28.5)*.234;
   b.put('box',34,i%4?0xae5433:0xda9661,x,.02,0,.231,.133,1.82);
   for(let d of [-1,1]){
    b.put('box',36,light,x,.105,d*.85,.192,.024,.052);
    if(!(i%3)&&!(d>0&&abs(x)<2.3)){
      b.put('pole',34,black,x,.247,d*.861,.039,.56,.039);
      b.put('ball',36,gold,x,.54,d*.861,.078,.097,.078)
    }
   }
 }
 for(let i=0;i<96;i++){
   let o=islands[3+i%2];
   person(o,b,R,(i%2?1:-1)*rs(R,.075,4.83),rs(R,-.372,.372),3);
 }
 b.flush(bridge)
}

