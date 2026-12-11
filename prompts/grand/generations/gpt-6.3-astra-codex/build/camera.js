let [mx,my,mz]=market
const bassPos=(l,w=0,h=0)=>{let [x,y,z]=nearPos(Q[3],l,w);return [x,y+h,z]}
let path=[
 [0,[hx+11.8,34.7,7.45],[hx,26.45,-1.3],57],
 [.76,[hx+12.6,33.5,7.7],[hx,26.54,-1.9],58],
 [1.38,[hx+14,35.2,6.75],[hx,26.7,-3.8],61],
 [2,[hx+21,44,14],[hx,22,-6],59],
 [3.1,[hx+31,63,36],[hx-9,18,-18],65],
 [4.1,[hx+56,104,60],[hx-31,12,-73],64],
 [5,[hx+41,73,4],[hx-21,16,-118],63],
 [5.9,[hx+6,35,-103],[hx-11,24,-145],58],
 [6.5,[hx-10,30.8,-163],[hx-23,26,-197],55],
 [7.4,[hx-24,38,-251],[mx,12,mz+59],59],
 [8.35,[mx+14,17,mz+68],[mx-9,4,mz+14],61],
 [9,[mx-2,12.4,mz+37],[mx-20,3,mz+3],60],
 [9.65,[mx-43,43,mz+21],[-148,23,-269],65],
 [10.45,[-156,88,-275],[-293,31,-162],63],
 [11.35,[-241,70,-125],[-326,33,-43],62],
 [12.2,[-280,106,60],[-317,24,178],60],
 [13,[-278,105,194],[-225,29,240],54],
 [13.65,[-161,85,256],[-110,32,106],64],
 [14.2,[-76,56,88],[-22,9,3],61],
 [15,[-15,42,17],[31,8,0],65],
 [16,[62,39,15],[88,17,-9],61],
 [17.1,[97,59,-24],[41,23,-83],65],
 [18.4,[-30,77,-108],[-204,24,-40],66],
 [19.4,[-165,89,-126],[16,32,-25],61],
 [20.1,[-112,57,-94],[11,37,-43],50],
 [21.3,[24,77,-112],[212,37,-44],54],
 [22.65,[276,107,-120],[420,26,-34],61],
 [23.8,[448,95,-115],[505,20,-62],54],
 [24.6,[540,56,-91],[590,18,-50],60],
 [25.4,[584,87,-100],[275,13,-85],66],
 [26.4,[245,168,-253],[-234,24,-339],68],
 [27.6,[-184,149,-444],[-385,40,-475],59],
 [28.55,bassPos(360,49,47),bassPos(461,0,-14),64],
 [29,bassPos(381,17,19),bassPos(444,0,-3),56],
 [30,bassPos(425,9,9),bassPos(451,0,0),55],
 [31.6,bassPos(498,-9,8),bassPos(523,0,-2),60],
 [33,bassPos(552,-10,6),bassPos(569,0,-1),58],
 [34.5,bassPos(625,13,11),bassPos(657,0,-4),58],
 [35.6,bassPos(741,67,58),[-212,19,-732],60],
 [36.5,[-111,181,-522],[56,24,-245],66],
 [37.45,[381,295,-301],[0,74,251],66],
 [38.2,[928,476,-9],[0,112,614],57],
 [39.2,[1220,405,577],[0,105,725],49],
 [40.45,[1480,398,1260],[0,152,768],44],
 [42.2,[2201,612,1785],[0,190,759],47],
 [43.5,[3077,692,1880],[0,52,590],47],
 [45,[3220,702,1433],[0,65,485],48],
 [46.25,[2392,743,716],[0,110,682],49],
 [47.15,[1309,619,60],[0,85,378],59],
 [48,[499,342,-102],[hx,36,13],60],
 [48.87,[hx+68,108,43],[hx,20,-23],64],
 [49.52,[hx+10.4,38,16],[hx,25,-1],59],
 [49.93,[hx+11.8,34.7,7.45],[hx,26.45,-1.3],57],
 [50,[hx+11.8,34.7,7.45],[hx,26.45,-1.3],57]]
function look(t){
 let i=1;while(i<path.length-1&&path[i][0]<t)i++
 let a=path[max(0,i-2)],b=path[i-1],c=path[i],d=path[min(i+1,path.length-1)],v=cl((t-b[0])/(c[0]-b[0]))
 function interp(k,j){
 let A=a[k][j],B=b[k][j],C=c[k][j],D=d[k][j]
 let vel=(a,b)=>a*b<=0?0:2*a*b/(a+b)
 let u=vel(B-A,C-B),w=vel(C-B,D-C)
 return mix(B,C,smoo(v))+v*(1-v)*(u*(1-v)-w*v)
 }
 let at=k=>V(...[0,1,2].map(j=>interp(k,j)))
 return {eye:at(1),to:at(2),fov:mix(b[3],c[3],smoo(v))}
}
let filmTime=0
function pose(t,explore=null,cameraTime=t){
 filmTime=t
 let tau=explore?explore.time:tm(t),{eye,to,fov}=explore||look(cameraTime)
 if(!explore&&t>35&&t<37.5)to.lerp(V(-61,33,-605),span(35,35.74,36,37.46,t)*.83)
 if(!explore&&t>49.93){tau=0;eye=look(0).eye;to=look(0).to}
 let hall=step(35.7,38.25,t)*(1-step(46.8,49,t))
 mechanism(tau,explore);life(tau,!explore&&t>48.8?1-step(48.8,49.42,t):1);players(t,tau,explore)
 world.position.copy(eye).multiplyScalar(-1);cam.position.set(0,0,0);cam.fov=fov
 let focus=eye.distanceTo(to)
 cam.near=max(.07,min(4,focus/430));cam.updateProjectionMatrix();cam.lookAt(to.clone().sub(eye))
 let width=min(2360,max(52,focus*1.35)),s=sun.shadow.camera
 s.left=-width;s.right=width;s.top=width;s.bottom=-width;s.near=.1;s.far=width*5+700;s.updateProjectionMatrix()
 sun.shadow.normalBias=width*.00053
 sun.target.position.copy(to).sub(eye)
 sun.position.copy(sun.target.position).addScaledVector(V(-.85,.59,-.64),width*1.9+282)
 S.fog.density=mix(.00148,.00017,max(hall,step(330,1440,focus)))
 S.fog.color.copy(C(0x464478)).lerp(C(0x17346b),hall)
 S.environmentIntensity=mix(.47,.45,hall)
 edge.intensity=mix(1.44,1.7,hall)
 blue.intensity=mix(1.04,1.98,hall)
 let crossLight=span(35.08,35.58,36.24,37.27,t)
 iceSpot.position.set(512,92,-32).lerp(V(-203,155,-639),crossLight).sub(eye);iceSpot.intensity=11322+142000*crossLight
 blue.intensity+=crossLight*4.8
 stageSpill.position.set(-1125,221,704).sub(eye);stageSpill.intensity=2550000*hall
 foot.position.set(678,728,455).sub(eye);foot.intensity=hall*1580000
 back.position.set(-603,656,1093).sub(eye);back.intensity=hall*3390000
 bounce.position.set(eye.x+8,eye.y+16,eye.z+16).sub(eye);bounce.intensity=(1-hall)*382
 blue.intensity+=1.38*span(13,14.5,16.5,17.25,t)+2.2*span(22,23,25,26,t)
 syncGroups(eye)
 return {eye,to,focus,hall}
}
