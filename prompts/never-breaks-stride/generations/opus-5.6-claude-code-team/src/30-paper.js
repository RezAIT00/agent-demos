// PAPER — owned by agent PAPER. Desk set (shared), pencil + blank styles, page flips, the leap off the paper.
(() => { const {M,V,ss,lerp,clamp,keys,chunks}=RUN; const D=RUN.DESK, PY=.42; // PY = height of the open page above the desk top
const PW=D.pageW, PH=D.pageH, SX=-PW/2;

// ================================================================== shared GLSL
chunks.deskenv=`
#include <noise>
#include <desklight>
// soft studio environment for reflections. rough 0 = mirror
vec3 studioEnv(vec3 d,float rough){float s=.03+rough*.9;vec3 c=mix(vec3(.050,.033,.024),vec3(.115,.098,.090),smoothstep(-.3,.9,d.y));
 vec3 w=DESK_KEY_DIR,u=normalize(cross(vec3(0,1,0),w)),v=cross(w,u);float f=dot(d,w);vec2 q=vec2(dot(d,u),dot(d,v))/max(f,.05);
 vec2 e=smoothstep(vec2(s),vec2(-s),abs(q)-vec2(.46,.34));float bars=mix(smoothstep(.012,.03,abs(q.x))*smoothstep(.012,.03,abs(q.y-.02)),1.,smoothstep(.05,.3,rough));
 c+=step(0.,f)*e.x*e.y*bars*vec3(8.5,7.0,5.2)/(1.+rough*rough*14.);
 vec3 l=normalize(vec3(.62,.42,-.66));float g=max(dot(d,l),0.);c+=vec3(1.9,1.05,.42)*pow(g,mix(90.,4.,sqrt(rough)))*mix(1.5,.35,rough);
 vec3 r=normalize(vec3(-.75,.25,-.61));g=max(dot(d,r),0.);c+=vec3(.42,.42,.44)*pow(g,mix(40.,5.,sqrt(rough)))*mix(1.0,.22,rough);return c;}
// blurred studio room seen past the desk
vec3 studioRoom(vec3 ro,vec3 rd){vec3 lo=vec3(-120.,-60.,-78.),hi=vec3(290.,95.,90.);vec3 a=(lo-ro)/rd,b=(hi-ro)/rd,m=max(a,b);float t=min(m.x,min(m.y,m.z));vec3 p=ro+rd*t;
 vec2 q=m.z<=min(m.x,m.y)?p.xy:m.x<=m.y?p.zy+vec2(37.,0.):p.xz*vec2(1.,.4);
 float h=smoothstep(-40.,70.,q.y);vec3 c=mix(vec3(.050,.028,.018),vec3(.090,.074,.070),h);
 // shelves with soft coloured shapes
 float sy=q.y/19.;float row=floor(sy);float fy=fract(sy);float n=0.;
 for(int i=0;i<2;i++){float cx=q.x/(8.+5.*float(i))+hash11(row*7.3+float(i)*3.1)*9.;float id=floor(cx);float r=hash21(vec2(id,row+float(i)*19.));float hh=.25+.55*hash21(vec2(id+7.,row));float fx=fract(cx);
  float m2=smoothstep(.02,.2,fx)*smoothstep(.98,.8,fx)*smoothstep(hh+.12,hh-.12,fy)*smoothstep(-.02,.12,fy)*step(.3,r);
  vec3 k=mix(vec3(.17,.07,.035),mix(vec3(.05,.10,.12),vec3(.22,.15,.07),fract(r*7.)),fract(r*13.));c=mix(c,k*(.55+.8*h),m2*.75);}
 c*=1.-.45*smoothstep(.10,.0,abs(fy-.97))*step(0.,q.y);
 // tall window glow, far left and one in the middle
 vec2 w=abs(vec2(mod(q.x+60.,170.)-60.,q.y-38.))-vec2(17.,30.);float win=smoothstep(6.,-5.,max(w.x,w.y));vec2 wb=abs(fract(vec2(mod(q.x+60.,170.)-60.,q.y-38.)/vec2(17.,20.))-.5);c+=win*vec3(.62,.60,.60)*(.35+.65*smoothstep(.5,.40,max(wb.x,wb.y)));
 // a few soft lights far away, very different in size and strength
 for(int i=0;i<2;i++){float sc=i==0?46.:29.;vec2 g=q/sc+vec2(.23,.31+float(i)*.37);vec2 id=floor(g);vec2 h=hash22(id*1.3+float(i)*31.);float k=hash21(id+3.+float(i)*7.);float r=mix(.045,.15,k*k);float dd=length(fract(g)-.5-(h-.5)*.55);float on=step(i==0?.62:.80,hash21(id*1.7+float(i)*5.));
  float disc=smoothstep(r*1.12,r*.62,dd)*(.75+.35*smoothstep(r*.9,0.,dd))+.10*exp(-dd*dd/(r*r*5.));c+=on*disc*mix(vec3(1.5,.66,.20),vec3(1.05,.82,.52),h.x)*mix(.10,.62,h.y*h.y)*smoothstep(-20.,6.,q.y)*(1.-win*.7);}
 return c;}
`;
// graphite hatching that sticks to the body. b = bind-pose position, n = normal, tone 0..1 (1 = dark), returns graphite amount 0..1
chunks.hatch=`
float gline(float x,float w,float aa){float f=abs(fract(x)-.5)*2.;return smoothstep(1.-w-aa,1.-w+aa,f);}
float hatchLayer(vec2 p,float ang,float freq,float w,float sd,sampler2D nz){float c=cos(ang),s=sin(ang);vec2 q=vec2(c*p.x+s*p.y,-s*p.x+c*p.y);
 float wob=texture(nz,q*vec2(.05,.35)+sd).r-.5;float k=q.y*freq+wob*1.6;float id=floor(k);float seg=texture(nz,vec2(q.x*.17+id*.37,id*.231+sd)).r;
 float aa=clamp(fwidth(k)*1.4,.02,.95);float ln=gline(k,w*(.55+.9*seg),aa);return ln*smoothstep(.22,.55,seg+w*.35)*(1.-smoothstep(.7,1.5,fwidth(k)))+w*.42*smoothstep(.7,1.5,fwidth(k));}
`;

// ================================================================== geometry (static, one mesh)
const G={p:[],n:[],r:[],c:[],l:[],i:[]};
const vx=(m,p,n,r,c,l)=>{const P=M.pt(m,p),N=V.norm(M.dir(m,n));G.p.push(P[0],P[1],P[2]);G.n.push(N[0],N[1],N[2]);G.r.push(...r);G.c.push(...c);G.l.push(...l);return G.p.length/3-1};
const T3=(x,y,z,ry=0,s=1)=>M.chain(M.trans(x,y,z),M.rotY(ry),M.scale(s));
const LIE=(x,z,ry,R,roll=0,tip=0)=>M.chain(M.trans(x,R,z),M.rotY(ry),M.rotZ(-Math.PI/2+tip),M.rotY(roll)); // local +y lies along the desk
// materials: 1 plain 2 rawwood 3 paper 4 metal 5 inkglass 6 pencil 7 page stack 8 bristle 9 label 10 emissive 11 ruler 12 mat 13 cloth cover 14 wet paint 15 eraser
const lathe=(m,prof,o)=>{const seg=o.seg||28,N=prof.length,tot=prof[N-1][1]||1,sn=[];for(let i=0;i<N-1;i++){const dr=prof[i+1][0]-prof[i][0],dy=prof[i+1][1]-prof[i][1],l=Math.hypot(dr,dy)||1;sn.push([dy/l,-dr/l])}
  const nm=(i,j)=>{const a=sn[i],b=sn[j];if(!b||a[0]*b[0]+a[1]*b[1]<.72)return a;const x=a[0]+b[0],y=a[1]+b[1],l=Math.hypot(x,y);return[x/l,y/l]};
  for(let i=0;i<N-1;i++){const A=prof[i],B=prof[i+1],na=nm(i,i-1),nb=nm(i,i+1),mt=A[2]??o.mat;const base=G.p.length/3;
    for(const[q,n]of[[A,na],[B,nb]])for(let j=0;j<=seg;j++){const a=2*Math.PI*j/seg,c=Math.cos(a),s=Math.sin(a),e=o.flat?(o.flat(q[1]/tot)):[1,1];vx(m,[q[0]*c*e[0],q[1],q[0]*s*e[1]],[n[0]*c/Math.max(e[0],.15),n[1],n[0]*s/Math.max(e[1],.15)],[mt,j/seg,q[1]/tot,o.seed||0],[...(A[3]||o.col),A[4]??o.rough??.5],[q[0]*c,q[1],q[0]*s,tot])}
    for(let j=0;j<seg;j++){const a=base+j,b=a+seg+1;G.i.push(a,b,a+1,a+1,b,b+1)}}};
const rbox=(m,hx,hy,hz,r,o)=>{const h=[hx,hy,hz],g=k=>[-h[k],-h[k]+r*.3,-h[k]+r,0,h[k]-r,h[k]-r*.3,h[k]];
  for(let ax=0;ax<3;ax++)for(const sg of[-1,1]){const u=(ax+1)%3,v=(ax+2)%3,gu=g(u),gv=g(v),b=G.p.length/3;for(const a of gu)for(const c of gv){const p=[0,0,0];p[ax]=sg*h[ax];p[u]=a;p[v]=c;const q=p.map((x,i)=>clamp(x,-(h[i]-r),h[i]-r));const n=V.norm(V.sub(p,q));vx(m,V.add(q,V.mul(n,r)),n,[o.mat,(p[0]/hx+1)/2,(p[1]/hy+1)/2,o.seed||0],[...o.col,o.rough??.5],[...p,hx])}
    for(let i=0;i<6;i++)for(let j=0;j<6;j++){const a=b+i*7+j;G.i.push(a,a+1,a+7,a+7,a+1,a+8)}}};
const pencil=(m,L,R,col,seed,o={})=>{const cl=R*6,seg=36,ys=[0,L*.5,L-cl*1.16];for(let i=0;i<=12;i++)ys.push(L-cl*1.12+cl*1.1*i/12);const hex=a=>{const k=((a%(Math.PI/3))+Math.PI/3)%(Math.PI/3)-Math.PI/6;return[R*.9/Math.cos(k),k]};const b=G.p.length/3;
  for(const y of ys)for(let j=0;j<=seg;j++){const a=2*Math.PI*j/seg,[hr,k]=hex(a),cr=Math.max(.02*R,(L-y)/cl*R*1.05),r=Math.min(hr,cr),fa=a-k*.75,con=cr<hr;const n=con?[Math.cos(a),R/cl,Math.sin(a)]:[Math.cos(fa),0,Math.sin(fa)];vx(m,[r*Math.cos(a),y,r*Math.sin(a)],n,[6,R,cl,seed],[...col,.28],[hr,y,(L-y)/cl*R*1.05,L])}
  for(let i=0;i<ys.length-1;i++)for(let j=0;j<seg;j++){const a=b+i*(seg+1)+j,c=a+seg+1;G.i.push(a,c,a+1,a+1,c,c+1)}
  if(o.er)lathe(m,[[0,-R*4.6],[R*.75,-R*4.5],[R*.86,-R*4.1],[R*.86,-R*2.4,4,[.80,.62,.30],.25],[R*.95,-R*2.4,4,[.80,.62,.30],.25],[R*.88,-R*1.9,4,[.80,.62,.30],.25],[R*.96,-R*1.4,4,[.80,.62,.30],.25],[R*.88,-R*.9,4,[.80,.62,.30],.25],[R*.98,0,4,[.80,.62,.30],.25]],{mat:1,col:[.75,.32,.30],rough:.8,seg:24});else lathe(m,[[0,-.001],[R*.9,0]],{mat:2,col:[.70,.47,.28],rough:.7,seg:24})};
const brush=(m,L,R,col,tip,seed)=>{lathe(m,[[0,0],[R*.35,.02*L],[R*.5,.06*L],[R*.62,.3*L],[R*.95,.55*L],[R,.62*L],[R*.8,.72*L]],{mat:1,col,rough:.18,seed,seg:20});lathe(m,[[R*.82,.70*L],[R*.90,.705*L],[R*.86,.715*L],[R*.9,.73*L],[R*.95,.80*L],[R*1.02,.81*L],[R*.98,.85*L]],{mat:4,col:[.82,.80,.76],rough:.22,seg:20});
  lathe(m,[[R*.95,.85*L],[R*1.22,.89*L],[R*1.12,.94*L],[R*.6,.98*L],[R*.06,L]],{mat:8,col:tip,rough:.55,seed,seg:20})};
const jar=(x,z,R,H,col,rough,seed,fill)=>{const m=T3(x,0,z,seed);lathe(m,[[0,0],[R*.88,0],[R*.97,.06*H],[R,.16*H],[R,.88*H],[R*.97,.95*H],[R*.99,H],[R*.92,H*1.012],[R*.88,H],[R*.87,.3*H],[0,.28*H]],{mat:1,col,rough,seed,seg:48});
  const r=RUN.rng(seed*977+5|0);for(let i=0;i<fill;i++){const a=r()*6.28,tilt=.10+.16*r(),L=H*(1.55+.75*r());const mm=M.chain(M.trans(x+Math.cos(a)*R*.25,.3*H,z+Math.sin(a)*R*.25),M.rotY(-a),M.rotZ(-tilt),M.rotY(r()*6));const pc=PAL[(r()*PAL.length)|0];
    if(r()<.62)brush(mm,L,.12+.10*r(),BR[(r()*BR.length)|0],r()<.5?[.32,.19,.10]:pc,i);else pencil(mm,L*.86,.16,PC[(r()*PC.length)|0],i,{})}};
const PAL=[[.62,.035,.03],[.03,.10,.42],[.80,.42,.03],[.03,.26,.18],[.72,.68,.60],[.35,.05,.22],[.82,.22,.04],[.05,.32,.42]];
const PC=[[.68,.31,.02],[.05,.13,.09],[.42,.03,.03],[.03,.05,.12],[.62,.60,.55],[.02,.16,.28]];
const BR=[[.30,.05,.02],[.015,.015,.02],[.42,.22,.06],[.03,.10,.20],[.55,.50,.42]];
const bottle=(x,z,R,H,ink,cap,seed)=>{const m=T3(x,0,z,seed*2.1);lathe(m,[[0,0],[R*.93,0],[R,.05*H],[R,.60*H],[R*.93,.70*H],[R*.55,.79*H],[R*.52,.80*H]],{mat:5,col:ink,rough:.05,seed,seg:40});lathe(m,[[R*.52,.78*H],[R*.62,.79*H],[R*.62,.98*H],[R*.56,H],[0,H]],{mat:1,col:cap,rough:.3,seg:40});lathe(m,[[R*1.006,.13*H],[R*1.006,.54*H]],{mat:9,col:[.80,.74,.62],rough:.75,seed,seg:40})};
const tube=(m,L,R,col,seed)=>{lathe(m,[[R*.05,0],[R,.004*L],[R*1.0,.10*L],[R,.5*L],[R,.84*L],[R*.96,.87*L],[R*.45,.90*L],[R*.42,.92*L]],{mat:4,col:[.82,.82,.80],rough:.34,seed,seg:36,flat:v=>{const k=ss(.02,.62,v);return[lerp(1.42,1,k),lerp(.06,1,k)]}});
  lathe(m,[[R*1.012,.30*L],[R*1.012,.80*L]],{mat:9,col,rough:.4,seed,seg:36,flat:v=>{const k=ss(.02,.62,v);return[lerp(1.42,1,k)*1.003,lerp(.06,1,k)*1.003]}});lathe(m,[[R*.42,.90*L],[R*.55,.905*L],[R*.5,L],[0,L]],{mat:1,col:[.05,.05,.055],rough:.45,seg:24})};
const ico=(()=>{const g=(1+Math.sqrt(5))/2;let P=[[-1,g,0],[1,g,0],[-1,-g,0],[1,-g,0],[0,-1,g],[0,1,g],[0,-1,-g],[0,1,-g],[g,0,-1],[g,0,1],[-g,0,-1],[-g,0,1]].map(V.norm),F=[[0,11,5],[0,5,1],[0,1,7],[0,7,10],[0,10,11],[1,5,9],[5,11,4],[11,10,2],[10,7,6],[7,1,8],[3,9,4],[3,4,2],[3,2,6],[3,6,8],[3,8,9],[4,9,5],[2,4,11],[6,2,10],[8,6,7],[9,8,1]];const c={};const mid=(a,b)=>{const k=a<b?a+'_'+b:b+'_'+a;return c[k]??(c[k]=P.push(V.norm(V.add(P[a],P[b])))-1)};
  for(let q=0;q<4;q++)F=F.flatMap(([a,b,d])=>{const x=mid(a,b),y=mid(b,d),z=mid(d,a);return[[a,x,z],[b,y,x],[d,z,y],[x,y,z]]});return{P,F}})();
const crumple=(x,z,R,seed)=>{const r=RUN.rng(seed*31+7),a=r()*3;if(seed%3===1){for(let i=0;i<9;i++)rbox(M.chain(M.trans(x+(r()-.5)*.03,.035+.066*i,z+(r()-.5)*.03),M.rotY(a+(r()-.5)*.07)),.95,.034,.95,.006,{mat:9.4,col:[.78,.60,.13],rough:.85})} // pad of notes
  else if(seed%3===2)tape(x,z,[[.62,.60,.54],[.10,.28,.30]][seed%2],seed);
  else{const m=T3(x,.36,z,a);rbox(m,.62,.36,.40,.05,{mat:4,col:[.72,.72,.74],rough:.34});lathe(M.chain(m,M.trans(.63,0,0),M.rotZ(-Math.PI/2)),[[.0,.0],[.22,0],[.24,.015]],{mat:1,col:[.01,.01,.01],rough:.6,seg:28});rbox(M.chain(m,M.trans(0,.375,0),M.rotZ(.06)),.50,.018,.30,.012,{mat:4,col:[.85,.85,.88],rough:.12});for(let i=0;i<4;i++)shaving(x+1+r()*.9,z+(r()-.5)*1.2,.22+.2*r(),seed*9+i)}};
const shaving=(x,z,R,seed)=>{const r=RUN.rng(seed*17+3);const n=26,b=G.p.length/3,a0=r()*6.28,tw=4+4*r(),m=M.chain(M.trans(x,.02,z),M.rotY(r()*6),M.rotX(.5+r()));for(let i=0;i<=n;i++){const a=a0+tw*i/n,rr=R*(.35+.65*i/n);for(let j=0;j<2;j++){const q=rr*(j?1:.45),y=j?.10*R*Math.sin(a*7):R*.5;vx(m,[q*Math.cos(a),y+R*.25*i/n,q*Math.sin(a)],[Math.cos(a)*.6,.8,Math.sin(a)*.6],[j?2:2,i/n,j,seed],[...(j?[.62,.24,.03]:[.76,.55,.34]),.6],[q,y,a,1])}}for(let i=0;i<n;i++){const a=b+i*2;G.i.push(a,a+1,a+2,a+2,a+1,a+3)}};
const crumb=(x,z,s,seed,col)=>{const r=RUN.rng(seed*13+1);rbox(M.chain(M.trans(x,s*.4,z),M.rotY(r()*6),M.rotX(r()*2)),s*(.6+r()),s*.4,s*.5,s*.2,{mat:1,col,rough:.9})};
const books=(x,z,seed,n)=>{const r=RUN.rng(seed*71+9);let y=0;for(let i=0;i<n;i++){const h=.32+.4*r(),w=3.6+1.2*r(),d=2.5+.6*r(),a=(r()-.5)*.5,c=[[.20,.035,.03],[.03,.09,.13],[.30,.19,.07],[.06,.12,.07],[.32,.29,.25]][(r()*5)|0];const at=dy=>M.chain(M.trans(x,y+dy,z),M.rotY(a));rbox(at(.05),w,.05,d,.04,{mat:13,col:c,rough:.7,seed:i});rbox(at(h-.05),w,.05,d,.04,{mat:13,col:c,rough:.7,seed:i});rbox(M.mul(at(h/2),M.trans(-w+.05,0,0)),.05,h/2,d,.05,{mat:13,col:c,rough:.7,seed:i});rbox(M.mul(at(h/2),M.trans(-.06,0,0)),w-.1,h/2-.09,d-.12,.01,{mat:7,col:[.74,.68,.56],rough:.85,seed:i});y+=h}return y};
const palette=(x,z,seed)=>{const r=RUN.rng(seed*3+2);const m=T3(x,0,z);lathe(m,[[0,.04],[1.9,.04],[2.35,.22],[2.42,.26],[2.44,.20],[1.98,0],[0,0]].reverse().map(p=>p),{mat:1,col:[.80,.79,.76],rough:.12,seg:56});for(let i=0;i<8;i++){const a=i*.78+.2,R=.30+.16*r();const mm=T3(x+Math.cos(a)*1.45,.045,z+Math.sin(a)*1.45,r()*6);lathe(mm,[[R*1.15,0],[R*1.05,.10*R],[R*.7,.34*R],[R*.35,.42*R],[R*.12,.62*R],[0,.66*R]],{mat:14,col:PAL[i%8],rough:.14,seed:i+r(),seg:26})}};
const tape=(x,z,col,seed)=>{lathe(T3(x,0,z,seed),[[.72,0],[1.15,0],[1.15,.55],[.72,.55],[.72,0]],{mat:1,col,rough:.42,seg:48});lathe(T3(x,.01,z,seed),[[.68,0],[.73,0],[.73,.53],[.68,.53],[.68,0]],{mat:3,col:[.50,.36,.22],rough:.85,seg:48})};
const lamp=(x,z,ry)=>{const m=T3(x,0,z,ry),dk=[.035,.05,.052];lathe(m,[[0,0],[2.2,0],[2.25,.12],[2.1,.34],[.5,.5],[.3,.9],[0,.95]],{mat:1,col:dk,rough:.3,seg:56});const arm=(a,b,R)=>{const d=V.sub(b,a),L=V.len(d);const mm=M.chain(m,M.trans(...a),M.rotZ(-Math.atan2(d[0],d[1])));lathe(mm,[[0,0],[R,.01],[R,L],[0,L+.01]],{mat:4,col:[.62,.50,.32],rough:.25,seg:20})};
  arm([0,.7,-.12],[-3,9,-.12],.13);arm([0,.7,.12],[-3,9,.12],.13);lathe(M.chain(m,M.trans(-3,9,-.4),M.rotX(Math.PI/2)),[[0,0],[.4,0],[.4,.8],[0,.8]],{mat:1,col:dk,rough:.35,seg:24});arm([-3,9,0],[3.4,13,0],.15);
  const s=M.chain(m,M.trans(3.6,13.2,0),M.rotZ(.32));lathe(s,[[0,.7],[.55,.65],[.6,0],[1.1,-.35],[2.5,-2.5],[2.6,-2.7],[2.5,-2.68],[1.05,-.5],[.5,-.2]].map((p,i)=>i<6?p:[p[0],p[1],10,[2.6,1.5,.6],1]).reverse(),{mat:1,col:dk,rough:.28,seg:56});lathe(s,[[0,-.6],[.5,-.7],[.7,-1.2],[.5,-1.7],[0,-1.85]].reverse(),{mat:10,col:[16,10.5,5.4],rough:1,seg:24})};
const mug=(x,z,col)=>{const m=T3(x,0,z);lathe(m,[[0,0],[1.25,0],[1.38,.12],[1.4,2.7],[1.36,2.8],[1.28,2.72],[1.26,1.9],[0,1.88,14,[.10,.045,.02],.08]],{mat:1,col,rough:.2,seg:56})};

const buildSet=()=>{const r=RUN.rng(4242);
  // --- the sketchbook: covers, page block, turned pages on the left, wire spiral
  rbox(M.trans(0.06,.04,0),PW/2+.16,.04,PH/2+.14,.035,{mat:13,col:[.055,.055,.062],rough:.75});rbox(M.trans(.02,PY/2+.03,0),PW/2-.02,PY/2-.045,PH/2-.012,.004,{mat:7,col:[.80,.76,.67],rough:.9,seed:1});
  rbox(M.trans(-PW-.36,.04,0),PW/2+.10,.04,PH/2+.14,.035,{mat:13,col:[.055,.055,.062],rough:.75});rbox(M.trans(-PW-.32,.14,.02),PW/2-.04,.065,PH/2-.012,.004,{mat:7,col:[.80,.76,.67],rough:.9,seed:2});
  for(let i=0;i<22;i++){const z=-PH/2+.32+i*(PH-.64)/21,b=G.p.length/3,S=20,K=7;for(let a=0;a<=S;a++)for(let k=0;k<K;k++){const A=a/S*Math.PI*2,B=k/K*Math.PI*2,R=.34,q=.026;const c=[R*Math.cos(A)*.95,R*Math.sin(A)*.72],n=[Math.cos(A)*Math.cos(B),Math.sin(A)*Math.cos(B),Math.sin(B)];vx(M.trans(SX-.18,.30,z),[c[0]+q*n[0],c[1]+q*n[1],q*n[2]+.05*(a/S-.5)],n,[4,0,0,0],[.75,.74,.72,.2],[0,0,0,1])}for(let a=0;a<S;a++)for(let k=0;k<K;k++){const p=b+a*K+k,q2=b+a*K+(k+1)%K;G.i.push(p,q2,p+K,p+K,q2,q2+K)}}
  // --- around the book
  pencil(LIE(-3.4,4.35,.10,.17,.3),7.2,.19,PC[0],1,{er:1});pencil(LIE(5.9,-6.4,-1.05,.17,.1),6.4,.18,PC[1],2,{});rbox(T3(4.6,.33,4.75,.5),.85,.33,.42,.09,{mat:15,col:[.80,.78,.74],rough:.8});
  bottle(7.3,-3.9,1.05,2.3,[.004,.006,.014],[.02,.02,.022],1);bottle(9.6,-4.9,.85,1.9,[.10,.008,.01],[.55,.40,.16],2);jar(4.6,-7.6,1.6,4.0,[.46,.20,.10],.45,3,9);jar(-9.5,-7.2,1.5,3.6,[.72,.70,.64],.16,4,8);crumple(-3.6,-5.4,1.15,1);crumple(12.4,-6.8,1.25,2);palette(-1.0,-7.9,1);mug(-15.6,-5.6,[.07,.12,.14]);lamp(13.5,-14,.2);
  tube(LIE(-15.6,2.5,.6,.42),3.3,.42,PAL[1],1);tube(LIE(-16.6,.3,.25,.42),3.1,.42,PAL[0],2);brush(LIE(-14.6,5.0,-.08,.17),8.5,.18,BR[0],[.32,.19,.10],3);books(-17,-11.5,3,5);books(20.5,-12.5,8,6);
  for(let i=0;i<9;i++)shaving(1.6+r()*3.0,4.2+r()*1.6,.22+.22*r(),i);for(let i=0;i<40;i++){const a=r()<.5;crumb(a?4.9+3.2*r():-4+8*r(),a?-3.4-1.4*r():3.45+1.5*r(),.02+.04*r(),i,r()<.6?[.70,.66,.62]:[.03,.03,.035])}
  // --- behind the track, all the way to the monitor
  const kinds=['jar','ink','books','tubes','crumple','mug','palette','tape','cup','crumple','ink','jar'];let ki=0;
  for(let x=17;x<D.monitorX-9;x+=6.2+2.2*r()){if(Math.abs(x-20.5)<5)continue;const k=kinds[ki++%kinds.length],z=-6.2-5.5*r(),s=ki*3+11;
    if(k==='jar')jar(x,z,1.45+.4*r(),3.6+.8*r(),[[.46,.20,.10],[.72,.70,.64],[.05,.12,.16],[.30,.32,.24]][(r()*4)|0],.15+.35*r(),s,8);if(k==='cup'){jar(x,z,1.3,3.2,[.10,.10,.11],.35,s,10)}
    if(k==='ink'){bottle(x-1.4,z+1.6,.95,2.1,PAL[(r()*4)|0].map(v=>v*.18),[.02,.02,.022],s);bottle(x+1.0,z+.6,.8,1.8,PAL[(r()*8)|0].map(v=>v*.18),[.55,.40,.16],s+1)}
    if(k==='books'){const h=books(x,z-1.5,s,3+(r()*3|0));if(r()<.6)0}if(k==='tubes')for(let i=0;i<4;i++)tube(LIE(x-2+i*1.25,z+1.5+r()*1.2,1.1+.7*r(),.42),2.7+.6*r(),.42,PAL[(s+i*3)%8],i);
    if(k==='crumple')crumple(x,z+1.5,1+.5*r(),s);if(k==='mug')mug(x,z,[[.50,.12,.06],[.62,.58,.50],[.05,.14,.17]][(r()*3)|0]);if(k==='palette')palette(x,z+.8,s);if(k==='tape'){tape(x,z+1.8,PAL[(r()*8)|0],s);tape(x+1.9,z+.5,PAL[(r()*8)|0],s+1)}}
  // nearer small things just behind the track (z -1.6..-4.5), low so the horse stays readable
  for(let x=13;x<D.monitorX-7;x+=4.6+3.6*r()){const q=r(),z=-2.0-2.2*r();if(Math.abs(x-D.paintX)<6)continue;if(q<.36)pencil(LIE(x,z-.6,(r()-.5)*.9,.17,r()),5.5+2*r(),.18,PC[(r()*6)|0],x|0,{er:r()<.5});else if(q<.58)brush(LIE(x,z-.4,(r()-.5)*.7,.17),7+2*r(),.17,BR[(r()*5)|0],r()<.5?[.32,.19,.10]:PAL[(r()*8)|0],x|0);else if(q<.72)rbox(T3(x,.3,z,r()*3),.8,.3,.42,.09,{mat:15,col:r()<.5?[.80,.78,.74]:[.72,.34,.32],rough:.8});else if(q<.86)tube(LIE(x,z,(r()-.5)*1.2,.38),2.6,.36,PAL[(r()*8)|0],x|0);else for(let i=0;i<5;i++)shaving(x+r()*2.4,z+r()*1.2,.2+.25*r(),x*7+i|0)}
  rbox(M.chain(M.trans(47,.05,-3.6),M.rotY(.03)),13,.05,.62,.03,{mat:11,col:[.66,.45,.22],rough:.35});rbox(M.chain(M.trans(128,.05,-3.9),M.rotY(-.02)),13,.05,.62,.03,{mat:11,col:[.70,.70,.70],rough:.3});
  // foreground, low, z 3.4..5
  for(let x=14;x<D.monitorX-10;x+=6.5+5*r()){const q=r(),z=3.75+1.0*r();if(x>D.paintX-9&&x<D.paintX+10)continue;if(q<.4&&(x<19||x>44))pencil(LIE(x,z+.8,(r()-.5)*.35,.17,r()),6+2*r(),.18,PC[(r()*6)|0],x|0,{er:r()<.5});else if(q<.6&&(x<19||x>44))brush(LIE(x,z+.7,(r()-.5)*.3,.17),7+2*r(),.17,BR[(r()*5)|0],PAL[(r()*8)|0],x|0);else if(q<.75&&(x<19||x>44))rbox(T3(x,.17,z+.6,r()*3),.55,.17,.30,.07,{mat:15,col:[.80,.78,.74],rough:.8});else for(let i=0;i<4;i++)shaving(x+r()*2,z+r()*.8,.18+.2*r(),x*5+i|0)}
  for(let i=0;i<260;i++){const x=10+r()*(D.monitorX-14),z=r()<.5?3.2+1.8*r():-1.0-2.5*r();crumb(x,z,.015+.04*r(),i+99,r()<.5?[.68,.64,.60]:r()<.6?[.03,.03,.035]:PAL[(r()*8)|0])}
  lamp(62,-15,-.3);lamp(118,-15,.25);lamp(D.monitorX-22,-14,.1);
  // paint pots by the puddle, one tipped over
  const px=D.paintX;const pot=(m,c)=>{lathe(m,[[0,0],[1.0,0],[1.05,.06],[1.05,1.9],[1.1,1.94],[1.1,2.02],[.98,2.02],[.98,1.7],[0,1.68,14,c,.06]],{mat:4,col:[.70,.68,.65],rough:.3,seg:44});lathe(m,[[1.062,.25],[1.062,1.65]],{mat:9,col:c,rough:.4,seed:4,seg:44})};pot(LIE(px-2.9,-2.9,-1.15,1.08),[.62,.03,.03]);pot(T3(px+2.6,0,-4.4),[.03,.10,.42]);pot(T3(px+5.0,0,-3.4),[.80,.42,.03]);
};
// monitor mesh is separate so it can be left out
const buildMonitor=()=>{const z=D.trackZ,x=D.monitorX,w=D.monitorW/2,y0=D.monitorY0,h=D.monitorH,dk=[.018,.018,.021],o={mat:1,col:dk,rough:.32};const b=.17,d=.34;
  rbox(M.trans(x+d-.14,y0/2+.02,z),d,y0/2-.02,w+b*2,.05,o);rbox(M.trans(x+d-.14,y0+h+b,z),d,b,w+b*2,.05,o);for(const s of[-1,1])rbox(M.trans(x+d-.14,y0+h/2,z+s*(w+b)),d,h/2+.05,b,.05,o);
  rbox(M.trans(x+.75,y0+h/2,z),.35,h/2+.1,w+.1,.2,o);rbox(M.trans(x+3,1.8,z),.3,1.9,1.6,.2,{mat:4,col:[.6,.6,.62],rough:.3});rbox(M.trans(x+2.4,.09,z),2.2,.09,3.2,.06,{mat:4,col:[.6,.6,.62],rough:.3})};
const grab=kit=>{const m=kit.mesh({attribs:{aPos:[new Float32Array(G.p),3],aNor:[new Float32Array(G.n),3],aReg:[new Float32Array(G.r),4],aBI:[new Float32Array(G.c),4],aBW:[new Float32Array(G.l),4]},index:new Uint32Array(G.i)});for(const k in G)G[k]=[];return m};

// ================================================================== shaders
const PN=`float pn(vec2 p,vec2 per,float s){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec2 a=mod(i,per),b=mod(i+1.,per);return mix(mix(hash21(a+s),hash21(vec2(b.x,a.y)+s),f.x),mix(hash21(vec2(a.x,b.y)+s),hash21(b+s),f.x),f.y);}
float pf(vec2 u,vec2 per,float s,int n){float a=.5,r=0.;for(int i=0;i<n;i++){r+=a*pn(u*per,per,s+float(i)*7.7);per*=2.;a*=.5;}return r/(1.-a*2.);}`;
const BAKE_NOISE='#include <noise>\n'+PN+`in vec2 vUV;out vec4 o;void main(){float a=pf(vUV,vec2(8.),1.,6);float fib=0.;for(int i=0;i<3;i++){float an=float(i);vec2 w=vec2(pn(vUV*vec2(24.),vec2(24.),an*5.),pn(vUV*vec2(24.),vec2(24.),an*5.+2.))*.03;vec2 per=i==0?vec2(16.,190.):i==1?vec2(170.,20.):vec2(110.,96.);fib=max(fib,pn((vUV+w)*per,per,an*9.+40.));}
 float gr=.55*pn(vUV*340.,vec2(340.),3.)+.45*pn(vUV*170.,vec2(170.),6.);o=vec4(a,fib,gr,pf(vUV,vec2(3.),9.,4));}`;
// wood tile: 48 x 24 units
const BAKE_WOOD='#include <noise>\n'+PN+`in vec2 vUV;layout(location=0)out vec4 o0;layout(location=1)out vec4 o1;
vec4 wood(vec2 u,out float H){float bz=u.y*5.;float b=floor(bz),f=fract(bz);float s=b*17.3;float ox=hash11(b+3.)*1.;vec2 q=vec2(fract(u.x+ox),u.y);
 float w=pf(q,vec2(5.,20.),s,4)-.5;float w2=pf(q,vec2(12.,10.),s+4.,3)-.5;float cen=.35+.3*hash11(b+9.);float d=(f-cen)*5.5+w*2.6+w2*1.2;float ring=d*d*1.4+d*2.4;float r=fract(ring);r=smoothstep(0.,.75,r)*smoothstep(1.,.86,r);
 float fib=pn(q*vec2(90.,2600.),vec2(90.,2600.),s)*.6+pn(q*vec2(40.,1300.),vec2(40.,1300.),s+2.)*.4;float pore=smoothstep(.72,.9,pn(q*vec2(150.,1500.),vec2(150.,1500.),s+5.))*(.4+.6*r);
 vec3 a=vec3(.235,.105,.042),c=vec3(.095,.036,.014);vec3 col=mix(a,c,r*.72);col*=.78+.44*fib;col*=.86+.34*hash11(b+21.);col=mix(col,col*vec3(1.25,1.05,.8),pf(q,vec2(3.,6.),s+8.,3)*.6);col*=1.-.55*pore;
 float seam=smoothstep(.0,.006,min(f,1.-f));col*=mix(.12,1.,seam);float bev=smoothstep(0.,.022,min(f,1.-f));
 // scratches
 float sc=0.;for(int i=0;i<3;i++){float an=float(i);vec2 g=u*vec2(14.,7.)*(1.+an);vec2 id=floor(g);vec2 h=hash22(mod(id,vec2(14.,7.)*(1.+an))+an*11.);vec2 l=fract(g)-.5;float th=(h.x-.5)*2.6+(h.y>.5?1.57:0.)*step(.7,h.x);vec2 dr=vec2(cos(th),sin(th));float t=dot(l,dr);float e=abs(dot(l,vec2(-dr.y,dr.x))-(h.y-.5)*.4+t*t*.15);sc=max(sc,smoothstep(.006,.001,e)*smoothstep(.38,.1,abs(t))*step(.45,h.y));}
 col=mix(col,col*1.7+vec3(.03,.018,.01),sc*.5);float ro=.30+.22*r+.18*fib+.25*pore+.2*sc-.1*pf(q,vec2(6.),s+1.,3);H=-.35*r-.25*fib-1.2*pore-4.*(1.-bev)-1.2*sc;return vec4(col,ro);}
void main(){float h,hx,hy;vec4 c=wood(vUV,h);vec2 e=1./vec2(4096.,2048.);wood(vUV+vec2(e.x,0.),hx);wood(vUV+vec2(0.,e.y),hy);o0=vec4(sqrt(c.rgb),c.a);o1=vec4(clamp(vec2(hx-h,hy-h)*.55,-1.,1.)*.5+.5,h*.1+.5,1.);}`;
// lighting shared by every desk surface: key with dynamic+static shadow, ambient, screen glow
const LIT=`
#include <noise>
#include <pbr>
#include <shadow>
#include <deskenv>
uniform sampler2D uSh,uStat,uAO,uNz,uScreen;uniform mat4 uShVP,uStVP;uniform float uTx,uHasScr;uniform vec3 uEye;uniform vec4 uMon;/*x,y0,w,h*/uniform float uTZ;
float sunVis(vec3 p,vec3 n){vec3 q=p+n*.03;vec4 a=uShVP*vec4(q,1.);vec3 s=a.xyz*.5+.5;float dy=shadowPCF(uSh,a,.0012,uTx);vec4 b=uStVP*vec4(q,1.);vec3 u=b.xyz*.5+.5;float st=1.;if(all(greaterThan(u.xy,vec2(0.)))&&all(lessThan(u.xy,vec2(1.)))){st=0.;for(int i=0;i<5;i++){vec2 o=vec2(i==1?1.:i==2?-1.:0.,i==3?1.:i==4?-1.:0.);st+=step(u.z-.0025,texture(uStat,u.xy+o*vec2(1./6144.,1./1024.)*1.5).r)*.2;}}
 float e=max(max(abs(s.x-.5),abs(s.y-.5))*2.,0.);return mix(dy,st,smoothstep(.86,.98,e));}
vec3 scrTap(vec2 u){return texture(uScreen,clamp(u,.01,.99)).rgb;}
vec3 scrGlow(vec3 p,vec3 n){if(uHasScr<.5)return vec3(0.);vec3 E=vec3(0.);for(int i=0;i<3;i++){float u=(float(i)+.5)/3.;vec3 c=vec3(uMon.x,uMon.y+uMon.w*.5,uTZ+(u-.5)*uMon.z);vec3 L=c-p;float d2=dot(L,L);vec3 l=L/sqrt(d2);float A=uMon.z*uMon.w/3.;vec3 col=(scrTap(vec2(u,.25))+scrTap(vec2(u-.1,.5))+scrTap(vec2(u+.1,.5))+scrTap(vec2(u,.78)))*.25;E+=col*A*max(l.x,0.)*max(dot(n,l)*.8+.2,0.)/(3.1416*d2+A);}return E*1.6;}
vec3 envSpec(vec3 p,vec3 r,float ro){vec3 c=studioEnv(r,ro);if(uHasScr>.5&&r.x>.02){float t=(uMon.x-p.x)/r.x;vec3 h=p+r*t;vec2 u=vec2((h.z-uTZ)/uMon.z+.5,(h.y-uMon.y)/uMon.w);if(t>0.){float b=ro*min(t,9.)*.09;vec3 s=vec3(0.);for(int i=0;i<6;i++){float a=float(i)*2.4+hash21(gl_FragCoord.xy)*6.28;s+=scrTap(u+vec2(cos(a),sin(a)*1.7)*b*sqrt((float(i)+.5)/6.));}s/=6.;vec2 e=smoothstep(vec2(b+.004),vec2(-b),abs(u-.5)-.5);c=mix(c,s*1.5,e.x*e.y);}}return c;}
vec3 shade(vec3 p,vec3 n,vec3 v,vec3 alb,float ro,float met,float ao){float nv=max(dot(n,v),.02);vec3 f0=mix(vec3(.04),alb,met),da=alb*(1.-met);float vis=dot(n,DESK_KEY_DIR)>0.?sunVis(p,n):0.;
 vec3 c=brdf(n,v,DESK_KEY_DIR,da,f0,max(ro,.09))*DESK_KEY*vis;c+=da*(deskAmbient(n)*ao+scrGlow(p,n)*mix(1.,ao,.6));vec3 F=f0+(max(vec3(1.-ro),f0)-f0)*pow(1.-nv,5.);vec3 r=reflect(-v,n);float so=mix(ao,1.,.35);vec3 e=envSpec(p,r,ro);e*=mix(vec3(1.),vec3(.35+.65*vis),smoothstep(.2,.9,dot(r,DESK_KEY_DIR)));c+=e*F*so;return c;}
`;
const VS_PROP='in vec3 aPos,aNor;in vec4 aReg,aBI,aBW;uniform mat4 uVP;out vec3 vP,vN;out vec4 vR,vC,vL;void main(){vP=aPos;vN=aNor;vR=aReg;vC=aBI;vL=aBW;gl_Position=uVP*vec4(aPos,1.);}';
const FS_PROP=LIT+`in vec3 vP,vN;in vec4 vR,vC,vL;out vec4 o;
void main(){vec3 v=normalize(uEye-vP),n=normalize(vN);if(dot(n,v)<0.)n=-n;int m=int(vR.x+.5);vec3 a=vC.rgb;float ro=vC.a,met=0.;float ao=mix(.42,1.,smoothstep(0.,.9,vP.y+.35*max(n.y,0.)));vec4 nz=texture(uNz,vP.xz*.21+vP.y*.17);vec4 nf=texture(uNz,(abs(n.y)>.6?vP.xz:vec2(vP.x+vP.z,vP.y))*.9);
 if(m==10){o=vec4(a,1.);return;}
 if(m==1){a*=.9+.2*nz.r;ro+=.10*(nf.g-.5);}
 else if(m==2){float g=texture(uNz,vec2(vL.y*.12,vR.y*2.)).g;a*=.72+.5*g;}
 else if(m==3){if(vL.w>.5&&vC.b>.5){vec3 q=vL.xyz*1.55+vR.w*7.;q+=(vec3(vnoise(q*1.3),vnoise(q*1.3+9.),vnoise(q*1.3+21.))-.5)*.7;vec3 ip=floor(q),fp=fract(q);float d1=9.,d2=9.;vec3 id=vec3(.5);for(int z=-1;z<=1;z++)for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec3 g=vec3(x,y,z);vec3 h=hash33(ip+g);float d=dot(g+h-fp,normalize(h-.5))*.0+length(g+h-fp);if(d<d1){d2=d1;d1=d;id=h;}else d2=min(d2,d);}n=normalize(n+(id-.5)*1.5);float cr=smoothstep(.07,.0,d2-d1);n=normalize(n+cr*.35*v);a*=1.+.10*cr;ao*=.72+.28*smoothstep(.0,.35,d2-d1);}a*=.95+.06*nf.r;}
 else if(m==4){met=1.;ro=clamp(ro+.16*(nf.g-.5),.08,1.);}
 else if(m==5){float d=1.-max(dot(n,v),0.);a=a+vC.rgb*3.*pow(d,2.);ro=.05;}
 else if(m==6){float hr=vL.x,y=vL.y,cr=vL.z,L=vL.w,R=vR.y;float aa=fwidth(cr-hr)+1e-4;float raw=smoothstep(aa,-aa,cr-hr+.02*R*(nf.r-.5));float g=texture(uNz,vec2(y*.25,atan(n.z,n.x)*.9)).g;vec3 w=vec3(.66,.42,.23)*(.75+.45*g);float lead=smoothstep(.34*R,.30*R,cr);w=mix(w,vec3(.045,.045,.05),lead);float ring=smoothstep(.0,.01,y-L*.045)*smoothstep(.0,.01,L*.075-y);a=mix(a*(.9+.2*nz.r),vec3(.80,.62,.30),ring);met=ring*(1.-raw);a=mix(a,w,raw);ro=mix(ro,mix(.75,.35,lead),raw);
  float worn=smoothstep(.74,.86,nf.r)*(1.-raw)*.6;a=mix(a,vec3(.5,.33,.2),worn);}
 else if(m==7){float k=vP.y*230.+nz.r*1.6;float fw=fwidth(k);float s=mix(.5+.5*sin(k),.5,smoothstep(1.,3.,fw));a*=.62+.38*s;a*=.85+.3*texture(uNz,vec2(vP.x+vP.z,vP.y*9.)*.6).g;ao*=.85;}
 else if(m==8){float s=texture(uNz,vec2(vR.y*3.,vL.y*.25)).g;a*=.45+.95*s;n=normalize(n+vec3(s-.5,0.,.5-s)*.5);ro=.45;}
 else if(m==9){vec2 q=vec2(vR.y,vR.z);float b=step(.0,sin(q.x*37.7+vR.w));float line=smoothstep(.02,.01,abs(fract(q.y*9.)-.5)*.3)*step(.35,hash21(vec2(floor(q.x*60.),floor(q.y*9.)+vR.w)));a*=.88+.2*nz.r;a=mix(a,a*.25,line*.5*step(fract(q.x*2.),.36)*step(.32,q.y)*step(q.y,.62));float sw=smoothstep(.012,.0,abs(q.y-.74));a=mix(a,vec3(.75,.55,.25),sw*.8);}
 else if(m==11){float x=vL.x*2.;float t=abs(fract(x)-.5)*2.;float maj=step(abs(fract(x/5.)-.5),.1);float len=.62-mix(.16,.32,maj);float w=fwidth(x)*1.2;float tick=smoothstep(1.-.07-w,1.-.07+w,t)*step(len,-vL.z)*step(.5,n.y);float g=texture(uNz,vP.xz*vec2(.05,1.4)).g;a*=.75+.45*g;a=mix(a,vec3(.03),tick*.85);}
 else if(m==13){a*=.72+.55*nf.b;n=normalize(n+(vec3(nf.b,nf.g,nf.r)-.5)*.35);ro=.72;}
 else if(m==14){float s=sin(vR.y*25.+vP.y*40.+vR.w*9.)*.5+.5;n=normalize(n+(vec3(nz.r,nz.g,nz.a)-.5)*.35);a=mix(a,min(a*1.7+.02,1.),s*.25);ro=.1;}
 else if(m==15){float slv=smoothstep(-.12,-.10,vL.x);vec3 c=vec3(.05,.10,.22);c=mix(c,vec3(.72,.70,.66),smoothstep(.02,.0,abs(abs(vL.x-.35)-.16)-.05));a=mix(a*(.8+.25*nf.r),c,slv);a=mix(a,a*vec3(.45,.45,.48),smoothstep(.45,.9,nz.r+.6*smoothstep(-.4,-.85,vL.x)-.3)*(1.-slv));ro=mix(.85,.45,slv);}
 vec3 c=shade(vP,n,v,a,clamp(ro,.05,1.),met,ao);
 if(m==8||m==3)c+=a*DESK_KEY*.07*max(0.,.25+dot(-n,DESK_KEY_DIR));o=vec4(c,1.);}`;
const FS_DESK=LIT+`in vec3 vP;out vec4 o;uniform sampler2D uW,uWN;uniform vec4 uPud;uniform vec4 uAOR;
vec2 blob(vec2 p){vec2 q=p-uPud.xy;float a=atan(q.y,q.x);float r=uPud.z*(1.+.10*sin(a*3.+1.)+.07*sin(a*5.+2.3)+.05*sin(a*9.+.6)+.03*sin(a*17.));float d=length(q)-r;
 float s=length((q-vec2(-2.75,-3.1))*mat2(.86,.5,-.5,.86)*vec2(1.,.42))-.62;d=min(d,s+.0);for(int i=0;i<5;i++){float f=float(i);vec2 c=vec2(cos(f*2.4+.7),sin(f*2.4+.7))*(uPud.z*(1.25+.12*sin(f*7.)));d=min(d,length(q-c)-(.10+.12*hash11(f+2.)));}return vec2(d,a);}
void main(){vec3 v=normalize(uEye-vP);vec2 u=vP.xz/vec2(48.,24.)+vec2(.13,.31);vec4 w=texture(uW,u);vec4 h=texture(uWN,u);vec4 nz=texture(uNz,vP.xz*.083),nf=texture(uNz,vP.xz*1.7);
 vec3 a=w.rgb*w.rgb;a*=.80+.45*nz.a;float ro=clamp(w.a+.16*(nz.r-.5),.16,.95);vec3 n=normalize(vec3(-(h.x-.5)*1.5+(nf.g-.5)*.05,1.,-(h.y-.5)*1.5+(nf.b-.5)*.05));
 // paint specks and old stains
 for(int i=0;i<2;i++){float sc=i==0?1.15:3.4;vec2 g=vP.xz*sc+float(i)*7.;vec2 id=floor(g);vec2 r=hash22(id+3.7);float on=step(i==0?.90:.88,hash21(id+1.3));float d=length((fract(g)-.5-(r-.5)*.5)*vec2(1.,.8+.4*r.x))-(.05+.13*r.y*r.x);d+=(nf.r-.5)*.05;float k=smoothstep(.012+fwidth(d),0.,d)*on;float hc=hash21(id+8.);vec3 pc=hc<.22?vec3(.55,.04,.03):hc<.42?vec3(.03,.10,.36):hc<.62?vec3(.70,.40,.05):hc<.82?vec3(.62,.60,.54):vec3(.04,.24,.17);a=mix(a,pc*(.8+.4*nf.r),k*.92);ro=mix(ro,.38,k);n=normalize(n+vec3(0.,1.,0.)*k+vec3(fract(g.x)-.5,0.,fract(g.y)-.5)*k*smoothstep(-.06,0.,d)*.9);}
 {vec2 g=vP.xz/vec2(21.,13.);vec2 id=floor(g);vec2 r=hash22(id+91.);vec2 q=(fract(g)-.5-(r-.5)*.4)*vec2(21.,13.);float R=1.0+.35*r.x;float d=abs(length(q)-R+.06*(nz.r-.5));float k=smoothstep(.09,.02,d)*(.35+.65*nz.r)*step(.35,r.y);a*=1.-.5*k;}
 float ao=texture(uAO,(vP.xz-uAOR.xy)/uAOR.zw).r;
 float wet=0.;if(uPud.w>.5){vec2 b=blob(vP.xz);float e=.02;float pd=fwidth(b.x);wet=smoothstep(pd,-pd,b.x);if(b.x<.5){float hh=smoothstep(0.,-.30,b.x);vec2 gx=vec2(blob(vP.xz+vec2(e,0.)).x-b.x,blob(vP.xz+vec2(0.,e)).x-b.x)/e;vec2 q=(vP.xz-uPud.xy)*.33;vec2 wv=vec2(fbm(q*1.6+3.,3),fbm(q*1.6+19.,3));vec2 wq=q+1.5*(wv-.5);float m1=fbm(wq*1.7+wv*2.,3),m2=fbm(wq*2.3+9.-wv*1.4,3);
   vec3 pc=vec3(.58,.018,.022);pc=mix(pc,vec3(.78,.30,.02),smoothstep(.50,.56,m1));pc=mix(pc,vec3(.015,.06,.34),smoothstep(.56,.61,m2));pc=mix(pc,vec3(.74,.70,.62),smoothstep(.030,.012,abs(m1-.47))*.9);pc=mix(pc,vec3(.02,.26,.28),smoothstep(.045,.02,abs(m2-.42))*.75);
   vec3 pn=normalize(vec3(gx.x*(1.-hh)*1.7*wet+(wv.x-.5)*.10,1.,gx.y*(1.-hh)*1.7*wet+(wv.y-.5)*.10));a=mix(a,pc,wet);ro=mix(ro,.045,wet);n=normalize(mix(n,pn,wet));ao*=1.-.45*smoothstep(.22,0.,b.x)*(1.-wet);}}
 float edge=smoothstep(16.,15.7,vP.z)*smoothstep(-31.,-30.5,vP.z);
 vec3 c=shade(vP,n,v,a,ro,0.,ao);float cc=wet>.5?0.:.55;if(cc>0.){vec3 nn=normalize(mix(n,vec3(0.,1.,0.),.55));float F=.04+.96*pow(1.-max(dot(nn,v),0.),5.);c+=envSpec(vP,reflect(-v,nn),.13+.25*ro)*F*cc*mix(ao,1.,.2);}
 // aerial softness into the studio
 float dst=length(uEye-vP);c=mix(c,vec3(.085,.055,.040),smoothstep(60.,240.,dst)*.7);o=vec4(c*edge,1.);}`;
const FS_BG='#include <noise>\n#include <deskenv>\nin vec2 vUV;out vec4 o;uniform mat4 uIVP;uniform vec3 uEye;void main(){vec4 a=uIVP*vec4(vUV*2.-1.,1.,1.);vec3 d=normalize(a.xyz/a.w-uEye);o=vec4(studioRoom(uEye,d),1.);}';
// a sheet of paper: flat page, or one being turned (cylinder bend). s = 0 spine .. 1 free edge, aPos.y = 0 back .. 1 front
const SHEET=`uniform sampler2D uNz;uniform float uTear;
float bite(float z,sampler2D nz){float q=(z-1.15);float w=smoothstep(1.55,.55,abs(q+.1));return w*(.42+1.15*texture(nz,vec2(z*.085,.31)).r*smoothstep(1.4,.0,abs(q))+.30*(texture(nz,vec2(z*.47,.7)).r-.5)+.10*(texture(nz,vec2(z*1.9,.2)).r-.5));}
uniform float uK,uLift;uniform vec4 uPg;/*spineX,W,H,topY*/uniform float uEndY,uEdge;
void sheet(vec2 q,out vec3 P,out vec3 N){float W=uPg.y,s=q.x*W,z=(q.y-.5)*uPg.z,k=uK;vec2 dr;float phi=0.;vec2 p;
 if(k<=0.){p=vec2(s,0.);}
 else{float sk=(q.y-.5)*2.6*sin(3.14159*clamp(k*1.5,0.,1.))*(1.-k);float peel=smoothstep(0.,.42,k);float s0=clamp(W*(1.-peel)-sk*step(.001,peel)+.2,0.,W);
  float th=3.14159*smoothstep(.16,.97,k);float kap=mix(.44,.30,smoothstep(0.,.4,k))*(1.-smoothstep(.30,.78,k))-.085*smoothstep(.55,.75,k)*(1.-smoothstep(.80,1.,k));float ln=max(0.,s-s0);float si=min(s,s0);p=vec2(cos(th),sin(th))*si;phi=th+kap*ln;
  if(ln>0.){if(abs(kap)<.004)p+=vec2(cos(th),sin(th))*ln;else p+=vec2(sin(phi)-sin(th),cos(th)-cos(phi))/kap;}}
 float y0=mix(uPg.w,uEndY,smoothstep(.5,1.,k));P=vec3(uPg.x+p.x,max(y0+p.y,mix(uPg.w,uEndY,step(p.x,0.))+.004)+uLift,z);
 N=normalize(vec3(-sin(phi),cos(phi),0.));if(uEdge>0.){float b=bite(z,uNz)*uTear,e=(1.-q.x)*W;float d=e-b;float near=exp(-max(d,0.)*max(d,0.)*9.);float f=near*uEdge*smoothstep(1.9,.9,abs(z-1.1));float fl=.55+.75*texture(uNz,vec2(z*.23,.9)).r;P.y+=f*.40*fl;P.x-=f*.16*fl;N=normalize(vec3(-(1.3*fl)*f*(d<.0?.6:1.),1.,.5*f*(z-1.1)));
  float c2=smoothstep(1.4,0.,e)*uEdge*.10;P.y+=c2*c2*1.2;}
}
`;
const VS_PAGE='in vec3 aPos;uniform mat4 uVP;out vec3 vP,vN;out vec2 vQ;'+SHEET+'void main(){sheet(aPos.xy,vP,vN);vQ=aPos.xy;gl_Position=uVP*vec4(vP,1.);}';
const FS_PAGE=LIT+`in vec3 vP,vN;in vec2 vQ;out vec4 o;uniform sampler2D uTex;uniform float uHas,uThru,uTear;
float bite(float z,sampler2D nz){float q=(z-1.15);float w=smoothstep(1.55,.55,abs(q+.1));return w*(.42+1.15*texture(nz,vec2(z*.085,.31)).r*smoothstep(1.4,.0,abs(q))+.30*(texture(nz,vec2(z*.47,.7)).r-.5)+.10*(texture(nz,vec2(z*1.9,.2)).r-.5));}
uniform vec3 uTint;
void main(){vec3 v=normalize(uEye-vP),n=normalize(vN);bool back=dot(n,v)<0.;if(back)n=-n;vec2 uv=vec2(vQ.x,1.-vQ.y);vec4 g=texture(uNz,vP.xz*.9),g2=texture(uNz,vP.xz*2.9),lo=texture(uNz,vQ*.6);
 float fray=0.;if(uTear>0.){float ed=(1.-vQ.x)*9.;float zt=(vQ.y-.5)*6.1875;float d=ed-bite(zt,uNz)*uTear;float fib=texture(uNz,vec2(zt,ed)*vec2(1.3,.5)).g*.10+texture(uNz,vec2(zt,ed)*3.1).b*.05;if(d<fib-.07&&bite(zt,uNz)>.01)discard;fray=smoothstep(.17,.03,d-fib*.5)*step(.02,bite(zt,uNz));}
 vec3 pap=vec3(.86,.835,.775)*(.965+.05*lo.a+.03*(g.r-.5));vec3 a=pap;if(uHas>.5){vec3 t=texture(uTex,uv).rgb;a=t*(.985+.03*g.g);if(back){vec3 q=texture(uTex,uv,1.5).rgb;a=mix(pap,pap*mix(vec3(1.),q,.35),uThru);}}
 a=mix(a,vec3(.97,.955,.92)*(.80+.30*g2.g),fray);n=normalize(n+vec3(g2.g-.5+(g.b-.5)*.6,0.,g2.b-.5+(g.g-.5)*.6)*(.13+.6*fray));
 float edge=min(min(vQ.x,1.-vQ.x)*9.,min(vQ.y,1.-vQ.y)*6.19);
 float hole=0.;{float k=(vP.z+3.09375-.32)/((6.1875-.64)/21.);float dz=(fract(k+.5)-.5)*(6.1875-.64)/21.;hole=smoothstep(.055,.045,length(vec2(vQ.x*9.-.17,dz)));}
 float gut=mix(.55,1.,smoothstep(0.,.9,vQ.x*9.));float ao=uThru>0.?1.:gut;vec3 c=shade(vP,n,v,a,.72,0.,ao)*uTint;
 float tl=max(0.,dot(-n,DESK_KEY_DIR));c+=a*DESK_KEY*.32*tl;c=mix(c,vec3(.02),hole*.9);c*=mix(.93,1.,smoothstep(0.,.03,edge));o=vec4(c,1.);}`;

// ================================================================== desk API
let set,mon,sheetMesh,W1,NZ,AOt,Sst,deskMesh;const AOR=[-20,-22,D.monitorX+30,32];
const S={}; // per-frame bits handed from desk.render to things drawn after it
const prog={};
const lightU=(cam,env)=>({uVP:cam.vp,uEye:cam.eye,uSh:env.sh.tex,uShVP:env.sh.vp,uTx:env.sh.texel,uStat:Sst.tex,uStVP:Sst.vp,uAO:AOt.tex[0],uNz:NZ.tex[0],uScreen:env.screen||env.kit.white,uHasScr:env.screen?1:0,uMon:[D.monitorX,D.monitorY0,D.monitorW,D.monitorH],uTZ:D.trackZ});
const depthP=kit=>kit.program('desk.depth','in vec3 aPos;uniform mat4 uVP;out float vY;void main(){vY=aPos.y;gl_Position=uVP*vec4(aPos,1.);}','in float vY;out vec4 o;uniform float uMax;void main(){if(vY>uMax)discard;o=vec4(vY);}');
const sheetU={uPg:[SX,PW,PH,PY],uEndY:.21,uK:0,uLift:0,uEdge:0};
RUN.desk={pageY:PY,chunks:['deskenv','hatch'],
 init(kit){const gl=kit.gl;buildSet();set=grab(kit);buildMonitor();mon=grab(kit);
  {const p=[],ix=[],a=72,b=28;for(let j=0;j<=b;j++)for(let i=0;i<=a;i++)p.push(i/a,j/b,0);for(let j=0;j<b;j++)for(let i=0;i<a;i++){const k=j*(a+1)+i;ix.push(k,k+1,k+a+1,k+a+1,k+1,k+a+2)}sheetMesh=kit.mesh({attribs:{aPos:[new Float32Array(p),3]},index:ix})}
  {const x0=-60,x1=280,z0=-31,z1=16;deskMesh=kit.mesh({attribs:{aPos:[new Float32Array([x0,0,z0,x1,0,z0,x0,0,z1,x1,0,z1]),3]},index:[0,1,2,2,1,3]})}
  NZ=RUN.desk.noise=kit.target('desk.nz',1024,1024,{color:['rgba8'],wrap:'repeat',mips:true});kit.state();kit.quad(kit.program('desk.bakeN',null,BAKE_NOISE),{},NZ);kit.genMips(NZ);
  W1=kit.target('desk.wood',4096,2048,{color:['rgba8','rgba8'],wrap:'repeat',mips:true});kit.quad(kit.program('desk.bakeW',null,BAKE_WOOD),{},W1);kit.genMips(W1,0);kit.genMips(W1,1);
  // height from above -> soft contact occlusion on the desk
  const aw=4096,ah=560,H=kit.target('desk.h',aw,ah,{color:['r16f'],depth:true});kit.bind(H,[0,0,0,0]);kit.state(true);
  const vp=new Float32Array([2/AOR[2],0,0,0, 0,0,-1/40,0, 0,2/AOR[3],0,0, -2*AOR[0]/AOR[2]-1,-2*AOR[1]/AOR[3]-1,0,1]);
  const P=depthP(kit);kit.set(P,{uVP:vp,uMax:5});set.draw();mon.draw();
  AOt=kit.target('desk.ao',aw,ah,{color:['r8'],mips:true});kit.state();kit.quad(kit.program('desk.bakeAO',null,'in vec2 vUV;out vec4 o;uniform sampler2D uH;uniform vec2 uS;void main(){float s=0.;for(int i=0;i<56;i++){float a=float(i)*2.39996,r=2.6*(float(i)+.5)/56.;float h=texture(uH,vUV+vec2(cos(a),sin(a))*r/uS).r;s+=h/(h+r*1.1+.02);}o=vec4(pow(clamp(1.-s/56.*1.25,0.,1.),1.3));}'),{uH:H.tex[0],uS:[AOR[2],AOR[3]]},AOt);kit.genMips(AOt);
  // one long static shadow map for the whole desk
  const d=RUN.DESK_KEY_DIR,c=[80,0,-6],xp=V.norm(V.sub([1,0,0],V.mul(d,d[0]))),e=V.add(c,V.mul(d,90));const vps=M.mul(M.ortho(-125,125,-24,24,.1,190),M.look(e,c,V.cross(d,xp)));const Sh=kit.target('desk.stat',6144,1024,{color:['r8'],depth:true});kit.bind(Sh,[1,1,1,1]);kit.state(true);gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(2,4);kit.set(P,{uVP:vps,uMax:99});set.draw();mon.draw();gl.disable(gl.POLYGON_OFFSET_FILL);Sst={tex:Sh.depth,vp:vps}},
 // render(ctx,T,cam,{page,screen,noMonitor,noPuddle,noPage,casters,shadowCenter,shadowRadius}) → env (pass it to desk.lit / drawSketchHorse)
 render(ctx,T,cam,o={}){const{kit,gl}=ctx;const env={kit,screen:o.screen||null,o};
  const c=o.shadowCenter||[cam.target[0],.8,clamp(cam.target[2],-1,2)],R=o.shadowRadius||clamp(V.len(V.sub(cam.eye,cam.target))*1.05,6.5,15);
  env.sh=kit.shadow('desk.sh',2048,{dir:RUN.DESK_KEY_DIR,center:c,radius:R},vp=>{kit.set(depthP(kit),{uVP:vp,uMax:99});set.draw();if(!o.noMonitor)mon.draw();o.casters&&o.casters(vp)});
  kit.bind(T,[0,0,0,1]);kit.state();kit.quad(prog.bg||(prog.bg=kit.program('desk.bg',null,FS_BG)),{uIVP:cam.ivp,uEye:cam.eye});
  kit.state(true);const U=lightU(cam,env);
  kit.set(prog.prop||(prog.prop=kit.program('desk.prop',VS_PROP,FS_PROP)),U);set.draw();if(!o.noMonitor)mon.draw();
  if(!o.noPage){RUN.desk.sheet(ctx,cam,env,{tex:o.page});RUN.desk.sheet(ctx,cam,env,{left:1})}
  kit.set(prog.desk||(prog.desk=kit.program('desk.top','in vec3 aPos;uniform mat4 uVP;out vec3 vP;void main(){vP=aPos;gl_Position=uVP*vec4(aPos,1.);}',FS_DESK)),{...U,uW:W1.tex[0],uWN:W1.tex[1],uPud:[D.paintX,1.15,3.3,o.noPuddle?0:1],uAOR:AOR});deskMesh.draw();
  if(!o.noMonitor){const P=kit.program('desk.screen','uniform mat4 uVP;uniform vec4 uMon;uniform float uTZ;out vec2 v;out vec3 w;void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1);v=q;w=vec3(uMon.x,uMon.y+q.y*uMon.w,uTZ+(q.x-.5)*uMon.z);gl_Position=uVP*vec4(w,1.);}','#include <deskenv>\nin vec2 v;in vec3 w;out vec4 o;uniform sampler2D uT;uniform float uHas;uniform vec3 uEye;void main(){vec3 V=normalize(uEye-w),r=reflect(-V,vec3(-1.,0.,0.));vec3 c=uHas>.5?texture(uT,v).rgb*1.5:vec3(.004);float F=.035+.9*pow(1.-max(V.x*-1.,0.),5.);c+=studioEnv(r,.12)*F*.6;o=vec4(c,1.);}');kit.set(P,{uVP:cam.vp,uEye:cam.eye,uMon:U.uMon,uTZ:D.trackZ,uT:o.screen||kit.white,uHas:o.screen?1:0});gl.bindVertexArray(kit.nullVAO||(kit.nullVAO=gl.createVertexArray()));gl.drawArrays(gl.TRIANGLE_STRIP,0,4)}
  return env},
 // uniforms for your own material built on chunk-level source RUN.desk.LIT (gives shade(p,n,v,albedo,rough,metal,ao))
 LIT,uniforms:lightU,
 sheet(ctx,cam,env,o){const{kit}=ctx;const P=prog.page||(prog.page=kit.program('desk.sheet',VS_PAGE,FS_PAGE));kit.set(P,{...lightU(cam,env),...sheetU,uK:o.k||0,uLift:o.lift||0,uEdge:o.edge||0,uTear:o.tear||0,uTex:o.tex||kit.white,uHas:o.tex?1:0,uThru:o.k?1-ss(.75,1,o.k):0,uTint:[1.58,1.62,1.74],...(o.left?{uPg:[SX-.36-PW,PW,PH,.21]}:{})});sheetMesh.draw()},
 sheetDepth(kit,vp,o){const P=kit.program('desk.sheetD','in vec3 aPos;uniform mat4 uVP;'+SHEET+'void main(){vec3 P,N;sheet(aPos.xy,P,N);gl_Position=uVP*vec4(P,1.);}','out vec4 o;void main(){o=vec4(1.);}');kit.set(P,{uVP:vp,...sheetU,uK:o.k||0,uLift:o.lift||0,uEdge:o.edge||0,uTear:o.tear||0,uNz:NZ.tex[0]});sheetMesh.draw()},
 // depth of field: src (needs depth texture) → dst. focus = distance along the view axis, ap = blur strength (0.004 subtle .. 0.02 macro)
 dof(ctx,src,dst,cam,o={}){const{kit}=ctx;kit.state();kit.quad(kit.program('desk.dof',null,`in vec2 vUV;out vec4 o;uniform sampler2D uT,uD;uniform vec2 uNF,uPx;uniform float uF,uA,uMx,uSd;
float lz(vec2 u){float d=texture(uD,u).r;return uNF.x*uNF.y/(uNF.y-d*(uNF.y-uNF.x));}float coc(float z){return clamp(uA*(1.-uF/z),-uMx,uMx);}
void main(){float z=lz(vUV),c0=coc(z);vec3 s=texture(uT,vUV).rgb;float w=1.;float rnd=fract(52.9829189*fract(dot(gl_FragCoord.xy+uSd*5.588,vec2(.06711056,.00583715))))*6.2831853;
 for(int i=0;i<44;i++){float r=sqrt((float(i)+.5)/44.),a=float(i)*2.3999632+rnd;vec2 d=vec2(cos(a),sin(a))*r*uMx;vec2 u=vUV+d*uPx;float zi=lz(u),ci=coc(zi);float R=r*uMx;float ac=abs(ci);if(zi>z)ac=min(ac,abs(c0)*1.0+0.);float k=smoothstep(R-1.,R+1.,ac);vec3 q=texture(uT,u).rgb;k*=1.+min(3.,dot(q,vec3(.33)))*step(3.,uMx)*.5;s+=min(q,vec3(24.))*k;w+=k;}
 o=vec4(s/w,1.);}`),{uT:src.tex[0],uD:src.depth,uNF:[cam.near,cam.far],uPx:[1/src.w,1/src.h],uF:o.focus||8,uA:(o.ap||.008)*src.h,uMx:(o.max||.016)*src.h,uSd:ctx.jitter?ctx.jitter[0]*64+32:0},dst)}
};
RUN.drawStubHorse=(ctx,cam,model,col)=>{const{kit}=ctx;const P=kit.program('stub.horse','#include <horse>\nuniform mat4 uVP,uM;out vec3 n;void main(){vec3 P,N;horseSkin(P,N);n=mat3(uM)*N;gl_Position=uVP*uM*vec4(P,1.);}','#include <desklight>\nin vec3 n;out vec4 o;uniform vec3 uC;void main(){vec3 N=normalize(n);o=vec4(uC*(DESK_KEY*max(0.,dot(N,DESK_KEY_DIR))*.3+deskAmbient(N)),1.);}');kit.state(true);kit.set(P,{uVP:cam.vp,uM:model,uC:col});RUN.Horse.draw(kit,P,ctx.pose)};

// ================================================================== pencil
const VS_G=`#include <horse>
uniform mat4 uVP,uModel;uniform vec4 uLeap;/*on, x where it starts to peel, arc length, page y*/uniform vec3 uLp2;/*height of the body axis once free, x catch-up, how much of the page height is left*/out vec3 vN,vB,vW,vD;out vec4 vR;flat out float vId;out float vA,vE,vZ;
void main(){vec3 P,N;horseSkin(P,N);vec4 w=uModel*vec4(P,1.);vec3 n=mat3(uModel)*N;vD=n;float a=1.;vec3 p=w.xyz;vE=0.;
 if(uLeap.x>.5){const float yc=1.18;float L=uLeap.z,xl=w.x-uModel[3].x,off=xl-clamp(xl,-.55,.62),s=w.x-off-uLeap.y,/* neck+head ride rigidly on the shoulders, legs+tail on the hips: only the trunk bends */u=clamp(s/L,0.,1.),h=uLp2.x,x=min(s,0.)+max(s-L,0.);
  if(u>0.)for(int i=0;i<8;i++){float q=(float(i)+.5)/8.*u,sl=min(h/L*6.*q*(1.-q),.97);x+=sqrt(1.-sl*sl)*u*L/8.;}
  float sl=min(h/L*6.*u*(1.-u),.97);/* neck and head lean forward against the climb */float ph=asin(sl)*(1.-.62*smoothstep(0.,.5,off)*smoothstep(-.2,.25,w.y-uModel[3].y-yc));vec3 T=vec3(cos(ph),sin(ph),0.),Np=vec3(-T.y,T.x,0.);a=smoothstep(0.,.92,u);float th=a*1.5707963;vec3 U=sin(th)*Np+vec3(0.,0.,-cos(th)),H=cos(th)*Np+vec3(0.,0.,sin(th));
  float zo=w.z-1.15,inf=mix(.012,1.,smoothstep(0.,.45,u));p=vec3(uLeap.y+x+uLp2.y*u,h*u*u*(3.-2.*u)+uLeap.w*mix(1.,uLp2.z,u)+.012,1.15)+T*off+U*(w.y-uModel[3].y-yc)+H*zo*inf;
  float fl=(p.x<4.5?uLeap.w:0.)+.012+zo*.012*(1.-u);p.y=max(p.y,fl);n=T*n.x+U*n.y+H*n.z;}
 vW=p;vN=n;vB=aPos;vR=aReg;vId=aReg.x;vA=a;gl_Position=uVP*vec4(p,1.);vZ=gl_Position.w;vE=mix(20.-w.z,vZ+8.,a);}`;
const FS_G=`in vec3 vN,vB,vW,vD;in vec4 vR;flat in float vId;in float vA,vE,vZ;uniform vec3 uEye;uniform float uClipX;layout(location=0)out vec4 o0;layout(location=1)out vec4 o1;layout(location=2)out vec4 o2;layout(location=3)out vec4 o3;
void main(){if(vW.x<uClipX&&vA<.5)discard;vec3 n=normalize(vN),d=normalize(vD);if(dot(n,uEye-vW)<0.){n=-n;if(vA>.5)d=-d;}o0=vec4(d,vZ);o1=vec4(vB,vId);o2=vec4(vR.yzw,vA);o3=vec4(n,vE);}`;
const gbuf=(kit,name,w,h,cam,pose,model,lp)=>{const T=kit.target(name,w,h,{color:['rgba16f','rgba16f','rgba16f','rgba16f'],depth:true,filter:'nearest'});kit.bind(T,[0,0,0,0]);kit.state(true);const P=kit.program('desk.g',VS_G,FS_G);
  kit.set(P,{uVP:cam.vp,uEye:cam.eye,uModel:model,uLeap:lp?[1,lp.x0,lp.L,PY]:[0,0,1,0],uLp2:lp?[lp.h,lp.dx,lp.drop]:[0,0,0],uClipX:lp?SX+.12:-1e6});RUN.Horse.draw(kit,P,pose);return T};
// everything that turns the g-buffer into graphite. returns line, hatch, smudge (0..1 densities) + coverage; near = depth of the closest covered tap
chunks.pencil=`
uniform sampler2D uG0,uG1,uG2,uG3;uniform float uB,uLw,uTB;
vec2 wobble(vec2 uv,float s,float f){return vec2(texture(uNz,uv*f+vec2(s*.37+uB*.173,s*.11)).a,texture(uNz,uv*f+vec2(s*.71,uB*.131+.5)).a)-.5;}
float contour(vec2 uv,float r,out float ny,out float near,out float nsol){vec2 sz=vec2(textureSize(uG0,0));ivec2 m=ivec2(sz)-1;ivec2 c0=clamp(ivec2(uv*sz),ivec2(0),m);vec4 c=texelFetch(uG0,c0,0);float cE=texelFetch(uG3,c0,0).w;float id=texelFetch(uG1,c0,0).w;bool hc=id>.5&&id<2.5;float f=0.,in_=0.,nc=0.;ny=0.;near=1e6;nsol=0.;
 for(int i=0;i<8;i++){float a=(float(i)+.3)*.3926991;vec2 d=vec2(cos(a),sin(a))*r*(i%2==0?1.:.72);ivec2 pa=clamp(ivec2(uv*sz+d),ivec2(0),m),pb=clamp(ivec2(uv*sz-d),ivec2(0),m);vec4 A=texelFetch(uG0,pa,0),B=texelFetch(uG0,pb,0);
  float ca=step(.01,A.w),cb=step(.01,B.w);f+=ca+cb;if(ca>0.){ny+=A.y;nc++;if(A.w<near){near=A.w;nsol=texelFetch(uG2,pa,0).w;}}if(cb>0.){ny+=B.y;nc++;if(B.w<near){near=B.w;nsol=texelFetch(uG2,pb,0).w;}}
  if(ca*cb>0.&&c.w>0.&&!hc){float ea=texelFetch(uG3,pa,0).w,eb=texelFetch(uG3,pb,0).w;in_=max(in_,smoothstep(.035,.09,abs(ea+eb-2.*cE)));in_=max(in_,.55*smoothstep(.75,1.5,1.-dot(A.xyz,B.xyz)));}}
 ny/=max(nc,1.);f/=16.;float s=1.-abs(f*2.-1.);return max(smoothstep(.12,.75,s),in_*.85);}
void pencilHorse(vec2 uv,float asp,out vec3 g,out float cov,out float near,out float nsol){vec2 q=vec2(uv.x,uv.y/asp);float ny,n2,nr2,ns2;float pr=texture(uNz,q*2.1+uB*.21).a;
 float l1=contour(uv+wobble(q,1.,1.1)*vec2(1.,asp)*.0065,uLw*(.75+.9*pr),ny,near,nsol);float press=smoothstep(.22,.62,texture(uNz,q*3.3+uB*.37+.2).a)*.75+.35;press*=1.-.45*smoothstep(.2,.9,ny);l1*=press;
 float l2=contour(uv+(wobble(q,2.,.8)*.021+vec2(.0012,-.0009))*vec2(1.,asp),uLw*.62,n2,nr2,ns2);l2*=smoothstep(.40,.62,texture(uNz,q*2.7+uB*.51+.6).a)*.62;if(nr2<near){near=nr2;nsol=ns2;}
 vec2 sz=vec2(textureSize(uG0,0));ivec2 c=ivec2(uv*sz);vec4 a=texelFetch(uG0,c,0),b=texelFetch(uG1,c,0),r=texelFetch(uG2,c,0);cov=step(.01,a.w);float hat=0.,smu=0.;
 if(cov>0.){near=min(near,a.w);nsol=r.w;vec3 n=a.xyz;float id=b.w;float df=dot(n,normalize(vec3(-.52,.80,.34)));float tone=1.-smoothstep(-.45,.82,df);tone=mix(tone,1.,(1.-r.z)*.55);tone*=1.-.22*smoothstep(.15,.9,dot(n,normalize(vec3(.6,-.75,.2))));
  if(id>.5&&id<2.5){float st=texture(uNz,vec2(r.x*3.1,r.y*.22+uB*.09)).r;float k=smoothstep(.30,.62,st+.28*(tone-.5)+.12*(r.x-.5));hat=k*.92;smu=.42+.34*tone;float w=smoothstep(.9,1.,r.y);hat*=1.-.5*w;}
  else if(id>3.5&&id<4.5){hat=mix(.98,.45,smoothstep(.55,1.,r.y));smu=.5;}
  else if(id>2.5&&id<3.5){hat=.72+.28*tone;smu=.6;}
  else{float dk=r.x;tone=clamp(tone*1.10+.03+dk*.42-r.y*.4,0.,1.);if(id>4.5)tone=min(1.,tone+.35);float leg=smoothstep(1.02,.82,b.y);vec2 p=b.xy+n.xy*vec2(.030,.045)+vec2(abs(b.z)*.12,0.);float fr=mix(34.,46.,leg);vec2 j=vec2(uB*.013,uB*.017);
   float pat=texture(uNz,b.xy*vec2(.42,.55)+uB*.011).a;float t1=tone+(pat-.5)*.50;
   hat=hatchLayer(p+j,1.02+(pat-.5)*.5,fr,mix(.08,.42,smoothstep(.16,.70,t1)),1.3+uB*.1,uNz)*smoothstep(.14,.60,t1)*.86;
   hat=max(hat,hatchLayer(p-j,1.34-(pat-.5)*.4,fr*1.15,mix(.10,.46,smoothstep(.40,.85,t1)),2.7+uB*.1,uNz)*smoothstep(.36,.68,t1)*.92);
   hat=max(hat,hatchLayer(vec2(b.x+n.x*.04,b.y+n.y*.06)+j.yx,-.55,fr*1.05,mix(.12,.44,smoothstep(.60,1.,tone)),4.1+uB*.1,uNz)*smoothstep(.54,.78,tone)*.96);
   float form=length(vec2(dFdx(tone),dFdy(tone)));smu=tone*tone*.60+dk*.42;hat=max(hat,dk*.62);}}
 float line=clamp(l1*.92+l2*(1.-l1*.6),0.,1.);g=vec3(line,hat,smu);}
// paper tooth: density 0..1 -> how much graphite really sits on the fibres
float tooth(float d,vec2 p){float h=texture(uNz,p).b*.55+texture(uNz,p*.61+.3).g*.45;return clamp(smoothstep(h*.85-.27,h*.85+.29,pow(clamp(d,0.,1.),.72))*(.26+.80*d),0.,1.);}
`;
const PAPER_FN=`vec3 paperBase(vec2 p){vec4 a=texture(uNz,p*.35),b=texture(uNz,p*1.3);return vec3(.855,.832,.775)*(.955+.05*a.a+.035*(b.r-.5)+.03*(a.r-.5));}`;
// ---- loose strokes (cubic beziers in metres on the drawing plane)
let strokeMesh;const SB={a:[],b:[],c:[]};let boil=0;
const J=(n)=>(RUN.hash(n*1.37+boil*7.13)-.5);
const stroke=(p0,p1,p2,p3,w,d,o={})=>{const k=SB.a.length/4*4.1,j=o.j??.012;SB.a.push(p0[0]+J(k)*j,p0[1]+J(k+.3)*j,p1[0]+J(k+.6)*j*2,p1[1]+J(k+.9)*j*2);SB.b.push(p2[0]+J(k+1.2)*j*2,p2[1]+J(k+1.5)*j*2,p3[0]+J(k+1.8)*j,p3[1]+J(k+2.1)*j);SB.c.push(w*1.25,Math.min(1.15,d*(o.blue===1?2.1:1.55)),o.blue||0,o.tp??.25)};
const seg=(a,b,w,d,o={})=>{const u=[b[0]-a[0],b[1]-a[1]],e=o.over||0,n=[-u[1],u[0]],c=o.bow||0;const A=[a[0]-u[0]*e,a[1]-u[1]*e],B=[b[0]+u[0]*e,b[1]+u[1]*e];stroke(A,[A[0]+(B[0]-A[0])/3+n[0]*c,A[1]+(B[1]-A[1])/3+n[1]*c],[A[0]+(B[0]-A[0])*2/3+n[0]*c,A[1]+(B[1]-A[1])*2/3+n[1]*c],B,w,d,o)};
const oval=(c,rx,ry,rot,w,d,o={})=>{const K=.5523,cs=Math.cos(rot),sn=Math.sin(rot),P=(x,y)=>[c[0]+cs*x*rx-sn*y*ry,c[1]+sn*x*rx+cs*y*ry];for(const[a,b,e,f]of[[[1,0],[1,K],[K,1],[0,1]],[[0,1],[-K,1],[-1,K],[-1,0]],[[-1,0],[-1,-K],[-K,-1],[0,-1]],[[0,-1],[K,-1],[1,-K],[1,0]]])stroke(P(...a),P(...b),P(...e),P(...f),w,d,{tp:.04,...o})};
const smooth4=(P,w,d,o)=>{for(let i=0;i<P.length-1;i++){const a=P[Math.max(0,i-1)],b=P[i],c=P[i+1],e=P[Math.min(P.length-1,i+2)];stroke(b,[b[0]+(c[0]-a[0])/6,b[1]+(c[1]-a[1])/6],[c[0]-(e[0]-b[0])/6,c[1]-(e[1]-b[1])/6],c,w,d,{tp:i===0||i===P.length-2?.2:.02,...o})}};
let LANDX;
const roughs=(ctx,pose,yo,k)=>{ // k = 0..1 how far the page has woken up
  const jt=n=>{const p=pose.joints[n];return p?[p[0],p[1]+yo]:null},h=RUN.hash,{t,phase,dist}=ctx;const L=(a,b,w,d,o)=>{const A=jt(a),B=jt(b);A&&B&&seg(A,B,w,d,o)};
  const has=n=>pose.joints[n]?n:null;
  // construction in soft blue: masses, axes, joints
  const bl={blue:1},c=.42*k;const mid=(A,B,u=.5)=>[A[0]+(B[0]-A[0])*u,A[1]+(B[1]-A[1])*u];const pel=jt('pelvis')||[-.6,1.4+yo],ch=jt('chest')||[.4,1.36+yo],sp=jt('spine2')||mid(pel,ch,.6),hd=jt('head')||[1.1,2.1+yo],nk=jt('neck1')||[.62,1.46+yo];
  const ax=Math.atan2(ch[1]-pel[1],ch[0]-pel[0]);oval([sp[0]+.12,sp[1]-.14],.62,.40,ax-.10,.011,c,bl);oval([sp[0]+.13,sp[1]-.13],.65,.38,ax-.06,.008,c*.7,bl);oval([pel[0]+.02,pel[1]-.13],.40,.36,ax+.3,.011,c,bl);oval([ch[0]+.28,ch[1]-.12],.28,.36,ax-.35,.010,c*.9,bl);
  const hr=pose.tips&&RUN.Horse.bone&&pose.tips[RUN.Horse.bone.head],ht=hr?[hr[0],hr[1]+yo]:[hd[0]+.4,hd[1]-.36];oval([hd[0]+.08,hd[1]-.10],.17,.17,0,.009,c*.9,bl);seg(hd,ht,.009,c*.9,{over:.35,...bl});
  smooth4([[pel[0]-1.5,pel[1]-.32],[pel[0]-.55,pel[1]+.04],pel,[sp[0],sp[1]+.05],[nk[0],nk[1]+.06],[hd[0],hd[1]+.05],[hd[0]+.95,hd[1]+.42]],.012,c*1.05,bl);
  for(const S of['L','R']){const d=S==='R'?c:c*.6;for(const[a,b]of[['hum','rad'],['rad','fcan'],['fcan','fpas'],['fpas','fhoof'],['fem','tib'],['tib','hcan'],['hcan','hpas'],['hpas','hhoof']])L(a+S,b+S,.008,d*.95,{over:.12,...bl});for(const n of['rad','fcan','tib','hcan'])if(has(n+S)){const p=jt(n+S);oval(p,.065,.065,0,.007,d*.9,bl)}}
  // hoof arcs: where each foot has been
  for(const hf of pose.hooves){const x=hf.pos[0],y=hf.pos[1]+yo;for(let i=0;i<4;i++){const a=.35+.22*i;stroke([x-.10-.5*a,y+.03+.05*i],[x-.22-.6*a,y+.10+.06*i],[x-.34-.7*a,y+.12+.08*i],[x-.50-.95*a,y+.10+.10*i],.006,.17*k*(1-i*.2)*(hf.contact?0:1))}}
  // gesture strokes over the contour: topline, belly, crest, tail
  const g=.50*k;for(let i=0;i<3;i++){const o=.035*(i-1)+.02*J(i+90);smooth4([[pel[0]-.28,pel[1]+.05+o],[pel[0]+.06,pel[1]+.17+o],[sp[0]-.25,sp[1]+.18+o*.6],[nk[0]-.20,nk[1]+.24+o]],.010,g*(i===1?.8:.45))}
  for(let i=0;i<6;i++){const a=jt('tail0'),b=jt('tail2'),e=jt('tail5')||jt('tail4');if(a&&b&&e){const o=(i-2.5)*.055;stroke(a,[b[0]+.05,b[1]+.10+o*.6],[mid(b,e)[0]-.05,mid(b,e)[1]+.06+o],[e[0]-.30-.15*h(i+3),e[1]+o*2.2],.010+.006*h(i),.40*(.35+.65*k))}}
  // ground line + shallow water scribble, scrolls with the gallop
  const cell=.62,i0=Math.floor((dist-5.2)/cell),X=i=>i*cell-dist;for(let i=i0;i<i0+18;i++){const r=n=>h(i*3.7+n),x=X(i)+r(1)*.4;const y=-.02-.09*r(2);seg([x-.30-.4*r(3),y],[x+.35+.45*r(4),y+.012*(r(5)-.5)],.011+.008*r(6),.50+.30*r(7),{bow:.02*(r(8)-.5)});
    if(r(9)<.75){const yy=-.18-.55*r(10);seg([x-.2-.5*r(11),yy],[x+.3+.6*r(12),yy+.02*(r(13)-.5)],.010,(.30+.15*r(14))*(1+yy*.7),{bow:.05*(r(15)-.5)})}
    if(r(16)<.30){let px=x-.1,py=-.08-.16*r(17);const n=3+Math.floor(4*r(18));for(let q=0;q<n;q++){const wd=.05+.10*h(i*2.1+q*5.7),nx=px+wd,ny=py+(q%2?1:-1)*(.02+.05*h(i*4.3+q*3.1));stroke([px,py],[px+wd*.4,py+(ny-py)*.1],[px+wd*.6,py+(ny-py)*.9],[nx,ny],.008,.26,{tp:.1});px=nx-.015;py=ny}}}
  // the beach it came from, in graphite: sun, streaky clouds, sea (soft side-of-the-lead strokes = blue:2)
  const bg={blue:3},sf={blue:2,tp:.4},hz=1.08,sx=-2.77,sy=2.45,e=k*k;
  for(let i=0;i<3;i++)oval([sx+J(i+40)*.02,sy],.20+.012*i,.20+.010*i,i*.7,.009,.50*k,bg);for(let i=0;i<20;i++){const a=i/20*6.283+.1*J(i+60),r0=.30+.05*h(i),r1=r0+.14+.42*h(i+7);seg([sx+Math.cos(a)*r0,sy+Math.sin(a)*r0],[sx+Math.cos(a)*r1,sy+Math.sin(a)*r1],.007,.26*k,bg)}
  const pc=1.55,pd=dist*.045,j0=Math.floor((pd-6)/pc);for(let j=j0;j<j0+9;j++){const r=n=>h(j*5.3+n+50),x=j*pc-pd;for(let q=0;q<4;q++){const cy=1.75+2.35*((q+r(q))/4),x0=x+1.6*(r(q+9)-.5),l=.35+.75*r(q+20),n=6+Math.floor(l*9);if(Math.hypot(x0-sx,(cy-sy)*1.3)<.95||r(q+55)<.18)continue;
      stroke([x0-l,cy-.04],[x0-l*.4,cy+.10+.08*r(q+31)],[x0+l*.3,cy+.12+.08*r(q+32)],[x0+l,cy+.05],.009,.34*k,bg); // cloud edge, then parallel hatching hanging from it
      for(let u=0;u<n;u++){const f=(u+.5)/n*2-1,env=Math.pow(1-f*f,.6)*(.7+.5*h(j*7+q*3+u)),hx=x0+f*l*.95,hy=cy+.07*(1-f*f)+.03*f;stroke([hx,hy],[hx-.03,hy-.05*env],[hx-.07,hy-.11*env],[hx-.11,hy-.17*env],.009,(.24+.16*env)*k,bg)}}}
  seg([-4.7,hz],[4.7,hz+.004],.012,.55*k,{tp:.02,bow:.001,...bg});seg([-3.9,hz+.012],[4.2,hz-.006],.009,.32*k,{tp:.1,...bg});for(let u=0;u<34;u++){const f=u/34;seg([1.7+3*f,hz+.01],[1.74+3*f,hz+.03+.09*Math.sqrt(f)],.009,.36*k,bg)}
  for(let q=0;q<9;q++){const f=(q+.5)/9,y=hz-1.02*Math.pow(f,1.35),sc=.35+1.5*f,px=dist*(.06+.75*f*f),cw=.85+.5*f,a0=Math.floor((px-5)/cw);for(let i=a0;i<a0+Math.ceil(10/cw)+2;i++){const r=n=>h(i*3.1+q*17.7+n);const x=i*cw-px+r(1)*cw*.5,l=(.16+.45*r(2))*sc;if(r(3)<.25)continue;const yy=y+.03*(r(4)-.5);stroke([x-l,yy],[x-l*.4,yy+.022*sc*r(5)],[x+l*.4,yy-.018*sc*r(6)],[x+l,yy],.008+.005*f,(.20+.24*r(7))*k,bg);if(r(8)<.35)stroke([x-l*.7,yy-.035],[x-l*.3,yy-.02],[x+l*.3,yy-.045],[x+l*.6,yy-.035],.008,.26*k,bg)}}
  for(let q=0;q<16;q++){const y=hz-.04-.98*Math.pow(q/16,1.2),w=.07+.13*(q/16)*(1+J(q+20));seg([sx-w+.05*J(q),y],[sx+w+.05*J(q+3),y],.009+.004*q/16,.46*k,{tp:.3,...bg})}
  // broken reflection under the horse
  for(let q=0;q<26;q++){const y=-.08-.95*Math.pow(h(q+.5),1.3),x=-.95+2.1*h(q+30)+J(q+7)*.1,w=.18+.35*h(q+44);for(let u=0;u<3;u++)stroke([x-w+.03*u,y-.018*u],[x-w*.3,y+.015-.018*u],[x+w*.3,y-.015-.018*u],[x+w-.05*u,y-.018*u],.010,(.44-.08*u)*k*(1+y*.5))}
  // direction arrows in the margin
  smooth4([[-3.7,-1.10],[-3.3,-1.02],[-2.9,-1.05],[-2.55,-1.16]],.010,.42*k);seg([-2.55,-1.16],[-2.69,-1.04],.010,.42*k);seg([-2.55,-1.16],[-2.73,-1.20],.010,.42*k);
  // speed lines
  const sp0=Math.floor(t*12);for(let i=0;i<15;i++){const r=n=>h(i*9.1+sp0*3.3+n);const y=.25+2.35*r(1),x=-1.2-2.9*r(2),l=(.4+1.5*r(3)*r(6))*clamp(ctx.rate,.0,1.1);if(l>.15)seg([x,y+yo*.5],[x-l,y+yo*.5+.10*(r(5)-.4)],.008+.008*r(4),.30*k*ctx.rate,{bow:.03*(r(7)-.5),tp:.45})}
  // splash marks where hooves struck
  if(!LANDX){LANDX={};for(const n in RUN.Horse.FALLS){const ps=RUN.Horse.pose(RUN.Horse.FALLS[n]+.02,{leap:0,t:0}),q=ps.hooves.find(v=>v.name===n);LANDX[n]=q.pos[0]+.02*clock5}}
  if(RUN.leap(t)<.3)for(const n in RUN.Horse.FALLS){const f=((phase-RUN.Horse.FALLS[n])%1+1)%1;for(let b=0;b<1;b++){const age=(f+b)/2.1,id=Math.floor(phase-RUN.Horse.FALLS[n])-b,x0=LANDX[n]-(f+b)*clock5;if(age>.42)continue;const fd=1-age/.42;for(let i=0;i<11;i++){const r=q=>h(id*13.7+i*2.9+q+n.length*7+n.charCodeAt(4)),vx=(r(1)-.62)*3.6,vy=1.2+2.6*r(2);const X1=x0+vx*age,Y1=vy*age-4.9*age*age;if(Y1<-.05)continue;const sx=vx*.055,sy=(vy-9.8*age)*.055;stroke([X1-sx,Y1-sy],[X1-sx*.3,Y1-sy*.3+.01],[X1+sx*.3,Y1+sy*.3+.01],[X1+sx,Y1+sy],.010+.008*r(3),.75*fd,{j:.006})}
    for(const s of[-1,1])stroke([x0+s*.10,-.01],[x0+s*(.16+age*.5),.10+.22*fd],[x0+s*(.24+age*.9),.12*fd],[x0+s*(.34+age*1.3),-.02],.010,.55*fd)}}
  // animator's timing chart and registration crosses in the margin (no lettering)
  const mx=3.72,my=-.95;seg([mx,my-.34],[mx,my+.36],.010,.5*k,{over:.02});for(const q of[0,.14,.30,.52,.74,1])seg([mx-.07,my-.34+.70*q],[mx+.07+(q===0||q===1?.05:0),my-.34+.70*q],.010,.55*k);for(const[x,y]of[[-4.05,-1.55],[4.05,-1.55],[-4.05,3.85],[4.05,3.85]]){seg([x-.12,y],[x+.12,y],.008,.4*k);seg([x,y-.12],[x,y+.12],.008,.4*k);oval([x,y],.06,.06,0,.006,.35*k)}
};
const clock5=RUN.clock.STRIDE_M;
const STR_VS='in vec3 aPos;in vec4 aI0,aI1,aI2;uniform vec4 uF;uniform vec2 uJt;uniform float uPm;out vec2 vS;flat out vec4 vC;void main(){float u=aPos.x,k=1.-u;vec2 p=k*k*k*aI0.xy+3.*k*k*u*aI0.zw+3.*k*u*u*aI1.xy+u*u*u*aI1.zw,d=3.*k*k*(aI0.zw-aI0.xy)+6.*k*u*(aI1.xy-aI0.zw)+3.*u*u*(aI1.zw-aI1.xy);vec2 n=normalize(vec2(-d.y,d.x)+1e-6);float w=max(aI2.x,uPm*1.1);p+=n*aPos.y*w;vS=vec2(u,aPos.y);vC=vec4(aI2.x/w,aI2.yzw);gl_Position=vec4((p-uF.xy)/uF.zw+uJt,0.,1.);}';
const STR_FS='in vec2 vS;flat in vec4 vC;out vec4 o;void main(){float a=1.-smoothstep(.15,1.,abs(vS.y));float tp=smoothstep(0.,max(vC.w,.001),vS.x)*smoothstep(0.,max(vC.w,.001),1.-vS.x);a*=mix(.35,1.,tp)*vC.x*vC.y*step(.001,tp);if(vC.z>1.5&&vC.z<2.5)a=(1.-smoothstep(0.,1.,abs(vS.y)))*tp*tp*vC.x*vC.y*1.5;o=vC.z>2.5?vec4(0.,0.,0.,a):vC.z>1.5?vec4(0.,0.,a,0.):vec4(a*(1.-vC.z),a*vC.z,0.,0.);}';
RUN.styles.pencil={init(kit){const n=20,p=[],ix=[];for(let i=0;i<=n;i++)p.push(i/n,-1,0,i/n,1,0);for(let i=0;i<n;i++){const a=i*2;ix.push(a,a+1,a+2,a+2,a+1,a+3)}this.p=new Float32Array(p);this.ix=ix},
 render(ctx,T,o={}){const{kit,gl,t}=ctx;const asp=T.w/T.h,yo=RUN.lift(((t%90)+90)%90)*(t<18.5?1:0),k=o.wake??ss(18.2,19.6,t),pose=o.pose||ctx.pose,cam=kit.sideCam(ctx,asp,-(o.x||0));boil=Math.floor(t*12+.001);
  const G=gbuf(kit,'desk.pg',T.w,T.h,cam,pose,M.trans(0,yo,0));
  const gh=k>.02&&!o.noGhost,g=[];if(gh)for(let i=1;i<=2;i++)g.push(gbuf(kit,'desk.gh'+i,T.w>>1,T.h>>1,cam,RUN.Horse.pose(ctx.phase-.085*i,{leap:0,t:t-.04*i}),M.trans(-.52*i,0,0)));
  SB.a=[];SB.b=[];SB.c=[];roughs(ctx,pose,yo,k);const S=kit.target('desk.str',T.w,T.h,{color:['rgba16f']});
  const f32=a=>new Float32Array(a);if(!strokeMesh)strokeMesh=kit.mesh({attribs:{aPos:[this.p,3],aI0:[f32(SB.a),4,1],aI1:[f32(SB.b),4,1],aI2:[f32(SB.c),4,1]},index:this.ix,dynamic:true});else{strokeMesh.update('aI0',f32(SB.a));strokeMesh.update('aI1',f32(SB.b));strokeMesh.update('aI2',f32(SB.c))}
  kit.bind(S,[0,0,0,0]);kit.state(false,'add');const j=ctx.jitter||[0,0],hy=4.5/asp;kit.set(kit.program('desk.str',STR_VS,STR_FS),{uF:[-(o.x||0),1.15,4.5,hy],uJt:[j[0]*2/T.w,j[1]*2/T.h],uPm:9/T.w});strokeMesh.draw(gl.TRIANGLES,this.ix.length,0,SB.a.length/4);
  kit.state();kit.quad(kit.program('desk.pencil',null,`in vec2 vUV;out vec4 o;uniform sampler2D uNz,uS,uH1,uH2;uniform vec2 uRes;uniform float uGh;
#include <hatch>
#include <pencil>
${PAPER_FN}
float ghost(sampler2D h,vec2 uv,float r){vec2 sz=vec2(textureSize(h,0));ivec2 m=ivec2(sz)-1;float f=0.;for(int i=0;i<10;i++){float a=float(i)*.6283;f+=step(.01,texelFetch(h,clamp(ivec2(uv*sz+vec2(cos(a),sin(a))*r),ivec2(0),m),0).w);}f*=.1;return smoothstep(.1,.9,1.-abs(f*2.-1.));}
void main(){float asp=uRes.x/uRes.y;vec2 q=vec2(vUV.x,(vUV.y-.5)/asp);vec2 mp=q*9.;vec3 g;float cov,nr,ns;pencilHorse(vUV,asp,g,cov,nr,ns);
 vec2 wv=wobble(q,3.,1.6)*.005*vec2(1.,asp);vec4 s=texture(uS,vUV+wv);float gr=s.r*(1.-cov*.45)+s.a*(1.-cov),bl=s.g*(1.-cov*.15);
 float gs=0.;if(uGh>0.){vec2 w2=wobble(q,5.,1.)*.01*vec2(1.,asp);gs=(ghost(uH1,vUV+w2,1.7)*.62+ghost(uH2,vUV+w2*1.3,1.5)*.38)*uGh*(1.-cov);}
 float ln=max(g.x,0.);float d=max(ln,g.y*.86);d=1.-(1.-d)*(1.-gr)*(1.-gs);
 vec2 tp=mp*.62;float a=tooth(d,tp);float sm=g.z*(.75+.5*texture(uNz,mp*.3).r)*.62;
 float sg=smoothstep(.56,.80,texture(uNz,mp*vec2(.045,.11)+.3).a)*.055+.05*smoothstep(.55,.8,texture(uNz,mp*.2+.7).r)*cov;
 vec3 c=paperBase(mp);float b=tooth(bl*1.5,tp+.37);c=mix(c,vec3(.26,.42,.72),b*.72);
 vec3 gcol=mix(vec3(.115,.115,.125),vec3(.055,.055,.062),d);c=mix(c,vec3(.26,.255,.26),clamp(sm+sg+s.b*(1.-cov)*(.30+.70*tooth(.52,tp*.8+.2)),0.,.80));c=mix(c,gcol,a*.95);vec3 pb=paperBase(mp);c=pb*pow(clamp(c/pb,0.,1.),vec3(1.45));o=vec4(c,1.);}`),
   {uG0:G.tex[0],uG1:G.tex[1],uG2:G.tex[2],uG3:G.tex[3],uNz:NZ.tex[0],uS:S.tex[0],uH1:gh?g[0].tex[0]:kit.white,uH2:gh?g[1].tex[0]:kit.white,uGh:gh?k:0,uRes:[T.w,T.h],uB:boil%64,uLw:Math.max(1.6,T.w/1920*3.1)},T)}};
RUN.styles.blank={init(kit){},render(ctx,T,o={}){const{kit}=ctx;kit.state();kit.quad(kit.program('desk.blank',null,'in vec2 vUV;out vec4 o;uniform sampler2D uNz;uniform vec2 uRes;'+PAPER_FN+'void main(){vec2 mp=vec2(vUV.x,(vUV.y-.5)*uRes.y/uRes.x)*9.;o=vec4(paperBase(mp),1.);}'),{uNz:NZ.tex[0],uRes:[T.w,T.h]},T)}};

// ================================================================== the paper horse
// leap = {edge,w,drop}: vertices left of edge lie flat on the page as a drawing, right of it they stand up as a solid
const NOENV=kit=>({kit,screen:null,sh:{tex:kit.white,vp:M.scale(.0001),texel:1}});
RUN.desk.drawSketchHorse=(ctx,T,cam,model,o={})=>{const{kit,t}=ctx;const env=o.env||NOENV(kit),pose=o.pose||ctx.pose;const G=gbuf(kit,'desk.sg',T.w,T.h,cam,pose,model,o.leap);
  kit.bind(T);kit.state(true,'premul');const dist=V.len(V.sub(cam.eye,cam.target));
  kit.quad(kit.program('desk.sketch',null,LIT+`
#include <hatch>
#include <pencil>
in vec2 vUV;out vec4 o;uniform vec2 uRes,uNF;uniform mat4 uIVP;uniform float uK,uInk;
void main(){vec3 g;float cov,nr,ns;pencilHorse(vUV,uRes.x/uRes.y,g,cov,nr,ns);if(nr>9e5)discard;ivec2 c=ivec2(vUV*uRes);vec4 a=texelFetch(uG0,c,0),b=texelFetch(uG1,c,0),r=texelFetch(uG2,c,0),w=texelFetch(uG3,c,0);
 vec4 q=uIVP*vec4(vUV*2.-1.,0.,1.);vec3 rd=normalize(q.xyz/q.w-uEye);vec4 q2=uIVP*vec4(0.,0.,0.,1.);vec3 fw=normalize(q2.xyz/q2.w-uEye);vec3 p=uEye+rd*(nr/dot(rd,fw));
 float sol=smoothstep(.015,.16,ns);vec3 n=cov>0.?normalize(w.xyz):vec3(0.,1.,0.);vec3 bp=cov>0.?b.xyz:p;
 vec2 tp=cov>0.?bp.xy*.62+bp.z*.3:p.xz*.62;float d=max(g.x*mix(1.,.92,sol),g.y*mix(.82,.74,sol)*uInk);float gr=tooth(d,tp);float sm=g.z*mix(.55,.22,sol)*uInk;
 vec3 pap=vec3(1.04,1.02,.97)*(.95+.10*texture(uNz,tp*.8).r);vec4 fb=texture(uNz,tp*1.5);vec3 nn=normalize(n+(vec3(fb.g,fb.b,fb.r)-.5)*.16*sol);
 vec3 lc=vec3(.075,.075,.082);float ao=mix(.55,1.,cov>0.?r.z:1.)*mix(1.,mix(.62,1.,smoothstep(0.,1.1,p.y)),sol);
 vec3 v=-rd;vec3 alb=mix(pap,vec3(.27,.265,.27),clamp(sm,0.,.8));alb=mix(alb,lc*.6,gr*.95);vec3 lit=shade(p,dot(nn,v)<0.?normalize(nn+v*.3):nn,v,alb,mix(.78,.5,gr),0.,ao);lit+=alb*DESK_KEY*.13*sol*max(0.,dot(-n,DESK_KEY_DIR));
 float ad=clamp(max(gr*1.05,sm*.95),0.,1.);vec3 fl=shade(p,vec3(0.,1.,0.),v,mix(vec3(.17),lc*.5,gr),.8,0.,1.);
 float A=cov>0.?mix(ad,1.,sol):gr*.95;vec3 C=cov>0.?mix(fl*ad,lit,sol):fl*A;
 float z=max(nr-mix(.035,.004,sol),uNF.x*1.01);float nd=(uNF.y+uNF.x)/(uNF.y-uNF.x)-2.*uNF.y*uNF.x/((uNF.y-uNF.x)*z);gl_FragDepth=nd*.5+.5;if(A<.01)discard;o=vec4(C,A);}`),
   {...lightU(cam,env),uG0:G.tex[0],uG1:G.tex[1],uG2:G.tex[2],uG3:G.tex[3],uB:boilOf(t),uLw:clamp(T.h/1080*2.9*Math.pow(8/dist*30/cam.fov,.5),1.4,5),uRes:[T.w,T.h],uNF:[cam.near,cam.far],uIVP:cam.ivp,uK:0,uInk:o.hatch??1});kit.state(true);return G};
const boilOf=t=>Math.floor(t*12+.001)%64;
RUN.desk.sketchDepth=(kit,vp,pose,model,lp)=>{const P=kit.program('desk.sketchD',VS_G,'in float vA;out vec4 o;void main(){if(vA<.04)discard;o=vec4(1.);}');kit.set(P,{uVP:vp,uModel:model,uLeap:lp?[1,lp.x0,lp.L,PY]:[0,0,1,0],uLp2:lp?[lp.h,lp.dx,lp.drop]:[0,0,0]});RUN.Horse.draw(kit,P,pose)};
const flat=(id,bg,fg)=>RUN.styles[id]={init(kit){},render(ctx,T,o={}){const{kit}=ctx;const cam=kit.sideCam(ctx,T.w/T.h,-(o.x||0));const G=kit.gbuffer('stub.g',cam,{w:T.w,h:T.h,pose:o.pose||ctx.pose});kit.state();kit.quad(kit.program('stub.style',null,'in vec2 vUV;out vec4 o;uniform sampler2D uG;uniform vec3 uA,uB;void main(){vec4 g=texture(uG,vUV);o=vec4(g.w>0.?uB*(.6+.4*g.y):uA,1.);}'),{uG:G.tex[0],uA:bg,uB:fg},T)}};
RUN._flatStub=flat;
// ================================================================== page turns
// each boundary is a riffle of n sheets. seq = what is drawn on each sheet, last one stays
const RIF=[{at:25,s:[24.62],d:.95,seq:['pencil','ink']},
 {at:30,s:[29.22,29.42,29.59,29.74,29.88,30.02],d:.66,seq:['ink','ink','pencil','comic','ink','comic','comic']},
 {at:35,s:[34.55,34.74,34.90,35.04],d:.72,seq:['comic','anime','ink','comic','anime']},
 {at:40.3,s:[39.36,39.52,39.66,39.78,39.89,40.0],d:.74,seq:['anime','comic','anime','ink','pencil','anime','blank']}];
const pagesAt=t=>{let base='pencil';const air=[];for(const r of RIF){let k=0;r.s.forEach((s0,i)=>{if(t>=s0){k=i+1;const u=(t-s0)/r.d;if(u<1)air.push({k:clamp(u),style:r.seq[i],i})}});if(k)base=r.seq[k]}return{base,air}};
// ================================================================== camera
const C=[ // t, azimuth, elevation, distance, target x y z, fov. Near full page while a style runs, low only during the turns
 [18.0,[0,90,10.96, 0,PY,0, 26]],[18.7,[0,90,11.0, 0,PY,0, 26]],[19.6,[3,82,10.9, 0,.35,0, 27.5]],[20.9,[23,51,15.2, .5,.1,.2, 33]],[22.3,[13,62,8.7, .25,.3,.05, 31]],[23.9,[-9,65,7.5, .1,.3,-.1, 31]],
 [24.95,[-15,35,10.2, -.6,1.15,-.2, 36]],[25.9,[-15,57,8.7, -.05,.45,-.1, 32]],[27.9,[13,67,7.4, .15,.3,-.1, 31]],[29.1,[26,53,8.7, 0,.6,-.1, 33]],[29.85,[34,30,10.3, -.6,1.25,-.3, 37]],[30.8,[24,53,8.9, 0,.45,-.1, 33]],
 [31.7,[11,65,7.9, .1,.3,0, 31]],[33.6,[-12,63,7.5, .1,.3,-.1, 31]],[34.4,[-24,48,8.8, -.2,.7,-.2, 33]],[35.05,[-31,28,10.3, -.7,1.3,-.3, 37]],[35.95,[-20,54,8.7, 0,.5,-.1, 32]],[36.9,[-7,66,7.7, .1,.3,0, 31]],
 [38.5,[13,63,7.4, .15,.3,0, 31]],[39.6,[23,40,9.8, -.5,1.1,-.2, 36]],[40.4,[13,50,10.0, -.2,.45,0, 34]],[41.2,[16,46,9.2, .2,.4,.25, 34]],[42.2,[31,17,8.0, 3.6,1.0,.8, 34]],[43.4,[32,5,6.6, 7.6,1.3,1.1, 36]]];
const camAt=t=>{const k=keys(C,t),n=(f,q)=>Math.sin(t*f+q)*.6+Math.sin(t*f*1.7+q*2.3)*.4,w=ss(19.5,21,t);const a=(k[0]+n(.9,0)*.5*w)*Math.PI/180,e=(Math.min(k[1],90)+n(1.1,2)*.35*w)*Math.PI/180,ce=Math.cos(e),se=Math.sin(e),tg=[k[3]+n(1.3,1)*.015*w,k[4],k[5]];
  const own={eye:[tg[0]+Math.sin(a)*ce*k[2],tg[1]+se*k[2],tg[2]+Math.cos(a)*ce*k[2]],target:tg,fov:k[6],near:.05,far:300,up:[-se*Math.sin(a),ce,-se*Math.cos(a)]};
  const b=ss(40.5,41.5,t);if(b<=0)return own;const dc=RUN.deskCam(t);return b>=1?dc:RUN.kit.camMix(own,dc,b)};
RUN.desk.camAt=camAt;
// ================================================================== the leap
const LP={x0:2.3,L:2.7};const leapAt=t=>{if(t>44.25)return null;const h=1.18+RUN.lift(t)*ss(42.35,43.25,t);let sh=0;for(let i=0;i<8;i++){const q=(i+.5)/8,sl=Math.min(h/LP.L*6*q*(1-q),.97);sh+=(1-Math.sqrt(1-sl*sl))*LP.L/8}return{...LP,h,dx:sh*ss(42.9,44.1,t),drop:1-ss(42.85,44.1,t)}};
const SIMT=t=>RUN.clock.phase(t)/RUN.clock.rate(0)*0+RUN.clock.phase(t)/2.1; // seconds of real gallop time: slow motion slows the debris too
const DEB_VS=`#include <noise>
uniform mat4 uVP;uniform float uT0,uT,uKind,uPy;uniform vec3 uEye;out vec3 vP,vN;out vec2 vQ;flat out vec4 vH;flat out float vAge;
mat3 rot(vec3 a,float g){float c=cos(g),s=sin(g);a=normalize(a);return mat3(c+a.x*a.x*(1.-c),a.y*a.x*(1.-c)+a.z*s,a.z*a.x*(1.-c)-a.y*s,a.x*a.y*(1.-c)-a.z*s,c+a.y*a.y*(1.-c),a.z*a.y*(1.-c)+a.x*s,a.x*a.z*(1.-c)+a.y*s,a.y*a.z*(1.-c)-a.x*s,c+a.z*a.z*(1.-c));}
void main(){float id=float(gl_InstanceID);vec3 h=hash33(vec3(id*1.31,uKind*7.7+3.1,id*.17)),g=hash33(vec3(id*.73,9.1+uKind,id*2.11)),f=hash33(vec3(id*.21+4.,uKind*3.+1.,id*.91));vH=vec4(h,f.x);
 float b=uT0+h.x*(uKind<.5?.26:.40);float a=uT-b;vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;vQ=q;vAge=a;
 float along=h.x;vec3 p0=vec3(4.5-.85*g.x*g.z,uPy+.02,1.15+(f.y-.5)*2.1*(1.-.5*g.x));vec3 v0;float s,dr;
 if(uKind<.5){p0.y+=.02;v0=vec3(1.4+4.2*g.x,1.6+3.6*g.y*g.y+.8*g.z,(f.z-.35)*3.4);s=.020+.17*pow(h.z,3.4);dr=1.3+1.8*h.y;}
 else{p0+=vec3(-1.6*g.y*g.z,.0,0.);v0=vec3(1.0+3.8*g.x,.5+3.0*g.y*g.y,(f.z-.45)*2.2);s=.006+.016*h.z*h.z;dr=2.6+2.*h.y;}
 vec3 p=p0+v0*(1.-exp(-a*dr))/dr;float vt=9.8/dr/(uKind<.5?2.2:4.5);p.y+=-vt*(a-(1.-exp(-a*dr))/dr);if(uKind<.5)p.xz+=vec2(sin(a*7.+h.x*20.),cos(a*6.+h.y*20.))*.05*min(a*2.,1.);
 float fl=(p.x>4.62?0.:uPy)+.012+.004*h.y;float rest=step(p.y,fl);p.y=max(p.y,fl);vec3 lo;
 if(uKind<.5){float sp=rest>.5?0.:1.;mat3 R=rot(h-.5,(4.+9.*g.z)*min(a,.9)*1.2+h.y*6.);vec3 u=vec3(q.x*(.6+f.x),.25*q.x*q.y*q.x,q.y*(.4+.7*f.y))*s;lo=mix(u*vec3(1.,.25,1.),R*u,sp);vN=mix(vec3(0.,1.,0.),R*vec3(-.2*q.y,1.,-.2*q.x),sp);}
 else{vec3 d=normalize(uEye-p),r=normalize(cross(vec3(0.,1.,0.),d)),u=cross(d,r);lo=(r*q.x+u*q.y)*s;vN=vec3(0.,1.,0.);}
 vP=p+lo;gl_Position=a<0.||a>2.4?vec4(2.,2.,2.,1.):uVP*vec4(vP,1.);}`;
const debU=t=>({uT0:SIMT(42.02),uT:SIMT(t),uPy:PY});
const debris=(ctx,cam,env)=>{const{kit,gl,t}=ctx;if(t<42||t>45.9)return;gl.bindVertexArray(kit.nullVAO);kit.state(true);const c=SCRAP;
  kit.set(kit.program('desk.scrap',DEB_VS,LIT+`in vec3 vP,vN;in vec2 vQ;flat in vec4 vH;out vec4 o;void main(){float e=-9.;for(int i=0;i<5;i++){float t=float(i)*1.2566+vH.w*6.+hash11(vH.x*91.+float(i))*.9;e=max(e,dot(vQ,vec2(cos(t),sin(t)))-(.22+.62*hash11(vH.y*77.+float(i)*3.)));}e+=.16*(texture(uNz,vQ*.16+vH.xy).r-.5)+.10*(texture(uNz,vQ*.7+vH.yz).g-.4);if(e>0.)discard;vec3 v=normalize(uEye-vP),n=normalize(vN);if(dot(n,v)<0.)n=-n;vec3 a=vec3(.88,.86,.80)*(.9+.2*texture(uNz,vP.xz*2.+vH.xy).g);a=mix(a,vec3(.2),step(.72,vH.w)*step(.55,texture(uNz,vQ*vec2(.05,.4)+vH.xy).r));vec3 c=shade(vP,n,v,a,.8,0.,1.);c+=a*DESK_KEY*.18*max(0.,dot(-n,DESK_KEY_DIR));o=vec4(c,1.);}`),{...lightU(cam,env),...debU(t),uKind:0});gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,c);
  kit.state(true,'alpha');gl.depthMask(false);kit.set(kit.program('desk.dust',DEB_VS,'in vec2 vQ;flat in vec4 vH;flat in float vAge;out vec4 o;void main(){float r=length(vQ*vec2(1.,.6+vH.x*.7));float a=smoothstep(1.,.35,r)*(1.-smoothstep(.9,2.2,vAge))*mix(.35,.95,vH.w);o=vec4(vec3(.05,.05,.056)*(.8+vH.y),a);}'),{uVP:cam.vp,uEye:cam.eye,...debU(t),uKind:1});gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,1500);gl.depthMask(true)};
const SCRAP=300;
RUN.scenes.desk={init(kit){},render(ctx,T){const{kit,gl,t}=ctx;const PG=pagesAt(t),tex={},sm=PG.air.length>1,pw=sm?Math.round(ctx.w*.6):ctx.w,ph=Math.round(pw*PH/PW);
  const need=id=>{if(id==='blank')id='blank';if(tex[id])return tex[id];const A=kit.target('desk.page.'+id+(sm?'.s':''),pw,ph,{mips:true});RUN.styles[id].render(ctx,A,{});kit.genMips(A);return tex[id]=A.tex[0]};
  need(PG.base);for(const a of PG.air)need(a.style);const model=RUN.horseModel(t),horse=t>40.35,lp=leapAt(t);
  const edge=ss(42.0,42.35,t)*(1-.75*ss(42.7,44.2,t))*(1+.12*Math.sin((SIMT(t)-SIMT(42.2))*26)*Math.exp(-Math.max(0,SIMT(t)-SIMT(42.2))*2.2)),tear=ss(42.05,42.5,t);
  const cam=kit.cam(ctx,RUN._dcam||camAt(t));const A=kit.target('desk.hdr',T.w,T.h,{depth:true});const sheets=PG.air.map((a,i)=>({k:a.k,tex:tex[a.style],lift:.012*(PG.air.length-i)*Math.sin(Math.PI*a.k)}));
  gl.bindVertexArray(kit.nullVAO||(kit.nullVAO=gl.createVertexArray()));
  const env=RUN.desk.render(ctx,A,cam,{noPage:1,casters:vp=>{for(const s of sheets)RUN.desk.sheetDepth(kit,vp,s);if(tear>0)RUN.desk.sheetDepth(kit,vp,{k:0,edge,tear});if(horse)RUN.desk.sketchDepth(kit,vp,ctx.pose,model,lp);
    if(t>42&&t<45.9){gl.bindVertexArray(kit.nullVAO);kit.set(kit.program('desk.debD',DEB_VS,'out vec4 o;void main(){o=vec4(1.);}'),{uVP:vp,uEye:cam.eye,...debU(t),uKind:0});gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,SCRAP)}}});
  kit.state(true);if(tear>0)RUN.desk.sheet(ctx,cam,env,{tex:tex.blank,lift:-.006});RUN.desk.sheet(ctx,cam,env,{tex:tex[PG.base],edge,tear});RUN.desk.sheet(ctx,cam,env,{left:1});for(const s of sheets)RUN.desk.sheet(ctx,cam,env,s);
  if(horse)RUN.desk.drawSketchHorse(ctx,A,cam,model,{env,leap:lp});debris(ctx,cam,env);
  const foc=V.dot(V.sub(horse&&t>41.8?[RUN.deskX(t)+.3,1.1,1.15]:cam.target,cam.eye),cam.fwd),ap=lerp(.0035,.0105,ss(19,22,t));RUN.desk.dof(ctx,A,T,cam,{focus:lerp(V.dot(V.sub(cam.target,cam.eye),cam.fwd),foc,ss(41.6,42.4,t)),ap,max:.015});return cam}};
})();
