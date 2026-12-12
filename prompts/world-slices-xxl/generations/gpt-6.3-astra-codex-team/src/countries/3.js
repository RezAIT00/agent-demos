;(()=>{
// Rio. One survey baseline follows the crown of the seawall. s is chainage,
// n is the signed offset toward the Atlantic. Everything down to the gutters,
// wet/dry edge and bus axles is set out from that same baseline.
const R=1840,CX=-261,CZ=2755+R,wall=4.38,road=4.21,pi=PI
const P=(s,n,y=0)=>[CX+(R-n)*sin(s/R),y,CZ-(R-n)*cos(s/R)]
const SN=(x,z)=>[atan2(x-CX,CZ-z)*R,R-Math.hypot(x-CX,CZ-z)]
const anchor=(p,s,n,y=0,d=0)=>{let g=d?local(p,...P(s,n,y),d):group(p,...P(s,n,y));g.rotation.y=-s/R;g.userData.rioSurvey=!d;return g}
const beach=(s,n)=>n<0?4.06:n<40?3.82-.012*n:
  3.34-(n-40)*.109-.012*max(0,n-54)+.035*sin(s*.21+n*.54)*ss(40,52,n)
const inland=n=>road+max(0,-n-57)*.072+max(0,-n-198)*.105
const bay=(s,n)=>n<0?inland(n)-.17:max(-44,beach(s,n)-.21)
const inWedge=(x,z,d=10)=>Math.hypot(x,z)<3600-d&&abs(x)<.4142*z-d
// Bedrock at the roots of the two shoreline monoliths. The steeper caps
// are built separately in cylindrical coordinates, with brows and flutes.
const peaks=[[430,2309,291,152,135], [702,3099,236,144,131],[536,3160,144,129,105]]
function height(x,z){
 const [s,n]=SN(x,z),b=bay(s,n),ed=ss(728,1028,s)+ss(-553,-784,s),foot=ss(-179,-430,n)
 let h=b-(n<=0?.49*ss(-17,0,n):0)
 if(foot||ed){
 let large=noise(.0035*x+21,z*.0027),mid=noise(x*.009+9,z*.009),small=noise(x*.032,z*.03)
 let ridge=pow(1-abs(large*2-1),1.6),a=30+108*ridge+64*large+35*mid+12*small
 let wild=(a+66*noise(x*.0027,z*.0032))*ss(463,1210,z)
 h=mix(h,wild,foot)
 h+=min(1,ed)*(.59*a+58*mid-45)*ss(417,104,n)
 if(n>144)h=min(h,126-(n-144)*.55)
 let outer=ss(510,890,s),scale=ss(-140,-870,n)
 h=mix(h, max(11, h*(.22+.56*scale)*(1-.78*outer)),max(ss(-208,-440,n),outer)*ss(5,40,h))
 }
 for(let j=0;j<3;j++){
 let [cx,cz,H,w,l]=peaks[j],t=Math.hypot((x-cx)/w,(z-cz)/l)
 if(t<1.65)h=max(h,mix(-45,j?49:123,ss(1.65,.72,t))+15*noise(x*.031,z*.023))
 }
 return max(-46,h)
}
function color(x,z,h){
 let [s,n]=SN(x,z),a=noise(x/52,z/42)
 if(h<0)return h<-6?0x45665b:0xbaa77b
 if(h<4.1&&n>0)return 0xd2b27e
 if(n>-242&&n<0&&s<740&&s>-556)return 0x9d9686
 return new T.Color(0x134b35).lerp(new T.Color(0x678438),a*.84)
}
const plaster=[0xeadfc4,0xd8dcd8,0xffefda,0xd79873,0xeac793,0xb4c9c7,0xf4d3b7,0xded8cb]
const sunshade=[0xffc52a,0x0281ce,0xf24830,0x19a380,0x0499af,0xdf3875,0xf59723,0x0678c9]
const hats=[0x492f29,0x231718,0x402521,0x2f1e14,0x40241b,0xdfaf62],skins=[0x935230,0xb86b45,0x743c27,0xe8a36f,0xc27b51,0x65311f]
const greens=[0x1b482d,0x436929,0x609036,0x36713b,0x1b5c37,0x668638,0x265d32,0x17452d]
const shade=0x172432,slate=0x505965,corn=0xffb61c,pearl=0xfff5df,teal=0x008978,navy=0x102331
const SZ=-216.5,EYE=P(SZ,17.6,23.4),VIEW=[EYE[0]+99,EYE[1]-1.64,EYE[2]-22.2]
const aim=(s,n,y)=>P(s,n,y)
const near=(p,x,y,z,d)=>{let g=local(p,x,y,z,d);return group(g,-x,-y,-z)}
// One indexed mesh per material for freeform surfaces.
function fabric(p,type='base'){
 let v=[],i=[],c=[]
 return {grid(n,m,F){let start=v.length/3;for(let y=0;y<=m;y++)for(let x=0;x<=n;x++){
 let [u,h,w,t]=F(x/n,y/m,x,y);v.push(u,h,w);new T.Color(t).toArray(c,c.length)
 if(x<n&&y<m){let k=start+y*(n+1)+x;i.push(k,k+n+1,k+1,k+1,k+n+1,k+n+2)}
 }},finish(){if(v.length)return mesh(p,geo(v,i,c),white,type)}}
}
function bands(p,s0,s1,n0,n1,h,c,type='base',steps=92){
 return grid(p,steps,1,(u,v)=>P(mix(s0,s1,u),mix(n0,n1,v),typeof h==='number'?h:h(mix(n0,n1,v),v)),c,type)
}
function foliage(p,x,y,z,w,c=pick(greens)){
 add(p,'e',c,x,y,z,w,.73*w,.98*w,'leaf',[r(-.43,.43),r(0,6.28),r(-.3,.3)])
}
// Crown grids built around separate wind-bent palm rachises.
function palm(p,leaves,x,y,z,h,rich=false){
 let a=r(-1.5,1.5),b=r(-.73,.73),t=h/9
 let at=u=>[x+a*(u*1.3-u*u*.3)*t,y+u*h,z+b*u*t]
 for(let i=0;i<6;i++)rod(p,[0x714d36,0x916b4c,0x82563a][i%3],at(i/6),at((i+1)/6),(.215-.078*i/6)*t,'wood')
 if(rich)for(let i=0;i<26;i++){let k=i/26;rod(p,0xb09666,at(k),at(k+.006),(.22-.078*k)*t)}
 let [X,Y0,Z]=at(1)
 for(let j=0;j<13;j++){
 let f=j*2.4,x1=cos(f),z1=sin(f),w=r(.8,1.1)*t,l=w*(j<8?3.82:2.69),up=(j<8?r(-1.7,.28):r(.4,2.65))*w,col=pick([0x246531,0x346327,0x6b9026,0x769b37,0x416523,0x458b32])
 let pos=(u,v)=>[X+x1*l*u-z1*v,Y0+up*u+4.73*w*(1-u)*u-abs(v)*.61,Z+z1*l*u+x1*v]
 leaves.grid(7,2,(u,v)=>[...pos(u,(v-.5)*.76*w*sin(u*PI)**.62),v===.5?0x94a638:col])
 if(rich)for(let m=0;m<18;m++){
 let k=m/22+.083,w1=.66*w*sin(k*PI)**.62
 for(let side of [-1,1])leaves.grid(1,1,(u,v)=>[...pos(k+.025*u+v*.111,v*side*w1),col])
 }
 }
 if(rich)for(let j=0;j<6;j++)add(p,'e',0x818524,X+.26*cos(j),Y0-.35-rand()*.24,Z+.23*sin(j),.16,.19,.16)
 return [X,Y0,Z]
}
function forest(p){
 // An unbroken canopy with a lighter line of regrowth along each ravine.
 for(let k=0;k<13500;k++){
 let z=r(555,3230),x=r(-.409,.409)*z
 if(!inWedge(x,z,23))continue
 let [s,n]=SN(x,z),h=height(x,z)
 if(h<4.8||n>-276&&s>-591&&s<752||abs(s-113)<165&&n>-440&&n<-212)continue
 if(peaks.some(([u,v,H,a,b])=>Math.hypot((x-u)/a,(z-v)/b)<.9))continue
 let d=r(4.1,10.4),a=noise(x/81,z/75)
 foliage(p,x,h+min(2.6,.38*d),z,d,a>.62?pick(greens.slice(3)):pick(greens))
 if(z>2110&&rand()<.52)foliage(p,x+d*.42,h+.63*d,z+1,d*.79)
 }
}
// Non-radial, striated rock with hanging gardens rooted in moist joints.
function dome(p,j){
 let [cx,cz,H,W,D]=peaks[j],m=309,rows=148
 let o=j===0?-1:1
 function surface(a,u){
 let h=H*u,ca=cos(a),sa=sin(a)
 let strata=sin(5.8*u-.56*sin(a*4)),band=sin(8*a+u*3.3+.76*strata)
 let joint=noise(8.3*ca+u*3.1+strata*.86,8.3*sa+u*1.83)
 let p=sin(a*3.3+u*2.4),grit=noise(ca*17+u*4,sa*17+u*9)
 let summit=pow(max(0,1-u),.57)
 let t=j===0?.094+.938*summit*(1+.068*strata):j===1?.105+.924*pow(max(0,1-u**2.27),.481):.13+.957*pow(max(0,1-u**3.23),.56)
 let shoulder=sin(u*PI)
 t*=1+(j===2?.128*sa-.153: j===1?.146*ca-.068*sa-.055:.172*sa)*shoulder
 let wave=noise(ca*4.1+u*2.84,sa*4.1+1.12*strata)
 let gully=sin(23*a+3*joint+4*u+1.65*strata)
 let w=t*(1+.087*sin(3*a+.48*strata)+.027*band+.062*(wave-.5)+.013*gully+.058*(grit-.5)+.038*(joint-.5)+.019*(noise(29*ca+u*12,31*sa+u*17)-.42))
 let x=cx+W*(ca*w+(j===0?.18:j===1?-.176:.21)*(1-u)+.054*strata*(1-u))
 let z=cz+D*(sa*w+(j===1?-.208:j===2?.084:.21)*(1-u)+.11*sin(1.4*PI*u)*(1-u))
 let patch=noise(x*.081+h*.032,z*.071+h*.049)
 let narrow=noise(28*ca+3.41*u+strata,28*sa+u*4.5)
 let f=noise(x*.25+h*.06,z*.18+h*.085)
 let veins=sin(16*a+1.46*strata+.03*h+.142*grit+.75*f)
 let cleft=noise(39*ca+.053*h+strata,39*sa+.027*h)
 let shade=.57*patch+.27*grit+.21*narrow+.194*joint+.47*f-.271+.21*(cleft-.49)
 shade-=.239*pow(max(0,veins),3.2)*ss(.23,.51,patch)+.26*pow(abs(gully),8)*joint
 let bevel=sin(u*PI)*(.48+.49*gully+2.26*(cleft-.5)+1.4*(f-.5))
 x+=ca*bevel;z+=sa*bevel
 let c=new T.Color(0x30282b).lerp(new T.Color(j?0xe2c09c:0xf6d19f),ss(.185,.857,shade))
 let green=ss(.444,.738,wave*.31+joint*.2+.26*patch+.17*grit+.38*ss(.42,.02,u)+.33*ss(.87,.996,u)+(j===0?.091:0))
 c.lerp(new T.Color(0x35532c),green*.96)
  return [x,h+(patch-.5)*2.4*sin(u*PI),z,c,green]
 }
 grid(p,m,rows,(a,u)=>surface(a*TAU,u),0xa39787,'terrain')
 cyl(p,0x737261,cx,H-2,cz,j?19:20,4,j?16:19)
 for(let n=0;n<(j?4750:6200);n++){
 let [x,y,z,c,g]=surface(r(0,TAU),rand())
 if(y<12||y>H-5||rand()>g**1.32)continue
 let s=r(1.16,3.66)*(1+.64*g)
 foliage(p,x,y,z,s); if(g>.7)foliage(p,x+3,y+s*.68,z-1,s*.69)
 }
}
function cristo(p){
 const [x,z,h]=peaks[0],g=group(p,x,h,z)
 g.rotation.y=-1.02
 // Balustraded summit, stair flights and sanctuary door on the reverse.
 cyl(g,0x988c78,0,-1,0,18.55,2,17)
 box(g,0xbcb49a,0,-.34,14,16,.68,26)
 for(let j=0;j<43;j++){
 let a=-.98+j*(TAU-1.18)/42,b=a+(TAU-1.18)/42
 let A=[18.5*cos(a),1,17*sin(a)],B=[18.5*cos(b),1,17*sin(b)]
 rod(g,pearl,A,B,.085);cyl(g,cream,A[0],.5,A[2],.095,1,.095)
 }
 for(let k of [-1,1]){
 for(let i=0;i<30;i++)box(g,0xb2aa9d,6*k,-.26-i*.18,-14-i*.31,3,.31,.35)
 box(g,pearl,k*7.91,.41,17,.22,.82,19)
 }
 box(g,0x68685f,0,4,0,9,8,7.3);box(g,0x434242,0,1.8,-3.67,2.51,3.6,.17)
 for(let i of [0,.5,7,7.6])box(g,0xada58e,0,i+.19,0,9.64,.38,7.94)
 let robe=0xeeeadd,shadow=0xc6c9bc
 const knots=[[8,4.08,3.25],[10,4,3.02],[17,3.4,2.86],[22,3.14,2.43],[26,3.29,2.24],[30.3,3.83,2.23],[32,2.23,1.79],[32.59,1.6,1.39]]
 grid(g,66,knots.length-1,(u,v,i,j)=>{let [h,w,d]=knots[j],a=u*TAU,f=sin(17*a+h*.12)*.095
 return [(w+f)*cos(a),h,(d+f)*sin(a),i%6===0?0xd1d4c9:robe]},robe)
 // Short carved locks, fluted in the direction of the fall of the mantle.
 let hairProfile=[[31.71,1.74,1.05],[32.24,1.95,1.37],[33.45,1.85,1.46],[35.1,1.69,1.52],[36.68,1.59,1.38],[37.39,1.27,1.11],[37.87,.79,.68],[38,.017,.017]]
 grid(g,80,hairProfile.length-1,(u,v,i,j)=>{
 let a=TAU*u,[y,w,d]=hairProfile[j],cut=1-.076*pow(.5+.5*cos(22*a+.71*y),1.7)
 return [w*cut*cos(a),y,d*cut*sin(a)-.421,cut<.966?0xb7bbaf:0xdadcd1]
 },shadow,'marble')
 egg(g,robe,0,34.91,.52,1.36,2.37,1.55)
 egg(g,robe,0,34.6,2.02,.23,.59,.258)
 egg(g,shadow,0,33.68,1.74,.91,1.09,.364)
 rod(g,0xa9ada6,[-.46,33.83,2.067],[.46,33.83,2.067],.066)
 for(let k of [-1,1]){
 rod(g,0x858b83,[k*.29,34.99,1.988],[k*.94,35.01,1.714],.084)
 rod(g,pearl,[k*.17,35.28,2.039],[k*1.08,35.35,1.512],.124)
 // Fold falling from the sleeve into the gathered folds over the hip.
 for(let j=0;j<4;j++){
 let pts=[]
 for(let h=0;h<=20;h++){
 let u=h/20,v=.102+.82*u,w=2.5+9.47*v,f=(1-v)**1.72,a=PI+.35+.273*j
 pts.push([k*w,30.31+.56*v-3.2*f+(1.06+3.7*f)*sin(a),(1.16+.76*f)*cos(a)])
 }
 path(g,0xd2d1c3,pts,.086)
 }
 }
 for(let i=-3;i<=3;i++){
 let pts=[]
 for(let j=0;j<17;j++){
 let u=j/16
 let h=31.93-u*22.8,k=knots.findIndex(a=>a[0]>=h),t=(h-knots[k-1][0])/(knots[k][0]-knots[k-1][0]),a=PI*1.5+i*.187
 let d=mix(knots[k-1][2],knots[k][2],t),w=mix(knots[k-1][1],knots[k][1],t)
 pts.push([cos(a)*w,h,(d+.019)*sin(a)])
 }
 path(g,0xd8dace,pts,.127)
 }
 for(let k of [-1,1]){
 box(g,0x969685,1.43*k,1.91,-3.71,.163,3.84,.168)
 box(g,0x80694c,k*.604,1.56,-3.81,1.162,3.12,.176,'wood')
 for(let l=0;l<5;l++)box(g,0x55412f,k*(.183+.212*l),1.53,-3.914,.022,3.06,.036)
 }
 box(g,0xb1a184,0,4.04,-3.91,3.46,.24,.94)
 box(g,0xb69e68,0,5.59,-3.78,.143,1.86,.134)
 box(g,0xb69e68,0,5.96,-3.79,.97,.147,.134)
 for(let k of [-1,1]){
 rod(g,shadow,[.18*k,34.89,1.97],[1.1*k,34.72,1.59],.105)
 grid(g,24,30,(u,v)=>{let a=TAU*u,f=(1-v)**1.72
 return [k*(2.5+9.47*v),30.31+.56*v-3.2*f+(1.06+3.7*f)*sin(a),(1.16+.76*f)*cos(a),sin(a)<-.18?shadow:robe]},robe)
 egg(g,robe,k*12.62,31.06,.06,.99,.56,.38)
 for(let i=-2;i<3;i++)rod(g,robe,[k*12.68,31+i*.18,.06],[k*(14-.08*i*i),31.22+i*.19,.22],.11)
 }
 for(let i=0;i<49;i++){let a=r(0,6.28),d=r(6.6,14);person(g,d*sin(a),.026,d*cos(a),r(.88,1.06),pick([...sunshade,white,cream]),pick(skins),a+PI)}
}


// Ray-facing glints, whitewater and uprush are evaluated on one continuously
// displaced ocean, also below the swimmers, Urca and at the exposed edge.
function coastWater(p){
 let sea=grid(p,521,163,(u,v)=>{
 let a=(u-.5)*PI/4,d=2290+v*1310
 return [sin(a)*d,0,cos(a)*d]},0x177685,'water')
 // Extra samples concentrated on the breaking faces at n=70..130.
 // Regenerate the same unbroken radial patch with adaptive radial spacing.
 let g=sea.geometry,xyz=g.attributes.position
 for(let j=0;j<=163;j++)for(let k=0;k<=521;k++){
 let a=(k/521-.5)*PI/4,sa=sin(a),ca=cos(a)
 let t=CX*sa+CZ*ca,dist=abs(CX*ca-CZ*sa)
 let mid=min(3495,t-sqrt(max(0,(R-72)**2-dist**2)))
 let d=j<17?mix(2315,mid-34,j/17):j<125?mix(mid-34,mid+91,(j-17)/108):mix(mid+91,3600,(j-125)/38)
 xyz.setXYZ(j*522+k,sa*d,0,ca*d)
 }
 g.computeBoundingSphere()
 let fun=`
 uniform float tm;
 vec2 sd(vec2 p){vec2 q=p-vec2(-261.,4595.);return vec2(1840.*atan(q.x,-q.y),1840.-length(q));}
 float shoreWave(vec2 p){
 float w=p.y+.74*sin(p.x*.18+tm*.75)+1.12*sin(.065*p.x-.77*tm);
 float q=.36*w+tm*1.35+sin(.31*tm+.11*p.x)*.37;
 float wash=(.47+.24*sin(.183*p.x+.7*tm)+.17*sin(.293*p.x-.43*tm));
 return (.29*wash*sin(q)+.88*pow(.5+.5*cos(q),6.)*wash*smoothstep(66.,80.,w))*(1.-smoothstep(97.,163.,w))+.087*sin(p.x*.64+w*.29+tm*1.8)+.052*sin(w*.79-.28*p.x+tm*2.7);
 }`
 sea.material=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,vertexShader:fun+`
 varying vec3 faceXYZ;varying vec3 world;
 void main(){
 faceXYZ=position;
 vec2 p=sd(position.xz);
 faceXYZ.y=shoreWave(p);
 world=(modelMatrix*vec4(faceXYZ,1.)).xyz;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(faceXYZ,1.);
 }`,fragmentShader:fun+`
 uniform sampler2D seedTex;uniform vec3 sun;uniform float fog;
 varying vec3 faceXYZ;varying vec3 world;
 float rn(vec2 p){return texture(seedTex,p/512.).r;}
 float fn(vec2 p){return rn(p)*.55+rn(p*2.)*.255+rn(p*4.21)*.13+rn(p*8.6)*.065;}
 void main(){
 vec2 p=sd(faceXYZ.xz);
 float s=p.x,d=p.y,w=d+.74*sin(s*.18+tm*.75)+1.12*sin(.065*s-.77*tm);
 float q=.36*w+tm*1.35+sin(.31*tm+.11*s)*.37;
 float a=fn(p*vec2(.44,1.18)+vec2(.13*tm,tm*.96));
 float b=fn(p*vec2(2.22,3.4)+vec2(.41,-1.3)*tm);
 float f=fn(p*vec2(5.1,11.)+vec2(.61,2.3)*tm);
 float u=fn(p*vec2(.078,.131)+vec2(-.13,.35)*tm);
 float varWave=fn(vec2(.073*s,.12*w)+vec2(.11,.033)*tm);
 float micro=rn(p*vec2(7.37,6.29)+vec2(.67,-.31)*tm);
 float sparkle=textureLod(seedTex,(p*vec2(3.63,4.85)+vec2(.041*tm,.62*tm))/512.,0.).r;
 float edge=pow(.5+.5*cos(q+(a-.54)*2.12+1.03*sin(.063*s+tm*.6)),2.6)*(1.-smoothstep(88.,148.,d));
 edge*=mix(.28,1.3,smoothstep(.32,.68,varWave));
 float shallow=1.-smoothstep(74.,108.,d+7.*(a-.46)+9.*(u-.51));
 float wash=1.-smoothstep(68.,82.,w+4.8*(a-.5)+2.9*sin(q)+1.6*sin(.72*s+.68*tm));
 float foam=smoothstep(.76,1.005,edge*(.81+u*.71)+wash*1.034+(a-.37)*.6+(b-.56)*1.21+(f-.5)*.98+1.63*(micro-.5));
 float bubbles=smoothstep(.35,.96,edge+wash*.8)*smoothstep(.49,.70,b+(a-.6)*.59+f*.16);
 vec3 ray=normalize(world-cameraPosition),N=normalize(cross(dFdx(world),dFdy(world)));
 if(dot(N,ray)>0.)N=-N;
 N=normalize(N+vec3((a-.5)*.32+(b-.5)*.41,0.,(b-.5)*.45+(f-.5)*.43));
 float glint=pow(max(0.,dot(reflect(ray,N),sun)),145.);
 float fres=pow(1.-abs(dot(N,ray)),4.);
 vec3 c=mix(vec3(.002,.018,.065),vec3(.006,.35,.372),shallow*(.90+.48*(a-.5)));
 c*=.56+.74*a+.31*(b-.4)+.12*sin(1.79*p.y+a*7.+tm);
 c+=fres*vec3(.063,.119,.174)*(.43+.72*f)+glint*1.9;
 c+=vec3(.059,.086,.104)*smoothstep(.44,.74,a*.56+f*.34+b*.24);
 c+=vec3(.44,.36,.22)*smoothstep(.64,.79,.23*a+.23*b+.54*micro)*smoothstep(68.,113.,d);
 c*=.67+.33*micro+.29*sparkle;
 c+=vec3(1.27,.99,.65)*smoothstep(.87,1.,sparkle)*smoothstep(.35,.59,a+.16*b)*smoothstep(73.,112.,d);
 c*=.83;
 c+=vec3(1.,.86,.71)*pow(max(0.,sparkle),18.)*smoothstep(74.,112.,d)*.28;
 float trace=smoothstep(.53,.83,micro+a*.21)*smoothstep(.35,.8,a)*.61*shallow;
 // Reticulated channels break up the smooth patch where swash and
 // breaking crests overlap. Both noise fields drift in the shore frame.
 float grain=textureLod(seedTex,(p*vec2(1.43,3.66)+vec2(.155,1.29)*tm)/512.,0.).r;
 float hole=smoothstep(.37,.67,.22*grain+.27*b+.31*f+.2*a);
 foam=max(foam*(.31+.69*hole),trace);
 bubbles*=.33+.67*smoothstep(.18,.55,grain);
 foam*=.86+.22*sparkle;
 c=mix(c,vec3(.81,.91,.89)*(.68+.39*f+.4*micro),min(1.,foam+.56*bubbles));
 float haze=1.-exp(-length(world-cameraPosition)*fog*.000085);
 c=mix(c,vec3(.51,.66,.76),haze);
 gl_FragColor=vec4(c,.89+.093*foam);
 }`})
 sea.renderOrder=3
}
function sand(p){
 grid(p,483,59,(u,v)=>{
 let s=mix(-600,766,u),n=v*85
 let f=noise(s/5,n/3)*.092+noise(s/14,n/6)*.043
 let col=new T.Color(0xd7b68d).lerp(new T.Color(0xeaccaa),noise(s*.44,n*.792)).lerp(new T.Color(0x9d744b),ss(55,71,n+f*21+sin(.21*s)*1.3))
 return P(s,n,beach(s,n)+f*(ss(1,14,n)-ss(14,24,n)+ss(39,49,n))).concat(col)
 },cream,'sand')
 // A moving, thinner film follows each surge up the sand.
 let film=grid(p,523,8,(u,v)=>{
 let s=mix(-559,725,u),n=63.21+8.61*v+1.32*sin(.28*s)+1.17*sin(.09*s)
 return [...P(s,n,beach(s,n)+.127),0xb29272]
 },0xad8a66,'wet')
 let fv=film.geometry.attributes.position
 const swash=Array.from({length:524},(_,i)=>{
 let s=mix(-559,725,i/523)
 return [s,63.21+1.32*sin(.28*s)+1.17*sin(.09*s),sin(s/R),cos(s/R)]
 })
 animate(film,t=>{
 for(let i=0;i<524;i++){
 let [s,n0,dx,dz]=swash[i],foot=n0+1.2*sin(t*1.31+s*.27)
 for(let j=0;j<=8;j++){
 let n=foot+8.61*j/8
 fv.setXYZ(i+524*j,CX+(R-n)*dx,beach(s,n)+.127,CZ-(R-n)*dz)
 }
 }
 fv.needsUpdate=true
 })
 // Dark wet soles and a broken lip of displaced dry sand at their toes.
 for(let i=0;i<66;i++){
 let s=r(-230,164),start=r(12,49),dx=r(-.43,.56),a=r(0,6)
 for(let n=start,j=0;n<69;n+=.65,j++){
 let x=s+(n-start)*dx+.26*sin(n*.47+a)+.102*(j%2?1:-1)
 if(abs(x-COURT)<13&&n<40)continue
 let y=beach(x,n)+.096*(ss(1,14,n)-ss(14,24,n)+ss(39,49,n))
 rock(p,n>54?0x886347:0xbe9f71,...P(x,n,y+.016),.056,.016,.134,'sand',[n>41?.116:0,dx-x/R,0])
 }
 }
 const B=COURT,cy=beach(B,28)
 let court=anchor(p,B,28,cy)
 grid(court,42,24,(u,v)=>[(u-.5)*24,.015-(v-.5)*.18+.009*noise(u*57,v*26),(v-.5)*15],0xe4c599,'sand')
 for(let i=0;i<1950;i++){
 let s=r(-12,12),n=r(-6.8,7),y=.023-.012*n
 rock(court,pick([0xd9b989,0xf3d4a6,0xe8ca96,0xb4936c]),s,y,n,r(.013,.064),r(.001,.013),r(.01,.042))
 }
 return court
}
// Stone waves, ciclovia, Avenida Atlântica and parallel streets.
const junctions=Array.from({length:15},(_,k)=>k*90-534)
const cross=s=>junctions.some(t=>abs(s-t)<7)
function pavement(p){
 let lo=-550,hi=734
 bands(p,lo,hi,-51,0,wall-.025,0xc8bba1,'tile',220)
 bands(p,lo,hi,-37,-14,wall+.031,0x37353a,'asphalt',220)
 bands(p,lo,hi,-26.9,-24.1,wall+.108,0xb89f87,'tile',220)
 bands(p,lo,hi,-14,-11.85,wall+.095,0x944d3b,'asphalt',220)
 bands(p,lo,hi,-11.85,0,wall+.111,0xe6dccc,'tile',260)
 let band=fabric(p,'tile')
 for(let j=0;j<5;j++){
 let ctr=-1.36-j*2.22
 band.grid(3974,1,(u,v)=>{
 let s=mix(lo,hi,u),a=s*.84+j*.061
 let n=ctr+.71*sin(a)+.061*sin(2*a)+(v-.5)*(.986+.068*cos(a))
 return [...P(s,n,wall+.134),0x171821]
 })
 }
 band.finish()
 bands(p,lo,hi,-.24,.04,wall+.17,0xcebca0)
 bands(p,lo,hi,.05,.054,(n,v)=>mix(3.76,wall+.17,v),0xab9272)
 for(let n of [-36.61,-27.15,-23.93,-14.28,-12])bands(p,lo,hi,n-.065,n+.065,wall+(n===-12?.128:.06),pearl,'base',210)
 for(let j=0;j<junctions.length-1;j++){
 let a=junctions[j],b=junctions[j+1]
 for(let s=a+11;s<b-9;s+=7.15){
 for(let n of [-33.68,-30.28,-20.75,-17.47,-12.95])box(p,n===-12.95?corn:pearl,...P(s,n,wall+(n===-12.95?.116:.061)),2.82,.018,.124,'base',[0,-s/R,0])
 }
 for(let k=0;k<2;k++){
 let x=k?b-8:a+8
 for(let t=-36;t<-14;t+=1.04)box(p,0xd8d8c8,...P(x,t,wall+.07),3.1,.018,.59,'base',[0,-x/R,0])
 }
 }
 for(let s of junctions){
 let g=anchor(p,s,0)
 for(let k=0;k<37;k++){
 let n=-38-5.4*k,h=max(wall+.043,inland(n)+.073),slope=n>-55?0:n<-198?.177:.072
 box(g,0x514d4c,0,h-.071,n,11.4,.13,5.55,'asphalt',[slope,0,0])
 for(let side of [-1,1])box(g,0xbdb8ab,side*7,h-.10,n,3.5,.35,5.58,'tile',[slope,0,0])
 if(k%2===1)box(g,0xe5cc8a,0,h+.018,n,.1,.016,3,'base',[slope,0,0])
 }
 }
 for(let n of [-86,-149,-214])bands(p,lo,hi,n-5.4,n+5.4,a=>inland(a)+.055,0x514d4d,'asphalt',166)
 let leaves=fabric(p,'leaf')
 for(let s=lo+3;s<hi;s+=13.7){
 if(cross(s))continue
 palm(p,leaves,...P(s,-10.36,wall+.09),r(7.5,11.7),s>-245&&s<104)
 if(rand()<.65)palm(p,leaves,...P(s+5,-25.54,wall+.09),r(8,11.4))
 }
 leaves.finish()
 for(let s=lo+6;s<hi;s+=26.1){
 if(cross(s))continue
 let g=anchor(p,s,-25.5,wall)
 cyl(g,0x414747,0,4.46,0,.088,9,.088,'iron')
 for(let k of [-1,1]){
 rod(g,slate,[0,8.96,0],[0,9.84,2.15*k],.062)
 egg(g,pearl,0,9.86,2.31*k,.18,.076,.58,'lit')
 }
 }
}


// Hotel sections. Deep balcony trays open to subdivided rooms. The service
// elevations use smaller window pairs, clothes lines, compressors and pipes.
function hotel(p,s,w,storeys,facade,index){
 let g=anchor(p,s,-44,wall),d=r(19,23),height=4.1+storeys*3.12
 g.scale.y=abs(s+110)<2?.926:1+.056*sin(index*1.29)
 let sharp=s>-220&&s<134,mid=s>-260&&s<320
 const frame=index%3?pearl:0x596875,band=index%4===0?teal:index%4===1?0xb45b36:index%4===2?0xf4cb7a:slate
 let glassCol=pick([0x355165,0x244457,0x385559,0x49586b])
 box(g,facade,0,height*.5-1.5,-d*.5-2,w,height+3,d-4,sharp?'base':'town')
 box(g,shade,0,2,-2.04,w*.97,4,4.04)
 let bays=8
 for(let j=0;j<=bays;j++){
 let x=(j/bays-.5)*(w-.5)
 box(g,facade,x,2.01,.51,.36,4.02,1.26)
 if(j<bays){
 let u=x+(w-.5)/(2*bays)
 box(g,j%4?glassCol:0xce974c,u,1.74,.085,w/bays-.33,3.39,.13,j%4===0?'lit':'base')
 box(g,frame,u,1.74,.171,.082,3.45,.112)
 box(g,band,u,3.31,1.83,w/bays,.109,2.84,'cloth',[.174,0,0])
 box(g,band,u,2.98,3.2,w/bays,.27,.089)
 if(sharp){
 box(g,0xa89778,u,.66,.33,3.2,.08,.38)
 for(let f=0;f<4;f++)add(g,'e',pick(sunshade),u-.81+.55*f,.82,.33,.15,.16,.15)
 }
 }
 }
 box(g,0x87857b,0,3.84,.43,w+.34,.29,4.9)
 let z=2.22,sections=7,step=(w-.6)/sections
 let darkWall=new T.Color(facade).multiplyScalar(.24),soffit=new T.Color(facade).multiplyScalar(.41)
 for(let l=0;l<storeys;l++){
 let y=4+l*3.12
 box(g,facade,0,y,-.83,w+.15,.203,6.44)
 let steelRail=index%3===0||index===10
 box(g,steelRail?0x59828c:facade,0,y+.51,z,w,.86,.194,steelRail?'glass':'base')
 box(g,frame,0,y+1,z,w,.076,.222,'iron')
 box(g,soffit,0,y+2.85,-.91,w,.18,3.89)
 for(let k=0;k<=sections;k++){
 let x=-w/2+.3+k*step
 if(sharp||k%2===0||k===sections){
 box(g,darkWall,x,y+1.49,-1.726,.169,3.04,4.62)
 box(g,facade,x,y+1.49,.858,.167,3.04,.59)
 if(k===0||k===sections)box(g,facade,x,y+1.49,-1.05,.211,3.04,5.89)
 }
 if(k===sections)break
 x+=step*.5
 let light=rand()<.119
 if(sharp){
 box(g,light?0xcb8852:0x222731,x,y+1.47,-3.96,step,2.96,.12,light?'lit':'base')
 box(g,light?0xffdfae:0x6a665b,x-.56,y+.48,-2.36,1.74,.31,2.07)
 if(rand()<.5)box(g,glassCol,x,y+1.49,.143,step-.19,2.77,.085,'glass')
 else box(g,glassCol,x-.96,y+1.49,.143,step*.46,2.77,.085,'glass')
 box(g,frame,x+.24,y+1.45,.25,.068,2.75,.08)
 box(g,light?0x946648:0x132333,x+.955,y+1.45,-.37,2.79,2.66,.071)
 box(g,0x142632,x-1.68,y+1.43,-.65,1.59,2.69,.052)
 if(steelRail)for(let j=0;j<5;j++)box(g,slate,x+(j-2)*.9,y+.54,2.26,.027,.91,.067)
 box(g,frame,x,y+2.64,.26,step,.08,.08)
 box(g,frame,x+1.624,y+1.455,.17,.061,2.67,.068)
 let u=r(.23,1.05)
 box(g,pick([cream,0xfffbf0,0xcab396,0xb9ad99]),x-.5*step+u/2+.095,y+1.53,.012,u,2.69,.054,'cloth')
 if(rand()<.51){
 let xx=x-.58
 box(g,0xe1d4b5,xx,y+.48,1.29,.63,.099,.65)
 box(g,0xad7952,xx,y+.79,1.03,.62,.65,.083,'wood',[-.14,0,0])
 for(let k of [-1,1])box(g,slate,xx+k*.244,y+.26,1.23,.047,.47,.443)
 cyl(g,frame,x+.37,y+.38,1.31,.045,.68,.045)
 cyl(g,pearl,x+.37,y+.76,1.31,.368,.09,.368)
 }
 if(rand()<.226)person(g,x+r(-1.29,1),y+.12,1.53,.97,pick(sunshade),pick(skins),r(-1.5,1.5))
 if(rand()<.16){
 cyl(g,0xab603a,x+1.36,y+.38,1.67,.19,.52,.19)
 foliage(g,x+1.37,y+.92,1.66,.47)
 }
 if(rand()<.126)box(g,pick(sunshade),x,y+.65,2.36,.91,.98,.085,'cloth')
 }else if(mid){
 box(g,light?0xe1ba8c:glassCol,x,y+1.38,-.14,step-.4,2.61,.3)
 if(rand()<.27)box(g,0xe8dfc5,x-1,y+1.55,.065,1.01,2.51,.063)
 }else if(k===0)box(g,glassCol,0,y+1.37,-1.4,w-.46,2.38,2.7,'town')
 }
 if(sharp)for(let k of [-1,1]){
 for(let j=0;j<4;j++){
 let x=k*(w/2+.02),b=-6-j*3.77
 box(g,glassCol,x,y+1.52,b,.095,1.51,1.46)
 box(g,frame,x+k*.053,y+1.53,b,.079,1.5,.079)
 box(g,pearl,x+k*.072,y+1.45,b,.04,.072,1.5)
 box(g,pearl,x+k*.073,y+.71,b,.163,.092,1.59)
 if(rand()<.32)box(g,0xbfbdaa,x+k*.26,y+.53,b,.49,.51,1.19)
 }
 cyl(g,0x8e8880,k*(w/2+.08),y+1.53,-d+.16,.078,3.18,.078)
 }
 }
 box(g,facade,0,height,-d*.5+1.28,w+.45,.35,d+2.99)
 box(g,0x928778,0,height+.25,-d*.5,w-.81,.19,d-1.1)
 for(let k of [-1,1]){
 box(g,facade,0,height+.63,k*d*.497-d*.5+1,w,.84,.22)
 box(g,facade,k*(w*.5-.1),height+.63,-d*.5+1,.21,.84,d)
 }
 box(g,facade,-7,height+1.61,-12,7,3.21,6,'town')
 box(g,pearl,-7,height+3.3,-12,7.5,.24,6.41)
 cyl(g,slate,-5,height+5.64,-13,.048,6.25,.048)
 for(let a=0;a<5;a++)box(g,0xb5afa6,4+a*1.85,height+.9,-13,1.5,1.4,1.93)
 for(let k=0;k<7;k++){
 let x=r(-w*.42,w*.42)
 person(g,x,.01,r(2.22,6.13),r(.89,1.08),pick([...sunshade,cream,white]),pick(skins),r(-3,3))
 }
}
function townscape(p){
 let f=0
 for(let j=0;j<junctions.length-1;j++){
 let a=junctions[j]
 for(let i=0;i<2;i++){
 let s=a+26.9+i*36.4,storeys=[9,11,9,10,10,10,9,10,11,11][(i+2*j)%10]
 if(s>574||abs(s+147.1)<1)continue
 hotel(p,s,35.76,storeys,abs(s+110)<2?0xffb480:pick(plaster),++f)
 }
 for(let n of [-108,-131,-172,-195,-234]){
 for(let k=0;k<3;k++){
 let s=a+21+k*24,x=P(s,n),h=inland(n)
 if(!inWedge(x[0],x[2],34)||s>645||s<-534||n===-108&&abs(s-28)<46||n===-131&&abs(s-28)<46)continue
 let g=anchor(p,s,n,h),H=r(12,n<-160?29:37),w=r(17,23),d=r(16.7,19.4),c=pick(plaster)
 box(g,c,0,H/2-3,0,w,H+6,d,'town')
 box(g,pearl,0,H,0,w+.7,.34,d+.7)
 for(let side of [-1,1])box(g,0xbfb098,side*w*.49,H+.5,0,.29,.91,d)
 box(g,c,-1,H+1.42,-4,5.4,2.84,4.5,'town')
 cyl(g,pick([0x215e87,0x39434b,0x5c6257]),4,H+1,1,1.43,1.96,1.43)
 if(abs(s)<246){
 for(let m=0;m<floor((H-3)/3);m++){
 box(g,pearl,0,m*3+3,d*.51,w,.15,1.2)
 if(m%3===0)box(g,0x6c7775,-3,m*3+3.6,d*.52,5,1.12,.32)
 }
 box(g,pick(sunshade),0,3,d*.51,w-1,.21,2.19,'cloth',[.26,0,0])
 }
 }
 }
 }
 // Cantagalo-inspired buildings step up the slope in terraces. Exposed
 // columns allow another floor. A concrete water box crowns some roofs.
 for(let j=0;j<19;j++)for(let k=0;k<68;k++){
 let s=-438+k*13.2+r(-1.39,1.39)+8.8*sin(j*.48)+sin(j*.27+k*.5)*3.7,n=-265-14.51*j+r(-1.74,1.74)+8*sin(k*.41)+4.83*cos(j*.31+k*.28),[x,,z]=P(s,n),y=height(x,z)
 if(!inWedge(x,z,19)||y>165||y<5||noise(s/166,n/79)<.268||Math.hypot(x-398,z-2288)<207)continue
 let g=anchor(p,s,n,y),h=r(5,12),w=r(7.6,12.2),d=r(8,12.5),c=pick([0xab5c41,0xb96342,0xe7af6d,0xe19c74,0xefcf9d,0x8fbfc2,0x32909d,0xd67453,0xdec88d,0xbd7b74])
 g.rotation.y+=r(-.218,.218)+.27*sin(k*.29+j*.21)
 box(g,c,0,h*.5-5,0,w,h+10,d,'town')
 box(g,0xbbb3a0,0,h,0,w+.5,.24,d+.39)
 if(rand()<.62){
 box(g,0x949283,2,h+.53,1,2.7,1.04,2.6)
 cyl(g,0x15528b,2,h+1.7,1,1,1.31,1)
 cyl(g,0x3379a9,2,h+2.42,1,1.11,.21,1.11)
 }
 if(rand()<.22){
 for(let t of [-1,1])cyl(g,slate,3*t,h+1.08,2,.042,2.12,.042)
 rod(g,ink,[-3,h+2,2],[3,h+2,2],.021)
 for(let i=0;i<5;i++)box(g,pick([...sunshade,pearl]),i-2,h+1.52,2,.72,.98,.083,'cloth',[.1*i,.04,0])
 }
 if(rand()<.22)for(let side of [-1,1])cyl(g,0x703725,side*(w*.5-.19),h+.8,-3,.065,1.72,.065)
 }
}


// Common dynamic batches for the traffic and the pairs of strolling cariocas.
// The rigid transform is resampled by chainage, the limbs swing from their
// own joints. Only the occupants of a moving batch need updates.
function commuters(p){
 let parts=[],actors=[],counts={},sets={},q=new T.Object3D,v=new T.Matrix4
 function start(motion){
 let actor={motion,m:new T.Object3D,phase:0};actors.push(actor)
 function item(k,c,x,y,z,w,h,d,rot=[0,0,0],hinge=0){
 let i=counts[k]||0;counts[k]=i+1
 q.position.set(x,y,z);q.scale.set(w,h,d);q.rotation.set(...rot);q.updateMatrix()
 parts.push({k,c,i,parent:actor,mat:q.matrix.clone(),hinge})
 }
 return item
 }
 function run(){
 let g=group(p)
 for(let k in counts){
 let m=new T.InstancedMesh(geos[k],mat('base'),counts[k])
 m.frustumCulled=false;m.instanceMatrix.setUsage(T.DynamicDrawUsage);sets[k]=m;g.add(m)
 }
 for(let a of parts)sets[a.k].setColorAt(a.i,new T.Color(a.c))
 let a0=new T.Matrix4
 animate(g,t=>{
 for(let actor of actors){actor.phase=actor.motion(actor.m,t);actor.m.updateMatrix()}
 for(let {k,i,parent,mat,hinge} of parts){
 if(hinge){
 let h=abs(hinge)===1?.86:1.42,f=parent.phase*hinge*.41
 a0.makeRotationX(f);a0.setPosition(0,h*(1-cos(f)),-h*sin(f))
 v.multiplyMatrices(parent.m.matrix,a0).multiply(mat)
 }else v.multiplyMatrices(parent.m.matrix,mat)
 sets[k].setMatrixAt(i,v)
 }
 for(let k in sets)sets[k].instanceMatrix.needsUpdate=true
 })
 }
 return {start,run}
}
const bstart=-93,bspeed=17.3,btime=36
function busPose(t){
 let d=mod((t-btime)*bspeed+bstart+505,1040)-505
 let s=min(84,d),n=-15.92
 if(d>84){
 let u=min(PI/2,(d-84)/12)
 s+=sin(u)*12;n-=12*(1-cos(u))
 if(d>84+6*PI){
 // Brake to rest just before the second cross street. Keep the heading
 // while boarding, then pull away gradually under the overhanging figs.
 let o=d-84-6*PI,stop=min(1,o/91.16),leave=max(0,o-136),acc=min(1,leave/63)
 n-=45.58*stop*(2-stop)+20.475*acc*acc+.65*max(0,leave-63)
 }
 }
 return [s,n]
}
function traffic(p){
 let all=commuters(p)
 // Two-tone 12 metre city buses. The glazing is divided at the offset doors.
 function bus(fun,c,hero){
 let model=hero?group(p):null
 let make=hero?((k,c,x,y,z,w,h,d,rot)=>add(model,k,c,x,y,z,w,h,d,'base',rot)):all.start(fun)
 if(hero)animate(model,t=>fun(model,t))
 let b=(...p)=>make('b',...p)
 b(c,0,.93,0,12,1.24,2.49)
 if(hero){
 box(model,0x174252,0,2.144,0,11.97,1.283,2.45,'glass')
 b(0x193848,-5.88,2.145,0,.176,1.284,2.45)
 b(0x1e3439,5.87,2.593,0,.212,.312,2.44)
 b(0xf4da8e,5.985,2.61,0,.045,.068,.73)
 b(0x2b3733,0,2.69,0,11.88,.092,2.4)
 b(0x272e36,0,1.51,0,11.85,.091,2.442)
 for(let x of [-5.38,-.79,2.32,4.16])cyl(model,0xdda63c,x,2.08,0,.032,1.32,.032,'iron')
 for(let j=0;j<11;j++)b(0x495c5c,-5.2+j,.753,1.262,.993,.056,.047)
 }else b(0x162e36,0,2.144,0,11.97,1.283,2.45)
 b(0xefeee5,0,2.91,0,12.02,.41,2.48)
 b(0xcccdc3,-1.9,3.27,0,4.7,.31,1.64)
 for(let k of [-1,1]){
 b(white,0,1.32,k*1.26,11.91,.24,.06)
 b(0x3a443f,0,.39,k*1.26,11.96,.16,.092)
 b(0x23272a,5.86*k,.47,0,.31,.22,2.53)
 b(0xfefaed,6*k,.86,.79*k,.09,.24,.5)
 b(k<0?0xed3515:0xffe7a7,6*k,1.13,-.79*k,.082,.22,.41)
 for(let j=0;j<11;j++)b(j%5?0xb4b8ac:c,5.94-j*1.18,2.14,k*1.244,.075,1.32,.065)
 for(let u of [-3.8,3.56]){
 make('c',0x17181b,u,.508,1.159*k,.515,.293,.515,[PI/2,0,0])
 make('c',0xa6a59a,u,.508,1.326*k,.318,.072,.318,[PI/2,0,0])
 }
 if(hero){
 for(let j=0;j<9;j++){
 let x=-5.33+j*1.19,h=r(2.07,2.197),skin=pick(skins),coat=pick([...sunshade,pearl])
 if(abs(x+2.4)<.41)continue
 person(model,x,h-1.54,.831*k,r(.93,1.024),coat,skin,PI/2+r(-.45,.3),{pose:j%4===0?'phone':'idle'})
 b(0x15546a,x-.212,1.617,k*.818,.118,.78,.482)
 b(0x23444a,x-.21,1.964,k*.818,.091,.17,.474)
 b(0x718487,x,2.49,k*1.24,1.13,.048,.035)
 b(0x748789,x,2.694,k*1.241,.071,.25,.032)
 }
 b(0x222628,5.91,2.19,k*1.55,.22,.51,.12)
 for(let j=0;j<3;j++)b([0xced9c7,0x217769,0x75c497][j],-5.12,.651+j*.135,1.271*k,1.65,.063,.019)
 b(0x0a694e,-4.21,.873,k*1.272,.032,.752,.034)
 for(let j=0;j<12;j++)b(0x26463b,-4.48,.702+j*.039,k*1.291,.361,.016,.035)
 for(let j=0;j<9;j++)b(j%2?0xf0f1d7:0x9cb0a6,-.87+j*.46,.65,k*1.278,.252,.065,.025)
 for(let u of [-3.8,3.56]){
 make('c',0x343639,u,.508,1.37*k,.193,.049,.193,[PI/2,0,0])
 for(let n=0;n<7;n++)make('c',0xbcc6c4,u+.139*cos(n*TAU/7),.508+.139*sin(n*TAU/7),k*1.402,.023,.061,.023,[PI/2,0,0])
 }
 b(slate,5.79,2.45,k*1.39,.32,.058,.38)
 }
 }
 for(let x of [-2.4,4.78]){
 b(0x243335,x,1.33,1.292,1.17,2.11,.062)
 b(0x93928d,x,1.33,1.332,.06,2.11,.047)
 }
 }
 function follow(m,s,n,dir=0){
 m.position.set(...P(s,n,max(wall+.066,inland(n)+.09)))
 m.rotation.set(0,-s/R+dir,(n<-198?.177:n<-57?.072:0)*sin(dir),'YXZ')
 }
 bus((m,t)=>{let [s,n]=busPose(t),[a,b]=busPose(t+.001);follow(m,s,n,n<=-27.91?PI/2:atan2(n-b,a-s))},0x07936e,true)
 for(let i=0;i<8;i++){
 let k=i%2===0?1:-1
 let a=-215+i*142
 bus((m,t)=>follow(m,mod(a+(t-btime)*k*12.2+477,1105)-477,k<0?-35.29:-22.12,k<0?PI:0),[0xeeb518,0x22a47a,0xb81928,0x00869d][i%4])
 }
 let colours=[pearl,white,0xffbd05,0xffce29,0xcd4931,0x263c56,0x747c80,0xcfcabd,0xbcbebd]
 for(let i=0;i<124;i++){
 let lane=i%5,start=floor(i/5)*46+r(-11,11),k=lane<2?1:-1,speed=(11.3+lane*.81)*k
 let item=all.start((m,t)=>{
 let s=mod(start+(t-36)*speed,1150)-491
 if(lane===4){let n=-mod(start+t*5,174)-44;follow(m,junctions[i%13]+2,n,PI/2)}
 else follow(m,s,[-19,-22.3,-28.57,-31.83][lane],k<0?PI:0)
 })
 let c=pick(colours)
 item('b',c,0,.635,0,4.45,.728,1.856)
 item('b',0x173343,-.216,1.14,0,2.69,.658,1.686)
 item('b',c,-.23,1.5,0,2.44,.139,1.72)
 item('b',0x2c4451,1.28,1.218,0,.066,.805,1.654,[0,0,.78])
 item('b',0x2a3b4a,-1.656,1.193,0,.058,.739,1.654,[0,0,-.66])
 item('b',0xe5dece,-2.243,.638,0,.052,.153,.463)
 item('b',0x28333c,2.25,.612,0,.045,.208,.774)
 for(let k of [-1,1])item('b',0x323633,2.19*k,.367,0,.13,.146,1.84)
 if(c===0xffce29)item('b',pearl,0,1.66,0,.39,.17,.45)
 for(let a of [-1,1]){
 item('b',c,-.37,1.14,a*.84,.115,.647,.054)
 item('b',c,1.28,1.218,a*.834,.074,.805,.072,[0,0,.78])
 item('b',c,-1.656,1.193,a*.834,.068,.739,.068,[0,0,-.66])
 item('b',c,1.21,1.159,a*.957,.207,.097,.197)
 item('b',0x32434e,0,.41,a*.932,4.17,.057,.036)
 item('b',0xffecbe,2.23,.722,a*.6,.11,.181,.41)
 item('b',0xb82e21,-2.23,.692,a*.6,.11,.211,.39)
 for(let b of [-1,1]){
 item('c',0x171a20,a*1.43,.321,b*.859,.334,.24,.334,[PI/2,0,0])
 item('c',0x9ba1a0,a*1.43,.321,b*.992,.186,.031,.186,[PI/2,0,0])
 }
 }
 }
 let gait=group(p),walkers=[]
 for(let i=0;i<259;i++){
 let n=r(-9.31,-.83),a=r(-478,658),k=rand()<.5?1:-1,v0=r(.93,1.46),h=r(.88,1.07),c=pick([...sunshade,pearl,pearl,slate]),skin=pick(skins)
 let crowd=person(gait,...P(a,n,wall+.13),h,c,skin,k*PI/2-a/R,{walk:v0})
 let id=crowd.count-1,M=new T.Matrix4
 crowd.getMatrixAt(id,M);walkers.push({crowd,id,a,n,k,v0,M})
 }
 let M=new T.Matrix4
 animate(gait,t=>{
 for(let {crowd,id,a,n,k,v0,M:original} of walkers){
 let s=mod(a+t*v0*k+496,1188)-496
 M.makeRotationY((a-s)/R).multiply(original).setPosition(...P(s,n,wall+.134))
 crowd.setMatrixAt(id,M);crowd.instanceMatrix.needsUpdate=true
 }
 })
 all.run()
}
function streetLife(p){
 let palms=fabric(p,'leaf')
 for(let [j,s] of junctions.entries()){
 if(j<2||j>12)continue
 let g=anchor(p,s,0)
 for(let side of [-1,1]){
 let x=side*6.46
 cyl(g,slate,x,6.4,-39,.074,4.1,.074)
 box(g,navy,x,8,-38.79,.4,.98,.41)
 for(let k=-1;k<=1;k++)cyl(g,k>0?0xef4531:k===0?0x905b18:0x0a8a57,x,8+.291*k,-38.53,.113,.084,.113,k>0?'lit':'base',[PI/2,0,0])
 for(let n=-48;n>-201;n-=18){
 let h=inland(n)
 cyl(g,0x655343,x,h+4.22,n,.15,8.44,.15,'wood')
 box(g,0x4d4747,x,h+7.4,n,1.5,.103,.143)
 for(let u of [-.6,0,.6]){
 let L=[];for(let i=0;i<=6;i++)L.push([x+u,inland(n-i*3)+7.6-.62*sin(PI*i/6),n-3*i])
 path(g,0x2c2829,L,.027)
 }
 }
 for(let n=-69;n>-242;n-=26){
 if(abs(n+86)<5||abs(n+149)<5)continue
 let x0=side*6.87,h=inland(n)
 cyl(g,bark,x0,h+2.57,n,.238,5.14,.238,'wood')
 for(let k=0;k<12;k++)foliage(g,x0+r(-2.65,2.65),h+r(4.75,6.31),n+r(-2.25,2.25),r(1.4,2.96))
 }
 }
 for(let k=0;k<27;k++){
 let n=r(-157,-40),h=max(wall+.041,inland(n)+.081)
 person(g,pick([-1,1])*r(6.93,7.9),h,n,r(.87,1.07),pick([...sunshade,white]),pick(skins),r(-.41,2.91))
 }
 }
 palms.finish()
}


function beachLife(p){
 let fabricRoofs=fabric(p,'cloth'),top=(s,n,c,radius,style,rich)=>{
 let y=beach(s,n),[x,,z]=P(s,n),a=r(0,PI),height=r(1.8,2.28)
 rod(p,pearl,[x,y-.08,z],[x,y+height,z],.025)
 let alternate=style<.78
 for(let j=0;j<12;j++){
 let col=(j%2||!alternate)?c:pearl
 fabricRoofs.grid(rich?3:1,rich?3:1,(u,v)=>{
 let th=a+(u+j)*TAU/12,w=radius*v
 return [x+w*cos(th),y+height-radius*(.12*v+.26*v*v)-.065*v*cos(TAU*u),z+w*sin(th),col]
 })
 }
 if(rich){
 cyl(p,white,x,y+height,z,.051,.16,.051)
 for(let j=0;j<12;j++){
 let th=a+j*TAU/12
 rod(p,0x9f8f7c,[x,y+height-.11,z],[x+radius*cos(th),y+height-.425*radius,z+radius*sin(th)],.008)
 }
 }
 if(style<.79){
 let angle=r(-PI,PI),rot=[0,angle,0]
 let col=pick(sunshade)
 let xx=x-1.32,zz=z+.5
 box(p,col,xx,y+.065,zz,.79,.027,1.79,'cloth',rot)
 if(style<.36){
 add(p,'e',pick(skins),xx,y+.21,zz,.211,.13,.65,'base',rot)
 add(p,'e',pick(hats),xx+.631*sin(angle),y+.24,zz+.631*cos(angle),.141,.14,.163)
 }else{
 box(p,col,x+.44,y+.32,z,.537,.057,.52,'cloth')
 box(p,col,x+.44,y+.57,z-.24,.537,.59,.051,'cloth',[-.32,0,0])
 for(let k of [-1,1])rod(p,pearl,[x+.44+k*.25,y,z+.18],[x+.44+k*.25,y+.86,z-.31],.022)
 }
 }
 }
 let places=[]
 for(let s=-388;s<695;s+=4.51){
 for(let j=0;j<4;j++){
 if(rand()<.174)continue
 let n=j*12.57+r(6,16),u=s+r(-1.5,1.5)
 if(abs(u-COURT)<14&&n>16&&n<42||abs(u-47)<13&&abs(n-33)<8)continue
 if(j===0&&abs(mod(s+126,129)-64)<6)continue
 top(u,n,pick(sunshade),r(1.09,1.58),rand(),u>-198&&u<-81)
 places.push([u,n])
 }
 }
 fabricRoofs.finish()
 for(let i=0;i<places.length;i++){
 if(rand()<.276)continue
 let [s,n]=places[i],u=s+r(.5,1.36),v=n+r(.29,.96)
 let y=beach(u,v)
 person(p,...P(u,v,y+.04),r(.69,1.04),pick([...sunshade,...skins,pearl]),pick(skins),r(-2.9,3.14))
 if(i%3===0)box(p,pick([...sunshade,white]),...P(s+1.51,n-.4,y+.31),.51,.446,.362)
 }
 for(let j=0;j<283;j++){
 let s=r(-288,665),n=r(56,69.3)
 person(p,...P(s,n,beach(s,n)+.06),r(.73,1.08),pick([...skins,...skins,...sunshade]),pick(skins),r(0,6.28))
 }
 for(let j=0;j<335;j++){
 let s=r(-262,689),n=r(73,104)
 let [x,y,z]=P(s,n,.06)
 let skin=pick(skins)
 add(p,'e',skin,x,y,z,.226,.26,.144)
 add(p,'e',skin,x,y+.28,z,.122,.14,.13)
 add(p,'e',pick(hats),x,y+.36,z,.128,.08,.14)
 }
 for(let i=0;i<14;i++){
 let g=group(p),s=r(-87,616),n=r(92,138)
 add(g,'e',pick(sunshade),0,0,0,.323,.103,1.21)
 person(g,0,.08,-.1,.903,pick([navy,teal,white]),pick(skins),PI/2)
 animate(g,t=>{
 let a=s+18*sin(.12*t+i),d=n+5*sin(.65*t+i)
 g.position.set(...P(a,d,.167+.18*sin(.36*d+t*1.35)))
 g.rotation.set(.09*sin(t+i),PI-.51*cos(t*.12+i),.15*sin(t*1.2+i))
 })
 }
 for(let s=-313;s<708;s+=149){
 let g=anchor(p,s,abs(s+164)<1?1.4:6,3.8)
 cyl(g,0xe6e0cf,0,.16,0,3.28,.32,3.28)
 cyl(g,0x236969,0,.79,0,2.19,1.18,2.19)
 cyl(g,pearl,0,1.44,0,2.55,.14,2.55)
 let c=pick([corn,0xc94427,teal])
 for(let k=0;k<11;k++){
 let a=k*TAU/11,x=cos(a),z=sin(a)
 cyl(g,pearl,x*2.09,2.26,z*2.09,.068,2.64,.068)
 cyl(g,c,x*2.97,.87,z*2.97,.266,.09,.266)
 cyl(g,slate,x*2.97,.62,z*2.97,.05,.52,.05)
 if(k%3===0)person(g,x*3.37,0,z*3.37,.95,pick(sunshade),pick(skins),-a-PI/2)
 }
 cone(g,c,0,3.97,0,3.81,1.27,3.81)
 cyl(g,pearl,0,3.38,0,3.8,.189,3.8)
 person(g,0,.31,0,1,white,pick(skins))
 for(let j=0;j<12;j++)cyl(g,0x619635,1,.16+1.44,(j-6)*.132,.055,.312,.055,'glass')
 let u=anchor(p,s-10,3,3.79)
 cyl(u,slate,0,1.36,0,.091,2.72,.091)
 for(let k of [-1,1]){
 rod(u,slate,[0,2.67,0],[k*.68,2.63,0],.061)
 cyl(u,slate,k*.71,2.58,0,.158,.131,.158)
 for(let j=0;j<7;j++)rod(u,0xc6e9ec,[k*.71,2.55,0],[k*.71+r(-.27,.27),0,r(-.24,.25)],.006,'glass')
 }
 let h=anchor(p,s+28,51,beach(s+28,51))
 for(let x of [-1,1])for(let z of [-1,1])rod(h,pearl,[x*1.4,-.22,z*1.4],[x,4.64,z],.062)
 box(h,pearl,0,2.62,0,2.73,.16,2.74)
 box(h,0xc72e21,0,4.83,0,3.31,.19,2.92,'base',[.112,0,0])
 for(let z of [-1,1])for(let y of [3.13,3.58])box(h,white,0,y,z*1.18,2.51,.066,.08)
 for(let k=0;k<9;k++)box(h,pearl,1.39+k*.151,2.57-k*.306,0,.23,.08,.72)
 person(h,.11,2.7,.2,.975,red,pick(skins))
 }
 // A bundle of closed parasols carried along the mosaic.
 let seller=group(p)
 person(seller,0,0,0,1,0xfab821,0x824429)
 for(let j=0;j<9;j++){
 let a=(j-4)*.085,x=.39+j*.024
 rod(seller,cream,[x,.56,-.11],[x,2.26,a*2.5],.017)
 cone(seller,pick(sunshade),x,2.18,a*2.31,.101,1.25,.115,'cloth',[a,0,.037*j])
 }
 animate(seller,t=>{let a=-149+63*sin((t-36)*.018)
 seller.position.set(...P(a,-3.82,wall+.127));seller.rotation.y=PI/2-a/R})
 for(let j=0;j<12;j++){
 let g=group(p),s=r(56,610),n=r(155,379)
 let [x,,z]=P(s,n)
 if(!inWedge(x,z,34)||height(x,z)>-10)continue
 add(g,'e',pearl,0,.28,0,1.93,.93,5.29)
 box(g,slate,0,.94,0,2.41,.79,3.4)
 rod(g,ink,[0,.95,0],[0,13.22,0],.069)
 for(let k of [-1,1])grid(g,5,9,(u,v)=>[.23+sin(u*PI)*.76*(1-v),1.45+(k>0?9.6:11.29)*v,k*(.15+(1-v)*4*u)],k>0?pearl:0xe5ded1,'cloth')
 animate(g,t=>{g.position.set(x+19*sin(j+t*.081),.147*sin(1.41*t+j),z+13*cos(t*.081+j));g.rotation.set(.045*sin(t+j),j+.21*sin(.24*t),.11*sin(.91*t+j))})
 }
}


const terminal=[-173,62,2595],saddle=P(171,-25.4,89),urca=[535,155,3161],sugar=[703,247,3100]
function cable(p){
 let [tx,ty,tz]=saddle
 for(let j=0;j<3;j++){
 let [x,y,z]=[terminal,urca,sugar][j],g=group(p,x,y,z)
 let c=0xc7633c
 box(g,0x8c948a,0,-9,0,27,2.55,19)
 for(let k of [-1,1])for(let m of [-1,1]){
 box(g,0xb9b4a4,k*11.62,-5,m*8,.73,9,.79)
 box(g,slate,k*11.62,-14,m*8,1.51,10,1.39)
 }
 box(g,c,0,1.14,0,29,1.16,20.6)
 for(let i=0;i<26;i++)person(g,r(-12,12),-7.7,r(-6,6),r(.87,1.05),pick([...sunshade,white]),pick(skins),r(-PI,PI))
 for(let k of [-1,1])box(g,0x717c68,k*13.4,-7.05,0,.21,1.24,16)
 }
 let g=group(p,tx,wall+.09,tz)
 g.rotation.y=.975
 let H=ty-wall-.09
 for(let k of [-1,1]){
 for(let d of [-1,1])rod(g,0x505756,[d*1,0,k*3.4],[d*.83,H-.79,k*1.45],.196,'iron')
 for(let i=0;i<17;i++){
 let h=i*H/17
 for(let d of [-1,1])rod(g,0x989384,[k*.94,h,d*(3.4-i*.114)],[k*.94,h+H/17,-d*(3.4-(i+1)*.114)],.094)
 box(g,slate,0,h,k*(3.4-i*.114),2.33,.183,.281)
 }
 }
 box(g,0xd55c34,0,H-.62,0,15.33,.71,3.71)
 for(let k of [-1,1])for(let d of [-1,1])rod(g,slate,[k*.95,H-7.2,d*1.84],[k*3,H-.7,d*1.45],.14)
 for(let k of [-1,1])for(let j=-4;j<=4;j++)cyl(g,0x252f32,5.12*k,H-.149,.457*j,.246,.41,.246,'iron',[0,0,PI/2])
 const span=(a,b,t,slack)=>[mix(a[0],b[0],t),mix(a[1],b[1],t)-slack*4*t*(1-t),mix(a[2],b[2],t)]
 const track=(j,u)=>j===0?(u<.222?span(terminal,saddle,u/.222,3.9):span(saddle,urca,(u-.222)/.778,13)):
 span(urca,sugar,u,7.2)
 for(let j of [0,1])for(let side of [-1,1]){
 let off=j?[-.316,-.948]:[-.56,.83]
 function pos(u,b=0){
 let q=track(j,cl(u));q[0]+=(5.14*side+b)*off[0];q[2]+=(5.14*side+b)*off[1];return q
 }
 for(let k of [-1,0,1]){
 let pts=Array.from({length:107},(_,i)=>pos(i/106,k*.327))
 if(j===0)pts.splice(24,0,pos(.222,k*.327))
 path(p,k===0?0x202629:0x343636,pts,k===0?.097:.057,'iron')
 if(k===0){
 // Preserve fractional coverage of the centre wire against bright sky.
 // The 3D cable bundle still carries the carriage at close range.
 let wire=new T.BufferGeometry().setFromPoints(pts.map(v=>V(...v)))
 let stroke=new T.Line(wire,new T.LineBasicMaterial({color:0x28323b,transparent:true,opacity:.49,depthWrite:false}))
 stroke.renderOrder=1;p.add(stroke)
 }
 }
 let hanger=group(p),bogie=group(hanger),cab=group(hanger,0,-4.21,0)
 for(let k of [-1,1]){
 box(bogie,slate,k*.402,-.11,0,.142,.26,2.76)
 for(let i=-3;i<=3;i++)cyl(bogie,0xa5a499,k*.32,.105,i*.379,.16,.15,.16,'iron',[0,0,PI/2])
 rod(cab,0x2d353a,[k*1.39,1.19,0],[k*.39,4.1,0],.106,'iron')
 rod(cab,slate,[k*.16,4.06,0],[k*.16,1.24,1.84*k],.121)
 }
 for(let k of [-1,1]){
 cyl(cab,k<0?0xcf2911:0xfab133,0,k*1.132,0,2.12,.332,2.87)
 cyl(cab,pearl,0,k*1.302,0,2.127,.048,2.874)
 cyl(cab,0x273a3b,0,k*.97,0,2.139,.107,2.9)
 }
 cyl(cab,0x40647d,0,0,0,2.06,1.98,2.82,'glass')
 for(let i=0;i<12;i++){
 let a=TAU*i/12,b=a+TAU/12
 let A=[2.08*sin(a),-.573,2.837*cos(a)],B=[2.08*sin(b),-.573,2.837*cos(b)]
 cyl(cab,0x2d3c45,A[0],0,A[2],.045,2.05,.045)
 rod(cab,0xe35128,A,B,.086)
 }
 for(let m=-1;m<=1;m++)for(let k=-2;k<=2;k++){
 if(abs(m)+abs(k)>2.99)continue
 person(cab,m*1.16+r(-.16,.16),-1,k*.96+r(-.19,.19),r(.85,1.036),pick([...sunshade,white]),pick(skins),atan2(m,k))
 }
 animate(hanger,t=>{
 let a=(t-39.29)*(j?.057:.0195)+Math.asin(-.556)
 let u=.5+.5*sin(a)*side,q=pos(u),p1=pos(u-.006),p2=pos(u+.006)
 hanger.position.set(...q)
 hanger.rotation.y=atan2(p2[0]-p1[0],p2[2]-p1[2])
 bogie.rotation.x=-atan2(p2[1]-p1[1],Math.hypot(p2[0]-p1[0],p2[2]-p1[2]))
 let f=(u-.222)*112*side
 cab.rotation.z=.024*sin(t*1.71+j)+(j?0:.127*sin(f*5)*exp(-abs(f)*.99))
 cab.rotation.x=.013*sin(t*1.13+side)
 })
 }
}


// A roof laundry above a mixed-use block. There are four machines on one
// supply riser, a folding bench, the wash terrace, and the rail facing the bay.
function laundry(p){
 let room=group(p,...L0),g=local(room,0,0,0,147)
 box(room,0xcd8a6a,0,-21,0,14,42,18,'town')
 box(room,0xe5dbbd,0,-.152,0,14.3,.31,18.34)
 for(let k of [-1,1]){
 box(room,0xd3cab5,k*3.39,1.68,-.39,.25,3.36,7.67,'tile')
 box(room,teal,k*3.21,1.13,-.39,.17,.099,7.61,'tile')
 box(room,0x265553,k*3.17,.07,-.39,.13,.146,7.63)
 box(room,0x558985,2.37*k,.48,3.36,1.94,.96,.25,'tile')
 box(room,0x845132,2.37*k,.983,3.36,2.08,.081,.4,'wood')
 box(room,pearl,3.29*k,1.92,3.4,.21,2.75,.21)
 }
 box(room,0xd0c6af,0,1.68,-4.2,6.9,3.36,.17)
 box(room,0xeae4cd,0,3.39,-.39,7.13,.18,8.47)
 box(room,0xd8d1b8,0,2.98,3.42,6.91,.47,.36)
 box(room,0x714633,0,2.71,3.36,6.73,.161,.33,'wood')
 box(g,0xa4c3bc,0,.007,-.31,6.42,.036,7.56,'tile')
 for(let j=0;j<3;j++){
 box(g,0x92a5a5,0,3.21,j*2.49-2.55,1.67,.093,.41)
 box(g,0xffefcf,0,3.14,j*2.49-2.55,1.53,.053,.32,'lit')
 }
 // Curled edges and the ribbed seams throw shadows on the back wall.
 let blind=group(g,0,2.66,3.46)
 for(let j=0;j<47;j++)box(blind,j%4===0?0xa54e28:0xd59358,0,-j*.024,0,5.83,.023,.031,'wood')
 for(let i of [-1,1])box(blind,0x835739,i*2.55,-.55,.022,.018,1.14,.013)
 cyl(blind,0x6c432e,0,-1.134,0,.045,5.88,.045,'wood',[0,0,PI/2])
 animate(blind,t=>{let a=ss(0,.78,t-operatedAt[3])
 blind.scale.y=operated[3]?mix(.76,.047,a):mix(.047,.76,a)
 })
 // Copper feeds, flexible lines, isolation valves.
 for(let j of [0,1]){
 rod(g,0x8a573f,[3.11,1.41+j*.16,-3.68],[3.11,1.41+j*.16,2.94],.029,'iron')
 for(let i=0;i<4;i++){
 let z=-1.86+1.13*i+j*.23
 path(g,0x8c8170,[[3.11,1.41+j*.16,z],[3,1.4,z],[2.95,1.32,z],[2.98,1.14,z]],.026,'iron')
 cyl(g,j?red:0x147592,2.98,1.45,z,.056,.041,.056,'base',[0,0,PI/2])
 }
 }
 for(let i=0;i<4;i++){
 let g0=group(g,2.56,.037,-1.87+1.13*i),col=i===2?0xc9d4ca:0xe7e2d4
 g0.rotation.y=-PI/2
 box(g0,0x333b3b,0,.092,0,.941,.184,.891)
 box(g0,col,0,.66,0,1.049,1.08,1.08,'iron')
 box(g0,0x127776,0,1.068,.547,1.046,.201,.042)
 box(g0,navy,.23,1.076,.572,.38,.123,.026)
 for(let k=0;k<5;k++)box(g0,k===i?0xf9e053:0x698078,.1+.059*k,1.088,.595,.022,.029,.017,k===i?'lit':'base')
 for(let k=0;k<2;k++){
 cyl(g0,pearl,-.367+.18*k,1.078,.61,.074,.064,.074,'iron',[PI/2,0,0])
 box(g0,navy,-.367+.18*k,1.114,.644,.011,.056,.014)
 }
 for(let [z,r0,color] of [[.556,.395,slate],[.591,.365,pearl],[.616,.334,0x192b34]]){
 let d=new T.CylinderGeometry(r0,r0,.061,48);d.rotateX(PI/2)
 mesh(g0,d,color,'iron',0,.565,z)
 }
 add(g0,'t',0x99a6a8,0,.565,.662,.331,.331,.33,'iron')
 let wheel=group(g0,0,.56,.654)
 for(let j=0;j<13;j++){
 let a=TAU*j/13,c=pick([0x468081,0xba5344,0xbd9f72,pearl,white])
 if(!j)wheel.userData.fold=fabric(wheel,'cloth')
 wheel.userData.fold.grid(12,11,(u,v)=>{
 let b=a+(u-.5)*(.71+.208*cos(4*j+i))+.171*sin((5+i)*v+j+i)+.071*i*v
 let d=.042+.241*v+.028*sin(9*b+2*j+v*5)
 let h=.021+.012*sin((23-3*i)*u+3*v+j)+.007*cos(14*v+u+j)
 return [d*sin(b)+.077*cos(4*i)*(1-v),d*cos(b)+.103*sin(4*i)*(1-v),h+(j%3)*.007,u<.09?0xbdb8a9:c]
 })
 }
 wheel.userData.fold.finish();delete wheel.userData.fold
 animate(wheel,t=>wheel.rotation.z=(i%2?1:-1)*((3.69-.38*i)*t+i+.58*sin(t*.71+i*2)))
 for(let j=0;j<12;j++){
 let a=j*TAU/12,u=.374*cos(a),v=.565+.374*sin(a)
 cyl(g0,slate,u,v,.608,.009,.016,.009,'iron',[PI/2,0,0])
 box(g0,ink,u,v,.617,.012,.0016,.001,'base',[0,0,j])
 }
 for(let j=0;j<29;j++){
 let a=-2.46+j*.013
 add(g0,'e',j%3?0x9c5838:0x582b19,.349*cos(a),.565+.351*sin(a),.666,.004+.004*sin(a*57),.003+.0017*cos(a*59),.003)
 }
 egg(g0,0x295567,0,.564,.668,.323,.325,.067,'glass')
 box(g0,0xb9bfbc,.363,.581,.731,.067,.27,.073,'iron')
 for(let j=0;j<44;j++){
 let a=r(.006,.022),x=r(-.24,.24),y=sqrt(.27*.27-x*x)
 let h=.57-y+r(-.018,.051)
 egg(g0,0xe6fff5,x,h,.706,a,a,a,'glass')
 add(g0,'e',0xe7fafb,x-.33*a,h+.42*a,.708+.78*a,.134*a,.071*a,.13*a,'lit')
 }
 }
 box(g,0x865038,-2.66,.878,.07,1.04,.091,5.84,'wood')
 for(let i=-2;i<=2;i++)box(g,0x257376,-2.74,.436,i*1.11,.84,.807,1.07,'tile')
 for(let i=0;i<3;i++)box(g,0x925739,-2.97,1.72+i*.52,-.61,.62,.075,4.97,'wood')
 for(let i=0;i<29;i++){
 let y=1.77+floor(i/10)*.52,z=-2.79+.49*(i%10)
 let c=pick([0x3d9094,0xf5e4bf,0xeea538,0xcd5745,0xaebc66])
 cyl(g,c,-2.89,y+.136,z,.097,.272,.097)
 cyl(g,white,-2.89,y+.301,z,.055,.074,.055)
 cyl(g,pearl,-2.89,y+.151,z,.098,.086,.098)
 }
 for(let i=0;i<3;i++)for(let j=0;j<4;j++){
 let c=pick([pearl,0xc55948,0x419498,0x286478,0xf1bb68])
 box(g,c,-2.55,.971+j*.081,-1.95+i*.79,.54,.079,.697,'cloth')
 cyl(g,c,-2.277,.971+j*.081,-1.95+i*.79,.039,.698,.039,'cloth',[PI/2,0,0])
 }
 // Bench and a rolling wire hamper.
 box(g,0x9f623e,-1.98,.49,2.78,1.09,.072,.43,'wood')
 for(let i of [-1,1])box(g,0x6c4939,-1.98+i*.43,.26,2.78,.072,.486,.395,'wood')
 for(let k=0;k<4;k++){
 let z=2.31+k*.19
 box(g,slate,.72,.356,z,.017,.61,.014)
 box(g,slate,1.31,.356,z,.017,.61,.014)
 }
 for(let i=0;i<7;i++){
 let y=.18+.073*i
 for(let k of [-1,1]){
 box(g,0x527f80,1.015+.29*k,y,2.593,.022,.031,.612)
 box(g,0x527f80,1.015,y,2.593+.29*k,.581,.031,.022)
 }
 }
 for(let i=0;i<15;i++)add(g,'e',pick([cream,white,0x19727a]),r(.9,1.11),r(.32,.69),r(2.51,2.71),.21,.117,.143,'cloth')
 for(let k of [-1,1])for(let j of [-1,1])cyl(g,navy,1.012+k*.24,.115,2.59+j*.24,.079,.044,.079,'base',[0,0,PI/2])
 let terrace=group(room,0,0,5.61)
 for(let k of [-1,1])cyl(terrace,0x627268,k*4.51,1.28,0,.043,2.61,.043)
 rod(terrace,0x464131,[-4.51,2.49,0],[4.51,2.49,0],.011)
 for(let j=0;j<4;j++){
 let w=[.73,2.76,.89,.71][j],l=[1.12,1.95,.82,1.13][j],x=[-3.06,-.98,1.22,2.31][j]
 let sheet=grid(terrace,31,25,(u,v)=>[x+(u-.5)*w,2.49-v*l,.002,j===1?u<.052||u>.95?0xd9bd91:0xf9f3e0:[teal,pearl,0xd7a739,0xc14436][j]],white,'cloth')
 let pos=sheet.geometry.attributes.position
 for(let k of [-1,1]){
 let peg=group(terrace,x+k*(w*.5-.03),2.48,0)
 for(let d of [-1,1])box(peg,0xdcb173,0,.003,d*.011,.023,.096,.013,'wood',[.153*d,0,0])
 for(let n=0;n<6;n++)add(peg,'t',0x5a5145,-.006+.0024*n,.017,0,.0071,.0071,.009,'iron',[0,PI/2,0])
 }
 animate(sheet,t=>{
 for(let i=0;i<pos.count;i++){
 let a=(i%32)/31,b=floor(i/32)/25,u=t*1.61+j*.43-2*b
 let gust=sin(u)*.5+.5
 pos.setZ(i,(.075*sin(33*a+u)+(.3+.49*gust)*sin(PI*b*.76)*(.5+.5*sin(PI*a))+.109*sin(19*a+3*u)*b)*ss(0,.09,b))
 pos.setY(i,2.49-l*b+.18*b*gust+.029*b*sin(23*a+4*u))
 }
 pos.needsUpdate=true;sheet.geometry.computeVertexNormals()
 },250)
 }
 // Fold and stack a towel while the dryers turn.
 if(typeof figure==='function'){
 let worker=player(g,-1.57,.75,-PI/2,0x1e8d91,0xb67249,0x291916,0x17364c)
 // The far hem stays on the worktop. Both hands carry the close corners.
 let towel=grid(g,20,24,(u,v,i,j)=>[-2.569+.512*u,.94,.75+.644*(v-.5),j===2||j===22?0xb24025:0xf3c488],pearl,'cloth')
 let vp=towel.geometry.attributes.position
 animate(worker.root,t=>{
 let lift=.5+.5*sin(2.2*t),a=1.364*lift
 let reach=.743-.256*cos(a),rise=.944+.256*sin(a)
 for(let i=0;i<vp.count;i++){
 let u=(i%21)/20,v=floor(i/21)/24,d=.512*max(0,u-.5)
 let z=.75+.644*(v-.5),sag=sin(PI*v)*d*lift*.268
 let y=.944+d*sin(a)-sag+.009*sin(v*31+u*12)+.008*sin(PI*u)
 vp.setXYZ(i,-2.569+.512*min(u,.5)+d*cos(a),y,z)
 }
 vp.needsUpdate=true;towel.geometry.computeVertexNormals()
 for(let k of [-1,1]){
 worker.arm(k,[k*.299,1.135+.151*lift,.262+.086*lift],[k*.275,rise+.014,reach])
 worker.leg(k,[k*.138,.48,.07],[k*.151,.019,.104*k])
 }
 worker.head.rotation.x=.13+.17*lift
 },63)
 }
}


// The recreation deck behind the avenue and the neighbour's open window.
const pitch=[-220,51,2643],L0=[-243,48.6,2640],offset=(pt,x,y,z)=>[pt[0]+x,pt[1]+y,pt[2]+z]
const ballRoof=(...a)=>offset(pitch,...a),washLook=(...a)=>offset(L0,...a)
function futsal(p){
 let deck=group(p,...pitch),g=local(deck,0,0,0,471)
 box(deck,0xc8a982,0,-23,0,29,46,17,'town')
 box(deck,0x8d9692,0,-.18,0,29.41,.37,17.48)
 box(deck,0x2a796d,0,.017,0,24.7,.037,12.2)
 for(let k of [-1,1]){
 box(g,pearl,0,.051,5.82*k,23.53,.024,.094)
 box(g,pearl,k*11.67,.051,0,.087,.028,11.73)
 box(deck,pearl,0,.48,8.47*k,29.3,.97,.22)
 box(deck,pearl,k*14.43,.48,0,.22,.97,17.09)
 for(let j=-1;j<=1;j+=2){
 box(g,pearl,k*9.47,.061,3.4*j,4.57,.021,.074)
 rod(g,pearl,[k*11.38,0,j*1.61],[k*11.38,2.03,j*1.61],.044)
 }
 rod(g,pearl,[k*11.38,2.03,-1.61],[k*11.38,2.03,1.61],.045)
 box(g,pearl,k*7.23,.051,0,.084,.022,6.88)
 }
 box(g,pearl,0,.051,0,.091,.017,11.64)
 for(let k=0;k<51;k++){
 let a=k*TAU/51,b=(k+1)*TAU/51
 rod(g,pearl,[2.11*sin(a),.061,2.11*cos(a)],[2.11*sin(b),.061,2.11*cos(b)],.033)
 }
 let goal=group(g,12.33,0,0)
 let event=t=>mod(t-36,8)-2.146
 movingNet(goal,3.65,12,event,false)
 let leather=panelBall(g,.111,true)
 animate(leather,t=>{
 let d=event(t)
 let x=d<0?max(.94,12.33+15.5*d):d<.082?12.33+.675*ss(0,.082,d):12.955-min(11.98,8.1*(d-.082))
 let y=d<0?.29+1.16*ss(-.79,0,d)+.55*max(0,sin(cl(-d/.74)*PI)):d<.64?max(.186,1.45+.41*d-4.9*d*d):.174+.32*abs(sin(9*(d-.64)))*exp(-3*(d-.64))
 leather.position.set(x,y,d<0?.31*max(0,1-(d+.74)/.74):-.25*min(d,2.3))
 leather.rotation.z=12*t
 })
 let wall=group(deck,17.22,0,-.3)
 box(wall,0xc48b67,2,-19,0,8,38,12.2,'town')
 box(wall,0xab5d43,3.78,2.34,0,4.42,4.62,12.2,'brick')
 for(let k of [-1,1])box(wall,0xc9835c,-.65,2.35,3.8*k,3.51,4.68,4.66,'brick')
 box(wall,0xd3895f,-.65,.546,0,3.57,1.06,3.19,'brick')
 box(wall,pearl,-2.42,1.1,0,.69,.13,3.31)
 box(wall,pearl,1.71,4.72,0,9.168,.32,12.7)
 box(wall,0xc6835c,-.65,3.973,0,3.59,1.466,3.19,'brick')
 box(wall,0x318f87,-2.72,3.04,0,1.93,.13,3.49,'cloth',[0,0,.23])
 for(let k of [-1,1]){
 cyl(wall,0x28578b,1,5.61,k*3.23,1.05,1.5,1.05)
 cyl(wall,0x3174a4,1,6.37,k*3.23,1.16,.12,1.16)
 for(let j=0;j<4;j++)cyl(wall,0x884733,-2.21+.095*j,5.5,5.69*k,.027,1.49,.027,'iron')
 }
 let observer=group(wall,-1.87,0,0)
 let neighbour=figure(observer,0,.008,0,{scale:1.083,shirt:0xeab324,skin:0xa46749,hair:0x412713,hairStyle:'bun',pants:0x387478,yaw:-PI/2})
 for(let i of [-1,1]){
 neighbour.arm(i,[i*.293,1.16,.14],[i*.291,1.09,.497])
 box(wall,0x257e70,-2.51,2.01,1.87*i,.11,1.93,.86,'wood')
 for(let j=0;j<16;j++)box(wall,0x4c9792,-2.592,1.23+.102*j,1.87*i,.119,.048,.75,'wood',[0,0,.26])
 cyl(wall,0xaa5435,-2.49,1.25,1.13*i,.142,.206,.142)
 for(let j=0;j<7;j++)add(wall,'e',greens[j],-2.49+.074*sin(j),1.44+.077*sin(j*3),1.11*i+.084*cos(j),.059,.17,.041,'leaf',[.23*sin(j),0,.63*sin(4*j)])
 }
 for(let i=0;i<3;i++){
 box(wall,0x6f614a,1.47,1.43+i*.43,0,.39,.057,2.62,'wood')
 for(let k=0;k<7;k++)cyl(wall,[cream,teal,red][(i+k)%3],1.36,1.59+i*.43,k*.326-.88,.089,.238,.089)
 }
 animate(observer,t=>{
 let d=event(t),f=ss(-.05,.31,d)-ss(2.85,4.01,d)
 // Lean over the sill from the hip. Solve the hand locations back into
 // the rig so the palms stay on the stone while the torso tips forward.
 let a=.34*f,c=cos(a),s=sin(a)
 observer.rotation.z=a
 observer.position.set(-1.91+.97*s-.349*f,.97*(1-c),0)
 let dx=-2.497-.156*f-observer.position.x,dy=1.236-observer.position.y
 for(let k of [-1,1])neighbour.arm(k,[k*.297,1.239,.164],[k*.272,(c*dy-s*dx-.008)/1.083,(-c*dx-s*dy)/1.083])
 neighbour.head.rotation.y=-.22*f
 })
 let keeper=player(g,10.58,-2.43,-PI/2,0x104c94,0x77432e,0x221812,0x162d49,1.056)
 animate(keeper.root,t=>{
 let d=event(t),a=ss(-.481,.047,d)-ss(.37,1.47,d)
 keeper.root.position.set(10.82-.44*a,.087+.154*a+.076*sin(a*PI),-2.36+1.19*a)
 keeper.root.rotation.set(.164*a,-1.41,-.64*a,'YXZ')
 keeper.head.rotation.y=.57*a
 for(let k of [-1,1]){
 keeper.arm(k,[k*(.213+.24*a),1.13+.135*a,.192+.083*a],[k*(.244+.395*a),.91+.52*a,.332+.157*a])
 keeper.leg(k,[k*(.154+.032*a),.465-.035*k*a,.127+.036*a],[k*(.17+.06*a),.026+.068*a,-.02-.03*a])
 }
 })
 let V0=[[0,.17,.67],[-4.7,.15,2.51],[-2.11,.15,-4.56],[-10.4,.15,1]]
 for(let [i,b] of V0.entries()){
 let g=group(deck,...b)
 person(g,0,-.09,0,1,i%2?0x2763bd:0xfec239,pick(skins),PI/2,{style:'shorts',pose:'idle'})
 animate(g,t=>{let d=event(t);g.position.x=b[0]+(i?.51*sin(.97*t+i):.513*sin(.74*d));g.rotation.z=.08*cos(t*3+i)})
 }
}
const birdAim=[-251.76,height(-250.73,2621.61)+19.07,2628.23]
function birds(p){
 // Macaw, toucan and gliding frigatebirds.
 let leaves=fabric(p,'leaf')
 for(let j=0;j<6;j++){
 let x=-252+j*1.27,z=2621+j*.61,y=height(x,z)
 let tip=palm(p,leaves,x,y,z,16+j*.3,true)
 let k=j%2
 if(j<2){x=birdAim[0]+(j-.5)*.823;z=birdAim[2]+.306*(.5-j)}
 let g=group(p,x,j<2?birdAim[1]-.163+.086*j:y+16+j*.3+.22,z)
 let to=g.position.clone().add(V(0,-.028,0)).toArray()
 let stem=tip.map((v,i)=>mix(v,to[i],.76))
 stem[1]+=.23
 path(p,bark,[tip,stem,to],.041,'wood')
 rod(p,0x845138,[x-.264,to[1],z+.058],[x+.264,to[1],z-.058],.039,'wood')
 if(j<2)for(let i=0;i<15;i++){
 let blade=stem.map((v,h)=>mix(v,to[h],i/26))
 add(p,'e',greens[i%8],blade[0]+.17*sin(6*i),blade[1]-.167,blade[2]+.22*cos(2*i),.088,.334,.045,'leaf',[.47,.24*i,.86*sin(i)])
 }
 for(let i of [-1,1]){
 rod(g,0x352f30,[i*.063,.116,.029],[i*.051,.006,.031],.019)
 for(let n=-1;n<2;n++)rod(g,0x514543,[i*.051,.023,.031],[i*.051+.024*n,-.026,.061],.007)
 }
 if(j===1||j===0)for(let b of [-1,1]){
 egg(g,pearl,.093*b,.342,.11,.036,.071,.064)
 egg(g,k?0x2a2825:0x11849a,.118*b,.378,.115,.017,.016,.019)
 for(let i=0;i<6;i++){
 let a=i*.017
 egg(g,k?(i<3?0x205dae:0xd8aa18):0x2e3439,b*(.145-.002*i),.106-a,-.087+.022*i,.019,.131,.034,'base',[.59,-.102*b,.05])
 }
 }
 if(k){
 egg(g,0xdbc199,0,.348,.182,.059,.072,.077)
 egg(g,0x2f2820,0,.323,.237,.048,.051,.035)
 }else egg(g,ink,0,.34,.391,.042,.041,.033)
 g.rotation.y=k?-.735:.922
 egg(g,k?red:ink,0,.14,0,.126,.223,.134)
 egg(g,k?red:ink,0,.334,.045,.121,.128,.132)
 egg(g,k?0xeab131:pearl,0,.21,.119,.091,.131,.055)
 egg(g,k?ink:corn,0,.34,.227,.044,.058,k?.069:.183)
 for(let l of [-1,1]){
 egg(g,pearl,l*.093,.371,.093,.035,.041,.039)
 egg(g,ink,l*.114,.374,.11,.019,.022,.023)
 egg(g,k?0x156db0:ink,l*.126,.131,-.021,.043,.156,.115)
 }
 egg(g,k?0x2354a5:ink,0,-.154,-.176,.046,.241,.08,'base',[.49,0,0])
 for(let d of [-1,1]){
 for(let h=0;h<5;h++){
 add(g,'e',k?(h<3?0x226eb0:0xf4aa27):0x223043,d*(.158-.007*h),.107-.011*h,-.013-.027*h,.017,.142,.023,'base',[.67,.21*d,.107*d])
 }
 egg(g,ink,d*.13,.372,.116,.014,.019,.021)
 egg(g,white,d*.141,.381,.119,.004,.005,.005)
 add(g,'e',k?0x1c689d:0x233345,.029*d,-.137,-.163,.028,.21,.035,'base',[.71,.147*d,.23*d])
 }
 if(!k){
 egg(g,0xeca91e,0,.351,.254,.058,.069,.177)
 egg(g,ink,0,.321,.399,.049,.053,.047)
 }
 }
 leaves.finish()
 for(let i=0;i<19;i++){
 let g=group(p),x=r(-310,503),z=r(2410,3150),y=r(59,185)
 add(g,'e',0x1f2020,0,0,0,.096,.077,.38)
 for(let k of [-1,1]){
 rod(g,ink,[0,0,.1],[.56*k,.18,.2],.059)
 rod(g,ink,[.56*k,.18,.2],[k*1.14,.05,-.01],.039)
 rod(g,ink,[0,0,-.15],[k*.144,0,-.55],.04)
 }
 animate(g,t=>{let a=t*.161+i;g.position.set(x+67*cos(a),y+6*sin(.44*t+i),z+46*sin(a));g.rotation.set(0,-a,.3+.25*sin(.56*t+i))})
 }
}

const COURT=-57,vy=beach(COURT,28)

// Local ballistics in a 16 x 8 m beach court. Contact times are shared by
// the ball, rigs, tape deformation, spray, shadow, and the camera path.
const beat=t=>mod(t-36,9.55)
function play(t){
 let marks=[[0,-8.3,1.43,.39],[.61,-8.35,2.48,.32],[1.49,0,2.509,1.92],[2.12,4.48,.636,3.43],[3.46,1.13,2.797,.41],[4.29,-5.72,.154,-2.12],[4.81,-6.52,.157,-2.4],[5.07,-6.78,.16,-2.57],[5.62,-7.01,.166,-2.62],[7.64,-8.57,.152,-.04],[8.83,-8.4,1.43,.39],[9.55,-8.3,1.43,.39]]
 let i=1;while(i<marks.length-1&&t>marks[i][0])i++
 let a=marks[i-1],b=marks[i],d=b[0]-a[0],u=cl((t-a[0])/d),f=i>7?ss(0,1,u):u
 return [mix(a[1],b[1],f),mix(a[2],b[2],f)+(i<8?4.905*d*d*u*(1-u):0),mix(a[3],b[3],f)]
}
function panelBall(p,size,football=false){
 let g=group(p)
 let shell=fabric(g,'base')
 if(football){
 mesh(g,new T.SphereGeometry(size,32,24),white,'base')
 const phi=(1+sqrt(5))*.5
 for(let k of [-1,1])for(let l of [-1,1])for(let v of [[0,k,l*phi],[k,l*phi,0],[l*phi,0,k]]){
 let D=V(...v).normalize(),X=V(0,1,0).cross(D).normalize(),Q=D.clone().cross(X).normalize()
 shell.grid(20,4,(u,v)=>{
 let a=u*TAU,x=PI/5,t=.352*v*cos(x)/cos(mod(a,2*x)-x)
 return [...D.clone().addScaledVector(X,t*cos(a)).addScaledVector(Q,t*sin(a)).normalize().multiplyScalar(size+.0014).toArray(),0x142332]
 })
 }
 shell.finish()
 return g
 }
 for(let j=0;j<6;j++){
 let c=[corn,0x0c579a,white,corn,0x0b75c9,white][j]
 shell.grid(12,24,(u,v)=>{
 let a=(j+u)*TAU/6+.69*cos(v*PI),r=size*sin(PI*v)
 return [r*sin(a),size*cos(v*PI),r*cos(a),c]
 })
 }
 shell.finish()
 return g
}
function movingNet(p,top,width,event,sport){
 let field=fabric(p,'base'),bot=sport?top-1:0,N=sport?86:62
 for(let i=0;i<=N;i++){
 let z=width*(i/N-.5)
 field.grid(1,7,(u,v)=>[0,mix(bot,top,v),z+(u-.5)*.012,0x24252b])
 }
 for(let i=0;i<=10;i++){
 let y=mix(bot,top,i/10)
 field.grid(65,1,(u,v)=>[0,y+(v-.5)*(i===10?.076:i===0?.048:.013),width*(u-.5),i===10||i===0?corn:shade])
 }
 let net=field.finish(),q=net.geometry.attributes.position
 animate(net,t=>{
 let dt=event(t),f=dt<-.044?0:dt<.081?ss(-.044,.081,dt):cos((dt-.081)*21)*exp(-5.6*(dt-.081))
 let h=sport?2.43:1.45,z=sport?1.92:0
 for(let i=0;i<q.count;i++){
 let v=q.getY(i)-h,w=q.getZ(i)-z
 q.setX(i,(sport?.31:.72)*f*exp(-.91*w*w-1.62*v*v))
 }
 q.needsUpdate=true
 },430)
 for(let k of [-1,1]){
 cyl(p,slate,0,top*.5,k*width*.5,.047,top+.24,.047)
 if(sport){
 cyl(p,0x1267c7,0,1.03,k*width*.5,.103,2.09,.103)
 cyl(p,corn,0,1.97,k*width*.5,.111,.115,.111)
 for(let i=0;i<8;i++)cyl(p,i%2?red:pearl,0,top+.1*i,k*4,.011,.1,.011)
 }
 }
}
function sandBurst(p,x,z,t0,dx,dz,amount){
 let g=group(p)
 let ar=[],m=new T.InstancedMesh(geos.p,mat('base'),amount),o=new T.Object3D
 g.add(m);m.frustumCulled=false
 for(let i=0;i<amount;i++){
 ar.push([rand()*.173,r(-1.7,1.7)+dx,r(1.22,3.63),r(-1.7,1.7)+dz,r(.003,.019)])
 m.setColorAt(i,new T.Color(pick([0xa27442,0xe4bb80,pearl,0xd0a062])))
 }
 animate(g,t=>{
 let dt=beat(t)-t0
 m.visible=dt>=0&&dt<1.1
 if(!m.visible)return
 ar.forEach(([delay,vx,vy,vz,sz],i)=>{
 let d=max(0,dt-delay),h=d*(vy-4.905*d)
 o.position.set(x+d*vx,.03-.012*z+max(0,h),z+d*vz)
 o.scale.setScalar(h>0?sz:.0001)
 o.updateMatrix();m.setMatrixAt(i,o.matrix)
 });m.instanceMatrix.needsUpdate=true
 },320)
}
function player(g,x,z,yaw,shirt,skin,hair,pants,scale=1){
 return figure(g,x,.025,z,{shirt,skin,hair,pants,yaw,scale,sleeveless:true,shorts:true,shoes:skin,build:1.08})
}
function rally(p){
 for(let k of [-1,1]){
 box(p,0x0f569e,8*k,.037,0,.055,.018,8,'cloth',[.012,0,0])
 box(p,0x0f569e,0,.037-.048*k,4*k,16,.02,.057,'cloth')
 }
 movingNet(p,2.43,8.57,t=>beat(t)-1.49,true)
 let ball=panelBall(p,.106)
 let shadow=group(p)
 let L=sun.clone().applyAxisAngle(Y,3*PI/4+COURT/R)
 grid(shadow,28,3,(u,v)=>[.128*v*cos(u*TAU),.005*(1-v),.121*v*sin(u*TAU),v<.61?0x846042:v<.92?0xab855e:0xd9ba94],0xab7e52,'sand')
 shadow.rotation.x=.012
 animate(ball,t=>{
 let a=beat(t),[x,y,z]=play(a)
 ball.position.set(x,y,z);ball.rotation.set(2*a,2.6*a,13.5*a)
 let dist=(y-.033+.012*z)/(L.y+.012*L.z)
 let w=z-L.z*dist
 shadow.position.set(x-L.x*dist,.033-.012*w,w)
 shadow.scale.setScalar(1+.067*y)
 })
 sandBurst(p,-8.95,.27,.338,-1.56,.2,98)
 sandBurst(p,6.38,2.97,1.744,1.46,-.68,129)
 sandBurst(p,4.69,3.15,2.165,-.91,1.53,178)
 sandBurst(p,-5.72,-2.14,4.29,-.82,-.2,93)
 let serve=player(p,-8.66,.14,PI/2,0xf9b910,0x96502e,0x281514,0x124889)
 let dig=player(p,5.58,1.16,-.61,0x095cbd,0xd08756,0x381d15,0x1f2a38)
 let smash=player(p,1.49,.56,-PI/2,0x0656bb,0x8e502f,0x201815,0x0f243d,1.04)
 let block=player(p,-2.1,-.44,PI/2,0xf2a913,0x7c4023,0x140e0b,0x1b3e76)
 let witness=player(p,6.71,4.83,-2.16,0xe3542d,0xb57343,0x341d14,0x123242)
 witness.root.position.y=-.023
 let drink=group(witness.root)
 cyl(drink,0xf5a909,0,.071,0,.053,.16,.053)
 cyl(drink,pearl,0,.146,0,.056,.017,.056)
 cyl(drink,red,.016,.213,0,.006,.16,.006,'base',[.12,0,0])
 let fp=group(p,6.46,.014,2.91)
 for(let i=0;i<26;i++)rock(fp,0xb89058,r(-.13,.13),0,r(-.23,.23),r(.018,.071),.016,r(.027,.083))
 animate(p,t=>{
 let a=beat(t),kick=ss(.20,.57,a)-ss(.61,.92,a),pose=ss(.042,.552,a)-ss(.687,1.06,a)
 let leap=ss(3,3.44,a)-ss(3.46,3.81,a),dash=ss(1.32,2.23,a)-ss(4.6,6.74,a)
 let dip=ss(1.54,2.16,a)-ss(2.86,4.11,a),save=ss(1.36,2,a)-ss(2.32,3.04,a)
 let pump=ss(4.36,4.81,a)-ss(5.47,6.38,a)
 let duck=ss(1.73,2.21,a)-ss(2.64,3.82,a)
 let crouch=ss(3.49,4.19,a)-ss(4.85,6.1,a)
 let courtRun=ss(.75,2.12,a)-ss(6.55,7.79,a)
 serve.root.position.set(-8.67+.17*kick+1.63*courtRun,.025+.35*kick-.17*crouch,.124-.27*courtRun)
 serve.head.rotation.x=-.29*pose
 smash.head.rotation.x=-.32*ss(1.92,2.71,a)+.27*ss(3.26,3.66,a)
 block.head.rotation.y=-.38*crouch
 witness.head.rotation.y=.19+.29*duck
 serve.root.rotation.y=PI/2+.4*ss(3.5,4.55,a)-.4*ss(6,7,a)
 let slide=ss(2.122,2.68,a)-ss(3.24,4.37,a),land=ss(2.123,2.40,a)-ss(2.8,3.27,a)
 let tilt=1.357*dip+.128*land
 dig.head.rotation.x=-.92*dip
 dig.head.rotation.y=.21*save
 dig.root.rotation.set(tilt,-1.331-.13*(1-dash),0,'YXZ')
 dig.root.position.set(6.81-1.201*dash-.05*sin(dip*PI),.936-.581*dip-.92*cos(tilt),1.86+1.287*dash-.92*sin(tilt)*.239)
 dig.root.position.x+=.92*sin(tilt)*.971-.53*slide
 dig.root.position.y-=.151*land
 dig.root.position.z+=.13*slide
 smash.root.position.set(1.41,.021+.568*leap+.13*pump,.54)
 block.root.position.set(-2.1-2.52*crouch,.041-.33*crouch,-.42-.81*crouch)
 witness.root.rotation.x=-.13*duck
 fp.visible=a>1.73
 for(let k of [-1,1]){
 let arm=k<0?pose:pose*.41
 serve.arm(k,[k*.278,1.22+.48*arm,.22+.06*pose],[k*.171,1.18+.819*arm,.39-.25*arm])
 serve.leg(k,[k*.139,.48+.18*crouch,.14+.09*kick],[k*.13,.031+.14*crouch,-.271*kick+.12*k])
 dig.arm(k,[k*(.198+.112*land),1.17+.59*save,.22-.205*save+.084*land],[k*(.18-.127*save+.245*land),.96+1.127*save-.136*land,.326-.282*save+.156*land*save])
 // Project the supporting ankle onto the sloping sand while the other
 // leg kicks up. The component tangent to the ground stays unchanged.
 let fy=.02,fz=.256*k-.17*dip,free=k<0?.532*dip*dip:0
 let corr=.028+free-dig.root.position.y-fy*cos(tilt)+fz*sin(tilt)
 dig.leg(k,[k*.205,.496,.13-.19*dip],[k*.145,fy+corr*cos(tilt),fz-corr*sin(tilt)])
 let swing=ss(2.78,3.4,a)-ss(3.467,3.83,a)
 let f=k<0?swing:swing*.48
 smash.arm(k,[k*(.29+pump*.136),1.23+.492*f+.483*pump,.206-.064*f],[k*(.193+.32*pump),1.016+1.04*f+.96*pump,.38-.17*f])
 smash.leg(k,[k*.16,.47,.129+.08*leap],[k*.134,.023,.13*k-.296*leap])
 block.arm(k,[k*.293,1.16,.225],[k*.118,1.011,.404+.201*crouch])
 block.leg(k,[k*(.183+.19*crouch),.482+.142*crouch,.121+.21*crouch],[k*(.17+.17*crouch),.024+.33*crouch,.19*k])
 let lift=k>0?duck:0
 let hand=[k*(.288+.15*lift),1.147+.558*lift,.386-.245*lift]
 witness.arm(k,[k*(.39+.097*lift),1.19+.282*lift,.137],hand,k*-.44,k>0?.72:.17)
 witness.leg(k,[k*.143,.47,.059],[k*.158,.012,.073*k])
 if(k>0)drink.position.set(hand[0],hand[1]-.042,hand[2]+.062)
 }
 },140)
 for(let j=0;j<10;j++){
 let k=-1
 person(p,-7.75+j*1.52+r(-.53,.53),.096,k*r(5.41,7.89),r(.83,1.05),pick([...sunshade,white]),pick(skins),k>0?PI:0)
 }
}
// Viewed from the sea. The angle moves far enough around the net to see it flex.
const fromCourt=(x,y,z)=>{let a=COURT/R,o=P(COURT,28,vy)
 return [o[0]+x*cos(a)-z*sin(a),o[1]+y,o[2]+x*sin(a)+z*cos(a)]}
const proof=[
 [0,[-10.95,2.06,5.39],[-8,1.46,.2],42],
 [.62,[-9.1,2.04,6.39],[-7.2,1.94,.39],46],
 [1.07,[-5.12,2.53,8.36],[-3.51,2.57,.68],45],
 [1.49,[-1.22,2.36,8.55],[.64,1.99,1.57],47],
 [2.12,[4.51,1.29,8.11],[5.24,.81,3.13],45],
 [2.52,[5.28,1.69,8.51],[4.41,1.91,2.95],49],
 [2.98,[4.3,2.28,9.42],[2.69,2.56,1.42],49],
 [3.46,[4.32,2.41,9.52],[.77,2,.4],48],
 [3.91,[2.43,2.57,10.22],[-1.67,1.35,-.77],45],
 [4.38,[.88,2.58,10.65],[-4.13,.96,-1.36],39],
 [5.13,[.05,2.61,11.11],[-1.77,1.16,-.94],41],
 [6,[-1.46,2.47,11.57],[-.21,1.38,.21],48]
].map(([t,x,o,f])=>[t,fromCourt(...x),fromCourt(...o),f])


// The service street. Split shopfronts sit on individual stepped thresholds.
// A juice counter, fruit crates and cooling boxes share the shade of a fig.
function sideMarket(p){
 let y=n=>max(wall+.066,inland(n)+.09)
 let g=anchor(p,-84,0),fine=near(g,0,6,-63,167)
 let crowns=fabric(fine,'leaf')
 for(let k of [-1,1]){
 for(let j=0;j<7;j++){
 let n=-58.5-j*3.37,h=y(n)
 let c=[0xac3f22,0x147b74,0x864c28,0x1d5a66,0xc16c34,0xbca36c,0x783934][(j+(k<0?3:0))%7]
 box(fine,0x674538,11.14*k,h+.04,n,6.42,.39,3.42,'tile')
 box(fine,0x28332d,11.39*k,h+1.93,n,5.29,3.66,3.43)
 box(fine,c,8.76*k,h+3.64,n,.38,.57,3.52,'tile')
 for(let d of [-1,1])box(fine,0xc19465,8.61*k,h+1.93,n+d*1.66,.42,3.74,.23,'brick')
 box(fine,0x9d7c5b,8.54*k,h+.94,n,.62,.17,3.24,'wood')
 for(let l=0;l<11;l++){
 let u=n+(l-5)*.302,clothColour=l%2===0&&j%2?pearl:c
 box(fine,clothColour,7.5*k,h+3.24,u,2.57,.091,.309,'cloth',[0,0,.248*k])
 box(fine,clothColour,6.26*k,h+2.854,u,.077,.268,.307,'cloth')
 }
 if(j%3===2){
 for(let l=0;l<13;l++)box(fine,0x7d8781,8.43*k,h+.28+l*.211,n,.121,.195,3.12,'iron')
 }else{
 for(let l=0;l<3;l++){
 let z=n+(l-1)*.89
 box(fine,0xa46839,8.31*k,h+1.16,z,.53,.21,.832,'wood')
 let tint=[0xef7337,0x89ac27,0xffcf46][l]
 for(let a=0;a<17;a++)add(fine,'e',tint,(8.3+r(-.19,.19))*k,h+r(1.27,1.43),z+r(-.29,.29),.081,.085,.081)
 }
 let skin=pick(skins)
 if(j>2)person(fine,7.72*k,h+.153,n+.58,.99,pearl,skin,-PI*k*.5)
 for(let q=0;q<3;q++){
 let deck=h+1.67+.439*q
 box(fine,0x996044,k*8.554,deck,n,.379,.074,3.17,'wood')
 for(let l=0;l<11;l++){
 let u=n+(l-5)*.26,bh=.22+.078*sin(l+.79*q)**2
 let c=[0x218786,0xefce7a,0xce4c23,0x83a33a,0xcd8923][(q+2*l+j)%5]
 cyl(fine,c,k*8.531,deck+.04+.5*bh,u,.084,bh,.084)
 cyl(fine,pearl,k*8.531,deck+.04+bh,u,.043,.054,.043)
 cyl(fine,0xf0deb2,k*8.531,deck+.128,u,.085,.061,.085)
 }
 }
 for(let q=0;q<3;q++){
 box(fine,0x875030,k*8.058,h+1.11+.073*q,n,.036,.047,2.68,'wood')
 box(fine,0x68442f,k*8.082,h+.526+.161*q,n,.058,.121,2.53,'wood')
 }
 if(j===0&&k===-1){
 let stall=group(fine,-7.75,h+.17,n-.48)
 stall.rotation.y=.57
 let vender=figure(stall,0,0,0,{shirt:0x39908b,hair:0x28211d,hairStyle:'bun',skin:0x985132,pants:0x213242})
 let fruit=group(stall,0,1.15,.394)
 egg(fruit,0x77971c,0,0,0,.143,.154,.138)
 cyl(fruit,0xf6e5ad,0,.119,0,.098,.036,.098)
 cyl(fruit,0xb9d56c,0,.147,0,.057,.024,.057)
 cyl(fruit,red,.038,.237,0,.009,.211,.009,'base',[.27,0,.23])
 for(let d of [-1,1]){
 vender.leg(d,[d*.147,.487,.084],[d*.142,.012,d*.066])
 box(stall,0xf9f4e6,.14*d,1.348,.134,.062,.343,.054,'cloth',[.068,0,-d*.16])
 }
 box(stall,0xe3e0ca,0,1.008,.151,.411,.412,.056,'cloth')
 box(stall,0xbca581,0,1.05,.184,.282,.184,.021,'cloth')
 animate(stall,t=>{
 let a=.061*sin(2.19*t),y=1.137+a
 fruit.position.y=y
 for(let k of [-1,1])vender.arm(k,[k*.321,1.122+.56*a,.122],[k*.125,y-.039,.398])
 vender.head.rotation.x=.12+.063*cos(2*t)
 vender.head.rotation.y=.16*sin(t)
 })
 }
 if(j===0||j===2)for(let q=0;q<2;q++){
 let u=n+(q?-.97:.89),xx=7.56*k
 for(let d of [-1,1])for(let l=0;l<4;l++){
 box(fine,0x916042,xx+.289*d,h+.206+.078*l,u,.023,.059,.56,'wood')
 box(fine,0xb27848,xx,h+.206+.078*l,u+.291*d,.587,.059,.025,'wood')
 }
 for(let a=0;a<9;a++)add(fine,'e',q?0xa99a21:0x62972a,xx+(a%3-1)*.164,h+.477+.025*sin(a),u+(floor(a/3)-1)*.161,.093,.112,.098)
 }
 }
 for(let side of [-1,1]){
 rod(fine,slate,[8.68*k,h+2.01,n+side*1.5],[6.36*k,h+2.98,n+side*1.5],.03)
 }
 if((j+(k>0?1:0))%3===1){
 box(fine,c,k*6.58,h+.53,n,.87,.91,1.18)
 box(fine,pearl,k*6.58,h+1,n,.93,.093,1.21)
 for(let i of [-1,1]){
 box(fine,slate,k*6.58,h+.77,n+.60*i,.35,.082,.053)
 box(fine,0xdee1d2,k*6.58,h+.948,n+.60*i,.81,.044,.055)
 box(fine,0x846d58,k*6.58,h+.121,n+.62*i,.749,.151,.056)
 }
 cyl(fine,0xd09547,k*6.64,h+1.344,n-.18,.154,.461,.154)
 cyl(fine,0xffd153,k*6.64,h+1.344,n-.18,.164,.48,.164,'glass')
 cyl(fine,slate,k*6.64,h+1.087,n-.18,.164,.079,.164)
 cyl(fine,teal,k*6.64,h+1.601,n-.18,.169,.046,.169)
 for(let i=0;i<8;i++)cyl(fine,white,k*6.42,h+1.12+.013*i,n+.217,.066,.143,.066)
 }
 }
 for(let n of [-75,-99,-119,-137,-170,-189,-222]){
 let h=y(n),x=k*4.51,c=pick([0xbcc5c2,0x345978,0x1f5356,0xc8baa4,0xe9e5d5,0x853326])
 box(g,c,x,h+.65,n,1.76,.766,4.37,'iron',[.07,0,0])
 box(g,0x223445,x,h+1.11,n,1.58,.73,2.62,'iron',[.07,0,0])
 box(g,c,x,h+1.49,n,1.63,.107,2.54,'iron',[.07,0,0])
 for(let d of [-1,1]){
 box(g,0x233949,x,h+1.189-.1*d,n+1.38*d,1.53,.608,.061,'base',[.66*d,0,0])
 box(g,c,x,h+.997-.13*d,n+1.86*d,1.72,.098,.612,'iron',[.116*d,0,0])
 box(g,0x202933,x,h+.386-.15*d,n+2.191*d,1.77,.131,.112,'base')
 box(g,pearl,x,h+.64-.151*d,n+2.217*d,.436,.151,.041,'base')
 box(g,slate,x,h+.636-.151*d,n+2.242*d,.326,.034,.02)
 box(g,c,x+.799*d,h+1.17,n-.22,.113,.565,.089)
 box(g,0x1c2735,x+.908*d,h+1.248,n-1.11,.194,.087,.16)
 for(let i of [-1,1])box(g,c,x+.762*d,h+1.187-.09*i,n+1.38*i,.074,.626,.065,'base',[.66*i,0,0])
 }
 for(let a of [-1,1])for(let b of [-1,1]){
 cyl(g,0x1a1b20,x+a*.877,h+.33-.104*b,n+1.38*b,.312,.181,.312,'base',[0,0,PI/2])
 cyl(g,slate,x+a*.977,h+.33-.104*b,n+1.38*b,.182,.03,.182,'iron',[0,0,PI/2])
 box(g,b>0?0xc43420:pearl,x+a*.62,h+.68-.154*b,n+2.192*b,.42,.196,.087)
 }
 }
 for(let n of [-69,-94,-120]){
 let h=y(n),x=6.85*k
 for(let i=0;i<13;i++){
 let a=i*2.43,l=r(1.2,3.97),u=x+l*cos(a),v=n+l*sin(a)
 rod(fine,0x694329,[x,h+2.65,n],[u,h+4.37,v],.087,'wood')
 for(let m=0;m<13;m++){
 let b=m*2.399+rand()*.21,X=u+r(-1.24,1.24),Z=v+r(-1.23,1.23),H=h+r(3.7,5.9)
 rod(fine,0x644c2e,[u,h+4.37,v],[X,H,Z],.019,'wood')
 for(let l=0;l<9;l++){
 let a=b+2.43*l,c=pick(greens)
 crowns.grid(1,2,(s,t)=>{
 let d=(s-.5)*.27*sin(t*PI)
 return [X+.5*t*cos(a)-d*sin(a),H+.16*sin(t*PI)+.27*t*cos(6*b),Z+.5*t*sin(a)+d*cos(a),c]
 })
 }
 }
 }
 }
 }
 crowns.finish()
 for(let j=0;j<9;j++){
 let n=-77.5-j*.59,h=y(n)
 box(g,0xe7dcc6,0,h+.026,n,9.4,.014,.31,'base',[.072,0,0])
 }
 // Scuffed side rail, baskets and the stop outside the shop.
 for(let side of [-1,1]){
 let x=5.89*side
 for(let j=0;j<6;j++){
 let n=-56-j*1.86,h=y(n)
 cyl(fine,0x54625c,x,h+.44,n,.047,.92,.047,'iron')
 if(j<5)rod(fine,0x535849,[x,h+.88,n],[x,y(n-1.86)+.88,n-1.86],.034)
 }
 }
 let busStop=anchor(p,96,-73.5,inland(-73.5)+.079)
 busStop.rotation.order='YXZ';busStop.rotation.x=.072
 for(let i=0;i<17;i++)person(busStop,r(-7.95,-6.31),.085,r(-4.99,5.12),r(.84,1.024),pick([...sunshade,pearl]),pick(skins),r(-.06,1.94))
 box(busStop,teal,-7.29,2.92,0,2.19,.18,8.94)
 for(let j of [-1,1])cyl(busStop,slate,-8.23,1.46,j*4.18,.086,2.92,.086)
 box(busStop,0x648a8b,-8.28,1.52,0,.153,2.8,8.73,'glass')
 // Greens and masonry steps at the far end tie the axis into the hill.
 for(let j=0;j<36;j++){
 let n=-187-j*2.47,[x,,z]=P(-84,n),h=height(x,z)
 box(g,0xc0a68b,0,h-.41,n,4.86,1.02,2.56,'tile')
 for(let k of [-1,1])foliage(g,k*r(4,11),h+1.72,n,r(2.2,4.61))
 }
}


// Collapse only the static frontages set out by anchor(). Dynamic passengers,
// custom nets, the carriages and the independently moving rigs retain their
// own local transform. This keeps the whole hill district to a few batches.
function combineFrontages(p){
 let matrix=new T.Matrix4,targets=new Map
 for(let [key,set] of batches){
 if(set.p.parent!==p||!set.p.userData.rioSurvey)continue
 let {k,type,ms,cs}=set,id=p.id+':'+k+':'+type
 let dest=batches.get(id)||targets.get(id)
 if(!dest){dest={p,k,type,ms:[],cs:[]};targets.set(id,dest)}
 set.p.updateMatrix()
 for(let i=0;i<ms.length;i+=16){
 matrix.fromArray(ms,i).premultiply(set.p.matrix)
 dest.ms.push(...matrix.elements)
 }
 for(let i=0;i<cs.length;i++)dest.cs.push(cs[i])
 batches.delete(key)
 }
 for(let [key,set] of targets)batches.set(key,set)
 for(let i=p.children.length-1;i>=0;i--){
 let g=p.children[i]
 if(g.userData.rioSurvey&&!g.children.length)p.remove(g)
 }
}


// Fragments at the wet line, high scraps of cloud and palm shadows around
// the entrance of the recessed, two-storey beach café.
function coastDetail(p){
 let foliageCards=fabric(p,'leaf')
 for(let n of [-56,-67,-78,-96,-150,-222,-237,-284]){
 let s=-154+r(-2,2),y=inland(n),u=P(s,n,y)
 palm(p,foliageCards,...u,r(7,13),n>-80)
 }
 foliageCards.finish()
 let a=anchor(p,-147,-54,wall)
 box(a,0xf5e4bf,0,3.92,.44,31,.41,20)
 box(a,0x7c9a99,0,1.92,-1,29.9,3.72,18.7,'glass')
 box(a,0x645141,0,.47,-2,30,.89,18)
 box(a,teal,0,4.23,9.94,31,.71,.39)
 for(let k=-4;k<=4;k++){
 box(a,pearl,k*3.62,2,9.07,.253,4,.246)
 box(a,0x875338,k*3.62,.92,6.52,2.74,1.78,.37,'wood')
 person(a,k*3.62+1.12,.038,12,.98,pick(sunshade),pick(skins),.62)
 }
 for(let i=0;i<14;i++){
 let x=r(-14.2,14.2),z=r(-8.41,8.24)
 cyl(a,0x925d3f,x,4.54,z,.527,.93,.527,'wood')
 foliage(a,x,5.68,z,r(.74,1.33))
 }
 // Neither end of the promenade stops in bare gravel.
 for(let j=0;j<1600;j++){
 let s=(j%2===0?r(-649,-553):r(661,843)),n=r(-181,63)
 let [x,,z]=P(s,n)
 if(!inWedge(x,z,12))continue
 let h=height(x,z)
 if(h<.33||n>-42&&s<741&&s>-569)continue
 foliage(p,x,h+.78,z,r(2.1,5.04))
 }
 // A ragged tide line. Wet sand mirrors a low contrast stripe of sky.
 for(let i=0;i<3600;i++){
 let s=r(-242,237),n=r(53.2,67.98),sz=r(.018,.14)
 let x=beach(s,n)+.102
 rock(p,pick([0xdcbd91,0xb49166,0x845735,0xf5d6a1]),...P(s,n,x),sz,.009,sz*.31,'sand',[.13,0,.009])
 }
 for(let i=0;i<8700;i++){
 let s=r(-204,81),n=r(0,55)
 if(abs(s-COURT)<13&&n>18&&n<43)continue
 let h=beach(s,n)+.011+.102*(ss(1,14,n)-ss(14,24,n)+ss(39,49,n))
 let sz=r(.014,.075)
 rock(p,pick([0xb59972,0xe7c490,0xf2d49f,0xcbb085]),...P(s,n,h),sz,r(.002,.018),sz*.758,'sand',[.086,0,0])
 }
 // Broken foreshore where the two seaward hills meet the bay.
 for(let k=1;k<3;k++){
 let [cx,cz,H,w,d]=peaks[k]
 for(let n=0;n<1360;n++){
 let a=r(0,TAU),q=r(.93,1.528),x=cx+q*w*cos(a),z=cz+q*d*sin(a),h=height(x,z)
 if(!inWedge(x,z,11)||h<-14)continue
 let s=r(1.42,5.2)
 if(h>6)foliage(p,x,h+2.1,z,s*1.39)
 else {
 rock(p,pick([0x575454,0x817264,0x665e54,0x423b34]),x,h*.53,z,s*1.84,s,s*1.13,'terrain',[.54*cos(a),a,r(-.63,.63)])
 if(h<2&&h>-2)add(p,'e',pearl,x,.16,z,s*1.97,.212,s*1.41,'foam')
 }
 }
 }
 // Small distinct clusters near the backwash and the water stations.
 for(let i=0;i<42;i++){
 let s=r(-177,207),n=r(46.57,64)
 for(let k=0;k<4;k++){
 let a=k*(1.43+.205*sin(i*2))+i*2.43,d=.466+.907*hash(k,i)
 let u=s+d*cos(a),v=n+d*sin(a)
 if(i%3===1&&k===3){u+=3.93;v-=1.23}
 if(i%3===0&&k===2){u-=1.81;v-=4.38}
 person(p,...P(u,v,beach(u,v)+.094),r(.74,1.03),pick([...skins,...sunshade]),pick(skins),-a-PI/2+.23*sin(5*i+k),{style:'shorts'})
 }
 }
 // Smaller shacks and stacked chairs around the first lifeguard station.
 let hut=anchor(p,-135,51.7,beach(-135,51.7))
 for(let k=0;k<8;k++)box(hut,k%2?red:pearl,1.93,.123+k*.109,.13,.61,.09,.89,'cloth')
 rod(hut,pearl,[-1.38,2.53,.1],[-1.38,6.66,.1],.026)
 let flag=grid(hut,17,3,(u,v)=>[-1.38+u*1.19,6.55-.52*v,.1],red,'cloth'),flagV=flag.geometry.attributes.position
 animate(flag,t=>{
 for(let j=0;j<flagV.count;j++)flagV.setZ(j,.1+.16*sin(j%18*.44-6*t)*(j%18)/18)
 flagV.needsUpdate=true
 })
 // Pedalling down the red cycle track. The feet and cranks share one phase.
 for(let j=0;j<4;j++){
 let k=j%2?1:-1,g=group(p),c=[0xda3823,0x1cb8b3,0xe3851e,0xe1ebe3][j],h=[0x643c2b,0xb56b46,0xb46f4b,0x864221][j]
 for(let d of [-1,1]){
 add(g,'t',0x161b25,d*.552,.35,0,.328,.328,.401)
 add(g,'t',0xacb4b3,d*.552,.35,0,.294,.294,.169)
 for(let i=0;i<7;i++)rod(g,0x706f6b,[d*.552,.35,0],[d*.552+.291*sin(i*.898),.35+.291*cos(i*.898),0],.003)
 rod(g,c,[d*.552,.35,0],[d*.403,.811,0],.024)
 }
 path(g,c,[[-.552,.35,0],[0,.377,0],[.421,.78,0],[-.177,.79,0],[-.552,.35,0]],.024)
 rod(g,c,[0,.377,0],[-.205,.913,0],.031)
 rod(g,slate,[.421,.78,0],[.361,1.09,0],.026)
 rod(g,navy,[.361,1.09,-.28],[.361,1.09,.28],.021)
 add(g,'e',0x252526,-.201,.917,0,.172,.073,.095)
 add(g,'e',sunshade[j],-.065,1.184,0,.136,.318,.199,'base',[0,0,-.467])
 add(g,'e',h,.093,1.586,0,.127,.155,.105)
 add(g,'e',pearl,.102,1.68,0,.163,.092,.129)
 add(g,'e',navy,.191,1.61,0,.057,.042,.111)
 let limbs=[]
 for(let d of [-1,1]){
 path(g,h,[[.037,1.36,.194*d],[.192,1.14,.228*d],[.368,1.09,.213*d]],.044)
 let shank=group(g,0,0,.143*d),thigh=group(g,-.165,.948,.134*d)
 box(shank,pearl,.017,0,0,.239,.083,.093)
 cyl(shank,h,0,.194,0,.062,.396,.062)
 cyl(thigh,0x163049,0,-.209,0,.089,.428,.089)
 limbs.push({d,shank,thigh})
 }
 animate(g,t=>{
 let s=mod([-127,-118,-57,133][j]+k*(t-44.9)*4.98+478,1105)-478
 g.position.set(...P(s,-12.88+.51*k,wall+.132));g.rotation.y=-s/R+(k<0?PI:0)
 for(let {d,shank,thigh} of limbs){
 let a=t*5.91+.73*j,x=.141*sin(a)*d,y=.473+.141*cos(a)*d
 let len=Math.hypot(x+.165,y-.948),b=atan2(y-.948,x+.165)+Math.acos(cl(len/.832))
 shank.position.set(x,y,.143*d);shank.rotation.z=atan2(.948+.416*sin(b)-y,-.165+.416*cos(b)-x)-PI/2
 thigh.rotation.z=b+PI/2
 }
 })
 }
 // A pair of paper kites held off the beach on bowed lines.
 for(let i=0;i<2;i++){
 let ground=P(i?-92:-121,i?45:22,4.99)
 let peak=P(i?-62:-112,i?27:5.6,i?64.9:44.7)
 person(p,ground[0],ground[1]-1.39,ground[2],.949,0xffe9ce,0xb47144,-.31)
 let thread=[]
 for(let j=0;j<=24;j++){
 let u=j/24
 thread.push([mix(ground[0],peak[0],u)-.71*sin(PI*u),mix(ground[1],peak[1],u),mix(ground[2],peak[2],u)+2.6*sin(PI*u)])
 }
 path(p,0xcab690,thread,.006)
 let g=group(p,...peak),c=i?0xc73528:0xe75432,sail=fabric(g,'cloth')
 for(let a of [-1,1])for(let b of [-1,1]){
 sail.grid(1,1,(u,v)=>[.12*u,b*v*(1-u)*(b>0?.49:.771),a*u*.55,a*b===1?c:i?0xf7d92b:0x136134])
 }
 sail.finish()
 rod(g,0x684528,[0,-.77,0],[0,.49,0],.014)
 rod(g,0x684528,[.12,0,-.55],[.12,0,.55],.013)
 let streamer=[]
 for(let j=0;j<23;j++){
 let u=j/22
 streamer.push([.51*u,-.77-2.56*u,.26*sin(8*u)+.79*u])
 }
 path(g,0xd0b693,streamer,.019)
 for(let j=2;j<22;j+=3)box(g,j%2?corn:c,...streamer[j],.064,.123,.23,'cloth',[j*.54,0,.6])
 animate(g,t=>g.rotation.set(.173*sin(t*1.97+i*3),.24+.29*sin(.82*t),-.29+.08*sin(t)))
 }
 // A scattering of balls between the sunshades.
 for(let i=0;i<52;i++){
 let s=r(-187,30),n=r(4,52),sz=r(.093,.14),y=beach(s,n)
 if(abs(s-COURT)<14&&n>18&&n<43)continue
 let g=anchor(p,s,n,y+sz+.035)
 add(g,'e',pick(sunshade),0,0,0,sz,sz,sz)
 add(g,'t',pearl,0,0,0,sz,sz,sz,'base',[r(0,3),r(0,3),.46])
 }
 // Broken belvedere behind the lower slopes.
 for(let i=0;i<1230;i++){
 let x=r(-571,494),z=r(2092,2480),h=height(x,z)
 if(h<14||!inWedge(x,z,17)||Math.hypot(x-430,z-2309)<134)continue
 if(h<103&&x<182&&noise(x*.031,z*.027)<.67)continue
 let d=r(2,6.3)
 foliage(p,x,h+.27*d,z,d)
 }
 // Unplastered additions at the upper ridge and crowns attached to it.
 for(let j=0;j<3200;j++){
 let x=r(-580,510),z=r(2044,2515),h=height(x,z)
 if(!inWedge(x,z,20)||Math.hypot(x-430,z-2309)<130)continue
 let [s,n]=SN(x,z)
 if(h<44||n>-269||n>-462&&s<405&&s>-445&&noise(s/166,n/79)>.294)continue
 let w=r(2.14,5.71)
 if(j%11===4&&x<120){
 let c=pick([0xbd754d,0xf3c568,0x429ea2,0xe8c291,0xf09a69,0xe3c5a4]),a=sin(.016*z)*.86
 box(p,c,x,h,z,8.63,15,9.72,'town',[0,a,0])
 box(p,0xa99277,x,h+7.52,z,9.11,.29,10.25,'base',[0,a,0])
 cyl(p,0x275e89,x,h+8.33,z,1.11,1.42,1.11)
 }else foliage(p,x,h+.28*w,z,w)
 }
 // Wind-sheared fragments over the forest, low enough to leave the arms clear.
 for(let k=0;k<3;k++){
 let g=group(p,324+119*k,177+20*k,2215+k*77)
 for(let i=0;i<16;i++)add(g,'e',0xe3e4e3,r(-89,81),r(-8,9),r(-31,31),r(17,56),r(2.7,9.42),r(12,37),'mist')
 animate(g,t=>g.position.x=324+119*k+17*sin(k+t*.084))
 }
 // An epiphytic green fringe over the abrupt contact with the older rock.
 for(let j=0;j<940;j++){
 let a=r(0,TAU),d=r(108,185),x=430+cos(a)*d,z=2309+sin(a)*d*.88
 let h=height(x,z)
 if(h>44)foliage(p,x,h+2.35,z,r(2.6,6.85))
 }
}



function build(p){
 forest(p);for(let j=0;j<3;j++)dome(p,j)
 cristo(p);coastWater(p);pavement(p)
 let sandCourt=sand(p)
 townscape(p);streetLife(p);traffic(p);beachLife(p);cable(p);futsal(p);birds(p);laundry(p);rally(sandCourt);sideMarket(p);coastDetail(p);combineFrontages(p)
 for(let k of [-1,1])grid(p,162,1,(u,v)=>{let d=500+3100*u,x=k*d*sin(PI/8),z=d*cos(PI/8);return [x,v*min(0,height(x,z)),z]},0x076b81,'water')
 grid(p,224,1,(u,v)=>{let a=(u-.5)*PI/4,x=3600*sin(a),z=3600*cos(a);return [x,v*min(0,Ht(3,x,z)),z]},0x138b95,'water')
}
const bus=Array.from({length:9},(_,i)=>{
 let t=.75*i,s=bstart+bspeed*t
 return [t,P(s-17.5+1.87*i,2.75,7.14),P(s,-17,6.04),38]
})
register(3,{height,color,ocean:false,build,
 interact:'Raise the laundry blind',
 views:{
 match:[EYE,VIEW,47,44.9],
 avenue:[P(-85.47,-52,6.07),P(-81.64,-95,9.04),51,38.2],
 street:[P(-89.7,-54.9,6.19),P(-81.64,-95,9.04),58,38.2],
 action:bus[4].slice(1).concat(39),
 turn:[P(105,-35,6.24),P(96,-21,5.97),47,46.75],
 uphill:[P(100.67,-87,8.21),P(94.85,-73,7.27),54,53.7],
 inside:[washLook(-.51,1.58,-3.01),washLook(.36,1.37,1.39),59,38.2],
 birds:[offset(birdAim,.091,.326,1.95),birdAim,29,38.2],
 sit:[washLook(-1.96,1.23,2.65),washLook(-.51,1.47,5.81),55,38.2],
 macro:[washLook(1.44,.488,.644),washLook(1.897,.385,.431),48,38.2],
 dive:[fromCourt(4.51,1.29,8.11),fromCourt(5.24,.81,3.13),45,38.12],
 roof:[ballRoof(6.65,2.06,3.26),ballRoof(12.28,1.48,0),44,38.21],
 bondinho:[offset(saddle,-14.8,-.16,13.3),offset(saddle,-2.9,-3.2,4.04),41,39.29],
 back:[[479,314,2284],[430,307,2309],52,38.2],
 coast:[[-744,412,3650],[54,0,2470],56,38.2],
 },
 bus,busStart:btime,proof,proofStart:36,
 entry:[[-620,413,3810],[117,43,2640],58],
 keys:[
 [.98,[-482,91,2907],[-71,17,2772],55],
 [1.42,[-306,73,2716],[-172,41,2659],55],
 [1.83,ballRoof(-5,5.7,8.24),ballRoof(5,1.1,.55),52],
 [2.17,ballRoof(5.73,2.29,4.78),ballRoof(12.41,1.51,0),46],
 [2.4,ballRoof(7.19,3.38,3.64),ballRoof(11.71,1.52,-.11),47],
 [2.79,[-156,78,2682],offset(saddle,3,-4,0),53],
 [3.18,offset(saddle,-14.8,-.16,13.3),offset(saddle,-2.9,-3.2,4.04),43],
 [3.49,offset(saddle,-9.6,2.46,14.2),offset(saddle,-1.91,-3.55,5.02),46],
 [4.18,[142,228,2563],[430,285,2309],43],
 [4.52,[197,253,2540],[430,301,2309],40],
 [5.15,[83,231,3205],[-66,64,2712],58]]
})
})();
