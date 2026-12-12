;(()=>{
// Keep the land and water edges, the gallery and the rail fixed. Work directly
// on the indexed wall strips. S is a horizontal strike coordinate, Y and X are
// in the common blade frame on *both* skins, including the wet shaft lining.
const beds=[
 // Massive bed, erodible bed, pale inclusions, surface debris
 [0x353642,0x59494a,0xaaa09a,0x605b3d], // Japan
 [0xb88d65,0x83533a,0xe9cca2,0xba8753],
 [0x32323e,0x535362,0x9d6a54,0x434534],
 [0x675d60,0x3e404b,0xbca08a,0x694634],
 [0xb44829,0x793833,0xe5b27e,0xbf8352],
 [0x99593c,0x604039,0xe0ae72,0x755032],
 [0xa25d42,0x673b32,0xedb57a,0x7f4630],
 [0x8f4026,0x592f29,0xc5814d,0x9c5835],
 [0x635451,0x47434a,0xb6a082,0x625849], // Venice
 [0x455968,0x343440,0x9faeb7,0x4d5146],
 [0x493836,0x32333e,0xaf5f3f,0x584527],
 [0x47535b,0x38353e,0xab9b96,0x674d40],
 [0x626259,0x34404a,0xbdb099,0x5a482a],
 [0x867260,0x48373c,0xc6aa83,0x725537],
 [0x917f70,0x615657,0xd9c6a0,0x6d543d],
 [0x3e5463,0x303642,0x93a6ac,0x4b3f34]
].map(row=>row.map(v=>new T.Color(v)))
// Independent of tessellation. The coarsest joints drive the actual relief,
// smaller offsets give cross-bedding, broken ledge edges and seepage marks.
const strata=common+lightSurface+`
uniform vec3 rockA[4],rockB[4];
uniform float jointing,province;
void main(){
 vec3 ray=normalize(eyeOffset);
 float D=length(eyeOffset);
 vec3 N=normalize(no);
 if(dot(N,ray)>0.)N=-N;
 vec3 plane=cross(dFdx(eyeOffset),dFdy(eyeOffset));
 N=normalize(mix(N,plane*inversesqrt(max(dot(plane,plane),1.e-18)),.38));
 float lit=shadeNormal(N);
 lit=mix(lit,smoothstep(.04,.47,dot(N,sun)),.39*smoothstep(195.,485.,D)*(1.-smoothstep(.6,.95,sunrise)));
 float day=mix(smoothstep(-.38,.37,wp.y/450.),.795,smoothstep(.74,1.,sunrise));
 float s=col.x,z=col.y,open=col.z;
 float depth=st.x,hub=st.y;
 vec2 p=vec2(s,z);
 vec4 coarse=tex4(p*vec2(.011,.018));
 vec4 talus=tex4(p*.096+coarse.gr*1.07);
 vec2 q=p+5.6*(coarse.ba-.5)+1.33*(talus.rg-.5);
 float grain=fb(q*.38);
 float h=q.y+.79*grain+1.75*coarse.r;
 float A=smoothstep(-6.,7.,h);
 vec3 rock=mix(rockB[0],rockA[0],A),clay=mix(rockB[1],rockA[1],A);
 vec3 lime=mix(rockB[2],rockA[2],A),earth=mix(rockB[3],rockA[3],A);
 float sediment=1.-.68*jointing;
 vec4 bed=tex4(vec2(.0019*s,.016*h));
 vec4 thin=tex4(vec2(.0047*s,.095*h));
 float ridge=fb(vec2(.024*q.x,.68*h));
 float seam=smoothstep(.56,.75,bed.g+.14*(thin.g-.5));
 float ribbon=smoothstep(.69,.83,thin.r+.17*bed.b);
 float wash=fb(vec2(.072*q.x-.005*h,.006*h));
 float runoff=smoothstep(.52,.79,wash+.13*talus.r);
 float joint=abs(tex4(vec2(.021*q.x+.0028*h,.0048*h)).b-.50);
 float crack=(1.-smoothstep(.005,.06,joint))*(1.-smoothstep(.045,.26,fwidth(joint)));
 float chip=fb(q*2.91);
 vec4 grit=tex4(q*58.);
 vec3 albedo=mix(clay,rock,smoothstep(.28,.63,bed.r+.19*thin.a));
 albedo=mix(albedo,lime,sediment*(seam*.65+ribbon*.42));
 albedo=mix(albedo,vec3(.052,.039,.049),.69*(1.-smoothstep(12.,103.,abs(h))));
 // Carry each excavated sill back into the bed it was cut from. The
 // mask is a geological contact running past the opening on both sides.
 float approach=smoothstep(3200.,3440.,lp.z)*(1.-smoothstep(120.,510.,abs(lp.x)+55.*(coarse.r-.5)));
 if(approach>.001){
  float vein=smoothstep(.56,.87,thin.r*.6+bed.g*.4);
  float seamH=h+3.*(talus.r-.5);
  vec3 deposit=mix(clay,rock,.23+.70*thin.b);
  float width=200.;
  if(province==1.){
   vec3 pale=mix(vec3(.49,.26,.12),vec3(.88,.64,.37),thin.r);
   deposit=mix(mix(vec3(.067,.084,.125),vec3(.23,.31,.39),ridge),pale,smoothstep(-1.,3.,seamH));
  }else if(province==4.){
   float bedY=seamH;
   deposit=mix(vec3(.115,.118,.107),vec3(.23,.115,.062),smoothstep(-20.,41.,bedY));
   deposit=mix(deposit,vec3(.45,.098,.04),smoothstep(89.,102.,bedY));
   deposit=mix(deposit,vec3(.61,.21,.09),smoothstep(201.,210.,bedY));
   deposit=mix(deposit,vec3(.62,.45,.28),smoothstep(227.,241.,bedY));
   deposit=mix(deposit,vec3(.29,.20,.129),smoothstep(266.,278.,bedY));
   deposit=mix(deposit,vec3(.55,.392,.24),smoothstep(300.,313.,bedY));
   deposit=mix(deposit,vec3(.11,.063,.068),smoothstep(401.,439.,bedY));
   width=460.;
  }else if(province==5.||province==7.){
   float lens=smoothstep(45.,51.,seamH)-smoothstep(57.,62.,seamH);
   deposit=mix(deposit,lime,vein*.85+lens*.54);
   if(province==7.)deposit=mix(deposit,vec3(.038,.075,.10),1.-smoothstep(-44.,-31.,seamH));
  }
  albedo=mix(albedo,deposit,approach*(1.-smoothstep(.50*width,width,abs(h)))*.9);
 }
 albedo=mix(albedo,earth,1.-smoothstep(4.,19.,depth+6.*talus.b));
 albedo=mix(albedo,vec3(.048,.044,.061)*(.33+bed.r+.57*thin.g),hub*.72);
 float amplitude=.52*(grain-.5)+.66*(chip-.5)+.71*(grit.g-.5)+.61*(talus.b-.5);
 amplitude+=sediment*(.48*(thin.a-.5)+.73*(ridge-.5))+.55*(wash-.5);
 float ao=clamp(open*(1.-.56*runoff-.45*crack),.08,1.35);
 albedo*=ao*clamp(1.+amplitude,.16,1.84);
 float reliefH=1.91*wash+1.1*talus.g+.47*grain+.48*ridge+.067*chip+.0063*grit.a;
 reliefH+=sediment*(1.37*thin.r+3.6*seam)-.74*crack;
 N=relief(N,reliefH,.65);
 vec3 key=vec3(1.75,1.275,.866)*lit*max(0.,dot(N,sun))*mix(.07,1.,day);
 vec3 fromSun=-normalize(wp);
 float heat=hub*min(1.,305000./max(1.,dot(wp,wp)));
 vec3 R=reflect(ray,N);
 float wet=max(runoff,.52*hub);
 float fres=five(1.-clamp(dot(-ray,N),0.,1.));
 vec3 sky=air(R);
 vec3 c=albedo*(indirect(N,day)+key+heat*vec3(2.,.57,.078)*max(0.,dot(fromSun,N)));
 if(approach>0.){
  float opening=approach*(1.-smoothstep(65.,195.,abs(h)));
  if(province==1.)c=mix(c,mix(vec3(.078,.116,.16),vec3(.57,.374,.19),smoothstep(-1.,2.,h))*(.49+ridge*.72+.33*grain),opening*.91);
  if(province==4.)c=mix(c,albedo*vec3(.72,.8,.89),approach*(1.-smoothstep(359.,465.,abs(h)))*.68);
  if(province==5.)c+=opening*albedo*.245;
  if(province==7.)c+=opening*albedo*.17;
 }
 c+=sky*(.003+.10*wet*fres)*ao;
 c+=vec3(.52,.46,.4)*wet*pow(max(0.,dot(R,sun)),43.)*lit*ao;
 if(hub>.001){
  float vein=abs(talus.b+.31*coarse.r+.13*grain-.719);
  float hot=(1.-smoothstep(.005,.038,vein))*smoothstep(.43,.67,coarse.a);
  c+=heat*vec3(1.71,.58,.109)*wet*pow(max(0.,dot(R,fromSun)),18.);
  c+=heat*vec3(3.1,.64,.092)*hot*(.71+.29*sin(1.64*tm+14.*grain));
 }
 float low=smoothstep(.73,2.16,fog);
 float haze=1.-exp(-D*.000085*fog*mix(.42,1.,low)*(.638+.362*smoothstep(-.69,-.017,ray.y)));
 vec2 range=mix(vec2(1590.,2780.),vec2(3470.,6940.),smoothstep(556.,1510.,abs(cameraPosition.y)));
 haze=mix(haze,.975,low*smoothstep(range.x,range.y,D));
 vec3 veil=mix(air(ray),vec3(.294,.336,.437),.324*(1.-low));
 gl_FragColor=vec4(mix(c,veil,haze),1.);
}`
const joints=[.68,.29,.87,.76,.06,.14,.15,.38]
const materials=joints.map((j,i)=>new T.ShaderMaterial({
 name:'Perimeter rock',
 uniforms:{...uniforms,rockA:{value:beds[i]},rockB:{value:beds[i+8]},jointing:{value:j},province:{value:i}},
 vertexColors:true,side:T.DoubleSide,vertexShader:lightVertex,fragmentShader:strata
}))
const shaftRoom=Array(16).fill(380)
// Clip the inward cut to the blade's plan. All grid boundaries share their
// original upper samples. Equal distances from the axle share the same beds.
function carve(m,i,n,rows,kind){
 const id=i%8,back=i>=8?-1:1,g=m.geometry,v=g.attributes.position
 const outer=kind===1,inner=kind===2,mid=kind===3,lining=kind===4,side=kind===0
 const c=g.attributes.color||new T.BufferAttribute(new Float32Array(v.count*3),3)
 const uv=new T.BufferAttribute(new Float32Array(v.count*2),2)
 const ja=joints[id]
 for(let k=0;k<=n;k++){
  const top=rows*(n+1)+k,tx=v.getX(top)*back,tz=v.getZ(top),th=v.getY(top)
  const a=atan2(tx,tz),radius=Math.hypot(tx,tz),u=k/n
  const s=tx+.905*(tz-3600)+1991*id
  const end=side?min(radius-500,3600-radius):radius*(A-abs(a))
  const root=ss(1100,545,radius)
  const transition=ss(0,root>0?119:203,end)
  const limit=outer?ss(155,282,abs(tx))*(id===3?ss(186,256,abs(tx-550)):1):1
  const crest=sin(s*.0043+id)*39+sin(s*.0095)*14
  const swing=sin(s*.00178+.2*id)*(.34+ja)*46
  const salt=64*id+6.3
  if(inner)shaftRoom[i]=min(shaftRoom[i],max(0,450+th-19))
  for(let j=0;j<=rows;j++){
   const p=j*(n+1)+k,Y=v.getY(p),t=j/rows
   const y=lining?Y*shaftRoom[Y>0?id:id+8]/380:(450+Y)*back
   const depth=lining?450-abs(y):th-Y
   const fold=noise(s*.0048+salt,y*.0031)*2-1
   const grain=noise(s*.061+salt,y*.037)
   const strike=s+.085*y+18*fold+6*grain
   const relief=outer||mid?ss(85,468,abs(tx)):1
   const z=y+(crest+swing+(24+34*ja)*fold)*relief+(1-relief)*(5*fold+2.3*sin(tx*.052))
   const split=noise(strike*.0069+18,salt+y*.00195)
   const cleft=ss(.29,.045,split)
   const step=noise(strike*.0022+salt,z*.019)
   const edge=noise(strike*.026+22,z*.0087)
   const exposed=ss(.28,.66,step)
   const ripple=noise(strike*.016+37,z*.002)
   const wear=.19+.26*(1-exposed)+.15*grain+.29*edge+.30*ripple+.65*cleft
   let shade=(1.03+.32*(exposed-.5)+.27*(.5-grain)+.42*(.5-edge)-.32*ripple)*(1-.73*cleft)
   if(!mid&&!lining&&j<rows){
    // Recess erosion below the soil cap. The roll centre is not a seam.
    const scale=min(1,depth/110)*ss(0,50,depth)
    // Water spans the entire sector, including beneath dry land. Close
    // the cut exactly across the hidden ocean plane before recessing it.
    const pin=i===4?1:ss(115,222,abs(Y))
    const cut=pin*min(scale*wear,.65*max(0,depth)/100)
    let d=radius,b=a
    if(side)b-=Math.sign(a)*cut*(.013+.013*root)*1200/radius
    if(outer)d-=cut*(94+15*ja)
    if(inner)d+=cut*30
    // Trim the four upright corners on a shared polyline. The long and
    // circular grids meet at quarter knots even with different row counts.
    let xx=d*sin(b),zz=d*cos(b)
    if(transition<1){
     const innerCorner=radius<1800,edgeR=innerCorner?500:3600
     const amount=i===4?min(4*(1-t),1):cl((th>385?1:2)-4*t)
     const retreat=innerCorner?48:76
     const r=radius+(innerCorner?1:-1)*retreat,angle=a-Math.sign(a)*retreat/edgeR
     xx=mix(mix(tx,r*sin(angle),amount),xx,transition)
     zz=mix(mix(tz,r*cos(angle),amount),zz,transition)
    }
    v.setXYZ(p,mix(v.getX(p),back*xx,limit),Y,mix(v.getZ(p),zz,limit))
   }
   if(lining){
    // Retain the original small-scale wet basalt, adding a broad fluted
    // recess. Retract the perimeter into the stone to lose its square edge.
    const d0=Math.hypot(v.getX(p),v.getZ(p))
    const f=ss(0,.17,min(u,1-u)) * ss(0,.16,min(t,1-t))
    const cut=max(476.1,d0-7*ripple+15*cleft+8*edge-7*exposed)
    const d=mix(565,cut,f)
    const b=a*.80
    v.setXYZ(p,sin(b)*d,y,cos(b)*d)
    shade*=.86
   }
   c.setXYZ(p,s,z,shade)
   uv.setXY(p,depth,root)
  }
 }
 g.setAttribute('color',c);g.setAttribute('uv',uv)
 v.needsUpdate=c.needsUpdate=true
 g.computeVertexNormals();g.computeBoundingSphere()
 m.material=materials[id]
}
// Find only the original, unbatched ground grids by dimensions, first row
// and material. Country meshes and gallery walls are separate draws.
for(let i=0;i<16;i++){
 const count=countries[i]?.height?314:54
 const walls=faces[i].children.filter(m=>m.isMesh&&!m.isInstancedMesh&&m.material===mats.stone)
 for(const [k,n,rows] of [[0,count,12],[1,150,32],[0,count,12],[1,150,32],[2,64,12],[3,32,12]]){
  if(k===3&&i%8===0)continue
  const wall=walls.find(m=>m.material===mats.stone&&m.geometry.attributes.position.count===(n+1)*(rows+1)&&m.geometry.attributes.position.getY(0)===(k===3?-380:-450))
  if(wall)carve(wall,i,n,rows,k)
 }
}
// The river undercuts a lip of folded rock where the two canyon walls meet.
// Match the apron to both sides' common geological coordinates.
{
 const xyz=[],tri=[],clr=[],tex=[],cols=256,rows=60
 const profile=[[0,67,40,3551],[.11,68,41,3578],[.24,75,46,3597],[.35,92,57,3610],[.51,120,79,3617],[.73,170,112,3612],[.86,198,142,3591],[1,227,158,3547]]
 for(let j=0;j<=rows;j++){
  let u=j/rows,k=1
  while(profile[k][0]<u)k++
  const a=profile[k-1],b=profile[k],v=(u-a[0])/(b[0]-a[0]),r=i=>mix(a[i],b[i],v)
  for(let i=0;i<cols;i++){
   let p=2*PI*i/cols
   const f=x=>Math.sign(x)*Math.pow(abs(x),.786)
   let h=1+(.031*sin(9*p+1.1)+.043*sin(4*p)+.014*sin(22*p+3*u))*(1-.3*u)
   let x=r(1)*h*f(cos(p)),y=r(2)*h*f(sin(p))
   let fold=sin(y*.4+sin(x*.056)*.95)+.5*sin(y*1.39+sin(x*.033))
   let grain=noise(x*.052+177,y*.06+u*6)-.5
   let depth=11*(noise(x*.019+338,y*.025+22)-.5)+7*grain+1.85*fold
   x+=cos(p)*depth*ss(.40,.08,u)*.55
   y+=sin(p)*depth*ss(.40,.08,u)*.32
   let z=r(3)+depth,s=x+.905*(z-3600)+1991*4
   let shade=.65+.46*ss(.05,.41,u)+.19*grain+.045*fold
   xyz.push(x,y,z)
   clr.push(s,y+5*(2*noise(s*.0048+262.3,y*.0031)-1)+2.3*sin(x*.052),shade)
   tex.push(450-abs(y),0)
   if(j){let l=j*cols+i,m=j*cols+(i+1)%cols;tri.push(l-cols,l,m,m,m-cols,l-cols)}
  }
 }
 const apron=geo(xyz,tri,clr)
 apron.setAttribute('uv',new T.Float32BufferAttribute(tex,2))
 const ledge=new T.Mesh(apron,materials[4])
 ledge.position.z=-3600
 const frame=local(blades[4],0,0,3600,3600)
 frame.name='Colorado rock lip'
 frame.add(ledge)
}

const basalt=core.children.filter(m=>m.isMesh&&m.geometry.attributes.position.count===73*120&&m.material.polygonOffset)
if(basalt.length===8)for(let j=0;j<8;j++)carve(basalt[j],j,72,119,4)
flush()
})();
