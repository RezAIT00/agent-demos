function faceMesh(face){
 let geo=new T.SphereGeometry(1,192,144),p=geo.attributes.position;
 const profile=[[-117,0,72,72],[-114,20,92,49],[-105,41,103,17],[-93,60,109,-16],[-77,74,115,-44],[-55,85,119,-67],[-34,94,120,-86],[-16,98,118,-99],[2,100,117,-105],[24,103,119,-108],[61,104,113,-108],[91,96,94,-100],[129,71,50,-78],[155,0,0,0]];
 let shapeAt=(y,k)=>{
 let j=1;while(j<profile.length-1&&profile[j][0]<y)j++;
 function val(i){return profile[cl(i,0,profile.length-1)][k]}
 let a=val(j-1),b=val(j),t=cl((y-profile[j-1][0])/(profile[j][0]-profile[j-1][0]));
 return mix(a,b,S(t))+.5*t*(1-t)*((1-t)*(b-val(j-2))-t*(val(j+1)-a))
 };
 for(let i=0;i<p.count;i++){
 let h=p.getY(i),a=atan2(p.getX(i),-p.getZ(i)),y=19+136*h,x=sin(a)*shapeAt(y,1),r=cos(a),z=mix(-shapeAt(y,2),-shapeAt(y,3),.5-.5*r);
 let dx=abs(x);
 let G=(u,v,w,b)=>exp(-(((dx-u)/w)**2+((y-v)/b)**2));
 if(r>0){
 z+=8*G(37,0,24,15)-5*G(38,22,28,9)-6*G(47,-27,26,20)-3*G(0,-59,32,19);
 z-=9*G(0,-10,13,25)+15*G(0,-25,15,13)+9*G(12,-31,8,6);
 z+=5*G(8,-35,5,3)+3*G(0,-46,5,8);
 z-=2*G(8,-55,12,5)+3*G(0,-65,17,4)+3.5*G(0,-89,25,15);
 }
 p.setXYZ(i,x,y,z)
 }
 geo.computeVertexNormals();cache.set('cheek',geo);shape('cheek',0,0,0,1,1,1,face,skin)
}
function strand(points,r,c,k=cloth,n=5){
 let path=new T.CatmullRomCurve3(points.map(p=>v3(...p))),a=path.getPoint(0);
 for(let i=1;i<=n;i++){let b=path.getPoint(i/n);rod(a.x,a.y,a.z,b.x,b.y,b.z,r*(1.13-.78*i/n),c,k,6);a=b}
}
function features(face,hair){
 faceMesh(face);
 for(let s of [-1,1]){
 egg(s*99,-12,0,16,32,22,face,skin,[-.23,0,0],32);
 egg(s*109,-12,-2,8,23,14,0x78483a,skin,[-.23,0,0],24);
 strand([[s*113,-18,5],[s*114,0,4],[s*111,8,-4],[s*110,-9,-8]],3.8,face,skin,10);
 egg(s*38,0,-102.3,18,6.5,6.9,0xa19895,skin,[0,-s*.32,.08*s],40);
 egg(s*36,-1.5,-108.9,7.4,6.2,2.4,0x462b20,skin,[0,-s*.33,0],32);
 egg(s*36,-1.5,-110.1,4.65,4.65,1.5,black,0,[0,-s*.33,0],24);
 egg(s*35,1,-111.75,1,1,.76,ice,1.38,0,12);
 strand([[s*19,-1,-112],[s*30,4,-111],[s*42,5,-107],[s*52,3,-103],[s*58,1,-99]],1.65,hair,cloth,11);
 strand([[s*20,-3,-112],[s*34,-6,-110],[s*49,-4,-104],[s*58,1,-99]],1.48,face,skin,9);
 strand([[s*15,15,-118],[s*29,19,-118],[s*44,21,-113],[s*56,19,-106],[s*64,15,-97]],4.5,hair,cloth,13);
 egg(s*9,-33,-131,3.8,1.6,2.1,0x492125,skin,[.42,-s*.28,.17*s],20);
 strand([[0,-59,-124],[s*8,-60,-123.5],[s*16,-60.2,-122],[s*24,-58,-118]],1.45,0x512338,skin,8)
 }
 egg(0,-64,-121,17,3.3,3,0xaf5e5a,skin,0,32);
 egg(0,70,15,118,104,124,hair,cloth,0,48);
 for(let i=0;i<270;i++){
 let a=ran(-PI,PI),b=sin(a),f=cos(a),u=104*b,z=-114*f+5,y=ran(29,58)-69*(1.-smooth(-.01,.65,f)),sw=ran(-10,10);
 let color=pick([0x27191e,0x291c22,0x39211a,0x19131b,0x211925]);
 let curve=[[u*.12-22,166+ran(-2,12),z*.27],[u*.72-18,150+ran(-10,9),z*.75],[u*1.08-8,104+sw,z*1.04],[u*1.11+15*f,59+sw,z*1.12],[u+20*f,y,z*1.06]];
 strand(curve,ran(4,12),color,cloth,9);
 for(let k=0;k<3;k++){let shift=ran(1,8);strand(curve.map(([x,h,v],j)=>[x+shift*b+ran(-2,2),h+shift+ran(-3,3),v-shift*f]),ran(.4,1.55),color,cloth,9)}
 }
}

