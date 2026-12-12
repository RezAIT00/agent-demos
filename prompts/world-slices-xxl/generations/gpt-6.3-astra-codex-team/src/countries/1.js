;(()=>{
// The last field before the desert. The channel runs diagonally across the wedge.
const S=Math.sin,C=Math.cos,dx=x=>x+420,
 bend=x=>2918-.396*dx(x)+25*S(dx(x)*.008)*ss(185,510,abs(dx(x)))+6*S(dx(x)*.025)*ss(150,405,abs(dx(x))),
 bank=x=>bend(x)+(ss(17,37,abs(x+284)))*(2.2*S(x*.079)+2.35*S(x*.173)+.47*S(x*.674)+.47*S(x*1.2)),
 width=x=>165+23*S(x*.016)+10*C(x*.051)+19*S(x*.003),
 ok=(x,z,f=12)=>abs(x)<.4141*z-f&&x*x+z*z<(3600-f)**2&&z>500+f,
 canal=x=>54+6*S(.018*x)+.5*S(.074*x),
 giza=[[190,1543,34,230.35,138.9,146.59],[338,1880,45,215.25,136.4,143.5],[479,2185,39,104.2,61,65.2]],
 VX=-123,VZ=2741,fy=2.05,
 village=(x,z)=>max(abs(x-VX)-61,abs(z-VZ)-30),
 greens=[0x758431,0x998843,0xb6a858,0x837545,0x657336,0x3e642d,0x5b792f,0x8e9e38,0x8e602d],
 gradient=(a,b,f)=>new T.Color(a).lerp(new T.Color(b),cl(f)),
 sand=[0xd0a369,0xdbaf78,0xf1cb8d,0xe2bb85,0xc39357,0xd4a579],
 plasters=[0xc79861,0xead29b,0xad6235,0xcf8955,0xf2dbaf,0xcf8e66,0xe5ad68,0x9f5737],
 spice=[0xd86115,0x802a17,0xfbb12a,0xb33318,0x6d6d31,0xc18943,0xd1933c],
 colors=[0xab3627,0x275477,0x079893,0xf7c762,0xf1e3c0,0xfff4df,0x752d22,0x5980a4],
 dark=0x39201a,rope=0xba8c50,linen=0xfff4da,teal=0x116664
function height(x,z){
 let b=bank(x),s=b-z,w=width(x),d=max(s,-s-w)
 if(d<0)return max(-14,.27*d-.022*d*d)
 let n=noise(x*.043,z*.064),f=noise(.011*x,.012*z),a=noise(.023*x,.013*z)
 let h=.21*d*(1-ss(1,9,d)) + (1.2+.46*n+.53*f+.19*S(x*.07+z*.03))*ss(1,9,d)+.47*ss(16,65,d)
 if(s>0){
   let bar=207+36*S(x*.013)+44*S(z*.007)+65*f
   let esc=ss(bar-72,bar+14,d),des=ss(bar+15,bar+267,d)
   let ripple=pow(.5+.49*S(z*.059+x*.032+2*S(x*.011)+f*5),1.8)
   h+=esc*(22+13*f+4*a+3*n+2.3*S(x*.047+z*.03)-18.7*ss(851,234,d))+des*((.3+ss(1900,1010,z))*((ripple-.42)*14+24*a+23*f-16))
   h+=ss(1400,650,z)*(54*noise(x*.007,z*.004)+26*a+7*n+6*S(z*.046+x*.011))
   for(let [i,j,y,w] of giza){
     let edge=max(abs(x-i),abs(z-j))-w*.64
     if(edge<92)h=mix(h,y+.06*n,ss(92,0,edge))
   }
   if(abs(x-212)<54&&abs(z-1730)<53)h=mix(h,35.2,ss(52,36,Math.hypot(x-212,z-1730)))
   if(abs(x-175)<60&&abs(z-2150)<80)h=mix(h,17.6+7*ss(0,6,max(abs(x-175)-18,abs(z-2150)-47)),ss(46,23,max(abs(x-175),abs(z-2150)-28)))
   h-=2.93*ss(4.4,1.55,abs(d-canal(x)))*ss(-65,-260,x)
   h=mix(h,fy,ss(8,0,village(x,z)))
 }else h+=ss(72,470,d)*(21*f+14*a+6*S(x*.013)+5*n+3*S(z*.044+x*.036))
 return h
}
function color(x,z,h){
 let s=bank(x)-z,d=max(s,-s-width(x)),q=noise(x*.057,z*.042),f=noise(x*.007,z*.011),n=noise(x*.017,z*.026)
 if(d<0)return gradient(0x81744f,0x164955,-d*.074)
 if(d<7)return gradient(0x534233,0x787039,.7*q+.26*ss(0,6,d))
 if(village(x,z)<3)return gradient(0xca975f,0xf3cc88,q)
 if(s>0&&d<164+f*58&&h<5){
   if(abs(d-canal(x))<4)return 0x746138
   return greens[floor(hash(floor(x*.026),floor(d*.035))*greens.length)]
 }
 if(s<0&&d<72)return gradient(0x486038,0xa48e49,q)
 return gradient(0xbe844a,0xffd594,.23+.24*f+.41*n+.15*q+.1*S(x*.047+z*.033))
}
const cut=(x,z)=>x>-566&&x<88&&abs(z-bend(x)+24)<47
// A leaf has a folded midrib and two combs of hanging pinnae. Simplify to a ridged ribbon for distant palms.
function forms(){
 let blade=(fine)=>{
   let v=[],idx=[],cs=[],put=(x,y,z,c)=>{v.push(x,y,z);cs.push(c,c,c);return v.length/3-1}
   let N=fine?29:7
   for(let j=0;j<=N;j++){
     let t=j/N,y=3.2*t-4.18*t*t,w=.58*pow(max(0,S(t*PI)),.64),u=t*4
     let a=put(-w*.58,y-.14*w,u,.75),b=put(0,y,u,.96),c=put(w*.58,y-.14*w,u,.63)
     if(j)idx.push(a-3,a,b,b,a-2,a-3,b-3,b,c,c,c-3,b-3)
     if(fine&&j>1&&j<N)for(let k of [-1,1]){
       let p=put(0,y,u,.61),o=put(k*w*r(.83,1.13),y-r(.17,.4),u+.37,r(.71,1.1)),l=put(.05*k,y+.04,u+.18,.77)
       idx.push(p,o,l)
     }
   }
   return geo(v,idx,cs)
 }
 geos.egSmall=new T.TorusGeometry(1,.07,5,14);geos.egFrond=blade(false);geos.egFringe=blade(true)
 let v=[],idx=[],cs=[]
 for(let j=0;j<13;j++){
   let a=r(0,TAU),x=r(-.32,.32),z=r(-.32,.32),h=r(.42,1),p=v.length/3
   v.push(x-.055,z*.04,z,x+.055,0,z,x+.19*S(a),h*.7,z+.18*C(a),x+.38*S(a),h,z+.35*C(a))
   idx.push(p,p+1,p+2,p+1,p+3,p+2);cs.push(.31,.31,.31,.47,.5,.41,.95,.95,.8,1.1,1.2,.89)
 }
 geos.egReed=geo(v,idx,cs)
}
function palm(p,x,z,h,fine=false){
 let y=height(x,z),lx=r(-.19,.19)*h,lz=r(-.11,.11)*h,t=r(.2,.32),k=fine?4:2
 let trunk=u=>[x+lx*u*u,y+(h+.5)*u-.5,z+lz*u*u]
 for(let j=0;j<k;j++)rod(p,j%2?0x784827:0x593b26,trunk(j/k),trunk((j+1)/k),t*(1-j/k*.19),'wood',fine?'c':'l')
 if(fine)for(let i=.07;i<1;i+=.21/h)rod(p,pick([0x855938,0x593924,0x724c31]),trunk(i),trunk(i+.094/h),t*(1.06-i*.14),'wood','c')
 let [a,b,c]=trunk(1),n=fine?22:13,scale=r(.7,1.06)*min(1,h*.136)
 add(p,'e',0x654827,a,b-.3,c,.51,.83,.51)
 for(let j=0;j<n;j++){
   let g=j/n,yaw=j*2.399+r(-.26,.26),m=scale*r(.76,1.08)
   add(p,fine?'egFringe':'egFrond',g<.15?pick([0x6f6c22,0x736328,0x546128]):pick([0x3b692b,0x5c822c,0x748828,0x275927,0x4e7b2e,0x859031]),a,b,c,m,m,m,'leaf',[(.53-1.21*g)+r(-.11,.09),yaw,r(-.1,.1),'YXZ'])
 }
 if(fine)for(let j=0;j<5;j++)add(p,'e',j%2?0x924522:0xc9812f,a+.62*S(j*2),b-.63,c+.62*C(j*2),.18,.56,.17,'base',[.14,j,.19])
}
function farms(p){
 forms()
 grid(p,555,112,(u,v)=>{let x=mix(-589,110,u),z=bend(x)+40-127*v,y=height(x,z)
   let a=bank(x)-z,shade=.41*ss(2,8,a)*ss(29,13,a)*(.34+.66*noise(x*.067,z*.095))
   return [x,y+.008,z,new T.Color(color(x,z,y)).multiplyScalar(1-shade)]},0,'terrain')
 // Long furrows, bunds and crossings follow the alluvial fan.
 for(let x=-1120;x<975;){
   let w=r(23,60)
   for(let d=12;d<168;){
     let h=r(15,38),c=pick(greens),xm=x+w/2,zm=bend(xm)-d-h/2
     if(ok(x,zm-30,67)&&ok(x+w,zm-30,67)&&village(xm,zm)>35){
       let near=x>-550&&x<45
       for(let j=0;j<(near?14:4);j++){
         let f=(j+.4)/(near?14:4),a=x+f*w,z=bend(a)-d-.6,z1=z-h+1
         if(abs(z1-bend(a)+canal(a))<5||abs(z-bend(a)+canal(a))<5||height(a,z1)>5)continue
         rod(p,j===0?0xab8853:c,[a,height(a,z)+.065,z],[a,height(a,z1)+.1,z1],j===0?.34:near?.58:1.29,'leaf')
       }
     }
     d+=h
   }
   x+=w
 }
 for(let i=0;i<830;i++){
   let x=r(-1190,973),d=rand()<.18?-width(x)-r(6,65):pick([r(5,24),r(28,177),r(42,65)]),z=bank(x)-d
   if(!ok(x,z)||village(x,z)<6||abs(x+284)<14&&d<21||x<-231&&x>-375&&d<20||height(x,z)<.72)continue
   if(x>-462&&x<-300&&d<82&&rand()<.84)continue
   if(rand()<.8)palm(p,x,z,r(6.5,14.8),x>-497&&x<-215&&d>0&&d<79)
   else{
     rod(p,dark,[x,height(x,z)-.3,z],[x,height(x,z)+4,z],.24,'wood')
     for(let j=0;j<13;j++)rock(p,pick([0x4d7424,0x245525,0x466f24,0x66822d]),x+r(-2,2),height(x,z)+r(3,5.5),z+r(-2,2),r(1,2.5),r(1,2.2),r(1,2.45),'leaf')
   }
 }
 for(let [x,d,h] of [[-405,8,12.7],[-395,21,8],[-389,24,10.4],[-363,7,11.8],[-335,15,8],[-321,18,9],[-307,17,13],[-257,8,9],[-247,12,8],[-241,10,12],[-214,18,14],[-203,5,8]])palm(p,x,bank(x)-d,h,true)
 for(let i=0;i<1750;i++){
   let x=r(-1170,995),d=r(-1,11),z=bank(x)-d
   if(!ok(x,z)||abs(x+284)<10||noise(x*.044,z*.113)<.48)continue
   let c=pick([0x71802b,0x909830,0xb3a23a,0xd0b641,0x516321])
   for(let j=0;j<3;j++){
     let a=x+r(-2,2),b=z+r(-.6,.6),h=r(.55,1.5)
     add(p,'egReed',c,a,height(a,b)-.23,b,h*1.72,h,h*1.72,'leaf',[0,r(-3,3),0])
   }
 }
 let q=local(p,-317,0,2884,530)
 for(let i=0;i<6250;i++){
   let x=r(-500,-169),d=r(-.64,16),z=bank(x)-d
   if(abs(x+284)<6&&d<6)continue
   let j=noise(x*.31,z*.52),h=(.19+1.05*j)*r(.63,1)
   if(j>.58)add(q,'egReed',pick([0xa1b536,0xcaba4c,0xb9a432,0x6d881f,0x5b7520]),x+317,height(x,z)-.072,z-2884,h,h,h,'leaf',[0,r(-3,3),0])
   else rock(q,pick([0x675039,0x704b33,0x78604e,0x876440]),x+317,height(x,z),z-2884,h*.34,h*.16,h*.4)
 }
 // Terraced ledges and detached boulders below the desert rim.
 for(let i=0;i<765;i++){
   let x=r(-980,930),z=bend(x)-r(151,344),y=height(x,z)
   if(y<7||!ok(x,z,25)||giza.some(([a,b,h,w])=>max(abs(x-a),abs(z-b))<w*.72)||abs(x-175)<60&&abs(z-2150)<80)continue
   let t=r(2.4,9.3)
   rock(p,pick(sand),x,y-t*.45,z,t*1.26,t*.48,t,'sand',[r(-.17,.13),r(-.35,.38),0])
 }
}
function plateau(p){
 // The unfinished crowns stop below the extrapolated geometric apex.
 function pyramid(x,z,y,w,H,peak,id){
   let n=id===0?203:id===1?193:id===2?89:27,dy=H/n,cap=id===1,near=local(p,x,y,z,520)
   for(let j=0;j<n;j++){
     let b=w*(1-j*dy/peak),c=cap&&j>=n*.788?0xffefc7:id===2&&j<16?pick([0xac7658,0xaa7254,0xc49069]):pick([0xe3b982,0xe3b679,0xeac58c,0xe0b47e,0xd6aa75,0xe6c084])
     if(j===0){
       for(let side=0;side<4;side++){
         let angle=side*PI/2,co=C(angle),si=S(angle)
         grid(p,16,n,(u,v,I,J)=>{
           let width=w*(1-v*H/peak),across=width*(u-.5),out=width*.5
           let base=cap&&v>.787?0xffefd4:id===2&&v<.19?0xb68165:0xe5b982
           let tint=.76+.23*hash(J,11)+.12*hash(I,J)
           return [x+co*across+si*out,y+H*v,z-si*across+co*out,new T.Color(base).multiplyScalar(tint)]
         },0,'sand')
       }
       box(p,c,x,y+H-.2,z,w*(1-H/peak),.4,w*(1-H/peak),'sand')
     }
     if(id>2)continue
     if(j<14||j%7===1||abs(j/n-.789)<.015)for(let k of [-1,1]){
       for(let a=-b/2;a<b/2-1.3;){
         let l=min(r(1.12,3.44),b/2-a),t=b*.5+r(-.17,.08)-.2-.28*ss(6,17,j),tone=gradient(c,pick(sand),.42)
         if(cap&&j/n>.78&&rand()<.47)tone=new T.Color(0xf9dfb5)
         if(j<5||rand()<.27){
           box(near,tone,a+l*.5,j*dy+.48*dy,k*t,l-.033,dy*r(.81,1.04),.55,'sand')
           box(near,tone,k*t,j*dy+.48*dy,a+l*.5,.55,dy*r(.84,1.03),l-.037,'sand')
         }
         a+=l
       }
     }
   }
   if(cap)for(let k of [-1,1])for(let j=0;j<33;j++)box(p,pick([0xe9c591,0xf5ddaa,0xfce7bf]),x+(j-16)*1.5,y+107+r(-1.5,1.1),z+k*26,1.55,r(1.1,4.4),1,'sand')
   if(id===0){
     box(p,0x332114,x+7,y+16.1,z-w/2+11.8,2.1,2.3,1.5)
     for(let k of [-1,1])for(let j=0;j<3;j++)box(p,0xeec585,x+2.2*k+7,y+19.1+.85*j,z-w/2+14+j*.63,5.5,.82,2.2,'sand',[0,0,-.52*k])
   }
 }
 for(let i=0;i<3;i++)pyramid(...giza[i],i)
 for(let [i,j,w] of [[24,1433,45],[24,1496,47],[24,1559,45],[552,2285,43],[497,2285,34],[452,2285,32],[239,2040,23]]){
   let y=height(i,j)
   box(p,0xd9a86c,i,y-3.1,j,w+1,6.3,w+1,'sand')
   pyramid(i,j,y,w,w*.51,w*.61,3)
 }
 // Weathered paved spines and broken side rails run down to the plain.
 for(let [x,z,X,Z] of [[110,1662,-144,2104],[253,1990,139,2205],[419,2210,183,2388]]){
   let t=atan2(X-x,Z-z),D=Math.hypot(X-x,Z-z),n=Math.ceil(D/3)
   for(let j=0;j<n;j++){
     let a=mix(x,X,j/n),b=mix(z,Z,j/n),y=height(a,b)
     box(p,pick(sand),a,y-1.55,b,10.4,4,D/n+.22,'sand',[0,t,0])
     for(let k of [-1,1])if(rand()<.81)box(p,pick(sand),a+4.7*k*C(t),y+.79,b-4.7*k*S(t),.91,r(.71,2.84),3,'sand',[0,t,0])
   }
 }
 for(let [x,z,n,m] of [[-49,1575,4,12],[330,1460,7,6],[363,2059,4,6],[49,1871,8,5],[193,2250,6,3]]){
   for(let i=0;i<n;i++)for(let j=0;j<m;j++){
     let a=x+i*17,b=z+j*23
     if(rand()<.21)continue
     let y=height(a,b),h=r(1.3,4.7),w=r(11,14)
     box(p,pick(sand),a,y+h/2-1.5,b,w,h+2.2,18,'sand')
     for(let k of [-1,1]){
       box(p,pick(sand),a+k*w*.44,y+h-.42,b,1.4,1,18,'sand')
       box(p,pick(sand),a,y+h-.44,b+k*8.4,w,1.15,1.2,'sand')
     }
     box(p,0x5e3f2b,a+1,y+h-.29,b,2,.15,3)
   }
 }
 let q=local(p,175,17.64,2150,3200),ochre=0xd8aa74
 for(let k of [-1,1]){
   for(let j=0;j<55;j++)box(q,pick(sand),k*20,2.4,j*1.84-49,r(4,6),r(5.7,8.1),1.88,'sand')
   block(5.2*k,-23,[[0,4.42,13],[2.7,4.51,13.2],[5,4.13,12.92],[7,3.52,10],[8.31,2.77,7],[8.96,.83,3.2]],.68)
   block(4.46*k,5,[[0,4.33,11],[2.7,4.18,12],[5,3.72,11.74],[7.91,3.33,10],[9.45,2.18,7],[10.7,1,5]],.52)
   block(5*k,21,[[0,2.75,13],[1,2.73,13],[2.31,2.61,13.39],[2.83,2.54,13.61],[3.13,2.38,12.42],[3.46,1.47,8]],.32)
   for(let j=0;j<4;j++)block(5*k+1.28*(j-1.5),33.7,[[0,.692,2.41],[.68,.677,2.49],[1.72,.664,2.36],[2.39,.646,1.83],[2.74,.597,1.31],[2.91,.455,.72]],.53)
 }
 // Layered bedrock lofts with a worn square section rather than smooth rounded shoulders.
 function block(x,z,rows,round,c=ochre){
   const W=a=>Math.sign(a)*pow(abs(a),round)
   grid(q,48,(rows.length-1)*5,(u,v,i,j)=>{
     let k=min(rows.length-2,floor(v*(rows.length-1))),step=v*(rows.length-1)-k
     let interp=a=>mix(rows[k][a],rows[k+1][a],step),y=interp(0),w=interp(1),d=interp(2)
     let a=u*TAU,erode=.018*S(y*6.13)+.008*C(y*17.1)+.014*S(y*3.4+4*a)+.014*hash(i%48,j)
     let raw=gradient(c,0x795134,.1+.08*S(y*5.13)+.13*hash(i%48,j)+.1*C(y*3.4+a*.2))
     return [x+w*W(S(a))*(1+erode),y+.017*S(3*a),z+d*W(C(a))*(1+.58*erode),raw]
   },c,'sand')
   let [y,w,d]=rows[rows.length-1]
   egg(q,c,x,y-.18,z,w*1.08,.25,d*1.12,'sand')
 }
 block(0,-10,[[-1,8.79,27.8],[2.4,8.36,27.67],[4.26,8.51,25.13],[5.6,7.53,24.1],[8.2,7.38,23.84],[9.5,6.36,21.2],[10.47,2.76,14.13]],.54)
 block(0,7.8,[[2,6.98,9.53],[5.7,7.13,9.49],[7.52,6.96,9.4],[9.15,6.66,9.1],[11.24,5.32,8.28],[12.22,4.39,7.16],[13.52,3.66,6.74]],.68)
 block(0,11.41,[[10.1,4.64,4.27],[12.17,4.79,4.11],[15.4,4.08,4.45],[18.12,4.52,4.91],[19.26,4.16,4.78],[20.08,2.86,3.24],[20.34,1.39,1.64]],.73)
 block(0,14.6,[[12.54,1.13,1.91],[13.13,1.81,2.21],[14.51,2.28,2.31],[16,2.55,2.43],[17.38,2.82,2.22],[18.4,2.93,2.41],[19.01,2.8,1.79]],.61,0xd6a278)
 // Flared nemes and the broken lower face.
 for(let k of [-1,1])grid(q,18,28,(u,v,i,j)=>[k*(2.41+.45*v+u*(3.68-1.49*S(PI*v)-1.32*v)),10.16+8.73*v+u*.27,15.71+v*.98-3.1*u*u-.63*S(v*PI)+.067*C(v*72),j%3===0?0xc99262:0xe0ac79],0,'sand')
 block(0,13.13,[[17.91,3.38,4.22],[18.35,3.8,4.34],[19.46,3.29,3.53],[20.2,2.62,1.8]],.55,0xe0b179)
 for(let k of [-1,1]){
   egg(q,0x875431,.98*k,16.43,17.018,.687,.172,.176,'sand',[0,.17*k,.045*k])
   egg(q,0xe2b581,.99*k,16.73,16.948,1.01,.21,.395,'sand',[0,.17*k,.08*k])
   egg(q,ochre,2.83*k,15.96,14.63,.46,.99,.54,'sand')
 }
 egg(q,0xbe8858,0,16.117,16.948,.421,.58,.318,'sand')
 egg(q,0x91613e,0,14.55,16.75,1.13,.17,.26,'sand')
 egg(q,0xe5b17b,0,14.28,16.68,1.07,.23,.35,'sand')
 box(q,0xa56c49,0,1.42,19,2.17,3.51,.65,'sand')
 for(let i=0;i<162;i++){
   let x=r(56,302),z=r(1668,1712)
   if(i>99){x=r(143,207);z=r(2204,2215)}
   person(p,x,height(x,z),z,r(.86,1.03),pick(colors))
 }
}

// Boats are built stem to stern along their own z axis. The deck, thwarts and frames nest inside the sheer.
const HX=-284,HZ=bend(HX)+10.5,head=1.948,
 tack=t=>2*ss(-.066,.066,S((t-22.57)*.145))-1,
 course=t=>{
   let a=(t-22.57)*.145,u=21*S(a),v=16*(1-C(a))
   return [HX+u, .035*S(t*2.44), HZ-.396*u+v,atan2(21*C(a),-8.316*C(a)+16*S(a))-.155*tack(t)]
 },world=(t,x,y,z)=>{
   let [X,h,Z,a]=course(t)
   return [X+x*C(a)+z*S(a),y+h,Z-x*S(a)+z*C(a)]
 }
function shell(p,L,W,c,detail){
 let w=u=>W*(.065+.935*pow(max(0,S(PI*u)),.69))*(1.17-.37*u),
 H=u=>.62+.27*(2*u-1)**4+.27*u**8,
 stations=detail?40:15,
 pt=(s,u,v)=>[s*w(u)*(.55+.45*pow(v,.64)),mix(-.37,H(u),v),L*(u-.5)]
 for(let s of [-1,1]){
   grid(p,stations,8,(u,v,i,j)=>[...pt(s,u,v),j<=2?0x245550:j===3?0x914529:j>=7?c:linen],0,'wood')
   for(let [v,col,rad] of [[1,dark,.062],[.88,0xe9a234,.025],[.68,c,.022]])path(p,col,Array.from({length:32},(_,j)=>pt(s,j/31,v).map((a,n)=>n?a:a+s*.012)),rad,'wood')
   if(detail)for(let j=2;j<19;j++){
     let u=j/20
     rod(p,0x9d6843,pt(s,u,.44).map((a,j)=>j?a:a*.87),pt(s,u,.99).map((a,j)=>j?a:a*.93),.044,'wood')
   }
 }
 // Follow the faceted inner hull at deck level so the rising ends stay inside the painted strakes.
 grid(p,10,stations,(u,v,i)=>{
   let y=.263+.034*C(3*v),k=8*(y+.37)/(H(v)+.37),j=floor(k)
   let side=mix(pt(1,v,j/8)[0],pt(1,v,(j+1)/8)[0],k-j)
   return [(2*u-1)*(side-.002),y,L*(v-.5),i%2?0x92522c:0x9c6238]
 },0,'wood')
 for(let z of [-.5,.5]){
   box(p,dark,0,.39,L*z,.13,1.21,.145,'wood')
   box(p,c,0,.99,L*z,.145,.16,.17,'wood')
 }
 for(let v of [.14,.242,.69,.82])box(p,0xbf8750,0,.51,L*(v-.5),2*w(v)*.888,.082,L*.039,'wood')
 if(detail){
   for(let j=0;j<24;j++)box(p,pick([0x994f2b,0x854b28,0xb37142]),0,.306,L*((j+.5)/24-.5),1.47*w((j+.5)/24)*min(1,.42+min(j,23-j)*.41),.047,L/24-.014,'wood')
   for(let j=0;j<6;j++)add(p,'egSmall',rope,-W*.47,.39+.027*j,.6,.22+j*.008,.22+j*.008,.21,'base',[PI/2,0,0])
   for(let j=-5;j<=5;j++)box(p,j%2?teal:linen,W*.38,.353+j*.0005,.55+j*.09,W*.59,.026,.095,'cloth')
 }
}
function linenRig(g,hero=false){
 let mast=1.5
 rod(g,0x895633,[0,.26,mast],[.01,6.52,mast],.088,'wood','c')
 for(let s of [-1,1]){
   rod(g,0x66432b,[.02,6.36,mast],[s*1.02,.61,.56],.018)
   rod(g,0x66432b,[.0,6.42,mast],[s*.04,1.05,4.95],.018)
   for(let j=0;j<6;j++)rod(g,0xe3c49c,[s*.979,.72+j*.024,.58],[s*1.046,.72+j*.024,.58],.018)
 }
 let boom=group(g,.11,0,mast),clothBody=group(boom)
 const pt=(u,v,b=1)=>[.036+(.84*S(u*PI)*S(v*PI)+.17*S(PI*u)*(1-v))*b,mix(2.122+.13*u,11.08,v),mix(-5.19+8.36*u,-5.26,v)]
 grid(clothBody,32,27,(u,v,i,j)=>[...pt(u,v),j===0||i===0||i===32?0xeed29a:j===1?0xe2bc7b:i%4===0?0xf1e1be:linen],0,'cloth')
 rod(boom,0x895027,[0,2.03,3.48],[0,11.42,-5.58],.075,'wood','c')
 rod(boom,0x92532b,[.005,2.044,-5.38],[.005,2.158,3.42],.044,'wood','c')
 rod(boom,0xead2a4,[0,2.079,-5.16],[0,11.14,-5.26],.035)
 for(let j=0;j<9;j++){
   let u=j/8
   rod(boom,0xcd9f60,[0,2.2+u*8.9,3.27-8.54*u],[.024,2.32+u*8.9,3.15-8.54*u],.084)
 }
 if(!hero)for(let s of [-1,1])rod(boom,0x654529,[0,2,-5.17],[s*.22,.76,-5.97],.019)
 else for(let s of [-1,1]){
   const line=grid(g,14,5,(u,v)=>[s*.47*u+.016*C(TAU*v),2.035-1.28*u,-3.67-u*.51+.016*S(TAU*v)],0x825631,'base')
   const pos=line.geometry.attributes.position
   rod(g,0x966235,[s*.396,.655,-4.173],[s*.492,.851,-4.174],.043,'wood')
   animate(line,t=>{
     let yaw=.146*tack(t)+.011*S(t*2.92),a=.11-5.17*S(yaw),b=1.5-5.17*C(yaw)
     for(let i=0;i<pos.count;i++){
       let theta=TAU*floor(i/15)/5,u=(i%15)/14
       pos.setXYZ(i,mix(a,s*.452,u)+.015*C(theta),2.04-1.27*u-.096*S(PI*u),mix(b,-4.173,u)+.015*S(theta))
     }
     pos.needsUpdate=true
   })
 }
 // Egyptian tricolour pennant and halyard.
 rod(boom,0x563829,[0,11.39,-5.57],[0,10.36,-5.58],.016)
 for(let j=0;j<3;j++)grid(boom,8,1,(u,v)=>[.16*S(u*7),11.32-.154*(v+j)-.2*u,-5.56-.96*u],[0xb02016,white,ink][j],'cloth')
 if(hero){

   for(let [a,b,w,h,c] of [[.272,.032,.115,.073,0xc18f5f],[.166,.071,.087,.159,0xf2d49f],[.51,.11,.136,.084,0xe3b780],[.19,.36,.1,.076,0xd2c1a0]]){
     let f=(u,v)=>{let q=pt(a+w*u,b+v*h);q[0]-=.018;return q}
     grid(clothBody,8,6,f,c,'cloth')
     for(let j=0;j<13;j++)for(let edge of [0,1]){
       for(let flip of [true,false]){
         let q=d=>flip?f(edge,d):f(d,edge),o=q(j/13),end=q((j+.59)/13)
         o[0]-=.008;end[0]-=.008;rod(clothBody,0x60331e,o,end,.0066)
       }
     }
   }
   for(let i=1;i<13;i++){
     let u=i/13
     path(clothBody,0xb89268,Array.from({length:16},(_,j)=>pt(u,j/15)),.009)
   }
   for(let j=0;j<19;j++){
     let t=j/18
     let l=pt(t,0)
     rod(clothBody,0xcbad84,[0,2.031+t*.122,-5.19+8.36*t],l,.012)
     let z=3.17-8.43*t,y=2.25+t*8.83
     add(boom,'t',0x664e39,0,y,z,.098,.098,.118,'base',[.79,0,0])
   }
   for(let j=0;j<7;j++)add(g,'t',0xd1a66c,0,5.54+j*.037,1.5,.128,.124,.208,'base',[PI/2,0,0])
   animate(boom,t=>{
     let a=tack(t),fill=.375+.62*abs(a)+.026*S(3.48*t)
     boom.rotation.y=.146*a+.011*S(2.92*t)
     clothBody.scale.x=fill
     clothBody.position.x=.036*(1-fill)
   })
 }else boom.rotation.y=r(-.66,.66)
}
function wake(q,L){
 let damp=group(q)
 for(let s of [-1,1]){
   grid(damp,5,102,(u,v,i,j)=>{
     let width=(.086+v*.239)*(.21+1.34*noise(s*9.3+v*31,u*1.2))
     return [s*(.19+S(PI*min(1,v*2))*.317+v*4.25+u*width+.072*S(72*v)+.032*S(153*v)),.019+.036*S(8*u)*S(v*16)+.021*S(69*v+u)-.042*v*v,L*.46-16*v,i%2?0x79a6ad:0x45848e]
   },0,'foam')
   for(let i=0;i<145;i++){
     let v=rand(),a=v<.5?S(PI*v*2)*.28:0
     rock(damp,pick([0xabcacc,0xffecd1,0x99c2bd,0x6f9d98]),s*(.23+a+4.34*v+r(-.116,.35)),r(.011,.071),L*.46-v*16,r(.016,.071),r(.014,.042),r(.059,.294),'foam',[0,-.27*s,0])
   }
 }
 animate(damp,t=>{damp.position.y=.035*S(6.1*t);damp.scale.z=.986+.023*S(t*2.01)})
}
function sailor(g){
 let skin=0x874626,shirt=0xf0e3c5

 let man=figure(g,.39,.33,-1.42,{yaw:-PI/2,shirt,skin,hair:0x281712,pants:0x324b57,beard:true,hairStyle:'crop',grip:.92})
 let turban=group(man.head,0,.088,-.011);turban.scale.set(.801,.85,.82)
 egg(turban,linen,0,.03,0,.152,.103,.149,'cloth')
 for(let j=0;j<4;j++)add(turban,'t',j%2?0xf5e4bf:0xf9f3df,0,-.03+j*.021,0,.148,.142,.245,'cloth',[PI/2-.03,0,.065*j])
 grid(man.root,5,9,(u,v)=>[-.06+(u-.5)*.122-.06*v,1.722-.496*v,-.088-.085*v+.015*S(u*10)],0xf3d8a3,'cloth')
 for(let k of [-1,1]){
   grid(man.root,18,13,(u,v)=>{
     let a=.269+u*2.69,w=.197+.016*S(v*4.6),d=.156-.087*ss(.8,1,v)
     return [k*w*S(a),.974+.48*v+.038*v*S(a),d*C(a),u<.07||v<.035?0x9a7b47:0x234e55]
   },0,'cloth')
 }
 animate(man.root,t=>{
   let swing=.146*tack(t)+.011*S(t*2.92),raise=ss(-.92,-.09,tack(t))
   man.root.position.x=.47-1.83*swing;man.head.rotation.x=-.093+.086*S(t*2.42)
   man.head.rotation.y=-.142-.28*S(t*1.15)
   for(let s of [-1,1]){
     let z=-2.92+s*.299,y=2.044+(5.38+z)*.013-.33
     let reach=man.root.position.x-(.115+z*S(swing))+.049
     let elbow=[.34*s,1.372+.028*S(t*5),.257+.083*raise+.41*swing]
     let wrist=[s*.299,y-.012-(s<0?.28*(1-raise):0),reach]
     let q=new T.Quaternion().setFromUnitVectors(Y,V(...elbow).sub(V(...wrist)).normalize())
     let dir=V(0,0,1).applyQuaternion(q.invert())
     man.arm(s,elbow,wrist,atan2(-s*dir.z,s*dir.x))
     man.leg(s,[s*.174,.493,.123+.037*s-.86*swing],[s*.215,0,.106*s-1.83*swing])
   }
 })
 let boy=figure(g,-.39,.33,2.4,{shirt:0x156467,pants:0x8b4228,skin:0x975136,hair:0x24170e,hairStyle:'crop',yaw:-PI/2,scale:.76})
 let bottle=group(boy.root)
 cyl(bottle,0x6db5b6,0,0,0,.109,.242,.109,'glass')
 cyl(bottle,0x318080,0,-.117,0,.084,.024,.084)
 let drops=[]
 for(let i=0;i<14;i++){let d=group(g);egg(d,0x73acc5,0,0,0,.012,.029,.012,'glass');drops.push(d)}
 animate(boy.root,t=>{
   let f=mod(t*.48,1),b=ss(.13,.45,f)*(1-ss(.67,.96,f)),y=.41+1.15*b
   boy.root.position.y=.14+.19*b
   boy.root.rotation.x=.51-.45*b
   for(let k of [-1,1]){
     boy.arm(k,[.19*k,.98+.34*b,.31],[.091*k,y,.59+.22*b])
     boy.leg(k,[.17*k,.57,.32-.22*b],[.18*k,.26-.22*b,.023])
   }
   bottle.position.set(0,y,.68+.22*b);bottle.rotation.x=1.87*b
   drops.forEach((d,i)=>{let u=(f-.43)*4-i*.035;d.visible=u>=0&&u<=1;d.position.set(-1.08-u*.68,1.46+.37*u-1.83*u*u,2.4+.114*S(i*2.69))})
 })
}
function casting(p){
 const q=local(p,-395.6,0,2953.25,1280)
 q.rotation.y=1.64;shell(q,6.3,.86,0x914029,true)
 let skin=0x8b472c,man
 {
   man=figure(q,-.08,.326,1.18,{skin,shirt:linen,pants:0x704d34,yaw:-.78})
   egg(man.root,linen,0,1.709,-.018,.15,.084,.15,'cloth')
   let other=figure(q,.08,.11,-.97,{skin,shirt:0xe7ae45,pants:0x334959,yaw:1.41,scale:.88})
   other.root.rotation.x=.25
   for(let k of [-1,1])other.leg(k,[.16*k,.54,.32],[.16*k,.26,.25])
 }
 let oar=group(q,.795,.631,-1.05)
 rod(oar,0x794529,[-1,0,-.14],[1.47,0,0],.038,'wood')
 box(oar,0xac703c,1.424,0,0,.59,.05,.187,'wood')
 const net=group(q),knot=0xf5d397,point=(a,b)=>[b*S(a),.63-.59*b**2,b*C(a)]
 for(let j=0;j<24;j++){
   let a=j*TAU/24
   path(net,knot,Array.from({length:9},(_,i)=>point(a+.37*i/8,i/8)),.0084)
   egg(net,0x483123,...point(a,1),.024,.039,.024)
 }
 for(let j=1;j<=9;j++)path(net,j===9?0xffe6b2:knot,Array.from({length:25},(_,i)=>point(i*TAU/24,j/9)),j===9?.015:.008)
 let line=grid(q,10,3,(u,v)=>[-.54-u*3,1.657-.16*S(u*PI)+.006*C(v*TAU),1.616+1.4*u+.006*S(v*TAU)],rope,'base').geometry.attributes.position
 animate(q,t=>{
   let f=mod((t-21.92)*.205,1),v=cl(f/.353),w=ss(.34,.98,f)
   q.position.y=.041*S(t*1.6);q.rotation.z=.041*S(t*1.89+.8)
   oar.rotation.y=.59*S(t*1.55);oar.rotation.z=-.32-.21*C(t*1.55)
   net.position.set(-.67-3.86*v+3.91*w,1.42+1.43*v-3.05*v*v+1.61*w,1.5+1.31*v-1.3*w)
   net.scale.setScalar(.096+1.38*ss(0,.74,v)*(1-ss(.34,.65,f)))
   for(let i=0;i<line.count;i++){
     let u=i%11/10,theta=floor(i/11)*TAU/3
     line.setXYZ(i,mix(-.52,net.position.x,u),mix(1.66+.21*S(PI*v)-.36*w,net.position.y+.63*net.scale.y,u)+.009*C(theta)-.083*S(PI*u),mix(1.601,net.position.z,u)+.009*S(theta))
   }
   line.needsUpdate=true
   if(man)for(let k of [-1,1])man.arm(k,[k*.28,1.18,.28],[k*.23,1.34+.21*S(PI*v)-.36*w,.6-w*.27])
 })
}
function river(p){
 let q=local(p,HX,0,HZ,2300),wakeRoot=local(p,HX,0,HZ,850)
 shell(q,10,1.19,teal,true);linenRig(q,true);sailor(q);wake(wakeRoot,10)
 animate(q,t=>{
   let [x,y,z,a]=course(t)
   q.position.set(x,y,z);q.rotation.set(.008*C(2.1*t),a,.022*S(2.65*t)+.044*tack(t),'YXZ')
   wakeRoot.position.set(x,0,z);wakeRoot.rotation.y=a
 })
 casting(p)
 let pier=local(p,HX,0,bend(HX),1150)
 pier.rotation.y=head
 for(let j=0;j<41;j++)box(pier,pick([0xa46e3b,0x834527,0x8f562b]),.98-j*.103,.481,-1.43, .096,.13,6.34,'wood')
 for(let j=0;j<24;j++)box(pier,pick([0x955d30,0xb4824a]),1.03+j*.195,.548+j*.038,-1.31,.207,.14,1.26,'wood')
 for(let k of [-1,1]){
   rod(pier,0x52321d,[.82,.411,-1.31+k*.58],[5.68,1.316,-1.31+k*.58],.083,'wood')
   for(let j=0;j<3;j++)rod(pier,dark,[1.3+j*1.84,.19,-1.31+k*.58],[1.3+j*1.84,.597+.348*j,-1.31+k*.58],.104,'wood')
 }
 for(let x of [-2.92,-.64,.78])for(let z of [-4.38,-1.53,1.49]){
   cyl(pier,0x5f3e2b,x,.12,z,.128,1.73,.128,'wood')
   for(let j=0;j<4;j++)add(pier,'t',rope,x,.712+j*.029,z,.136,.14,.213,'base',[PI/2,0,0])
 }
 for(let j=0;j<3;j++){
   let z=-3.06+1.66*j
   rod(pier,rope,[-3.12,.49,z],[-3.16,.28,z],.018)
   for(let n=0;n<5;n++)add(pier,'t',0x252826,-3.16-n*.025,.29,z,.238,.238,.615,'base',[0,PI/2,0])
 }
 let skiff=group(pier,-4.08,0,-1.56)
 shell(skiff,5.32,.736,0xb33a18,true)
 for(let j=0;j<4;j++){
   box(skiff,0xd1a26b,(j%2-.5)*.49,.438,.41+.36*floor(j/2),.466,.26,.34,'wood')
   for(let k=0;k<4;k++)add(skiff,'e',pick([0x748b39,0xe59331]),(j%2-.5)*.49+r(-.17,.17),.57,.41+.36*floor(j/2)+r(-.12,.12),.068,.058,.073)
 }
 let lines=[],anchor=V()
 for(let k of [-1,1]){
   let g=grid(pier,10,3,(u,v)=>[-3.04-u,.85-.11*S(PI*u)+.012*C(v*TAU),-1.43+k*(2.94-.43*u)+.012*S(v*TAU)],rope,'base')
   lines.push([k,g.geometry.attributes.position])
 }
 let wave=group(pier,-9.16,0,-3.16)
 for(let j=0;j<3;j++){
   for(let i=0;i<85;i++){
     let t=r(-1.42,1.42),R=1-.046*j+r(-.009,.007)
     rock(wave,pick([0xd5e2ce,0xabcbc6,0x92ab9d,0xe8e9cb]),R*C(t),.047+r(-.01,.03),R*S(t),r(.004,.011),r(.009,.046),r(.006,.032),'foam',[0,-t,0])
   }
 }
 animate(skiff,t=>{
   let dt=mod(t-22.57+12,TAU/.145)-12,crest=ss(1.01,1.37,dt)*exp(-max(0,dt-1.35)*1.36),rocking=crest*S((dt-1.12)*8.3)
   skiff.position.x=-4.08+.135*rocking
   skiff.position.y=.027*S(t*2)+.153*rocking
   skiff.rotation.set(.025*C(t*1.72)+.037*crest,0,.024*C(t*3)-.213*rocking)
   wave.visible=dt>=0&&dt<1.89
   let scale=.72+cl(dt/1.89)*6.42
   wave.scale.set(scale,1-ss(1.37,1.9,dt),scale)
   for(let [k,attr] of lines){
     anchor.set(0,.99,k*2.66).applyQuaternion(skiff.quaternion).add(skiff.position)
     for(let i=0;i<attr.count;i++){
       let u=(i%11)/10,a=floor(i/11)*TAU/3
       attr.setX(i,mix(-2.92,anchor.x,u))
       attr.setY(i,mix(.81,anchor.y,u)-(.21-.17*crest)*S(PI*u)+.014*C(a))
       attr.setZ(i,mix(k<0?-4.38:1.49,anchor.z,u)+.014*S(a))
     }
     attr.needsUpdate=true
   }
 })
 // Working boats deeper in the bend.
 for(let [x,d,t] of [[-294,51,-1.19],[-204,49,2.42],[-121,22,2.49],[-7,39,-1.29],[71,89,.44],[161,46,1.7],[287,39,2.22],[321,91,.12],[483,39,1.75],[734,48,-.91],[-715,60,-1.3]]){
   let z=bank(x)+d
   if(!ok(x,z,18))continue
   let b=local(p,x,0,z,1380)
   shell(b,10,1.1,pick([teal,0xbd5327,0x174273]),false);linenRig(b)
   person(b,.08,.26,-2.52,.99,linen,0x8c5131)
   person(b,.28,.25,.14,.92,pick(colors),0x944729)
   animate(b,k=>{
     let ph=k*.166+t,u=8*S(ph)
     b.position.set(x+u,.045*S(k*1.2+t),z-u*.37+2*C(ph));b.rotation.set(0,t+.118*S(k*.45),.035*C(k*1.76+t),'YXZ')
   })
 }
}
function dish(p,x,y,z){
 rod(p,0x2a3437,[x,y,z],[x,y+.78,z],.045)
 let a=-.53
 add(p,'e',0xdcd5bf,x,y+.76,z,.537,.098,.535,'iron',[.72,a,0])
 rod(p,0x454342,[x,y+.65,z+.37],[x,y+1.19,z+.56],.024)
 egg(p,cream,x,y+1.18,z+.53,.065,.067,.099)
}
function mosque(p,x,z,y,h=24){
 for(let [v,dh,w,c] of [[.3,.6,1.78,0xf4d3a0],[.68,.17,1.3,0xd39f66],[.87,.18,.95,0xf2deb2]])cyl(p,c,x,y+v*h,z,w,dh*h,w,'brick')
 for(let v of [.23,.27,.56,.58,.6,.76,.79,.94])cyl(p,0xeac88d,x,y+v*h,z,v<.61?2.02:1.54,.25,v<.61?2.02:1.54)
 for(let i=0;i<18;i++){
   let a=i*TAU/18
   for(let [v,w] of [[.6,2],[.79,1.5]])rod(p,0xedcc93,[x+w*S(a),y+h*v,z+w*C(a)],[x+w*S(a),y+h*v+1,z+w*C(a)],.088)
   if(i%3===0)box(p,0x47352a,x+1.77*S(a),y+.502*h,z+1.77*C(a),.68,1.84,.23,'base',[0,a,0])
 }
 for(let [v,w] of [[.6,2],[.79,1.5]])add(p,'egSmall',0xf4d9af,x,y+h*v+.996,z,w,w,1.6,'base',[PI/2,0,0])
 egg(p,teal,x,y+.956*h,z,1.09,1.56,1.09)
 rod(p,0xc6903f,[x,y+h,z],[x,y+h+1.75,z],.069,'iron')
 add(p,'egSmall',gold,x,y+h+1.89,z,.38,.38,.52,'iron')
 box(p,0xe4c598,x-6,y+3.5,z,10,7,10,'brick')
 egg(p,0x499083,x-6,y+7,z,4.27,4.77,4.27)
 for(let j=0;j<16;j++){
   let a=TAU*j/16
   box(p,0xf9dcab,x-6+4*C(a),y+7.65,z+4*S(a),.53,1.56,.41)
 }
}
function dovecote(p,x,y,z){
 for(let j=0;j<5;j++){
   let d=1.94-.16*j
   cyl(p,pick([0xac6840,0xc68958,0xb47545]),x,y+.75+1.5*j,z,d,1.53,d,'brick')
   for(let i=0;i<15;i++){
     let a=i*TAU/15+.17*j
     add(p,'e',0x382319,x+d*C(a),y+1.5*j+.94,z+d*S(a),.162,.191,.164)
     rod(p,0x653f26,[x+d*.76*C(a),y+1.5*j+.69,z+d*.76*S(a)],[x+(d+.63)*C(a),y+1.5*j+.69,z+(d+.63)*S(a)],.032)
   }
 }
}
function cairo(p){
 for(let i=-41;i<=43;i++)for(let j=0;j<21;j++){
   let x=26*i+32*floor(i/7)+r(-2,2)+5*j,z=3010-.38*x+24*j+20*floor(j/5)+r(-1,1)
   if(!ok(x,z,25)||z-bank(x)-width(x)<69||rand()<.14)continue
   let y=height(x,z),h=3.2*floor(r(3,10+j*.3)),w=r(14,23),d=r(14,21),c=pick(plasters),a=.37
   if(j===0&&i%18===1){mosque(p,x,z,y,37);continue}
   if(j<2)h*=.58
   box(p,c,x,y+h*.5-2.5,z,w,h+5,d,'town',[0,a,0])
   box(p,0xbfaa91,x,y+h,z,w+.63,.51,d+.6,'base',[0,a,0])
   box(p,pick(plasters),x+3,y+h+1.14,z-2,w*.4,2.49,d*.43,'brick',[0,a,0])
   if(j<5||rand()>.63){
     dish(p,x-3,y+h,z+2)
     let stories=floor(h/3.2)
     for(let n=0;n<stories;n++){
       box(p,0x957a61,x,y+3.2*n,z,w+.28,.19,d+.25,'base',[0,a,0])
       if(j<5){
         let xx=x+.5*d*S(a),zz=z+.5*d*C(a)
         box(p,0xcba378,xx,y+3.2*n+.18,zz,.68*w,.31,2.42,'base',[0,a,0])
         box(p,0x916955,xx+.4,y+3.2*n+.73,zz+.97,.68*w,.94,.14,'base',[0,a,0])
       }
     }
     for(let k of [-1,1])box(p,0xc09e80,x+k*w*.427,y+h*.5+1,z-k*w*.17,.37,h+5,d+.34,'base',[0,a,0])
     if(rand()<.56){
       rod(p,ink,[x-6,y+h+1.71,z-3],[x+1,y+h+1.55,z-4],.027)
       for(let i=0;i<8;i++)box(p,pick(colors),x-5.66+.84*i,y+h+1-.03*i,z-3-.124*i,.63,1.03,.11,'cloth',[.1,.14,0])
     }
   }
 }
 // Brick districts strung along the road above the cultivated strip.
 for(let i=0;i<180;i++){
   let x=pick([r(130,337),r(607,865),r(-875,-512)]),z=bank(x)-r(70,152),y=height(x,z)
   if(!ok(x,z,18)||y>5||noise(x*.005,z*.007)<.43)continue
   let h=r(5,14)
   box(p,pick(plasters),x,y+h*.5-.43,z,10,h+1,9,'town',[0,.35,0])
   box(p,0xc3a687,x,y+h,z,10.5,.29,9.6,'base',[0,.35,0])
   dish(p,x+.4,y+h,z)
 }
}
function jug(p,x,y,z,s,c){
 egg(p,c,x,y+.29*s,z,.195*s,.278*s,.195*s)
 cyl(p,c,x,y+.042*s,z,.121*s,.092*s,.121*s)
 for(let v of [.358,.385])add(p,'egSmall',0xdba960,x,y+v*s,z,.188*s,.185*s,.087*s,'base',[PI/2,0,0])
 cyl(p,c,x,y+.527*s,z,.083*s,.167*s,.083*s)
 add(p,'egSmall',c,x,y+.612*s,z,.108*s,.108*s,.264*s,'base',[PI/2,0,0])
 cyl(p,0x3b2017,x,y+.612*s,z,.085*s,.011,.085*s)
 add(p,'egSmall',c,x+.142*s,y+.435*s,z,.107*s,.125*s,.3*s)
}
function lamp(p,x,y,z,s){
 let brass=0xc09043
 for(let [h,r,t,c] of [[-.26,.18,.04,brass],[.28,.16,.05,brass],[0,.142,.47,0xffbd58]]){
   cyl(p,c,x,y+h*s,z,r*s,t*s,r*s,c===brass?'iron':'lit')
 }
 for(let j=0;j<7;j++){
   let a=j*TAU/7
   rod(p,brass,[x+.163*s*S(a),y-.29*s,z+.163*s*C(a)],[x+.163*s*S(a),y+.31*s,z+.163*s*C(a)],.018*s,'iron')
 }
 cone(p,brass,x,y+.418*s,z,.207*s,.25*s,.207*s,'iron')
 egg(p,brass,x,y-.313*s,z,.137*s,.102*s,.137*s,'iron')
 add(p,'egSmall',brass,x,y+.56*s,z,.075*s,.09*s,.209*s,'iron')
}
function rug(p,x,y,z,w,h,c){
 box(p,c,x,y,z,w,h,.036,'cloth')
 for(let k of [-1,1]){
   for(let j=0;j<3;j++){
     box(p,[0xd6a654,0xe6c699,0x283e4c][j],x+k*(w*.48-.068*j),y,z+.022,.048,h-.06,.016,'cloth')
     box(p,[0xeee0b6,0x9a482a,0x263843][j],x,y+k*(h*.48-.064*j),z+.023,w-.017,.044,.025,'cloth')
   }
 }
 for(let j=-1;j<=1;j++){
   let d=w*.304
   for(let i=0;i<3;i++)box(p,[0xe7ab5b,0x273c4b,c][i],x,y+j*h*.245,z+.031+i*.013,d*(1-i*.25),d*(1-i*.25),.024,'cloth',[0,0,PI*.25])
 }
 for(let j=-9;j<=9;j++)rod(p,0xe9cca0,[x+j*w/19,y-h*.5,z],[x+j*w/19,y-h*.5-.093,z+.022],.014)
}
function streetScene(p){
 let q=local(p,VX,fy,VZ,3880),s=local(p,VX,fy,VZ,310)
 // Shops facing each other across a 6.6 m lane. One open-front bakery is built separately.
 for(let side of [-1,1])for(let i=-5;i<=5;i++)for(let j=0;j<2;j++){
   if(!i&&!j&&side===-1||i===4&&side===-1&&j)continue
   let x=10.55*i,z=side*(7.62+13.1*j),w=r(9.35,10.28),h=3.18*floor(r(1.24,3.98))+.38,c=pick(plasters),front=z-side*4.34
   box(q,c,x,h*.5-.38,z,w,h+.76,8.68,'brick')
   box(q,0xc49a6d,x,h+.05,z,w+.42,.31,9.05)
   for(let k of [-1,1]){
     box(q,c,x+k*(w/2-.12),h+.418,z,.28,.77,8.7,'brick')
     box(q,c,x,h+.441,z+k*4.22,w,.78,.24,'brick')
   }
   if(rand()<.9)dish(q,x-2.45,h,z+2.19)
   if(rand()<.57)box(q,pick(plasters),x+1.1,h+1.42,z-side*1.19,3.9,2.83,4.7,'brick')
   if(rand()<.18)dovecote(q,x+1.51,h,z+1.84)
   for(let l=0;l<h-2;l+=3.18){
     if(l)box(q,0xd5ba96,x,l+.07,z,w+.27,.22,8.92)
     for(let k=-1;k<=1;k++){
       let xx=x+3.05*k,door=!l&&!k,yy=door?1.28:l+1.89,d=door?2.6:1.52,c=pick([teal,0x695c44,0x2b5568,0x542f22,0x255a61])
       box(q,0x332520,xx,yy,front,1.46,d,.12)
       box(q,0xc69764,xx,yy+d*.5+.08,front,1.86,.17,.42)
       box(q,0xbc824e,xx,yy-d*.5,front,1.78,.164,.34)
       if(j){
         box(q,0x403328,xx,yy,z+side*4.34,1.43,d,.162)
         box(q,0xdcb983,xx,yy+d*.5+.1,z+side*4.34,1.73,.24,.54)
         box(q,0x8d6847,xx,yy-d*.5,z+side*4.34,1.58,.15,.422)
         for(let b of [-1,1])box(q,c,xx+.81*b,yy,z+side*4.51,.387,d-.115,.133,'wood',[0,.43*b,0])
         if(l>1&&k===0){
           box(q,0xb9885a,xx,yy-1.15,z+side*4.69,6.31,.29,1.68)
           box(q,0x80503a,xx,yy-.65,z+side*5.38,6.31,.86,.18)
           for(let a=-3;a<4;a++)box(q,pick(colors),xx+a*.68,yy-.61,z+side*5.49,.58,r(.67,1.23),.06,'cloth')
         }
         continue
       }
       for(let b of [-1,1]){
         box(s,c,xx+b*(door?.323:.88),yy,front-side*.168,door?.665:.35,d-.11,.092,'wood',[0,door?0:.64*b*side,0])
         for(let t=-3;t<=3;t++)box(s,0x38251e,xx+b*(door?.318:.89),yy+t*.19,front-side*.232,door?.57:.33,.026,.032,'wood')
       }
       if(!door)for(let a=-2;a<=2;a++)rod(s,0x544337,[xx+a*.27,yy-d/2,front-side*.113],[xx+a*.27,yy+d/2,front-side*.113],.021)
     }
     if(l&&j===0){
       box(q,c,x,l+.32,front-side*.51,w*.71,.216,1.44)
       for(let b=0;b<2;b++)box(s,dark,x,l+.78+b*.55,front-side*1.18,w*.72,.068,.078,'wood')
       for(let k=-14;k<=14;k++)box(s,dark,x+k*.23,l+.839,front-side*1.18,.061,1,.052,'wood')
       for(let t=0;t<6;t++)box(s,pick(colors),x+t*.69-1.96,l+1.08,front-side*1.241,.557,r(.61,1.1),.045,'cloth',[r(-.15,.04),0,r(-.05,.05)])
     }
   }
   if(j)continue
   let clothCol=pick([0xa42e21,0x047276,0x254f6e,0xc88a34])
   for(let a=0;a<16;a++){
     let col=a%3?clothCol:0xf6cf83
     box(q,col,x+(a-7.5)*.47,2.78,front-side*.92,.476,.061,2.35,'cloth',[-side*.21,0,0])
     box(q,col,x+(a-7.5)*.47,2.396,front-side*2.065,.47,.297,.06,'cloth')
   }
   for(let k of [-1,1])rod(q,0x583e26,[x+k*3.66,0,front-side*2],[x+k*3.66,2.74,front-side*2],.055,'wood')
   let m=x+(side>0&&i===-1?.89:1.94)
   box(s,0x724126,m,.44,front-side*.99,2.72,.9,1.24,'wood')
   box(s,0xefc07e,m,.936,front-side*.99,2.88,.094,1.29,'wood')
   for(let a=0;a<5;a++)for(let b=0;b<2;b++){
     let xx=m+(a-2)*.548,zz=front-side*(.69+.57*b)
     if((i%3===0&&side===1)||(i===-1&&side===-1)||i===3){
       cyl(s,0xc09153,xx,1.083,zz,.257,.236,.257,'wood')
       add(s,'egSmall',0x704628,xx,1.19,zz,.251,.25,.25,'wood',[PI/2,0,0])
       cone(s,pick(spice),xx,1.421,zz,.226,.468,.226,'sand')
     }else jug(s,xx,.991,zz,r(.78,1.34),pick([0xba6231,teal,0xc08f51,0xa54424]))
   }
   for(let k of [-1,1]){
     lamp(s,x+1.75+k*.82,1.98,front-side*1.26,.7)
     rod(s,dark,[x+1.75+k*.82,2.36,front-side*1.26],[x+1.75+k*.82,2.82,front-side*1.26],.018)
   }
   if(side<0)rug(s,x-2.74,1.27,front+.42,1.47,2.26,pick([0x9c2821,0x1b5673,0x892421]))
   if(rand()<.76&&i!==-1)person(q,x-1.19,0,front-side*.97,1,pick(colors),0x955439,side<0?0:PI)
 }
 for(let i=-6;i<=6;i++){
   let x=i*8.4-.53
   let wire=u=>[x+2.66*u,5.51-1.77*S(PI*u),7.74*(u-.5)]
   path(s,0x32291f,Array.from({length:12},(_,j)=>wire(j/11)),.018)
   for(let j=0;j<13;j++){
     let [a,y,z]=wire(.095+.066*j)
     cone(s,pick(colors),a,y-.225,z,.178,.473,.065,'cloth',[PI,1.26,0])
   }
   lamp(s,x+1.33,3.1,0,.85)
   rod(s,dark,[x+1.33,3.5,0],[x+1.33,3.87,0],.019)
 }
 for(let j=0;j<830;j++)rock(s,pick([0xcda16b,0xdebc88,0x906847]),r(-51,51),.01,r(-3.13,3.13),r(.016,.072),r(.008,.036),r(.027,.103))
 for(let i=0;i<45;i++){
   const x=r(-48,48)
   if(x>-16&&x<6)continue
   person(q,x,0,r(-1.04,1.02),r(.76,1.04),pick(colors),0x9c5933,r(-2,2))
 }
 mosque(q,45,-20,0,32)
 for(let j of [-1,1])for(let i=0;i<4;i++)palm(p,VX+j*47+r(-4,4),VZ+26+r(-2,3),r(8,14),true)
 bakery(q,s)
}
function bakery(q,s){
 const tile=0x226569, wall=0xe1ba81,coal=0x3b251b
 box(q,wall,0,1.65,-11.97,9.98,4.1,.32,'brick')
 box(q,0xe1c18d,0,3.87,-7.61,10.42,.34,9.14,'brick')
 box(q,0xc78752,0,3.42,-3.26,10,.67,.37,'brick')
 box(q,0xaf774c,0,4.35,-3.29,10,.83,.29,'brick')
 for(let k of [-1,1]){
   box(q,wall,k*4.86,1.69,-7.63,.28,4.1,8.51,'brick')
   box(q,wall,k*3.93,1.68,-3.286,2.16,3.86,.33,'brick')
   box(q,tile,k*2.889,1.67,-3.166,.196,3.34,.257,'wood')
   for(let j=0;j<3;j++)box(q,tile,k*(3.196+j*.26),1.54,-3.102,.249,2.94,.143,'wood',[0,(j%2-.5)*.79,0])
 }
 for(let i=0;i<13;i++){
   box(s,0x774424,(i-6)*.729,3.6,-7.45,.193,.238,8.8,'wood')
   for(let j=0;j<11;j++)box(s,pick([0xc99568,0xb77956,0xc68664]),(i-6)*.725,.026,-3.51-j*.741,.713,.048,.729,'tile')
 }
 for(let j=0;j<5;j++)for(let i=0;i<24;i++){
   let x=(i-11.5)*.396,y=.208+.395*j
   box(s,j===4?tile:0xe4d1a4,x,y,-11.759,.386,.382,.062,'tile')
   box(s,tile,x,y,-11.715,.176,.176,.044,'tile',[0,0,PI/4])
   box(s,0xdc9642,x,y,-11.686,.067,.067,.03,'tile')
 }
 let oven=group(s,-1.82,.043,-9.19)
 box(oven,0x975731,0,.421,0,3.1,.876,2.96,'brick')
 box(oven,coal,0,.94,0,3.26,.185,3.19,'stone')
 egg(oven,0xe6b875,0,1.1,-.19,1.51,1.59,1.39,'brick')
 cyl(oven,0xc5a478,0,2.869,-.28,.263,1.58,.263,'brick')
 for(let i=0;i<15;i++){
   let a=(i+.5)*PI/15
   box(oven,pick([0xbf7545,0x914a25,0xb97043,0xb25f35]),.87*C(a),1.04+.857*S(a),1.206,.26,.182,.71,'brick',[0,0,a])
 }
 egg(oven,0x431909,0,1.238,1.402,.759,.54,.13)
 egg(oven,0xed581b,0,1.268,1.51,.634,.24,.04,'lit')
 let flames=group(oven,0,1.174,1.545)
 for(let j=0;j<15;j++){
   let x=r(-.55,.55)
   cone(flames,pick([0xff8e17,0xffc643,0xffed9a]),x,.144,0,.072,r(.19,.48),.07,'lit',[0,0,r(-.4,.35)])
 }
 animate(flames,t=>flames.scale.y=.91+.13*S(t*12)+.064*S(t*21))
 let hatch=group(oven,-.807,1.098,1.624)
 box(hatch,0x312c29,.807,.148,0,1.654,.454,.091,'iron')
 for(let j=0;j<14;j++){
   let a=(.5+j)*PI/14
   box(hatch,0x433c33,.807+.41*C(a),.161+.292*S(a),.006,.86,.186,.085,'iron',[0,0,.73*(a-1.571)+1.571])
   egg(hatch,0x997748,.807+.754*C(a),.153+.612*S(a),.07,.029,.028,.021,'iron')
 }
 for(let k of [-1,1])rod(hatch,0xb28958,[1.3,.36+k*.142,0],[1.3,.36+k*.142,.165],.025,'iron')
 rod(hatch,0xc79851,[1.3,.21,.165],[1.3,.51,.165],.046,'wood')
 animate(hatch,t=>{
   let u=ss(0,.81,t-operatedAt[1])
   hatch.rotation.y=-1.71*(operated[1]?u:1-u)
 })
 for(let k of [-1,1]){
   let x=k*3.37
   box(s,0x884e2d,x,.438,-5.39,1.48,.86,2.85,'wood')
   box(s,0xdcac71,x,.919,-5.33,1.61,.146,3.05,'wood')
   for(let j=0;j<7;j++)jug(s,x+r(-.49,.48),1,-4.1-.356*j,r(.6,1.14),pick([0xa54a21,teal,0xb25725]))
   lamp(s,k*1.47,2.54,-4.81,.9);rod(s,dark,[k*1.47,3.09,-4.81],[k*1.47,3.76,-4.81],.011)
 }
 for(let j=0;j<7;j++)jug(s,3.065+r(-.34,.52),.052,-9.9+j*.418,r(.99,1.48),pick(plasters))
 let rack=group(s,1.48,.051,-8.81)
 for(let a of [-1,1])for(let b of [-1,1])box(rack,0x563521,a*.987,1.05,b*.523,.073,2.196,.075,'wood')
 function loaf(p,x,y,z,R,fine=false){
   add(p,'e',0xd69656,x,y+.016,z,R,.027,R*.954,'sand')
   egg(p,0xebba6e,x,y+.032,z,R*.999,.041,R*.89,'sand')
   if(fine)for(let k=0;k<28;k++){
     let a=r(0,TAU),u=r(.12,.88),v=sqrt(1-u*u)
     add(p,'e',pick([0x9d4b1d,0xb36c33,0xf9dc89,0xce923f]),x+R*u*C(a)*.98,y+.031+.042*v,z+R*u*S(a)*.89,r(.002,.014),.0027,r(.003,.012),'sand')
   }
 }
 for(let h=.34;h<2;h+=.385){
   for(let b of [-1,1])box(rack,0xc08551,0,h,b*.51,2.08,.064,.086,'wood')
   for(let j=0;j<=22;j++)box(rack,0xd3a063,(j-11)*.087,h+.036,0,.059,.026,1.05,'wood')
   for(let a=-3;a<=3;a++)for(let b=-1;b<=1;b++)if(rand()<.81)loaf(rack,.272*a,h+.068,.281*b,r(.103,.132))
 }
 for(let j=0;j<4;j++){
   let x=-4.181+.34*j
   rod(s,0xaa6336,[x,.993,-6.742],[x+.22,2.265,-7.169],.033,'wood')
   rod(s,0x6a3923,[x+.206,2.183,-7.18],[x+.202,2.069,-7.362],.048,'wood')
   box(s,0xe19251,x+.245,2.41,-7.212,.31,.462,.04,'wood',[-.26,0,-.2])
 }
 box(s,0x694027,-3.361,2.095,-7.343,2.57,.12,.124,'wood')
 let baker=figure(s,.092,.057,-5.98,{shirt:linen,pants:0x857056,skin:0x9c5531,hair:0x261811,beard:true,hairStyle:'crop',grip:.56})
 let bp=baker.root
 cyl(bp,0xf3efdc,0,1.739,.02,.114,.102,.123,'cloth')
 egg(bp,linen,0,1.784,.02,.117,.04,.125,'cloth')
 box(bp,0x176a70,0,.994,.146,.358,.69,.033,'cloth')
 for(let k of [-1,1]){
   box(bp,teal,.101*k,1.38,.099,.038,.2,.048,'cloth',[.23,0,-.2*k])
   baker.arm(k,[k*.255,1.139,.151],[k*.337,1.133,.421],k*.28)
   for(let j=0;j<4;j++)add(bp,'e',0xfff4d8,k*.354,1.096+j*.016,.45,.006,.004,.016)
 }
 let tray=group(bp,0,1.179,.43)
 for(let k of [-1,1])box(tray,0xa05d29,0,-.036,k*.198,.925,.041,.041,'wood')
 for(let i=-11;i<=11;i++)box(tray,0xd2a061,.041*i,0,0,.033,.042,.519,'wood')
 for(let a=-1;a<=1;a++)for(let k of [-1,1])loaf(tray,a*.275,.04,k*.118,.122,true)
 let crown=group(tray,.021,.098,.02)
 loaf(crown,0,.018,0,.135,true)
 animate(bp,t=>{
   let u=mod(t+3.32,8)
   crown.scale.y=1.11-.61*ss(1.2,6.51,u)+.61*ss(6.72,8,u)
   baker.head.rotation.x=.184+.144*S(t*1.19);baker.head.rotation.y=.184*S(t*.83)
   bp.rotation.y=.184+.31*S(.76*t)
 })
 for(let i=0;i<155;i++)rock(s,0xffeac7,r(-.73,.9),.053,r(-6.33,-5.06),r(.003,.018),.003,r(.004,.021))
 rug(s,1.51,2.45,-11.63,1.76,2.29,0x982a1c)
}
const rel=(x,y,z)=>[VX+x,fy+y,VZ+z],
 street=[rel(-13.19,1.65,.215),rel(.64,1.86,-.33),58,23],
 inside=[rel(1.21,1.65,-3.58),rel(-.63,1.43,-6.55),55,23.4],
 bakerView=[rel(.46,1.61,-4.23),rel(.12,1.4,-5.76),41,23.4]

// A produce cart, tethered where the shaded lane widens.
function handcart(p,x,z,y,a){
 let q=local(p,x,y,z,295);q.rotation.y=a
 let ash=0x887963,coal=0x3e3028
 egg(q,ash,0,.84,.38,.267,.335,.614)
 egg(q,0xb4a387,0,.744,.5,.255,.238,.464)
 egg(q,ash,0,1.113,.83,.176,.389,.195,'base',[.61,0,0])
 egg(q,ash,0,1.39,1.058,.138,.197,.195,'base',[.43,0,0])
 egg(q,0xd3b898,0,1.282,1.227,.119,.117,.158)
 for(let k of [-1,1]){
   egg(q,ash,k*.076,1.613,.974,.055,.179,.045,'base',[-.21,.24,-.26*k])
   egg(q,coal,.125*k,1.425,1.13,.019,.021,.024)
   egg(q,coal,.058*k,1.32,1.356,.016,.015,.023)
   for(let j of [-1,1]){
     let d=.38+j*.392
     rod(q,ash,[.149*k,.92,d],[.172*k,.403,d+.034*j],.088)
     rod(q,ash,[.172*k,.403,d+.034*j],[.178*k,.089,d+.064*k],.055)
     egg(q,coal,.178*k,.054,d+.064*k+.031,.075,.064,.107)
   }
   rod(q,0x80502b,[k*.367,.487,-1.73],[k*.313,.754,.77],.036,'wood')
   path(q,0x8c2720,[[k*.295,.729,.717],[k*.204,1.17,.771],[.0,1.31,.747]],.028,'cloth')
   path(q,0x673a21,[[k*.133,1.539,.923],[k*.147,1.297,1.179],[k*.119,1.3,1.299],[0,1.325,1.332]],.012)
   let xx=.553*k
   add(q,'t',0x30261e,xx,.421,-1.212,.393,.393,.878,'base',[0,PI/2,0])
   for(let i=0;i<12;i++)rod(q,0xca8540,[xx,.421,-1.212],[xx,.421+.395*C(PI*i/6),-1.212+.395*S(PI*i/6)],.019,'wood')
   for(let j=0;j<4;j++)box(q,j%2?0x196965:0x247f73,k*.496,.67+j*.094,-1.21,.047,.077,1.42,'wood')
   for(let j=0;j<4;j++)box(q,0x116365,0,.67+j*.094,-1.21+k*.694,1,.077,.042,'wood')
 }
 box(q,0xb87236,0,.56,-1.208,.991,.126,1.38,'wood')
 for(let j=0;j<86;j++){
   let a=r(-.38,.38),b=r(-1.8,-.66)
   add(q,'e',pick([0xe59729,0xdea636,0x99a234,0xffb235,0xba5420]),a,r(.917,1.038)+.165*C(a*4)*C((b+1.2)*2.4),b,.085,.09,.095)
 }
}
function buffalo(p,x,z,k){
 let q=local(p,x,-.49,z,432),c=0x493a31
 q.rotation.y=k
 egg(q,c,0,1.02,0,.46,.526,1.01,'wet')
 egg(q,0x3f322b,0,1.17,.597,.47,.49,.549,'wet')
 egg(q,c,0,1.013,1.119,.256,.345,.458,'wet',[.37,0,0])
 egg(q,0x806253,0,.826,1.488,.217,.139,.168)
 for(let s of [-1,1]){
   egg(q,0x201b19,s*.218,1.159,1.307,.04,.035,.042)
   egg(q,0x15130e,s*.088,.861,1.63,.043,.035,.014)
   egg(q,c,s*.331,1.191,1.021,.195,.068,.125,'base',[.2,.2,s*.23])
   let tip=[s*.232,1.33,1.072]
   for(let j=1;j<=9;j++){
     let a=j*2.38/9,v=[s*(.232+.43*S(a)),1.33+.24*(1-C(a))-.127*S(a),1.072-.52*j/9]
     rod(q,0x91836d,tip,v,.079-.007*j);tip=v
   }
   for(let f of [-1,1])rod(q,c,[s*.284,.921,.624*f],[s*.313,.092,.638*f],.102,'wet')
 }
 let tail=group(q,0,1.183,-.89)
 path(tail,c,[[0,0,0],[0,-.415,-.161],[.075,-.81,-.119]],.026)
 egg(tail,0x171614,.078,-.807,-.128,.064,.159,.063)
 animate(tail,t=>tail.rotation.z=.24*S(t*3+k)+1.15*pow(.5+.5*S(t*1.75+k),5)*S(t*11))
 for(let i=0;i<4;i++)add(q,'egSmall',0x588b85,0,.507,0,1.052+.251*i,1.55+.251*i,.16,'foam',[PI/2,0,0])
}
const caravan=(s,k=0)=>{
 const a=s/27
 return [212+(27+k)*S(a),1730+(27+k)*C(a),a+PI/2]
}
function dromedary(p,id){
 let q=local(p,212,36,1757,627),c=pick([0xb88351,0xbd884f,0xd2995b,0xbd7b42]),saddle=pick([0x91251d,0x146167,0x9e3022]),black=0x432b1d
 function o(...args){add(q,'e',...args)}
 o(c,0,1.447,-.02,.395,.41,.852)
 o(c,0,1.779,.065,.301,.42,.424)
 o(c,0,1.48,.648,.261,.329,.368)
 // S-shaped neck over the brisket, cheeks and split upper lip.
 o(c,0,1.698,.889,.177,.456,.216,'base',[.42,0,0])
 o(c,0,2.068,.99,.142,.379,.173,'base',[-.08,0,0])
 o(c,0,2.378,1.063,.15,.179,.211)
 o(c,0,2.337,1.246,.119,.113,.191,'base',[.21,0,0])
 o(0x77422a,0,2.278,1.377,.118,.081,.094)
 o(0xd6a36b,0,2.221,1.334,.098,.051,.129)
 for(let k of [-1,1]){
   o(c,.096*k,2.538,.977,.051,.086,.057)
   o(black,.137*k,2.431,1.113,.021,.027,.026)
   o(0x26150d,.073*k,2.305,1.449,.018,.018,.014)
   path(q,0x972219,[[.117*k,2.513,.905],[.152*k,2.339,1.12],[.106*k,2.306,1.342],[0,2.403,1.32]],.015,'cloth')
   path(q,dark,[[.11*k,2.29,1.344],[.27*k,1.94,.792],[.146*k,2.23,.19]],.012)
   for(let i=0;i<9;i++)o(pick([gold,red,teal]),.143*k,2.249+.164*i/8,1.208-.226*i/8,.037,.039,.043)
   for(let j=0;j<9;j++){
     o(pick([0xbc2832,0x1f7185,0xffb221]),k*.391,1.349,-.481+j*.118,.055,.061,.061)
     box(q,j%3?0xc0913b:linen,.392*k,1.597,-.449+j*.113,.026,.098,.102,'cloth',[.76,0,0])
   }
   box(q,saddle,.365*k,1.611,0,.065,.525,1.014,'cloth')
   for(let j of [-1,1])box(q,0xd3a64f,.408*k,1.601+.183*j,0,.026,.053,1,'cloth')
 }
 o(saddle,0,1.935,0,.421,.202,.599,'cloth')
 rod(q,black,[0,1.923,-.41],[0,2.227,-.41],.059,'wood')
 rod(q,black,[0,1.902,.32],[0,2.215,.32],.047,'wood')
 path(q,c,[[0,1.56,-.79],[0,1.283,-.938],[.038,.83,-.857]],.029)
 o(black,.035,.813,-.859,.067,.149,.071)
 let rider=figure(q,0,1.219,-.087,{shirt:pick(colors),pants:0x344052,skin:0xc88a62,scale:.965,hairStyle:'crop'})
 for(let b of [-1,1]){
   rider.leg(b,[.383*b,.694,.228],[.485*b,.13,.104])
   rider.arm(b,[.234*b,1.102,.114],[.115*b,1.091,.393])
 }
 cyl(rider.head,0xdebc7c,0,.069,0,.192,.025,.181,'cloth')
 cyl(rider.head,0xdcb879,0,.133,0,.118,.141,.116,'cloth')
 let legs=[]
 for(let k of [-1,1])for(let f of [-1,1]){
   let limb=group(q,.209*k,1.35,.536*f)
   egg(limb,c,0,-.182,0,.156,.376,.176)
   rod(limb,c,[0,-.3,0],[0,-.739,.068*f],.073)
   egg(limb,0x986338,0,-.713,.068*f,.094,.11,.101)
   rod(limb,c,[0,-.747,.068*f],[0,-1.26,0],.05)
   let pad=group(limb,0,-1.28,.03)
   egg(pad,0x744329,0,0,.043,.091,.078,.141)
   legs.push({k,f,limb,pad})
 }
 animate(q,t=>{
   let s=t-23-3.82*id,[x,z,yaw]=caravan(s),y=height(x,z),b=.023*S(s*7)
   q.position.set(x,y+b,z);q.rotation.y=yaw;rider.root.rotation.x=.032*S(s*4)
   for(let {k,f,limb,pad} of legs){
     let u=mod(s/1.91+.5*(k>0)+.126*(f>0),1),v=cl((u-.61)/.39),stride=.56-1.91*u+1.91*ss(0,1,v)
     limb.rotation.x=-atan2(stride,1.35)
     let [a,bz]=caravan(s+.536*f+stride,-k*.21),h=height(a,bz)
     limb.scale.y=Math.hypot(1.35+b+y-h-.203*S(PI*v),stride)/1.35
     pad.scale.y=.84+.16*S(v*PI);pad.rotation.x=-limb.rotation.x
   }
 })
}
function riverLife(p){
 handcart(p,VX-5.24,VZ+.289,fy,-PI/2-.26)
 let trader=figure(local(p,VX-5.96,fy,VZ-.597,185),0,0,0,{shirt:0xe5bb69,skin:0xab6537,pants:0x254756,hairStyle:'crop',yaw:-.93,beard:true})
 trader.arm(1,[.341,1.139,.109],[.496,1.134,.319])
 trader.arm(-1,[-.411,1.162,.018],[-.167,1.004,.108])
 path(trader.root,0x804828,[[.496,1.134,.319],[.469,.977,.606],[.192,1.298,.856]],.016)
 animate(trader.root,t=>{trader.head.rotation.y=.418+.39*S(.97*t);trader.head.rotation.x=.07+.11*S(t*.68)})
 handcart(p,VX+28.5,VZ-.36,fy,PI/2)
 for(let [x,k] of [[-351,.83],[-342,1.91],[-334,2.15],[-377,1.7],[-409,-1.05]])buffalo(p,x,bank(x)-canal(x),k)
 for(let i=0;i<5;i++)dromedary(p,i)
 // Surface tracks are anchored to absolute stride positions behind the caravan.
 let prints=local(p,212,35.2,1730,230),pads=new T.InstancedMesh(geos.e,mat('sand'),152),pad=new T.Object3D
 prints.add(pads)
 for(let j=0;j<pads.count;j++)pads.setColorAt(j,new T.Color(0x976638))
 pads.boundingSphere=new T.Sphere(V(),30)
 animate(prints,t=>{
   for(let j=0;j<76;j++){
     let step=floor((t-23)/.955)-j,u=step*.955,[x,z,a]=caravan(u,step%2?.205:-.205),age=t-23-u
     pad.rotation.y=a
     pad.scale.set(.051*(1-.99*ss(18,72,age)),.011,.144*(1-.99*ss(14,65,age)))
     for(let i=0;i<2;i++){
       pad.position.set(x-212+C(a)*(i-.5)*.079,.018,z-1730-S(a)*(i-.5)*.079)
       pad.updateMatrix();pads.setMatrixAt(j*2+i,pad.matrix)
     }
   }
   pads.instanceMatrix.needsUpdate=true
 })
}

// The timber landing is also a little fruit market. Hang produce baskets at the edge of the deck.
function wharf(p){
 let s=local(p,HX,0,bend(HX),355);s.rotation.y=head
 for(let x of [-.31,.69])for(let z of [-3.93,.97]){
   rod(s,0x643b1d,[x,.37,z],[x,2.964+.108*x,z],.049,'wood')
   rod(s,0x664529,[x-.42,2.861+.118*x,z],[x+.43,2.965+.114*x,z],.035,'wood')
 }
 for(let j=0;j<12;j++){
   let z=-4.25+j*.472
   box(s,j%3===1?0xf3e0b4:0x98432a,.18,2.995,z,1.93,.037,.477,'cloth',[0,0,.121])
   box(s,j%3===1?0xf3e0b4:0xad4930,-.787,2.784,z,.044,.182,.477,'cloth')
 }
 for(let i=0;i<4;i++){
   let z=i===3?.487:-3.543+.672*i
   cyl(s,0xa96e39,-.16,.76,z,.284,.34,.284,'wood')
   for(let j=0;j<=8;j++)add(s,'egSmall',j%2?0xd39a54:0xbc8546,-.16,.594+.042*j,z,.276,.276,.31,'base',[PI/2,0,0])
   for(let n=0;n<26;n++){
     let a=r(0,TAU),d=r(.035,.237)
     add(s,'e',pick([0xee9224,0xf1bf35,0x68922e,0xd37f1d]),-.16+d*C(a),1.088-d*.55,z+d*S(a),.059,.063,.064)
   }
 }
 let worker=figure(s,-.986,.551,-3.1,{shirt:0xe5d9b8,skin:0x955336,pants:0x407486,yaw:-1.59,hairStyle:'bun',scale:.95})
 worker.arm(-1,[-.413,1.192,-.03],[-.153,.976,.122])
 worker.arm(1,[.287,1.155,.143],[.24,1.136,.453])
 egg(worker.root,0xe99424,.224,1.16,.498,.057,.058,.065)
 animate(worker.root,t=>{
   let j=ss(1.06,1.44,mod(t-22.57,TAU/.145))*(1-ss(1.75,2.18,mod(t-22.57,TAU/.145)))
   worker.head.rotation.y=.24+.22*S(t*.96);worker.head.rotation.x=.042+.32*j
 })
 for(let i=0;i<9;i++)add(s,'egSmall',0x8b7043,-2.215,.576+i*.015,1.025,.296-i*.009,.265-i*.008,.32,'base',[PI/2,0,0])
 for(let j=0;j<3;j++)jug(s,-1.48+.241*j,.542,.318+.28*j,.81,pick([0x994329,teal,0xae5d2e]))
 let bankLife=local(p,-347,0,2878,424)
 // Cattle egrets and reed beds tucked into the shallow margins.
 for(let i=0;i<1200;i++){
   let x=r(-462,-219),d=canal(x)+pick([-1,1])*r(2.6,8),z=bank(x)-d
   let y=height(x,z),h=r(.41,1.04)
   if(y>0&&noise(x*.22,z*.41)<.31)continue
   add(bankLife,'egReed',pick([0x597928,0x668528,0x879434,0xa7ae44]),x+347,y-.087,z-2878,h,h,h,'leaf',[0,r(0,6),0])
 }
 for(let j=0;j<28;j++){
   let x=j<3?[-401,-379,-342][j]:r(-478,-223),d=j<13?r(-.44,1):canal(x)+r(2.58,2.92),z=bank(x)-d
   if(abs(x-HX)<8.6)continue
   let y=height(x,z)
   let a=x+347,b=z-2878,t=j%2?1:-1
   add(bankLife,'e',linen,a,y+.32,b,.098,.12,.237,'base',[.22*t,0,0])
   path(bankLife,linen,[[a,y+.33,b+t*.11],[a,y+.47,b+t*.21],[a,y+.61,b+t*.18],[a,y+.67,b+t*.24]],.033)
   egg(bankLife,linen,a,y+.665,b+t*.24,.052,.055,.071)
   rod(bankLife,0xbb7c22,[a,y+.67,b+t*.27],[a,y+.643,b+t*.431],.014)
   for(let k of [-1,1])rod(bankLife,dark,[a+k*.027,y-.015,b+k*.027],[a+k*.027,y+.314,b],.009)
 }
 // Young palms and orchard trees break up the long outside bank.
 for(let j=0;j<226;j++){
   let x=r(-979,1000),z=bank(x)+width(x)+r(6,64)
   if(!ok(x,z,24))continue
   if(j%3===1)palm(p,x,z,r(4,9))
   else{
     let y=height(x,z)
     rod(p,dark,[x,y-.33,z],[x,y+3.11,z],.159,'wood')
     for(let i=0;i<4;i++)rock(p,pick([0x507335,0x345625,0x598126]),x+r(-1.2,1.2),y+r(2.6,4.8),z+r(-1,1),2.06,2.23,1.96,'leaf')
   }
 }
 for(let j=0;j<45;j++){
   let x=r(-450,-205),z=bank(x)-r(21,42)
   if(abs(x+280)<7)continue
   if(j%3===0)palm(p,x,z,r(5,11),true)
   else{
     let y=height(x,z)
     rod(p,dark,[x,y-.24,z],[x,y+3.16,z],.179,'wood')
     for(let i=0;i<6;i++)rock(p,pick([0x3d7529,0x265d26,0x49731f]),x+r(-1.6,1.6),y+r(3,5),z+r(-1.5,1.5),2.53,2.03,2.33,'leaf')
   }
 }
 for(let j=0;j<142;j++){
   let x=r(-446,-188),z=bank(x)-r(12,42)
   if(abs(x+284)<11)continue
   let y=height(x,z)
   for(let k=0;k<19;k++){
     let a=x+r(-4.7,4.7),b=z+r(-1.15,1.15),h=r(.49,1.06)
     add(bankLife,'egReed',pick([0x778527,0x8e9528,0xaaae36,0xb4a33b]),a+347,height(a,b)-.08,b-2878,h,h,h,'leaf',[0,.76,k*.02])
   }
 }
}
function landing(p){
 // A timber landing shared by a rowing skiff and the field crews. Its long axis is normal to the bank.
 const x=-382,z=bank(x),q=local(p,x,0,z,1470);q.rotation.y=.325
 let skiff=group(q,.64,.012,10.66)
 skiff.rotation.y=PI/2
 shell(skiff,6.94,.873,0x187573,true)
 let derrick=0x4c3021
 for(let j=0;j<26;j++)box(q,pick([0x8b552d,0xa36d36,0x774229]),0,.61,j*.211+3.761,7.716,.14,.201,'wood')
 for(let j=0;j<37;j++)box(q,pick([0x9d6431,0xb68144,0x884523]),-.49,.61+.024*j,3.562-j*.203,1.62,.151,.193,'wood')
 for(let k of [-1,1]){
   rod(q,derrick,[-.49+.71*k,.399,3.93],[-.49+.71*k,1.331,-4.12],.127,'wood')
   for(let a of [3.81,6.29,9.08]){
     for(let n of [1.329,3.62]){
       cyl(q,derrick,k*n,-.67,a,.122,3.56,.122,'wood')
       for(let j=0;j<3;j++)add(q,'egSmall',rope,k*n,.839+j*.056,a,.137,.137,.287,'base',[PI/2,0,0])
     }
   }
   rod(q,0xb1935b,[k*3.62,.96,9.08],[.64+k*3.47,.896,10.66],.029)
   rod(q,0x734829,[k*3.33,.61,3.93],[k*3.33,3.41,3.93],.068,'wood')
   rod(q,0x734829,[k*3.33,.63,5.96],[k*3.33,3.11,5.96],.071,'wood')
   if(k>0)for(let i=0;i<8;i++)add(q,'egSmall',0x6d4a2d,-2.56,.743+.032*i,7.25,.396,.349,.493,'base',[PI/2,0,0])
 }
 for(let i=0;i<20;i++){
   let xx=-3.46+i*.367
   box(q,i%4===0?0x167476:0xd7bd7b,xx,3.25,4.936,.383,.045,2.81,'cloth',[.141,0,0])
   box(q,i%4===0?0x125559:0xcaa669,xx,2.948,6.316,.381,.224,.037,'cloth')
 }
 for(let j=0;j<5;j++){
   let a=2.43+.58*(j%2),b=4.4+.62*floor(j/2)
   cyl(q,0xa8784b,a,.978,b,.282,.586,.282,'wood')
   for(let k=0;k<7;k++)add(q,'egSmall',k%2?0xaf793e:0xe0a95b,a,.763+k*.083,b,.29,.293,.508,'wood',[PI/2,0,0])
   for(let k=0;k<10;k++)add(q,'e',pick(spice),a+r(-.19,.19),1.303,b+r(-.19,.19),.08,.09,.08)
 }
 for(let i=0;i<6;i++)jug(q,-2.93+r(-.31,.44),.682,4+i*.397,r(.87,1.4),pick([teal,0xb75d38,0xb98b54]))
 for(let [a,b,c,ang] of [[-.864,8.17,linen,-.34],[1.15,7.71,0xb0452b,2.46],[2.17,6.43,0xf2be61,1.62],[-1.41,5.34,0x51838e,-.7]])person(q,a,.684,b,1,c,0x9b542d,ang,{pose:'hip',style:'skirt',pants:c})
 person(skiff,-.11,.33,1.16,.97,linen,0x86442a,1.87)
 for(let k of [-1,1]){
   rod(skiff,0xa76537,[-.26,.94,.3*k],[-1.92,-.03,.984*k],.034,'wood')
   box(skiff,0xb57e44,-1.81,.012,.932*k,.541,.051,.19,'wood',[0,.38*k,.49])
 }
 animate(skiff,t=>{skiff.position.y=.021+.047*S(2.17*t);skiff.rotation.set(.036*S(2.03*t),PI/2+.024*S(1.49*t),.038*C(1.91*t),'YXZ')})
 for(let [a,d,h] of [[-409,11,8.4],[-403,10,11.2],[-400,15,8.3],[-388,12,13.7],[-386,13,9.5],[-374,10,8.7],[-360,10,13.3],[-337,18,9.7],[-336,16,7.3],[-312,22,13.6],[-310,18,10.5]])palm(p,a,bank(a)-d,h,true)
 // Workers between the ditch and the wet verge.
 for(let i=0;i<31;i++){
   let a=r(-421,-243),b=bank(a)-r(5.38,16.4)
   if(abs(a-x)<7||abs(a-HX)<6)continue
   person(p,a,height(a,b),b,r(.91,1.01),pick([0x8e442c,linen,0x264560,teal,0xc19046]),0x935035,r(-3,3),{style:'skirt',pants:pick([0x326374,0x74432b,0xe0cdaa])})
 }
}
const match=[[-420,7.3,2980],[-363,2.55,2898],38,22.68],back=[[508,139,1271],[215,28,1910],52,23],
 hero=(t,eye,target,fov)=>[world(t,...eye),world(t,...target),fov,t],
 chase=(t,eye,target,fov)=>[t-20,...hero(t,eye,target,fov).slice(0,3)],
 action=hero(22.57,[-3.57,1.124,-3.831],[.06,1.71,-1.15],39),
 macro=hero(22.57,[-1.41,1.65,-1.88],[.13,1.864,-1.44],31),
 wash=[[-292.05,4.15,2871.4],[-284.56,.84,2869.2],54,24.11],
 keys=[[.96,[-425,12.3,2993],[-363,3.4,2907],45],[1.31,...match.slice(0,3)],
 chase(21.82,[-8.54,2.05,-10.4],[0,2.7,-.21],48),
 chase(22.25,[-2.41,1.48,-4.1],[.06,1.86,-1.39],46),
 chase(22.62,[-1.67,1.47,-2.03],[.13,1.84,-1.39],43),
 chase(23.11,[-2.74,1.44,-1.81],[.05,1.74,-1.31],45),
 chase(23.53,[-4.17,3.08,-6.58],[.04,1.13,-2.34],49),
 [3.96,[-288.9,2.76,2872.6],[-284,.32,2868.05],52],
 [4.27,[-291,4.91,2870.4],[-281.5,1.12,2864],52],
 [4.69,[-228,58,2946],[-74,9,2540],53],
 [5.14,[-102,192,3211],[32,29,2810],59]]
register(1,{height,color,cut,seaColor:0x0b4260,build(p){farms(p);plateau(p);river(p);cairo(p);streetScene(p);riverLife(p);wharf(p);landing(p)},views:{match,back,street,macro,inside,action,wash,baker:bakerView,caravan:[[215,36.62,1764.1],[210.7,36.95,1757],42,23],sphinx:[[149,31.18,2212],[175,27,2156],42,23],canal:[[-347,1.71,bank(-347)-canal(-347)+2.33],[-351,.68,bank(-351)-canal(-351)],41,23]},keys,interact:'Open the bread oven'})
})();
