;(()=>{
// The fault. Coordinates in metres, z=0 at blade radius 3500.
const glsl=`
 uniform float tm;
 uniform sampler2D seedTex;
 float n(vec2 p){return texture2D(seedTex,p/512.).r;}
 float fb(vec2 p){return n(p)*.52+n(p*2.08)*.27+n(p*4.23)*.14+n(p*8.75)*.07;}
 float sq(float f){return f*f;}
 // The initial pressure surge reaches the reservoir just before the surface
 // cycle at 32.06 s. Its reflected pulse crosses the shot centred at 34.51 s.
 float pulse(float f){
   float a=mod(f-34.51+4.,8.4)-4.,b=a+2.79;
   return exp(-sq(a*7.5))-.64*exp(-sq((a-.21)*8.))+.91*exp(-sq(b*8.))-.46*exp(-sq((b-.18)*8.));
 }
`
function build(p){
 const g=group(p,0,0,3500), medium=local(g,0,0,0,900),close=local(g,0,0,0,260)
 function material(v,f,transparent=false,extra={}){
   return new T.ShaderMaterial({uniforms:{tm:uniforms.tm,seedTex:uniforms.seedTex},vertexShader:glsl+v,fragmentShader:glsl+f,transparent,side:T.DoubleSide,depthWrite:!transparent,forceSinglePass:true,...extra})
 }
 const stoneM=material(`
  attribute vec3 tint;
  varying vec3 q,N,E,al;
  void main(){
   al=tint;q=position;N=normal;
   E=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz-position;
   gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`,`
  varying vec3 q,N,E,al;
  void main(){
   vec3 ray=normalize(E),nor=normalize(N);
   if(dot(ray,nor)<0.)nor=-nor;
   vec2 uv=q.xy+vec2(q.z*.83,-q.z*.25);
   float a=fb(uv*.21),b=fb(uv*2.2),grain=fb(uv*18.);
   float y=q.y+q.x*.17+2.*sin(q.x*.089+q.z*.06)+.33*sin(q.z*.37+q.x*.43)+a*1.44+b*.23;
   float layer=fb(vec2(uv.x*.023,y*.36));
   float surf=fb(vec2(uv.x*.12,y*5.));
   float glassy=smoothstep(.49,.72,layer);
   float crack=abs(fract((q.x+.66*q.z+.19*q.y)*.165+.45*a+.085*b)-.5);
   float light=smoothstep(-92.,92.,q.z);
   float heat=exp(-.091*length(vec2(q.x-57.+q.y*.4,q.z-47.-q.y*.21)));
   vec3 w=vec3(b-.5,n(uv*3.8)-.5,grain-.5);
   nor=normalize(nor+w*.59);
   vec3 L=normalize(vec3(-.61,.44,.74));
   float diffuse=.32+.44*max(0.,dot(nor,L))+.35*max(0.,nor.z);
   float f=pow(1.-abs(dot(ray,nor)),3.);
   vec3 c=mix(vec3(.061,.067,.081),vec3(.011,.016,.024),glassy);
   c=mix(c,vec3(.26,.056,.022),smoothstep(.19,.27,1.-layer-.435)*smoothstep(.35,.6,a));
   c=mix(c,vec3(.23,.22,.21),smoothstep(.785,.9,surf)*.75);
   if(al.x<1.5)c=mix(c,vec3(.072,.081,.10)*(.32+.9*b),al.x);
   float spec=pow(max(0.,dot(reflect(-ray,nor),L)),52.);
   c*=max(.18,.63*a+1.12*b+.76*grain+.71*surf-.83)*al.y;
   c*=.38+.62*smoothstep(.003,.025,crack);
   c*=diffuse*vec3(.74,.95,1.37)*(.25+light*.84);
   c+=vec3(.31,.6,.83)*(f*.12+.49*spec)*(.16+.84*glassy);
   c+=vec3(1.53,.215,.014)*heat*(.16+.55*max(0.,dot(nor,normalize(vec3(57.-q.x,-q.y*.1,28.-q.z))))+.16*f);
   if(al.x>1.5&&al.x<2.5){
     float fold=y+.3*sin(q.x*.68)+a*1.8;
     float lens=fb(vec2(uv.x*.024,fold*.24));
     float ash=1.-smoothstep(.11,.35,abs(mod(fold,6.7)-3.35));
     c=mix(vec3(.002,.092,.235),vec3(.11,.81,1.),lens*.75+.31*diffuse);
     c*=.17+.72*a+.28*grain+.21*surf;c*=1.-ash*.73;
     c+=vec3(.56,.84,1.)*(f*.6+.41*spec+.46*smoothstep(.63,.85,lens)+.17*smoothstep(.57,.72,surf));
     c*=al.y;
   }else if(al.x>2.5&&al.x<3.5){
     float h=fb(uv*.47-vec2(0.,tm*.32))+.22*fb(uv*4.+tm*.23);
     c=mix(vec3(.28,.013,.002),vec3(1.82,.16,.006),smoothstep(.22,.58,h));
     c=mix(c,vec3(2.5,1.1,.23),smoothstep(.52,.96,h))*al.y;
   }else if(al.x>3.5){
     float h=fb(uv*.33+vec2(0.,tm*.52))+.29*fb(uv*1.85+vec2(0.,tm*1.01));
     c=mix(vec3(.001,.062,.12),vec3(.055,.74,.79),smoothstep(.26,1.,h))*al.y;
     c+=vec3(.68,.95,1.)*(spec*1.2+.33*f+.34*smoothstep(.76,.96,h)+.24*max(0.,pulse(tm-q.y*.008)));
   }
   float d=length(E);
   float vapor=(1.-smoothstep(10.,56.,abs(q.y)))*.00020;
   gl_FragColor=vec4(mix(c,vec3(.27,.38,.52),1.-exp(-d*(.00031+vapor))),1.);
  }`)
 // Surface batches: one shared vertex space keeps seams continuous across broken rock.
 let pp=[],ii=[],attr=[]
 function patch(n,m,fn){
   let k=pp.length/3
   for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
     const [x,y,z,kind=0,v=1,w=0]=fn(i/n,j/m,i,j)
     pp.push(x,y,z);attr.push(kind,v,w)
     if(i<n&&j<m){let t=k+j*(n+1)+i;ii.push(t,t+n+1,t+1,t+1,t+n+1,t+n+2)}
   }
 }
 function finish(root){
   let a=geo(pp,ii);a.setAttribute('tint',new T.Float32BufferAttribute(attr,3))
   root.add(new T.Mesh(a,stoneM));pp=[];ii=[];attr=[]
 }
 // Mouth whittled by intersecting old lava tubes. A second door remains open beside each pier.
 const sp=(x,a)=>Math.sign(x)*pow(abs(x),a)
 patch(160,130,(u,v)=>{
   let a=TAU*u,z=-129+v*223,x=101*sp(cos(a),.81),y=61*sp(sin(a),.82)
   let mur=1-.15*noise(.06*x+.011*y,z*.042)-.054*noise(.25*y+x*.2,z*.21)-.09*sin(.082*z+a*3)
   return [x*mur+3*sin(.062*z),y*mur+2*sin(.087*z),z+3*sin(a*4)+noise(x,y)*2,0,.84]
 })
 patch(110,64,(u,v)=>{let x=u*220-110,y=v*140-70;return [x,y,-126+28*noise(x*.037,y*.026)+6*noise(x*.14,y*.24),0,.65]})
 for(let [x,z,h,k] of [[-61,67,13,.28],[59,25,15,-.4],[-40,-54,20,.06],[43,-78,17,.1]]){
   patch(70,90,(u,v)=>{
     let a=u*TAU,y=v*129-64,R=h+26*pow(abs(y/64),3.6)+2.8*sin(.43*y+z*.4)+8*noise(y*.083,sin(a)*3.1)+1.75*noise(11*cos(a)+y*.23,10*sin(a)+y*.17)
     return [x+y*k+R*cos(a),y,z+R*.77*sin(a)+.21*y-21*ss(35,62,y),0,.87+.22*cos(a)]
   })
 }
 // Folded ribbons of ash run through the fluted blue ice and suspended teeth.
 patch(124,58,(u,v)=>{
   let x=-113+u*141,y=34+v*122+9*sin(u*5.7)+18*u+noise(x*.11,4)*8+9*ss(.57,.91,u)
   return [x,y,101.8+noise(x*.055,y*.065)*1.5+noise(x*.3,y*.24)*.65-22*ss(.81,1,u)-23*ss(.12,0,u)-25*ss(.82,1,v),2,.21+ss(1,.65,u)*(.4+noise(x*.16,y*.02)*.35)]
 })
 for(let i=0;i<47;i++){
   let x=-87+i*2.32,z=r(77,97),y=33+5*sin(.11*x)+15*ss(-34,18,x)+r(0,12),d=r(1.2,4.5)
   patch(9,7,(u,v)=>{
     let a=u*TAU,h=pow(v,.64),R=d*(.06+1.3*h)*(.8+.36*noise(i+u*5,v*3))
     return [x+cos(a)*R+v*4,y+v*32,z+sin(a)*R,2,.46+.3*sin(a*2)+.29*v]
   })
 }
 // A deeply eroded backing fissure closes behind the dyke and opens a smaller daylight slot.
 patch(88,94,(u,v)=>{
   let a=TAU*u,y=v*125-63
   let d=9+9*noise(y*.065,cos(a)*2)+2*noise(12*sin(a),y*.49)+3.5*sin(y*.23)
   return [56-.4*y+d*cos(a),y,36+y*.21+d*.7*sin(a),0,.78]
 })
 for(let [bx,bz] of [[-38,32],[77,78]]){
   patch(40,74,(u,v)=>{
     let a=u*TAU,y=v*119-61,r=4+24*pow(abs(y/58),3)+4*noise(y*.13,a*.8)+noise(a*4.5,y*.74)
     return [bx+r*cos(a)+y*.11,y,bz+.53*r*sin(a)-y*.06]
   })
 }
 // An incandescent dyke climbs the right pier and continues through the outer cut.
 function dike(x,y,z,slope,dx,dy,w,root){
   patch(10,94,(u,v)=>{
     let Y=y+v*dy,X=x+Y*slope+v*dx+1.6*sin(Y*.24)+2.5*(noise(Y*.22,x)-.5)+(u-.5)*w*(.26+noise(Y*.15,z)*1.5)
     return [X,Y,z+(root ? .21*Y : 0)+.72*sin(PI*u)+.38*noise(X*2,Y*2)-7*ss(.87,1,v)-9*ss(.09,.0,v),3,.27+.84*sin(u*PI)]
   })
 }
 dike(56,-66,47,-.4,0,128,6,true)
 dike(56,-18,47,-.4,-11,38,1.33,true);dike(56,4,47,-.4,10,32,1.44,true)
 dike(61,-32,47,-.4,-10,19,.87,true)
 dike(81,-246,101.2,-.084,-12,185,3.8,false)
 dike(78,-173,101,-.084,-63,69,.86,false)
 finish(g)
 // Columnar jointing. Six uneven, individually weathered sides with transverse cracks and bevels.
 for(let j=0;j<4;j++)for(let i=0;i<59;i++){
   let x=-93+(i+.5*(j%2))*1.62,z=102-j*1.42-9*noise(i*.102,j*.1)
   let end=29+13*sin(x*.064+3)+r(-3.8,4.6)+2.2*j-6*noise(.22*x,j)
   let tilt=.12+.13*cos(x*.05),a0=r(-.09,.09),R=r(.9,1.09)
   let base=end
   for(let k=0;k<5&&base<59;k++){
     let h=min(63-base,r(4.3,15)),val=r(.71,1.49)
     for(let a=0;a<6;a++){
       patch(1,3,(u,v,I,J)=>{
         let ang=(u+a)*PI/3+a0,H=base+[.03,.14,h-.12,h-.025][J],d=R*(J==0||J==3 ? .86 : 1)
         return [x+d*cos(ang)+(H-43)*tilt,H+.23*cos(ang+1),z+d*sin(ang),1,val*(.78+.28*sin(ang))]
       })
       if(k===0)patch(1,1,(u,v)=>{
         let ang=(u+a)*PI/3+a0
         return [x+R*.86*v*cos(ang)+(end-43)*tilt,end+.23*v*cos(ang+1)+.03,z+R*.86*v*sin(ang),1,val*.52]
       })
     }
     base+=h
   }
 }
 // A cut hydrothermal reservoir, its narrow throat and a horizontal gas trap.
 const cx=y=>-20+3.8*sin(y*.07)+.083*(y-59)
 function radius(y){return .88+.33*noise(y*.4,8)+10.5*sqrt(max(0,1-((y-40)/12)**2))+.74*exp(-(((y-70)/8)**2))}
 for(let t of [0,1]){
   patch(26,168,(u,v)=>{
     let y=27+v*116,ang=PI*u,R=radius(y)*(1+.082*sin(12*u+y*.55)+.055*cos(20*u-y*.83))+(t?0:1.55+.58*sin(.32*y))
     return [cx(y)+R*cos(ang),y,(t?105:102.8)+R*sin(ang)*.20-17*ss(.77,1,v),t?4:1,t ? .73 : 2.4]
   })
 }
 patch(12,46,(u,v)=>[-22-v*20,40+sin(PI*v)*2+(u-.5)*(1.6+5*pow(v,3))*sqrt(1-v**8),105.2+sin(u*PI)*1.1,4,.69])
 patch(74,56,(u,v)=>{
   let y=v*46+21,ang=TAU*u,d=22*pow(sin(PI*v),.54)*(1.3+.38*noise(ang*6,v*13))
   return [-26+d*cos(ang),y,91+.22*d*sin(ang),0,.66]
 })
 // Lava tube spout on B. Aquifer emerges between nested black crusts.
 for(let k=0;k<6;k++)patch(58,17,(u,v)=>{
   let a=TAU*u,R=5+2.14*k+noise(cos(a)*4+v,sin(a)*4)*2+v*1.9
   return [28+R*cos(a)-v*3,-29-5*k-6.2*v+2.1*sin(3*a)+noise(v*3,a)*1.6,55+.72*R*sin(a),0,.95]
 })
 patch(66,28,(u,v)=>{
   let a=u*TAU,R=v*(6.81+noise(3*cos(a),5*sin(a)))
   return [28+R*cos(a),-29.3+noise(cos(a)*3*v,v*11)+.7*sin(a*3)*v,55+.73*R*sin(a),4,.66]
 })
 finish(medium)
 // Inverted rills and hot discharge. A thousand small boiling beads show the direction of flow.
 for(let s of [-1,1])for(let j=0;j<24;j++){
   let xx=s>0?-19:28,z=s>0?103:55,theta=r(0,TAU),d=r(.1,s>0?2.6:5),th=r(.026,.46),h=r(17,31)
   patch(5,30,(u,v)=>{
     let a=u*TAU,rad=th*(1-v*.75)*(.24+.9*noise(v*11,j))
     let off=r(-.035,.035),salt=r(.52,1.02)
     return [xx+cos(theta)*d+off+rad*cos(a)+(s>0?9:-12)*v*v,s*((s>0?30:31)-h*v),z+sin(theta)*d+sin(a)*rad-v*v*(s>0?23:10),u,v,j+s*31]
   })
 }
 let drip=geo(pp,ii);drip.setAttribute('code',new T.Float32BufferAttribute(attr,3));pp=[];ii=[];attr=[]
 let flow=material(`
   attribute vec3 code;
   varying vec3 param;
   void main(){
     param=code;
     vec3 q=position;
     float t=tm*.75+code.z*2.3,u=code.y;
     q.x+=u*(.43*sin(u*14.-t*2.)+.25*cos(u*17.+t));
     q.z+=.63*u*cos(3.4*t+u*16.);
     gl_Position=projectionMatrix*modelViewMatrix*vec4(q,1.);
   }`,`
   varying vec3 param;
   void main(){
     float f=param.y*2.5-tm;
     float h=fb(vec2(param.z*5.+param.x*1.7,f*4.))+.27*fb(vec2(param.z+param.x*4.,f*21.));
     float a=smoothstep(.36,.72,h-.38*param.y);
     if(a<.01)discard;
     vec3 c=mix(vec3(.018,.136,.19),vec3(.58,.93,1.),smoothstep(.3,1.,h));
     c+=vec3(.32,.41,.48)*pow(max(0.,cos(param.x*6.28+1.7)),26.);
     gl_FragColor=vec4(c,a*.8);
   }`,true)
 let streams=new T.Mesh(drip,flow);medium.add(streams);streams.renderOrder=3
 // Inspection walk under the columns with sampling pipes and amber safety lights.
 const walk=x=>[x,-8+sin(x*.09)*1.45,48+6*cos(x*.083)]
 for(let i=0;i<174;i++){
   let x=-87+i*.39,[,y,z]=walk(x),[,y2,z2]=walk(x+.39)
   box(medium,pick([0x764831,0x8d6242,0x604334]),x,y,z,.37,.13,2.22,'wood',[0,-Math.atan((z2-z)/.39),(y2-y)/.39])
   for(let k of [-1,1]){
     if(i%4===0){
       let [X,Y,Z]=walk(x+1.56)
       rod(medium,0x44515b,[x,y-.23,z+k*.94],[x,y+1.1,z+k*.94],.043,'iron')
       rod(medium,0x697074,[x,y-.18,z+k*.84],[X,Y-.18,Z+k*.84],.13,'iron')
       for(let h of [.38,.76,1.08])rod(medium,h===1.08?0xd69644:0x9e8879,[x,y+h,z+k*.94],[X,Y+h,Z+k*.94],h===1.08 ? .047 : .019,'iron')
       if(i%16===0){
         rod(medium,0xffb54f,[x,y+.12,z+k*.95],[x,y+.36,z+k*.95],.093,lit)
         for(let m of [-1,1])rod(medium,0x384653,[x,y-.22,z+m*.97],[x,y-2.91,z],.16,'iron')
         rod(medium,0x3d424b,[x,y-2,z],[x,y-64,z],.35,'iron')
       }
     }
   }
 }
 for(let h=0;h<3;h++)for(let x=-87;x<-25.2;x+=6.24){
   let [X,Y,Z]=walk(x),[a,b,c]=walk(x+6.24)
   rod(medium,0x4d5358,[X,Y-11*h-2,Z],[a,b-11*h-11,c],.11,'iron')
   rod(medium,0x4d5358,[X,Y-11*h-11,Z],[a,b-11*h-2,c],.11,'iron')
 }
 let [tx,ty,tz]=walk(-19.55)
 for(let h of [.38,.76,1.08])rod(medium,0xd69644,[tx,ty+h,tz-.94],[tx,ty+h,tz+.94],.037,'iron')
 for(let x of [-37,-34.8,-32.7,-27.8,-26.4,-24.9,-23.8]){
   let [,y,z]=walk(x),yaw=1.61+.37*sin(x*1.8),scale=.92+.11*hash(x*10,13)
   z+=.39*sin(x*2.17)
   let h=group(medium,x,y+.065,z)
   h.rotation.y=yaw;h.scale.setScalar(scale)
   person(h,0,0,0,1,pick([0xf08416,0xce3d21,0x3298ad,0xf5be39]),[0xde966a,0x89412f,0xca916b][floor(abs(x))%3],0,{style:'coat',pose:x<-26?'idle':'phone'})
   egg(h,0xf7bc34,0,1.701,0,.156,.086,.155)
   cyl(h,0xf5aa25,0,1.674,.025,.17,.018,.17)
   cyl(h,0x2b3343,0,1.708,0,.155,.024,.161)
   egg(h,0xffeaac,0,1.716,.158,.042,.04,.023,lit)
   egg(h,0x253338,0,1.25,-.178,.159,.248,.135,'cloth')
   for(let k of [-1,1]){
     rod(h,0x443b37,[k*.11,1.435,-.15],[k*.098,1.463,.07],.026,'cloth')
     rod(h,0xf0bc51,[k*.094,1.331,-.287],[k*.094,1.242,-.299],.017,'cloth')
   }
 }
 // A run of sheathed sampling pipes, clip bands, and a level on a survey tripod.
 for(let i=0;i<84;i++){
   let x=-85+.78*i,[,y,z]=walk(x),[X,Y,Z]=walk(x+.78)
   for(let h of [-.25,-.46]){
     rod(medium,0x994733,[x,y+h,z+1.05],[X,Y+h,Z+1.05],.071,'iron','c')
     if(i%4===0)rod(medium,0xd9ad56,[x,y+h,z+1.05],[x+.071,y+h,z+1.05],.084,'iron','c')
   }
 }
 {
   let [x,y,z]=walk(-21.04)
   for(let k=0;k<3;k++){
     let a=TAU*k/3
     rod(medium,0xf3ac26,[x+.51*cos(a),y+.07,z+.51*sin(a)],[x,y+1.28,z],.029,'iron','c')
   }
   cyl(medium,0x474549,x,y+1.3,z,.122,.065,.122,'iron')
   box(medium,0xf2ae19,x,y+1.455,z,.173,.252,.17)
   rod(medium,0x272f3c,[x-.11,y+1.49,z],[x+.118,y+1.515,z-.04],.058,'iron','c')
 }

 // Liquid lenses. Sample the rays on a little procedural landscape of stepped paddy
 // impoundments, a thatched meru and palms. Each optical axis shifts with its position.
 const lensM=material(`
   attribute vec4 body;
   attribute vec2 phase;
   varying vec3 rays,norm,cen;
   varying float key,scale;
   void main(){
     key=phase.x;scale=body.w;cen=body.xyz;
     float t=tm*phase.y+key;
     float a=.072*sin(t)+.19*pulse(tm-.002*length(cen-vec3(0.,0.,39.)));
     vec3 shape=vec3(1.12+a,.87-a,1.02-.1*a);
     vec3 q=position;
     float wig=.021*sin(q.y*5.+t)*sin(q.x*4.+t*.71);
     norm=normalize(q/shape+.026*cos(q.yzx*9.+t));
     vec3 h=cen+vec3(.39*sin(t*.39),.54*sin(t*.67),.32*cos(t*.33))+shape*scale*q*(1.+wig);
     rays=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz-h;
     gl_Position=projectionMatrix*modelViewMatrix*vec4(h,1.);
   }`,`
   varying vec3 rays,norm,cen;
   varying float key,scale;
   uniform sampler2D bed;
   uniform vec2 pix;
   uniform float hasBed;
   float palm(vec2 p){
     float stem=1.-smoothstep(.008,.016,abs(p.x+.16*p.y*p.y));
     stem*=step(p.y,.0)*step(-.58,p.y);
     p.y*=2.08;
     float l=length(p),a=atan(p.y,p.x);
     float tip=.34*(.89+.11*sin(a*8.));
     float leaf=1.-smoothstep(.18,.71+.22*n(p*165.),abs(sin(5.*(a+l*1.45))));
     return max(stem,leaf*(1.-smoothstep(tip*.62,tip,l)));
   }
   vec3 bali(vec2 p){
     float h=fb(p*4.3),s=fb(p*64.),j=fb(p*212.);
     float summit=.584-.92*abs(p.x+.21)+.157*h+.046*s-.052*(1.-smoothstep(.0,.08,abs(p.x+.21)));
     float tree=.22+.08*sin(6.*p.x)+.15*n(vec2(p.x*9.,37.))+.054*s;
     vec3 sky=mix(vec3(1.,.77,.48),vec3(.11,.53,.91),smoothstep(.14,1.2,p.y));
     sky+=vec3(.53,.56,.46)*smoothstep(.52,.79,fb(p*vec2(4.,17.)));
     sky=mix(sky,mix(vec3(.47,.57,.55),vec3(.039,.112,.166),smoothstep(.19,.68,p.y)*(.79+h*.15+.27*fb(vec2(32.*p.x/max(.07,.852-p.y),p.y*9.)))),1.-smoothstep(summit,summit+.014,p.y));
     sky=mix(sky,vec3(.021,.103,.046)*(.24+.91*s+.82*j),1.-smoothstep(tree,tree+.009,p.y));
     float y=.25-p.y,contour=(sqrt(max(0.,y+.23))*17.+sin(p.x*5.+p.y*3.)*.83+1.33*h+.31*p.x+.4*sin(p.x*11.+h));
     float tier=fract(contour),id=n(vec2(floor(contour),26.));
     vec3 field=mix(vec3(.084,.31,.017),vec3(.71,.74,.082),id)*(.22+.68*s+.81*j);
     vec3 water=mix(vec3(.047,.24,.22),vec3(1.,.88,.5),.24+.33*cos(5.*p.x-h)+.29*s)+vec3(1.4,.79,.34)*pow(max(.0,cos(7.*p.x-h*1.2)),28.)*max(.0,j-.38)*2.2;
     float irrigation=smoothstep(.35,.64,id);
     vec3 rice=mix(field,water,irrigation);
     rice=mix(rice,vec3(.42,.68,.062)*(.5+.83*s),1.-smoothstep(.03,.11,tier));
     rice*=.22+.78*smoothstep(.0,.28,abs(tier-.25)+.04*j);
     rice=mix(rice,vec3(.027,.089,.019),smoothstep(.61,.71,s+.085*j)*.86);
     vec3 c=mix(rice,sky,smoothstep(.119,.17,p.y+.15*h));
     vec2 a=p-vec2(-.44,.04);float b=a.y*18.;
     float tip=(.105-.011*floor(b))*max(0.,.82-fract(b))+(.021-.002*floor(b));
     float hut=step(.0,b)*step(b,6.)*(1.-smoothstep(.001,.006,abs(a.x)-tip));
     float dark=max(hut,max(palm(p-vec2(.46,.414)),palm((p-vec2(.73,.267))*1.41)));
     return mix(c,vec3(.014,.048,.023),dark*.98);
   }
   void main(){
     vec3 V=normalize(rays),N=normalize(norm),R=reflect(-V,N);
     float front=max(.0,dot(V,N)),fr=pow(1.-front,2.);
     vec3 bx=normalize(cross(vec3(.0,1.,.0),V+vec3(.0001,0.,.0))),by=cross(V,bx);
     vec3 d=refract(-V,N,.751);
     vec2 q=vec2(dot(d,bx),dot(d,by))*3.38;
     q+=.015*sin(17.*q.yx+tm*1.9+key)+.0032*cos(q*53.+2.4*tm);q*=1.+.4*sin(2.*key);q+=vec2(.68*sin(key)-.58*V.x,.46*cos(key*1.21)-.55*V.y-.14);
     q=mat2(cos(.32*sin(key)),sin(.32*sin(key)),-sin(.32*sin(key)),cos(.32*sin(key)))*q;
     vec3 valley=bali(q);
     vec3 c=mix(valley,vec3(.015,.18,.21),.16+.46*smoothstep(.48,1.,length(q)));
     c*=vec3(.78,1.,1.)*(.65+.46*front);
     float spec=pow(max(0.,dot(R,normalize(vec3(-.37,.61,.77)))),215.);
     float bright=smoothstep(.25,.65,R.y+.1*sin(R.x*7.));
     float fire=max(0.,dot(R,normalize(vec3(.91,.12,-.31))));
     vec3 ref=mix(vec3(.002,.046,.071),vec3(.4,.84,1.14),bright)+vec3(1.,.27,.035)*pow(fire,6.);
     c=mix(c,ref,.086+.85*fr);
     c+=vec3(.37,.8,1.1)*pow(1.-abs(front-.19),16.)*(.5+.47*sin(6.*R.x+2.*R.y));
     c+=vec3(.85,.95,1.)*(2.*spec+.58*pow(max(0.,dot(R,normalize(vec3(.52,.68,.47)))),310.));
     c+=vec3(.51,.86,.99)*smoothstep(.82,.976,fr);
     float base=smoothstep(.6,2.2,scale);
     if(hasBed>.5){
       vec2 uv=clamp(gl_FragCoord.xy/pix+q*.068,.006,.994);
       vec3 through=texture2D(bed,uv).rgb;
       c=mix(c,through,(1.-fr)*(.58-.44*base));
     }
     float transmission=mix(.26,.91,smoothstep(.32,3.3,scale));gl_FragColor=vec4(c,mix(transmission,1.,clamp(fr+spec*3.,0.,1.)));
   }`,true,{side:T.FrontSide,depthWrite:true})
 Object.assign(lensM.uniforms,{bed:uniforms.bed,pix:uniforms.pix,hasBed:uniforms.hasBed})
 lensM.onBeforeRender=readRiverBed
 const bodies=[[0,0,39,3.57],[-12.2,5,57,2.63],[14.6,-3.1,60,2.19],[12,9,27,4.4],[-17,-2,15,5],[27,7,13,3.23],[-8.6,-5.8,47,1.5],[-12.2,8,94,3.1],[18,5,86,3.85],[-7,-1,78,.87],[12,2.1,70,1.42]]
 for(let i=0;i<122;i++){
   let x=r(-42,37),y=r(-18,17),z=r(-28,99),sz=.14+pow(rand(),3)*1.82
   if((x>-7&&x<12&&z>27&&abs(y)<8)||(x<0&&abs(y+8)<2&&z>39&&z<62))continue
   if(bodies.every(([a,b,c,d])=>Math.hypot(a-x,b-y,c-z)>1.04*(sz+d)))bodies.push([x,y,z,sz])
 }
 for(let [a,b,c,d] of bodies.slice(0,39))for(let i=0;i<6;i++){
   let u=r(0,TAU),q=d*r(1.28,2.)
   bodies.push([a+cos(u)*q,b+sin(u)*q,c+r(-d,d),d*r(.025,.089)])
 }
 for(let big of [true,false]){
   let spheres=bodies.filter(e=>(e[3]>1.1)===big)
   let a=new T.InstancedBufferGeometry(),s=new T.SphereGeometry(1,big?52:12,big?34:9)
   a.setIndex(s.index);a.setAttribute('position',s.attributes.position);a.setAttribute('normal',s.attributes.normal)
   a.setAttribute('body',new T.InstancedBufferAttribute(new Float32Array(spheres.flat()),4))
   a.setAttribute('phase',new T.InstancedBufferAttribute(new Float32Array(spheres.flatMap((e,i)=>[i*17.44,1.82+r(-.38,.52)])),2));a.instanceCount=spheres.length
   let m=new T.Mesh(a,lensM);m.frustumCulled=false;m.renderOrder=big?5:6;medium.add(m)
 }
 // Steam, fine droplets and the gas rising through the water column.
 function vapor(count,kind,root){
   let a=new T.InstancedBufferGeometry(),base=new T.PlaneGeometry(2,2)
   a.setIndex(base.index);a.setAttribute('position',base.attributes.position)
   let data=[],p2=[]
   for(let i=0;i<count;i++){
     if(kind===0)data.push(r(-44,47),r(-37,11),r(-71,50),r(5,19))
     if(kind===1)data.push(r(-39,35),r(-22,23),r(-56,98),r(.009,.079))
     if(kind===2)data.push(r(-.77,.77),r(29,131),r(0,.92),r(.018,.155))
     if(kind===3)data.push(r(48,63),r(-29,22),r(46,57),r(3,7))
     if(kind===4||kind===5)data.push(r(0,1),sign(),r(0,TAU),kind===4?r(.022,.115):r(1.,4.2))
     p2.push(r(0,21),r(.41,1.1))
   }
   a.setAttribute('bill',new T.InstancedBufferAttribute(new Float32Array(data),4));a.setAttribute('pk',new T.InstancedBufferAttribute(new Float32Array(p2),2));a.instanceCount=count
   let mat=material(`
     attribute vec4 bill;attribute vec2 pk;
     varying vec2 st;varying float alpha,ff;
     void main(){
       st=position.xy;ff=pk.x;
       float t=tm*pk.y+pk.x;
       vec3 p=bill.xyz;
       alpha=.55+.38*sin(t*.57);
       #if KIND == 4 || KIND == 5
         float u=fract(tm*(.34+pk.y*.14)+bill.x),s=bill.y,theta=bill.z;
         float d=(s>0.?2.:3.8)*pk.y+2.7*u;
         p=vec3((s>0.?-19.:28.)+d*cos(theta)+(s>0.?9.:-12.)*u*u,s*(29.2-u*29.),(s>0.?103.:55.)+d*sin(theta)-u*u*(s>0.?23.:10.));
         alpha*=smoothstep(.03,.14,u)*(1.-smoothstep(.74,1.,u));
       #elif KIND == 2
         float y=29.+mod(bill.y-29.+tm*(1.5+pk.y*5.),102.);
         float d=1.+10.5*sqrt(max(0.,1.-sq((y-40.)/12.)));
         p=vec3(-20.+3.8*sin(y*.07)+.083*(y-59.)+bill.x*d,y,105.15+(.28+.02*bill.z)*d-17.*smoothstep(.77,1.,(y-27.)/116.));
       #else
         p+=vec3(2.8*sin(t*.43),3.7*sin(t*.26),1.9*cos(t*.49));
       #endif
       vec4 z=modelViewMatrix*vec4(p,1.);
       z.xy+=st*bill.w*(1.+.08*cos(t));
       gl_Position=projectionMatrix*z;
     }`,`
     varying vec2 st;
     varying float alpha,ff;
     void main(){
       float r=length(st);
       if(r>1.)discard;
       #if KIND == 0 || KIND == 3 || KIND == 5
         float tex=fb(st*3.7+vec2(ff+tm*.12,-tm*.3));
         float density=max(0.,(tex-.22)*(.9-r));
         vec3 c=KIND==3?vec3(1.31,.19,.037):vec3(.50,.72,.86);
         gl_FragColor=vec4(c,density*.24*alpha);
       #else
         gl_FragColor=vec4(vec3(.76,.96,1.),(1.-smoothstep(.41,.98,r))*alpha);
       #endif
     }`,true,{defines:{KIND:kind},side:T.FrontSide})
   let m=new T.Mesh(a,mat);m.frustumCulled=false;m.renderOrder=kind===1?7:4;root.add(m)
 }
 vapor(150,0,medium);vapor(2700,1,close);vapor(1240,2,medium);vapor(48,3,medium);vapor(1850,4,close);vapor(128,5,medium)
}
registerSection(2,{build,
 views:{
   section:[[9,3.8,3681],[-1,4.7,3547],46,34.35],
   lens:[[3.3,.83,3549],[.2,0,3539],50,34.57],
   ice:[[-37,21,3641],[-63,39,3596],49,34.75],
   vent:[[-33,46,3658],[-23,46,3605],50,34.8],
   passage:[[-21,-5.37,3547],[-36,-5.7,3543],65,34.43],
   return:[[10,4,3478],[-8,7,3585],64,34.28]
 },
 keys:[
   [5.55,[52,428,3880],[-13,40,3590],61],
   [5.86,[17,76,3710],[-15,32,3576],59],
   [6.08,[4,6.4,3615],[0,0,3530],59],
   [6.28,[1.5,1.45,3561],[0,.3,3539],54],
   [6.49,[2.1,1.09,3549.8],[0,.25,3539],49],
   [6.67,[4.7,.72,3547.5],[.38,.24,3539],51],
   [6.81,[6.7,1.22,3552.5],[0,.2,3539],52],
   [7.04,[3.6,12,3632],[-8,12,3538],60],
   [7.3,[-14,158,3880],[-18,72,3573],61]
 ]})
})();
