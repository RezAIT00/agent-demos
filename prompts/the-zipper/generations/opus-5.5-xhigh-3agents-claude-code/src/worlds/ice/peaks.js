import * as THREE from 'three';
import { rng, smooth } from '../../engine/util.js';
import { erode, KMAP } from './erode.js';
export { KMAP };
/* The valley glacier that comes down to the head of the lake: middle line, width, height of its surface. x = distance from the middle / half width, y = 0 at the front .. 1 in the snow basin, z = height, w = 1 on the ice. */
const GLAC = /* glsl */`
vec4 glac(vec2 p){ float u=(-p.y-2700.)/2600.,v=clamp(u,0.,1.); float x0=70.+690.*v+70.*sin(v*7.5)*(1.-v*.4),w=mix(170.,250.,v)+330.*smoothstep(.66,1.,v); float q=(p.x-x0)/w; float y=46.+500.*v+115.*smoothstep(.52,.66,v)+200.*smoothstep(.72,1.,v); return vec4(q,u,y,smoothstep(-.012,.0,u+.010*sin(p.x*.031)+.006*sin(p.x*.083))*smoothstep(1.06,.94,u)); }
/* Light on the range. Seen toward the head of the lake (-z) the moon stands at the side; toward the west shore it would shine straight onto the faces and flatten them, so there it is turned by up to 49 degrees. This is the one liberty taken (law/ice.md). */
vec3 pkSun(vec2 p){ vec2 a=normalize(mix(vec2(.936,.351),vec2(.351,.936),smoothstep(.50,.86,-p.x/max(length(p),1.)))); return normalize(vec3(a.x*.854,.40,a.y*.854)); }
`;
/* The eroded range (16 m cells) is refined on the GPU to 6 m: smooth interpolation, flutes that follow the fall line, broken rock. R = height, G = flutes, B = slope */
export async function heightMap(E) {
  // in the early pass (E.dry) nothing is drawn: it only starts the two shaders, so it must not wait for the range. 800 is the grid of erode.js; the shader text has to be the same both times
  const dry = E.dry, { N, h, c } = dry ? { N: 800, h: null } : await erode(), d = new Float32Array(dry ? 4 : N * N * 4); if (!dry) for (let i = 0; i < N * N; i++) { d[i * 4] = h[i] * 1.42; d[i * 4 + 1] = c[i]; } const src = new THREE.DataTexture(d, dry ? 1 : N, dry ? 1 : N, THREE.RGBAFormat, THREE.FloatType); src.minFilter = src.magFilter = THREE.NearestFilter; src.needsUpdate = true;
  const glsl = /* glsl */`
uniform sampler2D uS; const float KM=${KMAP.toFixed(1)}; const int N=${N};
${GLAC}
vec4 bw(float t){ float t2=t*t,t3=t2*t; return vec4(1.-3.*t+3.*t2-t3,4.-6.*t2+3.*t3,1.+3.*t+3.*t2-3.*t3,t3)/6.; }
vec2 bic(vec2 p){ vec2 g=(p/KM+.5)*float(N)-.5; ivec2 b=ivec2(floor(g)); vec2 f=g-vec2(b); vec4 x=bw(f.x),y=bw(f.y); vec2 s=vec2(0.); for(int j=0;j<4;j++)for(int i=0;i<4;i++) s+=x[i]*y[j]*texelFetch(uS,clamp(b+ivec2(i-1,j-1),ivec2(0),ivec2(N-1)),0).rg; return s; }
vec2 base2(vec2 p){ p+=vec2(gn2(p*.013),gn2(p*.013+9.))*13.+vec2(gn2(p*.031+3.),gn2(p*.031+5.))*5.; return bic(p); }
float base(vec2 p){ return base2(p).x; }
vec3 ero(vec2 p,vec2 dir){ vec2 ip=floor(p),fp=fract(p); vec3 va=vec3(0.); float wt=0.; for(int i=-2;i<=1;i++)for(int j=-2;j<=1;j++){ vec2 o=vec2(i,j); vec2 h=(h22(ip-o)-.5)*.9; vec2 pp=fp+o-h; float d=dot(pp,pp); float w=exp(-d*2.); wt+=w; float m=dot(pp,dir); va+=vec3(cos(m*TAU),-sin(m*TAU)*dir)*w; } return va/wt; }
void main(){ vec2 p=(vUv-.5)*KM; float e=9.; vec2 b0=base2(p); float h=b0.x; vec2 g=vec2(base(p+vec2(e,0.))-base(p-vec2(e,0.)),base(p+vec2(0.,e))-base(p-vec2(0.,e)))/(2.*e);
  float sl=length(g); vec2 dir=vec2(g.y,-g.x)/max(sl,.25)*min(sl,1.)*.95; vec3 a=vec3(0.); float am=.5,f=1.; vec2 q=p*.0075; for(int i=0;i<5;i++){ vec3 k=ero(q*f,dir+a.zy*vec2(1.,-1.)*.40); a+=k*am*vec3(1.,f,f); am*=.52; f*=2.; }
  float m=smoothstep(.25,.95,sl); h+=a.x*(9.+10.*m)*m+(ridge2(p*.011,4)-.25)*16.*m; h+=(5.5*gn2(p*.0063)+2.6*gn2(p*.021)+1.1*gn2(p*.06))*(1.-smoothstep(10.,120.,h))-3.2+.02*max(0.,60.-h);
  vec4 G=glac(p); float gq=abs(G.x),on=G.w*(1.-smoothstep(.80,1.22,gq)); if(G.w>0.){ float gy=G.z+26.*(1.-gq*gq)-9.+5.*gn2(p*.011)+2.2*gn2(p*.034); h=mix(h,gy,on); h+=15.*exp(-pow((gq-1.10)/.085,2.))*G.w*(.6+.6*gn2(p*.009))*(1.-smoothstep(.6,.8,G.y)); } /* ice, and the moraine it has pushed up along its sides */
  o=vec4(h,max(sat(b0.y*1.15),on*.9)+.12*a.x*m,sl,1.); }`;
  const t = E.bake2D({ w: 2048, h: 2048, glsl, uniforms: { uS: { value: src } }, type: THREE.FloatType, wrap: THREE.ClampToEdgeWrapping, aniso: 4 }); src.dispose();
  // second pass: how much of the light and of the sky each place sees, so that whole faces lie in the shadow of their neighbours. B = open sky, A = sun
  const t2 = E.bake2D({ w: 2048, h: 2048, type: THREE.FloatType, wrap: THREE.ClampToEdgeWrapping, aniso: 4, uniforms: { uH: { value: t } }, glsl: /* glsl */`
uniform sampler2D uH; const float KM=${KMAP.toFixed(1)}; ${GLAC} float hh(vec2 q,float l){ return textureLod(uH,q/KM+.5,l).r; }
void main(){ vec2 p=(vUv-.5)*KM; vec3 uL=pkSun(p); vec4 H=textureLod(uH,vUv,0.); float vis=1.,s=14.; for(int i=0;i<26;i++){ vec3 q=vec3(p.x,H.x,p.y)+uL*s; vis=min(vis,smoothstep(-.012,.030,(q.y-hh(q.xz,clamp(log2(s/90.),0.,3.)))/s)); s*=1.235; }
  float op=0.; for(int a=0;a<10;a++){ float an=(float(a)+.3)*.6283; vec2 d=vec2(cos(an),sin(an)); float m=0.; float r=16.; for(int i=0;i<7;i++){ m=max(m,(hh(p+d*r,clamp(log2(r/60.),0.,4.))-H.x)/r); r*=2.05; } op+=1.-m/sqrt(1.+m*m); } o=vec4(H.xy,op/10.,vis); }` });
  t.dispose(); return t2;
}
export const PEAK_GL = /* glsl */`
uniform sampler2D uHt; const float HKM=${KMAP.toFixed(1)};
#define FARK 1.75
vec2 farMap(vec2 p){ p=mat2(-.36,.933,-.933,-.36)*p/FARK; return p; }
vec4 htm(vec2 p,float l){ return textureLod(uHt,p/HKM+.5,l); }
${GLAC}`;
export function peakMesh(W, tex) {
  const grid = (nA, nR, R0, R1, ease) => { const p = new Float32Array((nA + 1) * (nR + 1) * 3), t = new Float32Array((nA + 1) * (nR + 1) * 2), ix = new Uint32Array(nA * nR * 6); let k = 0, o = 0; // finer toward -Z, where the camera looks
    for (let i = 0; i <= nA; i++) { const u = i / nA * 2 - 1, a = Math.PI * (u * (.62 + .38 * u * u)); for (let j = 0; j <= nR; j++, k++) { const v = j / nR, R = R0 + (R1 - R0) * Math.pow(v, ease); p[k * 3] = Math.sin(a) * R; p[k * 3 + 1] = 0; p[k * 3 + 2] = -Math.cos(a) * R; t[k * 2] = u; t[k * 2 + 1] = v; if (i < nA && j < nR) { const q = i * (nR + 1) + j; ix[o++] = q; ix[o++] = q + nR + 1; ix[o++] = q + 1; ix[o++] = q + 1; ix[o++] = q + nR + 1; ix[o++] = q + nR + 2; } } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.BufferAttribute(t, 2)); g.setIndex(new THREE.BufferAttribute(ix, 1)); return g; };
  const mat = far => W.material({ name: far ? 'peaksFar' : 'peaks', shadow: false, defines: far ? { FAR: 1, SUN_MOD: 1 } : { SUN_MOD: 1 }, uniforms: { uHt: { value: tex } }, uniformDecl: PEAK_GL, varyings: ['vec2 vX'],
    vert: far ? `void vert(inout vec3 p,inout vec3 n){ vX=farMap(p.xz); p.y=htm(vX,0.).x*FARK-60.; n=vec3(0.,1.,0.); }` : 'void vert(inout vec3 p,inout vec3 n){ vX=p.xz; p.y=htm(p.xz,0.).x; n=vec3(0.,1.,0.); }',
    common: /* glsl */`
#ifndef VERT
vec3 sunMod(vec3 p,vec3 n){ return vec3(0.); } /* the range brings its own light, see pkSun */
/* one octave of runnels that follow the fall line: along = unit vector along the contour. -1..1, > 0 on the rib */
/* where spruce grows: wide belts, ragged at every size, up to a tree line near 200 m; crests are bare, the wind keeps them so, and higher up avalanches keep lanes open where the mountain drains */ float crest(vec2 p,float y){ vec4 a=htm(p,4.); return smoothstep(-8.,-2.,a.x-y)*mix(1.,smoothstep(.62,.36,a.y),smoothstep(45.,110.,y)); } float wood(vec2 p,float y){ p+=(tn(vec3(p*.019,11.)).rg-.5)*64.; float t=(tn(vec3(p*.0030,2.)).r-.5)*1.1+(tn(vec3(p*.0105,5.)).g-.5)*.62+(tn(vec3(p*.047,8.)).b-.5)*.30; return smoothstep(.02,.17,t+.06-.34*smoothstep(50.,225.,y))*smoothstep(3.,9.,y)*smoothstep(250.,205.,y); }
float runnel(vec2 p,vec2 along){ vec2 ip=floor(p),fp=p-ip; float a=0.,wt=0.; for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){ vec2 o=vec2(i,j),h=h22(ip+o); vec2 pp=fp-o-.15-.7*h; float w=exp(-dot(pp,pp)*2.6); wt+=w; a+=cos(dot(pp,along)*TAU*(.8+.5*h.x)+6.28*h.y)*w; } return a/wt; }
#endif
`,
    surf: /* glsl */`void surf(inout Surf s,vec2 uv){ vec2 p=vX; float e=HKM/2048.; float d=length(s.pos-uCam);
#ifdef FAR
      float sc=FARK; d/=sc;
#else
      float sc=1.;
#endif
      float px=d*length(vec2(uView.z,uStB)),l=clamp(log2(px/e*1.2),0.,4.); float k=e*exp2(l); vec4 H=htm(p,l); vec3 n=normalize(vec3(htm(p-vec2(k,0.),l).x-htm(p+vec2(k,0.),l).x,2.*k,htm(p-vec2(0.,k),l).x-htm(p+vec2(0.,k),l).x));
      if(H.x<-.4) discard; vec3 q=vec3(p.x,H.x,p.y); float n1=tfbm(q*.0085),n2=tfbm(q*.041+3.),n3=tfbm(q*.23+7.)*smoothstep(6.,1.5,px);
      /* the large form decides what is rock and what is snow: slope over 50 m, hollows over 100 and 400 m */ float lb=max(l,2.6),kb=e*exp2(lb); vec2 gb=vec2(htm(p-vec2(kb,0.),lb).x-htm(p+vec2(kb,0.),lb).x,htm(p-vec2(0.,kb),lb).x-htm(p+vec2(0.,kb),lb).x); vec3 nb=normalize(vec3(gb.x,2.*kb,gb.y)); float h3=htm(p,max(l,3.)).x,cv=(h3-H.x)/(e*28.),cw=(htm(p,5.5).x-h3)/(e*110.),slope=mix(nb.y,n.y,.35),coul=sat(H.y);
      vec2 al=normalize(vec2(-gb.y,gb.x)+1e-4); vec2 wq=p+vec2(n1,n2)*14.; float r0=runnel(wq/105.,al)*smoothstep(70.,24.,px),r1=runnel(wq/38.+3.,al)*smoothstep(26.,8.,px),r2=runnel(wq/13.+7.,al)*smoothstep(9.,3.,px); float reg=smoothstep(-.14,.14,tfbm(q*.0034+21.)); /* some walls are ribbed, others are layered, few are both */ r0*=mix(1.15,.35,reg); r1*=mix(1.15,.30,reg); float run=.55*r0+.34*r1+.20*r2;
      /* calm snowfields: wide hollows, gentle faces, everything below the walls */ float calm=smoothstep(.04,.34,tfbm(q*.0016+5.)*.8+1.9*cw+1.2*(nb.y-.66)+.35*smoothstep(330.,90.,q.y)); run*=1.-.95*calm; n2*=1.-.85*calm; n3*=1.-.92*calm;
      /* beds of rock, tilted: every harder bed is a small cliff, every softer one a ledge with snow on it */ float yb=q.y+p.x*.27-p.y*.13+46.*n1+6.*n2+14.*tfbm(q*.0045+9.); float b1=tn(vec3(yb*.030,n1*.4,.3)).r,b2=tn(vec3(yb*.11,n1*.6,4.3)).g; float bed=((b1-.5)*smoothstep(34.,12.,px)+.6*(b2-.5)*smoothstep(11.,4.,px))*2.*mix(.22,1.15,reg);
      float thr=.600-.14*calm+.075*n1*(1.-.6*calm)+.026*n2+.014*n3+.075*run+.030*bed-.30*cv-.55*cw; float w=.012+.010*smoothstep(2.,8.,px); /* out of focus an edge has to be as wide as the gap between two samples of the lens, or it is drawn as a comb */ if(uStB>0.) w=max(w,min(.45*fwidth(slope-thr)*uStB/uView.z,.10)); float rock=smoothstep(thr+w,thr-w,slope); rock*=smoothstep(40.,150.,q.y+40.*n1);
      /* long couloirs: snow lies where the mountain drains, in one line from the crest to the foot */ float cl=smoothstep(.50,.74,coul+.10*n2+.05*n3-.16*sat(.42-nb.y)*2.); rock*=1.-cl;
      vec3 nr=normalize(n+vec3(n2+.7*n3,.2*n1,n3+.5*n2)*.26+vec3(al.x,0.,al.y)*(.40*r0+.34*r1+.28*r2)+vec3(0.,.22*bed,0.)); float lay=b1*.6+b2*.4; vec3 rc=mix(vec3(.020,.020,.024),vec3(.100,.088,.080),sat(.42+n2*.42+(lay-.5)*1.1)); rc=mix(rc,vec3(.15,.100,.072),smoothstep(.10,.5,n1+.3*n3)*.5); rc*=.80+.4*tn(q*.8).a;
      float ledge=smoothstep(.03,.12,bed*.34+.12*n3+.16*n2-run*.32+(slope-.40)*1.2+.3*cv-.12); rock*=1.-.88*ledge; /* snow lies on every ledge the wind leaves alone */
      float sast=tfbm(vec3(q.x*.03,q.y*.02,q.z*.011)); vec3 ns=normalize(mix(n,nb,.35+.40*calm)+(vec3(sast,0.,sast*.4)*.08+vec3(al.x,0.,al.y)*(.13*r0+.07*r1)*smoothstep(.95,.7,slope))*(1.-.80*calm)); s.N=normalize(mix(ns,nr,rock));
      s.albedo=mix(vec3(.84,.87,.92),rc,rock); s.rough=mix(.55,.8,rock); s.ao=.85*sat(1.25*H.z*H.z+.10)*sat(.97-.6*max(cv,0.)+.2*max(-cw,0.)); s.sss=vec3(.10,.14,.2)*(1.-rock);
#ifndef FAR
      vec4 G=glac(p); float gq=abs(G.x); if(G.w>0.&&gq<1.25){ /* the glacier: bare blue ice low down, torn open across the flow, fresh snow in the basin; a dark stripe of rubble where two streams joined */
        float gm=G.w*smoothstep(1.06,.97,gq+.03*n2),v=G.y; float a=v*2600.+95.*G.x*G.x+30.*tfbm(vec3(p*.006,2.)); float fall=smoothstep(.48,.56,v)*smoothstep(.72,.64,v),toe=smoothstep(.10,.0,v); float op=sat(.35+.9*fall+.8*toe-.5*smoothstep(.70,.85,v)+.5*tfbm(vec3(p*.0045,8.)));
        float c1=abs(fract(a/34.+.25*tn(vec3(p*.012,1.)).r)-.5)*2.,c2=abs(fract(a/13.+.5*tn(vec3(p*.03,4.)).g)-.5)*2.; float brk=smoothstep(.34,.60,tn(vec3(p.x*.017+a*.004,a*.026,3.)).r+.25*op-.10); float cr=max(smoothstep(.80-.28*op,.97,c1)*brk,smoothstep(.72,.96,c2)*fall*.8)*smoothstep(16.,5.,px)*smoothstep(.02,.25,op); float bare=sat(smoothstep(.50,.08,v+.12*n1)+.6*fall); vec3 ic=mix(vec3(.80,.85,.91),vec3(.40,.62,.76),bare*(.55+.6*tn(vec3(a*.05,G.x*3.,6.)).r)); float c0=abs(fract(a/71.+.9*tn(vec3(p*.009,6.)).g)-.5)*2.,sr=tn(vec3(G.x*7.,a*.024,9.)).r; cr=max(cr,smoothstep(.56,.90,c0+.5*(sr-.5))*fall*.9); ic=mix(ic,vec3(.86,.90,.94),fall*smoothstep(.5,.75,sr)*.7); /* ogives: below an icefall a glacier carries one dark and one light arc for every year */ ic*=1.-.30*smoothstep(.15,.85,.5+.5*sin(a*.072))*smoothstep(.49,.42,v)*smoothstep(.06,.16,v)*smoothstep(1.,.7,gq); ic=mix(ic,vec3(.030,.115,.185),cr);
        float mor=smoothstep(.045,.0,abs(G.x-.16-.05*sin(v*9.))-.022*(.5+n1))*smoothstep(.62,.40,v)+smoothstep(.86,1.0,gq)*smoothstep(.75,.55,v)*.8; ic=mix(ic,vec3(.085,.078,.074)*(.7+.6*tn(q*.5).r),sat(mor)*.85); s.albedo=mix(s.albedo,ic,gm); s.N=normalize(mix(s.N,normalize(nb+vec3(0.,0.,1.)*(c1-.5)*.34*op*brk+vec3(n2,0.,n3)*.12+vec3(sr-.5,0.,c0-.5)*.9*fall),gm)); s.rough=mix(s.rough,.42,gm); s.sss=mix(s.sss,vec3(.14,.30,.38),gm*(1.-.6*cr)); rock*=1.-gm; s.ao=mix(s.ao,.80*(1.-.55*cr),gm); }
#endif
      if(dot(s.N,s.V)<0.) s.N=normalize(s.N-1.02*dot(s.N,s.V)*s.V);
#ifndef FAR
      if(q.y<300.){ /* spruce on the lower slopes: closed belts that thin out to single trees at their edges. Each tree is an upright cone seen from where the camera is: on a gentle slope a tree hides three to five times its own height of ground behind it */
        float low=(tn(vec3(p*.0030,2.)).r-.5)*1.1; if(low>-.42){ vec2 v2=s.V.xz,vd=normalize(v2+1e-5),sd=vec2(-vd.y,vd.x); float gl=1.-.97*G.w*smoothstep(1.3,1.1,gq),pl=clamp(length(v2)*nb.y/max(dot(nb,s.V),.05),.15,5.);
        float fl=wood(p,q.y)*crest(p,q.y)*gl,nearT=smoothstep(8.,4.,px)*gl; s.albedo=mix(s.albedo,vec3(.030,.042,.046)*(.5+1.*tn(q*.11).b),fl*mix(.88,.80,nearT)); s.sss*=1.-fl; s.ao*=1.-.45*fl; s.rough=mix(s.rough,.9,fl);
        if(nearT>0.&&low>-.30){ int N=int(min(ceil(14.*pl/8.)+1.,10.)); vec3 ta=vec3(0.),nt=vec3(0.,1.,0.),L0=pkSun(p); float tr=0.;
          for(int k=0;k<N;k++){ /* from far to near, so that the trees in front cover those behind */ vec2 ic=floor((p+vd*float(k)*8.)/8.-.5); for(int i=0;i<4;i++){ vec2 o=ic+vec2(i&1,i>>1); vec3 h=h33(vec3(o,41.)); vec2 tb=(o+.5+.8*(h.xy-.5))*8.,r=p-tb; float H0=6.+8.*fract(h.z*13.7),y=-dot(r,vd)/(H0*pl),x=dot(r,sd); if(y<0.||y>1.) continue;
            float w=H0*.20*(1.-y)*(.74+.40*abs(fract(y*6.+h.x*3.)*2.-1.))+.12; float m=smoothstep(w+px*.5,w-px*.5,abs(x)); if(m<.02) continue; vec4 hb=htm(tb,max(l,1.)); if(h.z>.94*wood(tb,hb.x)*crest(tb,hb.x)) continue;
            float sn=clamp(x/w,-1.,1.); vec3 tN=normalize(vec3(sd.x,0.,sd.y)*sn+vec3(vd.x,0.,vd.y)*sqrt(1.-.9*sn*sn)+vec3(0.,.45,0.)); vec3 c=mix(vec3(.010,.017,.015),vec3(.24,.28,.31),sat(.10+.55*h.x*y+.5*smoothstep(.55,1.,y)))*(.30+.70*smoothstep(0.,.7,y)); ta=mix(ta,c,m); nt=mix(nt,tN,m); tr+=m-tr*m; } }
          float tc=tr; tr*=nearT; if(tr>.01){ s.albedo=mix(s.albedo,ta/max(tc,.05),tr); s.N=normalize(mix(s.N,normalize(nt),tr)); s.rough=mix(s.rough,.9,tr); s.ao=mix(s.ao,.8,tr); s.sss*=1.-tr; } } } }
#endif
      /* moonlight from the side; where it does not reach, the deep blue of the night sky; and on every slope that faces them the light of the curtains: a wide green from overhead, and from the piece of sky that stands just above the crest its own colour, magenta where the lower border hangs there */ vec3 L=pkSun(s.pos.xz); float nl=sat(dot(s.N,L)*.96+.04),vis=
#ifdef FAR
      .80;
#else
      H.w;
#endif
      vec3 da=s.albedo/PI; vec3 up=normalize(s.N+vec3(0.,.55,0.)),bk=normalize(vec3(-s.V.x,max(-s.V.y,0.)+.16,-s.V.z)+.22*s.N); vec3 Ga=auroraWide(up,8.)*AURK*(.30+.70*sat(s.N.y))+auroraWide(bk,40.)*3.2*pow(sat(.5+.5*dot(s.N,bk)),2.);
      s.emit+=da*uSunCol*nl*vis*1.12+da*s.ao*((1.-.75*nl*vis)*vec3(.030,.100,.300)*sat(.45+.55*dot(s.N,normalize(vec3(-L.x,.75,-L.z))))+Ga);
      }` });
  W.add({ geometry: grid(760, 64, 6000, 8850, 1), shadow: false, material: mat(true) }); // a second range far behind, seen through the gaps: the same stone, turned and larger
  return W.add({ geometry: grid(1500, 300, 620, 5920, 1.25), shadow: false, material: mat(false) });
}
