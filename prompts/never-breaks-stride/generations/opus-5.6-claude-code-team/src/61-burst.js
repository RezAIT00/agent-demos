// DIGITAL — burst 80-90: neon horse breaks the screen glass, dissolves into a storm of light, lands as the real horse. t=90 is the beach at t=0.
(() => {
const {V,M,clock,ss,lin,clamp,lerp,chunks}=RUN, D=()=>RUN.digital;
const TC=80.93,TB=81.05,DIS0=82.15,DIS1=84.0,LA0=86.45,LA1=88.85; // crack, burst, body dissolves, coat lands
const NP=190000;let pts,shards,bits;const s5=(a,b,t)=>{const x=clamp((t-a)/(b-a));return x*x*x*(x*(x*6-15)+10)};
const lift=t=>.42*Math.pow(Math.sin(Math.PI*lin(80.15,83.6,t)),2);
const spec=(t,a)=>{const n=D().camSpec(Math.min(t,81),a);if(t<=81)return n;const b=RUN.scenes.beach.spec(t-90);const k=s5(81.6,86.8,t);if(k>=1)return b;const c=RUN.kit.camMix({...n,near:.05,far:400},b,k); // arc, never cut through the horse
  const p=(e,g)=>{const x=e[0]-g[0],z=e[2]-g[2];return[Math.atan2(z,x),Math.hypot(x,z)]},A=p(n.eye,n.target),B=p(b.eye,b.target),an=lerp(A[0],B[0],k),r=lerp(A[1],B[1],k)+.5*Math.sin(Math.PI*k)-.75*Math.pow(Math.sin(Math.PI*lin(81,84.4,t)),2);c.eye=[c.target[0]+Math.cos(an)*r,c.eye[1],c.target[2]+Math.sin(an)*r];c.up=[0,1,0];return c};
let sd0;const sT=t=>{ // glass time in real seconds: a hard kick, then the clock's slow motion
  const s=(clock.phase(t)-(sd0??(sd0=clock.phase(TB))))/2.1;return t<TB?0:s*.95+.085*(1-Math.exp(-(t-TB)*8))};
// ---- surface samples
const buildPts=kit=>{const m=RUN.Horse.mesh,R=RUN.rng(4242),nt=m.index.length/3,cum=new Float64Array(nt);let s=0;const P=i=>[m.pos[i*3],m.pos[i*3+1],m.pos[i*3+2]];
  for(let i=0;i<nt;i++){const a=P(m.index[i*3]),b=P(m.index[i*3+1]),c=P(m.index[i*3+2]);let ar=V.len(V.cross(V.sub(b,a),V.sub(c,a)));const rg=m.reg[m.index[i*3]*4];if(rg===1||rg===2)ar*=.30;s+=ar;cum[i]=s}
  const A={aPos:new Float32Array(NP*3),aNor:new Float32Array(NP*3),aBI:new Float32Array(NP*4),aBW:new Float32Array(NP*4),aReg:new Float32Array(NP*4),aUV:new Float32Array(NP*2)};let t=0;
  for(let i=0;i<NP;i++){const x=(i+R())/NP*s;while(t<nt-1&&cum[t]<x)t++;let u=R(),v=R();if(u+v>1){u=1-u;v=1-v}const id=[m.index[t*3],m.index[t*3+1],m.index[t*3+2]],w=[1-u-v,u,v];const k=id[w.indexOf(Math.max(...w))];
    for(let j=0;j<3;j++){A.aPos[i*3+j]=w[0]*m.pos[id[0]*3+j]+w[1]*m.pos[id[1]*3+j]+w[2]*m.pos[id[2]*3+j];A.aNor[i*3+j]=m.nor[k*3+j]}for(let j=0;j<4;j++){A.aBI[i*4+j]=m.bi[k*4+j];A.aBW[i*4+j]=m.bw[k*4+j]}A.aReg.set([m.reg[k*4],R(),R(),R()],i*4);A.aUV.set([R(),R()],i*2)}
  const o={};for(const k in A)o[k]=[A[k],k==='aUV'?2:k==='aPos'||k==='aNor'?3:4];return kit.mesh({attribs:o})};
// ---- radial fracture → thick shards. local = plane coords (a right, b up, d towards the lens)
const buildShards=kit=>{const R=RUN.rng(99),NS=25,rad=[0,.13,.30,.52,.82,1.22,1.78,2.55,3.6,5.2,7.2],th=.016;const J=rad.map((r,i)=>Array.from({length:NS},(_,s)=>{const a=(s+(R()-.5)*(i?.62:0)+Math.sin(s*2.1)*.15)/NS*2*Math.PI,q=i?r*(1+(R()-.5)*.30):0;return[Math.cos(a)*q,Math.sin(a)*q]}));
  const A={aPos:[],aNor:[],aBI:[],aReg:[]};const poly=p=>{const n=p.length,c=p.reduce((a,b)=>[a[0]+b[0]/n,a[1]+b[1]/n],[0,0]),seed=R(),sz=Math.max(...p.map(q=>Math.hypot(q[0]-c[0],q[1]-c[1])));
      const v=(q,d,N,e,k)=>{A.aPos.push(q[0]-c[0],q[1]-c[1],d);A.aNor.push(...N);A.aBI.push(c[0],c[1],q[0],q[1]);A.aReg.push(seed,e,k,sz)};
      let ar=0;for(let i=0;i<n;i++){const a=p[i],b=p[(i+1)%n];ar+=a[0]*b[1]-a[1]*b[0]}const o=ar>0?p:[...p].reverse();
      for(let i=0;i<n;i++){const a=o[i],b=o[(i+1)%n];for(const s of[1,-1]){v(c,s*th/2,[0,0,s],1,0);v(s>0?a:b,s*th/2,[0,0,s],0,0);v(s>0?b:a,s*th/2,[0,0,s],0,0)}const e=V.norm([b[1]-a[1],a[0]-b[0],0]);v(a,th/2,e,0,1);v(a,-th/2,e,0,1);v(b,-th/2,e,0,1);v(a,th/2,e,0,1);v(b,-th/2,e,0,1);v(b,th/2,e,0,1)}};
  for(let i=0;i<rad.length-1;i++)for(let s=0;s<NS;s++){const a=J[i][s],b=J[i][(s+1)%NS],c=J[i+1][(s+1)%NS],d=J[i+1][s];if(i===0){poly([a,d,c]);continue}const h=R();if(h<.34){poly([a,d,c]);poly([a,c,b])}else if(h<.62){poly([a,d,b]);poly([b,d,c])}else if(h<.8){const m=[(a[0]+b[0]+c[0]+d[0])/4+(R()-.5)*.1,(a[1]+b[1]+c[1]+d[1])/4+(R()-.5)*.1];poly([a,d,m]);poly([d,c,m]);poly([c,b,m]);poly([b,a,m])}else poly([a,d,c,b])}
  const o={};for(const k in A)o[k]=[new Float32Array(A[k]),k==='aPos'||k==='aNor'?3:4];return kit.mesh({attribs:o})};
chunks.dgglass=`
float gh(float n){return fract(sin(n*127.1+311.7)*43758.5453);}
mat3 rotA(vec3 u,float a){float c=cos(a),s=sin(a),t=1.-c;return mat3(t*u.x*u.x+c,t*u.x*u.y+s*u.z,t*u.x*u.z-s*u.y,t*u.x*u.y-s*u.z,t*u.y*u.y+c,t*u.y*u.z+s*u.x,t*u.x*u.z+s*u.y,t*u.y*u.z-s*u.x,t*u.z*u.z+c);}
// plane-space offset + spin of a piece resting at c (metres from the hit) after s real seconds
vec3 fly(vec2 c,float seed,float s,out float a){float r=length(c);vec2 d=c/max(r,1e-3);float h1=gh(seed*91.),h2=gh(seed*57.+3.),h3=gh(seed*23.+7.);float q=max(0.,s-r*.030-.03*h1*smoothstep(.3,2.,r));
 float vz=(.25+4.6*exp(-r*1.0))*(.45+.9*h1),vr=(.30+2.3*exp(-r*.9))*(.4+.9*h2);a=q*(2.+9.*h3*h3+3.*exp(-r))*(h2>.5?1.:-1.);return vec3(d*vr*q+vec2(0.,(h3-.35)*.9*q-2.6*q*q),vz*q);}
`;
const SV=`#include <dgglass>
in vec3 aPos,aNor;in vec4 aBI,aReg;uniform mat4 uVP;uniform vec3 uO,uX,uY,uZ;uniform float uS,uCr,uT;out vec3 vP,vN;out vec4 vR;out vec3 vQ;out float vAge;flat out float vSd;
vec3 W(vec3 p){return uX*p.x+uY*p.y+uZ*p.z;}
void main(){float a;vec3 f=fly(aBI.xy,aReg.x,uS,a);vec3 ax=normalize(vec3(gh(aReg.x*11.)-.5,gh(aReg.x*13.)-.5,(gh(aReg.x*17.)-.5)*.6)+vec3(-aBI.y,aBI.x,0.)*.25/max(length(aBI.xy),.2));mat3 R=rotA(ax,a);float go=clamp((uT-83.75-.75*gh(aReg.x*41.))/.62,0.,1.);f+=vec3(aBI.xy+f.xy,1.6)*go*go*.9;vec3 p=R*aPos*(1.-go*go*go)+vec3(aBI.xy,0.)+f;vP=uO+W(p);vN=W(R*aNor);vR=aReg;vSd=aReg.x;gl_Position=uVP*vec4(vP,1.);
 vec4 q=uVP*vec4(uO+W(vec3(aBI.zw,0.)),1.);vQ=vec3(q.xy*.5+.5*q.w,q.w);vAge=max(0.,uS-length(aBI.xy)*.030-.03*gh(aReg.x*91.));}`;
const SFS=`#include <color>
in vec3 vP,vN;in vec4 vR;in vec3 vQ;in float vAge;flat in float vSd;out vec4 o;uniform sampler2D uBG,uNeon;uniform vec3 uE,uRt,uUp;uniform vec2 uRes;uniform float uCrk,uS,uAspect,uNG;
float h1(float n){return fract(sin(n*127.1+311.7)*43758.5453);}
void main(){vec3 N=normalize(vN),v=normalize(uE-vP);if(dot(N,v)<0.)N=-N;float nv=max(dot(N,v),0.);vec2 uv=gl_FragCoord.xy/uRes,ruv=vQ.xy/vQ.z;vec2 n2=vec2(dot(N,uRt),dot(N,uUp));float r=length((ruv-.5)*vec2(uAspect,1.));
 float moved=smoothstep(0.,.03,vAge);
 float ed=smoothstep(.035/max(vR.w,.06),0.,vR.y);
 if(uS<=0.){ // still in the frame: neon picture, cracks racing outwards
  float rr=r*(.70+.60*h1(floor(atan(ruv.y-.5,ruv.x-.5)*7.)+3.))+.10*h1(vSd*23.);float on=step(rr,uCrk*1.5);vec2 of=(vec2(h1(vSd*7.),h1(vSd*9.))-.5)*.022*on;vec3 c=texture(uNeon,ruv+of).rgb;float w=fwidth(vR.y);float l=smoothstep(w*1.1+.002,0.,vR.y)*on*(.35+.65*h1(vSd*3.));c=c*(1.-.25*l*on)+vec3(1.1,1.7,2.1)*l*(.45+1.6*exp(-abs(rr-uCrk*1.5)*7.));o=vec4(c,1.);return;}
 float lod=1.2*(1.-nv);vec2 of=-n2*(.055+.10*ed);vec3 bg=vec3(textureLod(uBG,uv+of*.90,lod).r,textureLod(uBG,uv+of,lod).g,textureLod(uBG,uv+of*1.12,lod).b);
 vec3 R=reflect(-v,N);vec2 rv=clamp(uv+vec2(dot(R,uRt),dot(R,uUp))*.33,.02,.98);vec3 env=textureLod(uBG,rv,3.).rgb*1.25+vec3(.10,.13,.2);
 float F=.05+.95*pow(1.-nv,5.);float pane=step(.62,h1(vSd*53.));vec3 sk=textureLod(uBG,vec2(fract(h1(vSd*71.)+rv.x*.3),.70+.25*h1(vSd*83.)),2.5).rgb;float gz=.5+.5*dot(normalize(n2+1e-4),normalize(uv-.5+vec2(.0,.2)));env=mix(env,sk*(1.1+1.5*gz),pane);vec3 c=mix(bg*vec3(.90,.97,.96),env,clamp(F*1.15+pane*(.30+.38*gz),0.,1.));
 float sp=pow(max(dot(N,normalize(v+normalize(uRt*.55+uUp*.35-v*.35))),0.),180.);c+=vec3(1.,.72,.42)*sp*26.;
 // the picture still glowing in the glass, dying line by line
 float life=1.-smoothstep(.02,.20+.22*h1(vSd*31.),vAge);float ln=step(h1(floor(ruv.y*140.)+vSd*100.),life*1.4);vec3 ne=texture(uNeon,ruv).rgb*uNG;
 if(vR.z<.5){c=mix(c,ne+c*.12,life*ln*.96);vec3 dsp=.5+.5*cos(6.283*(vR.y*14.+n2.x*2.+vec3(0.,.33,.67)));c+=dsp*env*ed*.55*step(vR.y,.2)+vec3(.9,1.2,1.3)*ed*1.2*F;}
 else c=bg*vec3(.42,.60,.58)+env*(.18+.9*pow(1.-nv,2.))+vec3(.02,.10,.095)+ne*life*.4+vec3(1.,.8,.55)*sp*10.;
 o=vec4(c,1.);}`;
// splinters: tiny instanced triangles that glint
const BV=`#include <dgglass>
in vec2 aUV;uniform mat4 uVP;uniform vec3 uO,uX,uY,uZ,uE;uniform float uS,uT;out vec3 vC;void main(){float id=float(gl_InstanceID);float h1=gh(id*.731+1.),h2=gh(id*.417+2.),h3=gh(id*.913+3.),h4=gh(id*.271+4.);float r=.06+2.9*h1*h1,an=h2*6.2832;vec2 c=vec2(cos(an),sin(an))*r;float a;vec3 f=fly(c,h3,uS*1.12,a);f.xy*=1.+.9*h4;f.z*=.75+.9*h4;vec3 ax=normalize(vec3(h1,h3,h4)-.45);mat3 R=rotA(ax,a*3.+h4*6.);float s=(.004+.016*h4*h4*h4)*(1.-smoothstep(83.7,84.9,uT+h1*.4));vec2 q=vec2(aUV.x*2.-1.,aUV.y)*s*vec2(.5+h1,1.);vec3 p=R*vec3(q,0.)+vec3(c,0.)+f;vec3 P=uO+uX*p.x+uY*p.y+uZ*p.z;vec3 N=uX*(R[2].x)+uY*(R[2].y)+uZ*(R[2].z);vec3 v=normalize(uE-P);float g=pow(abs(dot(N,normalize(v+normalize(vec3(-.6,.35,-.7))))),60.);vC=vec3(.55,.62,.68)*.6+vec3(1.,.70,.38)*g*40.+mix(vec3(.2,1.2,1.8),vec3(1.7,.2,1.2),h2)*.9*exp(-uS*5.);gl_Position=uS<=0.?vec4(2,2,2,1):uVP*vec4(P,1.);}`;
// ---- the storm
const PV=`#include <horse>
#include <horsereveal>
uniform mat4 uVP;uniform vec3 uE;uniform float uT,uLift,uPx,uRef,uD0,uD1,uL0,uL1,uG,uFocus;in vec2 aUV;out vec4 vC;
float sm(float a,float b,float x){x=clamp((x-a)/(b-a),0.,1.);return x*x*x*(x*(x*6.-15.)+10.);}
vec3 swirl(vec3 p,float t){return vec3(sin(p.y*1.7+t*1.1)+.5*sin(p.z*3.9-t*1.7),sin(p.z*1.9+t*.9+1.3)+.5*sin(p.x*3.3+t*1.3),sin(p.x*1.5-t*1.0+2.1)+.5*sin(p.y*4.1+t*1.9));}
void main(){vec3 S,N;horseSkin(S,N);S.y+=uLift;float F=horseReveal(aPos),s1=aReg.y,s2=aReg.z,s3=aReg.w,s4=aUV.x,s5=aUV.y;
 float tb=mix(uD0,uD1,1.-F)+.12*s1,tl=mix(uL0,uL1,F)-.05+.22*s2*s2;bool ember=s5>.90;
 float a=uT-tb,env=sm(0.,1.5,a+.25*s2)*(ember?1.:1.-sm(tl-2.2+.5*s3,tl,uT));
 float bl=1.-exp(-max(a,0.)*1.25);bool run=!ember&&s5<.40;
 vec3 rd=normalize(vec3(s1,s2,s3)*2.-1.+1e-3),dir=normalize(N*.8+(S-vec3(.2,1.2,0.))*.55+rd*.8);
 vec3 Q1=S+dir*(.35+3.1*s4*s4*s4+.6*s3)*bl+vec3(1.5,.30,.35)*bl*s3*s3*1.7;Q1+=swirl(Q1*.8+s1*.4,uT*.7)*.26*bl;
 // comet of twisting ropes around the runner
 float xs=mix(2.9,-7.5,pow(s3,1.35))-(uT-86.)*.10,rope=floor(s1*5.);float w=.20+.55*s4*s4;float th=rope*1.2566+(s2-.5)*w*2.2+uT*1.05+xs*.92;
 float R=(.55+.17*max(0.,.6-xs))*smoothstep(3.7,1.2,xs)*(1.+(s4-.5)*w)+.05;
 vec3 Q2=vec3(xs,1.32+.10*max(0.,-xs)+cos(th)*R*.92,sin(th)*R*1.15);Q2+=swirl(Q2*.9+vec3(uT*.5,0.,0.)+s2*.25,uT*.6)*(.10+.045*max(0.,-xs));
 vec3 Q=mix(Q1,Q2,sm(83.3,85.9,uT+s1*.7-.35));
 if(ember){float k=max(uT-86.6-s1*.8,0.);Q.x-=k*(1.1+1.6*s2);Q.y+=k*(.10+.35*s3);}
 Q.y=.04+(Q.y>.24?Q.y-.04:.20*exp((Q.y-.24)*4.));
 vec3 P=mix(S,Q,env);if(run){float br=smoothstep(0.,.8,a);P=S+N*(.006+.045*s3*s3*br)+swirl(S*3.+s2,uT*1.3)*.012*br;if(s2>.86)P.x-=br*(.10+.5*s4*s4)*fract(uT*.9+s1*7.);}P.y+=sin(3.14159*env)*(s3-.35)*.35*step(a,99.)*step(3.,a)*(run?0.:1.);
 vec3 vv=normalize(uE-S);float rim=1.-abs(dot(N,vv));
 float land=ember?0.:smoothstep(tl-.02,tl+.02,uT);float dl=uT-tl;
 float tw=.55+.45*sin(uT*(9.+14.*s1)+s2*90.);
 vec3 neon=mix(vec3(.03,.80,1.9),vec3(1.9,.07,1.05),smoothstep(.35,.65,s1));neon=mix(neon,vec3(1.9,1.8,1.7),step(.88,s2));
 vec3 gold=mix(vec3(2.4,.34,.03),vec3(2.5,.95,.14),s2);gold=mix(gold,neon,step(.80,s4)*.75);
 float ctr=smoothstep(.30,.85,max(rim,smoothstep(1.0,.55,aPos.y)*.62));vec3 deep=mix(mix(vec3(1.9,.16,.95),vec3(.75,.22,2.0),step(.6,s1)),vec3(2.7,1.35,.38),ctr);deep=mix(deep,vec3(2.6,2.2,1.7),step(.86,s2)*(.35+.65*ctr));vec3 c=mix(neon,run?deep:gold,sm(83.2,85.6,uT+s1*.8-.4));
 float I=a<0.?0.:smoothstep(0.,.10,a);I*=1.+2.4*exp(-max(a,0.)*3.5);I*=mix(.55,1.5,tw)*mix(.30,1.,smoothstep(.2,2.4,a));I*=1.+3.2*exp(-dl*dl*60.)*(1.-step(.9,s5));
 I*=mix(1.,exp(-max(dl,0.)*6.5),land);if(ember)I*=1.-smoothstep(87.4,89.35,uT+s2*.5-.25);I*=1.-smoothstep(89.2,89.5,uT);
 if(!run)I*=mix(1.,smoothstep(3.0,1.5,xs)*(.55+1.1*smoothstep(.75,.0,w)),sm(83.3,85.9,uT+s1*.7-.35)*env);
 if(run)I*=(.42+2.6*ctr*ctr)*1.05*(.35+1.5*pow(.5+.5*sin(uT*(5.+9.*s1)+s2*90.),3.));else I*=mix(1.,.30,exp(-dot(P-vec3(.1,1.2,0.),P-vec3(.1,1.2,0.))*.55)*(1.-smoothstep(tl-.5,tl,uT)));
 float sz=(run?.0068:.0042+.0105*pow(s4,6.)+.003*s2)*(1.+.7*exp(-max(a,0.)*3.));
 if(uRef>.5){vec3 m=vec3(P.x,-P.y,P.z);float k=uE.y/(uE.y+P.y);vec3 q=uE+(m-uE)*k;float amp=.05+.10*(1.-k);q.x+=sin(q.z*17.+q.x*6.+uT*3.1)*amp*.35;q.z+=(sin(q.x*13.-uT*2.3+s1*3.)+(s5-.5)*1.2)*amp;vec3 vd=normalize(q-uE);float fr=.06+.94*pow(1.-abs(vd.y),4.);I*=fr*.55*exp(-P.y*.22);q-=vd*.16;q.y+=.015;gl_Position=uVP*vec4(q,1.);sz*=k*1.25;}
 else gl_Position=uVP*vec4(P,1.);
 float px=sz*uPx/max(gl_Position.w,.05);float coc=abs(1./max(gl_Position.w,.05)-1./uFocus)*uPx*.0045;float big=sqrt(px*px+coc*coc);float cl=clamp(big,1.15,54.);float al=(px*px)/(cl*cl);gl_PointSize=cl*1.9;if(I<=.002||gl_Position.w<.12)gl_Position=vec4(2,2,2,1);
 vC=vec4(c*I*uG*min(al,1.),coc>px*1.5?1.:0.);}`;
const PF=`in vec4 vC;out vec4 o;void main(){vec2 q=gl_PointCoord*2.-1.;float r=dot(q,q);if(r>1.)discard;float a=mix(exp(-r*4.2),smoothstep(1.,.72,r)*.42,vC.a);o=vec4(vC.rgb*a,0.);}`;
const BF=`#include <horsereveal>
in vec3 vP,vN,vB,vNB;in vec4 vR;out vec4 o;uniform vec3 uE;uniform float uDiss,uIn,uT;void main(){float hr=horseReveal(vB);if(uDiss<1.&&1.-hr>=uDiss)discard;if(uIn>0.&&hr<=uIn)discard;vec3 N=normalize(vN),v=normalize(uE-vP);float nv=abs(dot(N,v)),rim=pow(1.-nv,2.4);bool hair=vR.x>.5&&vR.x<2.5;
 vec3 c=mix(vec3(.030,.012,.045),vec3(.055,.012,.060),smoothstep(83.5,86.,uT));c+=mix(vec3(.15,.9,1.5),vec3(3.6,1.35,.30),smoothstep(83.2,85.6,uT))*rim*(hair?.4:1.25);float a=hair?.62:.80;
 float e=exp(-(hr-uIn)*20.)*step(.001,uIn);c+=vec3(3.4,1.5,.45)*e*1.3;o=vec4(c*a,a);}`;
const NVV=`in vec2 aUV;uniform float uT,uAsp,uTB;out vec2 q;flat out float vI;out float vA;float h(float n){return fract(sin(n*127.1+311.7)*43758.5453);}void main(){float i=float(gl_InstanceID);vI=i;float t0=uTB+.12+i*.19+.1*h(i),a=(uT-t0)/(1.+.6*h(i+20.));q=vec2(aUV.x*4.-2.,aUV.y*4.-1.4);float an=i*2.39996+.4,r=.12+1.35*a*a+.25*a;float s=(.10+.55*a*a)*(.55+.7*h(i+5.));float ro=h(i+9.)*6.3+a*(h(i+3.)-.5)*3.;vec2 p=mat2(cos(ro),sin(ro),-sin(ro),cos(ro))*(q*vec2(1.,.45+.55*abs(cos(a*2.6+i))))*s+vec2(cos(an)*uAsp*.75,sin(an))*r;vA=smoothstep(.0,.22,a)*(1.-smoothstep(.85,1.,a));gl_Position=a<=0.||a>=1.?vec4(2,2,2,1):vec4(p/vec2(uAsp,1.),0.,1.);}`;
const NFF=`in vec2 q;flat in float vI;in float vA;out vec4 o;uniform sampler2D uBG;uniform float uAsp;float h(float n){return fract(sin(n*127.1+311.7)*43758.5453);}void main(){float d=-1e3;for(int k=0;k<4;k++){float a=float(k)*1.5708+(h(vI*7.+float(k)*3.1)-.5)*1.5;d=max(d,dot(q,vec2(cos(a),sin(a)))-(.10+.72*h(vI*3.+float(k)*5.)));}float al=smoothstep(.13,-.17,d);if(al<.004)discard;vec2 uv=gl_FragCoord.xy/vec2(textureSize(uBG,0));vec2 of=(vec2(h(vI),h(vI+7.))-.5)*.34+q*.035;vec3 c=vec3(textureLod(uBG,clamp(uv+of*.92,.01,.99),4.).r,textureLod(uBG,clamp(uv+of,.01,.99),4.).g,textureLod(uBG,clamp(uv+of*1.08,.01,.99),4.).b);float ed=smoothstep(-.30,-.02,d);vec3 dp=.5+.5*cos(6.283*(d*2.2+vec3(0.,.33,.67)));c=c*(1.08+.25*h(vI*5.))+dp*c*ed*.34+c*ed*.35;o=vec4(c,al*vA*.86);}`;
let gl0;const plane=a=>{ // glass plane fixed when it is hit
  if(gl0&&gl0.a===a)return gl0;const s=spec(TB,a),F=V.norm(V.sub(s.target,s.eye)),X=V.norm(V.cross(F,[0,1,0])),Y=V.cross(X,F);return gl0={a,O:V.add(s.eye,V.mul(F,2.75)),X,Y,Z:V.mul(F,-1)}};
RUN.scenes.burst={
 init(kit){pts=buildPts(kit);shards=buildShards(kit);bits=kit.mesh({attribs:{aUV:[new Float32Array([0,0,1,0,.5,1]),2]}})},
 render(ctx,T){const{kit,gl,t}=ctx,d=D(),asp=T.w/T.h;const sp=spec(t,asp);const cam=d.fromSpec(sp,asp,...d.jit(ctx),sp.near||.05,sp.far||400);
  if(t>=89.5){const c=RUN.makeCtx(t-90,ctx);RUN.scenes.beach.render(c,T,{horse:1});Object.assign(ctx.out,c.out);return}
  const L=lift(t),pose=ctx.pose,G=plane(asp),S=sT(t),glass=t>=TC&&t<85.15;
  const shardU={uVP:cam.vp,uO:G.O,uX:G.X,uY:G.Y,uZ:G.Z,uS:S,uT:t,uE:cam.eye,uRt:cam.right,uUp:cam.upv,uRes:[T.w,T.h],uAspect:asp};
  const neonW=X=>{const o=RUN.lift;RUN.lift=()=>L;try{d.neon(ctx,X,cam,{})}finally{RUN.lift=o}};
  if(t<TB){ctx.out.tonemap=0;if(!glass){neonW(T);return}
    const N=kit.target('burst.neon',T.w,T.h,{depth:true});neonW(N);kit.bind(T,[0,0,0,1]);kit.state(true);kit.set(kit.program('burst.shard',SV,SFS),{...shardU,uBG:N.tex[0],uNeon:N.tex[0],uCrk:lin(TC,TB,t)*1.15,uNG:1});shards.draw();ctx.out.flash=0;return}
  // the beach behind everything
  const bc=RUN.makeCtx(t-90,ctx),k=t<LA0?0:lin(LA0,LA1,t);RUN.scenes.beach.render(bc,T,{horse:k,cam:sp});Object.assign(ctx.out,bc.out);ctx.out.tonemap=1;ctx.out.flash=1.6*Math.exp(-(t-TB)*44);
  let N=null;if(glass){N=kit.target('burst.neon',T.w,T.h,{depth:true});if(t<83.2)neonW(N);else kit.bind(N,[0,0,0,1])}
  kit.bind(T);const diss=lin(DIS0,DIS1,t);const glow=ss(TB,TB+.3,t)*(1-ss(84.2,86.4,t));
  if(glow>0)d.halo(ctx,cam,glow*(.35+.9*Math.exp(-Math.pow((t-82.9)*1.3,2))),[-1,1.3+L,0],[1.3,1.6+L,0],[.30,.85,1.5],[1.1,.28,.75]);
  if(diss<1){d.neonHorse(ctx,cam,{lift:L,diss,gain:1.7,pose});kit.state(true,'add');gl.depthMask(false);const o=RUN.lift;RUN.lift=()=>L;try{d.segs(ctx,cam,d.trails(t,pose),2.2*(1-diss))}finally{RUN.lift=o}gl.depthMask(true)}
  if(diss>0&&k<1){ // the runner never leaves: a body of dark glass under the grains
   kit.state(true,'premul');kit.set(kit.program('burst.body',d.HV,BF),{uVP:cam.vp,uM:M.trans(0,L*(1-ss(83,84,t)),0),uE:cam.eye,uDiss:diss,uIn:k,uT:t});RUN.Horse.draw(kit,kit.program('burst.body',d.HV,BF),pose)}
  const near_=()=>{const B=kit.target('burst.bg',T.w,T.h,{mips:true});kit.state(false,'alpha');kit.set(kit.program('burst.near',NVV,NFF),{uT:t,uAsp:asp,uBG:B.tex[0],uTB:TB});kit.gl.bindVertexArray(bits.vao);gl.drawArraysInstanced(gl.TRIANGLES,0,3,11)};
  const storm=()=>{if(t<DIS0)return;const P=kit.program('burst.storm',PV,PF);const u={uVP:cam.vp,uE:cam.eye,uT:t,uLift:L*(1-ss(83,84,t)),uPx:T.h/2/Math.tan(sp.fov*Math.PI/360),uD0:DIS0,uD1:DIS1,uL0:LA0,uL1:LA1,uBones:pose.bones,uFocus:Math.max(1,V.len(V.sub(cam.eye,[.2,1.2,0])))};
    kit.state(true,'add');gl.depthMask(false);kit.set(P,{...u,uRef:1,uG:1.2});pts.draw(gl.POINTS);kit.set(P,{...u,uRef:0,uG:2.1});pts.draw(gl.POINTS);gl.depthMask(true)};
  storm();
  if(glass){const B=kit.target('burst.bg',T.w,T.h,{mips:true});kit.copy(T.tex[0],B);kit.genMips(B);kit.bind(T);kit.state(true);kit.set(kit.program('burst.shard',SV,SFS),{...shardU,uBG:B.tex[0],uNeon:N.tex[0],uCrk:9,uNG:1.5});shards.draw();
    kit.set(kit.program('burst.bits',BV,'in vec3 vC;out vec4 o;void main(){o=vec4(vC,1.);}'),shardU);bits.draw(gl.TRIANGLES,3,0,7000);near_()}
 }};
})();
