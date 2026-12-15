function festival(){
 heights(5);
 for(let m of [-1,1])for(let j=0;j<10;j++)for(let k=0;k<5;k++){
 let w=rnd(4.03,6.174),x=m*(10.9+k*5.77+.337*j*1.06)+3.08*sin(j*.837+.46),z=-8.21-6.22*j;
 let y=-11+.43*k+.061*j,h=rnd(6.43,16.6)+k*.92;
 townHouse(x,y,z,w,rnd(4.14,5.83),h,rnd(-.326,.346),k<1&&j<3?1:0)
 }
 for(let k=0;k<11;k++)townHouse(k*6.17-32.7,-10,-73.6,5.75,5.71,rnd(11.9,34.69),rnd(-.19,.291));
 townHouse(0,-11,.631,11.31,10,10.31,0);
 for(let j=-9;j<=13;j++)for(let k=-5;k<=5;k++)box(k*.868,-.14,j*.543,.863,.264,.54,tone(0x543746),25);
 box(0,-.41,.62,10.42,.523,12.61,0x3e2425,2);
 for(let i of [-1,1]){
 for(let j=0;j<9;j++){
 let z=2.67-j*.87;
 rod([i*3.89,-.17,z],[i*3.89,.92,z],.081,0x702519);
 if(j%2)paper(i*3.89,1.24,z,.227,0xff812b,false)
 }
 rod([i*3.89,.856,2.67],[i*3.89,.856,-4.37],.068,0x631515)
 }
 for(let j=-9;j<=9;j++){
 let x=j*.428;
 rod([x,-.45,-4.361],[x,.921,-4.361],.042,0x5d1c1a);
 if(j%4===0){paper(x,1.27,-4.367,.211,0xff6d1a,false);place("d",x,.958,-4.367,.121,.087,.121,0x8b592b,3)}
 }
 for(let j of [-1,1]){
 box(0,.38+j*.16,-4.356,8.02,.066,.08,0xa33b1c,1);
 for(let k=0;k<8;k++){
 let x=j*(.22+k*.46);
 place('d',x,.939,-4.361,.061,.055,.061,0x946020,3);egg(x,.996,-4.36,.039,.069,.039,0xb88e47,3);
 }
 }
 box(0,.86,-4.367,8.19,.109,.145,0x932612,1);
 if(!geom.has('skyLamp'))surf('skyLamp',41,18,(u,v)=>{
 let w=.734+.219*sin(v*PI)+.031*cos(u*25.133+v*3.19)+.051*cos(62.832*u)+.022*sin(119.38*u+v)+.031*fbn(51*u,17*v);return [w*cos(TAU*u),v*2.31+.019*sin(u*21.),w*sin(TAU*u)]});
 for(let band=0;band<8;band++){
 const flock=at(0,0,0,0,()=>{
 for(let k=0;k<(band<4?79:78);k++){
 let x=rnd(-38,37),y=rnd(-5.34,23.97),z=rnd(-58.19,-6.71),r=rnd(.068,.381);
 let c=pick([0xe67220,0xf1401c,0xff8727,0xf0a451,0xe96f29]);
 place('skyLamp',x,y,z,r,r*(1+.131*sin(x+z)),r,c,11,rnd(-.089,.086),rnd(-.33,.29),rnd(-.143,.132));
 ball(x,y+.167*r,z,.13*r,.31*r,.13*r,0xffb851,26);place('o',x,y,z,.836*r,.836*r,.27*r,0xa34d0a,1,PI*.5)
 }
 });
 acts.push(q=>flock.position.set((.121+.018*band)*q+.186*(sin(q+band)-sin(band)),(.382+.071*band)*q+.093*(cos(q*1.24+band*3.61)-cos(band*3.61)),.139*q*cos(band)));
 }
 stat.skyLanterns=629;
 for(let j=0;j<17;j++){
 let x=pick([-1,1])*rnd(2.45,7.3),z=rnd(-16.62,1.46),y=rnd(1.69,8.78);
 let pos=at(x,y,z,0,()=>{let r=rnd(.193,.471);
 place('skyLamp',0,0,0,r,r,r,0xf37724,11);
 place('o',0,0,0,.77*r,.77*r,.14*r,0x6a3317,1,1.57);
 for(let j of [0,1])rod([-.75*r*j,0,-.75*r*(1-j)],[.75*r*j,0,.75*r*(1-j)],.006,0x672b0a,3);
 egg(0,.26*r,0,.193*r,.356*r,.187*r,0xffb546,26)
 });stat.skyLanterns++;
 acts.push(q=>pos.position.set(x+.46*sin(q*.731+j),y+.29*q+.127*sin(q+j),z+.2*sin(j+q)))
 }
 actor(-.793,.003,-.147,-.961,{hero:true,woman:true,job:'fan',color:0x973450,sash:0xd79b51,tilt:.24,turn:-.891});
 actor(1.324,.003,-.682,1.16,{hero:true,job:'lamp',color:0x295466,tilt:.431});
 actor(.47,.003,-3.17,-.295,{hero:true,woman:true,job:'raise',color:0xe79b61,tilt:.467});
 for(let i of [-1,1])for(let k=0;k<3;k++)actor(i*rnd(2.1,3.27),.01,-.67-k*1.33,rnd(-.7,.89),{woman:k%2===0,job:['watch','lamp',i>0?'point':'fan'][k],tilt:.25});
 for(let j=0;j<11;j++)cutter(rnd(-6.33,5.81),-10,rnd(-62,-18),rnd(3.6,6.29),rnd(-1.8,1.6),0x874b51,true)
}
