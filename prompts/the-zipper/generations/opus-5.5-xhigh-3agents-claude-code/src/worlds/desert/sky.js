// Sunset sky of world 2: Rayleigh violet above, dust gold around the sun, the rose belt and the earth's blue shadow opposite, high cirrus.
export const DESERT_SUN = [-.66, .150, -.74];
export const bakeCirrus = E => E.bake2D({ w: 2048, aniso: 8, glsl: `
float pn(vec2 p,float n,float s){ vec2 i=floor(p),f=p-i; vec2 u=f*f*f*(f*(f*6.-15.)+10.); float r=0.; for(int y=0;y<2;y++)for(int x=0;x<2;x++){ vec2 g=vec2(x,y); vec2 h=h22(mod(i+g,n)+s*17.)*2.-1.; r+=dot(h,f-g)*(x==0?1.-u.x:u.x)*(y==0?1.-u.y:u.y); } return r*1.4; }
float fb(vec2 u,float n,int o,float s,float gain){ float a=.5,r=0.; for(int i=0;i<o;i++){ r+=a*pn(u*n,n,s+float(i)); n*=2.; a*=gain; } return r; }
void main(){ vec2 u=vUv; vec2 w=vec2(fb(u,3.,4,1.,.5),fb(u,3.,4,9.,.5)); vec2 v=u+w*.10; 
 // fallstreaks: hooks stretched along the jet, combed by finer and finer filaments
 vec2 c=v+vec2(fb(v,6.,3,21.,.5)*.05,0.); float body=fb(c,4.,5,3.,.55); float fil=0.,a=.5; float n=8.; for(int i=0;i<5;i++){ vec2 q=c+vec2(0.,fb(c,n*.5,2,40.+float(i),.5)*.35/n); fil+=a*pn(vec2(q.x*n*.5,q.y*n*4.),0.+n*4.,50.+float(i)); n*=2.; a*=.62; }
 float d=smoothstep(-.05,.62,body*1.25+fil*.55); float d2=smoothstep(.02,.55,fb(u+w*.05,5.,6,70.,.55)+.12*fb(u,40.,3,80.,.5)); o=vec4(d,d2,fil*.5+.5,1.); }` });
export const GL_DSKY = `
uniform sampler2D tCir;
vec3 skyBase(vec3 d){ float h=max(d.y,0.); vec2 a=normalize(d.xz+1e-5),b=normalize(uSunDir.xz); float k=dot(a,b)*.5+.5; float k2=k*k;
  vec3 zen=vec3(.075,.150,.66), mid=mix(vec3(.27,.23,.80),vec3(.74,.36,.66),k2), low=mix(vec3(.74,.36,.62),vec3(2.35,.86,.34),k2); vec3 hor=mix(vec3(.30,.32,.70),vec3(3.3,1.45,.44),k2*k);
  vec3 c=mix(mid,zen,1.-exp(-h*2.1)); c=mix(low,c,1.-exp(-h*6.5)); c=mix(hor,c,1.-exp(-h*(13.+10.*(1.-k)))); float m=max(dot(d,uSunDir),0.); c+=vec3(3.2,1.35,.38)*(pow(m,10.)*.10+pow(m,60.)*.30+pow(m,700.)*1.6); return c; }
vec3 sky(vec3 d){ vec3 c=skyBase(d); if(d.y<0.) return mix(c,vec3(.62,.30,.20)*(.7+.5*max(dot(d,vec3(uSunDir.x,0.,uSunDir.z)),0.)),smoothstep(0.,-.06,d.y));
  vec2 q=d.xz/(d.y+.10); mat2 R=mat2(.80,.60,-.60,.80); vec2 u=R*q*.115+vec2(.31,.12)+uTime*.0006; vec4 t=texture(tCir,u), t2=texture(tCir,u*vec2(.47,.61)+.4); float m=max(dot(d,uSunDir),0.); vec2 a=normalize(d.xz+1e-5); float k=dot(a,normalize(uSunDir.xz))*.5+.5; float f=smoothstep(.015,.13,d.y);
  float dn=sat(t.r*1.15*smoothstep(.04,.42,t2.r)+t.g*.30*smoothstep(.2,.7,t2.g)); vec3 lit=mix(mix(vec3(1.35,.52,.62),vec3(3.6,1.55,.62),k*k),vec3(1.5,.62,.86),smoothstep(.15,.75,d.y)); lit*=.80+.5*t.b+1.4*pow(m,12.); c=mix(c,lit*1.15,dn*f*.88);
  float s=length(d-normalize(vec3(-.66,.150,-.74))); c+=vec3(60.,32.,11.)*smoothstep(.0112,.0094,s); return c; }
`;
export const DESERT_ENV = `vec3 envSky(vec3 d){ vec3 c=skyBase(vec3(d.x,max(d.y,0.),d.z)); vec3 g=vec3(.34,.185,.150)*(.75+.5*max(dot(d,vec3(uSunDir.x,0.,uSunDir.z)),0.)); return mix(g,c*vec3(.92,1.04,1.22),smoothstep(-.10,.05,d.y)); }`;
export const DESERT_AIR = `void air(vec3 ro,vec3 rd,float d,out vec3 T,out vec3 I){ float od=airOD(ro,rd,d,-20.,75.)*.00060+d*.000055; T=exp(-od*vec3(.85,1.,1.18)); vec3 q=normalize(vec3(rd.x,max(rd.y,.0)+.035,rd.z)); I=skyBase(q)*vec3(.80,.78,.86)*(1.-T); }`;
