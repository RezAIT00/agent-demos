// DIGITAL — voxel world: the pixel picture extrudes into cubes, terrain assembles ahead and falls away behind, then the faces drop off.
(() => {
const {V,M,clock,ss,lin,clamp,lerp,chunks}=RUN, D=RUN.digital;
const HS=.047,C=.22;let hv,col,loose,relief,edges;
const CUBE=(()=>{const f=[],n=[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];n.forEach((N,i)=>{f.push(i)});return f})();
const CV=new Float32Array(72);for(let i=0;i<36;i++){CV[i*2]=Math.floor(i/6);CV[i*2+1]=i%6}
// cube corner + normal + face uv from (face, corner)
chunks.dgcube=`
in vec2 aUV;void cube(out vec3 p,out vec3 n,out vec2 f){int F=int(aUV.x+.5),k=int(aUV.y+.5);vec2 q=k==0?vec2(0,0):k==1?vec2(1,0):k==2?vec2(1,1):k==3?vec2(0,0):k==4?vec2(1,1):vec2(0,1);float s=(F&1)==0?1.:-1.;f=q;vec2 c=q-.5;if(F<2){n=vec3(s,0,0);p=vec3(.5*s,c.y,-c.x*s);}else if(F<4){n=vec3(0,s,0);p=vec3(c.x,.5*s,-c.y*s);}else{n=vec3(0,0,s);p=vec3(c.x*s,c.y,.5*s);}}
`;
chunks.dgvxf=`
#include <shadow>
#include <noise>
uniform sampler2D uSh;uniform mat4 uShM;uniform vec3 uE,uSunD;uniform float uWire,uWR,uT,uFade,uLine,uGlass,uLw;layout(location=0)out vec4 o;
const vec3 KEY=vec3(.40,.78,.48);
// n normal, c albedo, ao, e edge distance in metres to the nearest cube edge, em emissive
void shade(vec3 P,vec3 n,vec3 c,float ao,float e,float em){vec3 v=normalize(uE-P);float d=length(uE-P);
 float w=smoothstep(uWR,uWR-1.6,length(P*vec3(1.,1.,1.))+.5*(vnoise(P*3.)-.5))*uWire;
 float px=max(fwidth(e),1e-4);
 if(w>0.){float l=smoothstep(px*uLw,px*.3,e-.001);float fr=exp(-pow((length(P)-uWR)*2.6,2.));
  vec3 nc=mix(vec3(.12,.75,1.7),vec3(1.8,.16,1.1),smoothstep(1.5,9.,length(P)));vec3 g=nc*uLine*(1.+2.5*fr);if(w>.5){float fa=uFade*(.35+.65*exp(-d*.05));o=vec4(g*l*fa+vec3(.012,.02,.05)*(.3+ao)*(1.-l)*uGlass*uFade,max(l*fa,uGlass*uFade));return;}c=mix(c,vec3(0.),w);em+=0.;o.rgb=vec3(0);c+=nc*fr*.25;}
 float sh=n.x*KEY.x+n.y*KEY.y+n.z*KEY.z>0.?shadowPCF(uSh,uShM*vec4(P+n*.03,1.),.0012,1./2048.):0.;
 vec3 L=normalize(KEY);float nl=max(dot(n,L),0.);vec3 amb=mix(vec3(.40,.22,.38),vec3(.52,.50,.92),n.y*.5+.5)*(.12+.62*ao);
 vec3 lt=vec3(2.75,1.95,1.20)*nl*sh+amb*ao;vec3 rim=vec3(1.7,.62,.36)*pow(max(dot(n,normalize(uSunD+vec3(0,.12,0))),0.),1.5)*.75*ao;lt+=rim;
 float bev=smoothstep(.0,.012+px,e);vec3 k=c*lt*mix(1.22,1.,bev);vec3 h=normalize(v+L);k+=vec3(1.,.8,.6)*pow(max(dot(n,h),0.),40.)*.16*sh;k+=c*em;
 float fg=1.-exp(-max(d-9.,0.)*.022);k=mix(k,vec3(.70,.27,.36),fg*.8);
 k=k/(1.+k*.18);o=vec4(k,1.);}
`;
const build=kit=>{const m=RUN.Horse.mesh,cells=new Map(),nt=m.index.length/3;const P=i=>[m.pos[i*3],m.pos[i*3+1],m.pos[i*3+2]];
  const put=(p,v)=>{const a=Math.floor(p[0]/HS),b=Math.floor(p[1]/HS),c=Math.floor(p[2]/HS),k=(a+200)*1e6+(b+200)*1e3+c+200;const q=[(a+.5)*HS,(b+.5)*HS,(c+.5)*HS];const d=(p[0]-q[0])**2+(p[1]-q[1])**2+(p[2]-q[2])**2+(m.reg[v*4]===1||m.reg[v*4]===2?.002:0);const e=cells.get(k);if(!e||d<e.d)cells.set(k,{q,v,d,n:e?e.n+1:1});else e.n++};
  for(let i=0;i<nt;i++){const I=[m.index[i*3],m.index[i*3+1],m.index[i*3+2]],a=P(I[0]),b=P(I[1]),c=P(I[2]);const L=Math.max(V.len(V.sub(a,b)),V.len(V.sub(b,c)),V.len(V.sub(c,a)));const n=Math.max(1,Math.ceil(L/(HS*.6)));for(let x=0;x<=n;x++)for(let y=0;y<=n-x;y++){const u=x/n,w=y/n,t=1-u-w;put([a[0]*t+b[0]*u+c[0]*w,a[1]*t+b[1]*u+c[1]*w,a[2]*t+b[2]*u+c[2]*w],t>=u&&t>=w?I[0]:u>=w?I[1]:I[2])}}
  const A={aPos:[],aNor:[],aBI:[],aBW:[],aReg:[]};let n=0;for(const e of cells.values()){const r=m.reg[e.v*4];if((r===1||r===2)&&e.n<3)continue;const g=(k,s)=>Array.from(m[k].subarray(e.v*s,e.v*s+s));A.aPos.push(...e.q);A.aNor.push(...g('nor',3));A.aBI.push(...g('bi',4));A.aBW.push(...g('bw',4));A.aReg.push(...g('reg',4));n++}
  const at={aUV:[CV,2]};for(const k in A)at[k]=[new Float32Array(A[k]),k==='aPos'||k==='aNor'?3:4,1];hv=kit.mesh({attribs:at});hv.n=n;D.voxCount=n;
  const z=()=>[new Float32Array(4),4,1];col=kit.mesh({attribs:{aUV:[CV,2]}});loose=kit.mesh({dynamic:true,attribs:{aUV:[CV,2],aI0:z(),aI1:z(),aI2:z()}})};
// horse cubes ride the skin, rigid (rotation of the dominant bone)
const HVS=`#include <dgcube>
in vec3 aPos;in vec3 aNor;in vec4 aBI,aBW,aReg;uniform mat4 uBones[80],uVP;uniform float uLift,uGrow;out vec3 vP,vN;out vec2 vF;flat out vec4 vR;flat out vec4 vC;
void main(){vec3 p,n;vec2 f;cube(p,n,f);mat4 m=aBW.x*uBones[int(aBI.x)]+aBW.y*uBones[int(aBI.y)]+aBW.z*uBones[int(aBI.z)]+aBW.w*uBones[int(aBI.w)];mat3 r=mat3(m);r[0]=normalize(r[0]);r[1]=normalize(r[1]-r[0]*dot(r[0],r[1]));r[2]=cross(r[0],r[1]);
 float g=clamp(uGrow*2.2-fract(sin(dot(aPos,vec3(12.9,78.2,37.7)))*43758.5)*1.2,0.,1.);vec3 q=(m*vec4(aPos,1.)).xyz+vec3(0.,uLift,0.)+r*p*${(HS*1.10).toFixed(4)}*g*(aReg.x>.5&&aReg.x<2.5?.86:1.);vP=q;vN=r*n;vF=f;vR=aReg;vC=vec4(aPos,g);gl_Position=uVP*vec4(q,1.);if(g<=0.)gl_Position=vec4(2,2,2,1);}`;
const HFS=`#include <dgvxf>
in vec3 vP,vN;in vec2 vF;flat in vec4 vR,vC;uniform sampler2D uPal;vec3 pl(int r,int l){return texelFetch(uPal,ivec2(l,r),0).rgb;}
void main(){int reg=int(vR.x+.5);float h=hash31(floor(vC.xyz*60.)+300.);vec3 c;if(reg==0){c=mix(pl(7,2)*1.1,pl(7,4)*vec3(.74,.78,.95),smoothstep(-.1,1.05,h*.55+.55*smoothstep(.75,1.55,vC.y)));c=mix(c,pl(9,1)*1.4,vR.y);c=mix(c,vec3(.85,.80,.74),step(.5,vR.z));}else if(reg<3)c=mix(pl(9,1),pl(9,3),h*h);else if(reg==3)c=pl(12,1)*1.3;else if(reg==4)c=vec3(.012);else c=pl(7,1);
 c*=.86+.28*h;vec2 e=min(vF,1.-vF);shade(vP,normalize(vN),c,mix(.35,1.,vR.w),min(e.x,e.y)*${HS},0.);}`;
// terrain columns, all closed-form in the vertex shader
chunks.dgland=`
#include <noise>
uniform float uX0,uFx,uAge,uFlat;const float C=${C};
float hgt(vec2 i){float z=(i.y+.5)*C,x=mod(i.x+uX0,4096.)*C;float e=abs(z);if(e<1.25)return 0.;float n=vnoise(vec2(x*.32,z*.34)),n2=vnoise(vec2(x*.9+9.,z*.95));float h;if(z<0.){h=(e-1.25)*.05+max(0.,n-.28)*smoothstep(1.4,8.,e)*6.2+max(0.,e-6.)*.10*n2+(n2-.5)*.25*smoothstep(1.4,2.5,e);}else h=-(e-1.1)*.20-max(0.,n-.35)*1.5+(n2-.5)*.3;return floor(h/C+.5)*C*uFlat;}
// build-up ahead / collapse behind: returns y offset, sets scale
float lif(vec2 i,out float s){float r=hash21(vec2(mod(i.x+uX0,4096.),i.y)*1.37+5.);float x=(i.x+.5)*C-uFx,z=(i.y+.5)*C;float a=(x-7.2-3.*r-abs(z)*.10)/6.5,b=(-3.6-3.2*r+abs(z)*.14-x);s=1.;float y=0.;if(a>0.){a=min(a,1.);y=-5.5*a*a+1.1*sin(a*3.14159)*(r-.2);s=1.-a*a*a;}if(b>0.){y-=.30*b*b*(.6+.8*r);s*=clamp(1.-(b-4.)/5.,0.,1.);}return y;}
`;
const TV=`#include <dgcube>
#include <dgland>
uniform mat4 uVP;uniform vec2 uGrid;uniform float uGrow;uniform vec4 uRing[8];out vec3 vP,vN;out vec3 vL;flat out vec4 vA,vB;flat out vec4 vM;out vec2 vF;
void main(){vec2 i=vec2(float(gl_InstanceID%int(uGrid.x))-float(${Math.round(9/C)}),float(gl_InstanceID/int(uGrid.x))-float(${Math.round(13/C)}));float s;float dy=lif(i,s);float h=hgt(i);vec3 p,n;vec2 f;cube(p,n,f);
 float z=(i.y+.5)*C,edge=max(smoothstep(-8.,-13.,z),smoothstep(2.2,5.2,z));float rr=hash21(vec2(mod(i.x+uX0,4096.),i.y)+3.);if(rr<edge*1.05)s=0.;float th=floor((1.4+2.6*vnoise(vec2((i.x+uX0)*.13,i.y*.13))*(1.-edge))/C)*C;{float gw=clamp(uGrow*3.4-length(vec2((i.x+.5)*C-uFx,z))/7.-rr*.35,0.,1.);s*=gw*gw*(3.-2.*gw);dy-=(1.-gw)*.8;}
 for(int k=0;k<8;k++){float a=uRing[k].z;if(a<=0.)continue;float rr2=length(vec2((i.x+.5)*C-uFx,z)-uRing[k].xy),w=(rr2-.18-a*3.6)*3.2;dy+=.12*exp(-w*w)*exp(-a*3.6)*smoothstep(.24,.62,rr2)*uFlat;}
 vec3 c=vec3((i.x+.5)*C-uFx,h-th*.5,z);vec3 q=c+p*vec3(C,th,C)*s;q.y+=dy;vP=q;vN=n;vL=vec3(p.x+.5,(p.y+.5)*th/C,p.z+.5);vF=f;
 vA=vec4(hgt(i+vec2(1,0)),hgt(i+vec2(-1,0)),hgt(i+vec2(0,1)),hgt(i+vec2(0,-1)))-h;vB=vec4(hgt(i+vec2(1,1)),hgt(i+vec2(-1,1)),hgt(i+vec2(1,-1)),hgt(i+vec2(-1,-1)))-h;vM=vec4(h,th,z,rr);gl_Position=uVP*vec4(q,1.);if(s<=0.01)gl_Position=vec4(2,2,2,1);}`;
const TF=`#include <dgvxf>
in vec3 vP,vN,vL;flat in vec4 vA,vB,vM;in vec2 vF;uniform sampler2D uPal;vec3 pl(float r,float l){return texelFetch(uPal,ivec2(int(clamp(l,0.,7.)),int(r)),0).rgb;}
void main(){vec3 n=normalize(vN);float C=${C};float th=vM.y/C,ly=vL.y;float lay=floor(ly-.001),top=th-1.-lay;float r=vM.w,r2=hash21(vec2(r*811.,lay));vec3 c;float z=abs(vM.z);
 if(top<.5){c=z<1.02?mix(pl(6.,3.),pl(6.,4.)*1.05,r):mix(pl(5.,3.),pl(5.,4.6),floor(r*3.)/2.);if(z>1.02&&r>.90)c=pl(5.,5.);if(n.y<.5&&z>=1.02)c=mix(c*.9,pl(6.,3.),smoothstep(.45,.0,fract(ly-.001)));if(vM.x>2.6)c=mix(vec3(.75,.66,.78),vec3(.95,.86,.90),r);else if(vM.x>1.7)c=mix(pl(12.,3.),pl(12.,4.),r);}
 else{c=mix(pl(6.,2.),pl(6.,4.),r2);if(top>4.)c=mix(pl(12.,1.),pl(12.,2.),r2);if(r2>.955)c=pl(10.,4.)*1.5;}
 float ao=1.;vec4 a=step(.01,vA),b=step(.01,vB);vec2 g=vL.xz;if(n.y>.5){vec4 e=vec4(g.x,1.-g.x,g.y,1.-g.y);vec4 k=a*exp(-(1.-e)*2.6);ao=1.-.55*max(max(k.x,k.y),max(k.z,k.w));vec4 cr=b*vec4(g.x*g.y,(1.-g.x)*g.y,g.x*(1.-g.y),(1.-g.x)*(1.-g.y));ao*=1.-.35*max(max(cr.x,cr.y),max(cr.z,cr.w));}
 else{float hn=n.x>.5?vA.x:n.x<-.5?vA.y:n.z>.5?vA.z:n.z<-.5?vA.w:-9.;float up=(ly-th)*C-hn;ao=.45+.55*smoothstep(0.,.8,up);if(n.y<-.5)ao=.35;}
 vec2 q=n.y>.5||n.y<-.5?g:vec2(abs(n.x)>.5?g.y:g.x,fract(ly));vec2 e=min(q,1.-q);shade(vP,n,c,ao,min(e.x,e.y)*C,r2>.955&&top>.5?1.2:0.);}`;
// loose cubes: trees, chips, clouds, apples. aI0 centre+size, aI1 colour+emissive, aI2 axis*angle + ao
const LV=`#include <dgcube>
in vec4 aI0,aI1,aI2;uniform mat4 uVP;out vec3 vP,vN;out vec2 vF;flat out vec4 vC;flat out vec2 vS;void main(){vec3 p,n;vec2 f;cube(p,n,f);float a=length(aI2.xyz);if(a>.001){vec3 u=aI2.xyz/a;float c=cos(a),s=sin(a);p=p*c+cross(u,p)*s+u*dot(u,p)*(1.-c);n=n*c+cross(u,n)*s+u*dot(u,n)*(1.-c);}vP=aI0.xyz+p*aI0.w;vN=n;vF=f;vC=aI1;vS=vec2(aI0.w,aI2.w);gl_Position=uVP*vec4(vP,1.);if(aI0.w<=.001)gl_Position=vec4(2,2,2,1);}`;
const LF=`#include <dgvxf>
in vec3 vP,vN;in vec2 vF;flat in vec4 vC;flat in vec2 vS;void main(){vec2 e=min(vF,1.-vF);shade(vP,normalize(vN),vC.rgb,vS.y,min(e.x,e.y)*vS.x,vC.a);}`;
const DEP=(vs)=>vs; 
const P=(l,i)=>D.PAL[l][i];
const landH=(ix,iz)=>0;
const makeLoose=(t,grow)=>{const L0=[],L1=[],L2=[],hx=D.hx(t);const put=(x,y,z,s,c,em=0,rx=0,ry=0,rz=0,ao=1)=>{L0.push(x,y,z,s);L1.push(c[0],c[1],c[2],em);L2.push(rx,ry,rz,ao)};const h=RUN.hash,h2=(a,b)=>h(a*1.37+b*57.13+3.1);
  const ease=(x,r,z)=>{let a=(x-6.6-2*r-Math.abs(z)*.1)/6,b=-3.2-3*r+Math.abs(z)*.14-x,y=0,s=1,sp=0;if(a>0){a=Math.min(a,1);y=5.5*a*a;s=1-a*a;sp=a*2.2}if(b>0){y-=.3*b*b;s*=clamp(1-(b-4)/4);sp=b*.35}return[y,s*grow,sp]};
  const tree=(i,X,Z,k)=>{const x=X-hx,r=h2(i,k);if(x<-13||x>14)return;const g=.22,H=4+Math.floor(r*3),R=2.2+h2(i,k+3)*1.2;const base=Math.max(0,(Math.abs(Z)-1.25)*.05+.1);const[y0,s0,sp]=ease(x,r,Z);if(s0<=0)return;const c=Math.cos(sp),s=Math.sin(sp);
    const add=(a,b,d,cl,ao)=>{const j=h2(a*3+b*17+i,d*5);const sc=1+(1-s0)*(1.5+j*4);put(x+a*g*sc,y0+base+(b+.5)*g*(1+(sc-1)*.5),Z+d*g*sc,g*s0*1.001,cl,0,0,sp*(j-.5)*4,sp*(j-.3)*3,ao)};
    for(let b=0;b<H;b++)add(0,b,0,P(6,3+(b&1)),.8);const pine=h2(i,k+7)>.5;const n=Math.ceil(R);
    if(pine)for(let b=0;b<7;b++){const w=Math.max(0,3-Math.floor(b/2)-(b%2)*1);for(let a=-w;a<=w;a++)for(let d=-w;d<=w;d++)if(Math.abs(a)+Math.abs(d)<=w+(w>1?1:0)&&(Math.abs(a)===w||Math.abs(d)===w||Math.abs(a)+Math.abs(d)>=w||b%2===1))add(a,H-1+b,d,P(4,Math.min(7,3+Math.floor(b/2)+(h2(a+9*b,d)>.6?1:0))),.55+.45*(b/7))}
    else for(let b=-n;b<=n;b++)for(let a=-n;a<=n;a++)for(let d=-n;d<=n;d++){const q=Math.hypot(a,b*1.15,d)+(h2(a+b*7+i,d)-.5)*.7;if(q<R&&q>R-1.25)add(a,H+n-1+b,d,P(5,clamp(3+Math.floor((b+n)/(2*n)*2.6+h2(a+b*5,d+i)*1.1),2,6)),clamp(.45+.55*(b+n)/(2*n)))}};
  const lay=(z,sp,k)=>{const a=Math.floor((hx-13)/sp),b=Math.ceil((hx+14)/sp);for(let i=a;i<=b;i++)if(h2(i,k)>.3)tree(i,(i+h2(i,k+1)*.6)*sp,z-h2(i,k+2)*1.6,k)};
  lay(-3.4,3.7,11);lay(-6.4,2.9,31);
  // golden apples to run through
  for(let i=Math.floor((hx-1)/1.02);i<(hx+11)/1.02;i++){const g=((i%11)+11)%11;if(g>6)continue;const x=i*1.02-hx,y=1.42+Math.sin(g/6*Math.PI)*.95;if(x<1.5)continue;const[y0,s0]=ease(x,.3,0);put(x,y+y0*.4,0,.15*s0,P(10,4),.9,0,t*3+i,.6,1);put(x,y+.12+y0*.4,0,.05*s0,P(5,5),.2)}
  for(let i=Math.floor((hx-6)/1.02);i<(hx+2.5)/1.02;i++){const g=((i%11)+11)%11;if(g>6)continue;const X=i*1.02,y=1.42+Math.sin(g/6*Math.PI)*.95;if(X-hx>1.5)continue;const a=t-clock.timeOfPhase((X-1.5-4)/clock.STRIDE_M+clock.phase(42.4));if(a<.9)for(let j=0;j<10;j++){const an=j*.63+h(i),v=1.6+2*h2(i,j);put(X-hx+Math.cos(an)*v*a,y+Math.sin(an)*v*a+1.2*a-4*a*a,(h2(j,i)-.5)*3*a,.055*(1-a/.9)*grow,P(10,4+(j&1)),1.6,a*7,a*5*j,0,1)}}
  // chips knocked loose by the hooves
  for(const e of D.landings(t,1.5))for(let j=0;j<16;j++){const r1=h2(e.seed,j),r2=h2(e.seed,j+30),r3=h2(e.seed,j+60),a=e.age;const vy=1.6+3.2*r2,x=e.x-(.3+2.4*r1)*a*1.3,z=e.z+(r3-.5)*3.4*a;let y=.03+vy*a-4.9*a*a;if(y<.03){const ta=vy/4.9,b=a-ta,vv=vy*.42;y=.03+Math.max(0,vv*b-4.9*b*b)}const s=(.035+.075*r1*r1)*(1-ss(1.0,1.5,a))*grow;put(x,y,z,s,j%4===0?P(5,4):P(6,4+(j%3)),0,a*9*r2,a*7*r1,a*8*r3)}
  // chunky clouds
  for(let i=0;i<7;i++){const x=((h(i*3+1)*60-hx*.12)%60+60)%60-30,y=6.5+h(i+40)*4,z=-19-h(i+50)*9;for(let j=0;j<26;j++){const a=(h2(i,j)-.5)*7,b=Math.max(0,h2(i,j+30)*1.7*(1-Math.abs(a)/4)),d=(h2(i,j+60)-.5)*3;const q=.75;put(x+Math.round(a/q)*q,y+Math.round(b/q)*q,z+Math.round(d/q)*q,q*grow*1.002,P(1,5),.35,0,0,0,.9)}}
  const f=a=>new Float32Array(a);loose.update('aI0',f(L0));loose.update('aI1',f(L1));loose.update('aI2',f(L2));return L0.length/4};
// flat picture → relief of cubes along the original view rays
const RV=`#include <dgcube>
#include <dgcam>
#include <noise>
uniform sampler2D uL,uLd;uniform mat4 uVP;uniform vec3 uE0;uniform float uK,uOut;out vec3 vP,vN;out vec2 vF;flat out vec4 vC;flat out float vE;
void main(){int W=int(uRes.x);ivec2 q=ivec2(gl_InstanceID%W,gl_InstanceID/W);vec2 uv=(vec2(q)+.5)/uRes;vec3 c=texelFetch(uL,q,0).rgb;float z=min(texelFetch(uLd,q,0).r,46.);vec3 d=dgDir(uv);float r=length((uv-vec2(.5,.5))*vec2(uRes.x/uRes.y,1.));float h=hash21(vec2(q)+7.);
 float k=clamp(uK*1.85-r*.8-h*.03,0.,1.);k=k*k*(3.-2.*k);float zz=mix(13.,z,k)-sin(k*3.14159)*(.30+.06*h);float out_=clamp(uOut*2.4-(z<16.?.0:.55)-r*.35-h*.45,0.,1.);
 float s=2.*uFr.w*zz/uRes.y;vec3 p,n;vec2 f;cube(p,n,f);vec3 ctr=uE0+d*zz;vec3 sc=vec3(s*1.004,s*1.004,s*mix(.02,2.6,k))*(1.-out_*out_);ctr.y+=out_*out_*(z>16.?2.5:.6)*(h-.3);ctr.z+=out_*(h-.5)*3.;ctr.z-=sc.z*.5;
 float a=out_*3.*(h-.5);p*=sc;p.xz=mat2(cos(a),-sin(a),sin(a),cos(a))*p.xz;vP=ctr+p;vN=n;vF=f;vC=vec4(c,k);vE=s;gl_Position=uVP*vec4(vP,1.);if(out_>=1.)gl_Position=vec4(2,2,2,1);}`;
const RF_=`in vec3 vP,vN;in vec2 vF;flat in vec4 vC;flat in float vE;layout(location=0)out vec4 o;void main(){vec3 n=vN;float s=n.z>.5?1.:n.y>.5?1.18:n.y<-.5?.34:.52;vec2 e=min(vF,1.-vF);float b=n.z>.5?1.-.16*vC.a*(1.-smoothstep(.04,.14,min(e.x,e.y))):1.;o=vec4(vC.rgb*mix(1.,s,vC.a)*b,1.);}`;
const COMP=`#include <dgcam>
#include <noise>
in vec2 vUV;out vec4 o;uniform sampler2D uC,uDp,uN;uniform float uAO,uMixN;uniform vec2 uPx;
float lz(vec2 u){float d=texture(uDp,u).r*2.-1.;return 2.*uNF.x*uNF.y/(uNF.y+uNF.x-d*(uNF.y-uNF.x));}
void main(){vec4 c=texture(uC,vUV);float z=lz(vUV);if(z<60.&&uAO>0.){float R=.42*.5/uFr.w/z;R=min(R,.09);float a=0.,w=0.;float rot=hash21(gl_FragCoord.xy)*6.283;vec2 as=vec2(uPx.x/uPx.y,1.);
  float zx=lz(vUV+vec2(uPx.x,0.))-lz(vUV-vec2(uPx.x,0.)),zy=lz(vUV+vec2(0.,uPx.y))-lz(vUV-vec2(0.,uPx.y));vec2 gr=clamp(vec2(zx/uPx.x,zy/uPx.y)*.5,-60.,60.);
  for(int i=0;i<14;i++){float t=(float(i)+.5)/14.,an=rot+float(i)*2.39996;vec2 d=vec2(cos(an),sin(an))*sqrt(t)*R*as;float dz=z+dot(gr,d)-lz(vUV+d);a+=smoothstep(.012,.10,dz)*smoothstep(1.1,.35,dz);}
  c.rgb*=1.-uAO*.80*a/14.;}
 vec3 n=texture(uN,vUV).rgb;o=vec4(n*uMixN*(1.-clamp(c.a,0.,1.))+c.rgb,1.);}`;
D.voxelRender=(ctx,T,cam,o={})=>{const{kit,gl,t}=ctx,w=T.w,h=T.h,hx=D.hx(t);const grow=o.grow??1,wire=o.wire??0,WR=o.wr??0,fade=o.fade??1;const pose=ctx.pose,lift=0;
  const A=kit.target('digital.vxA',w,h,{depth:true,samples:4}),B=kit.target('digital.vxB',w,h,{depth:true});const saz=D.sunAz(t),sunD=V.norm([Math.sin(saz),.10,-Math.cos(saz)]);
  const ring=new Float32Array(32);D.landings(t,1.1).sort((a,b)=>a.age-b.age).slice(0,8).forEach((e,i)=>ring.set([e.x,e.z,Math.max(e.age,.001),1],i*4));const X0=Math.floor(hx/C),land={uX0:((X0%4096)+4096)%4096,uFx:hx-X0*C,uGrid:[Math.round(24/C),Math.round(19/C)],uAge:t,uRing:ring};const nT=land.uGrid[0]*land.uGrid[1];const nL=grow>0?makeLoose(t,grow):0;
  const draw=(vp,shw)=>{const U={uVP:vp,uPal:D.palTex,uE:cam.eye,uSunD:sunD,uWire:shw?0:wire,uWR:WR,uT:t,uFade:fade,uShM:shw?.vp||M.id(),uSh:shw?.tex||kit.white};return U};
  const pas=(vp,sh)=>{const U={uVP:vp,uPal:D.palTex,uE:cam.eye,uSunD:sunD,uWire:sh?wire:0,uWR:WR,uT:t,uFade:fade,uFlat:o.flat??1,uGlass:.0,uLine:.55,uLw:1.6,uShM:sh?sh.vp:M.id(),uSh:sh?sh.tex:kit.white,uGrow:grow};const N='out vec4 o;void main(){o=vec4(1.);}';const g=o.sink||0;
    kit.set(sh?kit.program('digital.vh',HVS,HFS):kit.program('digital.vhd',HVS,N),{...U,uBones:pose.bones,uLift:lift,uGrow:o.hgrow??grow,uLine:1.35,uGlass:.9,uLw:1.15});if((o.hgrow??grow)>0)hv.draw(gl.TRIANGLES,36,0,hv.n);
    if(grow<=0)return;kit.set(sh?kit.program('digital.vt',TV,TF):kit.program('digital.vtd',TV,N),{...U,...land});col.draw(gl.TRIANGLES,36,0,nT);
    kit.set(sh?kit.program('digital.vl',LV,LF):kit.program('digital.vld',LV,N),U);loose.draw(gl.TRIANGLES,36,0,nL)};
  const sh=kit.shadow('digital.vsh',2048,{dir:[.40,.78,.48],center:[1.2,.6,-1.2],radius:8.5},vp=>pas(vp,null));
  kit.bind(A,[0,0,0,0]);
  if(o.sky!==false){kit.state();kit.quad(kit.program('digital.bg',null,D.BG),{uVox:1,...D.setCam(cam,w,h),uScr:D.scroll(t),uSunAz:saz,uTm:t,uCalm:1});if(o.skyFade!==undefined){gl.enable(gl.BLEND);gl.blendFunc(gl.ZERO,gl.CONSTANT_COLOR);gl.blendColor(o.skyFade,o.skyFade,o.skyFade,o.skyFade);kit.quad(kit.program('digital.vsk1',null,'out vec4 o;void main(){o=vec4(1.);}'),{});gl.disable(gl.BLEND)}}
  kit.state(true);pas(cam.vp,sh);
  if(o.relief){const r=o.relief;kit.state(true);kit.set(kit.program('digital.vrel',RV,RF_),{uVP:cam.vp,uL:r.L.tex[0],uLd:r.L.tex[1],uRes:[r.L.w,r.L.h],uE0:r.cam.eye,uF:r.cam.fwd,uR:r.cam.right,uU:r.cam.upv,uFr:r.cam.fr,uK:r.k,uOut:r.out});col.draw(gl.TRIANGLES,36,0,r.L.w*r.L.h)}
  kit.resolve(A,B,true);kit.state();kit.quad(kit.program('digital.vcomp',null,COMP),{...D.setCam(cam,w,h),uC:B.tex[0],uDp:B.depth,uN:o.under||kit.black||(kit.black=kit.dataTex(1,1,new Uint8Array([0,0,0,255]))),uAO:o.ao??1,uMixN:o.under?1:0,uPx:[1/w,1/h]},T)};
D.voxel=(ctx,T)=>{const{t}=ctx,asp=T.w/T.h,J=D.jit(ctx);const spec=D.camSpec(t,asp),cam=D.fromSpec(spec,asp,...J,.1,400);
  if(t<70.86){const c0=Object.create(ctx,{t:{value:Math.min(t,69.0)}});const tq=D.q60(t);const L=D.pixelSide(ctx,{w:T.w,h:T.h},{noHud:1,crt:0});const k=lin(69.02,69.85,t),out=lin(69.75,70.85,t);if(t<69.03){D.blit(ctx,L,T,0);return}
    const shy=-L.cam.fr[2]/L.cam.fr[3]*(1-ss(69.1,69.6,t));D.voxelRender(ctx,T,D.fromSpec(spec,asp,J[0],J[1]+shy,.1,400),{grow:ss(69.75,70.6,t),hgrow:ss(69.75,70.25,t),relief:{L,cam:L.cam,k,out},ao:ss(69.1,69.9,t)});return}
  D.voxelRender(ctx,T,cam,{})};
// 74.3 .. 76: faces drop off from the horse outwards, neon world comes up underneath
D.voxelOver=(ctx,T,cam)=>{const{kit,t}=ctx;const wr=Math.pow(lin(74.3,75.15,t),1.4)*30,N=kit.target('digital.vn',T.w,T.h,{depth:true});const kn=ss(74.45,75.3,t),hin=ss(74.75,75.75,t);const c2=ctx;D.neon(c2,N,cam,{k:kn,in:hin,horse:hin>0});
  const fade=1-ss(75.25,75.95,t);D.voxelRender(ctx,T,D.fromSpec(D.camSpec(t,T.w/T.h),T.w/T.h,...D.jit(ctx),.1,400),{wire:1,wr,fade,ao:1-ss(74.3,74.75,t),under:N.tex[0],flat:1-ss(74.85,75.5,t),grow:1-.999*ss(75.7,75.99,t),hgrow:1-ss(75.0,75.7,t),skyFade:1-ss(74.35,74.95,t)})};
RUN.styles.voxel={init:build,render(ctx,T,o={}){const asp=T.w/T.h;D.voxelRender(ctx,T,D.fromSpec(RUN.kit.sideSpec(asp),asp,...D.jit(ctx),.1,400),{})}};
})();
