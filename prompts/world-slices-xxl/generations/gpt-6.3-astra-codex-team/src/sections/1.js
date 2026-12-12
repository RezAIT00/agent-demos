;(()=>{
// The keel window. Coordinates on the gallery centreline, 8 m behind the rim.
const Z0=3592, sand=0xd9ac79, tar=0x281b19,rope=0xd8ac67,bronze=0xbc762c,
      blue=0x194361,papyrus=0xefe2b2, times=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)),
      curve=(n,fn)=>times(n+1,i=>fn(i/n)), shade=(c,k)=>new T.Color(c).multiplyScalar(k)
function surface(mode,texture=null){
 const trans=mode==='veil'||mode==='water'
 return new T.ShaderMaterial({side:T.DoubleSide,vertexColors:true,transparent:trans,depthWrite:!trans,forceSinglePass:true,
 uniforms:{tm:uniforms.tm,seedTex:uniforms.seedTex,paint:{value:texture}},
 vertexShader:`varying vec3 p,n,c,w;varying vec2 st;
 void main(){p=position;st=uv;n=normalize(normalMatrix*normal)*mat3(viewMatrix);c=color;w=(modelMatrix*vec4(position,1.)).xyz;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`uniform float tm;uniform sampler2D paint,seedTex;varying vec3 p,n,c,w;varying vec2 st;
 float f(vec2 a){return texture(seedTex,a/512.).r;}
 float fb(vec2 a){return .52*f(a)+.26*f(a*2.13)+.14*f(a*4.15)+.08*f(a*8.54);}
 float sparkle(vec2 q){
 vec2 v=q+vec2(fb(.94*q+.58*tm),fb(1.35*q-.36*tm))*2.55;
 float x=sin(5.7*v.x+1.9*v.y+tm)+sin(4.3*v.y-3.1*v.x-tm*.82)+sin(7.1*v.y-4.5*v.x+tm*.7);
 return pow(clamp(1.-.77*abs(x),0.,1.),4.);}
 void main(){
 vec3 R=w-cameraPosition;float d=length(R);R=normalize(R);vec3 N=normalize(n)*sign(-dot(n,R));float a=1.;
 vec2 uv=vec2(p.x+.72*p.z,p.y+.37*p.z);vec3 col=c;
 float rim=pow(1.-abs(dot(R,N)),3.);
 `+(mode==='rock'?`
 float rough=fb(uv*1.4);float b=fb(uv*vec2(.23,1.7));
 float l=p.y+3.9*sin(p.x*.063+p.y*.021)+sin(p.x*.15+.09*p.z)+.33*rough+.27*b;
 float fold=l+(.5-.5*smoothstep(-8.,1.,p.y))*(10.*sin(l*.36+.08*p.x)+4.*sin(l*.69+.12*p.z));
 float s=fb(vec2(.19*uv.x,fold*1.35));
 vec3 cream=mix(vec3(.4,.19,.086),vec3(.96,.77,.51),smoothstep(.22,.67,.47+.14*sin(l*.53)+.086*sin(l*1.06)+.43*(s-.5)));
 vec3 gneiss=mix(vec3(.027,.036,.061),vec3(.28,.36,.42),smoothstep(.37,.67,s+.12*sin(fold*3.1)));
 float grain=fb(uv*34.);float flecks=fb(uv*9.);
 col*=mix(gneiss,cream,smoothstep(-1.7,.8,l));
 col*=.41+.54*rough+.43*b+.6*(grain-.5)+.46*(flecks-.5);
 col*=.74+.26*smoothstep(.025,.4,abs(sin(fold*2.63+.72*b)));
 col*=.64+.32*dot(N,normalize(vec3(-.25,.73,.54)));
 col+=vec3(.025,.12,.17)*exp(-abs(p.y+.8)*.35)*sparkle(uv*.6);
 `:mode==='cedar'||mode==='trawler'?`
 vec2 u=vec2(p.x,p.y+p.z*.7);
 float fibre=fb(u*vec2(1.2,41.)+fb(u*vec2(.6,5.))*2.1);
 float grit=fb(u*vec2(8.,112.));
 float hue=fb(u*vec2(.8,4.3));
 float pore=fb(u*vec2(36.,377.)+2.*grit);
 col*=.68+.47*fibre+.57*(grit-.5)+.52*(hue-.5)+.48*(pore-.5);
 col*=.72+.32*N.y;
 float r=1.8*fb(u*.56+vec2(.27*tm,-.14*tm));
 float l=sparkle(u*.68)*.56+sparkle(u*.49+.8)*.36;
 float k=sin((tm-26.4)*.16534698)*22.;
 float spill=exp(-.54*abs(p.y))*(1.-smoothstep(2.,12.,abs(p.x-k)));
 col=mix(col,col*vec3(.39,.84,1.06)+vec3(.015,.062,.11),spill*.99);
 col+=vec3(.052,.61,.85)*spill*(.12*r+1.24*l);
 col+=vec3(.22,.16,.086)*rim;
 `:mode==='paint'?`
 vec3 pigment=texture(paint,st).rgb;
 vec2 uvp=st*vec2(2.5,1.);
 float g=fb(uvp*106.);float grit=f(uvp*830.);
 float crust=fb(uvp*22.)*.51+g*.49;
 pigment=mix(pigment,vec3(.86,.58,.34),.71*smoothstep(.61,.76,crust+.18*(grit-.5)));
 pigment*=.67+.64*g+.25*(grit-.5);
 float lit=pow(max(0.,1.-length((st-vec2(.51,.46))*vec2(1.57,1.55))),.55);
 float flame=.97+.047*sin(tm*7.8)+.036*sin(tm*13.4);
 col=pigment*vec3(.98,.81,.6)*(.48+lit*.72*flame);
 `:mode==='water'?`
 vec2 u=p.xz+p.y*.8;
 float q=fb(u*vec2(.9,4.6)-tm*.64);
 float l=sparkle(u*.7);
 float s=pow(max(0.,sin(23.*q+p.x)*.5+.5),12.);
 col=vec3(.009,.21,.32)+vec3(.037,.23,.24)*q+vec3(.52,.81,.9)*(s*.13+.34*l);
 a=.125+.22*rim+.15*q+.14*l;
 `:`
 float g=fb(uv*vec2(.8,.1)-tm*.08);
 float beam=fb(vec2(p.x+p.y*.31+.17*tm,.36*p.y-.4*tm));
 col=vec3(.03,.33,.45)+vec3(.16,.64,.6)*pow(beam,3.);
 a=.07+.09*g+.083*beam;
 `)+`
 col=mix(col,vec3(.52,.65,.75),.8*smoothstep(130.,2800.,d));
 gl_FragColor=vec4(max(vec3(.0),col),a);}`})
}
function paintedWall(){
 // One register of pigment drawn from geometric contours, repeated on the side walls.
 const cv=document.createElement('canvas');cv.width=3072;cv.height=1280
 const d=cv.getContext('2d'),bl='#101c29',az='#166884',or='#df9d2e',oc='#ae4921',aq='#40a29d',iv='#fff5d8',ub='#153e6f'
 const rect=(c,x,y,w,h)=>{d.fillStyle=c;d.fillRect(x,y,w,h)}
 const shape=(c,a,b=bl,w=2)=>{d.beginPath();for(let i=0;i<a.length;i+=2)d.lineTo(a[i],a[i+1]);if(c){d.closePath();d.fillStyle=c;d.fill()}if(b){d.strokeStyle=b;d.lineWidth=w;d.stroke()}}
 const oval=(c,x,y,w,h,b=bl,l=2)=>{d.beginPath();d.ellipse(x,y,w,h,0,0,TAU);if(c){d.fillStyle=c;d.fill()}if(b){d.strokeStyle=b;d.lineWidth=l;d.stroke()}}
 d.lineCap='round';d.lineJoin='round'
 rect('#f0d69e',0,0,3072,1280)
 for(let y of [36,1066,1190]){
 rect(bl,0,y,3072,40)
 for(let i=0;i<110;i++){rect([oc,aq,or,ub][i%4],i*28+1,y+2,20,36);rect(iv,i*28+23,y+2,3,36)}
 rect(oc,0,y-16,3072,7);rect(ub,0,y+47,3072,5)}
 rect('#692d1a',0,1239,3072,41)
 function rune(x,y,k,S=1){
 d.save();d.translate(x,y);d.scale(S,S)
 switch(k%10){
 case 0:oval(or,0,0,13,13);oval(oc,0,0,4,4);break
 case 1:oval(null,0,-8,6,10,bl,3);shape(null,[0,1,0,16],bl,3);shape(null,[-9,2,9,2],bl,3);break
 case 2:for(let i=-7;i<=7;i+=7)shape(null,[-15,i,-10,i-4,-5,i,0,i-4,5,i,10,i-4,15,i],ub,2.8);break
 case 3:shape(az,[-15,-8,-10,-11,-4,-10,-1,-2,12,5,16,12,1,7,-7,5,-8,-5]);shape(null,[-4,4,-5,11,-10,11,4,11,4,7]);oval(iv,-7,-8,1,1);break
 case 4:shape(oc,[-15,-6,16,-6,11,2,5,6,-7,6,-12,1]);shape(null,[-3,-6,-3,-12,3,-12,3,-6]);break
 case 5:shape(null,[-12,-5,-3,-9,5,-8,16,-2]);shape(iv,[-11,-2,-5,-5,3,-5,10,0,16,1,5,2,-3,3]);oval(bl,-1,-1,3,3);shape(null,[-2,2,-8,13,-8,2,4,3,8,13,13,8]);break
 case 6:shape(aq,[-4,-10,4,-10,4,13,-4,13]);for(let i=0;i<3;i++)rect(bl,-10,i*5-14,20,3);break
 case 7:for(let i of [-8,0,8])shape(null,[i,-9,i,9],oc,4);break
 case 8:shape(or,[-9,12,-4,-11,0,-16,4,-11,10,12]);shape(null,[-13,13,13,13]);break
 case 9:shape(null,[-11,7,-5,-4,-3,0,11,-3,13,-9],bl,5);break}
 d.restore()}
 for(let i=0;i<68;i++){
 rect(bl,45*i,100,2,132)
 for(let j=0;j<3;j++)rune(i*45+23,123+j*43,i*7+j*13+floor(i*.33),1.15)
 rune(i*45+23,1148,i*13+2)}
 rect(bl,0,232,3072,3)
 for(let i=0;i<8;i++){
 d.save();d.translate(i*384+184,258);if(i%4>1)d.scale(-1,1)
 const skin=i%2?oc:'#cb7334',dress=i%3===1?aq:iv
 for(let col of [-163,164]){
 rect(bl,col-20,0,2,227);rect(bl,col+20,0,2,227)
 for(let j=0;j<6;j++)rune(col,17+39*j,i*13+j*3+(col>0?4:9),1.01)}
 shape(skin,[-66,454,-48,769,-52,781,-20,781,-25,764,-17,490])
 shape(skin,[-16,474,45,760,39,780,107,780,104,771,72,761,49,573,51,475])
 shape(skin,[-27,241,-29,201,14,196,16,231,56,248,34,338,33,405,-57,419,-73,312,-92,263])
 shape(skin,[-83,251,-107,277,-118,425,-115,511,-128,536,-112,556,-101,536,-102,522,-92,426,-59,303])
 shape(skin,[40,251,61,251,96,337,134,291,135,267,146,263,157,283,146,305,99,382,80,373,42,313])
 shape(null,[144,222,144,763],bl,7);shape(or,[144,233,128,204,164,214])
 if(i%3===0){oval(oc,-9,82,51,51);shape(ub,[-65,192,-63,134,2,113,35,144,50,160,50,194,19,203,36,260,-84,259])
 shape(or,[1,161,32,148,58,159,70,187,46,176,17,181]);oval(iv,12,151,10,6);oval(bl,15,151,4,5)}
 else if(i%3===1){
 shape(bl,[-73,267,-55,147,-71,46,-48,68,-28,121,-25,66,-11,46,-6,133,14,164,80,164,72,184,8,203,28,265]);oval(or,-3,161,9,6);oval(bl,-1,160,3,4)}
 else{
 shape(skin,[-45,171,-43,124,9,105,33,131,33,158,45,173,34,175,34,199,2,209,-24,203]);shape(bl,[-76,251,-52,130,-28,101,10,103,33,128,6,131,-8,162,-14,244]);oval(iv,17,153,11,5);oval(bl,20,153,4,5);shape(null,[4,143,24,139,30,141]);shape(null,[23,185,34,185],oc,4)
 rect(or,-64,126,96,8);oval(oc,-8,65,32,32);shape(or,[-42,110,-60,50,-26,91,9,94,37,50,21,112])}
 for(let j=0;j<6;j++)shape(null,[-82,250+j*9,-52,266+j*11,-5,272+j*12,36,259+j*10,53,247+j*8],[or,ub,az,oc,or,aq][j],9)
 shape(dress,[-57,396,33,395,76,567,0,557,-69,532]);for(let j=0;j<12;j++)shape(null,[-52+7*j,411,-66+12*j,530+j*3],j%2?az:or,1.5)
 rect(oc,-59,392,93,14);rect(or,-59,407,95,7)
 rune(-113,583,1,2.1)
 d.restore()}
 const tex=new T.CanvasTexture(cv);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
 return surface('paint',tex)
}

function lamp(g,x,y,z,w,h,ground){
 const obj=new T.Mesh(new T.PlaneGeometry(w,h),new T.ShaderMaterial({
 transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
 uniforms:{tm:uniforms.tm},vertexShader:`varying vec2 v;void main(){v=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`uniform float tm;varying vec2 v;void main(){float a=clamp(1.-2.*length(v),0.,1.);gl_FragColor=vec4(vec3(1.,.48,.091),(.74+.059*sin(tm*12.))*pow(a,3.));}`}))
 obj.position.set(x,y,z);if(ground)obj.rotation.x=-PI/2
 obj.renderOrder=5;g.add(obj)
}
function tomb(p){
 const q=local(p,17,16,6.9,470), wall=paintedWall()
 const pane=(x,y,z,w,h,bearing)=>{
 let m=mesh(q,new T.PlaneGeometry(w,h),white,'base',x,y,z)
 m.rotation.y=bearing;m.material=wall}
 pane(0,2.5,-6.8,12,5,0)
 for(let side of [-1,1])pane(side*6,2.5,-3.4,6.83,5,-side*PI/2)
 box(q,0x101d39,0,5.13,-3.5,12.12,.28,7.2)
 box(q,0xb18358,0,-.3,-3.74,12.1,.47,6.94,'stone');box(q,0xd6ae7c,0,-.108,-.16,12.07,.16,.44,'sand')
 for(let j=0;j<17;j++)for(let i=0;i<14;i++)
 box(q,shade(0xd4ac77,r(.82,1.2)),i*.91-5.95+(j%2)*.42,-.08+r(-.006,.006),-.21-j*.408,.9,.15,.397,'sand')
 for(let j=0;j<13;j++)for(let i=0;i<22;i++){
 const x=-5.82+i*.535+.25*(j%2),z=-.23-j*.518
 for(let l=0;l<5;l++)rod(q,0xb9a365,[x,4.981,z],[x+.13*sin(l*TAU/5),4.979,z+.13*cos(l*TAU/5)],.011,'lit')}
 for(let side of [-1,1]){
 for(let z of [-1.63,-5.22]){
 const x=side*3.78
 box(q,0xdca664,x,2.47,z,.781,4.96,.782,'sand')
 for(let k of [0,1]){
 box(q,k?blue:0x8f331e,x,.285+k*4.36,z,.835,.546,.835)
 for(let j=0;j<7;j++)box(q,[bronze,blue,0xcf4525,papyrus,0x157a89,blue,bronze][j],x,k?4.3-j*.064:.61+j*.064,z,.8,.064,.8)
 box(q,papyrus,x,k?4.86:.11,z,1,.2,1)}
 for(let j of [-1,1]){
 for(let u of [-1,1]){box(q,blue,x+.31*u,2.47,z+.393*j,.027,2.77,.009);box(q,blue,x+.393*j,2.47,z+.31*u,.009,2.77,.027)}
 for(let k=0;k<4;k++){
 const y=1.34+.68*k
 add(q,'t',k%2?tar:0x863211,x,y+.08,z+.404*j,.102,.146,.1)
 box(q,tar,x,y-.16,z+.41*j,.034,.28,.015);box(q,tar,x,y-.063,z+.41*j,.29,.033,.015)
 cyl(q,blue,x+.406*j,y,z,.095,.032,.14)}}
 }
 // Hammered stands, wick cups and the flickering rushes.
 for(let z of [-4.9,-1.12]){
 const x=side*2.25
 cyl(q,bronze,x,.045,z,.226,.09,.226,'iron')
 cyl(q,tar,x,.52,z,.039,1.03,.039,'iron')
 for(let j=0;j<5;j++)cyl(q,bronze,x,.89+j*.039,z,.092+j*.036,.046,.092+j*.036,'iron')
 lamp(q,x,1.22,z+.08,1.42,1.67,false)
 lamp(q,x,.006,z,3.67,3.67,true)
 let flame=group(q,x,1.1,z)
 for(let i=0;i<10;i++)add(flame,'e',pick([0xffab29,0xffe785,0xfffcce]),r(-.093,.093),r(.021,.12),r(-.09,.09),r(.022,.071),r(.08,.19),.05,'lit',[r(-.27,.27),0,r(-.35,.35)])
 animate(flame,t=>{flame.scale.y=.94+.24*sin(t*11+z)+.13*sin(t*21+x);flame.rotation.z=.15*sin(t*13+z)},160)
 }
 }
 // Stepped red stone chest and inlaid gilded anthropoid cover.
 let sar=group(q,0,0,-3.05)
 for(let [y,w,h,l,c] of [[.115,3.24,.23,1.78,0x5c342a],[.285,3.05,.11,1.56,0xb0764d],[.57,2.84,.49,1.38,0x8a4228],[.835,2.98,.09,1.51,0xf3b34f],[.917,3.13,.086,1.58,0xb66c34]]){
 box(sar,c,0,y,0,w,h,l,'marble')}
 for(let i=-8;i<=8;i++){
 box(sar,i%2?bronze:blue,i*.16,.57,.696,.102,.348,.012)
 for(let j=0;j<3;j++)box(sar,papyrus,i*.16,.48+j*.09,.706,.077,.024,.011)}
 egg(sar,0xeba03c,.126,.982,0,1.18,.27,.456,'iron')
 egg(sar,0x273d56,-.79,1.11,0,.426,.26,.446)
 egg(sar,gold,-.893,1.307,0,.215,.139,.184,'iron')
 for(let k of [-1,1]){egg(sar,0x26180e,-.922,1.434,.073*k,.021,.007,.041);egg(sar,gold,-.857,1.431,0,.041,.039,.032,'iron')}
 for(let j=0;j<21;j++){
 const x=-.55+j*.079,h=sqrt(1-((x-.126)/1.18)**2)
 path(sar,[0x216483,0xffc337,0xaa4a20,0xffcc64][j%4],curve(16,u=>[x,.98+.28*h*sin(u*PI),.47*h*cos(u*PI)]),j<7?.036:.016,'iron')}
 for(let i=0;i<24;i++){
 const x=sign()*r(2.9,5.35),z=r(-6.2,-.61),h=r(.27,.86),col=pick([papyrus,bronze,0xba6035,0xd48951])
 if(abs(abs(x)-3.78)<.69)continue
 egg(q,col,x,h*.47,z,h*.28,h*.47,h*.28,'marble');cyl(q,0x895237,x,.014,z,h*.119,.028,h*.119,'marble')
 cyl(q,col,x,h*.87,z,h*.132,h*.26,h*.132,'marble')
 cyl(q,blue,x,h,z,h*.185,h*.054,h*.185)
 for(let j=0;j<3;j++)cyl(q,j===1?blue:bronze,x,h*.624+j*h*.035,z,h*(.274-j*.01),h*.032,h*(.274-j*.01),'iron')}
 for(let i=0;i<298;i++){
 let x=sign()*r(3.7,5.95),z=r(-6.68,0),s=r(.014,.102)
 rock(q,pick([sand,0xedc088,0x835639]),x,.013,z,s,s*r(.44,1),s*.86,'stone',[r(0,1),r(0,2),0])}
}
function cavern(g){
 const skin=surface('rock')
 // A continuous ribbed cut, with a narrow broken fault over the two excavations.
 function cliff(x,y,z,gl=1){
 const l=y+2.61*sin(.11*x)+.242*sin(y*.72)+.56*noise(x*.27,y*.4)
 const track=x-1.75-2.4*sin(y*.231)-.42*sin(y*2.23)-.46*noise(x,y)
 let f=exp(-abs(track)*1.2),chip=noise(x*1.6,y*3.8),h=noise(.21*x,.7*l)
 const edge=ss(16,15,y)+ss(21,22,y)+ss(11,10,x)+ss(23,24,x)
 let relief=min(1,edge)*(.22+.64*chip+1.21*h-.365*abs(sin(l*1.21))-2.93*f)
 return [x,y,z+relief,shade(white,(.79+.28*h+.14*chip-.68*f)*gl)]}
 function patch(x1,x2,y1,y2){
 const dx=x2-x1,dy=y2-y1
 let w=grid(g,Math.ceil(dx*1.62),Math.ceil(dy*1.94),(u,v)=>{let x=x1+dx*u;return cliff(x,y1+dy*v,sqrt(3600**2-x*x)-Z0-.98)},white)
 w.material=skin}
 patch(-111,111,21,71);patch(-111,11,16,21);patch(23,111,16,21)
 patch(-111,-37,-16,16);patch(37,111,-16,16);patch(-111,111,-71,-16)
 const mouth=(u,v)=>{
 let t=TAU*u,x=cos(t),y=sin(t),a=max(abs(x),abs(y)),
 o=1+.055*sin(t*7.0)+.047*sin(14*t)+.033*sin(33*t)+.025*sin(85*t),
 r=1-v,h=o*(1+.073*sin(v*7+t*4)+.04*sin(v*29+t*16)),
 X=mix(31.72*x*h,37*x/a,ss(.16,0,v)),Y=mix(13.33*y*h,16*y/a,ss(.16,0,v))
 let z=7-X*X/7200-ss(.028,1,v)*44
 return cliff(X,Y,z,.09+.91*ss(.93,.015,v))}
 let wall=grid(g,512,70,mouth,white);wall.material=skin
 let rear=grid(g,96,42,(u,v)=>cliff(u*90-45,v*42-21,-34,.098),white);rear.material=skin
 for(let i=0;i<708;i++){
 const f=rand(),v=r(.052,.93),[x,y,z]=mouth(f,v),s=r(.09,1.45),c=y>0?pick([0xd8ae71,0xc19262,0xaf7e53,0x826047]):pick([0x254658,0x2e5363,0x443c42])
 rock(g,shade(c,.18+.93*(1-v)),x,y,z-.3,s*1.84,s*.58,s*1.35,'stone',[r(-.25,.26),r(-.3,.3),r(-.44,.44)])}
 for(let i=0;i<220;i++){
 const x=r(-32,34),y=r(13.3,15.85),s=r(.028,.22),[a,b,z]=cliff(x,y,7-x*x/7200)
 if(abs(x)<16&&y<14.6)continue
 const c=pick([0xc48e65,0xf6deb4,0xffeac4])
 add(g,'e',c,x,y,z,s,s*.74,s*.4,'sand')
 if(s>.135)path(g,0x946337,curve(23,u=>[x+.84*u*s*cos(u*13),y+.63*u*s*sin(u*13),z+.39*s-.13*u*s]),.009)}
 let waterMat=surface('water')
 for(let y of [.01,-1.68]){
 let m=grid(g,162,45,(u,v)=>[u*65-32.5,y+sin(u*114+v*34)*.027+sin(v*79)*.022,5.1-v*32],white);m.material=waterMat;m.renderOrder=3}
 let face=grid(g,1,1,(u,v)=>[u*64-32,-1.68+v*1.69,5.1],white);face.material=surface('veil');face.renderOrder=4
 // Access from the outer edge, with a narrow clear span between rock shelves.
 for(let i of [-1,1]){
 for(let j=0;j<26;j++){
 let x=i*(18.5+j*.6)
 box(g,0x9a775a,x,.195,2,.592,.27,8.3,'stone')
 if(j%2===0){rod(g,bronze,[x,.32,5.62],[x,1.35,5.62],.029,'iron');if(j>0)for(let h of [1.35,.84])rod(g,rope,[x,h,5.62],[x-i*1.2,h,5.62],.017)}}
 person(g,i*20,.335,4.9,.994,0x99745e,0xad6d44,-i*1.06)
 }
 for(let j=0;j<138;j++)box(g,0x957149,j*.43-29.5,.095,-4.87,.424,.21,1.59,'wood')
 for(let i=-14;i<=14;i++)if(i%2===0){
 cyl(g,0x724632,i*2,.64,-5.53,.036,1.19,.036)
 if(i>-14)rod(g,rope,[i*2,1.22,-5.53],[i*2-4,1.22,-5.53],.025)}
 for(let i=0;i<8;i++)person(g,r(-18,17),.217,-4.9,r(.84,1.06))
}

function barges(p){
 const cedar=surface('cedar'),trawler=surface('trawler')
 const form=(u,v,k,small=false)=>{
 const a=2*u-1,f=abs(a),tip=small?.68*a**4+.05*a:2.48*a**4+(a>0?2.5:1.55)*a**12,
 roof=small?2.2:2.05,lower=small?.33:.47,width=(small?1.76:2.87)*pow(max(0,1-a*a),small?.52:1.02)
 return [a*(small?4.52:20.55),lower+tip+roof*(1-cos(PI*v*.5)+.08*sin(v*PI)),k*width*sin(1.435*v)]}
 function hull(g,sm=false){
 const N=sm?9:11,colors=sm?[0x672c21,0x7d2e20,0x973b28,0x9e3528,0xac4430,0xa84730,0x1c3447,0x204b59,0xd9e1d7]:[0xa75c2e,0xb16938,0xbc7041,0xd78846,0xaf6436]
 for(let k of [-1,1]){
 for(let i=0;i<N;i++){
 const c=colors[i%colors.length],main=grid(g,sm?33:80,3,(u,v)=>form(u,(v+i)/N,k,sm),c)
 main.material=sm?trawler:cedar
 path(g,sm?0x3d2522:0x4a2818,curve(sm?30:75,u=>form(u,i/N,k,sm)),sm?.011:.014,'wood')}
 let rim=curve(68,u=>form(u,1,k,sm))
 path(g,sm?white:0x81502d,rim,sm?.071:.109,'wood')
 if(!sm)for(let j=0;j<44;j++){
 let u=(j+.5)/44
 for(let i=1;i<11;i++){
 const [x,y,z]=form(u,i/11,k)
 if(i>4&&j%3!==0)continue
 path(g,0xe2b475,curve(6,t=>{let a=form(u+.0014*(t-.5),(i-.23+.46*t)/11,k);a[2]+=k*.023;return a}),.015,'wood')
 add(g,'e',0x492f1b,x+.1,y,z+k*.008,.022,.021,.028)}
 if(j%6===0){
 for(let m=0;m<4;m++){
 let base=t=>{let a=form(u+m*.0015,t,k);a[1]-=.042*cos(t*1.5);a[2]+=k*.049*sin(t*1.5);return a}
 path(g,m===0?tar:rope,curve(29,base),.025,'wood')
 if(m>0&&abs(u-.5)<.23){
 const strand=(phase)=>curve(128,t=>{
 let a=base(t),angle=phase+t*137.
 a[0]+=.021*cos(angle);a[1]-=.021*sin(angle)*cos(t*1.51);a[2]+=.021*k*sin(angle)*sin(t*1.52)
 return a})
 path(g,0x9f6331,strand(0),.0063,'wood')
 path(g,0xffcf82,strand(PI),.006,'wood')}}
 }
 }
 }
 for(let j=0;j<17;j++){
 const k=j<8?-1:1,n=Math.abs(j-8)
 grid(g,sm?20:58,1,(u,v)=>{let [x,y,z]=form(u,1,k,sm);return [x,y-.037,z*(n+.98*v)/9]},shade(sm?0x7b7e75:0xbe844c,r(.61,.98)),'wood')}
 }
 hull(p)
 for(let k of [-1,1]){
 let pt=form(k>0?1:0,1,k)
 path(p,0xbd7b3c,curve(16,u=>[pt[0]+k*(.6*u-.36*u**3),pt[1]-.28+1.34*u,0]),.21,'wood')
 for(let i=0;i<11;i++){
 const u=.61+i*.032
 cyl(p,i%3?rope:0x6d4124,pt[0]+k*(.6*u-.36*u**3),pt[1]-.28+1.34*u,0,.245,.033,.26,'wood')}
 for(let j=0;j<6;j++){
 const x=5.21+j*1.84*(j===5?1:.98),a=[x,2.79+.008*(x*x-25),.34*k],b=[x-5,.39,5.37*k]
 rod(p,0xa16b36,a,b,.069,'wood','c')
 const hand=V(...a),tip=V(...b),from=hand.lerp(tip,.78)
 add(p,'s',0xe2a053,...from.clone().lerp(tip,.52).toArray(),.222,from.distanceTo(tip)*.6,.057,'wood',new T.Quaternion().setFromUnitVectors(Y,tip.clone().sub(from).normalize()))}
 }
 for(let k of [-1,1]){
 box(p,0x574838,0,.078,k*2.67,37.1,.164,.164,'iron')
 box(p,0xb29250,0,.166,k*2.67,37.1,.027,.185,'iron')
 for(let j=0;j<4;j++){
 let a=k*(5.5+j*3.12)
 box(p,0x765335,a,.063,-3.57,.18,.16,1.95,'iron')
 }}
 for(let x of [-15,-10.5,-5.5,5.5,10.5,15]){
 let u=(x+20.55)/41.1
 for(let k of [-1,1]){
 let A=form(u,.48,k)
 box(p,0x66371f,x,(A[1]+.05)*.5,A[2],.36,A[1]-.05,.34,'wood')
 rod(p,0x9c682d,[x,.16,A[2]+k*.84],[x,A[1],A[2]],.129,'wood')
 for(let j=0;j<3;j++)cyl(p,rope,x,A[1]-.12-j*.062,A[2],.257,.049,.26,'wood')}
 box(p,0x83542e,x,.15,0,.47,.26,5.91,'wood')}
 // Ribbed wicker cabin, lashed lintels and the open forward canopy.
 for(let k of [-1,1]){
 for(let j=0;j<12;j++){
 let x=-9+j*1.14
 cyl(p,0xb67536,x,3.6,1.42*k,.078,2.25,.078,'wood')
 for(let i=0;i<3;i++)cyl(p,rope,x,4.58+i*.046,k*1.42,.113,.044,.108)
 for(let j=0;j<6;j++)rod(p,0xb87935,[x,4.32,k*1.42],[x+.16*sin(j),4.64,k*(1.42+.16*cos(j))],.032)}
 for(let i=0;i<87;i++)cyl(p,i%3===0?0x9b6437:0xcd9353,-8.4+i*.081,3.576,k*1.18,.048,2.14,.05,'wood')
 for(let i=0;i<11;i++)rod(p,0x985525,[-8.52,2.73+i*.168,k*1.21],[-1.3,2.73+i*.168,k*1.21],.024,'wood')
 rod(p,0xb27032,[-9.3,4.76,k*1.43],[3.94,4.76,k*1.43],.096,'wood')
 }
 for(let i=0;i<48;i++)path(p,i%3?0xc18645:0xa06736,curve(10,u=>[-9.21+i*.273,4.78+.38*sin(u*PI),3.05*(u-.5)]),.115,'wood')
 for(let x of [-8.42,-1.39])for(let k of [-1,1])box(p,0x9d5e31,x,3.61,k*.829,.11,2.03,.78,'wood')
 const vessel=group(p);vessel.rotation.z=PI
 const boat=group(vessel)
 hull(boat,true)
 // Norwegian sjark with a high clinker bow, opening wheelhouse and aft net crane.
 box(boat,0xe4d9b9,1.06,2.98,0,2.56,.93,2.5)
 box(boat,0xeee5cd,1.06,4.54,0,2.9,.164,2.82)
 box(boat,0x944132,1.06,4.64,0,2.95,.12,2.87)
 for(let k of [-1,1]){
 for(let i=0;i<4;i++){
 let x=-.22+.85*i
 box(boat,0xf0e5c8,x,3.94,k*1.215,.087,1.05,.094)
 box(boat,0xf0e5c8,1.06+k*1.23,3.94,x-1.05,.092,1.05,.092)}
 box(boat,0x669499,1.06,3.94,k*1.226,2.48,1.05,.038,'glass')
 box(boat,0x719293,1.06+k*1.23,3.94,0,.05,1.05,2.45,'glass')
 for(let i=0;i<10;i++){
 let pt=form(.045+.1*i,1,k,true)
 rod(boat,white,pt,[pt[0],pt[1]+.53,pt[2]],.021,'iron')}
 path(boat,white,curve(40,u=>{let a=form(u,1,k,true);a[1]+=.53;return a}),.028,'iron')
 for(let i=0;i<4;i++){
 let x=i*1.38-2.08,z=k*(1.86-.076*x*x)
 rod(boat,tar,[x,2.99,z-k*.15],[x,2.35,z+k*.13],.017)
 for(let j=0;j<3;j++)add(boat,'t',j===1?0x424140:0x181c23,x,2.193+j*.006,z+k*(.083+j*.03),.291+j*.012,.291+j*.012,1.12)
 rod(boat,rope,[x+.4,2.93,z-k*.195],[x+.63,2.34,z+k*.06],.012)
 egg(boat,0xe87632,x+.63,2.143,z+k*.08,.139,.218,.148)}
 for(let j=0;j<5;j++){
 box(boat,j%2?0x245b55:0x758a77,-2.53,2.694+j*.098,k*.73,1.38,.091,.96)
 for(let m of [-1,1])box(boat,0xaeb38b,-2.53+.568*m,2.7+j*.098,k*1.212,.059,.082,.016)}
 for(let j=0;j<3;j++){
 box(boat,ink,.201+j*.85,4.392,k*1.267,.072,.095,.065)
 box(boat,0xffecb6,.201+j*.85,4.348,k*1.282,.056,.026,.062,'lit')}
 for(let h of [2.746,3.31,3.383,4.49])box(boat,h>4?0x792c22:0x22464c,1.056,h,k*1.255,2.61,.044,.034,'iron')
 for(let j=0;j<42;j++)add(boat,'e',0x576464,-.064+.057*j,3.356,k*1.279,.007,.007,.008,'iron')
 rod(boat,0xe9d9af,[.94,5.64,0],[3.89,3.5,k*.47],.014)
 }
 box(boat,0xffc066,1.07,4.398,0,.8,.065,.24,'lit')
 person(boat,1.5,2.53,.39,1,0x164c55,0xc48b6c,1.4)
 const deckhand=figure(boat,-1.13,2.534,.68,{shirt:0xe45b1d,pants:0x263d42,skin:0xeeb287,shoes:0xe6a039,hairStyle:'crop',scale:.97,yaw:-1.39,long:true,seed:128})
 egg(deckhand.head,0x113445,0,.088,0,.1,.077,.111,'cloth')
 cyl(deckhand.head,0x215065,0,.064,0,.099,.04,.114,'cloth')
 for(let k of [-1,1])path(deckhand.root,0xf4c98b,[[.126*k,1.045,.087],[.124*k,1.32,.117],[.124*k,1.445,.084],[.126*k,1.424,-.075],[.139*k,1.194,-.106]],.029,'cloth')
 animate(deckhand.root,t=>{
 let pull=.094*sin(t*2.54)
 deckhand.head.rotation.y=.39+.19*sin(t);deckhand.head.rotation.x=.31+pull
 for(let k of [-1,1])deckhand.arm(k,[k*.271,1.14,.149],[.099*k,.99+pull+.049*k,.389+.063*k])},220)
 for(let j=0;j<10;j++)path(boat,j%3?0x45857d:0x96a995,curve(26,v=>[-2.4+.36*cos(v*TAU),3.162+j*.024,.65+.35*sin(v*TAU)]),.017)
 rod(boat,steel,[-3.21,2.87,.06],[-3.21,4.54,.06],.056,'iron','c')
 rod(boat,0xffad38,[-3.21,4.497,.06],[-2.07,4.22,.68],.063,'iron')
 rod(boat,steel,[-3.21,3.7,.06],[-2.22,4.31,.561],.036,'iron')
 rod(boat,tar,[-2.07,4.23,.68],[-2.07,3.35,.68],.012)
 add(boat,'t',0xf0b957,-2.07,4.2,.68,.121,.121,.84,'iron')
 path(boat,0x65b491,[[-2.38,3.31,.62],[-1.96,3.287,.61],[-1.56,3.47,.67]],.016)
 for(let k of [-1,1]){
 box(boat,steel,1.18,4.76,k*1.12,1.48,.074,.083,'iron')
 cyl(boat,k<0?0xff4d24:0x52d5a1,1.2,4.89,k*1.11,.083,.16,.081,'lit')
 rod(boat,steel,[.078,4.68,.91*k],[.168,5.59,1.12*k],.016,'iron')
 rod(boat,0xb5a588,[-3.2,4.5,.06],[.87,5.57,.013*k],.009)}
 cyl(boat,steel,.87,5.45,0,.039,1.82,.039,'iron')
 box(boat,white,.87,5.55,0,.174,.142,1.02);egg(boat,cream,.87,6.37,0,.06,.069,.06,'lit')
 for(let i=0;i<135;i++){
 const s=r(.019,.15),x=r(-5,3.88),k=sign()
 add(boat,'e',pick([0xddf8ec,0x78c3cc,0xb6e2dd]),x,1.66+r(-.055,.061),k*(1.61*sqrt(max(.06,1-x*x*.032))+r(0,.21)),s*1.73,.022,s*.51,'foam')}
 animate(vessel,t=>{
 let a=(t-26.4)*PI/19
 vessel.position.set(21.25*sin(a),-.045+.058*sin(t*1.8),-1.87+1.87*cos(a))
 vessel.rotation.set(.031*sin(t*1.72),atan2(1.87*sin(a),21.25*cos(a)),PI+.017*sin(t*2.23),'YXZ')
 })
 // Split a leak into two ballistic necklaces where the two gravity fields meet.
 let drops=[]
 for(let i=0;i<25;i++){
 let a=group(p);egg(a,0x9feaea,0,0,0,.022,.036,.022,'glass');egg(a,papyrus,.007,.017,.006,.007,.009,.009,'lit');drops.push(a)}
 animate(p,t=>{drops.forEach((d,i)=>{
 let v=mod(t*.33+i/25,1),s=i%2?1:-1,u=cl(v/.58),j=cl((v-.58)/.42)
 d.position.set(-2.41+.14*u+.21*j*s,10.9*(1-u)**2.55+s*1.73*j*j,4.68+.072*sin(i*.53)*j)
 d.scale.setScalar((1-ss(.901,1,v))*(1-.53*j));d.scale.y*=1+1.7*sin(PI*u)})},170)
}
registerSection(1,{build(p){
 let g=local(p,0,0,Z0,2700)
 cavern(g);tomb(g);barges(local(g,0,0,0,930))
},views:{
 section:[[-11.9,2.21,3622.6],[-1.6,.73,3592],47,26.4],
 tomb:[[11.5,18.93,3608.45],[16.9,18.21,3595.7],38,25.9],
 mural:[[15,17.62,3596.6],[16.49,17.88,3592.8],49,25.9],
 keel:[[1.1,.21,3599.4],[.1,.59,3592],37,26.4],
 norway:[[8.7,-3.4,3608.6],[.41,-.37,3592],46,178.48]
},keys:[
 [5.55,[6,235,3850],[4,32,3592],56],
 [5.88,[-19,13.4,3634],[-3,3,3592],50],
 [6.14,[-8.34,2.79,3606.5],[.45,1.36,3592],44],
 [6.48,[-3.71,.4,3602.92],[1.44,.74,3592],40],
 [6.79,[.5,.29,3602.8],[5.19,.95,3592],42],
 [7.04,[11.62,3.3,3616.5],[7.8,2.8,3592],50],
 [7.3,[27,39,3691],[3,11,3593],56]],
 reverse:[
 [5.55,[6,-231,3841],[7,-33,3592],56],
 [5.9,[12,-8.8,3623],[0,-1,3592],47],
 [6.23,[8.13,-3.8,3609.6],[.4,-1.31,3592],44],
 [6.56,[3.4,-1.07,3604.1],[-.4,-.41,3592],43],
 [6.93,[-.34,-.77,3606.5],[-4,1.4,3592],47],
 [7.3,[-14,-48,3691],[-1,-4,3592],52]]})
})();
