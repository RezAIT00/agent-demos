const shared=`
uniform float tick,watt,join,snap,neck,outside,focus;
uniform vec4 state,info;
varying vec3 wp,N,lp,c,sp;
varying vec4 detail;
varying vec2 st;
#define PI 3.14159265
float sat(float a){return clamp(a,0.,1.);}
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
float sq(float x){return x*x;}
float gauss(float a){return exp(-a*a);}
mat2 rot(float a){return mat2(cos(a),-sin(a),sin(a),cos(a));}
`;
const vertex=shared+`
attribute vec4 ink;
attribute vec4 life;
float hill(vec2 p){
 float r=length(p)/info.y, t=tick*.2377+info.x;
 float h=-1.14*r*r-.89*smoothstep(.805,1.,r)+.21*sin(p.x*.55+t)*cos(p.y*.41-t)+.1*sin(p.y*1.23+p.x*.34+t);
 if(info.x<1.5){float u=(info.x<.5?1.:-1.)*p.x/info.y;
 h=mix(h,-1.11+.16*cos(p.y*1.2+tick*2.)+.4*gauss((u-.96+.12*join)*12.),smoothstep(.65,.94,u)*join);}
 return h*min(1.,info.y*.096);
}
vec3 surface(vec3 p){
 float r=info.y;
 float wobble=.058*sin(2.*p.x+p.z*4.+tick*.3566+info.x)*(.5-p.y);
 vec2 q=p.xz*r*(1.+wobble+.47*max(0.,-p.y)*smoothstep(-.9,0.,p.y));
 float h=hill(q)+min(0.,p.y)*r*(1.12+.08*sin(tick*.3566+info.x))-.019;
 if(p.y<0.)h+=.58*sin(p.x*2.8+p.z*2.2+tick*.2377)*sin(-p.y*3.14);
 if(info.x<1.5){float side=info.x<.5?1.:-1.;
 float edge=smoothstep(.68,.96,side*p.x)*join;
 q.x+=side*edge*(.66+.25*sin(q.y*1.4+tick));
 }
 return vec3(q.x,h,q.y);
}
void main(){
 float k=ink.a;vec3 p=position;vec3 n=normal;sp=p;
 mat4 im=instanceMatrix;
 vec3 center=im[3].xyz;
 c=ink.rgb;st=uv;detail=vec4(k,life.xyz);
 lp=(im*vec4(p,1.)).xyz;
 vec3 norm=normalize(mat3(im)*(n/vec3(dot(im[0].xyz,im[0].xyz),dot(im[1].xyz,im[1].xyz),dot(im[2].xyz,im[2].xyz))));
 if(k==1.){
   p*=2.;lp=surface(p);
   vec3 e=normalize(cross(p,abs(p.y)>.95?vec3(1,0,0):vec3(0,1,0))),f=cross(p,e);
   norm=normalize(cross(surface(normalize(p+e*.004))-lp,surface(normalize(p+f*.004))-lp));
 }else if(k>=20.&&k<30.){
   float rnd=life.z,t=tick>44.?tick-52.86:tick,mode=life.w;
   float phase=rnd*27.+t*(mode>1.5?18.:11.),stride=sin(phase);
   vec2 root=life.xy;
   float yaw=rnd*48.;
   if(mode<.5){root+=.19*vec2(cos(t*1.07+yaw),sin(t*1.07+yaw));yaw-=t*1.07;}
   else if(mode<1.5){yaw=1.57*sign(root.x);root.x+=sin(t*.95+rnd*3.)*.9;}
   else if(mode<2.5){
    float dir=info.x<.5?1.:-1.;float dt=t;
    root.x+=dir*min(4.7,max(0.,dt+.24))*1.74; yaw=dir*1.570796;
   }else if(mode<3.5){
    float dir=sign(root.x);
    float d=t-11.73;root.x+=.26*sin(3.*t+rnd*6.)*smoothstep(0.,.5,11.68-t);
    root.x+=dir*(clamp(d+.164,0.,1.29)*7.9+snap*6.86);yaw=dir*1.57;
   }
   float scale=1.+.12*sin(rnd*42.);
   if(center.y>.278){lp.xz=rot(.32*sin(rnd*44.+tick*1.7))*lp.xz;lp.y+=.002*sin(phase);}
   if(k==26.)lp+=.00186*sp*sin(sp.zxy*23.+rnd*34.);
   vec3 off=lp;if(mode>2.5&&mode<3.5)off.z+=max(0.,off.y-.154)*.24;float leg=k==21.?1.:k==22.?-1.:0.;
   if(leg!=0.){if(center.y<.08){off.y-=.09;off.yz=rot(.18+.57*max(0.,leg*cos(phase)))*off.yz;off.y+=.09;}off.y-=.158;off.yz=rot(stride*leg*(mode>1.5?.56:.31)-.16)*off.yz;off.y+=.158;}
   if(k==23.||k==24.){float side=k==23.?-1.:1.;off.y-=.255;
    if(center.y<.198){off.y+=.055;off.yz=rot(mode>1.5?-.95:-.29)*off.yz;off.y-=.055;}
    off.yz=rot(-stride*side*(mode>1.5?.65:.39)+.17)*off.yz;
    if(rnd>.68&&mode<1.5&&side>0.)off.xy=rot(-2.4+.47*cos(phase))*(off.xy-vec2(.044,0.))+vec2(.044,0.);
    off.y+=.255;}
   off.xz=rot(yaw)*off.xz;norm.xz=rot(yaw)*norm.xz;
   lp=vec3(root.x,0.,root.y)+off*scale;
   float h=hill(root);
   if(mode>1.5&&mode<2.5){h=mix(h,-.29+.084*cos(root.y+tick*3.),smoothstep(11.4,13.3,abs(root.x)));}
   if(mode>2.5&&mode<3.5)h=-.38+.18*sq(min(1.,abs(root.x)*.16));
   lp.y+=h+(mode>1.5?.088:.063)-.008*abs(stride);if(k==29.)lp.y=h+(mode>1.5?.097:.076);
 }else if(k==33.||k==34.||k==35.||k==36.){
   float side=sign(center.x);
   if(k==33.||k==35.){
     float x=lp.x,stitch=smoothstep(10.6,13.55,abs(x));
     lp.x+=side*stitch*(abs(info.z)-13.56-(1.-smoothstep(.12,.318,join))*.6);
     lp.y+=mix(hill(lp.xz),-.29+.084*cos(lp.z+tick*3.),stitch);
   }else{
     float f=abs(lp.x)/6.8;
     lp.y+=-.38+.18*sq(min(1.,f));
     lp.x+=side*snap*9.*(1.-.16*f);
     lp.y-=(1.-f)*snap*1.12;
     lp.z*=.51+.49*neck;
   }
 }else if(k<40.){
   if(k==12.){lp.x+=sin(tick*3.+life.x)*.052;lp.y+=.03*cos(tick*2.+life.x);}
   if(k==13.){float a=tick*.7132+life.x;lp.y+=sin(a)*.25;lp.x+=.82*cos(a);lp.z+=.37*sin(a*.5);}
   if(k==14.){float f=fract(tick*.3216+life.x);lp.y+=f*1.55;lp.x+=f*f*.8;lp.z+=.09*sin(6.*f);lp.xz+=(lp.xz-center.xz)*f*.92;detail.w=f;}
   if(k==15.){lp.y=mod(lp.y-tick*.68+9.,9.);lp.x+=.66*cos(tick*.594+lp.y+life.x*6.);}
   if(k==9.||k==18.)lp+=(lp-center)*.112*sin(sp.yzx*14.+cos(center.xzy*37.)*3.21);
   if(k==16.){lp.x+=.01*sin(tick*4.+lp.y*5.+lp.z); }
   vec2 q=(k==2.||k==17.||k==18.)?lp.xz:center.xz;
   if(k==13.)q=life.yz;
   lp.y+=hill(q);
   if(info.x<1.5){
    float dir=info.x<.5?1.:-1.,slide=smoothstep(9.4,13.8,dir*center.x)*join;
    lp.x+=dir*slide*(.44+.13*lp.y*sin(tick+center.z));
   }
 }else if(k==40.){
    lp.y+=.36*sin(lp.x*.35+tick*.713)*sin(lp.z*.31+tick*.475)+.17*cos(length(lp.xz)*1.6-tick*1.07);
 }else if(k==45.){
   float z=lp.z,ratio=smoothstep(0.,.52,join),crossR=1.-smoothstep(4.+ratio*3.,10.4,abs(z));
   lp.x=lp.x*(.47+.97*ratio)*crossR+.12*sin(z*1.16+tick*3.);
   lp.y=-1.27+lp.y*crossR*(1.36-.64*join)+.17*sin(z*2.+tick*4.)-4.*(1.-crossR)-.52*(1.-ratio);
 }else if(k==46.){
   float f=lp.x,curve=sqrt(max(0.,1.-f*f));
   lp.x=f*(7.8+2.1*(1.-neck))+sign(f)*snap*10.;
   lp.y=-1.45+lp.y*(.034+neck*.82+1.86*f*f)+snap*(-1.+f*f)*1.8;
   lp.z*=.016+neck+2.2*f*f;
 }
 wp=(modelMatrix*vec4(lp,1.)).xyz;
 N=normalize(mat3(modelMatrix)*norm);gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
}
`;
const fragment=shared+`
vec3 liquid(vec3 color,vec3 pos){
 float d=length(cameraPosition-pos),f=1.-exp(-max(0.,d-4.)*(.0075-.0073*outside));
 float sun=exp(-max(pos.y,0.)*.022);
 vec3 fog=mix(vec3(.009,.021,.19),vec3(.16,.013,.23),.5+.45*sin(pos.x*.057+pos.y*.028));
 return mix(color,fog+sun*vec3(.21,.029,.021),f*.84);
}
vec3 brass(vec3 R){
 float a=atan(R.x,R.z),u=R.y;
 return vec3(.067,.068,.18)+gauss((u+.42)*3.)*vec3(1.,.125,.048)*(.58+.56*sin(a*3.))
 +vec3(1.,.74,.47)*gauss(12.*(a+1.35))+vec3(.41,.59,1.)*(gauss((a-1.8)*8.)+gauss((a-.71)*32.))+.5*gauss(u*12.)*vec3(.98,.43,.2);
}
void main(){
 float k=floor(detail.x+.5);
 vec3 n=normalize(N),v=normalize(cameraPosition-wp),R=reflect(-v,n),L=normalize(vec3(0.,-27.,0.)-wp);
 float fy=max(0.,wp.y),heat=exp(-fy*.017),temp=sat((state.x-42.)*.043),rim=1.-abs(dot(n,v));
 float seed=floor(detail.y*100.+.5)*.01;vec3 col=c;
 float winter=smoothstep(148.,232.,wp.y)*(1.-smoothstep(34.,50.,abs(state.x-33.)));
 float pwr=.58+.42*watt;
 if(k==46.&&abs(lp.x)<snap*10.01)discard;
 if(k==1.||k==40.||k==45.||k==46.||k==47.){
  bool pool=k==40.;
  float t=tick*.23773,sz=info.y;
  vec2 q=lp.xz+lp.y*.62;
  float a=noise(q*.38+sin(t)+noise(q*.15)*3.),b=noise(q*1.2+a*2.3);
  float cloud=.52*a+.25*b+.15*noise(q*3.7+b*2.)+.08*noise(q*12.);
  float under=pool?1.:smoothstep(-.12,.53,-sp.y*2.);
  float path=pool?.9:max(.15,abs(dot(n,v))*2.*sz*.099);
  float scatter=exp(-path*(1.2-.77*temp))+.34*heat;
  vec3 ruby=mix(vec3(.22,.0004,.036),vec3(1.32,.001,.13),temp*.59+.33*heat);
  vec3 edge=vec3(.84,.001,.085);
  col=ruby*(.59+cloud*.79)+edge*scatter;
  col+=vec3(2.8,.17,.01)*pow(sat(dot(n,L)),3.)*(.24+.68*temp);
  col+=vec3(.29,.018,.51)*pow(rim,2.)+brass(R)*(.018+.48*pow(rim,3.));
  col+=vec3(.95,.31,.5)*pow(sat(dot(R,normalize(vec3(-.75,.44,.49)))),37.);
  if(k==1.){
    float glint=gauss((R.y-.48)*21.)*gauss((R.x+.71)*4.)+gauss((R.x-.71)*41.)*gauss((R.y-.33)*5.);
    col+=vec3(.99,.54,.71)*glint*(.35+rim);
    col+=vec3(1.86,.17,.015)*gauss((sp.y+.39)*6.8)*(.62+.9*temp);
    col+=vec3(.81,.003,.082)*gauss((sp.y+.029)*10.)*(.74+cloud);
    col*=.68+.36*cloud+.12*n.x;
    col=mix(col,vec3(.15,.006,.09)*(.55+cloud*1.6)+pow(rim,2.)*vec3(.33,.061,.57),winter*.62);
    float top=smoothstep(-.085,.24,sp.y*2.),r=length(lp.xz)/sz;
    float vein=abs(noise(q*.65+cloud*2.)-.49);
    float cracks=gauss(vein*66.)*(.08+temp)*smoothstep(.38,.64,cloud);
    vec3 land=mix(vec3(.021,.043,.18),vec3(.41,.026,.049),temp)*(.3+cloud*1.3);
    land+=mix(vec3(.11,.012,.16),vec3(1.3,.14,.018),heat)*pow(r,4.);
    land+=vec3(2.1,.35,.035)*cracks+vec3(.15,.035,.07)*noise(q*26.);
    land+=vec3(.9,.11,.035)*(temp*.48+heat)*cloud;
    col=mix(col,land,top*(1.-smoothstep(.83,.98,r)));
  }else if(pool){
    float l=length(lp.xz+vec2(4.,2.));
    float ring=.45+.5*cos(l*1.2-3.*cloud+t*5.);
    col=vec3(1.52,.009,.18)*(.42+cloud)+vec3(6.,.48,.005)*gauss(l*.027)*(.5+ring*.43)+vec3(12.,7.,1.)*gauss(l*.073)+brass(R)*(.24+ring*rim);
  }else col+=vec3(1.42,.003,.072)*(.33+cloud)+vec3(2.8,.58,.16)*gauss((cloud-.56)*41.)+vec3(1.4,.193,.036)*gauss(R.y*6.);
 }else{
   float am=pow(sat(dot(n,normalize(vec3(-.66,.57,.42)))),1.45);
   float bounce=.22+heat*.6;
   col=c*(vec3(.058,.091,.214)+am*vec3(.79,.54,.55)+vec3(1.8,.4,.18)*bounce*sat(.32-n.y)+vec3(.24,.021,.08)*max(0.,n.x));
   col+=pow(rim,3.)*vec3(.042,.05,.18);
   if(k==3.||k==4.){
     vec2 base=abs(N.x)>.54?vec2(sp.z+.5,sp.y+.5):vec2(sp.x+.5,sp.y+.5);
     vec2 cells=vec2(detail.z,detail.w);
     vec2 g=base*cells,sg=fract(g)-.5;
     float rand=hash(floor(g)+seed*72.4),flick=step(rand,.48+fy*.00195+.13*sin(seed*8.)+.26*heat);
     float lit=mix(.022,1.,flick)*mix(1.,.17+.83*smoothstep(197.,238.,wp.y+lp.z*3.),smoothstep(152.,183.,wp.y));
     float stone=noise(wp.xz*21.+wp.y*17.);
     col*=.69+.22*stone+.21*noise(wp.xz*3.+wp.y*6.);
     if(abs(n.y)<.75){
      float arch=length(vec2(sg.x,max(0.,sg.y-.056))*vec2(1.,.78));
      float d=max(arch-.218,abs(sg.y)-.33);
      if(d<.07)col*=.32;
      if(d<.023)col=vec3(.27,.132,.086);
      vec3 light=mix(vec3(2.55,.45,.021),vec3(3.55,1.63,.41),rand);
      if(d<0.){
        float curtain=smoothstep(.17,.206,abs(sg.x)+sg.y*.06)*(.6+.2*sin(sg.x*124.));
        float sill=gauss((sg.y+.294)*28.)*.44;
        float mullion=max(gauss(sg.x*97.),gauss((sg.y-.025)*119.));
        float pane=1.-mullion*.93-sill;
        float roomShade=.66+.28*noise(vec2(g.x*14.+n.x,g.y*2.1))+stone*.14;
        col=light*lit*(.96-sg.y)*roomShade*max(.048,pane)*(1.-curtain);
        col+=brass(R)*(.05+.23*rim);
      }
      col+=light*lit*.076*exp(-max(0.,d)*15.);
      if(sg.y<-.426)col*=.38;
      if(base.y<.17&&abs(base.x-.5)<.108)col=vec3(.05,.013,.014)+vec3(.3,.11,.02)*step(.142,base.y);
      float fade=smoothstep(.38,1.2,fwidth(g.x)+fwidth(g.y));col=mix(col,c*.46+vec3(.39,.135,.025),fade*.68);
     }
   }else if(k==5.||k==8.||k==41.){
     vec2 q=wp.xz*14.+wp.y*.74;
     if(k==5.){vec2 tile=vec2(atan(sp.z,sp.x)*12.,sp.y*14.);tile.x+=.5*floor(tile.y);
     float shingle=length(vec2(fract(tile.x)-.5,fract(tile.y)*.7));
     col*=.72+.29*noise(q)+.25*smoothstep(.51,.65,shingle)+.12*step(.82,fract(tile.y));}
     if(k==5.)col=mix(col,vec3(.47,.62,.97)*(.42+.3*am+.18*noise(q*.15)),winter*smoothstep(.37,.7,n.y+.08*noise(q)));
     float metal=k==5.?.24:1.;col+=brass(R)*metal*(.17+rim*.58)*(.2+c);
     col+=vec3(1.,.73,.39)*pow(sat(dot(R,L)),24.)*(metal*3.);
     if(k==41.)col+=brass(R)*vec3(1.6,.62,.14)+vec3(.87,.26,.016)*sat(-n.y);
   }else if(k==6.||k==12.||k==35.||k==36.)col=c*(3.7+2.4*max(0.,dot(n,v)));
   else if(k==2.||k==33.||k==34.){
     vec2 p=lp.xz*vec2(7.,12.);p.x+=floor(p.y)*.5;
     float j=hash(floor(p));vec2 f=fract(p);
     col*=.62+j*.53-.32*step(min(f.x,f.y),.053);
     col=mix(col,vec3(.064,.11,.235)*(.52+.63*j),winter*.67);col+=vec3(.4,.13,.031)*heat+.155*vec3(1.,.32,.07)*gauss(lp.x*1.6);
     float damp=noise(lp.xz*27.5)*.08+noise(lp.xz*5.)*.22;
     float grout=smoothstep(.0,.063,min(f.x,f.y));
     col*=.69+damp+grout*.18;
     col+=brass(R)*(.09+.13*heat)*pow(rim,2.)*grout;
     col+=vec3(.23,.073,.013)*gauss((abs(lp.x)-.71)*7.)*gauss((fract(lp.z/1.22+.46)-.5)*2.9);
   }else if(k==9.||k==16.){vec2 uv=lp.xz*48.+lp.y*36.;
     float mottled=noise(uv)+noise(uv*2.7)*.63;
     col*=.33+.77*mottled;col+=c*.51*gauss(sp.x*34.);
     col*=.86+.23*sin(6.*sp.y+lp.y*37.);
     col+=c*vec3(.68,.91,.27)*sat(-n.x+.3)+vec3(.46,.168,.013)*pow(rim,5.)*heat;}
   else if(k==13.){float thread=noise(sp.xy*68.+sp.z*34.);if(c.r>.91&&c.g>.4&&c.b<.2)col+=vec3(1.3,.55,.07);col*=.67+.5*thread;
     col+=brass(R)*.11*pow(rim,2.);
     if(abs(sp.y)<.43&&length(sp)>.47)col*=1.-.14*gauss(sin(atan(sp.z,sp.y)*8.)*9.);
   }
   else if(k==14.){float steam=(1.-smoothstep(.07,.94,rim))*(1.-smoothstep(.36,.97,detail.w))*smoothstep(.01,.15,detail.w);
      float drift=noise((wp.xz+wp.y*.42)*8.);
      gl_FragColor=vec4(vec3(.82,.53,.52)*pwr,.25*steam*(.33+drift));return;}
   else if(k==15.){if(winter<seed)discard;col=vec3(.78,.75,1.)*(.4+rim);}
   else if(k==18.){col=mix(vec3(.004,.103,.065)*(.4+am),vec3(.37,.55,.89)*(.24+1.04*am+.35*noise(lp.xz*55.)),winter);}
   else if(k==29.){gl_FragColor=vec4(.014,.004,.008,.81*(1.-smoothstep(.04,.5,length(sp.xz))));return;}
   else if(k>=20.&&k<30.){float nap=noise(sp.xy*46.+sp.z*15.);
     float edgeLux=pow(rim,3.);
     col+=c*vec3(.18,.10,.066)+vec3(.38,.128,.045)*edgeLux;
     col*=.61+.64*sat(n.y)+.14*nap;
     if(k==25.){col+=c*vec3(.24,.147,.093)+vec3(.092,.016,.001)*gauss((sp.y+.085)*8.);}
     else if(k==26.){col*=.59+.59*noise(vec2(sp.x*31.+sp.z*41.,sp.y*4.));col+=pow(sat(dot(R,normalize(vec3(-.48,.67,-.33)))),6.)*.084;}
     else if(k==27.)col+=vec3(.16,.064,.014)*sat(n.y)+.16*c;
     else{col*=.86+.25*noise(vec2(atan(sp.z,sp.x)*8.,sp.y*4.));col+=.062*c*gauss((sp.y-.372)*71.);}
     }
   else if(k==17.){col*=.68+.31*noise(lp.zx*11.);}
   else if(k==19.){col=vec3(.18,.07,.15)+vec3(2.4,.45,.1)*(.5+.5*sin(lp.x*14.));}
   else if(k==44.){if(rim<.28&&R.y<.73)discard;col=vec3(.037,.027,.19)+vec3(1.,.48,.69)*pow(rim,2.5)+brass(R)*.56;}
 }
 if(k==1.||k==45.||k==46.||k==47.){
   float stria=noise(R.xy*vec2(13.,4.)+lp.z*.07);
   float sheen=gauss((abs(R.x+.06)-.64+.044*stria)*96.)*(.16+gauss((R.y-.21)*2.));
   col+=vec3(1.,.56,.68)*sheen*.78+vec3(.16,.05,.12)*stria*rim;
   col*=.87+.17*noise(lp.xz*.69+lp.y*.48);
 }
 gl_FragColor=vec4(liquid(max(col,.0)*pwr,wp),1.);
}
`;

