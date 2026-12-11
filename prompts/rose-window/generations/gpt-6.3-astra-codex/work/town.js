// Mesh compiler. The fourth component of each field carries a material, motion or LOD tag.
const prism=()=>{
 let geo=new T.BufferGeometry(),p=[],v=[[-.5,-.5,-.5],[.5,-.5,-.5],[0,.5,-.5],[-.5,-.5,.5],[.5,-.5,.5],[0,.5,.5]]
 for(let i of [0,2,1,3,4,5,0,1,4,0,4,3,0,3,5,0,5,2,1,2,5,1,5,4])p.push(...v[i])
 geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.computeVertexNormals();return geo
}
const bases=[new T.BoxGeometry(),new T.CylinderGeometry(.5,.5,1,14),new T.SphereGeometry(.5,10,8),new T.ConeGeometry(.5,1,10),prism(),new T.ConeGeometry(.69,1,4,1,false,PI/4),new T.CylinderGeometry(.5,.5,1,32),new T.TorusGeometry(.5,.025,9,72)]
let groups=new Map(),origin=null,limit=120,move=0,phase=0,batches=[],count=0
let quat=new T.Quaternion(),euler=new T.Euler(),Y=V(0,1,0),aColor=new T.Color(),pal=new Map()
function part(geo,x,y,z,l,b,d,color,k,rot=0){
 const a=origin||[x,y-b*.5,z]
 if(!pal.has(color))pal.set(color,aColor.set(color).toArray())
 let key=geo+'_'+(k<0?'n':(limit<10?'h'+floor(x/.6)+'_'+floor(z/.6):'v'+floor(x/3)+'_'+floor(z/3)))
 let group=groups.get(key)
 if(!group)groups.set(key,group={geo,data:[],limit:0})
 group.limit=max(group.limit,limit)
 let q=rot?.isQuaternion?rot:Array.isArray(rot)?quat.setFromEuler(euler.set(...rot,'YXZ')):quat.setFromAxisAngle(Y,rot)
 group.data.push(x,y,z,k,q.x,q.y,q.z,q.w,l,b,d,limit,...a,move,...pal.get(color),phase)
 count++
}
function flush(){
 for(let {geo,data,limit} of groups.values()){
  let b=bases[geo],g=new T.InstancedBufferGeometry()
  g.index=b.index;g.attributes.position=b.attributes.position;g.attributes.normal=b.attributes.normal
  let arr=new T.InstancedInterleavedBuffer(new Float32Array(data),20),bbox=new T.Box3()
  ;['loc','rot','dim','anchor','pig'].forEach((name,i)=>g.setAttribute(name,new T.InterleavedBufferAttribute(arr,4,i*4)))
  for(let i=0;i<data.length;i+=20)bbox.expandByPoint(V(data[i],data[i+1],data[i+2]))
  g.instanceCount=data.length/20;g.boundingSphere=bbox.getBoundingSphere(new T.Sphere());g.boundingSphere.radius+=data[3]<0?36:.4
  let m=new T.Mesh(g,mat);m.userData.limit=limit;m.matrixAutoUpdate=false;scene.add(m);batches.push(m)
 }
 groups.clear()
}
function box(...v){part(0,...v)}
function rod(x,y,z,r,h,c,k,rot=0,fine=false){part(fine?6:1,x,y,z,r,h,r,c,k,rot)}
function ball(x,y,z,r,c,k){part(2,x,y,z,r,r,r,c,k)}
function spike(x,y,z,r,h,c,k,rot=0,g=3){part(g,x,y,z,r,h,r,c,k,rot)}
function beam(p,q,r,c,k,type=0,d=r){
 let a=V(...p),b=V(...q),v=b.clone().sub(a),m=a.add(b).multiplyScalar(.5)
 part(type,...m.toArray(),r,v.length(),d,c,k,quat.setFromUnitVectors(Y,v.normalize()))
}
const stone=0xc9b59c,trim=0xf1dbb5,oak=0x67422e,brass=0xcc8a37,slate=0x344363,wood=0x543029,tar=0x271827,gold=0xffb743,flame=0xff9c30,cream=0xffdcaa,water=0x247697,ink=0x171523
const level=z=>z>=-.8?.065:z>=-.87?.043:z>=-.94?.021:0
function arc(x,y,z,r,rise,angle,width,c,k,N=24,sharp=1.32){
 let prev
 for(let i=0;i<=N;i++){
  let a=PI*i/N,t=cos(a),u=r*t,p=[x+cos(angle)*u,y+rise*pow(1-abs(t)**sharp,.54),z+sin(angle)*u]
  if(i)beam(prev,p,width,c,k,1)
  prev=p
 }
}
box(0,-.121,4,16.1,.24,36,stone,-3)
for(let [z,y] of [[-.94,.021],[-.87,.043],[-.8,.065]])box(0,y-.012,(z==-.8?22+z:2*z+.07)/2,16,.024,z==-.8?22-z:.07,stone,-3)
for(let s of [-1,1]){
 box(s*8.15,10,4,.3,20,36,stone,-1)
 let z=4+s*18
 box(0,10,z+s*.15,16.04,20,.3,stone,-1)
 for(let a=0;a<2;a++){
  const y=a?7.36:10.61
  for(let [r,w,c] of [[11.95,.18,stone],[12.4,.32,trim],[12.79,.16,stone]]){
   part(7,a?s*7.98:0,y,a?0:z-s*.04,r,r,w*16,c,-5,a?PI/2:0)
  }
  for(let i=0;i<24;i++){
   let an=tau*i/24,fn=r=>a?[s*7.94,y+r*cos(an),r*sin(an)]:[r*sin(an),y+r*cos(an),z-s*.06]
   beam(fn(i%2?2.41:.81),fn(5.77),i%2?.067:.112,stone,-5,1)
   ball(...fn(4.72),.18,trim,-5)
  }
 }
 for(let j=-1;j<=1;j++){
  for(let k of [-1,1])rod(j*3.78+k*1.793,1.845,z-s*.06,.145,3.45,trim,-5)
  arc(j*3.78,3.46,z-s*.062,1.79,1.64,0,.164,trim,-5)
 }
 for(let zz=-12;zz<22;zz+=4){
  if(abs(zz)<6)continue
  arc(7.89*s,7.02,zz,1.73,1.72,PI/2,.24,trim,-5)
  for(let x of [-1,1])rod(7.91*s,5.49,zz+x*1.74,.13,3.25,stone,-2)
 }
 for(let zz=-12;zz<=20;zz+=4){
  if(abs(zz)<3)continue
  let x=s*4.64
  rod(x,5.88,zz,.876,11.76,stone,-2,0,true)
  for(let j=0;j<12;j++){
   let a=j*tau/12,X=x+.412*cos(a),Z=zz+.412*sin(a)
   rod(X,7.44,Z,j%3?.164:.298,14.4,j%3?stone:trim,-2)
   for(let y of [.44,6.1,10.6,14.24])rod(X,y,Z,.259,.153,trim,-5)
  }
  for(let [r,y,h] of [[1.66,.152,.274],[1.53,.31,.083],[1.37,.39,.135],[1.22,.48,.082],[1.17,6.05,.134],[1.28,6.24,.193],[1.44,6.43,.148],[1.18,10.58,.29],[1.36,14.39,.29]])rod(x,y,zz,r,h,trim,-2,0,true)
  if(zz== -4)continue
  for(let [y,w,c] of [[6.3,.315,stone],[6.54,.095,trim],[10.4,.21,trim],[14.2,.227,stone]])arc(x,y,zz+2,2,3.2,PI/2,w,c,-2,18)
  for(let i=0;i<4;i++){
   let z=zz+i+.5
   rod(x,10.68,z-.5,.128,1.49,stone,-2)
   arc(x,11.28,z,.5,.73,PI/2,.117,trim,-5,10)
  }
  for(let y of [9.93,12.04,12.3])box(x,y,zz+2,.49,.128,4,trim,-2)
 }
}
for(let z=-12;z<=20;z+=4){
 arc(0,14.28,z,4.64,4.9,0,.28,trim,-5,32)
 for(let side of [-1,1])arc(0,14.25,z+2,5.053,4.94,side*.407,.18,trim,-5,24)
 ball(0,19.06,z+2,.57,brass,-5)
 for(let i=0;i<32;i++){
  let y=i=>14.28+4.9*pow(1-abs((i-16)/16)**1.32,.54),a=(i-16)*.29
  box(a+.145,(y(i)+y(i+1))*.5+.222,z,Math.hypot(.29,y(i+1)-y(i))+.021,.33,4.01,stone,-2,[0,0,atan2(y(i+1)-y(i),.29)])
 }
}
box(0,19.84,4,16,.3,36,stone,-2)
// choir, chapel and recumbent effigies
for(let s of [-1,1]){
 for(let i=0;i<15;i++){
  let x=s*3.53,z=-12+i*.52
  box(x,.235,z,.63,.47,.514,oak,-4);box(x+s*.29,1.1,z,.116,2.2,.507,oak,-4)
  for(let y of [.47,1.71,2.18])box(x+s*.14,y,z,.58,.066,.521,0x965538,-4)
  rod(x+s*.18,1.32,z+.238,.086,1.68,oak,-4)
  spike(x+s*.18,2.352,z+.238,.139,.414,oak,-4)
  arc(x+s*.18,1.64,z,.236,.39,PI/2,.06,brass,-4,10)
 }
 for(let i=0;i<3;i++){
  let x=s*2.82,z=5+i*4.01
  box(x,.224,z,1.1,.33,2.3,stone,-2);box(x,.431,z,1.22,.12,2.45,trim,-2)
  part(2,x,.56,z,.63,.386,1.57,stone,-2);ball(x,.652,z-.787,.33,trim,-2)
  for(let j=-3;j<=3;j++)part(2,x+j*.078,.662-.009*j*j,z+.18,.108,.14,1.13,trim,-2)
 }
 for(let i=0;i<74;i++){
  let x=s*range(5.4,6.23),z=range(-3.8,-2.02),y=range(.12,.58)
  rod(x,y*.5,z,.048,y,cream,-5);part(2,x,y+.023,z,.021,.065,.021,flame,-6)
  rod(x+.021,y-.033,z,.013,.085,cream,-5)
 }
}
flush()
const walls=[0xe2c9a3,0xd59762,0xf2d6a7,0x9bbdbc,0xb47864,0xe8b778,0xdeb994,0xf5dda9,0xc79e7e,0xcac4b0], roofs=[0xa14532,0x76352c,0x444256,0xc4693b,0x4b5871,0x853627,0x457475,0xd79057,0x553942]
function house(x,y,z,W,H,L,angle=0,detail=0){
 let c=pick(walls),tile=pick(roofs),roof=W*range(.47,.96),q=cos(angle),s=sin(angle)
 origin=[x,y,z]
 let at=(u,v,w)=>[x+u*q+w*s,y+v,z-u*s+w*q]
 let cube=(u,v,w,b,h,d,col,type=3,tilt=0)=>box(...at(u,v,w),b,h,d,col,type,[0,angle,tilt])
 cube(0,H/2,0,W,H,L,c,1)
 part(4,x,y+H+roof*.5,z,W+.001,roof,L+.0008,c,11,angle)
 let diag=Math.hypot(W*.5,roof),slope=atan2(roof,W*.5)
 for(let side of [-1,1])cube(W*.253*side,H+roof*.5,0,diag+.003,.0022,L+.004,tile,2,-side*slope)
 if(detail||rand()>.55)cube(W*.237,H+roof*.77,-L*.238,.004,roof*.84,.0047,pick([stone,oak,trim]),11)
 if(detail){
  limit=2.8
  let heightKey=Math.floor((x*123.+z*345.+H*9928.))&255
  let patina=[0x846450,0x716555,0x604233,0x443d31][heightKey%4]
  // Copings, an inset attic casement, bargeboards and carved knee braces.
  cube(0,H+roof+.0006,0,.0026,.0025,L+.006,tile,2)
  for(let end of [-1,1]){
   let w=end*(L*.5+.00153),v=H+roof*.338
   cube(0,v,w,.00486,.0049,.00049,(heightKey&1)?0xee9445:0x46637b,(heightKey&1)?7:4)
   cube(0,v,w+end*.00031,.0005,.0054,.00035,wood)
   cube(0,v+.00075,w+end*.00032,.005,.00048,.00035,wood)
   cube(0,v-.0031,w,.0076,.00082,.00267,stone,11)
   cube(0,H+roof*.712,w,.00143,roof*.53,.0015,patina)
   for(let j of [-1,1]){
    cube(j*W*.251,H+roof*.5,w,diag+.004,.00163,.00221,patina,3,-j*slope)
    if(heightKey%3)beam(at(j*.004,H+.0003,w),at(j*W*.274,H+roof*.392,w),.00087,patina,3)
    cube(j*W*.48,H-.0018,w,.00179,.0041,.00227,patina)
    if(heightKey%4==1)cube(j*W*.097,H+roof*.297,w,.0011,roof*.536,.00188,patina)
   }
   for(let i=0;i<4;i++)cube((i-1.5)*W*.242,H-.00125,w,.00119,.0023,.0026,patina)
  }
  for(let j of [-1,1]){
   cube(j*(W*.5+.0009),H-.002,0,.0013,.00155,L+.003,patina)
   if(heightKey%3!==0)cube(j*W*.486,H*.486,L*.478,.0011,H*.971,.00146,0x40585f,4)
  }
  for(let j of [-1,1]){
   let u=W*.237+.00098*j
   cube(u,H+roof*1.17+.00181,-L*.238,.00169,.00346,.00293,0x914c32,11)
   cube(u,H+roof*1.17+.0034,-L*.238,.00216,.00076,.00348,0xb37051,11)
  }
  let floors=max(2,Math.round(H/.014)),fh=H/floors
  cube(W*.237,H+roof*1.17,-L*.238,.005,.0016,.0055,tar)
  for(let s of [-1,1]){
   for(let i=0;i<=floors;i++)cube(0,i*fh,s*L*.5,W+.001,.00116,.0015,wood)
   for(let i=-1;i<=1;i++)cube(i*(W/2-.00044),H*.5,s*L*.5,.00143,H,.00151,oak)
   cube(s*W*.53,H-.0004,0,.0017,.0016,L+.005,0x634037,4)
   cube(s*W*.253,H+roof*.5,L*.507,diag+.003,.00156,.0028,oak,3,-s*slope)
   cube(0,H+roof*.338,s*(L*.5+.00065),.0058,.006,.00088,tar)
   if(rand()<.73){
    cube(s*W*.337,H+roof*.38,0,W*.31,.0068,.0088,c,1)
    cube(s*W*.337,H+roof*.39,0,W*.33,.005,.0058,ink,4)
    cube(s*W*.37,H+roof*.572,0,W*.36,.0019,.0107,tile,2,-s*.31)
   }
  }
  for(let face=0;face<4;face++){
   let side=face%2===0?1:-1,front=face<2,ww=front?W:L,n=max(2,Math.round(ww/.012)),sw=ww/n,depth=(front?L:W)*.5
   function panel(u,v,o,b,h,d,c,t=3){if(front)cube(u,v,side*(depth+o),b,h,d,c,t);else cube(side*(depth+o),v,u,d,h,b,c,t)}
   for(let i=0;i<n;i++){
    let u=(i+.5)*sw-.5*ww
    if(i===0){
     panel(u,.0056,.00064,.0068,.0112,.0015,tar);panel(u,.0051,.00124,.00567,.0102,.00125,pick([oak,0x276672,0x772b22]))
     panel(u+.0018,.0043,.002,.00084,.00088,.00087,brass,4)
    }
    if(front&&i==0){
     for(let k of [-1,1]){
      panel(u,.0041+k*.00299,.00195,.00584,.00037,.00039,tar,4)
      panel(u+k*.00348,.0049,.00096,.00053,.00961,.002,patina,3)
     }
     panel(u,.0008,.00218,.0082,.00091,.00383,stone,11)
     panel(u,.01126,.00236,.00873,.00087,.0046,tile,2)
    }
    for(let j=i==0?1:0;j<floors;j++){
     let v=(j+.518)*fh,light=rand()>.47
     panel(u,v,.000625,.0066,.008,.0016,wood)
     panel(u,v,.00145,.005,.0066,.00026,light?0xffa238:0x24405a,light?7:4)
     panel(u,v,.00161,.00046,.0069,.00048,oak)
     panel(u,v+.00084,.00161,.0056,.00042,.00044,oak)
     if(front&&heightKey%3!==2){
      for(let t of [-1,1])panel(u+t*.00273,v,.00145,.00049,.00711,.00116,patina)
      panel(u,v+.00386,.0013,.0072,.00071,.00253,patina)
     }
     panel(u,v-.0041,.00133,.0078,.00096,.00277,trim)
     if(rand()<.43)for(let t of [-1,1])panel(u+t*.0041,v,.001,.0019,.007,.0013,pick([0x357268,0x326880,0x8c452b]))
     if(j==1&&rand()<.32){
      panel(u,v-.0041,.00271,.0075,.0021,.0029,oak)
      for(let f=-2;f<=2;f++)panel(u+f*.0014,v-.0025,.00277,.00122,range(.0007,.00185),.00124,pick([0xd6313c,0x4a7b30,0xf9cf3b,0xfb9178]),11)
     }
    }
   }
  }
  limit=120
 }
 origin=null
}
function tower(x,y,z,H=.19,r=.037,church=false){
 origin=[x,y,z]
 let n=church?0x6f8586:0x528782
 box(x,y+H*.268,z,r,H*.536,r,trim,1)
 for(let v of [.12,.37,.54,.738]){
  box(x,y+H*v,z,r*1.16,.003,r*1.16,stone,11)
  box(x,y+H*v+.002,z,r*1.065,.0016,r*1.065,brass,4)
 }
 for(let a of [-1,1])for(let b of [-1,1]){
  let X=x+a*r*.438,Z=z+b*r*.438
  rod(X,y+H*.385,Z,r*.151,H*.77,trim,11);spike(X,y+H*.826,Z,r*.211,H*.138,n,2);ball(X,y+H*.901,Z,.0026,brass,4)
 }
 for(let k=0;k<4;k++){
  let a=k*PI/2,q=cos(a),s=sin(a)
  arc(x+s*r*.46,y+H*.644,z+q*r*.46,r*.401,H*.084,-a,.0034,trim,11,12)
  rod(x+s*r*.51,y+H*.445,z+q*r*.51,r*.686,.0018,brass,4,[PI/2,a,0])
  rod(x+s*r*.538,y+H*.445,z+q*r*.538,r*.567,.0009,ink,4,[PI/2,a,0])
  for(let j=0;j<12;j++){
   let w=j*tau/12;ball(x+s*r*.554+q*r*.242*sin(w),y+H*.445+cos(w)*r*.242,z+q*r*.554-s*r*.242*sin(w),.00113,gold,7)
  }
  beam([x+s*r*.56,y+H*.445,z+q*r*.56],[x+s*r*.56+q*r*.155,y+H*.445+r*.115,z+q*r*.56-s*r*.155],.00094,gold,7)
 }
 box(x,y+H*.696,z,r*.81,.0027,.003,wood,3)
 move=3;origin=[x,y+H*.687,z]
 part(2,x,y+H*.635,z,r*.375,H*.096,r*.375,brass,4)
 spike(x,y+H*.61,z,r*.486,H*.086,brass,4)
 ball(x,y+H*.562,z,.0033,oak,3);move=0;origin=[x,y,z]
 spike(x,y+H*.859,z,r*1.21,H*.239,n,2,0,5)
 spike(x,y+H*.862,z,r*.89,H*.36,n,2)
 ball(x,y+H*1.045,z,.005,gold,4)
 rod(x,y+H*1.075,z,.0014,H*.081,brass,4)
 for(let i=0;i<4;i++){
  let a=tau*i/4,at=(u,v,w)=>[x+r*(sin(a)*w+cos(a)*u),y+H*v,z+r*(cos(a)*w-sin(a)*u)]
  for(let j=0;j<4;j++){
   let u=(j-1.5)*.207
   arc(...at(u,.321,.512),r*.082,H*.021,-a,.00098,stone,11,7)
   beam(at(u-.092,.276,.508),at(u-.092,.322,.508),.00153,trim,11)
  }
  for(let j=-4;j<=4;j++)box(...at(j*.117,.731,.515),.00176,.00345,.00291,trim,11,a)
  beam(at(0,.445,.567),at(-.034,.445+r*.183/H,.567),.00058,brass,7)
  beam(at(-.532,.747,.532),at(0,.975,.0),.00135,brass,4)
  beam(at(-.423,.53,.457),at(-.423,.726,.457),.0016,brass,4)
 }
 origin=null
}

function pedestrian(x,y,z,mode=0,bride=false){
 origin=[x,y,z];move=mode;phase=rand()*6.28
 let c=bride?0xfff5dc:pick([0xbd3522,0x2b6655,0xdc863d,0x477b97,0x735093,0x5e2c39,0xd2a667,0x315481,0x52753b]),h=range(.0075,.0092)
 for(let j of [-1,1]){
  rod(x+.00051*j,y+h*.205,z+.00026*j,.00065,h*.41,tar,8,[j*.166,0,0])
  rod(x+.00113*j,y+h*.538,z-.00032,.0006,h*.36,c,8,[range(-.5,.5),0,j*.19])
 }
 part(2,x,y+h*.552,z,.00235,h*.462,.00194,c,8)
 if(bride||rand()<.42)spike(x,y+h*.395,z,.003,h*.577,c,8)
 ball(x,y+.881*h,z,.00164,pick([0xcd865e,0xf9d0a1,0xb87453]),8)
 part(2,x,y+.956*h,z,.00187,.00118,.00194,bride?cream:pick([tar,oak,c]),8)
 if(rand()<.44)rod(x,y+.951*h,z,.00298,.00033,bride?cream:oak,8)
 rod(x,y+h*.605,z,.00224,.00039,0x643c24,8)
 for(let j of [-1,1]){ball(x+j*.00117,y+h*.392,z-.00049,.00065,0xdd9a64,8);part(2,x+j*.00051,y+.00036,z+.00026*j-.00021,.00084,.00066,.00139,0x40231f,8)}
 // Collars, satchels and shoulder capes help delineate a walker at lens height.
 part(2,x,y+h*.725,z,.00254,.00087,.00213,bride?cream:((phase*9|0)%2?0xb99b72:0x69351b),8)
 part(2,x,y+h*.79,z,.00124,.0011,.00129,0xd59570,8)
 part(2,x,y+h*.89,z-.00077,.0004,.00037,.00047,0xd79572,8)
 if(phase<3.2){
  beam([x-.00071,y+h*.724,z+.00065],[x+.00086,y+h*.516,z+.00081],.00029,wood,8)
  box(x+.00071,y+h*.465,z+.00081,.00131,.00142,.00075,0x7e4531,8)
 }
 if(bride)part(2,x,y+h*.794,z+.00117,.0022,.00374,.00185,0xfff5e0,8)
 move=0;origin=null
}
let puntIndex=0
function boat(x,y,z,tall=false){
 origin=[x,y,z];move=tall?0:2;phase=rand()*tau
 if(!tall&&puntIndex<12)uniforms.punts.value[puntIndex++].set(x,z,phase)
 let a=tall?3.3:1
 part(2,x,y+.002*a,z,.013*a,.006*a,.043*a,oak,3)
 box(x,y+.0041*a,z,.011*a,.001*a,.029*a,trim,3)
 for(let s of [-1,1])box(x+s*.0055*a,y+.005*a,z,.0011*a,.0017*a,.027*a,wood,3)
 if(tall){
  for(let i=-1;i<=1;i++){
   let Z=z+i*.035
   rod(x,y+.055,Z,.00191,.108,oak,3)
   for(let s of [-1,1])beam([x+s*.018,y+.014,Z],[x,y+.108,Z],.00047,wood,3)
   for(let j=0;j<3;j++){let u=y+.042+j*.024
    box(x,u+.011,Z,.046-j*.006,.0014,.0016,oak,3)
    for(let a=0;a<5;a++){
     let angle=(a-2)*.165
     box(x,u+(a-2)*.00416,Z+.0024*cos((a-2)*.59),(.043-j*.006)*(1.05-.029*a),.00469,.00081,cream,13,[angle,0,0])
    }
    for(let s of [-1,1])beam([x+s*(.023-.003*j),u+.011,Z],[x+s*.016,y+.016,Z],.00047,oak,3)
   }
  }
 }else{
  for(let j=-1;j<=1;j++)box(x,y+.0053,z+j*.009,.011,.00085,.0024,oak,3)
  ball(x,y+.006,z+.013,.0024,flame,7)
  for(let j of [-1,1]){
   beam([x+.0056*j,y+.0057,z-.013],[x,y+.00671,z-.021],.0011,oak,3)
   beam([x+.0056*j,y+.0057,z+.013],[x,y+.00671,z+.021],.0011,oak,3)
   beam([x+.0055*j,y+.0059,z-.013],[x+.0055*j,y+.0059,z+.013],.00048,brass,4)
  }
  rod(x,y+.006,z-.008,.0044,.0047,oak,3)
  for(let f of [.0045,.0074])rod(x,y+f,z-.008,.00452,.00051,tar,4)
  part(2,x,y+.0081,z+.006,.0025,.0054,.00235,0x8a3742,11)
  ball(x,y+.0116,z+.006,.00169,0xe8ac7f,11)
  rod(x,y+.0124,z+.006,.0027,.00063,0xc99342,11)
  beam([x-.0066,y+.00008,z-.002],[x-.001,y+.012,z+.008],.00049,wood,3)
 }
 move=0;origin=null
}
function bridge(x,y,z,r=.055,rise=.021){
 let f=t=>rise*sqrt(max(0,1-t*t))
 for(let j=-16;j<16;j++){
  let a=j/16,b=(j+1)/16,u=(a+b)/2,X=x+r*u,Y=y+f(u)
  origin=[X,y,z]
  box(X,Y,z,.002+Math.hypot(r/16,f(a)-f(b)),.0032,.026,stone,11,[0,0,atan2(f(b)-f(a),r/16)])
  for(let s of [-1,1]){
   let Z=z+s*.0124
   rod(X,Y+.0035,Z,.0015,.0074,trim,11)
   beam([x+r*a,y+f(a)+.0067,Z],[x+r*b,y+f(b)+.0067,Z],.00154,trim,11)
  }
 }
 origin=null
}
function lamp(x,y,z){
 origin=[x,y,z]
 rod(x,y+.006,z,.00064,.012,tar,4)
 rod(x,y+.0129,z,.00225,.0036,flame,7)
 spike(x,y+.0151,z,.00366,.0019,oak,4);origin=null
}
function tree(x,y,z,a=1){
 origin=[x,y,z]
 rod(x,y+.008*a,z,.0028*a,.017*a,oak,3)
 for(let i=0;i<3;i++)part(2,x+.004*a*cos(i*2.09),y+(.017+i*.003)*a,z+.004*a*sin(i*2.09),.014*a,.019*a,.014*a,pick([0x60752d,0x638343,0x8c9638,0xba6323]),11)
 origin=null
}
function ground(x,y,z,b,d,c=0xb5987e,k=0){
 origin=[x,y,z];box(x,y+.00036,z,b,.00072,d,c,k);origin=null
}
const ox=-.863,oz=-7
for(let i=-16;i<17;i++){
 let z=oz+i*.05
 ground(ox,0,z,.087,.0501,water,5)
 for(let s of [-1,1]){
  ground(ox+s*.076,0,z,.064,.05)
  for(let j=0;j<6;j++){let Z=z+j*.00834-.021
   box(ox+s*.046,.0013,Z,.004,.0027,.0082,trim,11)}
  if(i%2==0)lamp(ox+s*.051,0,z)
  if(abs(i)>1&&i%2)tree(ox+s*.063,0,z,range(.69,1.18))
 }
 if(i%3==2)boat(ox+range(-.02,.02),.0008,z)
}
for(let j of [0,-.253,.325,-.54])bridge(ox,0,oz+j,.052,j==0?.018:.012)
for(let j=-18;j<=18;j++){
 let x=ox+j*.005
 if(abs(j)>10)ground(x,0,oz,.0051,.051)
 let y=.0027+.018*sqrt(max(0,1-(j*.005/.052)**2))
 pedestrian(x,y,oz+range(-.004,.004),1,j==1)
}
for(let s of [-1,1]){
 for(let j=-10;j<11;j++){
  let z=oz+j*.051
  if(abs(j)>0&&!(j==-2&&s<0))house(ox+s*.099,0,z,.042,range(.029,.065),.052,-s*PI/2,1)
  for(let i=1;i<6;i++){
   if(!j)continue
   let x=ox+s*(.095+i*.055)
   house(x,0,z,.042,range(.038,.085),.043,pick([0,0,PI/2,PI]),abs(j)<7&&i<4)
  }
  for(let i=0;i<4;i++)pedestrian(ox+s*range(.052,.068),.0009,z+rand()*.045,8)
 }
}
tower(ox-.094,0,oz-.103,.192,.04)
tower(ox+.172,0,oz-.19,.124,.028)
for(let i=0;i<42;i++){
 let x=ox+range(-.069,.062),z=oz+range(-.29,.165)
 origin=[x,0,z];phase=rand();move=5
 part(2,x,.007,z,.0032,.0049,.0032,0xff8623,7)
 rod(x,.0048,z,.0026,.00088,wood,3)
 move=0;origin=null
}
for(let j=0;j<6;j++){
 let x=ox+pick([-1,1])*range(.112,.216),z=oz+range(-.35,.03)
 for(let i=0;i<16;i++){origin=[x,0,z];move=6;phase=i/16
 ball(x,.081,z,range(.004,.009),0xcdbdad,9)}
 move=0;origin=null
}
flush()
// The river gate, spice merchants, weavers' bridge and mill race.
const deck=.065
for(let j=-26;j<=26;j++){
 let z=.2+.046*j,y=level(z)
 if(z<-.8)continue
 let canal=z<-.06
 ground(0,y,z,canal?.052:.069,.046,canal?water:0xb9aaa1,canal?5:0)
 for(let s of [-1,1]){
  ground(s*.056,y,z,.043,.046)
  if(abs(z-.245)>.141&&abs(z-.755)>.035){
   let x=s*(canal?.072:.06)
   house(x,y,z,.036+rand()*.004,range(.032,.062),.038,-s*PI/2,1)
   if(j%3==0){
    beam([x-s*.019,y+.029,z],[x-s*.029,y+.029,z],.00074,wood,3)
    let X=x-s*.028,Y=y+.024,plaque=pick([0xa86e2d,0x99613b])
    origin=[x-s*.022,y,z]
    rod(X,Y,z,.00783,.00094,brass,4,[PI/2,0,0],true)
    rod(X,Y,z,.00712,.00102,0x23313a,3,[PI/2,0,0],true)
    for(let t of [-1,1]){
     rod(X+t*.00135,Y+.00423,z,.00021,.00197,brass,4)
     let Z=z+t*.00061
     if(abs(j%9)===0){
      part(2,X-.0006,Y,Z,.00471,.00271,.00052,0xf1ae55,7)
      part(4,X+.00192,Y,Z,.00312,.00197,.00033,0xe6ad72,7,[0,0,PI/2])
      ball(X-.00178,Y+.00031,Z+t*.00024,.00056,tar,4)
      beam([X-.00021,Y+.00092,Z],[X+.00053,Y+.00169,Z],.00054,0xe6ad72,7)
     }else if(abs(j%9)==3){
      part(2,X,Y,Z,.00567,.00281,.00083,plaque,11)
      for(let l=-1;l<=1;l++)beam([X+l*.0013-.00029,Y+.00049,Z+t*.00038],[X+l*.0013+.00029,Y-.00031,Z+t*.00038],.00032,cream,7)
     }else{
      for(let b=-1;b<=1;b++)for(let a=-1;a<=1;a++)if(a*a+b*b>0)part(2,X+a*.00149,Y+b*.00149,Z,.00153,.00159,.00045,0xf4a542,7)
      ball(X,Y,Z,.00166,0xa33f1d,7)
     }
    }
    origin=null
   }
  }
  for(let k=0;k<4;k++){
   let x=s*range(canal?.031:.018,canal?.044:.035)
   pedestrian(x,y+.0008,z+rand()*.043,8)
  }
  if(j%2===0)lamp(s*(canal?.029:.032),y,z)
  for(let i=0;i<3;i++){
   let X=s*(.128+i*.059)
   if(s<0&&z>.09&&z<.39)continue
   house(X,y,z,.039,range(.032,.091),.041,pick([0,0,PI/2]),i==0)
  }
  if(!canal&&j%3===0){
   for(let k=0;k<4;k++){
    let x=s*range(.029,.036),Z=z+.007*k
    rod(x,y+.0035,Z,.0058,.0065,oak,3)
    for(let v of [.0013,.0054])rod(x,y+v,Z,.006,.00053,ink,4)
   }
  }
 }
 if(canal&&j%4==0)boat((j%8?-.015:.015),y+.00081,z)
 if(!canal&&j%5==0&&z>.4){
  beam([-.041,y+.033,z],[.041,y+.036,z],.00034,wood,3)
  for(let i=-3;i<=3;i++)box(i*.009,y+.031+i*.00034,z,.0059,.007,.00033,pick(walls),11,[.27,0,0])
 }
}
for(let s of [-1,1]){
 let x=s*.04,z=.751
 rod(x,.103,z,.037,.078,stone,1)
 spike(x,.161,z,.05,.051,slate,2)
 for(let i=0;i<10;i++)box(x+.018*cos(i*.628),.145,z+.018*sin(i*.628),.006,.009,.006,stone,11)
 for(let i=0;i<7;i++)box(s*(.076+i*.03),.079,z,.03,.028,.014,stone,11)
}
arc(0,.093,.751,.023,.021,0,.006,trim,11)
box(0,.12,.751,.051,.018,.023,stone,1)
box(0,.131,.751,.052,.004,.026,0x75412c,3)
for(let i=0;i<4;i++)bridge(0,deck,-.187-i*.176,.035,.031)
for(let s of [-1,1])for(let i=-3;i<=3;i++){
 let x=s*(.049+.006*cos(i*2)),z=.248+.035*i
 let c=pick([0xc93c32,0x256878,0xd5942c,0x8f3242])
 for(let j=0;j<9;j++)box(x,.085,z+(j-4)*.00339,.023,.001,.0034,j%2?cream:c,11,[0,0,s*.29])
 // Scalloped linen, brass rings, trestles and compartmented stock crates.
 origin=[x,deck,z]
 for(let j=-4;j<=4;j++){
  let Z=z+j*.00339,u=x-s*.01095
  box(u,.08045,Z,.00058,.00321,.00343,j%2?cream:c,13)
  part(2,u,.07892,Z,.0007,.00236,.00349,j%2?cream:c,13)
  if(j%2===0)ball(u,.07818,Z,.00056,brass,4)
  box(x-s*.0062,.070,Z,.00075,.00793,.00311,j%2?0x86492d:0xa25d39,3)
 }
 for(let a of [-1,1]){
  box(x+a*.00588,.075,z,.00087,.002,.0287,0xc48047,3)
  rod(x+a*.00586,.0754,z,.00119,.0041,brass,4)
  box(x-s*.00685,.0704+a*.003,z,.00069,.00064,.0282,0xb57a40,3)
 }
 for(let j=-2;j<=2;j++)box(x,.075,z+j*.00685,.01222,.00241,.00054,0x965e3a,3)
 for(let j of [-1,1]){
  let u=x-s*.0059,k=z+.01295*j
  rod(u,.0747,k,.00066,.0182,oak,3)
  beam([u,.0777,k],[x+s*.0052,.0882,k],.00052,wood,3)
 }
 if(i%3==1||i==-3)for(let j=-3;j<=3;j++){
  let u=x+s*.0011,Z=z+j*.00373
  rod(u,.079,Z,.00029,.01233,wood,3)
  for(let l=0;l<3;l++)part(2,u+.00034*sin(l*2),.0802-l*.00095,Z,.0014,.0017,.00139,i==1?0xeda145:0xaf3526,11)
 }
 box(x,.07,z,.012,.0085,.028,wood,3)
 origin=null
 for(let j=0;j<32;j++)ball(x+range(-.005,.005),.075,z+range(-.013,.013),.0024,pick([0xbb3224,0xfaa327,0x689926,0xeb6b48]),11)
 for(let a of [-1,1])rod(x,.076,z+a*.013,.0011,.019,oak,3)
 for(let j=0;j<7;j++)pedestrian(x-s*.019,.066,z+range(-.012,.012))
}
function fountain(x,y,z){
 for(let [r,h,t] of [[.029,.003,stone],[.025,.0033,water],[.006,.016,trim],[.012,.002,stone]])rod(x,y+h/2+(r==.012?.014:0),z,r,h,t,t===water?5:11)
 for(let j=0;j<8;j++)for(let i=0;i<10;i++){
  let k=i*.0011;ball(x+k*cos(j*.785),y+.017-.013*(i/9)**2,z+k*sin(j*.785),.00081,water,5)
 }
}
fountain(.023,deck,.24)
function church(x,y,z){
 house(x,y,z,.083,.086,.178,0,1)
 for(let s of [-1,1]){
  tower(x+.046*s,y,z+.085,.197,.027,true)
  for(let j=0;j<7;j++){
   let Z=z+j*.022-.071
   box(x+.054*s,y+.026,Z,.009,.052,.01,stone,11)
   beam([x+s*.054,y+.052,Z],[x+s*.035,y+.078,Z],.0047,trim,11)
  }
 }
 rod(x,y+.073,z+.093,.046,.004,tar,4,[PI/2,0,0])
 for(let i=0;i<12;i++){
  let a=tau*i/12,c=pick([0x315bff,0xff9813,0xee233d,0x12b879])
  ball(x+.014*cos(a),y+.073+.014*sin(a),z+.096,.0074,c,7)
  part(2,x+.014*cos(a),y+.0013,z+.113+.006*sin(a),.006,.00061,.004,c,7)
 }
}
church(-.152,deck,.204)
// Pointed traceried windows along the aisle with stepped buttresses.
for(let j=0;j<7;j++){
 let z=.133+.022*j
 origin=[-.099,deck,z]
 for(let l of [.0029,.0071,.025,.046]){
  box(-.0985,deck+l,z,.0127,.00143,.0121,l==.025?0xb5a587:trim,11)
 }
 if(j==6)continue
 let Z=z+.011
 box(-.1011,.097,Z,.003,.048,.0121,0x212438,4)
 for(let a of [-1,1]){
  let k=Z+.00233*a
  box(-.0997,.096,k,.00032,.039,.00375,j%2?0x2957a7:0x973151,7)
  for(let l=0;l<6;l++){
   box(-.09934,.077+l*.0065,k,.00064,.00047,.00435,wood,4)
   ball(-.09927,.0802+l*.0065,k,.00164,((j+l)%3==0)?0xf5b23e:0x4d91bc,7)
  }
  rod(-.0992,.096,Z+a*.00532,.00135,.046,trim,11)
  arc(-.0994,.115,k,.00219,.0043,PI/2,.00068,brass,4,9)
 }
 rod(-.0992,.096,Z,.00083,.041,stone,11)
 arc(-.0993,.116,Z,.00567,.0073,PI/2,.00153,trim,11,14)
 box(-.0987,.073,Z,.00277,.00228,.0129,trim,11)
 origin=null
}
for(let z of [.128,.179,.23,.281]){
 origin=[-.101,deck,z]
 let X=-.096
 for(let i=0;i<5;i++)rod(X,.108,z+i*.002,.00081,.021,0xb29778,11)
 origin=null
}
for(let j=0;j<72;j++){
 let x=range(-.031,.031),y=.065-floor(j/24)*.021,z=-.8-floor(j/24)*.07
 origin=[0,y,z]
 if(j%24==0){
  box(0,y-.01,z-.003,.061,.023,.0042,0x67bddc,14)
  box(0,y-.019,z-.036,.061,.0036,.071,water,5)
 }
 part(2,x,y-.01,z-.005,.0026,.024,.0027,0x67bddc,14)
 for(let i=0;i<4;i++)ball(x,y-.018,z-.006-i*.0017,.0039,0xadd5f0,14)
 origin=null
}
for(let j=0;j<180;j++){let x=range(-.034,.034);origin=[x,0,-.971];move=10;phase=rand();ball(x,.047,range(-.983,-.941),.00151,0x9fddff,5)}
origin=null;move=0
house(.087,0,-.986,.065,.059,.073,0,1)
for(let i=0;i<18;i++){
 let a=i*tau/18
 origin=[.046,.031,-.94];move=4
 box(.046+.026*cos(a),.031+.026*sin(a),-.94,.004,.007,.01,oak,3,[0,0,a])
 beam([.046,.031,-.94],[.046+.026*cos(a),.031+.026*sin(a),-.94],.0016,wood,3)
}
move=0;origin=null
for(let j=-6;j<=6;j++)for(let k=0;k<7;k++){
 let x=j*.129,z=-1.04-k*.156
 ground(x,0,z,.129,.156,water,5)
 if(rand()<.29&&!(j==0&&k<2))boat(x+range(-.028,.028),.001,z+range(-.014,.014),true)
}
for(let i=0;i<116;i++){move=7;phase=rand()*tau;let x=range(-.83,.83),z=range(-2.1,-1.02);origin=[x,0,z]
 for(let s of [-1,1])box(x+.003*s,range(.132,.135),z,.006,.0005,.0023,cream,8,[0,0,.32*s]);move=0;origin=null}
flush()

// Ramparts on the drums and a spiral of timber galleries
for(let s of [-1,1])for(let z=-12;z<=20;z+=4){
 if(abs(z)<3)continue
 let x=s*4.64,hero=s==-1&&z==-4
 for(let i=0;i<54;i++){
  let a=tau*i/54,r=.774,X=x+cos(a)*r,Z=z+sin(a)*r
  house(X,.289,Z,.051,range(.041,.093),.057,-a,0)
  if(i%9===1)tower(X,.29,Z,.164,.032)
  beam([X,.298,Z],[x+cos(a+tau/54)*r,.298,z+sin(a+tau/54)*r],.022,stone,11)
 }
 if(!hero)continue
 for(let i=0;i<148;i++){
  let a=-.55+i*.098,r=.651+.024*sin(2*a),X=x+cos(a)*r,Z=z+sin(a)*r,y=.49+i*.0053
  house(X,y,Z,.051,range(.047,.101),.064,PI/2-a,i%64<19)
  box(X,y,Z,.118,.009,.062,oak,3,-a)
  for(let k of [-1,1])beam([X+.044*cos(a)-.02*k*sin(a),y,Z+.044*sin(a)+.02*k*cos(a)],[X-.103*cos(a),y-.112,Z-.103*sin(a)],.0044,oak,3)
  for(let j=0;j<5;j++)box(x+.724*cos(a+.0196*j),y+j*.00106,z+.724*sin(a+.0196*j),.021,.0023,.0143,trim,11,-a-.0196*j)
 }
 for(let j of [-1,1])beam([x+.846,.289,z+.188+.019*j],[x+.686,1.41,z+.188+.019*j],.0043,brass,4)
 move=9;house(x+.757,.711,z+.188,.032,.037,.033,0,0);move=0
}
flush()
// Court of the spiral spring
for(let i=0;i<13;i++){
 let r=(i+.5)/6.4
 for(let j=0;j<120;j++){
  let a=j*tau/120,X=-2+r*cos(a),Z=3+r*sin(a),b=-a
  origin=[X,deck,Z]
  box(X,deck+.0005,Z,.049,.001,r*.0531,water,5,b)
  box(X+.039*cos(a),deck+.00046,Z+.039*sin(a),.024,.00092,(r+.039)*.053,stone,0,b)
  origin=null
  if(i&&j%2==0){
   house(X+.084*cos(a),deck,Z+.084*sin(a),.043,range(.031,.074),.048,b-PI/2,0)
   if(j%30==0)tower(X+.102*cos(a),deck,Z+.102*sin(a),.137,.022)
  }
  if(i>1&&j%30==0)boat(X,deck+.001,Z)
 }
 for(let j of [-1,1])bridge(-2+j*r,deck,3,.032,.011)
}
fountain(-2,deck,3)
for(let s of [-1,1]){
 for(let j=0;j<3;j++){
  let X=s*2.82,Z=5+j*4.01
  for(let k=0;k<76;k++){
   let x=range(-.508,.508),z=range(-.61,.72)
   let y=abs(x)<.29?.716-.096*sqJS(x/.29):.492
   if(k%6)tree(X+x,y,Z+z,.94)
   else house(X+x,y,Z+z,.034,.041,.046)
  }
 }
 for(let j=0;j<80;j++){
  let x=s*3.45,z=-12+j*.096
  house(x,.506,z,.052,range(.03,.104),.061,-s*PI/2)
  if(j%8==1)boat(x-s*.117,.506,z,true)
 }
}
function sqJS(t){return t*t}
function mill(x,y,z){
 rod(x,y+.045,z,.041,.09,stone,1)
 spike(x,y+.108,z,.052,.048,slate,2)
 origin=[x,y+.083,z];move=4
 for(let i=0;i<4;i++){
  let a=i*PI/2
  beam([x,y+.083,z+.027],[x+.06*cos(a),y+.083+.06*sin(a),z+.027],.0019,wood,3)
  box(x+.042*cos(a),y+.083+.042*sin(a),z+.027,.037,.009,.0013,cream,11,[0,0,a])
 }
 move=0;origin=null
}
for(let i=-46;i<=46;i++){
 let z=i*.267,x=1.5+.63*sin(z*1.17)
 if(i%7===0)mill(x+.26,level(z),z)
 if(i%2)tree(x+.41,level(z),z,1.62)
}
function free(x,z){
 return !(Math.hypot(x+2,z-3)<2.14||abs(x)<.423&&z>-.844&&z<1.72||abs(x)<.92&&z<-.79&&z>-2.15||abs(x-ox)<.493&&abs(z-oz)<.782||abs(abs(x)-2.82)<.64&&abs(z-9)<5.31||abs(x)>3.15&&z< -3.83)
}
// irregular islands and a winding central river
for(let j=0;j<147;j++){
 let z=-13.05+j*.233,x=.7+.74*sin(z*.89)
 if(z<-2.15||z>1.85){
  let Y=level(z)
  origin=[x,Y,z];box(x,Y+.00058,z,.275,.00115,.313,water,5,atan2(.659*cos(z*.89),1));origin=null
  if(j%4==0)bridge(x,Y,z,.157,.031)
  if(j%5==0)boat(x,Y+.00091,z)
 }
}
for(let row=-111;row<169;row++)for(let col=-31;col<=31;col++){
 let x=.122*col+.064*sin(row*.26)+range(-.022,.022),z=.122*row+.053*sin(col*.29)+range(-.022,.022)
 if(!free(x,z))continue
 let river=abs(x-.7-.74*sin(z*.89)),amount=.51+.33*cos(2.89*x+sin(z*3.1))+.29*sin(z*3.02)
 if(river<.174||abs(col%7)<.1||row%9==0||amount<.053&&rand()<.83)continue
 let y=level(z),W=range(.037,.058),H=range(.028,.076),a=.3*sin(row*.27)*cos(col*.44)+pick([0,0,PI/2,PI/2])
 origin=[x,y,z]
 box(x,y+H*.5,z,W,H,.063,pick(walls),1,a)
 part(4,x,y+H+W*.34,z,W+.005,W*.704,.067,pick(roofs),2,a)
 if(rand()<.46)box(x+.016,y+H+.024,z,.006,.044,.007,stone,11)
 origin=null
 if(rand()<.017)tower(x+.041,y,z+.028,range(.113,.271),.029)
 if(rand()<.021)tree(x+.044,y,z-.02)
}
flush()
function cart(x,y,z){
 origin=[x,y,z];move=8;phase=rand()*tau
 box(x,y+.004,z,.009,.0038,.016,oak,3)
 for(let i of [-1,1]){
  for(let j of [-1,1])rod(x+i*.005,y+.003,z+.005*j,.006,.001,tar,4,[0,0,PI/2])
  beam([x+i*.003,y+.003,z-.004],[x+i*.003,y+.005,z-.026],.0006,oak,3)
 }
 for(let sign of [-1,1]){
  for(let k of [-1,1]){
   let u=x+.00562*sign,w=z+.005*k
   rod(u,y+.003,w,.00556,.00033,0x8b572d,3,[0,0,PI/2])
   for(let a=0;a<4;a++){
    let b=a*PI/4
    beam([u+sign*.00022,y+.003+.00274*cos(b),w+.00274*sin(b)],[u+sign*.00022,y+.003-.00274*cos(b),w-.00274*sin(b)],.00022,brass,4)
   }
   rod(u+sign*.0004,y+.003,w,.00152,.00087,brass,4,[0,0,PI/2])
   box(x+.00427*sign,y+.0057,z+.0068*k,.00082,.0058,.00091,0x9d6a37,3)
  }
  for(let l=0;l<3;l++){
   box(x+sign*.00435,y+.0038+l*.00143,z,.00074,.00117,.0161,0x916445,3)
   box(x,y+.0038+l*.00143,z+.0078*sign,.00896,.00117,.0008,0xb67646,3)
  }
  rod(x,y+.007,z+.00375*sign,.0058,.00593,0x9b6a37,3)
  rod(x,y+.00889,z+.00375*sign,.00596,.00047,tar,4)
  spike(x+sign*.00104,y+.01247,z-.0237,.00104,.00228,wood,11)
 }
 beam([x,y+.0074,z-.0151],[x,y+.0046,z-.011],.00125,tar,3)
 part(2,x,y+.0064,z-.02,.0041,.0051,.011,0x774225,11)
 part(2,x,y+.0093,z-.025,.003,.0058,.0031,oak,11,[.6,0,0])
 for(let i of [-1,1])for(let j of [-1,1])rod(x+i*.0014,y+.0026,z-.02+.0033*j,.00083,.0053,oak,3,[.21*j,0,0])
 move=0;origin=null
}
cart(.012,deck,.478);cart(-.017,deck,.953);cart(.013,deck,.102);cart(ox+.057,0,oz-.174)
for(let j=0;j<24;j++){
 let a=j*tau/24
 origin=[.294,deck,.43]
 rod(.294+.031*cos(a),.082,.43+.031*sin(a),.00083,.033,brass,4)
 ball(.294+.031*cos(a),.098,.43+.031*sin(a),.0027,gold,7)
}
spike(.294,.105,.43,.083,.016,0xa43127,11);rod(.294,.069,.43,.081,.008,brass,4);origin=null
flush()

// Dust is attenuated by the same aperture lookup as the masonry.
for(let i=0;i<1610;i++){
 let x=range(-1.36,-.36),y=rand()*.64,z=range(-7.76,-6.59)
 phase=rand()*tau;move=11;limit=3;origin=[x,y,z]
 ball(x,y,z,range(.00012,.00055),0xf8d688,12)
}
limit=120;move=0;origin=null
for(let i=0;i<740;i++){
 let x=range(-4,4),y=rand()*12,z=range(-13,-3)
 phase=rand()*tau;move=11;origin=[x,y,z]
 ball(x,y,z,range(.0013,.0069),0xffe6ae,12)
}
move=0;origin=null
flush()
// Carved archivolts. Cusped roses and coloured bosses sit on the inner rim.
for(let side=0;side<2;side++)for(let sign of [-1,1]){
 let y=side?7.36:10.61
 function tracer(a,r,w=.11){return side?[sign*(8-w),y+r*cos(a),r*sin(a)]:[r*sin(a),y+r*cos(a),4+sign*(18-w)]}
 for(let i=0;i<24;i++){
  let az=(i+.5)*tau/24
  part(7,...tracer(az,5.1),1.192,1.192,1.192,stone,-5,side?PI/2:0)
  part(7,...tracer(az,5.1,.123),1.096,1.096,.881,brass,-5,side?PI/2:0)
  for(let s of [-1,1]){
   let p=tracer(az,2.17)
   for(let j=1;j<=14;j++){
    let f=j/14,r=2.17+f*2.42,a=az+s*.115*sin(PI*f)**.62,q=tracer(a,r)
    beam(p,q,.053,stone,-5,1);p=q
   }
  }
  for(let k=0;k<3;k++)ball(...tracer(az+k*.077,6.14,.272),.121,brass,-5)
 }
 for(let k=0;k<12;k++){
  let az=(k+.5)*tau/12
  part(7,...tracer(az,1.868),.727,.727,.727,trim,-5,side?PI/2:0)
 }
 part(7,...tracer(0,0,.21),1.697,1.697,1.55,trim,-5,side?PI/2:0)
}
// Detail the gates and alleys.
for(let s of [-1,1]){
 let x=s*.04,z=.751
 origin=[x,deck,z]
 for(let h of [.007,.028,.049,.063,.078])rod(x,deck+h,z,.039,.0022,trim,11)
 for(let i=0;i<12;i++){
  let a=tau*i/12
  rod(x+.0187*cos(a),.134,z+.0187*sin(a),.0019,.018,trim,11)
 }
 for(let i=0;i<8;i++){
  let a=tau*i/8
  beam([x+.023*cos(a),.137,z+.023*sin(a)],[x,.186,z],.0012,brass,4)
 }
 ball(x,.187,z,.0033,brass,4)
 origin=null
 for(let j=0;j<7;j++){
  let z=.133+j*.022
  box(-.098,.101,z,.015,.003,.014,trim,11)
  box(-.098,.121,z,.014,.003,.014,trim,11)
  spike(-.098,.132,z,.012,.023,slate,2)
 }
 for(let j=0;j<45;j++){
  let z=.2+.046*(j-21),canal=z<-.06,x=s*(canal?.050:.038)
  if(abs(z-.245)<.15||abs(z-.751)<.051||z<-.8)continue
  origin=[x,deck,z]
  let y=deck+.017
  if(j%3==1){
   let b=s>0?0x356358:0xb86b40
   box(x,y,z,.008,.0018,.027,oak,3)
   for(let k of [-1,1]){
    beam([x+s*.003,y-.008,z+k*.011],[x-s*.004,y,z+k*.011],.00088,b,3)
    box(x-s*.003,y+.0022,z+.006*k,.0023,.0023,.009,0x955232,11)
    for(let i=0;i<7;i++)ball(x-s*.003,y+.00376,z+.006*k+range(-.005,.005),.0016,pick([0x4c7125,0xf06046,0xc13148,0xd7911e]),11)
   }
   for(let k=-5;k<=5;k++)rod(x-s*.004,y+.00284,z+.00244*k,.00046,.0056,tar,4)
   box(x-s*.004,y+.00568,z,.00056,.00061,.027,tar,4)
  }
  if(j%4==1){
   let p=x-s*.006
   for(let a=0;a<6;a++)box(p,y-.006,z+(a-2.5)*.0046,.013,.0008,.00455,a%2?cream:pick([0x246966,0x914532]),11,[0,0,s*.346])
   for(let k of [-1,1])rod(x-s*.0112,y-.015,z+k*.012,.00061,.017,oak,3)
   box(p,y-.0127,z,.008,.003,.021,oak,3)
   for(let k=-7;k<=7;k++)ball(p,y-.0109,z+k*.00132,.00174,pick([0xcf5420,0xb84419,0x62a23a]),11)
  }
  origin=null
 }
}
for(let s of [-1,1]){
 let x=s*.026
 for(let i=0;i<90;i++){
  let z=-.067-.0081*i
  box(x,.0664,z,.0019,.003,.0079,stone,11)
  if(i%4==1){rod(x,.068,z,.00145,.006,brass,4);ball(x,.071,z,.00157,trim,11)}
  if(i%4!=0)beam([x,.0702,z],[x,.0702,z-.0083],.00048,oak,3)
 }
 for(let i=0;i<56;i++){
  let z=oz-.56+.02*i,x=ox+s*.045
  rod(x,.00312,z,.00166,.0057,tar,3)
  ball(x,.0063,z,.00177,brass,4)
  beam([x,.0056,z],[x,.0056,z+.02],.00039,brass,4)
 }
}
// Grow secondary courts along major streets, interrupted by orchards.
for(let i=0;i<21700;i++){
 let x=range(-3.99,3.99),z=range(-12.4,20.4),q=abs(x-.7-.74*sin(z*.89))
 if(!free(x,z)||q<.189||abs(x-ox)<.56&&z<-5||abs(x)<.56&&z>-2.6&&z<1.9)continue
 let y=level(z),density=sin(4.1*x+sin(z*1.89))+cos(z*1.78)
 if(density<-.52)continue
 origin=[x,y,z]
 let width=range(.018,.042),height=range(.024,.079),a=sin(x+z)*.6+pick([0,PI/2])
 box(x,y+.00055,z,.107,.0011,.092,pick([0x927454,0x9f968d,0xaa8158]),0,a)
 box(x,y+height*.5,z,width,height,width*1.359,pick(walls),1,a)
 part(4,x,y+height+width*.39,z,width*1.13,width*.8,width*1.42,pick(roofs),2,a)
 origin=null
}
flush()


// Guilds, children's chase, a smith's hearth and woven baskets.
limit=2.55
for(let i=0;i<4;i++){
 let x=.016+i*.0022,y=.06582,z=.34+i*.012
 origin=[x,y,z];phase=i*.1;move=13
 if(i===0){
  part(2,x,y+.0019,z,.00163,.00177,.00421,0x9f542f,11)
  part(2,x,y+.003,z-.0021,.00167,.00157,.00183,0xc37f46,11)
  part(2,x,y+.0027,z-.003,.00108,.00087,.00112,0x302235,11)
  beam([x,y+.0022,z+.0017],[x+.00027,y+.0039,z+.00349],.00051,0xa75632,11)
  for(let j of [-1,1]){
   part(2,x+.00071*j,y+.00336,z-.0019,.0005,.00119,.00082,wood,11)
   for(let k of [-1,1])rod(x+j*.00052,y+.00096,z+k*.00119,.00049,.00191,wood,8,[k*.33,0,0])
  }
 }else{
  let coat=[0,0xab5241,0x4d7344,0xddab5c][i]
  part(2,x,y+.00319,z,.00202,.00296,.00161,coat,8)
  ball(x,y+.00519,z,.00148,0xefa879,8)
  part(2,x,y+.00567,z,.00167,.00084,.00169,oak,8)
  for(let j of [-1,1]){
   rod(x+.00039*j,y+.00114,z+.00035*j,.00057,.0024,0x593b2a,8,[j*.41,0,0])
   rod(x+.00101*j,y+.00332,z-.00043*j,.00056,.00189,coat,8,[-j*.66,0,j*.32])
  }
 }
 move=0;origin=null
}
for(let s of [-1,1])for(let j=-3;j<=3;j++){
 let x=s*(.049+.006*cos(j*2)-.011),z=.238+.035*j
 origin=[x,deck,z]
 if(j%3===0){
  rod(x,.068,z,.006,.0042,0x875430,3)
  for(let i=0;i<6;i++)rod(x,.0666+.00072*i,z,.00649,.00029,0xc49a56,3)
  for(let i=0;i<12;i++){
   let a=tau*i/12,u=x+.0022*cos(a),w=z+.0022*sin(a)
   if(j==0){
    rod(u,.072,w,.00028,.005,0x345221,11)
    ball(u,.074+rand()*.002,w,.00193,pick([0xbf244d,0xdf8d1c,0x61378a,0xdd532f]),11)
   }else if(j<0)part(2,u,.0706,w,.00146,.00155,.0022,0xdd9643,11,a)
   else part(2,u,.0706,w,.00086,.00093,.0037,0x93a2b4,4,a)
  }
 }else if(j==2){
  for(let a=-2;a<=2;a++){
   rod(x,.0686,z+a*.0034,.00331,.00936,[0xa84436,0xb89037,0x33766e,0xb5aba3,0x774483][a+2],13,[0,0,s*.23])
   rod(x-.00099*s,.0732,z+a*.0034,.0016,.00061,oak,3)
  }
 }
 origin=null
}
{
 let x=-.031,z=.518,y=deck
 origin=[x,y,z]
 box(x,y+.003,z,.008,.0059,.014,stone,11)
 box(x,y+.006,z,.007,.00086,.011,tar,4)
 for(let i=0;i<28;i++){
  let u=x+range(-.0028,.0028),w=z+range(-.005,.005)
  ball(u,y+.0066,w,.0018,pick([0xea5424,0xff8c12,0xffd27a]),7)
 }
 for(let i=0;i<9;i++){phase=rand()*tau;move=12;spike(x+range(-.002,.002),y+.008,z+range(-.003,.003),.00164,.004,flame,7)}
 move=0
 rod(-.025,.068,.526,.0038,.0047,oak,3)
 box(-.025,.0709,.526,.0052,.00177,.003,0x3d4554,4)
 origin=null
 pedestrian(-.028,.06584,.529)
 origin=[-.028,.072,.529];move=14
 beam([-.028,.072,.529],[-.025,.0734,.5256],.00062,oak,3)
 box(-.025,.0734,.5256,.00133,.00134,.00232,0x545252,4)
 move=0;origin=null
}
limit=120;flush()

// Twin gutters, dressed edging stones, drain grilles, corbels and portcullis.
limit=2.2
for(let sign of [-1,1]){
 for(let j=0;j<139;j++){
  let z=1.16-j*.0088
  if(abs(z-.24)<.142)continue
  let x=sign*(.021+.00027*sin(j*.41)+.00012*sin(j*3.96))
  origin=[x,deck,z]
  box(x,.06589,z,.00226,.00083,.00869,pick([0x917f6c,0xb59d83,0xc6b4a3]),11)
  box(x-sign*.0029,.06574,z,.00352,.00024,.00876,0xaf987e,0)
  if(j%17==0)for(let l=-3;l<=3;l++)box(x-sign*.0029,.06597,z+l*.00098,.00352,.00031,.00047,0x3c3328,4)
  if(j%9==1){
   let X=x+sign*.014,Z=z-.003
   for(let t=0;t<3;t++)box(X,.067+.00193*t,Z,.0062,.00178,.0069,0x835333,3)
   for(let t of [-1,1])box(X-.00279*sign,.0689,Z+t*.00268,.00072,.00599,.00076,0xc69663,3)
   beam([X-.0032*sign,.0667,Z-.00286],[X-.0032*sign,.0716,Z+.00286],.00056,0xb59261,3)
  }
  origin=null
 }
 for(let i=0;i<18;i++){
  let a=(i+.45)/18*PI
  let X=.0242*cos(a),Y=.092+.021*pow(1-abs(cos(a))**1.32,.54)
  origin=[X,deck,.751]
  box(X,Y,.751+sign*.00381,.00383,.00444,.0021,i%2?0xb6a485:trim,11,[0,0,PI/2-a])
  origin=null
 }
 for(let j=-4;j<=4;j++){
  let x=j*.0041,y=.112-.00136*abs(j)
  origin=[x,deck,.751]
  box(x,y,.751+sign*.002,.00094,.012,.00096,0x3f3541,4)
  spike(x,y-.0069,.751+sign*.002,.00114,.00228,0x5e4631,4,[PI,0,0])
  origin=null
 }
}
limit=120;flush()
