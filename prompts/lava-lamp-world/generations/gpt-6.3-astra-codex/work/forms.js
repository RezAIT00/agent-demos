const shapes={leaf:new G.SphereGeometry(.5,7,4),sprig:new G.ConeGeometry(.5,1,5),box:new G.BoxGeometry,road:new G.BoxGeometry(1,1,1,16,1,3),ball:new G.SphereGeometry(.5,20,14),dot:new G.SphereGeometry(.5,9,7),bud:new G.IcosahedronGeometry(.5,1),cyl:new G.CylinderGeometry(.5,.5,1,20),pole:new G.CylinderGeometry(.5,.5,1,5),cone:new G.ConeGeometry(.5,1,24),tent:new G.ConeGeometry(.707,1,4).rotateY(PI/4),coat:new G.CylinderGeometry(.38,.5,1,7),wax:new G.SphereGeometry(.5,160,100),lump:new G.SphereGeometry(.5,56,38),ridge:new G.SphereGeometry(.5,90,64),pool:new G.CircleGeometry(71,180).rotateX(-PI/2),plume:new G.SphereGeometry(.5,64,56)};
const mat=new G.Matrix4,quat=new G.Quaternion,eul=new G.Euler,up=V(0,1,0),cache=new Map();
function batch(o){
 let list={},hero=o&&o.id<5;
 function put(type,k,color,x,y,z,a,b,d,rot=0,h=0,i=0,j=0,l=0){
   let m=typeof rot==='number'?quat.setFromAxisAngle(up,rot):Array.isArray(rot)?quat.setFromEuler(eul.set(...rot)):rot;
   mat.compose(V(x,y,z),m,V(a,b,d));let col=cache.get(color);if(!col){col=rgb(color);cache.set(color,col)}
   let cell=hero&&k!==1.&&k!==13&&k!==33&&k!==35&&k<20?Math.floor(x/7)+','+Math.floor(z/7):'';
   let key=type+cell+(k===14?'smoke':k===29?'shadow':''),ar=list[key]??={type,m:[],c:[],l:[],cell};
   ar.m.push(...mat.elements);ar.c.push(col.r,col.g,col.b,k);ar.l.push(h,i,j,l)
 }
 function rod(k,col,p,q,r,life=0,i=0,j=0,l=0){
  let a=V(...p),b=V(...q),center=a.clone().lerp(b,.5),len=a.distanceTo(b);
  put(k===41?'cyl':'pole',k,col,...center.toArray(),r,len+(k===41?.16:0),r,quat.setFromUnitVectors(up,b.sub(a).normalize()),life,i,j,l)
 }
 function flush(dest){
   let m=new G.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,uniforms:{...uni,state:o?.state||U(new G.Vector4(65,0,1,0)),info:o?.info||U(new G.Vector4(60,14,0,0))},side:G.DoubleSide});
   for(let a of Object.values(list)){
    let n=a.c.length/4,g=new G.BufferGeometry(),s=shapes[a.type];
    g.index=s.index;g.attributes={...s.attributes};
    g.setAttribute('ink',new G.InstancedBufferAttribute(new Float32Array(a.c),4));g.setAttribute('life',new G.InstancedBufferAttribute(new Float32Array(a.l),4));
    let mat=m;
    if(a.c[3]===14||a.c[3]===29){mat=new G.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,uniforms:m.uniforms,side:G.FrontSide,transparent:true,depthWrite:false})}
    let mesh=new G.InstancedMesh(g,mat,n);mesh.instanceMatrix.array.set(a.m);
    mesh.frustumCulled=!!a.cell;
    if(a.cell){mesh.computeBoundingSphere();mesh.boundingSphere.radius+=3.3}
    dest.add(mesh);
   }list={}
 }
 return {put,rod,flush}
}
const gold=0xe6a047,black=0x27182b,light=0xffbd59,cream=0xffe3ac;
function person(o,b,R,x,z,mode){
 const s=R(),pick=a=>a[floor(R()*a.length)],cloth=pick([0xf65424,0x145ab2,0x008582,0xfaa417,0x704eaf,0xf1cb9e,0xc91f58,0x12453f,0x562f4c]),pants=pick([0x27142e,0x082446,0x632528,0x43304c]),skin=pick([0xffcb97,0xc86539,0x994929,0xf2a863]),hair=pick([0x24162b,0x562524,0x261825,0xb44c22,0xefd1a5]),hat=pick([cloth,gold,pants]),dress=R()>.65;
 let part=(type,k,color,X,Y,Z,a,y,d,r=0)=>b.put(type,k,color,X,Y,Z,a,y,d,r,x,z,s,mode);
 for(let side of [-1,1]){
   let k=side<0?21:22,j=side<0?23:24;
   part('pole',k,pants,side*.023,.122,0,.034,.087,.035);part('pole',k,pants,side*.023,.059,0,.029,.079,.03);part('dot',k,pants,side*.023,.086,0,.032,.032,.034);
   part('dot',k,black,side*.023,.014,.011,.036,.031,.064);
   part('pole',j,cloth,side*.05,.225,.001,.031,.067,.032,[0,0,.13*side]);part('pole',j,cloth,side*.055,.175,.001,.027,.061,.029);part('pole',j,hat,side*.055,.154,.001,.03,.014,.032);
   part('bud',j,skin,side*.06,.15,.009,.031,.038,.031)
 }
 part('dot',29,black,0,.001,0,.196,.003,.175);
 part('coat',20,cloth,0,dress?.172:.198,0,dress?.13:.091,dress?.184:.126,.071);
 part('ball',20,cloth,0,.249,0,.104,.063,.067);
 part('pole',20,hat,0,.263,0,.081,.021,.068);
 part('ball',25,skin,0,.297,.007,.068,.088,.068);
 part('dot',26,hair,0,.322,-.003,.076,.056,.078);
 for(let eye of [-1,1]){part('bud',20,0x341821,eye*.014,.3,.038,.006,.007,.005);part('bud',20,skin,eye*.034,.296,.006,.009,.013,.011)}
 part('bud',25,skin,0,.291,.041,.009,.013,.011);
 if(o.id<5){
   const fabric=s>.6?cream:s>.35?0xcb5041:0x1e4653;
   for(let u of [-1,1]){
     part('leaf',20,hair,u*.014,.308,.038,.015,.0032,.0038,[0,0,u*.14]);
     part('leaf',26,hair,u*.032,.309,.003,.011,.033,.047,[.27,.03,u*.1]);
     part('box',27,s>.35?pants:cloth,u*.014,.24,.033,.009,.03,.005,[-.12,0,-u*.32]);
     part('leaf',27,0x422b33,u*.024,.193,.032,.021,.006,.006,[0,0,.31*u]);
     if(s>.56)part('leaf',27,hat,u*.046,.245,.0,.028,.014,.068,[0,0,-u*.11]);
   }
   part('leaf',20,0x73322a,0,.282,.038,.014,.0033,.0031);
   part('dot',26,hair,0,.313,-.022,.071,.057,.046);
   if(s<.3)part('dot',26,hair,.004,.323,-.045,.046,.043,.045);
   if(s>.27&&s<.48)part('leaf',26,hair,.011,.326,.026,.053,.021,.032,[-.4,.1,.29]);
   if(s>.51){
     part('cyl',27,fabric,0,.338,.004,.081,.011,.081);
     part('bud',27,gold,.023,.339,.038,.009,.011,.006);
   }else if(s<.27){
     part('leaf',27,fabric,.038,.216,-.024,.023,.108,.017,[-.39,.1,-.06]);
     part('cyl',27,fabric,0,.261,0,.093,.023,.081);
   }
   if(s>.856||s<.122){
     part('box',27,(s<.122?0x854d2f:0x52212b),-.021,.174,-.041,.076,.059,.032,[.08,.03,.11]);
     part('box',27,(s<.122?0xc18241:0x7a3a24),-.021,.185,-.058,.077,.026,.01,[.08,.03,.11]);
     part('bud',27,gold,-.021,.173,-.066,.013,.013,.011);
     part('box',27,0x582814,.008,.221,-.039,.009,.108,.007,[.005,0,-.58]);
   }
 }
 part('pole',20,pants,0,.177,0,.094,.012,.075);
 for(let r=0;r<3;r++)part('bud',20,gold,0,.195+.022*r,.036,.007,.007,.007);
 if(s>.51){part('cyl',20,hat,0,.331,.004,.103,.007,.101);part('dot',20,hat,0,.35,0,.081,.046,.082)}
 if(s<.26)part('dot',20,hair,0,.281,-.031,.063,.088,.044);
 o.people++
}
function ship(o,b,x,z,a,S,high){
 let {put,rod}=b,phase=a*5,cloth=[0xf8a33e,0x16a9ab,0xdb154d,0x625ab2,0xdf8530][o.id%5];
 let add=(type,col,u,y,v,w,h,d,rot=0,k=13)=>put(type,k,col,x+u*S,(high?3.4:1.15)+y*S,z+v*S,w*S,h*S,d*S,rot,phase,x,z);
 let rope=(u,y,v,U,Y,W,r)=>rod(13,gold,[x+u*S,(high?3.4:1.15)+y*S,z+v*S],[x+U*S,(high?3.4:1.15)+Y*S,z+W*S],r*S,phase,x,z);
 add('ball',0x783423,0,0,0,2.3,.43,.65);add('box',gold,0,.114,0,1.85,.076,.59);
 add('box',0x401b31,0,.21,0,1.32,.21,.44);
 add('ball',cloth,0,1.47,0,2.61,1.01,.99);
 for(let side of [-1,1]){
  rope(-.91,.21,side*.235,.94,.21,side*.235,.016);
  for(let j=-6;j<=6;j++){
   let u=j*.135;rope(u,.085,side*.23,u,.22,side*.23,.012);
   add('ball',0xffac37,u,.061,side*.298*sqrt(1.-u*u*.71),.055,.056,.04,0,13);
  }
  rope(-1.07,.016,side*.068,-.83,.34,side*.165,.022);
  rope(.87,.063,side*.068,1.37,.22,side*.075,.028);
  rope(1.37,.22,side*.075,.67,.89,side*.271,.012)
 }
 add('box',0x7d4131,0,.305,0,.638,.24,.377);add('tent',0xa64d2c,0,.488,0,.83,.164,.55);
 for(let side of [-1,1])for(let j=-2;j<=2;j++)add('box',0xffb942,.11*j,.326,side*.193,.074,.123,.02);
 for(let j=-4;j<=4;j++){
  let u=j*.253,t=sqrt(1-u*u/1.77);
  add('cyl',j%2?gold:cream,u,1.47,0,t*1.042,.029,t*1.035,[0,0,PI/2]);
  if(j%2===0)for(let i of [-1,1]){
    rope(u*.78,.18,i*.24,u,1.46,i*.49*t,.013);
    add('dot',0xffd063,u*.69,.215,i*.234,.108,.105,.055);
  }
 }
 for(let i of [-1,1]){rope(i*1.14,.044,0,0,1.8,0,.018);add('tent',cloth,-1.17,1.5,i*.29,.53,.45,.118,[.1,0,i*.9])}
 o.ships++
}

