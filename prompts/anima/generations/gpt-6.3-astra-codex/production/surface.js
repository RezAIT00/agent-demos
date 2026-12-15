const occlusionTexture=new T.DataTexture(new Uint8Array(768*76),768,76,T.RedFormat);
occlusionTexture.magFilter=occlusionTexture.minFilter=T.LinearFilter;occlusionTexture.needsUpdate=true;
U("occlusion",occlusionTexture);U("street",0);U("terrace",new T.Vector3());
function pavement(t){
 let cp=local(cam.position),factor=1-smooth(6,12,Math.hypot(cp.y+52,cp.z+31));
 uniforms.street.value=factor;stock.visible=factor>0;stock.scale.y=max(.001,factor);stock.position.y=-54*(1-factor);
 let h=cp.y>85?149:15.45,z=h===149?-25:49.6;
 let level=1-smooth(5,10,Math.hypot(cp.y-h-2,cp.z-z));
 if(factor>0){h=-54;z=-31}
 uniforms.terrace.value.set(h,z,level);
 if(factor===0&&level===0)return;
 let oc=occlusionTexture.image.data;oc.fill(0);
 function ground(x,z,r,s,m){
 let a=(x+(h===149?67:31))*4,b=(z-uniforms.terrace.value.y+9)*4;
 for(let j=max(0,floor(b-s));j<min(76,b+s);j++){
 for(let i=max(0,floor(a-r));i<min(768,a+r);i++){
 let f=max(0,1-((i+.5-a)/r)**2-((j+.5-b)/s)**2);oc[j*768+i]=min(255,oc[j*768+i]+m*f*f)
 }}
 }
 for(let a of residents)if(a.y===h){
 let x=a.x+a.pose*sin(.314159*t+a.ph);
 ground(x,a.z,3.4,2.61,186);ground(x-.31,a.z-.063,3.83,1.23,88)
 }
 if(h===-54)for(let i=0;i<7;i++)ground(i*18-14+2.5*sin(t*.471),-33.6,5.5,3.15,212);
 if(h===-54)for(let j=0;j<12;j++)ground(-46+14*j,-27.4,2.83,3.16,188);
 occlusionTexture.needsUpdate=true
}
const frag=common+`
uniform sampler2D occlusion;uniform float street;uniform vec3 terrace;
const float pi=3.141593;
vec3 environment(vec3 R,float rough){
 vec2 uv=vec2(atan(R.z,R.x)*.159155+.5,asin(R.y)*.31831+.5);
 vec3 skyLight=textureLod(envMap2,uv,rough*6.).rgb;
 return skyLight*skyLight*1.48;
}
float visibility(vec3 p,vec3 n){
 vec4 s=shadowMat*vec4(p+n*.074,1.);
 vec3 q=s.xyz/s.w*.5+.5;
 if(q.x<0.||q.x>1.||q.y<0.||q.y>1.||q.z>1.||q.z<0.)return 1.;
 float h=0.;
 vec2 st=q.xy*3072.-.5, f=fract(st);st=(floor(st)+.5)/3072.;
 float d=q.z-.00034;
 for(int i=0;i<4;i++){
 vec2 off=vec2(float(i%2),float(i/2));
 vec2 wt=mix(1.-f,f,off);
 h+=wt.x*wt.y*step(d,textureLod(shadowTex,st+off/3072.,0.).x);}
 return h;
}
float specular(vec3 n,vec3 v,vec3 l,float rough){
 vec3 h=normalize(l+v);
 float nh=sat(dot(n,h)),nv=max(.045,dot(n,v)),nl=max(.001,dot(n,l)),a2=pow(rough,4.),k=sq(rough+1.)*.125;
 return a2*nl/(max(.0000001,sq(sq(nh)*(a2-1.)+1.))*12.5664*(nv*(1.-k)+k)*(nl*(1.-k)+k));
}
float fx(float y){return 68.-.31*y+3.65*sin(y*.081);}
vec3 shaft(vec3 o,vec3 d,float len,float side,vec3 key,vec3 rim){
 vec3 sum=vec3(0.);if(side>0.){key=mix(vec3(.022,.53,1.96),vec3(.66,.118,.93),day);rim=vec3(1.44,.31,.032);}
 // integrate short intervals either side of the skew axis of a skylight
 float a=side*o.x+.31*o.y-68.-(.24+.08*side)*(75.-o.z),b=side*d.x+.31*d.y+(.24+.08*side)*d.z;
 float lo=0.,hi=len;
 if(abs(b)>.001){float z=-a/b,r=24./abs(b);lo=max(lo,z-r);hi=min(hi,z+r);}
 if(hi<lo)return sum;
 float k=(hi-lo)/14.;
 for(int i=0;i<14;i++){
 vec3 p=o+d*(lo+(float(i)+.5)*k);float h=75.-p.z,y=p.y+.32*h;
 float w=side*p.x-fx(y)-(.24+.08*side)*h;
 float broad=1./(1.+.022*max(0.,h));
 float vol=(1.-smoothstep(46.,55.+.09*h,abs(y)))*smoothstep(-5.,3.,h)*broad;
 float edge=exp2(-sq(w/(4.6+.041*max(h,0.))));
 float dust=.67+.28*cos(y*.75)+.095*sin(y*3.)+.09*sin(y*4.33);
 sum+=vol*(key*(edge*dust+.045*exp2(-sq(w/15.)))+rim*.39*exp2(-sq((w+8.-.14*h)/6.)));
 }
 return sum*k*.019;
}
void main(){
 vec3 n=normalize(Nm)*(gl_FrontFacing?1.:-1.),V=normalize(cameraPosition-P);
 float distanceP=length(cameraPosition-P);
 float tag=floor(colorTag.a+.5);
 vec3 base=colorTag.rgb;
 vec3 key=mix(vec3(1.,.64,.103),vec3(1.,.262,.085),sky);
 vec3 rim=mix(vec3(1.,.035,.284),vec3(.13,.17,1.),day);
 vec3 cool=mix(vec3(.022,.43,1.),vec3(.018,.76,1.),sky);
 float exposure=1.,glow=0.,rough=.58,metal=0.,ao=1.,spark=0.;
 bool outer=tag>=10.&&tag<30.;
 bool maple=tag==3.||tag==4.||tag==11.;
 bool spruce=tag==1.||tag==2.||tag==5.||tag==10.;
 vec3 lp=vec3(P.x,.923*P.y+.385*P.z,-.385*P.y+.923*P.z);
 if(maple||spruce){
 vec2 st=P.xy;
 if(tag==4.)st=vec2(P.z,P.y+.83*P.x);
 if(tag==5.)st=vec2(P.x+.61*P.y,P.z);
 if(tag==2.)st=vec2(P.x+.27*P.z,P.y);
 float bands=fb(st*.043),v=st.x+.31*sin(.045*st.y+bands)+.91*fb(st*vec2(.094,.012))+.13*noise(st*vec2(.9,.088));
 float g=v*.81+1.75*noise(vec2(.083*v,2.))+3.5*noise(vec2(.025*v,6.));
 float ring=mix(pow(.5+.5*sin(g*6.28),6.),.224,smoothstep(.18,.83,fwidth(g)));
 float micro=texture2D(randomMap,(st*vec2(12.,.55)+.5)/512.).b;
 float fl=sin(.77*st.y+1.8*sin(st.x*.055+bands*7.)+8.*fb(st*vec2(.018,.083))+2.*dot(n,V));
 float strip=texture2D(randomMap,vec2(v*2.7,st.y*.029)/512.).g;
 float grain=.79+.26*strip+.095*(micro-.5)-.25*ring+.47*(bands-.5);
 if(maple)grain+=.19*fl+.09*sin(fl*4.);
 float cut=fb(st*vec2(.14,.55));
 float tool=texture2D(randomMap,vec2(st.x*4.+.12*sin(.2*st.y),st.y*.14)/512.).a;
 float fibers=smoothstep(.62,.95,tool)*(.3+.7*bands);
 grain*=.94+.17*cut-.14*fibers;
 base*=vec3(grain,grain*grain*.73+.23,grain*grain*.72+.19)*(.75+.46*cut);
 rough=outer?.19+.112*cut+.05*fibers:.56+.21*cut;
 n=normalize(n+vec3(.047*(micro-.5)+.013*sin(6.28*g)*(1.-smoothstep(.16,.61,fwidth(g))),maple?.072*fl:.029*(cut-.5),0.));
 if(tag==1.||tag==3.)ao*=.57+.43*smoothstep(0.,7.,abs(st.x)); 
 if(tag==1.||tag==3.||tag==10.){
 float gap=abs(abs(P.x)-fx(P.y));
 float lit=(1.-smoothstep(41.,53.,abs(P.y)));
 if(!outer){spark=lit*1.75*exp(-gap*.12);ao*=.62+.38*smoothstep(4.9,14.,distance(P.xy,vec2(40,-6)));}
 else base=mix(base,vec3(.72,.41,.155),.61*lit*(1.-smoothstep(3.6,4.9,gap)));
 }
 }else if(tag==6.||tag==16.||tag==17.){metal=.78;rough=.23+.09*noise(P.xy*5.);
 if(tag==16.)base*=.81+.24*sin(P.y*56.)+.23*noise(P.xy);}
 else if(tag==7.||tag==8.||tag==18.||tag==19.){
 glow=tag==7.?6.9:tag==8.?3.76:tag==19.?19.:3.9;
 glow*=.83+.28*abs(dot(n,V));if(tag==7.)glow*=.84+.16*sin(lp.y*77.);
 }else if(tag==14.){
 float v=fb(lp.xy*1.8),po=noise(lp.xy*9.);
 base*=vec3(1.,.82+.33*v,.85+.31*v)*(.8+.32*v+.18*(po-.5));rough=.47;n=normalize(n+vec3(.07*(po-.5),.045*(v-.5),0.));
 }else{
 vec2 st=vec2(P.x+.3*P.z,lp.y+.56*lp.z);
 float a=fb(st*2.2);
 float closeDeck=max(street,terrace.z);
 if(closeDeck>0.&&tag==0.&&abs(lp.y-terrace.x)<.14){
 float z=(lp.z+46.)/.36;
 float y=floor(z+.5);float t=lp.x+14.*hash(vec2(y,3.));
 float se=fract(t/5.7);
 float endDist=min(se,1.-se)*5.7;
 vec2 kn=vec2((fract(t*.33)-.5)*3.,(fract(z+.5)-.5)*.67);
 float knot=length(kn*vec2(1.4,4.4));
 float grain=texture2D(randomMap,vec2(t*.86+sin(y),lp.z*65.+.34*sin(t*5.)+.7*exp(-knot*4.))/512.).r;
 float nail=length(vec2(endDist-.066,abs(kn.y)-.172));
 float edge=1.-smoothstep(.004,.017,endDist);
 float weather=fb(vec2(t*.86,lp.z*6.51))*.68+.24*fb(lp.xz*.38);
 float oc=texture2D(occlusion,(lp.xz+vec2(terrace.x>95.?67.:31.,9.-terrace.y))/vec2(192.,19.)).r;
 vec3 board=mix(base,vec3(.197,.094,.051),.55)*(.57+.45*grain+.34*weather);
 board*=.83+.17*noise(vec2(floor(t/5.7),y+3.));
 board*=1.-.31*edge-.14*exp(-knot*3.)-.87*(1.-smoothstep(.012,.028,nail));
 base=mix(base,board,closeDeck*.86);
 ao*=1.-.81*closeDeck*oc;
 }
 if(closeDeck>0.&&tag==9.&&abs(lp.y-terrace.x)<2.2){
 float rib=sin(43.*P.x+fb(P.yz*31.)*6.)*sin(29.*P.z+P.y*4.);
 float fray=texture2D(randomMap,P.xy*.29).g;
 base*=1.+closeDeck*(.21*rib+.27*(fray-.5)-.14);
 }
 if(tag==0.){
 vec2 w=vec2(lp.x,lp.z);float knots=fb(w*vec2(.42,3.1));
 float fib=texture2D(randomMap,vec2(w.x*.68,w.y*37.+knots*5.)/512.).r;
 base*=.51+.43*knots+.61*fib;
 rough=.36+.25*knots;
 }
 if(tag==9.)base*=.47+.59*fb(P.xy*48.);
 if(tag==15.)base*=.56+.59*fb(P.xy*.65);
 base*=.64+.49*a+.23*noise(st*vec2(1.3,28.));
 if(tag==9.||tag==15.){base*=.84+.066*sin(st.x*99.)*sin(st.y*91.);rough=.77;}
 }
 vec3 L=normalize(vec3(outer?-520.:-42.,outer?570.:48.,outer?685.:161.)-P),B=normalize(vec3(1.,.38,-.65));
 float nL=max(0.,dot(n,L)),fres=pow(1.-sat(dot(V,n)),5.);
 vec3 R=reflect(-V,n),reflectance=mix(vec3(.043),base,metal);
 vec3 sp=environment(R,rough)*(reflectance+(1.-reflectance)*fres)*(.47+metal);
 vec3 direct,diffuse;
 if(!outer){
 float h=max(0.,76.-P.z),y=P.y+.32*h;
 float a=abs(P.x)-fx(y)-(.24+sign(P.x)*.08)*h;
 float sun=(.015+1.7*exp2(-sq(a/(6.+.091*h))))*(1.-smoothstep(40.,66.,abs(y)));
 float s=visibility(P,n);
 direct=mix(key,vec3(.046,.29,1.31),smoothstep(-10.,41.,P.x))*(.048+sun*5.1)*(.03+.97*s);
 float deck=exp(-abs(lp.y+58.)*.047);
 float flank=smoothstep(-30.,90.,P.x);
 float zone=smoothstep(-120.,65.,P.x+P.y*.34);
 vec3 skyFill=vec3(.022,.375,.81);
 float angle=max(0.,dot(n,B));
 diffuse=vec3(.026,.02,.018)+skyFill*(.12+1.21*zone)*(.21+.79*angle)+rim*(.07+.14*(1.-zone))*(.08+.92*max(0.,dot(n,-B)));
 if(tag==1.||tag==2.||tag==5.){
 float r=smoothstep(-67.,32.,P.x+P.y*.39);
 diffuse=key*(.034+.155*noise(P.xy*.021))*(1.-r)+rim*(.03+.18*(1.-r)) + skyFill*(.04+.78*r);
 diffuse+=mix(vec3(1.,.46,.054),mix(vec3(.71,.064,.31),vec3(.097,.35,.96),smoothstep(-11.,32.,P.y)),r)*(2.*spark);
 if(tag==5.)diffuse=diffuse*(.31+.94*angle)+vec3(.84,.24,.025)*(.11+1.3*max(0.,dot(n,vec3(-.7,-.6,.1))));
 if(tag==2.)diffuse+=vec3(1.25,.338,.03);
 diffuse+=vec3(.42,.27,.022)*smoothstep(46.,136.,P.y)*(1.-smoothstep(-53.,6.,P.x));
 if(P.x>2.&&tag!=5.){
 float f=abs(P.x-fx(P.y));
 diffuse+=vec3(1.,.53,.06)*1.19*exp(-sq((f-11.)/7.))*(1.-smoothstep(46.,57.,abs(P.y)));
 diffuse+=vec3(.96,.035,.247)*.41*exp(-sq((P.y+21.)/18.));}
 }
 if(tag==3.||tag==4.){diffuse*=.48;
 diffuse+=vec3(.12,.025,.014)*exp(-sq((P.y-114.)/48.));
 diffuse+=vec3(.047,.22,.57)*max(0.,n.y)*exp(-sq((P.x+59.)/56.));}
 if(tag==0.||tag==9.||tag==6.){
 vec3 alleyLight=vec3(mod(lp.x+10.,14.)-7.,lp.y+49.1,lp.z+27.4);
 vec3 stallLight=vec3(mod(lp.x+1.9,5.66)-2.83,lp.y+52.,lp.z+36.2);
 vec3 norm=vec3(n.x,n.y*.923+n.z*.385,-n.y*.385+n.z*.923);
 diffuse+=vec3(1.,.313,.064)*(14.*(.04+max(0.,dot(norm,-normalize(alleyLight))))/(1.+dot(alleyLight,alleyLight))+6.*(.045+max(0.,dot(norm,-normalize(stallLight))))/(.48+dot(stallLight,stallLight)));
 diffuse+=vec3(.03,.29,.73)*deck*(.18+max(0.,dot(n,vec3(-.7,.1,.5))))*(.14+.86*s);
 diffuse+=vec3(.057,.036,.014);
 if(street>0.&&lp.y< -42.){
 vec3 keyLantern=vec3(mod(lp.x+7.64,5.66)-2.83,lp.y+52.04,lp.z+36.22);
 vec3 floorBounce=vec3(1.,.38,.105);
 float gold=1./(1.+dot(keyLantern,keyLantern));
 diffuse+=floorBounce*7.21*gold*street*(.13+max(0.,dot(norm,-normalize(keyLantern))));
 if(tag==9.)diffuse+=street*vec3(.22,.068,.016)*sat(dot(norm,vec3(.73,.18,-.6)));
 if(tag==0.&&abs(lp.y+54.)<.14){
 sp+=vec3(1.,.46,.092)*.23*street*specular(n,V,normalize(-vec3(keyLantern.x,keyLantern.y*.923-keyLantern.z*.385,keyLantern.z*.923+keyLantern.y*.385)),.37);
 }
 }
 diffuse+=vec3(.004,.116,.46)*smoothstep(56.,100.,P.x)*max(0.,dot(n,vec3(.2,.86,.25)));
 if(lp.y>8.){
 vec3 d=vec3(mod(lp.x,6.4)-3.2,mod(lp.y-15.45+64.,133.55)-66.8,lp.z-(lp.y>95.?-21.4:52.8));
 diffuse+=vec3(14.,4.,.8)*(.15+max(0.,dot(norm,-normalize(d))))/(1.+dot(d,d));}
 diffuse+=vec3(.016,.264,1.32)*max(0.,dot(n,vec3(.16,.84,.46)))*(.41+.59*s);
 }
 sp*=.16;
 }else{
 vec3 side=normalize(vec3(.86,.54,-.24));
 float sil=pow(1.-abs(dot(n,V)),2.);
 direct=vec3(1.,.61,.23)*1.98;
 diffuse=vec3(.034,.02,.032)+vec3(1., .028,.135)*(.036+1.7*max(0.,dot(n,side)))+cool*(.09+1.18*max(0.,-dot(n,side)));
 sp+=vec3(.11,.44,1.)*specular(n,V,side,rough)*.45+rim*sil*.086;
 if(tag==15.||tag==14.){
 sp*=.06;diffuse*=.24;direct*=.24;
 vec3 edge=mix(vec3(.024,.27,.73),vec3(.96,.033,.055),smoothstep(-64.,92.,P.x));
 vec3 spot=normalize(vec3(sign(P.x)*.84,.55,-.62));
 float edgeL=max(0.,dot(n,spot));
 sp+=edge*edgeL*edgeL*(.05+.37*sil);
 if(tag==14.){
 diffuse+=vec3(.28,.07,.043)*max(0.,dot(n,vec3(.74,.41,.2)))+.11*edge;
 direct*=1.06;sp+=vec3(.026,.018,.013)*specular(n,V,L,.39);
 }else{
 sp+=vec3(.11,.066,.04)*pow(sat(dot(n,L)),4.)*.24;
 diffuse+=vec3(.04,.05,.13)*max(0.,dot(n,side));}
 }
 if(tag==13.){sp*=.18;diffuse*=.23;direct*=.33;sp+=vec3(.19,.026,.011)*pow(sat(R.y),8.);}
 if(tag==10.||tag==11.){
 base*=vec3(.44,.43,.31);sp*=.14;
 vec3 strip=vec3(1.,.57,.26)*pow(sat(dot(R,normalize(vec3(-.535,.39,.85)))),106.)*2.6;
 strip+=vec3(.103,.47,1.)*pow(sat(dot(R,normalize(vec3(-.92,.37,.29)))),81.)*2.3;
 strip+=vec3(1.,.047,.18)*pow(sat(dot(R,normalize(vec3(.71,.41,.56)))),142.)*2.1;
 sp+=strip+(.013+.96*fres)*vec3(.65,.2,.055);
 sp+=vec3(.025,.29,.81)*.85*exp(-sq((R.x-.43+.27*R.y)*9.))*pow(sat(R.z),3.);
 sp+=vec3(.037,.29,1.32)*1.13*exp(-sq((R.x+.58+.24*R.y)*9.))*pow(sat(R.z),2.);
 sp+=vec3(.037,.30,.88)*1.83*exp(-sq((R.x-.75-.123*R.y)*13.))*pow(sat(R.z),2.);
 sp+=vec3(1.,.023,.22)*.62*exp(-sq((R.x+.30+.15*R.y)*8.))*pow(sat(R.z),3.);
 }
 if(tag==14.)diffuse+=vec3(.45,.065,.018)*pow(sat(dot(V,-L)),2.);
 }
 if(outer && ext>0.){
 float directVisibility=visibility(P,n)*2.;
 vec3 sd=normalize(vec3(.707,.343,.612)),se=normalize(vec3(-.31,.85,.21));
 vec2 radius=vec2(.42,.91);float ww=1.91;
 for(int i=0;i<16;i++){
 radius=mat2(.7374,-.6755,.6755,.7374)*radius;
 directVisibility+=visibility(P+(sd*radius.x+se*radius.y)*ww*sqrt(float(i)+1.),n);}
 directVisibility/=18.;
 float coverage=smoothstep(.0,.79,ext);
 direct*=mix(1.,.24+.76*directVisibility,coverage);
 if(tag==10.||tag==11.||tag==12.){
 float distTail=(P.y+176.)*.00874;
 float tail=(1.-smoothstep(8.,53.,abs(P.x+12.)))*(1.-smoothstep(.72,1.38,abs(distTail)));
 float underBridge=(1.-smoothstep(0.,14.,abs(P.y)))*(1.-smoothstep(15.,48.,abs(P.x)));
 float rosin=smoothstep(.41,.89,noise(P.xy*1.7))*exp(-sq(P.x/32.)-sq((P.y-40.)/46.));
 float coverageMap=.18+.82*directVisibility;
 sp*=mix(1.,.59+.41*coverageMap,coverage);
 if(tag==10.){
 // Coloured ground exposed at the shoulder, the bouts, and around the feet.
 vec2 uv=P.xy;
 float old=fb(uv*.027),patina=fb(uv*.172+vec2(16.,3.));
 float wear=exp(-sq((uv.x-116.)/55.)-sq((uv.y-259.)/116.))+
 .83*exp(-sq((uv.x+153.)/78.)-sq((uv.y+215.)/87.))+
 .64*exp(-sq((uv.x+86.)/32.)-sq((uv.y-7.)/65.))+
 .54*exp(-sq((uv.x-39.)/23.)-sq((uv.y+12.)/33.));
 float fringe=1.-smoothstep(64.,68.,P.z);
 float loss=smoothstep(.53,1.42,wear*.71+.54*fringe+.73*(old-.35)+.83*(patina-.46)+.29*(noise(uv*1.77)-.5));
 vec2 ray=rot(.26)*uv;float lines=noise(ray*vec2(3.13,.036)+12.);
 float cracks=smoothstep(.799,.97,lines)*(.14+.86*patina)*(1.-smoothstep(.26,1.12,fwidth(ray.x)));
 float scratches=0.;
 for(int j=0;j<2;j++){
 vec2 p=uv+float(j)*25.5,cell=floor(p/51.),mid=mod(p,51.)-25.5;
 vec2 sc=rot(4.3*hash(cell+float(j))-.73)*mid;
 float hairs=noise(vec2(sc.x*1.62+.013*sc.y,sc.y*.066)+cell*36.7);
 scratches+=smoothstep(.796,.97,hairs)*(1.-smoothstep(10.,25.,length(mid)))*(.25+.75*old);
 }
 float pores=texture2D(randomMap,uv*vec2(1.14,.139)/512.).b;
 float removal=coverage*sat(.69*loss+.51*cracks+.3*scratches);
 base*=mix(vec3(1.),vec3(.53+.8*old+.22*pores,.44+1.46*old,.42+1.64*old),coverage);
 base=mix(base,vec3(.38,.095,.016)*(.36+patina*.98),removal);
 base*=1.-.14*coverage*(1.-smoothstep(.11,.67,abs(P.x)));
 sp*=1.-coverage*(.86*loss+.24*patina+.17*cracks+.54*scratches);
 sp+=vec3(.087,.053,.029)*coverage*(scratches+.37*cracks)*(.11+.89*nL);
 base=mix(base,vec3(.46,.225,.146),.41*rosin*coverage);
 sp*=1.-.36*rosin*coverage;
 ao*=1.-.41*coverage*max(tail,underBridge);
 }
 }
 if(tag==14.){
 float structure=pow(.5+.5*sin(12.*P.y+6.*fb(P.xz*.16)),5.);
 float creases=pow(.5+.5*sin(P.y*1.2+sin(P.x*.48)+.4*P.z),16.);
 base*=1.-coverage*(.086*structure+.13*creases);
 diffuse+=vec3(.34,.048,.014)*pow(sat(dot(-L,n)*.48+.5),3.)*coverage;
 sp+=vec3(.071,.043,.017)*specular(n,V,normalize(vec3(-.18,.39,.68)),.46)*coverage;
 }
 if(tag==11.&&abs(P.y)<4.4&&P.z>78.&&abs(P.x)<52.){
 // The bridge is cut from unvarnished maple.
 vec2 mapleCoord=vec2(P.x+.014*P.z,P.z+P.y);
 float pores=fb(mapleCoord*vec2(.45,2.2));
 float flecks=fb(mapleCoord*vec2(1.13,.64));
 float bars=cos(2.1*P.x+.34*pores+.9*fb(mapleCoord*.087));
 vec3 exposed=vec3(.57,.322,.164)*(.72+.41*flecks+.11*bars+.17*pores);
 float grooves=abs(mod(P.x,15.6)-7.8);
 exposed*=1.-.61*(1.-smoothstep(.45,1.82,grooves))*smoothstep(150.,168.,P.z);
 base=mix(base,exposed,coverage);
 sp*=1.-.958*coverage;rough=mix(rough,.67,coverage);
 vec3 polish=normalize(vec3(n.x,n.y,n.z));
 vec3 bounce=vec3(.213,.114,.091)+vec3(.361,.154,.082)*sat(-polish.y)+cool*(.091+.34*sat(-polish.x));
 diffuse=mix(diffuse,bounce,coverage);
 ao*=1.-coverage*(.45*(1.-smoothstep(81.,104.,P.z))+.18*(1.-smoothstep(1.,4.,abs(P.y))));
 
 }
 if(tag==15.){
 // Soft grazing sheen and twill instead of polished highlights on the concert coat.
 float wool=texture2D(randomMap,Lp.xz*.14+Lp.y*.27).g;
 float weft=.12*cos(dot(Lp.xy,vec2(41.,73.))*6.28);
 sp*=mix(1.,(.18+.29*directVisibility)*(.61+.62*wool+weft),coverage);
 base*=1.+coverage*(.44*(wool-.5)+weft);
 direct*=mix(1.,.45,coverage);
 }
 if(tag==14.){
 float flex=smoothstep(0.,9.,Lp.z);
 float warm=fb(Lp.xy*.22);
 float tendon=exp(-sq((Lp.x+.92*Lp.y-7.)/2.8))*smoothstep(23.,46.,Lp.y);
 float fold=exp(-sq((Lp.y-12.+1.2*sin(.24*Lp.x))/1.1))+
 .67*exp(-sq((Lp.y+3.+sin(Lp.x*.29))/1.1));
 float dark=flex*sat(.27*fold+.22*tendon+.19*warm);
 base*=mix(vec3(1.),vec3(.89, .82,.83)*(.97+.24*(warm-.5)-dark),coverage);
 sp*=mix(1.,.35+.26*warm,coverage);
 diffuse*=1.-.24*coverage;direct*=1.-.18*coverage;
 diffuse+=coverage*vec3(.055,.014,.006)*sat(.4+dot(n,L)*.53);
 }
 }
 vec3 light=(base*(diffuse+nL*direct)*(1.-.53*metal)+sp+direct*reflectance*specular(n,V,L,rough))*ao+base*glow;
 if(tag==16.)light+=vec3(.92,.67,.29)*(.21+.86*pow(1.-abs(dot(n,V)),3.));
 if(tag==16.&&ext>0.&&P.y< -99.&&P.z>112.&&abs(P.x)<22.){
 float bind=smoothstep(-104.,-112.,P.y)*smoothstep(-126.,-120.,P.y);
 vec3 silk=P.x< -11.?vec3(.16,.043,.023):P.x<0.?vec3(.022,.072,.23):P.x<11.?vec3(.13,.15,.056):vec3(.24,.022,.028);
 light=mix(light,silk*(.41+1.1*sat(nL)+.26*cos(P.y*14.))+.1*sp,bind*ext);
 }
 if(tag==29.){vec3 r=-V;
 float foot=pow(sat(dot(normalize(vec3(.117,.15,1.)),r)),19.);
 light=vec3(.003,.003,.008)+vec3(.006,.071,.23)*foot+vec3(.18,.007,.04)*sq(sat(-r.x))*smoothstep(.16,.94,r.y);}
 if(tag==4.&&P.x>65.)light+=vec3(.007,.061,.229)*exp(-sq((P.z-13.)/43.))+vec3(.63,.106,.016)*exp(-sq((P.z+13.)/15.)-sq((P.y+26.)/50.));
 if(tag==3.||tag==4.)light+=vec3(.32,.035,.03)*exp(-sq((P.y-204.)/52.))*smoothstep(-100.,55.,P.x);
 if(!outer||ext<.995){
 float d=distanceP;
 if(outer&&V.z<-.003)d=min(d,max(0.,(78.-cameraPosition.z)/(-V.z)));
 float fog=1.-exp(-.0027*d);
 vec3 air=mix(vec3(.002,.105,.30),vec3(.009,.025,.155),sat(.52-V.x*.64));
 light=mix(light,air,fog*.76*(1.-ext));
 if(tag==1.&&P.x>0.)light+=vec3(.048,.12,.34)*exp(-sq((P.y-36.)/24.));
 if(tag==5.)light+=vec3(1.,.41,.058)*.28*pow(max(0.,dot(n,normalize(vec3(-1.,.3,.1)))),3.);
 if(d>1.&&(1.-ext)>.001){
 vec3 sun=shaft(cameraPosition,-V,d,1.,key,rim)+shaft(cameraPosition,-V,d,-1.,key,rim);
 light+=sun*(1.-ext)*(.65+.42*max(0.,-V.z));
 }
 }
 if(outer){
 float f=smoothstep(330.,4500.,distanceP)*.42;
 light=mix(light,vec3(.012,.018,.04)+rim*.04*(.5-.4*V.x),f);
 if(ext>.01){
 vec3 L1=normalize(vec3(-651.,440.,-880.)-cameraPosition),L2=normalize(vec3(653.,430.,-825.)-cameraPosition);
 float a=pow(sat(dot(-V,L1)),42.),b=pow(sat(dot(-V,L2)),61.);
 light+=ext*smoothstep(170.,2000.,distanceP)*(a*vec3(.017,.079,.169)+b*vec3(.166,.022,.039));
 }

 }
 gl_FragColor=vec4(light,1.);
}`;
const standard=new T.ShaderMaterial({uniforms,vertexShader,fragmentShader:frag,side:T.DoubleSide}),moving=new T.ShaderMaterial({uniforms,vertexShader,fragmentShader:frag,defines:{MOVE:1},side:T.DoubleSide});
const quadV=`varying vec2 q;void main(){q=uv;gl_Position=vec4(position.xy,0.,1.);}`;
const postScene=new T.Scene(),pCam=new T.OrthographicCamera(-1,1,1,-1,0,1);
function screen(fragmentShader){return new T.ShaderMaterial({vertexShader:quadV,fragmentShader,uniforms,depthTest:false,depthWrite:false})}
const quad=new T.Mesh(new T.PlaneGeometry(2,2));quad.frustumCulled=false;postScene.add(quad);
const blur=screen(`varying vec2 q;uniform sampler2D hdr;
void main(){vec3 a=texture2D(hdr,q,2.).rgb;gl_FragColor=vec4(max(vec3(0.),a-.87),1.);}`);
const display=screen(common+`
varying vec2 q; uniform sampler2D hdr,bright,depth2;
float depth(vec2 x){return nearFar.x/(1.-textureLod(depth2,x,0.).r*(1.-nearFar.x/nearFar.y));}
vec3 aces(vec3 a){return clamp((a*(2.51*a+.03))/(a*(2.43*a+.59)+.14),0.,1.);}
void main(){
 vec2 px=1./resolution;vec3 v=texture2D(hdr,q).rgb;
 float z=depth(q),occ=0.;float circle=clamp(aperture*abs(1.-focus/z),0.,.024);
 vec2 t=vec2(.77,.639);
 float w=1.;
 for(int i=0;i<12;i++){
 float l=(float(i)+.5)/12.;t=mat2(-.737,.675,-.675,-.737)*t;
 float dz=(z-depth(q+px*t*(2.+14.*l)))/z;
 occ+=smoothstep(.0008,.008,dz)*(1.-smoothstep(.01,.075,dz));
 if(circle>.00045){
 vec2 b=q+t*sqrt(l)*circle*vec2(1.25,1.);
 float k=smoothstep(-.17,-.03,(depth(b)-z)/z);
 v+=textureLod(hdr,b,clamp(log2(circle*resolution.y*.24),0.,3.)).rgb*k;w+=k;}
 }
 v/=w;v*=1.-.065*occ;
 v+=texture2D(bright,q,1.).rgb*.15+texture2D(bright,q,3.).rgb*.18+texture2D(bright,q,4.).rgb*.12;
 v*=1.08-.32*dot(q-.5,q-.5);
 v=pow(aces(max(v,vec3(0.))),vec3(.454545));
 v+=(hash(gl_FragCoord.xy+floor(tm*60.))-.5)*.014;gl_FragColor=vec4(v,1.);
}`);
function target(w,h,depthBuffer,generateMipmaps=true){
 let tar=new T.WebGLRenderTarget(w,h,{type:T.HalfFloatType,depthBuffer,generateMipmaps,minFilter:generateMipmaps?T.LinearMipmapLinearFilter:T.LinearFilter});
 if(depthBuffer)tar.depthTexture=new T.DepthTexture(w,h,T.UnsignedIntType);return tar}
const accum=target(2,2,false);
U("sampleMap",rtPlaceholder());
function rtPlaceholder(){return null}
U("subframes",3);
const combine=screen(`varying vec2 q;uniform sampler2D sampleMap;uniform float subframes;
 void main(){gl_FragColor=vec4(texture2D(sampleMap,q).rgb/subframes,1.);}`);
combine.blending=T.AdditiveBlending;combine.transparent=true;
const rt=target(2,2,true),br=target(2,2,false),sh=target(3072,3072,true,false);
uniforms.depth2.value=rt.depthTexture;uniforms.hdr.value=rt.texture;uniforms.bright.value=br.texture;
const stageShadow=target(3072,3072,true,false),sunCam=new T.PerspectiveCamera(76,1,260,2190),shadowPass=new T.MeshDepthMaterial({side:T.DoubleSide});
function shadows(){
 let sc=new T.PerspectiveCamera(106,1,53,445);sc.position.set(-42,48,161);sc.lookAt(0,-42,-26);sc.updateMatrixWorld();
 uniforms.shadowMat.value.multiplyMatrices(sc.projectionMatrix,sc.matrixWorldInverse);
 scene.overrideMaterial=new T.MeshDepthMaterial({side:T.DoubleSide});
 plates.visible=outside.visible=breath.visible=false;
 renderer.setRenderTarget(sh);renderer.render(scene,sc);uniforms.shadowTex.value=sh.depthTexture;
 plates.visible=outside.visible=breath.visible=true;scene.overrideMaterial=null;renderer.setRenderTarget(null)
}
function size(w){let h=Math.round(w*1.25);renderer.setSize(w,h,false);rt.setSize(w,h);accum.setSize(w,h);br.setSize(Math.round(w/4),Math.round(h/4));uniforms.resolution.value.set(w,h)}
const innerMat=new T.Matrix4();
function stagePass(){
 if(uniforms.ext.value<=0){
 uniforms.shadowMat.value.copy(innerMat);uniforms.shadowTex.value=sh.depthTexture;return}
 sunCam.position.set(-520,570,685);sunCam.lookAt(0,95,0);sunCam.updateMatrixWorld();
 uniforms.shadowMat.value.multiplyMatrices(sunCam.projectionMatrix,sunCam.matrixWorldInverse);
 scene.overrideMaterial=shadowPass;village.visible=breath.visible=rig.visible=false;
 renderer.setRenderTarget(stageShadow);renderer.render(scene,sunCam);
 village.visible=breath.visible=rig.visible=true;scene.overrideMaterial=null;
 uniforms.shadowTex.value=stageShadow.depthTexture;
}
function draw(shutter=-1){
 if(shutter>=0){
 uniforms.sampleMap.value=rt.texture;quad.material=combine;
 const interval=(a,b)=>shutter>=a&&shutter<b;
 const count=(interval(4.1,4.94)||interval(37.91,38.46))?15:(interval(3.75,15)||interval(20.72,22.67)||interval(25,26.88)||interval(28.1,30)||interval(36.62,39.74))?7:3;
 uniforms.subframes.value=count;
 for(let i=0;i<count;i++){
 let mid=(count-1)/2,j=i===count-1?mid:i<mid?i:i+1;
 pose((shutter+(j+.5)/(120*count))%40);stagePass();
 renderer.setRenderTarget(rt);renderer.render(scene,cam);
 renderer.setRenderTarget(accum);renderer.autoClear=(j===0);renderer.render(postScene,pCam);renderer.autoClear=true
 }
 uniforms.hdr.value=accum.texture
 }else{
 stagePass();renderer.setRenderTarget(rt);renderer.render(scene,cam);uniforms.hdr.value=rt.texture
 }
 quad.material=blur;renderer.setRenderTarget(br);renderer.render(postScene,pCam);
 quad.material=display;renderer.setRenderTarget(null);renderer.render(postScene,pCam)
}
