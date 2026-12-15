// Cross-sections through the concert clothes, with nonparallel compression folds
function garment(kind){
 let k=kind===0?1:kind===1?.8:.66;
 return grid(60,72,(u,t)=>{
 let a=TAU*u,el=sin(PI*t),d=(t*9+.35*sin(2*a+4*t)+.33*cos(3*a-9*t));
 let folds=.033*sin(4.28*d)*(.3+.7*abs(cos(t*4.2)))+.009*cos(7.1*d)+.047*sin(7*a+t*6)+.041*cos(5*a-3*t);
 let r=(1.07-.31*t+.062*el+folds*k);
 let taper=kind===0?(.27+.73*smooth(0,.15,t)*smooth(1,.91,t)):kind==2?1:(1-.32*smooth(.83,1,t));
 return [(r*cos(a)*taper+.053*sin(t*PI)),t-.5,r*.86*sin(a)*taper]
 })
}
let cloths=[garment(0),garment(1),garment(2)];
function dress(p,a,b,r,index,color){
 a=a.isVector3?a:V(...a);b=b.isVector3?b:V(...b);
 let len=b.distanceTo(a),q=new T.Quaternion().setFromUnitVectors(Y,b.clone().sub(a).normalize());
 add(p,cloths[index],color,15,a.clone().lerp(b,.5),[r,len,r],q)
}
function tailoredArm(i){
 let m=group(outside);
 add(m,cloths[i%2],velvet,15,V(0,0,0),[1,1,1]);
 egg(m,0,-.37,0,.971,.21,.858,velvet,15,null,fine);
 if(i%2){
 cylinder(m,0,.452,0,.738,.084,0x10121f,15);
 cylinder(m,0,.511,0,.64,.062,0xbdbcc1,13);
 for(let j=0;j<4;j++)egg(m,.6,.39-.039*j,.381,.093,.016,.089,0x433337,17)
 }else egg(m,0,.386,0,.832,.194,.697,velvet,15,null,fine);
 return m
}
// Smooth union of tapered bones, tendons and muscle pads sampled on a 1.46 mm grid.
// A shared vertex per boundary cell keeps the flexed knuckles continuous.
function bowHand(p){
 const D=1.46,m=110,n=111,l=78,row=m*n,bias=[-107,-45,-69];
 const field=new Float32Array(row*l).fill(99),cells=new Int32Array(row*l).fill(-1);
 function bone(a,b,r,s,k=4,aspect=1){
 const R=max(r,s)+k+4,lo=a.map((v,i)=>max(0,floor((min(v,b[i])-R-bias[i])/D))),hi=b.map((v,i)=>min([m,n,l][i],Math.ceil((max(v,a[i])+R-bias[i])/D)));
 let [dx,dy,dz]=b.map((v,i)=>v-a[i]);dz/=aspect;let inv=1/(dx*dx+dy*dy+dz*dz+.00001);
 for(let iz=lo[2];iz<hi[2];iz++)for(let iy=lo[1];iy<hi[1];iy++)for(let ix=lo[0];ix<hi[0];ix++){
 let x=bias[0]+ix*D-a[0],y=bias[1]+iy*D-a[1],z=(bias[2]+iz*D-a[2])/aspect;
 let t=clamp((x*dx+y*dy+z*dz)*inv);
 x-=t*dx;y-=t*dy;z-=t*dz;
 let i=ix+iy*m+iz*row,d=sqrt(x*x+y*y+z*z)-mix(r,s,t),v=field[i],h=max(0,k-abs(v-d));
 field[i]=min(d,v)-h*h/(4*k)
 }}
 bone([-71,76,-34],[-44,51,-18],24.2,26.4,9,.83);
 bone([-50,43,-13],[-17,39,-10],24.9,23,10,.73);
 bone([-32,37,-15],[-14,23,-22],22,16,7,.73);
 bone([-31,29,-22],[-16,7,-24],14,10,7);
 bone([-16,7,-24],[3,1,-10],10,8.7,3);
 const fingers=[
 [[-58,28,2],[-46,14,14],[-42,2,13],[-47,-10,4]],
 [[-40,27,6],[-25,10,16],[-22,-5,13],[-25,-19,3]],
 [[-21,29,7],[-5,11,17],[-3,-6,14],[-5,-22,3]],
 [[-3,34,4],[17,14,14],[26,-1,13],[27,-16,5]]
 ];
 for(let j=0;j<4;j++){
 let [a,b,c,d]=fingers[j],r=[7.25,8.15,8.57,7.91][j];
 bone([-53+j*5,55,-13],a,14.7,r*1.31,6,.87);
 bone(a,b,r*1.15,r*1.067,4.4);bone(b,c,r,r*.94,2.62);bone(c,d,r*.91,r*.81,2.53);
 bone(b,b,r*1.08,r*1.08,1.57);
 let normal=V(...c).sub(V(...d)).normalize(),lift=V(0,-normal.z,normal.y),center=V(...d).addScaledVector(normal,3.93).addScaledVector(lift,r*.814);
 let tilt=new T.Quaternion().setFromUnitVectors(Y,normal);
 add(p,fine,0xdca18a,14,center,[r*.636,6.11,1.09],tilt);
 add(p,fine,0xf5d6ba,14,center.clone().addScaledVector(normal,-4.82),[r*.49,1.12,1.02],tilt);
 for(let t of [-1.6,.25,1.81]){
 let k=b[2]+r*1.12;
 tube(p,[[b[0]-5,b[1]+t,k-1.4],[b[0],b[1]+t-.42,k+.38],[b[0]+4.2,b[1]+t,k-.84]],.19,0x733a2b,14,8,5)
 }}
 let pos=[],idx=[],xyz=[1,m,row],steps=[0,1,m,m+1,row,row+1,row+m,row+m+1];
 for(let z=1;z<l-1;z++)for(let y=1;y<n-1;y++)for(let x=1;x<m-1;x++){
 let i=x+y*m+z*row,bits=0;
 for(let j=0;j<8;j++)bits|=(field[i+steps[j]]<0)<<j;
 if(bits===0||bits===255)continue;
 let v=[0,0,0],cnt=0;
 for(let j=0;j<8;j++)for(let a=0;a<3;a++){
 if(j&(1<<a))continue;
 let t=i+steps[j],f=field[t],g=field[t+xyz[a]];
 if((f<0)===(g<0))continue;
 v[0]+=j&1;v[1]+=(j>>1)&1;v[2]+=j>>2;v[a]+=f/(f-g);cnt++
 }
 let id=cells[i]=pos.length/3;
 pos.push(bias[0]+D*(x+v[0]/cnt),bias[1]+D*(y+v[1]/cnt),bias[2]+D*(z+v[2]/cnt));
 for(let a=0;a<3;a++){
 if((field[i]<0)===(field[i+xyz[a]]<0))continue;
 let u=xyz[(a+1)%3],w=xyz[(a+2)%3],A=cells[i-u],B=cells[i-u-w],C=cells[i-w];
 if(min(A,B,C)<0)continue;
 if(field[i]<0)idx.push(id,A,B,id,B,C);else idx.push(id,C,B,id,B,A);
 }}
 add(p,geom(pos,idx),0xba7455,14);
 const hairRandom=noiseGen(108);
 for(let i=0;i<47;i++){
 let u=hairRandom(),v=hairRandom(),x=-61+u*44,y=33+17*v,z=4+(1-v)*2-2.3*(2*u-1)**2;
 line(p,[x,y,z],[x-1.1,y+2.19,z+.74],.034,0x793f24,14)
 }
}
