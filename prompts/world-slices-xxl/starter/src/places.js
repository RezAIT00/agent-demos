// Individual silhouettes. All architecture stands in its own face frame.
function pyramid(p,c,x,y,z,w,h,d=w){add(p,'roof',c,x,y+h*.5,z,w*.707107,h,d*.707107)}
function frustum(p,c,x,y,z,r0,r1,h,n=24,type='base'){return mesh(p,new T.CylinderGeometry(r1,r0,h,n),c,type,x,y+h*.5,z)}
function lantern(p,x,y,z,s){cyl(p,red,x,y,z,.24*s,.86*s,.24*s,lit);for(let k of [-1,1])cyl(p,ink,x,y+k*.4*s,z,.23*s,.05*s,.23*s)}
function pagoda(p,x,y,z,n=5){
 let g=group(p,x,y,z)
 let japan=n===5,d=japan?2.88:1.79
 for(let k=0;k<n;k++){
 let h=k*d,w=(japan?5.24:6.4)-k*(japan?.42:.405)
 box(g,japan?red:bark,0,h+1,0,w*1.15,2,w*1.15)
 for(let i of [-1,1])for(let j of [-1,1])box(g,red,i*w*.63,h+.97,j*w*.63,.22,2.1,.22)
 for(let i of [-1,1])for(let j=-3;j<=3;j++)box(g,cream,i*w*.577,h+1,j*w*.14,.04,1,.52)
 box(g,japan?red:ink,0,h+.11,0,w*1.62,.24,w*1.62)
 for(let j=0;j<7;j++){let a=j/7,w2=w*(1-.56*a)
 box(g,japan?0x294457:0x33252a,0,h+1.98+.95*a,0,w2*2,.175,w2*2)
 for(let i of [-1,1])for(let m of [-1,1])rod(g,ink,[w2*i*.8,h+1.99+.95*a,w2*m*.8],[w2*i,h+2.39+.94*a,w2*m],.128)}
 }
 cone(g,ink,0,n*d+2.53,0,.28,5.19,.28)
 for(let k=0;k<10;k++)cyl(g,gold,0,n*d+.4+k*.37,0,.47-.022*k,.105,.47-.022*k)
}
function tower(p,x,z){let g=group(p,x,3.4,z)
 box(g,0xb4502e,0,31.5,0,12.1,63,12.1)
 for(let i of [-1,1])for(let j=-2;j<=2;j++){box(g,0x853421,i*6.07,32,j*2.11,.09,61,1.26);box(g,0x853421,j*2.11,32,i*6.07,1.26,61,.09)}
 box(g,cream,0,64,0,14,3,14);box(g,0x352c28,0,69,0,11.9,8,11.9)
 for(let i of [-1,1])for(let j=-3;j<=3;j++){box(g,cream,i*6.13,70,j*2,.94,10,.96);box(g,cream,j*2,70,i*6.13,.96,10,.94)}
 box(g,cream,0,76,0,14,6,14);pyramid(g,0x438470,0,79,0,13,18);egg(g,gold,0,98,0,.7,1.4,.7,lit)
 return g}
function taj(p,x,y,z,mex=false){
 let g=group(p,x,y,z),m=mex?0xe19442:0xfff3df
 box(g,cream,0,3,0,99,6,99);box(g,0xf7e7cc,0,18.3,0,56,24.6,56)
 for(let k=0;k<4;k++){
 let a=group(g);a.rotation.y=k*PI/2
 for(let j=-2;j<=2;j++){let h=j===0?24:10
 for(let l=0;l<(j===0?1:2);l++){
 let u=j*10.4,v=7+l*11.5;box(a,cream,u,v+h*.5,29,j===0?18:9.88,h+1,3)
 let s=j===0?6.8:3.36
 box(a,0x875942,u,v+h*.32,30.53,2*s,h*.59,.3);egg(a,0x875942,u,v+h*.59,30.52,s,h*.28,.181)
 for(let n=-2;n<=2;n++)box(a,0xf3ce9b,u+s*n*.4,v+h*.27,30.71,.24,h*.54,.16)
 }}
 if(!mex){let x=44,z=44;frustum(a,white,x,6,z,3.15,1.86,38)
 for(let j=0;j<=3;j++)cyl(a,cream,x,6+j*12.6,z,3.5-j*.27,.86,3.5-j*.27)
 cyl(a,cream,x,46,z,1.76,5,1.76);egg(a,white,x,48,z,2.22,2.7,2.22);cone(a,gold,x,51,z,.3,3,.3)}
 cyl(a,cream,19,34,19,4.15,8,4.15);egg(a,m,19,38,19,4.61,5.74,4.61);cone(a,gold,19,44,19,.37,4,.37)
 }
 cyl(g,cream,0,35,0,15.7,10,15.7)
 grid(g,48,28,(u,v)=>{let R=(1-v)**.68*(15.49+8.9*sin(v*PI));return[cos(TAU*u)*R,39+25*v,sin(TAU*u)*R]},m,iron)
 cone(g,gold,0,68,0,.78,10,.78,iron)
 for(let i=0;i<3;i++)egg(g,gold,0,64+2*i,0,1.4-.3*i,1.52-.3*i,1.4-.3*i)
}
function bridge(p,x,z,canada=false){
 let q=group(p,x,0,z),c=canada?0x448775:0x344554,b=canada?236:251
 box(q,c,0,49,0,1150,5,43)
 for(let k of [-1,1]){
 for(let j of [-1,1]){let x=b*k
 box(q,canada?c:0xb59a7a,x,canada?56:44,j*22,canada?5:22,canada?112:88,canada?6:19)
 box(q,cream,x,9,j*22,27,15,28)}
 for(let j=0;j<=5;j++)box(q,c,b*k,53+j*10,0,3,2,44)
 }
 let h=(x)=>canada?58+54*(x/b)**2:135-122*(x/b)**2
 for(let k of [-1,1]){let z=20*k
 for(let i=0;i<50;i++){let x=b*(i/25-1),d=x+b/25
 rod(q,c,[x,h(x),z],[d,h(d),z],canada?.89:2.1)
 rod(q,c,[x,h(x),z],[x,49,z],.47)
 if(!canada){rod(q,c,[x,h(x)-12,z],[d,h(d)-12,z],1.43);rod(q,c,[x,h(x)-(i%2?0:12),z],[d,h(d)-(i%2?12:0),z],1.15);rod(q,c,[x,h(x),z],[x,h(x),-z],.77)}
 }}
}
function eiffel(p,x,z){
 let g=group(p,x,3.4,z),metal=0x614135
 const foot=h=>3.1+45*exp(-h*.015)+11*exp(-h*.043)
 for(let k of [-1,1])for(let l of [-1,1]){
 for(let j=0;j<42;j++){
 let a=j*7,b=a+7,w=5.88-a*.017
 for(let u of [-1,1])for(let v of [-1,1]){
 let pt=(h,i,j)=>[k*foot(h)+i*w,h,l*foot(h)+j*w]
 rod(g,metal,pt(a,u,v),pt(b,u,v),max(.44,w*.18),iron)
 rod(g,metal,pt(a,u,v),pt(b,-u,v),.32);rod(g,metal,pt(a,u,v),pt(b,u,-v),.32)
 rod(g,metal,pt(a,u,v),pt(a,-u,v),.31)
 }}
 box(g,0x8b745e,k*56,3,l*56,17,8,17)
 }
 for(let [h,w] of [[57,71],[115,43],[276,18],[294,15]]){box(g,metal,0,h,0,w,4.6,w);box(g,gold,0,h+2,0,w+.7,.6,w+.7,lit)}
 cone(g,metal,0,310,0,3.8,38,3.8)
 egg(g,white,0,329,0,1,1,1,lit)
 for(let k=0;k<4;k++){let q=group(g);q.rotation.y=k*PI/2
 for(let j=0;j<44;j++){let a=j*PI/44,b=(j+1)*PI/44;rod(q,metal,[51*cos(a),52*sin(a),foot(52*sin(a))],[51*cos(b),52*sin(b),foot(52*sin(b))],1.18)}}
 let l=group(g);box(l,gold,0,0,0,4,3,4,lit);animate(l,t=>{let y=4+mod(t*3.8,108);l.position.set(foot(y),y,foot(y))})
}
function peak(p,x,y,z,w,h,c){grid(p,65,38,(u,v)=>{let a=u*TAU,f=(1-v**2.3)**.55*w*(.68+.27*noise(8*cos(a),7*sin(a)+v)+.09*noise(37*cos(a),35*sin(a)+v*5))
 return [x+cos(a)*f+v*w*.13,y+h*v,z+sin(a)*f,v>.86?0x557041:c]},c,terrain)}
function boat(p,x,z,w,l,c,kind='ferry',y=0){
 let g=group(p,x,y,z);vessels.push(g)
 grid(g,32,8,(u,v)=>{let a=TAU*u;return [w*.54*sin(a)*(.66+.34*v),w*(.34*v-.11)+.11*w*abs(cos(a))**8,l*.5*cos(a),v>.76?c:0x242833]},c)
 egg(g,0x916039,0,w*.166,0,w*.503,.09*w,l*.449)
 if(kind==='sail'){let h=w*3.52
 rod(g,bark,[0,0,0],[0,h,0],.092);rod(g,bark,[0,h*1.16,-.37*l],[0,1.9,.41*l],.073)
 grid(g,18,16,(u,v)=>[1.64*sin(u*PI)*v,1.88+(1-v)*h*1.08,(-.37+.78*u*v)*l],cream)
 for(let j=0;j<3;j++)rod(g,cream,[0,h*1.12,-.37*l],[w*.4*(j-1),1,l*.35],.023)
 }else if(kind!=='open'){
 box(g,c,0,.39*w,-l*.04,.86*w,.41*w,l*.66)
 box(g,0x285164,0,.66*w,-l*.024,.81*w,.22*w,l*.52)
 box(g,white,0,.79*w,-l*.024,.91*w,.06*w,l*.58)
 for(let k of [-1,1])for(let j=-5;j<6;j++)box(g,cream,k*w*.411,.65*w,j*l*.048,.035*w,.26*w,.11)
 cyl(g,steel,0,w*.959,0,.07,w*.51,.07);egg(g,gold,0,w*1.21,0,.117,.13,.117,lit)
 }
 for(let k of [-1,1])for(let i=0;i<37;i++){let d=rand();rock(g,0xd1f8f9,k*w*(.37+d*.72)+r(-.5,.5),r(-.12,.046),l*(.25-d*1.36),r(.13,.61),.128,r(.42,1.25),mist)}
 let a=g.rotation.y
 animate(g,t=>{g.position.y=y+.061*sin(t*1.38+z);g.rotation.z=.027*cos(t*1.36+x);g.position.x=x+sin(t*.141+x)*2.06})
 return g
}
function fauna(p,x,y,z,s=1,c=0x594538,long=0){
 let h=.98*s
 add(p,'e',c,x,y+h,z,s*.35,s*.36,s*.73)
 for(let k of [-1,1])for(let l of [-1,1]){let d=k*s*.19,b=l*s*.44;rod(p,ink,[x+d,y+s*.8,z+b],[x+d,y+.02,z+b+k*.14],s*.062)}
 rod(p,c,[x,y+h,z+.37*s],[x,y+s*(1.38+long),z+.83*s],s*.15)
 add(p,'e',c,x,y+s*(1.39+long),z+.87*s,.18*s,.21*s,.33*s)
 for(let k of [-1,1])rod(p,ink,[x,y+s*(1.51+long),z+.78*s],[x+k*.26*s,y+s*(1.72+long),z+.76*s],.041*s)
}
function falls(p,x,y,z,w,h,up=false){
 let g=group(p,x,y,z);if(up)g.rotation.z=PI
 for(let i=0;i<37;i++){let dx=r(-w,w),c=pick([0xbef2f5,0xb5e1f0,0x73b8cf,white]);rod(g,c,[dx,h,0],[dx*1.41,0,4+rand()*7],r(.12,.59),i%2?mist:'base')}
 let spray=group(g)
 for(let i=0;i<420;i++){let u=rand();rock(spray,0xd2f4f5,r(-w,w)*(1.55-u*.57),u*h,r(-2,8)+4*(1-u),r(.1,.42),r(.3,.94),r(.17,.49),mist)}
 animate(spray,t=>spray.position.y=-mod(t*11,3.2))
}
function landmarks(){
 let p=faces[0]
 pagoda(p,-93,3.5,2890)
 for(let j=0;j<28;j++)box(p,0xb8aca3,-93,3.6+j*.163,2941-j*.8,10,.205,1)
 for(let x of [-54,-42]){cyl(p,red,x,6,3138,.61,13,.61);cyl(p,ink,x,.62,3138,.68,1.5,.68)}
 box(p,red,-48,10,3138,20,.76,.83);box(p,ink,-48,13,3138,23,.9,1.23)
 for(let i=0;i<9;i++)for(let j=0;j<7;j++){let x=39+i*28,z=2750+j*42;box(p,0x4e7047,x,4,z,27,.42,40);box(p,0x639289,x,4.29,z,25,.22,38,water)}
 let eg=group(p,-23,.05,3186)
 egg(eg,white,0,.53,0,.13,.16,.294);rod(eg,cream,[0,.64,.14],[0,1.014,.21],.044);egg(eg,white,0,1.03,.215,.076,.069,.098);rod(eg,gold,[0,1.01,.27],[0,.99,.49],.021)
 for(let k of [-1,1])rod(eg,ink,[.048*k,.49,0],[.049*k,-.05,.047*k],.011)
 p=faces[1]
 for(let [x,z,w,h] of [[-234,2624,230,139],[35,2745,215,136],[245,2850,103,65],[166,2970,39,23],[219,2970,41,25],[270,2970,37,22]]){
 pyramid(p,0xe2ad67,x,3.4,z,w,h)
 if(x===35)pyramid(p,cream,x,3.4+h*.73,z,w*.275,h*.276)
 for(let j=0;j<48;j++){let a=j/48*(h-3);box(p,0xc79355,x,3.4+a,z,w*(1-a/h)+.53,.48,w*(1-a/h)+.53)}
 }
 let sph=group(p,-67,3.4,2950);egg(sph,0xcd8f46,0,5,0,9,6,27);egg(sph,0xe0ae62,0,14,20,6,6,5);box(sph,0xdea662,0,13,20,17,8,7)
 for(let s of [-1,1])box(sph,0xd99d54,6*s,1.5,25,5,3,24)
 let sail=boat(p,0,3190,5.5,20,cream,'sail');person(sail,2.05,1.29,1,1.03,0xfda039);rod(sail,bark,[1.51,1.44,1],[2.67,3.98,-1],.054);person(sail,1.79,1.31,-1.4,.79,white)
 p=faces[2]
 for(let j=0;j<90;j++){let h=r(43,60);cyl(p,0x36404a,(j-45)*1.82,h*.5,3037+4*sin(j*.7),1.86,h,2.65)}
 falls(p,0,0,3055,7,60)
 for(let j=0;j<70;j++){let x=r(-200,230);rock(p,0x95d5ea,x,r(6,31),r(2460,2710),r(17,47),r(18,63),r(60,144),iron)}
 let jet=group(p,107,3.4,2996);cone(jet,0xc4f1f6,0,32,0,5,64,5);animate(jet,t=>jet.scale.y=.05+ss(31,33,mod(t,37))*(1-ss(33,36,mod(t,37))))
 p=faces[3]
 peak(p,-222,0,2670,190,346,0x6b746a);peak(p,238,0,2827,121,279,0x636664)
 let statue=group(p,-197,345,2670)
 box(statue,cream,0,3,0,10,8,10);cone(statue,white,0,22,0,6.28,33,5.2);box(statue,white,0,28,0,6,10,5)
 box(statue,white,0,30,0,30,3,3);egg(statue,white,0,36,0,2,2.6,2)
 for(let j of [-1,1])rod(p,ink,[-201,345,2670+j*2],[252,280,2827+j*2],.41)
 let cabin=group(p);box(cabin,red,0,-4,0,6,3,5);box(cabin,ink,0,-2,0,6,1.91,5);box(cabin,white,0,-.85,0,6,.46,5)
 animate(cabin,t=>{let u=(1+sin(.13*t))*.5;cabin.position.set(-201+453*u,345-65*u,2670+157*u)})
 box(p,0xffcfab,21,24,3015,34,45,29,town)
 for(let i=-10;i<=10;i++)rod(p,ink,[21+i,46.5,3015],[21+i,50,3015],.034)
 for(let j=0;j<9;j++)rod(p,ink,[11,46.5+j*.43,3015],[31,46.5+j*.43,3015],.034)
 let ball=group(p);egg(ball,0xfbb119,0,0,0,.22,.22,.22);animate(ball,t=>ball.position.set(21+sin(t),47+abs(sin(t*2))*2,3015+6*abs(sin((t-39.18)*2))))
 p=faces[4]
 for(let j=0;j<9;j++){let x=sign()*r(95,450),z=r(2470,2910),w=r(42,105),h=r(65,236);for(let k=0;k<14;k++){let u=k/14;frustum(p,pick([0xb85530,0xa44025,0xe2894d,0xc86a3f]),x,3.4+u*h,z,w*(1-u*.71),w*(.89-u*.67),h/14,10,stone)}}
 frustum(p,0xae6a49,38,3.4,2970,7,5,21,18,stone);cyl(p,bark,38,24,2970,5.88,1.22,5.88)
 for(let i=0;i<8;i++){let x=2-3*i,z=3031-2*i;fauna(p,x,3.4,z,1.12);box(p,bark,x,4.9,z,.99,.5,.75)}
 p=faces[5];taj(p,0,3.4,2770)
 for(let k of [-1,1]){box(p,0xc54d2e,110*k,15,2770,43,23,48);egg(p,cream,k*110,29,2770,13,12,13);for(let j=0;j<17;j++)cone(p,0x214e32,k*17,9,2844+j*11.6,2.3,12,2.3)}
 box(p,cream,0,3.62,2947,18,.4,201);box(p,0x237c91,0,3.9,2947,15,.2,199,water)
 for(let j=0;j<13;j++)for(let k=0;k<30;k++)egg(p,k%3?0xff8e08:gold,(j-6)*.46,6.66-k*.078+.3*sin(k*.21+j),3025,.078,.085,.083)
 p=faces[6];bridge(p,-84,2782);peak(p,-397,0,1794,334,243,0xb24525)
 let opera=group(p,4,0,3001);box(opera,0xa68262,0,6,0,146,12,182)
 for(let k=0;k<2;k++)for(let j=0;j<4;j++){
 let g=group(opera,32*(k*2-1),12,(j-1.5)*38),h=[33,53,45,27][j]-(k?5:0)
 for(let m of [-1,1])grid(g,18,24,(u,v)=>{let width=29*(sin(PI*v)**.56)*(.24+.76*u)
 return [width*m,v*h*(.48+.52*u),u*57+v*18-33-19*sin(PI*v),u>.92?0xe5daca:0xfff9e4]},white,iron)
 for(let l=0;l<9;l++){let a=(l-4)*5;rod(g,0x68483d,[a,0,26],[0,h*.89,40],.67)}
 }
 boat(p,0,3192,8,33,0x2a7659)
 p=faces[7]
 let flock=group(p)
 for(let j=0;j<2700;j++){let z=r(1850,3070),x=81*sin(z*.017)+r(-28,28)+pick([0,0,0,-107,152]);let y=Ht(7,x,z)
 add(flock,'p',j%7===0?cream:0x342729,x,y+.93,z,.47,.62,1.26)}
 animate(flock,t=>flock.position.z=5*sin(t*.27))
 for(let j=0;j<38;j++)fauna(p,r(-13,18),3.38,r(3040,3066),r(.64,1.16))
 for(let k=0;k<4;k++)fauna(p,31+k*4,3.45,3010,1.69,0xdd9c4e,1.42)
 let balloon=group(p,-92,72,3031)
 grid(balloon,48,32,(u,v)=>{let w=14*sin(v*PI)**.62*(.73+.49*v);return[w*cos(u*TAU),v*34,w*sin(u*TAU),[red,gold,cream,0x27667f][floor(u*16)%4]]},red)
 box(balloon,bark,0,-4,0,3,2,3);cone(balloon,gold,0,-1,0,.33,3,.33,lit);for(let k of [-1,1])rod(balloon,ink,[k*1.5,-4,0],[k*6,3,0],.062)
 animate(balloon,t=>balloon.position.y=69+9*sin(.28*t))
}
landmarks()

function reverse(){
 let p=faces[8]
 tower(p,-112,2992)
 for(let k=0;k<5;k++){let x=-171+29*cos(TAU*k/5),z=2931+29*sin(TAU*k/5)
 box(p,cream,x,16,z,35,29,35,town);egg(p,0x799896,x,32,z,13,14,13,iron);cone(p,gold,x,47,z,.72,6,.72)}
 let canal=(z)=>177+78*sin((z-2750)*.012)
 for(let i=0;i<100;i++){
 let z=2410+i*6.7,x=canal(z)
 box(p,0x147764,x,4.46,z,54,.32,7.2,water)
 for(let k of [-1,1]){
 box(p,0xcba98d,x+29*k,4.05,z,5,1.62,7.7)
 for(let m=0;m<3;m++)cyl(p,bark,x+26*k,4.25,z+m*1.6,.217,4.2,.217)
 if(i%3===0){let h=r(11,24),c=pick([0xffddac,0xe5925b,0xf5bb84]);box(p,c,x+k*42,4+h*.5,z,21,h,18,town);pyramid(p,0xb24b29,x+k*42,4+h,z,23,4,20)}
 }}
 let b=group(p,canal(2900),4.5,2900)
 for(let j=-24;j<=24;j++){let h=9-.013*j*j;box(b,cream,j,h,0,1.04,2.5,22);for(let k of [-1,1]){box(b,cream,j,h+2.1,10*k,1.02,2,.58);if(abs(j)>4)box(b,0xb77148,j,h+3.7,7*k,1.07,5,6,town)}}
 for(let k=0;k<11;k++){let g=boat(p,r(-405,410),r(3120,3350),3.43,18,cream);g.rotation.y=r(-1.21,1.21)}
 p=faces[9];let trawler=boat(p,0,3190,6.2,21,0xac3e24);person(trawler,1.4,1.4,7,1,0xe78f21)
 for(let k of [-1,1]){add(trawler,'t',ink,k*3.18,1.37,2,.73,.73,.84,'base',[0,PI/2,0]);peak(p,k*281,0,2690,236,450,0x46555b)}
 for(let j=0;j<19;j++){let x=-179+j*18,z=3107+11*sin(j*.7)
 for(let k of [-1,1])for(let l of [-1,1])cyl(p,bark,x+5*k,1,z+6*l,.27,6,.27)
 box(p,red,x,7,z,12,8,15,town);pyramid(p,0x2c3337,x,11,z,15,5,17)}
 frustum(p,white,-114,4,3020,5,3.1,29);cyl(p,red,-114,32,3020,3.6,3.3,3.6);egg(p,gold,-114,36,3020,2,3,2,lit);cone(p,ink,-114,40,3020,4,3,4)
 p=faces[10];pagoda(p,-66,3.41,2936,11)
 for(let j=0;j<48;j++){let z=2970-11*j,h=4+j*1.63
 for(let k=-13;k<=13;k++){let x=k*22,f=z+15*sin(k*.42)+11*sin(j*.29+k*.64)
 box(p,pick([0x799647,0x9aa74b,0x497133,0xb5a847]),x,h*.5,f,22.28,h,23)
 box(p,j%3===0?0x2e8790:0x849a46,x,h+.115,f,21.67,.24,10.1,j%3===0?water:'base')
 }}
 box(p,0x21848c,0,3.7,3036,5,.45,68,water);for(let k of [-1,1])box(p,bark,k*2.4,4.76,3034,.37,2.8,.41)
 let gate=group(p);box(gate,bark,0,0,0,4.58,.98,.14);animate(gate,t=>gate.position.set(0,4.31+ss(165,168,mod(t,178)),3034))
 for(let j=0;j<12;j++){let x=r(-2,2),z=r(3041,3060);egg(p,cream,x,4,z,.17,.12,.236);egg(p,cream,x,4.15,z+.17,.111,.102,.103)}
 p=faces[11]
 let hk=group(p,-87,3.41,2796)
 for(let l=0;l<4;l++){let q=group(hk);q.rotation.y=l*PI/2;let h=305-l*43
 box(q,0x3b657a,15,h/2,15,30,h,30,iron)
 for(let j=0;j<5;j++)for(let k of [-1,1])rod(q,cream,[k<0?0:30,h*j/5,30.29],[k<0?30:0,h*(j+1)/5,30.29],.98,iron)}
 for(let j of [-1,1])rod(hk,white,[j*6,301,0],[j*6,367,0],.58)
 frustum(p,0x678896,97,3.41,2756,34,30,307,8,town);cone(p,0xcc9c52,97,332,2756,32,54,32,iron);cyl(p,cream,97,358,2756,.65,39,.65)
 for(let j=0;j<14;j++)for(let k of [-1,1]){
 let x=k*41,z=3020-j*35,h=r(48,153)
 box(p,pick([0x407f87,0x789e9e,0xd4aaa4]),x,h*.5+3,z,32,h,31,town)
 for(let m=0;m<floor(h/4);m++){box(p,steel,k*24.64,4+m*4,z,2,.31,31);if(m<4)box(p,pick([0xff4a26,0x58eeff,gold]),k*22.71,6+m*3,z,1,1.5,14,lit)}
 }
 box(p,ink,0,3.63,2930,39,.31,259,iron)
 let tram=group(p);box(tram,0x128760,0,2.41,0,3.12,4.52,10.2);box(tram,cream,0,5,0,3.2,.43,10.4)
 for(let k of [1.59,3.83])box(tram,0xffcf74,0,k,0,3.17,.91,10.28,lit)
 for(let j=0;j<6;j++)box(tram,ink,0,2.6,j*1.8-4.6,3.21,4,.083)
 animate(tram,t=>tram.position.set(0,3.96,2987+39*sin((t-159)*.21)))
 boat(p,0,3207,9,40,0x00805b)
 p=faces[12];peak(p,-83,0,2670,190,357,0x506744)
 for(let j=0;j<32;j++){let z=3044-j*7,h=5+j*2.01,w=112+26*sin(j*.48)
 box(p,0x68614d,0,h*.5,z,w*2,h,7,stone);box(p,0x93a951,0,h,z,w*2,.53,6.55)
 if(j%3===0)for(let k=0;k<6;k++){let x=-79+k*31+rand()*4
 for(let l of [-1,1]){box(p,0x999380,x+6*l,h+1.69,z,1,3.39,12,stone);box(p,0xaca38b,x,h+1.69,z+5*l,12,3.39,1,stone)}}}
 fauna(p,18,6,3041,1.2,cream,.51)
 p=faces[13];taj(p,0,3.41,2786,true)
 for(let k of [-1,1]){let g=boat(p,k*5.42,3190,3.6,12,k>0?red:gold,'open')
 for(let l of [-1,1])for(let m of [-1,1])box(g,red,l*1.49,2,m*3.4,.13,2.4,.13)
 for(let n=-7;n<=7;n++)box(g,[red,gold,0x258c80][(n+9)%3],0,3.16,n*.53,3.5,.2,.54)
 add(g,'t',gold,0,3,4.96,1.69,1.76,2);person(g,0,.93,-4.55,1,cream)}
 p=faces[14];eiffel(p,-126,2740)
 for(let k of [-1,1])rod(p,ink,[k*47,15,2960],[k*660,15,2960],1.42)
 for(let j=-14;j<=14;j++)box(p,steel,j*44,8,2960,4,16,7)
 box(p,0x313d42,0,15,2960,1200,2,11)
 p=faces[15];bridge(p,15,2780,true)
 for(let j=0;j<5;j++){let g=group(p)
 egg(g,0x121d29,0,0,0,.87,.93,3.4);egg(g,white,0,-.43,1,.84,.61,2.21);cone(g,0x101e28,0,1,0,.42,1.72,.56)
 for(let k of [-1,1]){egg(g,white,k*.69,.32,1.35,.163,.174,.447);egg(g,ink,k*.51,.06,-3.21,.8,.12,.42)}
 g.scale.setScalar(j===0?.66:1)
 animate(g,t=>g.position.set(j*4-4,.61*sin(1.84*t-j)-.25,3190+12*sin(.33*(t-127)+j)))}
 let plane=group(p)
 egg(plane,cream,0,0,0,1.29,1.44,6.5);box(plane,red,0,1.16,0,18,.27,2.83);box(plane,red,0,1,-5.2,.31,3.2,2.76)
 for(let k of [-1,1]){egg(plane,steel,k*1.9,-2.36,0,.44,.42,4.31);rod(plane,steel,[0,0,0],[k*1.9,-2.36,0],.091)}
 animate(plane,t=>plane.position.set(-19,2.84+18*ss(125,129,mod(t,145)),3200+124*sin((t-127)*.21)))
}
reverse()
function chambers(){
 for(let i=0;i<8;i++){
 let p=sections[i]
 switch(i){
 case 0:for(let j=0;j<23;j++)add(p,'t',bark,0,-22,-31-j*2,12,6,13,'base',[0,0,.32]);break
 case 1:for(let k of [-1,1]){
 let g=boat(p,0,-6,6.7,39,k>0?bark:red,'open',-4*k);g.rotation.y=PI/2
 if(k<0)g.rotation.x=PI
 for(let j=0;j<28;j++)box(g,0xc58555,0,1,j*1.21-16,4.2,.15,.25)}
 box(p,0x8accfc,0,0,-28,175,.13,98,water);break
 case 2:for(let j=0;j<69;j++){let x=r(-47,47),y=r(-31,38),z=r(-36,10),s=r(.76,5.8);egg(p,0x57cce9,x,y,z,s,s*.86,s,water);egg(p,white,x-s*.48,y+s*.51,z+s*.59,s*.16,s*.09,s*.11,lit)}break
 case 3:for(let k of [-1,1])rod(p,steel,[k*6,-60,0],[k*6,60,0],.36)
 let lift=group(p);box(lift,0x5eabc1,0,0,0,11,8,9,glass);for(let k of [-1,1])box(lift,gold,0,k*4,0,12,.6,9.2);person(lift,0,-3.7,3)
 animate(lift,t=>{lift.position.y=29*sin((t-42)*.24);lift.rotation.x=PI*.5*(1+sin((t-42)*.24))});hubs.push(lift)
 let ball=group(p);egg(ball,red,0,0,0,.37,.37,.37);animate(ball,t=>ball.position.set(12*sin(t*2),4*sin(2*t+.3),9));break
 case 4:for(let k of [-1,1])falls(p,0,0,-7,5,59,k<0)
 for(let j=0;j<11;j++)add(p,'t',new T.Color().setHSL(j/13,.83,.69),0,0,-8,14+j*.26,14+j*.26,1,mist);break
 case 5:for(let k of [-1,1])for(let j=0;j<32;j++)box(p,0xc4905e,k*(j+14),j*.76-24,-28,1,2,63,stone)
 let cloud=group(p);for(let j=0;j<6700;j++){let x=r(-39,39),y=r(-19,28),z=r(-27,3);for(let k of [-1,1])rock(cloud,j%4?0xff7a0a:0x53291c,x+.13*k,y,z,.161,.235,.041,'base',[0,k*rand(),r(-1,1)])}
 animate(cloud,t=>{cloud.rotation.y=.25*sin(t);cloud.position.y=6*sin(t*.64)});break
 case 6:for(let j=-19;j<=19;j++){rod(p,j%4?0xffcc7d:ink,[j*3,-58,-5],[j*1.57,59,-12],.14,iron);egg(p,white,j*2.5,3*cos(j),-7,.259,.42,.29,glass)}break
 case 7:for(let j=0;j<87;j++){let x=r(-53,53),z=r(-17,2);fauna(p,x,4.7,z,1.04);egg(p,0xdf9772,x,-4,z,.49,.15,.14,iron)}
 box(p,0x577d87,0,4,-16,174,.51,44,glass);box(p,0x28748b,0,-3.7,-16,174,.75,44,water);break
 }
 }
}
chambers()
