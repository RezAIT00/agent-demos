function palmTree(x,y,z,h,dense=false){
 let tilt=rnd(-.37,.36),shift=rnd(-.17,.12);
 let p=t=>[x+tilt*h*t*t,y+t*h,z+shift*h*t*t];let top=p(1);
 sweep([p(0),p(.32),p(.71),p(1)],[.027*h,.017*h,.015*h,.014*h],0x66422d,1,9,10);
 if(!geom.has('palmLeaf')){
 surf('palmLeaf',2,4,(u,v)=>[(u-.5)*.079*sqrt(sin(v*PI)),.11*sin(v*PI)-.47*v*v,v]);
 // Each row alternates between a long pinna and a notch near the rachis.
 surf('palmFan',2,35,(u,v)=>{let w=(u-.5)*.41*sqrt(sin(v*PI))*(Math.round(v*35)%2?.19:1);return [w,.26*sin(v*PI)-.25*v*v-.45*abs(w),v+.54*abs(w)]})
 }
 for(let k=0;k<14;k++){
 let a=k*2.399,r=rnd(.294,.517)*h,tilt=rnd(-.51,.62),clr=tone(pick([0x345b21,0x587522,0x234925,0x406322]));
 if(!dense)place('palmFan',...top,r,r,r,clr,4,tilt,a);
 else{
 let pt=(t,m=0)=>[top[0]+r*(sin(a)*t+m*cos(a)),top[1]+r*(-tilt*t+.29*sin(t*PI)-t*t*.29-abs(m)*.4),top[2]+r*(cos(a)*t-m*sin(a))];
 strand([pt(0),pt(.29),pt(.69),pt(1)],r*.0093,0x536224,4,5,9);
 for(let b=0;b<19;b++)for(let m of [-1,1]){
 let t=.074+b*.047,d=r*.23*sin(PI*(t+.011))**.51;
 place('palmLeaf',...pt(t),d,d,d,tone(clr),4,.05+t*.52+tilt*.69,a+m*(1.17-.43*t),m*.83)
 }
 }}
}
// Emergent bank over a submerged reef. The same elevation function seats the vegetation.
function island(x,z,w,h,d,trees){
 let sea=-.52,k=rnd(1,10);
 function pt(a,t){
 let r=1-t,dx=r*cos(a),dz=r*sin(a),f=fbn(4*dx+k,5*dz),j=fbn(9*dx,9*dz,k);
 let swash=1+.17*f+.138*sin(a*3+k)+.053*j;
 let y=sea-8*(1-S(0,.21,t))-.46+1.29*S(.19,.49,t)+h*S(.39,.97,t)*(1+.26*f+.26*j)+.21*j;
 return [x+dx*w*swash,y,z+dz*d*swash]}
 let g=grid(183,91,(u,t)=>pt(u*TAU,t),0xb9966a,27);
 patch(g,(a,k,u,v)=>{let c=rgb(0xbca075,0x254129,S(.405,.543,v+.087*fbn(14*u,v*11)));a.pigment.setXYZ(k,c.r,c.g,c.b)});
 for(let j=0;j<39;j++){
 let [X,Y,Z]=pt(rnd(0,TAU),rnd(.39,.87)),r=rnd(.04,.226)*w;
 crag(X,Y-.61,Z,r,r*rnd(.7,1.82),r*rnd(.76,1.34),pick([0x4e5246,0x544a3e,0x394133]),16,z>-36?41:21);
 }
 for(let j=0;j<trees;j++){
 let [X,Y,Z]=pt(rnd(0,TAU),rnd(.324,.621));
 palmTree(X,Y-.147,Z,rnd(2.36,4.47),j%3===0&&z>-35)
 }
 for(let j=0;j<(z>-35?183:62);j++){
 let [X,Y,Z]=pt(rnd(0,TAU),rnd(.41,.882));crown(X,Y-.253,Z,rnd(1.17,3.43),z>-35?59:32)
 }
}
function crown(x,y,z,r,n){
 if(!geom.has('crown'))surf('crown',offline?2:1,offline?5:3,(u,v)=>[(u-.5)*sin(PI*v)**.63*.613,.59*v+.23*sin(v*PI)+.16*abs(u-.5),v*.75]);
 let clr=pick([0x52661a,0x253c16,0x233914,0x254729,0x3d6023]);
 for(let k=0;k<n;k++){
 let a=rnd(0,TAU),b=rnd(-.57,1),t=r*.47*sqrt(1-b*b),h=r*rnd(.126,.283);
 let X=x+t*sin(a),Y=y+r*.63+r*b*.43,Z=z+t*cos(a),c=tone(clr,.72+.56*b);
 place('crown',X,Y,Z,h,h,h,c,4,rnd(-.266,.87),a,rnd(-1.29,.75))
 if((offline||ix!==3)&&k%2==0){place('crown',X,Y,Z,h*.9,h*.9,h*.9,c,4,.38,a+1.7,.43);place('crown',X,Y,Z,h*.91,h*.91,h*.9,c,4,-.15,a-1.79,-.38)}
 }
}
function catchFish(x,y,z,s,a,m){
 fixed(x,y,z,a,()=>{
 let skin=pick([0x405977,0x565947,0x364b51,0x435652]);
 let path=[[-.01,0,-.212],[0,0,-.182],[.007,.007,-.09],[.009,.001,.014],[-.007,0,.113],[-.016,.005,.172]];
 let g=sweep(path,[.005,.028,.043,.04,.022,.008],skin,28,14,17,(a,t,r)=>[r,r*.688]);
 patch(g,(a,k,u,v)=>{let c=rgb(skin,0x939989,S(-.012,.017,a.position.getX(k)*m));a.pigment.setXYZ(k,c.r,c.g,c.b)});
 for(let j of [-1,1])grid(3,5,(u,v)=>[-.016+j*.051*v,.006+.006*sin(v*PI),.147+v*.053+.033*u],skin,28);
 egg(-.004,.021,-.164,.009,.0046,.009,0xddc193,3);egg(-.004,.025,-.164,.0058,.004,.0062,0x111017,3);
 strand([[-.022,.011,-.116],[.011,.031,-.12],[.029,.011,-.14]],.002,0x573925,1);
 grid(4,5,(u,v)=>[.014*v,.026+.008*sin(v*PI),-.112+v*.078+u*.024*(1-v)],0x687969,28);
 },s)
}
function lagoon(){
 heights(2);
 let reef=grid(268,242,(u,v)=>{
 let x=(u-.5)*153,z=v*131-87,k=fbn(x*.127,z*.127);
 return [x,-5.38+2.31*k+1.4*sin(x*.184+z*.212)+.796*fbn(x*.54,z*.51),z]},0xdec484,27);
 patch(reef,(a,k,u,v)=>{
 let x=a.position.getX(k),z=a.position.getZ(k),r=fbn(x*.41,z*.36);
 let c=rgb(0xe7c785,0x174542,S(-.17,.188,r));
 a.pigment.setXYZ(k,c.r,c.g,c.b)
 });
 for(let j=0;j<9;j++){
 let x=j<2?[-18.36,17.93][j]:rnd(-51,57),z=j<2?[-17,-12.09][j]:rnd(-74,-41);
 island(x,z,rnd(8.34,12.44),rnd(3.16,10.89),rnd(9.71,14.56),j<2?28:12)
 }
 let fleet=[[-6.6,-4.1,5.3,-.84],[-10.82,1.5,5.2,.35],[7.45,1.93,4.96,1.11],[3.84,-10.3,4.13,-1.94],[-3.52,-14.04,6.15,.12],[4.14,-18.4,4.34,-1.42],[-1.08,-24,5.1,1.33],[6.02,-28,4.96,.98],[-8.41,-28,5.36,-.71],[-2.371,-32,4.74,.821]];
 for(let [x,z,l,a] of fleet)cutter(x,-.52,z,l,a,pick([0x9e2a14,0xc64b21,0xbe3b1e,0xdd6533]));
 stat.boats++;
 boatBreak(0,-.52,0,11.1,PI*.5,.141);
 for(let m of [-1,1]){
 let beam=(z)=>1.56*sqrt(max(0,1-(z/5.59)**2));
 for(let k=0;k<9;k++){
 grid(59,4,(u,v)=>{
 let z=11.18*(u-.5),a=(v+k)/9,r=beam(z);
 return [r*m*(1-.46*a*a),.352+.46*(z/5.59)**2-a*1.29,z]},k===1?0x18858b:k===2?0xecc696:k>6?0x923323:tone(0x6b391d),1)}
 for(let l=0;l<3;l++)bend(Array.from({length:23},(_,j)=>{let z=-5.56+j*11.12/22;return [beam(z)*m,.356+.46*(z/5.59)**2-.224*l,z]}),l?.021:.061,l?0xb2a07f:wood,1,7);
 for(let k=0;k<14;k++){
 let z=k*.71-4.71,x=beam(z)*m;
 rod([x*.971,.001,z],[x,.32+.46*(z/5.59)**2,z],.046,wood)
 }
 }
 for(let k=-10;k<=10;k++){
 let x=k*.14;
 box(x,-.051,0,.136,.105,10.9*sqrt(1-(x/1.569)**2),tone(0x815133,rnd(.46,1.14)),1);
 for(let z=-3;z<=3;z+=2)ball(x,.005,z,.009,.003,.009,0x301911,3)
 }
 run(61274,()=>{
 for(let m of [-1,1]){
  rod([0,-.41,m*5.465],[0,1.026,5.62*m],.112,wood);
  for(let k=0;k<6;k++)bend([[0,.718,m*5.576],[m*.38,.71,5.37*m],[m*.62,.67,5.03*m]],.01+k*.006,k%2?wood:0xb1774a,1,7);
  for(let n=0;n<27;n++){
   let z=-4.34+n*.33,x=m*1.516*sqrt(1-(z/5.62)**2);
   for(let j=0;j<3;j++)egg(x,.31+.46*(z/5.59)**2-.11*j,z,.014,.014,.014,0x442b17,3)
  }
 }
 box(.394,.046,-1.21,.249,.094,.371,0x703e21,1);rod([.416,0,-1.21],[.416,.331,-1.21],.049,wood);
 rod([.416,.274,-1.38],[.416,.274,-1.05],.029,0x714429);
 for(let j=0;j<7;j++)place('o',.416,.124+j*.023,-1.21,.057,.069,.219,0x975e37,5,PI*.5);
 bend(Array.from({length:58},(_,j)=>[.416+.057*cos(.513*j),.239-.0021*j,-1.223+.072*sin(.513*j)]),.0091,0xb1905b,5,7);
 let line=Array.from({length:21},(_,j)=>[.373+.112*sin(j*.341),.03+.102*exp(-j*.6),-1.21+j*.083]);
 bend(line,.011,0x906b42,5,9);
 for(let j=0;j<12;j++)bend(Array.from({length:22},(_,k)=>{let a=k*TAU/21;return [.29+(.21-.01*j)*cos(a),.027+.019*j,.341+.236*sin(a+j*.027)]}),.012,tone(0x8e6d4b),5,6);
 for(let j=0;j<5;j++){let z=-4.193+.192*j;box(.02,.091,z,1.674,.187,.17,tone(0x715134),1)}
 for(let k=0;k<8;k++){
 let x=.78+.054*k,z=-3.51+.11*k;
 rod([x,.11,z],[x,.65,z],.048,wood);
 egg(x,.51,z,.113,.071,.081,tone(0x945a32),1)
 }
 });
 // Wet hatch boards, coiled line, cork floats, caulk, flaked battens and fishing gear.
 for(let k=0;k<11;k++)box(.29,.041,.79+k*.069,1.08,.079,.064,tone(0x532e18),1);
 for(let m of [-1,1]){
 box(.29+m*.57,.063,1.12,.089,.129,.917,wood,1);
 for(let j=0;j<9;j++)ball(.29+m*.57,.126,.761+.09*j,.013,.006,.013,0x261813,3);
 for(let l of [1.79,-1.15,3.31]){
 let x=1.34*m;
 rod([x,0,l],[x,.513,l],.054,0x41221a);
 rod([x,.459,l-.178],[x,.459,l+.178],.034,0x2f211b);
 rope([x,.471,l],[x-m*.51,.04,l+.67],.13,.014,0xbc9569,5,16)
 }}
 for(let j=0;j<16;j++)place('o',1.036+.021*sin(j),.027+j*.019,-.504,.247,.351,.178,tone(0x96734b),5,PI*.5,.01,.174*j);
 for(let k=0;k<3;k++){
 let z=1.26+.47*k,x=-1.07+.227*k;
 for(let j=0;j<19;j++)place('o',x,.036+j*.017,z,.19+j*.003,.19+j*.003,.11,tone(0x88532c),1,PI*.5,0,j*.13);
 for(let j=0;j<14;j++){let a=j*TAU/14;rod([x+.176*sin(a),.006,z+.176*cos(a)],[x+.23*sin(a),.349,z+.23*cos(a)],.007,0x4d2417)}
 }
 let cord=(u,v)=>[-1.48-.16*sin(PI*v)+.036*sin(u*12+4*v),.431-v*.978+.127*sin(5*u+2*v),-1.32+2.61*u+.127*sin(5*v+.1+u*11)];
 for(let k=-13;k<46;k++)for(let m of [-1,1]){
 let line=[];
 for(let j=0;j<21;j++){let v=j/20,u=(k+.5*m*j)/33;if(u>=0&&u<=1)line.push(cord(u,v))}
 if(line.length>1)bend(line,.0038,tone(0x635536),1,4)
 }
 for(let j=0;j<23;j++)egg(...cord(j/22,0),.041,.043,.054,j%3?0x9c5523:0xd07132,1,-.37);
 for(let j=0;j<3;j++){
 let x=-.866+.056*sin(j),z=-1.64-j*.743;
 box(x,.103,z,.669,.166,.674,0x43261b,1);
 for(let m of [-1,1]){
 for(let k=0;k<4;k++){
 box(x+m*.336,.109+k*.061,z,.041,.053,.682,tone(0xa26a32),1);
 box(x,.111+k*.061,z+m*.341,.667,.053,.041,tone(0x76401c),1);
 }
 for(let n of [-1,1])box(x+m*.308,.176,z+n*.297,.049,.303,.057,0x603a20,1);
 }
 for(let k=0;k<13;k++){
 let a=x-.242+(k%7)*.079+rnd(-.026,.018),b=z+rnd(-.081,.096);
 catchFish(a,.213+.049*floor(k/7),b,rnd(.681,1.124),pick([0,PI])+rnd(-.391,.41),pick([-1,1]))
 }}
 actor(-.826,.004,-.243,1.326,{hero:true,job:'net',tilt:-.28,color:0xdac7a1,lean:-.23,turn:-.42});
 let skipper=actor(1.024,.004,-1.826,1.32,{hero:true,job:'haul',color:0x124b55,tilt:.236,wrap:0x9c381b,lean:.077});
 let rig=grid(9,66,(u,v)=>[u,v,0],0xb1905b,1);rig.frustumCulled=false;rig.userData.live=true;
 acts.push(t=>{
  let block=worlds[2].panel.localToWorld(V(1.12,.817,-.058));
  let grab=name=>{let [arm,a]=skipper.userData[name];return arm.localToWorld(V(...a).add(V(0,0,-.038)))};
  let a=grab('grip'),b=grab('follower'),c=V(.473,.239,-1.223);
  let p=rig.geometry.attributes;
  for(let j=0;j<p.position.count;j++){
   let v=p.uv.getY(j),angle=p.uv.getX(j)*TAU;
   let pt=v<.5?block.clone().lerp(a,v*2):v<.576?a.clone().lerp(b,(v-.5)/.076):b.clone().lerp(c,(v-.576)/.424);
   if(v>.576)pt.y-=.109*sin((v-.576)*PI/.424);
   p.position.setXYZ(j,pt.x+.009*cos(angle),pt.y,pt.z+.009*sin(angle))
  }
  p.position.needsUpdate=true;rig.geometry.computeVertexNormals();
 });

 flock(19)
}
