// Humpback profile in local metres. Lateral sweep and the peduncle wave
// propagate down both skins of the flukes. The shoulder joint is fixed.
function coastWhale(size,mark){
 const g=group(rail),C=new T.Color,belly=0xb4cbce,kink=0x293d49
 g.scale.setScalar(size)
 const profile=(z,a)=>{
  let v=(z+7)/14,f=pow(max(0,sin(PI*v)),.4),w=f*(.35+1.93*v)*(.975+.11*ss(3.3,5.1,z)),h=f*(.48+2.03*v)*(1-.51*ss(2.6,6.98,z)),y=.22*f+.045*cos(z*.69),b=sin(a)
  return [w*cos(a),y+b*h+.044*ss(.8,1,b)*ss(3,5,z),z]
 }
 let body=grid(g,92,118,(u,v)=>{
  let a=-u*TAU,z=14*v-7,b=sin(a),edge=.062*noise(v*65,u*23)
  let light=cl(.42+b*.57+.26*noise(46*u,29*v)),w=ss(-.26+edge,-.6+edge,b)*ss(.2,.61,v)
  C.set(0x0d2230).lerp(new T.Color(0x455c66),light*.54).lerp(new T.Color(belly),w)
  return [...profile(z,a),C]
 },ink,iron)
 const orig=body.geometry.attributes.position.array.slice(),tail=group(g,0,0,-6.69),flippers=[]
 for(let sign of [-1,1]){
  grid(tail,28,56,(u,v)=>{
   let a=u*TAU,span=3.42*v,b=sin(a),f=pow(1-v, .44),edge=.11*sin(47*v)+.048*sin(97*v)
   let side=f*(.86+1.52*sin(PI*v)+.15*sin(36*v)+edge)
   let color=mark&&sign<0&&v>.64+.032*b&&v<.81&&cos(a)<-.1?white:b<-.04&&v>.13?0x94aeb6:kink
   return [sign*span,.27*v*v-.16*sin(v*PI)+.134*b*side,.13-1.52*v+.51*cos(a)*side-.41*ss(.17,0,v),color]
  },ink,iron)
  let flipper=group(g,1.23*sign,-.12,1.34);flippers.push(flipper)
  grid(flipper,24,58,(u,v)=>{
   let a=u*TAU,c=cos(a),a1=sin(a),w=.13+.62*pow(max(0,sin(PI*v)),.64),w2=w*(1+.076*sin(57*v)+.04*sin(81*v))*(1-v**13)
   let color=v>.25+.07*c+.055*sin(37*v)?0xdaf4eb:v>.12?0x899b9e:0x324950
   return [sign*(4.26*v-.13*c*w),.22*a1*w2-.73*v-.56*v*v+.22*sin(v*4),-1.36*v-1.3*v**3+w2*c,color]
  },white,iron)
  let b=sign<0?PI:0,eye=profile(3.48,b-.049*sign)
  egg(g,0x8a9c98,...eye,.046,.105,.163)
  egg(g,ink,eye[0]*1.028,eye[1],eye[2],.055,.068,.105)
  egg(g,0xbbdadb,eye[0]*1.056,eye[1]+.03,eye[2]+.03,.017,.017,.022)
  let lip=[]
  for(let i=0;i<39;i++){let q=i/38,z=3.46+3.49*q,a=b+sign*(-.253+.266*q+.125*sin(q*PI))
   lip.push(profile(z,a))
   if(i%3===0)egg(g,0x596e73,...profile(z,a+.16*sign),.047,.047,.069)
  }
  path(g,ink,lip,.031)
  for(let j=0;j<58;j++){
   let z=4.28+2.39*hash(j,2),a=b+sign*(.24+1.23*hash(j,1)),u=.021+.028*hash(j,9)
   add(g,'e',j%4?0x42565a:0x969e8e,...profile(z,a),u,u,u*1.22)
  }
  egg(g,0x142731,sign*.075,profile(3.91,PI/2)[1],3.91,.056,.025,.174,iron,[0,sign*.3,0])
 }
 for(let j=-10;j<=10;j++){
  let pts=[]
  for(let i=0;i<40;i++)pts.push(profile(.43+6.39*i/39,-PI/2+j*(.088+.001*i)))
  path(g,0x798e94,pts,.019)
 }
 let dorsal=group(g,0,1.25,-2.35)
 grid(dorsal,18,12,(u,v)=>[.17*cos(u*TAU)*(1-v),.54*v+.14*sin(PI*v),-.7*v+.72*sin(u*TAU)*(1-v)**1.4],0x1c3540,iron)
 animate(g,t=>{
  let q=t*(size<.7?2.28:1.6),a=body.geometry.attributes.position
  for(let j=0;j<a.count;j++){
   let z=orig[3*j+2],w=ss(.99,-6.92,z)
   a.array[j*3+1]=orig[j*3+1]+1.24*w*sin(q+z*.24)
  }a.needsUpdate=true
  tail.position.y=1.24*sin(q-1.61);tail.rotation.x=-.29*cos(q-1.61)
  dorsal.position.y=1.24+.58*sin(q-.58)
  flippers[0].rotation.z=.26+.16*cos(q*.67);flippers[1].rotation.z=.3+.21*sin(q*.72)
 })
 return g
}
let mother=coastWhale(1,true),small=coastWhale(.51,false)
function whales(t){
 let q=ss(114,182,t),r=ss(174,186,t)
 let z=3596.88-5.93*max(0,t-117),y=max(-448.9,188.4-5.03*t-23*(1-exp(-.24*t)))+1.17*sin(1.21*t+.65)
 for(let i=0;i<2;i++){
  let g=i?small:mother
  let x=mix(i?27.9:12.4+3.9*ss(0,1.48,t),i?24.2:34.7,q),rise=ss(i?186.6:184.4,i?188.36:186.69,t)
  let targetZ=track(service(t))[2]+(i?-1.99:-4.03)
  let sub=mix(-446.89,i?-449.789:-450.03,rise)+.164*sin(t*1.43+1.54*i)
  g.position.set(x,mix(y+16*i,r>0?sub:y,r),mix(z-23*i,targetZ,r))
  g.rotation.order='YXZ';g.rotation.y=PI;g.rotation.x=PI/2*(1-ss(112,146,t))-.055*rise+.03*sin(.76*t);g.rotation.z=PI+.21*sin(.64*t+1.1*i)-1.16*(1-q)
  if(t>192){
   let a=(t-192)*.067
   g.position.set(x-4.1*(1-cos(a)),sub+.69*(1-cos(2*a)),targetZ-83.58*sin(a)+5.6*(t-192))
   g.rotation.y=PI-atan2(-4.1*sin(a),83.58*cos(a))
  }
 }
}
buildRail();child()


// Condensation scatters at glancing angles. In the sea-facing lower left
// portion of the window the cooler reflected sky overwhelms the dark aisle.
{
 let glassMat=pane.material
 let a=glassMat.fragmentShader
 glassMat.fragmentShader=a.replace('c=mix(c,dr.rgb', `
 float coolGlass=1.-smoothstep(.455,.71,st.x);
 float beyond=1.-smoothstep(.57,.725,st.y);
 float morning=smoothstep(180.,185.,tm);
 a=mix(a,.858,coolGlass*beyond*morning);
 float descent=1.-smoothstep(2.5,5.,tm);
 float port=1.-smoothstep(.40,.69,st.y);
 a=mix(a,.88,port*descent);
 a*=1.-.6*descent*smoothstep(.56,.73,st.y);
 float faceClear=smoothstep(.43,.61,st.x)*(1.-smoothstep(.79,.93,st.x))*smoothstep(.43,.57,st.y);
 a*=1.-.94*morning*faceClear;
 a*=1.-.34*morning*smoothstep(.56,.725,st.y);
 a=mix(a,.55,morning*smoothstep(.77,.9,st.x)*smoothstep(.48,.73,st.y));
 c=mix(c,dr.rgb`)
}
