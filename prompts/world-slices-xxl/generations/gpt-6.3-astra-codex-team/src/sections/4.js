;(()=>{
// The Two Floors. Everything is positioned relative to the centre of impact.
const Z0=3522
const shader=`
 uniform float tm;
 uniform sampler2D seedTex;
 float n(vec2 p){return texture2D(seedTex,p/512.).r;}
 float fb(vec2 p){return .5*n(p)+.28*n(p*2.11+3.)+.15*n(p*4.36-7.)+.07*n(p*9.18);}
 float sq(float x){return x*x;}
 float gauss(float x){return exp(-x*x);}
`
function build(p){
 const g=group(p,0,0,Z0),near=local(g,0,0,0,1100),fine=local(g,0,0,0,280)
 function material(v,f,transparent=false,extra={}){
   return new T.ShaderMaterial({uniforms:{tm:uniforms.tm,seedTex:uniforms.seedTex,sun:uniforms.sun},vertexShader:shader+v,fragmentShader:shader+f,transparent,side:T.DoubleSide,depthWrite:!transparent,forceSinglePass:true,...extra})
 }
 // Stratigraphic coordinate is independent of surface slope. Erosion, staining
 // and crossed joint sets occupy the same space in each separate mesh.
 const cliffs=material(`
   attribute vec3 geology;
   varying vec3 pos,no,eye,rock;
   void main(){
     pos=position;no=normal;rock=geology;eye=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz-pos;
     gl_Position=projectionMatrix*modelViewMatrix*vec4(pos,1.);
   }`,`
   varying vec3 pos,no,eye,rock;
   float joint(vec2 p,float a){
     float r=abs(fract(p.x+.09*floor(p.y)+.48*a)-.5);
     float w=clamp(fwidth(p.x),.004,.24);
     return 1.-smoothstep(.002,.011+w,r);
   }
   void main(){
     vec3 V=normalize(eye),N=normalize(no);
     if(dot(V,N)<.0)N=-N;
     vec2 uv=vec2(pos.x+pos.z*.77-pos.y*.042,pos.y+pos.x*.18+pos.z*.53);
     vec2 st=pos.xz+vec2(pos.y*.7,-pos.y*.62);
     float a=fb(uv*.117),b=fb(uv*1.68),c=fb(uv*12.7),grain=fb(uv*67.);
     float h=pos.y*.964+pos.x*.076+.043*pos.z+.86*sin(.077*pos.x+.05*pos.z)+a*1.06+b*.215;
     h=mix(h,rock.z+1.3*a+.16*b,rock.y);
     float lay=fb(vec2(uv.x*.066,h*.78));
     float rills=fb(vec2(uv.x*.183,h*6.8+1.4*a));
     float streak=fb(vec2(uv.x*.57+pos.y*.028,uv.y*.036));
     float metal=fb(vec2(uv.x*.32,uv.y*2.6));
     vec3 chert=vec3(.68,.53,.36),sand=vec3(.63,.34,.17),shale=vec3(.38,.085,.034);
     vec3 col=mix(vec3(.066,.035,.043),vec3(.16,.078,.06),metal);
     float fault=gauss((fract(uv.y*.39+1.6*a+.42*b)-.5)*26.);
     col+=vec3(.47,.15,.068)*fault;
     col=mix(col,vec3(.29,.18,.105),smoothstep(-3.,-2.5,h));
     col=mix(col,vec3(.30,.18,.095),smoothstep(.0,.4,h));
     col=mix(col,vec3(.48,.101,.035),smoothstep(4.,4.44,h));
     col=mix(col,vec3(.55,.18,.068),smoothstep(13.,13.38,h));
     col=mix(col,shale,smoothstep(17.4,17.74,h));
     col=mix(col,sand,smoothstep(21.8,22.02,h));
     col=mix(col,vec3(.71,.56,.39),smoothstep(24.97,25.23,h));
     col=mix(col,vec3(.43,.25,.127),smoothstep(31.1,31.52,h));
     col=mix(col,chert,smoothstep(34.1,34.42,h));
     float crossing=fb(vec2(uv.x*.157,(h+.28*uv.x)*6.4));
     col*=1.+.47*(crossing-.5)*smoothstep(23.,26.,h)*(1.-smoothstep(30.,32.,h));
     col*=max(.19,1.4*lay+.49*rills+.42*a+.81*b+.35*c+.38*grain-1.04);
     float edge=joint(vec2(uv.x*.185+h*.026,h*.33),b*.37+a);
     float bed=joint(vec2(h*.43,st.y*.04),a*.11);
     col*=1.-.58*bed-.35*edge;
     col=mix(col,col*vec3(.18,.18,.25),smoothstep(.43,.87,streak)*.84);
     vec3 granite=mix(vec3(.051,.063,.059),vec3(.355,.33,.305),a)*(.052+.72*b+.96*c+.46*grain);
     granite*=1.-.53*joint(uv*.144+uv.y*.03,a*.46+b*.22)-.36*joint(vec2(uv.y*.097-uv.x*.026,st.y*.09),b*.23);
     granite+=vec3(.13,.12,.11)*smoothstep(.61,.73,grain);
     granite=mix(granite,vec3(.041,.078,.029)*(.38+c),smoothstep(.53,.69,streak+.32*(b-.54)));
     granite*=.82+.46*fb(st*.16+uv*.27);
     col*=.81+.52*fb(st*.72+uv*.43);
     float peruvian=smoothstep(-9.,4.,pos.x*.57-pos.y*.94+3.*sin(pos.z*.073)+2.*b);
     peruvian*=1.-rock.y;
     col=mix(col,granite,peruvian);
     float wet=(1.-smoothstep(.65,9.,abs(pos.y)+3.*(a-.54)))*.84;
     wet=max(wet,smoothstep(.72,.87,streak)*.91);
     vec3 W=normalize(N+vec3(b-.5,c-.5,grain-.5)*.65);
     vec3 L=normalize(vec3(.54,.51,.65));
     float light=clamp(.78+.0058*pos.z,.11,1.),sunlight=light*smoothstep(-30.,42.,pos.z+.23*pos.x-.26*pos.y+7.*a);
     float rim=pow(1.-clamp(dot(V,W),.0,1.),3.);
     vec3 ambient=vec3(.29,.41,.59)*(.5+.31*W.y+.19*W.z)+vec3(.25,.10,.047)*(.75-.58*W.y);
     float shadow=.31+.69*smoothstep(.11,.68,lay+.16*(b-.4));
     col*=((ambient*light)+vec3(1.25,.82,.46)*max(0.,dot(W,L))*sunlight)*shadow*rock.x;
     col=mix(col,col*vec3(.34,.41,.54)+vec3(.035,.079,.125)*rim,wet);
     col+=vec3(.19,.34,.43)*wet*pow(max(0.,dot(reflect(-V,W),L)),48.)*light;
     col+=vec3(.012,.019,.029)*rim*light;
     float haze=1.-exp(-length(eye)*(.00029+.00092*(1.-smoothstep(-140.,-14.,pos.z))));
     gl_FragColor=vec4(mix(col,vec3(.23,.36,.52),haze),1.);
   }`)
 let verts=[],inds=[],cols=[]
 function patch(n,m,fn){
   let k=verts.length/3
   for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
     let [x,y,z,a=1,b=0,c=0]=fn(i/n,j/m,i,j)
     verts.push(x,y,z);cols.push(a,b,c)
     if(i<n&&j<m){let t=k+j*(n+1)+i;inds.push(t,t+n+1,t+1,t+1,t+n+1,t+n+2)}
   }
 }
 function finish(target,mat=cliffs){
   const a=geo(verts,inds);a.setAttribute('geology',new T.Float32BufferAttribute(cols,3))
   const mesh=new T.Mesh(a,mat);target.add(mesh);verts=[];inds=[];cols=[]
   return mesh
 }
 const sp=(x,n)=>Math.sign(x)*pow(abs(x),n),ridge=(x,z)=>.079*x+.047*z+1.3*sin(.072*x+.061*z),
 scar=(x,y,z,seed=0)=>.32*noise(.84*x+z*.92,y*.83+seed)+2.37*noise(x*.21+z*.19,y*.32+seed)+5.7*noise(x*.058+z*.065,y*.065+seed),
 bluff=h=>2.5*ss(.08,.25,mod(h+2,9.72)/9.72)-1.8*ss(.57,.93,mod(h+2,9.72)/9.72)+.55*sin(1.65*h)+.36*sin(3.11*h)
 // Vault, interrupted by lateral alcoves and an inner tilted arch through both valleys.
 patch(216,144,(u,v)=>{
   let a=u*TAU,z=-150+v*229,x=100*sp(cos(a),.91),y=62*sp(sin(a),.87),h=y+ridge(x,z)
   let stone=scar(x,y,z)+bluff(h)*ss(18,33,abs(x))
   let d=.88+.043*cos(7*a+.10*z)+.038*sin(a*4-z*.058)-.01*stone
   return [x*d+sin(.037*z)*5,y*d,z+3.5*sin(6*a)+1.1*sin(a*18),.9]
 })
 patch(136,88,(u,v)=>{
   let x=216*u-108,y=132*v-66,d=scar(x,y,-103)
   return [x,y,-131+4*d+10*sin(.083*x)+bluff(y+.09*x),.88]
 })
 // The arch bore is a closed mesh with a deep soffit and exposed shoulders.
 function arch(u,v){
   let a=TAU*u,w=v*TAU,n=cos(w),sx=sp(cos(a),.84),sy=sp(sin(a),.88)
   let x=54*sx,y=49*sy,z=34+19*sp(sin(w),.79)+5*cos(a*4)+6*sy
   let h=y+ridge(x,z),kh=bluff(h),r=scar(x,y,z)-3.8
   let scale=1+.277*sp(n,.54)+.019*r+.027*kh+.055*sin(5*a)
   return [x*scale-5*sy-3,y*scale+.38*r,z+.42*r+.55*kh,1.12]
 }
 patch(194,72,arch)
 for(let s of [-1,1])for(let [cx,cz,r0,phase] of [[71,40,10,6],[61,-28,17,0],[82,-64,24,-6],[43,-95,18,4],[80,-8,12,3]]){
   patch(62,110,(u,v)=>{
     let angle=TAU*u,h=130*v-65,x=cx*s+r0*cos(angle),z=cz+r0*sin(angle)
     let d=r0*.66+11.6*pow(abs(h/64),2)+2*sin(.128*h+phase)+scar(x,h,z,phase)+bluff(h)*.94+1.9*sin(6*angle+.03*h)
     return [cx*s+sp(cos(angle),.71)*d-.08*h,h-ridge(x,z),cz+sp(sin(angle),.75)*d,.78+.46*noise(x*.11,z*.3)]
   })
 }
 // A split red buttress leaves a second, much smaller arch beside the main bore.
 // It can be flown around from the open span of the bridge.
 patch(53,96,(u,v)=>{
   let a=TAU*u,y=-57+v*115
   let X=-31.7+1.6*sin(y*.083)+.028*y,Z=3.7+.094*y
   let x=X+4*cos(a),z=Z+4*sin(a)
   let r=2.77+.94*noise(y*.27,cos(a)*9)+.61*bluff(y+ridge(x,z))+1.17*noise(y*.13,sin(a)*2.5)+23*pow(abs(y/54),3.2)
   return [X+cos(a)*r,y,Z+sin(a)*r*1.42,.92]
 })
 // The perimeter shader now carries the front cut to the Colorado.
 finish(g)

 // Bedrock shelves curve out of each respective wall. Heights reference each lip
 // exactly. The cold and warm rivers have their own through-going side channel.
 function stream(s,v){
   return [-s*(6+58*v+9*sin(v*6.6)),s*(27.2+3.2*v+.95*sin(v*9.4)),-12-107*v]
 }
 for(let s of [-1,1]){
   function shelf(u,v){
     let a=u*TAU,[x,y,z]=stream(s,v),d=sp(cos(a),.75),b=sp(sin(a),.75)
     let r=12+6*v+scar(x+10*d,y+15*b,z)+.87*bluff(y)
     let xx=x+d*r*(.61+.39*ss(0,.1,v)),zz=z+4*(1-v)*b
     let h=ss(0,.12,v)*noise(xx*.4,zz*.25)
     return [xx,y+s*(16+b*(15.6+1.9*h)+.6*noise(xx*.27,zz*.23)),zz,1.05]
   }
   patch(100,83,shelf)
   patch(100,48,(u,v)=>{
     let [x,y,z]=stream(s,0),[a,b,c]=shelf(u,0),rad=pow(1-v,.62)
     let xx=mix(x,a,rad),yy=mix(y+s*16,b,rad)
     let zz=mix(c,-9,1-rad)+sin(PI*v)*(1.2*bluff(yy+ridge(xx,c))+scar(xx,yy,c)-1.2)
     return [xx,yy,zz,1.03]
   })
   // Broken, undercut spurs supporting the landing on either side of the gorge.
   patch(90,72,(u,v)=>{
     let a=TAU*u,x=s*(39+v*15),y=4.2-63*v,z=-25+2.3*s
     let r=pow(v,.44)*(22+1.3*bluff(y)+3*noise(4*cos(a),y*.21)+2.3*sin(4*a)+4.2*noise(y*.133,6*sin(a)))
     let X=x+sp(cos(a),.73)*r,Z=z+sp(sin(a),.73)*r*.74
     return [X,y+.65*noise(X*.22,Z*.19)-.34*ridge(X,Z),Z,.95]
   })
   // Detritus and split side abutments under the falling water.
   for(let k of [-1,1])for(let i=0;i<125;i++){
     let v=rand(),[x,y,z]=stream(s,v),h=r(.23,1.89),d=k*(5.1+1.7*sin(11*v)+r(.6,4.7))
     patch(6,4,(u,w)=>{
       let a=u*TAU,ww=w*PI,y1=cos(ww),r1=h*pow(max(0,sin(ww)),.76)
       return [x+d+r1*cos(a),y+s*(1.6+h*y1*.86),z+r1*sin(a),r(.73,1.31)]
     })
   }
   // Downstream bed leads out behind the buttress.
   patch(59,74,(u,v)=>{
     let a=u*TAU,x=-s*(23+72*v),z=-42+16*v-7*sin(5*v)
     return [x,s*(39.5+8.4*sp(sin(a),.68)+noise(a*5,v*21)*1.8),z+8*sp(cos(a),.66),.85]
   })
 }
 finish(g)
 // Actual river surfaces. Each divides upstream of the lip.
 for(let s of [-1,1]){
   grid(g,23,94,(u,v)=>{
     let [x,y,z]=stream(s,v)
     return [x+(u-.5)*(9.6+1.68*sin(11*v)),y+s*.16*noise(v*44,u*12),z]
   },s>0?0x217e7a:0x317e91,water)
   grid(g,56,13,(u,v)=>[-s*(23+72*u),s*(29.35+.15*noise(u*37,v*11)),-42+16*u-7*sin(5*u)+(v-.5)*8.9],s>0?0x267b6a:0x296e8b,water)
 }
 // A faceted footbridge set far enough behind the violence to stay walkable.
 const deck=x=>[x,2.1+.00225*x*x,-25+.059*x],cord=(x,k)=>[x,4.16+.00935*x*x,-25+.059*x+1.08*k]
 const ochre=0xb58055,wire=0x53585e
 for(let i=0;i<384;i++){
   let x=-48+i*.25,[,y,z]=deck(x),[x1,y1,z1]=deck(x+.25)
   box(near,pick([0x8e593c,0x73533d,0x956948,0x614435]),x,y-.06,z,.238,.12,2.26,'wood',[0,-.059,(y1-y)*4])
   if(i%4===0){
     let [u,v,w]=deck(x+1)
     for(let k of [-1,1]){
       let D=.94*k
       rod(near,wire,[x,y-.16,z+D],[u,v-.16,w+D],.113,'iron')
       for(let h of [.38,.78,1.06])rod(near,h>1?ochre:0x776255,[x,y+h,z+D],[u,v+h,w+D],h>1 ? .044 : .015,'iron')
       if(i%8===0){
         rod(near,wire,[x,y-.29,z+D],[x,y+1.09,z+D],.046,'iron')
         rod(near,wire,[x,y,z+D],cord(x,k),.027,'iron')
         rod(near,0x4b413b,cord(x,k),cord(x+2,k),.072,'iron')
         if(i%32===0){
           cyl(near,0xeabf70,x,y+.88,z+D,.079,.19,.079,lit)
           cyl(near,wire,x,y+1,z+D,.097,.04,.097,'iron')
         }
       }
     }
     rod(near,wire,[x,y-.17,z-1.15],[x,y-.17,z+1.15],.091,'iron')
     rod(near,wire,[x,y-.16,z-.94],[u,v-.16,w+.94],.04,'iron')
   }
 }
 for(let x of [-37,37]){
   let [,y,z]=deck(x),[,h,]=cord(x,1)
   for(let k of [-1,1]){
     rod(near,wire,[x,y-6,z+k*1.08],[x,h+.36,z+k*1.08],.19,'iron')
     rod(near,wire,[x,h,z+k*1.08],[x*1.41,6,z+k*1.08],.081,'iron')
     rod(near,wire,[x,h,z+k*1.08],[x*1.12,y,z+k*1.08],.121,'iron')
   }
   for(let dy of [-1.4,0,.28])rod(near,wire,[x,h+dy,z-1.32],[x,h+dy,z+1.32],.11,'iron')
   for(let i=0;i<23;i++)rock(near,0x735141,x+r(-1.75,1.75),y-r(1.6,4.6),z+r(-1.4,1.4),r(.5,2.8),r(.73,1.52),r(.5,2.4),stone,[r(-.3,.3),r(-.36,.36),.11])
 }
 // Each hiker enters the mist in sequence.
 for(let i=0;i<16;i++){
   let dir=i<10?1:-1,speed=dir*(i<10?1.09:.84),shift=i<10?-1.5-i*2.11+.65*sin(i*2):i*2.47-9+.52*sin(i*3.43),
     h=group(near),sz=r(.89,1.06),c=pick([0xe15e23,0xf9b717,0x4c99ca,0xc8361c,0xa9ae76,0xd1ddd4]),hat=pick([0x98422e,0xdec489,0x5e6862,0xda9924])
   let color=[0x50604a,0x99502b,0x3c5365,0x99683e,0x355568][i%5]
   person(h,0,0,0,sz,c,[0xad7251,0x704330,0xe8ae80,0xcb9165][i%4],0,{walk:abs(speed),phase:hash(i,1),style:i%5?'pants':'shorts'})
   let pack=group(h,0,1.22*sz,-.179)
   pack.rotation.x=.11
   egg(pack,color,0,.011,-.033,.188,.285,.139,'cloth')
   egg(pack,color,0,.173,-.027,.176,.107,.133,'cloth')
   egg(pack,hat,0,-.041,-.132,.152,.119,.068,'cloth')
   for(let k of [-1,1]){
     rod(pack,0x382f29,[k*.126,.197,-.065],[k*.137,.196,.24],.028,'cloth')
     rod(pack,0x382f29,[k*.13,.211,.24],[k*.116,-.042,.29],.019,'cloth')
     rod(pack,0x49302a,[k*.076,.176,-.144],[k*.076,-.115,-.183],.013,'cloth')
     box(pack,0x91836c,k*.076,.027,-.182,.034,.037,.012,'iron')
   }
   if(i%3!==1){
     rod(pack,hat,[-.194,-.187,-.114],[.194,-.187,-.114],.064,'cloth','c')
     for(let k of [-1,1])rod(pack,0x38332e,[k*.115,-.187,-.114],[k*.137,-.187,-.114],.068,'cloth','c')
   }
   if(i%4!==1){
     cyl(h,hat,0,1.70*sz,.02,.175,.022,.175,'cloth')
     egg(h,hat,0,1.718*sz,.006,.137,.073,.141,'cloth')
     cyl(h,0x674b37,0,1.72*sz,.008,.137,.024,.137,'cloth')
   }
   animate(h,t=>{
     let x=mod(shift+speed*(t-50.43)+49,98)-49,[,y,z]=deck(x)
     h.position.set(x,y,z+dir*.24)
     h.rotation.y=dir*PI*.5-.059
   },700)
 }
 // Native vegetation on humid fissures. Ferns hang in the reverse direction in Peru.
 for(let i=0;i<310;i++){
   let s=i%2?1:-1,v=r(.13,.76),[x,y,z]=stream(s,v),k=sign(),d=5.1+1.7*sin(11*v)
   x+=k*(d+r(.41,2.3));y+=s*r(.39,1.7)
   let w=r(.18,.81),c=pick(s>0?[0x787738,0x637038,0x877443]:[0x427139,0x204427,0x4a7625,0x75872d])
   for(let j=0;j<4;j++)rock(near,c,x+r(-.24,.24),y-s*w*.32,z+r(-.23,.23),w,w*r(.43,1.),w*.74,'leaf',[0,j*1.97,.2])
   if(s<0){
     for(let j=0;j<5;j++){
       let a=TAU*j/5+r(-.3,.3)
       rod(near,c,[x,y,z],[x+cos(a)*w*1.4,y+w*r(.62,1.56),z+sin(a)*w*1.4],w*.079,'leaf')
     }
   }
 }

 // Moist ledges at the edges of the bore have a different flora on each side.
 for(let j=0;j<153;j++){
   let s=j%4===0?-1:1
   let a=(s>0?-.052:.44)+.124*hash(j,629)
   let k=.285+.31*hash(j,182)
   if(noise(a*23,k*11)<.38)continue
   let [x,y,z]=arch(a,k)
   let w=.14+1.09*hash(j,42),c=s>0?0x43703b:0x7b8137
   for(let i=0;i<6;i++){
     let dx=(hash(i,j+12)-.5)*w,dy=(hash(i,j+31)-.5)*w
     rock(near,c,x+dx,y+dy,z,w*.65,w*.49,w*.71,'leaf',[j*.43,i*.86,0])
   }
   let count=s>0?11:5
   for(let i=0;i<count;i++){
     let b=i*2.4+j,span=w*(.72+hash(j,68+i)*.86),ax=-s*span*(.63+.31*sin(b)),ay=span*(.74+.62*cos(b))
     let root=[x,y,z],tip=[x+ax,y+s*ay,z+.88*span*sin(b)],elbow=[x+ax*.51,y+.77*s*ay,z+.54*span*sin(b)]
     rod(near,c,root,elbow,.031*w,'leaf')
     rod(near,c,elbow,tip,.023*w,'leaf')
     for(let l of [-1,1]){
       let leaf=V(...elbow).lerp(V(...tip),.54)
       leaf.z+=l*w*.12
       add(near,'e',s>0?(i%3?0x598342:0x88a640):0x9b9036,leaf.x,leaf.y,leaf.z,.126*w,.032*w,.38*w,'leaf',[b*.37,l*1.55+b*.42,.31])
     }
   }
 }
 // The initial velocity is horizontal. Travel time to the impact plane is sqrt(2h/g).
 // Every cross-section, thread and fleck is driven from the same time of flight.
 const falls=material(`
  attribute vec3 geology;
  varying vec3 st,q,E;
  void main(){
    st=geology;
    float v=st.y,s=sign(position.y),b=(2.36*v-tm);
    q=position;
    float breath=.29*sin(1.9*tm-3.*v);
    float band=sin(21.*st.x+sin(4.*b))*cos(b*6.+.75*sin(st.z));
    q.x+=(breath+(.12+.17*v)*band+.22*cos(b*3.+st.z)+.33*sin(b*3.15+st.x*9.))*v;
    q.z+=v*(.17*sin(st.x*37.+b*5.)+.18*band+.12*sin(13.*b+st.x*5.));
    E=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz-q;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(q,1.);
  }`,`
  varying vec3 st,q,E;
  void main(){
    float u=st.x,v=st.y,k=st.z;
    float y=v*2.36-tm;
    float strand=u+.018*sin(v*4.7+u*24.)+.018*sin(u*9.+y*3.);
    float froth=fb(vec2(strand*32.,y*3.7+k));
    float stream=fb(vec2(strand*89.+k*5.,y*8.8));
    float fleck=fb(vec2(strand*211.,y*22.+k));
    float shade=fb(vec2(strand*7.,y*1.8));
    float strength=.38*froth+.31*stream+.17*fleck+.14*shade;
    float breeze=mix(.015,.094,v)*sin(u*23.+y*5.);
    float alpha=smoothstep(.34,.637,strength+breeze-.11*v);
    alpha*=.31+.69*smoothstep(.15,.52,shade+stream*.17);
    alpha+=.11*smoothstep(.63,.89,fleck);
    float edge=1.-smoothstep(.34,.497,abs(u-.5));
    if(k<1.5)alpha=alpha*.79+.32*edge*(1.-.88*v);
    else alpha*=.88;
    if(alpha<.029)discard;
    float density=smoothstep(.33,.76,strength+.09*sin(16.*u+.8*cos(6.*y))+.032*v);
    vec3 tint=q.y>.0?vec3(.006,.094,.105):vec3(.019,.099,.154);
    vec3 c=mix(tint,vec3(.58,.79,.96),density);
    c+=vec3(.58,.56,.38)*smoothstep(.54,.68,strength)*(.45+.92*shade);
    c*=.8+.39*froth;
    c+=vec3(.16,.21,.27)*smoothstep(.88,1.,v);
    c=mix(c,vec3(.29,.46,.64),.3*smoothstep(100.,800.,length(E)));
    gl_FragColor=vec4(c,min(1.,alpha));
  }`,true)
 for(let s of [-1,1]){
   for(let k=0;k<3;k++){
     patch(72,68,(u,v)=>{
       let x=-6*s*(1-v)+(u-.5)*(9.65-4.6*v+1.29*v*v),y=s*(27.2*(1-v*v)+.001),z=-12+12*v+(k-1)*(.88-.57*v)+.24*cos(u*24)+.17*sin(u*71)
       return [x,y,z,u,v,k]
     })
   }
   for(let k=0;k<76;k++){
     let a=r(.002,.998),th=r(.05,.30),side=sign(),w=r(.17,2.87),f=r(0,TAU),d=r(-1.46,1.46),maxT=r(.78,1.006)
     patch(1,39,(u,t)=>{
       let v=t*maxT,b=a+(u-.5)*th*.18,x=-s*6*(1-v)+(b-.5)*(9.6-2.91*v)+v*d*1.41+.19*sin(v*7+f),y=s*(27.2*(1-v*v)+.001),z=-12+12*v+w*side*(1-.38*v)+.12*sin(a*7+v*9+f)
       return [x,y,z,b,v,k+3]
     })
   }
 }
 finish(near,falls).renderOrder=3
 // A shallow scalloped impact sheet and its breaking rim.
 const disc=material(`
   attribute vec3 geology;
   varying vec3 q,st;
   void main(){
     st=geology;
     float r=length(position.xz);
     q=position;
     q.y+=sin(r*1.41-21.*tm+q.x*.13)*.092+sin(r*.74-tm*11.+q.z*.11)*.097;
     q.y+=st.y*sin(st.x*57.+tm*2.)*.38;
     gl_Position=projectionMatrix*modelViewMatrix*vec4(q,1.);
   }`,`
   varying vec3 q,st;
   void main(){
     float d=length(q.xz),angle=st.x*6.283185;
     float u=d-16.*tm;
     float a=fb(vec2(angle*35.,u*.27+st.z));
     float b=fb(vec2(angle*89.,u*.76));
     float c=fb(vec2(angle*238.,u*1.47));
     float foam=.44*a+.36*b+.2*c;
     float fade=1.-smoothstep(.19,.95,st.y-.39*(a-.5));
     float intensity=mix(.25,1.08,foam)+.29*gauss(d*.18);
     float alpha=(.09+.76*smoothstep(.43,.68,foam))*fade*min(1.,6./(d+.9));
     if(alpha<.012)discard;
     gl_FragColor=vec4(mix(vec3(.18,.47,.61),vec3(.99,1.11,1.16),smoothstep(.19,.65,foam))*intensity,alpha);
   }`,true)
 for(let k of [-1,1])patch(240,34,(u,v)=>{
   let a=u*TAU,d=.1+v*(26+4*sin(a*3.5)+1.9*sin(a*11)+r(-.4,.4))
   return [cos(a)*d,k*(.12+.58*exp(-d*.26)+.24*v*v),sin(a)*d,u,v,k]
 })
 finish(near,disc).renderOrder=4
 // Ballistic tears, radial hairs, distant mist and the spray crossing the bridge.
 function particles(count,kind,root){
   let a=new T.InstancedBufferGeometry(),base=new T.PlaneGeometry(2,2),codes=[],tint=[]
   a.setIndex(base.index);a.setAttribute('position',base.attributes.position)
   for(let i=0;i<count;i++){
     let s=sign()
     if(kind===0)codes.push(r(0,TAU),r(.7,1.36),r(-1.1,1.1),r(.009,.034))
     if(kind===1)codes.push(r(-.53,.53),s,r(-2.2,2.2),r(.013,.058))
     if(kind===2)codes.push(r(0,TAU),r(.46,1.5),r(-1.3,1.3),r(1.27,5.16))
     if(kind===3)codes.push(r(-.43,.43),s,r(-2.58,2.58),r(.42,2.39))
     if(kind===4)codes.push(r(-13,11),r(1.2,3.4),r(-26,-20),r(1.6,5.3))
     tint.push(r(0,1),r(0,TAU),r(.53,1.16),s)
   }
   a.setAttribute('par',new T.InstancedBufferAttribute(new Float32Array(codes),4))
   a.setAttribute('data',new T.InstancedBufferAttribute(new Float32Array(tint),4));a.instanceCount=count
   let m=material(`
    attribute vec4 par,data;
    varying vec2 uv0;
    varying float age,k,fade;
    void main(){
      float t=tm,seed=data.x,s=par.y,w=par.w;
      uv0=position.xy;
      k=data.y;
      vec3 q,vel;
      #if KIND==0 || KIND==2
        float u=fract(t*(.49+.17*data.z)+seed);
        float r=1.14+(1.-sq(1.-u))*22.*par.y;
        float ang=par.x+.018*sin(3.*u+k);
        vec2 offset=vec2(cos(ang),sin(ang));
        q=vec3(r*offset.x,par.z*(.42+u*(5.2-2.8*u))+.53*sin(u*3.+k),r*offset.y);
        vel=vec3(offset.x,.11*par.z,offset.y);
        #if KIND==2
         q.y*=.85;
         q.x+=u*1.8;
        #endif
      #elif KIND==4
        float u=fract(.18*t+seed);
        q=vec3(par.x+3.1*sin(k+t*.36),par.y+3.*u-.9,par.z+u*2.);
        vel=vec3(.0,1.,.0);
      #else
        float u=fract(t*.424+seed);
        q=vec3(-6.*s*(1.-u)+par.x*(9.65-1.4*u)+.66*u*sin(k+u*3.),s*27.2*(1.-u*u),-12.+12.*u+par.z*(.37+u)+.38*sin(4.*u+k));
        vel=vec3(.09*s,-s*2.*u,.42);
      #endif
      vec4 view=modelViewMatrix*vec4(q,1.);
      age=u;fade=data.z*smoothstep(.0,.11,u)*(1.-smoothstep(.71,1.,u));
      #if KIND<2
       vec2 v=normalize((modelViewMatrix*vec4(vel,0.)).xy+vec2(.0001));
       view.xy+=w*(v*position.y*mix(1.35,4.3,data.z)+vec2(v.y,-v.x)*position.x);
      #else
       view.xy+=position.xy*w*(.83+.49*u);
      #endif
      gl_Position=projectionMatrix*view;
    }`,`
    varying vec2 uv0;
    varying float age,k,fade;
    void main(){
      float r=length(uv0);
      if(r>1.)discard;
      #if KIND<2
        gl_FragColor=vec4(vec3(.79,.99,1.17)+.36*sin(k),fade*(1.-smoothstep(.05,1.,r))*.89);
      #else
        float v=fb(uv0*2.8+vec2(k+tm*.16,-tm*.22));
        float a=max(0.,v-.16)*(1.-smoothstep(.04,.96,r))*fade;
        vec3 c=mix(vec3(.33,.48,.65),vec3(1.02,.97,.9),v);
        gl_FragColor=vec4(c,a*(KIND==4 ? .29 : KIND==2 ? .178 : .23));
      #endif
    }`,true,{side:T.FrontSide,defines:{KIND:kind}})
   let part=new T.Mesh(a,m);root.add(part);part.frustumCulled=false;part.renderOrder=kind===4?2:kind+5
 }
 particles(11240,0,fine);particles(6100,1,fine);particles(330,2,near);particles(193,3,near);particles(64,4,near)
 // Optical bow in a finite volume of sunlit droplets. Centre is the antisolar
 // direction. The distance to the spray and its angular size control visibility.
 let prism=material(`
   varying vec3 ray,centre;
   void main(){
     vec4 q=modelMatrix*vec4(position,1.);
     ray=q.xyz-cameraPosition;
     centre=(modelMatrix*vec4(-11.,-10.,-13.,1.)).xyz-cameraPosition;
     gl_Position=projectionMatrix*viewMatrix*vec4(ray,0.)+projectionMatrix*vec4(0.,0.,0.,1.);
   }`,`
   uniform vec3 sun;
   varying vec3 ray,centre;
   void main(){
     vec3 D=normalize(ray);
     float d=length(centre),along=dot(D,centre);
     float align=dot(normalize(centre),-sun);
     float w=clamp(dot(D,-sun),-1.,1.);
     float t=acos(w),r=length(D*max(0.,along)-centre);
     float cloud=.36+.97*fb((centre-D*along).xz*.25+vec2(.4,.23)*tm);
     float v=cloud*smoothstep(.70,.96,align)*(1.-smoothstep(21.,34.,r))*smoothstep(6.,18.,d)*(1.-smoothstep(36.,55.,d));
     vec3 col=vec3(gauss((t-.737)*58.),gauss((t-.713)*67.),gauss((t-.692)*56.));
     col+=vec3(.26,.19,.13)*gauss((t-.715)*17.);
     float a=max(col.r,max(col.g,col.b));
     float silhouette=gauss(t*65.)*.79;
     gl_FragColor=vec4(1.05*col/max(.05,a),v*(a*.255+silhouette));
   }`,true,{side:T.BackSide})
 let shell=new T.Mesh(new T.SphereGeometry(16.8,64,28),prism)
 prism.name="mist-prismatic-spray";shell.position.set(11,10,13);shell.renderOrder=14;near.add(shell)

 // Marine inclusions in a Kaibab ledge. Ribs fan out from the hinge, irregular
 // growth fronts cross them. Crinoid columnals sit in the same matrix at cm scale.
 const bed=local(g,-46,47,57,185)
 const bedrock=(x,y)=>.116+.014*noise(9*x,9*y)+.017*noise(x*2.2,y*2.2)+.0051*noise(x*39,y*39)+.0012*noise(x*174,y*174)
 grid(bed,154,134,(u,v)=>{
   let s=u-.5,t=v-.5,x=.54*s+13.5*s*s*s,y=.42*t+8.72*t*t*t
   return [x,y,bedrock(x,y)-9*pow(max(abs(s),abs(t))*2,14),new T.Color(0xe0c192).multiplyScalar(.46+.47*noise(x*16,y*16)+.31*noise(x*110,y*110))]
 },0xe6cfaa,'stone')
 for(let i=0;i<1340;i++){
   let x=r(-.18,.18),y=r(-.105,.105),z=bedrock(x,y),k=r(.0001,.00182)
   rock(bed,pick([0xb09365,0x927956,0xf1dab5,0x987b54,0x866746]),x,y,z-.00019,k,k*r(.48,.92),k*r(.42,.94),'base',[r(0,PI),r(0,PI),r(0,PI)])
 }
 function shellFossil(x,y,d,a){
   const q=group(bed,x,y,0),inset=(u,v)=>bedrock(x+u*cos(a)-v*sin(a),y+u*sin(a)+v*cos(a))-.00061
   q.rotation.z=a
   grid(q,abs(x)>.134?34:82,abs(x)>.134?16:36,(u,v)=>{
     let b=u*2-1,t=1.18*b,w=v*(1+.056*sin(8*t)+.024*sin(54*t))
     let h=.008*sin(v*76)+.031*cos(b*58)+.023*sin(v*23)
     let z=pow(max(0,sin(v*PI)),.59)*(.28+.08*cos(4*b)+h)*(1-b*b)
     let X=d*sin(t)*w,Y=d*(cos(t)*w-.4)
     return [X,Y,inset(X,Y)+d*z*.74,new T.Color(0xe2c18c).multiplyScalar(.72+h*5+cos(58*b)*.13+noise(X*213,Y*213)*.32)]
   },0xe4ceab,'base')
   for(let j=-8;j<=8;j++){
     let b=j/8,t=1.18*b,pts=[]
     for(let k=1;k<=13;k++){
       let v=k/13,w=v*(1+.056*sin(8*t)+.024*sin(54*t))
       let X=d*sin(t)*w,Y=d*(cos(t)*w-.4)
       pts.push([X,Y,inset(X,Y)+d*.74*(.302+.08*cos(4*b))*pow(max(0,sin(v*PI)),.59)*(1-b*b)])
     }
     path(q,0xb49365,pts,d*.0071)
   }
 }
 shellFossil(.0,0,.076,.31);shellFossil(-.103,.018,.039,-1.3);shellFossil(.093,-.015,.041,-.36)
 for(let i=0;i<39;i++){
   let x=r(-.58,.62),y=r(-.45,.48)
   if(Math.hypot(x,y)<.13)continue
   shellFossil(x,y,r(.016,.049),r(-PI,PI))
 }
 for(let j=0;j<5;j++){
   let x=-.086+j*.0167,y=-.048-.0012*j+.0016*cos(j*3.2),z=bedrock(x,y)-.0001
   cyl(bed,0xc8a579,x,y,z,.0089,.0037,.0089,'base',[PI/2,0,0])
   add(bed,'t',0xf1c88f,x,y,z+.002,.007,.007,.012)
   cyl(bed,0x70482f,x,y,z+.0021,.0027,.002,.0027,'base',[PI/2,0,0])
 }
 // Damp descending grooves take the runoff away along both tilted valley walls.
 for(let s of [-1,1])for(let j=0;j<9;j++){
   let k=.447+.01*j,d=r(.0005,.0017)
   grid(near,2,72,(u,v)=>{
     let a=s>0?-.087*v:.5-.087*v
     let [x,y,z]=arch(a,k+d*(u-.5)+.0039*sin(v*17))
     return [x-s*.14,y,z]
   },0x418991,water)
 }
}
registerSection(4,{build,views:{
  section:[[-19,8,3595],[-1,.1,3517],52,50.5],
  arch:[[-13,5,3633],[1,0,3528],52,50.2],
  bow:[[16.2,14.75,3541.1],[0,0,3522],95,50.76],
  collision:[[-22,7,3543],[0,-.55,3522],73,50.39],
  bridge:[[-23.8,5.12,3495.04],[-6.42,3.37,3497.65],53,50.34],
  fossils:[[-45.952,47.03,3579.397],[-46,47,3579.13],38,50.45],
  valley:[[-18,10,3478],[2,1,3531],64,50.52],
  skylight:[[-31,9,3491],[-31,4,3560],65,50.2]
 },keys:[
  [5.55,[-94,426,3880],[-26,52,3550],62],
  [5.87,[-34,57,3710],[-9,4,3525],58],
  [6.08,[-19,10,3588],[0,1,3519],58],
  [6.29,[-23,7,3555],[0,.52,3522],63],
  [6.44,[-18,6.95,3545],[0,-.36,3522],72],
  [6.67,[5.5,12.1,3546],[0,.3,3522],78],
  [6.82,[16.2,14.75,3541.1],[0,0,3522],95],
  [6.92,[18.6,16.6,3544.6],[0,0,3522],95],
  [7.09,[18.4,14.5,3620],[0,2,3525],64],
  [7.30,[-26,137,3880],[-17,49,3530],61]
 ]})
})();
