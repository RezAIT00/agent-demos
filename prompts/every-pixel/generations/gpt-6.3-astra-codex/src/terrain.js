function crag(x,y,z,w,h,d,c,tag=16,n=29){
 let p=rnd(-13,13),a=rnd(-.39,.39),b=rnd(-.56,.56);
 if(!offline)n=Math.max(7,Math.round(.63*n));
 let geo=grid(n,Math.ceil(n*.76),(u,v)=>{
 let s=sin(PI*v),f=cos(TAU*u)*s,g=sin(TAU*u)*s,q=-cos(PI*v);
 let r=1+.51*fbn(f*4.6+p,g*5.1,q*3.1)+.148*fbn(g*12,q*17+p,f*11)+.051*fbn(q*32,f*33,g*34);
 let lift=.14*fbn(f*5.71+p,g*6.3+p,q*2);
 return [x+(f*r+a*q)*w,y+(q*(1+.19*(r-1))+lift)*h,z+(g*r+b*q)*d]},c,tag);
 blacken(geo,(u,v)=>.27+.61*v+.29*fbn(7*v,2*sin(u*TAU),p))
}
function heights(i){
 const water=palette[i][12];
 for(let j=0;j<4;j++){
 let r=106+j*62;
 let peak=(a)=>{let f=fbn(8*cos(a),6*sin(a),j+2.61),g=fbn(33*cos(a)+j,31*sin(a));
 if(i===0)return 1.2+j*2+max(0,-a-.09)*33+S(.25,.67,a)*(.19*r)+f*9+g*3.6+.83*fbn(187*cos(a),173*sin(a),j);
 if(i===4)return 4.91+3.1*j+12.7*f+7.1*g+5.71*pow(abs(cos(8*a+j)),3.7)+1.3*fbn(239*cos(a),271*sin(a),j);if(i===2)return 8.5+1.6*j+f*8+g*4;return (i===5?13:22)+r*(.1+.1*f)+f*18+g*8};
 let g=grid(offline?1128:428,offline?39:21,(u,v)=>{
 let a=(u-.5)*TAU,x=sin(a),z=-cos(a),p=peak(a),k=fbn(x*23,z*21,v*4.7+j);
 let d=r+v*23+15*k+10*sin(a*9+j);
 let y=water-5+v*(p+5)+3.3*k;
 return [x*d,y,z*d]},[0x263f48,0x69292a,0x46685e,0x274c37,0x835336,0x302742][i],16);
 blacken(g,(u,v)=>.57+.69*v)
 }}
function meadow(){
 let floorY=(x,z)=>.056*sin(2.48*x+z)+.018*cos(4*x-z*2)-.23*max(0,-z-1.05);
 grid(96,63,(a,b)=>{let x=a*14-7,z=b*7-3;return [x,floorY(x,z),z]},0x596021,2);
 let p=[],uv=[],ind=[],cols=[],spikes=[];
 for(let j=0;j<36700;j++){
 let x=rnd(-3.5,3.5),z=rnd(-2.78,2.1),a=rnd(.1,TAU),r=rnd(.002,.009),y=floorY(x,z)-.012;
 let lush=.94+.42*sin(x*2.6+z)+.21*sin(z*5.03+x*1.32)+.18*fbn(x*3,z*2);
 let h=rnd(.091,.354)*(lush+.157*cos(x*9.751+z*6.11)+.113*sin(z*9+x*3)),k=rnd(-.12,.087);
 let dry=rnd()<.136;
 if(dry){h*=1.33;r*=.54}
 let c=C(pick(dry?[0xb98b3a,0xcfa951,0xdeb363]:[0x688d26,0x66862b,0x2a5826,0x5b7e1b,0x88822d,0x88a637])).multiplyScalar(rnd(.48,1.36)),v=p.length/3;
 let tip;
 for(let m=0;m<=3;m++)for(let sign of [-1,1]){
 let t=m/3,xx=x-k*t-h*.386*t*t,zz=z+.16*t*sin(a),w=r*(1-.982*t*t);
 p.push(xx+w*cos(a)*sign,y+h*t,zz+w*sin(a)*sign);uv.push(.5+.5*sign,t);
 let f=.176+.89*t;cols.push(c.r*f,c.g*f,c.b*f);
 if(m===3)tip=[xx,y+h,zz];
 }
 for(let m=0;m<3;m++,v+=2)ind.push(v,v+1,v+2,v+1,v+3,v+2);
 if(dry&&j%5===0){
 let [xx,yy,zz]=tip;
 spikes.push([[[xx,yy,zz],[xx-.021,yy+.06,zz],[xx-.064,yy+.106,zz]],rnd(.002,.006),tone(0xcd9147)]);
 }
 }
 let g=new T.BufferGeometry;g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ind);g.computeVertexNormals();let blades=mesh(g,leaf,8);g.attributes.pigment.array.set(cols);
 let heads=fibres(spikes,8,4);
 if(heads){let uv=heads.geometry.attributes.uv;for(let k=0;k<uv.count;k++)uv.setY(k,1+.17*uv.getY(k))}
 surf('poppy',10,9,(u,v)=>{
 let r=.006*(.19+.94*v)*sin(u*PI);
 return [(u-.5)*.029*(.26+.74*v)*sin(PI*v*.801),.007*v+.013*v*v+.005*sin(9*u)*v+.009*(u-.5)**2,.028*v+r+.006*sin(PI*v*1.6)]});
 for(let j=0;j<864;j++){
 let x=rnd(-3.32,3.27),z=rnd(-2.7,1.648),y=floorY(x,z),h=rnd(.119,.45),r=rnd(.35,1.18),a=rnd(0,TAU),c=pick([0xd53212,0xba1d0c,cream,0xe6a112,0xfff0c7,0x77529a]);
 if(hypot(x+.44,z)<.36||z>.4&&abs(x)<.672)continue;
 rod([x+.086,y-.028,z],[x,y+h,z],.0016,0x577324,34);
 for(let k=0;k<6;k++){let f=a+TAU*k/6;place('poppy',x,y+h,z,r*.811,r*.823,r*.783,tone(c),21,rnd(-.271,.49)-.32*sin(a+1.171),f,.21*sin(2*a))}
 ball(x,y+h+.003,z,r*.0058,r*.0043,r*.0058,c===cream?gold:dark,21);
 }
}
function flock(n,range=1){
 for(let j=0;j<n;j++){
 let x=rnd(-23,19)*range,y=rnd(-1.47,7.48),z=rnd(-39,-11)*range,a=rnd(0,TAU),c=ix===3?0x27261f:0xded8c4;stat.birds++;
 let g=at(x,y,z,rnd(-.97,.68),()=>{
 ball(0,0,0,.139,.038,.044,c);ball(.114,.016,0,.041,.036,.039,c);
 rod([.137,.016,0],[.199,.009,0],.012,0xc09237,1,'t');
 for(let m of [-1,1]){
 let wing=at(0,0,0,0,()=>{
 grid(7,16,(u,t)=>[-.143*u*(1-t)+.061*sin(t*PI)-.096*t*t,.121*sin(t*PI)-.067*t*t+.029*sin(u*PI)*(1-t),m*t*.536],c,5);
 for(let k=0;k<4;k++)ball(-.073+k*.023,-.022,.49*m,.011,.012,.081,0x342d2a,5,m*.72,m*.28)
 });
 acts.push(q=>wing.rotation.x=m*(.43*sin(q*3.27+a)+.12))
 }},rnd(.71,1.24));
 acts.push(q=>{g.position.x=x+q*2.43;g.position.y=y+.37*cos(q*2.04+a)})
 }}
function copse(x,y,z,h,tree=false){
 if(!geom.has('sprig'))surf('sprig',3,4,(u,v)=>[(u-.5)*.61*sqrt(sin(PI*v)),v,.17*sin(v*PI)+.26*abs(u-.5)]);
 let c=pick([0x304521,0x374820,0x3e5522,0x5b6126,0x293b1e]);
 if(tree)rod([x,y,z],[x+.03*h,y+.81*h,z],h*.034,wood,1,'t');
 for(let j=0;j<(tree?139:46);j++){
 let a=rnd(0,TAU),p=rnd(.024,1),r=tree?.093:.61;
 let d=h*r*rnd(.22,1)*sin(p*PI)**.58;
 let xx=x+cos(a)*d,zz=z+sin(a)*d,yy=y+h*(.09+p*.83);
 let q=h*(tree?.076:.337);
 for(let k=0;k<3;k++)place('sprig',xx,yy,zz,q,q,q,tone(c),4,rnd(-.68,.91),a+k*2.17,rnd(-1.2,1.2))
 }
}
