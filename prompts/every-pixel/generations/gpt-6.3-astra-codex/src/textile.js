function gate(i){
 const [x,y,z]=P[i],c=stamp[i],cell=cells[i],l=cell*4.5;
 const panel=at(x,y,z,0,()=>{
 // Flat optical weave in the centre, surrounded by individually tensioned panels.
 let knot=(a,b)=>{
 let r=hypot(a,b),d=Math.atan2(b,a);
 let h=-.109*(a*a+b*b*.67)+.008*sin(a*31+b*4)+.004*cos(b*71+4*a)+.004*sin(49*a+19*b)*cos(r*5);
 if(i===0) {
 let angle=Math.atan2(abs(a)+.001,b+.002);
 let tension=sin(14.2*angle+1.32*sin(3.9*r))+.32*cos(31.21*angle-r*3.2);
 h+=S(.169,1.24,r)*(.058*tension+.024*sin(23*a+11*b+.51*cos(b*17))-.037*cos(5.*b));
 }
 if(i===1)h=-.29*r-.021*abs(sin(14*d))*r+.003*sin(53*d)*r;
 if(i===3)h=-.53*r*r-.005*sin(37*d)*r;
 if(i===2)h=-.132*a*a-.054*b*b+.096*sin(3.6*b+a*.52)+.021*cos(14*a-3*b);
 if(i===4)h=.068*sin(a*12+b*1.6)+.042*cos(b*6-a*5)+.019*sin(24*a+b);
 if(i===5)h=.003*sin(51*a+5*b)-.616*a*a-.041*b*b+.006*sin(43*b)+.029*(1-cos(b*4))*(abs(a)+.41)+.004*fbn(a*26,b*21);
 if(i===5)a*=1.+S(l*1.63,l*2.41,r)*(-.14*(b/.87)**2+.009*cos(17*b));
 let twist=i===0?-.133*S(l*2.61,l*13,r):0;
 return [cos(twist)*a-sin(twist)*b,cos(twist)*b+sin(twist)*a,h*S(l*2.61,l*3.81,r),i===5?a/(1.+S(l*1.63,l*2.41,r)*(-.14*(b/.87)**2+.009*cos(17*b))):a,b]};
 let tx=i===3?.269:i===0?1.558:i===2?1.69:i===4?.84:i===5?.59:1.01;
 let bot=i===3?.269:i===0?2.133:i===2?1.59:i===4?.78:i===5?.817:1.01;
 let top=i===3?.269:i===0?1.424:i===2?2.61:i===4?1.21:i===5?.858:1.01;
 let half=(y)=>tx*(i===0?1-max(y/top,-y/bot):i===2?1-y/top:i===1||i===3?sqrt(max(.00001,1-(y/top)**2)):1.);
 grid(172,186,(u,v)=>{let b=v*(bot+top)-bot;return knot((u*2-1)*half(b),b)},c,10);
 // Looped hand-stitching just outside the active sensor area, with bright and shaded plies.
 if(i!==3){
 let loops=[],rad=l*1.683+.002,count=floor(TAU*rad/.0031);
 for(let j=0;j<count;j++){
 let a=TAU*j/count;
 let dye=pick([0xe6b661,0xd69745,0x94622f,0xf1d48d]);
 for(let m of [-1,1]){
 let p=[];
 for(let k=0;k<7;k++){
 let u=k/6,theta=a+(.85+.142*m)*u*TAU/count;
 let r=rad+.0017*sin(u*PI)*m+.00046*cos(2*a)+.00032*sin(137*a);
 let pt=knot(r*sin(theta),r*cos(theta)).slice(0,3);
 pt[2]+=.00017+.00112*sin(u*PI);p.push(pt)}
 loops.push([p,.00051,tone(dye,.91+.18*m)])
 }}
 fibres(loops,5,6)
 }
 let thread=(a,b,r,clr,id=5,gap=.004)=>{
 let p=Array.from({length:83},(_,j)=>{let [x,y,z]=knot(mix(a[0],b[0],j/82),mix(a[1],b[1],j/82));return [x,y,z+gap]});
 sweep(p,Array.from({length:p.length},(_,j)=>r*(.03+.97*S(0,.014,min(j/(p.length-1),1-j/(p.length-1))))),clr,id,7,p.length*3)};
 if(!i){
 let pt=[[0,top],[tx,0],[0,-bot],[-tx,0]];
 for(let j=0;j<4;j++){
 let aa=pt[j],bb=pt[(j+1)%4];
 thread(aa,bb,.013,0x833026);thread(aa.map(v=>v*.972),bb.map(v=>v*.972),.003,0xdaa052);
 thread(aa,[.08*aa[0],.08*aa[1]],.0051,0x912d17,1,-.013);
 for(let k=1;k<4;k++){
 let b=aa.map((v,i)=>mix(v,bb[i],k/4));
 thread(b,b.map(v=>v*.12),.0029,k==2?0xc97348:0x9d291b)}
 }
 for(let i=0;i<3;i++){
 let a=grid(7,96,(u,v)=>{
 let t=v*2.83,tail=knot(0,-bot);
 return [tail[0]-t*(.36+i*.203)+.27*sin(t*2.76+i)*v*1.76+.089*(u-.5)*cos(t*6+i),tail[1]-t+.41*v*sin(t*2+i)+.027*u,tail[2]+.46*sin(t*3.+i)*v+.069*(u-.5)*sin(t*6+i)]},[0xc42013,0xefad45,0xa52121][i],9);
 acts.push(q=>a.rotation.y=sin(4*q+i)*.067)
 }
 for(let j of [-1,1])rope([j*.98,0,-.07],[0,-.386,.54],.024,.0027,0xebcc8d,5,17)
 }else if(i===3){
 // A water lily on a long stem. Petals are fluted, asymmetrical surfaces, open toward the stream.
 sweep([[.13,-1.93,-.41],[.21,-1.21,-.417],[.082,-.41,-.39],[0,0,-.18],[0,0,-.061]],[.038,.031,.023,.023,.037],0x476a23,4,15,41);
 for(let h=0;h<4;h++)for(let j=0;j<16+h*2;j++){
 let a=j*TAU/(16+h*2)+h*1.233+.026*sin(j*19),len=(.753-h*.129)*rnd(.936,1.134),w=rnd(.248,.326)-.024*h,cu=rnd(.027,.053);
 let taper=(u,t)=>{
 let d=(u-.5)*2,b=sin(t*PI)**.671,xx=t*len+.081+.066*b*d*d,yy=.5*d*w*b*(1.27-.61*t)+.031*sin(PI*t*1.31);
 let xx0=xx*cos(a)-yy*sin(a),yy0=yy*cos(a)+xx*sin(a);
 let depth=-.246+.057*h+.124*t+(.168-.039*h)*t*t+cu*b+.026*b*d*d+.006*b*sin(21*t+a)*d+.002*b*cos(59*u+t*5)+.087*d*b;
 return [xx0,yy0,depth]};
 let g=grid(29,42,taper,pick([0xec5c27,0xab281b,0xfdbe45]),29);
 patch(g,(a,j,u,t)=>{let vein=.86+.14*cos(101*u+t*6),core=rgb(0xeb882c,0xffb6c3,S(.011,.379,t));
 let c=core.lerp(C(0xca1642),S(.53,1,t+.19*abs(u-.5))).multiplyScalar(vein);
 a.pigment.setXYZ(j,c.r,c.g,c.b)});
 }
 for(let j=0;j<481;j++){
 let a=j*2.399,r=rnd(.208,.333),d=rnd(.017,.116),p=[r*sin(a),r*cos(a),-.045];
 let tip=[(r+.014)*sin(a),(r+.011)*cos(a),d];
 rod(p,tip,.0036,0xad5e0b,5);ball(...tip,.006,.009,.013,pick([0xef9b0a,0xeb7320,0xffc722]),5)
 }
 for(let j=0;j<673;j++){
 let a=2.399*j,r=.078+.132*sqrt(j/673),q=rnd(.0016,.0047),c=pick([0x746520,0x67431b,0x8e582d,0xad9423]);
 let x=r*cos(a),y=r*sin(a),z=-.006+rnd(.002,.007);
 rod([x*.98,y*.98,-.011],[x,y,z+.004],.00097,0x997917,6);
 egg(x,y,z+.004,q,q*.61,q*.87,tone(c),29,.71,a,1.09*sin(a))
 }
 }else if(i==1){
 for(let k=0;k<28;k++){
 let a=k*PI/14,e=[cos(a),sin(a)];
 thread(e.map(x=>x*.174),e,.005,0x633826,1,-.026);
 thread(e.map(x=>x*.18),e,.002,0xf0c195);
 let p=knot(e[0],e[1]).slice(0,3);
 if(k%2){for(let d of [-1,0,1])strand([p,[p[0]+.006*d,p[1]-.038,p[2]],[p[0]+.016*d,p[1]-.11,p[2]-.012]],.006,0xc36b19,5,5,6)}
 }
 rod([-.06,-1.94,-.82],[0,-.041,-.349],.024,wood);
 }else if(i===2){
 for(let k=-2;k<=4;k++){
 let b=k*.58+.26;
 thread([-.99*half(b),b],[.99*half(b),b],.006,0xb39c63);
 thread([-.99*half(b),b+.019],[.99*half(b),b+.019],.002,0x425031);
 }
 for(let j of [-1,1]){
 thread([j*half(-bot),-bot],[0,top],.014,0xc3ac6d);
 rope([0,top,-.421],[j*2.804,-1.59,-.257],.036,.008,linen);
 }
 rod([1.12,.817,-.058],[0,top-.09,-.48],.014,0xbdb080);
 egg(1.12,.817,-.058,.065,.081,.059,0x5c3c24,1);
 rod([0,-2.51,-.48],[0,top+.32,-.48],.046,wood);
 rod([-3.15,-bot-.048,-.29],[3.15,-bot-.048,-.29],.047,wood);
 }else if(i===4){
 rod([-1.01,top,-.14],[1.01,top,-.14],.036,wood);
 for(let k=-7;k<8;k++){
 let p=knot(k*.111,top).slice(0,3);p[1]-=.039;
 bend([p,[p[0],top+.024,p[2]],[p[0],top+.061,-.11],[p[0],top+.026,-.19],[p[0],top-.037,-.17]],.011,0x8a482b,5)
 }
 for(let j of [-1,1])rod([j*.931,-1.82,-.14],[j*.931,top+.14,-.14],.039,wood);
 for(let k=0;k<117;k++){
 let a=mix(-tx,tx,k/116),[x,y,z]=knot(a,-bot);
 strand([[x,y,z],[x-.001,y-.038,z],[x-.023,y-rnd(.103,.17),z+.018]],.006,k%3?0xa95b27:0xd6b570,5,5,6)}
 }else{
 for(let j of [-1,1]){
 for(let h of [-bot,top]){
 let tip=knot(j*tx,h).slice(0,3);rod(tip,[j*.509,h,-.79],.009,wood);
 }
 let p=(u,v)=>{
  let z=mix(-bot,top,v),a=knot(j*tx,z);
  return [a[0]+j*.034*sin(PI*u),z,a[2]-(.609+.031*sin(z*3.14))*u]
 };
 grid(38,52,p,0xdf7a1a,11);
 for(let u of [0,.48,1])bend(Array.from({length:21},(_,k)=>p(u,k/20)),.0073,0x582910,1,7);
 for(let d of [0,.043,.082,.122])thread([j*tx*(1-d),-bot],[j*tx*(1-d),top],d==0?.007:.003,d==0?0x621b08:0xb46d21,d===0?1:3,.0061);
 }
 for(let b of [-bot,top]){
  thread([-tx,b],[tx,b],.013,wood,1);
  rod([-.526,b,-.802],[.526,b,-.802],.011,wood);
  for(let d of [.016,.036,.066])thread([-tx,b*(1-d)],[tx,b*(1-d)],d<.02?.0045:.0023,0x7f3113,1,.0064)
 }
 for(let j=-5;j<6;j++)if(j!=0){
  let y=j*.147;thread([-tx,y],[tx,y],.0027,0xb66322,1,.0032)
 }
 for(let d of [.467,.485]){
 let pts=Array.from({length:133},(_,j)=>{let a=j*TAU/132,p=knot(d*cos(a),d*sin(a));return [p[0],p[1],p[2]+.008]});
 bend(pts,.0031,d<.48?0x7f2515:0xca7a1a,3)
 }
 for(let m of [-1,1]){
 let p=knot(m*tx,-bot);
 bend([p.slice(0,3),[m*.294,-.819,-.291],[0,-.846,-.466]],.0032,0x54312a,1);
 for(let h=0;h<9;h++){
 let a=h*2.399;strand([p.slice(0,3),[p[0]+.009*sin(a),-.86,p[2]+.003],[p[0]+.023*sin(a),-1.049+.027*sin(h*9),p[2]+.044+.022*cos(a)]],.0068,h%2?0x882717:0xae4a21,9,5)
 }
 egg(p[0],-.876,p[2],.021,.027,.021,0xcd8e1b,3);
 }
 box(0,.022,-.86,1.039,1.67,.01,0xde692e,11);
 egg(0,-.77,-.38,.072,.176,.072,0xffae32,26)
 }
 });
 return panel;
}
