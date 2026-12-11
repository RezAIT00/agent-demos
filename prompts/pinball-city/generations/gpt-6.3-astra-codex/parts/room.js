function machine(main,c,d){
 box(0,-129,533,569,237,1130,0x15143a,0);
 for(let s of [-1,1]){
 box(s*274,18,532,30,164,1135,dark,metal);box(s*282,-107,529,9,173,1125,0x0a1234);
 for(let i=0;i<7;i++)box(s*289,-80-i*15,500,2,ran(2,9),1050,i%2?c:d,1.18,[.085,0,0]);
 for(let z of [57,1020]){box(s*274,-475,z,26,680,34,steel,metal,[0,0,-s*.06]);bolt(s*274,104,z,5)}
 box(s*267,112,532,23,15,1118,steel,metal);
 cy(s*299,-35,1001,19,25,c,2.8,36,[0,0,PI/2]);cy(s*287,-35,1001,24,12,steel,metal,36,[0,0,PI/2])
 }
 box(0,62,1082,576,106,67,steel,metal);box(0,111,1083,578,16,64,0x58617a,metal);
 box(0,-116,1101,314,197,10,black,metal);box(0,-95,1107,231,122,6,black);
 for(let x of [-72,72])box(x,-63,1114,39,18,8,red,1.8);
 egg(235,13,1131,25,25,18,d,metal);
 box(0,337,-68,688,655,163,black,metal);
 box(0,339,16,651,609,10,0x0c0930);
 for(let s of [-1,1]){box(s*322,345,31,7,597,6,c,2.5);box(0,344+s*295,31,646,7,6,d,2)}
 cy(0,437,26,158,6,d,2,80,[PI/2,0,0]);
 for(let i=0;i<18;i++)box(0,323+i*12,34,358,max(.6,7-i*.45),4,0x101337);
 for(let i=0;i<48;i++){let h=ran(60,198);box(i*13-301,177+h*.5,42,11,h,11,pick(palette),facade)}
 box(0,137,54,362,94,9,c,screen);
 for(let s of [-1,1])for(let j=1;j<7;j++)ring(s*244,137,55,j*8,2,steel,metal,32,[0,0,0]);
 if(!main){box(0,50,531,505,4,1008,c,facade);for(let j=0;j<30;j++)cy(ran(-205,205),61,ran(130,913),ran(10,36),13,pick(palette),2,12)}
}
machine(true,pink,peach);cy(-224,1,952,9,1,lime,31.5,32);
let sky=build(sub(0,0,0),()=>box(0,113,526,518,2,1058,steel,glass));
let room=build(sub(0,0,0),()=>{
 for(let j of [-3,-2,-1,1,2,3])build(sub(j*1060,0,ran(-140,180)),()=>machine(false,pick(palette),pick(palette)));
 for(let j of [-3,-2,-1,1,2,3]){let x=j*1060;for(let k=0;k<3;k++){box(x+284,12-k*23,531,9,12,1050,k==1?ice:pink,2.7);box(x-284,12-k*23,531,9,12,1050,k==1?gold:ice,2.7)}}
 for(let i=0;i<10;i++){box(0,110+i*65,2104,4700,6,9,i%2?pink:blue,1.1)}
 box(0,-840,600,7300,45,7400,0x141627,metal);
 for(let i=0;i<21;i++)box(0,-813,-1100+i*235,6400,4,4,i%2?pink:ice,1.5);
 for(let x=-4100;x<=4100;x+=118){box(x,200,2680,98,2420,35,pick([0x121539,0x16112d,0x182241]),rubber);if(rnd()<.19)box(x,200,2657,10,2400,8,pick(palette),2.1)}
 for(let z=-950;z<2300;z+=350)box(0,1389,z,5400,14,12,pick(palette),2);
 for(let i=0;i<280;i++)egg(ran(-3200,3200),ran(-240,1370),2094,ran(3,17),9,8,pick(palette),3,0,8);
});
let headPivot,fingers=[];let kid=build(sub(-25,-6,1338),()=>{
 let jacket=0x254879,trim=0xff7035,face=0xc08566,hair=0x231824;
 egg(0,-166,0,175,336,123,jacket,cloth,0,48);
 egg(0,83,33,187,104,144,jacket,cloth,0,40);
 egg(0,126,44,139,71,110,0x161d42,cloth,0,36);
 cy(0,148,0,63,146,face,skin);
 for(let s of [-1,1]){
 strand([[s*136,113,31],[s*135,117,-68],[s*73,74,-143],[s*38,25,-134],[s*47,-128,-129]],5,0xbec7c9,cloth,14);
 egg(s*173,-45,-58,75,183,86,jacket,cloth,[.46,0,s*.23],32);
 rod(s*206,-146,-134,s*273,-68,-292,66,jacket,cloth,32);
 egg(s*209,-143,-134,72,79,74,jacket,cloth,0,36);
 for(let i=0;i<9;i++)egg(s*(253+i*2),-94+i*3,-254-i*4,61-i*.96,56,18,i===6?trim:0x101f37,cloth,[.44,0,0],24);
 egg(25+s*316,-41,-285,32,46,57,face,skin,[0,s*.22,0],36);
 rod(s*273,-68,-292,25+s*313,-45,-277,32,face,skin,32);
 fingers.push(build(sub(25+s*322,-29,-337),()=>{
 for(let i=0;i<4;i++){
 let y=8-i*17.7,h=[51,57,52,39][i],r=[9.96,10.3,9.5,8.7][i],x=6-2*i;
 let joints=[[s*x,y,38],[s*(x+3),y+1,12],[s*(x+2),y-.5,26-h*.72],[s*(x-4),y-3,26-h]];
 for(let j=0;j<4;j++){let v=joints[j],rr=r*(1.06-.071*j);egg(...v,rr,rr,rr,face,skin,0,24);
 if(j<3)rod(...v,...joints[j+1],rr*.967,face,skin,24)}
 egg(s*(x+4),y-2,31-h,1.8,r*.55,6.8,0xd79786,skin,[0,-.3*s,0],20)
 }
 }));
 egg(25+s*308,-10,-271,15,31,18,face,skin,[.56,0,.22*s],20)
 }
 let head=headPivot=build(sub(0,262,-65),()=>{
 features(face,hair);
 });head.rotation.set(-.26,-.09,-.055)
});
compile();

