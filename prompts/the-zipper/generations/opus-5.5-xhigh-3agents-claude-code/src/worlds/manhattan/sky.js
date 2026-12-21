import * as THREE from 'three';
// Golden-hour sky over Manhattan, computed from scattering, with ray-marched clouds. Everything ends up in textures,
// because this sky is a printed, woven, heavy sheet: the clouds are part of the cloth.
const d2r = Math.PI / 180;
export const SUN_EL = 7 * d2r, SUN_AZ = 118 * d2r; // azimuth from the view axis (-Z) toward the left (-X): the sun stands behind the viewer's left shoulder
export const SUN = [-Math.sin(SUN_AZ) * Math.cos(SUN_EL), Math.sin(SUN_EL), -Math.cos(SUN_AZ) * Math.cos(SUN_EL)];

const ATMO = /* glsl */`
uniform vec3 uSD;
const float RG=6360e3,RT=6460e3; const vec3 BR=vec3(5.802,13.558,33.1)*1e-6,BO=vec3(.650,1.881,.085)*1e-6; const float BM=5.2e-6,BMe=5.8e-6;
float isect(vec3 o,vec3 d,float r){ float b=dot(o,d),c=dot(o,o)-r*r,h=b*b-c; return h<0.?-1.:-b+sqrt(h); }
float isectN(vec3 o,vec3 d,float r){ float b=dot(o,d),c=dot(o,o)-r*r,h=b*b-c; if(h<0.) return -1.; float t=-b-sqrt(h); return t; }
vec3 dens(float h){ return vec3(exp(-h/8000.),exp(-h/1200.),max(0.,1.-abs(h-25000.)/15000.)); }
vec3 ext(vec3 q){ return BR*q.x+BMe*q.y+BO*q.z; }
vec3 trans(vec3 p,vec3 d){ float t=isect(p,d,RT); vec3 od=vec3(0.); for(int i=0;i<14;i++){ float a=(float(i)+.5)/14.; float s=a*a*t; float ds=2.*a*t/14.; od+=dens(max(length(p+d*s)-RG,0.))*ds; } return exp(-ext(od)); }
vec3 skyL(vec3 rd){ vec3 ro=vec3(0.,RG+80.,0.); float tg=isectN(ro,rd,RG); float t=tg>0.?tg:isect(ro,rd,RT); float mu=dot(rd,uSD); float pr=.0596831*(1.+mu*mu); float g=.78; float pm=.1193662*(1.-g*g)*(1.+mu*mu)/((2.+g*g)*pow(1.+g*g-2.*g*mu,1.5)); vec3 T=vec3(1.),L=vec3(0.);
  for(int i=0;i<48;i++){ float a=(float(i)+.5)/48.; float s=a*a*t,ds=2.*a*t/48.; vec3 p=ro+rd*s; float h=max(length(p)-RG,0.); vec3 q=dens(h); vec3 e=ext(q); vec3 st=trans(p,uSD)*(isectN(p,uSD,RG)>0.?0.:1.); vec3 ms=(st*.55+.45*trans(p,normalize(uSD+vec3(0.,.35,0.))))*.11*vec3(1.,1.02,1.08); vec3 S=(BR*q.x*pr+BM*q.y*pm)*st+(BR*q.x+BM*q.y)*ms; vec3 dT=exp(-e*ds); L+=T*S*(1.-dT)/max(e,vec3(1e-9)); T*=dT; } return L; }
`;
const CLOUD = /* glsl */`
uniform sampler2D tSky; uniform vec3 uSunC;
vec3 skyT(vec3 d){ float e=asin(clamp(d.y,-1.,1.))/(.5*PI); float v=.5+.5*sign(e)*sqrt(abs(e)); return textureLod(tSky,vec2(atan(d.x,-d.z)/TAU+.5,v),0.).rgb; }
float pw(vec3 p){ vec4 a=tn(p); float f=a.r*.65+a.b*.35; float w=a.g*.625+tn(p*2.1+.3).g*.25+tn(p*4.3+.7).g*.125; return sat(remap(f,-.3+w*.62,1.)*1.22); } // perlin-worley
// cumulus congestus: hand placed towers and a distant bank. base 1100 m, tops to 6 km; metres
float bil(vec3 q,int n){ float s=0.,a=.5,m=0.; for(int i=0;i<n;i++){ s+=a*tn(q).g; m+=a; q=q*2.03+vec3(1.7,.3,2.9); a*=.5; } return s/m; } // worley fbm: 1 in cell centres
const vec4 CB[11]=vec4[11](vec4(-9.5,-16.,4.2,3.6),vec4(-5.2,-19.5,3.4,2.5),vec4(-15.,-12.5,3.6,2.6),vec4(8.6,-17.,4.6,4.9),vec4(13.6,-14.8,3.9,3.5),vec4(4.3,-21.,3.3,2.1),vec4(19.,-11.,4.,3.),vec4(-22.,-21.,8.,4.2),vec4(24.,-26.,9.,4.6),vec4(1.,-38.,12.,3.4),vec4(-16.,-40.,14.,4.2)); // x,z km, radius km, height km
float cum(vec3 p,bool fine){ float h=p.y-1100.; if(h<0.||h>5600.) return 0.; vec2 q=p.xz*1e-3; h-=520.*sat(tn(vec3(q*.75,6.1)).r*1.5-.45)+170.*tn(vec3(q*3.1,2.7)).g; if(h<0.) return 0.; float e=0.; vec2 wq=q+vec2(gn2(q*.22),gn2(q*.22+7.))*1.6; for(int i=0;i<11;i++){ vec2 d=(wq-CB[i].xy)/CB[i].z; float k=1.-dot(d,d); if(k>0.) e=max(e,CB[i].w*1e3*pow(k,.55)); } if(e<=0.) return 0.; e*=.72+.55*tn(vec3(q*.42,2.3)).r; float pr=1.-h/e; if(pr<-.15) return 0.; vec3 w=p*vec3(1.,1.08,1.); float n=bil(w/1500.,3); float d=pr*.80+(n-.56)*1.75*smoothstep(0.,.22,h/e+.04); if(fine&&d>-.1){ vec3 wp=w/310.+1.2*vec3(tn(w/900.).rb,tn(w/870.+3.).r); d+=(bil(wp,4)-.55)*.60*mix(.6,1.,sat(h/2000.)); } return smoothstep(0.,.16,d)*smoothstep(0.,260.,h-(fine?190.*tn(p/260.).g:60.))*.050; }
// altocumulus ripples at 5400 m
float alt(vec3 p,bool fine){ float h=(p.y-5400.)/620.; if(h<0.||h>1.) return 0.; vec2 q=p.xz*1e-4; float c=smoothstep(.02,.40,gn2(q*vec2(.62,.95)+vec2(9.3,2.2))+.30*gn2(q*2.1+vec2(4.,7.))); if(c<=0.) return 0.; vec2 r=mat2(.82,.57,-.57,.82)*p.xz*1.0e-3; r+=1.5*vec2(gn2(r*.21),gn2(r*.21+9.)); float w=tn(vec3(r.x*.55,r.y*1.9,p.y*.9e-3)).g; float w2=tn(vec3(r.x*2.3,r.y*4.4,p.y*2.2e-3)).g; float d=sat((w*.6+w2*.4-.34)*1.2)*smoothstep(0.,.3,h)*smoothstep(1.,.4,h)*c*c; if(fine&&d>0.) d=sat(d-tn(p*9e-3).g*.10); return d*.0042; }
float hg(float m,float g){ return (1.-g*g)/(4.*PI*pow(1.+g*g-2.*g*m,1.5)); }
vec4 marchC(vec3 rd,float lo,float hi,int kind,int N,float j){ if(rd.y<.012) return vec4(0.,0.,0.,1.); const float Re=6360e3; float b=Re*rd.y; float ta=-b+sqrt(b*b+2.*Re*lo+lo*lo),tb=-b+sqrt(b*b+2.*Re*hi+hi*hi); ta=min(ta,9e4); if(kind==0){ ta=max(ta,9e3); if(ta>tb) return vec4(0.,0.,0.,1.); tb=min(tb,5.2e4); } else tb=min(tb,ta+mix(6e3,2.6e4,smoothstep(.3,.03,rd.y))); float T=1.; vec3 L=vec3(0.); float mu=dot(rd,uSD); vec3 zen=skyT(vec3(0.,1.,0.)),hzn=skyT(normalize(vec3(uSD.x,.2,uSD.z))),amb=zen*.95+hzn*.25; vec3 gnd=uSunC*.014+zen*.10+hzn*.06; float big=(tb-ta)/float(N)*(kind==0?1.35:1.),sml=kind==0?max(55.,big*.24):big; float t=ta+j*big,dist=-1.; bool in_=false;
  for(int i=0;i<N*2;i++){ if(t>tb) break; vec3 p=rd*t; p.y=sqrt(Re*Re+2.*Re*t*rd.y+t*t)-Re; float d=kind==0?cum(p,true):alt(p,true); float ds=in_?sml:big; if(d<=1e-5){ if(in_&&d<=0.&&kind==0&&cum(p,false)<=0.) in_=false; t+=ds; continue; } if(!in_&&kind==0){ in_=true; t-=big-sml*(.5+.5*j); continue; } if(dist<0.) dist=t; float od=0.; float l=kind==0?60.:45.; for(int k=0;k<7;k++){ vec3 s=p+uSD*l*(float(k)+.6); s.xz+=vec2(gn2(vec2(float(k),p.y*.01)))*l*.3; od+=(kind==0?cum(s,k<3):alt(s,false))*l; l*=1.6; }
    vec3 sun=vec3(0.); float A=1.,B=1.,C=1.; for(int o=0;o<4;o++){ sun+=A*exp(-od*B)*(.65*hg(mu,.65*C)+.35*hg(mu,-.25*C)); A*=.60; B*=.40; C*=.55; } float hh=kind==0?sat((p.y-1100.)/3200.):(p.y-5400.)/620.; float pd=1.-.80*exp(-d*150.); float cav=kind==0?sat(d*20.):1.; float ao=kind==0?mix(1.,.45,cav)*mix(.65,1.1,hh):.8; vec3 S=(uSunC*vec3(1.13,.90,.70)*sun*pd*3.0+amb*vec3(1.10,.93,1.02)*ao*.62+gnd*(1.-hh))*d; float dT=exp(-d*ds); L+=T*S*(1.-dT)/d; T*=dT; if(T<.01) break; t+=ds; }
  if(dist<0.) dist=ta; vec3 air=skyT(normalize(vec3(rd.x,max(rd.y,.03),rd.z))); float f=exp(-dist/46000.); return vec4(mix(air*(1.-T),L,f),T); }
vec4 clouds(vec3 rd,float j){ vec4 c=marchC(rd,1100.,6400.,0,200,j); vec4 a=marchC(rd,5400.,6020.,1,24,j); // cirrus
  vec4 ci=vec4(0.,0.,0.,1.); if(rd.y>.02){ vec2 q=rd.xz/(rd.y+.05)*1.25; q=mat2(.6,.8,-.8,.6)*q; vec2 w=vec2(gn2(q*.7),gn2(q*.7+5.))*.8; float s=0.,k=.5; vec2 r=(q+w)*vec2(.9,5.2); for(int i=0;i<6;i++){ s+=k*gn2(r); r=mat2(1.7,.6,-.35,2.1)*r+3.1; k*=.55; } float m=smoothstep(-.1,.7,gn2(q*.55+2.3)+.25); float d=sat(s*1.5+.12)*m*smoothstep(.02,.18,rd.y); d=pow(d,1.35)*.62; vec3 cc=uSunC*.085+skyT(rd)*.35; ci=vec4(cc*d,1.-d); }
  vec4 o; o.rgb=c.rgb+c.a*(a.rgb+a.a*ci.rgb); o.a=c.a*a.a*ci.a; return o; }
`;
// front window of the cloud texture: azimuth +-62 deg, elevation -3..86 deg
export const SKY_GLSL = /* glsl */`
uniform sampler2D uSkyT,uCloF,uCloB;
vec3 clearSky(vec3 d){ float e=asin(clamp(d.y,-1.,1.))/(.5*PI); float v=.5+.5*sign(e)*sqrt(abs(e)); return textureLod(uSkyT,vec2(atan(d.x,-d.z)/TAU+.5,v),0.).rgb; }
vec4 cloudF(vec3 d,vec2 dx,vec2 dy){ float az=atan(d.x,-d.z),e=asin(clamp(d.y,-1.,1.)); vec2 uv=vec2(az/(124.*PI/180.)+.5,(e*180./PI+3.)/89.); return textureGrad(uCloF,uv,dx,dy); }
vec2 cloUV(vec3 d){ return vec2(atan(d.x,-d.z)/(124.*PI/180.)+.5,(asin(clamp(d.y,-1.,1.))*180./PI+3.)/89.); }
vec4 cloudAll(vec3 d){ vec2 uv=cloUV(d); float in_=smoothstep(.5,.46,abs(uv.x-.5)); vec4 b=textureLod(uCloB,vec2(atan(d.x,-d.z)/TAU+.5,sat(asin(clamp(d.y,0.,1.))/(.5*PI))),0.); if(in_>0.) b=mix(b,texture(uCloF,clamp(uv,0.,1.)),in_); return b; }
vec3 skyFull(vec3 d){ vec3 s=clearSky(d); if(d.y>0.){ vec4 c=cloudAll(d); s=s*c.a+c.rgb; } return s; }
`;
export function bakeSky(E, { front = 3072, frontH = 2304 } = {}) {
  const sd = { value: new THREE.Vector3(...SUN) }, E0 = 21;
  const skyT = E.bake2D({ w: 512, h: 512, mips: false, wrap: THREE.ClampToEdgeWrapping, uniforms: { uSD: sd }, glsl: ATMO + `void main(){ float az=(vUv.x-.5)*TAU; float v=vUv.y*2.-1.; float e=sign(v)*v*v*.5*PI; vec3 d=vec3(sin(az)*cos(e),sin(e),-cos(az)*cos(e)); vec3 c; if(d.y>=0.) c=skyL(d)*${E0.toFixed(1)}; else { vec3 h=normalize(vec3(d.x,.004,d.z)); vec3 g=vec3(.11,.12,.14); c=mix(skyL(h)*${E0.toFixed(1)}*.8,g*vec3(1.6,1.35,1.3),smoothstep(0.,-.22,d.y)); } float el=asin(d.y)*180./PI, anti=smoothstep(.35,-.55,dot(normalize(d.xz+1e-5),normalize(uSD.xz))); float l=luma(c); c=mix(c,l*vec3(1.36,.84,.80),.70*exp(-pow((el-5.5)/6.5,2.))*mix(.55,1.,anti)); c=mix(c,l*vec3(1.22,.86,1.0),.38*exp(-pow((el-17.)/10.,2.))); c*=vec3(1.07,.965,1.02); l=luma(c); c=max(mix(vec3(l),c,1.22),vec3(0.)); o=vec4(c,1.); }` });
  // sun colour at the ground from the same atmosphere
  const tr = E.rt(1, 1, { type: THREE.FloatType }); const m = E.makePass(ATMO + `out vec4 o; void main(){ o=vec4(trans(vec3(0.,RG+80.,0.),uSD)*${E0.toFixed(1)},1.); }`, { uSD: sd }); E.pass(m, tr); E.r.setRenderTarget(null); const sun = Array.from(E.readback(tr)).slice(0, 3);
  const U = { tSky: { value: skyT }, uSD: sd, uSunC: { value: new THREE.Vector3(...sun) }, uN3: { value: E.noise3 } };
  // clouds: tiled so that no single submission is long
  const bake = (w, h, dir, jit) => { const t = E.rt(w, h, { mips: true, aniso: 8 }); t.texture.wrapS = THREE.ClampToEdgeWrapping; const mat = E.makePass('uniform vec3 uSD; out vec4 o;\n' + CLOUD + `void main(){ ${dir} vec4 c=clouds(d,ign(gl_FragCoord.xy)); o=vec4(c); }`, U, { name: 'clouds' }); t.texture.generateMipmaps = false; const N = 36; t.scissorTest = true; for (let i = 0; i < N; i++) { if (i === N - 1) t.texture.generateMipmaps = true; t.scissor.set(0, Math.floor(h * i / N), w, Math.ceil(h / N) + 1); E.pass(mat, t); E.gl.flush(); } t.scissorTest = false; return t.texture; };
  const cloF = bake(front, frontH, 'float az=(vUv.x-.5)*124.*PI/180.,e=(vUv.y*89.-3.)*PI/180.; vec3 d=vec3(sin(az)*cos(e),sin(e),-cos(az)*cos(e));'), cloB = bake(1024, 512, 'float az=(vUv.x-.5)*TAU,e=vUv.y*.5*PI; vec3 d=vec3(sin(az)*cos(e),sin(e),-cos(az)*cos(e));');
  return { sun, uniforms: { uSkyT: { value: skyT }, uCloF: { value: cloF }, uCloB: { value: cloB } } };
}
