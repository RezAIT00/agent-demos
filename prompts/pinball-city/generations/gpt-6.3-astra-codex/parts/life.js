let trail=trace.filter((a,i)=>i%5==0).flatMap(a=>a.balls.filter(b=>b.alive&&b.y<35));
function clear(x,z,r){
 if(x>150&&z<1030||z<102||abs(x-33)<30&&z<670||z>835&&abs(x)<165)return false;
 if([...pops,cup,lock].some(([u,v])=>hypot(u-x,v-z)<31+r))return false;
 if(rails.some(l=>{let a=l.a-l.x,b=l.b-l.z,t=cl(((x-l.x)*a+(z-l.z)*b)/(a*a+b*b));return hypot(l.x+t*a-x,l.z+t*b-z)<r+3}))return false;
 return !trail.some(b=>abs(x-b.x)<17+r&&hypot(x-b.x,z-b.z)<16+r)}
let coats=[0xff383b,0xffa617,0xffe8b2,0x22bfee,0x148885,0x392651,0x7288ee,0xd83a69];
function person(x,y,z){
 let c=pick(coats),f=pick([0x9e5c43,0xffb376,0x6d3826,0xf4ae84]),a=rnd()*6.28;
 let hair=pick([dark,black,0x77352b,gold]);if(y<.9){
 let m=atan2(z-377,x+100);
 if(hypot(x-76,z-435)<73)m=atan2(z-435,x-76);
 ctx.save();ctx.translate(x,z);ctx.rotate(m);ctx.scale(1,.39);pool(.93,0,2.57,0x000110,.86);ctx.restore();pool(x,z,.88,0x010112,.93);y=.10;}
 if((z>338&&z<499&&abs(x)<135)||z>799)finery(x,y,z,a,c,hair,f);egg(x,y+2.94,z,.317,.422,.34,f,-10,a,8);egg(x,y+3.14,z,.349,.269,.368,hair,-10,a,8);
 egg(x,y+1.96,z,.454,.724,.36,c,-10,a,8);
 for(let s of [-1,1]){
 egg(x+s*.172*cos(a),y+.78,z-s*.172*sin(a),.168,.810,.183,dark,-11.5+s*.5,a,8);
 egg(x+s*.418*cos(a),y+1.91,z-s*.418*sin(a),.154,.62,.161,c,-11.5-s*.5,a,8)}
}
function finery(x,y,z,a,c,hair,f){
 let u=cos(a),v=sin(a);
 egg(x,y+2.28,z,.52,.244,.306,c,-10,a,8);
 
 egg(x,y+3.246,z,.331,.202,.35,hair,-10,a,8);
 if(sin(x*z)<-.45)egg(x-.334*v,y+2.93,z-.334*u,.23,.378,.235,hair,-10,a,8);
 if(cos(z*x)<-.12)egg(x+.33*v,y+3.19,z+.33*u,.322,.049,.21,c,-10,a,8);
 cy(x,y+2.58,z,.19,.28,f,-10,7,a);
 cy(x,y+1.39,z,.36,.32,dark,-10,7,a);
 for(let s of [-1,1]){
 egg(x+s*.131*u+.315*v,y+2.98,z-s*.131*v+.315*u,.035,.038,.035,black,-10,0,6);
 egg(x+s*.31*u,y+2.93,z-s*.31*v,.065,.085,.064,f,-10,0,6)
 }
 if(sin(x)>0)egg(x-.33*v,y+2.01,z-.33*u,.31,.393,.19,dark,-10,a,8);
 if(sin(z)>0)cy(x,y+2.48,z,.36,.107,0xffb83a,-10,8,a)
}
function house(x,z,a,b,h,c){
 let k=pick([steel,teal,0x30223f,0x54657f]);box(x,h*.5,z,a,h,b,c,facade);
 box(x,h,z,a+.8,.75,b+.8,k,metal);
 for(let s of [-1,1]){
 box(x+a*.5*s,h*.5,z,.4,h,.75,k,metal);
 box(x,h+1,z+s*b*.5,a,.63,.42,c,2.3);
 box(x+s*a*.45,h*.5,z+b*.51,.48,h,.49,c,1.9)}
 box(x+1,h+1.4,z,a*.51,2.7,b*.49,k);
 for(let i=0;i<3;i++)cy(x+ran(-a*.38,a*.33),h+2.6,z+ran(-b*.3,b*.3),1,1.8,steel,metal,8);
 if(h>30){rod(x,h,z,x,h+10,z,.34,steel,metal);cy(x,h+10,z,.68,1,pink,4,8);for(let i=0;i<3;i++)box(x,h-3-i*3,z,a+.44,.44,b+.6,c,1.8)}
 if(rnd()<.6)for(let i=0;i<4;i++)person(x+ran(-a*.4,a*.4),h+.5,z+ran(.24,.44)*b);
 pool(x+1,z+1.4,a*1.44,0x010111,.92);for(let s of [-1,1])for(let m of [-1,1])pool(x+s*a*.4,z+m*b*.39,3.6,0x030311,.81)
}
for(let z=10;z<1010;z+=17){
 for(let x of [-247,245]){
 if(x>0&&z>585)continue;
 house(x+ran(-2,2),z,ran(11,19),ran(11,16),ran(29,82),pick(palette))}
 for(let x=-214;x<152;x+=18){
 if(!clear(x,z,10)||rnd()<.1)continue;
 house(x,z,ran(9,16),ran(9,16),ran(8,abs(x)>114?63:39),pick(palette))}}
for(let x=-220;x<236;x+=17)house(x,13,ran(13,17),ran(11,24),ran(25,86),pick(palette));
for(let [x,z] of pops){
 for(let i=0;i<31;i++){
 let a=tau*i/31,u=x+cos(a)*46,v=z+sin(a)*46;
 if(trail.some(b=>hypot(b.x-u,b.z-v)<17))continue;
 pool(u+cos(a),v+sin(a),7.2,0x010110,.88);let c=pick([gold,pink,peach,ice]);box(u,2,v,6.6,4,4.7,0x572334,facade,-a);
 for(let s of [-1,1])rod(u+cos(a)*3*s,3,v+sin(a)*3*s,u+cos(a)*3*s,6,v+sin(a)*3*s,.16,white,metal);
 for(let j=-3;j<=3;j++)box(u+cos(a)*j,5.36,v+sin(a)*j,.96,.55,6,j%2?white:c,0,[.21,-a,0]);
 egg(u,4.55,v+2.9,.61,.76,.61,c,3,0,8);
 for(let j=0;j<7;j++)person(u+ran(-5,5),.5,v+ran(-7,7))
 }
 for(let i=0;i<116;i++){let a=rnd()*tau,r=ran(31,64);person(x+r*cos(a),.6,z+r*sin(a))}
 for(let i=0;i<16;i++){
 let a=i*PI/8,u=cos(a),v=sin(a);
 rod(x+u*34,1,z+v*34,x+u*34,6,z+v*34,.23,steel,metal);egg(x+u*34,6,z+v*34,.72,1,.72,gold,4,0,8)}
}
for(let i=0;i<950;i++){let x=ran(-221,206),z=ran(55,933);if(trail.some(b=>hypot(x-b.x,z-b.z)<15))continue;person(x,.4,z)}
for(let i=0;i<265;i++){let a=rnd()*tau,r=ran(23,37);person(27+r*cos(a),56+(.44*(r-20)),161+r*sin(a))}
for(let i=0;i<135;i++){let z=ran(703,844);person(pick([-1,1])*(119-(z-703)*.38+ran(-3,5)),19,z)}
for(let j=0;j<124;j++){
 let x=ran(-224,221),z=ran(57,898);if(!clear(x,z,1.8))continue;
 cy(x,1,z,.74,2,peach,0,7);egg(x,3,z,1.4,1.8,1.3,0x1f966c,0,0,8)}
for(let j=0;j<74;j++){
 let x=ran(-220,220),z=ran(58,878);if(!clear(x,z,3))continue;
 egg(x,1,z,.5,.59,1,0xb79485,0,0,8);egg(x,1.55,z+.85,.48,.48,.47,0xefd8be,0,0,8);
 rod(x,1,z-.73,x+.3,2.1,z-1.4,.11,dark);for(let s of [-1,1])rod(x+s*.3,1.75,z+.85,x+s*.32,2.24,z+.86,.14,dark)}
for(let z of [172,337,538,764]){
 for(let s of [-1,1]){let x=s*150;
 for(let i=0;i<21;i++){let a=x+i*2,b=47-6*sin(PI*i/21);rod(a,b,z,a+2,47-6*sin(PI*(i+1)/21),z,.09,dark);if(i%2)box(a,b-1,z,1.8,2.3,.23,pick(coats),0,[.2,0,.14])}}}
for(let i=0;i<6;i++){let x=-198,z=330+i*69;box(x,37,z,42,1,57,ice,glass);
 for(let s of [-1,1]){box(x+s*21,37,z,.8,.85,57,ice,2);post(x+s*21,z-28,37,ice)}
 for(let j=0;j<15;j++)person(x+ran(-19,19),38,z+ran(-24,24))}
let railsky=t=>[13+114*cos(t),98+12*sin(2*t),391+260*sin(t)];
for(let i=0;i<160;i++){
 let a=i*tau/160,b=(i+1)*tau/160,[x,y,z]=railsky(a),[X,Y,Z]=railsky(b);
 for(let s of [-1,1])rod(x+s*5*cos(a),y,z+s*5*sin(a),X+s*5*cos(b),Y,Z+s*5*sin(b),1,steel,metal);
 rod(x,y-1,z,X,Y-1,Z,.88,ice,2.6);if(i%16===0)rod(x,y,z,x,0,z,1.15,steel,metal)}
let trains=Array.from({length:7},()=>build(sub(0,0,0),()=>{
 box(0,4,0,12,7,19,0xc3d2ee,metal);box(0,4,0,12.3,4,18,gold,facade);box(0,1.8,0,12.6,.85,19,pink,3);
 for(let s of [-1,1])box(s*4,3,9.7,2,1.4,1,white,3)}));
let birds=Array.from({length:19},()=>build(sub(0,0,0),()=>{
 egg(0,0,0,.33,.37,.84,0xe0cda9,0,0,8);
 for(let s of [-1,1])egg(s*.94,.3,0,1.09,.13,.41,white,0,[0,0,s*.45],8)}));
let dust=build(sub(-82,14,393),()=>{for(let i=0;i<240;i++){let a=ran(-1.8,2.1),u=ran(3,22),x=u*cos(a),y=ran(-5,23),z=u*sin(a);
 rod(x,y,z,x*1.13,y*1.14,z*1.13,ran(.025,.127),pick([white,gold,peach]),ran(2.7,6),5)}});
U.road.value=new T.CanvasTexture(canvas);U.road.value.anisotropy=8;

