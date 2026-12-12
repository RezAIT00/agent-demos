;(()=>{
// The counterweight house. Axes are fixed to this blade throughout the roll.
const signs=[-1,1], charcoal=0x202933, ironblue=0x405061,paint=0x34595e,seaGreen=0x17746e, ochre=0xe19834, oxide=0xad4f2b,bronze=0x91623d, nickel=0xb5bec3, warm=0xffbc59, ice=0x6de4fa
const PX=-36,PY=-19,PZ=3567,slope=.767
const world=(x,y,z)=>[x+PX,y+PY,z+PZ]
function beam(p,c,a,b,w,d,type=iron){
 const A=V(...a),B=V(...b),u=B.clone().sub(A)
 if(u.length()<1e-5)return
 box(p,c,...A.lerp(B,.5).toArray(),w,u.length(),d,type,new T.Quaternion().setFromUnitVectors(Y,u.normalize()))
}
function lattice(p,a,b,c,d,w,k=1){
 beam(p,k>0?paint:bronze,a,b,w,w)
 beam(p,k>0?ironblue:oxide,c,d,w,w)
 beam(p,k>0?ironblue:bronze,a,c,w*.5,w*.57)
 beam(p,k>0?charcoal:bronze,a,d,w*.39,w*.43)
 beam(p,k>0?charcoal:bronze,c,b,w*.39,w*.43)
}
const ring=(p,c,x,y,z,rx,ry,radius,mat=iron,n=64)=>{
 let last=[x+rx,y,z]
 for(let i=1;i<=n;i++){let a=TAU*i/n,next=[x+rx*cos(a),y+ry*sin(a),z];rod(p,c,last,next,radius,mat);last=next}
}
function cliffs(p){
 const aus=[0x883c21,0xa9502c,0x5c3628,0x9e5932,0x603f34,0xbb6f3e,0x703426,0xb26035]
 const paris=[0x574e47,0x947968,0xb3997f,0x917962,0x745945,0x6f574b,0xab8463,0x8e7961]
 const scallop=x=>.5+.5*sin(.063*x)+noise(4,x*.19)*.57
 for(let s of signs){
  let pal=s>0?aus:paris
  grid(p,100,47,(u,v)=>{
    let x=220*(u-.5),z=3370+228*v,d=3.2+4.2*noise(x*.13,z*.09)+4*noise(x*.024,z*.021)+r(0,1.6)
    return [x,s*(69-d),z,pal[floor((x+z)*.073+3*noise(x*.063,z*.044))&7]]
  },white,stone)
  grid(p,134,24,(u,v)=>{
    let x=226*(u-.5),y=60+54*v+2.84*sin(.074*x)+scallop(x)*2.3
    let z=sqrt(3600*3600-x*x)+2.6*noise(x*.071,y*.076)+r(-.6,1.1)-v**2*6
    return [x,y*s,z,pal[floor(v*8+noise(x*.053,v*2))&7]]
  },white,stone)
  for(let j=0;j<1160;j++){
    let x=r(-109,109),z=r(3377,3600),w=r(.38,6.4)
    rock(p,pick(pal),x,s*(63+r(-1,3)),z,w*1.6,w*r(.36,1.11),w*1.54,stone,[r(-.23,.18),r(-1.3,1.42),r(-.18,.19)])
  }
  for(let j=0;j<510;j++){
    let x=r(-107,109),w=r(.36,3.96),y=58.71+scallop(x)*1.76+r(-.86,9.56)
    rock(p,pick(pal),x,s*y,3599+r(-1.6,.87),w*1.87,w*r(.42,1.42),w,stone,[r(-.27,.25),r(-1,1),r(-.22,.23)])
  }
  for(let j=0;j<1480;j++){
    let y=r(-63,63),z=r(3377,3600),w=r(.7,7.4)
    rock(p,pick(y>0?aus:paris),s*(105-7.3*noise(z*.04,y*.09)),y,z,w,w*r(.71,1.37),w*1.52,stone,[.31,r(-1,1),r(-.57,.5)])
  }
 }
 // Deeper pilots and wet access galleries enrich the view through the bearing trusses.
 for(let side of signs)for(let j=0;j<4;j++){
  let z=3392+j*47,x=side*(84+.42*j)
  for(let k of signs)box(p,paint,x+side*k*3,-.3,z,1.24,123,2.21,iron)
  for(let i=-6;i<6;i++){
   lattice(p,[x-3,10*i,z],[x-3,10*(i+1),z],[x+3,10*i,z],[x+3,(i+1)*10,z],.63)
   if(i%3===0)box(p,i===-3?ice:warm,x,10*i,z+1.18,1.78,.23,.24,lit)
  }
 }
 for(let side of signs)for(let y of [-37,9,35]){
  let x=side*83
  box(p,ironblue,x,y,3490,11,.63,180,iron)
  for(let k of signs){
   for(let j=0;j<58;j++){
    let z=3402+3.08*j
    box(p,ochre,x+4.9*k,y+.77,z,.132,1.56,.132,iron)
    if(j%5===0)box(p,warm,x+4.9*k,y+.62,z,.24,.27,.24,lit)
   }
   box(p,ochre,x+4.9*k,y+1.55,3490,.102,.11,180,iron)
  }
 }
}
// The eye is an inhabited instrument. Its entrance pupil takes the angle to
// the actual centre of the moving world, with a short-focus condenser behind.
function eye(p){
 const q=group(p,0,2,3444),rise=t=>1-t*t
 for(let side of signs){
  for(let i=0;i<40;i++){
   let t=i/20-1,u=t+.05
   let node=(v,j,k)=>[79*v,side*((j?41:32)*rise(v)+j*5.4),k*5.08]
   for(let k of signs){
    let a=node(t,0,k),b=node(u,0,k),c=node(t,1,k),d=node(u,1,k)
    lattice(q,a,b,c,d,1.12,side)
    for(let l of [0,1]){
     let pt=node(t,l,k)
     rod(q,side>0?ironblue:oxide,pt,node(u,l,-k),.214,iron)
     if(k<0)rod(q,charcoal,pt,node(t,l,-k),.47,iron)
     if(k>0){
      box(q,side>0?paint:bronze,pt[0],pt[1],pt[2]+.56,1.59,1.46,.16,iron)
      for(let sx of signs)for(let sy of signs)add(q,'e',nickel,pt[0]+sx*.48,pt[1]+sy*.46,pt[2]+.673,.081,.081,.076,iron)
     }
    }
    if(side===1){
     rod(q,nickel,c,[c[0],54,c[2]],.084,iron)
     if(k>0&&i%2===0)box(q,warm,c[0],53,c[2],.32,.92,.32,lit)
    }
   }
   rod(q,side>0?ice:warm,node(t,0,1),node(u,0,1),.096,lit)
   if(i%2===0){
     let [x,y,z]=node(t,1,1)
     add(q,'e',side>0?ice:warm,x,y,z+1.04,.26,.26,.26,lit)
   }
  }
 }
 box(q,ironblue,0,53.91,0,184,1.68,12.4,iron)
 for(let side of signs){
   for(let k of signs)for(let i=0;i<18;i++){
    let foot=(n,l)=>[side*(8+58*(n/18)**1.29+10*l),-53+46*n/18,k*6.34]
    lattice(q,foot(i,0),foot(i+1,0),foot(i,1),foot(i+1,1),.65,-1)
    rod(q,bronze,foot(i,0),foot(i,1),.32,iron)
    if(k===1)rod(q,warm,foot(i,0),foot(i+1,0),.061,lit)
   }
 }
 // A ribbed copper lens housing, shutter vanes and two banks of furnace glass.
 for(let [rad,w,z,c] of [[32,1.3,-44,charcoal],[30,.54,-42,bronze],[27,.73,-41,paint],[23,.55,-42,bronze],[16,.72,-39,charcoal],[15,.2,-38.6,warm]])ring(q,c,0,0,z,rad,rad,w,rad===15?lit:iron,90)
 for(let i=0;i<92;i++){
   let a=i*TAU/92,pt=(r,k=0,z=-43)=>[r*cos(a+k),r*sin(a+k),z]
   beam(q,i%2?0x423a33:0x524333,pt(16),pt(32,.18),.81,1.54)
   if(i%2===0)rod(q,warm,pt(16,.015,-40.16),pt(27,.15,-40.16),.065,lit)
   if(i%4===0)rod(q,bronze,pt(31,.14,-43),pt(72,.14,-43),.62,iron)
   if(i%4===0)add(q,'e',0xffd794,...pt(29,.1,-41.57),.34,.34,.34,lit)
 }
 let iris=new T.Mesh(new T.CircleGeometry(16,112),new T.ShaderMaterial({
  uniforms:{tm:uniforms.tm,seedTex:uniforms.seedTex},side:T.DoubleSide,
  vertexShader:`varying vec2 v;varying vec3 angle;void main(){
   vec3 o=(modelMatrix*vec4(0.,0.,0.,1.)).xyz;
   v=position.xy;
   angle=(normalize(o-cameraPosition)+normalize(o))*mat3(modelMatrix);
   gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`,
  fragmentShader:`uniform sampler2D seedTex;uniform float tm;varying vec2 v;varying vec3 angle;
   float n(vec2 p){return texture(seedTex,p/512.).r;}
   void main(){
    vec2 p=v+angle.xy*8.6;
    float a=atan(p.y,p.x),r=length(p),b=length(v);
    float f=n(.96*p+tm*.45)*.51+n(p*2.71-tm*.7)*.29+n(p*8.4)*.2;
    float flame=n(vec2(9.*a,r*.48-tm*.42));
    float d=r-8.74-.56*f-.74*flame;
    vec3 c=vec3(.155,.053,.018)+vec3(.82,.251,.025)*exp(-max(0.,d)*.63);
    c+=vec3(2.4,1.08,.16)*(1.-smoothstep(-.56,.23,d))*(.22+1.74*f);
    c+=vec3(.52,.14,.01)*pow(max(0.,cos(b*6.73)),8.)*.12;
    gl_FragColor=vec4(c,1.);
   }`}))
 iris.position.z=-39.8;q.add(iris)
 // A dark shoulder at each foundation ties the tapered struts into the rock.
 for(let side of signs){
  let x=side*13
  box(q,ironblue,x,-53.74,0,14.8,1.33,16.1,iron)
  for(let j=0;j<8;j++)for(let i=0;i<6;i++){
   box(q,pick([0x897061,0xc5ad90,0xa68b77]),x+(i-2.5)*2.74+(j%2?-.53:.53),-55.29-j*1.33,0,2.71,1.301,16.45,'brick')
  }
  for(let k=0;k<9;k++){
   cyl(q,bronze,x+(k-4)*1.4,-53.13,7.31,.36,1.73,.36,iron)
   cyl(q,nickel,x+(k-4)*1.4,-52.62,7.31,.54,.47,.54,iron)
  }
 }
 // Lamp-lit strips articulate the tunnel beyond the lattice.
 for(let i=-22;i<=22;i++){
  let x=3.69*i,h=43*sqrt(max(0,1-(x/86)**2))
  box(q,charcoal,x,0,-58,3.62,106,4,iron)
  for(let side of signs){
   let len=max(0,h-sqrt(max(0,25**2-x*x)))
   if(len<1)continue
   box(q,0x552a19,x,side*(h-len*.5),-55,2.63,len,.46,lit)
   box(q,0x964719,x-.85,side*(h-len*.5),-54,.21,len,.27,lit)
  }
 }
}
function atmosphere(p){
 // Light scattered in damp air around the lens. The shell is depth-tested against
 // both the spokes and the distant louvres so the working lattice silhouettes stay sharp.
 let q=local(p,0,2,3444,910)
 const smog=mats.harpDust=new T.ShaderMaterial({uniforms:{seedTex:uniforms.seedTex,tm:uniforms.tm},transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
  vertexShader:`varying vec3 P;void main(){P=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec3 P;uniform sampler2D seedTex;uniform float tm;
   void main(){
    float a=atan(P.y,P.x);
    vec2 p=P.xy/vec2(87.,52.);
    float r=length(p),shaft=texture(seedTex,vec2(36.*a,r*2.+.21*tm)/512.).r;
    float glow=exp(-3.4*r)*(.41+.59*shaft);
    gl_FragColor=vec4(vec3(1.,.42,.11)*(glow*1.56+.042)*(1.-smoothstep(.48,.99,r)),.54);
   }`})
 for(let [z,w,h] of [[-48,1.02,1.03],[-28,.87,1.04],[12,.94,.77]]){
  let mist=new T.Mesh(new T.PlaneGeometry(177,105),smog)
  mist.position.z=z;mist.scale.set(w,h,1);mist.renderOrder=1;q.add(mist)
 }
 const coords=[]
 for(let i=0;i<4930;i++)coords.push(r(-74,74),r(-52,52),r(-32,146))
 let geom=new T.BufferGeometry
 geom.setAttribute('position',new T.Float32BufferAttribute(coords,3))
 const soot=mats.harpSoot=new T.ShaderMaterial({uniforms:{tm:uniforms.tm,pix:uniforms.pix},transparent:true,blending:T.AdditiveBlending,depthWrite:false,
  vertexShader:`uniform float tm;uniform vec2 pix;varying float opacity;
   void main(){
    vec3 p=position;
    float a=tm*.45+position.x;
    p+=vec3(sin(a),1.73*cos(a+p.z),.51*sin(1.1*a));
    vec4 v=modelViewMatrix*vec4(p,1.);
    gl_Position=projectionMatrix*v;
    gl_PointSize=clamp(.067*pix.y/max(.01,-v.z),1.,6.);
    opacity=(.09+.17*pow(abs(cos(a)),6.))*(1.-smoothstep(96.,278.,-v.z));
   }`,
   fragmentShader:`varying float opacity;void main(){gl_FragColor=vec4(1.,.77,.46,opacity*(1.-smoothstep(.11,.47,length(gl_PointCoord-.5))));}`})
 const specks=new T.Points(geom,soot)
 specks.renderOrder=2;q.add(specks)
 // Spindled service galleries, steam returns and perforated brass junction boxes.
 for(let side of signs){
  for(let j=0;j<3;j++){
   let x=side*(73+j*1.38),y=-39.4-j*.93
   let returnPipe=j===0?bronze:paint
   rod(q,returnPipe,[x,y,-42],[x,y,145],.51,iron,'c')
   for(let z of [-42,145]){
     let run=z>0?1:-1,arc=[]
     for(let i=0;i<=8;i++){let a=PI*i/16;arc.push([x,y-1.71*(1-cos(a)),z+run*1.71*sin(a)])}
     path(q,returnPipe,arc,.51,iron)
     rod(q,returnPipe,arc[8],[x,-68,z+run*1.71],.51,iron,'c')
     for(let h of [-44,-51,-58])cyl(q,bronze,x,h,z+run*1.71,.63,.38,.63,iron)
   }
   for(let i=0;i<21;i++){
    let z=-42+9.23*i
    rod(q,ironblue,[x,y,z],[x,y,z+.32],.63,iron,'c')
    for(let k of signs)rod(q,nickel,[x+.56*k,y,z-.18],[x+.56*k,y,z+.57],.069,iron)
   }
  }
  for(let j=0;j<29;j++){
   let x=side*84,z=-42+j*6.6
   for(let y of [-38.6,7.2,33.27]){
    for(let k of signs){
     beam(q,paint,[x+4.78*k,y,z],[x+4.78*k,y-2.77,z+3.3],.22,.22)
     beam(q,paint,[x+4.78*k,y-2.77,z+3.3],[x+4.78*k,y,z+6.6],.22,.22)
    }
    if(j%3===1)box(q,warm,x+4.61*side,y-.3,z,.38,.24,3.3,lit)
   }
  }
 }
}
function bearing(p){
 const q=local(p,46,44,3567,1450)
 // Sydney's pin hinge is steel. Masonry surrounds the concrete abutment.
 for(let i=0;i<10;i++)for(let j=-6;j<=6;j++){
  let x=2.31*j+.97*(i%2),y=7.32+1.23*i
  box(q,pick([0xbfa78e,0xd2bba5,0x9e8e80,0xc4b199]),x,y,-1.76,2.287,1.21,20.51,'brick')
 }
 box(q,ironblue,0,5.86,0,23,1.41,16,iron)
 for(let s of signs){
  for(let i=-6;i<=6;i++){
   let x=i*1.51
   cyl(q,nickel,x,5.71,s*6.63,.216,2.3,.216,iron)
   cyl(q,bronze,x,4.79,s*6.63,.43,.56,.43,iron)
  }
  box(q,paint,0,3.34,s*4.33,11.72,4.1,1.43,iron)
  for(let i=0;i<9;i++)beam(q,ironblue,[0,.21,s*4.34],[-9.6+i*2.4,5.19,s*4.34],.23,2.19)
 }
 for(let [z,rad,d,c] of [[0,3.62,10.44,charcoal],[5.4,3.29,.65,paint],[5.8,2.76,.36,ironblue],[6.1,2.55,.31,bronze],[6.4,1.94,.53,charcoal],[6.71,1.7,.24,nickel],[6.93,1.56,.33,paint],[7.18,.56,.52,ochre]]){
  cyl(q,c,0,0,z,rad,d,rad,iron,[PI*.5,0,0])
 }
 ring(q,nickel,0,0,6,3.22,3.22,.067,iron)
 for(let i=0;i<34;i++){
  let a=i*TAU/34
  rod(q,nickel,[2.98*cos(a),2.98*sin(a),5.55],[2.98*cos(a),2.98*sin(a),5.94],.151,iron)
  if(i%2===0)add(q,'e',warm,1.32*cos(a),1.32*sin(a),7.12,.079,.085,.086,lit)
 }
 for(let k of signs)for(let j=0;j<5;j++){
  let U=(i,l)=>[4+9*i,3.6*i-2.4-l*6,k*4.74]
  lattice(q,U(j,0),U(j+1,0),U(j,1),U(j+1,1),1.35)
 }
 // Reversed termination on four caisson cells. Each bears on a 5 by 10 m pad.
 let e=local(p,-79,-52,3567,1300)
 for(let sx of signs)for(let sz of signs){
  let x=sx*3.4,z=sz*5.8
  box(e,0x715848,x,-7.45,z,5.55,5.2,10.9,iron)
  for(let i=0;i<6;i++)for(let j=0;j<3;j++)box(e,pick([0xc1aa8a,0xcab997,0xa68562]),x+(j-1)*1.67,-4.71+i*.69,z,1.65,.67,10,'brick')
  box(e,bronze,x,-.51,z,5.08,.44,10.2,iron)
  for(let k of signs){
   beam(e,bronze,[x,-.44,z+3.8*k],[x+8.5,7.19,z+1.81*k],.94,1.14)
   for(let i=-2;i<=2;i++){
    cyl(e,ironblue,x+i,-.78,z+4.62*k,.15,1.9,.15,iron)
    cyl(e,nickel,x+i,-.02,z+4.62*k,.247,.25,.247,iron)
   }
  }
 }
}


// Six-car Sydney train crosses the expansion joint at local x=-74 m.
// The near wire moves from the upper hinge to the clamp. The answer runs back.
const contact=62.94+Math.asin(57/474)/.045
const event=contact+.585
const cycle=t=>mod(t-event+1,TAU/.045)-1
function pulse(x,t,second=false){
 let dt=cycle(t)-(second?.28+x*.0045:-x*.0057)
 return sin(49*dt)*exp(-(dt*dt)*99)+.28*sin(dt*78)*exp(-((dt-.16)**2)*57)
}
function cables(p){
 let c=group(p,PX,PY,PZ),rt=Math.hypot(1,slope)
 for(let k=1;k<=23;k++){
  let x1=81-2.86*k,y1=62.13+13*ss(0,13,k),x2=-43-13*ss(0,19,k),y2=-32.98+2.13*k,z=-6.3-1.94*k
  let a=[x1,y1,z],b=[x2,y2,z]
  let pts=[],radius=k%5===0?.126:.075
  for(let i=0;i<=8;i++){
   let t=i/8;pts.push([mix(x1,x2,t),mix(y1,y2,t)-sin(PI*t)*1.1,z])
  }
  path(c,k%5===0?ochre:nickel,pts,radius,iron)
  for(let v of [a,b]){
    let v2=V(...v).lerp(V(...(v===a?b:a)),.024)
    rod(c,bronze,v,v2.toArray(),.28,iron,'c')
    add(c,'e',warm,...v2.toArray(),.245,.245,.245,lit)
  }
  if(k>1){
    let j=k-1
    rod(c,paint,[81-2.86*j,62.13+13*ss(0,13,j),z+1.94],a,.66,iron)
    rod(c,ironblue,[-43-13*ss(0,19,j),-32.98+2.13*j,z+1.94],b,.75,iron)
  }
 }
 rod(c,paint,[81,62.13,0],[78.14,62.13,-8.24],.91,iron)
 rod(c,bronze,[-43,-32.98,0],[-43,-30.85,-8.24],.87,iron)
 // Fold extra longitudinal samples into the span nearest the clamp.
 function strand(second){
  const zs=second?-2.99:0,dx=second?1.07:0,rad=second?.06:.048
  const knot=v=>{let s=v*2-1;return s*(2+abs(s)**2*(s<0?41:80))}
  let m=grid(c,18,260,(u,v)=>{
   let a=TAU*u,x=knot(v)
   return [x-rad*sin(a)*slope/rt,x*slope+dx+rad*sin(a)/rt,zs+rad*cos(a),new T.Color(second?0xe2b76d:0xc7d9db).multiplyScalar(.73+.25*cos(6*a+x*12))]
  },nickel,iron)
  let verts=m.geometry.attributes.position,orig=verts.array.slice()
  animate(m,t=>{
   for(let j=0;j<=260;j++){
    let x=knot(j/260),f=pulse(x,t,second)*min(1,.07+abs(x)*.54),h=f*(.028*ss(.64,2,abs(x))+.155*ss(0,12,abs(x)))
    for(let i=0;i<=18;i++){
     let off=(j*19+i)*3;verts.array[off+1]=orig[off+1]+h;verts.array[off+2]=orig[off+2]+h*.78
    }
   }
   verts.needsUpdate=true
  })
 }
 strand(false);strand(true)
 // Six strands of braided steel and the swaged socket are resolved near the mug.
 let close=local(c,0,0,0,33)
 for(let i=0;i<6;i++){
  let line=[]
  for(let j=0;j<=190;j++){
   let x=-.79+1.57*j/190,a=i*TAU/6+x*15.4
   line.push([x-.047*slope*sin(a)/rt,slope*x+.047*sin(a)/rt,.047*cos(a)])
  }
  path(close,i%2?0x95a6ad:0x798b94,line,.0083,iron)
 }
 const cablePoint=x=>[x,x*slope,0]
 for(let [x,len,rad,c0] of [[.324,.27,.079,paint],[.19,.05,.092,bronze],[.458,.045,.087,nickel],[-.254,.093,.071,bronze]]){
  rod(c,c0,cablePoint(x-len*.5),cablePoint(x+len*.5),rad,iron,'c')
 }
 for(let i=0;i<7;i++){
  let x=.232+i*.029
  rod(close,ironblue,cablePoint(x),cablePoint(x+.007),.083,iron,'c')
 }
 rod(c,ochre,[.31,.216,0],[.31,-.89,-.42],.043,iron,'c')
 // Ballistic spray releases when the wave crest reaches each bead. The resting
 // droplets are already on the lower side of the strands, shaped by gravity.
 let dropMat=mats.harpBead=new T.ShaderMaterial({transparent:true,depthWrite:false,vertexShader:`
 varying vec3 N,V,C;
 void main(){vec4 v=modelViewMatrix*instanceMatrix*vec4(position,1.);N=normalMatrix*normal;V=-v.xyz;C=instanceColor;gl_Position=projectionMatrix*v;}
 `,fragmentShader:`
 varying vec3 N,V,C;
 void main(){
 vec3 n=normalize(N),v=normalize(V);
 float fres=pow(1.-max(0.,dot(n,v)),2.);
 float glint=pow(max(0.,dot(n,normalize(vec3(-.51,.42,.71)))),17.);
 gl_FragColor=vec4(C*(.42+1.03*fres+1.17*glint)+vec3(.45,.36,.21)*glint,.38+.45*fres+.57*glint);
 }`})
 let beads=[],N=1540,drops=new T.InstancedMesh(geos.e,dropMat,N),pose=new T.Object3D
 for(let i=0;i<N;i++){
   let near=i<370,x=near?r(-.61,.66):r(-34,79),sec=i>1170,a=r(-2.76,.14),size=near?r(.0009,.0036):r(.005,.017)
   let h=sec?.064:.052
   beads.push({x,pt:V(x-h*slope*sin(a)/rt,slope*x+h*sin(a)/rt+(sec?1.07:0),h*cos(a)-(sec?2.99:0)),size,sec,near,time:r(-.024,.069),v:V(r(-1.5,1.9),r(.13,2.33),r(-1.4,1.42))})
   drops.setColorAt(i,new T.Color(pick([0xbce3f1,0xf8e3c2,0x89c7ce,0xd8f5ff])).multiplyScalar(r(.62,1.72)))
 }
 drops.renderOrder=3;drops.boundingSphere=new T.Sphere(V(17,12,0),105);c.add(drops)
 animate(drops,t=>{
  let dt=cycle(t)
  if(dt>2&&drops.userData.rest)return
  drops.userData.rest=dt>2
  for(let i=0;i<N;i++){
   let b=beads[i],a=dt-(b.sec?.28+b.x*.0045:-b.x*.0057)-b.time
   let air=cl(a),rad=b.size*(1-ss(.41,.79,air)+ss(.91,1.96,a))
   if(air>=.79)air=0
   pose.position.copy(b.pt).addScaledVector(b.v,air)
   pose.position.y-=4.9*air*air
   pose.scale.set(rad*.89,rad*(1.45-.36*air),rad)
   pose.updateMatrix();drops.setMatrixAt(i,pose.matrix)
  }
  drops.instanceMatrix.needsUpdate=true
 })
}
const deck=-1.13
function platform(p){
 const g=local(p,PX,PY,PZ,615)
 // Suspended catwalk, mesh grating, longitudinal runners, fall-arrest catches.
 for(let i=0;i<=100;i++){
  let x=-5.5+.11*i
  box(g,ironblue,x,deck-.04,-1.54,.068,.083,2.67,iron)
 }
 for(let i=0;i<17;i++)box(g,paint,0,deck-.08,-.24-.16*i,11.04,.079,.063,iron)
 for(let z of [-.22,-2.86]){
  box(g,paint,0,deck-.18,z,11.23,.33,.18,iron)
  box(g,ochre,0,deck+.1,z,11.16,.21,.044,iron)
  for(let x of [-5.46,-4.05,-2.7,-1.35,0,1.35,2.7,4.05,5.46]){
   rod(g,ochre,[x,deck,z],[x,.013,z],.038,iron,'c')
   for(let y of [-.98,-.73,-.31])add(g,'e',nickel,x,y,z+.038,.014,.014,.012,iron)
  }
  for(let y of [.012,-.49])rod(g,ochre,[-5.48,y,z],[5.48,y,z],.032,iron,'c')
  for(let i=-12;i<=12;i++){
   box(g,i%2?warm:0x30424b,.435*i,deck+.102,z+.03,.23,.18,.016,i%2?lit:iron,[0,0,.42])
  }
  for(let s of signs){
    let x=s*5.17
    rod(g,nickel,[x,deck-.35,z],[s*6.73,74,z],.043,iron,'c')
    box(g,charcoal,x,-.29,z,.4,.91,.24,iron)
    cyl(g,ochre,x,-.19,z+.18,.31,.18,.31,iron,[PI/2,0,0])
    cyl(g,ironblue,x,-.19,z+.301,.22,.11,.22,iron,[PI/2,0,0])
    cyl(g,nickel,x,-.19,z+.39,.069,.12,.069,iron,[PI/2,0,0])
    rod(g,bronze,[x,deck-.31,z],[s*3.96,-1.9,z],.066,iron)
    rod(g,bronze,[s*3.96,-1.9,z],[s*2.36,deck-.3,z],.066,iron)
    box(g,warm,x,.54,z,.153,.31,.158,lit)
    cyl(g,ironblue,x,.36,z,.137,.092,.137,iron)
  }
 }
 for(let s of signs)for(let y of [0,-.5,deck-.2])rod(g,ochre,[s*5.47,y,-.21],[s*5.47,y,-2.85],.044,iron)
 for(let i=0;i<5;i++){
   let x=[-3.5,2.32,3.95,4.62,-4.76][i],z=-1.02-.76*(i%2),c=i%2?oxide:paint
   box(g,c,x,deck+.24,z,.74,.48,.46,iron)
   box(g,ironblue,x,deck+.395,z,.74,.032,.46,iron)
   for(let k of signs){
    box(g,nickel,x+k*.19,deck+.37,z+.239,.068,.136,.028,iron)
    box(g,bronze,x+k*.098,deck+.53,z,.029,.13,.037,iron)
   }
   box(g,charcoal,x,deck+.59,z,.24,.042,.052,iron)
 }
 // Distinct crews brace against the handrail. Their gaze follows the first wave.
 for(let [i,x,z,yaw,skin,coat] of [[0,-.94,-.695,.18,0x875034,0xe4692b],[1,1.04,-.715,-.18,0xe6a574,0x17618b],[2,3.58,-1.49,-.89,0x925131,0xdfaa39],[3,-2.38,-1.38,1.31,0xdeb18b,0x40779a]]){
   let u=figure(g,x,deck,z,{yaw,skin,shirt:coat,pants:0x253446,longSleeves:true,hairStyle:'crop',hair:0x2c201a,seed:968+i})
   let hat=i%2?0xf3e7c8:0xf8af24
   egg(u.head,hat,0,.116,-.02,.145,.117,.166,iron)
   cyl(u.head,hat,0,.091,.014,.157,.024,.19,iron)
   box(u.head,charcoal,0,.121,.148,.097,.043,.038,iron)
   box(u.head,0xffefa8,0,.121,.17,.071,.034,.017,lit)
   for(let k of signs){
    rod(u.root,0x41433b,[k*.111,1.437,.104],[k*.119,.961,.139],.031,iron)
    rod(u.root,0xf6edb2,[k*.111,1.44,.138],[k*.119,.971,.173],.009,lit)
    u.leg(k,[k*.134,.493,.083],[k*.173,0,.108*k])
   }
   if(i<2){
    let s=i?-1:1
    let reach=i?.55:.53
    u.arm(s,[s*.29,1.19,.226],[s*.26,1.184,reach])
    u.arm(-s,[-s*.247,1.16,.143],[-s*.238,1.18,reach-.097])
    for(let k of signs)box(u.root,0x34383b,k*.165,1.026,.092,.086,.113,.08,iron)
   }
   animate(u.root,t=>{
    let dt=cycle(t),look=ss(-.47,.095,dt)-ss(.5,1.54,dt)
    u.head.rotation.x=.04+.239*look+.037*sin(.96*t+i)
    u.head.rotation.y=.36*sin(t*.73+i)+look*(i%2?-.29:.35)
   })
 }
 mug(g)
}


// A ceramic-lined steel cup at the rail clamp. The turned lip has a chip on the
// front right and a rust bloom on the exposed enamel. Water depth is 68 mm.
function mug(g){
 let a=local(g,-.067,.031,.17,95),blue=0x194663,enamel=0xf3e7c5
 // Tight varnish grain in millimetres, with a damp ring where the cup stood.
 mats.harpWalnut=new T.ShaderMaterial({uniforms:{seedTex:uniforms.seedTex},vertexShader:`
  varying vec3 p;
  void main(){vec4 v=instanceMatrix*vec4(position,1.);p=v.xyz;gl_Position=projectionMatrix*modelViewMatrix*v;}
  `,fragmentShader:`
  uniform sampler2D seedTex;varying vec3 p;
  float n(vec2 t){return texture(seedTex,t/512.).r;}
  void main(){
    vec2 q=p.xz;
    float z=q.y+.0034*sin(18.*q.x+q.y*22.)+.0015*n(q*18.);
    float fine=n(vec2(34.*q.x,1905.*z))*.21+n(q*240.)*.14;
    float grain=.43+.43*n(vec2(8.*q.x,337.*z))+fine+.074*sin(z*1951.);
    vec2 cup=q-vec2(-.067,.17),gauge=q-vec2(-.176,.149);
    grain*=.34+.66*smoothstep(.038,.069,length(cup));
    grain*=.4+.6*smoothstep(.011,.052,length(gauge*vec2(.7,1.4)));
    grain*=.83+.17*smoothstep(.0,.007,abs(length(cup+vec2(-.045,.012))-.043));
    grain*=.61+.39*smoothstep(.0,.003,abs(mod(q.y-.0655,.079)));
    gl_FragColor=vec4(vec3(.214,.085,.032)*grain+vec3(.014,.019,.023),1.);
  }`})
 box(g,paint,0,.011,.182,.724,.036,.244,iron)
 for(let j=0;j<3;j++)box(g,j%2?0x885941:0x93694b,0,.029,.105+j*.079,.71,.006,.077,'harpWalnut')
 for(let k of signs){
   beam(g,paint,[k*.322,-.037,.28],[k*.322,-.039,-.22],.038,.042)
   beam(g,paint,[k*.322,-.048,.24],[k*.322,-.49,-.22],.029,.038)
   box(g,bronze,k*.322,-.003,-.224,.076,.079,.074,iron)
 }
 for(let x of [-.324,.324])for(let z of [.094,.279]){
  cyl(g,nickel,x,.033,z,.011,.009,.011,iron)
  box(g,ink,x,.0376,z,.014,.001,.002,iron,[0,.8,0])
 }
 for(let i=0;i<190;i++){
  let x=r(-.27,.39),z=r(-.094,.108)
  if(Math.hypot(x,z)<.047)continue
  let w=r(.0006,.0035)
  add(a,'e',0x88c3db,x,.0021,z,w,w*.68,w*1.15,glass)
 }
 for(let k=0;k<4;k++)cyl(a,new T.Color(0x2b1c18).multiplyScalar(.86+k*.72),0,.0012+.00007*k,0,.048-k*.002,.0002,.048-k*.002)
 let profile=[[.038,.001],[.043,.002],[.0446,.008],[.045,.013],[.046,.074],[.0462,.09],[.045,.094],[.0421,.094],[.041,.09],[.041,.009],[0,.009]]
 grid(a,92,profile.length-1,(u,v,I,J)=>{
  let t=TAU*u,[rad,y]=profile[J],chip=(t>1&&t<1.25&&J>=5&&J<=7),c=chip?(J===6?0x301e10:0x9c4920):J===6||J===7||J===0?blue:enamel
  return [cos(t)*rad,y-(chip?.002*rand():0),sin(t)*rad,c]
 },enamel,iron)
 for(let [h,d,c] of [[.088,.0041,blue],[.081,.0016,blue],[.024,.0011,blue],[.019,.002,blue]]){
  let radius=h<.04?.0455:.0464
  grid(a,90,1,(u,v)=>[radius*cos(u*TAU),h+d*v,radius*sin(u*TAU)],c,iron)
 }
 // Twin blue waves are slip-painted around the glaze.
 for(let j=0;j<2;j++){
  let chain=[]
  for(let i=0;i<=152;i++){
   let t=TAU*i/152,h=.042+j*.0085+.0037*sin(9*t)+.0012*sin(18*t),rad=.04581
   chain.push([rad*cos(t),h,rad*sin(t)])
  }
  path(a,blue,chain,.00124)
 }
 for(let i=0;i<20;i++){
  let t=r(1.009,1.237),w=r(.0003,.0011)
  add(a,'e',pick([0x6b331d,0x82381a,0xcc8033]),.0462*cos(t),.091-r(0,.006),.0462*sin(t),w,w*1.29,w*.6)
 }
 let handle=[]
 for(let j=0;j<=28;j++){
  let t=PI*j/28
  handle.push([.044+.029*sin(t)**.84,.051+.027*cos(t),0])
 }
 path(a,blue,handle,.0051,iron)
 for(let pt of [handle[0],handle[28]])egg(a,blue,...pt,.0068,.0081,.0064,iron)
 // Radial modes damp after the impulse, followed by a weaker sympathetic return.
 let drink=grid(a,96,44,(u,v)=>[v*.0412*cos(TAU*u),.082,v*.0412*sin(TAU*u)],0x632c0e,iron)
 drink.material=new T.ShaderMaterial({uniforms:{tm:uniforms.tm,phase:{value:0}},side:T.DoubleSide,
 vertexShader:`
 varying vec3 N,P,V;uniform float phase;
 float surface(vec2 q,float t){
   float r=length(q)+.038*sin(q.x*2.8+q.y*1.2)*sin(t*8.);
   float wave=sin(13.*r-42.*t)*sin(3.14159*r)*smoothstep(-.08,.045,t)*exp(-max(0.,t)*4.1);
   float trail=sin(20.*r-49.*t+.7)*sin(3.14159*r)*smoothstep(.16,.26,t)*exp(-max(0.,t-.26)*5.3);
   return .00189*wave+.00109*trail+.0017*pow(r,9.);
 }
 void main(){
  P=position;
  vec2 q=P.xz/.0412;
  float h=surface(q,phase);
  P.y+=h;
  vec2 d=vec2(.005,0.);
  N=normalize(vec3(h-surface(q+d,phase),.000206,h-surface(q+d.yx,phase)));
  V=normalize(-(modelViewMatrix*vec4(P,1.)).xyz)*mat3(viewMatrix)*mat3(modelMatrix);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(P,1.);
 }`,
 fragmentShader:`
 varying vec3 N,P,V;
 void main(){
  vec3 R=reflect(-normalize(V),normalize(N));
  vec3 c=mix(vec3(.058,.014,.003),vec3(.21,.059,.011),smoothstep(.018,.041,length(P.xz)));
  c+=vec3(.046,.077,.098)*smoothstep(.32,.87,R.y);
  float key=pow(max(0.,.5+.5*dot(R,normalize(vec3(.04,.64,-.78)))),64.);
  float line=smoothstep(.83,1.,cos(18.*R.x+4.*R.y));
  c+=vec3(.38,.285,.176)*key*key+vec3(.15,.18,.22)*line*.22;
  c*=.63+.37*smoothstep(.0,.005,.0412-length(P.xz));
  gl_FragColor=vec4(c,1.);
 }`})
 animate(drink,t=>drink.material.uniforms.phase.value=cycle(t))
 for(let i=0;i<49;i++){
  let t=r(2.2,4.35),rad=r(.035,.0402),size=r(.00035,.0014)
  add(a,'e',pick([0xbe8347,0xe2af70,0x663519]),rad*cos(t),.0823,rad*sin(t),size,size*.69,size)
 }
 // Small brass-faced pocket gauge, fluted adjustment nut, loose washers.
 let q=group(a,-.109,.031,-.021);q.rotation.x=-.42
 for(let [z,rad,c] of [[0,.032,bronze],[.009,.029,enamel],[.01,.004,ink]])mesh(q,new T.CylinderGeometry(rad,rad,z?.003:.016,64).rotateX(PI/2),c,iron,0,0,z)
 ring(q,nickel,0,0,.01,.0294,.0294,.0013,iron,52)
 for(let k=0;k<6;k++){
  let angle=k*TAU/6
  cyl(q,ironblue,.031*cos(angle),.031*sin(angle),.0087,.0012,.001,.0012,iron,[PI/2,0,0])
 }
 for(let i=0;i<5;i++){
   let theta=.43+.059*i
   rod(q,0xba4726,[.016*cos(theta),.016*sin(theta),.0111],[.02*cos(theta),.02*sin(theta),.0111],.00051)
 }
 for(let i=-11;i<=11;i++){
  let t=i*.21
  rod(q,ink,[.021*cos(t),.021*sin(t),.0112],[.026*cos(t),.026*sin(t),.0112],.00048)
 }
 let hand=group(q)
 rod(hand,0xd8472a,[0,0,.012],[0,.023,.012],.00091)
 animate(hand,t=>hand.rotation.z=-.81+.16*pulse(0,t))
 for(let i=0;i<4;i++)add(a,'t',nickel,.105+i*.024,.0029,(i%2)*.015,.012,.012,.012,iron,[PI/2,0,0])
}


// The original harbour discovery sits high up, in the actual cut through
// the water table. A submerged ironstone spur carries a narrow kelp garden.
function harbour(p){
 const g=local(p,-48,439,3595,950)
 let pal=[0x8a4123,0xa6512f,0xcc733e,0x78442d,0x93553c,0x5e3531]
 grid(g,92,32,(u,v)=>{
  let x=(u-.5)*69,y=-45+v*39+2.8*noise(x*.21,v*6)+1.1*sin(.6*x)
  return [x,y,3.48+.75*noise(x*.21,y*.27),pal[floor(y*1.3+noise(.07*x,.13*y)*4)&7]]
 },oxide,stone)
 for(let i=0;i<440;i++){
  let x=r(-33,33),w=r(.17,1.82),y=-7.2+2.8*noise(x*.21,6)+1.1*sin(.6*x)
  rock(g,pick(pal),x,y,r(-4,3.12),w*r(1,2.7),w*r(.25,1.21),w,stone,[r(-.22,.22),r(-1,1),r(-.33,.33)])
 }
 for(let i=0;i<244;i++){
  let x=r(-26,26),z=r(-1,3),y=-7+2.8*noise(x*.21,6)+1.1*sin(.6*x),len=r(.39,3.91),c=pick([0x47905c,0x9b873d,0x50856c,0x9c963b,0x6a943a])
  for(let j=0;j<8;j++){
   let f=j/8,a=[x+.35*f*f,y+f*len,z],b=[x+.35*(f+.125)**2,y+(f+.125)*len,z]
   rod(g,c,a,b,.022)
   add(g,'e',c,a[0]+.104*(j%2?1:-1),a[1],a[2],.057,.188,.025,'leaf',[0,0,j%2?-.69:.69])
  }
 }
 let back=grid(g,62,18,(u,v)=>[76*(u-.5),28.39*v-18,-14.91-13*(u-.5)**2-1.36*noise(u*7,v*4)],0x1a586d)
 back.material=new T.ShaderMaterial({uniforms:{tm:uniforms.tm,seedTex:uniforms.seedTex},side:T.DoubleSide,
 vertexShader:`varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`varying vec2 p;uniform float tm;uniform sampler2D seedTex;
 void main(){
  float l=p.x-.34*p.y;
  vec2 u=vec2(l*3.+.7*sin(l*.72+tm*.58),p.y*.031+tm*.17);
  float sh=texture(seedTex,u/512.).r*.54+texture(seedTex,u/222.).r*.28+texture(seedTex,u/63.).r*.18;
  float s=smoothstep(-6.,13.,p.y);
  gl_FragColor=vec4(mix(vec3(.0,.038,.08),vec3(.0,.44,.48),s)+vec3(.012,.31,.32)*sh*sh,1.);
 }`})
 for(let i=0;i<5;i++){
  let school=group(g,0,0,-5.03-i*.45)
  for(let j=0;j<67;j++){
   let x=r(-8,8),y=r(-.84,.98)+.58*sin(x*.72),z=r(-.46,.6),s=r(.085,.234)
   add(school,'e',pick([0xaac7c9,0x5d939c,0xdeb269,0x275e78]),x,y,z,s,s*.326,s*.195,iron)
   add(school,'p',0xebbf54,x-s,y,z,s*.36,s*.31,s*.071,iron)
   add(school,'p',ink,x+s*.71,y+.048*s,z+.138*s,s*.053,s*.053,s*.035)
  }
  animate(school,t=>{
   let a=t*.148+i*4.1
   school.position.x=9*sin(a);school.position.y=1.03+i*.63+.53*sin(a*2.09)
   school.rotation.y=PI*.5*(1-Math.tanh(5*cos(a)))
   school.rotation.z=.081*sin(a*4.03)
  })
 }
 mats.harpBell=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
 vertexShader:`varying vec3 N,V;varying vec3 P;void main(){vec4 v=modelViewMatrix*vec4(position,1.);P=position;N=normalMatrix*normal;V=v.xyz;gl_Position=projectionMatrix*v;}`,
 fragmentShader:`varying vec3 N,V,P;void main(){
  float f=pow(1.-abs(dot(normalize(N),normalize(V))),2.);
  float ray=.5+.5*cos(48.*atan(P.z,P.x));
  gl_FragColor=vec4(mix(vec3(.39,.24,.71),vec3(.7,1.,1.2),f+.4*ray),.21+.47*f+.09*ray);
 }`})
 for(let i=0;i<10;i++){
  let x=i?r(-3.4,3.8):0,y=i?r(-.92,1.86):0,z=i?r(-1.79,1.71):2.4,s=i?r(.084,.217):.224
  let j=group(g,x,y,z),bell=group(j)
  j.scale.setScalar(s)
  grid(bell,64,15,(u,v)=>{
   let a=TAU*u,r=sin(PI*.5*v)*(1+.018*cos(16*a)),h=.61*cos(PI*v*.5)+.027*cos(a*16)*v
   return [r*cos(a),h,r*sin(a)]
  },white,'harpBell')
  ringBell(bell)
  function ringBell(b){
   for(let k=0;k<48;k++){
    let a=k*TAU/48,t=(k+1)*TAU/48
    rod(b,0xbdeefe,[cos(a),.022*cos(16*a),sin(a)],[cos(t),.022*cos(16*t),sin(t)],.014,lit)
    let len=r(.17,.5),q=[cos(a),.022*cos(16*a),sin(a)]
    for(let m=1;m<=3;m++){
     let v=m/3,next=[cos(a)*(1-.04*v)+.036*sin(v*4),-len*v,sin(a)*(1-.04*v)]
     rod(b,0x90c7ed,q,next,.0065,lit);q=next
    }
   }
   for(let k=0;k<4;k++){
    let a=k*PI/2
    add(b,'t',0xdba6ee,.237*cos(a),.436,.237*sin(a),.157,.165,.161,lit,[1.38,0,a])
    for(let j=0;j<26;j++){
      let t=j/26,r=.16+.083*sin(17*t)
      add(b,'e',j%3?0xa9d4ea:0xb68ac3,r*cos(a)+.14*t,-t*.975+.31,r*sin(a),.053,.077,.044,lit)
    }
   }
  }
  animate(j,t=>{
   let a=t*2.44+i*1.13
   j.position.set(x+.14*sin(a*.23),y+.26*sin(a*.37)+.069*sin(a),z+.13*cos(a*.18))
   j.rotation.z=.29*sin(a*.4)
   bell.scale.set(1+.104*cos(a),1-.17*cos(a),1+.104*cos(a))
  })
 }
}
const cupView=[world(.057,.437,.51),world(-.076,.105,.171),21]
registerSection(6,{
 build(p){cliffs(p);eye(p);atmosphere(p);bearing(p);cables(p);platform(p);harbour(p)},
 views:{
  section:[[-30,-16.72,3581],[-32,-14.48,3547],51,66.32],
  platform:[world(1.81,1.24,4.54),world(0,-.16,0),46,66.21],
  eye:[[0,2,3590],[0,2,3444],51,66.63],
  chamber:[[5,3,3679],[0,-1,3505],45,65.52],
  bearing:[[55,37,3591],[46,44,3567],49,65.87],
  cable:[world(1.08,.89,1.54),world(.44,.29,0),31,66.24],
  cup:[...cupView,66.32],
  harbour:[[-43.8,439.83,3609],[-48,439,3595],41,64.5],
  jelly:[[-47.6,439.47,3598.6],[-48.01,439.25,3597.4],39,64.4]
 },
 keys:[
 [5.55,[42,432,3890],[34,152,3558],58],
 [5.74,[55,44,3632],[45,41,3566],54],
 [5.89,[34,34,3582],[30,30,3567],43],
 [6.04,world(12.7,10.01,5.44),world(11.5,8.88,0),39],
 [6.153,world(1.43,1.03,1.85),world(.64,.49,0),36],
 [6.255,world(.155,.399,.598),world(-.047,.108,.157),23],
 [6.467,...cupView],
 [6.66,world(-.077,.485,.509),world(-.071,.113,.171),21],
 [6.83,world(-.89,1.16,4.53),world(.037,.027,0),41],
 [7.01,[-29,-16.2,3583],[-28,-13.85,3547],53],
 [7.145,[-1,-2,3619],[0,2,3444],49],
 [7.3,[4,27,3874],[0,2,3445],53]
 ]
})
})();
