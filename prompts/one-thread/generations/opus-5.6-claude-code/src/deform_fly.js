// How the thread travels between two shapes. ph: 0 = just pulled off the old shape, 1 = drawn tight on the new one.
// Neighbouring points always have neighbouring ph, and wherever two kinds of flight meet along the thread they are
// blended over a few thousand points, so at any instant this is one continuous strand.
const GLSL_FLY = `
uniform vec4 uW; // loops, spin, colour change start, end
struct FL{vec3 q;float ea,eb,gl;vec3 ca,cb;};   // where the loose thread is; how far the stitch is pulled out / drawn in; glow; colours
float vnp(float x){float i=floor(x),f=smoothstep(.70,1.,fract(x));return mix(h11(i),h11(i+1.),f);} // noise with plateaus: neighbours move together, as a hank
float hump(float ph){return sin(PI*pow(clamp(ph,0.,1.),.8));}
// centre of the group a point belongs to on the new shape (the middle of a balloon)
vec3 ctrB(int i){ivec2 q=tc(i);float pw=texelFetch(uPB,q,0).w;float mz=texelFetch(uMB,q,0).z;int gi=int(floor(pw)),g0=gi&1023,g1=(gi>>10)&1023;float w=(floor(mz*255.+.5)*16.+fract(pw)*16.)/4095.;
  vec4 e=vec4(texelFetch(uGB,ivec2(3,g0),0).xyz,1.),f=vec4(texelFetch(uGB,ivec2(3,g1),0).xyz,1.);vec3 a=vec3(dot(texelFetch(uGB,ivec2(0,g0),0),e),dot(texelFetch(uGB,ivec2(1,g0),0),e),dot(texelFetch(uGB,ivec2(2,g0),0),e)),b=vec3(dot(texelFetch(uGB,ivec2(0,g1),0),f),dot(texelFetch(uGB,ivec2(1,g1),0),f),dot(texelFetch(uGB,ivec2(2,g1),0),f));return(uSB*vec4(mix(a,b,w),1.)).xyz;}
// a carpet of loops that rolls over the ground from the old place to the new one
FL roll(int i,float fi,float ph,float t,int sa,int sb,float R0,float lift){FL o;vec3 as=As(i,sa),bs=Bs(i,sb),d=bs-as;d.y=0.;float dl=length(d);vec3 dir=d/max(dl,1e-3);float s=ph*ph*(3.-2.*ph);o.q=mix(as,bs,s);
  float R=R0*(.7+.5*vnp(fi*.00005))*hump(ph),th=fi*.0098-t*22.;o.q+=dir*cos(th)*R+vec3(0,1,0)*(R*1.02+sin(th)*R);o.q.y+=lift*sin(PI*ph)*vnp(fi*.00004+3.);o.ea=smoothstep(0.,.14,ph);o.eb=1.-smoothstep(.78,1.,ph);o.gl=0.;return o;}

// 1. peacock -> tiger: off the fan in one great spiral, through the eye of the lens, wound on nose first (or laid out as meadow)
FL f1(int i,float fi,float ph,float t,bool md){FL o;vec3 U,V;vec3 as=As(i,1100),bs=md?Bs(i,1400):Bs(i,330);vec4 k=bsp(ph,10),k2=bsp(ph+.012,10);vec3 tg=normalize(k2.xyz-k.xyz+1e-6);frame(tg,U,V);
  float th=TAU*(uW.x*ph-uW.y*t),R=k.w*(1.+.10*sin(ph*31.+t*3.)+.07*sin(ph*83.-t*5.));o.q=k.xyz+(U*cos(th)+V*sin(th))*R;float c2=fi*.010;o.q+=(U*cos(c2)+tg*sin(c2))*.030*smoothstep(.0,.2,ph)*smoothstep(.46,.36,ph);
  if(md)o.q.y+=3.2*smoothstep(uF[0].x-250000.,uF[0].x-150000.,fi)*smoothstep(.22,.42,ph)*smoothstep(.98,.72,ph);
  float w0=1.-smoothstep(.0,.26,ph),w1=md?smoothstep(.52,.95,ph):smoothstep(.70,1.,ph);vec3 s0=as+vec3(.9,.15,0.)*smoothstep(0.,.26,ph)*2.;o.q=mix(o.q,s0,w0);
  float t2=fi*.0098-t*20.;vec3 bc=md?bs+vec3(cos(t2)*.5,1.+sin(t2),sin(t2*.5)*.4)*.24*(1.-w1*w1):bs+(vec3(cos(th),sin(th),0.)*.55+vec3(0,.25,0))*(1.-w1);o.q=mix(o.q,bc,w1);if(md)o.q.y+=1.5*smoothstep(900000.,930000.,fi)*smoothstep(1000000.,970000.,fi)*smoothstep(.55,.70,ph)*smoothstep(.96,.78,ph);o.ea=smoothstep(0.,.07,ph);o.eb=1.-(md?smoothstep(.82,1.,ph):smoothstep(.93,1.,ph));o.gl=0.;return o;}

// 2. tiger -> water: its windings go slack, slip off as hanks of hoops, fall, and open out as rings on the rising surface
FL f2(int i,float fi,float ph,float t,float t0,S a,vec3 ca,vec3 cb){FL w;vec3 as=As(i,47),bs=Bs(i,300),o=a.p-as;float tau=t-t0,c0=fi/2300.,n1=vnp(c0),n2=vnp(c0+400.),n3=vnp(c0*.5+900.),n4=vn1(fi*.0021);
  o=mix(o,As(i,5)-as,smoothstep(0.,.12,tau));float gr=1.+(.9+3.4*n1*n1+.5*n4)*smoothstep(0.,.5,tau),tu=(n2-.5)*4.4*tau;float ct=cos(tu),st=sin(tu);o=vec3(o.x*ct-o.y*st,o.x*st+o.y*ct,o.z);tu*=.8;o.yz=mat2(cos(tu),sin(tu),-sin(tu),cos(tu))*o.yz;
  vec3 c=as+vec3((n3-.5)*3.4*tau,(1.8*n2+.6)*tau-3.6*tau*tau,-(5.+2.4*n1)*tau);float sf=uF[0].z,h=c.y-sf,hit=smoothstep(.45,-.10,h),dp=max(0.,-h),R=length(o)*gr;vec2 fl=vec2(cos(fi*.0300),sin(fi*.0300))*min(.24+.55*n1+dp*.55,1.9);vec3 q0=c+o*gr;vec2 x=c.xz+fl;
  vec3 q1=vec3(x.x,sf+.07*sin(length(fl)*9.-t*13.)+.10*sin(x.x*1.7+t*3.)*sin(x.y*1.3-t*2.),x.y);w.q=mix(q0,q1,hit);w.q=mix(w.q,vec3(mix(w.q.x,bs.x,.8),sf+.12*sin(bs.x*1.7+t*3.)*sin(bs.z*1.3-t*2.)+.05*n4,mix(w.q.z,bs.z,.8)),smoothstep(.45,.75,ph)*hit);w.q=mix(w.q,bs,smoothstep(.66,1.,ph));
  w.ea=smoothstep(0.,.03,ph);w.eb=1.-smoothstep(.86,1.,ph);w.ca=mix(ca,mix(vec3(.05,.55,.95),vec3(.35,1.,.90),n4),hit*.9);w.cb=cb;w.gl=.42*hit*smoothstep(1.,.8,ph);return w;}

// 3. sea -> balloons: gathered into a twisting column over the water, run up it, and flared out into the gores of a balloon
FL f3(int i,float fi,float ph,float t,S b){FL w;vec3 as=As(i,500),c=ctrB(i),o=b.p-c;float lv=uF[0].y,isM=smoothstep(uF[0].z+3000.,uF[0].z-3000.,fi),n4=vn1(fi*.0013);float g=smoothstep(.0,.42,ph),u=smoothstep(.22,.96,ph),fr=smoothstep(.55,1.,ph);
  vec3 bs=vec3(c.x,mix(lv,as.y+.4,isM),c.z);float R=(.16+.55*hump(ph)*(1.-u))*(.7+.6*n4),th=fi*.0112+t*7.*(1.-fr);vec3 lp=vec3(cos(th),.35*sin(th*.5),sin(th))*R;vec3 g0=mix(as,bs,g);g0.y+=sin(PI*g)*.45;vec3 tw=vec3(cos(u*9.+t*5.+c.x),0.,sin(u*9.+t*5.+c.x))*.16*(1.-fr);
  vec3 up=vec3(c.x,mix(bs.y,c.y+o.y*fr-(1.-fr)*1.1,u),c.z)+tw;float sp=(1.-fr)*3.4,cs=cos(sp),sn=sin(sp);vec3 fo=vec3(o.x*cs-o.z*sn,0.,o.x*sn+o.z*cs)*fr*(1.+.25*sin(PI*fr));w.q=mix(g0+lp,up+lp*(1.-fr)+fo,smoothstep(.20,.60,ph));w.ea=smoothstep(0.,.12,ph);w.eb=1.-smoothstep(.93,1.,ph);w.gl=0.;return w;}

// 4. balloons -> city: the thread is strung up and down like a harp, one colour to a string, strummed, then let down as walls and streets
FL f4(int i,float fi,float ph,float t,S b){FL w;const float LS=1500.,NC=26.;float ln=fi/LS,id=floor(ln),f=ln-id,cl=floor(id/NC),cn=floor((id+1.)/NC),fm=cn>cl+.5?.45:.88,mv=smoothstep(fm,1.,f);int c0=min(int((cl+.5)*NC*LS),NP-1),c1=min(int((cn+.5)*NC*LS),NP-1);vec3 a0=As(c0,900),a1=As(c1,900),b0=Bs(c0,300),b1=Bs(c1,300);vec3 as=mix(a0,a1,mv),bs=mix(b0,b1,mv);
  float s=smoothstep(.05,.62,ph),e=mod(id,2.)<.5?1.:-1.,z=e*(1.-2.*clamp(f/fm,0.,1.)),y0=z*uF[0].y;float an0=id*2.39996,an1=(id+1.)*2.39996,ang=mix(an0,an1,mv)+y0*1.1;float rr=.042*(.6+.4*mod(id,3.)*.5);vec2 jt=mix(vec2(h11(cl*.73),h11(cl*1.31+7.)),vec2(h11(cn*.73),h11(cn*1.31+7.)),mv)-.5;
  vec2 xz=mix(as.xz,bs.xz,s)+jt*vec2(1.4,1.8)*sin(PI*min(ph*1.2,1.));vec2 dx=xz-uF[7].xz;xz.x+=(dx.x<0.?-1.:1.)*.75*exp(-dx.x*dx.x*1.6)*smoothstep(7.,2.,abs(dx.y))*smoothstep(0.,.55,abs(dx.x));float gH=smoothstep(.0,.34,ph),dn=smoothstep(.64,.99,ph);float H=mix(.6,uF[0].y,gH),yc=mix(as.y,uF[0].x,gH);
  float nd=cos(z*PI*.5),am=0.;for(int k=0;k<4;k++){float ts=17.75+float(k)*.25+(xz.x+7.)*.012;float dt=t-ts;am+=dt>0.?exp(-dt*5.5)*smoothstep(0.,.03,dt):0.;}
  float w1=52.+22.*h11(cl*2.7);vec3 q=vec3(xz.x+cos(ang)*rr,yc+z*H,xz.y+sin(ang)*rr);q.x+=min(am,1.3)*gH*(.085*nd*sin(t*w1+cl)+.03*sin(z*PI)*sin(t*w1*2.+cl*2.));q.z+=min(am,1.3)*gH*.04*nd*cos(t*w1*.9+cl);w.q=mix(q,bs,dn*dn*.5);w.ea=smoothstep(0.,.26,ph);w.eb=1.-smoothstep(.70,1.,ph);w.gl=.13*gH*(1.-dn);
  vec3 hu=.55+.5*cos(TAU*(h11(cl*3.1)+vec3(0.,.33,.67))),hv=.55+.5*cos(TAU*(h11(cn*3.1)+vec3(0.,.33,.67)));w.ca=mix(hu*hu,hv*hv,mv);w.ca=mix(w.ca,texelFetch(uCA,tc(c0),0).rgb,.25*(1.-mv));return w;}

// 5. city -> all the other feathers: runs off the roofs as ropes, out across the fan, and each rope flares open into the next feather
FL f5(int i,float fi,float ph,float t,S a,S b){FL w;float hz=smoothstep(uHero.x-60.,uHero.x+240.,fi)*smoothstep(uHero.y+60.,uHero.y-240.,fi);if(hz>=1.){w.q=mix(a.p,b.p,ph);w.ea=0.;w.eb=0.;w.gl=0.;w.ea=1.;w.eb=1.;return w;} // the feather that carries the city stays as it is
  vec3 as=As(i,300),bs=Bs(i,420);float s=smoothstep(.04,.72,ph),fr=smoothstep(.40,1.,ph),d=length(bs-as);w.q=mix(as,bs,s);vec3 dv=(bs-as)/max(d,1e-4),sd=cross(uF[1].xyz,dv);float hk=vnp(fi*.00022);w.q+=uF[1].xyz*sin(PI*s)*(.14*d+.03)*(.5+hk)+sd*sin(PI*s)*d*.16*(hk*2.-1.);
  float R=(.008+.028*min(d,1.)*vnp(fi*.0002))*sin(PI*min(ph*1.25,1.)),th=fi*uW.x+t*uW.y;w.q+=(sd*cos(th)+uF[1].xyz*sin(th)+dv*.3*sin(th))*R;float sp=(1.-fr)*2.2,cs=cos(sp),sn=sin(sp);vec3 o=b.p-bs,nn=uF[1].xyz;o=o*cs+cross(nn,o)*sn+nn*dot(nn,o)*(1.-cs);w.q+=o*fr*(1.+.35*sin(PI*fr));
  w.ea=smoothstep(0.,.10,ph);w.eb=1.-smoothstep(.93,1.,ph);w.gl=0.;w.q=mix(w.q,mix(a.p,b.p,ph),hz);return w;}

FL blendF(FL a,FL b,float k){FL o;o.q=mix(a.q,b.q,k);o.ea=mix(a.ea,b.ea,k);o.eb=mix(a.eb,b.eb,k);o.gl=mix(a.gl,b.gl,k);o.ca=mix(a.ca,b.ca,k);o.cb=mix(a.cb,b.cb,k);return o;}
void fly(int i,float ph,float t,vec2 T,S a,S b,vec4 ca,vec4 cb,out vec3 p,out vec3 n,out vec3 col,out float r,out float u,out float fl,out float gl){
  float fi=float(i),ra=ca.a*255./64.*uSAr*heroR(uKA,i),rb=cb.a*255./64.*uSBr*heroR(uKB,i);FL o,o2;const float W=2500.;
  if(uFly==1){float k1=smoothstep(uF[0].y-W,uF[0].y+W,fi),k2=smoothstep(uF[0].x-W,uF[0].x+W,fi);if(k2<=0.){if(k1<1.){o=f1(i,fi,ph,t,false);o.ca=ca.rgb;o.cb=cb.rgb;}if(k1>0.){o2=f1(i,fi,ph,t,true);o2.ca=ca.rgb;o2.cb=cb.rgb;if(k1<1.)o=blendF(o,o2,k1);else o=o2;}}else{o2=roll(i,fi,ph,t,420,1500,.24,.25);o2.ca=ca.rgb;o2.cb=cb.rgb;if(k2<1.){o=f1(i,fi,ph,t,true);o.ca=ca.rgb;o.cb=cb.rgb;o=blendF(o,o2,k2);}else o=o2;}}
  else if(uFly==2){float k=smoothstep(uF[0].y-W,uF[0].y+W,fi);if(k<1.)o=f2(i,fi,ph,t,T.x,a,ca.rgb,cb.rgb);if(k>0.){o2=roll(i,fi,ph,t,1200,1200,.24,0.);o2.ca=ca.rgb;o2.cb=cb.rgb;o2.q.y*=mix(.10,1.,smoothstep(.5,2.8,length(o2.q.xz-uF[1].xy)));if(k<1.)o=blendF(o,o2,k);else o=o2;}}
  else if(uFly==3){float k=smoothstep(uF[0].x-W,uF[0].x+W,fi);if(k<1.){o=f3(i,fi,ph,t,b);o.ca=ca.rgb;o.cb=cb.rgb;}if(k>0.){o2=roll(i,fi,ph,t,900,900,.30,.6);o2.ca=ca.rgb;o2.cb=cb.rgb;if(k<1.)o=blendF(o,o2,k);else o=o2;}}
  else if(uFly==4){o=f4(i,fi,ph,t,b);o.cb=cb.rgb;}
  else{o=f5(i,fi,ph,t,a,b);o.ca=ca.rgb;o.cb=cb.rgb;}
  p=mix(mix(a.p,o.q,o.ea),b.p,1.-o.eb);n=normalize(mix(a.n,b.n,smoothstep(.3,.7,ph))+1e-5);float m=smoothstep(uW.z,uW.w,ph);col=mix(uFly==4?mix(ca.rgb,o.ca,o.ea):o.ca,o.cb,m);r=exp(mix(log(ra),log(rb),rb>ra*8.?smoothstep(.90,1.,ph):smoothstep(.1,.9,ph)));u=fi*.02;fl=min(o.ea,o.eb);gl=o.gl;
  if(uF[7].w>0.){vec3 d=p-uF[7].xyz;float l=length(d),r0=uF[7].w,k=max(0.,1.-l/r0);p+=d/max(l,r0*.25)*r0*.55*k*k*fl;}} // loose thread is brushed aside by the lens
`;
