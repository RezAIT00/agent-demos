function fibres(paths,id=13,sections=4){
 let v=[],n=[],c=[],uv=[],idx=[];
 for(let [points,r,clr] of paths){
 let a=C(clr),off=v.length/3,N=points.length;
 for(let k=0;k<N;k++){
 let t=k/(N-1),p=V(...points[k]),d=V(...points[min(k+1,N-1)]).sub(V(...points[max(k-1,0)])).normalize(),s=V(0,0,1).cross(d).normalize(),b=s.clone().cross(d);
 for(let j=0;j<sections;j++){
 let angle=TAU*j/sections,normal=s.clone().multiplyScalar(cos(angle)).addScaledVector(b,sin(angle));
 v.push(...p.clone().addScaledVector(normal,r*(1-.9*t*t)).toArray());n.push(...normal.toArray());uv.push(j/sections,t);c.push(a.r,a.g,a.b);
 if(k){let i=off+k*sections+j,l=off+k*sections+(j+1)%sections;idx.push(i,l,l-sections,i,l-sections,i-sections)}
 }}}
 if(!v.length)return;let g=new T.BufferGeometry;
 for(let [type,arr,s] of [['position',v,3],['normal',n,3],['uv',uv,2]])g.setAttribute(type,new T.Float32BufferAttribute(arr,s));
 g.setIndex(idx);let o=mesh(g,wood,id);g.attributes.pigment.array.set(c);return o;
}
function headStudy(i,skin,hair,female,kid,hero){
 const width=rnd(.938,1.033),lip=rgb(skin,0x7c2627,female?.63:.42),lidphase=seed%61*.37;
 let profile=[[0,.008,-.071,.013],[.005,.023,-.056,.037],[.013,.035,-.038,.059],[.022,.046,-.029,.067],[.038,.056,-.018,.081],[.054,.061,-.014,.085],[.072,.066,-.01,.09],[.084,.071,-.008,.092],[.098,.074,-.004,.1],[.113,.074,.002,.1],[.132,.075,.006,.104],[.147,.075,.008,.102],[.17,.073,.012,.096],[.192,.065,.015,.089],[.211,.054,.017,.079],[.223,.043,.018,.06],[.231,.029,.018,.038],[ .235,.012,.015,.017],[.236,.0002,.018,.002]];
 function line(h){
 let j=profile.findIndex(p=>p[0]>=h);if(j<=0)return profile[j<0?profile.length-1:0];
 let a=profile[j-1],b=profile[j],u=(h-a[0])/(b[0]-a[0]),p=profile[max(0,j-2)],q=profile[min(profile.length-1,j+1)];
 return a.map((v,k)=>mix(v,b[k],s(u))+u*(1-u)*(b[0]-a[0])*((1-u)*(b[k]-p[k])/(b[0]-p[0])-u*(q[k]-a[k])/(q[0]-a[0])))}
 function sculpt(x,y){
 let a=abs(x);const b=(px,py,w,h)=>exp(-(((a-px)/w)**2+((y-py)/h)**2));
 return  (female?.0095:.0072)*b(.043,.081,.027,.024)-.0068*b(.031,.113,.022,.015)+.0047*b(.032,.131,.024,.012)+(female?.0115:.0137)*b(0,.096,.0108,.028)+.0105*b(0,.079,.0121,.0122)+.0068*b(.012,.075,.009,.007)-.0027*b(.016,.068,.005,.003)+.0049*b(0,.046,.029,.013)+.0028*b(.017,.046,.023,.023)-.0017*b(.021-.5*(y-.06),.057,.004,.021)+.0024*b(.036,.091,.036,.027)-.0031*b(0,.053,.003,.014)+(female?.0041:.0063)*b(0,.016,.024,.011)-.0027*b(0,.027,.024,.007)-.0027*b(.055,.05,.021,.016)+.0021*b(.021,.063,.009,.012)+.0016*b(.035,.099,.014,.004)-.0014*b(.024,.095,.017,.003)+.0024*b(.011,.055,.006,.011);
 }
 let face=(x,y)=>{let [h,w,z,d]=line(y);return z-d*sqrt(max(0,1-(x/(w*width))**2))-sculpt(x,y)};
 let g=grid(hero?106:43,hero?86:34,(u,t)=>{
 let y=.236*t,[h,w,z,d]=line(y),a=u*TAU,x=w*width*sin(a);
 if(!female&&i===3){
  let q=S(.127,.236,y);
  z-=.003*q;d*=1.-.119*q;x*=1.-.043*q;
  y-=.008*q
 }
 return [x,y,z-d*cos(a)-sculpt(x,y)*max(0,cos(a))]},skin,6);
 patch(g,(a,j,u,t)=>{let h=.236*t,x=abs(a.position.getX(j)),flush=exp(-(((x-.046)/.028)**2+((h-.081)/.026)**2))*max(0,cos(u*TAU));
 let orbital=exp(-(((x-.03)/.024)**2+((h-.113)/.012)**2))*max(0,cos(u*TAU));
 let a0=exp(-(((x-.009)/.014)**2+((h-.068)/.008)**2))*max(0,cos(u*TAU));
 let folds=exp(-(((x-.021+.5*(h-.06))/.005)**2+((h-.057)/.018)**2))*max(0,cos(u*TAU));
 let c=C(skin).lerp(C(0xc44835),flush*.209).multiplyScalar((1-.329*orbital)*(1-.37*a0)*(.754+.246*S(.011,.068,h))*(1-.157*folds));
 if(!female&&i===3)c.lerp(C(0x493c38),.14*(1.-S(.026,.067,h)));a.pigment.setXYZ(j,c.r,c.g,c.b)});
 // Stitch the normals at the sagittal meridian, including the bridge and lips.
 let normals=g.geometry.attributes.normal,columns=hero?106:43;
 for(let j=0;j<normals.count;j+=columns+1){
 let n=V().fromBufferAttribute(normals,j).add(V().fromBufferAttribute(normals,j+columns)).normalize();
 for(let k of [j,j+columns])normals.setXYZ(k,n.x,n.y,n.z)
 }
 for(let m of [-1,1]){
 let x=.0305*m;
 let outer=width*.069+.003;
 egg(outer*m,.091,.006,.011,.027,.016,skin,6,-.14,0,.12*m);
 egg((outer+.0078)*m,.092,.006,.0041,.017,.0098,rgb(skin,0x592019,.37),6);
 if(hero){
 let shell=(a,f)=>[(outer+f+.003*cos(a))*m,.094+.024*cos(a),.006+.013*sin(a)+.0026*cos(a)];
 strand(Array.from({length:22},(_,j)=>shell(-1.55+.269*j,.011)),.0035,tone(skin,1.154),6,8,26);
 strand([[m*(outer+.013),.078,.004],[m*(outer+.018),.091,.004],[m*(outer+.014),.108,-.004]],.0027,rgb(skin,0xc69776,.21),6,8,9);
 egg((outer+.014)*m,.083,-.008,.0038,.0057,.0049,skin,6)
 }
 if(female&&!kid){egg(.081*m,.066,-.004,.004,.006,.005,gold,3);place('o',.081*m,.057,-.003,.012,.014,.013,gold,3,0,.77*m)}
 let brow=[],lower=[],lash=[];
 for(let k=-6;k<=6;k++){
 let t=k/6,X=x+m*t*.015,H=.11+.001*t;
 let y=H+(i===3?.00351:.00584)*(1-t*t);lower.push([X,H-.00416*(1-t*t),face(X,H)-.0022]);
 lash.push([X,y,face(X,y)-.0028]);
 let xx=x+.020*m*t,yy=.126+.0032*cos((t-.071)*2)-t*.0022;
 brow.push([xx,yy,face(xx,yy)-.0016]);
 }
 strand(brow,.0024,tone(hair,1.672),13,6,14);
 if(hero){
  for(let k=1;k<12;k++){
   let [x,y,z]=brow[k];strand([[x,y-.002,z],[x+.003*m,y+.0004,z-.0008],[x+.004*m,y+.002,z-.0002]],.00062,tone(hair,1.38),13,4,4)
  }
  let c0=rgb(skin,0x853823,.51);
  strand(lash.map(([x,y,z],i)=>[x,y+.0035*sin(PI*i/12),z+.00029]),.00058,c0,6,6,14);
  strand(lower.map(([x,y,z],i)=>[x,y-.0041*sin(PI*i/12),z+.0011]),.00059,rgb(skin,0x752d24,.37),6,6,14);
  if(female&&!kid)for(let j=2;j<12;j++){
  let [u,v,w]=lash[j];
  strand([[u,v,w],[u+.00057*m,v-.0004,w-.00239],[u+.00149*m,v+.00157,w-.00437]],.00029,0x361d14,13,4,5);
  }
 }
 strand(lower,.0013,rgb(skin,0x963e32,.25),6,5,11);strand(lash,.00075,0x321719,0,5,14);
 grid(22,6,(u,v)=>{let t=2*u-1,X=x+m*t*.015,H=.11+.001*t+(v*.01031-.00416)*(1-t*t);return [X,H,face(X,H)-.00132]},0xaf9887,6);
 if(hero){
 let lid=grid(26,7,(u,v)=>[u,v,0],tone(skin,.891),6);lid.userData.live=true;lid.frustumCulled=false;
 acts.push(q=>{
 let blink=1.-S(0,.117,abs((q+lidphase+12.84)%3.21-1.414)),a=lid.geometry.attributes;
 for(let k=0;k<a.position.count;k++){
 let t=a.uv.getX(k)*2-1,X=x+m*t*.015,U=a.uv.getY(k),H=.11+t*.001+(1-t*t)*(.0097-U*(.00483+blink*.0094));
 a.position.setXYZ(k,X,H,face(X,H)-(.002+.00621*blink)*pow(max(0,1-t*t),.49));
 }
 a.position.needsUpdate=true;lid.geometry.computeVertexNormals();
 })
 }
 egg(x,.1109,face(x,.11)-.0017,.00607,.00506,.0031,0x3a241d,6);
 egg(x,.1109,face(x,.11)-.0041,.00327,.00325,.0021,0x161014);
 if(hero)egg(x+.0013,.1124,face(x,.11)-.0062,.00076,.00072,.00071,0xd9c0ad,11);
 let z=face(.011,.075);egg(.011*m,.074,z+.0043,.0057,.0051,.0057,skin,6);
 egg(m*.009,.0718,z-.0001,.0032,.0013,.0017,0x69352c);
 }
 for(let m of [-1,1])grid(28,5,(u,v)=>{
 let t=u*2-1,x=t*.024,y=.045+(i===5?.0061:.0039)*t*t+.00051*sin(t*3)+m*(1-t*t)*v*(m===1?.0048+.0025*sin(abs(t)*4):.0065);
 return [x,y,face(x,y)-(.0013+.0026*sin(PI*v))*(1-t*t)]},lip,6);
 strand(Array.from({length:13},(_,k)=>{let t=k/6-1,x=t*.024,y=.045+(i===5?.0061:.0039)*t*t+.00051*sin(t*3);return [x,y,face(x,y)-.0023]}),.0008,0x4a241d,0,6,16);
 if(i===3&&!female){patch(g,(a,j,u,t)=>{let h=.236*t,q=S(.067+.083*cos(u*TAU)+.009*sin(u*TAU*7),.138+.047*cos(u*TAU),h),c=C(skin).lerp(C(0x3f312a),q*(.691+.039*cos(u*73)*sin(t*58)));if(q>.001)a.pigment.setXYZ(j,c.r,c.g,c.b)});
 if(hero)run(2347+Math.floor(width*71),()=>{
  let stubble=[];
  for(let j=0;j<5173;j++){
   let a=rnd(0,TAU),h=rnd(.063,.235);
   if(h<.104+.067*cos(a)+.0063*cos(4*a))continue;
   let [_,w,z,d]=line(h),q=S(.127,.236,h),r=rnd(.00035,.0021);
   let X=w*width*sin(a)*(1-.043*q),Y=h-.008*q,Z=z-.003*q-d*(1-.119*q)*cos(a);
   stubble.push([[[X,Y,Z],[X+r*sin(a),Y+r*.41,Z-r*cos(a)]],rnd(.00026,.00067),tone(0x302721)])
  }
  fibres(stubble,13,3)
 });
 return}
 let cap=(a,t,k=0)=>{
 let limit=2.056-.785*cos(a)+.061*sin(a*5)+.067*cos(a*9);
 let ang=t*limit,l=sin(ang);
 return [(.082*width+.004+k)*l*sin(a),.121+(.129+k)*cos(ang),.014-(.123+.006*S(.14,.91,-cos(a))+k)*l*cos(a)]};
 grid(71,42,(u,t)=>cap(u*TAU,t),hair,13);
 let locks=[];
 for(let j=0;j<(kid?1180:hero?334:37);j++){
 let a=rnd(-PI,PI),t=rnd(.01,1.039),phase=rnd(0,6),rad=rnd(.0001,.0065),strand0=[],drift=rnd(.17,.61);
 for(let k=0;k<=10;k++){
 let v=k/10,b=a+(a>0?1:-1)*v*drift;
 let p=cap(b,t*(1-v*.48)+v*.266,rad+.0007*sin(phase+v*9));
 if(female){let q=S(.41,1,v);p[0]=mix(p[0],-.006+.025*sin(phase),q);p[1]=mix(p[1],.177+.027*cos(phase),q);p[2]=mix(p[2],.151,q)}
 strand0.push(p)}
 locks.push([strand0,kid?rnd(.00022,.0011):rnd(.00048,.00127),tone(hair,rnd(.581,1.67))])
 }
 if(female){
 if(kid){
 for(let j=0;j<734;j++){
 let ph=rnd(0,6.283),d=rnd(.004,.047),l=.447*rnd(.769,1.127),a=rnd(.256,.511),c=rnd(-.36,.24);
 let arr=[];
 for(let k=0;k<19;k++){
 let v=k/18,r=d*(.42+sin(v*PI*.657))+.004*sin(v*12);
 arr.push([-.015-a*l*v-v*v*.086+.033*sin(v*7+ph*.048)*v+r*cos(ph+4*v)+.011*sin(v*9),.178+l*(.081*sin(v*PI)-.91*v*v)+.038*sin(v*6.7+1.)*v+r*sin(ph+5*v),.144+.083*v+.107*v*v+c*l*v+.034*sin(v*6)+r*cos(ph+5*v)]);
 }
 locks.push([arr,rnd(.00062,.00248),tone(hair,rnd(.37,2.57))])
 }
 egg(-.024,.176,.157,.031,.032,.031,0xa52019,5);
 }else{
 egg(-.006,.174,.146,.064,.062,.046,hair,13);
 for(let k=0;k<34;k++){
 let z=rnd(.118,.159),a=rnd(0,TAU);
 locks.push([Array.from({length:12},(_,j)=>[.055*sin(a+j*.29),.175+.052*cos(a+j*.29),z+.037*sin(j*.25)]),.004,tone(hair)])
 }
 if(i==1||i==5)for(let j=0;j<2;j++)rod([-.06,.148+j*.023,.159],[.114,.214+j*.019,.137],.0027,gold,3)
 }
 }
 if(hero)run(1889+(kid?17:i),()=>{
  for(let j=0;j<143;j++){
   let m=pick([-1,1]),a=rnd(.422,1.74)*m,t=rnd(.68,1.01),w=rnd(.008,.026),phase=rnd(0,TAU);
   let line=[];
   for(let k=0;k<15;k++){
    let v=k/14;
    let [X,Y,Z]=cap(a+m*v*.46,t*(1-.21*v),.003+w*sin(PI*v));
    line.push([X+.0016*sin(phase+v*7.),Y-.0061*sin(phase+v*5.),Z+.0023*sin(phase+v*11.)]);
   }
   locks.push([line,rnd(.00016,.00061),tone(hair,rnd(.63,2.73))])
  }
 });
 if(hero)for(let j=0;j<39;j++){
 let side=pick([-1,1]),a=rnd(1.06,1.86)*side,p=cap(a,.76),l=rnd(.023,female?.143:.059),w=rnd(.003,.016);
 locks.push([Array.from({length:12},(_,k)=>{let v=k/11;return [p[0]+side*w*v,p[1]-v*l,p[2]-.019*sin(v*4.1)]}),.00063,tone(hair)])
 }
 if(!female&&i!==2&&i!==3&&rnd()<.75){
 for(let j=0;j<226;j++){
 let x=rnd(-.057,.057),h=rnd(.014,.062)*(.32+abs(x)*16);
 if(abs(x)<.028&&h>.03)continue;
 let z=face(x,h);
 locks.push([[[x,h,z],[x,h-.011,z+.0009],[x*.95,h-.025,z+.01]],.0016,tone(hair)])
 }}
 fibres(locks);
}
const costumes=[[0xeea426],[0xffe2aa,0xa91b1b,0x133842,0x661929,0x916445,0xb73816],[0xf8e5c9,0x113754,0xd3ad74,0xc73416],[0xe37e17,0xa32b12,0xd1a232,0x783318],[0x1f4872,0x24335b,0xe6c695,0x433064],[0x7b2853,0x175568,0xe8ba95,0x341e44]];
