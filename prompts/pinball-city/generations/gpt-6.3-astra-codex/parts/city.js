let canvas=document.createElement('canvas');canvas.width=2048;canvas.height=4096;
let ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.scale(canvas.width/W,canvas.height/L);ctx.translate(W/2,0);ctx.fillStyle='#141a3d';ctx.fillRect(-260,0,520,L);
let hex=c=>'#'+c.toString(16).padStart(6,'0');
function pool(x,z,r,c,a=.6){let g=ctx.createRadialGradient(x,z,0,x,z,r);g.addColorStop(0,hex(c));g.addColorStop(1,hex(c)+'00');ctx.globalAlpha=a;ctx.fillStyle=g;ctx.fillRect(x-r,z-r,r*2,r*2);ctx.globalAlpha=1}
function path(p,width,c,dash=[]){ctx.beginPath();for(let [x,z]of p)ctx.lineTo(x,z);ctx.strokeStyle=c;ctx.lineWidth=width;ctx.setLineDash(dash);ctx.stroke();ctx.setLineDash([])}
function street(p,c){
 path(p,32,'#252847');path(p,27,hex(c)+'9a');path(p,24,'#091637');path(p,20,'#303960');path(p,18,'#122044');path(p,14,'#536483');path(p,13,'#1b274a');path(p,.65,'#ffc27c',[2.2,2]);}
for(let i=0;i<1700;i++){let x=ran(-255,255),z=rnd()*L;ctx.fillStyle=pick(['#234874','#102351','#393078','#652451','#054470']);ctx.fillRect(x,z,ran(2,22),ran(1,21))}
for(let x=-236;x<260;x+=52)street([[x,0],[x,L]],pick(palette));
for(let z=49;z<1066;z+=57)street([[-260,z],[260,z]],pick(palette));
for(let s of [-1,1])street([[s*228,60],[s*170,270],[0,467],[s*189,739],[s*161,821],[0,978]],s<0?pink:ice);
for(let i=0;i<5;i++){
 let p=trace.filter((a,j)=>j%5===0&&a.t>=lo&&a.t<=3.1).map(a=>[a.balls[0].x+i*.18,a.balls[0].z]);path(p,16-i*3,'#8791a00a')}
for(let [x,z] of [...pops,cup,stadium,lock]){
 for(let r=63;r>17;r-=4){ctx.beginPath();ctx.arc(x,z,r,0,tau);ctx.strokeStyle=hex(pick([gold,pink,ice,violet]))+'bb';ctx.lineWidth=ran(.25,1.1);ctx.setLineDash([ran(1,10),ran(.4,4)]);ctx.stroke()}
 ctx.setLineDash([]);pool(x,z,53,pink,.82)}
for(let i=0;i<32000;i++){let x=ran(-257,257),z=rnd()*L;ctx.fillStyle=i%2?'#ffedc844':'#01011755';ctx.fillRect(x,z,rnd()*.4,ran(.1,.8))}
box(0,-6.52,L/2,W,13,L,white,ground);
function insert(x,z,r,c){pool(x,z,5*r,c,.77);cy(x,.1,z,r+.68,.28,steel,metal,40);cy(x,.30,z,r,.2,c,51.2,40);cy(x,.46,z,.54*r,.17,c,3.5,32);cy(x,.57,z,.19*r,.12,white,3,24);ring(x,.34,z,r*.97,.14,steel,metal,40);for(let j=0;j<6;j++){let a=j*PI/3;cy(x+cos(a)*r*.634,.5,z+sin(a)*r*.634,.186,.14,white,3,10)}}
for(let i=0;i<13;i++)for(let s of [-1,1]){
 let x=s*(i%2?31:68);insert(x,160+i*55,4.6,palette[(i+(s+1)*2)%7]);insert(s*140,164+i*48,2.8,s===1?ice:pink)}
for(let j=0;j<3;j++){
 let [x,z]=pops[j],c=[pink,ice,gold][j],m=[gold,lime,pink][j],p=j*10;
 pool(x,z,72,c,.96);
 cy(x,.5,z,31,.9,steel,metal,72);cy(x,1.24,z,30,.75,dark,0,72);
 for(let i=0;i<36;i++){
 let a=i*PI/18,u=cos(a),v=sin(a);
 box(x+u*27,1.8,z+v*27,4.5,.32,3.46,i%3?c:m,2.4,-a);
 if(i%3==1)insert(x+u*38,z+v*38,2.32,i%2?m:c);
 }
 for(let k=0;k<48;k++){let a=k*PI/24,u=cos(a),v=sin(a);
 cy(x+u*29.72,1.88,z+v*29.72,.33,.36,steel,metal,10);
 let h=k%2?4.4:2.7;box(x+u*23.9,28,z+v*23.9,1.32,h,.88,steel,metal,-a);
 if(k%3==1){let X=x+u*31.5,Z=z+v*31.5;
 cy(X,.83,Z,.77,1.5,steel,metal,12);cy(X,1.61,Z,.68,.32,k%2?white:m,3,12)}
 }
 for(let [height,radius] of [[1.6,30.25],[3.9,24.2],[4.52,23.8],[6,22.6],[23.9,23.5],[24.5,24.15],[25.3,24.15],[29,25.27],[30,25.26],[32.3,24.11]])ring(x,height,z,radius,.235,steel,metal,80);
 cy(x,3.1,z,24,2.7,c,rubber,64);cy(x,13,z,20,22,steel,metal,72);
 for(let i=0;i<32;i++){
 let a=i*PI/16,u=cos(a),v=sin(a);
 box(x+u*20,13,z+v*20,2,17,3.56,i%3?c:m,facade,-a);
 rod(x+u*21,5,z+v*21,x+u*21,24,z+v*21,.42,i%4?steel:c,i%4?metal:3)}
 for(let [y,r,h,color,k]of [[5,22,1,c,3],[23,22,1.6,steel,-1],[25,24,3,dark,0],[27,24,.8,m,p+3],[29,25,3,steel,-1],[31,25,1,c,p+3],[32,24,.7,white,3],[33,24,1,dark,0]])cy(x,y,z,r,h,color,k,80);
 egg(x,33,z,22.5,13,22.5,c,p+2.75,0,64);
 for(let i=0;i<9;i++){let a=i*PI/21;ring(x,33+sin(a)*13,z,22.6*cos(a),.29,i%2?steel:m,i%2?metal:2,64)}
 for(let i=0;i<24;i++){
 let a=i*PI/12,u=cos(a),v=sin(a);
 box(x+u*24,28,z+v*24,2,6,1.6,steel,metal,-a);
 for(let k=0;k<5;k++){let t=k*.297,l=t+.30;rod(x+22.7*u*cos(t),33+13.35*sin(t),z+22.7*v*cos(t),x+22.7*u*cos(l),33+13.35*sin(l),z+22.7*v*cos(l),.37,steel,metal)}
 cy(x+u*24,32,z+v*24,.78,1,white,p+3,10)}
 cy(x,46,z,6,2,steel,metal);cy(x,48,z,4.4,2,m,p+4);cy(x,50,z,2.5,3,dark,metal);rod(x,51,z,x,60,z,.39,steel,metal);egg(x,60,z,1,1,1,red,4);
}
let collars=pops.map(([x,z],j)=>build(sub(x,19,z),()=>{cy(0,0,0,23,3.7,steel,metal,72);ring(0,-1.2,0,22,1.8,steel,metal,72);cy(0,.7,0,23.3,.84,[gold,ice,pink][j],4,72)}));
function bolt(x,y,z,r=1.4){cy(x,y,z,r,.76,steel,metal,32);ring(x,y+.38,z,r*.94,.11,steel,metal,28);let a=rnd()*PI;cy(x,y+.398,z,r*.52,.05,0x141928,rubber,6,a);cy(x,y+.43,z,r*.32,.03,0x303553,rubber,6,a)}
function post(x,z,h,c){cy(x,h*.5,z,3,h,steel,metal,12);cy(x,h*.5,z,4,h*.67,c,rubber,12);for(let y of [3,h-3])cy(x,y,z,4.35,1.4,c,2,12);bolt(x,h+.35,z,2)}
for(let r of rails){
 let {x,z,a,b,id}=r,s=id==='sling'||id=='catapult',c=pick([ice,pink,peach]);
 if(s){beam(x,z,a,b,10,14,r.r*2,dark,rubber);beam(x,z,a,b,17,1.5,7,pink,2.6);post(x,z,22,pink);post(a,b,22,pink)}
 else{beam(x,z,a,b,7,13,2*r.r,steel,metal);beam(x,z,a,b,14.2,1.5,2.1,id=='gallery'?gold:x>0?ice:pink,2.3)}
 if(hypot(x-a,z-b)>68)for(let i=.1;i<1;i+=.23)bolt(mix(x,a,i),s?18:15,mix(z,b,i))}
for(let s of [-1,1]){
 for(let k=0;k<7;k++){let z=724+k*14;beam(s*(113-k*5.6),z,s*(113-k*5.6+8+15*sin(k/7*PI)),z,18,1.2,10,s==1?ice:pink,facade)}
 pool(s*162,795,69,pink,.39);pool(s*83,914,62,violet,.36);for(let i=0;i<9;i++)insert(s*(156-i*8),809+i*10,3.25,i%3==0?gold:ice)}
for(let i=0;i<7;i++){insert(-4,862+i*16,4,i%2?pink:peach);pool(-4,862+i*16,19,i%2?pink:peach,.67)}pool(53,926,47,pink,.49);pool(81,913,27,peach,.6);
let bats=[-1,1].map(s=>build(sub(s*piv,0,pivotZ),()=>{
 let c=s==1?ice:pink;
 box(-s*33,10,0,66,17,20,dark,rubber);
 for(let x of [0,-s*66]){cy(x,10,0,10,17,dark,rubber);cy(x,19,0,9.2,1.5,steel,metal);cy(x,20,0,7.5,.84,c,2);bolt(x,20.6,0,4)}
 box(-s*33,19,0,66,1.5,18.4,steel,metal);box(-s*33,20,0,65,1,15,0xffdeb0);
 for(let i=0;i<9;i++){let x=-s*(10+i*5.8);box(x,21,0,4,.5,11,c,2.6);for(let z of [-8,8])box(x,13,z,2.8,4,4,gold,2)}
 for(let z of [-9.8,9.8]){
 box(-s*33,16,z,66,2,1.3,c,3);for(let j=0;j<11;j++)cy(-s*(4+j*5.7),20.05,z*.866,.45,.69,steel,metal,10);
 for(let y of [3.5,4.2,13,14])rod(0,y,z*1.03,-s*66,y,z*1.03,.26,0x263351,rubber);
 }
 for(let x of [0,-s*66]){ring(x,20.45,0,5.3,.36,steel,metal);ring(x,20.45,0,5.93,.13,white,2.1);
 for(let j=0;j<18;j++){let a=j*PI/9;cy(x+cos(a)*6.63,20.44,sin(a)*6.63,.239,.26,steel,metal,10)}}
 for(let i=0;i<9;i++){let x=-s*(10+i*5.8);for(let z of [-4,4])box(x,21.28,z,2,.08,.43,white,3);for(let j=-2;j<=2;j++)box(x,21.27,j*.97,4,.03,.15,dark,rubber)}
}));
let towers=drops.map(([x,z],i)=>{
 let c=[pink,peach,gold,lime,ice][i],h=[45,55,69,57,48][i];
 box(x,.22,z,31,.45,11,black);for(let s of [-1,1])box(x,.6,z+s*5.6,33,.68,1,steel,metal);
 return build(sub(x,0,z),()=>{
 box(0,h*.5,0,24,h,5,c,facade);box(0,h-4,0,19,16,4,c,facade);
 for(let x of [-12,12])box(x,h*.5,0,1,h,5.2,c,2.6);
 for(let y=h;y>2;y-=9){box(0,y,0,24.4,.44,5.6,c,1.5);box(0,y-.48,0,24.32,.39,5.52,steel,metal)}
 for(let j of [-1,1])for(let m of [4.25,10.8])box(m*j,h*.5,0,.29,h,5.21,steel,metal);
 box(0,h+4,0,19,1.6,4.5,white,2);rod(0,h,0,0,h+11,0,.35,steel,metal);egg(0,h+11,0,.7,.7,.7,red,3)
 })});
for(let [j,x] of gateX.entries()){
 let c=[pink,gold,ice][j];for(let z of [42,81]){post(x,z,38,c);rod(x,36,z,x,44,61,.95,c,3)}
 rod(x,37,42,x,37,81,1.65,steel,metal);rod(x,38,42,x,38,81,.67,c,3);insert(x,61,5,c)}
const spinner=build(sub(178,24,312),()=>{
 box(0,0,0,31,23,1.3,ice,facade);for(let i=-2;i<=2;i++)box(i*6,0,0,1,21,1.6,i?gold:pink,2.6)});
rod(152,24,312,203,24,312,1,steel,metal);for(let x of [153,202])post(x,312,29,ice);
function rampY(z){return cl((672-z)*.15,0,60)}
for(let s of [-1,1]){
 for(let j=0;j<2;j++){let w=j?24:8;for(let [a,b]of [[671,272],[272,167]]){
 let y=j?13:1;rod(24+a*.02+s*w,y+rampY(a),a,24+b*.02+s*w,y+rampY(b),b,j?1.8:1.2,steel,metal,12);
 if(j)rod(24+a*.02+s*w,y+rampY(a)+1.9,a,24+b*.02+s*w,y+rampY(b)+1.9,b,.78,s>0?ice:pink,2.6)}}
 for(let z=187;z<667;z+=24){let x=24+z*.02+s*24,y=rampY(z);rod(x,y-1,z,x,y+13,z,.91,steel,metal);rod(x,y-1,z,x-s*24,y-1,z,.95,steel,metal);if((z-187)%96==0&&z!==379){rod(x,y,z,x,0,z,1.55,steel,metal);bolt(x,y+15,z)}}}
for(let [x,z,y,r]of [[27,161,52,41],[-26,617,0,24],[-173,512,0,28]]){
 cy(x,y+1,z,r,2,black,metal,64);cy(x,y+2,z,15,2,black);
 for(let j=0;j<4;j++){
 let radius=17+j*(r-17)/4,h=y+j*3+2;ring(x,h,z,radius,1.3,j%2?steel:ice,j%2?metal:2.7,64);
 for(let i=0;i<48;i++){let a=i*PI/24;if(sin(a)>.66)continue;
 box(x+radius*cos(a),h+1,z+radius*sin(a),3,2,2,pick(palette),2,-a)}}
 if(y){for(let s of [-1,1])cy(x+s*32,26,z,5,52,steel,metal);cy(x,52,z,38,6,steel,metal,64)}}
for(let z=685;z<950;z+=54){for(let x of [216,251])post(x,z,37,peach);rod(216,37,z,251,37,z,2,steel,metal);rod(216,36,z,251,36,z,.85,gold,3)}
rod(235,13,970,235,13,1120,5,steel,metal);
for(let s of [-1,1]){box(s*247,15,535,8,30,1067,dark,metal);box(s*248,32,535,5,3,1067,s==1?ice:pink,2.5)}

