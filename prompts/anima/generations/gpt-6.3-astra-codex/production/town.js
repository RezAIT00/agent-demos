const t=village,wood=0x673420,ink=0x231418,lacquer=0x82251b,bronze=0xb06a35,linen=0xe2b97e;
const roofs=[0x163949,0x204958,0x242638,0x394154,0x633031,0x863d25,0x304242],fabric=[0xb13b28,0xd88732,0xb32442,0x268794,0x354471,0xc58b60,0x781b35,0x167378],suits=[0x252736,0x9a4b2b,0x113147,0x4b2343,0x504931,0x652931,0x183d42,0x432729];
const count={buildings:0,people:0,lanterns:0},plazas=[],residents=[];
let awning=grid(16,9,(u,v)=>[u-.5,-.25*v-.11*sin(v*PI)+.055*(2*u-1)**2,v]);
let roof=grid(28,12,(u,v)=>[(u-.5),.08*(2*u-1)**6*(.3+.7*v)-.32*v-.066*sin(v*PI),v]);
const barrel=lathe([[.01,-.5],[.79,-.5],[1,-.33],[1,0],[.95,.38],[.74,.5],[.01,.5]],12),skirt=lathe([[.01,-.5],[1,-.5],[.81,-.2],[.6,.34],[.65,.5],[0,.5]],12),lampBody=lathe([[0,-.55],[.63,-.5],[.94,-.31],[1,0],[.91,.34],[.65,.5],[0,.55]],14);
function lamp(x,y,z,r=.23,chain=.4,c=0xff8821,rich=true){
 let ph=rr(0,TAU);count.lanterns++;anim=[ph,x,y+chain,100];
 if(rich)line(t,[x,y,z],[x,y+chain,z],.014,ink);
 add(t,lampBody,c,7,V(x,y,z),[r,2.65*r,r]);
 if(rich){for(let s of [-1,1])cylinder(t,x,y+s*r*1.33,z,r*.68,r*.34,ink,0,null,rod);
 line(t,[x,y-r,z],[x,y-2.49*r,z],r*.071,lacquer);egg(t,x,y-2.33*r,z,r*.14,r*.39,r*.14,lacquer)}
 anim=null
}
function swag(x,y,z,X,Y,Z,slump,num,rich=true){
 let prev=[x,y,z],c=pick([0xff7727,0xffae42,0xff411a,0xffc976,0xff6638]);
 for(let i=1;i<=num;i++){
 let u=i/num,p=[mix(x,X,u),mix(y,Y,u)-slump*4*u*(1-u),mix(z,Z,u)];line(t,prev,p,.026,ink);if(i<num)lamp(p[0],p[1]-.33,p[2],rr(.132,.225),.33,i%4?c:0xffcc73,rich);prev=p}
}
function house(x,y,z,w,d,n,rich){
 count.buildings++;let h=rr(2.68,3.45),cl=pick([0xc18047,0xcc904f,0x773421,0xdcab71,0x9b5538,0x985643]),tile=pick(roofs),beam=pick([wood,ink,0x481f16,0x381e1e]),over=rr(.54,1.17);
 box(t,x,y+h*n*.5,z,w,h*n,d,cl);
 for(let j=0;j<n;j++){
 let k=y+j*h,f=z+d*.5;
 box(t,x,k+.16,z,w+.34,.32,d+.4,beam);box(t,x,k+h-.18,z,w+.21,.24,d+.2,beam);
 let num=max(2,Math.round(w/1.91)),step=w/num;
 for(let l=0;l<=num;l++){
 let a=x-w/2+l*step;box(t,a,k+h/2,f,.16,h,.22,beam);
 if(l<num){
 let door=j==0&&l==1,b=a+step/2,m=door?2.21:1.37,yc=k+(door?1.36:1.64);
 box(t,b,yc,f+.03,step*.88,m+.25,.15,ink);
 if(!door||rng()>.4){
 let lit=rng()<.69;box(t,b,yc,f+.125,step*.71,m,.07,lit?pick([0xff9b41,0xffd27a,0xf67f2c,0xf67f39,0xd1591d]):0x24333a,lit?8:0);
 for(let a=1;a<(rich?5:2);a++)box(t,b+step*.71*(a/(rich?5:2)-.5),yc,f+.18,.049,m,.06,beam);
 if(rich)for(let s of [-.27,.26])box(t,b,yc+s*m,f+.178,step*.76,.048,.058,beam)
 }
 if(rich)box(t,b,yc-m/2-.11,f+.2,step*.94,.107,.42,beam)
 }}
 for(let s of [-1,1]){
 box(t,x+s*w*.5,k+h*.51,z,.17,h,.23,beam);
 box(t,x+s*w*.5,k+h*.54,z+.81,.19,1.51,1.21,ink);
 box(t,x+s*(w*.5+.1),k+h*.54,z+.81,.062,1.22,1,rng()>.5?0xee8525:0x211728,8)}
 if(j>0&&rng()>.44){
 box(t,x,k+.12,f+.41,w+.56,.28,1.21,wood);
 box(t,x,k+1.14,f+.9,w+.46, .095,.103,beam);
 for(let i=0;i<=num*(rich?4:2);i++)box(t,x+(i/(num*(rich?4:2))-.5)*w,k+.64,f+.9,.073,1.06,.073,lacquer)}
 if(j===n-1||rng()<.26){
 let W=w+over*2,y0=k+h+.76,H=j==n-1?rr(4.8,7.32):2.92;
 for(let s of [1,-1]){
 let D=d/2+over;add(t,roof,tile,0,V(x,y0,z),[W,H,D],[0,s==1?0:PI,0]);
 let ht=y0-.32*H;box(t,x,ht-.13,z+s*D,W,.28,.24,beam);
 if(rich)for(let i=0;i<=28;i++){let v=i/28-.5;
 line(t,[x+W*v,y0+.025*H*(2*v)**6,z],[x+W*v,ht+.08*H*(2*v)**6,z+s*D],.048,tile);
 box(t,x+W*v,ht-.15,z+s*(D-.45),.13,.19,1,wood,0,[s*.14,0,0])}
 }
 line(t,[x-W*.53,y0,z],[x+W*.53,y0,z],.193,beam);
 }
 }
 box(t,x,y+h*n-.27,z,w-.15,1.37,d*.71,cl);
 if(rng()>.36)lamp(x-w*.34,y+2.33,z+d*.5+.66,.25,.72,pick([0xff4017,0xff8122,0xffc46a]),rich)
}
function rail(x,y,z,w,rich=true){
 let n=Math.ceil(w/2.2);
 for(let i=0;i<=n;i++){let a=x-w*.5+w*i/n;box(t,a,y+.54,z,.156,1.16,.156,wood);if(rich)cylinder(t,a,y+1.154,z,.115,.063,bronze,6,null,rod)}
 for(let h of [.34,.97])box(t,x,y+h,z,w,.109,.11,h>.7?lacquer:ink)
}
function deck(x,h,d,w,l,rich){
 box(t,x,h-.62,d,w,1.14,l,wood);plazas.push([x,h,d,w,l]);
 if(rich){for(let j=0;j<l/.36;j++)box(t,x,h-.061,d-l/2+j*.36,w,.119,.349,pick([0x925630,0x9c5e3c,0x744233,0xab7142]));
 if(h!==-54||d!==-49)rail(x,h,d+l/2-.25,w)
 }else rail(x,h,d+l*.5,w,false);
 for(let i=-w/2+.82;i<w/2;i+=3.7){
 let z=d+l*.5;box(t,x+i,h-.89,z-.38,.36,.64,2.33,ink);
 line(t,[x+i,h-.62,z-.62],[x+i,h-9,z-6],.22,wood)
 }}
const citizen=grid(20,10,(u,v)=>{let a=u*TAU,r=.78+.18*sin(v*PI)+.052*cos(a*8+v*3)+.085*sin(a*3+v)-.23*max(0,v-.84)*5.8;return [r*cos(a),v-.5,r*sin(a)]});
const pleats=grid(24,9,(u,v)=>{let a=u*TAU,r=(.97-.364*v+.05*cos(a*9+v*1.9));return [r*cos(a),v-.5+.019*sin(a*5),r*sin(a)]});
const brush=lathe([[.143,-.46],[.167,-.42],[.117,-.12],[.051,.28],[0,.4]],10);
const skinSet=[0x824531,0x613325,0x9e6446,0xa26841,0x774637],tempRand=noiseGen(231);
function human(x,y,z,a=0,role=0,rich=true){
 count.people++;let h=rr(.913,1.085),ph=rr(0,TAU),skin=pick(skinSet),coat=pick(fabric),hair=pick([0x170e0b,0x251611,0x352324,0x503124]),pants=pick(suits),long=rng()>.54;
 if(role==0)a=ph>PI?1.52:-1.54;
 let f=(u,v,w)=>[x+h*(u*cos(a)+w*sin(a)),y+h*v,z+h*(w*cos(a)-u*sin(a))],pose=role==0?rr(.87,2.55):0,cycles=floor(rr(27,41));
 residents.push({x,y,z,ph,pose});
 function act(n,v=.95){anim=[ph,y+h*v,pose,n]}
 function head(u,v,w,r,s,b,c){egg(t,...f(u,v,w),r*h,s*h,b*h,c,9,[0,a,0])}
 function part(A,B,r,d,c){line(t,f(...A),f(...B),r*h,c,9,rod,d*h)}
 act(.01);
 let leanF=role==1?.163:rr(-.023,.05);
 add(t,citizen,coat,9,V(...f(0,1.209,leanF*.51)),[.209*h,.52*h,.155*h],[-leanF,a,0]);
 head(0,1.369,leanF*.75,.219,.109,.134,coat);
 head(0,.967,0,.175,.148,.138,pants);
 part([0,1.3,leanF],[0,1.57,leanF],.071,.073,skin);
 head(0,1.605,leanF+.019,.098,.136,.106,skin);
 head(0,1.661,leanF-.014,.111,.103,.117,hair);
 head(0,1.61,leanF-.054,.105,.113,.093,hair);
 if(rich){
 for(let s of [-1,1]){
 head(s*.041,1.629,leanF+.114,.025,.008,.011,hair);
 head(s*.042,1.61,leanF+.117,.019,.006,.008,0x180e0a);
 head(s*.088,1.642,leanF-.003,.017,.061,.072,hair);
 }
 head(0,1.561,leanF+.114,.029,.006,.006,0x653625);
 head(0,1.485,leanF+.006,.129,.04,.113,ph>3?0x472829:coat);
 if(ph>3.8){head(0,1.536,leanF+.069,.075,.069,.063,hair)}
 if(ph>1&&ph<2.9)for(let j=0;j<5;j++)head(0,1.602-j*.065,leanF-.126-j*.004,.057,.062,.048,hair)
 }
 head(0,1.61,leanF+.116,.023,.034,.026,skin);
 if(long)head(0,1.649,leanF-.132,.072,.079,.073,hair);
 if(rng()<.32){cylinder(t,...f(0,1.716,leanF),.226*h,.035,0xbc864d,0,null,rod);head(0,1.759,leanF,.14,.059,.141,0xca914b)}
 if(long)add(t,pleats,pants,9,V(...f(0,.704,0)),[.27*h,.743*h,.23*h],[0,a,0]);
 if(rich){
 head(0,1.062,.019,.201,.041,.152,ph>3?0x502417:0xc59857);
 part([-.134,1.489,leanF+.04],[.094,1.095,.147],.015,.021,ph>3?wood:linen);
 part([.135,1.486,leanF+.05],[.01,1.237,.158+leanF*.54],.016,.019,ph>3?wood:linen);
 for(let s of [-1,1])head(s*.087,1.59,leanF,.025,.035,.028,skin)
 }
 for(let s of [-1,1]){
 let k=rr(-.06,.07);
 act(s*(cycles+.18));
 part([s*.097,.922,0],[s*.108,.51,.041+k],.099,.089,pants);
 part([s*.108,.51,.041+k],[s*.12,.126,-.031],.073,.063,pants);
 head(s*.12,.084,.041,.083,.075,.141,0x221313);
 act(role==0?-s*(cycles+.18):s*.57,1.38);
 let j=[s*.19,1.397,leanF*.83],e=[s*.266,1.113,leanF+.036+k],hand=[s*.285,.897,.133+k];
 if(role==1)hand=[s*.11,1.14+s*.126,.493];
 if(role==2)hand=[s*.136,1.43+s*.18,.283];
 if(role==3){hand=[s*.194,1.21,.355];e=[s*.267,1.093,.168]}
 if(role==4){hand=[s*.149,1.325+s*.24,.266];e=[s*.279,1.135,.126]}
 part(j,e,.077,.084,coat);part(e,hand,.067,.071,coat);
 head(...e,.077,.083,.08,coat);
 if(rich){let p=e.map((x,i)=>x*.27+hand[i]*.73);
 head(...p,.073,.075,.074,coat);}head(...hand,.054,.076,.052,skin);
 if(role==1&&s==1){part([.18,1.64,.23],[-.18,.18,.9],.022,.024,wood);add(t,brush,0xb67531,9,V(...f(-.18,.136,.936)),[.9,.315,.66],[0,a,.28])}
 }
 if(role==3){act(.01);add(t,barrel,0xa55d2b,0,V(...f(0,1.196,.369)),[.231,.32,.18]);for(let i=0;i<7;i++)head(rr(-.14,.14),1.36,rr(.25,.48),.061,.06,.061,0xf38621)}
 anim=null
}
const counters=[];
function booth(x,y,z,w=4.1){
 counters.push({x,y,z,w});
 let color=pick(fabric),stain=pick([0x65351e,0x592517,0x8d4731]);
 for(let s of [-1,1]){
 box(t,x+s*(w*.5-.19),y+1.38,z,.11,2.78,.12,wood);
 box(t,x+s*(w*.5-.22),y+1.17,z+1.66,.105,2.34,.105,wood);
 }
 add(t,awning,color,9,V(x,y+2.89,z-.37),[w,1.99,2.65]);
 for(let j=0;j<12;j++){let u=(j+.5)/12-.5;
 anim=[rr(0,5),x,y+2.62,75];box(t,x+w*u,y+2.24+.11*(u*2)**2,z+2.28,w*.082,rr(.32,.45),.042,j%4?color:linen,9);anim=null}
 box(t,x,y+.78,z+1.49,w-.32,.21,.94,stain);
 box(t,x,y+.48,z+1.76,w-.45,.63,.085,stain);
 for(let j=0;j<21;j++)box(t,x+w*(j/23-.431),y+.47,z+1.823,.075,.64,.076,wood);
 for(let k=0;k<5;k++)box(t,x,y+.18+k*.53,z-.038,w-.27,.083,.49,wood);
 for(let j=0;j<12;j++){
 let dx=x+w*(j/13-.425);
 for(let k=1;k<4;k++)add(t,barrel,tempRand()<.5?0x7c3416:0xe4ab63,0,V(dx,y+.335+k*.53,z+.012),[.117,.24,.116]);
 if(j%2==0)lamp(dx,y+2.217,z+1.33,.098,.3,0xff9d2c,false)
 }
 for(let j=0;j<4;j++){let a=x+w*(j/4-.37),c=pick([0xfb9123,0xd73919,0xc9441d,0xa1af43,0xecef95]);
 box(t,a,y+.9,z+1.48,w*.216,.15,.73,wood);
 for(let k=0;k<24;k++)egg(t,a+rr(-.31,.31),y+rr(1,1.15),z+rr(1.18,1.73),.069+tempRand()*.035,.054+tempRand()*.112,.071,c)}
 lamp(x-w*.36,y+1.95,z+2.35,.253,.56);human(x,y,z+.56,rr(-.55,.55),pick([2,3]))
}
for(let j=-6;j<=13;j++){
 let h=-54+j*18.2,bd=h<-100?143:h>92?100:85;region=j+10;
 for(let x=-bd+4;x<bd;){
 let w=rr(5.32,10.71),d=rr(4.65,7.5),z=(-arch(x,h/cs)-h*sn)/cs+rr(7.7,10.4),rich=j>=-2&&j<=2;
 if(j==1&&abs(x-40)<17){x+=w+.34;continue}
 if(z+9<(64-sn*h)/cs&&abs(x)<breadth(clamp(h*cs-z*sn,-300,390))-12){
 house(x,h,z,w,d,Math.floor(rr(1.43,rich?3.95:4.95)),rich);
 if(rng()<.6)human(x,h,z+d*.5+1.7,rr(-1.7,1.7),pick([0,1,2,3]),false);
 }
 x+=w+rr(.33,1.58)
 }
 let df=(-75-h*sn)/cs+10.92;if(j==0)df=-49;
 deck(0,h,df,bd*2,18.8,abs(j)<2);
 if(j%2==0)swag(-bd+9,h+5.2,df+9,bd-8,h+6.2,df+9,3.61,75,false);
}
region=0;
deck(46,-54,-36,148,20,true);
for(let j=0;j<23;j++){
 let x=-19+5.66*j;if(x>29&&x<49)continue;
 booth(x,-54,-38.54+rr(-.54,.33),rr(4.36,5.23));
}
for(let j=0;j<115;j++){
 let x=rr(-31,116),z=rr(-35.14,-27.59);if(z> -32.04&&z< -30.22)z-=2.01;
 human(x,-54,z,rr(-3.1,3.1),pick([0,0,1,2,3,4]));
}
for(let j=0;j<12;j++){
 let x=-46+14*j;box(t,x,-51.03,-27.4,.175,6.3,.175,wood);swag(x,-48,-27.4,x+14,-48,-27.4,.81,8);
 if(j%2==0)swag(x,-48,-27.4,x+7,-47,-39.8,1.36,8)
}
for(let j=0;j<18;j++){
 let x=24+j*1.81;human(x,-35.8,-61.7+rr(-1.7,1.5),rr(2.61,3.6),pick([2,4,0]));
}
for(let s of [-1,1]){
 deck(121*s,-54,-31.22,40,8.8,true);
 for(let j=0;j<20;j++)human(s*rr(105,138),-54,rr(-34,-28),rr(-2.2,2.2),pick([0,3,2,1]));
 for(let j=0;j<25;j++){
 let x=s*(91+j*.56);box(t,x,-54+j*.261,-36,.65,.31,3.3,wood);
 }
 for(let j=0;j<4;j++){
 let a=V(s*123,-52+j*37,-22),b=V(-s*119,-51+j*37,-13);
 if(j==0)continue;
 swag(...a.toArray(),...b.toArray(),19,88,false);
 }
}
deck(-95,-88,-24,51,14,true);
for(let i=0;i<16;i++)human(rr(-117,-72),-88,rr(-29,-19),rr(-PI,PI),pick([0,2,3,4]));
swag(-126,-80,-19,-71,-79,-17,6.2,23);
function pagoda(x,h,z,w,n){
 deck(x,h,z,w+2.7,w+2.7,true);count.buildings++;
 for(let j=0;j<n;j++){
 let y=h+j*4.42,W=w*(1-j*.098);
 box(t,x,y+1.59,z,W*.72,3.18,W*.72,lacquer);
 for(let s of [-1,1]){
 box(t,x,y+1.65,z+s*W*.36,W*.69,1.84,.1,0xffaa38,8);
 box(t,x+s*W*.36,y+1.65,z,.12,1.84,W*.69,0xff7d26,8);
 for(let i=0;i<17;i++){let u=(i/16-.5)*W*.7;
 box(t,x+u,y+1.77,z+s*W*.369,.1,2.32,.16,ink);box(t,x+s*W*.369,y+1.77,z+u,.16,2.32,.1,ink)}
 for(let b of [-1,1]){lamp(x+b*W*.38,y+2.16,z+s*W*.38,.277,.72);line(t,[x+b*.5*W,y+2.8,z+s*W*.5],[x+b*.54*W,y+3.77,z+s*W*.54],.088,gilt,6)}
 }
 let tile=pick([0x203947,0x271621,0x324750]);
 add(t,grid(48,9,(u,v)=>{let a=TAU*u,b=1/max(abs(cos(a)),abs(sin(a))),r=b*(1-.96*v)*.54;return [r*cos(a),.2*(b-1)*(1-v)+v*v*.326,r*sin(a)]}),tile,0,V(x,y+2.69,z),[W,W,W]);
 for(let s of [-1,1]){line(t,[x-W*.54,y+2.71,z+s*W*.54],[x+W*.54,y+2.71,z+s*W*.54],.085,bronze);
 line(t,[x+s*W*.54,y+2.71,z-W*.54],[x+s*W*.54,y+2.71,z+W*.54],.085,bronze)}
 }
 cylinder(t,x,h+n*4.42,z,.127,6,bronze,6);egg(t,x,h+n*4.42+2.1,z,.31,.68,.31,gilt,6)
}
pagoda(-92,-110,-2,10.5,5);pagoda(-71,-98,-6,12,4);pagoda(-50,-87,-8,9,5);pagoda(-14,-72,-14,12,4);pagoda(25,-55,-10,10,6);pagoda(69,-53,-10,11,5);
for(let i=0;i<5;i++){let x=-104+i*32,h=-106+12*i;
 swag(x,h,-2,x+32,h+12,-8,5.48,16)}
window.count=count;
// The galleries are hung from plugged joists along the linings.
function gallery(x,h,z,w,d,lanes=2){
 deck(x,h,z,w,d,true);rail(x,h,z-d*.49,w);
 for(let i=-w/2;i<=w/2;i+=6.4){
 let a=x+i;
 box(t,a,h+1.73,z+d*.42,.155,3.69,.155,wood);
 box(t,a,h+3.46,z+d*.42,1.44,.136,.23,wood);
 lamp(a-.49,h+2.69,z+d*.42,.263,.76,0xff9321);
 lamp(a+.49,h+2.79,z+d*.42,.206,.71,0xff4819);
 if(i+6.4<w/2+.1)swag(a,h+3.51,z+d*.42,a+6.4,h+3.51,z+d*.42,.47,5);
 if(h>0&&i!==-w/2)for(let s of [-1,1]){
 let topY=(arch(a,0)-sn*h)/cs;
 line(t,[a,h-.44,z+s*d*.46],[a+4.11,h+13.2,topY-4.72],.026,ink);
 }
 for(let j=0;j<lanes;j++)human(a+rr(-2,2),h,z+pick([d*.22,d*.345,-d*.29]),rr(-1.2,1.2),pick([0,2,3,4]))
 }
}
gallery(87,15.45,49.6,40,7.6,5);
gallery(-118,-134.9,14.1,41,8.5,3);


gallery(-26,149,-25,68,8.4,4);


for(let j=0;j<7;j++){
 let y=44+j*32,z=54-.411*y;
 for(let s of [-1,1]){let p=[-51+s*7,y,z],a=[-51+s*7,y+31,z-13];swag(...p,...a,1,18);line(t,p,a,.097,wood)}
}
for(let j=0;j<11;j++){
 let x=-116+j*2.84,h=-126.3+sin(j*.61)*1.8;
 lamp(x,h,14.6,.38,1.6,pick([0xffb747,0xff592b]));
 if(j>0)line(t,[x-2.84,-124.7+sin((j-1)*.61)*1.8,14.6],[x,h+1.6,14.6],.056,wood);
 if(j%5==0)box(t,x,h-4.38,14.6,.175,12.1,.175,wood)
}
// Bridges built one board at a time. Railing line follows the catenary.
function crossing(x,X,h,H,d,z,sag){
 let count=Math.ceil(abs(X-x)/.43),p;
 for(let j=0;j<=count;j++){
 let u=j/count,y=mix(h,H,u)-sag*(1-(2*u-1)**2),xo=mix(x,X,u),zo=mix(d,z,u);
 let a=[xo,y,zo];box(t,xo,y,zo,.459,.126,1.94,pick([0x523126,0x81452c,0x442c23]),0,[0,0,Math.atan((H-h-4*sag*(1-2*u))/(X-x))]);
 if(p)for(let s of [-1,1])line(t,[p[0],p[1]+.98,p[2]+s*.92],[xo,y+.98,zo+s*.92],.041,bronze);
 if(j%5==0)for(let s of [-1,1])box(t,xo,y+.49,zo+s*.92,.064,1.2,.067,wood);
 if(j%8==1)lamp(xo,y+.51,zo+.92,.179,.456,pick([0xff641a,0xffab42,0xffcf5c]));
 if(j%21==0)human(xo,y+.096,zo,1.41,0);p=a
 }}
crossing(-137,-92,-106,-109,6.1,1.7,3.2);
crossing(-92,-50,-109,-87,1,-8,4.3);
crossing(-50,-14,-87,-72,-8,-14,3.8);
crossing(-14,25,-72,-55,-14,-10,4.1);
crossing(25,69,-55,-53,-10,-10,3.8);
crossing(69,126,-53,-54,-10,-26,3.48);
crossing(-118,-62,153,149,-29,-24,4.16);
for(let a=0;a<6;a++){
 let x=-14+a*19.5;
 for(let j=0;j<2;j++){
 let d=-34.9+j*7.3;add(t,barrel,0x6d3517,0,V(x,-53.54,d),[.36,.94,.36]);
 for(let k of [-.27,.17,.32])cylinder(t,x,-53.54+k,d,.363,.039,bronze,6);
 for(let k=0;k<7;k++)line(t,[x,-53.3,d],[x+rr(-.28,.28),rr(-52.3,-51.8),d+rr(-.28,.28)],.027,0xd89746)
 }
}
for(let j=0;j<18;j++){
 let x=-19+j*7.4;if(x>76&&x<101){add(t,awning,0x1785bc,9,V(x,-49.5,-38),[7.4,4,4.54])}
 swag(x,-50.56,-40,x+7.4,-50.86,-38.2,.505,5);
 box(t,x,-51.9,-38.23,.13,4.39,.13,wood);
 for(let k=0;k<6;k++){
 anim=[rng()*TAU,x,-49.95,76];
 box(t,x+k*.92,-50.41,-39,.77,rr(.72,1.12),.057,pick(fabric),9,[0,.16,rr(-.14,.14)]);anim=null
 }
}
for(let i=0;i<7;i++){
 let x=i*18-14,z=-33.6;
 anim=[rng()*6,0,0,50];
 box(t,x,-53.53,z,1.46,.14,.86,wood);box(t,x,-53.38,z,1.23,.34,.69,lacquer);
 for(let s of [-1,1]){add(t,ringGeo,bronze,6,V(x,-53.69,z+s*.48),[.31,.31,.31]);for(let j=0;j<5;j++)box(t,x,-53.69,z+s*.48,.034,.59,.026,wood,0,[0,0,PI*j/5]);line(t,[x,-53.51,z+s*.36],[x+1.8,-53.16,z+s*.36],.034,wood)}
 anim=null
}
// Bells, ribbons and translucent globes along the turn in the gallery
for(let j=0;j<3;j++){
 let x=104+j*6.8;
 box(t,x,-48.5,-26.3,.196,11.16,.196,lacquer);
 line(t,[x,-43,-26.3],[x-.86,-43,-24],.084,bronze);
 swag(x,-45.1,-26.4,x+6.8,-45.4,-25.9,.7,7);
 lamp(x,-47.35,-26.3,.478,2.21,0xffaa28);
 for(let k=0;k<5;k++){
 anim=[k+j,x,-43,78];
 box(t,x+k*.832,-45.7,-24,.563,rr(1.72,2.4),.065,pick([0xd98224,0xac183c,0x148c91]),9);anim=null
 }}
for(let k=0;k<3;k++){
 const y=-30+k*5.2,r=10.5-k*1.49;
 for(let j=0;j<42;j++){
 let a=TAU*j/42,b=TAU*(j+1)/42;
 let x=40+cos(a)*r,z=-62+sin(a)*r;
 line(t,[x,y,z],[40+cos(b)*r,y,-62+sin(b)*r],.116,bronze,6);
 if(j%2==0)lamp(x,y-.81,z,.265,.81,0xff8816)
 }
}
// Small shelf wares and leaf clusters in the street's near level of detail
const stock=group(village);stock.visible=false;
let jar=lathe([[.01,0],[.7,.025],[.95,.21],[1,.53],[.89,.69],[.52,.79],[.48,.91],[.61,.95],[.63,1],[.41,1],[.41,.84],[.34,.81]],18);
let crate=lathe([[0,0],[.81,.02],[1,.88],[1,1],[.87,1],[.76,.19],[.04,.13]],16);
let shard=grid(5,5,(u,v)=>[(u-.5)*sin(v*PI),v,.43*sin(PI*v)+.032*cos(u*PI)]);
let posRand=noiseGen(892233);
for(let {x,y,z,w} of counters){
 let choice=pick([0x963426,0xd88a28,0x237080,0x5c4b5a,0xb92b53]);
 for(let j=0;j<8;j++){
 let x0=x+w*(j/8-.442),a=y+2.39+rr(-.08,.16),b=z+.47;
 line(stock,[x0,a,b],[x0,y+2.79,b],.006,wood);
 for(let k=0;k<6;k++){
 let h=rr(.076,.36);
 add(stock,shard,pick([0x426631,0xa8aa35,0x7d7930,choice]),0,V(x0,a,b),[rr(.055,.133),h,rr(.05,.13)],[PI+rr(-.43,.43),rr(-PI,PI),rr(-.58,.58)]);
 }
 }
 for(let j=0;j<13;j++){
 let x0=x+(j/12-.5)*(w-.48),b=z+rr(-.18,.02),k=rr(.112,.172),h=rr(.27,.59);
 let c=pick([0x1e4547,0xbf8356,0xd8bc82,0x452927,0x216469]);
 add(stock,jar,c,6,V(x0,y+.04,b),[k,h,k]);
 cylinder(stock,x0,y+.042+h,b,k*.42,.034,ink,0,null,rod)
 }
 for(let s of [-1,1]){
 let a=x+s*(w*.5-.07),d=z+2.33;
 let w0=rr(.254,.37),h0=rr(.24,.57);
 add(stock,crate,wood,0,V(a,y,d),[w0,h0,w0]);
 for(let j=0;j<5;j++)cylinder(stock,a,y+.07+j*h0/5,d,w0*(.86+.024*j),.025,j%2?bronze:ink,0,null,rod);
 for(let j=0;j<21;j++){
 let X=a+rr(-.177,.177),D=d+rr(-.13,.13),h=rr(.25,.93),Y=y+h0-.08,off=rr(-.28,.28);
 line(stock,[X,Y,D],[X+off,Y+h,D],.007,0x525220);
 let color=pick([0xeabb61,0xff875c,0xffdb86,0xe25c48,0xc04c29,0xf9cc91]);
 for(let i=0;i<5;i++)egg(stock,X+off+.04*cos(i*TAU/5),Y+h+.015,D+.04*sin(i*TAU/5),.035,.04,.035,color);
 add(stock,shard,pick([0x28472d,0x657827,0x477238]),0,V(X,Y,D),[.12,.68*h,.32],[.49,rr(-PI,PI),-.39])
 }
 }
 for(let j=0;j<4;j++){
 let x0=x+w*(j/4-.37);
 for(let k=0;k<13;k++)box(stock,x0+(k/13-.46)*w*.21,y+.929,z+1.89,.016,.18,.032,bronze);
 for(let s of [-1,1])box(stock,x0+.112*w*s,y+.918,z+1.484,.026,.219,.79,ink)
 }
}
for(let j=0;j<650;j++){
 let x=rr(-28,110),z=pick([rr(-35.89,-34.1),rr(-27.9,-26.4)]);
 add(stock,shard,pick([0x97562c,0xa96727,0xcc833b]),0,V(x,-53.98,z),[.11,.1,.045],[PI/2,0,rr(-PI,PI)])
}
for(let i=0;i<12;i++){
 let x=-32+i*14;
 for(let l of [0,1])for(let k=0;k<6;k++){
 let z=-27.4,a=k/6*TAU;
 line(stock,[x,-50.9+l*1.15,z],[x+.53*cos(a),-51.65+l*1.15,z+.48*sin(a)],.026,bronze);
 egg(stock,x+.48*cos(a),-51.69+l*1.15,z+.46*sin(a),.055,.102,.063,0xd08b42,6)
 }
}
