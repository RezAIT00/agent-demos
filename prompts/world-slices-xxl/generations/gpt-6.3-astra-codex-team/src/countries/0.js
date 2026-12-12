;(()=>{
// Suruga plain and northern lakes, joined here across the saddle of the volcano.
const FX=-437,FZ=1800,PX=-249,PZ=2740,EX=-322,EZ=2905.6,RAIL=2880,PW=1.16,
  pine=0x194c37,verm=0xd7381f,shoji=0xffdfaf,umber=0x4c3027,slate=0x303e4a,night=0x182532,
  petals=[0xe992a5,0xffbec4,0xf7b3c0,0xffd1cc,0xffdedd],blossom=()=>pick(petals),
  len=Math.hypot,blend=(a,b,t)=>new T.Color(a).lerp(new T.Color(b),cl(t)),S=[-1,1],
  near=(x,z,a,b,w,d)=>abs(x-a)<w&&abs(z-b)<d,
  tileRoof=[0x404f57,0x303941,0x51565b,0x334f60,0x26333d,0x5e6463,0x554848],
  lakeD=(x,z)=>len((x+517)/245,(z-2546)/150)+.095*(noise(x*.018+19,z*.022)-.5),
  summit=(x,z)=>len((x-PX)*.84,z-PZ),
  west=(x,z)=>ss(693,853,-x+36*sin(z*.032)),east=(x,z)=>ss(640,813,x-76*sin(z*.014))
function fuji(x,z){
 let u=x-FX,v=z-FZ,d=len(u,v),a=atan2(u,v),ridge=noise(28*cos(a),28*sin(a)),
  b=a+.021*sin(4*a+d*.017)+.009*sin(14*a-d*.05)+.011*sin(a*21+d*.022)+.008*sin(a*43-d*.029),w=sin(b*49+sin(b*18)*3)*.36+sin(b*109-d*.009)*.24+.27*sin(b*197+d*.008)+.15*sin(b*244-d*.017)+.57*(noise(x*.117,z*.089)-.5),
  cut=pow(max(0,cos(b*31+sin(b*13))),5)*ss(33,165,d)*ss(475,230,d),
  n=noise(x*.092,z*.092),erode=(w*6+9*(ridge-.5)-6*cut)*ss(17,113,d)*ss(622,400,d),
  rim=30+4*sin(7*a)+1.5*sin(15*a),e=cl(1-max(0,d-rim)/605)
 let cone=334*pow(e,1.61)+erode+e*(4*(n-.5)+2*sin(5*a)*ss(145,30,d))-50*ss(1,.15,d/rim)
 return [cone,w,ridge,cut,n]
}
function height(x,z){
 const u=len(x-FX,z-FZ),d=summit(x,z),l=lakeD(x,z),
   n=noise(x*.0079,z*.0094),m=noise(x*.027,z*.023),a=noise(x*.003,z*.0037),f=ss(2590,2310,z),
   row=1.025+.36*ss(2866,2844,z),wave=ss(2510,2030,z)+.6*ss(690,900,abs(x)),
   knolls=ss(530,1460,z)*(13+46*a+39*n+9*m)*wave*(.45+.55*ss(260,520,u)),
   belt=(west(x,z)+east(x,z))*ss(3340,3060,z)*ss(2210,2520,z)*(57+104*a+44*n+14*m),
   hill=ss(126,20,d)*(43+10*(n-.5)+3*(m-.5)),temple=mix(hill,45,ss(46,15,d)),
   foot=ss(2845,2734,z)*(n*16+m*3)*ss(34,150,abs(x+490))*ss(700,500,-x),
   tilled=max(row,1+temple,1+foot)+knolls+belt+ss(3025,3160,z)*ss(630,920,abs(x))*27*n
 let h=max(tilled,u<650?fuji(x,z)[0]:0)
 h=mix(h,-10-21*(1-l),ss(1.049,.925,l)*ss(2702,2687,z))
 h=mix(h,row,ss(41,7,abs(x))*ss(1380,1440,z))
 let coast=3180+69*sin(.0057*x)+78*(noise(9,x*.004)-.5)+60*ss(450,810,abs(x))-95*ss(150,2,abs(x))
 coast=max(coast,3175+11*sin(x*.017)-170*ss(682,860,abs(x)))
 return mix(h,-45-23*n,ss(coast-11,coast+79,z))
}
function color(x,z,h){
 let d=len(x-FX,z-FZ),m=noise(x*.013,z*.014),q=noise(x*.045,z*.029)
 if(h<.5)return h<-7?0x275353:0x736049
 if(d<550&&h>70){
  let [,w,ridge,cut,n]=fuji(x,z),line=211+53*w+39*(ridge-.5)-cut*34+(n-.5)*43+13*sin(x*.07)
  let basalt=blend(0x182034,0x524656,.3+.2*q+.35*w).lerp(new T.Color(0x1a392d),ss(126,67,h+24*w))
  let ice=blend(0xb2c9e9,0xfff4dd,n*.57+q*.26+.29*ss(-37,-96,x-FX))
  // The wind strips the ridges on the high west shoulder and banks snow in the gullies.
  let westLight=ss(.07,-.423,(x-FX)/max(22,d)),bank=ss(line-4,line+12,h)
  let light=.63+.35*westLight+bank*(.31+2.32*westLight)*ss(162,286,h)
  return basalt.lerp(ice,bank).multiplyScalar(light)
 }
 if(h>7)return blend(0x12322b,0x668244,m*.73+q*.26)
 return blend(0x564e2a,0x92a24e,.48*m+.43*q)
}
function scenery(p){
 // A high-resolution eroded mantle. Radial sampling density increases near the summit.
 grid(p,600,153,(u,v)=>{
  let a=u*TAU,s=sin(a),c=cos(a),M=min(575,(FZ*.414204+FX)/max(.0001,-s-.414204*c)),
      d=.04+M*(v*.41+v*v*.59),x=FX+d*s,z=FZ+d*c,y=height(x,z)
  let h=y+(d>440?2:5)*ss(1,.87,v)-1.1*ss(.92,1,v)
  return [x,h,z,color(x,z,y)]},white,'terrain')
 // The scree is deposited along the ribs lower down.
 for(let i=0;i<1770;i++){
  let a=r(-1.5,1.5),d=r(54,410),x=FX+d*sin(a),z=FZ+d*cos(a),h=height(x,z),s=r(.36,2.5)
  if(abs(x)>z*.414-6||h<55)continue
  rock(p,color(x,z,h),x,h+4.2,z,s,s*r(.6,1.7),2*s,'terrain',[.57,a,r(-.34,.24)])
 }
 // Cirrus torn off the shoulder. A falloff texture is evaluated in the shader, never a sky card.
 let clouds=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{time:uniforms.tm,noiseField:uniforms.seedTex},
 vertexShader:`varying vec2 st; void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`uniform float time;uniform sampler2D noiseField; varying vec2 st;
 float n(vec2 v){return texture2D(noiseField,v/512.).x;}
 void main(){vec2 a=(st-.5)*2.,b=st*vec2(11.,3.)+vec2(-.15,.07)*time;
 float f=n(b)*.56+n(b*2.9)*.27+n(7.*b)*.17;
 float z=1.-smoothstep(.14,1.,dot(a,a));
 gl_FragColor=vec4(mix(vec3(.56,.68,.79),vec3(1.,.93,.83),st.y),z*smoothstep(.35,.68,f)*.46);}`})
 for(let i=0;i<16;i++){
  let s=i%2===0?-1:1,x=FX+s*r(160,293),z=FZ+r(90,315),w=min(r(151,425),2*(z*.414-abs(x)-3))
  if(w<50)continue
  let cloud=new T.Mesh(new T.PlaneGeometry(w,r(13,46)),clouds);cloud.position.set(x,r(117,219),z);p.add(cloud)
 }
}
function hairpinRoad(){
 let road=[]
 for(let i=0;i<=324;i++){
  let u=i/54,z=2982-73*cos(PI*u),y=10+14.6*(u-.971*sin(TAU*u)/TAU)
  let lo=611,hi=890
  for(let n=0;n<13;n++){
   let m=(lo+hi)*.5
   if(height(-m,z)>y)hi=m;else lo=m
  }
  road.push([-.5*(lo+hi)-1.58*sin(TAU*u)*cos(PI*u)**8,y+.39,z])
 }
 return road
}
function foliage(p){
 // Bespoke asymmetrical cryptomeria crowns, deep at the butt and ragged at the leader.
 // A feathered, folded spray, drawn in code with 3 levels of branching.
 let canvas=document.createElement('canvas');canvas.width=320;canvas.height=640
 let d=canvas.getContext('2d'),v=[],idx=[],uv=[],cs=[]
 function shoot(x,y,u,b,w,c){d.beginPath();d.moveTo(x,y);d.lineTo(u,b);d.lineWidth=w;d.strokeStyle=c;d.stroke()}
 shoot(160,638,160,9,8,'#654a39')
 for(let j=0;j<170;j++){
  let h=r(.016,.865),x=159+sin(h*16),y=h*630,k=sign(),a=(.015+h**.78*1.06)*r(69,143)*k,fall=34*h+r(-12,26)
  let c=pick(['#919f80','#bfcfb8','#f6ffc8','#c5d6ad','#a7bd80','#fcffcf'])
  shoot(x,y,x+a,y+fall,3,'#6b6c52')
  for(let j=1;j<=17;j++){
   let t=j/17,X=x+a*t,Y=y+fall*t-13*sin(t*PI)
   let dx=(.15+1.1*h)*r(11,38)*k*(1-.29*t),dy=r(-27,21)
   shoot(X,Y,X+dx,Y+dy,3,c)
   for(let g=0;g<6;g++){
    let f=g/6,U=X+dx*f,V=Y+dy*f
    shoot(U,V,U+r(6,13)*k,V+r(-14,11),r(1,3),c)
   }
  }
 }
 let texture=new T.CanvasTexture(canvas)
 for(let j=0;j<3;j++){
  let a=PI*j/3,ix=v.length/3
  for(let k of [-1,0,1]){
   v.push(k*cos(a),.101*abs(k),k*sin(a),k*.73*cos(a),1-.07*abs(k),k*.73*sin(a))
   uv.push(.5+.5*k,0,.5+.5*k,1)
   let shade=k===0?.49:1.19
   cs.push(.41*shade,.48*shade,.49*shade,1.34*shade,1.27*shade,1.12*shade)
  }
  idx.push(ix,ix+1,ix+2,ix+2,ix+1,ix+3,ix+2,ix+3,ix+4,ix+3,ix+5,ix+4)
 }
 let meshGeo=geo(v,idx,cs);meshGeo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 let treeMat=new T.ShaderMaterial({side:T.DoubleSide,vertexColors:true,uniforms:{...uniforms,cedar:{value:texture}},
 vertexShader:`uniform float tm;uniform vec3 sun;varying vec2 st;varying vec3 tone;varying float range,whorl;
 void main(){st=uv;whorl=6.28*fract(dot(instanceMatrix[3].xz,vec2(.97125,.93813)));vec4 w=instanceMatrix*vec4(position,1.);w.x+=.07*sin(dot(w.xz,vec2(.309,.071))+1.12*tm)*uv.y;
 vec4 q=modelViewMatrix*w;range=length(q.xyz);vec3 n=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*vec3(position.x,.05,position.z));
 tone=instanceColor*color*(.59+.94*max(0.,dot(n,sun)))*(.37+.63*max(0.,modelMatrix[1].y));
 gl_Position=projectionMatrix*q;}`,
 fragmentShader:`uniform sampler2D cedar;varying vec2 st;varying vec3 tone;varying float range,whorl;
 void main(){
 vec2 uv=st;
 float variance=sin(39.*st.y+whorl)+.56*sin(79.*st.y-1.7*whorl);
 uv.x+=(st.x-.5)*(.131*variance+.079*sin(whorl))+.021*sin(22.*st.y+whorl);
 vec4 n=texture2D(cedar,uv);
 if(n.a<mix(.407,.269,smoothstep(71.,270.,range)))discard;
 vec3 c=tone*n.rgb;if(st.y<.113)c*=vec3(1.07,.616,.41);
 gl_FragColor=vec4(mix(c,vec3(.337,.421,.551),.109*smoothstep(41.,1620.,range)*(1.-smoothstep(2100.,5280.,range))),1.);}`})
 let trees=[],shade=[0x2a4937,0x18483b,0x19402f,0x375939,0x375c39,0x203e32,0x17372f,0x477439,0x485b29]
 for(let i=0;i<77500;i++){
  let z=r(658,3190),x=r(-1,1)*(z*.414-9),h=height(x,z),d=summit(x,z),u=len(x-FX,z-FZ)
  if(abs(x)<14||h<3||h>113+44*noise(x*.02,z*.022)||d<32||abs(z-2880)<10||lakeD(x,z)<1.05||near(x,z,-492,2748,82,82))continue
  if(near(x,z,-330,2809,380,68)&&h<13||abs(x-PX)<6&&z>PZ&&z<2860)continue
  if(noise(x*.008,z*.011)<.21&&rand()<.79)continue
  if(near(x,z,-284,2809,48,44)&&abs(x+249+.8*(z-2758))<12)continue
  let H=r(5,17.4)*(1.06-.44*ss(83,159,h)),w=H*r(.183,.271)
  trees.push([x,h-1.8+(u<442?4.6:0),z,w,H,pick(shade)])
 }
 // A dense belt of young cryptomeria in the gullies, with staggered upper edges.
 let savedSeed=seed,oldCount=trees.length
 for(let i=0;i<550;i++){
  let a=r(-1.43,1.52),d=r(212,476),x=FX+d*sin(a),z=FZ+d*cos(a)
  for(let j=0;j<8;j++){
   let X=x+r(-14,14),Z=z+r(-11,11),h=height(X,Z)
   if(abs(X)>Z*.414-9||abs(X)<31||h>119+17*sin(.021*X)+27*noise(.047*X,.047*Z)||h<12)continue
   let H=r(6.9,15.1),w=H*r(.194,.326)
   trees.push([X,h+2.9,Z,w,H,pick(shade)])
  }
 }
 let g=new T.InstancedMesh(meshGeo,treeMat,trees.length)
 seed=savedSeed
 trees.forEach(([x,y,z,w,H,c],i)=>{
  if(i===oldCount)savedSeed=seed
  tmp.position.set(x,y,z);tmp.scale.set(w,H,w);tmp.rotation.set(r(-.09,.09),r(-3,3),r(-.07,.07));tmp.updateMatrix()
  g.setMatrixAt(i,tmp.matrix);g.setColorAt(i,new T.Color(c))
 });g.computeBoundingSphere();p.add(g)
 seed=savedSeed
 // Follow a gently rising contour on the western shoulder rather than cutting
 // straight across the grade. The downhill side is held by a stone revetment.
 let road=hairpinRoad()
 grid(p,324,2,(u,v,i,j)=>{
  let [x,y,z]=road[i]
  return [x+[-1.72,2.17,2.34][j],y+[0,0,-7.21][j],z,[0xffebcb,0xe9d3b1,0x685d49][j]]
 },white,'terrain')
 for(let i=1;i<road.length;i++){
  let [x,y,z]=road[i],[X,Y,Z]=road[i-1]
  if(i%54<7||i%54>48){
   rod(p,0x9f9586,[x+2,y+.51,z],[X+2,Y+.51,Z],.105,'iron')
   cyl(p,0xb6b3ab,x+2,y+.3,z,.097,.54,.093)
  }
 }
 for(let i=0;i<850;i++){
  let a=rand()*TAU,d=r(1.02,1.17),x=-517+245*d*sin(a),z=2546+150*d*cos(a),y=height(x,z),s=r(.3,2.7)
  if(y<-.5||near(x,z,-490,2700,35,23))continue
  rock(p,pick([0x424342,0x433d39,0x464c49,0x677161]),x,y,z,s,s*r(.5,1.4),s*.95,'terrain',[0,a,0])
 }
}
function sakura(p,x,y,z,h=6,close=false){
 if(z>PZ&&z<2800&&abs(x-PX+.192*(z-PZ))<8.7)return
 if(z>2776&&z<2846&&abs(x-PX+.81*(z-2758))<10.1)return
 let dark=pick([0x472e25,0x54342e,0x463435,0x291d1e]),lean=r(-.14,.14),n=close?10:5
 rod(p,dark,[x,y-.63,z],[x+h*lean,y+.49*h,z],h*.036,'wood')
 for(let i=0;i<n;i++){
  let a=i*2.4,k=h*r(.21,.47),s=sin(a),c=cos(a),X=x+s*k+h*lean,Z=z+c*k,Y=y+h*r(.61,.95)
  let end=[X,Y,Z],mid=[X-.4*k*s,Y-h*.23,Z-.41*k*c]
  rod(p,dark,[x+h*lean*.61,y+.3*h,z],mid,h*.021,'wood')
  rod(p,dark,mid,end,h*.011,'wood')
  for(let j=0;j<(close?9:2);j++){
   let w=h*(close?r(.071,.165):r(.2,.32)),u=X+r(-.165,.165)*h,v=Y+r(-.1,.09)*h,b=Z+r(-.144,.144)*h
   if(close)rod(p,dark,[X,Y-.03*h,Z],[u,v,b],.019,'wood')
   branches.push([u,v,b,w,blossom(),close?4:3,j])
  }
 }
}
function drift(p,x,y,z,w,h,d,count,size=.012){
 let g=local(p,x,y,z,210),pos=[],rgb=[],idx=[]
 for(let j=0;j<count;j++){
  let a=r(-w,w),b=r(-h,h),c=r(-d,d),i=j*4,s=size*r(.63,1.1),u=r(.34,1)
  pos.push(a-s,b,c,a,b+s*u,c+s,a+s,b,c,a,b-s,c-s*u)
  idx.push(i,i+1,i+2,i,i+2,i+3)
  let color=new T.Color(blossom());for(let k=0;k<4;k++)color.toArray(rgb,rgb.length)
 }
 let obj=mesh(g,geo(pos,idx,rgb),white,'cloth'),v=obj.geometry.attributes.position
 animate(g,t=>{for(let i=0;i<count;i++){
  let a=t*(.7+hash(i))+i*7.83,b=mod(pos[i*12+1]-t*(.37+hash(i,4)*.53),2*h)-h-pos[i*12+1]
  for(let j=i*12;j<i*12+12;j+=3){v.array[j]=pos[j]+.79*sin(a)+.4*cos(2*a)+.7*sin(t*.53);v.array[j+1]=pos[j+1]+b;v.array[j+2]=pos[j+2]+.5*cos(a)+.28*sin(2.1*a)}
 }v.needsUpdate=true},220)
}
// Draw the buds, calyces, five petals and scattered stamens onto one cutout texture.
// Use it on crossed, pitched twigs throughout each crown, with no view-facing rotation.
let branches=[]
function flowerSprays(p){
 let sheet=document.createElement('canvas');sheet.width=sheet.height=768
 let d=sheet.getContext('2d'),c=['#fffdfa','#ffedf0','#ffe4e6','#fec7d3','#ffc5d6','#efb5c2','#eb94a9']
 function stroke(x,y,u,v,w,color){
  d.strokeStyle=color;d.lineWidth=w;d.beginPath();d.moveTo(x,y);d.lineTo(u,v);d.stroke()
 }
 for(let j=0;j<88;j++){
  let a=j*2.4,b=Math.sqrt(rand())*282,x=384+cos(a)*b,y=388+sin(a)*b
  stroke(384,614,x,y,1.6,'#7b403c')
  for(let h=0;h<16;h++){
   let u=x+r(-51,51),v=y+r(-58,58),s=r(4.45,10)
   stroke(x,y,u,v,.81,'#b86b73')
   d.fillStyle=pick(c)
   for(let k=0;k<5;k++){
    let t=a+k*1.257
    d.beginPath();d.ellipse(u+s*.61*sin(t),v+s*.61*cos(t),s*.44,s*.71,-t,0,TAU);d.fill()
   }
   d.fillStyle='#c56376';d.beginPath();d.arc(u,v,s*.35,0,TAU);d.fill()
   d.fillStyle='#f8c14d';d.fillRect(u,v,s*.25,s*.25)
  }
 }
 let tex=new T.CanvasTexture(sheet),material=new T.ShaderMaterial({side:T.DoubleSide,uniforms:{...uniforms,spray:{value:tex}},
 vertexShader:`varying vec2 st;varying vec3 shade;varying float range;uniform float tm;uniform vec3 sun;
 void main(){st=uv;
 vec4 w=instanceMatrix*vec4(position,1.);
 w.x+=.054*sin(dot(w.xz,vec2(.379,.67))+tm*2.1)*uv.y;
 vec3 n=mat3(modelMatrix)*normalize(mat3(instanceMatrix)*vec3(.1,.68,.52));
 vec4 q=modelViewMatrix*w;range=length(q.xyz);
 shade=instanceColor*(.53+.24*abs(dot(sun,n))+.24*uv.y)*(.25+.75*max(0.,modelMatrix[1].y));
 gl_Position=projectionMatrix*q;}`,
 fragmentShader:`uniform sampler2D spray;varying vec2 st;varying vec3 shade;varying float range;
 void main(){vec4 f=texture2D(spray,st);if(f.a<mix(.428,.234,smoothstep(25.,166.,range)))discard;
 vec3 q=f.rgb*f.rgb*shade;gl_FragColor=vec4(mix(q,vec3(.51,.59,.71),.139*smoothstep(5.,552.,range)*(1.-smoothstep(1850.,4000.,range))),1.);}`
 })
 let obj=new T.InstancedMesh(new T.PlaneGeometry(2,2),material,branches.reduce((n,b)=>n+b[5],0)),index=0
 for(let [x,y,z,w,c,n] of branches){
  for(let k=0;k<n;k++){
   let a=(x+y)*1.84+TAU*k/n
   tmp.position.set(x+sin(a)*w*.35,y+r(-.19,.31)*w,z+cos(a)*w*.35)
   tmp.rotation.set(r(-1.26,.37),a,r(-.61,.75),'YXZ')
   tmp.scale.set(w*r(.893,1.42),w*r(.698,1.32),1);tmp.updateMatrix()
   obj.setMatrixAt(index,tmp.matrix);obj.setColorAt(index++,new T.Color(c).multiplyScalar(r(.71,1.27)))
  }
 }
 obj.computeBoundingSphere();p.add(obj);branches=[];tmp.rotation.order="XYZ"
}

// For these shallow mirrors trace a small set of local reflection proxies, including
// offscreen catenary, rather than re-render the disc. Rows and banks are meshes.
const runX=t=>957*sin(Math.asin(-394/957)+(t-14.1)*.085),moveTime=t=>mod(t-14.1+6,TAU/.085)-6,
  step=t=>ss(-.09,.52,t)-ss(3.3,4.3,t),lift=t=>ss(-.09,.14,t)-ss(.32,.56,t)+ss(3.3,3.69,t)-ss(3.98,4.3,t),
  trac=t=>3096+12*sin((t-14)*.085+.23)
function paddyMirrors(p){
 let surface=new T.ShaderMaterial({side:T.DoubleSide,uniforms:{...uniforms,trainLoc:{value:0},birdMove:{value:V()},tractorLoc:{value:0}},
 vertexShader:`varying vec3 v,eye; void main(){v=position;eye=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`
 uniform sampler2D seedTex;uniform vec3 sun,birdMove;uniform float tm,trainLoc,tractorLoc,side;
 varying vec3 v,eye;
 float n(vec2 q){return texture2D(seedTex,q*.001953125).r;}
 float f(vec2 q){return n(q)*.56+.26*n(2.4*q)+.18*n(5.5*q);}
 float line(vec2 p,vec2 a,vec2 b,float r){vec2 d=b-a;return 1.-smoothstep(.78*r,1.19*r,length(p-mix(a,b,clamp(dot(p-a,d)/dot(d,d),0.,1.))));}
 float band(float a,float b,float p){return step(a,p)*step(p,b);}
 void main(){
 vec3 view=normalize(v-eye);vec2 uv=v.xz;float D=distance(v,eye),day=smoothstep(0.,.5,eye.y);
 float s=tm*.28;vec2 k=uv*vec2(2.7,10.);
 vec2 wind=vec2(f(k+vec2(-s,s)),f(k*2.1-vec2(s,2.*s)))-.5;
 vec2 e=uv-vec2(-322.,2905.6);
 float t=birdMove.x-.52;vec2 d=e-vec2(.137,.039);float radius=length(d);
 float q=radius-t*1.144;
 float pulse=sin(q*75.)*exp(-abs(q+.095)*8.4)*smoothstep(0.,.12,t)*(1.-smoothstep(1.1,2.32,t));
 float rim=cos(q*75.)*exp(-abs(q+.095)*8.4)*smoothstep(0.,.12,t)*(1.-smoothstep(1.1,2.32,t));
 // Short intersecting bow waves from the front and rear pairs of lugged tyres.
 vec2 wheels=vec2(abs(uv.x+322.)-.721,uv.y-tractorLoc);
 vec2 fw=wheels-vec2(0.,.99),bw=wheels+vec2(0.,.75);
 vec2 whiteLeg=uv-vec2(-320.13,3094.);
 float src=length(fw*vec2(1.3,1.01));
 float other=length(bw*vec2(1.52,.85));
 float egretd=length(whiteLeg),birdRing=sin(44.*egretd-4.2*tm)*exp(-4.7*egretd);
 // Short broken wave trains sweep back from the tyre shoulders.
 float crestF=src+.49*fw.y+.151*wind.x,crestB=other+.42*bw.y+.107*wind.y;
 float wash=(sin(26.*crestF-tm*6.32)+.31*cos(37.*crestF-tm*8.15+fw.x))*exp(-1.52*src)
   +.76*sin(crestB*33.-tm*8.56)*exp(-1.54*other);
 wash*=.643+.42*wind.y+.167*sin(uv.x*19.3+.53*tm);
 vec2 surf=wind*(.042+.059*smoothstep(1.,10.,D))+.087*pulse*normalize(d+1e-4)+.124*wash*normalize(vec2(wheels.x*sign(uv.x+322.),wheels.y)+.001)+.21*birdRing*normalize(whiteLeg+.001);
 vec3 N=normalize(vec3(surf.x,1.,surf.y));

 vec3 R=reflect(view,N);float fres=pow(1.-abs(dot(view,N)),3.);
 vec3 sky=mix(vec3(.236,.32,.457),vec3(.061,.164,.354),smoothstep(.04,.67,R.y));
 float cloud=f(R.xz*vec2(6.,33.)+s*.17);sky=mix(sky,vec3(.95,.88,.79),smoothstep(.53,.78,cloud)*.4);
 float glint=max(0.,dot(R,sun));sky+=vec3(.75,.46,.27)*pow(glint,24.);
 float mud=f(uv*3.5)+.38*n(uv*88.);
 vec3 bed=vec3(.136,.125,.08)*(.46+mud)+vec3(.013,.015,.02);
 vec3 ref=sky;
 if(R.z<-.03){
  vec2 slope=R.xy/(-R.z);vec2 m=vec2(uv.x+437.,0.)+slope*(uv.y-1800.);
  float peak=332.*pow(max(0.,1.-max(0.,abs(m.x)-33.)/630.),1.68);
  float tree=27.+19.*n(m*vec2(.11,.004))+7.*n(m*.47);
  ref=mix(ref,mix(vec3(.068,.127,.18),vec3(.51,.61,.74),smoothstep(175.,258.,m.y+n(m*.1)*41.)),step(m.y,max(peak,tree)));
  vec2 b=vec2(uv.x,1.16)+slope*(uv.y-2880.);
  float post=abs(mod(b.x,36.)-18.);
  if(b.x>-800.&&b.x<765.&&uv.y>2880.){
   float trainX=b.x-trainLoc;
   float mask=band(16.85,20.63,b.y)*step(abs(trainX),50.);
   if(abs(trainX)>41.)mask*=step(b.y,20.63-.25*(abs(trainX)-41.));
   vec3 whiteTrain=mix(vec3(.78,.86,.91),vec3(.024,.06,.126),max(band(17.74,18.17,b.y),band(18.44,19.62,b.y)*step(.24,fract(trainX/1.8))));
   ref=mix(ref,whiteTrain,mask);
   if(b.y<16.83&&(b.y>13.58||post<1.32))ref=vec3(.128,.16,.19);
   float wire=abs(b.y-22.12);
   float sag=abs(b.y-(22.55+.00148148*pow(18.-post,2.)));
   if((min(wire,sag)<.094||post<.14)&&b.y<23.88)ref*=.13;
  }
  // The red bonnet, wheel wells, tractor driver, and the ROPS bar.
  vec2 a=vec2(uv.x+322.,0.)+slope*(uv.y-tractorLoc);
  if(uv.y>tractorLoc&&abs(a.x)<1.12){
    float x=abs(a.x);
    if((x>.5&&x<.82&&a.y<1.3)||(x<.75&&a.y<.72))ref=vec3(.013,.02,.026);
    if((x<.43&&a.y<1.33&&a.y>.56)||(x>.48&&x<.97&&a.y>1.21&&a.y<1.48))ref=vec3(.65,.036,.016);
    if(x<.24&&a.y>1.33&&a.y<1.98)ref=vec3(.089,.097,.155);
    if(a.y>1.93&&a.y<2.1&&x<.3)ref=vec3(.68,.44,.16);
    if(x<.62&&a.y<2.29&&(x>.58||a.y>2.23))ref=vec3(.06,.08,.087);
  }
  // The S-curved throat, body, bill and stepping toes are evaluated in the same
  // clock as the wader. Perturb the reflected ray, not the object's silhouette.
  if(e.y>-.18&&e.y<2.4&&abs(e.x)<2.){
    vec2 a=vec2(e.x,0.)+slope*e.y;float stride=birdMove.y,lift=birdMove.z;
    vec2 b=a-vec2(stride*.061,0.);
    vec2 knee=vec2(-.037+.108*stride-.072*lift,.174+.084*lift);
    vec2 ankle=vec2(-.015+.151*stride,-.013+.141*lift);
    float leg=max(line(a,vec2(-.057,.38),vec2(-.127,.179),.009),line(a,vec2(-.127,.179),vec2(-.086,-.035),.009));
    leg=max(leg,max(line(a,vec2(.02+.061*stride,.38),knee,.009),line(a,knee,ankle,.01)));
    leg=max(leg,line(a,ankle,ankle+vec2(.093,-.03),.004));
    ref=mix(ref,vec3(.014,.02,.026),leg);
    float body=1.-smoothstep(.81,1.03,length((b-vec2(-.033,.41))*vec2(4.68,8.4)));
    body=max(body,max(line(b,vec2(.067,.42),vec2(.133,.55),.048),line(b,vec2(.133,.55),vec2(.054,.691),.03)));
    body=max(body,max(line(b,vec2(.054,.69),vec2(.129,.866),.026),line(b,vec2(.117,.865),vec2(.18,.866),.042)));
    ref=mix(ref,vec3(.86,.91,.95),body);
    ref=mix(ref,vec3(.89,.41,.036),line(b,vec2(.20,.87),vec2(.317,.84),.01));
  }
 }
 float sunZ=(uv.y-2880.)*.77273+1.16;
 float sx=uv.x-(sunZ-1.16)*1.098;
 float car=1.-smoothstep(48.,50.5,abs(sx-trainLoc));
 float deck=(1.-smoothstep(2.8,3.26,abs(sunZ-15.5)));
 float shade=max(deck,car*(1.-smoothstep(2.41,2.96,abs(sunZ-18.98))));
 shade*=band(-778.,720.,sx);
 float birdShadow=1.-smoothstep(.57,1.06,length((e-vec2(.42,.53))*vec2(2.9,3.8)));
 float vehicle=1.-smoothstep(.77,1.,length((uv-vec2(-320.7,tractorLoc+1.46))*vec2(.51,.4)));
 vec3 water=mix(bed,ref,.42+.47*fres);
 water*=1.-max(.42*shade,.41*max(birdShadow,vehicle));
 water+=.8*pow(glint,280.)*(1.-shade)+vec3(.095,.117,.134)*rim;
 water+=.093*wash+.166*birdRing+.081*smoothstep(.18,.54,abs(wash));
 water+=.036*(f(uv*136.)-.5)+.023*(n(k*3.-s)-.5);
 gl_FragColor=vec4(max(vec3(.005),water)*(.28+.72*day),1.);}`})
 let waterMesh=new T.Mesh(new T.PlaneGeometry(1300,315).rotateX(-PI/2).translate(-26,PW,3002),surface)
 p.add(waterMesh)
 animate(waterMesh,t=>{
  surface.uniforms.trainLoc.value=runX(t);surface.uniforms.tractorLoc.value=trac(t)
  let x=moveTime(t);surface.uniforms.birdMove.value.set(x,step(x),lift(x))
 })
}
function fields(p){
 paddyMirrors(p)
 // Parallel hand-built bunds and a partly sealed road beside an irrigation race.
 let rows=[2855,2890,2926,2957,2996,3032,3066,3133,3158]
 let v=[],idx=[],cs=[]
 function blade(x,y,z,h,b,c){
  let a=rand()*TAU,u=cos(a),w=sin(a),l=v.length/3
  v.push(x-b*u,y,z+b*w,x+b*u,y,z-b*w,x+w*.19*h,y+h*.72,z+u*.19*h,x+w*.46*h,y+h,z+u*.46*h)
  idx.push(l,l+1,l+2,l,l+2,l+3)
  let C=new T.Color(c);for(let k of [.32,.42,.84,1.56])cs.push(C.r*k,C.g*k,C.b*k)
 }
 for(let i=0;i<rows.length;i++){
  let z=rows[i]
  box(p,0x514635,-26,1.15,z,1298,.4,1.19,'terrain');box(p,0x688039,-26,1.34,z,1298,.16,1.06,'leaf')
  if(i===0)continue
  for(let x=-674+(i%3)*9;x<585;){
   let w=r(34,61),y=rows[i-1]+1,d=z-y-1
   if(near(x,0,-322,0,12,1)){x+=15;continue}
   box(p,0x574b28,x,1.13,y+d/2,.89,.49,d+1,'terrain');box(p,0x829039,x,1.38,y+d/2,.76,.09,d+1,'leaf')
   if(i===7&&abs(x+322)<57){
    let saved=seed;seed=hash(floor(x),126)*4294967295
    for(let j=0;j<460;j++){
     let Z=r(y-.331,y+d+.331),X=x+r(-.501,.501)+.151*sin(Z*.692),s=r(.049,.196)
     rock(p,pick([0x6c7522,0x7d8c39,0x959f41,0x566b1e]),X,1.416,Z,s,s*.68,s*1.31,'leaf')
     for(let k=0;k<4;k++)blade(X+r(-.066,.066),1.383,Z,s*r(1.1,2.1),.019,pick([0x779721,0x97b632,0x668619]))
    }
    seed=saved
   }
   if(x+w>600||i===7&&x<-310&&x+w>-339){x+=w;continue}
   let N=floor(rand()*4)
   if(N>0&&!(i===2&&x<-302&&x+w>-342)){
    let c=pick([0x739725,0x9eb73b,0xb3c846,0x789c36,0x466e24]),h=.055*N
    for(let j=.51;j<w-.48;j+=1.15){
     box(p,c,x+j,PW+h*.26,y+d/2,.075+h*.64,h*.44,d,'leaf')
     if(abs(x+j+322)<103&&z>2926)for(let a=.21;a<d;a+=.52)blade(x+j+r(-.08,.08),PW,y+a,h*r(1.2,2.1),.066,c)
    }
   }
   x+=w
  }
  for(let j=0;j<1200;j++){
   let X=r(-375,-273),Z=z+r(-.65,.65),h=r(.083,.34)
   blade(X,1.36,Z,h,.041,pick([0x9cab3a,0x768325,0xaaad40,0x6c871f]))
   if(j%8===0)rock(p,pick([0x78912c,0x556b21,0x7c8432]),X,1.386,Z,h*1.5,h*.65,h*1.11,'leaf')
  }
 }
 // Irregular clumps of the last spring growth before the bund is cut by hand.
 let savedSeed=seed
 for(let j=0;j<2310;j++){
  let x=r(-365,-277),z=.336*sin(x*.49)+r(-1.321,1.207),y=1.382+(.152+.069*sin(x*.48))*cos(z*1.57)
  let h=r(.137,.314)*(.75+.24*sin(x*1.43)+.54*noise(x*.52,z*.87))
  for(let i=0;i<6;i++)blade(x+r(-.097,.097),y,3066+z+r(-.106,.106),h*r(.74,1.39),r(.017,.037),pick([0xc2c354,0x8a9c32,0x92b24e,0x789137,0x445e22]))
 }
 seed=savedSeed
 mesh(p,geo(v,idx,cs),green,'leaf')
 // Rice at the waterline. The transplanter has left an open turning pocket.
 for(let [X,Z,reach] of [[EX,EZ,110],[-322,3103,210]]){
  let g=local(p,X,PW,Z,reach),v=[],idx=[],c=[]
  for(let i=-42;i<=42;i++)for(let k=-33;k<=32;k++){
   let x=i*.32+r(-.017,.017),z=k*.24+r(-.018,.018)
   if(Z===EZ?abs(x)<.59&&abs(z)<1.38||z<-1.5&&abs(x)<2.5:abs(x)<3.5+.38*z)continue
   for(let j=0;j<4;j++){
    let h=r(.083,.238),a=r(-PI,PI),u=sin(a),w=cos(a),s=v.length/3,b=r(.003,.009),X=x+r(-.019,.019),Z=z+r(-.019,.019)
    for(let f of [0,.48,1]){
     for(let side of S){
      let t=b*side*(1.-f*f*.97)
      v.push(X+t*w+f*f*u*h*.49,h*f-.006,Z-t*u+f*f*w*h*.49)
      let q=r(.68,1.21)*(.25+.97*f);c.push(.34*q,.56*q,.024*q)
     }
    }
    idx.push(s,s+1,s+2,s+2,s+1,s+3,s+2,s+3,s+4,s+4,s+3,s+5)
   }
  }
  mesh(g,geo(v,idx,c),green,'leaf')
  for(let i=0;i<75;i++){
   let x=r(-3,3),z=r(-3,3)
   add(g,'e',blossom(),x,.003,z,.005,.0013,.011,'cloth',[0,r(-3,3),0])
  }
 }
 // Work the two closest mud edges into a wavering crest, with exposed
 // scuffs, runnels, creeping plants and the occasional yellow mustard stem.
 let edge=local(p,-322,0,3066,390)
 for(let row of [3066,3032,2996,2926,2890]){
  let deta=row===3066
  grid(edge,deta?488:198,8,(u,t)=>{
   let x=(u-.5)*118,z=row-3066+(t-.5)*2.83+.341*sin(x*.49)+.423*(noise(x*1.42,row)-.5),
    n=noise(x*.29,row*.61),crest=.106+.076*sin(x*.48)+.21*n+.101*noise(x*3.1,z*2.47)
   return [x,1.087+(.238+crest)*sin(PI*t),z,
     blend(0x594327,0x5b7422,ss(.15,.57,sin(PI*t))*.74+.23*n)]
  },pine,'terrain')
  for(let j=0;j<(deta?1220:290);j++){
   let x=r(-53,53),z=row-3066+.336*sin(x*.49)+r(-1.175,1.175),w=r(.055,.338)
   let y=1.459+(.148+.069*sin(x*.48))*cos((z+3066-row)*1.57)+r(-.09,.04)
   rock(edge,pick([0x748433,0x879632,0x77822e,0x576521,0x556126,0x505e23]),x,y,z,w,w*.71,w*.83,'leaf')
   if(deta&&j%7===0){
    rod(edge,0x617322,[x,y,z],[x+.09,y+.277,z],.008)
    rock(edge,0xfaca43,x+.09,y+.277,z,.033,.031,.033,'leaf')
   }
  }
 }
 let road=3058
 box(p,0x6f6147,-25,1.36,road,1300,.76,5.6,'terrain')
 box(p,0x676260,-25,1.74,road,1300,.14,4.3,'asphalt')
 for(let k of S)box(p,0x91866e,-25,1.72,road+2.22*k,1300,.11,.17)
 for(let i=-650;i<600;i+=24){
  box(p,0xb7b8ac,i,1.53,road+3.25,.17,1.05,.15);box(p,0xd07d26,i,2.03,road+3.25,.19,.12,.17)
 }
 for(let i=0;i<33;i++){
  let x=r(-478,-201),z=pick([2977,3013,3038,3076,3060])+r(-4,4)
  if(abs(z-road)<4||abs(x+322)<7)continue
  let C=pick([0x853d30,0x3e4c5b,0x366e7e,0x797879,0xbd9150])
  let yaw=r(-PI,PI),fk=(u,v,w)=>[x+u*cos(yaw)+w*sin(yaw),PW-.07+v,z+w*cos(yaw)-u*sin(yaw)]
  for(let k of S){
   rod(p,ink,fk(k*.18,.07,k*.1),fk(k*.09,.78,.02),.082)
   cyl(p,0x2f3330,...fk(k*.164,.18,k*.08),.096,.42,.122,'base',[0,yaw,0])
  }
  let a=i%3===0?-.11:.9
  add(p,'e',C,...fk(0,.78+.39*cos(a),.38*sin(a)),.246,.48,.18,'cloth',[a,yaw,0,'YXZ'])
  egg(p,0xc7926f,...fk(0,.78+.8*cos(a),.78*sin(a)),.128,.143,.134)
  cone(p,0xdaad57,...fk(0,.84+.88*cos(a),.88*sin(a)),.319,.21,.319,'cloth',[a*.48,yaw,0,'YXZ'])
  for(let k of S)rod(p,C,fk(k*.21,.78+.53*cos(a),.54*sin(a)),fk(k*.28,.35+.52*cos(a),.6*sin(a)+.19),.065)
  if(i%4===0)box(p,0x366735,x+.65,PW+.092,z,.43,.17,.67,'leaf')
 }
 tmp.rotation.order='XYZ'
}

function heron(p){
 let g=local(p,EX,PW,EZ,470),b=group(g),brow=group(b,.138,.858,0),ivory=0xfffbed,shade=0xd6dce1
 // A swept cross-section keeps the throat continuous from breast to nape.
 let points=[[-.065,.406,.096],[.03,.398,.107],[.099,.436,.086],[.145,.515,.061],[.132,.573,.041],[.062,.661,.032],[.061,.738,.029],[.09,.815,.026],[.122,.854,.033],[.165,.861,.029]]
 let curve=new T.CatmullRomCurve3(points.map(([x,y])=>V(x,y,0)))
 grid(b,22,66,(u,t)=>{
  let a=u*TAU,P=curve.getPoint(t),q=curve.getTangent(t),i=min(8,floor(t*9)),w=mix(points[i][2],points[i+1][2],t*9-i)*(1+.012*sin(a*19+6*t))
  return [P.x-q.y*w*cos(a),P.y+q.x*w*cos(a),w*sin(a),blend(shade,ivory,.64+.29*cos(a))]
 },white)
 egg(b,ivory,-.036,.418,0,.225,.122,.114,'cloth',[0,0,-.086])
 for(let k of S){
  egg(b,0xebece9,-.063,.436,.062*k,.181,.083,.054,'cloth',[0,.074*k,.072])
  for(let j=0;j<16;j++){
   let f=j/15,angle=.31-.42*f
   egg(b,pick([0xdfdfdc,0xeeeeea,0xfffcef,0xd3d5d4]),-.111-.073*f,.391+.09*f,k*(.096-.024*f),.105,.012,.018,'cloth',[0,-.178*k,angle])
  }
  for(let j=0;j<12;j++){
   let w=r(.19,.34),q=r(.012,.073)*k,y=r(.5,.515)
   path(b,0xfffbee,[[.024,y,q],[-w*.48,y-.008,q+.026*k],[-w*.76,y-.04,q+.017*k],[-w,y-.111,q*.7]],.00135,'cloth')
  }
  for(let i=0;i<9;i++){
   let h=.411+.011*i
   egg(b,ivory,.131+.004*i,h,.022*k,.013,.053,.014,'cloth',[0,k*.25,.35])
  }
 }
 egg(brow,ivory,.006,0,0,.072,.046,.044)
 egg(brow,0xfffee5,-.013,.011,0,.049,.033,.035)
 for(let k of S){
  add(brow,'e',0x9b7c2b,.051,.002,.026*k,.029,.008,.005,'base',[0,k*.24,.16])
  egg(brow,0x3c3521,.032,.011,.038*k,.0106,.0104,.0038)
  egg(brow,0xf9b73a,.032,.011,.04*k,.009,.009,.0037)
  egg(brow,0x100d0c,.033,.011,.043*k,.0052,.0056,.0026)
  egg(brow,white,.034,.014,.045*k,.0015,.0015,.0014,lit)
  rod(brow,0x847039,[.064,.008,.017*k],[.084,.008,.013*k],.0017)
 }
 grid(brow,18,18,(u,v)=>{
  let a=u*TAU,w=(1-v)**.75
  return [.045+.136*v,.003-.024*v+sin(a)*.015*w,cos(a)*.02*w,abs(sin(a))<.21?0x563622:sin(a)>.18?0xf5ad29:0xd56d12]
 },gold)
 let dark=0x272526
 function segment(){
  let shaft=group(g);cyl(shaft,dark,0,.5,0,.0087,1,.009)
  for(let i=0;i<11;i++)cyl(shaft,0x4e4a3d,0,.027+.028*i,0,.0093,.007,.0094)
  return (a,z)=>{let d=V(...z).sub(V(...a));shaft.position.set(...a);shaft.scale.y=d.length();shaft.quaternion.setFromUnitVectors(Y,d.normalize())}
 }
 let thigh=segment(),shin=segment(),foot=group(g),ankle=group(g)
 egg(ankle,dark,0,0,0,.011,.016,.011)
 for(let i=-1;i<=1;i++){
  let x=i===0?.106:.078,z=i*.046
  rod(foot,dark,[0,0,0],[x*.58,-.005,z*.5],.0045)
  rod(foot,dark,[x*.58,-.005,z*.5],[x,-.008,z],.0032)
  rod(foot,0x574332,[x,-.008,z],[x+.009,-.014,z],.0024)
 }
 rod(foot,dark,[0,0,0],[-.044,-.004,.012],.0039)
 path(g,dark,[[-.057,.375,-.046],[-.127,.179,-.046],[-.086,-.035,-.046]],.0092)
 egg(g,dark,-.127,.179,-.046,.011,.017,.012)
 let drops=[];for(let i=0;i<13;i++){
  let a=i*2.4,e=group(g)
  egg(e,0xcef2ff,0,0,0,.003,.005,.003,'glass');egg(e,0xf2ffff,.001,.002,0,.001,.001,.001,lit)
  drops.push([e,cos(a),sin(a),r(.42,1.45)])
 }
 animate(g,t=>{
  let q=moveTime(t),u=step(q),h=lift(q),x=-.015+.151*u,y=-.013+.141*h
  b.position.set(.061*u,.003*sin(t*3)+.012*h,0)
  brow.rotation.z=-.055+.2*h-.061*sin(t*3.7)-.25*(ss(.78,1.24,q)-ss(1.31,1.79,q));brow.rotation.y=.19*sin(t*1.9)
  let hip=[.018+.061*u,.366+.012*h,.043],knee=[-.037+.108*u-.072*h,.174+.084*h,.043]
  foot.position.set(x,y,.043);foot.rotation.z=-.67*h*(1-u)-.17*h
  thigh(hip,knee);shin(knee,[x,y,.043]);ankle.position.set(...knee)
  for(let [d,a,z,w] of drops){
   let l=.32*cl((q-.505-.019*w)/.32),b=w*l-4.9*l*l
   d.visible=b>0&&l>0;d.position.set(.154+a*l*.41,b,.042+z*l*.39)
  }
 },500)
}
function bike(p,x,y,z,motor=false){
 for(let k of S){
  let a=x+.553*k
  add(p,'t',night,a,y+.327,z,.322,.322,.33)
  add(p,'t',steel,a,y+.327,z,.292,.292,.135,'iron')
  for(let i=0;i<12;i++){let f=i*TAU/12;rod(p,steel,[a,y+.327,z],[a+.29*cos(f),y+.327+.29*sin(f),z],.004,'iron')}
  rod(p,slate,[a,y+.32,z],[x+.345*k,y+.87,z],.019,'iron')
  rod(p,slate,[a,y+.32,z],[x,y+.34,z],.017,'iron')
  rod(p,0x729e8d,[x,y+.34,z],[x+.345*k,y+.87,z],.02,'iron')
 }
 rod(p,slate,[x-.345,y+.87,z],[x+.345,y+.87,z],.021,'iron')
 rod(p,ink,[x+.35,y+.87,z],[x+.29,y+1.08,z],.02)
 rod(p,steel,[x+.29,y+1.08,z-.26],[x+.29,y+1.08,z+.26],.016)
 egg(p,0x412f25,x-.345,y+.923,z,.14,.048,.09)
 add(p,'t',ink,x,y+.344,z+.067,.099,.099,.09)
 if(motor)box(p,0xb9b7a8,x-.592,y+.786,z,.25,.23,.27)
}
function tractor(p){
 let g=group(p,EX,PW,3099),red=0xc52213,wheels=[]
 box(g,night,0,.55,0,.79,.37,2.61,'iron')
 for(let d of S){
  let x=.72*d
  for(let j=0;j<2;j++){
   let R=j?.414:.629,z=j?1:-.75
   cyl(g,0x211e1b,x,R-.061,z,R,.34,R,'base',[0,0,PI/2])
   cyl(g,0xb72e17,x+.18*d,R-.061,z,R*.6,.042,R*.6,'iron',[0,0,PI/2])
   cyl(g,0x433c31,x+.21*d,R-.061,z,R*.26,.067,R*.26,'iron',[0,0,PI/2])
   let tread=group(g,x,R-.061,z)
   wheels.push([tread,R])
   for(let i=0;i<22;i++){let a=i*TAU/22;box(tread,pick([0x312b23,0x1b1d1d,0x403121]),0,R*cos(a),R*sin(a),.366,.064,.071,'base',[a,.27*d,0])}
  }
  box(g,red,x,1.261,-.74,.478,.15,1.45,'iron')
  box(g,0xdf3520,x,1.159,-.047,.481,.319,.096)
  box(g,0x4d4641,.54*d,1.64,-1.03,.062,1.42,.071,'iron')
  box(g,0xffdc89,.355*d,.945,1.41,.126,.082,.045,lit)
  box(g,0xffbb31,x,1.44,-.78,.091,.12,.08,lit)
  box(g,red,d*.871,.596,-1.84,.15,.73,.071)
 }
 box(g,0x474331,0,2.338,-1.03,1.129,.078,.087,'iron')
 box(g,red,0,.927,.755,.889,.591,1.265,'iron')
 box(g,0xf13b1b,0,1.246,.74,.833,.118,1.25,'iron')
 box(g,0x26252b,0,1.031,1.394,.523,.348,.041)
 for(let j=-6;j<=6;j++)box(g,0x65605a,j*.039,1.021,1.42,.009,.288,.024,'iron')
 cyl(g,steel,.382,1.56,.431,.041,.729,.041,'iron')
 box(g,ink,0,.882,1.51,1.057,.094,.12)
 box(g,0x353637,0,.89,-.628,.641,.179,.64)
 box(g,0x404832,0,.444,-1.84,2.06,.24,.41)
 for(let i=-4;i<=4;i++)cyl(g,0x43591b,i*.219,.652,-1.84,.098,.235,.1,'leaf')
 let c=0x25455e
 egg(g,c,0,1.31,-.52,.259,.403,.159,'cloth',[.12,0,0])
 egg(g,0xbf8051,0,1.81,-.455,.141,.179,.132)
 cone(g,0xe3ad52,0,1.98,-.45,.35,.204,.35,'cloth')
 for(let i=0;i<28;i++){let a=i*TAU/28;rod(g,0x98652e,[0,2.079,-.45],[.346*sin(a),1.876,.346*cos(a)-.45],.004)}
 for(let k of S){
  path(g,night,[[k*.14,1.01,-.561],[k*.22,1.02,-.093],[k*.224,.621,.135]],.094)
  path(g,c,[[k*.185,1.552,-.553],[k*.312,1.276,-.339],[k*.191,1.309,-.092]],.076,'cloth')
  egg(g,0xf1dec9,k*.19,1.31,-.086,.055,.048,.079)
 }
 add(g,'t',ink,0,1.237,-.046,.221,.221,.218,'base',[-1.15,0,0])
 let driver=local(g,0,0,0,94)
 egg(driver,0x201e21,0,1.859,-.504,.147,.123,.143)
 for(let k of S){
  egg(driver,0xbb724f,k*.136,1.794,-.444,.022,.033,.022)
  egg(driver,0x2b2420,k*.058,1.815,-.333,.019,.009,.008)
  rod(driver,0x4f3425,[k*.032,1.839,-.335],[k*.087,1.84,-.355],.006)
  rod(driver,0x323124,[k*.171,1.865,-.425],[k*.056,1.643,-.361],.0031)
  box(driver,0x516b7a,.129*k,1.424,-.363,.136,.117,.026,'cloth')
 }
 egg(driver,0xb5724a,0,1.783,-.319,.021,.033,.021)
 path(driver,0x5c3727,[[-.042,1.742,-.339],[0,1.736,-.332],[.042,1.742,-.339]],.004)
 for(let j=0;j<18;j++)cyl(driver,0xa97c39,0,1.884+.01*j,-.45,.349-.0167*j,.002,.349-.0167*j)

 for(let k of S){
  box(driver,0x57646c,k*.483,.56,.11,.157,.038,.697,'iron')
  box(driver,night,k*.402,.513,1.679,.17,.124,.037)
  rod(driver,steel,[k*.48,.578,-.083],[k*.482,1.127,.137],.019,'iron')
  box(driver,0x876932,k*.487,.698,.842,.014,.087,.806)
 }
 animate(g,t=>{
  let z=trac(t);g.position.z=z
  for(let [wheel,radius] of wheels)wheel.rotation.x=(z-3099)/radius
 })
 // A second white bird is stalking the new furrow rather than the train.
 let h=group(p,-320.13,PW,3094)
 egg(h,white,0,.39,0,.212,.127,.089)
 path(h,white,[[.099,.413,0],[.141,.565,0],[.081,.72,0],[.11,.851,0]],.032)
 egg(h,0xfffcf5,.145,.859,0,.067,.043,.043)
 rod(h,0xf1a823,[.183,.858,0],[.314,.827,0],.013)
 for(let d of S)rod(h,0x352e27,[d*.049,.334,0],[.098*d,-.026,.014],.011)

}
function glide(p){
 let f=local(p,-322,9.6,3085,344),ivory=0xfffcf4
 egg(f,ivory,0,0,0,.073,.095,.249,'cloth')
 path(f,ivory,[[0,-.019,.13],[0,-.061,.279],[0,.039,.333],[0,.121,.27],[0,.162,.312]],.034)
 egg(f,white,0,.151,.347,.046,.043,.087)
 rod(f,0xf6bb35,[0,.146,.411],[0,.124,.542],.012)
 for(let k of S){
  egg(f,ink,.037*k,.162,.376,.007,.008,.007)
  rod(f,night,[k*.036,-.048,-.111],[k*.062,-.108,-.519],.0092)
  for(let u of S)rod(f,night,[k*.062,-.108,-.519],[k*.063+.023*u,-.113,-.587],.004)
  let wing=group(f,k*.049,.019,.024),lower=group(wing,k*.328,0,0)
  grid(wing,8,6,(u,v)=>[k*.33*u,.05*sin(PI*u)-.013*v,.147-v*(.309-.042*u)],white,'cloth')
  grid(lower,8,6,(u,v)=>[k*.321*u,-.026*u*u,.147-.086*u-v*(.27-.053*u)],0xfffcf6,'cloth')
  for(let i=0;i<11;i++){
   let q=i/10
   egg(lower,0xf2f1ec,k*(.207+.202*q),-.02-.016*q,-.181+.144*q,.038,.011,.145,'cloth',[.129,-k*(.417+.85*q),0])
   egg(wing,ivory,k*(.017+.03*i),.055*sin(q*PI),-.154,.034,.013,.086,'cloth',[.142,-.207*k,0])
  }
  animate(wing,t=>{
   let a=t*11.4-.7,m=.205+.61*ss(.026,.78,sin(t*1.576+.916))
   wing.rotation.z=k*(.114+m*sin(a))
   lower.rotation.z=k*(m*.693*sin(a-.982)-.173)
  },310)
 }
 animate(f,t=>{
  let a=-.732-.208*(t-14.26)
  f.position.set(-306.052+37*sin(a),8.832+.7*sin(.844*t),3075.56+37*cos(a))
  f.rotation.y=-PI*.5-a;f.rotation.z=-.059+.075*sin(t*1.416)
 },420)
}

function crossingPlan(){
 // Solve the tunnel mouths on the final terrain first, then cover the entire
 // exposed interval with piers half a span either side of the main railway.
 const portals=S.map(k=>{
  let x=k*596
  while(abs(x)<850&&height(x,RAIL)<20)x+=k
  return x
 })
 const spans=[]
 for(let i=-24;i<24;i++){
  let x=i*36+18
  if(x+18<=portals[0]+7.5||x-18>=portals[1]-7.5)continue
  spans.push(x)
 }
 return {spans,portals}
}
function viaduct(p){
 const Z=RAIL,W=17,conc=0xb9b9ad
 let car=group(p,0,W,Z)
 let {spans,portals}=crossingPlan()
 for(let x of spans){
  box(p,conc,x,15.7,Z,36,1.91,5.61)
  box(p,0x7e8587,x,14.64,Z,36,.33,3.89)
  for(let k of S){
   box(p,0x929792,x,16.825,Z+k*.72,36,.224,.127,'iron')
   box(p,0xd3d2bf,x,16.778,Z+k*2.66,35.92,.57,.217)
   box(p,0xe6dec8,x,17.198,Z+k*2.66,35.92,.063,.197)
  }
  if(abs(x)>10){
   box(p,0xa6a9a9,x,7.46,Z,2.57,14.22,3.17)
   box(p,conc,x,13.74,Z,3.68,1.29,3.96)
   for(let k of S)box(p,steel,x+k*1.49,14.331,Z,.398,.36,3.81)
   box(p,0x777e7b,x,1.61,Z,3.9,.77,4.31)
   cyl(p,0x767e85,x+1.358,7.669,Z+1.43,.09,12.41,.09)
  }
  for(let j=0;j<8;j++){
   box(p,0x7f8172,x-16+j*4.5,16.744,Z,1,.19,2.5)
   box(p,0x939994,x-16+j*4.5,16.59,Z+2.78,.06,1.224,.1)
   let f=j/8
   if(x!==spans.at(-1)||j<4)rod(p,0x373941,[x+f*36,22.55+.48*(2*f-1)**2,Z],[x+f*36+4.5,22.55+.48*(2*f-.75)**2,Z],.039,'iron')
   if(x===spans[0]&&j<4)rod(p,0x373941,[x-f*36,22.55+.48*(2*f-1)**2,Z],[x-f*36-4.5,22.55+.48*(2*f-.75)**2,Z],.039,'iron')
  }
  cyl(p,0x676e77,x,20,Z+2.411,.105,6.99,.105)
  box(p,steel,x,23.244,Z+.72,.119,.093,3.77)
  rod(p,steel,[x,21.88,Z+2.43],[x,23.21,Z+.76],.056)
  box(p,0x303136,x,22.12,Z,36,.054,.053)
  for(let j=0;j<5;j++)cyl(p,0xf3f5ed,x,22.27+j*.156,Z,.11,.055,.11)
 }
 // Portals are buried in the two high wooded shoulders.
 for(let x of portals){
  let k=Math.sign(x)
  for(let j=0;j<19;j++){
   let a=(j+.5)*PI/19
   box(p,0xd9d3ba,x-3*k,19.17+3.99*sin(a),Z+3.99*cos(a),9,1.043,.75,'base',[PI/2-a,0,0])
  }
  for(let side of S)box(p,conc,x-3*k,17.46,Z+4*side,9,4.11,1)
  cyl(p,night,x-5*k,19.19,Z,3.7,1.18,3.7,'base',[0,0,PI/2])
 }
 // A regional four-car set. The first and last vehicles share a tail profile.
 for(let i=0;i<4;i++){
  let x=(i-1.5)*25,nose=i===0?-1:i===3?1:0,w=nose?15.91:24.6,o=x-nose*4.46
  box(car,0xf5f7f7,o,2.114,0,w,2.91,3.288,'iron')
  box(car,0xe1e9ee,o,3.63,0,w,.34,2.83,'iron')
  box(car,0x50555d,o,.429,0,w,.55,2.85)
  for(let k of S){
   box(car,0x12458c,o,1.331,1.65*k,w,.371,.036)
   box(car,0x0e58a0,o,1.639,1.65*k,w,.082,.036)
   box(car,0xc1c9c9,o,3.388,1.609*k,w,.161,.122,'iron')
   for(let j=-w/2+1.34;j<w/2-1.2;j+=1.68){
    box(car,night,o+j,2.429,1.659*k,1.21,.846,.053)
    box(car,pick([0x244058,0x34465c,0x222d43]),o+j,2.442,1.691*k,1.078,.714,.039,'iron')
   }
   box(car,0x384052,x+k*8.6,.28,0,3.1,.541,2.54)
  }
  if(nose){
   // Carry the rounded-square cabin section smoothly into the aerodynamic nose.
   function fairing(a,v,offset=0){
    let w=pow(max(0,1-v**3.54),.46),h=ss(.03,.77,v),blend=1-ss(.02,.321,v)
    let round=q=>mix(q,Math.sign(q)*pow(abs(q),.223),blend)
    return [x+nose*(3.343+9.04*v),mix(2.07,1.15,h)+round(sin(a))*w*(1.72-.91*h)+offset,1.658*round(cos(a))*w]
   }
   grid(car,44,42,(u,v)=>{
    let a=u*TAU,y=sin(a)
    return [...fairing(a,v),y>.54&&v>.088&&v<.558?0x142339:y<-.207&&y>-.45?0x12488d:0xfafcfc]
   },white,'iron')
   // Recessed lamps follow the taper, including the outboard sides of the lenses.
   for(let d of S)for(let shell of [0,1])grid(car,24,4,(u,b)=>{
    let q=u*TAU,k=b*(shell?.76:1.),a=.799+.161*cos(q)*k
    return fairing(d>0?a:PI-a,.782+.054*sin(q)*k,shell?.029:.018)
   },shell?0xffefab:0x526677,shell?lit:'iron')
  }else{
   box(car,0x394657,x-12.49,2.065,0,.41,2.96,3.13)
   if(i===2){
    path(car,ink,[[x,3.77,0],[x+1.446,4.543,0],[x+.659,5.064,0]],.057)
    box(car,steel,x+.664,5.089,0,.127,.061,1.971)
   }
  }
 }
 animate(car,t=>car.position.x=runX(t))
 // A local halt, point-and-call and the bicycle beside the track cabinet.
 let station=group(p,-164,18.156,Z-4.36)
 box(station,0xc7bb9e,0,-.521,0,103,1.02,4.5)
 box(station,0xf1bc39,0,.008,1.477,103,.024,.356)
 for(let x=-49;x<=49;x+=7){
  box(station,steel,x,1.914,-1.48,.144,3.885,.174)
  box(station,0x424945,x,3.78,-.29,7.05,.28,4.87,'iron',[.08,0,0])
  box(station,cream,x,3.483,.55,2.21,.101,.216,lit)
  if(x%2===0)box(station,0x3e4f4e,x,2.903,.297,2.14,.665,.142)
  if(x%3===0)box(station,0x846853,x,.437,-.69,3.7,.135,.42,'wood')
 }
 for(let i=0;i<64;i++){
  let x=r(-48,48);if(abs(x)<2)continue
  let z=r(-.275,1.091)
  person(station,x,0,z,r(.91,1.044),pick([0x28334a,0x5f5969,0xbb6939,0xa19585,cream]),0xe8ae82)
  if(rand()<.51){box(station,pick([0x8e5032,0x334e58,0xb07842]),x+.335,.285,z,.312,.53,.232);box(station,ink,x+.33,.692,z,.029,.359,.033)}
 }
 if(typeof figure==='function'){
  let worker=figure(station,0,0,1.57,{shirt:0x263752,pants:night,skin:0xc99369,hair:night,yaw:.55})
  cyl(worker.head,night,0,.107,-.003,.108,.086,.119)
  cyl(worker.head,0xc29a53,0,.086,-.003,.115,.008,.119)
  egg(worker.head,night,0,.069,.086,.116,.012,.101)
  egg(worker.head,0xf6d293,0,.111,.118,.019,.018,.004)
  for(let j=0;j<4;j++)egg(worker.root,0xc69851,0,1.132+j*.072,.152,.007,.007,.004)
  animate(worker.root,t=>{let q=ss(.71,1.82,moveTime(t))-ss(2.78,3.81,moveTime(t))
   worker.arm(1,[.363+.072*q,1.13+.25*q,.155],[.308+.341*q,.861+.63*q,.167+.27*q],-.38*q,.3-.27*q)
   worker.head.rotation.y=.16+.47*q
  },280)
 }
 for(let j=-51;j<=51;j+=2){
  if(j>=-21&&j<=-15)continue
  cyl(station,steel,j,.564,-2.078,.038,1.13,.038,'iron')
  for(let h of [.3,.656,1.109])if(j<51&&j!==-23)box(station,steel,j+1,h,-2.078,2.014,.053,.055,'iron')
 }
 for(let j=-43;j<=46;j+=3){
  let h=3.631
  box(station,0x7d827d,j,h,0,.078,.181,4.6,'iron')
  box(station,0x80888c,j,h+.024,1.97,3,.123,.137,'iron')
 }
 let ramp=group(p,-207,1.69,Z-12)
 for(let j=0;j<95;j++)box(ramp,0x9a9a96,j*.282,j*.173,0,.287,.31,3.27)
 box(ramp,0x888b83,26.65,16.153,3.537,3.06,.629,7.699)
 box(p,0xa59f8e,-341.714,2.16,2881.24,1.538,1.998,.781,'iron')
 bike(p,-341.92,1.187,2881.875,true)
}
function truck(p){
 let g=group(p,-354,1.817,3058),white=0xede9d8
 box(g,white,0,.509,0,3.329,.397,1.406)
 box(g,white,1.082,.833,0,1.193,.488,1.446)
 box(g,0x334659,1.102,1.317,0,1.011,.655,1.404,'iron')
 box(g,white,1.043,1.665,0,1.183,.13,1.454)
 box(g,0x33464d,.419,1.23,0,.12,.936,1.426)
 for(let k of S){
  for(let side of S){
   cyl(g,night,k*1.04,.291,.685*side,.288,.183,.288,'base',[PI/2,0,0])
   cyl(g,0xb1b2a6,k*1.04,.291,.793*side,.161,.051,.161,'iron',[PI/2,0,0])
   box(g,white,1.073+k*.512,1.305,side*.686,.083,.741,.068)
  }
  box(g,white,-.611,.805,k*.675,2.011,.285,.077)
  box(g,0xfff1aa,1.692,.771,k*.447,.075,.198,.314,lit)
 }
 for(let h=0;h<4;h++)for(let j=0;j<5;j++){
  box(g,0x4c3924,-1.415+.388*j,.849+.195*h,0,.356,.055,1.28)
  box(g,pick([0x89ac37,0x749c36,0x9bb633]),-1.419+.39*j,.93+.195*h,0,.348,.106,1.261,'leaf')
 }
 animate(g,t=>{g.position.x=-185+441*sin((t-14)*.018-.374);g.rotation.y=cos((t-14)*.018-.374)<0?PI:0})
 bike(p,-358,1.815,3060)
}

function toro(p,x,y,z,s=1){
 let c=pick([0x777c71,0x898572,0x888578]),q=0x3d453c
 box(p,q,x,y+.087*s,z,.69*s,.174*s,.69*s,'terrain')
 cyl(p,c,x,y+.504*s,z,.138*s,.842*s,.138*s,'terrain')
 for(let k of [.226,.834,.918,1.365])cyl(p,c,x,y+k*s,z,(k<.84?.21:.284)*s,.08*s,(k<.84?.21:.284)*s)
 box(p,0xffb044,x,y+1.128*s,z,.331*s,.383*s,.325*s,'lit')
 for(let k of S)for(let n of S)box(p,q,x+k*.175*s,y+1.151*s,z+n*.175*s,.071*s,.424*s,.071*s)
 add(p,'roof',c,x,y+1.492*s,z,.533*s,.337*s,.533*s,'terrain')
 egg(p,q,x,y+1.699*s,z,.081*s,.147*s,.081*s)
}
function shrineGate(p,x,y,z,s=1){
 let c=0xed3c16
 for(let k of S){
  cyl(p,c,x+2.31*s*k,y+3.11*s,z,.259*s,6.46*s,.259*s,'base',[0,0,.057*k])
  cyl(p,night,x+2.461*s*k,y+.682*s,z,.276*s,1.46*s,.276*s,'base',[0,0,.057*k])
  cyl(p,0x686150,x+2.153*s*k,y+6.164*s,z,.386*s,.136*s,.386*s)
 }
 box(p,c,x,y+5.012*s,z,6.97*s,.335*s,.362*s)
 box(p,c,x,y+5.662*s,z,.535*s,1.17*s,.295*s)
 box(p,night,x,y+5.682*s,z+.21*s,.445*s,.739*s,.082*s)
 for(let i=-10;i<=10;i++){
  let a=i/10
  box(p,c,x+a*4.086*s,y+(6.328+.265*a**4)*s,z,.42*s,.32*s,.46*s,'base',[0,0,.238*a**3])
  box(p,night,x+a*4.11*s,y+(6.563+.265*a**4)*s,z,.438*s,.199*s,.608*s,'base',[0,0,.238*a**3])
 }
}
function pagoda(p){
 let g=group(p,PX,46.16,PZ),C=0xdf351d,outer=0xfa5226,dark=0x44170e,brown=0x843416,clay=0x27343b
 box(g,0x594f46,0,-.632,0,30,1.27,22,'terrain')
 for(let i=0;i<4;i++)box(g,0xc4beb1,0,.077+.15*i,0,10.2-.39*i,.172,10.2-.39*i,'terrain')
 let fine=local(g,0,0,0,164),bays=Array.from({length:4},()=>[group(g),group(fine)]),skins={tile:[[],[],[]],wood:[[],[],[]]}
 // Each roof has four independently swept planes, a true soffit, hip seams,
 // and a double strip of white fascia picks out the bowed end-grain.
 for(let i=0;i<5;i++){
  let h=3.598+2.365*i,w=4.841-.411*i,b=2.87-.314*i,u=i===0?2.973:2.36
  box(g,i===0?brown:0xffe5bc,0,h-u*.5,0,2*b,u,2*b)
  box(g,dark,0,h-.13,0,2.15*b,.348,2.15*b)
  for(let k=0;k<4;k++){
   let [side,detail]=bays[k],a=k*PI/2
   side.rotation.y=detail.rotation.y=a
   function pt(x,t,offset=0){
    let r=mix(w,.04,t),lift=.485*abs(x)**3.42*(1-t)**1.1
    return [x*r,h+lift+.29*t+1.223*t**1.82+offset,r]
   }
   function layer(M,N,sample,c,kind){
    let [v,idx,co]=skins[kind],tint=new T.Color(c)
    for(let j=0;j<=N;j++)for(let i=0;i<=M;i++){
     let [x,y,z]=sample(i/M,j/N),n=v.length/3
     v.push(x*cos(a)+z*sin(a),y,z*cos(a)-x*sin(a))
     tint.toArray(co,co.length)
     if(i<M&&j<N)idx.push(n,n+M+1,n+1,n+1,n+M+1,n+M+2)
    }
   }
   layer(18,8,(u,t)=>pt(2*u-1,t),clay,'tile')
   layer(15,2,(u,t)=>pt(2*u-1,t*.68,-.183),brown,'wood')
   layer(18,1,(u,t)=>pt(2*u-1,0,-.031-.19*t),0x49302a,'wood')
   for(let j=0;j<12;j++){
    let x=j/6-1,t=x+1/6,strip=(m,c,o)=>rod(side,c,pt(x,0,o),pt(t,0,o),m)
    strip(.049,0xe7d8bc,-.02);strip(.044,outer,-.168)
   }
   for(let j=0;j<7;j++)rod(side,0x555959,pt(-1,j/7,.071),pt(-1,(j+1)/7,.071),.098,'tile')
   for(let j=-20;j<=20;j++){
    let x=j/20
    rod(detail,pick([0x535959,0x484e53,0x35454c]),pt(x,0,.018),pt(x,.335,.025),.035,'tile')
    rod(detail,0xf6e2c7,pt(x,0,-.198),pt(x,.453,-.28),.04)
    egg(detail,clay,...pt(x,0,.019),.057,.055,.049)
   }
   for(let j=-2;j<=2;j++){
    let x=b*j*.482
    box(side,C,x,h-u*.5,b+.038,.19,u,.234)
    for(let f=0;f<3;f++){
     let y=h-.828+.226*f
     box(side,outer,x,y,b+.19+f*.131,.564+.11*f,.15,.326+f*.25)
     box(detail,cream,x,y,b+.375+f*.259,.145,.119,.048)
     for(let n of S)box(detail,C,x+n*(.18+.061*f),y-.124,b+.25+f*.124,.17,.138,.269+f*.206)
    }
   }
   if(i===0){
    for(let j=-2;j<=2;j++){
     box(side,0x702519,j*1.084,1.765,b+.011,.859,2.22,.059,'wood')
     for(let f=-3;f<=3;f++)box(detail,C,j*1.084+f*.111,1.834,b+.067,.058,1.84,.06,'wood')
    }
    box(side,dark,0,2.714,b+.165,1.169,.572,.131)
   }else{
    let v=h-1.887
    box(side,dark,0,v,b+.14,2*b+.66,.21,.908)
    for(let j=-5;j<=5;j++){
     box(side,C,j*b*.207,v+.356,b+.554,.078,.718,.089)
     if(j%5===0)egg(detail,0xbf9b47,j*b*.207,v+.717,b+.554,.053,.099,.053,'iron')
    }
    for(let j of [.156,.443,.636])box(side,outer,0,v+j,b+.557,b*2.27,.073,.088)
   }
   box(side,C,0,h-.874,b+.084,2*b,.132,.181)
   egg(side,0x8e6d35,w,h+.207,w,.088,.159,.088,'iron')
  }
 }
 for(let k in skins)mesh(g,geo(...skins[k]),white,k)
 // Sorin, its nine bronze rings and the jewel.
 let top=14.575
 cyl(g,0x6c5741,0,top+2.687,0,.079,5.99,.079,'iron')
 for(let i=0;i<9;i++){let w=.63-.04*i;cyl(g,0x554839,0,top+.777+.282*i,0,w,.104,w,'iron')}
 for(let i of [.32,.54,3.227,3.65,4.68,5.31])egg(g,0xa0884d,0,top+i,0,.18,.236,.18,'iron')
 cone(g,0x8f814f,0,top+4.158,0,.273,1.219,.272,'iron')
 // The path runs downhill from the plinth to the town.
 for(let j=0;j<398;j++){
  let a=j/397,z=11+111*a,x=4.8*sin(a*TAU*1.5)*ss(0,.32,a)
  let h=height(PX+x,PZ+z)-46+.08
  box(g,0x918b7e,x,h-.263,z,3.6,.55,.312,'terrain')
  if(j%31===0)for(let k of S)toro(g,x+2.04*k,h,z,.94)
  if(j%7===0&&j<392)for(let k of S){
   let b=(j+7)/397,X=4.8*sin(b*TAU*1.5)*ss(0,.32,b),zz=11+111*b,Y=height(PX+X,PZ+zz)-46+.08
   rod(g,0x6f5543,[x+1.649*k,h,z],[x+1.649*k,h+.828,z],.034)
   rod(g,0x795038,[x+1.649*k,h+.825,z],[X+1.649*k,Y+.825,zz],.036)
  }
 }
 for(let k of S){
  for(let z=-10;z<10;z+=3.8)toro(g,k*7,0,z,1)
  for(let j=0;j<7;j++)person(g,7.96*k+r(-.6,.6),.015,r(-9,9),r(.9,1.05),pick([0xa36952,0x672b25,0xb99b73,0x39425c,cream]),0xe2a884)
 }
 shrineGate(p,PX,height(PX,2850),2850,.86)
 // A gabled rack of small ema tied with twisted cords.
 for(let k of S)box(g,umber,9.91+k*1.778,1.02,6.58,.122,2.071,.122,'wood')
 for(let n of S)box(g,0x434a45,9.91,2.117,6.58+n*.21,4.158,.104,.54,'tile',[n*.49,0,0])
 for(let h=0;h<4;h++){
  box(g,umber,9.91,1.702-.338*h,6.58,3.654,.082,.099,'wood')
  for(let j=-9;j<=9;j++){
   if(rand()<.21)continue
   let x=9.91+.17*j,y=1.522-.338*h
   box(fine,pick([0xc59160,0xe3b776,0xe8cca2]),x,y,6.645,.152,.12,.025,'wood',[.05,.13,r(-.25,.25)])
   for(let k of S)rod(fine,verm,[x+.028*k,y+.05,6.663],[x,y+.178,6.65],.004)
  }
 }
 for(let i=0;i<480;i++){
  let a=r(-PI,PI),d=r(18,126),x=PX+d*sin(a)*1.16,z=PZ+d*cos(a)
  if(z>2840||z>PZ&&abs(x-PX)<8||len(x+253,z-2765)<7||len(x+235,z-2757)<7||near(x,z,-297,2819,9,12))continue
  sakura(p,x,height(x,z)-.33,z,r(4,10.7))
 }
 for(let [x,z,h] of [[-264,2753,9],[-241,2757,7],[-259,2766,9],[-263,2729,7],[-236,2736,8.6],[-240,2751,8.5],[-242,2731,7.1],[-255,2770,11.4]])sakura(p,x,height(x,z)-.11,z,h,true)
 drift(p,-250,54,2757,19,7,18,1720,.016);drift(p,-490,4,2800,11,4,20,348)
}

function homestead(p,x,y,z,w,d,h){
 let sl=pick(tileRoof),paint=pick([0xf2e1ba,0xfdeddc,0x926e4d,0xc49a68,0xebd4b9,0x714533,0xeff4ea]),timber=pick([umber,0x694734,0x503b33])
 let slope=r(.38,.609),len=(.5*d+.59)/cos(slope)
 box(p,0x847b70,x,y-1.156,z,w+.57,2.741,d+.537,'terrain')
 box(p,paint,x,y+h*.5,z,w,h,d,'base')
 for(let k of S){
  box(p,sl,x,y+h+.25*d*Math.tan(slope)-.15,z+k*(d*.25+.279),w+1.26,.253,len,'tile',[slope*k,0,0])
  box(p,timber,x,y+h-.358,z+k*(d*.5+.43),w+1.26,.19,.32,'wood')
  box(p,timber,x+k*(w*.5-.155),y+h*.5,z+d*.5,.209,h,.196,'wood')
  box(p,pick([0xf6cb90,night,0x34415a,0x302728,0x936440]),x+k*w*.222,y+h-1.85,z+d*.5+.04,w*.25,1.35,.091)
 }
 // Slatted gable infill and a black ridge cap.
 for(let i=0;i<3;i++)box(p,timber,x,y+h+d*.083*(i+.43)*Math.tan(slope),z,w-.037,d*.089*Math.tan(slope),d*(1-i/3),'wood')
 box(p,0x384041,x,y+h+d*.5*Math.tan(slope),z,w+1.43,.27,.25,'tile')
 if(near(x,z,-330,2830,108,53)){
  // Close views look through the bridge to timber screens and a service balcony.
  for(let f of S){
   box(p,0x423128,x,y+h-2.7,z+(d*.5+.373)*f,w*.925,.147,.74,'wood')
   for(let k of S){
    let X=x+k*w*.222
    box(p,0x3a3b3d,X,y+h-1.85,z+(d*.5+.122)*f,w*.256,1.16,.137,'iron')

    for(let j of [-1,0,1])box(p,0x533b2f,X+.12*w*j,y+h-1.85,z+(d*.5+.206)*f,.084,1.31,.064,'wood')
    box(p,0x332c26,X,y+h-1.169,z+(d*.5+.17)*f,w*.271,.093,.448,'wood')
    box(p,0x635042,X,y+h-2.256,z+(d*.5+.566)*f,w*.325,.072,.111,'wood')
    for(let j=-3;j<=3;j++)box(p,0x584136,X+.052*w*j,y+h-2.461,z+(d*.5+.571)*f,.037,.491,.079,'wood')
    if(h>5.1){
     box(p,0x453632,x+k*w*.282,y+1.364,z+f*(d*.5+.062),w*.298,1.772,.137,'wood')
     for(let j=-4;j<=4;j++)box(p,0x856141,x+k*w*.282+j*.031*w,y+1.364,z+f*(d*.5+.143),.087,1.75,.088,'wood')
    }
   }
   box(p,0x394144,x+w*.475,y+h*.5,z+f*(d*.5+.139),.14,h,.134,'iron')
  }
 }else{
  for(let k of S){
   box(p,0x4b4542,x+k*w*.5,y+h-1.889,z,.087,1.44,d*.507)
   box(p,0x211e1d,x+k*w*.5,y+h-1.11,z,.358,.118,d*.544)
  }
 }
 if(h>5.1){
  box(p,sl,x,y+2.84,z+d*.5+.416,w+.587,.206,1.241,'tile',[.232,0,0])
  box(p,0x382b21,x,y+1.13,z+d*.5+.04,w*.194,2.24,.107,'wood')
 }
 if(rand()<.39){box(p,0xb4a18b,x+w*.5+.4,y+.535,z-.21,.8,1.1,1.46);rod(p,0x565657,[x+w*.29,y+h,z+.49],[x+w*.29,y+h+3.74,z+.49],.046)}
}
function townscape(p){
 for(let j=0;j<8;j++){
  let z=2727+j*17.45
  for(let i=-41;i<=38;i++){
   let x=i*15.71+((j+4)%3)*1.24,y=height(x,z)
   if(abs(x)<12||abs(x+249)<12||near(x,z,-490,2773,31,72)||near(x,z,-171,2860,92,21)||
    near(x,z,-320,2846,23,17)||near(x,z,-370,2741,41,24)||rand()<.15||y>13.74||lakeD(x,z)<1.053)continue
   if(rand()<.124){sakura(p,x,y-.23,z,r(3.7,8.25));continue}
   homestead(p,x,y,z,r(7,11.78),r(6,10.88),pick([3.49,4.32,5.91,6.17,6.62,8.69]))
  }
 }
 // A patch of warehouses beside the line and a regiment of houses past the lake.
 for(let j=0;j<20;j++)for(let i=0;i<27;i++){
  let x=29+i*22.91,z=2698-j*18.98,y=height(x,z)
  if(y>16||rand()<.43)continue
  if(i>3)homestead(p,x,y,z,r(7,13.6),r(6,12),r(4,9))
  else{
   box(p,pick([0xb0aba2,0xcdd1c8,0xbcb7a3]),x,y+3.09,z,19.6,6.81,14.53,'town')
   box(p,pick([0x866954,0x4f656d,0x7e999c]),x,y+6.54,z,20.5,.45,15.2,'iron')
   box(p,steel,x,y+7.25,z+2.8,6.87,1.2,2.46,'iron')
  }
 }
 for(let z of [2753,2806,2840]){
  let prev
  for(let x=-648;x<631;x+=10){
   let y=height(x,z)
   if(abs(x-PX)<21||abs(x)<9||y>12||near(x,z,-490,2773,16,73)){prev=null;continue}
   if(prev!=null)box(p,0x555451,x-5,(prev+y)*.5+.05,z,Math.hypot(10,y-prev)+.14,.119,4.51,'asphalt',[0,0,atan2(y-prev,10)])
   prev=y
  }
 }
 // Farmhouses, irrigation huts and groves at the foot of the columns.
 for(let x=-649;x<550;x+=23.5){
  let z=r(2862,2871),y=height(x,z)
  if(abs(x)<16||abs(x+321)<23||abs(x+167)<56)continue
  if(rand()<.46)sakura(p,x,y,z,r(4,8))
  else homestead(p,x,y,z,r(7.2,11.65),r(4.2,7.5),r(2.94,4.75))
 }
 for(let x=-618;x<-24;x+=22.6){
  if(abs(x+322)<35)continue
  if(rand()<.51)sakura(p,x,1.219,2891.43,r(4,8.7))
  else if(rand()<.42){
   box(p,0x73664b,x,1.354,2892,13.29,.775,10)
   homestead(p,x,1.724,2892,8.44,6.41,3.191)
  }
 }
 for(let j=0;j<9;j++){
  let z=2450+r(-61,135),x=-510+r(-130,129),s=r(.59,1.19)
  let g=group(p,x,0,z)
  egg(g,0x6e3924,0,.139,0,1.32,.663,4.111,'wood')
  box(g,cream,0,.633,0,1.803,.171,5.427)
  cyl(g,bark,0,5.051,0,.067,9.47,.067)
  grid(g,6,12,(u,v)=>[u*(1-v)*3-.13+sin(u*PI)*.391,v*8.68+1.11,-u*(1-v)*1.472],white,'cloth')
  grid(g,6,12,(u,v)=>[-u*(1-v)*1.923,v*7.18+1.282,u*(1-v)*2.67-.31*sin(u*PI)],cream,'cloth')
  person(g,-.582,.711,1.381,.81,0x2e5276)
  g.scale.setScalar(s);g.rotation.y=r(-PI,PI)
  animate(g,t=>{g.position.x=x+16*sin(.037*t+j);g.rotation.z=.032*sin(t+j)})
 }
}

function chochin(p,x,y,z,c){
 let collar=0x30201c
 egg(p,c,x,y,z,.169,.269,.169,lit)
 for(let k of S)cyl(p,collar,x,y+.254*k,z,.101,.059,.1,'wood')
 for(let j=-4;j<=4;j++){
  let a=.049*j,w=.17*Math.sqrt(1-(a/.27)**2)
  cyl(p,0x8f3e24,x,y+a,z,w,.006,w)
 }
 rod(p,collar,[x,y+.261,z],[x,y+.66,z],.007)
}
function vender(p,x,y,z,c){
 box(p,c,x,y+.934,z-.332,.994,1.868,.699,'iron')
 box(p,0x372d29,x,y+1.36,z+.028,.929,.827,.052)
 box(p,0xfffbd9,x,y+1.382,z+.062,.872,.754,.028,lit)
 let colors=[0x195675,0xbd3225,0x358f64,0xf5ce42,0x3582bd,0xd0e8e1]
 for(let j=0;j<3;j++){
  let h=y+1.629-j*.241
  for(let a=0;a<9;a++){
   let u=x+(a-4)*.093,k=pick(colors),H=r(.111,.171)
   cyl(p,k,u,h,z+.113,.032,H,.032,'iron')
   cyl(p,0xd2dbd2,u,h+.5*H,z+.113,.024,.014,.024)
   cyl(p,cream,u,h-.019,z+.113,.0325,.025,.0325)
   egg(p,j===2?gold:0x64cffa,u,h-.111,z+.153,.021,.009,.005,lit)
  }
  box(p,0x2e3a41,x,h-.096,z+.106,.878,.044,.099)
 }
 box(p,0x404148,x+.266,y+.724,z+.066,.3,.242,.072,'iron')
 box(p,0xc7e4bd,x+.213,y+.751,z+.104,.158,.073,.013,'lit')
 cyl(p,steel,x+.357,y+.694,z+.121,.048,.039,.048,'iron',[PI/2,0,0])
 box(p,0x2a2931,x,y+.296,z+.04,.652,.211,.056,'iron')
 box(p,0x574842,x,y+.364,z+.076,.641,.058,.032)
 box(p,c,x-.551,y+.369,z-.235,.31,.738,.431)
 egg(p,night,x-.551,y+.632,z-.011,.084,.076,.019)
}
function planter(p,x,y,z){
 cyl(p,pick([0x9f5d40,0x78635b,0x556269]),x,y+.118,z,.153,.237,.153,'terrain')
 cyl(p,0x39271f,x,y+.242,z,.13,.018,.13)
 for(let j=0;j<19;j++){
  let a=j*2.4,u=x+.144*sin(a),b=z+.144*cos(a),h=y+r(.32,.61)
  rod(p,pine,[x,y+.231,z],[u,h,b],.0049)
  add(p,'e',pick([0x234830,0x598041,0x628c32]),u,h-.066,b,.044,.083,.013,'leaf',[.629,a,.42])
  if(rand()<.42)rock(p,pick([0xf1746a,0xf5be89,0xffd956]),u,h,b,.037,.032,.031,'leaf')
 }
}
function shops(p){
 // The lane lies between a weave shop and the delivery side of a family grocery.
 let g=group(p,-490,1.516,2816),detail=local(g,0,0,0,126)
 box(g,0x5d5b5b,0,-.107,-10,5.956,.214,82,'asphalt')
 for(let k of S){
  box(g,0xded8c8,2.114*k,.003,-10,.073,.008,81,'asphalt')
  box(g,0x373526,2.625*k,.004,-10,.471,.014,82)
  box(g,0x9fd9d7,2.625*k,.037,-10,.467,.016,82,'water')
  for(let z=-50;z<30;z++){
   for(let q of S)box(detail,pick([0xaca995,0x827f77,0x999485]),k*(2.629+.222*q),.046,z,.112,.128,.994,'terrain')
   if(z%4!==-1&&z!==-5)for(let j=0;j<10;j++)box(detail,0x595953,2.626*k,.08,z+.1*j-.436,.369,.034,.04,'iron')
   if(z%8===0)box(detail,0x858580,k*2.184,.009,z+.136,.054,.011,1.279)
  }
  // Continuous shop floor and the tiled roofs, local +Z faces out towards the street.
  let root=group(g,k*3.218,0,0),d=local(root,0,0,0,118)
  root.rotation.y=-PI*.5*k
  box(root,0x92897b,0,.008,-4.63,65,.216,9.98,'terrain')
  for(let i=-2;i<=4;i++){
   let x=k*(-5.044-7.88*i),c=pick([0xe4d6b8,0xb29171,0x936d4d,0xd0b598,0xaaa494]),s=pick(tileRoof),shop=i===0&&k===-1
   if(i===3&&k===1)continue
   let h=pick([5.4,5.78,6.26,6.49]),linen=pick([0x144559,0x90332b,0x2a374b,0x344445,0xbc652b,0xe7a96c])
   box(root,c,x,h/2,-5.107,7.479,h,8.771,'wood')
   box(root,umber,x,1.489,-.715,7.505,2.948,.209,'wood')
   for(let side of S){
    let z=-4.916+side*2.67
    box(root,s,x,h+.85,z,7.933,.241,5.809,'tile',[.353*side,0,0])
    box(root,umber,x+3.627*side,1.53,-.264,.19,2.862,.654,'wood')
    box(root,0x6f5743,x+3.629*side,h*.5,-.603,.194,h,.319,'wood')
    box(root,slate,x+3.871*side,h+.877,z,.215,.212,5.899,'tile',[.353*side,0,0])
   }
   box(root,slate,x,h+1.927,-4.92,7.974,.341,.344,'tile')
   box(root,0x4f3528,x,2.81,-.233,7.72,.221,.927,'wood')
   box(root,s,x,2.946,-.285,7.797,.147,1.658,'tile',[.286,0,0])
   // Deep upper glazing, repeated mullions, balcony, ceramic tile rolls with stop ends.
   box(root,0x2d3439,x,4.064,-.568,6.616,1.495,.131)
   for(let j=-9;j<=9;j++){
    let X=x+j*.332
    box(d,j%3===0?umber:0x664434,X,4.064,-.39,j%3===0?.081:.029,1.478,.065,'wood')
    if(j%3===0)box(d,0x8f684a,X,3.453,.07,.047,.667,.057,'wood')
   }
   box(root,0x8eb8bd,x,4.064,-.47,6.304,1.406,.046,'glass')
   box(root,umber,x,3.095,-.069,7.337,.173,.85,'wood')
   box(root,0x714433,x,3.779,.082,7.12,.103,.114,'wood')
   for(let j=-20;j<=20;j++){
    let X=x+j*.182
    rod(d,slate,[X,3.249,-.994],[X,2.805,.531],.053,'tile')
    cyl(d,0x535653,X,2.805,.543,.059,.049,.059,'tile',[PI/2,0,0])
    rod(d,slate,[X,h+1.926,-4.919],[X,h-.033,.481],.065,'tile')
    if(abs(j)<18)box(d,0x352819,X,3.435,.074,.033,.619,.041,'wood')
   }
   if(shop){
    box(root,0x476251,x+.933,1.299,-.48,4.237,2.3,.081,'glass')
    box(root,0xf7ecd5,x,2.463,-.108,7.34,.435,.258,lit)
    for(let n of S)box(root,n<0?0xe48223:0x348262,x,2.464+.127*n,.034,7.33,.088,.02)
    for(let m=0;m<4;m++){
     box(d,0x665c58,x+.97,.393+.443*m,-.513,4.38,.048,.228)
     for(let j=-9;j<=9;j++){
      let u=x+.97+.22*j,h=.567+.443*m,c=pick([cream,0xab3e23,gold,pine,slate,0xe67929]),H=r(.19,.291)
      if(m===1||m===3){
       cyl(d,c,u,h,-.47,.072,.269,.072,'iron')
       cyl(d,0xd8cfc0,u,h+.16,-.47,.034,.054,.034)
       cyl(d,cream,u,h+.009,-.47,.073,.083,.073)
       egg(d,c,u,h+.01,-.397,.034,.029,.004)
      }else{
       box(d,c,u,h,-.47,.172,H,.137)
       box(d,cream,u,h-.021,-.397,.128,.059,.012)
       box(d,slate,u,h+.042,-.392,.091,.017,.012)
       egg(d,c,u,h-.017,-.384,.033,.023,.005)
      }
      box(d,0xe9c88d,u,h-.179,-.361,.163,.039,.009)
     }
    }
    vender(d,x-2.54,.133,-.036,0xd52116);vender(d,x-1.376,.133,-.036,0xe7e8dc)
   }else{
    box(root,0x442d20,x,1.479,-.492,6.859,2.64,.112,'wood')
    for(let n=-2;n<=2;n++){
     let X=x+n*1.227
     box(root,n===0?0x25201c:pick([0xe7a460,0xaf8a64,0xf2c388,0x493826]),X,1.292,-.399,1.105,2.169,.098)
     for(let j=-4;j<=4;j++)box(d,umber,X+j*.12,1.302,-.286,.031,2.301,.069,'wood')
     for(let j of [.24,.72,1.601,2.322])box(d,0x654532,X,j,-.265,1.203,.057,.081,'wood')
    }
    // Indigo split curtains and a five-petal resist-dyed shop crest.
    rod(root,0x523b27,[x-1.91,2.427,.141],[x+1.91,2.427,.141],.027,'wood')
    for(let j=-2;j<=2;j++){
     let X=x+j*.62,H=r(.775,.938)
     box(root,linen,X,2.447-H/2,.146,.591,H,.031,'cloth',[.04*sin(j),0,.017*j])
     for(let f=0;f<5;f++){
      let a=f*TAU/5
      add(d,'e',cream,X+.092*sin(a),2.057+.092*cos(a),.183,.049,.077,.004,'cloth',[0,0,-a])
     }
     box(d,0xcbb48e,X,2.496-H,.177,.569,.013,.016,'cloth')
    }
    for(let n of S)chochin(d,x+2.054*n,2.101,.249,i%2===0?0xff6f34:0xffd188)
   }
   // Cups in the rain chain feed a shallow stone trough.
   for(let j=0;j<26;j++){
    let Y=.234+.097*j
    add(d,'t',0x8a6d48,x+3.518,Y,.369,.051,.062,.051,'iron',[0,j%2?1.57:0,0])
    if(j%3===1)cyl(d,0x6e6242,x+3.518,Y,.369,.062,.045,.062,'iron')
   }
   cyl(d,0x5b554c,x+3.514,.223,.36,.167,.198,.168,'terrain')
   cyl(d,0x416360,x+3.514,.323,.36,.139,.015,.139,'water')
   if(abs(i)<3)for(let j=0;j<4;j++)planter(d,x+1.612+j*.358,.133,.137)
   if(i%2===0)for(let j=0;j<5;j++){
    let X=x-2.657+j%2*.589,Y=.24+floor(j/2)*.254,Z=.218
    box(d,0x725041,X,Y,Z,.476,.136,.405,'wood')
    for(let n of S){
     for(let y of [-.075,.066])box(d,0xd1a05b,X,Y+y,Z+.22*n,.541,.098,.036,'wood')
     box(d,0xaa7446,X+.243*n,Y,Z,.045,.241,.454,'wood')
    }
    for(let z=0;z<6;z++)rock(d,pick([0xe98b25,0xeebb37,0xbbaa44]),X-.145+.146*(z%3),Y+.112,Z-.09+.18*floor(z/3),.085,.083,.083)
   }
  }
 }
 for(let j=-2;j<=4;j++){
  let z=5-j*13,x=-2.31+.21*sin(j*4)
  cyl(g,0x888884,x,4.68,z,.133,9.36,.133,'terrain')
  for(let n of [5.81,7.99,8.61]){
   box(g,steel,x,n,z,1.991,.09,.102)
   for(let k of [-1,0,1]){
    cyl(g,0xe8e0bc,x+.816*k,n+.124,z,.072,.185,.072,'iron')
    for(let i=0;i<8;i++){
     let f=i/8,h=(u)=>n+.207-.574*sin(u*PI)
     rod(g,0x24252b,[x+.816*k,h(f),z-13*f],[x+.816*k,h(f+.125),z-13*f-1.625],.019,'iron')
    }
   }
  }
  cyl(g,0x95a4a4,x+.296,7.258,z,.285,.903,.285,'iron')
  for(let h=0;h<8;h++)cyl(g,h%2?night:0xe89c18,x,.414+.12*h,z,.139,.117,.138)
 }
 // A convex mirror guards the little right turn by the dye house.
 cyl(g,0xe67518,2.193,1.49,-10.42,.057,2.954,.057,'iron')
 cyl(g,0xe97518,2.176,2.693,-10.44,.458,.107,.458,'iron',[PI/2,-.244,0])
 // Trace a simplified street in this safety mirror. A shallow convex glass
 // surface, fixed to the pole, changes its view naturally as the eye goes by.
 let mirrorMat=new T.ShaderMaterial({vertexShader:`
 varying vec3 hit,eye;varying float day;
 void main(){hit=position;eye=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;
 day=.25+.75*max(0.,modelMatrix[1].y);
 gl_Position=projectionMatrix*modelViewMatrix*vec4(hit,1.);}`,
 fragmentShader:`varying vec3 hit,eye;varying float day;
 void main(){
 vec3 center=vec3(2.15,2.69,-10.358),pt=center+hit;
 vec3 d=reflect(normalize(hit-eye),normalize(vec3(hit.xy,hit.z*10.6)));
 d.xz=mat2(.969,.247,-.247,.969)*d.xz;
 vec3 col=mix(vec3(.62,.721,.84),vec3(.13,.278,.54),smoothstep(.01,.79,d.y));
 float wall=(sign(d.x)*3.217-pt.x)/(d.x+.0000001);
 vec3 w=pt+d*wall;
 if(d.y<-.001){
  vec3 road=pt-d*pt.y/d.y;
  col=vec3(.084,.091,.121)+vec3(.39)*(1.-smoothstep(.04,.115,abs(abs(road.x)-2.09)));
  if(abs(road.x)>2.42)col=vec3(.274,.253,.238);
 }
 if(w.y>.0&&w.y<6.16&&w.z<26.){
  float a=mod(w.z+5.044+3.94,7.88)-3.94;
  col=mix(vec3(.102,.049,.031),vec3(.29,.193,.139),step(.74,fract(w.z*3.5)));
  if(w.y>3.6&&w.y<5.1)col*=vec3(.59,.86,1.4);
  if(abs(w.y-3.15)<.297||w.y>5.8)col=vec3(.041,.052,.059);
  if(abs(a)<1.84&&w.y<2.44&&w.y>1.64)col=vec3(.042,.141,.183);
  if(length(vec2(abs(a)-2.14,w.y-2.15)*vec2(1.,.71))<.21)col=vec3(1.52,.473,.143);
  if(w.x<0.&&abs(w.z+5.044)<3.71&&w.y<2.95){
   col=vec3(.68,.697,.632);
   if(w.y<2.22)col*=mix(vec3(.2,.46,.341),vec3(.89,.295,.11),step(.41,fract(w.z*2.2)));
   if(abs(w.y-2.52)<.18)col=vec3(1.7,1.95,1.63);
   if(w.y<1.95&&w.z>-3.1)col=vec3(.794,.048,.039);
  }
 }
 float edge=smoothstep(.319,.418,length(hit.xy));
 gl_FragColor=vec4((vec3(.061,.083,.115)+.696*col)*(1.-.63*edge)*day,1.);
 }`})
 let mirror=new T.Mesh(new T.SphereGeometry(1,32,24).scale(.42,.42,.129),mirrorMat)
 mirror.position.set(2.148,2.691,-10.356);mirror.rotation.y=-.251;g.add(mirror)
 for(let j=0;j<6;j++)bike(detail,-3.2,.14,-16.1-j*1.087)
 for(let i=0;i<18;i++){
  let z=r(-34,-12.4),x=sign()*r(1.49,1.971)
  person(g,x,.014,z,r(.86,1.046),pick([0x446278,0x778863,0x9d4d3a,0xb49659,cream]),0xf2bf91,r(-PI,PI))
 }
 // The drop to the paddies is guarded by a worn rail and clipped tea plants.
 let savedSeed=seed
 for(let k=0;k<16;k++){
  let x=-7.2+k
  for(let h of [.64,1.025])rod(g,0xd3ccbf,[x,h,29.1],[x+1,h,29.1],.037,'iron')
  cyl(g,0xc7c7b5,x, .519,29.1,.039,1.05,.04,'iron')
  for(let j=0;j<13;j++){
   let X=x+r(-.44,.46),h=r(.38,.75)+.32*cos(X*.78),s=r(.264,.593)
   rock(g,pick([0x455d26,0x56772e,0x314828,0x688032]),X,h,29.8+r(-.41,.47),s,.49,s*.75,'leaf')
  }
 }
 seed=savedSeed
 // Cherry tree and active loading bay at the open, downhill end.
 sakura(p,-488.13,1.23,2844.73,7.64,true)
 for(let i=0;i<11;i++){
  let x=-1.338+i%4*.58,h=.137+floor(i/4)*.257
  box(g,0x96603f,x,h,26.38,.533,.242,.481,'wood')
  box(g,0x3c2d2b,x,h+.074,26.11,.224,.032,.049)
 }
 for(let j=0;j<7;j++){
  let x=pick([-1,1])*r(1.51,1.95),z=r(2.28,18.08)
  person(g,x,.014,z,r(.88,1.001),pick([0x605550,0x2d4858,0xa17472,0x94664d]),0xe2ad85,j%2?PI:0)
 }
 let guest=figure(detail,-.79,.019,0,{shirt:0x8a5652,pants:0x273e53,skin:0xeab791,hair:0x1a1515,scale:.962})
 // A continuous loop down the middle of the lane, with the feet driven by travelled metres.
 animate(guest.root,t=>{
  let l=mod(1.148*t+9,76+TAU*.79),x,z,yaw
  if(l<38){x=-.79;z=-19+l;yaw=0}
  else if(l<38+PI*.79){let a=(l-38)/.79;x=-.79*cos(a);z=19+.79*sin(a);yaw=a}
  else if(l<76+PI*.79){x=.79;z=57+PI*.79-l;yaw=PI}
  else{let a=(l-76-PI*.79)/.79;x=.79*cos(a);z=-19-.79*sin(a);yaw=PI+a}
  guest.root.position.set(x,.019,z);guest.root.rotation.y=yaw;guest.walk(1.148*t/.962)
 },138)
 let mother=figure(detail,2.092,.011,-3.839,{shirt:0x365961,pants:0x645047,skin:0xf4c099,hair:0x291c1a,yaw:2.93,scale:.914})
 let child=figure(detail,2.215,.011,-4.615,{shirt:0xe49a1f,pants:0x315779,skin:0xf6b482,hair:0x211719,yaw:1.29,scale:.565})
 let flower=group(detail)
 for(let j=0;j<5;j++){
  let a=TAU*j/5;egg(flower,blossom(),.012*cos(a),0,.012*sin(a),.012,.003,.007,'cloth',[0,-a,0])
 }
 animate(detail,t=>{
  let a=mod(t-12,9),hold=ss(1.75,2.7,a)-ss(3.57,4.71,a)
  mother.head.rotation.x=.249+.16*hold
  // Lean from the hips with both feet planted while the blossom slips by.
  let angle=.66*hold,c=cos(angle),s=sin(angle),drop=.205*hold,shift=.122*hold
  let legPoint=(x,y,z)=>[x,.92+(y-.92)*c+(z-shift)*s,(z-shift)*c-(y-.92)*s]
  let lean=(shift-.92*s)*.565
  child.head.rotation.x=.32+.114*hold
  child.root.rotation.set(angle,1.29,0,'YXZ')
  child.root.position.set(2.215+lean*sin(1.29),.011-drop+.565*.92*(1-c),-4.615+lean*cos(1.29))
  // Counter-rotate the soles in the moving frame and account for the rig's
  // heel pivot so both shoes stay on the street side of the stone kerb.
  let planted=(x,z)=>{
   let foot=legPoint(x,drop/.565,z)
   foot[1]-=.075*s;foot[2]+=.075*(1-c)
   return foot
  }
  child.leg(-1,legPoint(-.126,.452+.284*hold,-.033+.281*hold),planted(-.17,-.155),-angle)
  child.leg(1,legPoint(.129,.423+.309*hold,.055+.268*hold),planted(.159,-.045),-angle)
  child.arm(1,[.216,1.112+.042*hold,.275*hold],[.18,.823+.057*hold,.143+.415*hold])
  child.arm(-1,[-.312,1.147,-.176*hold],[-.276,.86,-.087*hold])
  flower.position.set(2.56+.047*sin(a*2.4-.6),.049,-6.13+.575*a)
 },135)
 for(let j=0;j<132;j++)add(detail,'e',blossom(),2.64*sign()+r(-.42,.47),.114,r(-23,7),.006,.002,.011,'cloth')

 for(let [x,z] of [[5.71,-28.4],[-4,-36.74],[1.288,-39.1]]){
  sakura(p,-490+x,1.33,2816+z,r(6.8,8.3),true)
 }
 homestead(p,-490,1.47,2771,14.64,6.24,6.18)
}
function vaporRibbon(p,x,y,z,w,h,opacity,angle=0){
 let material=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,
  uniforms:{...uniforms,strength:{value:opacity},phase:{value:x+z}},
  vertexShader:`varying vec2 c;void main(){c=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`
  uniform float tm,phase,strength;uniform sampler2D seedTex;varying vec2 c;
  float n(vec2 x){return texture2D(seedTex,x/512.).r;}
  float f(vec2 x){return .59*n(x)+.27*n(x*2.91)+.14*n(x*6.1);}
  void main(){vec2 q=c*vec2(4.5,5.)+vec2(phase,-tm*1.22);
   float a=f(q+f(q*.89)*2.6),b=f(q*2.4-a*2.);
   float s=c.x-.5+.13*sin(c.y*9.+phase-tm*1.2)*c.y+.16*(a-.5);
   float u=s/(.22+c.y*.41);
   float fall=(1.-smoothstep(0.,1.,abs(u)))*smoothstep(0.,.09,c.y)*(1.-smoothstep(.23,.96,c.y));
   float edge=smoothstep(.31,.756,.44*a+.56*b);
   gl_FragColor=vec4(.836,.903,.992,strength*fall*edge);
  }`})
 let puff=new T.Mesh(new T.PlaneGeometry(w,h),material)
 puff.position.set(x,y+h*.5,z);puff.rotation.y=angle;puff.renderOrder=8;p.add(puff)
}

function ryokan(p){
 let room=group(p,-490,1.67,2709),m=local(room,0,0,0,110),wall=0xe2c999,cedar=0x865331,black=0x39291e
 // An open passage joins the tatami bay to the garden and a cypress veranda.
 box(room,0x5f5044,0,-.31,.49,6.85,.53,6.47,'wood')
 box(room,black,0,2.826,.49,6.85,.134,6.47,'wood')
 for(let i=-6;i<=6;i++){
  box(m,0x926137,i*.497,2.737,.49,.485,.063,6.14,'wood')
  if(i%3===0)box(m,black,i*.497,2.666,.49,.111,.164,6.34,'wood')
 }
 for(let k of S){
  box(room,wall,k*3.198,1.346,.514,.139,2.85,6.266)
  box(room,0x3a4148,k*1.864,3.415,.53,4.037,.195,7.65,'tile',[0,0,-k*.367])
  for(let z=-2;z<4;z++)box(room,cedar,k*3.124,1.46,z,.159,2.93,.097,'wood')
  box(room,wall,k*2.186,1.32,3.484,2.182,2.714,.183)
  for(let j=0;j<4;j++)box(room,cedar,k*1.558,.102-j*.108,3.532+.293*j,1.601,.114,.305,'wood')
 }
 for(let j=-1;j<=1;j++)for(let i=-3;i<=3;i++){
  box(m,pick([0xdbc282,0xd8bd72,0xdabd7c]),i*.887,-.013,j*1.79+.615,.862,.049,1.778,'cloth')
  box(m,0x344138,i*.887-.427,.013,j*1.79+.615,.038,.009,1.778,'cloth')
 }
 for(let z of [-2.32,3.37])for(let x of [-3,-2,-1,1,2,3])box(room,cedar,x,1.371,z,.115,2.748,.147,'wood')
 for(let h of [.17,2.24,2.584])box(room,cedar,0,h,-2.32,6.42,.177,.193,'wood')
 box(room,wall,0,2.458,-2.341,6.38,.34,.107)
 box(room,black,0,.126,-2.338,6.38,.243,.127,'wood')
 for(let x of [-2.5,-1.5,1.5,2.5]){
  box(room,0xf1d399,x,1.192,-2.339,.957,1.969,.04,'cloth')
  for(let i=-2;i<=2;i++)box(m,cedar,x+i*.16,1.17,-2.298,.012,1.919,.032,'wood')
  for(let j=0;j<9;j++)box(m,cedar,x,.326+j*.217,-2.29,.956,.019,.024,'wood')
 }
 let screen=group(room,-.923,0,-2.157)
 box(screen,0xe0c494,.331,1.208,0,.64,1.944,.049,'cloth')
 for(let j=0;j<=4;j++)box(screen,black,j*.159,1.211,.037,j===4?.047:.017,1.947,.046,'wood')
 for(let j=1;j<=8;j++)box(screen,cedar,.321,.229+j*.211,.034,.642,.021,.044,'wood')
 box(screen,0x402621,.596,.99,.067,.053,.223,.025,'wood')
 box(screen,0xc89444,.592,.985,.079,.028,.187,.013,'iron')
 animate(screen,t=>{
  let age=max(0,t-operatedAt[0]),q=ss(0,.84,age)
  screen.position.x=-.923-.709*(operated[0]?q:1-q)
 })
 // Steam on the outer pane. Larger droplets follow narrow clear tracks at the lower edge.
 let dew=new T.Mesh(new T.PlaneGeometry(1.943,1.948),new T.ShaderMaterial({
 transparent:true,depthWrite:false,side:T.DoubleSide,uniforms,
 vertexShader:`varying vec2 co;void main(){co=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`varying vec2 co;uniform float tm;uniform sampler2D seedTex;
 void main(){vec2 q=(co-vec2(.57,.491))*vec2(2.46,2.76);
 float grit=texture(seedTex,co*1.49).r;
 float edge=length(q)+.042*sin(co.x*46.)+.038*grit;
 float a=smoothstep(.81,1.029,edge);
 vec2 k=co*vec2(153.,132.);k.y+=tm*.069;
 float y=texture(seedTex,(floor(k)+.5)/512.).g;
 float bead=1.-smoothstep(.05,.18,length(fract(k)-vec2(.5,y)));
 gl_FragColor=vec4(vec3(.674,.773,.817)+.23*bead,.021+a*(.24+.168*grit+.26*bead));}`}))
 dew.position.set(0,1.188,-2.312);dew.renderOrder=11;room.add(dew)
 for(let i=0;i<78;i++){
  let a=r(-PI,PI),x=.074+.763*sin(a),y=1.064+.641*cos(a)
  egg(m,0xaeced5,x,y,-2.303,.0058,.012,.004,'glass')
  egg(m,white,x-.001,y+.004,-2.299,.0013,.002,.0012,lit)
 }
 for(let j=0;j<6;j++)box(room,0x744c33,0,-.119,-2.541-j*.201,6.519,.117,.194,'wood')
 // A standing andon on one side. The other bay holds an arrangement in a celadon jar.
 box(m,black,-1.32,.103,-1.245,.447,.191,.447,'wood')
 box(m,0xffaf58,-1.32,.589,-1.245,.372,.844,.372,lit)
 for(let k of S)for(let j of S)box(m,black,-1.32+.203*k,.547,-1.245+.203*j,.032,.984,.032,'wood')
 for(let i=0;i<10;i++)box(m,black,-1.32,.231+.088*i,-1.245,.411,.014,.41,'wood')
 box(m,black,-1.32,1.024,-1.245,.457,.052,.457,'wood')
 box(m,0x734325,1.262,.179,-1.497,.73,.263,.613,'wood')
 egg(m,0x3d7870,1.26,.509,-1.496,.147,.219,.143,'iron')
 cyl(m,0x3a6c6d,1.26,.706,-1.493,.066,.109,.066,'iron')
 for(let j=0;j<8;j++){
  let x=1.43+r(-.37,.513),y=r(1.01,1.84),z=-1.43+r(-.21,.14)
  path(m,bark,[[1.261,.729,-1.49],[1.261+.413*(x-1.26),.866,-1.48],[x,y,z]],.005,'wood')
  for(let i=0;i<9;i++){
   let u=r(.58,1),X=mix(1.261,x,u),Y=mix(.764,y,u),Z=mix(-1.492,z,u)
   rod(m,umber,[X,Y,Z],[X+.084,Y+.037,Z],.0028)
   for(let k=0;k<5;k++){let a=k*TAU/5;egg(m,blossom(),X+.081+.012*cos(a),Y+.037+.012*sin(a),Z,.012,.011,.005,'cloth')}
  }
 }
 // Zabuton and a low lacquer table in a four-mat sitting area.
 for(let k of S){
  box(m,0x274b58,.987*k,.071,.018,.588,.107,.658,'cloth')
  box(m,0x4a6461,.987*k,.13,.019,.54,.017,.614,'cloth')
  for(let j of S)box(m,black,k*.522,.184,.274*j,.055,.316,.055,'wood')
 }
 box(m,0x512e23,0,.328,0,1.424,.059,.821,'wood')
 box(m,0x8f502a,0,.359,0,1.418,.013,.819,'wood')
 box(m,0x431f19,-.068,.377,-.048,.706,.018,.484,'wood')
 for(let k of S){
  box(m,0x603326,-.068+.353*k,.391,-.048,.012,.035,.492,'wood')
  box(m,0x603326,-.068,.391,-.048+.242*k,.71,.035,.012,'wood')
 }
 teaService(m)
 // The lake is backed by the actual summit. The gate and its stone approach stand in the shallows.
 shrineGate(p,-489.24,-.264,2668,1.21)
 for(let i=0;i<10;i++)box(p,0x737569,-480,.142+i*.174,2689+.667*i,3.046,.431,.686,'terrain')
 for(let k of S){
  sakura(p,-490+7.63*k,height(-490+7.63*k,2699.3),2699.3,6.82,true)
  toro(p,-490+3.119*k,1.385,2704.13,1)
 }
 garden(p)
}
function teaService(m){
 let g=local(m,0,.388,0,23),blue=0x204889,tin=0x2b3439,gilt=0xd99e42
 // A thrown porcelain cup with a foot, an inward lip, a cobalt band and an old gold repair.
 mesh(g,new T.CylinderGeometry(.074,.073,.006,72),0x152b31,'iron',0,.003,0)
 mesh(g,new T.CylinderGeometry(.068,.068,.001,72),0xae7232,'iron',0,.006,0)
 mesh(g,new T.CylinderGeometry(.066,.066,.002,72),0x492e1f,'wood',0,.007,0)
 let profile=[[.001,.009],[.026,.009],[.027,.015],[.032,.019],[.038,.035],[.041,.064],[.042,.079],[.041,.082],[.038,.082],[.037,.078],[.035,.046],[.029,.025],[.001,.022]]
 let F=t=>{
  let i=min(profile.length-2,floor(t)),q=t-i
  return [mix(profile[i][0],profile[i+1][0],q),mix(profile[i][1],profile[i+1][1],q)]
 }
 let yunomi=grid(g,154,99,(u,v)=>{
  let a=u*TAU,[w,y]=F(v*(profile.length-1))
  w+=.00006*sin(91*a+y*204)+.00018*sin(9*a)+.00014*sin(y*541)
  return [w*sin(a),y,w*cos(a)]
 },white,'iron')
 yunomi.material=new T.ShaderMaterial({uniforms,side:T.DoubleSide,
 vertexShader:`varying vec3 p,n,e;void main(){p=position;n=normalMatrix*normal;e=(modelViewMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*vec4(e,1.);}`,
 fragmentShader:`uniform sampler2D seedTex;varying vec3 p,n,e;
 float band(float a,float b,float x){return smoothstep(a-.00021,a,x)*(1.-smoothstep(b,b+.00021,x));}
 void main(){
  float a=atan(p.x,p.z),h=p.y;
  float grit=texture(seedTex,vec2(a*.4,h*9.1)).r;
  float noise=texture(seedTex,vec2(2.*a,44.*h)).r;
  float V=h+.00026*(grit-.5)+.00006*sin(22.*a);
  float ink=band(.0682,.0694,V)+band(.0718,.07255,V)+band(.029,.0301,V)+band(.024,.0245,V)+band(.01,.013,V);
  vec2 q=vec2(a*2.54648,V*34.);
  vec2 t=fract(q)-.5;
  float y=sin(1.57*t.x)*.5;
  float branch=1.-smoothstep(.015,.03,abs(t.y-y*.68));
  float leaf=1.-smoothstep(.095,.113,length(vec2(t.x+.13,t.y-y*.49-.12)*vec2(.49,1.27)));
  leaf+=1.-smoothstep(.087,.102,length(vec2(t.x-.075,t.y-y*.47+.139)*vec2(.45,1.37)));
  float motif=clamp(branch+leaf,0.,1.)*band(.031,.066,V);
  vec3 ivory=vec3(.81,.85,.82)*(.93+.1*grit+.03*noise);
  vec3 cobalt=vec3(.015,.065,.215)*(.64+.68*grit);
  vec3 c=mix(ivory,cobalt,clamp(ink+motif,0.,1.));
  c=mix(c,vec3(.766,.365,.077),smoothstep(.0803,.08055,V));
  vec3 N=normalize(n),R=reflect(normalize(e),N);
  float nl=max(0.,dot(N,normalize(vec3(-.95,.4,.3))));
  c*=.44+.52*nl+.103*sin(3.*a);
  float spec=exp(-pow(abs(R.x+.42)*8.,3.))*smoothstep(-.8,.4,R.y);
  float glint=pow(max(0.,dot(R,normalize(vec3(-.33,.91,.2)))),21.);
  c+=vec3(.937,.652,.34)*spec*.292+.45*glint;
  gl_FragColor=vec4(c,1.);}`})
 let crack=[]
 for(let i=0;i<=23;i++){
  let [w,h]=F(2.29+5.33*i/23),a=.315+.025*sin(3*i)+.094*sin(.39*i)
  crack.push([(w+.00036)*sin(a),h,(w+.00036)*cos(a)])
  if(i===13)path(g,gilt,[crack[i],[.018,.057,.0377],[.023,.059,.0347],[.03,.061,.029]],.00063,'iron')
 }
 path(g,gilt,crack,.00074,'iron')
 let tea=mesh(g,new T.CircleGeometry(.03696,92),0x9eb13c,'base',0,.0717,0);tea.rotation.x=-PI/2
 tea.material=new T.ShaderMaterial({uniforms,side:T.DoubleSide,
 vertexShader:`varying vec2 p;void main(){p=position.xy/.037;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`varying vec2 p;uniform sampler2D seedTex;uniform float tm;
 void main(){
 float r=length(p),g=texture(seedTex,p*.45).r;
 float t=p.x+.008*sin(p.y*25.-tm*3.)+sin(r*19.+tm)*.008;
 float shine=(1.-smoothstep(.14,.18,abs(t+.53)))*smoothstep(-.36,.91,p.y)*.33;
 shine+=.23*smoothstep(.96,.99,r)+.036*sin(58.*r+.4*tm)*smoothstep(.7,1.,r);
 vec3 c=mix(vec3(.102,.123,.022),vec3(.253,.247,.051),r)*(.87+.128*g);
 gl_FragColor=vec4(c+vec3(.67,.85,.96)*shine,1.);}`})
 for(let j=0;j<34;j++){
  let a=r(-PI,PI),w=r(.033,.036)
  egg(g,0xf7c858,sin(a)*w,.0719,cos(a)*w,.00061,.00034,.00071,'iron')
 }
 let fl=group(g)
 for(let j=0;j<5;j++){
  let a=j*TAU/5
  egg(fl,pick([0xff9ea8,0xffd6d8,0xffbdc7]),sin(a)*.0079,.0732,cos(a)*.0079,.0057,.00138,.00831,'cloth',[.071,a,0])
  rod(fl,gilt,[0,.074,0],[sin(a)*.003,.078,cos(a)*.003],.00024)
  egg(fl,0xffc243,sin(a)*.003,.078,cos(a)*.003,.00049,.00041,.00048)
 }
 animate(fl,t=>{fl.rotation.y=t*.24;fl.position.x=.005*sin(.6*t);fl.position.z=.013*cos(.48*t)},36)
 // Cast-iron kettle, lid knob, arched wrapped bail, and a side-handled bamboo ladle.
 egg(g,tin,-.206,.072,-.079,.084,.067,.085,'iron')
 cyl(g,tin,-.206,.127,-.079,.072,.013,.072,'iron')
 egg(g,0x47413d,-.206,.137,-.079,.061,.008,.061,'iron')
 egg(g,0x272322,-.206,.148,-.079,.015,.015,.015,'iron')
 let handle=[]
 for(let j=0;j<=27;j++){let a=PI*j/27;handle.push([-.206+.09*cos(a),.097+.165*sin(a),-.079])}
 path(g,0x403931,handle,.006,'iron')
 for(let i=0;i<22;i++)for(let j=0;j<7;j++){
  let a=i*TAU/22,h=-.53+j*.161
  rock(g,0x485055,-.206+.084*cos(a)*cos(h),.072+.067*sin(h),-.079+.085*sin(a)*cos(h),.0034,.0035,.0035,'iron')
 }
 rod(g,tin,[-.139,.081,-.084],[-.097,.143,-.078],.021,'iron')
 cyl(g,0x3b3331,-.097,.149,-.078,.015,.005,.015)
 mesh(g,new T.CylinderGeometry(.082,.069,.016,64),cream,'iron',.144,.011,-.068)
 for(let i=0;i<5;i++){
  let a=TAU*i/5
  egg(g,0xf7c9cc,.144+.021*sin(a),.038,-.068+.021*cos(a),.024,.021,.024)
 }
 egg(g,0xffc156,.144,.058,-.068,.012,.011,.012)
 for(let k of S)rod(g,0xc9935e,[-.136,.009,.101+.008*k],[.123,.012,.104+.008*k],.004,'wood')
 for(let k of S)vaporRibbon(g,.007*k,.068,-.014,.073,.162,.181,k*.61)
}
function garden(p){
 // Basalt bath, a bamboo fence, a spillway and a separate water garden.
 let g=local(p,-476,1.437,2708,320)
 box(g,0x423223,0,.056,0,9,.127,8,'wood')
 for(let i=0;i<40;i++)box(g,i%3===0?0xc09763:0x906740,0,.101,i*.202-4,9,.071,.194,'wood')
 cyl(g,0x284643,0,.201,0,2.953,.211,2.283)
 cyl(g,0x99beb7,0,.339,0,2.9,.032,2.24,'pool')
 for(let i=0;i<65;i++){
  let a=i*2.4,x=3.17*cos(a),z=2.429*sin(a)
  rock(g,pick([0x272726,0x343638,0x302f29,0x474443]),x,.297,z,r(.36,.769),r(.31,.82),r(.37,.717),'wet',[.137,a,r(-.38,.38)])
 }
 for(let i=0;i<23;i++){
  let a=i*2.4;vaporRibbon(g,r(.1,2.27)*sin(a),.285,r(.1,1.93)*cos(a),r(.944,2.361),r(.81,2.07),r(.27,.51),a)
 }
 for(let k of S){
  for(let j=0;j<45;j++)cyl(g,pick([0x929240,0x787535,0xb3aa61]),k*4.39,1.075,-3.76+j*.176,.094,r(1.89,2.14),.094,'wood')
  for(let h of [.313,1.72])box(g,0x65402b,4.271*k,h,0,.081,.099,7.91,'wood')
  rod(g,0xc4a270,[-3.282+.164*k,.307,.431],[-3.282+.164*k,1.284,.431],.067,'wood')
 }
 rod(g,0xbc9951,[-3.55,1.213,.431],[-2.273,1.073,.431],.089,'wood')
 rod(g,0x91d6d6,[-2.272,1.086,.431],[-2.2,.338,.431],.046,'water')
 for(let j=0;j<3;j++){
  cyl(g,0xce9860,1.229+.271*j,.268,3.346,.126,.274,.126,'wood')
  for(let h of [.189,.37])cyl(g,0x4c402d,1.23+.271*j,h,3.346,.13,.016,.13)
 }
 for(let j=0;j<5;j++){
  let bamboo=group(g,(j-2)*1.46,0,-4.28)
  for(let i=0;i<11;i++){
   let x=r(-.731,.731),z=r(-1.079,.81),h=r(4.1,8.52)
   cyl(bamboo,pick([0x688037,0x7e9241,0x456929]),x,h*.5,z,.056,h,.056,'wood')
   for(let q=1;q<h;q+=.55){
    cyl(bamboo,0x879840,x,q,z,.06,.034,.06)
    let s=sign()
    if(q>2.5)for(let k=1;k<=4;k++)add(bamboo,'e',pick([0x477339,0x849337,0x588437]),x+k*.12*s,q+.058*k,z+r(-.178,.179),.192,.026,.046,'leaf',[.15,k*.313,.316*s])
   }
  }
  animate(bamboo,t=>bamboo.rotation.z=.019*sin(t*1.73+j*.5),320)
 }
 let pond=local(p,-502,1.593,2711,150)
 cyl(pond,0x182f26,0,0,0,3.88,.163,2.3)
 cyl(pond,0x76c4b3,0,.266,0,3.84,.023,2.3,'pool')
 for(let i=0;i<63;i++){
  let a=i*2.4;rock(pond,pick([0x3d4034,0x484b37,0x67665e]),4.06*cos(a),.106,2.437*sin(a),.589,r(.27,.601),.48,'terrain')
 }
 for(let i=0;i<11;i++){
  let fish=group(pond),tail=group(fish,0,0,-.161),amber=i%4===0,b=amber?0xffbd4b:0xfff4de
  grid(fish,20,30,(u,v)=>{
   let a=u*TAU,h=sin(a),w=(.009+.067*pow(max(0,sin(v*PI)),.64))*(.61+.61*v)
   let spots=sin(17*v+i)+.86*cos(5*v+i*3.24+2*sin(a))+.4*h
   let dye=spots>.48?0xdf4a15:spots<-1.02&&i%3===0?0x222222:b
   return [cos(a)*w,h*w*1.07,-.167+.382*v,new T.Color(dye).multiplyScalar(.9+.16*hash(floor(u*20),floor(v*30)))]
  },white,'iron')
  for(let k of S){
   egg(fish,0x443724,.047*k,.024,.175,.009,.009,.009)
   egg(fish,0x181714,.051*k,.028,.176,.007,.006,.007)
   egg(fish,cream,.054*k,.031,.179,.0028,.0028,.0028)
   grid(fish,5,6,(u,v)=>[k*(.046+v*.068),.014-.034*v+.008*sin(PI*v),.084-.043*v-.071*u*(.3+.68*sin(PI*v))],0xffc687,'cloth')
   grid(tail,8,5,(u,v)=>[k*(.009+.044*v)*u,.008+.025*sin(u*3.14)*v,-v*(.085+.052*u)],amber?0xf6ad54:0xf7d2a9,'cloth')
   rod(fish,0xd9a875,[.021*k,-.019,.195],[.024*k,-.029,.224],.0017)
  }
  grid(fish,12,3,(u,v)=>[.005*sin(PI*u),.067+.033*sin(PI*u)*v-.027*u,.072-u*.168],0xffbb86,'cloth')
  let lane=.531+.47*(i%3),phase=TAU*floor(i/3)/4+i%3
  animate(fish,t=>{
   let a=phase+t*(.261+.013*lane)
   fish.position.set(1.68*lane*sin(a),.153+.01*sin(a*3),lane*cos(a))
   fish.rotation.y=atan2(1.68*cos(a),-sin(a))+.079*sin(t*6+i)
   tail.rotation.y=.51*sin(t*6+i-.53)
  },160)
 }
 for(let i=0;i<22;i++){
  let a=i*2.4;egg(pond,0x728332,3.17*cos(a),.282,1.83*sin(a),.134,.012,.122,'leaf')
 }
}

register(0,{
 height,color,seaColor:0x236269,
 build(p){
  scenery(p);foliage(p);fields(p);tractor(p);truck(p);viaduct(p);heron(p);glide(p)
  pagoda(p)
  townscape(p)
  shops(p)
  ryokan(p)
  flowerSprays(p)
 },
 views:{
  match:[[-322,6.35,3120],[-322,15,2880],40,14.26],
  action:[[-322.091,1.91,2907.41],[-321.944,1.284,2905.6],56,15.435],
  step:[[-322.14,1.825,2907.785],[-321.949,1.303,2905.6],49,14.454],
  back:[[-264,67,2722],[-248,56,2744],52,17],
  street:[[-489.12,3.166,2804.69],[-491,3.023,2812],56,15],
  drain:[[-487.076,2.332,2810.262],[-487.61,1.811,2811.346],54,14.6],
  mirror:[[-488.596,3.927,2807.17],[-487.898,4.19,2805.667],39,15],
  lane:[[-489.8,3.166,2818.34],[-490,2.847,2807],54,15],
  onsen:[[-475.1,2.85,2711.6],[-476.5,2.14,2707.7],63,16],
  koi:[[-500,2.816,2712.5],[-501,1.75,2711],46,19],
  inside:[[-489.799,2.7,2710.916],[-490,2.414,2707.97],57,15],
  macro:[[-489.951,2.263,2709.179],[-490,2.113,2709],33,16],
  pagoda:[[-252.1,56.64,2767],[-254.2,57,2740],51,17.07],
  station:[[-160.8,19.78,2877.69],[-164,19.53,2877.1],50,16.41]
 },
 interact:'Slide the shoji',
 keys:[
 [1,[-313,12,3136],[-322,12,2877],44],
 [1.38,[-322,4.25,2950],[-322,4.46,2880],45],
 [1.78,[-322.52,1.988,2907.77],[-321.97,1.393,2905.6],48],
 [2.29,[-322.32,1.79,2907.61],[-321.94,1.432,2905.6],48],
 [3.14,[-322.087,1.897,2907.538],[-321.95,1.32,2905.6],54],
 [3.44,[-321.31,1.898,2907.259],[-321.784,1.296,2905.6],55],
 [3.84,[-321,3.65,2894],[-317,7.1,2850],55],
 [4.12,[-319,7.55,2874],[-300,20,2780],54],
 [4.53,[-297,46,2819],[-254,57,2744],52],

 [5.05,[-252,56,2768],[-253,57,2740],51],
 [5.52,[-235,58,2757],[-250,58,2736],52],
 [5.98,[-215,78,2775],[-308,77,2673],50],
 [6.64,[-143,199,3250],[-330,102,2530],54]
 ]
})
})();
