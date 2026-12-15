// Suspended chimes with curled lips, bronze weights and woven ties.
const templeBell=lathe([[.04,.21],[.091,.17],[.11,.085],[.123,.032],[.156,0],[.156,-.014],[.115,-.013],[.082,.13],[0,.16]],24);
for(let [x,h,z,w,d] of [[87,15.45,49.6,40,7.6],[-26,149,-25,68,8.4]]){
 for(let a=x-w/2;a<=x+w/2;a+=6.4){
 let b=z+d*.42;
 for(let s of [-1,1]){
 let k=a+s*.49,rad=s===1?.206:.263,y=h+(s===1?2.79:2.69);
 for(let i=-4;i<=4;i++){
 let u=i/4,fill=1-.3*abs(u)**2;
 // Wound cane bindings over each post
 cylinder(t,a,h+1.27+.052*i,b,.117,.039,i===0?lacquer:bronze,6);
 }
 line(t,[a,h+2.84,b],[a+s*.73,h+3.41,b],.033,bronze,6);
 }
 for(let j=0;j<2;j++){
 let a0=a+j*.78-.36,y=h+2.04-j*.29;
 anim=[a0+2.6*j,a0,h+3.46,100];
 line(t,[a0,y,b],[a0,h+2.47,b],.009,bronze,6);
 add(t,templeBell,0xe2a451,6,V(a0,y,b),[.78,.81,.78]);
 line(t,[a0,y,b],[a0,y-.211,b],.008,wood);
 egg(t,a0,y-.12,b,.042,.072,.042,bronze,6);
 anim=[a0,a0,y-.21,76];
 add(t,grid(3,12,(u,v)=>[(u-.5)*.13,-v*.36,sin(v*4.83+u*.43)*.056]),j?0xc63228:0xbc7c2a,9,V(a0,y-.21,b));
 anim=null;
 }
 for(let j=0;j<4;j++)cylinder(t,a,h+.359+j*.038,b,.123,.028,0xb17d41,0);
 }
}
