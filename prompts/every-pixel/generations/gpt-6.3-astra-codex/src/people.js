function drape(rows,c,depth=.76,amount=.062,freq=14,detail=1,tag=5){
 let phase=rnd(0,TAU),n=detail?63:31;
 return grid(n,detail?47:18,(u,v)=>{
 let t=v*(rows.length-1),k=min(rows.length-2,floor(t)),s=t-k;
 let [y,r,dx,dz]=[0,1,2,3].map(j=>mix(rows[k][j]||0,rows[k+1][j]||0,s));
 let a=u*TAU,A=a+.19*sin(v*4.+a)+.034*sin(8*a+v*7);
 let radial=sin(A*freq+phase)+.45*cos(A*(freq+4)-v*3)+.26*sin(a*29+11*v);
 let wrinkle=sin(v*49+4*sin(a*3+v*7)+2.4*sin(a*6))*.63+.34*cos(v*63+a*6);
 let w=amount*(.56*radial+.19*wrinkle)+.006*fbn(sin(a)*7,v*9,cos(a)*5);
 return [dx+r*(1+w)*sin(a),y+r*amount*(.51*sin(a*4+v*3)+.37*sin(9*a-v*5)),dz+r*(1+w)*depth*cos(a)]
 },c,tag)
}
function hand(p,j,skin,job,hero){
 // The metacarpals form a shallow arch. Flex the fingers independently about their three joints.
 let [x,y,z]=p,upward=job==='prayer'||job==='raise',relaxed=job==='rest'||job==='watch';
 let dir=upward?1.19:relaxed?-1.19:job==='fan'?.18:job==='bow'?-.12:job==='spool'?.11:job==='lamp'?.018-.141*j:.081;
 let roll=job==='bow'?1.31*j:job==='prayer'?.04*j:job==='fan'?-.073*j:.174*j;
 at(x,y,z,0,g=>{
 g.rotation.set(dir,0,roll);
 egg(0,0,-.009,.0225,.039,.037,skin,6,.048,0,.167*j);
 egg(-.012*j,.014,-.007,.016,.023,.024,tone(skin,1.05),6,.11);
 let flex=upward?.08:relaxed?.34:job==='lamp'?.454:job==='bow'?.22:job==='net'?.66:.96;
 for(let k=0;k<4;k++){
 let a=(k-1.5)*.0171,l=[.054,.064,.073,.068][k],r=[.0073,.0089,.0092,.0081][k];
 if(job==='lamp')flex=.281+.123*(1.+cos(k*.94));
 let d=(k-1.76)*.079*(upward?1.91:job==='lamp'?1.87:1)*(1-flex);
 let start=[.002*j,a,-.013-.011*cos(a*45)],joint=[.010*j,a+.001*sin(k*2),start[2]-.013],pts=[start,joint];
 let orient=0;
 for(let b=0;b<3;b++){
 orient+=flex*[.561,1.497,.817][b]+.073*sin(k+1.6*b)-.043+.036*(3-k);
 let len=l*[.456,.303,.241][b];
 let a1=[joint[0]-len*sin(orient)*j,joint[1]+len*d,joint[2]-len*cos(orient)];
 if(b===2&&hero){
 let center=V(...a1).lerp(V(...joint),.37);
 egg(center.x+.72*r*j*cos(orient),center.y,center.z-.72*r*sin(orient),.0023,r*.638,.0068,rgb(skin,0xe7b4a1,.34),6,0,j*orient,0)}
 pts.push(a1);joint=a1;
 }
 sweep(pts,[r*1.113,r*1.081,r,r*.9,r*.675],skin,6,hero?11:5,hero?18:6,(a,t,r)=>[r*.996,r*(1+.059*cos(t*19))]);
 if(hero)egg(...joint,.68*r,.714*r,.688*r,skin,6);
 }
 let thumb=[[-.011*j,.014,.006],[-.028*j,.028,-.013],[-.031*j,.043,-.033],[-(.034-.021*flex)*j,.039,-.052]];
 sweep(thumb,[.016,.0123,.0105,.0087],skin,6,hero?11:6,12);
 egg(...thumb[3],.009,.0082,.0085,skin,6)
 })
}
function actor(x,y,z,yaw,opt={}){
 let i=ix,num=stat.people++,kid=!!opt.kid,walk=opt.walk||0,woman=kid||!!opt.woman,job=opt.job||'watch',hero=!!opt.hero;
 let skin=opt.skin||pick(i===2||i===4?[0x92604b,0x915d49,0x714435,0x95634f]:[0xbc8871,0xb57d69,0xcd9780,0x965c45]),hair=kid?0x583222:pick([0x34251f,0x352724,0x49332a,0x211d1e]),shirt=opt.color||pick(costumes[i]),belt=opt.sash||pick([0xac6021,0x7c211c,0x542d25,0x144343]),pants=kid?0x305775:pick([0x2c3540,0x413733,0x362624,0x303543]),ph=rnd(0,6.28);
 let scale=opt.scale||(kid?.792:rnd(.93,1.06)),robe=(woman&&!kid&&i!==2)||i===3||i===4,lean=opt.lean||0;
 let grp=at(x,y,z,yaw,g=>{
 const stride=walk?walk*3.95/scale:0;
 for(let j of [-1,1]){
 let leg=at(j*.085,.882,j*(kid?.029:.012),0,()=>{
 let calf=at(0,-.429,0,0,()=>{
 if(!robe) drape([[-.355,.059,0,.018],[-.342,.061,0,.015],[-.312,.063,0,.014],[-.298,.069,0,.016],[-.277,.063,0,.012],[-.215,.074,0,.019],[-.133,.079,0,.018],[-.061,.071,0,.009],[-.029,.077,0,-.002],[.018,.071,0,-.011],[.048,.066,0,-.003]],pants,1.146,.107,9,hero);
 else sweep([[0,-.36,.02],[0,-.21,.025],[0,0,0]],[.043,.064,.061],i===3?skin:pants,i===3?6:5,12,8);
 let shoe=i===3?skin:0x3c281e;
 egg(0,-.383,-.031,.055,.054,.125,shoe,1,-.067);
 egg(0,-.401,-.106,.057,.034,.079,shoe,1);
 egg(0,-.429,-.05,.059,.016,.143,0x1a1211,1);
 if(kid){
 let hem=drape([[-.348,.061,0,.01],[-.337,.062,0,.01],[-.313,.069,0,.009]],tone(pants,.78),1.17,.037,7,hero);
 for(let s of [-1,1])bend([[s*.053,-.329,.012],[s*.061,-.21,.017],[s*.068,-.123,.017],[s*.069,-.063,.022],[s*.066,.011,0]],.0028,0x71706a,5,5)
 }
 if(hero&&i!==3)for(let k=0;k<5;k++)rod([-.035,-.347-k*.004,.012-k*.021],[.036,-.347-k*.004,-.01-k*.021],.0023,0x916442,1)
 });
 if(!robe)drape([[-.471,.069,0,.006],[-.449,.076,0,.004],[-.428,.073,0,-.002],[-.389,.071],[-.346,.074],[-.281,.079],[-.172,.083],[-.089,.082],[.002,.067]],pants,1.13,.07,9,hero);
 if(walk)acts.push(q=>{let a=ph+q*stride*1.44;calf.rotation.x=-.051-(robe?.19:.62)*max(0,-cos(a)*j)**2})
 else calf.rotation.x=-.064*(1+j)
 });
 if(walk)acts.push(q=>{let a=ph+q*stride*1.44;leg.rotation.x=.049+(robe?.165:.321)*sin(a)*j;leg.position.y=.863+.023*cos(2*a)})
 else{leg.rotation.z=j*(kid?.159:.056+.033*sin(ph));leg.rotation.x=j*(kid?.206:robe?.081:.143+.086*sin(ph))+(kid?.109:robe?.024:.071)}
 }
 if(robe){
 let skirt=drape([[.027,.306],[.075,.294],[.216,.286],[.38,.256],[.61,.229],[.798,.218],[.936,.206],[.991,.186],[1.022,.163]],tone(shirt,i===3?.71:.936),.859,.142,13,hero,(i===5||i===1)?32:5);
 if(walk)patch(skirt,(a,k,u,v)=>{
 let s=1.-S(.04,.73,v);a.position.setZ(k,a.position.getZ(k)*(1+.284*s)+.013*s)
 });
 acts.push(q=>{skirt.rotation.x=.017*sin(2*q+ph);skirt.rotation.y=(walk?.132:.033)*sin(2.21*q+ph)})
 }
 let upper=at(0,.914,0,0,body=>{
 let shift=.914;
 let rows=[[kid?.704:.811,kid?.273:.211],[kid?.73:.842,kid?.272:.209],[.938,kid?.236:.196],[.985,kid?.222:.186],[1.027,kid?.217:.169],[1.064,kid?.211:.164],[1.124,kid?.205:.156],[1.191,kid?.199:.169],[1.238,.177,0,woman?-.016:0],[1.285,.185,0,-.013],[1.321,.192],[1.349,.187],[1.373,.154],[1.401,.107],[1.43,.058]].map(([y,r,x,z])=>[y-shift,r*(woman&&!kid?.931:1)*(.994+.039*sin(ph)),x,z]);
 if(robe)rows=rows.slice(4).map(([y,r,...rest])=>[y,r,...rest]);
 let gala=(i===5||i===1)&&woman;
 let torso=drape(rows,shirt,kid?.779:woman?.738:.709,kid?.115:i===4?.099:.079,kid?9:13,hero,gala?32:5);
 if(kid)patch(torso,(a,k,u,v)=>{
 let x=a.position.getX(k),y=a.position.getY(k),z=a.position.getZ(k),d=sin(u*TAU*5+v*4),r=sin(u*TAU*12+v*6);
 let wind=.029*(1-S(.012,.443,y));
 a.position.setXYZ(k,x-wind*(.57+.37*d),y+.008*d,z+wind*(.31+.28*r)+.009*sin(v*23+u*12.56637)+.017*(1-v));
 });
 if(!kid&&robe){
 // A second, bias-cut length of cloth wraps one shoulder.
 let edge=i===3?tone(shirt,.623):tone(belt,1.327);
 let shawl=(u,v)=>{let t=v*PI,r=.056+.043*sin(t),a=.169-.287*v,j=.11*sin(t);
 let X=(i===3?1:-1)*(a+r*(u-.5)*1.41);
 let Y=.496-.403*v+.022*sin(PI*u)*sin(t)+.012*sin(14*u+5*v);
 let Z=-.034-.117*sin(t*.827)-.012*sin(9*u+v*3.72);
 return [X,Y,Z]};
 grid(19,43,shawl,i===3?tone(shirt,.738):tone(shirt,1.12),5);
 for(let a of [.02,.924,.994])bend(Array.from({length:19},(_,j)=>shawl(a,j/18)),a<.1?.006:.003,edge,5,5);
 if(i===3){
 let fold=(u,v)=>{let t=PI*v;return [.158-.214*v-.189*u-.031*sin(t*2),.493-.439*v+.023*sin(t*1.53+u*3)+.01*sin(u*19+v*3),.016+.113*pow(sin(PI*.71*v),.58)+.012*sin(18*u+v*6)]};
 grid(26,32,fold,tone(shirt,.872),5);
 for(let j=0;j<6;j++)bend(Array.from({length:14},(_,l)=>fold(.019+.048*j,l/13)),.0045,tone(shirt,.623),5,5)
 }
 if(i===5||i===1){
 let bow=at(0,.135,.163,0,()=>{
 for(let j of [-1,1]){
 let k=grid(28,21,(u,v)=>[j*(.024+.13*sin(v*PI)+.027*cos(u*PI)),.139*(u-.5)*(.41+.68*sin(PI*v))-.037*sin(v*PI),.063*sin(v*2*PI)+.009*sin(u*16+v*3)+.013*cos(v*5.*PI+u*1.7)],belt,5);
 let tail=grid(11,29,(u,t)=>[j*(.009+.039*u+.111*t+.009*sin(u*7+t*11)),.012-t*.29+.046*sin(PI*u)*t,.028+.043*sin(t*3.29)+.018*cos(u*8+t*6)],belt,5);
 }
 egg(0,.011,.045,.051,.044,.056,tone(belt),5)
 });bow.rotation.z=.12
 }
 }
 if(kid){
 // Both fell seams follow actual vertices of the moving drape and turn under the hem.
 let a=torso.geometry.attributes.position;
 let pt=(j,k)=>V().fromBufferAttribute(a,(47-k)*64+j).toArray();
 for(let x of [9,54]){
 let p=Array.from({length:35},(_,k)=>pt(x,k));
 bend(p,.0029,0xc37d19,5,6);
 let p2=p.map(([x,y,z])=>[x+.0021,y,z+.001]);
 for(let i=0;i<31;i+=2)rod(p2[i],p2[i+1],.00082,0xf1b538,5)
 }
 let tab=(t,u)=>{let y=18+t*4.4,k=floor(y),x=(u-.5)*12+(u<.5?63:0);
 let j=floor(x),a=V(...pt(j,k)).lerp(V(...pt((j+1)%63,k)),x-j),b=V(...pt(j,k+1)).lerp(V(...pt((j+1)%63,k+1)),x-j);let pos=a.lerp(b,y-k);
 pos.z+=.011+.004*sin(PI*u);
 return pos.toArray()};
 grid(39,7,(u,v)=>tab(v,u),0xc2831f,5);
 for(let h of [.06,.94])bend(Array.from({length:24},(_,j)=>tab(h,j/23)),.00161,0xe7bb65,5);
 for(let h of [.109,.891]){let [x,y,z]=tab(.51,h);egg(x,y,z+.006,.012,.012,.0047,0x845127,3)}
 for(let h of [0,1,2])bend(Array.from({length:64},(_,j)=>pt(j,h)),h===0?.0047:.0023,h===1?0xea9e1f:0xb87315,5,5);
 }else if(i!==2){
 drape([[.039,.231],[.076,.227],[.126,.208],[.151,.202],[.186,.191]],belt,.901,.025,12,hero);
 for(let j=0;j<2;j++)bend([[(j===1?.152:-.143),.478,-.046],[.009,.36,-.154],[-.066,.286,-.147],[-.133,.171,-.093]],.0096,j?shirt:belt,5)
 }else for(let j=0;j<6;j++)egg(.011,.122+j*.049,-.132,.007,.008,.005,0xc3ab80,3);
 sweep([[0,.427,.004],[0,.469,.001],[0,.49,-.002],[0,.517,-.009],[0,.551,-.013],[0,.582,-.02],[0,.612,-.023]],[.068,.067,.058,.051,.049,.052,.045],skin,6,31,23,(a,t,r)=>{
 let muscle=.0013*cos(a*3+.63*sin(t*3))+.0026*pow(max(0,cos(a*4.-.73*t)),3)*sin(t*PI);
 return [(r+muscle)*(woman?.867:1.022),(r+muscle)*1.033]});
 if(i===3)run(6167+num,()=>{
 let edge=tone(shirt,.947),fold=drape([[.406,.164],[.433,.151],[.451,.138],[.476,.103],[.497,.083],[.518,.068]],edge,.934,.077,8,hero);
 fold.rotation.z=.13;
 bend([[-.072,.509,.043],[-.086,.478,-.061],[-.046,.419,-.129],[.018,.365,-.146],[.085,.282,-.138]],.0118,tone(shirt,.803),5,7);
 });
 if(kid){
 grid(49,27,(u,t)=>{
 let a=(u-.5)*2.48,b=.178+.078*sin(t*PI);
 return [b*sin(a),.511-.202*t+.097*(1-cos(a))*t+.017*sin(a*6+t*5),(.117+.118*sin(t*PI*.83))*cos(a)+.036+.017*sin(a*4+t*6)]},tone(shirt,.77),5);
 for(let k=0;k<2;k++)bend(Array.from({length:35},(_,j)=>{let a=(j/34-.5)*2.48;return [.174*sin(a),.316+.098*(1-cos(a))+.017*sin(a*6+5)+k*.009,.176*cos(a)+.036+.017*sin(a*4+6)]}),.004,0xb9761a,5)
 }
 if(gala){
 let collar=drape([[.417,.133],[.442,.127],[.465,.114],[.503,.082],[.521,.078]],tone(shirt,.87),.948,.031,6,hero);collar.position.z=-.009;
 for(let j of [-1,1])bend([[.069*j,.503,-.071],[.083*j,.421,-.118],[.022*j,.364,-.163],[-.099*j,.251,-.126]],.0047,0xb98a46,5,6)
 }
 if(kid||i===4){
 let cloth=kid?0xb21611:[0x182948,0x955f39,0xaf9b73,0x253c71][num%4];
 for(let k=0;k<3;k++){
 let loop=drape([[.458+k*.018,.13-k*.008],[.511+k*.019,.146-k*.012],[.55+k*.016,.101-k*.008]],tone(cloth),.91,.066,11,hero);loop.rotation.z=.067*(k-1)
 }
 for(let m=0;m<(kid?2:1);m++){
 let tail=grid(9,56,(u,t)=>[-.023-t*(kid?.704+m*.158:.49),.538-t*.147-.061*sin(t*7+m)+.029*cos(12*t+3*u)+(u-.5)*(.087+.032*sin(t*6)),.113+.131*t+.069*sin(t*10+m)+.043*sin(u*4.+t*11)],cloth,9);
 acts.push(q=>tail.rotation.x=.096*sin(q*3+m))
 }}
 let head=at(0,kid?.574:i===3?.516:.531,-.025,0,()=>{
 headStudy(i,skin,hair,woman,kid,hero);
 if(i===4||opt.wrap){
 let dye=opt.wrap||[0x242c4a,0xbe9866,0xcdbea0,0x2a435d,0x702e23][num%5];
 for(let k=0;k<5;k++){let g=drape([[.149,.096],[.16,.107],[.189,.102],[.201,.087]],k===4?0xbaa17b:dye,1.19,.051,11,hero);g.position.y=k*.017;g.rotation.z=.142*sin(k*4+num*.57)}
 egg(0,.242,0,.093,.045,.108,dye,5);
 if(i==4&&num%3!==1)for(let k=0;k<3;k++)egg(0,.033+k*.014,-.016,.09,.039,.128,tone(dye,.737),5,.173);
 }
 },kid?1.319:1);
 acts.push(q=>{head.rotation.y=(opt.turn||0)+.17*sin(q*1.79+ph)+.058*sin(q*3.71+ph);head.rotation.x=kid?.294+.11*sin(q*5.67):(.018+(opt.tilt||0)+.068*cos(q*1.67+ph)+(job==='bow'?-.132*S(1.22,2.78,q):0));head.rotation.z=.039*sin(q*2+ph)});
 for(let j of [-1,1]){
 let shoulder=[j*(woman?.144:.166),.407,.007],elbow=[j*(.217+.036*sin(j+ph)),.116+j*.024,-.059+.043*sin(ph)],wrist=[j*.224,.014+.07*j*sin(ph),-.283+.019*j];
 if(walk||job==='rest')wrist=[j*.218,-.127,-.091];
 if(kid){elbow=j>0?[.318,.476,-.21]:[-.387,.279,-.053];wrist=j>0?[.351,.716,-.466]:[-.572,.124,-.195]}
 if(job==='lamp'||job==='net'){elbow=[j*.228,.167+j*.024,-.159];wrist=[j*.136,.312+j*.068,-.411]}
 if(job==='raise'){elbow=[j*.251,.531+.036*j,-.213];wrist=[j*.213,.732+.031*j,-.346]}
 if(job==='staff'&&j>0){elbow=[.267,.193,-.163];wrist=[.316,.289,-.416]}
 if(job==='fan'){elbow=j>0?[ .268,.341,-.171]:[-.255,.118,-.001];wrist=j>0?[.261,.503,-.341]:[-.089,.115,-.203]}
 if(job==='haul'){elbow=j>0?[.216,.322,-.243]:[-.212,.179,-.17];wrist=j>0?[.141,.542,-.462]:[.082,.333,-.407]}
 if(job==='prayer'){elbow=[j*.217,.137,-.129];wrist=[j*.024,.381,-.276]}
 if(job==='bow'){elbow=[j*.265,.176,-.171];wrist=[j*.073,.107,-.422]}
 if(job==='point'&&j<0){elbow=[-.31,.538,-.232];wrist=[-.37,.68,-.46]}
 let arm=at(...shoulder,0,()=>{
 let e=elbow.map((v,k)=>v-shoulder[k]),w=wrist.map((v,k)=>v-shoulder[k]),L=(t)=>e.map((v,k)=>v*t),F=t=>e.map((v,k)=>mix(v,w[k],t));
 let short=i===2||i===3&&job==='bow',rolled=i===2;
 const end=short?.017:.87;
 let sleeve=sweep([[-.048*j,.006,-.013],[-.024*j,.008,.003],[0,0,0],L(.15),L(.47),L(.8),L(.947),e,F(.13),F(.38),F(.61),F(.81),F(.86),F(.89)],short?[.048,.063,.072,.074,.069,.066,.057,.053,.047,.045,.035,.029,.029,.03]:[.052,.061,.068,.073,.067,.062,.06,.059,.064,.062,.055,.048,.045,.044],shirt,gala?32:5,hero?28:14,hero?47:19,(a,t,r)=>{
 let wrinkle=.061*sin(9*a+2*sin(t*11.))+.052*sin(48*t+sin(3*a+t*5)*2)+.037*sin(34*t+2*cos(4*a))+.079*sin(75*t+4*cos(2*a+t*5))*exp(-((t-.61)**2)*36);
 if(short&&t>.55)wrinkle=.041*wrinkle+.081*cos(a*2+t*4)+.052*sin(a*3+t*8)+.043*sin(t*15.);
 return [r*(1+wrinkle),r*(1.036+wrinkle),.005*sin(a*7+6*t)]
 });
 if(gala||i===3&&!short){
 let a=sleeve.geometry.attributes;
 for(let k=0;k<a.position.count;k++){
 let t=a.uv.getY(k),d=sin(PI*S(.26,1,t));
 let lo=max(0,(mix(e[1],w[1],S(.49,.94,t))-a.position.getY(k))/.094);
 a.position.setY(k,a.position.getY(k)-min(1,lo)*.11*d);
 }
 sleeve.geometry.computeVertexNormals()
 }
 if(short){
 let a=sleeve.geometry.attributes,pt=a.position;
 for(let k=0;k<pt.count;k++){let t=a.uv.getY(k);if(t>.572){let color=C(skin);a.pigment.setXYZ(k,color.r,color.g,color.b);a.tag.setX(k,6)}}
 sweep([F(.832),F(.921),w],[.029,.027,.028],skin,6,17,9);
 sweep([L(.838),L(.94),e,F(.048),F(.123),F(.177),F(.178)],[.068,.069,.073,.069,.071,.062,.038],tone(shirt,.787),5,32,14,(a,t,r)=>[r*(1+.037*sin(a*6+t*3)),r*(1+.042*cos(4*a+t*16))]);
 }else{
 sweep([F(.81),F(.83),F(.93),F(.948)],[.046,.048,.045,.041],tone(shirt,.79),5,23,7);
 sweep([F(.91),w],[.041,.031],skin,6,14,7);
 }
 hand(w,j,skin,kid?(j===1?'spool':'rest'):walk?'rest':job==='fan'&&j<0?'lamp':job,hero);
 if(kid&&j==1){
 for(let k=0;k<12;k++)place("o",w[0]-.006,w[1]-.033+k*.007,w[2]-.044,.022,.021,.123,0xe2cca5,5,PI*.5);
 rod([w[0]-.019,w[1]-.052,w[2]-.041],[w[0]+.006,w[1]+.074,w[2]-.049],.013,0xc28a61);
 for(let a of [-1,1])egg(w[0],w[1]+.056*a,w[2]-.044,.03,.006,.031,0x834622,1)
 }
 if(job==='fan'&&j>0){
 for(let k=0;k<26;k++){
 let a=(k-12.5)*.081,b=a+.081,p=(a,r,z)=>[w[0]+r*sin(a),w[1]+r*cos(a),w[2]-.04+z];
 let d=.349+.005*sin(k*.72);rod(p(a,.013,0),p(a,d,.003),.00241,0xbd8d5e,1);
 grid(2,8,(u,v)=>p(mix(a,b,u),mix(.113,d,v),.009*sin(u*PI)),k%2?0xd12612:0xe35c22,5)
 }
 }
 if(i==5&&hero&&woman&&j>0)at(w[0],w[1]-.024,w[2]+.013,0,g=>{place('o',0,0,0,.044,.041,.29,0xc3964b,3,1.112);g.rotation.z=.16});
 if(job==='prayer'||i===3&&job==='bow'){
 let a=F(.78);
 for(let k=0;k<21;k++){
 let t=k*TAU/21;
 let pt=[a[0]+.051*sin(t),a[1]+.054*cos(t)*(job==='prayer'?.225:1),a[2]+.052*cos(t)*(job==='prayer'?1:.11)];
 egg(...pt,.0081,.0085,.0082,k%7===0?0x996b2b:0x523522,1)
 }
 }
 if(job==='bow'&&j>0){
 let c=w[0]-.073,d=w[1]+.017,z=w[2]-.046;
 for(let k=0;k<9;k++)place('o',c,d+k*.009,z,.156+k*.004,.146+k*.004,.067,tone(0x986036),1,PI*.5,0,.21*k);
 egg(c,d+.042,z,.166,.052,.157,0x764527,1);
 run(8327+i*432+num*789,()=>{
 if(!geom.has("aster"))surf("aster",6,10,(u,t)=>{
 let r=sin(t*PI)**.6;
 return [(u-.5)*.0197*r,.0067*sin(t*PI)+.012*t*t+.0028*abs(u-.5),.026*t+.007*r]});
 for(let k=0;k<28;k++){
 let a=k*2.39,t=.157*sqrt(k/28),X=c+t*sin(a),Z=z+t*cos(a),Y=d+.068+rnd(.002,.041);
 let petal=pick([0xe28216,0xffa649,0xd2230e,0xffc9aa,0xe7d0a3,0xb3200e]);
 let r=rnd(.614,1.26);
 for(let j=0;j<19;j++)place('aster',X,Y,Z,r,.749*r,r,tone(petal,rnd(.747,1.1)),29,-.721+.037*j,j*2.4+.34*k,.084*sin(j*2.3));
 for(let j=0;j<9;j++)ball(X+.006*cos(j*2.399),Y+.015,Z+.006*sin(j*2.399),.0035,.006,.0038,tone(0xc05c0d),6);
 if(k%3===0)place('aster',X,Y-.018,Z,r*1.84,1.4,r*3.1,tone(0x406828),4,-.211,a)
 }
 });
 // Keep the stochastic stream of the other actors independent of this higher-detail LOD.
 for(let k=0;k<180;k++)rnd();
 }
 if(job==='staff'&&j>0)rod([w[0]-.034,w[1]-1.464,w[2]-.021],[w[0]+.029,w[1]+.712,w[2]-.027],.012,0x593316);
 if(job==='lamp'&&j===1)paper(w[0]-.137,w[1]-.044,w[2]-.053,.132,i==1?0xff5020:0xff9d35,false);
 if(job==='net'&&j>0){
 let cord=(u,v)=>[w[0]-.34+u*.364+(.5-u)*.15*cos(v*7)+.085*sin(5*v+u*3),w[1]-.124+.137*u-v*(.996+.15*u),w[2]-.043-.26*v-.05*sin(u*5+v*3)];
 for(let k=-12;k<=30;k++)for(let m of [-1,1]){
 let line=[];
 for(let j=0;j<=25;j++){let v=j/25,u=(k+m*j*.46)/17;if(u>=0&&u<=1)line.push(cord(u,v))}
 if(line.length>1)bend(line,.0021,tone(0x9b8668),1,4)
 }
 for(let k=0;k<9;k++)egg(...cord(k/8,.01),.016,.023,.016,0xb07442,1,.62)
 }
 });
 acts.push(q=>{arm.rotation.x=walk?j*.286*sin(ph+q*stride*1.44):kid?(j===1?.142:.177)*sin(q*5.67):job==='fan'&&j>0?.164*sin(q*3+ph):job==='prayer'?.067*sin(q*2.16+ph):job==='lamp'?.089*sin(q*1.36+ph):job==='raise'?.019*(1-S(.53,1.998,q))-.789*S(1.78,3.681,q):.067*sin(q*(1.72+j*.13)+ph);arm.rotation.z=(job==='lamp'?.018:.044)*j*cos(q*2.52+ph)+(job==='raise'?-j*.278*S(1.73,3.734,q):0)+(job==='fan'&&j===1?.183*sin(q*2.61+ph):0)});
 if(kid&&j===1||job==='haul')g.userData[j===1?'grip':'follower']=[arm,wrist.map((v,k)=>v-shoulder[k])]
 }
 });
 acts.push(q=>{upper.rotation.z=(kid?-.074:.04*sin(ph))+.017*sin(q*2+ph);upper.rotation.x=lean+(job==='haul'?.147:job==='prayer'?.092:job==='bow'?.083:.042)*sin(q*2.11+ph);upper.rotation.y=walk?.14*cos(q*stride*1.44+ph):.052*sin(q*1.41+ph);upper.position.y=.914+(job==='haul'?.042*sin(q*2.38+ph):0)+(walk?.019*sin(2*(ph+q*stride*1.44)):.006*sin(q*2.5+ph))});
 },scale);
 if(walk)acts.push(q=>grp.position.set(x-q*walk*sin(yaw),y,z-q*walk*cos(yaw)));
 return grp
}
