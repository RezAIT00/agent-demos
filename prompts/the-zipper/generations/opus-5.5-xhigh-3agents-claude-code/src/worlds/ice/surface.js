import * as THREE from 'three';
/* Lake ice as a clear solid: the view ray is refracted (n = 1.309) and followed 1.3 m down through fracture sheets and frozen-in methane
 * bubbles, absorbed along the way. Map: a 24 m tile baked once. R,G = distance (m) to primary / secondary fracture lines, BA = their dip. */
export const TILE = 24;
export function crackMap(E) {
  return E.bake2D({ w: 2048, h: 2048, type: THREE.HalfFloatType, aniso: 8, glsl: /* glsl */`
const float P=${TILE.toFixed(1)}; vec2 hp(vec2 c,float n,float s){ return h33(vec3(mod(c,n),s)).xy; } float hq(vec2 c,float n,float s){ return h33(vec3(mod(c,n),s)).z; }
float vnp(vec2 p,float n,float s){ vec2 i=floor(p),f=p-i; f=f*f*f*(f*(f*6.-15.)+10.); return mix(mix(hq(i,n,s),hq(i+vec2(1,0),n,s),f.x),mix(hq(i+vec2(0,1),n,s),hq(i+vec2(1,1),n,s),f.x),f.y)*2.-1.; }
float vor(vec2 p,float n,float s){ vec2 i=floor(p),f=p-i; vec2 mg,mr; float md=9.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y),r=g+hp(i+g,n,s)-f; float d=dot(r,r); if(d<md){md=d;mr=r;mg=g;} } md=9.; for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){ vec2 g=mg+vec2(x,y),r=g+hp(i+g,n,s)-f; if(dot(mr-r,mr-r)>1e-5) md=min(md,dot(.5*(mr+r),normalize(r-mr))); } return md; }
void main(){ vec2 u=vUv; vec2 w=vec2(vnp(u*6.,6.,1.),vnp(u*6.,6.,2.))*.030+vec2(vnp(u*17.,17.,3.),vnp(u*17.,17.,4.))*.009+vec2(vnp(u*61.,61.,5.),vnp(u*61.,61.,6.))*.0018; vec2 q=u+w;
  float a=vor(q*5.,5.,7.)/5.*P; float b=vor((q+w*.8)*13.,13.,8.)/13.*P; float c=abs(vnp((u+w*1.5)*4.,4.,9.)+.5*vnp((u+w)*9.,9.,10.))*P*.12; b=min(b+.9*smoothstep(-.1,.35,vnp(u*5.,5.,11.)),c+.02+.8*smoothstep(.0,.4,vnp(u*4.,4.,14.)));
  o=vec4(a,b,vnp(u*5.,5.,12.),vnp(u*5.,5.,13.)); }` });
}
export const ICE_GL = /* glsl */`
#ifndef VERT
// radiance coming up out of the ice for a view ray. p = surface point (xz, undeformed metres), V = toward the viewer in the ice's own frame, E = light inside
vec3 iceBody(vec2 p,vec3 V,vec3 E,vec2 fc,float lod,float fade){ vec3 rd=refract(-V,vec3(0.,1.,0.),1./1.309); float iy=1./max(-rd.y,.2); vec2 sl=rd.xz*iy; vec3 c=vec3(0.); float T=1.; const vec3 K=vec3(1.55,.42,.20); float j=fract(ign(fc)+uJit.y); float prev=0.; const int N=13; float bj=fract(ign(fc.yx+7.)+uJit.x);
  float clus=smoothstep(.50,.66,tn(vec3(p*.17,3.)).r)*fade;
  for(int i=0;i<N;i++){ float a=(float(i)+j)/float(N); float d=1.35*a*(.3+.7*a); float st=1.35/float(N)*(.3+1.4*a); vec2 q=p+sl*d; vec4 k=textureLod(uCrk,q/${TILE.toFixed(1)},lod); q+=k.zw*d*.85; k=textureLod(uCrk,q/${TILE.toFixed(1)},lod); float w=.010+st*.22*length(sl); float fl=.10+.95*smoothstep(.34,.78,tn(vec3(q*3.1,d*5.)).r*.6+tn(vec3(q*9.5,d*9.)).g*.4); float str=.5+.5*tn(vec3(q*27.,d*11.)).b;
    float m1=.35+.95*sat(.5+k.z*1.3),m2=.10+.55*sat(.5+k.w*1.3); float s1=(1.-smoothstep(.0,w,k.x))*smoothstep(m1,m1*.35,d),s2=(1.-smoothstep(.0,w*.8,k.y))*smoothstep(m2,m2*.3,d)*.62; float s=sat((s1+s2)*fl*str*1.5*(.012/w+.35)); vec3 A=exp(-K*d*(1.+iy)); c+=T*s*E*pow(A,vec3(.55))*vec3(.56,.68,.74)*.72; /* old fractures are pale veils, not lamps */ T*=1.-s*.75; }
  // methane that froze in on its way up: flat white discs, one above the other, of very different size, pushed sideways and partly run together
  float Tb=1.; vec3 cb=vec3(0.); for(int l=0;l<8;l++){ float fl=float(l),d=.030+.072*fl*(1.+.11*fl); vec2 q=p+sl*d; vec3 A=exp(-K*d*(1.+iy)); for(int g=0;g<2;g++){ float cs=g==0?1.15:.36; vec2 u=q/cs+float(g)*31.7; vec2 ic=floor(u); vec3 h=h33(vec3(ic,71.+float(g))); if(h.z<1.-(g==0?.46:.36)*clus) continue; vec3 h2=h33(vec3(ic,fl+13.)); if(h2.z>.66) continue;
    float R0=g==0?.026+.30*pow(h.x,2.3):.022+.15*h.x*h.x,R=R0*(.28+.72*h2.x); vec2 o=ic+.5+(h.xy-.5)*(1.-2.*min(R0*1.45+.05,.46))+(h2.xy-.5)*R0*.8; vec2 e=u-o; float an=h2.y*40.; vec2 e2=e-R*.80*vec2(cos(an),sin(an)); float aa=.004+fwidth(u.x)*1.2; float ra=min(length(e),length(e2)+R*(.25+.5*h2.z)); ra+=R*.16*(tn(vec3(u*cs*23.,fl*.37)).r-.5)+R*.09*(tn(vec3(u*cs*71.,fl*.71)).g-.5); float in1=smoothstep(R+aa,R-aa,ra); if(in1<=0.) continue;
    float rim=smoothstep(R*.80,R*.97,ra),pat=tn(vec3(u*cs*17.,fl+3.)).b; float al=in1*(.62+.30*rim)*(.72+.36*pat)*smoothstep(.0,.35,R/max(aa,1e-4)); cb+=Tb*al*E*A*vec3(.80,.90,.95)*(.62+.30*rim+.28*pat); Tb*=1.-al; } if(Tb<.04) break; }
  vec3 deep=E*vec3(.0030,.0135,.0230)+vec3(.0003,.0012,.0026); /* black ice: the water below gives almost nothing back, what one sees is the sky in it */ return cb+Tb*(c+T*deep); }
float snowMask(vec2 p){ p=mat2(.31,.951,-.951,.31)*p; /* the wind blows across the lake: long flat fingers with a clean edge */ p.x+=1.1*gn2(p*.13)+.35*gn2(p*.5+3.); float a=tfbm(vec3(p.x*.23+3.,p.y*.026,1.)),b=tfbm(vec3(p.x*.95,p.y*.085,4.)); float xw=abs(-.951*p.x+.31*p.y); float side=smoothstep(12.,70.,length(p))*.55-.30*smoothstep(26.,7.,xw); float f=a+.42*b+.10*tfbm(vec3(p.x*2.6,p.y*.5,9.))-.30+.42*side; return smoothstep(.20,.245,f)*(.80+.20*smoothstep(.24,.40,f)); }
float sgd(vec2 p,vec2 a,vec2 b){ vec2 e=b-a,q=p-a; return length(q-e*sat(dot(q,e)/dot(e,e))); }
void iceSurf(inout Surf s,vec3 rest,vec3 Vl){ vec2 p=rest.xz; float d=length(s.pos-uCam); float px=d*uView.z; float det=1.-smoothstep(25.,90.,d); float lod=clamp(log2(px*2048./${TILE.toFixed(1)}/max(Vl.y,.12)*.5),0.,9.);
  vec4 k=textureLod(uCrk,p/${TILE.toFixed(1)},lod); float sn=snowMask(p); { float R=length(vec2(p.x,p.y+750.)*vec2(1.,.62)); float fs=smoothstep(330.,1050.,R)*1.15+.75*tfbm(vec3(p.x*.0042+3.,p.y*.0019,2.))+.40*tfbm(vec3(p.x*.021,p.y*.0075,7.))-.42; sn=max(sn,max(smoothstep(.10,.42,fs),smoothstep(430.,760.,length(p)+170.*tfbm(vec3(p.x*.0031,p.y*.0031,5.))))); /* snow drifted against the pressure ridges */ float rd=min(min(sgd(p,vec2(-13.,40.),vec2(-30.,-70.)),sgd(p,vec2(17.,30.),vec2(12.5,-24.))),min(sgd(p,vec2(12.5,-24.),vec2(46.,-86.)),min(sgd(p,vec2(-30.,-70.),vec2(60.,-150.)),sgd(p,vec2(60.,-150.),vec2(210.,-190.))))); if(rd<9.) sn=max(sn,smoothstep(.35,.75,1.15-rd*.30+1.1*tfbm(vec3(p.x*.33,p.y*.12,6.))+.35*tfbm(vec3(p*1.3,2.)))); } vec3 E=irr(vec3(0.,1.,0.))*1.1+uSunCol*.10*s.shadow; vec3 body=d<130.?mix(E*vec3(.011,.029,.043),iceBody(p,Vl,E,gl_FragCoord.xy,lod*.6,smoothstep(46.,14.,d)),smoothstep(130.,50.,d)):E*vec3(.011,.028,.041);
  // the surface itself: open cracks with white lips, scratches, wind-packed dust
  float open=(1.-smoothstep(.004,.020+px*.7,k.x))*(.35+.65*tn(vec3(p*3.,2.)).r); float hair=(1.-smoothstep(.0,.006+px*.6,k.y))*.30; float dust=smoothstep(.48,.85,tn(vec3(p.x*1.6,p.y*.42,1.)).r*.6+tn(vec3(p*7.,2.)).b*.25+tn(vec3(p*31.,2.)).a*.25)*.34*smoothstep(.42,.66,tn(vec3(p.x*.11,p.y*.05,9.)).r); float scr=smoothstep(.62,.9,tn(vec3(p.x*23.+p.y*3.,p.y*1.7,5.)).r)*.10*det;
  float w=sat(max(sn,max(open*.85+hair,dust*.55+scr))); float gr=tn(vec3(p*41.,1.)).a; float hs=sn*.10*(tfbm(vec3(p.x*.9,p.y*.25,2.)))+sn*.012*tn(vec3(p*9.,1.)).r+sn*.004*gr+.0012*tn(vec3(p*3.1,8.)).r-open*.006;
  s.N=bumpN(s.N,s.pos,hs,1.-smoothstep(40.,190.,d)); s.albedo=mix(vec3(.006,.012,.016),vec3(.80,.85,.91),w); s.rough=mix(.032+.14*dust,.62,smoothstep(.15,.7,w)); s.spec=.018; s.emit+=body*(1.-sat(w*1.15)); s.sss=vec3(.10,.14,.18)*w; s.ao=1.; gIceClear=1.-sat(w*1.4); }
#endif
`;
export const ICE_MIRROR = /* glsl */`float gIceClear;
#ifndef VERT
vec3 mirrorSpec(Surf s,vec3 es,vec3 F){ if(uMirP.x<.5||gIceClear<.02) return es; vec2 uv=gl_FragCoord.xy*uMirP.yz+s.N.xz*vec2(.35,.5); uv.y-=6.*uMirP.z*smoothstep(50.,170.,length(s.pos-uCam)); /* the image is half size and blurred: along the far shore it would mix in the emptiness beyond the waterline, a dark line */ float r=s.rough; vec3 m=textureLod(uMir,uv,1.+r*9.).rgb; return mix(es,m*(F*1.42+.012),gIceClear*smoothstep(.35,.0,abs(1.-s.N.y)*4.)); }
#endif
`;
