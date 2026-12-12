function coast(i,x){return 3074+sin(.009*x+i*2)*72*ss(100,350,abs(x))+90*(noise(x*.004,i)-.5)*ss(60,290,abs(x))}
function Ht(i,x,z){
 let u=coast(i,x)-z
 if(u<0)return max(-43,u*.81)
 let steep=[1,.11,1,.85,.67,.17,.26,.13,.025,1.34,1.05,1,1.16,.54,.09,1.31][i]
 let f=noise(x*.0024+19*i,z*.0021),n=noise(x*.0062,z*.0075),s=noise(x*.016,z*.019)
 let rid=(1-abs(2*f-1))**1.86*.62+n*.26+s*.09
 let h=steep*640*rid*ss(0,700,2420-z+max(0,abs(x)-500)*.64)*ss(450,920,Math.hypot(x,z))
 if(i===0||i===10){let R=Math.hypot(x+(i?142:250),z-1495),d=R*(.95+.09*n+.048*sin(23*atan2(x+(i?142:250),z-1495)));h=h*.39+max(0,1-d/955)**1.77*(i?640:885);h-=ss(65,0,R)*114}
 if(i===4){h=floor(h*.068)*14+(s-.5)*8;h*=ss(55,190,abs(x-117*sin(z*.009)))}
 return ss(0,15,u)*(3.4+max(0,h)+ss(50,510,abs(x))*(n*12+s*4)*ss(0,210,u))
}
function arch(p,x,z,h,r1,c){for(let i=0;i<22;i++){let a=i*PI/22,b=(i+1)*PI/22;rod(p,c,[x+r1*cos(a),h+r1*sin(a),z],[x+r1*cos(b),h+r1*sin(b),z],1.6)}}
function land(i){
 let p=faces[i],b=blades[i%8],pal=climates[i],C=pal.map(x=>new T.Color(x))
 grid(p,138,169,(u,v,I,J)=>{
 let a=(u-.5)*2*A,d=500+3100*v,x=sin(a)*d,z=cos(a)*d,h=Ht(i,x,z),n=noise(x/110,z/92),s=noise(x/62,z/62)
 let c=C[0].clone().multiplyScalar(.72+.41*n+.24*s)
 if(h>114)c.lerp(C[4],cl((h-114)/185)*.66)
 if(i===0||i===2||i===9||i===15)c.lerp(new T.Color(0xe5f3ff),ss(i===0?423:254,i===0?570:390,h+s*128))
 if(h<2)c.lerp(new T.Color(i===2?0x242427:0xe1c493),.76)
 return [x,h,z,c]},white,terrain)
 grid(p,120,8,(u,v)=>{let a=(u-.5)*2*A,d=2895+705*v;return [sin(a)*d,-.14,cos(a)*d]},pal[1],water)
 for(let k of [-1,1])grid(p,180,10,(u,v)=>{let d=500+3100*u,x=k*d*sin(A),z=d*cos(A);return[x,mix(-450,Ht(i,x,z),v),z]},pal[4],stone)
 grid(p,68,9,(u,v)=>{let a=(u-.5)*2*A;return [500*sin(a),mix(-450,Ht(i,500*sin(a),500*cos(a)),v),500*cos(a)]},0x4c3024,stone)
 if(i>7)return
 for(let k of [-1,1]){
 grid(b,100,48,(u,v)=>{let a=k*(.029+(A-.029)*u),h=v*814-407,d=3600-ss(0,.06,u)*ss(1,.94,u)*(14*noise(32*u,21*v)+31*noise(u*14,v*6)+5*rand())
 return [d*sin(a),h,d*cos(a),v>.51?pal[4]:climates[i+8][4]]},pal[4],stone)
 for(let j=0;j<720;j++){let a=k*r(.037,A-.009),d=r(3575,3601),h=r(-382,385),s=r(3,26);rock(b,h>0?pal[4]:climates[i+8][4],d*sin(a),h,d*cos(a),s,s*r(.64,3.1),s*.78,stone,[0,a,r(-.27,.27)])}
 }
 for(let k of [-1,1]){
 grid(b,30,26,(u,v)=>{let x=(u-.5)*210;return [x,k*(61+v*346),sqrt(3600**2-x*x)-((i===0)?30:0)]},i===0?0x0b8eae:pal[4],i===0?'base':stone)
 if(k>0)for(let side of [-1,1])grid(b,112,3,(u,v)=>{let a=(u-.5)*2*A;return [3600*sin(a),side*(407+v*43),3600*cos(a)]},0x198d9e,water)
 }
 if(i===0)grid(b,42,46,(u,v)=>[210*(u-.5),v*900-450,3599],0x17cdee,water)
 box(b,pal[4],0,0,3405,214,141,33,stone)
 for(let k of [-1,1]){box(b,pal[4],0,k*63,3505,210,7,178,stone);box(b,pal[4],k*104,0,3498,5,124,192,stone)}
 let h=group(b,0,0,3568);sections.push(h)
 for(let j=0;j<3;j++){arch(h,0,-68*j,-53,81,pal[4]);for(let k of [-1,1])box(h,pal[4],81*k,-25,-68*j,4,61,5)}
 box(h,steel,0,-8,-13,191,1.4,13)
 for(let k of [-1,1]){rod(h,bark,[-98,-6.4,-13+k*6],[98,-6.4,-13+k*6],.13)
 for(let j=-90;j<96;j+=5)box(h,steel,j,-7,-13+k*6,.12,1.46,.12)}
 for(let j=0;j<8;j++){let x=r(-70,70);person(h,x,-7.3,-12,1);egg(h,gold,x,-5,-16,.25,.3,.25,lit)}
}
