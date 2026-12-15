function townHouse(x,y,z,w,d,h,yaw=0,detail=0){
 let i=ix,japan=i===1||i===5,glow=i===1||i===5;
 stat.buildings++;
 const wall=tone(pick(i==0?[0xe3c596,0xb98566,0xb66c46,0xecc487,0xe3c692,0xdcd4b3,0xc89159]:i==1?[0x953e2d,0xbc562e,0x7e291e,0xd1824e]:i==5?[0x4a3549,0x533747,0x934452,0x373142,0x5a3846]:[0xce9052,0xe4bc75,0x9e612f])),trim=japan?0x421e19:tone(pick([0x425451,0x314641,0x644432,0x264443])),roof=tone(pick(i===1?[0x4b332e,0x542620,0x342724]:i===5?[0x2c2832,0x302a35,0x492837]:[0xa84a28,0x80422d,0xc46e44,0xae5131,0x8d4329]));
 fixed(x,y,z,yaw,g=>{
 box(0,h*.5-1,0,w,h+2,d,wall,2);box(0,h-.134,0,w+.11,.14,d+.12,trim,1);
 if(japan){
 let n=i===5&&rnd()<.173&&w<9?floor(rnd(2,6)):1;
 for(let j=0;j<n;j++){
 let W=w*(1-.113*j),D=d*(1-.119*j),Y=h+j*1.94;
 if(j){box(0,Y-.85,0,W*.91,1.83,D*.91,trim,1);
 box(0,Y-.36,0,W*.924,.367,D*.929,0xff5919,11);
 for(let k=-5;k<=5;k++)for(let m of [-1,1]){box(W*.09*k,Y-.39,D*.472*m,.104,.69,.092,trim,1);box(W*.47*m,Y-.39,D*.09*k,.103,.69,.112,trim,1)}}
 for(let m of [-1,1]){
 let eave=(u,v)=>[(u-.5)*(W+.53+v*.79),Y+(.88-1.21*v+.32*v*v)*min(1,D*.294)+.41*pow(abs(u*2-1),5)*v,m*(.5*D+.799)*v];
 grid(detail?28:10,detail?12:5,eave,roof,22);
 if(detail)for(let k=0;k<=38;k++)bend([0,.3,.64,1].map(v=>eave(k/38,v)),.047,tone(roof),1,6);
 for(let k=0;k<10;k++)rod(eave(k*.1,1),eave((k+1)*.1,1),.076,trim,1);
 }
 rod([-W*.5-.32,Y+.88,0],[W*.5+.32,Y+.88,0],.118,roof,1)
 }
 }else if(i===4){
 for(let j of [-1,1]){box(0,h+.19,j*d*.486,w,.5,.194,wall,2);box(j*w*.48,h+.19,0,.16,.5,d,wall,2)}
 if(rnd()<.29){let r=min(w,d)*.39;place('d',0,h+.31,0,r,.63,r,wall,2);place('h',0,h+.61,0,r,r*.81,r,wall,2)}
 }else{
 let ht=d*rnd(.165,.29);
 for(let side of [-1,1]){
 let dz=(d+.346)*.5,ang=Math.atan2(ht,dz);
 box(0,h+ht*.5,side*dz*.5,w+.39,.14,hypot(dz,ht)+.124,roof,22,side*ang);
 rod([-w*.5-.21,h,side*dz],[w*.5+.21,h,side*dz],.066,0x644433);
 if(detail)for(let k=0;k<w*4;k++){let a=-w*.5+.25*k;rod([a,h+ht+.084,0],[a,h+.079,dz*side],.061,tone(roof),22)}
 }
 for(let s of [-1,1])grid(2,1,(u,v)=>[s*w*.5,h+ht*v,(u-.5)*d*(1-v)],wall,2);
 rod([-w*.5-.21,h+ht+.085,0],[w*.5+.21,h+ht+.085,0],.116,roof,22);
 let cx=rnd(-.32,.34)*w,cy=h+ht+.17;
 box(cx,cy-.347,-.347,.491,1.37,.46,wall,2);box(cx,cy+.39,-.347,.61,.147,.62,roof,22)
 }
 let floors=max(1,floor(h/2.73)),Y=h/floors;
 for(let face of (detail?[0,1,-1,2]:[0,1,-1])){
 let a=face*PI/2,width=abs(face)===1?d:w;
 fixed(sin(a)*w*.5,0,cos(a)*d*.5,a,gg=>{
 gg.userData.fixed=true;
 let columns=max(2,floor(width/(japan?1.426:1.78)));
 for(let row=0;row<floors;row++){
 let bal=(japan||rnd()<.35)&&(face===0||detail&&face===1)&&row>0;
 for(let j=0;j<columns;j++){
 let X=((j+.5)/columns-.5)*width,f=(row+.498)*Y,door=j===0&&row===0,hh=door?2.13:rnd(.97,1.4),ww=door?.89:.727,c=glow&&rnd()<.721;
 if(door)f=hh*.5;
 box(X,f,.036,ww+.147,hh+.128,.118,trim,1);
 box(X,f,.108,ww,hh,.053,door?wood:c?pick([0xed8a2b,0xfcc765,0xa54f1a,0xab340b]):0x121817,door?1:c?11:14);
 box(X,f-hh*.5-.046,.128,ww+.22,.11,.354,tone(wall,1.16),2);
 if(detail||face===0){
 box(X,f+.5*hh+.101,.115,ww+.24,.174,.221,glow?trim:tone(wall,1.46),2);
 if(!door){box(X,f,.153,.043,hh,.052,trim,1);box(X,f+.113,.146,ww,.049,.035,trim,1);
 for(let m of [-1,1]){
 if(!japan){
 let theta=m*rnd(.006,.67),shade=tone(trim);
 box(X+m*.613,f,.149,.34,hh+.063,.066,shade,1,0,theta);
 if(i===0&&detail){
 for(let l=0;l<8;l++)box(X+m*.613-.044*sin(theta),f+(.5-(l+.5)/8)*hh,.223,.311,.084,.061,tone(shade,.52+.079*l),1,.34,theta);
 for(let h of [-1,1])box(X+m*.58,f+.411*h*hh,.243,.357,.056,.068,shade,1,0,theta);
 }
 }
 else if(detail){for(let n=1;n<4;n++)box(X+m*n*.102,f,.156,.015,hh,.052,wood,1);for(let n=-2;n<3;n++)box(X,f+.202*n,.154,ww,.022,.041,wood,1)}
 }}
 }
 }
 if(i===0&&detail&&row>0&&face===0&&sin(x*42+y*3+row*4.6)>.34)run((x*6675+z*119+row*667)>>>0,()=>{
 let side=width*.5;
 let awning=pick([0x41585b,0x802414,0xba5a25,0x847544,0x624c38]);
 for(let k=0;k<12;k++){
 let pt=(u,v)=>[(u+k-6)*width/12,row*Y+.814*Y-v*.57-.092*sin(v*PI),.114+.798*v];
 grid(4,9,pt,k%2?awning:0xd0b98e,5);
 grid(7,4,(u,v)=>{let [x,y,z]=pt(u,1);return [x,y-v*(.186+.036*sin(u*PI)),z+.027*v]},k%2?awning:0xd0b98e,5)
 }
 for(let m of [-1,1])rod([side*m,row*Y+.81*Y,.121],[side*m,row*Y+.81*Y-.57,.913],.025,0x362821)
 });
 if(i===0&&detail&&row>0&&face===0&&!bal){
 rope([-width*.48,row*Y+1.94,.51],[width*.47,row*Y+1.61,.51],.247,.012,0x392116);
 for(let t=0;t<6;t++){
 let X=t*.612-width*.381,f=(X/width+.48)/.95,yy=row*Y+1.94-.33*f-.247*sin(PI*f);
 let len=rnd(.641,1.261);
 grid(9,9,(u,v)=>[X+.526*(u-.5)+.077*v,yy-v*len-.06*u,.512+.067*sin(u*18)+.171*v],pick([0xe2c7a4,0x4a675c,0xb8401a,0x67687d]),9)
 }}
 if(bal){
 box(0,row*Y+.031,.39,width,.167,.86,trim,1);box(0,row*Y+.89,.773,width,.083,.071,trim,1);
 for(let k=0;k<width/.214;k++)box(k*.214-width*.5,row*Y+.431,.773,.049,.879,.043,trim,1);
 if(detail)for(let k=0;k<3;k++){
 let x=rnd(-.39,.37)*width;
 place('t',x,row*Y+.321,.591,.207,.423,.21,0x924632,2);copse(x,row*Y+.34,.601,rnd(.38,.91))
 }
 }
 if(japan){
 if(i===5&&(detail||face===0))run((x*5719+z*1981+row*716+face*911)>>>0,()=>{
 let shade=pick([0x2d1821,0x52302f,0x321722,0x491b26]);
 for(let k=0;k<columns;k++){
 let X=((k+.5)/columns-.5)*width;
 let upper=row*Y+.73*Y;
 for(let a=0;a<3;a++)box(X,upper-.062*a,.223,.93,.032,.253,shade,1);
 if(rnd()<.58){
 let ht=rnd(.091,.821);
 for(let j=0;j<8;j++)box(X,upper-.16-j*ht*.125,.205,.845,ht*.112,.046,shade,1)
 }
 }
 });
 box(0,row*Y,.183,width+.117,.174,.39,trim,1);
 for(let m of [-1,1])box(m*(width*.5-.071),row*Y+Y*.5,.143,.177,Y,.205,tone(trim),1)
 }
 }
 })
 }
 });
}
