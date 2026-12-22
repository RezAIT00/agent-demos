// CRAFT — owned by agent CRAFT. 46–62: sketch horse folds into origami, plunges into paint, becomes a living oil painting.
(() => {
'use strict';
const {V,M,ss,lin,clamp,lerp,hash,clock}=RUN;
const easeBack=k=>{k=clamp(k)-1;return 1+2.6*k*k*k+1.6*k*k};
const T_FOLD=46.2,T_PAINT=53.5;
const sweepT=(x)=>T_FOLD+(1.55-x)*.40;                      // when the fold front passes bind-pose x

// ---------------------------------------------------------------- ORIGAMI CAGE (fitted to whatever Horse.mesh is, bound to its bones)
let C=null,cageMesh=null;
const buildCage=()=>{const H=RUN.Horse,m=H.mesh,nv=m.pos.length/3,bn=H.bones,bidx=H.bone;
  const grp=new Int8Array(nv);                                // 0 trunk/head, 1 hair, 2/3 fore L/R, 4/5 hind L/R (lower legs only)
  for(let i=0;i<nv;i++){const r=Math.round(m.reg[i*4]);if(r===1||r===2){grp[i]=1;continue}let b=0,w=-1;for(let k=0;k<4;k++)if(m.bw[i*4+k]>w){w=m.bw[i*4+k];b=m.bi[i*4+k]}const n=bn[b]||'';
    const side=m.pos[i*3+2]<0?0:1;grp[i]=/^(hum|rad|fcan|fpas|fhoof|elbh|carh|feth)/.test(n)?2+side:/^(tib|hcan|hpas|hhoof|stih|hoch|hfeh)/.test(n)?4+side:/^ear/.test(n)?1:0}
  const J=n=>H.bindHead[bidx[n]],Tip=n=>H.bindTip[bidx[n]];
  const verts=[],tris=[];
  const nearest=(p,ok)=>{let b=0,bd=1e9;for(let i=0;i<nv;i++){if(!ok(grp[i],i))continue;const a=m.pos[i*3]-p[0],c=m.pos[i*3+1]-p[1],e=m.pos[i*3+2]-p[2],d=a*a+c*c+e*e;if(d<bd){bd=d;b=i}}return b};
  const vert=(p,ok,extra)=>{const w=[];const k0=extra?1-extra.k:1;if(k0>0){const i=nearest(p,ok||(g=>g!==1));for(let k=0;k<4;k++)if(m.bw[i*4+k]>.001)w.push([m.bi[i*4+k],m.bw[i*4+k]*k0])}
    if(extra)for(const[b,q]of extra.b)w.push([b,q*extra.k]);verts.push({p,w});return verts.length-1};
  const tri=(a,b,c,o)=>tris.push({v:[a,b,c],...o});
  const outward=(a,b,c,ctr,o)=>{const P=[a,b,c].map(i=>verts[i].p),n=V.cross(V.sub(P[1],P[0]),V.sub(P[2],P[0])),g=V.mul(V.add(V.add(P[0],P[1]),P[2]),1/3);V.dot(n,V.sub(g,ctr))<0?tri(a,c,b,o):tri(a,b,c,o)};
  // cross-section extents of the real mesh around o, perpendicular to d
  const sect=(o,d,def,ok,R)=>{const up=[-d[1],d[0],0];let u1=-9,u0=9,z=0,n=0;for(let i=0;i<nv;i++){if(!ok(grp[i]))continue;const q=[m.pos[i*3]-o[0],m.pos[i*3+1]-o[1],m.pos[i*3+2]-o[2]],s=V.dot(q,d);if(Math.abs(s)>.055)continue;const u=V.dot(q,up);if(Math.abs(u)>R||Math.abs(q[2])>R)continue;n++;u1=Math.max(u1,u);u0=Math.min(u0,u);z=Math.max(z,Math.abs(q[2]))}
    if(n<5)return{up,h:def[0],b:def[1],w:def[2]};const c=(x,q)=>clamp(x,q*.6,q*1.45);return{up,h:c(u1,def[0]),b:c(-u0,def[1]),w:c(z,def[2])}};
  const nd=(x,y)=>V.norm([x,y,0]),L=(a,b,k)=>V.mix(a,b,k);
  const pel=J('pelvis'),sp1=J('spine1'),sp2=J('spine2'),ch=J('chest'),n1=J('neck1'),n2=J('neck2'),n3=J('neck3'),hd=J('head'),ht=Tip('head');
  let minx=9;for(let i=0;i<nv;i++)if(grp[i]===0&&m.pos[i*3+1]>1)minx=Math.min(minx,m.pos[i*3]);
  const nk=V.norm(V.sub(n3,n1)),hdD=V.norm(V.sub(ht,hd));
  const bx=k=>lerp(minx+.05,n1[0]+.06,k);const S=[[[bx(0),1.32,0],nd(1,.1),[.14,.22,.13]],[[bx(.20),1.38,0],nd(1,0),[.27,.32,.27]],[[bx(.43),1.38,0],nd(1,0),[.26,.28,.26]],[[bx(.65),1.37,0],nd(1,0),[.27,.34,.29]],[[bx(.85),1.36,0],nd(1,.05),[.30,.36,.28]],[[bx(1),1.36,0],nd(.86,.5),[.27,.26,.21]],
    [L(n1,n2,.80),nk,[.2,.2,.13]],[L(n2,n3,.55),nk,[.16,.16,.105]],[[hd[0]+.02,hd[1]-.01,0],nd(1,.12),[.10,.17,.09]],[L(hd,ht,.42),hdD,[.09,.13,.085]],[L(hd,ht,.80),hdD,[.065,.075,.055]],[L(hd,ht,1.04),hdD,[.05,.05,.045]]];
  const trunk=g=>g===0||g===2||g===3;const rings=S.map(([o,d,def],i)=>{const e=sect(o,d,def,i<6?trunk:g=>g===0,i<6?.62:.34),g=i<6?1.03:1.05,at=(u,z)=>[o[0]+e.up[0]*u*g,o[1]+e.up[1]*u*g,z*g];
    const uu=i<6?.52:.35,ll=i<6?.50:.45;return{o,e,v:[at(e.h,0),at(e.h*uu,e.w*.93),at(-e.b*ll,e.w*.93),at(-e.b,0),at(-e.b*ll,-e.w*.93),at(e.h*uu,-e.w*.93)].map(p=>vert(p))}});
  for(let i=0;i<rings.length-1;i++){const A=rings[i],B=rings[i+1],c=L(A.o,B.o,.5);for(let j=0;j<6;j++){const k=(j+1)%6,jj=j<3?j:5-j,o={part:i<6?0:1,axis:V.norm(V.sub(B.o,A.o)),white:i>=9?1:0,thin:.35};
    if((i+jj)%2){outward(A.v[j],B.v[j],B.v[k],c,o);outward(A.v[j],B.v[k],A.v[k],c,o)}else{outward(A.v[j],B.v[j],A.v[k],c,o);outward(B.v[j],B.v[k],A.v[k],c,o)}}}
  for(const[r,s]of[[rings[0],-1],[rings[rings.length-1],1]])for(let j=1;j<5;j++)outward(r.v[0],r.v[j],r.v[j+1],V.add(r.o,[-.3*s,.0,0]),{part:0,axis:[0,1,0],white:s>0?1:0,thin:.3});
  // legs: diamond tubes, long straight folds
  const surfZ=(x,y,s,def,ok)=>{let z=0;for(let i=0;i<nv;i++){if(grp[i]===1||(ok&&!ok(grp[i])))continue;const q=m.pos[i*3+2]*s;if(q<=z)continue;const a=m.pos[i*3]-x,b=m.pos[i*3+1]-y;if(a*a+b*b<.0045)z=q}return z>.03?z:def};
  for(const[side,s]of[['L',-1],['R',1]])for(const fore of[1,0]){const G=(fore?2:4)+(s>0?1:0),ok=g=>g===G,okv=g=>g===G||(g===0);
    const P=fore?[L(J('hum'+side),J('rad'+side),.55),J('rad'+side),J('fcan'+side),J('fpas'+side),J('fhoof'+side)]:[L(J('fem'+side),J('tib'+side),.75),L(J('tib'+side),J('hcan'+side),.30),J('hcan'+side),J('hpas'+side),J('hhoof'+side)];
    const D=fore?[[.12,.10,.10],[.09,.10,.085],[.055,.05,.05],[.045,.05,.043],[.055,.05,.055]]:[[.16,.14,.11],[.11,.11,.085],[.05,.085,.052],[.045,.05,.043],[.055,.05,.055]];
    const R=P.map((o,i)=>{const d=V.norm(V.sub(P[Math.min(4,i+1)],P[Math.max(0,i-1)])),e=sect(o,V.norm([d[0],d[1],0]),D[i],ok,.2);const f=[-d[1],d[0],0];const g=1.08,at=(u,z)=>[o[0]+f[0]*u*g,o[1]+f[1]*u*g,o[2]+z*g];const zc=Math.min(e.w,D[i][2]*1.3);
      return{o,v:[at(D[i][0]*.4+e.h*.6,0),at(0,D[i][2]*s),at(-(D[i][1]*.4+e.b*.6),0),at(0,-D[i][2]*s)].map(p=>vert(p,okv))}});
    const h=P[4],toe=[[h[0]+.105,0,h[2]],[h[0]+.01,0,h[2]+.062*s],[h[0]-.05,0,h[2]],[h[0]+.01,0,h[2]-.062*s]].map(p=>vert(p,ok));R.push({o:[h[0]+.02,.0,h[2]],v:toe});
    for(let i=0;i<5;i++){const c=L(R[i].o,R[i+1].o,.5),ax=V.norm(V.sub(R[i+1].o,R[i].o));for(let j=0;j<4;j++){const k=(j+1)%4,o={part:2,axis:ax,white:i===4?1:0,thin:.3,far:s<0?1:0};(i+j)%2?(outward(R[i].v[j],R[i+1].v[j],R[i+1].v[k],c,o),outward(R[i].v[j],R[i+1].v[k],R[i].v[k],c,o)):(outward(R[i].v[j],R[i+1].v[j],R[i].v[k],c,o),outward(R[i+1].v[j],R[i+1].v[k],R[i].v[k],c,o))}}
    outward(toe[0],toe[1],toe[2],[h[0],.1,h[2]],{part:2,axis:[1,0,0],white:1,thin:0});outward(toe[0],toe[2],toe[3],[h[0],.1,h[2]],{part:2,axis:[1,0,0],white:1,thin:0});
    // layered panel over shoulder / haunch
    const pt=(x,y,off,def)=>vert([x,y,s*(surfZ(x,y,s,def,g=>g===0||g===G)+off)],g=>g===G||g===0);
    if(fore){const a=J('scap'+side),b=J('hum'+side),c=J('rad'+side);const A=pt(a[0]-.02,a[1]+.04,.012,.18),B=pt(b[0]+.06,b[1]+.10,.018,.14),Cc=pt(c[0]+.115,c[1]+.02,.022,.17),Dd=pt(c[0]-.10,c[1]-.03,.022,.19),E=pt(a[0]-.20,lerp(a[1],c[1],.50),.012,.27),c1=pt(...L(a,b,.45).slice(0,2),.048,.22),c2=pt(...L(b,c,.55).slice(0,2),.048,.2);
      for(const q of[[A,B,c1],[B,c2,c1],[B,Cc,c2],[Cc,Dd,c2],[Dd,E,c2],[E,c1,c2],[E,A,c1]])outward(...q,[a[0],a[1]-.2,-s*.5],{part:3,axis:V.norm(V.sub(c,a)),white:0,thin:.55,panel:1})}
    else{const p=pel,f=J('fem'+side),b=J('tib'+side),k=J('hcan'+side);const A=pt(f[0]+.14,f[1]+.27,.012,.15),B=pt(b[0]+.17,1.19,.016,.24),Cc=pt(b[0]+.09,b[1]-.01,.022,.2),Dd=pt(...L(b,k,.42).slice(0,2),.022,.17),E=pt(f[0]-.21,f[1]-.20,.016,.17),F=pt(f[0]-.25,f[1]+.15,.012,.15),c1=pt(f[0]+.03,f[1]+.05,.048,.27),c2=pt(...L(f,b,.66).slice(0,2),.050,.25);
      for(const q of[[A,B,c1],[B,c2,c1],[B,Cc,c2],[Cc,Dd,c2],[Dd,E,c2],[E,c1,c2],[E,F,c1],[F,A,c1]])outward(...q,[f[0],f[1],-s*.5],{part:3,axis:V.norm(V.sub(b,f)),white:0,thin:.55,panel:1})}
    if(fore){const e=bidx['ear'+side]!==undefined?'ear'+side:null;if(e){const a=J(e),b=Tip(e),r=V.add(a,V.mul(V.norm(V.sub(b,a)),.21));const h0=vert([a[0]-.055,a[1]-.03,a[2]],g=>g===0),h1=vert([a[0]+.055,a[1]-.05,a[2]],g=>g===0),h2=vert([a[0]+.01,a[1]-.01,a[2]+s*.05],g=>g===0),h3=vert(r,(g,i)=>g!==1&&m.pos[i*3+1]>a[1]);tri(h0,h2,h3,{part:1,axis:[0,1,0],white:0,thin:.8});tri(h2,h1,h3,{part:1,axis:[0,1,0],white:1,thin:.8})}}}
  // fan-folded mane along the crest
  const crest=[rings[4],rings[5],rings[6],rings[7],rings[8]].map(r=>verts[r.v[0]].p),crestUp=[4,5,6,7,8].map(i=>rings[i].e.up);const NP=16,inn=[],out=[];const mb=[0,1,2,3,4,5,6,7].filter(i=>bidx['mane'+i]!==undefined);
  for(let i=0;i<=NP;i++){const f=.35+(i/NP)*3.6,k=Math.min(3,Math.floor(f)),q=f-k,c=L(crest[k],crest[k+1],q),u=V.norm(L(crestUp[k],crestUp[k+1],q)),z=i%2?1:-1,dir=V.norm(V.add(V.mul(u,1),[-.55,.05,0])),len=(i%2?.17:.31)*(.72+.5*Math.sin(Math.PI*(i+1)/(NP+2)));
    inn.push(vert([c[0]-u[0]*.02,c[1]-u[1]*.02,z*.022]));const near=mb.map(j=>[bidx['mane'+j],1/(.02+V.len(V.sub(J('mane'+j),c))**2)]).sort((a,b)=>b[1]-a[1]).slice(0,2),sw=near.reduce((a,b)=>a+b[1],0)||1;
    out.push(vert(V.add(c,[dir[0]*len,dir[1]*len,z*.055]),undefined,near.length?{k:.55,b:near.map(([b,w])=>[b,w/sw])}:null))}
  for(let i=0;i<NP;i++){const o={part:4,axis:crestUp[2],white:i%2,thin:1};tri(inn[i],inn[i+1],out[i+1],o);tri(inn[i],out[i+1],out[i],o)}
  // forelock flap
  {const r=rings[8],p=verts[r.v[0]].p,a=vert([p[0]-.05,p[1]+.01,.035]),b=vert([p[0]-.03,p[1]+.02,-.035]),c=vert([p[0]+.13,p[1]-.13,.045]);tri(a,c,b,{part:4,axis:[1,0,0],white:1,thin:1})}
  // pleated tail
  const tb=[];for(let i=0;i<20&&bidx['tail'+i]!==undefined;i++)tb.push(i);if(tb.length>1){const pts=tb.map(i=>J('tail'+i)).concat([Tip('tail'+tb[tb.length-1])]);const n=pts.length-1,W=6,g=[];
    for(let j=0;j<=n;j++){const d=V.norm(V.sub(pts[Math.min(n,j+1)],pts[Math.max(0,j-1)])),lat=[-d[1],d[0],0],k=j/n,sp=.045+.25*Math.pow(k,.85),row=[];for(let i=0;i<=W;i++){const a=(i/W-.5)*2,ext=j===n?(i%2?.02:.20)*(1-.3*Math.abs(a)):0;const q=[pts[j][0]+lat[0]*a*sp+d[0]*ext,pts[j][1]+lat[1]*a*sp+d[1]*ext,(i%2?1:-1)*(.015+.05*k)+pts[j][2]];
      const b0=bidx['tail'+tb[Math.max(0,Math.min(tb.length-1,j-1))]],b1=bidx['tail'+tb[Math.min(tb.length-1,j)]];row.push(vert(q,undefined,{k:1,b:[[b0,.5],[b1,.5]]}))}g.push(row)}
    for(let j=0;j<n;j++)for(let i=0;i<W;i++){const o={part:5,axis:V.norm(V.sub(pts[j+1],pts[j])),white:j===n-1?1:0,thin:1};const f=(a,b,c)=>{const P=[a,b,c].map(x=>verts[x].p);V.cross(V.sub(P[1],P[0]),V.sub(P[2],P[0]))[2]<0?tri(a,c,b,o):tri(a,b,c,o)};f(g[j][i],g[j+1][i],g[j+1][i+1]);f(g[j][i],g[j+1][i+1],g[j][i+1])}}
  // per-triangle constants
  const edges={},key=(a,b)=>a<b?a+'_'+b:b+'_'+a;
  tris.forEach((t,i)=>{const P=t.v.map(j=>verts[j].p);t.n=V.norm(V.cross(V.sub(P[1],P[0]),V.sub(P[2],P[0])));t.c=V.mul(V.add(V.add(P[0],P[1]),P[2]),1/3);for(let e=0;e<3;e++){const k=key(t.v[(e+1)%3],t.v[(e+2)%3]);(edges[k]=edges[k]||[]).push(i)}
    let ax=V.sub(t.axis,V.mul(t.n,V.dot(t.axis,t.n)));ax=V.len(ax)<.05?V.norm(V.sub(P[1],P[0])):V.norm(ax);const by=V.cross(t.n,ax);t.uv=P.map(p=>[V.dot(p,ax),V.dot(p,by)]);t.rnd=hash(i*1.37+3);t.ti=sweepT(t.c[0])+t.rnd*.10+(t.part===5?.03:0);
    let he=0,hx=-9;for(let e=0;e<3;e++){const x=(P[(e+1)%3][0]+P[(e+2)%3][0])/2;if(x>hx){hx=x;he=e}}t.he=he});
  tris.forEach(t=>{t.et=[0,1,2].map(e=>{const l=edges[key(t.v[(e+1)%3],t.v[(e+2)%3])];if(l.length<2)return 2;const c=V.dot(tris[l[0]].n,tris[l[1]].n);const ang=Math.acos(clamp(c,-1,1))*57.3;return ang<16?0:.25+.75*ss(20,62,ang)})});
  let ex=0,ey=0,en=0;for(let i=0;i<nv;i++)if(Math.round(m.reg[i*4])===4){ex+=m.pos[i*3];ey+=m.pos[i*3+1];en++}
  C={verts,tris,P:new Float32Array(verts.length*3),eye:en?[ex/en,ey/en,0]:[lerp(hd[0],ht[0],.32),lerp(hd[1],ht[1],.32)+.03,0]};const n=tris.length*3;
  C.a={aPos:new Float32Array(n*3),aNor:new Float32Array(n*3),aBI:new Float32Array(n*4),aBW:new Float32Array(n*4),aReg:new Float32Array(n*4),aUV:new Float32Array(n*2),aI0:new Float32Array(n*4)};
  tris.forEach((t,i)=>{for(let c=0;c<3;c++){const k=i*3+c;C.a.aUV.set(t.uv[c],k*2);C.a.aBW.set([...t.et,t.white],k*4);C.a.aI0.set([...verts[t.v[c]].p,t.ti],k*4)}})};
const poseCage=(kit,pose,t,model)=>{const{verts,tris,P,a}=C,B=pose.bones;
  for(let i=0;i<verts.length;i++){const v=verts[i],p=v.p;let x=0,y=0,z=0;for(const[b,w]of v.w){const o=b*16;x+=w*(B[o]*p[0]+B[o+4]*p[1]+B[o+8]*p[2]+B[o+12]);y+=w*(B[o+1]*p[0]+B[o+5]*p[1]+B[o+9]*p[2]+B[o+13]);z+=w*(B[o+2]*p[0]+B[o+6]*p[1]+B[o+10]*p[2]+B[o+14])}P[i*3]=x+model[12];P[i*3+1]=y+model[13];P[i*3+2]=z+model[14]}
  const g=i=>[P[i*3],P[i*3+1],P[i*3+2]];
  tris.forEach((q,i)=>{let p=q.v.map(g),n=V.norm(V.cross(V.sub(p[1],p[0]),V.sub(p[2],p[0])));const line=ss(q.ti-.30,q.ti-.04,t);let st=1;
    if(t<q.ti){st=line>0?-line:0;if(st===0)p=[p[0],p[0],p[0]];else p=p.map(x=>V.add(x,V.mul(n,.012)))}
    else if(t<q.ti+.2){const k=easeBack((t-q.ti)/.2),th=(1-k)*2.5,e0=p[(q.he+1)%3],e1=p[(q.he+2)%3],v=p[q.he],ax=V.norm(V.sub(e1,e0)),f=V.add(e0,V.mul(ax,V.dot(V.sub(v,e0),ax))),d=V.sub(v,f),l=V.len(d);p[q.he]=V.add(f,V.add(V.mul(d,Math.cos(th)),V.mul(n,l*Math.sin(th))));n=V.norm(V.cross(V.sub(p[1],p[0]),V.sub(p[2],p[0])))}
    const A2=V.len(V.cross(V.sub(p[1],p[0]),V.sub(p[2],p[0])));
    for(let c=0;c<3;c++){const k=i*3+c;a.aPos.set(p[c],k*3);a.aNor.set(n,k*3);const h=A2/(V.len(V.sub(p[(c+2)%3],p[(c+1)%3]))+1e-6);a.aBI[k*4]=c===0?h:0;a.aBI[k*4+1]=c===1?h:0;a.aBI[k*4+2]=c===2?h:0;a.aBI[k*4+3]=q.rnd;a.aReg[k*4]=q.part;a.aReg[k*4+1]=q.thin;a.aReg[k*4+2]=st;a.aReg[k*4+3]=q.panel?1:0}});
  if(!cageMesh)cageMesh=kit.mesh({attribs:{aPos:[a.aPos,3],aNor:[a.aNor,3],aBI:[a.aBI,4],aBW:[a.aBW,4],aReg:[a.aReg,4],aUV:[a.aUV,2],aI0:[a.aI0,4]},dynamic:true});
  else for(const k of['aPos','aNor','aBI','aReg'])cageMesh.update(k,a[k])};
const cageDepth=(kit,vp)=>{kit.set(kit.program('craft.cdepth','in vec3 aPos;in vec4 aReg;uniform mat4 uVP;void main(){gl_Position=aReg.z<=0.?vec4(2.,2.,2.,1.):uVP*vec4(aPos,1.);}','out vec4 o;void main(){o=vec4(1.);}'),{uVP:vp});cageMesh.draw()};

const PAPER_VS=`in vec3 aPos,aNor;in vec4 aBI,aBW,aReg,aI0;in vec2 aUV;uniform mat4 uVP;out vec3 vW,vB;flat out vec3 vN;out vec3 vE;flat out vec4 vT;flat out vec4 vM;out vec2 vUV;flat out float vR;
void main(){vW=aPos;vN=aNor;vE=aBI.xyz;vR=aBI.w;vT=aBW;vM=aReg;vUV=aUV;vB=aI0.xyz;gl_Position=uVP*vec4(aPos,1.);}`;
const PAPER_FS=`#include <noise>
#include <desklight>
#include <pbr>
#include <shadow>
in vec3 vW,vB;flat in vec3 vN;in vec3 vE;flat in vec4 vT;flat in vec4 vM;in vec2 vUV;flat in float vR;layout(location=0)out vec4 o;uniform vec3 uEye;uniform sampler2D uSh;uniform mat4 uShM;uniform float uClimb,uGone,uT;uniform vec3 uEyeP;
float ln(float d,float w){float f=fwidth(d);return 1.-smoothstep(w-f,w+f,abs(d));}
float per(float x,float p){return (abs(fract(x/p-.5)-.5))*p;}
vec3 printed(vec2 p,float part){ // asanoha-like lattice: three line families plus the inner stars
  const float S=.17;vec2 a=vec2(1,0),b=vec2(.5,.8660254),c=vec2(-.5,.8660254);float h=S*.8660254;float d=min(min(per(dot(p,vec2(-a.y,a.x)),h),per(dot(p,vec2(-b.y,b.x)),h)),per(dot(p,vec2(-c.y,c.x)),h));
  float d2=min(min(per(dot(p,a),S*.5),per(dot(p,b),S*.5)),per(dot(p,c),S*.5));vec2 g=vec2(dot(p,vec2(1.,-.57735)),p.y*1.1547)/S;vec2 cell=floor(g+vec2(.3333));float r=hash21(cell+3.);
  return vec3(ln(d,.0026),ln(d2,.0016),r);}
float scales(vec2 p){ // overlapping fan waves
  const float S=.105;vec2 q=p/S;float best=0.;for(int j=0;j<3;j++){float row=floor(q.y*2.)-float(j)+1.;vec2 c=vec2(floor(q.x-.5*mod(row,2.)+.5)+.5*mod(row,2.),row*.5-.5);float r=length(q-c);if(r<.5&&best==0.){float w=abs(fract(r*6.-.25)-.5)/6.*S;float f=fwidth(p.x)+fwidth(p.y);best=.02+(1.-smoothstep(.0022-f*.3,.0034+f*.6,w));}}return best;}
float dots(vec2 p){const float S=.062;vec2 g=p/S;g.x+=.5*mod(floor(g.y),2.);vec2 q=fract(g)-.5;float r=length(q)*S,f=fwidth(p.x)+fwidth(p.y);return 1.-smoothstep(.0085-f*.5,.0085+f*.7,r);}
float knots(vec2 p){const float S=.17;vec2 g=vec2(dot(p,vec2(1.,-.57735)),p.y*1.1547)/S;g=fract(g+.5)-.5;vec2 q=vec2(g.x+.5*g.y,g.y*.8660254)*S;float r=length(q);float f=fwidth(r);return 1.-smoothstep(.011-f,.011+f,r);}
void main(){vec3 E=normalize(uEye-vW),N=vN;bool front=dot(N,E)>0.;if(!front)N=-N;float white=vT.w;if(!front)white=vM.w>.5?0.:1.-white;
  vec3 e=vE;float nz=vnoise(vUV*38.+vR*17.),fib=vnoise(vUV*vec2(150.,18.)+vR*9.)*.5+vnoise(vUV*vec2(22.,170.)+3.)*.5;
  vec3 wd=vec3(.0055)+.008*nz*nz;float dmin=1.,crease=0.,bord=0.;for(int i=0;i<3;i++){float d=e[i],f=fwidth(d)+1e-5,ty=vT[i];if(ty>1.5){bord=max(bord,1.-smoothstep(.0065-f,.0065+f,d));}else crease=max(crease,ty*(1.-smoothstep(.2*wd[i],wd[i]+f,d)));dmin=min(dmin,d);}
  if(vM.z<=0.){float L=max(crease,bord);float run=step(fract(vR*7.)+0.,1.)*(-vM.z);float al=(1.-smoothstep(.006,.011,dmin))*smoothstep(0.,.4,run-.6*hash21(floor(vUV*9.)));if(al<.4)discard;o=vec4(vec3(.10,.16,.26),1.);return;}
  // the sheet is never perfectly flat: broad buckling, fibre relief, old pre-creases
  vec2 q=vUV*2.3+vR*31.;vec2 buck=(vec2(vnoise(q+vec2(.05,0)),vnoise(q+vec2(0,.05)))-vnoise(q))*1.5;vec2 fr=(vec2(vnoise(vUV*70.+vec2(.4,0)),vnoise(vUV*70.+vec2(0,.4)))-vnoise(vUV*70.))*.10;
  float pc=per(vUV.x+vUV.y*.6+vR,.31)-.0,pcl=smoothstep(.012,0.,abs(pc));vec3 T=normalize(dFdx(vW)*dFdy(vUV.y)-dFdy(vW)*dFdx(vUV.y)+1e-6),B=cross(N,T);
  vec3 n=normalize(N+T*(buck.x+fr.x+pcl*.10)+B*(buck.y+fr.y));
  vec3 pr=printed(vUV,vM.x);vec3 col=mix(vec3(.018,.115,.30),vec3(.012,.20,.33),step(.5,fract(pr.z*7.))*.55);if(vM.x>2.5&&vM.x<3.5)col=mix(vec3(.014,.19,.33),vec3(.02,.28,.36),step(.5,fract(pr.z*7.))*.6);
  col*=1.15+.22*(vR-.5);float pt0=vM.x;float ink=0.;if(pt0<.5){col=mix(col,col*2.2+vec3(.02,.03,.03),pr.x*.7);col=mix(col,col*1.6+.01,pr.y*.5);col=mix(col,vec3(.72,.50,.18),knots(vUV)*.75);ink=pr.x;}
  else if(pt0<1.5){col=mix(vec3(.012,.085,.235),col,.35);ink=dots(vUV);col=mix(col,vec3(.62,.66,.62),ink*.75);}
  else if(pt0<2.5){col=mix(col,vec3(.010,.070,.200),.6);float f=fwidth(vUV.y);ink=1.-smoothstep(.0035-f,.0035+f,per(vUV.y,.035));col=mix(col,col*2.+.02,ink*.45);}
  else if(pt0<3.5){col=vec3(.018,.235,.335)*(1.05+.25*(vR-.5));ink=scales(vUV);col=mix(col,vec3(.80,.60,.26),ink*.62);}
  else {col=mix(col,vec3(.015,.21,.34),.5);float f=fwidth(vUV.y);ink=1.-smoothstep(.004-f,.004+f,per(vUV.y,.05));col=mix(col,vec3(.74,.60,.32),ink*.4);}col*=.86+.28*fib;
  vec3 wht=vec3(.84,.82,.76)*(.90+.14*fib);wht=mix(wht,vec3(.25,.42,.55),ink*.08); // print ghosts through
  float wear=crease*smoothstep(.22,.62,vnoise(vB*9.+vR)*.7+nz*.4);vec3 alb=mix(col,wht,white);alb=mix(alb,vec3(.92,.90,.85),max(wear*.85,bord));alb*=1.-.10*pcl*(1.-white);if(vM.x>.5&&vM.x<1.5){float ed=length((vB.xy-uEyeP.xy)*vec2(1.,1.25));float f=fwidth(ed);alb=mix(alb,vec3(.86,.84,.78),1.-smoothstep(.034-f,.034+f,ed));alb=mix(alb,vec3(.012,.012,.02),1.-smoothstep(.024-f,.024+f,ed));alb=mix(alb,vec3(.9),1.-smoothstep(.006-f,.006+f,length(vB.xy-uEyeP.xy-vec2(.007,.009))));}
  vec3 L=DESK_KEY_DIR;vec3 sp=vW+N*.012;float sh=shadowPCF(uSh,uShM*vec4(sp,1.),.0012,1./2048.);
  float ao=mix(.55,1.,smoothstep(0.,.07,dmin+.03))*mix(.62,1.,smoothstep(.15,1.25,vW.y));
  vec3 c=brdf(n,E,L,alb,vec3(.045),.42)*DESK_KEY*sh+alb*deskAmbient(n)*1.25*ao;
  vec3 R=normalize(vec3(.55,.25,-.8));c+=alb*pow(max(dot(n,R),0.),1.)*vec3(.30,.42,.62)*.55+pow(1.-max(dot(n,E),0.),4.)*vec3(.10,.13,.18);
  float back=max(dot(-N,L),0.);c+=mix(vec3(.10,.42,.62),vec3(1.,.72,.42),white)*DESK_KEY*back*vM.y*.34*(.7+.6*fib);  // lamp glowing through the sheet
  float cv=vB.y+.35*(vnoise(vB*5.)-.5);if(cv<uGone)discard;float pt=uClimb-cv+.55*smoothstep(.60,.78,vnoise(vB*6.5+4.))*step(.0,uClimb);if(pt>0.){vec3 q=vB*2.6+vec3(0.,uT*.9,0.);q+=.9*vec3(vnoise(q*1.7),vnoise(q*1.7+9.),vnoise(q*1.7+21.));float m=vnoise(q*1.5);vec3 pc=m<.30?vec3(.02,.10,.50):m<.44?vec3(.02,.45,.50):m<.56?vec3(.85,.80,.68):m<.70?vec3(.90,.42,.03):vec3(.72,.05,.03);
   vec2 g=vec2(vnoise(q*3.+vec3(.1,0,0)),vnoise(q*3.+vec3(0,.1,0)))-vnoise(q*3.);float rim=exp(-pow((pt-.05)/.035,2.));vec3 pn=normalize(N+vec3(g*4.,0.)+vec3(0.,rim*.9*sign(.05-pt),0.));vec3 k=pc*(max(dot(pn,L),0.)*sh*DESK_KEY*.34+deskAmbient(pn)*1.2);vec3 Rv=reflect(-E,pn);k+=vec3(1.)*(.05+.95*pow(1.-max(dot(pn,E),0.),5.))*(smoothstep(.55,.75,Rv.y)*1.6+.15);k+=DESK_KEY*sh*2.2*pow(max(dot(Rv,L),0.),120.);c=mix(c,k,smoothstep(0.,.02,pt));}
  o=vec4(c,1.);}`;

// ================================================================ OIL
RUN.chunks.craftpal=`
vec3 toneInv(vec3 c){c=clamp(c,0.,.93);mat3 A=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777),B=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);
  vec3 y=clamp(inverse(B)*c,0.,.985);vec3 a=1.-.983729*y,b=.0245786-.432951*y,d=-.000090537-.238081*y;return max(inverse(A)*((-b+sqrt(max(b*b-4.*a*d,0.)))/(2.*a)),0.);}
vec3 ramp(vec3 a,vec3 b,vec3 c,vec3 d,vec3 e,float x){x=clamp(x,0.,1.)*4.;return x<1.?mix(a,b,x):x<2.?mix(b,c,x-1.):x<3.?mix(c,d,x-2.):mix(d,e,x-3.);}
vec3 coatPaint(float x){return ramp(vec3(.030,.022,.150),vec3(.200,.018,.120),vec3(.640,.070,.022),vec3(.960,.360,.030),vec3(1.,.850,.460),x);}
vec3 hairPaint(float x){return ramp(vec3(.010,.014,.080),vec3(.012,.060,.300),vec3(.010,.260,.480),vec3(.120,.640,.620),vec3(.960,.930,.640),x);}
vec3 hoofPaint(float x){return ramp(vec3(.012,.010,.05),vec3(.05,.025,.09),vec3(.18,.08,.07),vec3(.45,.27,.14),vec3(.9,.75,.5),x);}
vec3 regionPaint(float r,float x){return r<.5?coatPaint(x):r<2.5?hairPaint(x):r<3.5?hoofPaint(x):r<4.5?vec3(.01,.008,.02):r<5.5?coatPaint(x*.55):vec3(.5,.12,.12)*(.4+x);}
// horse light → paint value
float paintValue(vec3 n,vec3 E,float sh,float ao){vec3 L=vec3(-.4575,.8133,.3558);float k=max(dot(n,L),0.)*sh;float rim=pow(1.-max(dot(n,E),0.),3.);return ao*(.13+.16*(n.y*.5+.5))+.58*k+.18*rim*max(n.y+.4,0.);}
float luma3(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
// scene colour (display linear) → richer, complementary palette
vec3 pushPaint(vec3 c,float r,float far){float l0=luma3(c),sl=sqrt(max(l0,0.));sl=mix(sl,smoothstep(.10,.88,sl),.55);sl=mix(sl,floor(sl*6.+.5)/6.,.35);float l=sl*sl;c*=(l+.004)/(l0+.004);vec3 g=mix(vec3(l),c,1.55);g=max(g,0.);float s=sqrt(l);
  vec3 shade=mix(vec3(.020,.030,.190),vec3(.010,.115,.230),r),lite=mix(vec3(1.,.55,.13),vec3(1.,.80,.42),r);
  g=mix(g+shade*.55*(1.-smoothstep(.0,.35,s)),g,.25);g=mix(g,lite*(l*1.35+.05),.35*smoothstep(.25,.75,s));
  if(r>.84)g=mix(g,vec3(.020,.120,.460)*(.45+3.2*l),.80);else if(r>.70)g=mix(g,vec3(.150,.030,.260)*(.5+3.*l),.62);else if(r<.12)g=mix(g,vec3(.95,.42,.04)*(.18+2.6*l),.72);else if(r<.20)g=mix(g,vec3(.62,.07,.05)*(.3+2.2*l),.6);
  vec3 sky=ramp(vec3(.010,.020,.100),vec3(.014,.055,.260),vec3(.020,.170,.420),vec3(.080,.420,.520),vec3(.98,.70,.24),.10+.62*r*r+1.2*l);return mix(g,sky,far);}
`;
const SEG=6,NV=(SEG+1)*2,P_KEY=.30;let O=null;
const buildOil=kit=>{const H=RUN.Horse,m=H.mesh,ni=m.index.length/3,rnd=RUN.rng(77);O={};
  // brush atlas: 4 strokes stacked. r mask, g height, b streak
  const BR=kit.target('craft.brush',1024,1024,{mips:true,wrap:'clamp'});kit.state();kit.quad(kit.program('craft.brushgen',null,`#include <noise>
in vec2 vUV;out vec4 o;void main(){float row=floor(vUV.y*4.);float v=fract(vUV.y*4.),u=vUV.x,y=(v-.5)*2.;float s=row*37.+5.;y+=.10*(vnoise(vec2(u*3.,s))-.5);
  float st=vnoise(vec2(u*2.2+s,v*34.+s))*.55+vnoise(vec2(u*5.+s,v*78.))*.45;float fine=vnoise(vec2(u*9.+s,v*150.));
  float head=smoothstep(0.,.05+.05*vnoise(vec2(v*7.,s)),u-.02-.05*y*y),dry=smoothstep(.30,1.02,u+.10*(st-.5));
  float edge=1.-smoothstep(.70,.93,abs(y)+.16*(vnoise(vec2(u*11.,s+step(0.,y)*9.))-.5));
  float m=head*edge*smoothstep(dry-.08,dry+.14,st+.16)*(1.-smoothstep(.93,.985,u));
  float h=(.42+.50*st+.12*fine)*(1.-.45*dry)+.36*smoothstep(.45,.80,abs(y))*(1.-dry)+.20*exp(-pow((u-.08)/.05,2.));
  o=vec4(m,h*smoothstep(0.,.5,m),st*.75+fine*.25,1.);}`),{},BR);kit.genMips(BR);O.brush=BR.tex[0];
  const pos=i=>[m.pos[i*3],m.pos[i*3+1],m.pos[i*3+2]],bone=i=>{let b=0,w=-1;for(let k=0;k<4;k++)if(m.bw[i*4+k]>w){w=m.bw[i*4+k];b=m.bi[i*4+k]}return b};
  const isH=r=>r>.5&&r<2.5;
  const sz=(p,r)=>r>2.5?.30:p[0]>1.05&&p[1]>1.5?.27:p[1]<.55?.32:p[1]<.95?.46:p[0]>.72?.62:1;
  const tri=[];for(let q=0;q<ni;q++){const a=m.index[q*3],b=m.index[q*3+1],c=m.index[q*3+2],A=pos(a),B=pos(b),D=pos(c),x=V.cross(V.sub(B,A),V.sub(D,A)),ar=V.len(x)/2;tri.push([a,b,c,ar,m.reg[a*4],A,B,D])}
  const make=(n,want,len,wid,lay)=>{const cum=new Float64Array(ni);let s=0;for(let q=0;q<ni;q++){const T=tri[q];if(want(T[4]))s+=T[3]/Math.pow(sz(T[5],T[4]),1.6);cum[q]=s}
    const a={aPos:new Float32Array(n*3),aNor:new Float32Array(n*3),aBI:new Float32Array(n*4),aBW:new Float32Array(n*4),aReg:new Float32Array(n*4),aI0:new Float32Array(n*4),aI1:new Float32Array(n*4)};
    for(let i=0;i<n;i++){const u=rnd()*s;let lo=0,hi=ni-1;while(lo<hi){const k=(lo+hi)>>1;cum[k]<u?lo=k+1:hi=k}const T=tri[lo];let r1=Math.sqrt(rnd()),r2=rnd();const w=[1-r1,r1*(1-r2),r1*r2],j=T[w.indexOf(Math.max(...w))];
      const p=V.add(V.add(V.mul(T[5],w[0]),V.mul(T[6],w[1])),V.mul(T[7],w[2])),N=V.norm([m.nor[j*3],m.nor[j*3+1],m.nor[j*3+2]]),b=bone(j);let ax=V.sub(H.bindTip[b],H.bindHead[b]),k=sz(p,T[4]);
      if(isH(T[4])){const e1=V.sub(T[6],T[5]),e2=V.sub(T[7],T[5]),d1=m.reg[T[1]*4+2]-m.reg[T[0]*4+2],d2=m.reg[T[2]*4+2]-m.reg[T[0]*4+2],E=V.dot(e1,e1),F=V.dot(e1,e2),G=V.dot(e2,e2),D=E*G-F*F;if(D>1e-14){const g=V.add(V.mul(e1,(G*d1-F*d2)/D),V.mul(e2,(E*d2-F*d1)/D));if(V.len(g)>1e-5)ax=g}k=1}
      else if(p[1]>.95&&p[0]<.75){ax=[1,.12*Math.sin(p[0]*5),0];for(const[c,q]of[[[-.60,1.22],1],[[.52,1.22],-1]]){const dx=p[0]-c[0],dy=p[1]-c[1],e=Math.exp(-(dx*dx+dy*dy)/.10);ax=V.add(V.mul(ax,1-e*.9),V.mul([dy*q,-dx*q,0],e*4))}ax=V.mul(ax,-1)}
      let t=V.sub(ax,V.mul(N,V.dot(ax,N)));t=V.len(t)<1e-4?V.norm(V.cross(N,[0,0,1])):V.norm(t);
      a.aPos.set(p,i*3);a.aNor.set(N,i*3);a.aBI.set(m.bi.subarray(j*4,j*4+4),i*4);a.aBW.set(m.bw.subarray(j*4,j*4+4),i*4);a.aReg.set([T[4],m.reg[j*4+1],m.reg[j*4+2],m.reg[j*4+3]],i*4);a.aI0.set([...t,rnd()],i*4);a.aI1.set([len*k,wid*k,lay,rnd()],i*4)}
    const at={};for(const k in a)at[k]=[a[k],k==='aPos'||k==='aNor'?3:4,1];return{mesh:kit.mesh({attribs:at}),n}};
  const body=r=>!isH(r);O.layers=[make(1900,body,.54,.078,0),make(4800,body,.36,.043,1),make(2800,isH,.46,.034,3),make(4600,body,.20,.021,2)];
  // hair tips that leave paint in the air
  const tips=[];for(let i=0;i<m.pos.length/3;i++){const r=m.reg[i*4];if(isH(r)&&m.reg[i*4+2]>.55)tips.push(i)}const back=[];for(let i=0;i<m.pos.length/3;i++)if(m.reg[i*4]<.5&&m.nor[i*3+1]>.55&&m.pos[i*3+1]>1.35)back.push(i);
  O.src=[];for(let i=0;i<64&&tips.length;i++)O.src.push(tips[Math.floor(rnd()*tips.length)]);for(let i=0;i<14&&back.length;i++)O.src.push(back[Math.floor(rnd()*back.length)]);
  O.lag=11;const n=O.src.length*O.lag;O.tr={aPos:new Float32Array(n*2*3),aUV:new Float32Array(n*2*2),aReg:new Float32Array(n*2*4)};const I=[];for(let s=0;s<O.src.length;s++)for(let j=0;j<O.lag-1;j++){const b=(s*O.lag+j)*2;I.push(b,b+1,b+2,b+1,b+3,b+2)}O.trI=new Uint32Array(I)};
// ---- skinned trail sources on a 1/24 s lattice, memoised (pure function of the lattice index)
const latCache=new Map();
const lattice=n=>{let L=latCache.get(n);if(L)return L;const t=n/24,pose=RUN.Horse.pose(clock.phase(t),{leap:RUN.leap(t),t}),x=RUN.deskX(t),y=RUN.lift(t);L=O.src.map(i=>{const p=RUN.Horse.skin(pose,i);return[p[0]+x,p[1]+y,p[2]+1.15]});latCache.set(n,L);if(latCache.size>80)latCache.delete(latCache.keys().next().value);return L};
const climb=t=>-.15+2.9*ss(53.12,54.08,t);                    // paint line on the horse (bind-pose height)
const HORSE_STROKE_VS=`#include <horse>
#include <noise>
#include <craftpal>
in vec4 aI0,aI1;uniform mat4 uVP,uM,uShM;uniform vec3 uEye;uniform float uTq,uClimb,uAsp,uScr;uniform sampler2D uG,uSh;out vec2 vQ;flat out vec4 vC;flat out vec4 vC2;flat out float vD;flat out float vRow;
void main(){gl_Position=vec4(2.,2.,2.,1.);vQ=vec2(0.);vC=vC2=vec4(0.);vD=0.;vRow=0.;vec3 P,N;horseSkin(P,N);mat4 m=aBW.x*uBones[int(aBI.x)]+aBW.y*uBones[int(aBI.y)]+aBW.z*uBones[int(aBI.z)]+aBW.w*uBones[int(aBI.w)];
  float lay=aI1.z,sd=aI0.w;bool hair=lay>2.5;if(aPos.y+.35*(vnoise(aPos*5.)-.5)>uClimb)return;
  float per=mix(.55,1.05,aI1.w)*(hair?1.25:1.),ph=uTq/per+sd*13.,g=floor(ph),f=ph-g;float r=hash21(vec2(sd*917.,g)),r2=hash21(vec2(g+3.,sd*531.)),r3=hash21(vec2(sd*77.+g,9.));
  P=(uM*vec4(P,1.)).xyz;vec3 E=normalize(uEye-P);float fc=dot(N,E);if(!hair&&fc<.02)return;if(hair&&fc<0.)N=-N;
  vec4 c=uVP*vec4(P,1.);vec2 uv=c.xy/c.w*.5+.5;float gd=textureLod(uG,uv,0.).w;if(gd>0.&&c.w>gd+(hair?.16:.07))return;
  vec3 T=normalize(mat3(m)*aI0.xyz);float an=(r-.5)*(hair?.30:lay>1.5?.7:.42);T=T*cos(an)+cross(N,T)*sin(an);vec3 Tp=T-E*dot(T,E);float fs=length(Tp);Tp/=max(fs,1e-4);vec3 S=cross(E,Tp);
  float grow=smoothstep(0.,.20,f)*(1.-smoothstep(.86,1.,f));float len=aI1.x*mix(.70,1.35,r2)*max(fs,.40)*grow,w=aI1.y*mix(.75,1.3,r3)*smoothstep(0.,.10,f)*(1.-.5*smoothstep(.9,1.,f));
  if(lay>1.5&&!hair&&r3>.62)return;
  float s=float(gl_VertexID>>1)/6.,v=float(gl_VertexID&1);float a=s-.5+(f-.5)*.18;if(hair)a+=.22;
  vec3 W=P+Tp*(a*len)+S*((v-.5)*2.*w+(r2-.5)*.32*len*(s-.5)*(s-.5)*2.);W+=E*.02;gl_Position=uVP*vec4(W,1.);
  vec4 q=uShM*vec4(P+N*.03,1.);float sh=step(q.z*.5+.5-.004,textureLod(uSh,q.xy*.5+.5,0.).r);
  float x=paintValue(N,E,sh,mix(.45,1.,aReg.w));x+=(r-.5)*(hair?.42:lay>1.5?.36:.22);if(lay>1.5&&!hair)x+=x>.42?.20:-.10;if(P.z<uM[3].z-.10&&aPos.y<1.05)x*=.55;
  if(aReg.x<.5)x=x*(1.-.38*aReg.y)+.42*aReg.z;if(!hair)x+=.36*smoothstep(.50,.10,fc)*(.55+.45*N.y)*(.6+.4*sh);vec3 col=regionPaint(aReg.x,x);if(aReg.x<.5){if(r2>.90&&x<.50)col=mix(col,vec3(.012,.20,.34)*(1.+x),.85);else if(r2<.07)col=mix(col,vec3(.90,.16,.24)*(.4+x),.6);if(N.y<-.2)col=mix(col,vec3(.02,.17,.26),.45*r3);}
  else if(aReg.x<2.5&&r2>.87)col=mix(col,vec3(.98,.55,.10)*(.35+x),.8);
  float scr=uScr*pow(clamp(N.x*.9+.15*N.y+.05,0.,1.),1.4);col=mix(col,mix(vec3(.10,.62,.85),vec3(.75,.97,1.),scr)*(.35+scr),min(scr*1.1,.85));
  vC=vec4(col,lay<.5?.75:lay<1.5?1.:1.2);vC2=vec4(mix(regionPaint(aReg.x,x+.16*(r3-.3)),col*1.1,.35+.6*min(scr*2.,1.)),1.);vD=c.w;vRow=floor(r*3.999);vQ=vec2(r3>.5||hair?s:1.-s,v);}`;
const STROKE_FS=`in vec2 vQ;flat in vec4 vC;flat in vec4 vC2;flat in float vD;flat in float vRow;layout(location=0)out vec4 o0;layout(location=1)out vec4 o1;uniform sampler2D uBrush,uOcc,uNow;uniform float uHorse,uSoft;
void main(){vec4 b=texture(uBrush,vec2(vQ.x,(vRow+clamp(vQ.y,.02,.98))*.25));if(b.r<.02)discard;float gd=texelFetch(uOcc,ivec2(gl_FragCoord.xy),0).w;if(uHorse>.5?(gd>0.&&vD>gd+uSoft):vD*.86>textureLod(uNow,gl_FragCoord.xy/vec2(textureSize(uOcc,0)),0.).a)discard;if(uHorse>.5&&vD>textureLod(uNow,gl_FragCoord.xy/vec2(textureSize(uOcc,0)),0.).a+.08)discard;
  float a=smoothstep(.12,.5,b.r);vec3 c=mix(vC.rgb*.80,vC2.rgb*1.12,smoothstep(.32,.68,b.b));o0=vec4(c,a);o1=vec4(b.g*vC.a,.4+.6*b.g,uHorse,a);}`;
const BG_VS=`#include <noise>
#include <color>
#include <craftpal>
uniform mat4 uVP,uKR;uniform vec3 uKEye,uEye;uniform vec2 uKTan,uRes;uniform vec2 uGrid;uniform float uLay,uGen,uAge,uT,uRad,uAsp,uKeep,uMonX,uHx,uPx;uniform vec2 uHc;uniform float uHz;uniform sampler2D uKey,uNow;out vec2 vQ;flat out vec4 vC;flat out vec4 vC2;flat out float vD;flat out float vRow;
vec2 curl(vec2 p){float e=.05;float a=vnoise(p+vec2(0,e))-vnoise(p-vec2(0,e)),b=vnoise(p+vec2(e,0))-vnoise(p-vec2(e,0));return vec2(a,-b)/(2.*e);}
void main(){gl_Position=vec4(2.,2.,2.,1.);vQ=vec2(0.);vC=vC2=vec4(0.);vD=0.;vRow=0.;int n=gl_InstanceID,gx=int(uGrid.x);
  n=(n*7919)%(gx*int(uGrid.y));vec2 cell=vec2(float(n%gx),float(n/gx));vec4 h=vec4(hash22(cell+uGen*17.3+uLay*7.),hash22(cell.yx*1.7+uGen*5.1+uLay*3.));
  float age=uAge-h.z;if(age<0.)return;float grow=smoothstep(0.,.35,age);
  vec2 uv=(cell+h.xy)/uGrid;vec4 K=textureLod(uKey,uv,uLay<.5?2.5:uLay<1.5?1.5:.5);float z=textureLod(uKey,uv,0.).a;vec2 nd=uv*2.-1.;vec3 ray=mat3(uKR)*vec3(nd*uKTan,-1.);vec3 W=uKEye+ray*z;
  if(uKeep>0.&&abs(W.x-uMonX)<.25&&h.w<uKeep*1.2)return;
  vec4 c=uVP*vec4(W,1.);if(c.w<.15)return;vec2 su=c.xy/c.w*.5+.5;vec2 sa=(su-uHc)*vec2(uAsp,1.);
  // spread: outwards from the horse, and the wake it leaves on the desk
  float D=length(sa*vec2(.8,1.))+(h.w-.5)*.22+.18*(vnoise(sa*4.+uGen)-.5);float vis=smoothstep(0.,.10,uRad-D);
  if(W.y<.15&&W.x<uHx+.2){float wk=abs(W.z-1.15)-.12-.16*max(uT-53.6,0.)-.5*max(uT-55.,0.)+.5*(vnoise(W.xz*1.3)-.5);vis=max(vis,smoothstep(.12,-.05,wk)*smoothstep(uPx-3.,uPx-2.,W.x)*step(53.6,uT));}
  if(vis<=.01)return;float wkOnly=(1.-smoothstep(0.,.5,uRad-D))*step(W.y,.15);
  bool on=su.x>0.&&su.x<1.&&su.y>0.&&su.y<1.;vec3 raw=K.rgb;if(on){vec4 nw=textureLod(uNow,su,uLay<.5?2.5:uLay<1.5?1.5:.5);if(abs(textureLod(uNow,su,0.).a-c.w)<.25+.08*c.w)raw=nw.rgb;}
  float far=smoothstep(28.,60.,z);
  // direction: along image structure where there is some, otherwise a big slow swirl
  float nearH=1.-smoothstep(.22,.55,length(sa*vec2(.7,1.)));vec2 e=vec2(1.,uAsp)*(uLay<.5?.012:.007);float lod=uLay<.5?3.:2.;float gx1=luma3(aces(textureLod(uKey,uv+vec2(e.x,0),lod).rgb))-luma3(aces(textureLod(uKey,uv-vec2(e.x,0),lod).rgb)),gy1=luma3(aces(textureLod(uKey,uv+vec2(0,e.y),lod).rgb))-luma3(aces(textureLod(uKey,uv-vec2(0,e.y),lod).rgb));
  vec2 gr=vec2(gx1,gy1);float gl=length(gr);float edge=smoothstep(.05,.20,gl);bool desk=W.y<.12&&far<.5;if(uLay<.5&&edge>.55&&h.x>.35)return;if(uLay>.5&&uLay<1.5&&far>.5&&edge<.5&&h.x>.30)return;if(uLay>.5&&uLay<1.5&&desk&&edge<.5&&nearH<.3&&h.x>.52)return;if(uLay>1.5&&edge<.12&&h.w>.16*nearH)return;
  vec2 sp=far>.5?(ray.xy/max(length(ray.xz),.1)+vec2(atan(ray.x,-ray.z),0.))*2.2:W.xz*vec2(.32,.5)+W.y*.8;vec2 fl=curl(sp+vec2(uT*.10,0.))+.45*curl(sp*2.3+7.);fl+=vec2(far>.5?.45:desk?3.2:.9,0.);if(far>.5&&uLay<.5)fl=mix(fl,curl(sp*.45+3.)*2.,.6);fl=normalize(fl+1e-4);
  vec2 dr=normalize(mix(fl,vec2(-gr.y,gr.x)/(gl+1e-5)*sign(-gr.y*fl.x+gr.x*fl.y+1e-5),smoothstep(.03,.12,gl)));
  float px=uLay<.5?.105:uLay<1.5?.055:.026;float lk=mix(far>.5?(uLay<.5?2.1:2.3):desk?(uLay<1.5?2.5:1.6):1.2,.62,edge),wk2=mix(far>.5?(uLay<.5?2.0:1.35):desk?.92:1.,.62,edge);lk=mix(lk,min(lk,1.25),nearH);wk2=mix(wk2,min(wk2,.85),nearH);float len=px*mix(1.4,2.8,h.w)*grow*vis*lk,wd=px*mix(.24,.42,h.z)*vis*wk2;
  // as a world-space stroke
  vec3 rx=mat3(uKR)*vec3(1.,0.,0.),ry=mat3(uKR)*vec3(0.,1.,0.);vec3 wdv=(rx*dr.x+ry*dr.y);float us=z*uKTan.y/1.6*2.;W+=wdv*us*(age-1.)*.012;
  float s=float(gl_VertexID>>1)/6.,v=float(gl_VertexID&1);vec3 A=W+wdv*us*len*(s-.5);vec4 a=uVP*vec4(A,1.),b=uVP*vec4(A+wdv*us*.01,1.);if(a.w<.1||b.w<.1)return;
  vec2 t2=(b.xy/b.w-a.xy/a.w)*vec2(uAsp,1.);t2=normalize(t2+1e-7);vec2 nn=vec2(-t2.y,t2.x)/vec2(uAsp,1.);float sc=min(z/c.w,2.2);
  a.xy/=a.w;a.xy+=nn*((v-.5)*2.*wd*sc+(h.x-.5)*.5*len*(s-.5)*(s-.5)*4.*sc);gl_Position=vec4(a.xy,0.,1.);
  float quiet=smoothstep(.40,.14,length(sa*vec2(.72,1.10)))*(1.-smoothstep(0.,2.5,c.w-uHz-3.)*0.);float rr=hash21(cell+uGen*3.+.5);float tone=vnoise(sp*1.6+3.)*.7+rr*.3;vec3 col=pushPaint(aces(raw)*(.82+.40*h.x),mix(rr,tone,far),far);
  rr=0.;col=mix(col,col*vec3(.34,.40,.60)+vec3(.002,.008,.035),quiet*.80);vC=vec4(col,(uLay<.5?.70:uLay<1.5?.95:1.05)*(1.-.45*quiet));vC2=vec4(pushPaint(aces(raw)*(1.02+.42*h.y),mix(h.y,tone*.8+.35*h.y,far),far),1.);vC2.rgb=mix(vC2.rgb,vC2.rgb*vec3(.36,.42,.62)+vec3(.002,.008,.035),quiet*.80);if(wkOnly>0.){float q=vnoise(W.xz*vec2(.55,2.6)+3.)*1.25-.12+.25*(h.x-.5);vec3 pc=q<.22?vec3(.75,.05,.02):q<.40?vec3(.95,.42,.03):q<.55?vec3(.88,.82,.66):q<.74?vec3(.02,.38,.42):vec3(.02,.09,.46);pc*=.7+.6*h.y;vC.rgb=mix(vC.rgb,pc,wkOnly*.92);vC2.rgb=mix(vC2.rgb,pc*1.25,wkOnly*.92);}
  vD=c.w;vRow=floor(h.y*3.999);vQ=vec2(s,v);}`;
const KEYS=[];
const keyView=(ctx,k,opts)=>{const slot=((k%3)+3)%3,{kit,w,h}=ctx;let K=KEYS[slot];const id=k+':'+w+'x'+h;if(K&&K.id===id)return K;const tk=Math.min(64.4,(k+1)*P_KEY);
  const s=RUN.deskCam(tk),cam=kit.cam(ctx,{...s,fov:2*Math.atan(Math.tan(s.fov*Math.PI/360)*1.6)*180/Math.PI,noJitter:true});
  const F=kit.target('craft.keyfull',w,h,{depth:true});const c2=Object.create(ctx,{t:{value:tk}});RUN.desk.render(c2,F,cam,{...opts,screen:null}); // cached per key: must not depend on the current screen picture
  const T=kit.target('craft.key'+slot,960,540,{mips:true});kit.state();kit.quad(linProg(kit),{uC:F.tex[0],uD:F.depth,uN:cam.near,uF:cam.far},T);kit.genMips(T);
  return KEYS[slot]={id,T,cam,R:new Float32Array([cam.right[0],cam.right[1],cam.right[2],0,cam.upv[0],cam.upv[1],cam.upv[2],0,-cam.fwd[0],-cam.fwd[1],-cam.fwd[2],0,0,0,0,1])}};
const linProg=kit=>kit.program('craft.lin',null,'in vec2 vUV;out vec4 o;uniform sampler2D uC,uD;uniform float uN,uF;void main(){float d=texture(uD,vUV).r*2.-1.;float z=2.*uN*uF/(uF+uN-d*(uF-uN));o=vec4(min(texture(uC,vUV).rgb,vec3(40.)),min(z,uF*.98));}');
const airTrails=(ctx,cam)=>{const{kit,gl,t}=ctx,a=O.tr,n0=Math.floor(t*24),pose=ctx.pose,mo=RUN.horseModel(t),N=O.src.length,Lg=O.lag;const rows=[];for(let j=0;j<Lg-1;j++)rows.push(lattice(n0-j));
  for(let s=0;s<N;s++){const h0=RUN.Horse.skin(pose,O.src[s]),r=hash(s*3.1),r2=hash(s*7.7+1),pts=[];const reg=RUN.Horse.mesh.reg[O.src[s]*4];
    for(let j=0;j<Lg;j++){const tn=j===0?t:(n0-j+1)/24,age=Math.max(0,t-tn);const p=j===0?[h0[0]+mo[12],h0[1]+mo[13],h0[2]+mo[14]]:rows[j-1][s];const w=tn*5+r*20;pts.push([p[0]+age*2.4,p[1]+age*(.35*r-.05)+Math.sin(w)*.30*age,p[2]+Math.cos(w*1.3)*.35*age])}
    for(let j=0;j<Lg;j++){const p=pts[j],q=pts[Math.min(Lg-1,j+1)],o=pts[Math.max(0,j-1)],d=V.sub(o,q),e=V.sub(cam.eye,p),sd=V.norm(V.cross(d,e)),k=j/(Lg-1);const wd=(.016+.034*r2)*(reg<.5?.6:1)*Math.pow(1-k,.7)*(.4+.6*Math.min(1,k*5));const tn=j===0?t*24:n0-j+1;
      for(let v=0;v<2;v++){const i=(s*Lg+j)*2+v;a.aPos[i*3]=p[0]+sd[0]*wd*(v*2-1);a.aPos[i*3+1]=p[1]+sd[1]*wd*(v*2-1);a.aPos[i*3+2]=p[2]+sd[2]*wd*(v*2-1);a.aUV[i*2]=tn/24;a.aUV[i*2+1]=v;a.aReg[i*4]=reg;a.aReg[i*4+1]=r;a.aReg[i*4+2]=k;a.aReg[i*4+3]=r2}}}
  if(!O.trM)O.trM=kit.mesh({attribs:{aPos:[a.aPos,3],aUV:[a.aUV,2],aReg:[a.aReg,4]},index:O.trI,dynamic:true});else for(const k in a)O.trM.update(k,a[k])};
const TRAIL_VS=`in vec3 aPos;in vec2 aUV;in vec4 aReg;uniform mat4 uVP;out vec2 vU;out vec4 vR;out float vD;void main(){vU=aUV;vR=aReg;gl_Position=uVP*vec4(aPos,1.);vD=gl_Position.w;}`;
const TRAIL_FS=`#include <noise>
#include <craftpal>
in vec2 vU;in vec4 vR;in float vD;layout(location=0)out vec4 o0;layout(location=1)out vec4 o1;uniform sampler2D uOcc,uNow;uniform float uAmt;
void main(){if(vD>textureLod(uNow,gl_FragCoord.xy/vec2(textureSize(uOcc,0)),0.).a+.08)discard;float gd=texelFetch(uOcc,ivec2(gl_FragCoord.xy),0).w;if(gd>0.&&vD>gd+.05)discard;float r=vR.y,k=vR.z;float x=vU.x*6.+r*40.;float cell=floor(x),f=fract(x);float rr=hash21(vec2(cell,r*91.));
  float st=vnoise(vec2(x*1.5,vU.y*9.+r*70.));float dash=smoothstep(.02,.10,f)*(1.-smoothstep(.55+.35*rr,.95,f+.25*(st-.5)));float ed=1.-smoothstep(.6,.98,abs(vU.y*2.-1.)+.3*(st-.5));
  float a=dash*ed*smoothstep(1.,.75,k+.3*rr)*step(rr,uAmt);a=smoothstep(.25,.55,a);if(a<.02)discard;float v=.30+.55*rr+.25*(st-.5);vec3 c=vR.x<.5?coatPaint(v+.15):rr>.80?coatPaint(v):hairPaint(v);c*=.8+.45*st;o0=vec4(c,a);o1=vec4(.55+.6*st,.8,1.,a);}`;
const oilRadius=t=>4.2*Math.pow(lin(55.6,59.6,t),1.5)-.15;
const oil=(ctx,T,cam,opts,cast,front)=>{const{kit,gl,t,w,h}=ctx,model=RUN.horseModel(t),pose=ctx.pose,tq=Math.floor(t*12)/12,asp=w/h;if(!O)buildOil(kit);
  const gen=Math.floor(t/P_KEY),bgOn=t>53.6;const K1=bgOn?keyView(ctx,gen,opts):null,K0=bgOn?keyView(ctx,gen-1,opts):null;
  const D=kit.target('craft.desk',w,h,{depth:true});RUN.desk.render(ctx,D,cam,{...opts,casters:cast});if(front){kit.bind(D);front(D)}if(t<54.5){kit.bind(D);scraps(ctx,cam)}
  const now=kit.target('craft.now',w>>1,h>>1,{mips:true});kit.state();kit.quad(linProg(kit),{uC:D.tex[0],uD:D.depth,uN:cam.near,uF:cam.far},now);kit.genMips(now);
  const G=kit.gbuffer('craft.g',cam,{w,h,pose,model}),shd=kit.shadow('craft.osh',1024,{dir:RUN.DESK_KEY_DIR,center:[model[12]+.1,1.15+model[13],1.15],radius:2.3},vp=>kit.horseDepth(vp,pose,model));
  const Pn=kit.target('craft.paint',w,h,{color:['rgba16f','rgba16f']});kit.bind(Pn,[0,0,0,0]);
  const hc=M.proj(cam.vp,[model[12]+.1,1.25+model[13],1.15]),rad=oilRadius(t),cl=climb(t-.35),keep=ss(60.2,61.6,t);
  const common={uVP:cam.vp,uEye:cam.eye,uBrush:O.brush,uAsp:asp,uT:tq,uRad:rad,uHc:[hc[0]*.5+.5,hc[1]*.5+.5],uKeep:keep,uMonX:RUN.DESK.monitorX,uHz:hc[3],uHx:model[12],uPx:RUN.DESK.paintX};
  // underpainting
  kit.state(false,'alpha');kit.quad(kit.program('craft.under',null,`#include <noise>
#include <color>
#include <craftpal>
#include <shadow>
in vec2 vUV;layout(location=0)out vec4 o0;layout(location=1)out vec4 o1;uniform sampler2D uNow,uG,uB,uSh;uniform mat4 uShM;uniform vec3 uEye,uFw,uRt,uUp;uniform vec2 uTan,uHc;uniform float uAsp,uRad,uClimb,uKeep,uMonX;
void main(){vec4 g=texture(uG,vUV),b=texture(uB,vUV);vec2 nd=vUV*2.-1.;vec3 ray=uFw+uRt*nd.x*uTan.x+uUp*nd.y*uTan.y;
  if(g.w>0.&&g.w<textureLod(uNow,vUV,0.).a+.06&&b.y+.35*(vnoise(b.xyz*5.)-.5)<uClimb){vec3 W=uEye+ray*g.w,E=normalize(uEye-W);float sh=shadowPCF(uSh,uShM*vec4(W+g.xyz*.03,1.),.003,1./1024.);float n=vnoise(b.xyz*vec3(9.,22.,14.));float x=paintValue(g.xyz,E,sh,1.)*.85+.14*(n-.5);if(W.z<1.15-.10&&b.y<1.05)x*=.55;o0=vec4(regionPaint(b.w,x),1.);o1=vec4(.25+.3*n,.4,1.,1.);return;}
  vec2 sa=(vUV-uHc)*vec2(uAsp,1.);float D=length(sa*vec2(.8,1.))+.16*(vnoise(sa*7.)-.5);float a=smoothstep(.0,.16,uRad-.12-D);vec4 c=textureLod(uNow,vUV,3.5);if(uKeep>0.){vec3 W=uEye+ray*textureLod(uNow,vUV,0.).a;if(abs(W.x-uMonX)<.25)a*=1.-uKeep;}
  if(a<.01)discard;float far=smoothstep(28.,60.,textureLod(uNow,vUV,0.).a);o0=vec4(pushPaint(aces(c.rgb),.3+.4*vnoise(vUV*vec2(uAsp,1.)*6.),far),a);o1=vec4(.12+.1*vnoise(vUV*vec2(uAsp,1.)*40.),.3,0.,a);}`),
   {uNow:now.tex[0],uG:G.tex[0],uB:G.tex[1],uSh:shd.tex,uShM:shd.vp,uFw:cam.fwd,uRt:cam.right,uUp:cam.upv,uTan:[cam.tanX,cam.tanY],uClimb:cl,...common});
  // world strokes: two generations, big to small
  if(bgOn){const P=kit.program('craft.bg',BG_VS,STROKE_FS);if(!O.empty)O.empty=gl.createVertexArray();gl.bindVertexArray(O.empty);
    for(const[K,g]of[[K0,gen-1],[K1,gen]]){const age=(tq-g*P_KEY)/P_KEY+.0001;for(const[l,gx,gy]of[[0,54,31],[1,108,61],[2,180,102]]){kit.set(P,{...common,uKR:K.R,uKEye:K.cam.eye,uKTan:[K.cam.tanX,K.cam.tanY],uGrid:[gx,gy],uLay:l,uGen:g%64,uAge:age,uKey:K.T.tex[0],uNow:now.tex[0],uOcc:G.tex[0],uHorse:0,uSoft:1e9});gl.bindVertexArray(O.empty);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,NV,gx*gy)}}
    // bg strokes ran over the horse underpainting: lay the horse down again, solid
  }
  const HU=kit.program('craft.hunder',null,`#include <noise>
#include <craftpal>
#include <shadow>
in vec2 vUV;layout(location=0)out vec4 o0;layout(location=1)out vec4 o1;uniform sampler2D uG,uB,uSh,uNow;uniform mat4 uShM;uniform vec3 uEye,uFw,uRt,uUp;uniform vec2 uTan;uniform float uClimb;
void main(){vec4 g=texture(uG,vUV),b=texture(uB,vUV);if(g.w<=0.||g.w>textureLod(uNow,vUV,0.).a+.06||b.y+.35*(vnoise(b.xyz*5.)-.5)>uClimb)discard;vec2 nd=vUV*2.-1.;vec3 W=uEye+(uFw+uRt*nd.x*uTan.x+uUp*nd.y*uTan.y)*g.w,E=normalize(uEye-W);float sh=shadowPCF(uSh,uShM*vec4(W+g.xyz*.03,1.),.003,1./1024.);float n=vnoise(b.xyz*vec3(9.,22.,14.));float x=paintValue(g.xyz,E,sh,1.)*.85+.14*(n-.5);if(W.z<1.05&&b.y<1.05)x*=.55;o0=vec4(regionPaint(b.w,x),1.);o1=vec4(.25+.3*n,.4,1.,1.);}`);
  kit.state();kit.quad(HU,{uNow:now.tex[0],uG:G.tex[0],uB:G.tex[1],uSh:shd.tex,uShM:shd.vp,uEye:cam.eye,uFw:cam.fwd,uRt:cam.right,uUp:cam.upv,uTan:[cam.tanX,cam.tanY],uClimb:cl});
  kit.state(false,'alpha');const HP=kit.program('craft.hstroke',HORSE_STROKE_VS,STROKE_FS);
  if(t>54.2){airTrails(ctx,cam);kit.set(kit.program('craft.trail',TRAIL_VS,TRAIL_FS),{uVP:cam.vp,uOcc:G.tex[0],uNow:now.tex[0],uAmt:ss(54.2,55.6,t)*(1-.72*ss(60.4,61.6,t))});O.trM.draw()}
  for(const L of O.layers){kit.set(HP,{...common,uTq:tq,uM:model,uBones:pose.bones,uG:G.tex[0],uOcc:G.tex[0],uNow:now.tex[0],uSh:shd.tex,uShM:shd.vp,uClimb:cl,uHorse:1,uSoft:.12,uScr:ss(57.5,61.5,t)*clamp(1.4-(RUN.DESK.monitorX-model[12])/60)});L.mesh.draw(gl.TRIANGLE_STRIP,NV,0,L.n)}
  let raw=D.tex[0];if(t<59){const L=kit.target('craft.raw',w,h,{});lens(ctx,D,L,cam,1-.85*ss(56,58.8,t));raw=L.tex[0]}
  // eye + nostril accents, then light the relief and put it over the photographed desk
  kit.state(true);gl.depthFunc(gl.ALWAYS);kit.quad(kit.program('craft.varnish',null,`#include <noise>
#include <craftpal>
#include <color>
in vec2 vUV;out vec4 o;uniform sampler2D uC,uH,uRaw,uDd,uGd,uB,uG;uniform vec2 uPx,uTan,uNF;uniform vec3 uEye,uFw,uRt,uUp;uniform float uS,uKeep,uMonX;
float H(vec2 d){return texture(uH,vUV+d*uPx).r;}
void main(){float dd=texture(uDd,vUV).r,gd=texture(uGd,vUV).r;vec4 b=texture(uB,vUV);vec4 p=texture(uC,vUV),q=texture(uH,vUV);vec3 raw=texture(uRaw,vUV).rgb;float a=clamp(p.a,0.,1.);bool horse=q.z>.5;gl_FragDepth=horse&&gd<1.?min(gd,dd):dd;if(uKeep>0.&&!horse){float z=2.*uNF.x*uNF.y/(uNF.y+uNF.x-(dd*2.-1.)*(uNF.y-uNF.x));vec2 nd=vUV*2.-1.;vec3 W=uEye+(uFw+uRt*nd.x*uTan.x+uUp*nd.y*uTan.y)*z;if(abs(W.x-uMonX)<.12)a*=1.-smoothstep(.5,.95,uKeep);}
  if(a<.003){o=vec4(raw,1.);return;}vec3 c=p.rgb/max(a,.001);float s=uS;
  vec2 g=vec2(H(vec2(s,0))-H(vec2(-s,0)),H(vec2(0,s))-H(vec2(0,-s)))*1.0+vec2(H(vec2(2.5*s,0))-H(vec2(-2.5*s,0)),H(vec2(0,2.5*s))-H(vec2(0,-2.5*s)))*.5;
  vec2 wv=gl_FragCoord.xy/s;float weave=sin(wv.x*1.55)*sin(wv.y*1.55)*.035*(1.-smoothstep(.2,.6,q.r));g+=weave;
  if(b.w>3.5&&b.w<4.5&&horse){c=vec3(.012,.008,.02);vec4 gn=texture(uG,vUV);c+=vec3(1.,.9,.7)*smoothstep(.80,.93,dot(normalize(gn.xyz),normalize(vec3(-.25,.62,.75))));}
  vec3 n=normalize(vec3(-g*1.7,1.)),l=normalize(vec3(-.62,.62,.42)),hv=normalize(l+vec3(0,0,1));float df=dot(n,l)/l.z;c*=clamp(.42+.58*df,.35,1.75);float wet=q.g;float sp=pow(max(dot(n,hv),0.),48.);
  float flatS=pow(hv.z,48.);c+=vec3(1.,.95,.86)*max(sp-flatS,0.)*.42*wet;vec3 l2=normalize(vec3(.75,-.35,.5)),h2=normalize(l2+vec3(0,0,1));c+=vec3(.30,.50,.80)*max(pow(max(dot(n,h2),0.),30.)-pow(h2.z,30.),0.)*.14*wet;
  o=vec4(mix(raw,toneInv(c),smoothstep(0.,.6,a)),1.);}`),
   {uC:Pn.tex[0],uH:Pn.tex[1],uRaw:raw,uDd:D.depth,uGd:G.depth,uB:G.tex[1],uG:G.tex[0],uPx:[1/w,1/h],uEye:cam.eye,uFw:cam.fwd,uRt:cam.right,uUp:cam.upv,uTan:[cam.tanX,cam.tanY],uNF:[cam.near,cam.far],uS:Math.max(1,h/1080*1.3),uKeep:keep,uMonX:RUN.DESK.monitorX},T);
  gl.depthFunc(gl.LEQUAL);if(t>53&&t<57)splash(ctx,T,cam,now.tex[0],G.tex[0])};
// ================================================================ PAINT SPLASH — merging liquid from closed-form ballistic blobs
const HN=['hhoofL','hhoofR','fhoofL','fhoofR'],landCache=new Map();
const landing=(i,n)=>{const key=i+':'+n;let L=landCache.get(key);if(L)return L;const H=RUN.Horse,ph=n+H.FALLS[HN[i]],t=clock.timeOfPhase(ph),pose=H.pose(ph,{leap:RUN.leap(t),t}),h=pose.hooves.find(h=>h.name===HN[i]),p=(h&&h.pos)||pose.joints[HN[i]];L={t,i,p:[p[0]+RUN.deskX(t),0,p[2]+1.15]};landCache.set(key,L);return L};
const landings=(t0,t1)=>{const o=[];for(let n=Math.floor(clock.phase(t0))-1;n<=clock.phase(t1);n++)for(let i=0;i<4;i++){const L=landing(i,n);if(L.t>=t0&&L.t<=t1)o.push(L)}return o.sort((a,b)=>a.t-b.t)};
const PAINTS=[[.86,.045,.02],[.012,.07,.46],[.01,.42,.44],[.95,.52,.03],[.93,.80,.52],[.62,.02,.16],[.95,.24,.02]];
const G_SPL=12.5,T_SPL=.88;let S=null;
const buildSplash=kit=>{const r=RUN.rng(4242),a0=[],a1=[],a2=[],nz=(x,y)=>RUN.noise1(x*1.7+y*31.7);const colAt=(u,v)=>{const k=(nz(u*1.6,v)*.5+.5)*5.2+1.1*nz(u*5.1,v+3)+9;const A=PAINTS[Math.floor(k)%7],B=PAINTS[(Math.floor(k)+1)%7];return V.mix(A,B,ss(.9,1,k%1))};
  const add=(t,p,v,rad,c,sd)=>{a0.push(...p,t);a1.push(...v,rad);a2.push(...c,sd)};const px=RUN.DESK.paintX;
  const X=t=>RUN.deskX(t);
  // two bow-wave curtains thrown up along the horse's flanks
  for(const sd of[-1,1])for(let i=0;i<64;i++){const te=53.10+.74*i/63,u=i/9,f=.80+.30*nz(u*2.1,sd)+.13*nz(u*6.3,sd+7),env=Math.sin(Math.PI*clamp((i+3)/68))**.5;if(X(te)+.7<px-3.4)continue;
    for(let j=0;j<24;j++){const b=Math.pow((j+.6*r())/23.5,.8),k=(.18+.82*b)*f*env*(sd>0?.80:1.22);add(te+.02*r()+.03*b,[X(te)+.75+.10*r(),.02,1.15+sd*(.20+.05*r())],[(8.2+1.5*nz(u,3))*k,(7.6+1.3*nz(u*3,sd+1))*k,sd*(2.1+.8*nz(u*1.3,9))*k],(.070+.030*r())*(b>.96?1.25:1)*(1.12-.62*b),colAt(u*.9+b*.16+.10*nz(b*6,i),sd*3),r())}}
  // crowns at every hoof that lands in the pool
  for(const L of landings(53.0,54.35)){const q=Math.abs(L.p[0]-px);if(q>3.5)continue;for(let i=0;i<34;i++){const ph=i/34*Math.PI*2,f=.62+.42*Math.abs(nz(i*.45,L.t*3))+.25*r();for(let j=0;j<8;j++){const b=(j+r()*.5)/7,k=(.2+.8*b)*f;add(L.t+.015*r(),[L.p[0]+Math.cos(ph)*.12,.02,L.p[2]+Math.sin(ph)*.12],[(2.4*Math.cos(ph)+3.4)*k,(5.6+.8*r())*k,2.5*Math.sin(ph)*k],(.05+.03*r())*(b>.9?1.4:1),colAt(i/6+b*.2,L.t*5),r())}}
    for(let i=0;i<30;i++){const ph=r()*6.28,s=1.5+3*r();add(L.t+.03*r(),[L.p[0],.03,L.p[2]],[Math.cos(ph)*s*.7+3.6,4+4.6*r(),Math.sin(ph)*s*.8],.022+.035*r()*r(),PAINTS[Math.floor(r()*7)],r())}}
  // low lip that rolls outwards over the pool
  for(let i=0;i<420;i++){const te=53.08+.9*r(),sd=r()<.62?1:-1,o=r();add(te,[X(te)+.6*r(),.03,1.15+sd*(.18+.12*r())],[2.2+4.5*r(),.35+1.5*o*o,sd*(1.3+2.6*r())],.035+.055*r(),colAt(te*4+r()*.3,sd*3),r())}
  // the burst ahead of the chest
  for(const[te,am]of[[53.14,.85],[53.30,1.1],[53.47,1]])for(let i=0;i<46;i++){const ph=(i/45-.5)*2.5,u=i/7+te*9,f=(.74+.20*nz(u*1.9,te)+.10*nz(u*5.3,te+3))*am*(1-.35*Math.exp(-Math.pow((ph-.1)/.35,2)));for(let j=0;j<24;j++){const b=Math.pow((j+.7*r())/23.7,.8),k=(.25+.75*b)*f;add(te+.02*r()+.02*b,[X(te)+.95+.1*Math.cos(ph),.03,1.15+.22*Math.sin(ph)],[(10.5*Math.cos(ph)+1.6)*k,(6.6+1.3*nz(u*2.2,9))*k*(ph>.3?.8:1.15),5.0*Math.sin(ph)*k],(.062+.028*r())*(b>.96?1.25:1)*(1.12-.62*b),colAt(u*.8+b*.2,te*7),r())}}
  // beads flung high, and drips shaken off legs and belly afterwards
  for(let i=0;i<150;i++){const te=53.33+.5*r();add(te,[X(te)+.7,.05,1.15+(r()-.5)*.5],[4+6*r(),5.6+5.0*r(),(r()-.5)*6.5],.02+.05*r()**3,PAINTS[Math.floor(r()*7)],r())}
  for(let i=0;i<170;i++){const te=53.9+1.9*r()*r();add(te,[X(te)-.8+1.5*r(),.45+.75*r(),1.15+(r()-.5)*.5],[5.6+3*r(),.6+3*r(),(r()-.5)*2.6],.016+.028*r(),PAINTS[Math.floor(r()*7)],r())}
  S={n:a0.length/4,mesh:kit.mesh({attribs:{aI0:[new Float32Array(a0),4,1],aI1:[new Float32Array(a1),4,1],aI2:[new Float32Array(a2),4,1]}})}};
const splash=(ctx,T,cam,now,G)=>{const{kit,gl,t,w,h}=ctx;if(!S)buildSplash(kit);const F=kit.target('craft.fluid',w>>1,h>>1,{color:['rgba16f','rgba16f']});kit.bind(F,[0,0,0,0]);kit.state(false,'add');
  kit.set(kit.program('craft.blob',`in vec4 aI0,aI1,aI2;uniform mat4 uVP;uniform float uT,uPy,uAsp;out vec2 vQ;flat out vec3 vC;flat out float vD;flat out float vK;out float vY;
void main(){vY=1.;gl_Position=vec4(2.,2.,2.,1.);vQ=vec2(0.);vC=aI2.rgb;vD=0.;vK=1.;float a=(uT-aI0.w)*${T_SPL.toFixed(3)};if(a<0.||a>1.9)return;float dr=1./(1.+.35*a);vec3 v=aI1.xyz;vec3 P=aI0.xyz+vec3(v.x*a*dr,v.y*a-${(G_SPL/2).toFixed(3)}*a*a,v.z*a*dr);vec3 vel=vec3(v.x*dr,v.y-${G_SPL.toFixed(2)}*a,v.z*dr);if(P.y<-.02)return;
  vec4 c=uVP*vec4(P,1.),c2=uVP*vec4(P+vel*.03,1.);if(c.w<.2||c2.w<.2)return;vec2 d=(c2.xy/c2.w-c.xy/c.w)*vec2(uAsp,1.);float l=length(d);d=l>1e-5?d/l:vec2(0,1);float R=aI1.w*2.05*uPy/c.w*smoothstep(0.,.03,a)*(1.-.30*smoothstep(.2,1.1,a));float st=R+min(l*.45,R*1.0);
  vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;vQ=q;vec2 o=d*q.x*st+vec2(-d.y,d.x)*q.y*R*mix(1.,.85,min(l/R,1.));gl_Position=vec4(c.xy/c.w+o/vec2(uAsp,1.),0.,1.);vD=c.w;vY=P.y+o.y*c.w/uPy+(aI2.w-.5)*.16+.035;}`,
   `in float vY;in vec2 vQ;flat in vec3 vC;flat in float vD;flat in float vK;layout(location=0)out vec4 o0;layout(location=1)out vec4 o1;uniform sampler2D uNow,uG;uniform float uRef;uniform vec4 uYr;
void main(){float r=dot(vQ,vQ);if(r>1.)discard;vec2 u=(gl_FragCoord.xy)/vec2(textureSize(uG,0))*2.;float z=textureLod(uNow,u,0.).a,g=textureLod(uG,u,0.).w;float wy=uYr.x+z*(uYr.y+uYr.z*(u.x*2.-1.)+uYr.w*(u.y*2.-1.));if(vD>z+(wy>.10?.06:1.4))discard;float w=(1.-r);w*=w*smoothstep(-.03,.03,vY);if(g>0.)w*=1.-smoothstep(-.02,.16,vD-g);float cw=w*w*w;cw*=cw*exp(clamp((uRef-vD)*5.,-7.,7.));o0=vec4(vC*cw,cw);o1=vec4(w,vD*w,0.,0.);}`),{uVP:cam.vp,uT:t,uPy:cam.proj[5],uAsp:w/h,uNow:now,uG:G,uYr:[cam.eye[1],cam.fwd[1],cam.right[1]*cam.tanX,cam.upv[1]*cam.tanY],uRef:M.proj(cam.vp,[RUN.deskX(t),.6,1.15])[3]});
  gl.bindVertexArray(S.mesh.vao);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,S.n);
  kit.bind(T);kit.state(false,'premul');kit.quad(kit.program('craft.fluidshade',null,`#include <desklight>
#include <noise>
in vec2 vUV;out vec4 o;uniform sampler2D uF,uW;uniform vec3 uRt,uUp,uFw;uniform float uAsp;uniform vec2 uPx;
float hh(vec2 u){float f=texture(uW,u).r;vec4 c=texture(uF,u);return 1.-exp(-1.0*max(f-.30,0.))+.16*dot(c.rgb/max(c.a,1e-5),vec3(.5,.4,.1));}
void main(){float f=texture(uW,vUV).r;float a=smoothstep(.34,.44,f);if(a<=0.)discard;vec4 c4=texture(uF,vUV);vec3 c=c4.rgb/max(c4.a,1e-6);float l=dot(c,vec3(.3,.5,.2));c=max(mix(vec3(l),c,1.45),0.);
  vec2 e=uPx*2.2;vec2 g=vec2(hh(vUV+vec2(e.x,0))-hh(vUV-vec2(e.x,0)),hh(vUV+vec2(0,e.y))-hh(vUV-vec2(0,e.y)))+.35*vec2(hh(vUV+vec2(e.x,0)*3.)-hh(vUV-vec2(e.x,0)*3.),hh(vUV+vec2(0,e.y)*3.)-hh(vUV-vec2(0,e.y)*3.));
  g.y=min(g.y,.07);vec3 nv=normalize(vec3(-g*3.4,1.));vec3 V=-uFw,n=normalize(uRt*nv.x+uUp*nv.y+V*nv.z),L=DESK_KEY_DIR;float nl=dot(n,L);
  vec3 k=c*(DESK_KEY*.40*max(nl*.75+.25,0.)+deskAmbient(n)*1.3);k+=c*DESK_KEY*.22*exp(-f*1.3);  // thin sheets glow
  vec3 R=reflect(-V,n);float fr=.045+.955*pow(1.-max(dot(n,V),0.),5.);vec3 env=mix(vec3(.05,.05,.07),vec3(.55,.62,.75),smoothstep(.0,.9,R.y))+vec3(5.,4.4,3.6)*smoothstep(.80,.90,dot(R,normalize(vec3(-.35,.75,.55))))+vec3(1.6,2.,2.6)*smoothstep(.86,.93,dot(R,normalize(vec3(.75,.45,.35))));
  k+=env*fr*1.6+DESK_KEY*9.*pow(max(dot(R,L),0.),180.)+vec3(.9,.95,1.)*.5*pow(max(dot(R,normalize(vec3(.1,.55,.83))),0.),40.);o=vec4(k*a,a);}`),{uF:F.tex[0],uW:F.tex[1],uRt:cam.right,uUp:cam.upv,uFw:cam.fwd,uAsp:w/h,uPx:[2/w,2/h]})};
let SC=null;
const buildScraps=kit=>{const r=RUN.rng(909),a0=[],a1=[],a2=[],col=[[.80,.78,.71],[.80,.78,.71],[.02,.13,.34],[.02,.24,.34],[.62,.46,.18]];
  for(const L of landings(46.7,53.3))for(let i=0;i<9;i++){a0.push(L.p[0]-.05+.1*r(),.02,L.p[2]+(r()-.5)*.12,L.t+.10*r());a1.push(3.2+3.6*r(),.9+2.7*r()*r(),(r()-.45)*2.6,.018+.045*r()*r());a2.push(...col[Math.floor(r()*5)],r())}
  SC={n:a0.length/4,mesh:kit.mesh({attribs:{aI0:[new Float32Array(a0),4,1],aI1:[new Float32Array(a1),4,1],aI2:[new Float32Array(a2),4,1]}})}};
const scraps=(ctx,cam)=>{const{kit,gl,t}=ctx;if(t<46.7)return;if(!SC)buildScraps(kit);kit.state(true);kit.set(kit.program('craft.scrap',`in vec4 aI0,aI1,aI2;uniform mat4 uVP;uniform float uT;out vec3 vN,vP;out vec2 vQ;flat out vec4 vC;
void main(){gl_Position=vec4(2.,2.,2.,1.);vN=vec3(0,1,0);vP=vec3(0.);vQ=vec2(0.);vC=aI2;float a=(uT-aI0.w)*.85;if(a<0.||a>3.)return;float k=2.2;vec3 p=aI0.xyz+vec3(aI1.xz,0.).xzy*(1.-exp(-a*k))/k;p.y=aI0.y+aI1.y*(1.-exp(-a*k))/k-1.55*(a-(1.-exp(-a*k))/k);p.xz+=.07*vec2(sin(a*8.+aI2.w*40.),cos(a*7.+aI2.w*70.))*min(a*2.,1.);bool rest=p.y<.012;p.y=max(p.y,.012);
  float g=(rest?0.:1.)*(a*9.+aI2.w*20.),h=aI2.w*31.;vec3 ax=normalize(vec3(sin(h),.35,cos(h)));vec3 u=normalize(cross(ax,vec3(.2,1.,.1))),v=cross(ax,u);vec3 U,N;if(rest){U=vec3(cos(h),0.,sin(h));N=vec3(0,1,0);}else{U=ax;N=u*cos(g)+v*sin(g);}vec3 W=cross(N,U);
  int i=gl_VertexID%3;bool b=gl_VertexID>2;vec2 q=i==0?vec2(-1.,-.8):i==1?vec2(1.,-.6):vec2(.1+.5*sin(h*3.),1.);if(b)q=i==0?vec2(1.,-.6):i==1?vec2(-1.,-.8):vec2(.0,-1.5);vec3 n=b&&!rest?normalize(N+W*.9):N;vec3 o=(U*q.x+W*max(q.y,-.8)+(b&&!rest?N*-.6*(q.y<-1.?1.:0.):vec3(0.)))*aI1.w;vP=p+o;vN=n;vQ=q;gl_Position=uVP*vec4(vP,1.);}`,
  `#include <desklight>
in vec3 vN,vP;in vec2 vQ;flat in vec4 vC;out vec4 o;uniform vec3 uEye;void main(){vec3 E=normalize(uEye-vP),n=normalize(vN);bool f=dot(n,E)>0.;if(!f)n=-n;vec3 a=f?vC.rgb:vec3(.80,.78,.71);vec3 c=a*(DESK_KEY*.318*max(dot(n,DESK_KEY_DIR),0.)+deskAmbient(n)*1.2)+a*DESK_KEY*.12*max(dot(-n,DESK_KEY_DIR),0.);o=vec4(c,1.);}`),{uVP:cam.vp,uT:t,uEye:cam.eye});gl.bindVertexArray(SC.mesh.vao);gl.drawArraysInstanced(gl.TRIANGLES,0,6,SC.n)};
// ---------------------------------------------------------------- scene
const lens=(ctx,src,dst,cam,k)=>RUN.desk.dof(ctx,src,dst,cam,{focus:V.dot(V.sub([RUN.deskX(ctx.t)+.3,1.1,1.15],cam.eye),cam.fwd),ap:.0105*k,max:.015*k});
const sketchLayer=(ctx,cam,model,env)=>{const{kit,t,w,h}=ctx;const S=kit.target('craft.sk',w,h,{depth:true});kit.bind(S,[0,0,0,0]);kit.state(true);
  if(RUN.desk.drawSketchHorse)RUN.desk.drawSketchHorse(ctx,S,cam,model,{env});else RUN.drawStubHorse(ctx,cam,model,[.8,.8,.78]);
  return{S,G:kit.gbuffer('craft.skg',cam,{w,h,pose:ctx.pose,model})}};
const render=(ctx,T,opts={})=>{const{kit,gl,t,w,h}=ctx;if(!C)buildCage();const cam=kit.cam(ctx,RUN.deskCam(t)),model=RUN.horseModel(t),pose=ctx.pose;const hx=model[12];
  const oilOn=t>=T_PAINT-.5,origami=t>T_FOLD-.4&&t<55.4,sketch=t<47.75;
  if(origami)poseCage(kit,pose,t,model);
  const cast=vp=>{if(origami)cageDepth(kit,vp);if(t<47.0||t>54.6)kit.horseDepth(vp,pose,model)};
  const sh=origami?kit.shadow('craft.sh',2048,{dir:RUN.DESK_KEY_DIR,center:[hx+.1,1.15+model[13],1.15],radius:2.2},vp=>cageDepth(kit,vp)):null;
  const drawPaper=()=>{kit.state(true);const P=kit.program('craft.paper',PAPER_VS,PAPER_FS);kit.set(P,{uVP:cam.vp,uEye:cam.eye,uSh:sh.tex,uShM:sh.vp,uClimb:climb(t),uGone:climb(t-.75),uT:t,uEyeP:C.eye});cageMesh.draw()};
  if(opts.screen===undefined&&RUN.pixelScreen&&t>56)opts={...opts,screen:RUN.pixelScreen(ctx,RUN.deskCam(t))};
  if(oilOn){oil(ctx,T,cam,opts,cast,origami?drawPaper:null);return}
  const A=kit.target('craft.hdr',w,h,{depth:true}),env=RUN.desk.render(ctx,A,cam,{...opts,casters:cast});const sk=sketch?sketchLayer(ctx,cam,model,env):null;
  kit.bind(A);
  if(sk){kit.state(true);kit.quad(kit.program('craft.skcomp',null,'in vec2 vUV;out vec4 o;uniform sampler2D uC,uD,uB;uniform float uT;void main(){float d=texture(uD,vUV).r;if(d>=1.)discard;vec4 b=texture(uB,vUV);if(uT>'+T_FOLD.toFixed(3)+'+(1.55-b.x)*.40+.13)discard;gl_FragDepth=d;o=vec4(texture(uC,vUV).rgb,1.);}'),{uC:sk.S.tex[0],uD:sk.S.depth,uB:sk.G.tex[1],uT:t})}
  if(origami)drawPaper();scraps(ctx,cam);
  lens(ctx,A,T,cam,1);
};
RUN.scenes.craft={init(kit){buildCage();buildOil(kit);buildSplash(kit);buildScraps(kit)},render};
RUN._craft={get cage(){return C}};
})();
