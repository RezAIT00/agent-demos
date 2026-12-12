// Streets, tree belts, dwellings, foot traffic and the waterside workshops.
const floral=[0xe68c98,0x528a4b,0x38583b,0x277445,0x9c7434,0x528838,0x42704b,0x43583a,0x4c7241,0x235338,0x457535,0x296644,0x53743b,0x9454a9,0x507035,0x1a4e3a]
function tree(p,i,x,y,z,s=1,near=false){
 let c=floral[i],pine=[2,4,8,9,12,15].includes(i),palm=[1,3,5,10].includes(i)
 let h=(palm?11:7)*s
 add(p,'l',0x4a3425,x,y+h*.45,z,.27*s,h,.27*s)
 if(pine){for(let j=0;j<(near?3:1);j++)cone(p,c,x,y+h*(.83+j*.28),z,(2.6-.33*j)*s,h*1.4,(2.6-.33*j)*s)}
 else if(palm&&near){for(let j=0;j<10;j++){let a=j*TAU/10;rock(p,c,x+2.1*s*sin(a),y+h+.4*s,z+2.1*s*cos(a),.72*s,.31*s,3.69*s,'base',[-.37,a,0])}}
 else for(let j=0;j<(near?11:2);j++){let dx=r(-2.2,2.2)*s,dz=r(-1.9,1.9)*s
 let col=new T.Color(c).multiplyScalar(r(.63,1.24));if(i===0&&near)col.lerp(new T.Color(0xffdec9),rand()*.75)
 rock(p,col,x+dx,y+h+r(-.41,2.34)*s,z+dz,r(2.3,3.92)*s,(i===7?1.18:2.33)*s,3.23*s)
 if(near)rod(p,bark,[x,y+h*.52,z],[x+dx,y+h,z+dz],.104*s)}
}
let switches=Array(16).fill(false),shades=[],tables=[],streetPos=[],objectsByFace=[]
function studio(p,i,x,y,z){
 let pal=climates[i],g=local(p,x,y,z,860),trim=pal[3],dark=pal[4],c=pal[5],accent=[red,0x1e88ab,0x659a91,0x147682,0xab5235,0xcf4116,0x277d6c,0x872721,0x208184,red,0xc7891c,0x1b9e8c,0x676949,0xd0254f,0x467e7b,0x176080][i]
 cabins[i]=g
 box(g,dark,0,-.16,0,11,.31,10);box(g,c,0,2,-4.9,11,4,.23)
 for(let k of [-1,1]){box(g,c,k*5.4,2,0,.2,4,10);box(g,c,k*4.69,2,4.88,1.53,4,.21)
 for(let j=-3;j<=4;j++)box(g,trim,k*5.16,2,j,.12,4,.114)}
 for(let j=0;j<39;j++)box(g,j%2?0x9d6a4c:0x966144,0,-.031,j*.251-4.76,10.67,.069,.241)
 box(g,trim,0,3.89,0,11.6,.21,10.5)
 for(let j=-4;j<=4;j++)box(g,bark,j,3.69,0,.19,.33,10.47)
 for(let k of [-1,1]){
 box(g,accent,k*2.94,2,4.88,.22,4,.24)
 box(g,c,k*3.58,.37,4.88,1.4,.74,.23)
 box(g,ink,k*3.56,1.97,4.908,1.32,2.37,.06,glass)
 }
 let blind=group(g,0,3.46,4.72);shades[i]=blind
 for(let j=0;j<23;j++){box(blind,j%2?cream:accent,(j-11)*.243,-.93,0,.245,1.85,.049);add(blind,'e',j%2?cream:accent,(j-11)*.243,-1.86,0,.122,.127,.034)}
 animate(blind,t=>{blind.rotation.x=switches[i]?-1.36:-.36+.078*sin(.9*t+i)})
 for(let k of [-1,1]){box(g,dark,k*3,1,-4.04,3.8,2,.91);box(g,bark,k*3,2.13,-4.04,4.07,.16,1.14)
 for(let j=0;j<14;j++)cyl(g,pick([cream,trim,accent,gold]),k*3+r(-1.8,1.8),2.34,r(-4.4,-3.7),.114,.32,.115)}
 for(let j=0;j<7;j++){box(g,bark,-4.6,.43+j*.37,.3,1.01,.35,1.81);box(g,0xe3be82,-4.6,.43+j*.37,1.19,.96,.061,.04)}
 let desk=group(g,.11,0,1.56);tables[i]=desk
 box(desk,0xa56941,0,.8,0,2.31,.107,1.12)
 for(let k of [-1,1])for(let j of [-1,1])box(desk,0x603821,k*1.01,.4,j*.448,.091,.8,.091)
 for(let j=0;j<4;j++){let x=.79-j*.52;box(desk,0x774430,x,.858,0,.008,.004,1.1)}
 let mug=group(desk,0,.86,0);objectsByFace.push(mug)
 cyl(mug,accent,0,.056,0,.061,.112,.061,iron)
 cyl(mug,0x512916,0,.113,0,.058,.003,.058)
 for(let k of [0,.109])add(mug,'t',cream,0,k,0,.06,.06,.058,iron,[PI*.5,0,0])
 add(mug,'t',accent,.067,.06,0,.042,.046,.06,iron)
 for(let j=0;j<34;j++){let a=j*TAU/34;egg(mug,cream,.061*sin(a),.071+.012*cos(a*6),.061*cos(a),.003,.003,.003)}
 for(let j=0;j<47;j++){let a=r(1.4,4.74);egg(mug,0x8cbace,.061*sin(a),r(.017,.095),.061*cos(a),.0016,.0024,.0015,glass)}
 for(let j=0;j<7;j++)rock(mug,j%2?0x552a1d:0xb65e32,-.008+j*.002,.111,-.058,.003,.003,.002)
 cyl(desk,cream,.42,.865,0,.23,.018,.23);for(let j=0;j<4;j++)egg(desk,0xd98534,.42+r(-.12,.12),.919,r(-.1,.1),.11,.054,.085)
 for(let x of [-.74,.74]){cyl(desk,trim,x,.468,-.96,.31,.073,.31);for(let k of [-1,1])rod(desk,bark,[x+k*.22,0,-.96],[x+k*.13,.44,-.96],.037)}
 person(g,-2.27,0,1,1,accent);person(g,2.33,0,-2.31,.94,trim)
 lantern(g,-2.7,2.9,3.6,.83);lantern(g,2.7,2.9,3.6,.83)
 for(let j=-2;j<=2;j++)box(g,accent,j*1.38,3.39,5.47,1.38,.11,1.24,'base',[.19,0,0])
}
function neighborhood(i){
 let p=faces[i],pal=climates[i], city=[3,6,8,11,13,14,15].includes(i),pine=[2,9,12,15].includes(i),village=[2,4,7,9,12].includes(i)
 let belt=group(p)
 for(let j=0;j<(village?730:city?1320:1150);j++){
 let z=r(740,3033),x=r(-1,1)*min(.393*z,sqrt(3520**2-z*z))
 if(abs(x)<190&&z>2390||abs(x)<11||i===1&&abs(x)<450)continue
 let y=Ht(i,x,z);if(y<2||y>(pine?371:276))continue
 let k=r(.64,2.03);tree(belt,i,x,y-.7,z,k)
 }
 for(let a=0;a<24;a++){
 let x=sign()*r(220,840),z=r(1530,2700)
 if(abs(x)>.34*z)continue
 for(let j=0;j<79;j++){
 let u=x+r(-78,78),v=z+r(-81,81),h=Ht(i,u,v)
 if(h<1||h>330)continue
 rock(belt,new T.Color(pal[2]).multiplyScalar(r(.56,1.1)),u,h+4,v,9,r(5,16),8)}
 }
 let near=local(p,0,25,2800,2240)
 for(let k of [-1,1])for(let a=0;a<(village?6:18);a++)for(let b=0;b<(village?6:17);b++){
 let x=k*((i===8?242:i===1?345:i===6?153:183)+a*26+floor(a/4)*13),z=3015-b*31-floor(b/3)*12,base=Ht(i,x,z)
 if(base<1||base>56||rand()<(city?.062:.37))continue
 if(i===3&&((x<0&&z<2870)||(x>0&&z<2950)))continue
 if([6,14,15].includes(i)&&abs(z-(i===14?2960:2780))<33)continue
 let w=r(13,22),h=city?r(11,i===11||i===15?154:i===3||i===6?67:25):r(5,village?11:21),d=r(12,28)
 let c=new T.Color(pick([pal[5],pal[5],0xe9cbb2,0xb28c72,0xeee2cb,pal[3]])).multiplyScalar(r(.72,1.1))
 if(i===15||i===11)c.lerp(new T.Color(0x497d98),.5)
 box(p,c,x,base+h*.5-2,z,w,h+4,d,town)
 let y=base+h
 if(pine||[0,8,14].includes(i))pyramid(p,pal[3],x,y,z,w+1.8,min(h*.36,5),d+1.4)
 else{box(p,pal[4],x,y+.25,z,w+.73,.51,d+.83);box(near,steel,x+2,y-24,z-2801,3,2,4)}
 for(let m=0;m<2;m++)box(near,pal[3],x+r(-4,4),y-23.4,z-2800+r(-3,3),1,3,1.3)
 if(a%3===0)for(let m=0;m<min(6,h/3.6-1);m++)box(near,cream,x,base+3.6*m-22,z-2800+d*.5,w*.82,.23,2.07)
 }
 for(let k of [-1,1])for(let j=0;j<8;j++){
 let x=k*(185+j*56),z=2762
 if(i===8||i===1)continue
 box(p,village?0xb6885c:0x6d6b67,x,4.12,z,9,.43,469)
 for(let n=0;n<28;n++){let u=r(2560,2981),y=Ht(i,x,u)
 if(y>5)continue
 box(near,pick([pal[3],steel,white,gold]),x+2*sign(),y-20.1,u-2800,1.89,1.47,4.51)}
 }
 for(let j=0;j<160;j++){
 let x=sign()*r(117,530),z=r(2840,3045);if(abs(x-160)<40&&abs(z-3010)<48)continue
 let h=Ht(i,x,z);if(h>1)tree(p,i,x,h,z,r(.6,1.33),true)}
 if(i===0)for(let j=0;j<90;j++){let x=r(-164,-43),z=r(2820,3000);if(abs(x+93)>14)tree(p,0,x,3.39,z,r(.62,1.2),true)}
 if(i===6||i===15){box(p,pal[1],0,4.33,2770,920,.45,376,water)}
 if(i===14)box(p,pal[1],0,4.05,2870,980,.4,87,water)
 let x=i===6?109:i===8?-160:160,z=3010,y=Ht(i,x,z)+1.18
 // A raised quay ensures step-free access across the banks.
 let walk=group(p,x,y,z)
 box(walk,0x93836d,0,-1.6,14,72,3.11,49);box(walk,0x594e49,0,-.14,10,72,.23,6)
 for(let j=-17;j<18;j++){box(walk,cream,2*j,.006,10,1,.015,.089);box(walk,pal[3],j*2,-1.48,38.55,.21,4,.29)}
 studio(p,i,x,y,z);streetPos[i]=walk
 for(let k of [-1,1])for(let j=0;j<3;j++){
 let x=k*(11.8+j*9.66),h=8+rand()*7
 box(walk,pal[5],x,h*.5,0,8.8,h,10,town);pyramid(walk,pal[3],x,h,0,9.4,3,11)
 box(walk,ink,x,1.34,5.024,2.4,2.68,.14)
 for(let l=-3;l<=3;l++)box(walk,l%2?cream:pal[3],x+l*.96,3.24,5.72,.96,.206,2,'base',[.22,0,0])
 tree(walk,i,x,0,17,.77,true)
 person(walk,x,0,6.1,1)
 for(let m=-1;m<=1;m++)box(walk,bark,x+m*.8,1,6.8,.77,.63,.73)
 }
 let walker=group(walk);person(walker,0,0,0,1.012,pal[3]);animate(walker,t=>{walker.position.set(9*sin(.3*t+i),.029*abs(sin(4*t)),8);walker.rotation.y=PI*.5*cos(.3*t+i)})
 let cart=group(walk);box(cart,pal[3],0,.82,0,3.65,1.15,1.76);box(cart,0x314858,.28,1.63,0,2.5,.76,1.68)
 for(let k of [-1,1])for(let l of [-1,1])cyl(cart,ink,1.26*k,.36,l*.87,.4,.19,.4,'base',[PI*.5,0,0])
 animate(cart,t=>cart.position.set(28*sin(.38*t+i),0,11.8))
 for(let j=0;j<10;j++)person(walk,r(-29,29),0,r(14,26),r(.69,1.095))
 let crowds=local(p,0,0,3000,780)
 for(let j=0;j<670;j++){let x=sign()*r(181,559),z=r(2610,3051),h=Ht(i,x,z)
 if(h<2)continue
 add(crowds,'p',pick([ink,red,gold,cream,steel,pal[3]]),x,h+.85,z-3000,.31,.83,.27);add(crowds,'p',bark,x,h+1.64,z-3000,.16,.19,.16)}
 for(let j=0;j<8;j++){let x=sign()*r(126,798),z=r(3170,3410);if(Math.hypot(x,z)<3530){let g=boat(p,x,z,r(2.5,5.2),r(10,23),pick([red,pal[3],cream,0x237273]),j%2?'open':'ferry');g.rotation.y=r(-2,2)}}
}
for(let i=0;i<16;i++)neighborhood(i)
function extra(){
 let p=faces[14]
 cyl(p,ink,0,4.01,3029,.1,1.4,.1);cyl(p,0xab6441,0,4.79,3029,1.23,.17,1.23)
 cyl(p,white,0,4.93,3029,.31,.072,.31);cyl(p,cream,0,5.11,3029,.159,.32,.159)
 add(p,'t',cream,.16,5.16,3029,.097,.116,.115)
 person(p,-1.24,3.4,3028.74,1,cream)
 for(let j=0;j<19;j++){let a=j*TAU/19;rod(p,0x6b4633,[.74*cos(a),4.8,3029+.74*sin(a)],[.31*cos(a),3.4,3029+.31*sin(a)],.032)}
 for(let j=-3;j<=3;j++){let x=8*j-1;box(p,0xedd6ba,x,10,3014,8,16,9,town);pyramid(p,0x485160,x,18,3014,9.2,5,11);box(p,0x734438,x,6.82,3019,7,1.37,1)}
 p=faces[0]
 let petals=group(rail)
 for(let j=0;j<460;j++){let x=r(3,34),y=r(-24,30),z=r(-5,21);rock(petals,0xffb2a6,x,y,z,.033,.014,.065,lit,[rand(),rand(),rand()])}
 animate(petals,t=>{petals.position.set(1,192-min(47,t)*12,3609);petals.rotation.z=t*.23})
 for(let i=0;i<8;i++){let p=blades[i];let dust=group(p)
 for(let j=0;j<180;j++){let k=sign(),a=k*r(.27,.38),z=r(2860,3570);rock(dust,cream,z*sin(a),453+r(-1,16),z*cos(a),r(.1,.7),.37,.41,mist)}
 animate(dust,t=>dust.position.y=8*sin(.31*t))}
 let fish=group(rail)
 for(let j=0;j<800;j++){let x=r(-8,28),y=r(-4,4)+8*sin(x*.19)+sign()*3.6;rock(fish,0x87ccd9,x,y,r(-1.4,1.4),.118,.038,.027,iron)}
 animate(fish,t=>fish.position.set(3*sin(t),197-5*min(t,127),3597))
 for(let j=0;j<16;j++){
 let flock=group(faces[j])
 for(let i=0;i<53;i++){let x=r(-110,131),y=r(-14,14),z=r(-42,42)
 for(let k of [-1,1])rod(flock,j===7?0xff9588:ink,[x,y,z],[x+.96*k,y+r(-.3,.3),z+.1],.082)}
 animate(flock,t=>flock.position.set(71*sin(t*.13+j),67+14*cos(.16*t+j),2900+150*cos(.13*t+j)))}
}
extra()

// Bench studies. Coordinates relative to the little slate, in metres.
const finds=['paper crane','flatbread and sesame','puffin carving','stitched match ball','copper trail compass','marigold garland','pearl in an oyster','chipped enamel','Murano glass','net float and line','woven offering','steamer basket','orchid','monarch','croissant','salmon carving']
for(let i=0;i<16;i++){
 let desk=tables[i],localRoom=local(cabins[i],0,0,0,108),base=local(desk,-.448,.866,.158,58)
 let p=base,trim=climates[i][3],accent=floral[i],wood=0xb47443
 const ring=(p,c,x,y,z,s,r=s)=>add(p,'t',c,x,y,z,s,r,s,'base',[PI*.5,0,0])
 box(p,0x24313a,0,-.005,0,.384,.012,.307)
 box(p,0xfcdfab,0,.002,0,.358,.002,.273)
 for(let j=0;j<25;j++)box(p,j%2?trim:accent,-.173+.0144*j,.0036,.128,.009,.002,.011)
 function flower(x,y,z,s,c){egg(p,gold,x,y,z,.018*s,.014*s,.018*s);for(let k=0;k<9;k++){let a=k*TAU/9;egg(p,c,x+.031*s*sin(a),y+.004*s,z+.031*s*cos(a),.016*s,.012*s,.031*s,iron,[.32,a,0])}}
 function fish(x,y,z,s){egg(p,0x4d8685,x,y,z,.123*s,.034*s,.026*s,iron);egg(p,0xc56b53,x,y-.009*s,z,.115*s,.021*s,.027*s);for(let k of [-1,1])rock(p,0x346063,x+.116*s,y+k*.017*s,z,.04*s,.017*s,.009*s,'base',[0,0,k*.45]);egg(p,ink,x-.09*s,y+.008*s,z-.019*s,.004*s,.004*s,.004*s)}
 if(i===0){
 let vs=[[-.119,.121,-.03],[.006,.067,0],[.112,.117,.028],[.011,.018,-.049],[.001,.018,.048],[-.051,.162,.056],[-.021,.01,-.137],[-.121,.084,-.056]]
 for(let [a,b,c,col] of [[1,0,3,red],[1,2,3,0xe55228],[2,1,4,0xdc4232],[1,4,5,0xc42615],[1,3,6,0xf46c55],[7,0,1,red]])mesh(p,geo([...vs[a],...vs[b],...vs[c]],[0,1,2]),col)
 for(let j=0;j<9;j++)egg(p,0xf9adc3,r(-.149,.13),.009,r(-.099,.106),.007,.003,.014,'base',[0,r(-3,3),0])
 }else if(i===1){for(let j=0;j<4;j++)egg(p,j%2?0xdd8a39:0xd47730,0,.017+j*.019,.012*sin(j*3),.119,.021,.104)
 for(let j=0;j<240;j++){let a=rand()*TAU,d=sqrt(rand());egg(p,j%5?0xffdea0:0x61391d,.114*d*sin(a),.074+.022*sqrt(1-d*d),.099*d*cos(a),.0028,.0012,.0013)}
 }else if(i===2){
 egg(p,ink,0,.067,0,.054,.065,.054);egg(p,white,-.009,.063,-.017,.046,.061,.046);egg(p,ink,0,.131,.004,.046,.044,.046);egg(p,cream,-.012,.13,-.011,.04,.033,.038);rock(p,0xf37a0d,-.048,.123,-.044,.038,.023,.018)
 for(let k of [-1,1]){egg(p,ink,-.006+k*.023,.136,-.041,.006,.007,.005);egg(p,0xe6681d,k*.027,.009,-.031,.023,.009,.039)}
 }else if(i===3){egg(p,cream,0,.085,0,.081,.081,.081)
 for(let j=0;j<5;j++){let a=j*TAU/5;add(p,'t',j%2?0x115ca5:gold,0,.085,0,.081,.081,.097,'base',[a,0,.76])}
 }else if(i===4){cyl(p,0xa86732,0,.024,0,.105,.041,.105,iron);cyl(p,ink,0,.046,0,.094,.007,.094);ring(p,gold,0,.054,0,.095)
 for(let k=0;k<60;k++){let a=k*TAU/60;box(p,cream,.078*sin(a),.051,.078*cos(a),.0014,.002,k%5?.009:.017,'base',[0,a,0])}
 for(let k of [-1,1])rock(p,k<0?red:white,k*.016,.059,k*.031,.009,.004,.043,'base',[0,.5,0])
 egg(p,gold,0,.063,0,.008,.008,.008)
 }else if(i===5){for(let j=0;j<19;j++){let a=j*TAU/19;flower(.118*cos(a),.018+rand()*.011,.078*sin(a),.6,j%3?0xf78005:0xffc01a)}
 }else if(i===6){for(let j=0;j<21;j++){let a=(j-10)*.098
 rod(p,j%2?0xdda88a:0xffd6a1,[0,.019,.079],[.143*sin(a),.043,.074-.18*cos(a)],.011)}
 egg(p,0xffedd9,0,.069,-.016,.029,.029,.029,iron)
 }else if(i===8){
 for(let j=-1;j<=1;j++){let x=j*.082,s=1-j*.18,c=j===1?0x258994:j===0?0xbf3a25:0x6e368c
 egg(p,c,x,.058*s,0,.037,.053*s,.037,iron);cyl(p,c,x,.117*s,0,.013,.047*s,.013,iron);ring(p,gold,x,.14*s,0,.017);for(let n=0;n<6;n++)ring(p,n%2?cream:gold,x,(.034+n*.007)*s,0,.037)}
 }else if(i===9){egg(p,0xb02b1e,0,.072,0,.061,.061,.061,iron);for(let k=0;k<9;k++)add(p,'t',cream,0,.072,0,.062,.062,.04,'base',[0,PI*k/9,0])
 for(let k=0;k<5;k++)ring(p,0x477353,0,.011+k*.011,0,.094+.005*sin(k))
 }else if(i===10||i===11){
 for(let j=0;j<10;j++)ring(p,j%2?0xc8874a:0xe9b77a,0,.01+j*.006,0,.108)
 cyl(p,wood,0,.039,0,.105,.018,.105)
 for(let j=0;j<6;j++){let a=j*TAU/6,x=.068*sin(a),z=.068*cos(a)
 if(i===10)flower(x,.076,z,.62,j%2?0xf7af13:0xdc3926);else{egg(p,cream,x,.069,z,.032,.025,.031);cone(p,0xf7d295,x,.092,z,.023,.017,.023)}}
 }else if(i===12){for(let j=-1;j<=1;j++){rod(p,green,[.126,.01,0],[j*.068,.05,.012*j],.004);flower(j*.068,.06,.012*j,.94,j%2?0xdd477e:0xf3bde1)}}
 else if(i===13){egg(p,ink,0,.047,0,.007,.007,.064)
 for(let k of [-1,1])for(let j of [-1,1]){let x=k*(j<0?.042:.052),z=j*.031
 egg(p,ink,x,.079,z,.064,.006,.038,'base',[0,.11,-k*-.53])
 egg(p,0xf2740a,x,.085,z,.051,.006,.032,'base',[0,.11,k*.53])
 for(let n=-3;n<=3;n++){rod(p,ink,[0,.054,0],[k*.087,.111,z+n*.008],.0016);egg(p,white,k*.09,.113,z+n*.008,.0026,.002,.0024)}}
 }else if(i===14){for(let j=-12;j<=12;j++){let a=j*.124,w=.046*(1-abs(j)/15);egg(p,j%3?0xd4782e:0xf8b45f,.104*sin(a),w+.004,.093*cos(a)-.06,.019,w,w,iron,[0,a,0])}}
 else if(i===15){fish(0,.055,0,1);for(let j of [-1,1])rod(p,wood,[j*.061,.004,0],[j*.061,.051,0],.007)}
 // Local shop fittings and a covered stall.
 let g=localRoom
 for(let k of [-1,1]){
 let a=group(g,k*3.7,0,1.04)
 box(a,bark,0,.88,0,1.45,.11,3.9)
 for(let j of [-1,1])for(let l of [-1,1])box(a,wood,j*.57,.42,l*1.59,.12,.86,.12)
 for(let j=-3;j<=3;j++)for(let l=0;l<3;l++){
 let x=(l-1)*.418,z=j*.46,c=[cream,accent,trim,gold,0xd66733][(j+l+5+i)%5]
 if(i===9||i===15){box(a,0x468a8c,x,1,z,.4,.119,.43);egg(a,0xc1b290,x,1.12,z,.15,.06,.086)}
 else if([1,5,7,10,13].includes(i)){cyl(a,bark,x,.975,z,.182,.12,.182);for(let n=0;n<6;n++)egg(a,c,x+r(-.084,.084),1.065,z+r(-.092,.092),.063,.066,.06)}
 else{let h=r(.189,.437);cyl(a,c,x,.94+h/2,z,.122,h,.122,iron);ring(a,cream,x,.94+h,z,.125)}
 }
 for(let j=-4;j<=4;j++){let z=.81*j
 if([0,3,5,8,10,11,13].includes(i))lantern(g,k*3.1,3.1,z,.64)
 else if(i%2)cone(g,cream,k*3.1,3.14,z,.244,.317,.244)
 else box(g,trim,k*3.1,3.12,z,.4,.72,.4)}
 }
 if([3,5,10,13].includes(i))for(let j=0;j<220;j++)egg(g,j%3?gold:accent,r(-3,3),3.3-rand()**2*.66,3.76,.073,.088,.07)
 let shop=local(streetPos[i],0,0,0,94)
 for(let k of [-1,1])for(let j=0;j<3;j++){
 let x=k*(11.8+j*9.66)
 for(let n=-4;n<=4;n++)box(shop,n%2?trim:cream,x+n*.87,.59,7.03,.874,.79,.49)
 for(let n=0;n<26;n++){let c=pick([accent,trim,gold,cream,0x9bad35]);egg(shop,c,x+r(-3.3,3.3),1.34,r(6.7,7.22),.139,.185,.132)}
 for(let n of [-1,1]){box(shop,bark,x+n*3.43,1.71,7.11,.15,3.39,.15);if(i%2===0)lantern(shop,x+n*2.79,2.69,7.02,.82)}
 if(i===0||i===10||i===11)for(let n=-3;n<=3;n++)box(shop,trim,x+n*.75,2.52,6.88,.719,1.1,.023)
 if(i===3||i===6||i===8||i===14){cone(shop,j%2?cream:trim,x,2.96,8.21,1.89,1,1.89);rod(shop,ink,[x,0,8.21],[x,3.16,8.21],.055)}
 }
}
