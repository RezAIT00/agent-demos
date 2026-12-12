;(()=>{
// South coast, from the ice plateau to the sandur. z in this file is distance
// out from the lip except at the public height / shot boundaries.
const lip=3020, hypot=Math.hypot, gauss=x=>exp(-x*x),
  N=(x,z,s=1)=>noise(x/s+37.4,z/s+81.7)-.5, black=0x181e26, tar=0x2b3038, lemon=0xf3ac21, cherry=0xb92b21,
  grasses=[0x6d842e,0x788539,0x435c27,0x58712d,0x96a542,0x707732],
  basalt=[0x403c3d,0x303539,0x393e46,0x383f42,0x252935,0x4a4745,0x323b40],
  coats=[0xe0441c,0x147097,0xf5b516,0x9e1f36,0x2f4a61,0x87a480],
  C=(hex,a=1)=>new T.Color(hex).multiplyScalar(a),
  dot=(p,c,...v)=>add(p,'e',c,...v),
  shoreline=x=>202+29*sin(x*.012)+26*N(x,25,65)+6*N(x,21,14)+58*gauss((x+340)/120)-.0001*x*x,
  road=x=>136+16*sin(x*.011)-78*ss(185,398,x)+41*ss(645,900,x),
  church=(x,z)=>hypot(x-307,z-12),
  quay=(x,z)=>max(abs(x-482)-135,abs(z-71)-74),
  geyser=(x,z)=>hypot(x-74,z-90),
  iceX=z=>-301-81*sin(z*.0051+2)+153*ss(-1110,-2030,z),
  iceWidth=z=>(111+44*sin(z*.0064)+194*ss(-830,-1620,z))*sqrt(cl((-z-196)/83)),
  bed=z=>4+468*ss(-160,-2260,z)+60*ss(-1000,-1650,z)*sin(z*.004),
  crown=x=>64+ss(7,18,abs(x))*(6+8*N(x,82,24)+4*N(x,32,9)+8*sin(1-x*.04)+7*N(x,52,83)),
  crag=x=>-12+ss(14,32,abs(x))*(10+6*sin(x*.07)+5*N(x,0,27)+3*N(x,0,9)),
  basin=(x,z)=>hypot((x-3-.197*(z-27))/30,(z-32)/24)+.09*N(x,z,12)+.04*N(x,z,5),
  riverX=z=>8+14*sin(.062*z-2.85)-.18*(z-47),
  riverY=z=>3.95*(1-ss(50,208,z)),
  riverW=z=>5+1.6*sin(.091*z)+2*N(z,23,13),
  routeZ=x=>1.9+12*ss(9,24,abs(x))+18*ss(21,38,abs(x)),
  routeY=x=>5.3+.68*ss(15,36,abs(x)),
  braid=(k,z)=>iceX(-196)+k*(12+z*.055)+(12+abs(k)*5)*sin(z*.029+k*.91)+19*sin(.02*z-1.3)+7*sin(.063*z+k)+.132*(z+196),
  braidW=(k,z)=>(2.2+5.5*gauss(k*.68)+1.3*sin(z*.042+k))*(1+.26*sin(.075*z+2*k)),
  braidY=z=>max(0,3.5-.0094*(z+183)),
  farmX=215,farmZ=44
function land(x,z){
 let s=shoreline(x)-z
 if(s<-40 && quay(x,z)>15)return max(-46,.32*s+3*N(x,z,33))
 let X=abs(x),dx=abs(x-iceX(z)),w=iceWidth(z),
    speck=N(x,z,8),fold=N(x,z,61),d=+N(x,z,25),
    range=ss(-160,-1140,z),u=x+100*N(x,z,123)+22*d,v=z+240*N(x,z,238)+42*fold,
    ridge=(1-abs(2*N(u,v,246)))**2+.39*(1-abs(2*N(u*.78,v,111)))**2+.22*(1-abs(2*N(u*.56,v,40)))**2
 ridge=ridge*.52+.41*(.5+N(x,z,255))+.24*(.5+N(x,z,105))
 let h=7+8*fold+3*d+speck*1.2+N(x*1.5,z,160)*7
 h+=ss(137,280,X)*(13+57*ridge)*ss(139,-230,z)
 h+=ss(-130,-470,z)*(51+76*ridge+range*(135+122*ridge+72*fold+34*d+8*speck)+100*N(x,z,349))
 h+=ss(670,1120,X)*ss(100,-120,z)*(50+145*ridge)
 let shelf=ss(235,139,X)*ss(-425,-111,z)
 if(shelf>0){
   let k=ss(-32,-160,z),p=crown(x)+k*(24+18*fold+12*d+5*speck),ch=abs(x-14*sin(z*.043)*k)
   p=mix(62.7+k*7,p,ss(7,14,ch))
   h=mix(h,mix(5.78+2*d+1.8*speck+1.1*fold,p,ss(crag(x)+2,crag(x)-2,z)),shelf)
 }
 if(dx<w+223&&z<-145){
   let shoulder=ss(w*.6,w+158,dx),m=ss(-145,-307,z)*ss(w+223,w+77,dx)
   h=mix(h,bed(z)-4+shoulder*(54+53*ridge+24*range)+fold*12,m)
 }
 if(z>-253&&x<-120){
   let a=ss(153,61,abs(x-(iceX(-196)+.132*(z+196))))*ss(-253,-193,z)
   if(a>0){
    let b=braidY(z)
    h=mix(h,b+1.39+1.2*d+1.36*fold+.61*speck,a)
    for(let k=-4;k<=4;k++)h=mix(h,b-.66+speck*.6,ss(3,-2,abs(x-braid(k,z))-braidW(k,z))*a)
   }
 }
 if(X<155&&z>-8){
   let a=basin(x,z)
   h+=ss(1,1.45,a)*ss(2.44,1.39,a)*(1.2+1.6*fold+speck)
   h=mix(h,.48+.62*speck,ss(1.16,.78,a))
   if(z>32)h=mix(h,riverY(z)-1+.35*speck,ss(4,-2,abs(x-riverX(z))-riverW(z))*ss(34,49,z))
   h=mix(h,routeY(x)-.07,ss(3,1,abs(z-routeZ(x)))*ss(40,30,X))
   h=mix(h,5.3-.72*ss(4.5,1.5,geyser(x,z)),ss(18,8,geyser(x,z)))
 }
 h=mix(h,6.22,ss(36,24,hypot(x-farmX,z-farmZ)))
 h=mix(h,6.58+.32*N(x,z,32),ss(49,31,hypot(x-146,z-61)))
 h=mix(h,22+min(0,18-church(x,z))*.29,ss(64,21,church(x,z)))
 if(x>340&&x<622&&z>17)h=mix(h,-7,ss(137,159,z))
 h=mix(h,2.52,ss(16,0,quay(x,z)))
 if(s<67 && quay(x,z)>0)h=mix(.066*s+(.8*d+.46*speck)*ss(1,24,s),h,ss(6,66,s))
 if(x>343&&x<621&&z>145)h=mix(h,-8,ss(145,151,z)*ss(144,130,abs(x-482)))
 if(X<898)h=mix(h,5.75-3.23*ss(213,351,x),ss(22,6,abs(road(x)-z))*(1-ss(-455,-412,x)*ss(-183,-228,x)*ss(4.7,3.2,h))*ss(8,14,abs(x-riverX(z))))
 // Cut the distributaries through the sloping foreshore after smoothing it.
 if(s<72&&z>110&&s>-40){
   if(X<110)h=mix(h,riverY(z)-.94+.19*speck,ss(3,-1.12,abs(x-riverX(z))-riverW(z)))
   if(x>-510&&x<-167)for(let k=-4;k<=4;k++)
      h=mix(h,braidY(z)-.67+.2*speck,ss(2.38,-.91,abs(x-braid(k,z))-braidW(k,z)))
 }
 return h
}
function tint(x,z,h){
 let a=N(x,z,36),b=N(x,z,6),m=1+.72*a+.33*b+.51*N(x,z,79)
 if(h<.45)return C(0x1a2228,m)
 if(abs(x-(iceX(-196)+.132*(z+196)))<110&&z>-203||shoreline(x)-z<43)return C(h<1.25?0x262936:0x403e42,m)
 if(quay(x,z)<7)return C(0x606461,m)
 if(geyser(x,z)<14)return C(0xc9ad87,m)
 if(z<-160&&abs(x-iceX(z))<iceWidth(z)+20)return C(0x41636a,m)
 let s=ss(46,165,h+57*a+34*b-ss(235,0,abs(x))*ss(-256,-32,z)*62)
 return C(0x596c30,m).lerp(C(0x413f43,m),s).lerp(C(0xdcebf0,1+.3*b),ss(322,417,h+69*a+51*b))
}
// Keep one set of positions, colours and normals on large regular surfaces.
// A coarser topology takes over once the camera is above the full valley.
function reliefLOD(fine,coarse,d){
 let levels=new T.LOD(),low=new T.Mesh(coarse,fine.material)
 low.renderOrder=fine.renderOrder;low.visible=false
 fine.parent.add(levels);levels.addLevel(fine,0);levels.addLevel(low,d)
 levels.update=function(){T.LOD.prototype.update.call(this,cam)}
}
function reduceGrid(fine,n,m,step,d,layers=1){
 let reduced=new T.BufferGeometry(),g=fine.geometry,idx=[]
 for(let [k,arr] of Object.entries(g.attributes))reduced.setAttribute(k,arr)
 for(let a=0;a<layers;a++)for(let j=0;j<m;j+=step)for(let i=0;i<n;i+=step){
   let k=(n+1)*((m+1)*a+j)+i,b=k+(n+1)*min(m-j,step),e=min(n-i,step)
   idx.push(k,b,k+e,k+e,b,b+e)
 }
 reduced.setIndex(idx);reduced.boundingSphere=g.boundingSphere
 reliefLOD(fine,reduced,d)
}
function surface(p){
 // bury the edges of the dense patches under the shared outer mesh
 function patch(a,b,c,d,m,n) {
 let high=grid(p,m,n,(u,v)=>{
    let x=mix(a,b,u),z=mix(c,d,v),h=land(x,z)
    return [x,h-.08-ss(11,1,min(x-a,b-x,z-c,d-z))*12,z,tint(x,z,h)]},0,'terrain')
 reduceGrid(high,m,n,5,1320)
 }
 patch(-192,194,-113,257,418,378)
 grid(p,48,112,(u,v)=>{
   let z=mix(38,193,v),x=riverX(z)+(u-.5)*2*(riverW(z)+2.3)
   return [x,riverY(z)+.027*sin(13*u+15*v),z]},0x145262,water)
 grid(p,122,102,(u,v)=>{
  let x=(u-.5)*80,z=v*56+4,d=basin(x,z),a=N(x,z,1.5)
  return [x,3.95+.036*sin(5*d*TAU)+.05*a,z,C(0x10505e).lerp(C(0x397e85),ss(.25,.87,d+a*.12))]},0,water)
 grid(p,26,88,(u,v)=>{
   let z=-260*(1-v),k=ss(-32,-160,z),x=14*sin(z*.043)*k+(u-.5)*18
   return [x,64+k*7-1.1*ss(-.02,0,z)*ss(6,9,abs(x))+.06*N(x,z,2),z]},0x447784,water)
 let fan=group(p)
 for(let k=-4;k<=4;k++){
   let end=171
   while(end<289&&shoreline(braid(k,end))>end)end+=.47
   grid(fan,6,203,(u,v)=>{
    let z=mix(-202,end+2,v),x=braid(k,z)+(u-.5)*(2.2*braidW(k,z)+1.8)
    return [x,braidY(z)+.042-.079*ss(2,-2,shoreline(x)-z),z]},k%2?0x3b8893:0x408999,water)
 }
 {
   let v=[],idx=[],cs=[]
   for(let m of fan.children){
    let b=v.length/3,attr=m.geometry.attributes
    v.push(...attr.position.array);cs.push(...attr.color.array)
    for(let i of m.geometry.index.array)idx.push(i+b)
   }
   p.remove(fan)
   let waterMesh=mesh(p,geo(v,idx,cs),0,water)
   reduceGrid(waterMesh,6,203,3,2280,9)
 }
 {
  let g=group(p,-350,7,0)
  let sandur=grid(g,164,218,(u,v)=>{
   let x=mix(-537,-169,u),z=mix(-252,307,v),h=land(x,z)
   return [x+350,h-7.13-ss(13,0,min(x+537,-169-x,z+252,307-z))*14,z,tint(x,z,h)]},0,terrain)
  reduceGrid(sandur,164,218,4,1790)
 }
}


// The exposed colonnade is cut into separate knuckles. Cap bevels, cooling
// joints and the overhanging entablature all survive a reversal of the camera.
function cliffs(p){
 const v=[],idx=[],cs=[], m=local(p,0,0,0,440),farV=[],farIdx=[],farC=[],capBlocks=[]
 function face(A,B,Cp,D,col){
  let k=v.length/3
  v.push(...A,...B,...Cp,...D);idx.push(k,k+1,k+2,k,k+2,k+3)
  for(let i=0;i<4;i++)col.toArray(cs,cs.length)
 }
 let moss=(x,y,z,s)=>{
   rock(m,pick(grasses),x,y,z,s,.25*s,s*.78,terrain,[r(-.21,.21),r(-1,1),.1])
   for(let j=0;j<4;j++){
    let d=r(.15,.55)*s
    rock(m,pick(grasses),x+r(-.64,.64)*s,y+.18*s,z+r(-.4,.4)*s,d,.32*d,.59*d,terrain)
   }
 }
 function flutes(x,z,top,low,R,depth){
  let a0=r(-.25,.25),dir=r(-.024,.024),sampleR=Array.from({length:6},()=>r(.91,1.08)),
    darkening=(.84+N(x,z,11)*.28+N(x,4,19)*.53)*(.56+.53*ss(12,26,abs(x))),
    c=C(pick([0x4c5157,0x4f545b,0x4a535e,0x535563,0x414857,0x434751,0x47504f]),darkening)
  function ring(y,s,mode){
    let shift=dir*(y-top),f=(1-ss(8,21,y))*(1-ss(10,29,abs(x)))
    return sampleR.map((radius,i)=>{
     let a=a0+i*PI/3,dx=sin(a)*s*radius*R,dz=cos(a)*s*radius*depth
     return [x+dx+shift,y+.19*dx+.07*dz+mode*r(-.057,.057),z+dz-6.3*f+1.1*sin(.05*y+x*.14)]
    })
  }
  let b=low,bottom,upper
  while(b<top-.08){
    let next=min(top,b+r(2.2,10)*(1+.6*R))
    if(top-next<1)next=top
    let h=next-b,k=min(.15,h*.074),hue=c.clone().multiplyScalar(r(.83,1.1)*(1-.36*ss(25,5,b))),
     rings=[ring(b,.88,.4),ring(b+k,1,.55),ring(next-k,1,.6),ring(next,.90,.4)]
    for(let i=0;i<6;i++){
     let j=(i+1)%6,edge=hue.clone().multiplyScalar(r(.78,1.16))
     for(let l=0;l<3;l++)face(rings[l][i],rings[l][j],rings[l+1][j],rings[l+1][i],edge.clone().multiplyScalar([.45,1,1.17][l]))
    }
    bottom??=rings[1];upper=rings[2]
    let R0=rings[0],R1=rings[3]
    for(let ring of [R0,R1]){
      let col=hue.clone().multiplyScalar(ring===R1?.7:.32)
      face(ring[0],ring[1],ring[2],ring[3],col);face(ring[0],ring[3],ring[4],ring[5],col)
    }
    b=next-.026
  }
  for(let i=0;i<6;i++){
   let k=farV.length/3,j=(i+1)%6
   farV.push(...bottom[i],...bottom[j],...upper[j],...upper[i])
   farIdx.push(k,k+1,k+2,k,k+2,k+3)
   for(let f of [.51,.64,.9,.84])c.clone().multiplyScalar(f).toArray(farC,farC.length)
  }
 }
 for(let x=-171;x<171;){
   let R=r(.75,1.51),u=x+R*.71,X=abs(u),k=ss(9,24,X),
    z=crag(u)+mix(9.3,5.3,k)+r(-1,1),top=crown(u)+k*r(-2.5,1.9)-1.25,
    len=top-r(4,14)-ss(14,5,X)*8
   for(let j=0;j<2;j++){
     let dz=j?z-4:z
     flutes(u+(j?.51*R:0),dz,j?top:len,r(-1.8,2.5),R*(j?1.43:1.1),j?4.8:2.12)
   }
   if(X>8) {
    let dz=z+2.1
    for(let i=0;i<16;i++){
     let s=r(.57,1.86),y=mix(len-1,top,i/16),xv=u+r(-R,R),zz=dz+r(-1.4,.8)
     let col=C(pick(basalt)),a0=r(0,.31),tilt=r(-.55,.55),dy=r(-.43,.39)
     // Broken bedding at the top resists weathering in low irregular plates.
     let edge=Array.from({length:8},(_,j)=>{
       let a=j*PI*.25+a0,q=.94+.18*sin(xv*7.4+3*a+y)
       return [cos(a)*s*1.43*q,sin(a)*s*1.25*q]
     })
     let last,start=v.length/3
     for(let [f,d] of [[.71,-.79],[1,-.29],[.93,.28],[.63,.67]]){
      let now=edge.map(([dx,dz],j)=>[xv+dx*f+tilt*d,y+d*s+.21*dx*dy+.18*dz*tilt+.127*s*sin(1.83*j+xv+d),zz+dz*f+.095*s*cos(j+5*xv+d)])
      if(last)for(let l=0;l<8;l++)face(last[l],last[(l+1)%8],now[(l+1)%8],now[l],col.clone().multiplyScalar(.74+.28*d+.11*sin(l+xv)))
      last=now
     }
     for(let i=0;i<3;i++)face(last[0],last[1+i*2],last[2+i*2],last[3+i*2],col)
     capBlocks.push([start,v.length/3,xv,y,zz])
     if(i>9||rand()<.06)moss(xv,y+.75*s,zz,s*.9)
    }
    if(rand()<.39)for(let i=0;i<r(5,21);i++){
     let s=r(.15,.68)
     rock(m,pick(grasses),u+r(-.71,.42),len-i*.43,dz+.2,s,1.12,s*.46,'leaf',[.04,0,r(-.29,.29)])
    }
    if(X>24&&!(u>36&&u<76)&&rand()<.74){
      let z2=z+r(2,4.5),h=r(10,46)+6*sin(x*.19)
      flutes(u,z2,h,2,R*1.5,2.15);moss(u,h-.16,z2,R*1.29)
    }
   }
   x+=R*1.47
 }
 let cliff=mesh(p,geo(v,idx,cs),0,'wet'),wetMat=mat('wet')
 // Weather the cap stones while keeping the joint faces below them crisp.
 let normals=cliff.geometry.attributes.normal,radial=V(),n0=V()
 for(let [a,b,x,y,z] of capBlocks)for(let i=a;i<b;i++){
    radial.set((x-v[3*i])*.61,(y-v[3*i+1])*1.63,(z-v[3*i+2])*.75).normalize()
    n0.fromBufferAttribute(normals,i)
    if(n0.dot(radial)<0)radial.negate()
    n0.lerp(radial,.69).normalize()
    normals.setXYZ(i,n0.x,n0.y,n0.z)
 }
 // The basal cliffs need to cast shadows and be present in the pool's
 // reflection. Take sky highlights in the first pass, then shade the thin
 // runoff on the actual column faces using their own vertical coordinates.
 let wetShader=wetMat.fragmentShader.replace('reflectionLight=traceReflection(R,reflectionLight,D);','')
 wetShader=wetShader.replace('N=relief(N,h,limit);',`
    vec2 seam=vec2(lp.x+.44*lp.z+.106*sin(lp.y*.23),lp.y);
    float roughness0=fb(seam*vec2(2.2,.29));
    float flow0=fb(seam*vec2(7.6,.66)+roughness0);
    float pit0=fb(seam*vec2(11.,6.1));
    float damp=smoothstep(.33,.69,roughness0+.51*(flow0-.5));
    float algae=smoothstep(.63,.76,roughness0+.51*(pit0-.5));
    c*=.68+.34*pit0+.36*flow0-.19*damp;
    c=mix(c,vec3(.07,.091,.021),algae*.72);
    h+=.036*pit0+.029*roughness0;film=.41+damp*.64;rough=.49-damp*.27;
    N=relief(N,h,limit);`)
 cliff.material=new T.ShaderMaterial({uniforms,side:T.DoubleSide,vertexColors:true,vertexShader:wetMat.vertexShader,fragmentShader:wetShader})
 cliff.renderOrder=0
 reliefLOD(cliff,geo(farV,farIdx,farC),1730)
 grid(p,342,26,(u,v)=>{
    let x=mix(-171,171,u),X=abs(x),k=ss(8,16,X),z=mix(crag(x)-6,crag(x)+12-4*k,v),e=ss(.06,.43,v)
    return [x,mix(land(x,z)-.39,mix(63.48,crown(x)+1.1*N(x,z,5),k),e),z,k>.25?tint(x,z,65):0x162432]
 },0,terrain)
 for(let i=0;i<1980;i++){
  let x=r(-145,145),z=crag(x)+r(5,17),s=r(.44,2.51)
  if(abs(x)<21||abs(z-routeZ(x))<2.4||x>33&&x<75&&z>9)continue
  let y=land(x,z)
  rock(m,pick(basalt),x,y+.064,z,s*1.11,s*.78,s,stone,[r(-.51,.57),r(-2,2),r(-.44,.59)])
  if(rand()<.42)moss(x,y+.61*s,z,s*.84)
 }
 for(let i=0;i<1720;i++){
  let x=r(-19,19),y=r(5.1,49),z=-6.21+ss(7,23,y)*3.92+N(x,y,5)*2,s=r(.17,.96)
  let place=y<17&&abs(x)<10?dot:rock
  place(m,pick([0x27343b,0x243439,0x272e32,0x1a2328]),x,y,z,1.46*s,.92*s,s,'wet',[r(-.34,.34),r(-.48,.12),r(-.25,.21)])
  if(rand()<.12)moss(x,y+.4*s,z+.56*s,s*.88)
 }
 // pool shore, banks and floating aprons of whitewater
 for(let j=0;j<1320;j++){
   let a=r(0,TAU),b=r(.87,1.18),x=3+30*cos(a)*b+.197*(5+24*b*sin(a)),z=32+24*b*sin(a),
       y=land(x,z),s=rand()**3*1.57+.08
   if(abs(z-routeZ(x))<1.5||abs(x-riverX(z))<riverW(z)&&z>38)continue
   if(y<2.6&&s<.62)continue
   let y0=max(y-.16,3.8-s*.35)
   rock(m,pick(basalt),x,y0,z,s*1.25,s*.86,s,'wet',[r(-.52,.32),r(-1.45,1.45),r(-.31,.57)])
   if(y<4.14&&s>.29){
    for(let k=0;k<6;k++){
     let f=r(0,TAU)
     rock(m,0x9cc6c3,x+1.07*s*cos(f),4.04,z+.82*s*sin(f),.31*s,.051,.41*s,'foam',[0,-f,0])
    }
   }else if(rand()<.45)moss(x,y0+s*.58,z,s*.9)
 }
}
function trail(p){
 let g=local(p,0,0,0,560)
 grid(g,168,9,(u,v)=>{
   let x=mix(-37,37,u),z=routeZ(x)+(v-.5)*3.1
   return [x,routeY(x)+.029*N(x,z,.34),z,C(0x403a35,1+N(x,z,1))]},0,'wet')
 for(let i=0;i<1630;i++){
   let x=r(-33,33),n=r(-1.65,1.65),z=routeZ(x)+n,s=.017+rand()**4*.18*max(.33,abs(n))
   rock(g,pick(basalt),x,routeY(x)+s*.03,z,s*1.5,s*.43,s,'wet',[0,r(-3,3),r(-.31,.34)])
 }
 for(let k of [-1,1]){
  let last
  for(let x=4.2;x<36;x+=2.5){
   let y=routeY(x),z=routeZ(x)+1.42
   rod(g,0x654836,[x*k,y-.28,z],[x*k,y+.94,z],.066,'wood')
   let a=[x*k,y+.86,z]
   if(last)path(g,0xaba790,[last,[(a[0]+last[0])/2,y+.72,(last[2]+z)/2],a],.022)
   last=a
  }
 }
 let stair=[[39,6.6,29.1],[57,15.7,22],[38,25.1,19.2],[57,34.7,18],[38,44,16.9],[56,53.6,15.3],[38,63.4,14],[57,73.5,12.3],[57,73.5,1.6]]
 for(let n=1;n<stair.length;n++){
   let a=V(...stair[n-1]),b=V(...stair[n]),diff=b.clone().sub(a),side=diff.clone().cross(Y).normalize(),
       len=hypot(diff.x,diff.z),count=Math.ceil(max(diff.y/.175,len/.364)),angle=-atan2(diff.z,diff.x)
   function at(u,h=0,z=0){return a.clone().lerp(b,u).addScaledVector(Y,h).addScaledVector(side,z).toArray()}
   for(let j=0;j<count;j++)box(g,j%7?0x735e4a:0x514539,...at((j+.5)/count),len/count+.016,.117,1.52,'wood',[0,angle,0])
   for(let k of [-.73,.73]){
    rod(g,black,at(0,-.17,k),at(1,-.17,k),.127,iron)
    for(let h of [.27,.68,1.08])rod(g,h<1?0x353940:0x685039,at(0,h,k),at(1,h,k),h>1?.044:.019,iron)
    for(let u=0;u<1;u+=.077)rod(g,black,at(u,-.19,k),at(u,1.08,k),.037,iron)
   }
   box(g,0x4c443e,...at(1,-.18),2.46,.29,2.26,iron)
   for(let j=0;j<3;j++){
     let u=(j+.35)/3,[x,y,z]=at(u,-.29)
     rod(g,black,[x,y,z],[x,y-5.6,0],.151,iron)
     rod(g,0x454a4c,[x,y,z],[x,y,0],.115,iron)
   }
   for(let i=0;i<3;i++)person(g,...at(r(.04,.94),.05,r(-.43,.43)),r(.8,1.08),pick(coats),undefined,angle+PI*.5)
 }
 const deck=(x,y,z,w,d)=>{
  for(let i=0;i<w/.2;i++)box(g,pick([0x7e6956,0x846650,0x7a5e46]),x-w*.5+i*.2,y-.085,z,.19,.17,d,'wood')
  for(let k of [-1,1]){
    let a=z+k*(d/2-.1)
    for(let j=0;j<=w;j++){
      let b=x+j-w/2
      box(g,black,b,y-1.4,a,.122,4.8,.122,iron)
      if(j<w&&!(k>0&&abs(b-x)<1.5)){
       for(let h of [.48,.8,1])rod(g,0x6e5134,[b,y+h,a],[b+1,y+h,a],h<1?.018:.043,'wood')
      }
    }
  }
  for(let i=0;i<w*1.8;i++)person(g,x+r(.75-w/2,w/2-.75),y,z+r(.54-d/2,d/2-.54),r(.72,1.1),pick(coats),undefined,r(2.6,4.02))
 }
 deck(54,73.6,3.65,7,4.4)
 for(let x of [50.9,56.8])for(let z of [1.9,5.4]){rod(g,black,[x,73.5,z],[x,47,-1],.205,iron); rod(g,black,[x,73.47,z],[x,64,-5],.126,iron)}
 deck(31,7.42,55,12,4.2)
 for(let i=0;i<27;i++){
  let x=r(24,43),z=r(58,66)
  person(g,x,land(x,z),z,r(.68,1.07),pick(coats),undefined,r(2,4.2))
 }
 for(let j=0;j<3;j++){
  let last
  for(let i=0;i<=117;i++){
    let t=i/117,x=j===0?39+4*sin(7*t):j===1?39+40*t:35+93*t,z=j===0?30+t*92:j===1?59+18*t:30+54*t,y=land(x,z)
    if(last)rod(g,0x6f5e49,last,[x,y-.96,z],1.12,'terrain')
    last=[x,y-.96,z]
  }
 }
}


// Spray, breakers and whitewater share the atlas noise but follow independent
// trajectories. Keep the invisible envelope out of the directors' depth pass.
function airMesh(parent,name,geo,vs,fs,order=3){
 let shading=new T.ShaderMaterial({
   uniforms,transparent:true,side:T.DoubleSide,depthWrite:false,forceSinglePass:true,
   vertexShader:'uniform float tm;\n'+vs,
   fragmentShader:`
     uniform float tm;uniform vec3 sun;uniform sampler2D seedTex;
     float n(vec2 p){return texture(seedTex,p/512.).r;}
     float rough(vec2 p){return .51*n(p)+.28*n(p*2.18)+.14*n(p*4.5)+.07*n(p*9.17);}
     float pulse(){return .5+.5*cos((tm-31.51)*.897598);}
     `+fs
 })
 mats['iceland-'+name]=shading
 let m=new T.Mesh(geo,shading);parent.add(m);m.renderOrder=order
 return m
}
function spray(p){
 const vert=[],idx=[],coord=[]
 for(let k=0;k<3;k++){
   for(let i=0;i<=122;i++)for(let j=0;j<=74;j++){
    let u=j/74*2-1,t=i/122,l=vert.length/3,d=60.8*t*t,x=8.4*u+.42*sin(u*5)+t*t*(3+.8*u+k)
    let z=12*t+.3*sin(u*8)+(.5+2*t)*(k-1)+.22*sin(36*u+2*k)*t
    vert.push(x,64.12-d,z)
    coord.push(u,t,k)
    if(j<74&&i<122)idx.push(l,l+75,l+1,l+1,l+75,l+76)
   }
 }
 let g=geo(vert,idx)
 g.setAttribute('course',new T.Float32BufferAttribute(coord,3))
 let sheet=airMesh(p,'falls',g,`
  attribute vec3 course;varying vec3 c;varying float litSide;
  void main(){
    c=course;float x=c.x,t=c.y,k=c.z;vec3 pp=position;
    float gust=smoothstep(.69,1.,.5+.5*cos((tm-31.51)*.897598));
    float wave=sin(12.*x-1.4*k+5.*t-tm*2.)*.27+sin(34.*x+13.*t-3.*tm)*.106;
    pp.x+=t*t*(3.2*gust+wave*1.44+.8*sin(k+tm*1.42+t*4.));
    pp.z+=wave*(.41+t)+t*t*(.75*sin(tm*1.1+t*2.7+k)-.77*gust);
    litSide=smoothstep(-.23,.4,normalize(mat3(modelMatrix)[1]).y);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(pp,1.);
  }`,`
  varying vec3 c;varying float litSide;
  void main(){
    float x=c.x,t=c.y,k=c.z;
    vec2 flow=vec2(x*8.+k*161.,t*3.51-tm);
    float wind=rough(flow*vec2(1.4,2.5));
    flow.x+=(wind-.5)*(.49+1.51*t)+.085*sin(29.*x+k+11.*t);
    flow.x+=t*t*(.51*sin(t*27.+x*4.3-3.7*tm+k)+.25*sin(t*48.+x*11.-4.9*tm));
    float gusts=rough(vec2(t*53.-tm*6.7,x*1.6+k*44.));
    flow.y+=.115*t*gusts;
    float strands=rough(flow*vec2(3.25,6.7)),threads=rough(flow*vec2(22.,14.));
    float lace=rough(flow*vec2(6.,18.2)+vec2(threads*.79,strands));
    float spray=wind*.23+strands*.28+threads*.19+lace*.19+gusts*.11+t*t*.29*(gusts-.5);
    float a=smoothstep(.263+t*.298,.447+t*.218,spray)*(1.-smoothstep(.80,1.,abs(x)+.34*(.5-wind)));
    float gap=smoothstep(.65,1.,pulse())*smoothstep(.79,.98,t)*(1.-smoothstep(.23,.52,abs(x+.66)));
    a*=1.-gap;
    float brightness=mix(.71,1.21,threads*.39+wind*.61);
    vec3 tint=mix(vec3(.44,.71,.78),vec3(1.,.98,.919),smoothstep(.36,.63,spray));
    tint=mix(tint,vec3(.58,.79,.94),t*t*.57);
    float lit=.34+.68*litSide;float alpha=clamp(a*(.85-.13*t)+.033*lace*(1.-abs(x))*(1.-gap),0.,.97);
    gl_FragColor=vec4(tint*brightness*lit,alpha);
  }`,3)
 // The shared screen-space occlusion pass reads the depth of opaque
 // surfaces. Hand it the dense water core after compositing the transparent
 // threads. Otherwise it paints the joints of the rock wall over the foam.
 const middle=new T.BufferGeometry()
 for(let [name,arr] of Object.entries(g.attributes))middle.setAttribute(name,arr)
 middle.setIndex(idx.slice(idx.length/3,idx.length*2/3));middle.boundingSphere=g.boundingSphere
 let core=airMesh(local(p,0,0,0,815),'sheet-depth',middle,sheet.material.vertexShader.replace('uniform float tm;',''),`
   varying vec3 c;void main(){
    float q=rough(c.xy*vec2(41.,32.)-vec2(0.,tm*4.7));
    float clear=smoothstep(.65,1.,pulse())*smoothstep(.79,.98,c.y)*(1.-smoothstep(.23,.52,abs(c.x+.66)));
    if(abs(c.x)>.827+.167*(q-.5)||c.y>.94||clear>.16)discard;
    gl_FragColor=vec4(0.);
   }`,17)
 core.material.depthWrite=true;core.material.colorWrite=false
 reduceGrid(sheet,74,122,5,1810,3)
 // The fast channel stretches a tongue of aerated water over the edge.
 let lipGeo=new T.PlaneGeometry(17.4,38,34,48).rotateX(-PI/2)
 let rim=airMesh(p,'lip',lipGeo,`varying vec2 p;void main(){
   p=position.xz;vec3 v=position;
   v.y+=.053*sin(p.x*2.9+tm*2.-p.y*.94)+.061*sin(p.x*6.3-p.y*3.+tm*4.);
   gl_Position=projectionMatrix*modelViewMatrix*vec4(v,1.);}`,`
   varying vec2 p;void main(){
    vec2 q=p*vec2(.83,.39)-vec2(.0,tm*.94);
    float foam=rough(q),v=rough(q*4.93+2.24*foam);
    float jet=mix(foam,v,.41);
    float m=smoothstep(11.,18.99,p.y);
    float a=smoothstep(.56,.72,jet+.12*m+.18*smoothstep(6.,9.,abs(p.x))+.15*smoothstep(16.,19.,p.y));
    vec3 col=mix(vec3(.53,.8,.81),vec3(.97,.99,1.),jet);
    gl_FragColor=vec4(col,a*smoothstep(-19.,-6.,p.y)*(1.-smoothstep(7.6,8.7,abs(p.x)))*.89);
   }`,3)
 rim.position.set(0,64.14,-18.81)
 // Bubbles are pulled forward in the current at the foot of the curtain.
 let churn=new T.PlaneGeometry(42,32).rotateX(-PI/2)
 let ripples=airMesh(p,'churn',churn,`varying vec2 p;void main(){p=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,`
 varying vec2 p;void main(){
  float d=length(p*vec2(.67,1.15));float w=rough(p*.55-tm*.71);
  float f=rough(p*vec2(3.7,5.)+vec2(w-d*.8+tm*2.4,w*.5-tm*2.45));
  float a=1.-smoothstep(3.2,11.4,d+6.*(w-.46));
  float b=sin(d*3.1-tm*2.1+w*5.);
  gl_FragColor=vec4(mix(vec3(.33,.65,.68),vec3(.96,1.,1.),f),a*(.4+.58*f)+.31*(1.-smoothstep(8.,13.,d))*smoothstep(.91,1.,b));}`,3)
 ripples.position.set(5,4.16,16)
 // Soft billows at several depths, including a narrow tongue over the walkway.
 let v=[],q=[],ii=[],ph=[]
 for(let i=0;i<142;i++){
   let trail=i>108,x=trail?r(-7.2,-3.15):r(-9,15),y=trail?r(3.27,5.43):r(4.1,6.95),
       z=trail?r(2.46,4.65):r(10,21),s=trail?r(.43,1.27):r(1.45,6.1),phase=rand(),l=v.length/3
   for(let [a,b] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
     v.push(x,y,z);q.push(a,b,s);ph.push(phase,trail?1:0)
   }
   ii.push(l,l+1,l+2,l+2,l+3,l)
 }
 let mistGeo=new T.BufferGeometry()
 mistGeo.setAttribute('position',new T.Float32BufferAttribute(v,3))
 mistGeo.setAttribute('billow',new T.Float32BufferAttribute(q,3))
 mistGeo.setAttribute('params',new T.Float32BufferAttribute(ph,2))
 mistGeo.setIndex(ii)
 airMesh(p,'fog',mistGeo,`
  attribute vec3 billow;attribute vec2 params;varying vec2 uv0;varying vec3 f;
  void main(){
    float t=fract(params.x+tm*(.279+params.x*.19)),path=params.y;
    float gust=smoothstep(.54,1.,.5+.5*cos((tm-31.51)*.897598));
    vec3 pos=position+mix(vec3(8.,7.,2.),vec3(2.,1.,-.6),path)*t+vec3(1.,.51,0.)*gust*mix(3.,3.9,path);
    vec4 mv=modelViewMatrix*vec4(pos,1.);
    uv0=billow.xy;
    float clear=smoothstep(.939,.993,.5+.5*cos((tm-31.61)*.897598));
    float incoming=smoothstep(.897,.938,.5+.5*cos((tm-31.54)*.897598));
    f=vec3(sin(t*3.14159)*mix(1.,incoming*(1.-clear),path),params.x,path);
    mv.xy+=billow.xy*billow.z*(1.+.75*t);
    gl_Position=projectionMatrix*mv;
  }`,`
  varying vec2 uv0;varying vec3 f;
  void main(){
   float m=rough(uv0*3.85+vec2(f.y*141.-tm*.5,-tm*.61));
   float edge=1.-smoothstep(.09,.88,length(uv0)+.37*(.43-m));
   gl_FragColor=vec4(mix(vec3(.52,.69,.85),vec3(.92,.96,.94),m),edge*m*f.x*mix(.36,.99,f.z));
  }`,4)
 // A rolling body of aerated water at the collision, beneath the billows.
 let body=airMesh(p,'droplet-cloud',new T.SphereGeometry(1,36,23),`
    varying vec3 loc;varying float viewRange;void main(){
      loc=position;
      vec4 mv=modelViewMatrix*vec4(position,1.);
      viewRange=length(mv.xyz);
      gl_Position=projectionMatrix*mv;
    }`,`
    varying vec3 loc;varying float viewRange;void main(){
     float q=rough(loc.xy*vec2(5.9,6.6)-tm*vec2(.73,1.16));
     float grains=rough((loc.xy+loc.z*.11)*vec2(39.,32.)-tm*vec2(.52,1.49));
     float f=1.-smoothstep(.43,.96,length(loc.xy)+.3*(q-.5));
     f*=smoothstep(13.,28.,viewRange);
     if(f<.014||loc.z<0.)discard;
     vec3 b=mix(vec3(.34,.64,.73),vec3(.99,.99,1.),q+.32*(grains-.5));
     gl_FragColor=vec4(b,f*(.19+.44*grains));
    }`,4.12)
 body.position.set(9.4,9.67,15.3);body.scale.set(12.83,8.35,4.25)
 body.material.depthWrite=true
 let sphere=new T.SphereGeometry(1,40,20)
 let bow=airMesh(p,'bow',sphere,`
  varying vec3 world;varying vec3 pos;varying float light;
  void main(){
    world=(modelMatrix*vec4(position,1.)).xyz;pos=position;
    light=dot(normalize(mat3(modelMatrix)[1]),vec3(0.,1.,0.));
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`,`
  varying vec3 world;varying vec3 pos;varying float light;
  uniform highp sampler2DShadow mapS;uniform mat4 sm;uniform float detail;
  void main(){
   if(!gl_FrontFacing)discard;
   vec3 ray=normalize(world-cameraPosition);
   float theta=acos(clamp(dot(-ray,sun),-1.,1.));
   float angle=(theta-.710)*41.;
   float a=(1.-smoothstep(.36,1.75,abs(angle)))*smoothstep(.08,.55,light)*smoothstep(-.71,-.29,pos.y);
   vec3 band=vec3(exp(-2.1*(angle-.85)*(angle-.85)),exp(-1.94*angle*angle),exp(-2.21*(angle+.84)*(angle+.84)));
   if(a<.003)discard;
   vec3 projected=(sm*vec4(world,1.)).xyz*.5+.5;
   vec2 q=projected.xy-.5;
   float outside=smoothstep(.42,.5,max(abs(q.x),abs(q.y)));
   if(detail>0.&&outside<1.&&projected.z>0.&&projected.z<1.)
     a*=mix(texture(mapS,projected),1.,outside);
   a*=.039+.082*rough(pos.xy*11.-tm*.45);
   band=mix(band,vec3(.51,.57,.62),.214);
   a*=smoothstep(.03,.77,pos.z)*(1.-smoothstep(.57,.98,abs(pos.x)));
   gl_FragColor=vec4(band,a*min(1.,length(world-cameraPosition)*.03));
  }`,5)
 bow.position.set(11,9,17);bow.scale.set(49,30,10)
 let drops=local(p,0,6,3,160),seeds=[],pa=[]
 for(let i=0;i<7700;i++){
   let a=r(0,TAU),t=rand(),s=rand(),trail=i>6430,x=trail?r(-6,6):r(-8,16),z=trail?r(-3,4):r(6,13),h=trail?4.6:r(1.2,7.8)
   seeds.push([a,t,s,x,z,h,trail]);pa.push(0,0,0)
 }
 let geo0=new T.BufferGeometry(),pa0=new T.Float32BufferAttribute(pa,3)
 geo0.setAttribute('position',pa0)
 let dotMat=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,
  vertexShader:`uniform vec2 pix;void main(){vec4 mv=modelViewMatrix*vec4(position,1.);gl_PointSize=clamp(.011*pix.y/max(.2,-mv.z),.81,11.);gl_Position=projectionMatrix*mv;}`,
  fragmentShader:`void main(){vec2 d=(gl_PointCoord-.5)*vec2(2.96,1.91);float r=length(d);gl_FragColor=vec4(.73,.89,1.,.49*(1.-smoothstep(.2,1.,r)));}`})
 mats['iceland-rain']=dotMat
 let dots=new T.Points(geo0,dotMat)
 dots.frustumCulled=false;dots.renderOrder=5;drops.add(dots)
 animate(drops,t=>{
   for(let i=0;i<seeds.length;i++){
    let [a,b,s,x,z,h,trail]=seeds[i],u=mod(b+t*(.51+.28*s),1)
    pa0.setXYZ(i,x+(trail?1:6)*(cos(a)+1)*u,trail?h*(1-u)-1.2:4*u*(1-u)*h-2,z+sin(a)*u*3)
   }pa0.needsUpdate=true
 },180)
}



// Wind-scoured grass and the dense blue flower spikes have a common wind
// field, but the flowers survive in low hollows and at the foot of the banks.
function heath(p){
 let c=local(p,0,6,52,320),b=local(p,224,9,57,442),v=[],cs=[],idx=[]
 function blade(x,y,z,s,x1,z1,w,t,co){
  let j=v.length/3,dx=cos(t)*w,dz=sin(t)*w
  v.push(x+dx,y,z+dz,x-dx,y,z-dz,x+x1,y+s,z+z1)
  idx.push(j,j+1,j+2);let color=C(co)
  color.clone().multiplyScalar(.47).toArray(cs,cs.length);color.clone().multiplyScalar(.62).toArray(cs,cs.length);color.multiplyScalar(1.31).toArray(cs,cs.length)
 }
 for(let i=0;i<17800;i++){
   let x=r(-91,97),z=r(5,103),h=land(x,z),a=basin(x,z)
   if(h<4.32||a<.98||abs(x)<36&&abs(z-routeZ(x))<2.2||geyser(x,z)<13||abs(x-39)<3&&z>30||z>50&&abs(x-riverX(z))<riverW(z)+.9)continue
   let s=(.077+.23*rand())*(1+N(x,z,8)),u=rand(),l=N(x+7,z,6)
   if(l<-.23)continue
   if(i<3300)rock(c,pick(grasses),x,h-6-.13,z-52,s*r(1.24,2.8),s*.84,s*2.1,terrain,[.11,r(-1,1),0])
   for(let k=0;k<5;k++){
    let dx=r(-.32,.32),dz=r(-.32,.32)
    blade(x+dx,h-.157,z+dz,s*r(.61,1.34)+.1,r(-.14,.18),r(-.1,.17),s*.183,k*1.25,pick(grasses))
   }
   if(u<.085){
    let px=x+.051,py=h+s,pz=z
    rod(c,0x67813a,[x,h-6.17,z-52],[px,py-6,pz-52],.009,'leaf')
    rock(c,0xf3ebd0,px,py-6,pz-52,.048,.061,.051,'cloth')
   }
 }
 mesh(c,geo(v,idx,cs),0,'leaf',0,-6,-52)
 // Each grove has a centre with scattered outliers and seedlings.
 for(let [x0,z0,w,d,count] of [[-28,55,8,4,470],[-44,69,13,6,550],[47,50,16,7,770],[27,34,5,3,280],[80,23,27,12,1320],[218,68,43,9,1970],[279,20,11,30,962],[313,45,33,14,1130]]){
  let root=x0>110?b:c,g=local(root,x0-root.position.x,0,z0-root.position.z,245),plants=[]
  for(let i=0;i<count;i++){
   let t=r(0,TAU),f=sqrt(rand()),x=x0+w*f*cos(t)+r(-1.22,1.22),z=z0+d*f*sin(t)+r(-1.51,1.51),y=land(x,z)
   if(y<4.1||x<110&&basin(x,z)<1.09||x>30&&x<45&&z>50||N(x,z,4)<-.255)continue
   let s=r(.45,.87),h=y-root.position.y-.05,r1=x-x0,r2=z-z0,
       c0=pick([0x735cc6,0x9371c2,0x6957bb,0x453592,0x4c478f,0x5c58a9,0x6960bf]),a=r(-.22,.18)
   let spread=r(.87,1.15)
   plants.push([r1,h-.03,r2,s*spread,c0,a])
  }
  bloom(g,plants)
 }
 for(let i=0;i<3780;i++){
   let x=r(-792,851),z=r(-760,120),h=land(x,z)
   if(h<11||h>335||abs(x)<170&&z>-130||quay(x,z)<23||church(x,z)<29||abs(x-iceX(z))<iceWidth(z)+14)continue
   let s=r(1.2,6.6)*mix(.09,1,ss(57,75,hypot(x-farmX,z-farmZ)))
   rock(p,pick(basalt),x,h-.51*s,z,s,s*.97,s*1.6,'stone',[r(-.45,.45),r(-.5,.5),.15])
   if(h<138)rock(p,pick(grasses),x,h+.22*s,z,s*.83,s*.35,s*1.37,terrain,[r(-.29,.28),r(-.5,.5),0])
 }
 for(let [x,z] of [[-28,71],[38,34],[103,81],[289,37],[250,114],[235,117],[-68,120]]){
   let h=land(x,z)
   for(let i=0;i<7;i++){
    let s=.43-i*.054
    rock(p,pick(basalt),x+r(-.05,.05),h,z,s,s*.32,s*.88,stone,[r(-.13,.13),r(-1,1),r(-.22,.22)])
    h+=s*.403
   }
 }
}
function spring(p){
 let g=local(p,74,5.3,90,883),pool=group(g),jet=group(g),vapour=group(g)
 grid(g,116,18,(u,v)=>{
   let a=u*TAU,s=.64+v*(10+.7*sin(7*a)+.8*sin(13*a)),d=.43*N(cos(a)*s,sin(a)*s,1.55),
      col=C(0x77a4a7).lerp(C(0xe8d0ae),ss(.8,3,s)).lerp(C(0xab6440),ss(4,7,s+4*d)).lerp(C(0xbba081),ss(6,10,s))
   return [s*cos(a),.12+d+.13*sin(5.3*s)*ss(9,1,s)-ss(3.5,.77,s)*.98,s*sin(a),col]
 },0,'wet')
 cyl(pool,0x1b96a9,0,-.06,0,3.36,.061,3.36,water)
 let bubble=group(g)
 bubble.name="Spring dome";jet.name="Water column";pool.name="Thermal pool"
 egg(bubble,0x33c5cc,0,-.03,0,2.12,1.45,2.12,water)
 egg(bubble,0x5cdbe3,0,-.39,0,2.04,1.24,2.1,glass)
 for(let j=0;j<738;j++){
   let a=r(0,TAU),b=r(3.95,11.32),s=r(.037,.32)
   rock(g,pick([0x9c7b58,0xb8996e,0xe0caaa,0xdaae7c,0x886755]),cos(a)*b,.18+N(b,a)*.12,sin(a)*b,s*1.21,s*.52,s,'stone')
 }
 let ring=[]
 for(let j=0;j<=42;j++){
   let a=j*TAU/42,x=15*cos(a),z=15*sin(a),y=land(74+x,90+z)-5.3
   if(j!==6&&j!==7)rod(g,0x664b32,[x,y-.19,z],[x,y+.85,z],.054,'wood')
   if(j>0&&!(j>=6&&j<=8))rod(g,0xa39268,ring.at(-1),[x,y+.77,z],.019)
   ring.push([x,y+.77,z])
   if(j%3&&j>8)person(g,x*1.06,y,z*1.06,r(.84,1.06),pick(coats),undefined,-PI/2-a)
 }
 for(let j=0;j<640;j++){
   let u=rand(),a=r(0,TAU),b=rand()*(.61+1.82*u),s=r(.06,.6)*(1-.5*u),x=b*cos(a)+1.6*u*u,z=b*sin(a)
   dot(jet,pick([0xddf9ff,0xbcdce6,0xf5f8fa,0xbfdce5]),x,u*24,z,s,1.1+u*r(.04,.92),s,j%5?'mist':'foam',[.02,0,-u*x*.07])
 }
 let v=[],idx=[],cs=[]
 for(let j=0;j<1900;j++){
  let k=v.length/3,a=r(0,TAU),u=rand(),b=rand()**2*(.82+u*2.89),x=b*cos(a)+1.6*u*u,z=b*sin(a),y=u*24,s=r(.009,.14)
  v.push(x-s,y,z,x+s,y,z,x+.09,y+1.76*rand(),z+.021);idx.push(k,k+1,k+2)
 }
 mesh(jet,geo(v,idx),0xf4fdff,'foam')
 for(let j=0;j<119;j++){
  let u=rand(),a=r(0,TAU),b=u*r(.19,3.9),s=r(.52,1.58)
  dot(vapour,0xe3eff1,b*cos(a)+u*4.1,u*24+1,b*sin(a),s*(1+u),2*s,s*1.6,mist)
 }
 let fog=group(g)
 jet.renderOrder=vapour.renderOrder=fog.renderOrder=4
 for(let j=0;j<46;j++)dot(fog,0xf7fcff,r(-1,6),r(.35,1.64),r(-1.7,1.7),r(.42,.99),r(.71,1.41),r(.44,1.23),mist)
 animate(g,t=>{
  let u=mod(t-32.06,8.4),d=ss(.08,.64,u)*(1-ss(1.14,2.56,u)),k=ss(.14,1.11,u)*(1-ss(1.8,4.4,u))
  pool.position.y=-.32*ss(.22,1.31,u)*(1-ss(2.5,5.9,u))
  bubble.scale.y=.027+ss(7.53,8.4,u)*1.16+1.16*(1-ss(0,.25,u))
  jet.visible=d>.016;jet.scale.set(.51+.61*d,max(.012,d),.51+.61*d)
  jet.rotation.y=.207*sin(t*5);jet.rotation.z=-.05*d
  vapour.visible=k>.007;vapour.position.x=3.5*u*k;vapour.scale.set(1.16+.62*k,max(.01,k),1.18)
  fog.position.set(.54*sin(t)+.83,.44*sin(t*.72),.2*cos(t))
  fog.scale.setScalar(1-.52*ss(.28,1.15,bubble.scale.y))
 })
}


// A flow-oriented ice grid. Successive transverse splits shear forward at
// the centre and climb the shoulders. The dark debris lines are deformed
// in the same coordinates as the ice, including the broken toe.
function glacier(p){
 const glacierPoint=(u,v)=>{
  let z=-1985+1793*v,center=iceX(z),w=min(.394*(z+lip)-abs(center),max(31,iceWidth(z)*1.11)),dx=(u*2-1),
    x=center+dx*w,a=abs(dx),travel=z+24*dx*dx+7*N(x,z,25)+4*N(x,z,11),n=N(x,z,6),
    cold=ss(-1330,-330,z),toe=ss(-281,-196,z),
    splitting=abs(sin(travel*.138+.59*sin(.13*x)+.47*sin(.027*z))),
    wedge=abs(sin(.222*x+.097*z+1.7*N(x,z,14))),
    slit=ss(.27,.013,splitting)*(.34+.76*ss(-.32,.38,N(x,z,28)))+.63*ss(.26,.022,wedge),
    ash=ss(.89,1,sin(travel*.054+sin(.063*x)*.4))*ss(-.22,.08,N(x-61,z+21,67)),
    height=bed(z)+14+38*(1-a*a)+18*N(x,z,72)+7*N(x,z,17)+n*3+3*sqrt(splitting)-slit*(9+15*cold)
  let h=mix(height,height*.48,toe)-ss(.81,1,a)*27-ss(-1915,-1985,z)*61
  let col=C(0xdef0f2).lerp(C(0x79c7d6),cold*.66+.24*n).lerp(C(0x255979),cl(slit*.9))
    .lerp(C(0x39434b),ash*(.36+.44*cold)).lerp(C(0x617579),ss(.82,1,a))
  col.multiplyScalar(1+.31*N(x,z,13)+.19*sin(travel*.06)+n*.24)
  return [x,h,z+toe*(6*sin(x*.21)+4*N(x,z,11)-14*a*a),col]
 }
 reduceGrid(grid(p,132,491,glacierPoint,0,'snow'),132,491,3,3360)
 grid(p,132,38,(u,v)=>{
  let [x,h,z,col]=glacierPoint(u,1),n=N(x,h*v,2)
  let line=v*17+.59*sin(x*.21+v*4)+.31*n
  return [x,mix(1,h,v),z+sin(v*PI)*(2*n+1.37),C(0x247092).lerp(col,v).lerp(C(0x1b2a32),ss(.69,.98,sin(line))*.87)]
 },0,'wet')
 for(let i=0;i<1830;i++){
  let u=r(.04,.96),v=1-rand()**2*.83,[x,y,z,col]=glacierPoint(u,v),s=r(.68,3.6)
  rock(p,col,x,y-.43*s,z,s*1.14,s*1.7,s*.83,'snow',[r(-.52,.27),r(-.64,.64),r(-.48,.48)])
 }
 let g=local(p,-362,3.63,-163,310)
 for(let i=0;i<610;i++){
  let x=r(-41,36),z=r(-19,24),s=r(.14,1.06)
  if(land(x-362,z-163)>4.25)continue
  rock(g,pick([0x739eab,0x6f8b90,0xc5e5ec,0x658994,0xf5f5f5]),x,.12,z,s,s*.91,s*.72,'snow',[r(0,.71),r(0,2),.2])
 }
 // Gravel in a centimetres-deep runnel below an overhanging, scalloped ice lens.
 let h=4.26,pocket=local(p,-351,h,-131,112)
 rock(pocket,0x44596a,0,-.99,0,1.27,1.06,1.08,'wet')
 grid(pocket,76,29,(u,v)=>{
    let a=u*TAU,r=.98*v*(1+.073*sin(a*5)+.096*sin(a*3)),x=r*cos(a),z=.84*r*sin(a),s=N(x,z,.095),
     h=.151+(.043*s+.071)*ss(.31,.47,v)+.014*s-.3*ss(.67,1,v),c=C(0x36646a,.9+s*.8).lerp(C(0x9ec8cb),ss(.34,.55,v+.14*s))
    return [x,h,z,c.lerp(C(0x294456),ss(.71,.94,v+.19*s))]},0,'stone')
 let film=airMesh(pocket,'runoff',new T.SphereGeometry(1,48,14,0,TAU,0,PI/2),`
    varying vec3 P,N,offset0;
    void main(){
     P=position;N=normalize(normalMatrix*normal);
     vec4 mv=modelViewMatrix*vec4(position,1.);
     offset0=mv.xyz;
     gl_Position=projectionMatrix*mv;
    }`,`
    varying vec3 P,N,offset0;
    void main(){
     float a=rough(P.xz*vec2(7.,9.)-tm*.48),b=rough(P.xz*vec2(25.,15.)-tm*.73);
     vec3 n0=normalize(N+vec3(a-.5,b-.5,0.)*.126);
     float f=clamp(dot(n0,normalize(-offset0)),0.,1.);
     vec3 reflected=reflect(normalize(offset0),n0);
     vec3 bottom=mix(vec3(.119,.45,.48),vec3(.46,.89,1.),a);
     float line=smoothstep(.52,.59,abs(reflected.y))*(1.-smoothstep(.62,.69,abs(reflected.y)));
     float glint=pow(max(0.,dot(reflected,normalize(vec3(.21,.66,.75)))),77.);
     float x=pow(1.-f,2.49)+.32*line+glint;
     gl_FragColor=vec4(bottom*(.81+.32*b)+vec3(x),.225+.64*x);
    }`,4)
 film.scale.set(.423,.129,.334);film.position.set(0,.154,0)
 for(let i=0;i<520;i++){
    let a=i*2.399,b=hash(i,134),d=.419+.36*b,x=d*cos(a),z=d*.76*sin(a),s=.004+.029*hash(i,51)
    rock(pocket,i%9<7?0x537789:i%9===8?0xd8e2dc:0x293037,x,.213+.017*sin(a),z,s*1.45,s*.82,s,'wet',[.37,a,.06])
 }
 let gravel=group(pocket)
 gravel.name="Moving gravel"
 for(let i=0;i<62;i++){
   let x=r(-.27,.27),z=r(-.17,.17),s=r(.003,.016)
   rock(gravel,pick([0x896750,0x524439,0x344d54,0x222635]),x,.162,z,s*1.38,s*.84,s,['stone','base'][i%2],[.16,s*344,.14])
 }
 animate(gravel,t=>{gravel.position.x=.068*sin(t*.92);gravel.position.z=.04*cos(t*.92)})
}
function surf(p){
 // Nested, breaking wave trains follow the shoreline. The coasting edge
 // thins out onto wet sand before its backwash joins the next breaker.
 for(let [lo,hi] of [[-1010,-201],[-201,342],[637,1010]]){
  let v=[],idx=[],coords=[],n=Math.ceil((hi-lo)*.78),count=31
  for(let j=0;j<=count;j++)for(let i=0;i<=n;i++){
    let u=i/n,x=mix(lo,hi,u),z=shoreline(x),t=j/count,l=v.length/3
    v.push(x,.075,z+t*57-4);coords.push(x,t,u)
    if(i<n&&j<count)idx.push(l,l+n+1,l+1,l+1,l+n+1,l+n+2)
  }
  let wave=geo(v,idx)
  wave.setAttribute('progress',new T.Float32BufferAttribute(coords,3))
  let swash=airMesh(p,'swash'+lo,wave,`
    attribute vec3 progress;varying vec3 edge;varying float crest;
    void main(){
     float x=progress.x,z=progress.y;edge=progress;
     float phase=z*21.+tm*1.73+.53*sin(x*.086+tm*.35)+.23*sin(.21*x);
     crest=pow(max(0.,sin(phase)),3.);
     vec3 v=position;
     v.y+=smoothstep(.08,.28,z)*crest*(.61+.23*sin(x*.23-tm*.36))+.018*sin(x*2.7);
     v.z+=cos(phase)*1.08;
     gl_Position=projectionMatrix*modelViewMatrix*vec4(v,1.);
    }`,`
    varying vec3 edge;varying float crest;
    void main(){
     float x=edge.x,z=edge.y;vec2 w=vec2(x*.67,z*38.+tm*3.56);
     float h=rough(w),h2=rough(w*3.12+vec2(h*2.,tm));
     float a=smoothstep(.53,.78,h*.58+h2*.42+.37*crest+.36*(1.-smoothstep(.13,.35,z)));
     float foam=mix(.72,1.17,h2);float edgeFade=smoothstep(.01,.089,z)*smoothstep(.0,.055,min(edge.z,1.-edge.z));
     vec3 water=mix(vec3(.04,.21,.23),vec3(.87,.97,.98)*foam,a);
     gl_FragColor=vec4(water,(.13+.85*a)*edgeFade*(1.-smoothstep(.48,1.,z)));
    }`,4)
  reduceGrid(swash,n,count,3,2170)
 }
 for(let [x,z,h,w] of [[-85,244,46,10],[-62,267,66,11],[-45,252,28,7],[-93,256,12,5],[-68,276,21,5],[139,304,54,10],[137,318,20,6],[152,313,31,8]]){
   grid(p,21,30,(u,v)=>{
    let a=TAU*u,s=(1.16-v*.78)*(1+.12*sin(a*5+2*v)+.16*sin(a*2-.34*v)+.16*N(22*sin(a),v*12,2))*w
    return [x+cos(a)*s-3.2*v**2,v*h*(1-.18*u*(1-u))-.88+v*v*w*.17*sin(3*a),z+sin(a)*s+2*v,C(0x39363b,.8+N(v*6,u*8,1))]
   },0,'stone')
   for(let i=0;i<143;i++){
    let b=r(0,TAU),s=w*r(1.06,1.68),d=r(.29,1.4)
    rock(p,i%4?0xa1c5c7:0x222932,x+cos(b)*s,.21,z+sin(b)*s,d*1.58,d*.37,d,i%4?'foam':'wet',[.1,-b,.08])
   }
   rock(p,0x3d3f3c,x-3.16,h*.938,z+1.6,.52*w,.067*h,.49*w,'stone')
 }
 // A reef of column tops, hummocky peat, nesting burrows, salt-burned grass.
 let g=local(p,-102,5.05,161,512)
 for(let k=0;k<355;k++){
   let a=r(0,TAU),b=sqrt(rand()),x=13.8*b*cos(a),z=8*b*sin(a),h=1.31+4.09*(1-b)+r(-.91,1.23),s=r(.73,2.2)
   if(hypot(x,z)<3.3)h=4.28
   add(g,'l',pick(basalt),x,h/2-5.13,z,s,h+1.31,s,'wet',[.012,r(-.11,.15),.021])
   if(h>2.7&&hypot(x,z)>3.43)rock(g,pick(grasses),x,h-4.61,z,s,.31*s,s,terrain)
 }
 let top=(x,z)=>.168-.024*(x*x+z*z)+.048*N(x,z,.47)
 grid(g,40,42,(u,v)=>{
  let x=(u-.5)*6.2,z=(v-.5)*4.6
  return [x,top(x,z),z,C(0x5b682f,1+N(x,z,.7))]},0,terrain)
 const tufts=[],green=[],tips=[]
 for(let j=0;j<481;j++){
  let x=r(-2.73,2.73),z=r(-1.78,1.78),s=r(.021,.089)
  if(hypot(x,z)<.29||x>0&&x<.35&&z>0&&z<.5)continue
  rock(g,pick(grasses),x,top(x,z)-.009,z,1.5*s,s*.67,1.37*s,'leaf')
  for(let k=0;k<3;k++){
    let c=C(pick(grasses)),u=r(.02,.082),h=r(.056,.221),v=r(-.083,.02),y=top(x,z)
    for(let j=0;j<4;j++){
     let a=k*1.791+j*2.32,b=tufts.length/3,dx=u+.054*cos(a),dz=v+.049*sin(a),s=h*(.48+.45*hash(j+k*4,55)),
     w=.0033*sin(a),z0=.0033*cos(a),X=x+.028*cos(a),Z=z+.028*sin(a)
     tufts.push(X-w,y-.017,Z-z0,X+w,y-.017,Z+z0,
      X-w*.74+.28*dx,y+s*.74,Z-z0*.74+.28*dz,X+w*.74+.28*dx,y+s*.74,Z+z0*.74+.28*dz,X+dx,y+s,Z+dz)
     tips.push(b,b+1,b+2,b+2,b+1,b+3,b+2,b+3,b+4)
     for(let f of [.42,.45,.88,.91,1.59])c.clone().multiplyScalar(f).toArray(green,green.length)
    }
  }
 }
 mesh(g,geo(tufts,tips,green),0,'leaf')
 for(let i=0;i<1580;i++){
  let x=r(-166,-51),z=shoreline(x)-r(1,27),y=land(x,z),s=r(.02,.24)
  rock(g,pick(basalt),x+102,y-5.16,z-161,s,s*.7,s,'wet')
 }
 for(let j=0;j<22;j++){
  let x=r(-2.9,2.9),z=r(-2.1,2.2)
  if(hypot(x,z)<.9)continue
  let h=top(x,z)
  let facing=1.49*sin(j*6.41),dx=sin(facing),dz=cos(facing)
  for(let k of [-1,1]){dot(g,0xe96421,x+.025*k,h+.013,z+.023,.021,.013,.033);dot(g,black,x+.051*k*dz+.066*dx,h+.247,z+.066*dz-.051*k*dx,.007,.009,.007)}
  dot(g,0x1b2225,x,h+.133,z,.077,.123,.089)
  dot(g,white,x+.042*dx,h+.129,z+.042*dz,.068,.097,.066)
  dot(g,black,x+.032*dx,h+.241,z+.032*dz,.06,.059,.061)
  dot(g,white,x+.051*dx,h+.237,z+.051*dz,.061,.042,.041,'base',[0,facing,0])
  rock(g,0xf16522,x+dx*.113,h+.231,z+dz*.113,.022,.028,.041,'base',[0,facing,0])
  rock(g,0x20241f,x+.14,h-.012,z,.094,.051,.13)
 }
 puffin(g,top(0,0))
}
function puffin(g,h){
 let base=local(g,0,h,0,76),f=group(base,0,.055,0),head=group(f,0,.174,.039),mandarin=0xf05314,foot=0xe86c24,pearl=0xf2efe1
 base.rotation.y=-.47
 for(let k of [-1,1]){
   rod(base,foot,[k*.028,.009,.006],[k*.024,.067,-.008],.009)
   egg(base,foot,k*.03,.009,.025,.019,.006,.025)
   for(let j=-1;j<=1;j++){
    let b=[k*.031+j*.017,.005,.055-.004*abs(j)]
    rod(base,foot,[k*.03,.01,.021],b,.004)
    rod(base,0x632e18,b,[b[0],.001,b[2]+.005],.002)
   }
 }
 egg(f,0x141e28,0,.077,-.014,.069,.108,.083,'cloth',[.49,0,0])
 egg(f,pearl,0,.061,.022,.063,.085,.065,'base',[.31,0,0])
 egg(f,0x111922,0,.137,.02,.054,.04,.065)
 for(let k of [-1,1]){
  egg(f,0x19222e,k*.056,.074,-.032,.023,.08,.057,'cloth',[.77,0,-k*.13])
  for(let i=0;i<14;i++)egg(f,i%2?0x273139:0x1c2329,k*(.046+.024*sin(i*.168)),.026+i*.005,-.094+i*.004,.007,.058,.009,'cloth',[.91,0,.16*k])
 }
 egg(head,0x121c26,0,.009,0,.061,.063,.063,'cloth',[.21,0,0])
 for(let k of [-1,1]){
   egg(head,pearl,.032*k,.003,.018,.0333,.042,.048,'base',[.06,.13*k,0])
   egg(head,0xc6502e,.058*k,.016,.038,.0062,.0091,.0083)
   egg(head,black,.062*k,.017,.037,.004,.0072,.0067)
   egg(head,white,.0657*k,.0198,.0386,.0008,.0012,.0013,lit)
   egg(head,black,k*.0568,.0262,.036,.0024,.0071,.0053,'base',[-.26,0,k*.24])
   rod(head,black,[k*.060,.009,.037],[k*.061,.004,.033],.0018)
   rod(head,0x69767b,[k*.057,.016,.028],[k*.061,.011,.004],.00083)
   rod(head,0x676f75,[k*.061,.011,.004],[k*.058,.003,-.01],.00065)
   egg(head,0xffb62e,k*.021,-.011,.055,.009,.011,.01)
 }
 grid(head,32,56,(u,v)=>{
  let a=u*TAU,y=sin(a),t=cl(v+.062*(1-y*y)*sin(v*PI)),b=pow(1-v,.75),c=t<.075?0xf9cf53:t<.39?0x536679:t<.453?0xffbd24:t<.521?0x9e3721:mandarin
  if(t>.53&&t<.57||t>.704&&t<.715)c=0xde4018
  return [cos(a)*.022*b,-.003-.027*v+.029*y*b,.054+.055*v,c]
 },0)
 for(let side of [-1,1])path(head,0x522315,[[side*.021,-.012,.054],[side*.016,-.014,.071],[side*.011,-.019,.092],[0,-.028,.109]],.00098)
 let catchGroup=group(head,0,-.015,.085)
 for(let j=0;j<5;j++){
   let d=j*.005-.01,a=j*.22-.4,k=j%2?1:-1,b=r(.82,1.18),fish=group(catchGroup,0,-.001,d)
   fish.rotation.z=a;fish.rotation.y=a*.54;fish.scale.x=k*b
   grid(fish,10,19,(u,v)=>{
    let t=u*TAU,r=.0045*pow(max(0,sin(v*PI)),.56)*(1.35-.72*v)
    return [(v-.47)*.097,r*sin(t)-.022*(v-.46)**2*4,r*cos(t),sin(t)>.29?0x356276:sin(t)<-.36?0xf7fbf5:0xa9ccd1]
   },0,'iron')
   for(let side of [-1,1]){egg(fish,0x17252b,-.036,-.012,.0024*side,.0017,.0018,.0016)
    rock(fish,0x467484,.051,-.026,.0038*side,.0054,.009,.0027,'iron',[side*.28,0,.4])}
   egg(fish,0xa0e7ec,-.039,-.023,0,.00158,.0024,.00158,glass)
 }
 animate(f,t=>{
  f.rotation.z=.067*sin(2.39*t)+.022*sin(4.2*t)
  head.rotation.y=.39*sin(1.31*(t-29.53))-.11*sin(3.35*t)
  head.rotation.x=.078+.12*cos(2.7*t)
  catchGroup.rotation.x=.084*sin(4.3*t)-head.rotation.x*.65
 },126)
}


// The camera is rigid. Grip, lens cloth, the other palm and a fresh bloom
// of spray all use the same frame so the wipe survives the reverse angle.
function photographer(p){
 let g=local(p,-.84,5.3,1.86,180),coat=0xf0ac24,ink0=0x1c2730,
   h=figure(g,0,0,0,{shirt:coat,hair:0x442f22,pants:0x163748,skin:0xe6a17c,shoes:0x443125,
   build:1.08,hairStyle:'crop',longSleeves:true,grip:.79,eyes:0x3a655c,beard:true,trim:0xb84f19}),
   hat=h.head,body=h.root,cam0=group(body),cover=group(body),drops=group(cam0)
 cam0.name="Camera";drops.name="Beads on lens";body.name="Photographer"
 drops.position.z=.166
 egg(hat,0xad2c16,0,.091,-.015,.109,.098,.123,cloth)
 cyl(hat,0xca3f22,0,.06,-.014,.108,.044,.128,cloth)
 for(let i=0;i<43;i++){
   let a=TAU*i/43
   rod(hat,i%3?0xbf391c:0xd14a27,[.109*sin(a),.041,-.014+.129*cos(a)],[.105*sin(a),.096,-.014+.124*cos(a)],.003,cloth)
 }
 box(hat,cream,-.03,.063,.112,.027,.019,.002,cloth,[0,-.18,0])
 // Hood, taped seams and the orange dry bag.
 egg(body,0xd28c13,0,1.429,-.117,.222,.138,.157,cloth,[.35,0,0])
 egg(body,0x0b596b,0,1.162,-.205,.179,.277,.122,cloth)
 box(body,ink0,0,1.185,-.306,.258,.31,.059,cloth)
 for(let k of [-1,1]){
   path(body,ink0,[[k*.126,1.385,-.196],[k*.143,1.469,-.043],[k*.146,1.43,.073],[k*.139,1.291,.115],[k*.174,1.057,.053],[k*.163,1.007,-.181]],.029,cloth)
   box(body,steel,k*.147,1.29,.122,.039,.048,.034,iron)
   rod(body,0x38565b,[.117*k,1.478,.016],[.065*k,1.36,.19],.011,cloth)
 }
 path(body,ink0,[[0,.912,.145],[0,1.08,.118],[0,1.287,.145],[0,1.411,.118],[0,1.456,.087]],.008,'cloth')
 box(cam0,0x101b22,0,0,0,.171,.096,.075,iron)
 box(cam0,0x233037,-.067,-.004,.021,.04,.109,.089,cloth)
 box(cam0,black,.009,.054,0,.071,.027,.054)
 cyl(cam0,0x43525a,-.056,.058,.014,.018,.013,.018,iron)
 box(cam0,0x0c1924,0,0,-.042,.102,.066,.012)
 for(let [z,s,c] of [[.04,.053,0x142230],[.066,.05,0x293136],[.092,.053,0x11202a],[.114,.052,0x182128],[.128,.055,0xb85329],[.144,.055,black]]){
   cyl(cam0,c,0,0,z,s,.023,s,'iron',[PI/2,0,0])
 }
 for(let i=0;i<31;i++){
  let a=i*TAU/31
  rod(cam0,0x526064,[.051*sin(a),.051*cos(a),.066],[.051*sin(a),.051*cos(a),.092],.00186)
 }
 egg(cam0,0x124254,0,0,.157,.046,.046,.007,glass)
 egg(cam0,0x0d2735,0,0,.155,.046,.046,.003)
 egg(cam0,0x629cb4,-.017,.016,.164,.009,.006,.002,glass)
 for(let j=0;j<78;j++){
   let t=r(0,TAU),u=r(.006,.042),d=r(.00064,.0035),x=u*cos(t),y=u*sin(t)
   egg(drops,0xbbe7fa,x,y,0,d,d*r(1,1.64),d*.6,glass)
   if(j%2)egg(drops,0xe8ffff,x-.24*d,y+.53*d,.003,.45*d,.34*d,.36*d,lit)
 }
 egg(cover,0x55afb1,0,0,0,.041,.056,.022,cloth,[.25,0,0])
 for(let k=0;k<4;k++)egg(cover,k%2?0x238392:0x75d7d1,(k-1.4)*.012,-.025,.005,.009,.041,.022,cloth,[.27,0,-.14])
 animate(g,t=>{
   let a=mod(t-28.8,7),approach=ss(1.07,2.49,a),retreat=ss(4.17,6.82,a),
       walk=approach-retreat,step=ss(.14,.0,walk)+ss(.03,.92,1-walk),lift=ss(2.41,2.88,a)*(1-ss(3.68,4.05,a)),
       wipe=ss(1.72,1.99,a)*(1-ss(2.46,2.68,a)),polish=sin((a-1.82)*19.2)*wipe,turn=ss(1.82,2.31,a)*(1-ss(4,4.52,a))
   let travel=3.02*(walk-1),breath=.009*sin(t*3.51),x=0,y=1.211+.397*lift+breath,z=.344-.134*lift
   body.position.set(travel,.016*sin(travel*10.1)*step,0)
   body.rotation.y=mix(1.52,-.47,turn)-3.15*ss(4.17,4.88,a)*(1-ss(6.33,6.97,a))
   h.walk((travel+2.85)*(a>4.5?-1:1))
   if(walk>.989)for(let k of [-1,1])h.leg(k,[k*.118,.486,.054+k*.066],[k*.129,0,k*.113])
   h.head.rotation.x=(1-lift)*.36*turn+.023*sin(3*t);h.head.rotation.y=-.06+.05*cos(t*2.19)
   cam0.position.set(x,y,z)
   drops.visible=a<2.24||a>2.86;drops.scale.setScalar(a<2.24?1:.13+.87*ss(2.86,3.059,a))
   cover.position.set(.082*(1-wipe)+.036*polish,y-.075*(1-wipe)+.023*cos(17*a)*wipe,z+.17-.109*(1-wipe))
   h.arm(-1,[-.286,1.122+.244*lift,.162],[-.087,y-.012,z+.02],.71)
   h.arm(1,[.276,1.13+.16*lift,.187],[cover.position.x+.027,cover.position.y-.003,cover.position.z+.014],-.56)
 },212)
}


// The mill looks out across the unloading quay. A south wall of tall panes
// lights the warp. All five surfaces, both gables and the loft are enclosed.
const cream0=0xe9e3d6,oak=0xae7546,walnut=0x68412b,crimson=0xa63323,teal=0x206370,
  dyes=[0x142a3b,0x1e5361,0x5f9095,0xe5dcca,0xc9bda2,0x8f624b,0xa73024,0xca5723,0xe2a732,0x4d5140]
function roof(g,w,d,y,rise,c,ribs=false,inside=false){
 let slant=atan2(rise,w/2),l=hypot(w/2,rise)+.6
 for(let k of [-1,1]){
   let x=k*w*.25,h=y+.5*rise
   box(g,c,x,h,0,l,.182,d+.68,'iron',[0,0,-k*slant])
   if(ribs)for(let z=-d/2-.3;z<d/2+.3;z+=.241)
     box(g,C(c,.79),x,h+.109,z,l,.039,.044,'iron',[0,0,-k*slant])
   for(let z of [-d/2-.36,d/2+.36]){
     box(g,cream0,x,h-.062,z,l,.256,.131,'wood',[0,0,-k*slant])
   }
   let y0=y-.19,x0=k*(w*.5+.221)
   rod(g,0x53616b,[x0,y0,-d/2],[x0,y0,d/2],.085,iron)
   rod(g,0x657174,[x0,y0,-d*.37],[x0,.23,-d*.37],.071,iron)
 }
 cyl(g,c,0,y+rise+.103,0,.129,d+.84,.132,iron,[PI/2,0,0])
}
function gables(g,w,d,y,rise,c){
 let a=w*.5,b=d*.5
 let v=[-a,y,b,a,y,b,0,y+rise,b, -a,y,-b,a,y,-b,0,y+rise,-b]
 mesh(g,geo(v,[0,1,2,5,4,3]),c,'wood')
}
function weaving(p){
 let shell=local(p,465,2.77,135,860),g=local(shell,0,0,0,112),wood=0xbc8753,cream1=0xf0e3cd,
    red0=0xa83e30,beam=0x7d4f35,frame=0x284248,top=3.34
 roof(shell,9,11,top,2.8,0x942e24,true)
 gables(shell,9,11,top,2.8,0xebe1c8)
 box(shell,0x90908b,0,-.29,0,9.17,.51,11.3,'stone')
 box(shell,red0,-4.5,1.66,0,.2,top,11,'wood')
 box(shell,red0,0,1.66,-5.5,9,top,.21,'wood')
 // Open street door with its own jamb, sill and a deep splayed reveal.
 for(let [z,w,y,h] of [[-.18,8.09,1.67,3.34],[5.34,.32,1.67,3.34],[-5.24,.52,1.67,3.34],[-4.56,.99,2.81,1.06],[4.52,1.32,2.81,1.06]])
   box(shell,red0,4.5,y,z,.203,h,w,'wood')
 box(shell,red0,4.5,1.48,-1.36,.23,3.04,5.03,'wood')
 box(shell,0x254d51,4.49,1.12,-4.54,.19,2.24,.91,'wood')
 box(shell,cream1,4.57,2.38,4.52,.41,.17,1.51)
 box(shell,teal,3.79,1.1,5.12,1.32,2.2,.11,'wood')
 box(shell,0x5d8081,3.82,1.41,5.055,.91,1.01,.014,glass)
 for(let z of [3.86,5.17])box(shell,cream1,4.54,1.13,z,.29,2.26,.114,'wood')
 for(let [y,h] of [[.39,.78],[3.03,.63]])box(shell,red0,0,y,5.5,9,h,.19,'wood')
 for(let x of [-4.22,-1.43,1.43,4.22])box(shell,red0,x,1.745,5.5,.52,2,.19,'wood')
 for(let x of [-2.84,0,2.84]){
  box(shell,0x849e9f,x,1.74,5.5,2.37,1.92,.03,glass)
  for(let dx of [-1.18,-.398,.398,1.18])box(shell,cream1,x+dx,1.74,5.48,.077,2.01,.18,'wood')
  for(let y of [.761,1.74,2.73])box(shell,cream1,x,y,5.46,2.43,.079,.25,'wood')
  box(shell,wood,x,.69,5.34,2.61,.098,.49,'wood')
 }
 box(g,cream1,-4.34,1.65,0,.126,3.27,10.96,'wood')
 box(g,cream1,0,1.65,-5.34,8.73,3.27,.1,'wood')
 box(g,cream1,0,3.28,0,9.14,.175,11.16,'wood')
 for(let i=0;i<47;i++)box(g,C(0x946c4d,r(.83,1.11)),-4.4+i*.19,-.042,0,.188,.083,10.94,'wood')
 for(let i=-5;i<6;i+=2){
   box(g,beam,0,3.087,i,8.98,.26,.133,'wood')
   for(let k of [-1,1])box(g,beam,k*4.27,1.55,i,.16,3.16,.15,'wood')
 }
 // Drying hanks, swifts and sorting bins. Reels are arranged by dye bath.
 for(let z of [-2.1,.05,2.19,4.1]){
   for(let y of [.14,.56,.98,1.4,1.82,2.24])box(g,wood,-3.96,y,z,.58,.053,2.1,'wood')
   for(let j=-1;j<=1;j++)box(g,beam,-3.97,1.21,z+j,.58,2.4,.046,'wood')
   for(let row=0;row<5;row++)for(let i=0;i<8;i++){
    let s=r(.091,.13),c=dyes[(row+floor(i/3)+floor((z+2)*2))%10],u=z-.86+i*.245,h=.16+row*.42+s
    cyl(g,c,-3.94,h,u,s,.42,s,cloth,[0,0,PI/2])
    dot(g,c,-3.72,h,u,.043,s,s,cloth)
    cyl(g,0x724830,-3.68,h,u,.027,.054,.026,'wood',[0,0,PI/2])
    if(i%3!==0)dot(g,c,-3.88,h+.142,u,.193,.071,.108,cloth)
   }
 }
 for(let x of [-2.82,.25,2.36]){
   rod(g,0x2c2e2b,[x,3.19,1],[x,2.46,1],.012,iron)
   cone(g,frame,x,2.42,1,.227,.243,.227,iron)
   egg(g,0xffd38a,x,2.315,1,.126,.065,.126,lit)
   cyl(g,0xeabd7d,x,2.303,1,.221,.022,.221,lit)
 }
 rod(g,beam,[3.51,2.53,-2.16],[3.51,2.53,3.86],.053,'wood')
 for(let i=0;i<19;i++){
   let z=-1.9+i*.301,s=r(.29,.53)
   for(let j=0;j<7;j++)add(g,'t',dyes[(i+1)%10],3.51+j*.006,2.529-s,z+j*.009,.103,s,.176,cloth,[.11,1.51,.083])
 }
 for(let k=0;k<3;k++){
   let x=3.08-k*.19,z=.4+k*1.03
   cyl(g,0xb48953,x,.263,z,.44,.51,.44,'wood')
   for(let i=0;i<15;i++)add(g,'t',i===13?beam:wood,x,.053+i*.035,z,.442,.445,.26,'wood',[PI/2,0,0])
   for(let j=0;j<27;j++)dot(g,pick([0xcebea0,cream1,0x83776b,0xab9d89]),x+r(-.27,.27),r(.46,.64),z+r(-.28,.28),.17,.104,.15,cloth)
 }
 // A bench along the windows gives a seated sightline between the mastheads.
 box(g,wood,-.39,.474,4.18,4.66,.087,.67,'wood')
 for(let x of [-2.38,-.4,1.61])box(g,beam,x,.208,4.18,.178,.42,.62,'wood')
 for(let j=0;j<4;j++)box(g,j%2?0x497171:cream0,-2.16+j*.24,.548,4.18,.24,.079,.653,cloth)
 let loom=group(g,0,0,.54),knot=group(loom,0,1.012,-.33),sley=group(loom,0,1.84,.16)
 for(let k of [-1,1]){
   for(let z of [-.71,.96])box(loom,wood,.89*k,.498,z,.097,.994,.118,'wood')
   box(loom,wood,.912*k,.61,.128,.106,.143,1.91,'wood')
   box(loom,wood,k*.831,1.029,.39,.118,2.055,.121,'wood')
   box(loom,wood,k*.845,1.931,.28,.083,.123,.959,'wood')
   box(sley,beam,k*.774,-.469,0,.051,.947,.071,'wood')
   for(let h of [.23,.91,1.87])cyl(loom,0x736349,.896*k,h,.396,.034,.05,.034,iron,[0,0,PI*.5])
 }
 for(let [y,z] of [[.29,.94],[.826,-.718],[.9,1.04],[1.89,.211],[2,.431]]){
  rod(loom,wood,[-1.05,y,z],[1.05,y,z],.064,'wood','c')
  for(let x of [-1.078,1.078])rod(loom,beam,[x-.018,y,z],[x+.018,y,z],.091,'wood','c')
 }
 for(let y of [-.998,-.736])box(sley,beam,0,y,0,1.63,.057,.066,'wood')
 for(let j=0;j<=142;j++){
   let x=(j/142-.5)*1.44
   rod(sley,0xa89b88,[x,-.963,0],[x,-.752,0],.0017,iron)
   path(loom,j%4===0?0xbf925e:0xe1d2b5,[[x,.93,1.031],[x,.932+.076*(j%2),.3],[x,.94,-.07],[x,.89,-.75]],.0029,cloth)
   if(j%4===0)rod(loom,cream0,[x,.42,.28],[x,1.764,.28],.003,cloth)
 }
 for(let y of [.5,1.61,1.75])box(loom,wood,0,y,.312,1.61,.055,.078,'wood')
 for(let i=0;i<9;i++){
  let x=.12*(i-4)
  box(loom,wood,x,.091,.07,.091,.036,1.62,'wood',[-.084,0,0])
  rod(loom,0xbbab83,[x,.13,.19],[x,.512,.32],.005,cloth)
 }
 // The weft is a resolved stepped diamond repeat in indigo, rust and undyed fleece.
 grid(loom,164,137,(u,v,i,j)=>{
  let xx=u*1.46-.73,a=abs((i%32)-16),b=abs((j%36)-18),l=a+b,s=(j+3)%36
  let col=l<4?dyes[8]:l<9?dyes[6]:l<12?cream0:l<14?dyes[2]:l<18?dyes[1]:l<21?dyes[0]:l<23?cream1:l<27?dyes[6]:dyes[5]
  if(i<4||i>160||s<2)col=dyes[0]
  let f=ss(.31,.425,v),h=.955-.06*min(1,v/.38)-max(0,(v-.36)*1.1)
  return [xx,h+.0014*(j%2),-.238-.513*min(1,v/.36)-.052*f+.016*sin(12*u)*f,C(col,.84+.19*((i+j)%2))]
 },0,cloth)
 for(let i=0;i<109;i++){
  let x=-.72+i*.0133
  rod(loom,cream0,[x,.208,-.811],[x+.018*sin(i),r(.104,.157),-.827],.004,cloth)
 }
 knot.name="Shuttle";sley.name="Beater"
 egg(knot,0xb96130,0,0,0,.198,.034,.053,'wood')
 box(knot,wood,0,-.007,0,.281,.052,.103,'wood')
 rod(knot,crimson,[-.1,.037,0],[.1,.037,0],.032,cloth,'c')
 let weaver=figure(loom,1.16,0,-.385,{shirt:0x31687b,skin:0xeeb38c,hair:0x7a4427,hairStyle:'bun',pants:0x45414a,trim:cream1,yaw:-1.34,longSleeves:true,scale:.97})
 weaver.head.rotation.x=.38
 animate(g,t=>{
   let on=operated[2],dt=t-operatedAt[2],f=ss(.04,.86,dt),u=on?f:1-f,beat=sin(PI*cl((dt-.82)/.95))
   knot.position.x=mix(-.53,.54,u);sley.rotation.x=.165+.32*beat+.032*sin(t*1.95)
   weaver.head.rotation.y=-.124+.136*sin(t*.72)
   weaver.arm(1,[.21,1.119,.189],[.21,1.012,.435+u*.049],.66)
   weaver.arm(-1,[-.263,1.19,.1],[-.194,1.11+.14*beat,.374],-.6)
 },145)
 // Wind a fresh skein on the small wooden umbrella swift.
 let stand=group(g,-1.86,0,-.54),swift=group(stand,0,1.13,0)
 cyl(stand,wood,0,.53,0,.036,1.06,.036,'wood')
 for(let k of [-1,1])box(stand,wood,0,.05,0,.59,.072,.08,'wood',[0,k*.79,0])
 for(let j=0;j<8;j++){
  let a=j*PI/4
  for(let k of [-1,1])rod(swift,wood,[0,k*.258,0],[.44*sin(a),-k*.098,.44*cos(a)],.014,'wood')
 }
 for(let j=0;j<11;j++)add(swift,'t',j%2?0xad3727:0xba4a2c,0,-.066+j*.012,0,.429,.429,.085,cloth,[PI*.5,0,0])
 animate(swift,t=>{swift.rotation.y=t*.91+.29*sin(1.81*t)})
}


// A small fishing settlement at the western end of the sheltered roadstead.
// Street doors and eaves face the lanes. The sheds turn their long side to
// the pier so there is room behind them for rope, pallets and replacement nets.
function village(p){
 const g=group(p,477,2.52,96),near=local(g,0,0,0,220),mid=local(g,0,0,0,570),
   paint=[0x994032,0xab3730,0xe0ca96,0xe7e4d8,0xdbddd1,0x2f6766,0x346080,0x697d81,0xcd9c45],
   roofs=[0x743323,0xb53928,0xaf3424,0x326365,0x344248,0x47535d,0x518889],
   V0=[],C0=[],I0=[]
 function house(x,z,yaw,w,d,h,rise,color,roofColor,fine){
   let co=cos(yaw),si=sin(yaw),front=d*.5,half=w*.5,l=hypot(half,rise),pitch=atan2(rise,half),
      pos=(a,b,c)=>[x+co*a+si*c,b,z-si*a+co*c],
      block=(a,b,c,W,H,D,col,type='wood',slope=0,parent=mid)=>box(parent,col,...pos(a,b,c),W,H,D,type,[0,yaw,slope]),
      line=(a,b,s,col,type='iron')=>rod(near,col,pos(...a),pos(...b),s,type)
   block(0,.07,0,w+.19,.5,d+.22,0x777671,'stone',0,g)
   block(0,h/2+.14,0,w,h-.26,d,color,'wood',0,g)
   for(let k of [-1,1]){
    block(k*half*.5,h+rise*.5,0,l+.59,.17,d+.68,roofColor,'iron',-k*pitch,g)
    let index=V0.length/3
    for(let v of [[-half,h,front*k],[half,h,front*k],[0,h+rise,front*k]]){V0.push(...pos(...v));C(color).toArray(C0,C0.length)}
    I0.push(index,index+1,index+2)
    for(let j of [-1,1]){
     block(k*half,h/2,j*front,.146,h,.146,cream0)
     block(k*half*.5,h+.5*rise-.044,j*(front+.34),l+.67,.248,.136,cream0,'wood',-k*pitch)
    }
    block(k*(half+.17),h-.206,0,.13,.16,d+.21,0x4d5862,iron)
    block(k*(half+.17),h*.5,-front+.63,.093,h,.093,0x465059,iron)
   }
   block(0,h+rise+.13,0,.196,.09,d+.66,roofColor,'iron',0,g)
   block(-half*.35,h+rise-.09,-front*.45,.45,1.17,.55,0x665d57,'stone',0,g)
   block(-half*.35,h+rise+.52,-front*.45,.59,.12,.69,0x45474a,iron)
   let trim=color===0xe7e4d8?0x155360:0xf1eadd
   function sash(a,b,k=1,ww=1.43,hh=1.18){
    let z0=k*(front+.045),c=r(0,1)>.92?0xdfb27d:pick([0x344553,0x2e4045,0x43545d])
    block(a,b,z0,ww+.19,hh+.19,.09,trim)
    block(a,b,z0+k*.064,ww,hh,.074,c)
    if(!fine)return
    block(a,b,z0+k*.114,ww,hh,.019,0x88a8ab,glass,0,near)
    block(a,b-.5*hh-.117,z0+k*.09,ww+.3,.091,.286,trim,'wood',0,near)
    block(a,b+.19*hh,z0+k*.15,ww+.11,.059,.064,trim,'wood',0,near)
    block(a,b,z0+k*.144,.065,hh+.06,.091,trim,'wood',0,near)
    for(let s of [-1,1]){
     block(a+s*(ww*.5+.031),b,z0+k*.106,.08,hh+.15,.128,trim,'wood',0,near)
     if(rand()<.53)block(a+s*.383*ww,b,z0+k*.105,.192*ww,.94*hh,.018,0x967f64,'cloth',0,near)
    }
    if(rand()<.37){
     block(a,b-.5*hh-.021,z0+k*.268,ww*.96,.22,.201,0x875336,'wood',0,near)
     for(let i=0;i<10;i++)rock(near,i%3?0x547737:crimson,...pos(a+r(-.42,.42)*ww,b-hh*.5+.13,z0+k*.251),.08,.128,.091,'leaf')
    }
   }
   for(let k of [-1,1]){
    for(let a of [-.31*w,.31*w]){
     sash(a,1.79,k);if(h>5.2)sash(a,4.57,k)
    }
    if(h>5.2)sash(0,4.57,k)
    sash(0,h+.81,k,1.08,.98)
    for(let j of [-1,1]){
     for(let q of [-.25,.25]){
      for(let y of h>5.2?[1.85,4.61]:[1.85]){
       block(j*(half+.04),y,d*q,.081,1.41,1.61,trim)
       block(j*(half+.106),y,d*q,.081,1.23,1.44,0x324450)
       if(fine)block(j*(half+.164),y,d*q,.051,1.32,.041,trim,'wood',0,near)
      }
     }
    }
   }
   let door=pick([0x254a57,0x366656,0x68281b,0xad4935,0xd59829])
   block(0,1.39,front+.12,1.26,2.48,.185,cream0)
   block(0,1.333,front+.22,1.068,2.281,.112,door)
   block(0,1.925,front+.284,.747,.713,.037,0x263843)
   block(0,2.76,front+.47,1.84,.14,1.36,roofColor,iron)
   block(0,.141,front+.715,1.94,.27,1.33,0x807d77,'stone')
   if(!fine)return
   for(let q=-front-.27;q<front+.26;q+=.182)for(let k of [-1,1])
    block(k*half*.5,h+.102+.5*rise,q,l+.59,.035,.036,C(roofColor,.86),iron,-k*pitch,near)
   for(let q=-half+.09;q<=half-.07;q+=.142){
     let hh=h+rise*(1-abs(q)/half)
     block(q,.15+hh*.5,front+.013,.023,hh-.3,.039,C(color,.74),iron,0,near)
   }
   for(let y of [.73,.98,1.23])block(0,y,front+.283,.78,.014,.019,C(door,.67),'wood',0,near)
   dot(near,0xf6ba4e,...pos(.37,1.263,front+.34),.045,.045,.058,iron)
   for(let k of [-1,1]){
    line([.74*k,2.19,front+.08],[.74*k,2.72,front+1.01],.045,cream0)
    if(k===1){
     line([.98,2.24,front],[.98,2.24,front+.44],.034,black)
     cone(near,black,...pos(.98,2.24,front+.44),.147,.143,.147,iron)
     egg(near,0xffbe61,...pos(.98,2.147,front+.44),.074,.075,.074,lit)
    }
   }
   if(rand()<.44)for(let k of [-1,1]){
     let b=k*.34*w
     block(b,.259,front+.69,1.41,.46,.56,0x6a4534,'wood',0,near)
     for(let j=0;j<24;j++)dot(near,j%3===0?pick([0x784fb0,0xbe536b,0xead2c4]):0x4d762f,...pos(b+r(-.62,.62),r(.51,.81),front+r(.45,.85)),.138,.14,.115,'leaf')
   }
 }
 for(let x of [-88,-47,0,45,89]){
   box(g,0x444349,x,.015,-23,7.44,.11,137,'asphalt')
   for(let k of [-1,1]){
    for(let j=0;j<8;j++){
     let z=[-85,-68,-32,-17,-2,13,27,40][j]
     if(x===0&&k<0&&z===40||z===-32&&x>66||x===-88&&z===13&&k<0)continue
     let w=r(7.1,9.93),d=r(8.3,12.04),h=pick([3.24,3.71,5.96,6.42]),x0=x+(d*.5+r(6.11,7.71))*k
     house(x0,z,-k*PI*.5,w,d,h,r(2.16,3.14),pick(paint),pick(roofs),x===0&&j>=2)
     if(x===0&&k===1&&z===13)fishmonger(near,x0-.5*d,z)
     if(j>=2&&j%2===0)person(mid,x+4.7*k,.158,z,.93,pick(coats),undefined,r(0,TAU))
    }
    for(let z0 of [-73,-3.7]){
      let length=z0< -20?31:94
      box(mid,0x94908b,x+k*5.2,.049,z0,3.13,.251,length,'stone')
      if(x===0)for(let j=0;j<length-1;j++){
       let z=z0-length/2+.5+j
       box(near,0xc1bcb1,x+k*3.76,.124,z,.25,.13,.985,'stone')
       box(near,0x736e66,x+5.16*k,.181,z+.49,2.85,.012,.018,'stone')
      }
    }
    if(x===0){
     for(let j=0;j<5;j++){
      let z=-39+j*18+(k===1?7:0),X=4.11*k
      cyl(near,0x626967,X,2.89,z,.063,5.68,.063,iron)
      path(near,0x626967,[[X,5.58,z],[X-k*.116,5.96,z],[X-.61*k,6.16,z],[X-k*1.29,6.16,z]],.059,iron)
      dot(near,0x45525c,X-1.4*k,6.14,z,.39,.103,.166,iron)
      dot(near,cream0,X-1.4*k,6.076,z,.34,.061,.13,lit)
     }
     for(let j=0;j<6;j++){
      let z=-31+j*11.11
      box(near,black,3.41*k,.078,z,.35,.026,.56,iron)
      for(let i=0;i<6;i++)box(near,0x626765,3.41*k,.096,z-.203+i*.077,.3,.016,.028,iron)
     }
    }
   }
 }
 mesh(g,geo(V0,I0,C0),0,'wood')
 for(let [x,z] of [[-15,20],[-83,33],[19,15],[61,6],[-64,-31],[82,-68],[15,-79]]){
  for(let i=0;i<9;i++){
   let x0=x+r(-2.2,2.2),z0=z+r(-4,5),s=r(.53,1.45)
   rod(mid,0x655547,[x0,0,z0],[x0+.21,2.42*s,z0],.071,'wood')
   for(let k=0;k<3;k++)rock(mid,pick([0x4d681e,0x849539,0x536e28]),x0+r(-.47,.47),s*(1.9+.56*k),z0,s*.79,s*.97,s*.74,'leaf')
  }
 }
 // A weathered blue shipping door and the tubs waiting for ice.
 for(let j=0;j<8;j++){
  let k=j%2?1:-1,x=k*4.91,z=32.3+j*1.63
  tub(near,x,.19,z,pick([0xe0e4d4,0x577f89,0x23748a,0xba402e]))
  if(j%3===1)tub(near,x,.91,z,cream0)
 }
 for(let x of [-3.3,-2.2,-1.1,0,1.1,2.2,3.3])box(near,0xbebbb0,x,.087,23,.46,.024,2.86,'base')
 for(let j=0;j<3;j++){
  let x=4.32,z=4+j*1.17
  add(near,'t',black,x,.46,z,.332,.332,.72,'iron',[0,PI/2,0])
  for(let i=0;i<12;i++){let a=TAU*i/12;rod(near,steel,[x,.46,z],[x,.46+.323*sin(a),z+.323*cos(a)],.003,iron)}
  rod(near,0x248687,[x,.46,z],[x,.983,z+.126],.027,iron)
 }
 for(let j=0;j<2;j++){
  let z=4+j*1.17
  path(near,0x248687,[[4.32,.46,z],[4.32,.62,z+.589],[4.32,.913,z+.72],[4.32,.852,z+.19],[4.32,.46,z]],.024,iron)
  egg(near,black,4.32,.972,z+.17,.087,.038,.136)
 }
 for(let j=0;j<12;j++)person(near,pick([-1,1])*r(4.22,5.7),.174,r(-21,31),r(.8,1.055),pick(coats),undefined,r(0,TAU))
}
function tub(g,x,y,z,col){
 box(g,col,x,y+.35,z,.956,.639,1.073)
 box(g,C(col,.64),x,y+.681,z,.93,.035,1.06)
 for(let k of [-1,1]){
  box(g,col,x+k*.465,y+.68,z,.082,.1,1.1)
  box(g,col,x,y+.68,z+k*.53,1.01,.1,.066)
  box(g,black,x+k*.487,y+.5,z,.024,.089,.28)
  for(let j of [-1,1])box(g,0x444a4b,x+k*.35,y+.043,z+j*.42,.226,.102,.2)
 }
}


function harbour(p){
 let pier=group(p,477,0,146),near=local(p,477,0,146,370)
 box(pier,0x656669,4,.64,-.47,267,3.84,7.02,'stone')
 for(let j=0;j<50;j++){
  let x=-125+5.2*j
  box(near,0x444240,x,1.08,3.12,.32,3.91,.29,'wood')
  box(near,0xbdb7a6,x,2.544,2.86,5.06,.21,.5)
  if(j%2===0){
   add(near,'t',black,x,1.24,3.43,.51,.51,1.73,'iron')
   cyl(near,0xd87922,x,2.86,2.47,.154,.51,.154,iron)
   cyl(near,0x8b5337,x,3.11,2.47,.214,.079,.214,iron)
  }
 }
 for(let x of [-76,0,77]){
   box(pier,0x727470,x,2.01,34,8.06,1.11,67,'stone')
   for(let k of [-1,1]){
    box(pier,0x51483d,x+3.85*k,1.62,34,.57,.41,67,'wood')
    for(let j=0;j<14;j++){
     let z=4.6+j*4.73
     cyl(near,0x444748,x+3.89*k,.56,z,.25,4.61,.25,iron)
     box(near,0xc6bca3,x+3.76*k,2.61,z,.43,.182,4.58)
     if(j%2===0){
      add(near,'t',black,x+4.22*k,1.18,z,.526,.526,1.62,'iron',[0,PI*.5,0])
      cyl(near,0xba6f32,x+3.41*k,2.83,z,.128,.56,.128,iron)
      cyl(near,0xd99630,x+3.41*k,3.09,z,.18,.064,.18,iron)
     }
    }
   }
   for(let j=0;j<20;j++){
    let k=sign(),z=r(6,62)
    if(j<10)tub(near,x+2.37*k,2.57,z,pick([0x598a8e,0x324963,cream0,0x377389]))
    else person(near,x+r(-1.46,1.45),2.57,z,r(.87,1.06),pick([lemon,0xeb5f22,teal,red]),undefined,-PI/2*k)
   }
 }
 // Two fine breakwaters bracket the approach. A low light stands on each head.
 for(let k of [-1,1]){
  let pts=[[k*127,0,-3],[k*137,0,33],[k*129,0,79],[k*98,0,102],[k*44,0,107]]
  for(let j=1;j<pts.length;j++){
    let a=V(...pts[j-1]),b=V(...pts[j])
    rod(pier,tar,a.toArray(),b.toArray(),4.55,'stone')
    for(let i=0;i<182;i++){
      let v=a.clone().lerp(b,rand()),z=r(-4,4),d=r(.81,2.31)
      rock(pier,pick(basalt),v.x+r(-5.21,5.21),r(.29,3.42)-.2*abs(z),v.z+z,d,d*r(.64,1.3),d,'stone',[r(-.51,.46),r(-1,1),.16])
    }
  }
  let x=k*44,c=k>0?0x376f57:cherry
  cyl(pier,cream0,x,6,107,1.47,7.12,1.47)
  cyl(pier,c,x,7.45,107,1.49,2.41,1.49)
  cyl(pier,c,x,9.39,107,1.86,.24,1.86,iron)
  cyl(pier,0xffd886,x,10.17,107,.71,1.06,.71,lit)
  cone(pier,c,x,11.11,107,.96,.78,.96,iron)
  for(let i=0;i<15;i++){
   let a=TAU*i/15
   cyl(near,black,x+1.66*cos(a),9.94,107+1.66*sin(a),.029,.95,.029,iron)
  }
  add(near,'t',black,x,10.41,107,1.66,1.66,.38,iron,[PI/2,0,0])
 }
 for(let [x,z,k,c,s] of [[-76,18,1,0x235467,.83],[-76,48,-1,0x9d2f24,.96],[0,18,-1,0x125d76,1],[0,43,1,0xbf4328,.86],[77,24,-1,0x204873,.72],[77,46,1,0xda8a24,1.17]]){
  let vessel=group(pier,x+8.3*k,0,z),detail=local(vessel,0,0,0,470),house=local(vessel,0,0,0,2450),y0=.11
  vessel.scale.setScalar(s)
  grid(vessel,32,26,(u,v)=>{
    let a=TAU*u,w=(1-.44*max(0,cos(a))),flare=.42+.62*sqrt(v),h=2.69*pow(v,.82)+.86*pow(v,2)*pow(max(0,cos(a)),6)
    return [w*3.83*sin(a)*flare,h-1.17,11.31*cos(a)*(.89+.117*v),v<.28?0x7a392d:v<.37?0x16272d:v>.94?cream0:c]
  },0,iron)
  grid(house,24,9,(u,v)=>{
   let a=TAU*u,t=(1-.44*max(0,cos(a)))
   return [t*3.89*sin(a)*v,1.45+.87*pow(max(0,cos(a)),6)*v,11.34*cos(a)*v]
  },0x736b5c,'wood')
  box(house,cream0,0,2.76,2.01,5.31,2.64,6.46,'iron')
  box(house,cream0,0,5.15,3.08,4.61,2.52,3.14,'iron')
  box(house,0x143145,0,5.43,3.11,4.77,1.33,3.32,'iron')
  box(house,0x29516b,0,5.41,3.12,4.81,1.34,3.38,glass)
  box(house,c,0,6.37,3.08,5.26,.23,3.83,'iron')
  box(house,0x30353a,0,5.19,.31,1.08,3.97,1.06,iron)
  for(let i=-2;i<=2;i++)for(let m of [-1,1]){
    box(detail,cream0,i*1.1,5.45,3.11+m*1.72,.097,1.54,.083,'iron')
    box(detail,cream0,m*2.42,5.45,3.12+.74*i,.103,1.55,.063,'iron')
   }
  for(let i=0;i<31;i++){
    let a=TAU*i/31,b=a+TAU/31
    let pt=(a,h)=>[3.9*sin(a)*(1-.44*max(0,cos(a))),h+.87*pow(max(0,cos(a)),6),11.19*cos(a)]
    rod(detail,cream0,pt(a,1.45),pt(a,2.33),.032,iron)
    for(let h of [1.96,2.33])rod(detail,cream0,pt(a,h),pt(b,h),.032,iron)
    if(i%2&&abs(sin(a))>.5&&cos(a)<.45){
      let pos=pt(a,.92);pos[0]*=1.08
      egg(detail,0xf28a28,...pos,.245,.36,.249)
      rod(detail,0xc3b38f,pt(a,2.15),pos,.021)
    }
  }
  rod(house,cream0,[0,6.37,3.36],[0,11.83,3.36],.112,iron)
  for(let h of [8.6,10.39]){
    rod(detail,cream0,[-1.79,h,3.36],[1.79,h,3.36],.07,iron)
    for(let m of [-1,1])rod(detail,black,[1.71*m,h,3.36],[2.56*m,2.21,-8],.018,iron)
  }
  for(let m of [-1,1]){
    let a=m*2.37
    rod(house,c,[a,1.54,-8.12],[a,7.42,-6.81],.164,iron)
    rod(house,c,[a,1.5,-4.23],[a,5.72,-7.21],.105,iron)
    rod(detail,black,[a,7.41,-6.84],[a,3,-1.81],.041)
    for(let i=0;i<3;i++)cyl(detail,cream0,a*i*.48,2.42,-5.36,.73,.16,.73,iron,[0,0,PI/2])
  }
  rod(house,c,[-2.55,7.4,-6.81],[2.55,7.4,-6.81],.147,iron)
  rod(detail,0x337459,[-2.21,2.46,-5.36],[2.21,2.46,-5.36],.64,cloth,'c')
  for(let offset of [-7.5,6.3])rod(near,0xb29970,[x+k*3.4,2.86,z+offset],[x+k*5.06,1.94,z+s*offset*.86],.033)
  for(let m of [-1,1])person(detail,m*1.42,1.48,-2.17,.98,0xdd5e1b,undefined,m*.9)
  let t0=s*21.76
  animate(vessel,t=>{vessel.position.y=y0+.11*sin(t*1.31+t0);vessel.rotation.x=.012*cos(t*1.2+t0);vessel.rotation.z=.024*sin(t*1.4+t0)},950)
 }
 // The dock crane raises an insulated fish tub. The tag line tightens. A
 // moving shadow lands beside the next tub when the load swings back inside.
 let pillar=group(near,-2.25,2.58,25),boom=group(pillar,0,3.9,0),cable=group(boom,4.88,1.54,0),load=group(boom)
 cyl(pillar,0x293744,0,.19,0,.648,.4,.648,iron)
 cyl(pillar,0xe3a334,0,2.02,0,.311,3.72,.311,iron)
 rod(boom,0xe3a334,[0,0,0],[4.91,1.61,0],.218,iron)
 rod(boom,0xc5c8c7,[.02,-.71,0],[2.71,.85,0],.117,iron)
 cyl(cable,black,0,-.5,0,.023,1,.023,iron)
 tub(load,0,-.83,0,0x2f899a)
 for(let k of [-1,1])rod(load,0x9c8745,[.47*k,-.21,0],[0,.63,0],.023)
 animate(pillar,t=>{
   let a=mod(t*.115,1),u=ss(.09,.36,a)*(1-ss(.63,.92,a)),dy=.76+2.89*(1-u)
   boom.rotation.y=-PI*(.39+.63*(ss(.24,.46,a)-ss(.74,.97,a)))
   cable.scale.y=dy;load.position.set(4.88,1.54-dy-.63,0);load.rotation.z=.09*sin(t*2.1)*u
 },514)
}


// Route 1 crosses the moving channels on a concrete trestle, then bends
// behind the harbour. A closed centreline at the two turnouts keeps each
// driver's position continuous through a seek or a full reversal.
const roadY=x=>5.86-3.23*ss(213,351,x)
function transport(p){
 let mid=local(p,0,0,90,1520),Z0=x=>road(x)-90
 grid(p,907,4,(u,v)=>{
   let x=-807+u*1514,y=roadY(x)
   return [x,y-.037*(2*v-1)**2,road(x)+(v-.5)*7.76]
 },0x34373e,'asphalt')
 for(let x=-806;x<706;x+=3){
  let center=Z0(x),y=roadY(x),slope=-atan2(Z0(x+1)-Z0(x-1),2),bridge=x>-451&&x<-179||x>-43&&x<3
  box(mid,bridge?0x92948c:0x565654,x,y-.356,center,3.29,.594,7.94,'stone',[0,slope,0])
  if(x%9===-5||x%9===4)box(mid,cream0,x,y+.016,center,3.42,.026,.118,'base',[0,slope,0])
  for(let k of [-1,1]){
   let z=center+3.51*k
   rod(mid,0xe5dfce,[x,y-.01,z],[x+3,roadY(x+3)-.01,Z0(x+3)+3.51*k],.048)
   if(bridge){
    box(mid,0x777f83,x,y+.414,z+.331*k,.126,1.06,.124,iron)
    for(let h of [.32,.83])rod(mid,0xadb7bb,[x,y+h,z+.33*k],[x+3,roadY(x+3)+h,Z0(x+3)+3.84*k],.076,iron)
   }
  }
 }
 for(let x=-441;x<=1;x+=15){
   if(x>-177&&x<-39)continue
   box(mid,0x878782,x,1.44,Z0(x),1.21,7.92,5.43,'stone')
   box(mid,0x989a9a,x,4.61,Z0(x),1.69,1.46,7.74,'stone')
 }
 for(let x=-770;x<684;x+=24.71){
  if(x>344&&x<613||x>-455&&x<-178)continue
  for(let k of [-1,1]){
    let y=roadY(x),z=Z0(x)+4.35*k
    box(mid,0xe7a42e,x,y+.39,z,.098,1.24,.124)
    box(mid,0x302d2a,x,y+.83,z,.108,.233,.136)
    box(mid,cream0,x,y+.88,z,.109,.064,.137,lit)
  }
 }
 for(let x of [-802,702]){
  cyl(p,0x3b3c41,x,roadY(x)-.18,road(x),14.12,.43,14.12,'asphalt')
  cyl(p,0x656d36,x,roadY(x)+.08,road(x),6.11,.22,6.11,terrain)
 }
 let route=(u)=>{
   let L=1504,R=9,bend=PI*R,v=mod(u,2*(L+bend)),side=v>L+bend?-1:1,d=mod(v,L+bend)
   if(d<=L){
    let x=(side===1?-802:702)+d*side,z=road(x)+side*(1.74+7.26*ss(58,0,min(d,L-d)))
    return [x,roadY(x)+.034,z]
   }else{
    let theta=(d-L)/R,x=side===1?702:-802
    return [x+side*R*sin(theta),roadY(x)+.04,road(x)+side*R*cos(theta)]
   }
 }
 let colors=[0x235970,0xd7dce5,0x524c47,0x982c23,0x3c4651,0xc2c4cc]
 for(let j=0;j<12;j++){
   let camper=j===0||j===4,car=local(p,0,0,0,camper?1200:630),s0=j===0?993:128+j*239,vel=j===0?12.4:16.53
   if(j===0)car.name="Camper"
   van(car,camper,camper?0xeee7d1:pick(colors))
   animate(car,t=>{
    let s=s0+vel*(t-31.6),a=route(s),b=route(s+1)
    car.position.set(...a);car.rotation.y=atan2(b[0]-a[0],b[2]-a[2])
    car.rotation.x=-(b[1]-a[1])
   })
 }
 for(let [x,z,yaw,c] of [[474.51,114,PI,0xa02f23],[479.55,86,0,0x235870],[438,91,PI,0x877764],[434,115,0,0xd8dbd5],[520,131,PI,0x51818e],[553,118,PI,0xeae2d5]]){
   let car=local(p,x,2.622,z,361);car.rotation.y=yaw;van(car,false,c)
 }
 // A pair of walking commuters travel both directions on the high pavement.
 for(let j=0;j<2;j++){
  let k=j?1:-1,d=local(p,477+4.73*k,2.703,96,134),walker=figure(d,0,0,0,
    {shirt:j?0xb54c2d:0x33747c,pants:0x393743,skin:0xdba786,hairStyle:j?'bun':'part',hair:j?0x6b4431:0x4b382e,scale:.98})
  animate(d,t=>{
    let a=(t-30.3)*.027+j*.71,offset=39*sin(a)
    walker.root.position.z=offset;walker.root.rotation.y=atan2(.037*sin(a),cos(a))
    walker.walk((cos(a)<0?-1:1)*offset/.98)
  },182)
 }
}
function van(g,rv,c){
 let len=rv?5.71:4.46,w=rv?2.03:1.86,h=rv?2.26:1.58,
   hood=rv?2.71:1.298,front=rv?2.08:.543,back=rv?-2.01:-1.61,D=w*.5,rvH=rv?1.191:1.039
 // The shell loft is bevelled across the wheel arches, front cowl and roof.
 let v=[],idx=[],cs=[]
 function quad(a,b,c,d,col){
   let i=v.length/3
   v.push(...a,...b,...c,...d);idx.push(i,i+1,i+2,i,i+2,i+3)
   for(let j=0;j<4;j++)C(col,.94+.03*j).toArray(cs,cs.length)
 }
 function shell(bands){
   let last
   for(let [y,a,b,d,c0] of bands){
     let corner=rv?.092:.144
     let now=[[-d+corner,y,a],[d-corner,y,a],[d,y,a+corner],[d,y,b-corner],
          [d-corner,y,b],[-d+corner,y,b],[-d,y,b-corner],[-d,y,a+corner]]
     if(last)for(let i=0;i<8;i++)quad(last[i],last[(i+1)%8],now[(i+1)%8],now[i],c0)
     last=now
   }
   for(let i=1;i<7;i+=2)quad(last[0],last[i],last[i+1],last[i+2],c)
 }
 shell([[.289,-len*.49,len*.48,D-.125],[.43,-len*.5,len*.5,D-.027,0x2c2d30],
  [.775,-len*.498,len*.5,D,c],[.911,-len*.492,len*.5-.056,D-.028,c],
  [rvH,-len*.488,hood,D-.056,c]])
 shell([[rvH-.01,-len*.488,hood,D-.057],[rvH+.042,-len*.485,hood-.038,D-.074,black],
    [h-.043,back,front,D-.173,0x304751],[h+.041,back+.012,front-.026,D-.19,c],
    [h+.083,back+.126,front-.156,D-.285,c]])
 mesh(g,geo(v,idx,cs),0,'iron')
 for(let k of [-1,1]){
   let a=[k*(D-.078),rvH+.031,hood-.155],b=[k*(D-.162),h-.032,front-.13]
   rod(g,c,a,b,.049,'iron')
   rod(g,c,[k*(D-.078),rvH+.02,-len*.44],[k*(D-.159),h-.022,back+.13],.072,'iron')
   rod(g,0x202731,[k*(D-.052),rvH,-.48],[k*(D-.146),h-.019,-.41],.047,'iron')
   if(!rv){
    rod(g,black,[k*.61,h+.091,front-.25],[k*.61,h+.091,back+.25],.023,'iron')
    for(let z of [-1.41,-.31]){
     box(g,0x22262b,(D-.019)*k,.953,z,.047,.041,.201)
     box(g,0x242628,(D-.014)*k,.706,z-.119,.024,.528,.012)
    }
   }
   let p0=rv?.521:.38
   rod(g,0x222629,[k*p0-.29,rvH+.053,hood-.052],[k*p0+.27,rvH+.119,hood-.113],.016,'iron')
   rod(g,0x202427,[(D-.114)*k,rvH+.034,hood-.318],[(D+.081)*k,rvH+.145,hood-.34],.043,'iron')
 }
 if(rv){
   box(g,c,0,1.68,-.61,2.11,1.94,4.62,iron)
   box(g,c,0,2.54,.123,2.11,.48,5.86,iron)
   box(g,0xd8d8d2,0,2.84,-.28,1.01,.22,1.32)
   box(g,0x294353,0,1.72,-2.928,1.36,.729,.041)
   box(g,0x2a6268,0,1.09,-2.938,2.13,.29,.042)
   for(let k of [-1,1]){
     box(g,0x2a6268,k*1.063,1.09,-.61,.032,.29,4.65)
     for(let z of [-1.74,.632]){
      box(g,0x173441,k*1.065,1.79,z,.032,.724,1.166)
      box(g,0x7fa7a9,k*1.086,1.79,z,.02,.662,1.103,glass)
     }
   }
 }
 for(let k of [-1,1]){
  box(g,black,k*(D+.094),rvH+.141,hood-.35,.215,.157,.135)
  box(g,0x8898a2,k*(D+.094),rvH+.141,hood-.417,.18,.123,.016,'iron')
  for(let m of [-1,1]){
   let z=m*.319*len
   cyl(g,black,k*(w/2-.071),.337,z,.335,.247,.335,'base',[0,0,PI/2])
   cyl(g,0xa9a69d,k*(w/2+.055),.337,z,.209,.022,.209,'iron',[0,0,PI/2])
   cyl(g,0x4c5259,k*(w/2+.068),.337,z,.071,.038,.071,'iron',[0,0,PI/2])
  }
  box(g,0x28313a,.625*k,.827,.496*len,.43,.151,.081)
  box(g,0xffefca,.612*k,.836,.507*len,.352,.093,.035,lit)
  box(g,0xec8029,.781*k,.832,.507*len,.047,.111,.042,lit)
  box(g,0x912512,.69*k,.82,-.491*len,.251,.251,.092)
  box(g,0xd51e13,.698*k,.827,-.505*len,.199,.134,.059,lit)
  box(g,black,0,.419,k*.494*len,w-.071,.097,.114)
  box(g,cream0,0,.546,k*.511*len,.463,.119,.042)
  box(g,0x1b4a9e,-.192*k,.546,k*.516*len,.054,.119,.024)
  for(let j=-2;j<=2;j++)box(g,0x56555a,k*(j*.054+.018),.546,k*.518*len,.028,.066,.019)
 }
 for(let y of [.658,.714,.768,.827,.881])box(g,black,0,y,len*.502,.91,.033,.052)
 box(g,steel,0,.806,len*.51,.119,.083,.028,iron)
}


function settlement(p){
 let g=group(p,307,22,12),ch=local(g,0,0,0,614),barn=group(p,215,6.22,44),f=local(barn,0,0,0,315)
 // Hill church, timber nave, lancets and the four-faced red steeple.
 box(g,0xe9e5dc,0,2.712,0,8.2,5.5,16.42,'wood')
 box(g,0x77736f,0,.084,0,8.51,.6,16.77,'stone')
 roof(g,8.2,16.45,5.43,3.46,0xaa291b,true)
 gables(g,8.2,16.45,5.43,3.46,cream0)
 box(g,0xf0e9db,0,5.72,8.52,3.92,11.84,4.02,'wood')
 for(let h of [5.37,8.31,11.57])box(g,0xd9d6cf,0,h,8.52,4.17,.24,4.23,'wood')
 box(g,0x242d32,0,1.66,10.58,1.82,2.89,.13,'wood')
 box(g,cream0,0,1.65,10.67,.064,2.91,.08)
 for(let i=0;i<3;i++)box(ch,0x7a7573,0,.085+i*.135,11.35-i*.28,3.26,.16,1.14,'stone')
 for(let k of [-1,1]){
  for(let i=0;i<5;i++){
    let z=-6.32+i*3.12
    box(ch,0x26333c,k*4.113,2.91,z,.084,2.53,1.07)
    cyl(ch,0x26333c,k*4.113,4.136,z,.534,.084,.534,'base',[0,0,PI/2])
    box(ch,0x819ca6,k*4.168,2.92,z,.016,2.42,.97,glass)
    box(ch,cream0,k*4.21,2.95,z,.083,2.69,.052)
    for(let y of [1.64,2.73,3.77])box(ch,cream0,k*4.21,y,z,.083,.068,1.13)
    box(ch,cream0,k*4.135,2.69,z-1.32,.22,5.32,.226,'wood')
  }
  for(let i=0;i<11;i++){
   box(ch,0x4b4b47,k*1.99,9.18+i*.15,8.52,.071,.09,1.62)
   box(ch,0x4b4b47,0,9.18+i*.15,8.52+k*2.04,1.62,.09,.071)
  }
 }
 function cross(g,x,y,z,h){
  box(g,cream0,x,y+h*.5,z,h*.074,h,h*.074)
  box(g,cream0,x,y+.69*h,z,h*.59,h*.074,h*.074)
 }
 add(g,'roof',0xbc271e,0,15.24,8.52,3.34,7.22,3.34,'tile')
 cross(g,0,18.84,8.52,1.43)
 for(let k of [-1,1])for(let i=0;i<19;i++){
  let x=k*(6.31+i%3*1.91),z=i%7*3.21-9
  if(hypot(x,z)>15)continue
  box(ch,0x84837d,x,.081,z,.93,.19,1.72,'stone')
  cross(ch,x,.14,z-.71,r(.89,1.33))
 }
 for(let j=0;j<9;j++)person(ch,r(-3.1,3.6),.028,r(12.71,15.82),r(.81,1.03),pick(coats),undefined,r(0,TAU))
 // Interconnected turf farm. Its five gables vary with the depth of the
 // common room, store, dairy and old cattle rooms.
 for(let i=-2;i<=2;i++){
  let x=i*5.28,y=1.96+.31*sin(i*3.76),d=9.71+cos(i*.59)*2.44,
      front=.5*d,top=1.98+.28*sin(i)
  box(barn,0x31251e,x,y*.5,0,5.1,y,d,'wood')
  let g0=group(barn,x,0,0)
  gables(g0,5.1,d,y,top,0x47342a)
  for(let k of [-1,1]){
    box(barn,0x4f4235,x+k*1.33,y+top*.5,0,3.84,.42,d+.52,'wood',[0,0,-k*atan2(top,2.62)])
    box(barn,0x566c2c,x+k*1.33,y+.21+top*.5,0,3.81,.38,d+.31,terrain,[0,0,-k*atan2(top,2.62)])
    box(f,cream0,x+k*1.37,y+top*.51,front+.27,3.89,.16,.16,'wood',[0,0,-k*atan2(top,2.62)])
    for(let j=0;j<193;j++){
      let a=r(0,2.84),d0=r(-front,front),s=r(.13,.42)
      rock(f,pick(grasses),x+k*a,y+top*(1-a/2.63)+.39,d0,s*1.23,s*.67,s,terrain)
    }
    box(f,cream0,x+k*1.39,1.15,front+.1,1.03,1.2,.081,'wood')
    box(f,0x263443,x+k*1.39,1.15,front+.16,.894,1.048,.07)
    box(f,cream0,x+k*1.39,1.15,front+.22,.88,.062,.06)
    box(f,cream0,x+k*1.39,1.15,front+.22,.051,1.04,.06)
    for(let j=0;j<43;j++){
     let z=r(-front,front),s=r(.21,.42)
     rock(f,pick(basalt),x+k*2.51,r(.044,1.66),z,s,s*.67,s,'stone')
    }
  }
  for(let j=0;j<26;j++){
   let a=j*.19-2.42,h=y+top*(1-abs(a)/2.55)
   box(f,C(0x4e3930,r(.65,1.1)),x+a,h*.5,front+.038,.181,h,.041,'wood')
  }
  box(f,cream0,x,.99,front+.168,1.12,2.08,.151,'wood')
  box(f,i%2===0?0x5e2d24:0x244d40,x,.94,front+.29,.933,1.89,.119,'wood')
  box(f,0x304557,x,1.41,front+.356,.71,.52,.038,glass)
  dot(f,0xd6a536,x+.37,1.02,front+.38,.043,.043,.043,iron)
 }
 for(let i=0;i<9;i++)person(f,r(-11,11),0,r(7.7,12.4),r(.71,1.09),pick(coats),undefined,r(-1,3.31))
 for(let i=0;i<3;i++){
  let X=214+i*16,Z=10-i*2,y=land(X,Z),g0=group(p,X,y,Z)
  box(g0,i===2?crimson:cream0,0,1.31,0,10,4.76,17.41,'wood')
  roof(g0,10,17.41,3.68,3.21,i===1?teal:0x882f23,false)
  gables(g0,10,17.41,3.68,3.21,i===2?crimson:cream0)
  box(g0,0x40484d,0,1.72,8.774,5.24,3.34,.19,'wood')
  box(g0,cream0,0,1.91,8.891,.14,3.69,.12,'wood')
 }
 // A connected gravel lane and footpath follow the fall of the real hill.
 for(let [x0,z0,x1,z1,amp] of [[215,53,221,145,6],[307,25,271,108,9],[76,101,104,148,4],[99,148,211,132,-12]]){
  let loc=(u,k)=>[mix(x0,x1,u)+amp*sin(u*PI)+k,mix(z0,z1,u)]
  grid(p,6,55,(u,v)=>{
   let [x,z]=loc(v,(u-.5)*3.87);return [x,land(x,z)+.191,z]
  },0x746556,'sand')
 }
 let pasture=local(p,146,0,61,410)
 for(let k of [-1,1]){
  for(let i=-10;i<=10;i++){
   let x=i*2.4,z=k*17,y=land(146+x,61+z)
   rod(pasture,0x644337,[x,y-.29,z],[x,y+1.24,z],.069,'wood')
   if(i<10)for(let h of [.41,.74,1.12])rod(pasture,steel,[x,y+h,z],[x+2.4,land(146+x+2.4,61+z)+h,z],.009,iron)
  }
  for(let j=-8;j<=8;j++){
   let x=k*24,z=j*2.11,y=land(146+x,61+z)
   rod(pasture,0x644337,[x,y-.21,z],[x,y+1.24,z],.071,'wood')
   if(j<8)for(let h of [.41,.74,1.12])rod(pasture,steel,[x,y+h,z],[x,land(146+x,61+z+2.11)+h,z+2.11],.009,iron)
  }
 }
 let h=land(153.2,78)
 for(let j=0;j<149;j++){
   let x=7.2+r(-.23,.27),z=17+r(-.023,.021),s=r(.013,.038),y=h+1.068+r(-.11,.06)
   dot(pasture,pick([0xc7beac,cream0,0xb7b3a6]),x,y,z,s*1.27,s*1.54,s*.89,cloth,[.23,x*33,s*63])
   if(j%4===0){
     let span=r(.101,.227)
     for(let k=0;k<5;k++){
       let len=span*(.67+hash(j,k)*.62),col=C(cream0,.77+.24*hash(k,j)),pt=[]
       for(let a=0;a<=10;a++){
        let t=a*.1,turn=a*1.249+j*3.72+k*.67
        pt.push([x+.047*t+.013*cos(turn)+k*.0021,y-len*t,z+.032+.017*sin(turn)])
       }
       path(pasture,col,pt,k===0?.00151:.00073,cloth)
       if(k===3&&j%3){
         let [a,b,c]=pt[10]
         dot(pasture,0x74b3c2,a,b,c,.0038,.0062,.0039,glass)
         dot(pasture,cream0,a+.0016,b+.0021,c+.0025,.0014,.0019,.0014,lit)
       }
     }
   }
 }
 for(let j=0;j<9;j++){
   let x=j===0?151:146+17*sin(j*2.39),z=j===0?74:60+10*cos(j*3.74)
   horse(p,x,z,j===0?1.37:j*1.81,j)
 }
 for(let i=0;i<79;i++){
  let x=r(160,325),z=r(-115,110),y=land(x,z)
  if(church(x,z)<26||hypot(x-215,z-44)<36||abs(road(x)-z)<12||y<4.8||y>93)continue
  let k=rand()<.5?-1:1,c=pick([0xe8e2d1,cream0,0xc9c5b9,0xd0c6b5,0x504b47]),s=r(.69,1.15)
  dot(p,c,x,y+.62*s,z,.551*s,.29*s,.287*s,cloth)
  for(let j of [-1,1])for(let q of [-1,1])rod(p,0x40342d,[x+.32*j*s,y-.118,z+.14*q*s],[x+.26*j*s,y+.62*s,z+.14*q*s],.035*s)
  dot(p,0x473b32,x+.501*k*s,y+.523*s,z,.176*s,.168*s,.131*s,'base',[0,0,-k*.3])
 }
}
function horse(p,x,z,yaw,num){
 let h=land(x,z)-.075,g=local(p,x,h,z,292),c=[0x924527,0x52301e,0xc7b8a2,0x402b23,0x98532b][num%5],mane=num%3===2?0xe4d6b5:0x37251d,
   neck=group(g,0,1.121,.489),tail=group(g,0,1.241,-.736)
 g.rotation.y=yaw
 egg(g,c,0,.974,-.059,.32,.376,.83,cloth)
 egg(g,c,0,1.02,-.502,.334,.384,.395,cloth)
 egg(g,c,0,1.069,.384,.317,.367,.431,cloth)
 let ripple=group(g)
 if(!num){ripple.name="Skin twitch";neck.name="Grazing"}
 for(let k of [-1,1]){
   egg(ripple,c,.221*k,.978,0,.105,.227,.462,cloth)
   for(let q of [-1,1]){
    let xx=k*.188,zz=q*.503,ankle=zz-.079*q+.038*k
    egg(g,c,xx,.805,zz,.131,.279,.184,cloth,[q*.21,0,0])
    let knee=zz+(q>0?-.057:-.154)+k*.029
    path(g,c,[[xx,.83,zz],[xx,.472,knee],[xx,.176,ankle]],.054)
    dot(g,c,xx,.48,knee,.065,.077,.071,cloth)
    dot(g,mane,xx,.194,ankle,.061,.068,.069,cloth)
    rod(g,mane,[xx,.245,ankle],[xx,.075,ankle+.04],.047)
    dot(g,0x382c24,xx,.086,ankle+.051,.071,.057,.081,cloth)
    dot(g,0x1f2125,xx,.049,ankle+.073,.078,.061,.112,'base',[.23,0,0])
   }
 }
 egg(neck,c,0,.255,.148,.225,.462,.251,cloth,[.586,0,0])
 egg(neck,c,0,.371,.52,.132,.169,.299,cloth,[.55,0,0])
 egg(neck,0x523831,0,.218,.709,.113,.106,.13,'cloth')
 for(let k of [-1,1]){
  cone(neck,c,.073*k,.621,.369,.052,.18,.06,cloth,[.16,0,-k*.36])
  egg(neck,0x874d3a,.091*k,.649,.406,.026,.047,.011,cloth,[.16,0,-k*.36])
  dot(neck,c,.089*k,.369,.434,.065,.121,.129,cloth,[.66,0,0])
  egg(neck,black,.126*k,.439,.493,.023,.023,.031)
  dot(neck,cream0,.148*k,.444,.507,.0033,.0051,.0051)
  egg(neck,black,.068*k,.242,.806,.017,.014,.024)
  path(neck,0x31201d,[[k*.095,.181,.749],[k*.077,.176,.788],[k*.036,.17,.819],[0,.17,.826]],.006)
 }
 grid(neck,20,24,(u,v)=>{
    let a=(u-.5)*3.48,b=abs(2*u-1),d=.24*(1-.21*ss(.62,1,v)),y=.19+.507*v
    return [sin(a)*d,y-.081*b-.117*b*b*(1+.21*sin(v*59)),.406*v-.127+.095*b*b+.009*sin(v*53),C(mane,.76+.29*sin(v*54))]},0,cloth)
 for(let j=0;j<35;j++){
  let a=j/35,k=sign(),d=r(.2,.35)
  let lock=C(mane,.76+.66*hash(j,num)),fac=1-.24*ss(.56,.91,a)
  path(neck,lock,[[0,.54*a+.173,.46*a-.139],[k*.106,.53*a+.196,.46*a-.12],[k*.186*fac,.54*a+.131,.39*a-.097],[k*.236*fac,.54*a-d*.36+.137,.411*a-.046],[k*.211*fac,.51*a-d+.172,.419*a+.029]],.017,cloth)
  if(j%2===0)path(neck,lock,[[k*.035,.597,.333],[k*.071,.578,.469],[k*.055,.487+.063*a,.628-.089*a]],.016,cloth)
  let x=r(-.084,.084)
  path(tail,mane,[[x,0,0],[x,-.28,-.218],[x*1.32,-r(.68,.94),-.25]],.018,cloth)
 }
 animate(g,t=>{
  let a=mod(t+num*1.38,10.7)
  let feeding=ss(.24,2.72,a)*(1-ss(7.23,9.55,a))
  neck.rotation.x=1.643*feeding+.037*cos(t*3.77)
  neck.scale.z=1+.352*feeding
  neck.rotation.y=.149*sin(t*.761+num)
  tail.rotation.z=.123*sin(t*2.26+num)+.65*sin(a*7.91)*ss(5.2,5.62,a)*ss(6.4,5.82,a)
  ripple.position.z=-.27+.54*ss(4.9,5.49,a)
  ripple.scale.x=.93+.119*sin(PI*ss(4.9,5.48,a))
 },352)
}

function rapids(p){
 let m=local(p,0,64,-19,403)
 for(let k of [-1,1])for(let i=0;i<490;i++){
    let z=r(-39,-.39),a=rand(),x=k*(7.82+4.18*a+.57*sin(z*.52)),y=max(63.64,land(x,z)),s=r(.19,1.09)
    rock(m,pick(basalt),x,y-64,z+19,1.31*s,.68*s,s,'wet',[.16,r(-.53,.62),r(-.24,.41)])
    if(i%3===1&&y>64)rock(m,pick(grasses),x,y-64+.49*s,z+19,s,.23*s,s*.81,terrain,[.21,.1,-.16])
 }
}

// Breeding cliffs. Each flock shares one changing surface, with separate
// shoulder and wrist angles, twisting primaries and a bank in the turns.
function birds(p){
 function flight(cx,cy,cz,rx,rz,n,alt,coast){
   const g=local(p,cx,cy,cz,593),v=[],ii=[],cols=[],flock=[]
   for(let i=0;i<n;i++){
    let first=v.length/3,s=coast?r(.7,.91):r(.81,1.22),white0=C(0xf1f3eb)
    const vertex=(x,y,z,col)=>{
      v.push(s*x,s*y,s*z)
      C(col).toArray(cols,cols.length)
    }
    let ring=0
    for(let [z,h,rad] of [[-.262,.004,.019],[-.136,-.006,.064],[.036,.008,.069],[.120,.053,.044],[.181,.055,.047],[.204,.046,.017],[.253,.041,.004]]){
      for(let j=0;j<7;j++){
        let a=TAU*j/7,k=v.length/3
        vertex(rad*sin(a),h+rad*.91*cos(a),z,z>.201?0xe6b344:cos(a)>.31&&z<.081?0x83949d:white0)
        if(ring){
         let l=k+(j===6?-6:1)
         ii.push(k-7,l-7,k,k,l-7,l)
        }
      }
      ring++
    }
    let l=v.length/3
    vertex(-.104,.006,-.297,white0);vertex(.104,.006,-.297,white0);vertex(0,.036,-.088,0xc8d3d4)
    ii.push(l,l+1,l+2)
    let startWing=v.length/3
    for(let k of [-1,1]){
     let r=0
     for(let [dx,dy,lead,back] of [[.042,.01,.11,-.116],[.199,.055,.092,-.12],[.33,.031,.144,-.079],[.469,.047,.117,-.052],[.57,.061,.048,-.083],[.718,.079,-.088,-.12]]){
       for(let q=0;q<3;q++){
         let j=v.length/3
         vertex(k*dx,dy+(q===1?.021:0),mix(lead,back,q*.5),r>4?0x26303d:r===4?0x7e8d9c:q===2?0xf4f7ef:0xc1cdd6)
         if(r&&q)ii.push(j-4,j-3,j,j-4,j,j-1)
       }
       r++
     }
    }
    flock.push({first,startWing,last:v.length/3,s,phase:r(0,TAU),start:i===0?1.59:r(0,TAU),y:i===0?0:r(-alt,alt),
      speed:r(8.87,14.3)/rx,radius:r(.67,1.08),flap:r(16.8,24.1)})
   }
   let form=geo(v,ii,cols),arr=form.attributes.position
   form.boundingSphere=new T.Sphere(V(0,0,0),1.18*hypot(rx,rz,alt)+7)
   arr.setUsage(T.DynamicDrawUsage)
   mesh(g,form,0,'base')
   animate(g,t=>{
    for(let b of flock){
     let a=(t-31.3)*b.speed+b.start,theta=atan2(-rx*sin(a),rz*cos(a)),
        bx=rx*b.radius*cos(a),bz=rz*b.radius*sin(a),by=b.y+min(4,alt)*sin(2*a+b.phase),
        ca=cos(theta),sa=sin(theta),bank=.31*sin(a+.38)+.17*sin(4*a),cb=cos(bank),sb=sin(bank),
        phase=b.flap*t+b.phase,power=.79*ss(.13,.68,sin(.67*t+b.phase)),swing=.11+power*sin(phase),
        cv=cos(swing),sv=sin(swing),bend=-.057+power*.53*sin(phase-.72)
     for(let i=b.first;i<b.last;i++){
       let X=v[3*i],Y=v[3*i+1],Z=v[3*i+2]
       if(i>=b.startWing){
         let j=abs(X),d=max(0,j-.33*b.s),side=X<0?-1:1
         Y+=j*sv+d*bend;X=side*(j*cv-.08*d*(1+cos(phase))*power)
         Z-=d*power*cos(phase)*.22
       }
       let x=X*cb-Y*sb,y=Y*cb+X*sb
       arr.setXYZ(i,bx+x*ca+Z*sa,by+y,bz+Z*ca-x*sa)
     }
    }
    arr.needsUpdate=true;form.computeVertexNormals()
   },665)
 }
 flight(-21,33,43,42,15,10,11,false)
 flight(19,73,21,66,19,14,3,false)
 flight(-104,12,195,39,20,12,4,true)
 flight(484,17,174,39,20,11,5,true)
}

// Paired leaf fans and a narrowing raceme of individual pea flowers.
// Keep the two pieces instanced so thousands of stems share the fine shape.
function bloom(g,plants){
 if(!plants.length)return
 let v=[],idx=[],cs=[]
 function point(x,y,z,color,a){
   v.push(x,y,z);C(color,a).toArray(cs,cs.length)
 }
 function distribute(buds){
   let shape=geo(v,idx,cs),flowers=new T.InstancedMesh(shape,mat('leaf'),plants.length),t=new T.Object3D
   plants.forEach(([x,y,z,s,c,a],i)=>{
     t.position.set(x,y,z);t.scale.setScalar(s)
     t.rotation.set(.073,a*15,a)
     t.updateMatrix();flowers.setMatrixAt(i,t.matrix)
     flowers.setColorAt(i,buds?C(c):C(0x689440,.64+.5*hash(i,847)))
   })
   flowers.computeBoundingSphere()
   flowers.userData.batch=true;g.add(flowers)
   v=[];idx=[];cs=[]
 }
 for(let k=0;k<3;k++){
   let a=k*PI/3,dx=cos(a)*.014,dz=sin(a)*.014,l=v.length/3
   point(-dx,0,-dz,white,.41);point(dx,0,dz,white,.42)
   point(dx*.45,.94,dz*.45,white,.81);point(-dx*.45,.94,-dz*.45,white,.68)
   idx.push(l,l+1,l+2,l,l+2,l+3)
 }
 for(let j=0;j<6;j++)for(let i=-2;i<=2;i++){
   let a=j*2.399,phi=a+i*.63,dx=.083*cos(a),dz=.083*sin(a),y=.115+.036*j,
     w=.029,k=v.length/3,s=.19-.01*abs(i),h=y+.058+.081*cos(phi)
   point(0,y*.74,0,white,.48)
   point(dx+.43*s*cos(phi)+w*sin(phi),.52*(h+y),dz+.43*s*sin(phi)-w*cos(phi),white,.86)
   point(dx+s*cos(phi),h,dz+s*sin(phi),white,1.34)
   point(dx+.43*s*cos(phi)-w*sin(phi),.52*(h+y),dz+.43*s*sin(phi)+w*cos(phi),white,.73)
   idx.push(k,k+1,k+2,k,k+2,k+3)
 }
 distribute(false)
 for(let i=0;i<29;i++){
   let a=i*2.399,t=i/28,k=v.length/3,h=.432+.56*t,r=.079-.051*t,
    dx=cos(a)*r,dz=sin(a)*r,d=.78+.52*t
   point(0,h-.025,0,white,.5)
   point(.91*dx+.72*dz,h+.019,.91*dz-.72*dx,white,d)
   point(1.26*dx,h+.043,1.26*dz,white,d*1.33)
   point(.91*dx-.72*dz,h+.019,.91*dz+.72*dx,white,d)
   point(.41*dx,h+.079,.41*dz,white,1.3+d)
   idx.push(k,k+1,k+2,k,k+2,k+3,k+2,k+1,k+4,k+3,k+2,k+4)
 }
 distribute(true)
}

function meadow(p){
 let g=local(p,146,6.5,61,158),v=[],cs=[],idx=[]
 for(let i=0;i<13400;i++){
   let x=r(-24.7,24.7),z=r(-17.3,17.7),y=land(146+x,61+z)-6.59,
      wave=N(x,z,3),sc=rand()*(.11+.082*wave)+.061,col=pick(grasses)
   for(let j=0;j<3;j++){
    let a=r(0,TAU),b=v.length/3,u=.014*sin(a),w=.014*cos(a),sx=x+4*u,sz=z+4*w
    v.push(sx-u,y,sz+w,sx+u,y,sz-w,sx+.049+wave*.043+w*4,y+sc,sz-.023+u*4)
    idx.push(b,b+1,b+2)
    for(let f of [.47,.59,1.62])C(col,f).toArray(cs,cs.length)
   }
   if(i<840&&wave>.12){
     rod(g,0x998e35,[x,y,z],[x+.063,y+sc*1.34,z-.029],.006,'leaf')
     dot(g,i%5?0xf2dc85:0xf7f6ec,x+.063,y+sc*1.36,z-.026,.018,.024,.018,'leaf')
   }
 }
 mesh(g,geo(v,idx,cs),0,'leaf')
}

// Painted cod, an iron bracket and the morning catch. The shop faces the
// trawlers so one can see the insulated boxes on both ends of the street.
function fishmonger(near,x,z){
 let booth=local(near,x,0,z,103)
 booth.name="Fish shop"
 rod(booth,black,[.018,3.61,1.88],[-1.94,3.61,1.88],.039,iron)
 rod(booth,black,[0,3.92,1.88],[-.83,3.61,1.88],.029,iron)
 rod(booth,black,[-.031,3.39,1.88],[-.031,3.98,1.88],.067,iron)
 for(let dx of [-1.56,-.72]){
   rod(booth,black,[dx,3.59,1.88],[dx,3.29,1.88],.012,iron)
   add(booth,'t',steel,dx,3.57,1.88,.059,.059,.164,iron)
 }
 let sign=group(booth,-1.154,3.149,1.88)
 let body=[[.679,-.019],[.539,.15],[.295,.195],[.172,.282],[.048,.179],[-.199,.128],[-.352,.157],[-.339,.084],[-.505,.032],[-.741,.187],[-.707,0],[-.741,-.211],[-.483,-.067],[-.175,-.143],[.094,-.179],[.244,-.236],[.262,-.207],[.483,-.166],[.632,-.079],[.561,-.049]]
 let shape=new T.Shape()
 for(let [i,[x,y]] of body.entries())i?shape.lineTo(x,y):shape.moveTo(x,y)
 shape.closePath()
 let geo0=new T.ExtrudeGeometry(shape,{depth:.062,bevelThickness:.006,bevelSize:.008,bevelSegments:1})
 mesh(sign,geo0,0x195064,'wood',0,0,-.031)
 for(let side of [-1,1]){
    let d=side*.046
    dot(sign,0xe3dfbb,.465,.031,d,.056,.056,.012)
    dot(sign,ink,.471,.031,d+side*.013,.032,.032,.013)
    path(sign,cream0,[[.306,.096,d],[.26,.026,d],[.296,-.088,d],[.375,-.122,d]],.014)
    path(sign,cream0,[[-.397,.012,d],[-.215,.036,d],[.049,.056,d],[.222,.055,d]],.013)
    for(let k=0;k<3;k++){
      let x=-.24+.134*k
      path(sign,0xf2a241,[[x,.005,d],[x+.051,-.037,d],[x,-.074,d]],.011)
    }
    for(let k=-1;k<=1;k++)rod(sign,cream0,[-.537,-.01,d],[-.666,.092*k,d],.008)
 }
 animate(sign,t=>{sign.rotation.x=.063*cos(t*2.3);sign.rotation.z=.013*sin(t*1.65)},152)
 // Insulated fish tote at the window and a stack of empty nesting crates.
 let box0=group(booth,-.797,.184,2.62);box0.rotation.y=-.25
 tub(box0,0,0,0,0x2d747e)
 for(let i=0;i<157;i++){
   let x=.846*(hash(i,11)-.5),z=.939*(hash(i,9)-.5),s=.032+.041*hash(i,141)
   rock(box0,i%3?0xd9e5e0:0xb9d9e2,x,.696,z,s,.72*s,s*.702,'stone',[.24,i,0])
 }
 for(let j=0;j<7;j++){
   let d=(j-3)*.121,k=j%3===1?-1:1
   let fish=group(box0,.086*k,.748,d)
   fish.rotation.y=(k<0?PI:0)+.126*sin(j*5)
   grid(fish,13,25,(u,v)=>{
     let a=u*TAU,b=sin(a),h=pow(max(0,sin(v*PI)),.6)*(.32+1.36*v),x=v*.469-.24
     let c=b<-.41?0xe9e6db:b<.16?0xb8c7c6:b<.42?0x7d989c:0x355562
     return [x,b*.069*h+.012*sin(v*4.71),.053*cos(a)*h+.021*(v-.6)**2,C(c,1+.24*sin(54*v+b))]
   },0,'iron')
   dot(fish,0x395662,-.009,.071,0,.077,.024,.008,'iron',[.29,0,.17])
   for(let m of [-1,1]){
     dot(fish,0x45697a,-.243,.034*m,0,.063,.044,.019,'iron',[0,0,-m*.36])
     dot(fish,0xbebd9e,.177,.022,.051*m,.015,.015,.008)
     dot(fish,black,.177,.022,.057*m,.011,.011,.007)
   }
 }
 // The fishmonger lifts one fish in both hands to inspect the gills.
 const vendor=figure(booth,-1.619,.183,2.71,{scale:1,build:1.1,yaw:1.72,shirt:0x285271,skin:0xd79b75,pants:0x253445,
    hair:0x735547,hairStyle:'crop',beard:true,trim:0x182531,longSleeves:true,shoes:0x213543,grip:.79})
 let apron=vendor.root,inspect=group(apron)
 egg(vendor.head,0xc3881d,0,.099,-.01,.117,.106,.122,cloth)
 cyl(vendor.head,0xf2ae39,0,.078,-.002,.114,.044,.124,cloth)
 for(let k of [-1,1])path(apron,0xf49323,[[k*.066,1.343,.126],[k*.13,1.476,.064],[k*.14,1.451,-.092],[k*.171,1.047,-.092]],.024,cloth)
 grid(apron,19,20,(u,v)=>{
    let x=(u-.5)*.438*(1-.31*v),y=.581+.771*v
    return [x,y,.194-.035*(2*u-1)**2+.009*sin(u*24)*sin(v*PI),0xc66a21]},0,cloth)
 cyl(apron,0xf39338,0,1.003,0,.228,.061,.147,cloth)
 grid(inspect,16,21,(u,v)=>{
    let a=u*TAU,d=pow(max(0,sin(v*PI)),.59)*(.48+1.21*v)
    return [.533*(v-.5),sin(a)*d*.069-.049*(1-v)**2,cos(a)*d*.062,sin(a)<-.35?0xdbdfcd:sin(a)>.25?0x285b6a:0x96bbbf]
 },0,iron)
 for(let k of [-1,1]){
   dot(inspect,0x1e3542,.19,.025,k*.059,.014,.014,.007)
   dot(inspect,0x305b6c,-.264,-.043+.037*k,0,.064,.039,.017,iron,[0,0,-k*.44])
 }
 animate(booth,t=>{
    let a=mod(t-30.16,4.73),lift=ss(.21,1.36,a)*(1-ss(2.62,3.78,a)),y=.863+.415*lift,z=.474-.118*lift
    inspect.position.set(0,y,z);inspect.rotation.x=.22*sin(t*3.23)
    for(let k of [-1,1])vendor.arm(k,[k*.258,1.133+.037*lift,.146],[k*.141,y-.03,z-.013],k*.71)
    vendor.head.rotation.x=.48-.174*lift;vendor.head.rotation.y=.23*cos(t*2.77)
 },140)
 let crates=group(booth,-.69,.166,3.62)
 for(let i=0;i<3;i++){
  let c=i%2?0x466976:0xb65222
  for(let k of [-1,1]){
   box(crates,c,k*.417,.125+i*.246,0,.043,.248,.62)
   box(crates,c,0,.127+i*.246,k*.316,.876,.244,.043)
   box(crates,C(c,1.27),0,.242+i*.246,k*.319,.903,.029,.063)
   box(crates,ink,0,.178+i*.246,k*.341,.23,.054,.015)
  }
 }
}

// Camera positions are entered in the cliff frame and transformed just once.
const eye=([x,y,z])=>[x,y,z+lip]
const view=(a,b,f,t=31.3)=>[eye(a),eye(b),f,t], key=(t,a,b,f=53)=>[t,eye(a),eye(b),f]
register(2,{
 height:(x,z)=>land(x,z-lip),color:(x,z,y)=>tint(x,z-lip,y),seaColor:0x155567,
 cut:(x,z)=>abs(x)<167&&z>lip-90&&z<lip+221||x>-498&&x<-190&&z>lip-221&&z<lip+285,
 build(face){
   let p=group(face,0,0,lip)
   surface(p);cliffs(p);trail(p);spray(p);settlement(p);transport(p);harbour(p);village(p);weaving(p);photographer(p);glacier(p);surf(p);heath(p);spring(p);rapids(p);birds(p);meadow(p)
 },
 interact:'Throw the weaving shuttle',
 views:{
  step:view([-7.8,7.26,6.7],[-1.63,6.53,1.87],42,30.8),
  spray:view([-6.39,7.22,6.27],[-.97,6.53,1.63],51,30.96),
  action:view([-3.57,6.74,.82],[-.84,6.55,1.97],49,31.68),
  clear:view([-1.18,6.925,2.539],[-.966,6.857,2.127],31,31.647),
  lens:view([-1.18,6.925,2.539],[-.966,6.857,2.127],31,31.992),
  steam:view([52,8.35,70],[74,16.1,90],59,32.93),
  dome:view([70,6.82,86],[74,6.11,90],46,32.05),
  ice:view([-301,42,-108],[-363,18,-240],51),
  gravel:view([-350.67,4.85,-130.66],[-351,4.44,-131],55),
  macro:view([-101.836,5.403,161.42],[-102.013,5.365,161.033],47,29.53),
  shore:view([-149,7.8,188],[-89,5.27,166],54,29.35),
  veil:view([-.6,6.67,15.3],[-.84,6.56,1.86],16,31.62),
  wipe:view([-.96,6.76,2.96],[-.84,6.71,1.88],43,31.06),
  inside:view([466.96,4.29,132.73],[464.96,3.92,135.71],52,30.4),
  shuttle:view([465.77,4.19,134.17],[465.1,3.67,135.03],53),
  catch:view([482.32,4.19,110.72],[483.51,3.544,111.62],44),
  street:view([480.18,4.246,103.1],[476.9,4.95,128.55],55),
  lane:view([474.92,4.251,135],[479.48,5.21,103.9],55),
  port:view([517,14.4,215],[459,4,158],53),
  camper:view([203,8.53,151.3],[191,7.51,151.6],53,31.6),
  turf:view([201,8.29,70],[215,8.57,47],48),
  church:view([331,28.3,43],[307,29.1,13],50),
  horses:view([155,8.21,77],[151.4,7.66,74],47,36.9),
  wool:view([153.57,7.83,78.5],[153.26,7.56,78],45),
  match:view([-51,19,89],[-5.4,34.87,6],52.2),
  back:view([-32,116,-77],[62,22,125],56),
  portrait:view([-2.2,6.82,4.16],[-.84,6.52,1.94],44,31.62),
  wide:view([473,456,766],[47,69,-203],54),
  coast:view([520,521,933],[37,45,-195],54),
  valley:view([365,420,603],[-102,98,-270],55),
  under:view([-12,7,6],[4,8,3],56)
 },
 keys:[
  key(.95,[-226,39,293],[-86,10,145],51),
  key(1.33,[-147,6.2,188],[-63,8,143],57),
  key(1.55,[-101.7,6.45,163.9],[-102,5.52,160.9],56),
  key(1.72,[-101.3,6.23,162.41],[-102.02,5.5,161],48),
  key(1.83,[-100,6.71,160],[-72,8.26,86],56),
  key(2.13,[-51,18,89],[-8,32,6],53),
  key(2.68,[-19,10.9,26],[1,12,6],54),
  key(2.99,[-7.8,7.26,6.7],[-.6,6.54,1.97],50),
  key(3.28,[-2.57,6.79,4.64],[-.88,6.6,1.97],45),
  key(3.85,[-1.23,6.79,4.12],[-.76,6.61,1.82],44),
  key(4.02,[1.3,6.95,4.23],[10.4,7.22,3.16],52),
  key(4.21,[10.55,7.9,4.71],[31.8,10,24],58),
  key(4.49,[24,12,40],[74,15,90],55),
  key(4.68,[29,23,81],[74,18,90],58),
  key(4.86,[32,46,136],[59,13,76],61),
  key(5.15,[19,115,202],[0,34,-65],61)
 ]
})
})();
