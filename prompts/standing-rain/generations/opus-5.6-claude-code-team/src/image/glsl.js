// Shared GLSL for every Image pass and effect.
export const MAXL = 20;
export const NOISE = /* glsl */`
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h12(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 h22(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
vec3 h33(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
float h13(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float vn2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h12(i),h12(i+vec2(1,0)),f.x),mix(h12(i+vec2(0,1)),h12(i+vec2(1,1)),f.x),f.y);}
float vn3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h13(i),h13(i+vec3(1,0,0)),f.x),mix(h13(i+vec3(0,1,0)),h13(i+vec3(1,1,0)),f.x),f.y),mix(mix(h13(i+vec3(0,0,1)),h13(i+vec3(1,0,1)),f.x),mix(h13(i+vec3(0,1,1)),h13(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm2(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn2(p);p=p*2.03+17.1;a*=.5;}return s;}
float fbm3(vec3 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn3(p);p=p*2.03+17.1;a*=.5;}return s;}
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
float luma(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
`;
export const OCT = /* glsl */`
vec2 gbufOct(vec3 n){n/=abs(n.x)+abs(n.y)+abs(n.z);return n.z>=0.?n.xy:(1.-abs(n.yx))*vec2(n.x>=0.?1.:-1.,n.y>=0.?1.:-1.);}
vec3 gbufDeoct(vec2 f){vec3 n=vec3(f,1.-abs(f.x)-abs(f.y));float t=clamp(-n.z,0.,1.);n.xy+=vec2(n.x>=0.?-t:t,n.y>=0.?-t:t);return normalize(n);}
`;
export const DEPTH = /* glsl */`
uniform vec2 uNF;uniform vec2 uTan;
float linZ(float d){return uNF.x*uNF.y/(uNF.y-d*(uNF.y-uNF.x));}
vec3 viewPos(vec2 uv,float z){return vec3((uv*2.-1.)*uTan*z,-z);}
`;
// All real lights of the level, for effects that are not three.js materials. xyz pos, w range | rgb colour*intensity, w cosOuter (-2 = point) | dir, w cosInner
export const LIGHTS = /* glsl */`
uniform vec4 uLP[${MAXL}];uniform vec4 uLC[${MAXL}];uniform vec4 uLD[${MAXL}];uniform int uLN;uniform vec3 uAmb;uniform float uLightning;uniform vec3 uLightningPos;
vec3 lightAt(int i,vec3 p,out vec3 ldir){vec3 L=uLP[i].xyz-p;float d2=dot(L,L),d=sqrt(d2)+1e-4;ldir=L/d;float a=1./max(d2,.3);if(uLP[i].w>0.){float q=d/uLP[i].w;q=clamp(1.-q*q*q*q,0.,1.);a*=q*q;}if(uLC[i].w>-1.5)a*=smoothstep(uLC[i].w,uLD[i].w,dot(-ldir,uLD[i].xyz));return uLC[i].rgb*a;}
float hg(float c,float g){return (1.-g*g)/pow(max(1.+g*g-2.*g*c,1e-3),1.5)*.25;}
// Light scattered towards the eye by a small wet particle at p. v = direction from eye to p.
vec3 scatterAt(vec3 p,vec3 v,float g){vec3 s=uAmb;for(int i=0;i<uLN;i++){vec3 l;vec3 c=lightAt(i,p,l);s+=c*(hg(dot(v,l),g)+.06);}vec3 l=normalize(uLightningPos-p);s+=vec3(.75,.88,1.)*uLightning*1.6*(hg(dot(v,l),g*.6)+.25);return s/(1.+max(s.r,max(s.g,s.b))*.22);}
`;
// Rain cover: height of the highest solid thing above each xz, drawn once from above.
export const COVER = /* glsl */`
uniform sampler2D tCover;uniform vec4 uCover;
float coverY(vec2 xz){vec2 u=(xz-uCover.xy)/uCover.zw+.5;if(u.x<0.||u.y<0.||u.x>1.||u.y>1.)return -24.;return textureLod(tCover,u,0.).r;}
`;
// Standing Rain: bullet tunnels and the walked path push drops aside.
export const MAXT = 40, MAXW = 40;
export const STILL = /* glsl */`
uniform vec4 uTA[${MAXT}];uniform vec4 uTB[${MAXT}];uniform int uTN;uniform vec4 uWalk[${MAXW}];uniform int uWN;uniform float uStill;uniform float uReal;
// uTA: origin, age(real s) | uTB: dir, length. Returns the pushed position; crush: 0..1 for drops broken by a bullet; ring: brightness of the pressure wave
vec3 pushDrops(vec3 p,float seed,inout float crush,inout float ring){
  for(int i=0;i<uTN;i++){vec3 o=p-uTA[i].xyz;float s=dot(o,uTB[i].xyz);float age=uTA[i].w,front=age*150.;if(s<.25||s>uTB[i].w+.4)continue;vec3 r=o-uTB[i].xyz*s;float d=length(r);if(d>1.3)continue;
    float behind=front-s;if(behind<0.)continue;float t=behind/150.;r=d>1e-4?r/d:vec3(0,1,0);
    float R=mix(.05,.17,smoothstep(.25,2.2,s))*(1.+.22*sin(s*7.+seed*2.)*0.35+.12*sin(s*2.3));
    float open=1.-exp(-t*16.);float dd=d;
    if(d<R*1.9){float k=d/(R*1.9);float nd=mix(R*(.94+.22*seed),R*1.9,k*k);dd=mix(d,nd,open);if(d<R){crush=max(crush,open);dd+=.10*(1.-exp(-t*.9))*seed;}}
    float wr=t*2.6;float w=exp(-pow((d-wr)*9.,2.))*exp(-t*2.2);dd+=w*.085*sin((d-wr)*30.+1.5);ring=max(ring,w);
    ring=max(ring,.8*exp(-pow((d-R*1.08)*14.,2.))*(.35+.65*exp(-t*1.2)));
    p+=r*(dd-d);}
  if(uStill>.02)for(int i=0;i<uWN;i++){vec3 w=uWalk[i].xyz;vec2 q=p.xz-w.xz;float h=p.y-w.y;if(h<-.1||h>2.1)continue;float R=.46*uWalk[i].w*(1.-.35*smoothstep(1.5,2.1,h));float d=length(q);if(d<R){q=d>1e-3?q/d:vec2(1,0);p.xz=w.xz+q*(R*(.82+.3*seed*d/R)+.0);}}
  return p;}
`;
