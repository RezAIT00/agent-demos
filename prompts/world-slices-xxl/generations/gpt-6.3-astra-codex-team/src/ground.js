const countries=[],junctions=[],streetPos=[],operated=Array(16).fill(false),operatedAt=Array(16).fill(-999),switches=operated
const register=(i,c)=>countries[i]=c,registerSection=(i,c)=>junctions[i]=c
const visitTime=i=>i<8?12+i*8:124+(15-i)*8
const Ht=(i,x,z)=>{let h=countries[i]?.height?.(x,z)??(-42)
 if(i===3&&x>390&&x<710&&z>3370)h=mix(h,min(h,-33),ss(390,448,x)*ss(710,650,x)*ss(3370,3470,z))
 if((i===0||i===8)&&abs(x)<110&&z>3350)h=mix(h,-110,ss(3350,3370,z)*ss(110,96,abs(x)))
 return h}
function coast(i,x){for(let z=sqrt(3600*3600-x*x);z>=520;z-=12)if(Ht(i,x,z)>0)return z;return 2900}
function land(i){
 const p=faces[i],b=blades[i%8],cfg=countries[i]||{},pal=climates[i],col=new T.Color(pal[0]),base=new T.Color(pal[4]),atSea=cfg.seaLevel??0,waterColor=cfg.seaColor??pal[1],isStrait=i%8===0
 let n=cfg.height?256:48,m=cfg.height?314:54
 const point=(u,v)=>{let a=(u*2-1)*A,d=500+3100*v;return[sin(a)*d,cos(a)*d]}
 if(cfg.ground!==false){
 let v=[],cs=[],ind=[],ct=new T.Color
 for(let j=0;j<=m;j++)for(let k=0;k<=n;k++){
 let [x,z]=point(k/n,j/m),h=Ht(i,x,z);v.push(x,h,z)
 let c=cfg.color?.(x,z,h)
 if(c!=null)ct.set(c);else ct.copy(col).lerp(base,ss(90,345,h)).multiplyScalar(.7+.32*noise(x*.013,z*.009)+.3*noise(x*.04,z*.03))
 ct.toArray(cs,cs.length)
 if(k<n&&j<m){
 let d=v.length/3-1
 if((!isStrait||abs(x)>105||z<3367)&&!cfg.cut?.(x,z))ind.push(d,d+n+1,d+1,d+1,d+n+1,d+n+2)
 }}
 p.userData.ground=mesh(p,geo(v,ind,cs),pal[0],cfg.groundType||terrain)
 }
 if(cfg.ocean!==false)grid(p,isStrait?332:160,6,(u,v)=>{
  if(!isStrait){let [x,z]=point(u,v);return [x,atSea,z]}
  // The upper and lower surfaces end at the same curved cut as the strait.
  // Concentrate columns along the rail slot while keeping the two wedge edges.
  const w=2*u-1,a=Math.sign(w)*A*pow(abs(w),1.71),x=3600*sin(a)
  const lim=3381+sqrt(220**2-213**2)
  const z=mix(3600*cos(a),lim,ss(38,3.25,abs(x)))
  return [mix(500*sin(a),x,v),atSea,mix(500*cos(a),z,v)]
 },waterColor,water)
 // Fresh cuts run exactly along each sector. Transparent water closes the exposed rivers.
 function edge(samples,loc,outer=false,inner=false,mid=false){
 let top=(u)=>{let [x,z]=loc(u);return[x,Ht(i,x,z),z]}
 let rows=outer&&!mid?32:12
 grid(p,samples,rows,(u,v,I,J)=>{
 let [x,h,z]=top(u),y=mix(mid?-380:-450,h,v),warp=noise(x*.012+z*.014,y*.029),f=sin(v*PI)
 if(outer&&!mid){
 let a=atan2(x,z),amount=(noise(x*.045,y*.024)*6+warp*13+noise(x*.008,y*.009)*24)*f*ss(0,8,I)*ss(samples,samples-8,I)
 x-=amount*sin(a);z-=amount*cos(a)
 }
 let a=h-y,soil=ss(25,1,a),tone=.66+.44*warp+.135*sin(.048*y+.84*noise(z*.019,x*.011))
 let c=base.clone().lerp(col,.44*soil).multiplyScalar(tone)
 if(inner)c.lerp(new T.Color(0x281d23),.67)
 return [x,y,z,c]},pal[4],stone)
 if(cfg.ocean!==false)grid(p,samples,1,(u,v)=>{let [x,h,z]=top(u);return [x,mix(min(h,atSea),atSea,v),z]},waterColor,water)
 }
 for(let k of [-1,1]){
 edge(m,u=>point(k<0?0:1,u))
 let margin=Math.asin(110/3600)
 edge(150,u=>{let a=k*mix(margin,A,u);return [3600*sin(a),3600*cos(a)]},true)
 }
 edge(64,u=>point(u,0),false,true)
 if(!isStrait)edge(32,u=>{let x=mix(-110,110,u);return [x,sqrt(3600**2-x*x)]},true,false,true)
}
function gallery(i){
 let b=blades[i],color=climates[i][4],height=i===0?450:70
 // Match both lips to the submerged saddle behind the strait.
 grid(b,80,32,(u,v)=>{
  let x=220*(u-.5),h=i===0?340+110*ss(50,100,abs(x)):height
  return [x,h*(2*v-1),3370]
 },color,stone)
 for(let k of [-1,1]){
 grid(b,32,24,(u,v)=>[110*k,height*(2*v-1),mix(3370,3598.32,u)],color,stone)
 if(i)grid(b,32,24,(u,v)=>[220*(u-.5),70*k,mix(3370,3599,v)],color,stone)
 }
}
