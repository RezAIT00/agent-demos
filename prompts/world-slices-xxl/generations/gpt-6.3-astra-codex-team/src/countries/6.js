;(()=>{
// Bennelong Point and the red centre. Metres in blade 6, harbour outward (+z).
const WARM=0xffe5bc, ochre=0xbb7744, ironbark=0x573b2c, brass=0xd59b46, sap=0x43512d, teal=0x064940,
  steelBlue=0x293d47, dark=0x152631, coral=0xc6452a, salt=0xf9f1d9, rope=0xcda276, tar=0x202327,
  sides=[-1,1], hue=(a,b,t)=>new T.Color(a).lerp(new T.Color(b),cl(t)), fade=(c,n)=>new T.Color(c).multiplyScalar(n),
  oval=(g,c,...a)=>add(g,'e',c,...a),ring=(g,c,...a)=>add(g,'t',c,...a),
  seq=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n,i)),
  curve=(g,c,n,fn,w,mat='base')=>path(g,c,seq(n,fn),w,mat),
  rafter=(g,c,a,b,w,h,type='iron')=>{
    let v=V(...b).sub(V(...a)),mid=V(...a).lerp(V(...b),.5)
    box(g,c,...mid.toArray(),w,v.length(),h,type,new T.Quaternion().setFromUnitVectors(Y,v.normalize()))
  }
// Concatenate the trimmed surfaces of sails, brackets, stone courses, boats and leaves.
const skins=new Map()
function surface(p,n,m,point,c,type='base'){
  let id=p.id+'/'+type,g=skins.get(id)
  if(!g)skins.set(id,g={p,type,v:[],i:[],c:[],uv:[]})
  let index=g.v.length/3, col=new T.Color(c)
  for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
    let u=i/n,t=j/m,[x,y,z,colour,s=u,b=t]=point(u,t,i,j),k=index+j*(n+1)+i
    g.v.push(x,y,z);g.uv.push(s,b);(colour!=null?new T.Color(colour):col).toArray(g.c,g.c.length)
    if(i<n&&j<m)g.i.push(k,k+n+1,k+1,k+1,k+n+1,k+n+2)
  }
}
function finish(){
  for(let {p,type,v,i,c,uv} of skins.values()){
    let shape=geo(v,i,c);shape.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    let shell=type==='sailTiles',m=mesh(p,shape,white,shell?'base':type==='nacre'?'wet':type==='bronze'?'base':type==='wash'?'foam':type)
    if(type==='wash'){
      let b=mat('foam'),material=new T.ShaderMaterial({uniforms,vertexShader:b.vertexShader,fragmentShader:b.fragmentShader,vertexColors:true,side:T.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true})
      material.fragmentShader=b.fragmentShader.replace('float density=',`
        vec2 uvWash=lp.xz+vec2(tm*.46,.09*tm);
        float seaBase=fb(uvWash*1.91);
        float spray=fb(uvWash*13.3+seaBase*5.1+tm*.32);
        float bubble=fb(uvWash*72.2+spray*2.6);
        float fracture=abs(.42-seaBase)*.83+spray*.37+bubble*.23;
        float trough=abs(st.y-.5)*2.;
        float coverage=clamp(1.41-trough*1.46+fracture-.49,0.,1.);
        float feather=smoothstep(.0,.135,min(st.x,1.-st.x));
        a=coverage*feather*smoothstep(.242,.534,fracture);
        if(lp.z>3000.)a*=.64*(1.-smoothstep(.12,.95,st.x));
        c=mix(vec3(.064,.351,.368),vec3(.895,.968,.942),smoothstep(.284,.557,fracture))*(.716+.25*sh);
        float density=`)
      m.material=material;m.renderOrder=3
    }
    if(type==='bronze'){
      let b=mat('base'),material=new T.ShaderMaterial({uniforms,vertexShader:b.vertexShader,fragmentShader:b.fragmentShader,vertexColors:true,side:T.DoubleSide})
      material.fragmentShader=b.fragmentShader.replace('float density=',`
        vec3 skyR=reflect(ray,N);
        float facing=1.-clamp(dot(-ray,N),.0,1.);
        float floorId=st.y*7.;
        float uprights=st.x*23.;
        float mullion=min(abs(fract(uprights)-.5),abs(fract(floorId)-.5));
        vec3 room=mix(vec3(.011,.016,.023),col,.54+.23*sin(16.*st.y));
        vec3 harbour=mix(vec3(.029,.082,.106),vec3(.226,.41,.571),smoothstep(-.43,.35,skyR.y+.09*sin(uprights)));
        c=mix(room,harbour,.19+.28*facing+.13*cos(6.28*st.x));
        float canopyWeight=smoothstep(.14,.81,st.y);
        float batten=smoothstep(.07,.13+min(.32,fwidth(uprights)*.21),abs(fract(uprights)-.5));
        c+=vec3(.414,.165,.051)*(.29+.69*batten)*(.52+.36*canopyWeight)*(.12+.88*day);
        c*=.44+.56*smoothstep(.018,.075+min(.23,fwidth(uprights)*.18),mullion);
        c+=.019*air(skyR);
        float underRoof=smoothstep(.21,1.,st.y);
        c*=vec3(1.07,.925,.80)*(1.05-.75*underRoof);
        c+=vec3(.23,.115,.025)*smoothstep(.85,.95,st.x)*(1.-underRoof);
        float density=`)
      m.material=material
    }
    if(type==='nacre'){
      let b=mat('wet'),material=new T.ShaderMaterial({uniforms,vertexShader:b.vertexShader,fragmentShader:b.fragmentShader,vertexColors:true,side:T.DoubleSide})
      material.onBeforeRender=b.onBeforeRender
      material.fragmentShader=material.fragmentShader.replace('float density=',`
        vec3 pearlLight=normalize(vec3(.28,.84,-.46));
        float north=clamp(dot(N,pearlLight),.0,1.);
        vec3 hPearl=normalize(pearlLight-ray);
        vec3 nacre=vec3(.47,.376,.26)+.09*vec3(sin(42.*N.x),sin(71.*N.z),cos(42.*N.x));
        float speck=fb(lp.xz*3680.+lp.y*910.);
        c+=(.53+.78*north)*col*nacre*(.71+.59*speck);
        c+=vec3(.71,.68,.55)*pow(max(0.,dot(N,hPearl)),23.)*(.53+.61*speck);
        float density=`)
      m.material=material
    }
    if(shell){
      let basic=mat('base'),material=new T.ShaderMaterial({uniforms,vertexShader:basic.vertexShader,fragmentShader:basic.fragmentShader,side:T.DoubleSide,vertexColors:true})
      // Each lid has a glossy field of 120 mm ceramics and satin ivory border tiles.
      material.fragmentShader=material.fragmentShader.replace('float density=',`
      float aRib=abs(fract(st.x*.5)-.5)*2.;
      vec2 tileU=vec2(st.x,st.y+aRib*.58);
      vec2 tileGrid=tileU/.120;
      float lid=1.-smoothstep(.018,.052+fwidth(tileU.y),abs(fract(tileU.y*.43)-.5));
      vec2 seams=abs(fract(tileGrid)-.5);
      float edge=smoothstep(.452,.5,max(seams.x,seams.y));
      float shine=pow(max(0.,dot(reflect(ray,N),sun)),55.);
      c*=1.-.167*edge*(1.-smoothstep(.24,.8,max(fwidth(tileGrid.x),fwidth(tileGrid.y))));
      c*=1.-(.092*lid+.10*smoothstep(.9,.992,aRib))*(1.-smoothstep(.23,1.04,max(fwidth(st.x),fwidth(st.y))));
      c+=vec3(.39,.35,.29)*shine*sh*(1.-.8*lid)+col*vec3(.104,.103,.099)*(.13+.87*day);
      float toe = smoothstep(14.,36.,lp.y);
      c*= mix(vec3(.65,.72,.82),vec3(1.02,1.03,1.06),toe);
      c+=vec3(.34,.23,.11)*(1.-smoothstep(.07,.63,st.x))*day;
      float density=`)
      m.material=material
    }
  }
  skins.clear()
}
const roadX=z=>328+20*sin(z*.008)+42*sin(z*.0053+.25)
function redRock(x,z){
  let u=(x+39)/304,v=(z-1210-35*u)/163,a=atan2(v,u),t=Math.hypot(u,v)
  if(t>1.35)return [0,0]
  let f=.93+.051*sin(3*a)+.031*sin(7*a)+.024*cos(11*a)+.013*cos(13*a),
    d=t/f,channels=noise(74*a+sin(18*a)*.92+t*1.2,3+t*.9),
    gully=ss(.5,.92,channels)*ss(.26,.79,t)+.4*ss(.6,1,noise(a*202,t*3))*ss(.42,.83,t),
    high=cl(1-pow(cl(d+.086*gully),4.6)),
    top=(97+15*noise(x*.007,z*.004)-13*u+5*sin(3*v+u*3)+7*sin(4*u))*pow(high,.55)
  return [max(0,top-4*gully*ss(.26,.62,t)),gully]
}
const suburb=(x,z)=>34+36*noise(x*.006,z*.006)+12*noise(x*.017,z*.012)
function height(x,z){
  let n=noise(x*.007,z*.006),fine=noise(x*.032,z*.024),h= -21-12*n-7*fine
  if(z<2395){
    let gx=x-roadX(z),soil=13+8*noise(x*.009,z*.008)+3.4*noise(x*.017,z*.012)+7*sin(z*.013)+3.1*sin(x*.012+z*.004)
    soil=mix(soil,15+4.4*sin(z*.021)+4*sin(z*.0134),ss(24,5,abs(gx)))
    h=mix(soil+redRock(x,z)[0],h,ss(2080+130*n,2200+146*n,z))
  }
  // Western suburb on a cut sandstone headland. The channel leads out to the rim.
  if(z<2040)return h
  let inland=h
  let w=-505-74*sin(.008*z)+46*(n-.5)+135*ss(3130,3290,z)
  h=max(h,mix(-28,suburb(x,z),ss(w+44,w-158,x)))
  let east=max(116,385+136*sin(z*.005)+184*(n-.5)-347*ss(2900,3270,z))
  h=max(h,mix(-27,suburb(x,z)*.74,ss(east-45,east+137,x)))
  if(z>2210&&z<3530){
    h=max(h,mix(-17,3.3,min(ss(2240,2305,z),ss(2848,2802,z),ss(39,76,x),ss(807,762,x))))
    h=max(h,mix(-19,5.1,min(ss(3180,3243,z),ss(3492,3352,z),ss(5,82,x))))
    if(z<2900)h=mix(h,3.35,min(ss(75,139,x),ss(2178,2290,z),ss(2900,2835,z),ss(811,762,x)))
    if(z>3150)h=mix(h,7.2,min(ss(86,32,abs(x-87)),ss(83,42,abs(z-3310))))
    if(abs(z-3310)<138)h=mix(h,min(h,43),ss(138,46,abs(z-3310)))
  }
  return mix(inland,h,ss(2040,2170,z))
}
function color(x,z,y){
  if(y<1)return y< -2?0x5e806d:0xd8b486
  let n=noise(x*.014,z*.007)
  if(z<2110){
    let [rockH,gully]=redRock(x,z)
    if(rockH>2)return hue(0xc2542c,0x652c22,gully)
    return hue(0x9f412a,0xdd8950,n)
  }
  return y<5?0xb19875:hue(0x355032,0x8b954e,n)
}
// A pair of triangular patches of one 75 m generating sphere. The common ridge is
// the circle cut by the hall's plane of symmetry. The two sets of ribs are great
// circle arcs from a foot of the vault to this ridge, flaring into paired fans.
function vault(g,x,z,foot,tip,lean,rake,width,reverse=false){
  let C=V(rake,3.9,0),B=V(0,0,width),A=V(-lean,tip-foot,0),
    BA=A.clone().sub(B),BC=C.clone().sub(B),N=BA.clone().cross(BC),
    O=BC.clone().cross(N).multiplyScalar(BA.lengthSq()).add(N.clone().cross(BA).multiplyScalar(BC.lengthSq())).multiplyScalar(.5/N.lengthSq()).add(B)
  if(N.z>0)N.negate()
  O.addScaledVector(N.normalize(),sqrt(75**2-O.distanceToSquared(A)))
  let radius=Math.hypot(A.x-O.x,A.y-O.y),aa=atan2(A.y-O.y,A.x-O.x),ac=atan2(C.y-O.y,C.x-O.x),
    start=B.clone().sub(O).normalize(),L=abs(ac-aa)*radius,
    ribs=Math.max(9,Math.round(L/2.12)),dir=reverse?-1:1
  for(let k of sides){
    let map=(p)=>[x+p.x*dir,foot+p.y,z+p.z*k],
      roof=(u,v,d=0)=>{
        let a=mix(aa,ac,u),end=V(radius*cos(a),radius*sin(a),-O.z).normalize(),
          ang=Math.acos(max(-1,min(1,start.dot(end)))),b=sin(ang)||1,
          vec=start.clone().multiplyScalar(sin(ang*(1-v))/b).addScaledVector(end,sin(ang*v)/b)
        return map(vec.multiplyScalar(75+d).add(O))
      }
    surface(g,2*ribs,35,(u,v,i)=>[...roof(u,v,i%2?.017*min(1,12*v,12*(1-v)):0),i%2?0xfffdf2:0xf9f2e0,u*ribs*2,v*(.42+V(...roof(u,1)).distanceTo(V(...roof(u,0))))],salt,'sailTiles')
    surface(g,ribs,20,(u,v)=>roof(u,v,-.53),0xb59268)
    for(let i=0;i<=ribs;i++){
      let u=i/ribs,edge=!i||i===ribs
      if(edge)curve(g,0xffe2af,31,v=>roof(u,v,-.18),.434)
      if(edge||!(i%2))curve(g,0xe2c698,12,v=>roof(u,v,-.56),.22)
    }
    curve(g,salt,24,u=>roof(u,1),.27)
    // Folded bronze glass curtain. Louvres and transverse shelves follow the splay.
    for(let end of [0,1]){
      let P=(v,b,off=0)=>{
        let [px,py,pz]=roof(end,v,-.69),sg=end?-1:1,H=py-foot,
          dx=sg*dir*(.185*H+min(H,5)*.63)*pow(1-b,.86)
        return [px+dx+dir*sg*off,mix(foot-.48,py,b),pz+(z-pz)*(.12*v)*(1-b)]
      }
      let n=end?10:23
      surface(g,n,9,(v,b,i,j)=>[...P(v,b),hue(0x123342,0xce8e42,.42+.117*cos(i*.83)-.095*cos(j*1.5))],ink,'bronze')

      for(let i=0;i<=n;i++)curve(g,0x38312c,5,b=>P(i/n,b,-.21),i%5?.093:.148,iron)
      for(let j=1;j<7;j++)curve(g,0x524533,n,v=>P(v,j/7,-.12),.082,iron)
      curve(g,0x251d23,n,v=>P(v,.21,-.13),.31)
    }
  }
}
function opera(p){
  let g=group(p,-57,0,2822)
  // Sawn stone toe, public walk, set-back podium, western loggia.
  box(g,0x64524a,2,-2,0,203,8.5,131,'brick')
  box(g,0xb59579,2,2.45,0,204,.56,132,'brick')
  box(g,0x84634e,-9.5,7.28,0,163,9.1,113,'brick')
  box(g,0xb28d71,-9.5,12.04,0,165,.84,115,'brick')
  box(g,0xb78d6b,-12.5,13.12,0,151,1.44,111,'brick')
  for(let k of sides){
    let z=k*56.5
    for(let j=0;j<35;j++){
      let x=-87+4.54*j
      box(g,0x261f22,x,6.85,z,4.15,4.56,.21)
      box(g,j%7===4?0x765445:0xfbb263,x,7.42,z+k*.14,3.83,1.41,.07,j%7===4?iron:lit)
      box(g,0xaccad0,x,6.96,z+k*.24,3.92,3.58,.052,glass)
      for(let i=-1;i<=1;i++)box(g,0x3f312a,x+i*1.1,6.95,z+k*.29,.102,3.8,.08,iron)
      box(g,0xb2937d,x-2.2,7.18,z+k*.43,.67,8.1,1.33,'brick')
      box(g,0x82624b,x,6.88,z+k*.3,4.25,.17,.12)
    }
    for(let y of [2.1,4.28,9.27,10,11.7])box(g,0xcaaa8a,-9.5,y,z+k*.63,164,.37,1.46,'brick')
    for(let j=0;j<70;j++){
      let x=-98+2.87*j
      cyl(g,0x6a7373,x,3.2,k*65.28,.058,.98,.058,iron)
      if(!(j%5))box(g,0xffcb8d,x,3.14,k*65.33,.15,.41,.15,lit)
    }
    for(let y of [3.08,3.63])box(g,0x87867f,1,y,k*65.28,199,.067,.071,iron)
  }
  for(let j=0;j<61;j++){
    let x=102-j*.491,y=2.74+(j+1)*.182
    box(g,j%6?0xbc9577:0xd2ae8e,x,(2.43+y)/2,11,.54,y-2.43,84,'brick')
    box(g,0xe4c5a0,x+.227,y-.018,11,.092,.051,84,'base')
  }
  for(let z=-31;z<54;z+=12){
    rod(g,steel,[72,14.81,z],[102.3,3.83,z],.063,iron)
    for(let i=0;i<=10;i++)cyl(g,steel,102-i*2.99,3.34+i*1.11,z,.042,1.05,.042,iron)
  }
  // Large hall, second hall set further inland, and the restaurant on the forecourt.
  vault(g,-47,24,13.84,35.5,31,29,21)
  vault(g,-14,24,13.84,50.7,34,29,23)
  vault(g,22,24,13.84,66.8,32,31,24)
  vault(g,48,24,13.84,35.5,16,16,20,true)
  vault(g,-58,-26,13.84,38.1,29,29,18)
  vault(g,-32,-26,13.84,48.5,33,24,21.3)
  vault(g,-1,-26,13.84,57,34,29,22.6)
  vault(g,36,-26,13.84,40,20,17,18,true)
  box(g,0xa47a5e,83,7.86,-44,38,10.32,26,'brick')
  vault(g,85,-44,13.02,30.45,19,11,12.5)
  vault(g,96,-44,13.02,22,9,9,12,true)
  let near=local(g,0,0,0,720)
  for(let i=0;i<258;i++){
    let j=floor(r(1,61)),x=102-j*.491,y=2.74+(j+1)*.182,z=r(-30.1,51.73)
    person(near,x,y,z,r(.79,1.12),undefined,undefined,r(0,TAU))
  }
  for(let i=0;i<76;i++){
    let j=1+floor(59*hash(i,6514))
    person(near,102-j*.491,2.74+(j+1)*.182,51.51+1.4*hash(i,788),.74+.36*hash(i,544),undefined,undefined,(i%2?1:-1)*PI*.5)
  }
  for(let i=0;i<221;i++){
    let k=sign()
    person(near,r(-95,100),2.73,k*r(58.88,64.6),r(.65,1.12),undefined,undefined,sign()*1.57)
  }
  for(let i=0;i<115;i++)person(near,r(-83,61),13.84,r(-2.74,1.33),r(.8,1.09))
  for(let j=0;j<80;j++)box(near,0x73543b,-97+j*2.53,2.736,61.38,.022,.012,8.79)
  for(let i=0;i<220;i++){
    let x=r(-98,102),z=65.5
    rock(g,0x7c775a,x,r(-.1,.44),z,r(.04,.63),r(.067,.27),r(.01,.22),'wet')
  }
  // Forecourt bridges the narrow stone spit to the Quay.
  box(p,0x957a62,96,-1.5,2816,100,7.9,123,'brick')
  box(p,0xceb399,96,2.58,2816,100,.3,123,'brick')
}

function harbourBridge(p){
  let g=group(p,-180,0,3310),hi=local(g,0,60,0,780),
    chord=(a,j)=>j?(134-69*a*a):(116-108*a*a),
    gray=0x48585e,mortar=0x947865,granite=0xc2ae92,plate=0x394347
  box(g,0x393f40,0,51.25,0,1149,2.88,48.4,'asphalt')
  for(let k of sides){
    box(g,gray,0,49.95,23.92*k,1149,2.01,1,iron)
    box(g,granite,0,52.84,k*22.86,1149,.52,2.49)
    for(let y of [53.52,54])box(g,gray,0,y,23.96*k,1149,.114,.11,iron)
    for(let i=-186;i<187;i++)box(g,gray,i*3.06,53.11,k*24,.11,1.98,.1,iron)
    for(let i=-13;i<14;i++){
      let x=41*i
      path(g,steel,[[x,52.9,k*21.55],[x,60.9,k*21.55],[x,62,k*20.51],[x,62,k*18.44]],.12,iron)
      box(g,0xffe4a5,x,61.94,k*18.48,.41,.22,1.08,lit)
    }
  }
  for(let i=0;i<28;i++){
    let u=(i-14)/14,v=(i-13)/14,x=251.5*u,X2=v*251.5,
      y=chord(u,0),Y2=chord(v,0),h=chord(u,1),H=chord(v,1)
    for(let side of sides){
      let z=15*side
      for(let j of [0,1]){
        let a=chord(u,j),b=chord(v,j)
        rafter(g,steelBlue,[x,a,z],[X2,b,z],2.38,2.25)
        for(let k of sides)rafter(g,0x616966,[x,a+k*.98,z],[X2,b+k*.98,z],.32,2.63)
        rafter(g,gray,[x,a,z],[X2,b,-z],.67,.67)
        rafter(g,plate,[x,a,z],[x,a,-z],.71,.81)
        box(g,gray,x,a,z,3.16,3.16,2.6,iron)
      }
      let a=[x,u<0?y:h,z],b=[X2,u<0?H:Y2,z]
      rafter(g,gray,a,b,1.13,1.36)
      for(let s of sides)rafter(g,steelBlue,[a[0],a[1],z+s*.69],[b[0],b[1],z+s*.69],1.42,.21)
      rafter(g,gray,[x,y,z],[x,h,z],1.26,1.6)
      if(y>55){
        for(let k of sides)rafter(g,plate,[x+k*.4,50.8,z],[x+k*.4,y,z],.31,.59)
        for(let t=57.5;t<y-2;t+=6.7)box(g,gray,x,t,z,1.23,.37,.84,iron)
        box(g,gray,x,51.2,z,2,3.92,2.05,iron)
      }
      for(let t=0;t<=8;t++){
        let a=t/9,b=mix(x,X2,a),f=mix(h,H,a)
        box(hi,gray,b,f-58.99,z,2.29,.33,1.33,iron)
        for(let j of sides){
          rod(hi,steel,[b,f-59,z+j*.66],[b,f-57.94,z+j*.66],.045,iron)
          rod(hi,gray,[b,f-57.94,z+j*.66],[b+(X2-x)/9,f-57.94+(H-h)/9,z+j*.66],.041,iron)
        }
      }
    }
    box(g,steelBlue,x,49.53,0,1.28,1.18,48.33,iron)
    for(let d=1;d<=3;d++)box(g,gray,x+d*(X2-x)/4,49.71,0,.46,.65,48.33,iron)
  }
  for(let k of sides)for(let side of sides){
    let x=k*271,z=side*17.9
    // Granite pylons are independent of each 503 m truss's bearing.
    box(g,mortar,x,15,z,35,41,16,'brick')
    box(g,granite,x,34,z,36.2,3.7,17.9,'brick')
    for(let j=0;j<13;j++){
      let w=30-j*.55,d=15-j*.29
      box(g,j%2?0xb8a287:0xb19a80,x,36.98+j*3.92,z,w,3.94,d,'brick')
      for(let s of sides)box(g,granite,x+s*(w/2-.75),36.98+j*3.92,z+side*(d*.5-.22),1.58,3.97,1.09,'brick')
      if(j<6)box(g,0x45464a,x,36.98+j*3.92,z+side*d*.5,3.6,3.95,.25)
    }
    for(let i=-2;i<=2;i++)box(g,0x393536,x+i*2.8,77.9,z+side*6.15,1.17,7.8,.41)
    box(g,granite,x,86,z,25.52,1.31,13.31,'brick')
    box(g,mortar,x,87.76,z,23.61,2.36,12.36,'brick')
    box(g,0x775f4e,k*254,-.38,side*15,31,14.5,26,'brick')
    for(let a of sides){
      let b=side*15+a*2.1
      box(g,gray,k*251.5,8.6,b,8.6,3.65,1.45,iron)
      cyl(g,0x737976,k*251.5,8.61,b,1.64,2.9,1.64,iron,[PI*.5,0,0])
    }
    // Five approach bays of six panels each.
    for(let i=0;i<5;i++){
      let w=56.4,cx=k*(288+i*w)
      box(g,granite,cx,22,z,8.32,53.97,8.11,'brick')
      box(g,mortar,cx,42.2,z,12.76,4.16,11.57,'brick')
      box(g,plate,cx+k*w/2,43.94,z,w,.94,1.1,iron)
      for(let j=0;j<6;j++){
        let a=cx+k*w*j/6
        rafter(g,gray,[a,44,z],[a,51,z],.62,.7)
        rafter(g,gray,[a,j%2?44:51,z],[a+k*w/6,j%2?51:44,z],.61,.78)
      }
    }
  }
  for(let k of sides){
    box(g,mortar,603*k,29,0,112,65,70,'brick')
    box(g,plate,550*k,65,0,29,8,67)
    for(let d of sides)box(g,mortar,550*k,52,26*d,25,18,5,'brick')
    box(g,tar,546*k,56.7,0,3,8.35,48)
    for(let z of [-18.9,-15.7]){
      for(let side of sides)box(g,steel,0,52.82,z+side*.72,1137,.19,.16,iron)
      box(g,dark,0,58.13,z,1137,.045,.053,iron)
    }
    for(let j=0;j<23;j++){
      let x=k*(6+24*j)
      path(g,steel,[[x,52.8,-20.89],[x,58.87,-20.89],[x,58.87,-14.51]],.087,iron)
      rod(g,steel,[x,57.3,-20.89],[x,58.87,-18.3],.077,iron)
    }
  }
  for(let i=0;i<=8;i++){
    let z=-12.92+i*3.22
    for(let j=-71;j<=71;j++)box(g,0xe2d8bf,j*7.9,52.71,z,i===4?8:3.37,.019,.123)
  }
  // Suburban double-decker, dipping under masonry portals on each side.
  let train=group(g)
  for(let j=0;j<6;j++){
    let x=-19.78*j
    box(train,steel,x,53.53,-18.95,19.41,.91,3.01,iron)
    box(train,0xc2c1b4,x,55.46,-18.95,19.27,3.35,2.99,iron)
    for(let k of sides){
      if(!j)box(train,0xd69727,x+9.6*k,55.17,-18.95,.27,3.21,2.98)
      for(let f=0;f<2;f++)for(let b=-4;b<=4;b++)box(train,dark,x+b*1.24,54.7+1.61*f,-18.95+k*1.509,1.07,.98,.074)
      for(let a of sides)box(train,0xe7a428,x+7.45*a,55.09,-18.95+k*1.51,1.9,2.31,.06)
    }
    for(let i=-3;i<=3;i++)box(train,steel,x+2*i,57.22,-18.95,1.73,.27,2.07,iron)
  }
  animate(train,t=>train.position.x=49+474*sin((t-62.94)*.045))
  for(let k of sides)for(let j=0;j<4;j++){
    let cars=group(g),buffers=null,z=-11.3+(j+(k===1?4:0))*3.22
    for(let i=0;i<32;i++){
      let x=i*34.12-536+r(-8,8),c=pick([salt,gray,coral,0x899ba1,dark,0x235271,0xe5e0d8]),high=rand()<.19
      box(cars,c,x,53.32,z,4.43,.68,1.83,iron)
      box(cars,dark,x-.17*k,53.9,z,high?3.8:2.7,high?1:.53,1.69)
      box(cars,c,x-.19*k,high?54.45:54.25,z,high?3.99:2.34,.18,1.72,iron)
      for(let s of sides){
        box(cars,0xffd583,x+2.23*k,53.4,z+s*.62,.07,.19,.39,lit)
        box(cars,0xd53722,x-2.23*k,53.38,z+s*.62,.07,.22,.4,lit)
        cyl(cars,tar,x+s*1.46,53.08,z,.36,1.9,.36,'base',[1.57,0,0])
      }
    }
    animate(cars,t=>{
      if(!buffers)buffers=cars.children.filter(m=>m.isInstancedMesh).map(m=>{m.instanceMatrix.setUsage(T.DynamicDrawUsage);return [m,m.instanceMatrix.array.slice()]})
      let dx=k*((t-63)*(13+j*2)+j*168)
      for(let [m,src] of buffers){
        let dest=m.instanceMatrix.array
        for(let i=12;i<dest.length;i+=16)dest[i]=mod(src[i]+dx+553,1106)-553
        m.instanceMatrix.needsUpdate=true
      }
    })
  }
  for(let k of sides){
    let climbers=group(hi)
    for(let i=0;i<13;i++){
      let x=k*(66+i*2.34),t=x/251.5,y=chord(t,1)-58.7,z=k*15
      person(climbers,x,y,z,.97,i?0x6596ad:0xd56935,undefined,k*1.57)
      oval(climbers,salt,x,y+1.66,z,.155,.092,.155)
      rod(climbers,0xd6ba6d,[x,y+.81,z],[x+.29,y+1,z+.64],.023)
    }
    animate(climbers,t=>{let d=1.3*sin(.45*t);climbers.position.set(d,-k*.17*d,0)})
    cyl(g,steel,k*3,140,0,.13,16,.13,iron)
    box(g,gray,k*3,134,0,1.67,1.5,33)
    surface(g,8,3,(u,v)=>[k*3+5.1*u,147-v*2.58+.23*sin(u*9),u*.69*cos(u*7+v),
      k<0?v<.5?tar:0xb53221:0x1e3869],ink,cloth)
  }
}

// Paired chine lines, flared sides, and the turned-over edge of the gunwale.
function hull(p,L,B,H,c){
  for(let k of sides){
    let point=(u,v)=>{
      let s=2*u-1,w=pow(cl(1-pow(abs(s),3.25)),.64)
      return [B*k*.5*(.14+.88*sqrt(v))*w,v*(H+.14*s*s)-.44,L*s*(.47+.03*v)]
    }
    surface(p,32,8,(u,v)=>[...point(u,v),v<.23?0x73291c:v<.48?fade(c,.48):c],c,'iron')
    for(let j of [1,.82])curve(p,j===1?WARM:0x293338,32,u=>point(u,j),.021*H+.023,iron)
    surface(p,32,1,(u,v)=>{let a=point(u,1);a[0]*=v;a[1]-=.13;return a},0x9e734d,'wood')
  }
}
function foamTrail(g,w,len,n){
  for(let k of sides)for(let i=0;i<n;i++){
    let u=rand(),narrow=rand()<.64,dx=(narrow?.24:.46)*len*u,b=r(-.54,.54)*(1+u*3.1),x=k*(w*(.4+.42*sin(min(u*11,1.57)))+dx+b),
      z=-len*u,l=r(.17,.95)*(1.4+u),c=pick([0x94cece,salt,0xb0e0d6,white])
    oval(g,c,x,.015+r(.008,.083)*(1-u),z,l*.175,r(.02,.083)*(1-u*.83),l,'foam',[0,-k*(narrow?.24:.4),0])
  }
  for(let j=0;j<n*.4;j++){
    let d=r(.17,.84)
    oval(g,0x9ad7da,r(-.94,.94)*w,.015,-len*d,r(.33,.84),r( .025,.077),r(.23,1.55),'foam')
  }
}
const ferryZ=t=>3211+142*cos(1.045+(t-63)*.061)+1.42*ss(62.71,63.84,t)
function harbourFerry(p,hero=true){
  let g=group(p),detail=local(g,0,2,0,310),wake=group(g),golden=0xe9a627,house=0xffe5aa
  if(hero)vessels.push(g)
  hull(g,34.5,9.91,2.59,teal)
  for(let deck of [0,1]){
    let y=2.07+2.61*deck,w=deck?8.33:9.01,l=deck?22.42:25.1
    box(g,teal,0,y,0,w,.28,l+2.6,iron)
    box(g,golden,0,y+.148,0,w+.03,.12,l+2.6)
    box(g,0x473529,0,y+.226,0,w-.18,.078,l+2.51,'wood')
    box(g,0x442f21,0,y+2.45,0,w-.11,.12,l+.33)
    for(let k of sides){
      let x=(w*.5-.82)*k
      box(g,house,x,y+.59,0,.13,.76,l)
      box(g,house,x,y+2.24,0,.16,.42,l)
      if(deck)box(g,0xd59928,x,y+.98,0,.19,.126,l)
      box(g,0x86babb,x,y+1.54,0,.035,1.09,l,glass)
      for(let j=0;j<=16;j++){
        let z=l*(j/16-.5)
        box(g,house,x,y+1.52,z,.14,1.21,.092)
        if(!(j%2))box(g,teal,k*(w/2-.14),y+1.32,z,.086,2.43,.086)
      }
      for(let j=0;j<3;j++)box(g,j===2?golden:WARM,k*(w/2-.139),y+.54+j*.34,0,.054,.06,l+1.8,iron)
      for(let j=-8;j<=8;j++){
        let z=j*1.21
        box(detail,0x1b4547,x*.71,y+.59,z,1.51,.14,.62)
        box(detail,0x295156,x*.71,y+.87,z-.28,1.51,.63,.15)
        if(rand()<.77)person(g,x*.75,y-.041,z,.9,undefined,undefined,rand()*2)
      }
      for(let j=-3;j<=3;j++)box(g,0x71522f,j*.92,y+1.36,k*l*.5,.063,2.01,.112)
      box(g,house,0,y+.52,k*l*.5,w*.82,.56,.10)
      box(g,0x719098,0,y+1.56,k*l*.5,w*.82,1.55,.061,glass)
      for(let j=1;j<8;j++)box(detail,0xffd490,0,y+2.34,1.6*(j-4),.29,.081,.66,lit)
    }
  }
  for(let k of sides){
    // Fenders, rescue rings, horns, anchor winch, and a rail at the outer walk.
    for(let z of [-9,-3,4,9]){
      let x=(abs(z)>8?4.46:4.91)*k
      ring(g,0x25262a,x,1.51,z,.59,.59,2.3,'base',[0,PI/2,0])
      path(detail,rope,[[x,1.97,z],[k*4.29,2.34,z+.13],[k*4.28,2.67,z+.21]],.034)
    }
    for(let z of [-10.74,0,10.74]){
      let x=k*4.15
      ring(g,coral,x,5.97,z,.393,.393,2.12,'base',[0,PI*.5,0])
      for(let j of sides)box(detail,salt,x,5.97+j*.382,z,.24,.128,.15)
    }
    for(let j=0;j<=12;j++){
      let a=j*PI/12
      cyl(g,house,k*(3.61*cos(a)),2.712,k*(12.64+3.41*sin(a)),.039,1.01,.039,iron)
    }
    for(let y of [2.66,3.14])curve(g,house,24,u=>[k*3.6*cos(u*PI),y,k*(12.64+3.41*sin(u*PI))],.047,iron)
    cyl(g,dark,0,2.4,k*14.91,.34,.81,.34,iron)
    cyl(g,0x646560,0,2.84,k*14.91,.44,.18,.44,iron)
  }
  box(g,teal,0,7.2,0,8.71,.22,24.13,iron)
  box(g,golden,0,7.35,0,8.75,.15,24.12)
  // Raised glasshouse with sloping front mullions.
  for(let k of sides){
    let z=k*8.76
    box(g,house,0,7.83,z,5.8,.86,3.63)
    box(g,0x1d3c41,0,8.79,z,5.65,1.23,3.65,iron)
    box(g,teal,0,9.45,z,6.61,.21,4.14)
    box(g,salt,0,9.6,z,6.72,.12,4.16)
    for(let j=-3;j<=3;j++)rod(g,house,[j*.91,8.21,z+1.82*k],[j*.98,9.38,z+1.98*k],.053)
    for(let j of sides)for(let i=-2;i<=2;i++)box(g,house,j*2.86,8.81,z+i*.874,.12,1.26,.088)
    box(g,0xffe394,0,8.02,z+k*1.84,1.64,.25,.16,lit)
    cyl(g,golden,k*.96,8.86,0,.62,3.21,.62,iron)
    cyl(g,dark,k*.96,10.42,0,.69,.43,.69)
    cyl(g,steel,k*.96,9.91,0,.65,.11,.65)
    box(g,0x1d4b43,0,7.92,k*4,3.87,1,1.41,iron)
  }
  cyl(g,salt,0,10.7,7.6,.089,4.92,.089)
  box(g,salt,0,12.04,7.6,2.2,.089,.109)
  for(let k of sides)rod(g,ink,[0,12.1,7.61],[3.4*k,7.53,4.3],.019)
  oval(g,0xffdc72,0,13.19,7.6,.11,.16,.11,lit)
  for(let k of sides)oval(g,k<0?red:0x36b88b,k*3.28,9.68,8.77,.101,.143,.101,lit)
  if(hero&&typeof figure!=='undefined'){
    let a=figure(detail,-3.66,2.95,6.36,{shirt:0xe5582b,skin:0xd79468,pants:0x253341,hair:0x4c2c21,yaw:-1.57})
    animate(a.root,t=>{
      let d=ss(62.83,63.25,t)-ss(63.61,64.44,t),step=ss(62.94,63.4,t)-ss(63.93,64.49,t)
      a.root.position.z=6.36+.23*d;a.root.rotation.z=-d*.158
      a.arm(1,[.31,1.12,.23],[.28+.17*step,1.02,.44])
      a.arm(-1,[-.31,1.12,.23],[-.48-.16*d,1.04+.17*d,.41])
      a.leg(1,[.111+.24*d,.512,.16],[.113+.27*step,.005+sin(step*PI)*.11,.09])
      a.leg(-1,[-.106-.161*d,.52,.08],[-.115-.221*d,.003,.03]);a.head.rotation.y=.52*d
    })
  }
  foamTrail(wake,4.7,59,189)
  for(let k of sides)for(let s of [.235,.37])surface(wake,72,12,(u,v)=>{
    let z=-72*u,w=(v-.5)*(1.31+5*u),sweep=4.61-1.53*exp(-u*23)+.26*sin(u*12)+.28*noise(13*u,2)
    return [k*(sweep-s*z+w),.086+.19*exp(-w*w*1.61),z]
  },white,'wash')
  animate(g,t=>{
    let q=hero?1.045+(t-63)*.061:1.528+(t-51)*.034,dir=sin(q)
    g.position.set(hero?-154:-166+229*cos(q),.083*sin(1.15*t),hero?ferryZ(t):3007+67*cos(q))
    g.rotation.set(sin(t*1.93)*.007,hero?PI:-1.8554,.012*cos(t*2.1))
    wake.rotation.y=dir>0?0:PI;wake.scale.z=.27+abs(dir)*.89;wake.visible=abs(dir)>.03
    wake.position.z=-Math.sign(dir)*4
  })

}
function wharf(p){
  let g=group(p,-141,0,3282),jet=local(g,0,0,0,320)
  box(g,0x584237,102,1.91,0,203,.61,9,'wood')
  for(let j=0;j<142;j++)box(jet,j%3?0x947256:0x84604c,j*.318+.62,2.267,0,.306,.108,8.97,'wood')
  for(let j=0;j<=24;j++)for(let k of sides){
    let x=.82+j*8.18,z=k*4.22
    cyl(g,0x564438,x,.62,z,.34,5.24,.34,'wood')
    cyl(g,0x333529,x,.07,z,.368,1.17,.368,'wet')
    cyl(g,0xb8ac91,x,3.16,z,.363,.23,.363,'wood')
    if(j<6)for(let i=0;i<94;i++){
      let a=r(0,TAU),s=r(.015,.088)
      rock(jet,pick([0x867965,0x4f4e37,0xc9bda7]),x+.351*cos(a),r(.07,.78),z+.351*sin(a),s,s*.72,s,'wet')
    }
    if(j<4)for(let d=-1;d<=1;d++)ring(jet,tar,x,.89+d*.24,z,.42,.42,1.29,'base',[PI*.5,0,0])
  }
  for(let z of [-1.41,1.41]){
    cyl(g,0x373332,.8,2.54,z,.089,.49,.089,iron)
    cyl(g,0x383731,.8,2.798,z,.17,.051,.17,iron)
  }
  let skiff=group(g,-2.61,0,.04)
  hull(skiff,5.6,1.98,1.23,0x1c7785)
  for(let t of [-1.33,.21,1.63]){
    box(skiff,0xc18d60,0,.8,t,1.65,.092,.31,'wood')
    for(let j of sides)cyl(skiff,steel,j*.8,.893,t,.051,.14,.051,iron)
  }
  for(let k of sides){
    rod(skiff,0xb2793e,[.43*k,.9,-1.84],[.69*k,.92,1.82],.042,'wood')
    oval(skiff,salt,.66*k,.91,1.43,.103,.053,.45)
    for(let z of [-.67,.96])oval(skiff,k>0?salt:0xbe4935,k*1.026,.62,z,.16,.34,.149)
  }
  cyl(skiff,coral,0,.83,-.49,.22,.32,.22)
  cyl(skiff,ink,0,1,-.49,.187,.017,.187)
  // A white metal cap protects exposed end grain. A copper band holds the pile
  // above the tide line. Stagger the screw heads so the boards read at a glancing angle.
  for(let k of sides){
    let z=4.22*k
    for(let j=0;j<4;j++)cyl(jet,j%2?0x2a372e:0x504a3f,.82,2.953+j*.055,z,.358,.043,.358,iron)
    for(let j=0;j<10;j++){
      let a=j*TAU/10
      cyl(jet,steelBlue,.82+.296*cos(a),3.276,z+.296*sin(a),.014,.008,.014,iron)
      oval(jet,0x716553,.82+.369*cos(a),3.17,z+.369*sin(a),.014,.019,.014,iron)
    }
    for(let j=0;j<3;j++)ring(jet,0x8c765c,.82,3.278,z,.09+j*.059,.09+j*.059,.037,'wood',[PI/2,0,0])
  }
  for(let i=0;i<118;i++)for(let k of sides)cyl(jet,steelBlue,.66+i*.318,2.327,k*3.82,.021,.013,.021,iron)
  curve(jet,0xd59737,84,t=>[.8+.112*cos(t*5.13*PI+PI),2.68-.154*t,1.41+.112*sin(t*5.13*PI+PI)],.034,'wood')
  curve(jet,0xbb8945,70,t=>[1.438+(.29+.14*t)*cos(t*8*PI),2.361+.063*t,1.96+(.29+.14*t)*sin(t*8*PI)],.021,'wood')
  curve(jet,0xca963e,14,t=>[.938+.81*t,2.385+.154*(1-t)*(1-t),1.41+t*.546],.024,'wood')
  let bow=[.72,.94,1.63],cleat=[.689,2.68,1.41]
  for(let k of sides)rod(skiff,steel,[k*.15+.72,.93,1.63],[.72,.9,1.63],.029,iron)
  function swell(t,off=0){let q=t-63.62-off;return exp(-q*q*1.43)*cos(q*4.52)}
  animate(skiff,t=>{
    let v=swell(t)
    skiff.position.set(-2.64-1.02*v,.087*sin(t*2.12)+.52*v,.16+.197*sin(t*2.04))
    skiff.rotation.set(.034*sin(2*t)-.052*v,.046*sin(t*2.3)+.051*v,.043*cos(1.84*t)+.112*swell(t,.15))
  })
  // A sagging hemp line drawn between actual moving endpoints.
  let line=grid(g,7,24,(u,v)=>[cos(TAU*u)*.033,v*3,sin(TAU*u)*.033],0xf2b452,'wood')
  line.frustumCulled=false
  animate(line,t=>{
    skiff.updateMatrix()
    let a=V(...bow).applyMatrix4(skiff.matrix),b=V(...cleat),v=line.geometry.attributes.position,
      dir=b.clone().sub(a),across=dir.clone().cross(Y).normalize(),up=across.clone().cross(dir).normalize(),
      slack=.82*(1-ss(3.05,3.71,dir.length()))
    for(let i=0;i<=24;i++){
      let s=i/24,k=a.clone().lerp(b,s);k.y-=4*slack*s*(1-s)
      for(let j=0;j<=7;j++){
        let angle=j*TAU/7+i*.227,r=.0268,q=k.clone().addScaledVector(across,r*cos(angle)).addScaledVector(up,r*sin(angle))
        v.setXYZ(8*i+j,q.x,q.y,q.z)
      }
    }
    v.needsUpdate=true;line.geometry.computeVertexNormals()
  })
  let wash=group(g),splash=group(g,.82,0,4.19)
  surface(wash,96,22,(u,v)=>{
    let z=u*13-6.5,delta=(v-.5)*4.38,
      d=1.15*noise(z*.65,2)+.21*sin(3.1*z)+.218*sin(z*.56)+.215*cos(z*7+v*5),
      y=.052+(.38+.31*noise(z*1.37,3))*exp(-delta*delta*1.67)+.135*noise(z*5.6,v*4.15)
    return [d+delta,y,z]
  },white,'wash')
  for(let j=0;j<710;j++){
    let d=r(-4.53,4.39),f=noise(d*.8,0)
    oval(wash,pick([0x91c6cd,0xa3ddd5,0xd4e7d9]),r(-.79,.79)*r(.47,1.66)+f*1.33,r(.09,.46),d,r(.011,.069),r(.009,.039),r(.022,.12),'foam')
    let a=r(0,TAU),y=rand()**2.92
    oval(splash,0xe7f4e7,.48*cos(a)*(y+.74),y,1.22*sin(a)*(.76+y*.45),.013,.019,.013,'foam')
  }
  animate(wash,t=>{
    let dt=t-63.62,f=exp(-dt*dt*1.65)
    wash.position.set(-3.81+dt*5.47,0,0)
    wash.visible=f>.006;wash.scale.y=.035+f*.93
    splash.scale.y=.06+1.49*exp(-((dt-.56)**2)*13)
  })
}
function boats(p){
  harbourFerry(p);harbourFerry(p,false);wharf(p)
  let bob=group(p)
  for(let i=0;i<58;i++){
    let x=r(-614,347),z=r(2354,3511),l=r(6.9,14.2),s=sign()
    if(height(x,z)>-5||abs(x+154)<37||abs(z-3006)<46||abs(z-3310)<52||x> -200&&z<2915||abs(x+111)<172&&z>2915)continue
    let c=pick([0xea7150,0xfce9c2,0xeeebda,0xd9af40,0xe5f2f1,0x4b7d93])
    oval(bob,salt,x,.48,z,l*.42,.77,l*.114)
    oval(bob,teal,x,.83,z,l*.37,.47,l*.076)
    cyl(bob,steel,x,6*l/10,z,.054,l*1.23,.054)
    for(let k of sides){
      surface(bob,5,12,(u,v)=>[x+k*(.45+u*l*(k===1?.39:.46)*(1-v)),1.24+v*l*(k===1?.84:1.08),z+s*l*.098*sin(PI*u)*(1-v)],k===1?c:salt,cloth)
      rod(bob,ink,[x,l*1.12,z],[x+k*l*.48,.91,z],.021)
    }
    person(bob,x+l*.22,.54,z,.8)
  }
  animate(bob,t=>bob.position.y=.105*sin(t*1.97))
  for(let i=0;i<20;i++){
    let x=r(-404,38),z=r(2965,3430)
    if(abs(x+154)<43||abs(z-3310)<38||height(x,z)>-3)continue
    cyl(p,red,x,.13,z,.52,.54,.52)
    cone(p,coral,x,.76,z,.28,1.33,.28)
    cyl(p,salt,x,.71,z,.185,.16,.185)
    oval(p,gold,x,1.51,z,.104,.1,.104,lit)
  }
}



// Commercial streets rise behind the shorter ferry sheds. The western office
// faces are deeply recessed and carry a second line of fins above every sill.
function cbd(p){
  let fine=local(p,318,7,2520,1020),towerX=303,towerZ=2445
  function tower(x,z,width,d,floors,id){
    let h=3.56*floors+4.1,w=width*.5,b=d*.5,
      colors=[0x467582,0x739daa,0x68948f,0x958d81,0x3c606c,0x947866],
      face=colors[id%6],trim=pick([0xcab693,0x879391,0xf4d7a7,0xbabeae,0x6d7d83]),spire=id%4===1,offset=id%3===2?4:0
    box(p,0x867963,x,7,z,width+5,7.6,d+4,'town')
    box(p,face,x,h*.5+3.65,z,width,h,d,'town')
    for(let yy of [h+3.65,h+1.08,11.2,12.28])box(p,trim,x,yy,z,width+1.19,.84,d+.99,iron)
    if(offset){
      box(p,face,x-2,h+10,z-3,width-5,13,d-8,'town')
      box(p,trim,x-2,h+16.6,z-3,width-4.26,.44,d-7.4,iron)
    }
    let top=h+4.08+(offset?12.8:0)
    box(p,0x82837d,x-2,top+1.93,z-2,width*.48,4.18,d*.48,'town')
    for(let i=0;i<4;i++)cyl(p,steel,x+w*.53,top+.91,z-6+i*3.28,1.22,2.38,1.22,iron)
    if(spire){
      cyl(p,salt,x,top+11.8,z,.27,21,.27,iron)
      oval(p,red,x,top+22.52,z,.35,.4,.35,lit)
    }
    let barCount=Math.floor(width/2.6),tall=id%3===1
    for(let k of sides){
      for(let i=0;i<=barCount;i++){
        let u=2*i/barCount-1
        box(p,trim,x+u*w,h*.5+3.66,z+k*(b+.19),i%4?.19:.54,h,.63,iron)
        box(p,trim,x+k*(w+.19),h*.5+3.66,z+u*b,.62,h,i%3?.18:.54,iron)
      }
      for(let j=1;j<=floors;j++){
        let y=7.64+3.56*j
        if(!tall||!(j%3))box(p,j%4?fade(trim,.74):trim,x,y,z,width+.88,j%4?.31:.69,d+1.02)
        if(j%7===id%7){
          for(let i=1;i<=barCount;i+=2){
            let seed=id*1813+423*k+j*71,level=max(1,min(floors,j+floor(7*hash(seed,i))-3)),
                px=x+(.5-(i+.5-(hash(seed+9,i)>.55?1:0))/barCount)*width,y0=7.64+3.56*level-1.7,pz=z+k*(b+.15)
            box(fine,pick([0xffd087,0xb39169,0xecd5b3,0x8da5ab,0x8b6b47]),px-318,y0-7,pz-2520,width/barCount*.88,1.98,.22,lit)
            box(fine,dark,px-318,y0-7.69,pz-2520,width/barCount*.88,.39,.41)
            if(rand()<.36)person(fine,px-318,y0-8.09,pz-2520+k*.19,.92,ink)
          }
        }
      }
    }
    for(let i=-3;i<=3;i++)box(p,trim,x+i*w/3,7.3,z+b+2.39,1.11,6.95,1.08,'brick')
  }
  let lots=[
    [120,2420,36,42,20],[185,2416,39,38,31],[258,2426,35,40,39],[371,2404,46,45,31],[449,2382,37,31,39],
    [116,2491,42,33,12],[183,2488,31,31,28],[253,2490,44,44,21],[327,2487,48,42,31],[396,2492,31,43,24],
    [143,2564,35,47,27],[230,2560,36,36,14],[299,2567,41,42,36],[373,2571,31,42,27],[507,2537,38,34,41],
    [108,2648,31,31,9],[186,2647,34,41,19],[246,2653,41,29,24],[383,2660,29,38,25],[442,2671,43,37,27],
    [160,2716,35,30,7],[218,2710,37,27,11],[301,2719,43,33,16],[366,2717,32,40,21],[453,2733,40,42,12]]
  lots.forEach((lot,i)=>tower(...lot,i))
  for(let x=530;x<764;x+=47)for(let z=2380;z<=2771;z+=58){
    let h=r(13,69),w=r(14,36)
    box(p,pick([0xbfac8d,0xad7259,0x5a6975,0x9a9d96]),x,h/2+3.44,z,w,h,33,'town')
    box(p,steel,x-1,h+3.4,z-3,.64*w,4.21,17,'town')
  }
  for(let z of [2453,2525,2607,2681,2751])box(p,0x595556,386,3.44,z,621,.22,10,'asphalt')
  for(let x of [83,207,276,346,476,506,558])box(p,0x605956,x,3.47,2526,10,.19,504,'asphalt')
  // Centrepoint. Narrow mast and polished turret, cable stays anchored to the block.
  let g=group(p,towerX,3.4,towerZ)
  box(g,0xad9b86,0,14,0,65,28,47,'town')
  cyl(g,0xe2ccaa,0,128,0,4.1,246,4.1,iron)
  for(let j=0;j<38;j++){
    let a=j*TAU/38,c=cos(a),s=sin(a)
    if(!(j%3))rod(g,0xc0b496,[c*17,27,s*17],[c*8,226,s*8],.49,iron)
    rod(g,0xe6bd72,[c*15.62,231,s*15.62],[c*15.62,258,s*15.62],.16,iron)
    box(g,0xffbd5f,c*15.61,247.1,s*15.61,.28,1.8,.28,lit)
  }
  surface(g,72,1,(u,v)=>[cos(TAU*u)*(3.36+v*12.23),220+v*12.7,sin(TAU*u)*(3.36+v*12.23)],0xdca457,iron)
  surface(g,72,11,(u,v,i,j)=>[cos(TAU*u)*15.57,232.36+v*26.76,sin(TAU*u)*15.57,j%3?0xffc164:0xd79a4d],ochre,iron)
  for(let j of [232.7,238.44,244.3,250.6,256.7,259])cyl(g,0x7a5531,0,j,0,j===259?16.82:15.86,.71,j===259?16.82:15.86,iron)
  cone(g,0xb8aaa0,0,263,0,15.4,9,15.4,iron)
  cyl(g,salt,0,278,0,.58,52,.58,iron)
  for(let j=0;j<3;j++)cyl(g,salt,0,266+j*5.41,0,4.1-j,6-j,4.1-j,iron)
  cyl(g,salt,0,303,0,.22,12,.22)
  oval(g,0xffbb72,0,309,0,.61,.61,.61,lit)
}
// Bloom hangs from branched sprays on the two jacarandas over the busker.
// All the flared trumpets share one local mesh per tree, with no per-flower actors.
function flowerSpray(g,x,y,z,radius,seed){
  for(let k=0;k<14;k++){
    let f=k*2.39996+.31*seed,m=seed*83+k,n=hash(m,83),
      reach=radius*(.53+.54*n),ax=x+cos(f)*reach,az=z+sin(f)*reach,ay=y-radius*(.81-.58*n+.18*hash(m,33))
    rod(g,0x796044,[x,y,z],[ax,ay,az],.01+.004*n,'wood')
    let lilac=hash(m,203)
    for(let i=0;i<11;i++){
      let a=f+2.39996*i,w=.027+.023*hash(m,i+1),d=i*.012,
        cx=ax+d*cos(a),cy=ay+.021*i,cz=az+d*sin(a),
        col=i===10?0x739048:lilac>.71?0xf3c1ff:lilac>.4?0xb892ed:0x9570d4
      surface(g,4,1,(u,t)=>{
        let r=w*(.21+.79*t),th=TAU*u+a
        return [cx+r*cos(th)+.98*w*t*cos(a),cy-1.61*w*t+.27*w*t*cos(2*th),cz+r*sin(th)+.98*w*t*sin(a),t?col:0x604476]
      },col,'base')
    }
  }
}
function gums(g,x,y,z,h,n=4,flower=false){
  let a=r(-.13,.13),b=r(-.09,.08),px=x+a*h,pz=z+b*h
  let detailed=flower&&n===8&&x>9&&x<26,petals=detailed?local(g,x,y,z,59):null
  rod(g,0x78684f,[x,y-.45,z],[px,y+h*.63,pz],h*(detailed?.029:.047),'wood')
  for(let j=0;j<n;j++){
    let f=j*2.4,a=r(.19,.37)*h,X=px+cos(f)*a,Z=pz+sin(f)*a,Y=y+r(.55,.9)*h
    if(n>3)rod(g,0x9b8061,[px,y+.41*h,pz],[X,Y,Z],h*(detailed?.011:.024),'wood')
    let C=flower?pick([0x9c7bc2,0x745393,0xa685b7,0x917aaa]):pick([0x576737,0x404f2b,0x818043,0x556342,0x626f40,0x2d4634]),
        s=detailed?.64:1
    rock(g,detailed?0x685677:C,X,Y,Z,a*1.12*s,h*r(.18,.33)*s,a*1.14*s,'leaf',[r(-.24,.32),r(0,2),r(-.4,.4)])
    if(n>4)for(let k=0;k<9;k++){
      let f=r(0,TAU),d=r(.49,1.13)*a,cc=fade(C,r(.59,1.45)),xx=X+d*cos(f),yy=Y+r(-.4,.47)*a,zz=Z+d*sin(f)
      rock(g,cc,xx,yy,zz,a*.53*s,a*.39*s,a*.61*s,'leaf',[r(-.31,.29),r(-2,2),0])
      if(detailed){
        rod(g,0x796047,[X,Y,Z],[xx,yy,zz],.029,'wood')
        flowerSpray(petals,xx-x,yy-y,zz-z,.55*a,j*29+k)
      }
    }
  }
}
function neighbourhoods(p){
  // Sandstone terraces and low pitched corrugated roofs in a band above the blue water.
  for(let i=0;i<2760;i++){
    let z=r(2132,3492),x=r(-.4*z,.4*z),y=height(x,z)
    if(y<4.52||Math.hypot(x,z)>3570||abs(z-3310)<28&&abs(x+180)<646||x>41&&x<768&&z<2867||x>-168&&x<115&&z>3188)continue
    if(rand()<.36&&y>13&&abs(height(x+7,z)-y)<4.8){
      let w=r(8.7,15.3),d=r(8,13),h=pick([3.19,5.77,6.31]),f=y+h,c=pick([0x9a573d,0x77817c,0x994f36,0x4d5c59,0xd9c69b])
      box(p,pick([0xcbaf8b,0xe1c5a2,0xc9c3ae,0xd8ab88]),x,y+h*.5-3,z,w,h+6,d,'town')
      add(p,'roof',c,x,f+.97,z,(w+.93)*.71,2.17,(d+.94)*.71,iron)
      box(p,ironbark,x+w*.34,f+1.26,z-.79,1.09,2.69,.97,'brick')
      for(let k of sides){
        box(p,salt,x,f-.7,z+k*(d*.5+.64),w*.81,.2,1.4)
        for(let l of sides)box(p,salt,x+l*w*.39,f-2.2,z+k*(d*.5+1.33),.16,3,.16)
      }
    }else gums(p,x,y-.37,z,r(5.1,14.7),3)
  }
  for(let i=0;i<760;i++){
    let x=r(-823,874),z=r(2111,3520),y=height(x,z)
    if((y<-.86||y>7.4)||abs(z-3310)<24&&abs(x+180)<630||x>43&&x<769&&z<2900)continue
    for(let j=0;j<6;j++){
      let h=r(.61,2.33)
      rock(p,pick([0xbda179,0x816346,0x9e744f]),x+r(-3,3),y-.4,z+r(-3,3),h*r(1.1,2.1),h,h*r(.8,1.61),'stone')
    }
  }
  for(let i=0;i<160;i++){
    let x=r(-830,79),z=r(2101,2265),y=height(x,z)
    if(y>=2.2)gums(p,x,y,z,r(5.87,12.58),4)
  }
}

const QX=160,QZ=2844,QY=3.79
const qpt=(x,y,z)=>[QX+x,QY+y,QZ+z]
function oyster(g,x,y,z,angle,scale=1,whole=false){
  // Scalloped calcite lips, stained lamellae, a tooth line at the hinge, and the soft body.
  let shell=(a,u,layer)=>{
    let sx=cos(a),sz=sin(a),tr=sin(13*a+1.2)+.49*sin(21*a)+.34*sin(33*a+.3),
      scallop=1+.053*tr+.078*cos(5*a+.3)+.038*sin(8*a)+.09*sz,
      d=u*scallop*(1+.009*sin(83*u+tr)*u),w=d*sx*.048,f=d*sz*(.029+.005*sx),
      h=layer*.003+.024*u*u+.0022*tr*u*u+.0017*sz*u+.0027*sin(a*3)*u*u+.011*pow(cl(.16-sx),4)*u*u
    return [x+scale*(w*cos(angle)+f*sin(angle)),y+scale*h,z+scale*(f*cos(angle)-w*sin(angle))]
  }
  surface(g,98,19,(u,v,i,j)=>{
    let a=u*TAU,t=j/19,c=hue(0x5b5142,0xd1bea2,.48+.22*cos(j*2.5+sin(a*7))+.15*sin(a*13)+.16*sin(19*a))
    return [...shell(a,t,0),c]
  },WARM,'nacre')
  surface(g,98,16,(u,v,i,j)=>{
    let a=u*TAU,t=v*.948,
      pearl=hue(0x969dac,0xfff5da,.75+.12*sin(a*4)+.12*cos(13*a+t*8))
    return [...shell(a,t,1),j<15?pearl:j===15?0xffefe0:0xe5d4b8]
  },WARM,'nacre')
  surface(g,98,1,(u,v)=>[...shell(u*TAU,1-.052*v,v),v?0xfef2dd:0x877966],salt)
  for(let i=0;i<5;i++)curve(g,i%2?0xa59672:0x706656,62,u=>shell(u*TAU,.74+.057*i,-.28),.0011*scale)
  for(let j=0;j<=14;j++){
    let pt=shell(PI-.62+j*.084,.91,1.18)
    oval(g,salt,...pt,.0017*scale,.0014*scale,.00079*scale)
  }
  if(whole){
    let center=shell(0,.08,3.1)
    egg(g,0xc2a883,...center,.033*scale,.0065*scale,.017*scale,'wet',[0,angle,0])
    surface(g,82,19,(u,v)=>{
      let a=u*TAU,P=shell(a,.665*v,3),m=sin(a*11+.7)+sin(a*19)*.37
      P[1]=y+scale*(.0172+.0063*(1-v*v)+.0023*cos(2*a+v)*v+.0012*m*v*v+.0055*sin(a+v)*v)
      return [...P,hue(0x9b7f58,0xf3dcb5,.94-.46*v+.171*sin(11*u)*v+.17*m*v)]
    },salt,'nacre')
    curve(g,0xbd996b,49,u=>shell(u*TAU,.682,2.75),.00135*scale,'wet')
    oval(g,0xf6e4c3,x+.011*scale,y+.023*scale,z+.002,.013*scale,.006*scale,.011*scale,'wet')
  }
  for(let i=0;i<23;i++){
    let a=r(0,TAU),t=r(.85,.953),pt=shell(a,t,1.28),s=r(.0003,.0011)
    egg(g,i%3?0xe0eee6:0x9cbfcd,...pt,s,s*.86,s,'wet')
  }
}
function lemon(g,x,y,z,R,tilt){
  let rad=(t,r,h)=>[x+cos(t)*r*R,y+sin(t)*r*R*cos(tilt)+h*sin(tilt),z+sin(t)*r*R*sin(tilt)-h*cos(tilt)]
  surface(g,54,4,(s,t)=>rad(s*PI,1, .024*t),0xffd348,'wet')
  for(let i of [0,.024])surface(g,54,16,(s,t)=>[...rad(s*PI,t,i),t>.96?0xeeb321:t>.86?0xfff4bf:0xffdf55],gold,'nacre')
  for(let i=0;i<=7;i++){
    let a=i/7*PI
    rod(g,0xfff8ce,rad(a,.004,.0242),rad(a,.91,.0242),.0007)
    for(let j=0;j<18;j++){
      let d=r(.05,.77),t=a+r(0,.39)
      if(t<PI)rod(g,pick([0xffef9a,0xffc619,0xffe979]),rad(t,d,.02448),rad(t,d+.102,.02448),.00022,'wet')
    }
  }
  surface(g,1,1,(s,t)=>rad(0,2*s-1,.024*t),0xffdf76,'wet')
}
function rawBar(p){
  let g=local(p,0,0,0,168),ice=local(p,0,1.06,-1.79,31)
  // Working pass. Sawn timber fascia, stainless steel drain, old glazed tiles, brass rail.
  box(g,0x6e4630,0,.53,-1.78,6.9,1.04,.81,'wood')
  box(g,0xdbb486,0,1.016,-1.78,7.18,.091,.93,'wood')
  box(g,0x1c5251,0,.556,-2.2,6.81,.81,.032,'tile')
  for(let i=-25;i<=25;i++)box(g,0xb38a55,i*.132,.542,-2.23,.032,.86,.035,'wood')
  for(let y of [.19,.922])rod(g,brass,[-3.47,y,-2.311],[3.47,y,-2.311],.041,iron)
  for(let i=-3;i<=3;i++)rod(g,brass,[i,.19,-2.32],[i,.19,-2.1],.034,iron)
  for(let j=-2;j<=2;j++){
    let x=j*1.31-.21
    cyl(g,teal,x,.74,-2.82,.216,.096,.216)
    cyl(g,0x9c5738,x,.805,-2.82,.225,.073,.225,'wood')
    cyl(g,steelBlue,x,.37,-2.82,.052,.74,.052,iron)
    cyl(g,steelBlue,x,.044,-2.82,.185,.068,.185,iron)
    ring(g,brass,x,.29,-2.82,.176,.176,.25,iron,[PI*.5,0,0])
  }
  for(let i=0;i<5;i++){
    if(i===2)continue;let x=-2.98+i*1.38
    cyl(g,0xb0b5aa,x,1.085,-1.66,.177,.037,.177,iron)
    for(let j=0;j<19;j++){
      let a=j*2.39,d=.034*sqrt(j)
      oval(g,pick([0xe5dabc,0x9b8772,0xb2a28d]),x+d*cos(a),1.12+.117*(1-d/.16),-1.66+d*sin(a),.045,.021,.03,'wet',[r(-.5,.5),a,r(-.51,.31)])
    }
  }
  // Individual Sydney rocks on crushed ice at the customer side of the pass.
  cyl(ice,0x3d5256,0,.009,0,.171,.016,.171,iron)
  cyl(ice,0xc1d0ca,0,.02,0,.173,.013,.173,iron)
  ring(ice,0xc2ccc8,0,.028,0,.17,.17,.042,iron,[PI*.5,0,0])
  for(let j=0;j<1320;j++){
    let a=r(0,TAU),d=.163*sqrt(rand()),R=r(.003,.014)
    rock(ice,pick([0xdde6dc,0xc1dadc,0x94acb6,0xeaece4,0xb2d5da]),d*cos(a),r(.016,.034),d*sin(a),R,R*.81,R*.82,'wet',[r(-.7,.5),a,r(0,1)])
  }
  oyster(ice,0,.036,-.035,-.25,1.13,true)
  oyster(ice,-.093,.036,.016,-1.02,.95)
  oyster(ice,.092,.035,.039,.57,1.04,true)
  oyster(ice,-.016,.036,.076,.12,1.09,true)
  oyster(ice,.074,.034,-.085,.91,.92)
  lemon(ice,-.086,.047,-.055,.035,.68)
  lemon(ice,.031,.048,.026,.034,.53)
  for(let i=0;i<87;i++){
    let a=r(0,TAU),d=r(.025,.165),x=d*cos(a),z=d*sin(a),R=r(.0003,.00187)
    egg(ice,0xf1ffff,x,.042,z,R,R*.94,R,'wet')
  }
  for(let j=0;j<7;j++){
    let x=1.83+j*.143,z=-1.87
    cyl(g,j%2?0x25715e:0xad4828,x,1.16,z,.051,.206,.051,'wet')
    cyl(g,0xe6b983,x,1.159,z,.052,.071,.052)
    cyl(g,0x9c3525,x,1.287,z,.029,.067,.029)
    cyl(g,salt,x,1.331,z,.027,.032,.027)
  }
  box(g,0xc59867,-.86,1.09,-1.68,.58,.061,.328,'wood')
  box(g,0xa6b6ad,-.79,1.13,-1.6,.194,.01,.042,iron,[0,.23,0])
  oval(g,ironbark,-.646,1.13,-1.634,.068,.017,.024,'wood',[0,.23,0])
  for(let j=0;j<3;j++)lemon(g,-1.02+j*.09,1.13,-1.741,.039,.46)
  // The shutter has five hanging straps. One crank raises all thirteen slats.
  let crank=group(g,2.03,1.37,-.19)
  ring(crank,0xc57833,0,0,0,.205,.205,.27,iron)
  for(let j=0;j<6;j++)rod(crank,brass,[0,0,0],[.198*cos(j*PI/3),.198*sin(j*PI/3),0],.011,iron)
  rod(crank,ironbark,[.195,0,.014],[.195,0,-.131],.021,'wood')
  cyl(crank,brass,0,0,0,.047,.146,.047,iron,[PI*.5,0,0])
  let shutter=group(g,0,3.01,.22)
  for(let j=0;j<13;j++){
    box(shutter,j%3?0x1f5148:0x22554d,0,-j*.135,0,7.29,.126,.082,'wood')
    box(shutter,0x678679,0,-j*.135+.021,-.043,7.27,.017,.023,iron)
  }
  for(let x of [-3.52,-1.81,0,1.8,3.52])box(shutter,brass,x,-.81,-.057,.046,1.74,.031,iron)
  animate(shutter,t=>{
    let d=ss(0,1.06,t-operatedAt[6]),s=operated[6]?d:1-d
    shutter.rotation.x=-1.55*s;crank.rotation.z=-s*TAU*1.13
  })
  // Shucker stands at the board, transfers a half shell to the ice and reaches back.
  if(typeof figure!=='undefined'){
    let sh=figure(g,-.91,0,-1.07,{yaw:PI,shirt:0x478788,pants:0x202d32,skin:0xb3774e,hair:0x251c19})
    box(sh.root,0xefe0c4,0,1.057,.146,.408,.553,.062,cloth)
    for(let k of sides)rod(sh.root,0xe9e0d2,[k*.137,1.3,.148],[k*.109,1.484,.065],.021,cloth)
    let tray=group(g)
    oval(tray,0xdfd6ba,0,0,0,.054,.017,.037,'wet')
    animate(sh.root,t=>{
      let a=mod(t,4.5),f=ss(.62,1.86,a)-ss(2.12,3.87,a),b=sin(f*PI)
      sh.arm(-1,[-.29,1.127,.222],[-.25-f*.255,1.207+.177*b,.43+f*.07])
      sh.arm(1,[.37,1.157,.233],[.061,1.183+.026*cos(t*7),.52])
      sh.head.rotation.set(.28+.13*sin(a),-.25*f,.05)
      tray.position.set(-.66+.255*f,1.18+.177*b,-1.50-f*.07)
    })
  }
}
function boatShed(p){
  let g=group(p,QX,QY,QZ),f=local(g,0,1,-2,123)
  box(g,0x8d6850,0,-.08,-4,10.52,.16,8.4,'wood')
  box(g,0x31807a,0,.42,.1,10.7,.84,.24,'tile')
  box(g,0xbf8f53,0,.88,.09,10.69,.09,.38,'wood')
  for(let k of sides){
    box(g,0xd3b18e,5.24*k,2.06,-4,.21,4.13,8.3,'brick')
    box(g,0x295e5b,5.12*k,1.09,-4,.073,2.18,8.28,'tile')
    box(g,0xa6653a,5.02*k,1.022,-4,.082,2.044,8.23,'wood')
    box(g,0xa26546,3.72*k,1.88,-8.16,3.11,3.7,.18,'wood')
    box(g,teal,4.5*k,2.02,.14,1.68,2.39,.21,'wood')
    box(g,0x234742,2.7*k,3.64,-3.9,5.91,.129,9.32,iron,[0,0,-k*.239])
    for(let j=0;j<7;j++){
      let z=.49-j*1.47
      rafter(g,ironbark,[0,4.22,z],[5.46*k,2.98,z],.195,.177,'wood')
      rod(g,0xf6d6ad,[0,4.09,z],[2.97*k,3,z],.043,iron)
    }
    for(let j=0;j<3;j++){
      let x=k*(j===0?2.03:j===1?3.68:5.18)
      box(g,0x583c2a,x,1.94,0,.13,3.86,.24,'wood')
      box(g,brass,x,.44,-.17,.147,.84,.11,iron)
    }
  }
  for(let k of sides){
    surface(g,14,1,(u,v)=>[u*5.28*k,mix(3.1,4.25-1.15*u,v),.11],0x7daca8,glass)
    for(let j=0;j<10;j++){
      let x=j*.521*k
      box(g,ironbark,x,3.65-.053*j,.157,.052,1.12-.106*j,.068,'wood')
    }
  }
  for(let i=0;i<6;i++){
    let z=-i*1.52
    box(g,0x7d4528,0,3.12,z,10.5,.18,.19,'wood')
    rod(g,brass,[0,3.17,z],[0,4.27,z],.036,iron)
    box(g,0xffc978,0,2.996,z,5,.036,.042,lit)
  }
  for(let j=-2;j<=2;j++){
    let x=j*1.74,z=-1.86
    cyl(g,tar,x,2.8,z,.013,.64,.013)
    cyl(g,brass,x,2.54,z,.063,.123,.063,iron)
    cone(g,teal,x,2.446,z,.214,.188,.214,iron)
    ring(g,brass,x,2.356,z,.209,.209,.111,iron,[PI*.5,0,0])
    egg(g,0xffce76,x,2.32,z,.069,.078,.069,lit)
  }
  for(let k of sides)for(let t=0;t<3;t++){
    let y=.16+.41*t,x=k*4.76
    box(f,0xb27843,x,y,-.96,.53,.081,5.23,'wood')
    for(let j=0;j<20;j++){
      let z=.9-j*.22,c=pick([0x635231,0x25695a,0x6c3023,0x46674a])
      cyl(f,c,x-k*.15,y+.163,z,.065,.225,.065,'wet')
      cyl(f,c,x-k*.15,y+.29,z,.031,.09,.031,'wet')
      cyl(f,0xc3ab71,x-k*.15,y+.171,z,.069,.061,.069)
      cyl(f,0xb69751,x-k*.15,y+.339,z,.03,.019,.03)
    }
  }
  for(let x of [-4.52,4.48]){
    ring(g,0xcb492b,x,1.92,-.14,.41,.41,1.96)
    for(let k of sides)for(let j of [0,1])box(g,salt,x+k*j*.41,1.92+k*(1-j)*.41,-.145,.127,.139,.13)
  }
  for(let i=0;i<4;i++){
    let x=-3.03+i*2.02
    box(g,0x805437,x,.79,-5.42,1.3,.084,.83,'wood')
    for(let k of sides)for(let a of sides)box(g,0x563e29,x+k*.59,.38,-5.42+a*.37,.068,.79,.068)
  }
  rawBar(g)
}

function brasserie(g,x,z,n){
  let shade=pick([0xa73a2a,teal,0xc18039,0x265675]),stucco=pick([0xd7b289,0xb58b70,0x9a5b40,0xe0cfb4]),w=6.38,
    high=n%3===0,top=high?10.57:7.29,edge=n%4?0x254541:0x673829
  let B=(c,dx,y,dz,a,b,d,t='base',R)=>box(g,c,x+dx,y,z+dz,a,b,d,t,R)
  B(stucco,0,top/2,-6.1,w,top,10.92,'brick')
  B(stucco,0,top*.5,-.44,w,top,.36,'brick')
  B(0xb7986e,0,.32,-.21,w,.64,.33,'brick')
  for(let k of sides){
    B(0xe2c9a0,k*2.99,top*.5,-.07,.39,top,.62,'brick')
    B(edge,k*2.88,3.06,2.18,.109,6.14,.113,iron)
    B(0xeee4ce,k*2.88,.276,2.18,.173,.55,.175,iron)
    B(edge,k*2.88,5.99,2.18,.19,.32,.177,iron)
    B(0xb4a997,0,top+.734,-5.77+k*2.76,w+.29,.195,5.99,iron,[k*.266,0,0])
    B(0x3c4341,k*3.09,top*.5,.24,.052,top,.06,iron)
  }
  B(0x986145,2.12,top+.61,-6.76,.93,3.65,.94,'brick')
  B(ironbark,2.12,top+2.41,-6.76,1.07,.22,1.14)
  for(let i=0;i<(high?3:2);i++){
    let y=3.47*i
    B(i===0?edge:0xe1cfb1,0,y+3.2,.063,w+.12,.205,.64,'wood')
    for(let j=-1;j<=1;j++){
      let d=j*1.8,isDoor=i===0&&j===-1,height=isDoor?2.66:2.08,h=isDoor?1.36:1.64
      B(0x234047,d,h+y,-.199,1.54,height,.22)
      B((i+j+n)%4===1?0xffc072:0x5c715e,d,h+y+.067,-.044,1.26,height-.33,.067,(i+j+n)%4===1?lit:'wood')
      B(0x6d8a8c,d,h+y,.035,1.35,height-.165,.048,glass)
      for(let k of sides){
        B(salt,d+k*.711,h+y,.056,.104,height+.21,.164,'wood')
        B(salt,d,y+h+k*height*.5,.06,1.58,.117,.161,'wood')
      }
      B(edge,d,y+h,.054,.057,height,.111)
      for(let k of sides)B(edge,d,y+h+k*height*.215,.061,1.42,.073,.117)
      if(isDoor)B(brass,d+.47,h+y-.19,.183,.047,.48,.06,iron)
    }
  }
  B(0xb79577,0,3.38,1.14,w,.22,2.49,'wood')
  B(edge,0,6.37,1.14,w,.146,2.49,iron,[.126,0,0])
  for(let i=0;i<31;i++){
    let u=-2.8+i*.187
    B(edge,u,3.97,2.19,.04,1,.04,iron)
    if(abs(x)<80){
      ring(g,edge,x+u,4.17,z+2.19,.079,.116,.179,iron)
      ring(g,edge,x+u,5.994,z+2.19,.112,.19,.187,iron)
      B(0xbf985c,u,3.91,2.19,.078,.093,.08,iron)
    }
  }
  for(let y of [3.63,4.33,4.5,5.81,6.18])B(edge,0,y,2.19,5.84,.071,.099,iron)
  if(n%4!==0)for(let j=0;j<21;j++){
    let u=j*.294-2.94,c=j%2?salt:shade
    B(c,u,3.07,1.42,.299,.079,2.86,cloth,[.18,0,0])
    B(c,u,2.74,2.798,.298,.312,.047,cloth)
    oval(g,c,x+u,2.589,z+2.8,.148,.113,.023,cloth)
  }
  B(salt,0,top-.17,0,w+.34,.17,.77)
  B(edge,0,top+.15,0,w+.59,.22,.89,iron)
  for(let k of sides){
    B(edge,k*2.75,2.15,.199,.127,.5,.15)
    oval(g,0xffd795,x+k*2.75,2.14,z+.334,.084,.187,.095,lit)
    cone(g,edge,x+k*2.75,2.36,z+.326,.137,.121,.137,iron)
  }
}
function busker(g){
  let spot=local(g,16,.153,-19.24,103),stool=0x9c532e
  cyl(spot,stool,0,.513,0,.216,.096,.216,'wood')
  for(let k of sides)for(let j of sides)rod(spot,ironbark,[k*.173,.02,j*.16],[k*.124,.49,j*.091],.026,'wood')
  let performer=figure(spot,0,-.319,.083,{shirt:0x3f7276,pants:0x735443,skin:0xbd7751,hair:0x412c21})
  for(let k of sides)performer.leg(k,[k*.181,.728,.396],[k*.21,.319,.471])
  let lid=group(spot,0,.172,.899),base=group(spot,0,.066,.899)
  for(let [m,h] of [[lid,.049],[base,.117]]){
    for(let k of [-1,1]){
      cyl(m,0x392f24,k*.409,0,.184,.202,h,.202,'wood')
      cyl(m,0x6d2627,k*.409,h*.24,.184,.188,h*.69,.188,cloth)
    }
    box(m,0x493327,0,0,.184,.86,h,.409,'wood')
    box(m,0x91362c,0,h*.24,.184,.86,.69*h,.361,cloth)
    for(let j of [-1,0,1])box(m,brass,j*.36,.017,.391,.062,h+.016,.024,iron)
  }
  for(let j=0;j<15;j++)cyl(spot,j%2?brass:steel,r(-.39,.45),.157,r(.652,.814),.016,.004,.016,iron)
  let uke=group(spot,-.137,.237,.747)
  for(let i of [0,.148]){
    let d=i?.115:.153
    oval(uke,0xa35423,i,0,0,d,.048,.131,'wood')
    oval(uke,0xe1aa63,i,.027,0,d,.028,.131,'wood')
  }
  cyl(uke,tar,.081,.056,0,.044,.007,.044)
  ring(uke,cream,.081,.062,0,.05,.05,.061,'base',[PI*.5,0,0])
  box(uke,0x523927,.335,.026,0,.433,.038,.063,'wood')
  box(uke,0x754029,.573,.022,0,.106,.046,.092,'wood')
  for(let j=0;j<12;j++)box(uke,steel,.21+.027*j,.048,0,.003,.009,.064,iron)
  for(let j=0;j<4;j++)rod(uke,salt,[-.041,.064,.011*j-.0165],[.596,.058,.011*j-.0165],.0011)
  animate(lid,t=>{
    let a=mod(t-40,8.4),s=ss(.32,1.86,a)-ss(6.43,7.92,a)
    lid.rotation.x=-1.84*s
    let h=sin(s*1.64),b=ss(1.92,3.24,a)-ss(5.24,6.25,a)
    performer.arm(-1,[-.29,1.031,.21],[-.183,.909+.15*b,.411-.042*b])
    performer.arm(1,[.385,1.035,.231],[.246,.913+.129*b,.402])
    performer.head.rotation.x=.323*(1-b);performer.head.rotation.y=-.1+.17*sin(a)
    uke.position.set(-.137,.212+.554*b,1.112-.669*b);uke.rotation.set(b*1.25,-b*.338,b*.055)
  })
}
function lunch(g,x,z,occupied=true){
  cyl(g,ironbark,x,.792,z,.492,.062,.492,'wood')
  cyl(g,0xb67743,x,.831,z,.485,.025,.485,'wood')
  cyl(g,teal,x,.408,z,.048,.76,.048,iron)
  cyl(g,teal,x,.044,z,.311,.069,.311,iron)
  for(let k of sides){
    let xx=x+k*.711
    box(g,0x9f6434,xx,.444,z,.429,.043,.417,'wood')
    for(let a of sides)for(let b of sides)rod(g,teal,[xx+a*.209,.025,z+b*.181],[xx+a*.169,.466,z+b*.18],.023,iron)
    for(let a of sides)rod(g,teal,[xx+k*.181,.43,z+a*.183],[xx+k*.237,.929,z+a*.181],.022,iron)
    for(let j=0;j<3;j++)box(g,0xa06939,xx+k*.227,.679+.087*j,z,.029,.064,.432,'wood')
    cyl(g,salt,x+.273*k,.86,z,.121,.024,.121)
    if(!occupied)continue
    cyl(g,salt,x+.161*k,.912,z+.229,.048,.117,.048)
    cyl(g,ironbark,x+.161*k,.972,z+.229,.042,.009,.042)
    let C=pick([coral,0xeeae42,0x317378,0xd7d1aa]),skin=pick([0x7a4126,0xcc8962,0xf7c191])
    oval(g,C,xx,.801,z,.163,.329,.206,cloth)
    oval(g,skin,xx,1.21,z,.133,.179,.123)
    oval(g,ironbark,xx+.029*k,1.284,z,.147,.122,.139)
    for(let j of sides){
      path(g,skin,[[xx,1.01,z+j*.204],[xx-k*.151,.818,z+j*.279],[xx-k*.366,.916,z+j*.163]],.053)
      path(g,dark,[[xx,.512,z+j*.112],[xx-k*.294,.45,z+j*.108],[xx-k*.354,.066,z+j*.11]],.083)
    }
  }
}
// Sulphur-crested pair. Opposing head arcs pull the same chip up from the table.
function squabble(g){
  let f=local(g,26,.848,2.84,85),chip=group(f)
  box(chip,0xf4b846,0,0,0,.121,.013,.017)
  for(let k of sides){
    let parrot=group(f,k*.212,.041,0)
    parrot.rotation.y=-k*1.57
    oval(parrot,white,0,.116,0,.089,.138,.091,'base',[.75,0,0])
    for(let j of sides){
      egg(parrot,0xe8e6db,.075*j,.107,-.029,.042,.078,.152,'base',[.571,0,0])
      rod(parrot,0x6c6257,[.039*j,.079,0],[.039*j,.001,0],.012)
      for(let a of [-1,0,1])rod(parrot,tar,[.039*j,.001,0],[.039*j+a*.021,-.023,.039-.006*abs(a)],.005)
    }
    for(let i=-3;i<=3;i++)egg(parrot,i%2?0xfff4ca:0xf8f7f0,i*.012,.061,-.177,.014,.023,.123,'base',[.51,i*.061,0])
    let head=group(parrot,0,.211,.065)
    egg(head,salt,0,.019,0,.064,.077,.064)
    for(let j of sides){
      egg(head,0x91a3a8,j*.057,.031,.017,.009,.014,.014)
      egg(head,0x20231c,j*.063,.031,.017,.007,.009,.009)
      egg(head,white,j*.068,.033,.019,.002,.002,.002)
    }
    egg(head,0x373836,0,.011,.061,.027,.031,.03)
    egg(head,0x292b2b,0,-.009,.075,.017,.022,.019,'base',[.43,0,0])
    let crest=group(head,0,.071,-.015)
    for(let j=-3;j<=3;j++)egg(crest,j%2?0xffcf2c:0xffe163,j*.006,.029,-.036,.008,.061,.009,'base',[-.61-.109*j,0,j*.049])
    animate(head,t=>{
      let tug=.5+.5*sin(t*4.1),d=k===1?tug:1-tug
      head.position.set(0,.124+.076*d,.121-.021*d)
      head.rotation.x=1.03-.48*d;crest.rotation.x=-.6+.96*d
      chip.position.set(.014*(tug-.5),.121,.002)
      chip.rotation.z=1.05*(tug-.5);parrot.rotation.x=.243*(1-d)
    })
  }
}
function quay(p){
  let g=group(p,QX,QY,QZ),near=local(g,0,0,0,401)
  box(g,0x9e7f62,112,-4.28,-15.3,327,8.12,41,'brick')
  box(g,0xd8bd98,112,-.169,-15.3,328,.339,41,'base')
  box(g,0x726459,112,-1.97,5.51,328,3.88,.79,'brick')
  box(g,0x575051,112,.018,-12.61,328,.112,7.26,'asphalt')
  box(g,0xb9a288,112,.074,-19.81,328,.155,6.97)
  box(g,0xc5b59d,112,.075,-6.97,328,.164,4.04)
  for(let j=-14;j<88;j++)box(near,salt,j*3.12,.08,-12.6,1.02,.012,.108)
  for(let i=-8;i<49;i++){
    let x=i*5.54
    cyl(g,tar,x,-1.12,5.83,.254,4.6,.254,'wood')
    cyl(g,0xd2bea5,x,1.23,5.83,.266,.27,.266)
    for(let y of [.56,.96])rod(g,0x485252,[x,y,5.68],[x+5.53,y,5.68],.046,iron)
    if(i%6===0)box(g,0xfcb866,x,1.48,5.83,.231,.273,.231,lit)
    if(i<16&&i>-8)for(let j=0;j<48;j++){
      let a=r(-.1,PI+.1)
      rock(near,pick([0x8e8774,0xcab395,0x747369]),x+.27*cos(a),r(-3.67,-2.91),5.83+.28*sin(a),.06,.062,.051,'wet')
    }
  }
  for(let j=-8;j<=39;j++){
    if(j===7||j===15||j===31||j===-6)continue
    brasserie(j<14?near:g,j*6.46,-22.09,j)
  }
  for(let i=-3;i<=14;i++){
    let x=10.65+i*14.61,z=-16.98
    box(near,0x665247,x,.188,z,1.45,.117,1.18)
    gums(near,x,.22,z,r(6.9,10.91),i<5?8:4,i%3===0||i===1)
    cyl(g,teal,x+1.01,2.27,z,.071,4.27,.071,iron)
    cyl(g,teal,x+1.01,.58,z,.16,.99,.16,iron)
    oval(g,0xffdda3,x+1.01,4.61,z,.23,.34,.23,lit)
    cone(g,teal,x+1.01,5.005,z,.317,.247,.317,iron)
    if((i%3===0||i===1)&&i<4)for(let j=0;j<230;j++){
      let a=r(0,TAU),d=r(.66,4.3),zz=z+sin(a)*d
      oval(near,pick([0x7550a1,0xbe89dc,0xc4a9e2]),x+cos(a)*d,zz< -16.28?.163:.083,zz,.043,.007,.023,cloth)
    }
  }
  for(let i=0;i<62;i++){
    let x=r(-42,192),z=pick([r(-21.55,-19.1),r(-17.94,-17.22),r(-8.21,-7.99)])
    if(x>8&&x<27)continue
    person(near,x,.15,z,r(.88,1.079),undefined,undefined,sign()*1.57)
  }
  for(let j=0;j<235;j++)box(near,0x837764,j*.56-27,.1511,-19.26,.009,.016,5.82)
  let bus=group(g)
  box(bus,0x317d9d,0,1.34,0,11.97,1.32,2.44,iron)
  box(bus,0x1e4455,0,2.38,0,11.88,1.19,2.43,iron)
  box(bus,salt,0,3.08,0,12,.224,2.49,iron)
  box(bus,0x407f9e,-.24,3.34,0,8.12,.36,2.23,iron)
  for(let k of sides){
    for(let i=-5;i<=5;i++)box(bus,salt,i*1.138,2.27,k*1.23,.074,1.39,.096)
    box(bus,salt,0,1.56,k*1.23,12.02,.42,.076)
    for(let s of sides){
      cyl(bus,tar,s*3.96,.63,k*1.21,.546,.304,.546,'base',[PI*.5,0,0])
      cyl(bus,steel,s*3.96,.63,k*1.36,.31,.057,.31,iron,[PI*.5,0,0])
      box(bus,gold,k*6,.87,s*.86,.08,.19,.356,lit)
    }
    for(let x of [-2.63,4.93])box(bus,dark,x,1.56,k*1.311,1.14,2.27,.041)
  }
  box(bus,0x172d34,-5.968,2.237,0,.072,1.47,2.33,iron)
  box(bus,0x4a7482,-6.011,2.121,0,.069,1.087,2.263,glass)
  box(bus,0x19292b,-6.061,2.148,0,.042,1.187,.062)
  box(bus,0x132025,-6.023,2.887,0,.057,.25,2.03)
  for(let i=0;i<19;i++)box(bus,0xfbb948,-6.069,2.9,i*.071-.65,.027,i%3?.064:.111,.036,lit)
  for(let k of sides){
    box(bus,0x152530,-6.036,.883,k*.87,.027,.339,.43)
    box(bus,salt,-6.061,.89,k*.876,.049,.176,.335,lit)
    box(bus,tar,-5.814,2.27,k*1.414,.187,.323,.169)
    rod(bus,steel,[-5.697,2.49,k*1.19],[-5.827,2.45,k*1.441],.025)
    rod(bus,tar,[-6.057,1.69,.46*k],[-6.057,2.03,.73*k],.016)
    box(bus,0xc5c2ab,0,1.08,1.229*k,11.25,.084,.079)
  }
  box(bus,0x14242a,-6.028,.763,0,.047,.356,1.119)
  for(let j=0;j<4;j++)box(bus,0x809599,-6.072,.683+.064*j,0,.025,.026,.963,iron)
  box(bus,0xdecf9a,-6.058,.461,0,.038,.135,.48)
  box(bus,0x144263,0,.535,0,11.66,.375,2.37)
  animate(bus,t=>bus.position.set(101+115*sin((t-5.83)*.094),0,-11.21))
  for(let j=0;j<12;j++){
    let x=14+j*3
    lunch(near,x,2.84,x!==26)
    if(j%2===0){
      cyl(g,teal,x+1,1.74,.48,.049,3.48,.049)
      cyl(g,teal,x+1,1.49,4.79,.052,2.98,.052)
    }
    for(let k=0;k<9;k++)box(near,k%2?0xe5d7bb:0xb33a29,x+k*.334-1.32,3.223,2.66,.34,.083,4.66,cloth,[.126,0,0])
    for(let k=0;k<9;k++)box(near,k%2?0xe5d7bb:0xb33a29,x+k*.334-1.32,2.79,4.92,.34,.323,.081,cloth)
  }
  for(let x of [-25,-13,19,47,85,112,156]){
    let z=x===19?-5.14:2.91
    if(x===19||x===47)continue
    gums(near,x,.18,z,r(4.98,7.5),7,x===-13)
  }
  for(let i=0;i<5;i++){
    let x=64+37*i
    box(g,0x6a5137,x,-.79,27,12,.76,46,'wood')
    for(let j=0;j<=7;j++){
      let z=6+j*6.13
      for(let k of sides)cyl(g,ironbark,x+k*5.63,-2.12,z,.225,5.49,.225,'wood')
      box(g,teal,x,1.86,z,11.53,.18,.16,iron)
    }
    for(let k of sides)box(g,0x739089,x+k*2.82,2.32,27,5.96,.18,45,iron,[0,0,-k*.186])
  }
  busker(near);squabble(near)
}

function gapRoad(p){
  let dirt=group(local(p,0,9,1450,1550),0,-9,-1450),road=(z,dx=0)=>[roadX(z)+dx,height(roadX(z),z)+.132,z]
  surface(p,211,143,(u,v,i,j)=>{
    let x=mix(-372,301,u),z=mix(990,1430,v),[h,f]=redRock(x,z),n=noise(x*.062,z*.057),
      b=ss(0,6,min(i,211-i,j,143-j)),y=height(x,z)-1.18+1.28*b,
      ochre=hue(0xaf3920,0xe8672c,.28+n*.48+noise(x*.41,z*.47)*.27),
      worn=ss(.08,.94,f)*.84,dark=hue(ochre,0x64241b,worn)
    y+=ss(1,12,h)*(.75*sin(.73*x+.26*z)+n*2)
    return [x,y,z,h<1?color(x,z,y):dark]
  },coral,'terrain')
  for(let j=0;j<1620;j++){
    let a=r(-PI,PI),d=r(.852,1.149),x=304*cos(a)*d-39,z=1210+sin(a)*163*d+35*cos(a),h=height(x,z),rr=r(.27,3.6)
    if(redRock(x,z)[0]>48)continue
    rock(dirt,pick([0xaa4023,0xa84a29,0x723721,0xcc622d]),x,h,z,rr*.98,rr*r(.44,1.2),rr,'terrain',[r(-.3,.35),r(0,PI),r(-.3,.4)])
  }
  surface(p,20,446,(u,v,i)=>{
    let z=830+v*1214,n=noise(z*.26,i),w=(u-.5)*11.21
    return [...road(z,w+.26*(n-.5)),i===0||i===20?0xaf582d:[4,8,12,16].includes(i)?0x9f512e:hue(0xca7640,0xf1ae66,n)]
  },ochre,'sand')
  let pad=local(p,300,12,1480,530)
  for(let i=0;i<13500;i++){
    let z=r(614,2026),x=r(-.396*z,.396*z),s=r(.2,.83),h=height(x,z)
    if(abs(x-roadX(z))<6.6||redRock(x,z)[0]>3.4||x>281&&x<329&&abs(z-1490)<20)continue
    if(i%47===0)gums(dirt,x,h,z,r(3.35,6.11),3)
    else if(i%36===0){
      let h0=r(.95,3.05)
      for(let j=0;j<5;j++){
        let a=j*1.268,w=r(.18,.34)
        oval(dirt,pick([0x96371e,0xb14322,0x95321f]),x+.254*cos(a),h+h0*.21,z+.23*sin(a),w,h0*r(.44,.83),w,'terrain',[r(-.14,.13),0,r(-.19,.13)])
      }
    }else{
      let c=pick([0x9e873b,0xb59143,0xb39552,0x807330,0x807a41,0x8d8534])
      rock(dirt,c,x,h+.088,z,s,s*.56,s,'leaf')
      if(abs(x-300)<115&&abs(z-1480)<208)for(let j=0;j<38;j++){
        let a=j*2.399,t=r(.21,1.07),y=r(.45,1.07)
        surface(pad,1,1,(u,v)=>[x-300+s*(.094+t*v)*cos(a+u*.12),h-12+s*v*y,z-1480+s*(.094+t*v)*sin(a+u*.12),v?0xf1c06e:0x69562c],c,'leaf')
      }
    }
  }
  // Articulated cattle transport. Each trailer follows its own point on the road.
  const zAt=t=>1440+497*sin((t-47)*.039)
  for(let j=0;j<4;j++){
    let cab=!j,g=group(dirt),L=cab?6.8:12.47
    box(g,tar,0,.84,0,2.42,.31,L)
    for(let k of sides)for(let dz of [-.38,-.25,.38]){
      cyl(g,tar,k*1.07,.518,dz*L,.498,.44,.498,'base',[0,0,PI/2])
      cyl(g,steel,k*1.307,.518,dz*L,.273,.097,.273,iron,[0,0,PI/2])
    }
    if(cab){
      box(g,coral,0,1.93,1.16,2.43,1.84,3.79,iron)
      box(g,0x264044,0,2.85,.79,2.49,1.11,2.68,iron)
      box(g,0xedc69b,0,3.49,.82,2.58,.21,2.87)
      box(g,0x869498,0,1.64,3.11,2.12,1.19,.22,iron)
      box(g,tar,0,1.56,3.25,1.59,.97,.22,iron)
      for(let j=-4;j<=4;j++)box(g,steel,0,1.58+j*.097,3.41,1.48,.047,.077,iron)
      for(let k of sides){
        cyl(g,steel,k*1.223,2.41,-.708,.119,3.6,.119,iron)
        box(g,WARM,k*.919,1.54,3.277,.332,.226,.13,lit)
        for(let z of [-.42,2.02])box(g,coral,k*1.22,2.842,z,.144,1.19,.137,iron)
      }
      for(let j=0;j<3;j++)box(g,steel,0,.87+j*.205,3.54,2.49,.106,.106,iron)
    }else{
      box(g,0x564033,0,2.22,0,2.36,2.36,L-.5)
      box(g,0xdbc698,0,3.47,0,2.56,.174,L-.2,iron)
      for(let k of sides){
        for(let n=0;n<8;n++)box(g,n%4?0xbebfb3:0x907256,k*1.206,1.34+n*.269,0,.121,.127,L-.26,iron)
        for(let n=0;n<=10;n++)box(g,steel,k*1.269,2.14,n*1.19-5.95,.134,2.36,.113,iron)
      }
      box(g,steel,0,1.11,L*.5,1.2,.191,1.48,iron)
    }
    animate(g,t=>{
      let z=zAt(t)-(j?10+(j-1)*12.87:0)
      g.position.set(...road(z));g.rotation.set(-Math.atan2(road(z+3)[1]-road(z-3)[1],6),Math.atan2(roadX(z+3)-roadX(z-3),6),0,'YXZ')
    })
  }
  for(let i=0;i<14;i++){
    let dust=group(dirt),lag=.46*i+.52
    for(let j=0;j<9;j++){
      let s=r(.35,.84)+i*.214
      oval(dust,0xe6a269,r(-1,1)*s,r(.12,1.41)*s,r(-4,4),s*1.84,s,s*3.61,mist)
    }
    animate(dust,t=>{
      let z=zAt(t-lag)-39,fade=.16+.84*(1-ss(9,14,i))
      dust.position.set(roadX(z)-lag*1.03,road(z)[1]+.19*i,z)
      dust.scale.setScalar(fade)
    })
  }
}
function roos(p){
  for(let i=0;i<6;i++){
    let z=1467+i*4.8,x=roadX(z)-r(10,15.5),g=local(p,x,height(x,z),z,242),size=i%4===1?.71:r(.91,1.04),fur=pick([0xa05b34,0x9b5e43,0xbb683c]),body=group(g)
    g.scale.setScalar(size);g.rotation.y=1.07+.1*i
    egg(body,fur,0,.857,.041,.199,.389,.233,'base',[.57,0,0])
    egg(body,0xdfaf7c,0,.886,.199,.116,.32,.094,'base',[.49,0,0])
    egg(body,fur,0,1.174,.199,.107,.233,.123,'base',[.28,0,0])
    let head=group(body,0,1.399,.237)
    egg(head,fur,0,0,0,.103,.109,.127)
    egg(head,0xc17f52,0,-.026,.139,.072,.058,.105)
    egg(head,0x292622,0,-.009,.221,.057,.037,.044)
    for(let k of sides){
      egg(head,dark,k*.086,.02,.074,.015,.021,.018)
      egg(head,white,k*.098,.024,.076,.004,.005,.005)
      let ear=group(head,.05*k,.07,-.018)
      egg(ear,fur,0,.113,0,.046,.137,.026)
      egg(ear,0x874930,0,.124,.021,.026,.097,.013)
      animate(ear,t=>{
        let b=ss(45.91+.19*i+.13*k,46.29+.19*i+.13*k,t)-ss(51,52,t)
        ear.rotation.set(-.71+.83*b,.38*k+.095*sin(t*3+i),k*(-.51+.35*b))
      })
      egg(body,fur,.139*k,.581,-.007,.11,.267,.147,'base',[.18,0,0])
      rod(body,fur,[k*.136,.531,.073],[k*.131,.159,-.193],.059)
      rod(body,0x99512b,[k*.131,.159,-.193],[k*.133,.053,.038],.038)
      egg(body,0x543522,k*.131,.043,.096,.051,.044,.181)
      path(body,fur,[[k*.134,1.07,.192],[k*.181,.891,.149],[k*.114,.837,.31]],.045)
      egg(body,0x4a3124,k*.11,.813,.31,.042,.073,.041)
    }
    surface(body,12,21,(u,t)=>{let a=u*TAU,w=.115*(1-t)+.021;return [cos(a)*w,.061+.61*((1-t)**2)+w*sin(a),-.071-1.13*t]},fur)
    animate(g,t=>{
      let progress=ss(48+i*.329,53+i*.329,t),phase=progress*4,h=.45*abs(sin(PI*phase)),a=x-6.7*progress,b=z-3.7*progress
      g.position.set(a,height(a,b)+h,b);g.rotation.y=1.07+.1*i+PI*ss(47.49,48+.29*i,t)
      body.rotation.x=.135*h;head.rotation.y=-.28*sin(t*.79+i)
    })
  }
}
function station(p){
  let x=298,z=1490,y=height(x,z),g=group(p,x,y,z)
  // Open lattice wind pump with tail vane and a rusted stock tank.
  for(let i=0;i<4;i++){
    let a=i*PI*.5,c=cos(a),s=sin(a)
    rod(g,steelBlue,[c*2,-2,s*2],[c*.43,11,s*.43],.083,iron)
    for(let j=0;j<7;j++){
      let w=1.81-j*.198
      rod(g,steel,[c*w,j*1.52,s*w],[-s*(w-.195),(j+1)*1.52,c*(w-.195)],.046,iron)
      rod(g,steel,[c*w,j*1.52,s*w],[-s*w,j*1.52,c*w],.054,iron)
    }
  }
  let spin=group(g,0,11.3,1.09)
  cyl(g,steel,0,11.3,0,.221,2.35,.221,iron,[PI*.5,0,0])
  for(let k of sides)rod(g,steel,[0,11.3,-.08],[0,11.3+.65*k,-3.3],.051,iron)
  surface(g,1,1,(s,t)=>[0,11.3+(s-.5)*(.64+t*.98),-1.79-t*1.64],0xb97a50,iron)
  ring(spin,steel,0,0,0,1.73,1.73,.39,iron)
  for(let i=0;i<18;i++){
    let a=i*TAU/18
    surface(spin,1,2,(u,v)=>{let d=mix(.62,2.36,v),b=a+u*(.15+.14*v);return [d*cos(b),d*sin(b),.28*u]},i%5?0xc2b594:0x8b5636,iron)
    rod(spin,steel,[0,0,0],[1.78*cos(a),1.78*sin(a),0],.027,iron)
  }
  animate(spin,t=>spin.rotation.z=1.07*t)
  cyl(g,0x887466,-3.7,.43,0,2.16,3.75,2.16,iron)
  for(let j=0;j<17;j++)cyl(g,steel,-3.7,.16+.131*j,0,2.19,.052,2.19,iron)
  cone(g,ironbark,-3.7,2.64,0,2.21,.84,2.21,iron)
  let fire=group(g,-5.42,height(x-5.42,z+4.2)-y,4.2)
  for(let i=0;i<13;i++){
    let a=i*TAU/13
    rock(fire,0x554335,.53*cos(a),.081,.53*sin(a),.157,.147,.134)
    rod(fire,ironbark,[.463*cos(a),.084,.463*sin(a)],[.1*cos(a),.36,.1*sin(a)],.067)
  }
  let flames=group(fire)
  for(let i=0;i<17;i++)oval(flames,i%3?0xf58326:0xfecc52,r(-.22,.22),.379,r(-.22,.22),.073,r(.094,.33),.082,lit)
  animate(flames,t=>flames.scale.y=.98+.09*sin(t*16)+.06*cos(t*7.6))
  person(fire,-1.74,0,0,1,coral,undefined,1.57)
  for(let i=-30;i<=32;i++){
    let x0=-14,z0=i*3.98
    rod(g,ironbark,[x0,height(x+x0,z+z0)-y-.31,z0],[x0,height(x+x0,z+z0)-y+1.26,z0],.076,'wood')
    for(let j=1;j<=3;j++)rod(g,steel,[x0,height(x+x0,z+z0)-y+.32*j,z0],[x0,height(x+x0,z+z0+3.98)-y+.32*j,z0+3.98],.019,iron)
  }
}

// A launch turning away from the observer leaves an arc of aerated water.
function launch(p){
  let g=group(p),channel=group(p)
  hull(g,6.24,2.31,1.35,salt)
  box(g,0x416767,0,1.057,.91,1.84,.59,1.74,iron)
  box(g,salt,0,1.42,.83,1.917,.153,1.983)
  box(g,0x243b42,0,1.681,1.03,1.75,.39,1.457,iron)
  box(g,salt,0,1.93,.971,1.85,.122,1.58)
  box(g,0x343b3b,0,.684,-2.846,.513,.797,.463,iron)
  for(let k of sides){
    box(g,salt,k*.67,1.066,-.73,.38,.317,1.96)
    box(g,0xc67243,k*.67,1.243,-.73,.38,.086,1.96,'wood')
    rod(g,steel,[k*.86,1.094,-1.3],[k*.86,2.31,-1.16],.036,iron)
    person(g,k*.48,.776,-.22,.86,k>0?coral:0x4e8186,undefined,0)
  }
  box(g,0xc95733,0,2.29,-.67,2.08,.069,1.77,cloth)
  rod(g,steel,[0,1.91,.41],[0,3.49,.42],.029)
  for(let i=0;i<967;i++){
    let u=rand(),a=.026+.696*u,x=-59+61*cos(a),z=3108+69*sin(a),w=(rand()<.59?.052:.079)*u*45,
      k=sign(),d=k*(.64+w)+r(-.59,.64)*(.89+u*2.39)
    oval(channel,pick([0xdedfd7,0xb9e4e1,0x9bc0c9]),x+d*cos(a),.03+r(0,.05)-.075*u,z+d*sin(a),r(.041,.153)*(1-u),r(.009,.033),r(.24,.76)*(1-u*.61),'foam',[0,-a-k*.16,0])
  }
  for(let k of sides)surface(channel,96,16,(s,t)=>{
    let a=.026+s*.756,d=(.56+2.57*s+(t-.5)*(1.17+6.71*s))*k,h=.079+noise(a*22,17)*.066
    return [-59+(61+d)*cos(a),h,3108+(69+d)*sin(a)]
  },white,'wash')
  animate(g,t=>{
    let a=.338-(t-50.2)*.111
    g.position.set(-39+61*cos(a),.05*sin(t*1.74),3034+69*sin(a))
    g.rotation.set(-.024,atan2(61*sin(a),-69*cos(a)),.063+.027*sin(t*1.231))
    channel.position.set(g.position.x-61*cos(a),0,g.position.z-61*sin(a))
    let px=channel.position.x,pz=channel.position.z
    channel.rotation.y=-a
    channel.position.set(px+59*cos(a)+3108*sin(a),-.008,pz+59*sin(a)-3108*cos(a))
  })
  for(let i=0;i<9;i++){
    let bird=group(p),wings=[]
    egg(bird,0xf6f3db,0,0,0,.091,.096,.23)
    oval(bird,salt,0,.055,.2,.067,.071,.091)
    rod(bird,0xc0933b,[0,.033,.246],[0,.044,.36],.017)
    for(let k of sides){
      let wing=group(bird);wings.push(wing)
      surface(wing,8,4,(s,v)=>[k*(.51*s+.039),.086*sin(s*3.14),.111-.25*s*s-(1-s**3)*.215*v,s>.81?0x404442:0xd2d5d0],white)
    }
    animate(bird,t=>{
      let a=t*.161+i*1.94
      bird.position.set(-110+49*cos(a)+i*11,14+i*4.1+4*sin(a*2),2968+60*sin(a)+i*11)
      bird.rotation.y=-a;bird.rotation.z=-.13*cos(a)
      let d=.51*sin(t*7.12+i)*ss(.1,.8,sin(t*1.71+i))+.14
      wings[0].rotation.z=-d;wings[1].rotation.z=d
    })
  }
}
function localDressing(p){
  let g=local(p,QX,QY,QZ,145)
  for(let x of [9.13,21.72,30.86,44.3]){
    let z=-19.55
    for(let k of sides){
      let px=x+k*.33
      cyl(g,0x9b5030,px,.422,z,.244,.527,.244)
      cyl(g,0xd88a5a,px,.688,z,.28,.083,.28)
      cyl(g,ironbark,px,.731,z,.226,.012,.226)
      for(let j=0;j<45;j++){
        let a=j*2.4,s=r(.176,.381),h=r(.14,.532),c=pick([0x486343,0x728750,0x657641])
        surface(g,1,4,(u,t)=>[px+cos(a+.21*u)*s*t,.71+h*sin(t*1.81),z+sin(a+.21*u)*s*t],c,'leaf')
      }
    }
  }
  for(let j=0;j<19;j++){
    let x=1.74+j*3.44,z=-21.19
    if(abs(x-16)<2)continue
    for(let k of sides)rod(g,ironbark,[x+k*.47,2.52,z],[x+k*.47,2.04,z+.46],.021,iron)
    box(g,0xbd6e49,x,2.026,z+.411,.92,.237,.294,'wood')
    for(let k=0;k<16;k++){
      let a=r(-.48,.48)
      oval(g,pick([0x3b583c,0x617443,0x2f5839]),x+a,2.18,z+.45,.094,.117,.121,'leaf')
      oval(g,pick([0xdd5851,0xf1bb4c,0xf69684]),x+a,2.27,z+.517,.037,.051,.045)
    }
  }
  for(let i=0;i<6;i++){
    let x=14+i*12.89
    let low=0x254d41
    rod(g,low,[x,3.13,-21.91],[x,3.16,-19.11],.042,iron)
    box(g,i%2?low:0x85392b,x,2.63,-19.75,.09,.53,1.17,'wood')
    for(let j of sides){
      box(g,brass,x,2.63+j*.26,-19.75,.107,.034,1.18,iron)
      oval(g,salt,x+j*.053,2.63,-19.69,.017,.108,.23)
      oval(g,brass,x+j*.077,2.64,-19.86,.012,.044,.041)
      for(let k of sides)rod(g,salt,[x+j*.054,2.63,-19.52],[x+j*.054,2.63+k*.094,-19.36],.028)
    }
  }
  // A strand of exposed lamps hangs from the street side of the café roof.
  for(let i=0;i<6;i++){
    let x=15+i*6
    curve(g,tar,12,t=>[x+t*6,2.87-.29*sin(PI*t),4.83],.011)
    for(let j=1;j<12;j++){
      let s=j*.5,y=2.87-.29*sin(j/12*PI)
      cyl(g,tar,x+s,y-.038,4.83,.033,.089,.033)
      egg(g,0xffc869,x+s,y-.121,4.83,.049,.064,.049,lit)
    }
  }
  // Serving plates, jars, chopped herbs and towels break up the preparation surface.
  for(let x of [-2.5,1.22,3.15]){
    let z=-1.866
    for(let j=0;j<6;j++){
      cyl(g,j%2?0xf8efe0:0xe5dfcf,x,1.068+.024*j,z,.112,.021,.112)
      ring(g,teal,x,1.081+.024*j,z,.104,.104,.029,'base',[PI*.5,0,0])
    }
  }
  for(let x of [1.57,-2.01]){
    let z=-2.09
    box(g,0xeee0be,x,1.08,z,.37,.035,.24,cloth)
    for(let j=0;j<6;j++)box(g,j%2?0x4e8491:salt,x-.142+j*.021,1.099,z,.019,.009,.24,cloth)
  }
  for(let k of sides){
    let J=k*3.28
    cyl(g,0x2a695f,J,1.186,-1.531,.106,.241,.106)
    for(let j=0;j<20;j++){
      let a=j*2.4
      rod(g,0x615838,[J,1.25,-1.53],[J+.143*cos(a),1.49,-1.53+.143*sin(a)],.01)
      oval(g,0x618646,J+.094*cos(a),1.456,-1.53+.094*sin(a),.039,.071,.054,'leaf')
    }
  }
}

function stores(p){
  let g=group(p,83,2.73,2780),sandstone=0xc49d79
  // Wharf stores. Separating walls rise through the paired slate roof pitches.
  for(let j=-2;j<=2;j++){
    let x=j*11.39
    box(g,sandstone,x,7.2,0,11.34,14.4,23.19,'brick')
    for(let k of sides){
      box(g,0x546969,x+k*2.81,15.64,0,6.496,.37,24.41,iron,[0,0,-k*.447])
      box(g,0xd6b993,x+k*5.45,7.48,11.77,.57,14.96,.95,'brick')
      surface(g,4,1,(u,v)=>[x-5.7+u*11.4,14.31+v*(1-abs(2*u-1))*2.63,11.71*k],sandstone,'brick')
      for(let level=0;level<3;level++)for(let i=-1;i<=1;i++){
        let xx=x+3.42*i,y=level*4.22+2.96
        box(g,0x1d3438,xx,y,k*11.65,2.29,3.05,.19)
        box(g,level===1&&i===0?0xfbd18d:0x688388,xx,y-.07,k*11.79,1.88,2.65,.152,level===1&&i===0?lit:iron)
        box(g,dark,xx,y,k*11.9,.109,2.65,.104)
        for(let q of sides){
          box(g,dark,xx,y+.429*q,k*11.92,2.06,.081,.143)
          box(g,0xe3bd8b,xx,y+1.56*q,k*11.77,2.63,.27,.54)
        }
      }
      for(let level=0;level<3;level++)
        box(g,0xe4c49b,x,4.36+level*4.69,k*11.66,11.33,.266,1.24)
    }
  }
  box(g,0xbe906c,23,17.13,4,7.57,13.46,8.57,'brick')
  box(g,0xf0c693,23,23.69,4,8.16,.65,9.06)
  for(let k of sides){
    cyl(g,0x284548,23,20.22,4+k*4.34,1.93,.26,1.93,'base',[PI*.5,0,0])
    cyl(g,0xffe5bd,23,20.22,4+k*4.49,1.69,.22,1.69,lit,[PI*.5,0,0])
    for(let j=0;j<12;j++){
      let a=j*PI/6
      box(g,tar,23+1.39*sin(a),20.22+1.39*cos(a),4+k*4.64,.096,.361,.079,'base',[0,0,-a])
    }
    path(g,tar,[[23.96,20.86,4+k*4.64],[23,20.22,4+k*4.64],[22.64,21.07,4+k*4.64]],.096)
  }
  add(g,'roof',0x346158,23,26.14,4,6.47,4.24,7.06,iron)
  cyl(g,brass,23,29.17,4,.091,3.16,.091,iron)
  for(let j=0;j<6;j++)box(g,sandstone,5.8+j*.59,.094+j*.086,62,1.42,.19+.168*j,22,'brick')
  for(let i=0;i<30;i++)person(g,-28+56*hash(i,632),0,14+14*hash(i,631),.78+.32*hash(i,82),undefined,undefined,hash(i,903)*TAU)
  for(let i=0;i<18;i++){
    let x=-28.3+i*2.83
    box(g,0xab7950,x,.34,83.95,2.56,.669,1.07,'brick')
    if(i%3===0)gums(g,x,.58,83.95,4.85,5,i%2===0)
    else for(let j=0;j<7;j++)rock(g,0x526635,x+r(-.86,.92),.894,83.95+r(-.29,.35),.44,.62,.43,'leaf')
  }
}
// Film and discovery locations share the same articulated actors.
register(6,{height,color,cut:(x,z)=>x>-355&&x<282&&z>1007&&z<1411,seaColor:0x105273,
 build(p){
   // The exposed fetch in the harbour breaks the reflected skyline into short ridges.
   let sea=mat('water')
   let fetch=new T.ShaderMaterial({uniforms,vertexShader:sea.vertexShader,side:T.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true,vertexColors:true,
      fragmentShader:sea.fragmentShader.replace('vec3 tilt=tangent*wave.x+',`
        vec2 wind=vec2(.942*w.x-.336*w.y,.336*w.x+.942*w.y);
        vec4 flurry=texture(seedTex,(wind*vec2(2.72,7.61)+tm*vec2(.378,2.61))/512.,-.96);
        vec4 fret=texture(seedTex,((wind.yx+chop.r*.75)*vec2(3.98,1.77)+tm*vec2(-1.24,.52))/512.,-1.06);
        vec2 corrugation=(.225*flurry.ga+.174*fret.rb-.1995)*vec2(.71,1.);
        wave=.846*wave+(.83+.48*chop.a)*corrugation;
        vec3 tilt=tangent*wave.x+`).replace('a=opacity;',`
        float crest=clamp(.59*flurry.r+.31*fret.g+.35*cap.a-.136,.0,1.);
        float airy=smoothstep(.58,.91,crest);
        c*=.62+.53*smoothstep(.14,.69,crest);
        c+=day*vec3(.278,.245,.203)*(airy+.11*pow(smoothstep(.45,.72,fret.b),4.))*(.31+.65*fres);
        a=opacity;`)})
   fetch.onBeforeRender=sea.onBeforeRender
   p.traverse(o=>{if(o.material===sea)o.material=fetch})
   opera(p);harbourBridge(p);boats(p)
   flush()
   const cbdGroup=group(p)
   cbd(cbdGroup);flush()
   // Reflected light from the harbour rises up the polished southwest faces.
   let glazing=new Map()
   cbdGroup.traverse(m=>{
    if(!m.isMesh||![mats.town,mats.iron].includes(m.material))return
    let src=m.material,program=glazing.get(src)
    if(!program){
     program=new T.ShaderMaterial({uniforms,vertexShader:src.vertexShader,vertexColors:true,side:T.DoubleSide,
      fragmentShader:src.fragmentShader.replace('float density=',`
       float aspectLight=clamp(dot(N,normalize(vec3(.904,.22,.312))),0.,1.);
       float brightSky=smoothstep(456.,505.,wp.y);
       float fill=day*aspectLight*(.25+.75*brightSky);
       vec3 solar=vec3(1.25,.91,.58);
       c+=fill*solar*(.053+.58*col);
       c+=.009*vec3(.77,.91,1.)*brightSky*day*(1.-aspectLight);
       c*=.74+.35*aspectLight;
       c+=vec3(.56,.39,.21)*smoothstep(650.,683.,wp.y)*day*clamp(.8+N.x,0.,1.);
       float density=`)})
     glazing.set(src,program)
    }
    m.material=program
   })
   neighbourhoods(p)
   boatShed(p)
   quay(p)
   gapRoad(p);roos(p);station(p)
   launch(p);localDressing(p)
   stores(p)
   finish()
 },
 views:{
   match:[[-84,14.6,3228],[-89,27.7,2822],42.7,49.78],
   quay:[[-109,15.7,3218],[-99,26.5,2822],43.6,49.1],
   alt:[[-56,14.1,3233],[-91,26.6,2822],41.9,51.5],
   street:[qpt(12.3,1.801,-17.38),qpt(26,1.76,-18.34),57,45],
   birds:[qpt(26.18,1.24,3.638),qpt(26,1.046,2.84),36,63],
   inside:[qpt(1.24,1.565,-3.78),qpt(.02,1.437,-1.06),57,42.12],
   macro:[qpt(.061,1.332,-1.977),qpt(0,1.111,-1.804),31,53],
   busker:[qpt(14.38,1.44,-17.29),qpt(16,1.16,-18.88),43,44.32],
   centre:[[265,95,1690],[-38,48,1210],46,47],
   road:[[277,27,1530],[326,17,1467],49,49.3],
   truck:[[360,26,1550],[358,17,1489],44,49.14],
   action:[[-141.37,3.64,3289.7],[-142.84,1.39,3281.92],42,63.61],
   back:[[68,32,2749],[-92,23,2855],53,52],
   bridge:[[-80,83,2774],[-166,65,3310],39.9,63],
   roof:[[-81,66,2882],[-34,41,2839],51,48]
 },
 keys:[
   [.98,[-226,131,3642],[-130,42,3215],51],
   [1.46,[-199,72.6,3415],[-73,41,2845],42],
   [1.82,[-178,33,3356],[-122,6,3208],50],
   [2.29,[-133,12.4,3315],[-150,5,3284],46],
   [2.86,[-130,7.65,3289],[-153,5.2,3279],46],
   [3.29,[-140.35,4.64,3290.8],[-144.12,1.45,3281.04],48],
   [3.68,[-141.37,3.64,3289.7],[-142.84,1.39,3281.92],48],
   [4.11,[-142.14,3.21,3290],[-143.27,1.24,3281],48],
   [4.55,[-110,16,3343],[-126,5,3245],52],
   [5.13,[-6,80,3525],[59,29,3310],56]
 ],
 interact:'Lift the oyster bar shutter'
})
})();
