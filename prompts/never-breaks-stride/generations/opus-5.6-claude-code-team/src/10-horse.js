// HORSE — owned by agent HORSE. Procedural thoroughbred: SDF anatomy → surface nets → skinned mesh, strand hair, biomechanical gallop.
//   aReg: x region, y u, z v, w baked AO.   coat: u = dark "points" mask (lower legs, muzzle, ear rims), v = pale marking mask (blaze)
//   mane/tail: u strand random, v 0 root..1 tip.  eye: u = angle/2pi, v = 0 pupil centre..1 rim.  hoof: v = 0 ground..1 coronet
(() => { const {V,M,chunks,ss,lerp,clamp}=RUN;const {sin,cos,sqrt,abs,min,max,PI,hypot,atan2,exp,floor}=Math,TAU=2*PI;
chunks.horse=`
in vec3 aPos;in vec3 aNor;in vec4 aBI;in vec4 aBW;in vec4 aReg;uniform mat4 uBones[80];
void horseSkin(out vec3 P,out vec3 N){mat4 m=aBW.x*uBones[int(aBI.x)]+aBW.y*uBones[int(aBI.y)]+aBW.z*uBones[int(aBI.z)]+aBW.w*uBones[int(aBI.w)];P=(m*vec4(aPos,1.)).xyz;N=normalize(mat3(m)*aNor);}
`;
// ============================================================ SKELETON (bind pose, metres; x forward, y up, z = horse's right)
const B=[],idx={};const add=(n,p,h,t)=>{idx[n]=B.length;B.push({n,p:p===null?-1:idx[p],h,t})};
const HD=[.682,-.7314],HU=[.7314,.682],H0=[1.155,1.93];            // head frame: along the face, out of the face
const hp=(s,v,z=0)=>[H0[0]+HD[0]*s+HU[0]*v,H0[1]+HD[1]*s+HU[1]*v,z];
const N0=[.52,1.30],NA=[.718,.696],NU=[-.696,.718],NL=.905;        // neck frame
const np=(t,v,z=0)=>[N0[0]+NA[0]*NL*t+NU[0]*v,N0[1]+NA[1]*NL*t+NU[1]*v,z];
add('chest',null,[.32,1.42,0],[.68,1.28,0]);add('spine2','chest',[.32,1.42,0],[0,1.43,0]);add('spine1','spine2',[0,1.43,0],[-.36,1.45,0]);add('pelvis','spine1',[-.36,1.45,0],[-.80,1.40,0]);
add('neck1','chest',np(.12,0),np(.42,0));add('neck2','neck1',np(.42,0),np(.72,0));add('neck3','neck2',np(.72,0),np(1,0));add('head','neck3',np(1,0),hp(.6,0));add('jaw','head',hp(.10,-.06),hp(.55,-.05));
const FZ=.150,HZ=.145;
const J={scap:[.44,1.50],sho:[.72,1.13],elb:[.44,.93],car:[.450,.500],ffet:[.437,.207],fcof:[.507,.075],ftoe:[.606,0],fheel:[.472,0],
         hip:[-.58,1.23],sti:[-.425,.885],hoc:[-.703,.592],hfet:[-.713,.225],hcof:[-.645,.076],htoe:[-.549,0],hheel:[-.683,0]};
for(const[S,q]of[['L',-1],['R',1]]){const z=(p,d)=>[p[0],p[1],q*d];
  add('ear'+S,'head',hp(-.012,.062,q*.044),hp(-.17,.13,q*.06));
  add('scap'+S,'chest',z(J.scap,.09),z(J.sho,.15));add('hum'+S,'scap'+S,z(J.sho,.15),z(J.elb,.16));add('rad'+S,'hum'+S,z(J.elb,.16),z(J.car,FZ));add('fcan'+S,'rad'+S,z(J.car,FZ),z(J.ffet,FZ));add('fpas'+S,'fcan'+S,z(J.ffet,FZ),z(J.fcof,FZ));add('fhoof'+S,'fpas'+S,z(J.fcof,FZ),z(J.ftoe,FZ));
  add('fem'+S,'pelvis',z(J.hip,.12),z(J.sti,.165));add('tib'+S,'fem'+S,z(J.sti,.165),z(J.hoc,HZ));add('hcan'+S,'tib'+S,z(J.hoc,HZ),z(J.hfet,HZ));add('hpas'+S,'hcan'+S,z(J.hfet,HZ),z(J.hcof,HZ));add('hhoof'+S,'hpas'+S,z(J.hcof,HZ),z(J.htoe,HZ));
  // half-angle helpers keep volume at strongly bent joints
  add('elbh'+S,'hum'+S,z(J.elb,.16),z(J.elb,.16));add('carh'+S,'rad'+S,z(J.car,FZ),z(J.car,FZ));add('feth'+S,'fcan'+S,z(J.ffet,FZ),z(J.ffet,FZ));
  add('stih'+S,'fem'+S,z(J.sti,.165),z(J.sti,.165));add('hoch'+S,'tib'+S,z(J.hoc,HZ),z(J.hoc,HZ));add('hfeh'+S,'hcan'+S,z(J.hfet,HZ),z(J.hfet,HZ));
  // muscle bellies: ride halfway between their two bones, swell under load, shake at impact
  add('mtri'+S,'hum'+S,z([.50,1.12],.13),z([.50,1.12],.2));add('mglu'+S,'pelvis',z([-.53,1.37],.10),z([-.53,1.37],.2));add('mham'+S,'fem'+S,z([-.66,1.12],.10),z([-.66,1.12],.2))}
const TP=[[-.775,1.440],[-.895,1.487],[-1.05,1.508],[-1.22,1.488],[-1.40,1.430],[-1.58,1.335],[-1.75,1.220],[-1.91,1.085],[-2.05,.935]];
for(let i=0;i<8;i++)add('tail'+i,i?'tail'+(i-1):'pelvis',[...TP[i],0],[...TP[i+1],0]);
const crestV=[[0,.285],[.15,.246],[.3,.206],[.5,.168],[.7,.143],[.85,.128],[1,.118]];
const lutAt=(L,t)=>{if(t<=L[0][0])return L[0][1];for(let i=1;i<L.length;i++)if(t<=L[i][0])return lerp(L[i-1][1],L[i][1],(t-L[i-1][0])/(L[i][0]-L[i-1][0]));return L[L.length-1][1]};
const MC=5,MT=i=>.14+.80*i/(MC-1);
for(let i=0;i<MC;i++){const t=MT(i),r=np(t,lutAt(crestV,t)-.01),pn=t<.42?'neck1':t<.72?'neck2':'neck3',f=k=>[r[0]-.13*k,r[1]+.045*k-.012*k*k,0];add('mane'+i,pn,f(0),f(1));add('manb'+i,'mane'+i,f(1),f(2));add('manc'+i,'manb'+i,f(2),f(3))}
{const r=hp(.02,.075);add('fore0','head',r,[r[0]-.10,r[1]+.05,0]);add('fore1','fore0',[r[0]-.10,r[1]+.05,0],[r[0]-.24,r[1]+.08,0])}
const inv=B.map(b=>M.trans(-b.h[0],-b.h[1],-b.h[2]));

// ============================================================ ANATOMY as a signed distance field (z>=0 half; +z = right)
const P=[];const smin=(a,b,k)=>{const h=max(k-abs(a-b),0)/k;return min(a,b)-h*h*k*.25};
const bwOf=b=>{if(typeof b==='string'){const w=[[b,1]];return()=>w}return b};
// loft along a straight axis. st: [s, centre v, up, down, halfwidth, zc, pUp, pDown]
const loft=(o,ax,up,st,bones,k,op=0)=>{const n=160,s0=st[0][0],s1=st[st.length-1][0],T=new Float64Array((n+1)*7);
  for(let i=0;i<=n;i++){const s=s0+(s1-s0)*i/n;let j=0;while(j<st.length-2&&s>st[j+1][0])j++;const a=st[max(0,j-1)],b=st[j],c=st[j+1],d=st[min(st.length-1,j+2)],q=(s-b[0])/(c[0]-b[0]),q2=q*q,q3=q2*q;
    for(let m=0;m<7;m++){const g=(x,D)=>x[m+1]??D,D=m>=5?2:0;const pa=g(a,D),pb=g(b,D),pc=g(c,D),pd=g(d,D);const m0=a===b?(pc-pb):(pc-pa)*(c[0]-b[0])/(c[0]-a[0]),m1=c===d?(pc-pb):(pd-pb)*(c[0]-b[0])/(d[0]-b[0]);T[i*7+m]=(2*q3-3*q2+1)*pb+(q3-2*q2+q)*m0+(-2*q3+3*q2)*pc+(q3-q2)*m1}}
  const I=n/(s1-s0);
  const f=(x,y,z)=>{const dx=x-o[0],dy=y-o[1],s=dx*ax[0]+dy*ax[1],v=dx*up[0]+dy*up[1],sc=s<s0?s0:s>s1?s1:s;let g=(sc-s0)*I,i=g|0;if(i>=n)i=n-1;g-=i;i*=7;const j=i+7,L=m=>T[i+m]+(T[j+m]-T[i+m])*g;
    const q=v-L(0),h=q>0?L(1):L(2),w=L(3),zz=z-L(4),p=q>0?L(5):L(6);const a=abs(q/h),b=abs(zz/w);const r=p>1.99&&p<2.01?sqrt(a*a+b*b):Math.pow(Math.pow(a,p)+Math.pow(b,p),1/p),l=sqrt(q*q+zz*zz);let d=r>1e-3?l*(1-1/r):-min(h,w);if(r<.5)d=max(d,-min(h,w));const e=abs(s-sc);if(e>0)d=d>0?sqrt(d*d+e*e):max(d,e);return d};
  const bw=(x,y,z)=>{const s=(x-o[0])*ax[0]+(y-o[1])*ax[1];if(s<=bones[0][0])return[[bones[0][1],1]];for(let i=1;i<bones.length;i++)if(s<=bones[i][0]){let q=(s-bones[i-1][0])/(bones[i][0]-bones[i-1][0]);q=q*q*(3-2*q);return[[bones[i-1][1],1-q],[bones[i][1],q]]}return[[bones[bones.length-1][1],1]]};
  P.push({f,bw,k,op,mir:st.some(x=>x[5]&&x[5]-x[4]<.03)})};
const ell=(b,c,r,a=0,k=.04,op=0,ay=0)=>{const C=cos(a),S=sin(a),cy=cos(ay),sy=sin(ay);const f=(x,y,z)=>{let dx=x-c[0],dy=y-c[1],dz=z-c[2];if(ay){const t=dx*cy-dz*sy;dz=dx*sy+dz*cy;dx=t}const u=dx*C+dy*S,v=-dx*S+dy*C;const a0=u/r[0],a1=v/r[1],a2=dz/r[2],k0=sqrt(a0*a0+a1*a1+a2*a2),b0=a0/r[0],b1=a1/r[1],b2=a2/r[2],k1=sqrt(b0*b0+b1*b1+b2*b2);return k1<1e-6?-min(...r):k0*(k0-1)/k1};
  P.push({f,bw:bwOf(b),k,op,mir:c[2]>0&&c[2]-r[2]<.03})};
const cap=(b,p,q,r0,r1,k=.04,op=0)=>{const d=V.sub(q,p),l2=V.dot(d,d);const T=(x,y,z)=>clamp(((x-p[0])*d[0]+(y-p[1])*d[1]+(z-p[2])*d[2])/l2);
  const f=(x,y,z)=>{const t=T(x,y,z),a=x-p[0]-d[0]*t,c=y-p[1]-d[1]*t,e=z-p[2]-d[2]*t;return sqrt(a*a+c*c+e*e)-(r0+(r1-r0)*t)};
  P.push({f,bw:Array.isArray(b)?(x,y,z)=>{const t=T(x,y,z)*(b.length-1),i=min(b.length-2,floor(t)),g=t-i;return[[b[i],1-g],[b[i+1],g]]}:bwOf(b),k,op,mir:max(p[2],q[2])>0&&min(p[2]-r0,q[2]-r1)<.03})};
const X=[1,0],Y=[0,1],O=[0,0];
// --- trunk: [x, centre y, up, down, halfwidth, z, expUp, expDown]
const tr=(x,t,b,w,c,pu=2.1,pd=2.1)=>[x,c,t-c,c-b,w,0,pu,pd];
loft(O,X,Y,[tr(-.80,1.365,1.16,.045,1.27),tr(-.76,1.412,1.09,.10,1.26),tr(-.70,1.465,1.06,.145,1.28),tr(-.58,1.538,1.03,.170,1.33,2.0),tr(-.45,1.585,1.015,.180,1.34,1.9),tr(-.32,1.575,.985,.196,1.31,1.9),tr(-.20,1.548,.950,.226,1.26,2.1),tr(-.05,1.520,.915,.258,1.21,2.3),tr(.10,1.512,.880,.276,1.18,2.3),tr(.22,1.542,.858,.270,1.17,2.0),tr(.34,1.584,.848,.242,1.17,1.65),tr(.44,1.612,.846,.210,1.17,1.5),tr(.54,1.612,.862,.190,1.16,1.5),tr(.64,1.52,.905,.182,1.15,1.8),tr(.74,1.38,.985,.145,1.15),tr(.80,1.28,1.06,.085,1.16)],
  [[-.50,'pelvis'],[-.30,'spine1'],[-.12,'spine1'],[.08,'spine2'],[.24,'spine2'],[.42,'chest']],.05);
{const t=P[0],b0=t.bw;t.bw=(x,y,z)=>{const w=b0(x,y,z),a=ss(.02,-.28,x)*ss(1.44,1.14,y)*ss(.04,.16,z)*.72,b=ss(.14,.36,x)*ss(1.36,1.08,y)*ss(.84,.94,y)*ss(.06,.16,z)*.55;return a+b<.01?w:[...w.map(([n,q])=>[n,q*(1-a-b)]),['mhamR',a],['mtriR',b]]}} // flank and girth skin is dragged along by thigh and upper arm
// --- neck
loft(N0,NA,NU,[[0,0,.285,.27,.140,0,1.8],[.15,0,.246,.252,.128,0,1.8],[.3,0,.204,.215,.108,0,1.8],[.5,.003,.165,.168,.086,0,1.8],[.7,.004,.139,.138,.073,0,1.8],[.85,.002,.126,.122,.070,0,1.9],[1,0,.112,.100,.066,0,2]].map(a=>[a[0]*NL,...a.slice(1)]),
  [[.02*NL,'chest'],[.20*NL,'neck1'],[.34*NL,'neck1'],[.50*NL,'neck2'],[.64*NL,'neck2'],[.80*NL,'neck3'],[.93*NL,'neck3'],[1.02*NL,'head']],.07);
// neck muscles (low relief): brachiocephalic, sternocephalic → jugular groove between; splenius; nuchal
cap(['chest','neck1','neck2','neck3'],[.70,1.20,.095],[1.10,1.80,.030],.064,.036,.10);cap(['chest','neck1','neck2','neck3'],[.74,1.18,.040],[1.15,1.76,.018],.052,.030,.10);ell('chest',[.730,1.150,0],[.106,.205,.145],-.24,.12);
ell('neck1',[.72,1.55,.075],[.20,.075,.040],.80,.09);ell('neck3',[1.03,1.86,.045],[.12,.055,.026],.78,.07);
// --- head
loft(H0,HD,HU,[[-.075,-.012,.020,.028,.026,0,2,2],[-.045,-.004,.048,.052,.044,0,2.1,2],[0,0,.066,.085,.058,0,2.2,2],[.05,0,.078,.120,.068,0,2.5,2],[.10,0,.084,.150,.076,0,2.8,2],[.155,0,.083,.170,.080,0,3,2],[.21,0,.077,.168,.074,0,3,2],[.26,0,.071,.142,.063,0,2.9,2],[.31,0,.066,.112,.053,0,2.8,2],[.37,0,.060,.086,.046,0,2.7,2.1],[.43,0,.055,.071,.042,0,2.5,2.2],[.49,-.002,.053,.064,.044,0,2.3,2.3],[.54,-.006,.054,.060,.046,0,2.2,2.4],[.58,-.012,.046,.050,.042,0,2.2,2.4],[.605,-.018,.030,.036,.031,0,2.1,2.2],[.618,-.022,.012,.016,.014,0,2,2]],
  [[-.06,'neck3'],[.03,'head'],[.6,'head']],.045);
ell('head',hp(.155,-.075,.052),[.092,.084,.034],-.82,.035);                                         // masseter / jowl plate
cap('head',hp(.205,.000,.069),hp(.37,-.014,.036),.008,.006,.05);                                   // facial crest
cap('head',hp(.115,.050,.062),hp(.200,.052,.052),.020,.010,.035);                                    // brow / orbit rim
ell('head',hp(.165,.018,.074),[.036,.030,.020],-.82,.02);                                           // orbit mound
ell('head',hp(.545,.020,.036),[.038,.028,.021],-.62,.018);                                          // nostril flare
ell('head',hp(.572,-.014,.020),[.038,.030,.026],-.9,.02);ell('jaw',hp(.556,-.062,.008),[.036,.021,.026],-.82,.018);      // upper lip, chin
cap(['jaw','jaw'],hp(.24,-.112,.030),hp(.50,-.056,.020),.026,.016,.04);ell('head',hp(.330,-.036,.026),[.130,.050,.026],-.86,.04);                            // mandible bar
ell('head',hp(-.002,.054,.040),[.030,.030,.026],-.5,.035);                                          // ear base
// --- shoulder & fore
const SA=atan2(J.sho[1]-J.scap[1],J.sho[0]-J.scap[0]);
ell('scapR',[.575,1.325,.118],[.270,.115,.066],SA,.10);cap('scapR',[.50,1.44,.112],[.685,1.20,.150],.022,.030,.07);             // scapula, its spine
ell((x,y)=>{const q=clamp((1.26-y)/.24);return[['mtriR',.7],['scapR',.3*(1-q)],['humR',.3*q]]},[.500,1.120,.150],[.160,.155,.070],-.75,.06);           // triceps (long + lateral heads)
ell('humR',[.708,1.135,.132],[.078,.090,.060],0,.075);cap('humR',[.69,1.10,.150],[.50,.965,.165],.070,.066,.045);                // point of shoulder, humerus mass
ell('elbhR',[.392,.952,.158],[.045,.055,.038],-.4,.03);                                               // olecranon
ell(()=>[['chest',.6],['humR',.4]],[.665,1.040,.086],[.098,.118,.080],-.45,.10);ell('chest',[.680,1.035,0],[.090,.100,.085],-.6,.10);ell(()=>[['chest',.55],['mtriR',.45]],[.53,.920,.080],[.160,.080,.080],.08,.08);// pectorals
loft(O,[0,1],[1,0],[[-.02,.540,.069,.071,.060,FZ,2.2,2.1],[0,.538,.068,.067,.0585,FZ,2.2,2.1],[.05,.522,.050,.055,.049,FZ,2.1],[.083,.509,.038,.044,.039,FZ],[.093,.504,.036,.041,.0375,FZ],[.115,.490,.029,.032,.0290,FZ],[.155,.464,.027,.030,.0265,FZ],[.185,.446,.031,.038,.0295,FZ],[.212,.437,.0335,.043,.0315,FZ],[.245,.437,.027,.040,.0265,FZ],[.30,.440,.0215,.037,.0205,FZ],[.38,.443,.0220,.037,.0210,FZ],[.43,.446,.028,.038,.0275,FZ],[.47,.449,.037,.043,.0365,FZ],[.505,.451,.0405,.047,.0390,FZ],[.545,.452,.037,.042,.0360,FZ],[.60,.453,.038,.039,.0350,.151],[.68,.455,.049,.050,.0415,.153],[.78,.457,.068,.070,.0530,.156],[.88,.460,.083,.092,.0635,.159],[.98,.465,.086,.096,.0660,.161],[1.06,.48,.07,.08,.055,.16]],
  [[.080,'fhoofR'],[.098,'fpasR'],[.150,'fpasR'],[.210,'fethR'],[.262,'fcanR'],[.425,'fcanR'],[.500,'carhR'],[.575,'radR'],[.84,'radR'],[.95,'elbhR'],[1.05,'humR']],.05);
ell('radR',[.500,.850,.170],[.050,.125,.044],.06,.035);ell('radR',[.410,.845,.158],[.044,.115,.042],-.06,.035);                   // extensor / flexor bellies
cap('fcanR',[.468,.42,FZ],[.462,.245,FZ],.0165,.0165,.012);                                           // cannon bone proper (tendons behind)
// --- hindquarter
const HQK=[[1.45,'pelvis'],[1.20,'mhamR'],[.98,'femR'],[.87,'stihR'],[.78,'tibR']];
const HQ=(x,y)=>{const v=y+(x+.55)*.22;if(v>=HQK[0][0])return[['pelvis',1]];for(let i=1;i<HQK.length;i++)if(v>=HQK[i][0]){const q=(HQK[i-1][0]-v)/(HQK[i-1][0]-HQK[i][0]);return[[HQK[i-1][1],1-q],[HQK[i][1],q]]}return[['tibR',1]]};
ell((x,y)=>HQ(x,y).flatMap(([b,w])=>b==='pelvis'?[[b,w*.45],['mgluR',w*.55]]:[[b,w]]),[-.530,1.375,.112],[.285,.165,.126],.30,.08);                                                 // gluteals
ell('pelvis',[-.300,1.435,.150],[.085,.050,.050],-.6,.09);                                            // point of hip
ell(HQ,[-.575,1.135,.118],[.215,.300,.112],.16,.10);                                                  // thigh as one mass
cap(HQ,[-.748,1.270,.088],[-.605,.885,.130],.094,.074,.10);                                           // semitendinosus / biceps femoris, the rear line
cap(['mhamR','femR','tibR'],[-.690,1.04,.112],[-.672,.790,.148],.066,.032,.09);                         // hamstring running on to the hock: keeps buttock and gaskin one line
cap(HQ,[-.400,1.34,.125],[-.425,.945,.150],.108,.080,.12);                                            // quadriceps / tensor fasciae
ell(()=>[['stihR',.55],['femR',.45]],[-.402,.905,.157],[.048,.064,.044],.2,.10);                                               // patella
ell(()=>[['spine1',.4],['mhamR',.6]],[-.290,1.090,.125],[.150,.135,.066],-.6,.12);                      // flank fold
cap(HQ,[-.58,1.12,.070],[-.52,.90,.100],.090,.070,.06);                                               // adductors
{const a=J.sti,b=[-.707,.630],d=[b[0]-a[0],b[1]-a[1]],L=hypot(...d),ax=[d[0]/L,d[1]/L],u=[ax[1],-ax[0]].map(x=>-x);const uu=u[0]>0?u:u.map(x=>-x); // uu = shin side (forward/down)
  loft(a,ax,uu,[[-.03,.0,.062,.090,.056,.160],[.05,-.005,.070,.112,.068,.160],[.14,-.008,.070,.112,.071,.159],[.22,-.004,.058,.086,.060,.155],[.295,.002,.045,.058,.046,.150],[.365,.004,.038,.041,.036,.147],[L+.01,.002,.040,.042,.034,HZ]],[[-.02,'stihR'],[.16,'tibR'],[L-.11,'tibR'],[L,'hochR']],.045)}
ell('tibR',[-.505,.825,.186],[.100,.048,.030],.80,.035);                                              // digital extensor belly
cap(['tibR','tibR','hochR'],[-.625,.850,.150],[-.763,.655,HZ],.030,.0175,.045);ell('tibR',[-.652,.765,.146],[.110,.052,.0125],.95,.03);                       // Achilles tendon to the point of hock
cap('hochR',[-.761,.665,HZ],[-.737,.560,HZ],.0215,.024,.025);                                         // calcaneus
loft([.045,0],[0,1],[1,0],[[-.02,-.660,.068,.070,.058,HZ,2.2,2.1],[0,-.662,.068,.066,.056,HZ,2.2,2.1],[.05,-.676,.049,.054,.048,HZ,2.1],[.085,-.689,.038,.043,.0385,HZ],[.095,-.693,.036,.040,.037,HZ],[.12,-.708,.029,.032,.0290,HZ],[.17,-.735,.028,.031,.0275,HZ],[.20,-.750,.032,.039,.0305,HZ],[.230,-.758,.035,.044,.0330,HZ],[.265,-.759,.029,.041,.0280,HZ],[.32,-.756,.0235,.038,.0220,HZ],[.44,-.752,.0245,.039,.0235,HZ],[.50,-.750,.034,.042,.0310,HZ],[.545,-.750,.043,.045,.0355,HZ],[.595,-.750,.047,.046,.0365,HZ],[.64,-.752,.039,.045,.0330,HZ],[.68,-.757,.025,.035,.0260,HZ]],
  [[.080,'hhoofR'],[.098,'hpasR'],[.165,'hpasR'],[.228,'hfehR'],[.282,'hcanR'],[.50,'hcanR'],[.585,'hochR'],[.68,'tibR']],.03);
cap('hcanR',[-.683,.50,HZ],[-.687,.265,HZ],.0175,.0175,.012);
cap('pelvis',[-.68,1.440,0],[-.795,1.450,0],.056,.026,.07);                                            // dock
ell('chest',[.10,1.475,.062],[.34,.045,.052],.02,.04);P[P.length-1].bw=P[0].bw;                       // longissimus
const nUnion=P.length;
// --- carve-outs
const EYE=hp(.163,.024,.0745),ER=.0290;
{const e=(b,c,r,a,k,ay=0)=>ell(b,c,r,a,k,1,ay);e('head',V.add(EYE,[0,0,.0165]),[.0290,.0205,.028],-.80,.005);P[P.length-1].socket=1;
 e('head',hp(.549,.022,.054),[.0250,.0135,.034],-.52,.010);           // nostril comma
 cap('head',hp(.475,-.034,.052),hp(.60,-.037,.036),.0022,.0026,.010,1);cap('head',hp(.60,-.037,.036),hp(.622,-.037,0),.0026,.0026,.010,1);   // mouth line
 e('jaw',hp(.27,-.155,0),[.16,.05,.020],-.80,.02);                                                       // hollow between the jaws
}
const disp=(x,y,z)=>{const nt=(x-N0[0])*NA[0]+(y-N0[1])*NA[1];if(nt>.12&&nt<.80&&x>.62){const nv=(x-N0[0])*NU[0]+(y-N0[1])*NU[1],q=(nv+lerp(.150,.072,(nt-.12)/.68))/.016;return .0042*exp(-q*q)*ss(.14,.30,nt)*ss(.80,.62,nt)*ss(.03,.05,z)} // skin over ribs; flat groove along cannon tendons
  let d=0;const m=ss(-.26,-.12,x)*ss(.36,.22,x)*ss(.90,1.0,y)*ss(1.42,1.30,y);if(m>0)d+=.0007*m*sin((x+.18*(1.2-y))*92);return d};
const evalQ=(L,x,y,z)=>{let d=9;for(let i=0;i<L.length;i++){const p=L[i];if(p.op){const s=-p.f(x,y,z),k=p.k,h=max(k-abs(d-s),0)/k;d=max(d,s)+h*h*k*.25}else{d=smin(d,p.f(x,y,z),p.k);if(p.mir&&z<.12)d=smin(d,p.f(x,y,-z),p.k)}}return d+disp(x,y,z)};
const evalP=(L,x,y,z)=>max(evalQ(L,x,y,z),-y);

// ============================================================ POLYGONISER: surface nets on a stretched grid, half body, mirrored
const axis=(K,end)=>{const a=[K[0][0]];let p=K[0][0];while(p<end){let i=0;while(i<K.length-2&&p>K[i+1][0])i++;p+=lerp(K[i][1],K[i+1][1],clamp((p-K[i][0])/(K[i+1][0]-K[i][0])));a.push(p)}return Float64Array.from(a)};
const buildBody=()=>{
  const gx=axis([[-.93,.0128],[-.62,.0128],[-.5,.0205],[.30,.0205],[.40,.0128],[.60,.0128],[.80,.0175],[1.05,.0130],[1.18,.0072],[1.235,.0044],[1.330,.0044],[1.37,.0066],[1.42,.0062],[1.47,.0042],[1.62,.0042]],1.63),
        gy=axis([[-.015,.0098],[.60,.0125],[.92,.0190],[1.34,.0180],[1.44,.0048],[1.60,.0060],[1.70,.0074],[1.765,.0070],[1.79,.0044],[1.865,.0044],[1.90,.0078],[1.97,.0080],[2.06,.0100]],2.10),hz=.0082;
  const gz=[-hz/2];{let p=hz/2;while(p<.34){gz.push(p);p+=p<.10?hz:p<.21?.0096:.0135}gz.push(p)}
  const nx=gx.length,ny=gy.length,nz=gz.length,sx=1,sy=nx,sz=nx*ny,F=new Float32Array(nx*ny*nz).fill(1),BS=8,bx=Math.ceil(nx/BS),by=Math.ceil(ny/BS),bz=Math.ceil(nz/BS),lists=new Array(bx*by*bz),act=[];
  for(let c=0;c<bz;c++)for(let b=0;b<by;b++)for(let a=0;a<bx;a++){const i0=a*BS,j0=b*BS,k0=c*BS,i1=min(nx,i0+BS),j1=min(ny,j0+BS),k1=min(nz,k0+BS);const I1=min(nx-1,i1),J1=min(ny-1,j1),K1=min(nz-1,k1);const cx=(gx[i0]+gx[I1])/2,cy=(gy[j0]+gy[J1])/2,cz=(gz[k0]+gz[K1])/2,R=hypot(gx[I1]-gx[i0],gy[J1]-gy[j0],gz[K1]-gz[k0])/2;
    let m=9;const D=P.map(p=>{let d=p.f(cx,cy,cz);if(p.mir)d=min(d,p.f(cx,cy,-cz));if(!p.op&&d<m)m=d;return d});
    if(m>1.5*R+.05||m<-1.5*R-.10){if(m<0)for(let k=k0;k<k1;k++)for(let j=j0;j<j1;j++)F.fill(-1,i0+j*sy+k*sz,i1+j*sy+k*sz);continue}
    const L=P.filter((p,i)=>p.op?D[i]<1.3*R+.04:D[i]<max(m,0)+2.8*R+.06);lists[a+b*bx+c*bx*by]=L;act.push([a,b,c]);
    for(let k=k0;k<k1;k++)for(let j=j0;j<j1;j++)for(let i=i0;i<i1;i++)F[i+j*sy+k*sz]=evalP(L,gx[i],gy[j],gz[k])}
  const id=new Int32Array(nx*ny*nz).fill(-1),pos=[],cell=[],quads=[];const E=[[0,1],[0,2],[0,4],[1,3],[1,5],[2,3],[2,6],[3,7],[4,5],[4,6],[5,7],[6,7]];
  const off=[0,1,2,3,4,5,6,7].map(c=>(c&1)*sx+((c>>1)&1)*sy+((c>>2)&1)*sz);
  const near=[...act];
  for(const[a,b,c]of near)for(let k=c*BS;k<min(nz-1,c*BS+BS);k++)for(let j=b*BS;j<min(ny-1,b*BS+BS);j++)for(let i=a*BS;i<min(nx-1,a*BS+BS);i++){const o=i+j*sy+k*sz;let mask=0;for(let q=0;q<8;q++)if(F[o+off[q]]<0)mask|=1<<q;if(mask===0||mask===255)continue;
    let X0=0,Y0=0,Z0=0,n=0;for(const[p,q]of E){const A=F[o+off[p]],C=F[o+off[q]];if((A<0)===(C<0))continue;const t=A/(A-C),l=(s,G,g)=>{const u=(p>>s)&1,v=(q>>s)&1;return G[g+u]+(G[g+v]-G[g+u])*t};X0+=l(0,gx,i);Y0+=l(1,gy,j);Z0+=l(2,gz,k);n++}
    id[o]=pos.length/3;pos.push(X0/n,Y0/n,k===0?0:Z0/n);cell.push(a+b*bx+c*bx*by)}
  for(const[a,b,c]of near)for(let k=c*BS;k<min(nz-1,c*BS+BS);k++)for(let j=b*BS;j<min(ny-1,b*BS+BS);j++)for(let i=a*BS;i<min(nx-1,a*BS+BS);i++){const o=i+j*sy+k*sz,s=F[o]<0;
    const q=(d1,d2,flip)=>{const v=[id[o],id[o-d1],id[o-d1-d2],id[o-d2]];if(min(...v)<0)return;quads.push(flip?[v[3],v[2],v[1],v[0]]:v)};
    if(j>0&&k>0&&s!==(F[o+sx]<0))q(sy,sz,!s);if(i>0&&k>0&&s!==(F[o+sy]<0))q(sz,sx,!s);if(i>0&&j>0&&s!==(F[o+sz]<0))q(sx,sy,!s)}
  // project to the true surface, normals, ao
  const n=pos.length/3,nor=new Float32Array(n*3),ao=new Float32Array(n);const e=.0022;
  for(let v=0;v<n;v++){const L=lists[cell[v]];let x=pos[v*3],y=pos[v*3+1],z=pos[v*3+2];const mid=z===0;let g;
    const grad=()=>{const a=evalP(L,x+e,y,z)-evalP(L,x-e,y,z),b=evalP(L,x,y+e,z)-evalP(L,x,y-e,z),c=mid?0:evalP(L,x,y,z+e)-evalP(L,x,y,z-e),l=hypot(a,b,c)||1;return[a/l,b/l,c/l,l/(2*e)]};
    if(y>.004)for(let it=0;it<2;it++){g=grad();const d=clamp(evalP(L,x,y,z)/max(g[3],.6),-.006,.006);x-=g[0]*d;y-=g[1]*d;if(!mid)z=max(.0004,z-g[2]*d)}
    y=max(0,y);g=grad();
    if(abs(y-.0865)<.0050&&abs(g[1])<.8){y=.0865;const l=hypot(g[0],g[2]);for(let it=0;it<2;it++){const d=evalP(L,x,y,z)/max(l,.4);x-=g[0]/l*d;z-=g[2]/l*d}}
    if(y<.0055){const q=()=>{const a=evalQ(L,x+e,.003,z)-evalQ(L,x-e,.003,z),b=evalQ(L,x,.003+e,z)-evalQ(L,x,.003-e,z),c=evalQ(L,x,.003,z+e)-evalQ(L,x,.003,z-e),l=hypot(a,b,c)||1;return[a/l,b/l,c/l]};const d=evalQ(L,x,.003,z);if(d>-.0055){g=q();x-=g[0]*d;z-=g[2]*d;y=0}else{g=[0,-1,0];y=min(.006,(-d-.0055)*.5)}}
    pos[v*3]=x;pos[v*3+1]=y;pos[v*3+2]=z;nor.set(g.slice(0,3),v*3);
    let oc=0;for(const[h,w]of[[.012,9],[.03,5],[.07,2.4]]){const D=evalP(L,x+g[0]*h,y+g[1]*h,z+g[2]*h);oc+=max(0,h-D)*w}
    const under=clamp(-g[1])*.22*ss(1.25,.8,y);ao[v]=clamp(1-oc*.62-under,.12,1)}
  // skin weights: anatomy membership, then diffusion over the surface
  const nb=B.length,W=new Float32Array(n*nb);
  for(let v=0;v<n;v++){const L=lists[cell[v]],x=pos[v*3],y=pos[v*3+1],z=pos[v*3+2];let m=9;const D=L.map(p=>{if(p.op)return 9;const d=p.f(x,y,z);if(d<m)m=d;return d});let s=0;L.forEach((p,i)=>{if(p.op||D[i]>m+.09)return;const w=exp(-(D[i]-m)/.014);s+=w;for(const[b,q]of p.bw(x,y,z))W[v*nb+idx[b]]+=w*q});for(let b=0;b<nb;b++)W[v*nb+b]/=s}
  const use=[];for(let b=0;b<nb;b++){let m=0;for(let v=0;v<n;v++)m=max(m,W[v*nb+b]);if(m>.01)use.push(b)}
  const ed=new Set(),Ea=[],Eb=[];for(const q of quads)for(let i=0;i<4;i++){const a=q[i],b=q[(i+1)%4],k=a<b?a*n+b:b*n+a;if(!ed.has(k)){ed.add(k);Ea.push(a);Eb.push(b)}}
  const deg=new Float32Array(n);Ea.forEach((a,i)=>{deg[a]++;deg[Eb[i]]++});
  const U=use.length;let A=new Float32Array(n*U),C=new Float32Array(n*U);for(let v=0;v<n;v++)for(let u=0;u<U;u++)A[v*U+u]=W[v*nb+use[u]];
  const mobil=new Float32Array(n);for(let v=0;v<n;v++){const y=pos[v*3+1],x=pos[v*3];mobil[v]=lerp(.12,1,ss(.55,.98,y))*(x>1.05&&y>1.45?.35:1)*(y<.10?0:1)}
  for(let it=0;it<44;it++){C.fill(0);for(let i=0;i<Ea.length;i++){const a=Ea[i]*U,b=Eb[i]*U;for(let u=0;u<U;u++){C[a+u]+=A[b+u];C[b+u]+=A[a+u]}}for(let v=0;v<n;v++){const m=mobil[v],k=m*.9/(deg[v]||1),q=1-m*.9;for(let u=0;u<U;u++){const o=v*U+u;C[o]=A[o]*q+C[o]*k}}[A,C]=[C,A]}
  // the breast belongs to the ribcage: the point of the shoulder glides under its skin instead of carrying a lump of it forward
  {const ci=use.indexOf(idx.chest),mv=['scapR','humR','mtriR','scapL','humL','mtriL'].map(b=>use.indexOf(idx[b])).filter(i=>i>=0);for(let v=0;v<n;v++){const x=pos[v*3],y=pos[v*3+1],z=pos[v*3+2],f=ss(.54,.76,x)*ss(.93,1.10,y)*lerp(.92,.72,ss(.05,.18,z));if(f>0)for(const u of mv){const q=A[v*U+u]*f;A[v*U+u]-=q;A[v*U+ci]+=q}}}
  return{pos,nor,ao,quads,n,A,U,use}};

// ============================================================ MESH ASSEMBLY
let mesh,vao,bodyN=0;
const init=kit=>{const t0=performance.now();const h=buildBody();const t1=performance.now();
  const VP=[],VN=[],VI=[],VW=[],VR=[],IX=[];const nm=B.map(b=>b.n),mirB=nm.map(n=>{const m=n.replace(/([LR])$/,c=>c==='L'?'R':'L');return idx[m]??idx[n]});const isSide=n=>/[LR]$/.test(n);
  const push=(p,n,bi,bw,r)=>{VP.push(...p);VN.push(...n);VI.push(...bi);VW.push(...bw);VR.push(...r);return VP.length/3-1};
  // region per vertex
  const NOS=hp(.560,.022,.050);
  const reg=v=>{const x=h.pos[v*3],y=h.pos[v*3+1],z=h.pos[v*3+2];if(y<.08655)return 3;const s=(x-H0[0])*HD[0]+(y-H0[1])*HD[1],u=(x-H0[0])*HU[0]+(y-H0[1])*HU[1];
    if(s>.45&&x>1.3){h.ao[v]*=lerp(1,.35,ss(.007,.002,abs(u+.036))*ss(.47,.49,s));const d=hypot((s-.550)/.026,(u-.022)/.017);if(d<1.0&&z>.02&&z<.0535&&h.nor[v*3+2]>-.2){h.ao[v]*=lerp(.03,1,ss(.72,1.05,d));if(d<.9&&h.ao[v]<.62)return 5}}return 0};
  const R0=new Uint8Array(h.n);for(let v=0;v<h.n;v++)R0[v]=reg(v);
  const info=new Array(h.n);for(let v=0;v<h.n;v++){const c=[];for(let u=0;u<h.U;u++){const w=h.A[v*h.U+u];if(w>.004)c.push([h.use[u],w])}c.sort((a,b)=>b[1]-a[1]);if(c.length>4){const f=c[4][1];for(const q of c)q[1]=max(0,q[1]-f)}c.length=min(4,c.length);let s=0;c.forEach(x=>s+=x[1]);while(c.length<4)c.push([0,0]);info[v]=c.map(x=>[x[0],x[1]/s])}
  for(const side of[1,-1]){const map=new Map();const get=(v,r)=>{const mid=h.pos[v*3+2]===0,key=v*8+r;if(side<0&&mid&&mapR.has(key))return mapR.get(key);if(map.has(key))return map.get(key);const x=h.pos[v*3],y=h.pos[v*3+1],z=h.pos[v*3+2]*side;
      let bi=info[v].map(q=>q[0]),bw=info[v].map(q=>q[1]);if(mid){const acc={};info[v].forEach(([b,w])=>{acc[b]=(acc[b]||0)+w/2;acc[mirB[b]]=(acc[mirB[b]]||0)+w/2});const l=Object.entries(acc).filter(q=>q[1]>0).sort((a,b)=>b[1]-a[1]).slice(0,4);let s=0;l.forEach(q=>s+=q[1]);while(l.length<4)l.push([0,0]);bi=l.map(q=>+q[0]);bw=l.map(q=>q[1]/s)}else if(side<0)bi=bi.map(b=>mirB[b]);
      const s=(x-H0[0])*HD[0]+(y-H0[1])*HD[1],u=(x-H0[0])*HU[0]+(y-H0[1])*HU[1];let ru=0,rv=0;
      if(r===3){ru=atan2(z*side-(x>0?FZ:HZ),x-(x>0?.52:-.635))/TAU+.5;rv=clamp(y/.0865)}else{const onHead=ss(.02,.10,s)*(x>1.12&&y>1.4?1:0);ru=max(ss(.72,.42,y),onHead*max(max(max(ss(.40,.55,s)*.8,ss(1.5,.9,hypot((s-.550)/.026,(u-.022)/.017))),ss(.012,.004,abs(u+.036))*ss(.46,.49,s)),ss(.030,.024,hypot(x-EYE[0],y-EYE[1]))*.8*(abs(z)>.04?1:0)));rv=onHead*ss(.036,.010,abs(z)+(s>.45?(s-.45)*.10:0)-.010*sin(s*31+1))*ss(.03,.055,u+(s>.4?.02:0))*ss(.05,.11,s)*ss(.60,.52,s);rv=max(rv,x<0&&z>0?ss(.30,.24,y+.02*sin(atan2(z-HZ,x+.705)*3)):0)}
      const id=push([x,y,z],[h.nor[v*3],h.nor[v*3+1],h.nor[v*3+2]*side],bi,bw,[r,ru,rv,h.ao[v]]);map.set(key,id);return id};
    if(side>0)var mapR=map;
    for(const q of h.quads){const p=i=>[h.pos[q[i]*3],h.pos[q[i]*3+1],h.pos[q[i]*3+2]],d=(a,b)=>V.len(V.sub(p(a),p(b)));const T=d(0,2)<d(1,3)?[[0,1,2],[0,2,3]]:[[0,1,3],[1,2,3]];
      for(const t of T){const a=t.map(i=>q[i]),rs=a.map(v=>R0[v]);const r=rs.includes(0)?0:rs[0];const g=a.map(v=>get(v,r));side>0?IX.push(g[0],g[1],g[2]):IX.push(g[0],g[2],g[1])}}}
  const one=(b)=>[[idx[b],0,0,0],[1,0,0,0]];
  // eyes: sphere cap looking outward and a little forward
  for(const q of[1,-1]){const c=[EYE[0],EYE[1],q*(EYE[2]-.0145)],g=V.norm([.30,.10,q]),ux=V.norm(V.cross([0,1,0],g)),uy=V.cross(g,ux),n=14,m=28,b0=VP.length/3;for(let i=0;i<=n;i++)for(let j=0;j<m;j++){const a=i/n*1.75,t=j/m*TAU,d=V.add(V.mul(g,cos(a)),V.add(V.mul(ux,sin(a)*cos(t)),V.mul(uy,sin(a)*sin(t)))),bul=1+.05*exp(-a*a*6);push(V.add(c,V.mul(d,ER*bul)),d,...one('head'),[4,j/m,i/n,(.6+.4*ss(1.2,.4,a))*lerp(1,.45,ss(.002,.015,(d[0]*HU[0]+d[1]*HU[1])*ER))])}
    for(let i=0;i<n;i++)for(let j=0;j<m;j++){const a=b0+i*m+j,d=b0+i*m+(j+1)%m;IX.push(a,a+m,d,d,a+m,d+m)}}
  // eyelids: a height patch over the socket. Inner edge is the almond opening on the eyeball, outer edge sinks into the skull.
  {const SK=P.filter(p=>!p.socket&&p.f(...EYE)<.25),cz=EYE[2]-.0145,at=(a,b)=>[EYE[0]+HD[0]*a+HU[0]*b,EYE[1]+HD[1]*a+HU[1]*b],sk=(a,b)=>{const[x,y]=at(a,b);let z=.135;for(let i=0;i<14;i++)z-=evalP(SK,x,y,z)*.9;return z};
    const nr=11,m=44,pt=[],sph=(q,R)=>q<R*.985?cz+sqrt(R*R-q*q):cz;for(let i=0;i<=nr;i++)for(let j=0;j<m;j++){const f=j/m*TAU,c=cos(f),q=sin(f),ia=.0255*c+.001,ib=(q>0?.0172:.0132)*Math.sign(q)*Math.pow(abs(q),1.12)-.0035*c,t=i/nr,oa=.044*c,ob=.040*q,u=i===0?0:Math.pow((i-1)/(nr-1),1.25),a=lerp(ia,oa,u),b=lerp(ib,ob,u),d=hypot(a,b),z0=sk(a,b)+.0009*(1-ss(.55,.95,u))-.0010*ss(.80,1,u),up=q>0?.0042:.0026;
      let z;if(i===0)z=sph(d,ER)-.0012;else{const l=sph(d,ER+up*(1-ss(.0,.55,u))),k=.010;const h=max(k-abs(l-z0),0)/k;z=max(l,z0)+h*h*k*.25*(1-ss(.5,1,u))-(u>.75?0:0)}const w=at(a,b);const e2=.002,gr=[evalP(SK,w[0]+e2,w[1],z0)-evalP(SK,w[0]-e2,w[1],z0),evalP(SK,w[0],w[1]+e2,z0)-evalP(SK,w[0],w[1]-e2,z0),evalP(SK,w[0],w[1],z0+e2)-evalP(SK,w[0],w[1],z0-e2)];pt.push([w[0],w[1],z,u,d,V.norm(gr)])}
    for(const s of[1,-1]){const b0=VP.length/3;for(let i=0;i<=nr;i++)for(let j=0;j<m;j++){const g=(a,b)=>pt[clamp(a,0,nr)*m+(b+m)%m],A=V.sub(g(i,j+1),g(i,j-1)),C=V.sub(g(i+1,j),g(i-1,j));let n=V.norm(V.cross(A.slice(0,3),C.slice(0,3)));if(n[2]<0)n=V.mul(n,-1);if(i===0)n=V.norm([n[0],n[1],n[2]*.3]);const q=pt[i*m+j];n=V.norm(V.mix(n,q[5],ss(.35,.72,q[3])));push([q[0],q[1],q[2]*s],[n[0],n[1],n[2]*s],...one('head'),[0,ss(.50,.10,q[3]),0,i===0?.35:lerp(.7,.97,ss(0,.4,q[3]))])}
      for(let i=0;i<nr;i++)for(let j=0;j<m;j++){const a=b0+i*m+j,d=b0+i*m+(j+1)%m;IX.push(a,a+m,d,d,a+m,d+m)}}}
  // ears: curled leaf, outer shell (coat) + inner shell (region 6)
  for(const[S,q]of[['L',-1],['R',1]]){const root=hp(.004,.038,q*.043),tip=hp(-.150,.150,q*.060),ax=V.norm(V.sub(tip,root)),L=V.len(V.sub(tip,root));let open=V.norm([.55,-.10,q*.85]);open=V.norm(V.sub(open,V.mul(ax,V.dot(open,ax))));const sd=V.cross(ax,open),n=16,m=16;
    for(const inner of[0,1]){const b0=VP.length/3;for(let i=0;i<=n;i++){const t=i/n,r=.0285*Math.pow(sin(PI*min(1,.20+.80*Math.pow(t,.85))),.80)*(1-.12*t)+.0006,half=lerp(3.6,1.9,ss(.05,.5,t)),bend=.018*sin(PI*t)-.012*t*t;for(let j=0;j<=m;j++){const a=lerp(-half,half,j/m),dir=V.add(V.mul(open,-cos(a)),V.mul(sd,sin(a))),rr=inner?r*.86:r;const cc=V.add(V.add(root,V.mul(ax,t*L)),V.mul(open,bend+r*.25));const p=V.add(cc,V.add(V.mul(open,-cos(a)*rr*.85),V.mul(sd,sin(a)*rr)));push(p,inner?V.mul(dir,-1):dir,...one('ear'+S),[inner?6:0,inner?j/m:ss(.6,1,t)*.8,inner?t:0,inner?lerp(.25,.8,t):.95])}}
      const w=m+1;for(let i=0;i<n;i++)for(let j=0;j<m;j++){const a=b0+i*w+j;(inner?0:1)?IX.push(a,a+1,a+w,a+1,a+w+1,a+w):IX.push(a,a+w,a+1,a+1,a+w,a+w+1)}}}
  // make every body triangle face its normals
  bodyN=IX.length;for(let i=0;i<bodyN;i+=3){const[a,b,c]=[IX[i]*3,IX[i+1]*3,IX[i+2]*3],e=[VP[b]-VP[a],VP[b+1]-VP[a+1],VP[b+2]-VP[a+2]],f=[VP[c]-VP[a],VP[c+1]-VP[a+1],VP[c+2]-VP[a+2]],n=V.cross(e,f);if(n[0]*(VN[a]+VN[b]+VN[c])+n[1]*(VN[a+1]+VN[b+1]+VN[c+1])+n[2]*(VN[a+2]+VN[b+2]+VN[c+2])<0){const t=IX[i+1];IX[i+1]=IX[i+2];IX[i+2]=t}}
  // ---------- hair: locks of tapered ribbons
  const rnd=RUN.rng(7717);const g2=()=>(rnd()+rnd()+rnd()-1.5)/1.5;
  const strand=(region,u,pts,w0,outward,weight,rows)=>{const b0=VP.length/3,n=pts.length-1;const tw=rnd()*PI;for(let i=0;i<=n;i++){const t=i/n,a=pts[max(0,i-1)],b=pts[min(n,i+1)],T=V.norm(V.sub(b,a));let O=V.norm(V.sub(outward,V.mul(T,V.dot(outward,T))));const S=V.cross(T,O),an=tw+t*1.4*(u-.5),wd=V.add(V.mul(S,cos(an)),V.mul(O,sin(an)*.8)),w=w0*(t<.12?.55+t*3.75:1)*Math.pow(1-t,.55)+.0006;const[bi,bw]=weight(t,pts[i]);
      for(const q of[-1,1]){push(V.add(pts[i],V.mul(wd,q*w)),V.norm(V.add(O,V.mul(wd,q*.55))),bi,bw,[region,u,t,lerp(.45,1,ss(0,.5,t))])}}
    for(let i=0;i<n;i++){const a=b0+i*2;IX.push(a,a+1,a+2,a+1,a+3,a+2)}};
  const top4=l=>{const m={};for(const[b,w]of l)if(w>0)m[b]=(m[b]||0)+w;const e=Object.entries(m).sort((a,b)=>b[1]-a[1]).slice(0,4);let s=0;e.forEach(x=>s+=x[1]);while(e.length<4)e.push([0,0]);return[e.map(x=>+x[0]),e.map(x=>x[1]/s)]};
  // mane
  const locks=84,nz=x=>RUN.noise1(x);for(let l=0;l<locks;l++){const t0=lerp(.09,.985,(l+rnd()*.8)/locks),len=lerp(.36,.58,rnd())*(1-.22*ss(.30,.0,t0))*(1-.22*ss(.8,1,t0)),zs=.35+.75*nz(l*.37+3)+.35*g2(),up=.26+.34*nz(l*.29+40)+.14*g2(),wav=l*.45+rnd()*1.2,wa=lerp(.012,.030,rnd()),cl=[g2()*.04,g2()*.03,g2()*.03];
    for(let k=0;k<10;k++){const t=t0+g2()*.026,u=rnd(),r=np(t,lutAt(crestV,t)-.014,g2()*.012);const L=len*lerp(.55,1.08,Math.pow(rnd(),.6)),pts=[];let p=r,n=10;const fly=k>8?3.2:1,jit=[g2()*.008*fly,g2()*.011*fly,g2()*.011*fly];
      for(let i=0;i<=n;i++){const s=i/n;const c=wa*s*sin(wav+s*6.0)+.002*sin(u*60+s*9)*s;const d=[-.93,up*(1-s*1.05)-.26*s,.16*zs*(1-s*.4)];const dn=V.norm(d);if(i)p=V.add(p,V.mul(dn,L/n));const sp=4*s*(1-s)*.55+.25*s;pts.push([p[0]+cl[0]*s+jit[0]*sp,p[1]+c+cl[1]*s+jit[1]*sp*1.6,p[2]+cl[2]*s+c*.6+jit[2]*sp*1.6])}
      const col=clamp((t-MT(0))/(MT(MC-1)-MT(0)))*(MC-1),i0=min(MC-2,floor(col)),f=col-i0;const nb=t<.42?['neck1','neck2',ss(.30,.54,t)]:['neck2','neck3',ss(.60,.84,t)];
      strand(1,u,pts,k>8?.0022:.0050,[.0,.35,zs*.8+.4],(s)=>{const q=s*L/.13+.0;const a=ss(0,.35,q),b=ss(.75,1.45,q),c=ss(1.7,2.5,q);const seg=[[1-a],[a*(1-b)],[a*b*(1-c)],[a*b*c]];const o=[[idx[nb[0]],(1-a)*(1-nb[2])],[idx[nb[1]],(1-a)*nb[2]]];['mane','manb','manc'].forEach((m,j)=>{o.push([idx[m+i0],seg[j+1][0]*(1-f)],[idx[m+(i0+1)],seg[j+1][0]*f])});return top4(o)})}}
  // lashes
  for(const q of[1,-1])for(let l=0;l<16;l++){const a=lerp(-.021,.020,l/15),b=.0172*Math.pow(max(0,1-(a/.0262)**2),.56),z=EYE[2]-.0145+sqrt(max(1e-5,(ER+.0038)**2-a*a-b*b)),p=[EYE[0]+HD[0]*a+HU[0]*b,EYE[1]+HD[1]*a+HU[1]*b,z*q],L=lerp(.013,.020,rnd()),pts=[];for(let i=0;i<=4;i++){const s=i/4;pts.push([p[0]+HD[0]*a*.4*s+HU[0]*(-.004*s+.009*s*s),p[1]+HD[1]*a*.4*s+HU[1]*(-.004*s+.009*s*s),p[2]+q*L*s])}strand(1,rnd(),pts,.0007,[HU[0],HU[1],0],()=>one('head'))}
  // forelock
  for(let l=0;l<11;l++){const z=g2()*.028,len=lerp(.16,.25,rnd()),cl=[g2()*.02,g2()*.03,g2()*.035];for(let k=0;k<6;k++){const u=rnd(),r=hp(-.002+g2()*.012,.070,z+g2()*.008),pts=[];let p=r;for(let i=0;i<=8;i++){const s=i/8,d=V.norm([-.9,.55*(1-s*1.5),z*4*(1-s)]);if(i)p=V.add(p,V.mul(d,len*lerp(.8,1.1,u)/8));pts.push([p[0]+cl[0]*s,p[1]+cl[1]*s+.010*s*sin(l+s*7),p[2]+cl[2]*s+g2()*.002])}
    strand(1,u,pts,.0042,[.3,.6,z*10],s=>top4([[idx.head,1-ss(0,.3,s)],[idx.fore0,ss(0,.3,s)*(1-ss(.35,.8,s))],[idx.fore1,ss(.35,.8,s)]]))}}
  // tail
  const tl=TP.map((p,i)=>i?hypot(p[0]-TP[i-1][0],p[1]-TP[i-1][1]):0);let acc=0;const ts=tl.map(x=>acc+=x),TL=acc;
  const tailAt=d=>{if(d<0){const a=TP[0],b=TP[1],l=ts[1];return[a[0]+(b[0]-a[0])*d/l,a[1]+(b[1]-a[1])*d/l*1.0,0,0]}let i=0;while(i<TP.length-2&&d>ts[i+1])i++;const f=(d-ts[i])/(ts[i+1]-ts[i]);const a=TP[max(0,i-1)],b=TP[i],c=TP[i+1],e=TP[min(TP.length-1,i+2)],cr=j=>.5*(2*b[j]+(c[j]-a[j])*f+(2*a[j]-5*b[j]+4*c[j]-e[j])*f*f+(3*b[j]-a[j]-3*c[j]+e[j])*f*f*f);return[f<=1?cr(0):lerp(b[0],c[0],f),f<=1?cr(1):lerp(b[1],c[1],f),i,f]};
  for(let l=0;l<80;l++){const d0=lerp(-.055,.34,Math.pow(rnd(),1.2)),an=rnd()*TAU,ry=cos(an),rz=sin(an),L=lerp(.55,1.0,Math.pow(rnd(),.7))*(TL-.04-max(0,d0)),wav=rnd()*TAU,wa=lerp(.008,.036,rnd()),fan=lerp(.03,.21,rnd());
    for(let k=0;k<9;k++){const u=rnd(),pts=[],n=13,LL=L*lerp(.55,1.05,Math.pow(rnd(),.6)),fly=k>7?2.4:1,jy=g2()*fly*1.5,jz=g2()*fly*1.5;for(let i=0;i<=n;i++){const s=i/n,q=tailAt(min(TL,d0+LL*s));const r0=.034*(1-ss(0,.35,d0)*.5),sp=r0+fan*Math.pow(s,.9)*(1-.30*s),w=wa*s*sin(wav+s*7.5),j=.010*4*s*(1-s)*.7+.010*s;pts.push([q[0]+jy*.01*s,q[1]+ry*sp+w+jy*j,rz*sp*.85+w*.7+jz*j])}
      strand(2,u,pts,k>7?.0026:.0060,[0,ry+.3,rz],(s,p)=>{const q=tailAt(min(TL,d0+LL*s)),i=q[2],f=q[3];const g=ss(0,1,f);const o=[[idx['tail'+min(7,i)],1-abs(f-.5)]];if(f>.5)o.push([idx['tail'+min(7,i+1)],f-.5]);else o.push([i?idx['tail'+(i-1)]:idx.pelvis,.5-f]);return top4(o)})}}
  mesh=Horse.mesh={pos:new Float32Array(VP),nor:new Float32Array(VN),bi:new Float32Array(VI),bw:new Float32Array(VW),reg:new Float32Array(VR),index:new Uint32Array(IX),bodyCount:bodyN};
  vao=kit.mesh({attribs:{aPos:[mesh.pos,3],aNor:[mesh.nor,3],aBI:[mesh.bi,4],aBW:[mesh.bw,4],aReg:[mesh.reg,4]},index:mesh.index});
  Horse.info={tris:IX.length/3,bodyTris:bodyN/3,verts:VP.length/3,bones:B.length,sdfMs:Math.round(t1-t0),ms:Math.round(performance.now()-t0)}};

// ============================================================ GAIT — transverse gallop, right lead
// Hoof lands at FALLS[n], stays DUTY of a stride exactly on y=0 while the ground carries it back 5.6 m per stride.
const FALLS={hhoofL:0,hhoofR:.13,fhoofL:.345,fhoofR:.505},DF=.205,DH=.215,GX=RUN.clock.STRIDE_M;
const LAND={hhoofL:.05,hhoofR:.09,fhoofL:1.08,fhoofR:1.13};      // toe x at touch-down
const fr=x=>x-floor(x),wv=(ph,p,a)=>a*cos(TAU*(ph-p));
const R2=(a,p)=>{const c=cos(a),s=sin(a);return[p[0]*c-p[1]*s,p[0]*s+p[1]*c]};
const spline=(xs,ys,m0,m1)=>{const n=xs.length,m=new Array(n),a=[],b=[],c=[],d=[];b[0]=1;c[0]=0;d[0]=m0;for(let i=1;i<n-1;i++){const h0=xs[i]-xs[i-1],h1=xs[i+1]-xs[i];a[i]=h1;b[i]=2*(h0+h1);c[i]=h0;d[i]=3*(h1*(ys[i]-ys[i-1])/h0+h0*(ys[i+1]-ys[i])/h1)}a[n-1]=0;b[n-1]=1;d[n-1]=m1;for(let i=1;i<n;i++){const w=a[i]/b[i-1];b[i]-=w*(c[i-1]||0);d[i]-=w*d[i-1]}m[n-1]=d[n-1]/b[n-1];for(let i=n-2;i>=0;i--)m[i]=(d[i]-c[i]*m[i+1])/b[i];
  return x=>{let i=0;while(i<n-2&&x>xs[i+1])i++;const h=xs[i+1]-xs[i],t=(x-xs[i])/h,t2=t*t,t3=t2*t;return(2*t3-3*t2+1)*ys[i]+(t3-2*t2+t)*h*m[i]+(-2*t3+3*t2)*ys[i+1]+(t3-t2)*h*m[i+1]}};
const curve=K=>spline(K.map(k=>k[0]),K.map(k=>k[1]),0,0);
// trunk state at phase ph → {W: world transform (x,y,angle) of chest, angles of spine parts}
const COM=[.12,1.22];
const trunk=(ph)=>{const pitch=-.012+wv(ph,.13,.062)+.010*cos(2*TAU*(ph-.10)),y=-.040+wv(ph,.87,.034)+.008*cos(2*TAU*(ph-.62)),x=wv(ph,.45,.012);
  const flex=.085+wv(ph,.955,.135)+.025*cos(2*TAU*(ph-.96));return{pitch,x,y,flex,roll:wv(ph,.30,.018),yaw:wv(ph,.05,.012)}};
const chestFrame=(T)=>{const o=R2(T.pitch,[B[0].h[0]-COM[0],B[0].h[1]-COM[1]]);return[COM[0]+T.x+o[0],COM[1]+T.y+o[1],T.pitch]};
const child=(f,ph,ch,a)=>{const o=R2(f[2],[ch[0]-ph[0],ch[1]-ph[1]]);return[f[0]+o[0],f[1]+o[1],a]};         // f frame of parent with bind head ph
const HB=n=>B[idx[n]].h;
const spineFrames=T=>{const c=chestFrame(T),s2=child(c,HB('chest'),HB('spine2'),T.pitch+T.flex*.18),s1=child(s2,HB('spine2'),HB('spine1'),T.pitch+T.flex*.55),p=child(s1,HB('spine1'),HB('pelvis'),T.pitch+T.flex);return{c,s2,s1,p}};
const ang=(a,b)=>atan2(b[0]-a[0],-(b[1]-a[1]));                      // angle from straight down, + = forward
const LEN={h:hypot(J.elb[0]-J.sho[0],J.elb[1]-J.sho[1])};
const aH=ang(J.sho,J.elb),aR=ang(J.elb,J.car),aC=ang(J.car,J.ffet),aP=ang(J.ffet,J.fcof),lR=hypot(J.car[0]-J.elb[0],J.car[1]-J.elb[1]),lC=hypot(J.ffet[0]-J.car[0],J.ffet[1]-J.car[1]),lP=hypot(J.fcof[0]-J.ffet[0],J.fcof[1]-J.ffet[1]);
const bF=ang(J.hip,J.sti),bT=ang(J.sti,J.hoc),bC=ang(J.hoc,J.hfet),bP=ang(J.hfet,J.hcof),mF=hypot(J.sti[0]-J.hip[0],J.sti[1]-J.hip[1]),mT=hypot(J.hoc[0]-J.sti[0],J.hoc[1]-J.sti[1]),mC=hypot(J.hfet[0]-J.hoc[0],J.hfet[1]-J.hoc[1]),mP=hypot(J.hcof[0]-J.hfet[0],J.hcof[1]-J.hfet[1]);
const vec=(a,l)=>[sin(a)*l,-cos(a)*l];const wrap=a=>a-TAU*Math.round(a/TAU);
// stance curves over s = 0..1 of the contact
const STp=curve([[0,.02],[.18,.36],[.42,.66],[.66,.42],[.84,-.10],[1,-.62]]),SThp=curve([[0,-.02],[.18,.34],[.42,.60],[.66,.36],[.84,-.12],[1,-.62]]);
const roll=s=>{const q=clamp((s-.60)/.40);return-.98*q*q*(1.6-.6*q)};
const scapSt=curve([[0,.235],[.25,.13],[.5,-.03],[.75,-.18],[1,-.27]]);
let ikMiss=0;
const triIK=(D,L1,L2,sgn)=>{let d=hypot(...D);const mx=(L1+L2)*.9985;if(d>mx){ikMiss=max(ikMiss,d-mx);d=mx}const a=atan2(D[0],-D[1]),A=Math.acos(clamp((L1*L1+d*d-L2*L2)/(2*L1*d),-1,1)),C=Math.acos(clamp((L2*L2+d*d-L1*L1)/(2*L2*d),-1,1));return[a+sgn*A,a-sgn*C]};
const foreStance=(n,s,ph)=>{const T=trunk(ph),F=spineFrames(T),sc=scapSt(s),slide=[0,.010*sin(PI*s)],top=child(F.c,HB('chest'),J.scap,0),sa=T.pitch+sc,o=R2(sa,[J.sho[0]-J.scap[0],J.sho[1]-J.scap[1]]),sh=[top[0]+slide[0]+o[0],top[1]+slide[1]+o[1]];
  const toe=[LAND[n]-GX*DF*s,0],hr=roll(s),c=R2(hr,[J.fcof[0]-J.ftoe[0],J.fcof[1]-J.ftoe[1]]),cof=[toe[0]+c[0],toe[1]+c[1]],pr=STp(s),pv=vec(aP+pr,lP),fet=[cof[0]-pv[0],cof[1]-pv[1]];
  const kap=.05*sin(PI*s),rv=vec(aR,lR),cv=vec(aC+kap,lC),RC=[rv[0]+cv[0],rv[1]+cv[1]],LRC=hypot(...RC),aRC=atan2(RC[0],-RC[1]);const[h,r]=triIK([fet[0]-sh[0],fet[1]-sh[1]],LEN.h,LRC,-1);const rad=r-aRC;
  return{scap:sc,hum:wrap(h-aH),rad,kap,pas:pr-(rad+kap),hof:hr-pr}};
const hindStance=(n,s,ph)=>{const T=trunk(ph),F=spineFrames(T),hip=child(F.p,HB('pelvis'),J.hip,0),toe=[LAND[n]-GX*DH*s,0],hr=roll(s),c=R2(hr,[J.hcof[0]-J.htoe[0],J.hcof[1]-J.htoe[1]]),cof=[toe[0]+c[0],toe[1]+c[1]],pr=SThp(s),pv=vec(bP+pr,mP),fet=[cof[0]-pv[0],cof[1]-pv[1]];
  const del=.02-.13*sin(PI*min(1,s*1.25)),fv=vec(bF,mF),cv=vec(bC+del,mC),A=[fv[0]+cv[0],fv[1]+cv[1]],La=hypot(...A),aA=atan2(A[0],-A[1]);const[a,t]=triIK([fet[0]-hip[0],fet[1]-hip[1]],La,mT,1);const fem=a-aA;
  return{fem,tib:wrap(t-bT),can:del,pas:pr-(fem+del),hof:hr-pr}};
// swing keys: world rotation from bind (scap relative to trunk; can/kap, pas, hof relative to the segment above)
const FK={s:[.11,.26,.41,.56,.72,.87],scap:[-.25,-.10,.07,.20,.28,.29],hum:[-.24,-.16,.03,.24,.44,.54],rad:[-.42,-.06,.42,.84,1.02,.82],kap:[-.50,-1.55,-2.05,-1.80,-.98,-.18],pas:[-.62,-1.05,-.95,-.72,-.36,-.10],hof:[-.30,-.40,-.38,-.30,-.15,-.03]};
const HK={s:[.11,.27,.44,.60,.75,.88,.95],fem:[-.53,-.40,.02,.36,.64,.83,.785],tib:[-.36,-.50,-.60,-.54,-.28,.28,.747],can:[-.07,-.33,-.42,-.28,-.10,-.03,.01],pas:[-.60,-.95,-.98,-.85,-.72,-.70,-.75],hof:[-.30,-.40,-.38,-.28,-.14,-.03,.02]}; // hock follows stifle (reciprocal apparatus): cannon stays near-parallel to femur
const swing={};const KEYS={FK,HK};
const buildSwing=()=>{for(const n in FALLS){const f=n[0]==='f',D=f?DF:DH,st=f?foreStance:hindStance,K=f?FK:HK,e=1e-3,sw=1-D;const a0=st(n,1-e,FALLS[n]+D*(1-e)),a1=st(n,1,FALLS[n]+D),b0=st(n,0,FALLS[n]),b1=st(n,e,FALLS[n]+D*e);swing[n]={};for(const c in a1){const k=e*D/sw;swing[n][c]=spline([0,...K.s,1],[a1[c],...K[c],b0[c]],(a1[c]-a0[c])/k,(b1[c]-b0[c])/k)}}};
buildSwing();
const legAt=(n,ph)=>{const f=n[0]==='f',D=f?DF:DH,q=fr(ph-FALLS[n]);if(q<D)return{...(f?foreStance:hindStance)(n,q/D,ph),q,st:1};const s=(q-D)/(1-D),o={q,st:0,s};for(const c in swing[n])o[c]=swing[n][c](s);return o};
// leap key poses over u = 0 (take-off) .. 1 (landing)
const U=[0,.2,.42,.62,.82,1],lc=(...y)=>spline(U,y,0,0);
const LP={pitch:lc(.10,.27,.13,-.03,-.20,-.10),flex:lc(.02,-.12,-.10,.08,.24,.16),y:lc(-.03,.02,.04,.04,.0,-.03),neck:lc(.10,.04,-.10,-.16,-.06,.02),
  F:{scap:lc(.05,.20,.24,.24,.26,.24),hum:lc(-.05,.18,.26,.30,.46,.55),rad:lc(.20,.92,1.12,1.02,.86,.60),kap:lc(-1.0,-1.95,-2.15,-1.60,-.45,-.05),pas:lc(-.6,-.95,-1.0,-.7,-.3,-.05),hof:lc(-.2,-.35,-.4,-.3,-.1,0)},
  H:{fem:lc(-.48,-.70,-.52,-.04,.46,.66),tib:lc(-.20,-.34,-.58,-.64,-.22,.42),can:lc(-.02,-.06,-.36,-.46,-.32,-.08),pas:lc(-.35,-.60,-.75,-.8,-.6,-.2),hof:lc(-.4,-.45,-.4,-.35,-.2,0)}};
const RZ=(p,a)=>{const c=cos(a),s=sin(a);return new Float32Array([c,s,0,0,-s,c,0,0,0,0,1,0,p[0],p[1],p[2]||0,1])};
const Horse=RUN.Horse={init,bones:B.map(b=>b.n),bone:idx,bindHead:B.map(b=>b.h),bindTip:B.map(b=>b.t),parent:B.map(b=>b.p),
  // footfall order (fractions of a stride at which each hoof lands): LH, RH, LF, RF, then the gathered suspension .71–1.0
  FALLS,DUTY:{hhoofL:DH,hhoofR:DH,fhoofL:DF,fhoofR:DF},
  // pose(phase, {leap 0..1, t (film time, picks rising/falling half of a leap), leapU (0..1 explicit progress), lift})
  pose(phase,o={}){const ph=phase,lp=clamp(o.leap||0),w=ss(0,.72,lp);let u=o.leapU;if(u===undefined){const a=Math.asin(lp)/PI;let fall=false;if(o.t!==undefined&&RUN.leap&&lp>0)fall=RUN.leap(o.t+.02)<RUN.leap(o.t-.02);u=fall?1-a:a}
    const T=trunk(ph);if(w>0){T.pitch=lerp(T.pitch,LP.pitch(u),w);T.flex=lerp(T.flex,LP.flex(u),w);T.y=lerp(T.y,LP.y(u),w);T.x*=1-w}T.y+=o.lift||0;
    const F=spineFrames(T),G=[];const set=(n,p,a,z)=>{G[idx[n]]=RZ([p[0],p[1],z===undefined?HB(n)[2]:z],a)};
    set('chest',F.c,F.c[2]);set('spine2',F.s2,F.s2[2]);set('spine1',F.s1,F.s1[2]);set('pelvis',F.p,F.p[2]);
    // neck and head: reach down and out over the forelegs, rise as the hindlegs land; head stays level
    const nod=wv(ph,.62,1),nodL=wv(ph,.67,1),nk=w*LP.neck(u);const n1=T.pitch*.55-.105-.070*nod+nk*.7,n2=T.pitch*.45-.150-.080*nodL+nk,n3=T.pitch*.4-.130-.070*wv(ph,.70,1)+nk,hd=T.pitch*.35+.085-.050*wv(ph,.74,1)+nk*.6;
    let f=child(F.c,HB('chest'),HB('neck1'),n1);set('neck1',f,n1);let g=child(f,HB('neck1'),HB('neck2'),n2);set('neck2',g,n2);let h=child(g,HB('neck2'),HB('neck3'),n3);set('neck3',h,n3);const H=child(h,HB('neck3'),HB('head'),hd);set('head',H,hd);
    const jw=child(H,HB('head'),HB('jaw'),0);set('jaw',jw,hd-.035-.02*nod);
    for(const S of['L','R']){const e=child(H,HB('head'),HB('ear'+S),0),lag=wv(ph,S==='L'?.80:.84,.05);set('ear'+S,e,hd+.42+lag)}
    const mus=(nm,A,B2,k,ten,wob)=>{const b=HB(nm),pa=M.pt(M.mul(G[idx[A]],inv[idx[A]]),b),pb=M.pt(M.mul(G[idx[B2]],inv[idx[B2]]),b),aa=atan2(G[idx[A]][1],G[idx[A]][0]),ab=atan2(G[idx[B2]][1],G[idx[B2]][0]),p=V.mix(pa,pb,k),m=RZ([p[0],p[1]+wob,p[2]],aa+wrap(ab-aa)*k),e=1+ten;for(let c=0;c<3;c++){m[c]*=1+ten*.25;m[4+c]*=1+ten*.35;m[8+c]*=e}G[idx[nm]]=m};
    const load=(a,D)=>a.st?sin(PI*a.q/D):0,wobble=(q,k)=>k*exp(-q*13)*sin(TAU*6.5*q);
    const hooves=[];
    for(const[S,q]of[['L',-1],['R',1]]){
      for(const fore of[1,0]){const n=(fore?'fhoof':'hhoof')+S,a=legAt(n,ph);if(w>0){const E=fore?LP.F:LP.H,uu=clamp(u+(S==='R'?.025:-.025)*4*u*(1-u));for(const c in E)a[c]=lerp(a[c],E[c](uu),w)}
        const D=fore?DF:DH,sw=a.st?0:a.s;const add=(fore?.052:.040)+(a.st?0:-.030*sin(PI*sw));// adduction: feet track close to the midline
        const sh=(name,p,ang,y0)=>{const m=RZ([p[0],p[1],HB(name)[2]-q*add*(y0-p[1])*1],ang);for(let c=0;c<3;c++)m[c*4+2]+=q*add*m[c*4+1];G[idx[name]]=m};
        if(fore){const sl=a.st?.010*sin(PI*a.q/D)*(1-w):0,top=child(F.c,HB('chest'),J.scap,0),y0=top[1];top[1]+=sl;const sa=T.pitch+a.scap,so=R2(sa,[J.sho[0]-J.scap[0],J.sho[1]-J.scap[1]]),s=[top[0]+so[0],top[1]+so[1]],e=V2(s,vec(aH+a.hum,LEN.h)),k=V2(e,vec(aR+a.rad,lR)),cn=a.rad+a.kap,t=V2(k,vec(aC+cn,lC)),pa=cn+a.pas,cf=V2(t,vec(aP+pa,lP)),ho=pa+a.hof;
          sh('scap'+S,top,sa,y0);sh('hum'+S,s,a.hum,y0);sh('rad'+S,e,a.rad,y0);sh('fcan'+S,k,cn,y0);sh('fpas'+S,t,pa,y0);sh('fhoof'+S,cf,ho,y0);sh('elbh'+S,e,(a.hum+a.rad)/2,y0);sh('carh'+S,k,a.rad+a.kap*.5,y0);sh('feth'+S,t,cn+a.pas*.5,y0);mus('mtri'+S,'scap'+S,'hum'+S,.55,(.16*load(a,D)-.03)*(1-w)+w*.05,wobble(a.q,-.020)*(1-w))}
        else{const hip=child(F.p,HB('pelvis'),J.hip,0),y0=hip[1],e=V2(hip,vec(bF+a.fem,mF)),k=V2(e,vec(bT+a.tib,mT)),cn=a.fem+a.can,t=V2(k,vec(bC+cn,mC)),pa=cn+a.pas,cf=V2(t,vec(bP+pa,mP)),ho=pa+a.hof;
          sh('fem'+S,hip,a.fem,y0);sh('tib'+S,e,a.tib,y0);sh('hcan'+S,k,cn,y0);sh('hpas'+S,t,pa,y0);sh('hhoof'+S,cf,ho,y0);{const fx=clamp(a.fem-a.tib-.1,0,1.2),fd=V2(e,vec(bF+a.fem,-.055*fx));sh('stih'+S,fd,(a.fem+a.tib)/2,y0)}sh('hoch'+S,k,(a.tib+cn)/2,y0);sh('hfeh'+S,t,cn+a.pas*.5,y0);const tn=(.12*load(a,D)-.02)*(1-w)+w*.08*ss(.5,.1,u);mus('mglu'+S,'pelvis','fem'+S,.35,tn,wobble(a.q,-.014)*(1-w));mus('mham'+S,'pelvis','fem'+S,.62,tn,wobble(a.q,-.020)*(1-w))}
        const b=B[idx[n]],tb=fore?[(J.ftoe[0]+J.fheel[0])/2,0,b.h[2]]:[(J.htoe[0]+J.hheel[0])/2,0,b.h[2]];hooves.push({name:n,pos:M.pt(G[idx[n]],V.sub(tb,b.h)),contact:a.st&&w<.25?1:0,since:a.q,fore:!!fore,duty:D})}}
    // tail: carried, streaming, a wave running down it
    {const lift=.05+wv(ph,.08,.10)-w*.05;let p=child(F.p,HB('pelvis'),HB('tail0'),0),m=M.mul(M.trans(p[0],p[1],0),M.mul(M.rotY(wv(ph,.2,.05)),M.rotZ(F.p[2]*.8-lift)));G[idx.tail0]=m;
      for(let i=1;i<8;i++){const k=i/7,a=wv(ph,.10+.125*i,.060+.095*k)+.030*k*sin(TAU*(2*ph-.19*i))+.012,y=wv(ph,.35+.13*i,.045+.06*k);const d=V.sub(HB('tail'+i),HB('tail'+(i-1)));m=M.mul(M.mul(m,M.trans(...d)),M.mul(M.rotY(y),M.rotZ(a)));G[idx['tail'+i]]=m}}
    // mane: every column lags the neck, tips lag the roots
    for(let i=0;i<MC;i++){const pn=B[idx['mane'+i]].p;let m=M.mul(G[pn],M.trans(...V.sub(HB('mane'+i),B[pn].h)));const s=.07*(MC-1-i);['mane','manb','manc'].forEach((nm,j)=>{if(j)m=M.mul(m,M.trans(...V.sub(HB(nm+i),HB(['mane','manb'][j-1]+i))));const a=wv(ph,.72+s+.13*j,.20-.02*j)+.07*sin(TAU*(2*ph+.31*i-.22*j))+(j?0:.10-w*.1),y=wv(ph,.30+s+.17*j,.13)+.05*sin(TAU*(2*ph+.23*i+.3*j));m=M.mul(m,M.mul(M.rotY(y),M.rotZ(-a)));G[idx[nm+i]]=m})}
    {let m=M.mul(G[idx.head],M.trans(...V.sub(HB('fore0'),HB('head'))));m=M.mul(m,M.rotZ(-.12+wv(ph,.80,.16)));G[idx.fore0]=m;G[idx.fore1]=M.mul(M.mul(m,M.trans(...V.sub(HB('fore1'),HB('fore0')))),M.mul(M.rotY(wv(ph,.2,.2)),M.rotZ(wv(ph,.95,.24))))}
    if(w>0){let low=0;const ext=o.t!==undefined&&RUN.lift?RUN.lift(o.t):0;for(const n in FALLS){const b=B[idx[n]],f=n[0]==='f';for(const q of f?[J.ftoe,J.fheel]:[J.htoe,J.hheel])low=min(low,M.pt(G[idx[n]],V.sub([...q,b.h[2]],b.h))[1]+ext)}if(low<0){for(const m of G)m[13]-=low;for(const h of hooves)h.pos[1]-=low}} // take-off and landing never dig into the ground
    const bones=new Float32Array(80*16),joints={},tips=[];for(let i=0;i<B.length;i++){const m=G[i];bones.set(M.mul(m,inv[i]),i*16);joints[B[i].n]=[m[12],m[13],m[14]];tips.push(M.pt(m,V.sub(B[i].t,B[i].h)))}
    const ord=['hhoofL','hhoofR','fhoofL','fhoofR'];hooves.sort((a,b)=>ord.indexOf(a.name)-ord.indexOf(b.name));
    return{bones,joints,tips,phase,leap:lp,leapU:u,hooves,trunk:T}},
  // draw(kit, boundProgram, pose, part: 'all'|'body'|'hair') — caller has already kit.set() its own uniforms on P
  draw(kit,P,pose,part='all'){kit.set(P,{uBones:pose.bones});const g=kit.gl;part==='body'?vao.draw(g.TRIANGLES,bodyN):part==='hair'?vao.draw(g.TRIANGLES,mesh.index.length-bodyN,bodyN):vao.draw()},
  // skin(pose, vertexIndex) → [x,y,z] on the CPU
  skin(pose,i){const m=mesh,p=[m.pos[i*3],m.pos[i*3+1],m.pos[i*3+2]],o=[0,0,0];for(let k=0;k<4;k++){const w=m.bw[i*4+k];if(!w)continue;const q=M.pt(pose.bones.subarray(m.bi[i*4+k]*16,m.bi[i*4+k]*16+16),p);o[0]+=q[0]*w;o[1]+=q[1]*w;o[2]+=q[2]*w}return o},
  _legAt:(n,ph)=>legAt(n,ph),_keys:KEYS,_rebuild:()=>buildSwing(),
  // self-check: worst height error and slip of planted hooves, lowest point of swinging hooves
  check(){let y=0,slip=0,low=9,lowAt='',pen=0;const N=480;for(const n in FALLS){const f=n[0]==='f',tb=f?J.ftoe:J.htoe,hb=f?J.fheel:J.hheel,b=B[idx[n]],D=f?DF:DH;let ref=null;for(let i=0;i<N;i++){const p=Horse.pose(FALLS[n]+i/N),m=p.bones.subarray(idx[n]*16,idx[n]*16+16),t=M.pt(m,[...tb,b.h[2]]),h=M.pt(m,[...hb,b.h[2]]);if(i/N<D){y=max(y,abs(t[1]));const wx=t[0]+GX*i/N;if(ref===null)ref=wx;slip=max(slip,abs(wx-ref))}else{const q=min(t[1],h[1]);if(q<low&&i/N>D+.03&&i/N<.97){low=q;lowAt=n+'@'+((i/N-D)/(1-D)).toFixed(2)}pen=min(pen,q)}}}return{y,slip,low,lowAt,pen,ikMiss}}};
function V2(a,b){return[a[0]+b[0],a[1]+b[1]]}
// ============================================================ CLAY — debug style. opts: {phase:1 (t is the phase), view:'side|left|front|rear|q|rq|head|headf|top|legs', leap, leapU, bones, reg, spin}
const VIEWS={side:[[0,1.15,13],[0,1.15,0],20],left:[[0,1.15,-13],[0,1.15,0],20],front:[[9,1.3,.0],[0,1.1,0],20],rear:[[-9,1.4,0],[0,1.1,0],20],q:[[5.5,1.7,5.5],[.15,1.1,0],26],rq:[[-5.5,1.8,5.0],[-.1,1.1,0],26],head:[[1.55,1.85,2.6],[1.32,1.66,0],22],headf:[[3.3,1.75,1.3],[1.30,1.66,0],22],headq:[[2.5,2.0,1.9],[1.30,1.68,0],22],top:[[.1,9,.1],[0,1,0],20],legs:[[0,.5,7],[0,.5,0],16]};
RUN.styles.clay={render(ctx,T,o={}){const kit=ctx.kit,ph=o.phase?ctx.t:ctx.phase;const pose=o.bind?{bones:new Float32Array(80*16).map((_,i)=>i%16%5===0?1:0)}:o.phase||o.leap!==undefined?Horse.pose(ph,{leap:o.leap||0,leapU:o.leapU}):ctx.pose;
  const v=VIEWS[o.view||'side'],hw=o.eye?null:v,eye=o.eye||[...v[0]],tg=o.target||[...v[1]];if(/^head/.test(o.view||'')&&!o.bind&&!o.eye){const h=pose.joints.head,b=HB('head');for(const p of[eye,tg]){p[0]+=h[0]-b[0];p[1]+=h[1]-b[1]}}
  const cam=(o.view||'side')==='side'&&!o.eye?kit.cam(ctx,{...kit.sideSpec(T.w/T.h),aspect:T.w/T.h,...(o.zoom?{fov:kit.sideSpec(T.w/T.h).fov/o.zoom}:{})}):kit.cam(ctx,{eye,target:tg,fov:(o.fov||v[2])/(o.zoom||1),aspect:T.w/T.h,near:.1,far:80});
  const sh=kit.shadow('horse.clayS',2048,{dir:[.35,.85,.45],center:[0,1,0],radius:2.4},vp=>kit.horseDepth(vp,pose));
  const A=kit.target('horse.clayA',T.w,T.h,{color:['rgba16f'],depth:true,samples:4}),R=kit.target('horse.clayR',T.w,T.h,{});kit.bind(A,[.5,.5,.5,1]);kit.state(false);
  kit.quad(kit.program('horse.clayBg',null,'#include <shadow>\nin vec2 vUV;out vec4 o;uniform mat4 uIvp,uS;uniform sampler2D uSh;uniform float uD;void main(){vec4 a=uIvp*vec4(vUV*2.-1.,-1.,1.),b=uIvp*vec4(vUV*2.-1.,1.,1.);vec3 p=a.xyz/a.w,d=normalize(b.xyz/b.w-p);vec3 c=mix(vec3(.50,.52,.55),vec3(.72,.73,.75),vUV.y);if(d.y<-1e-4){float t=-p.y/d.y;vec3 q=p+d*t;float f=exp(-length(q.xz)*.13);float g=smoothstep(.02,.0,abs(fract((q.x+uD)/.7+.5)-.5)*.7)*.25;float s=shadowPCF(uSh,uS*vec4(q,1.),.001,1./2048.);c=mix(c,vec3(.42,.41,.40)*(1.-g)*mix(.45,1.,s),f);}o=vec4(c,1.);}'),{uIvp:cam.ivp,uSh:sh.tex,uS:sh.vp,uD:ph*GX});
  kit.state(true);const P=kit.program('horse.clay','#include <horse>\nuniform mat4 uVP;out vec3 vN,vP;out vec4 vR;void main(){vec3 P,N;horseSkin(P,N);vP=P;vN=N;vR=aReg;gl_Position=uVP*vec4(P,1.);}','#include <shadow>\nin vec3 vN,vP;in vec4 vR;out vec4 o;uniform vec3 uEye;uniform mat4 uS;uniform sampler2D uSh;uniform float uReg;void main(){vec3 n=normalize(vN),v=normalize(uEye-vP);if(!gl_FrontFacing&&dot(n,v)<0.)n=-n;vec3 l=normalize(vec3(.35,.85,.45));float s=shadowPCF(uSh,uS*vec4(vP+n*.012,1.),.0012,1./2048.);float r=vR.x;vec3 a=r<.5?vec3(.60,.50,.43):r<1.5?mix(vec3(.10,.085,.08),vec3(.22,.18,.15),vR.y):r<2.5?mix(vec3(.10,.085,.08),vec3(.22,.18,.15),vR.y):r<3.5?vec3(.20,.18,.17):r<4.5?vec3(.02):r<5.5?vec3(.16,.10,.09):vec3(.36,.24,.20);if(uReg>.5&&r<.5)a=mix(mix(vec3(.42,.22,.12),vec3(.05),vR.y),vec3(.85),vR.z);float nl=max(dot(n,l),0.)*s,rim=pow(1.-max(dot(n,v),0.),4.);vec3 h=normalize(l+v);vec3 c=a*(vec3(1.5,1.42,1.3)*nl+mix(vec3(.24,.22,.21),vec3(.50,.55,.62),n.y*.5+.5)*vR.w)+rim*.10*vR.w+(r>3.5&&r<4.5?1.2:.10)*pow(max(dot(n,h),0.),r>3.5&&r<4.5?160.:28.)*s;o=vec4(c,1.);}');
  kit.set(P,{uVP:cam.vp,uEye:cam.eye,uS:sh.vp,uSh:sh.tex,uReg:o.reg?1:0});Horse.draw(kit,P,pose);kit.resolve(A,R);kit.copy(R.tex[0],T)}};
})();
