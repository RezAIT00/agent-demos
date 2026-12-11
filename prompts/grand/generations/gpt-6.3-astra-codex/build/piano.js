// Instrument. A local unit is one millimetre on the stage.
const main=first.q,hx=main.x
let wireDraw=[]
function stringBank(bass){
 let xyz=[],norm=[],uv=[],idx=[],segments=[],color=[]
 for(let s of wires){
 let q=s.q;if((q.i<20)!==bass)continue
 let count=realTime?(q===main?162:bass?104:42):(bass?220:q===main?356:96),n=realTime?(bass?12:8):(bass?18:12),start=xyz.length/3
 let r=q.D*.5
 for(let k=0;k<=count;k++){
 let u=k/count,l=q.L*u-q.H,[x,y,z]=wirePos(s,l)
 for(let j=0;j<=n;j++){
 let a=j*TAU/n,dx=cos(q.ang)*cos(a),dy=sin(a),dz=sin(q.ang)*cos(a)
 let p=xyz.length/3
 xyz.push(x+r*dx,y+r*dy,z+r*dz);norm.push(dx,dy,dz);uv.push(j/n,bass?l/q.wind:l)
 let polish=.83+.14*step(0,4,abs(l))+.03*R()
 color.push(polish,polish,polish)
 if(j<n&&k<count)idx.push(p,p+n+1,p+1,p+1,p+n+1,p+n+2)
 }}
 segments.push({s,count,n,start})
 }
 let g=new T.BufferGeometry();for(let [k,v,d] of [['position',xyz,3],['normal',norm,3],['uv',uv,2],['color',color,3]])g.setAttribute(k,new T.Float32BufferAttribute(v,d))
 g.setIndex(idx);g.attributes.position.setUsage(T.DynamicDrawUsage)
 let mat=new T.MeshStandardMaterial({color:bass?0xff7934:0x9dc9f5,vertexColors:true,metalness:.86,roughness:bass?.235:.235})
 mat.customProgramCacheKey=()=>'wire'+bass
 mat.onBeforeCompile=s=>{
 s.uniforms.grit={value:grit}
 s.vertexShader='varying vec2 cylUV;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ncylUV=uv;')
 s.fragmentShader='uniform sampler2D grit; varying vec2 cylUV;\n'+s.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
 float marks=texture2D(grit,vec2(cylUV.x*2.,cylUV.y*.013)).x-.5;
 roughnessFactor+=marks*.15;
 float helix=cylUV.y-cylUV.x;
 vec3 slope=normalize(dFdx(vViewPosition)*dFdx(cylUV.y)+dFdy(vViewPosition)*dFdy(cylUV.y));
 float r=fract(helix)-.5;
 float keep=1.-smoothstep(.28,.77,fwidth(helix));
 normal=normalize(normal+marks*.085*cross(slope,normal)${bass?'+slope*r*2.3*keep':''});
 ${bass?'diffuseColor.rgb*=1.-.58*smoothstep(.32,.5,abs(r))*keep;':''}
 `)
 }
 let o=new T.Mesh(g,mat);o.castShadow=o.receiveShadow=true;world.add(o);wireDraw.push({g,segments})
}
stringBank(false);stringBank(true)
function wireMotion(t,pedDown){
 let energy=0
 for(let q of Q)for(let e of q.active)if(t>=e.start)energy+=e.v*exp(-2*(t-e.start))
 for(let {g,segments} of wireDraw){
 let arr=g.attributes.position.array,base=g.attributes.normal.array,change=false
 for(let item of segments){
 let {s,n,count,start}=item,q=s.q,open=q.i>=71||q.lift>.1
 let sym=open?min(.082,energy*.027)*sin(t*TAU*s.f):0
 let active=q.active.length||abs(sym)>.0001
 if(!active&&!item.was)continue
 item.was=active;change=true
 for(let k=0;k<=count;k++){
 let u=k/count,y=q.y+wave(s,u,t,q.active)+sym*sin(PI*u)
 for(let j=0;j<=n;j++)arr[3*(start+k*(n+1)+j)+1]=y+q.D*.5*(realTime?base[3*(start+k*(n+1)+j)+1]:sin(TAU*j/n))
 }}
 if(change)g.attributes.position.needsUpdate=true
 }}
function pear(w,ratio){
 let shape=new T.Shape()
 shape.moveTo(0,0);shape.bezierCurveTo(9,0,12,-9,10,-19);shape.bezierCurveTo(8,-29,4,-41,3,-48);shape.lineTo(-3,-48);shape.bezierCurveTo(-5,-40,-11,-25,-11,-16);shape.bezierCurveTo(-11,-7,-8,0,0,0)
 let g=new T.ExtrudeGeometry(shape,{depth:w-1,curveSegments:12,bevelSize:.48,bevelThickness:.5,bevelSegments:4}).translate(0,0,-w/2+.5).rotateY(PI/2);g.scale(1,ratio,ratio)
 return g
}
const feltG=pear(10.4,1),underG=pear(10.55,.77),heartG=pear(10.72,.605)
let pins=[],heads=[],keyNodes=[]
for(let q of Q){
 let {i,x,y,H,L,N,ang}=q, bass=i<20,r=q.D/2
 let pivot=q.hammer=node(x,y-r-48,0),a=q.base=node(x,0,0),k=q.key=node(q.nx,-97,286)
 let d=q.damper=node(...nearPos(q,bass?69:55),-ang)
 // Blanc de laine, inner felt and hardwood moulding.
 obj(feltG,wool,0xfff0d6,0,0,0,.96,1,1,0,0,0,pivot)
 obj(underG,wool,i%5?0xd91935:0xe43e20,0,-5.5,0,.96,1,1,0,0,0,pivot)
 obj(heartG,timber,0xda8844,0,-10.5,0,.96,1,1,0,0,0,pivot)
 for(let j of [-1,1]){ball(5.16*j,-26,0,.27,4.6,4.6,timber,walnut,pivot);ball(5.22*j,-26,0,.22,2.7,2.7,metal,chrome,pivot)}
 rod([0,-34,4],[0,-34,146],5.4,timber,0xe6b578,pivot,tubeG)
 pillow(0,-46,-2,8,9,7,timber,0xd49454,pivot)
 rod([0,-35,125],[0,-40,125],8,wool,0xc18451,pivot)
 for(let s of q.str){
 let [x1,y1,z1]=wirePos(s,-H),[x2,y2,z2]=wirePos(s,L-H)
 let tune=wirePos(s,-H-84-s.j*24),[tx,ty,tz]=tune
 pins.push(tune)
 let hitch=wirePos(s,L-H+max(27,min(105,L*.105)))
 rod([x1,y,z1],[tx,ty+5,tz],min(q.d,1.35),metal,chrome,null,tubeG)
 cyl(tx,ty+4,tz,7.2,29,metal,0xb9bdc4);cyl(tx,ty-5,tz,10.6,1.7,gold,gilt)
 pillow(tx,ty+18.2,tz,5.6,9,5.6,metal,chrome,null,.34)
 for(let j=0;j<4;j++)hoop(tx,ty+4+1.16*j,tz,9.3,metal,bass?0xff8434:chrome,null,PI/2)
 rod([x2,y,z2],[...hitch],q.d,metal,chrome)
 rod([hitch[0],y-9,hitch[2]],[hitch[0]+1.8,y+7,hitch[2]-2.3],4.3,metal,chrome)
 for(let dz of [-2,7])rod([x2,y-8,z2-dz],[x2+(dz<0?-2:2),y+4,z2-dz],2.46,metal,0xe3d3b0)
 if(i<53){
 hoop(x1,y,z1,3.9,gold,gilt,null,0,-ang)
 cyl(x1,y-7,z1,3.4,10,gold,gilt)
 }
 }
 let [ax,ay,az]=nearPos(q,-H),[bx,by,bz]=nearPos(q,L-H)
 pillow(ax,y-19,az+60,17,26,147,gold,gilt,null,-ang)
 pillow(ax,y-39,az+72,16,22,168,timber,walnut,null,-ang)
 if(i<53){
 pillow(ax,y+2.5,az,12.2,2.6,5.8,gold,gilt,null,-ang)
 pillow(ax,y-4.4,az,11.9,6.2,5.4,gold,brass,null,-ang)
 }else pillow(ax,y+5,az,15,9.7,14,gold,gilt)
 pillow(ax-41*sin(ang),y+.5,az+41*cos(ang),15,3.1,10,wool,ruby,null,-ang)
 // Beech bridge cap and graphite crown, duplex and hitch plate.
 let next=nearPos(Q[i+1]&&i!==19?Q[i+1]:q,Q[i+1]&&i!==19?Q[i+1].L-Q[i+1].H:L-H)
 let len=max(15,Math.hypot(next[0]-bx,next[2]-bz)+2),angle=-Math.atan2(next[2]-bz,next[0]-bx)
 let mx=(bx+next[0])/2,mz=(bz+next[2])/2
 box(mx,(y-3)/2,mz,len,y-3,17,timber,0xba6434,null,angle)
 box(mx,y-2.25,mz,len,4.4,17.4,paint,0x28212b,null,angle)
 let ht=nearPos(q,L-H+max(27,min(105,L*.105)))
 pillow(ht[0],y-11,ht[2],19,19,32,gold,gilt)
 if(i<71){
 let size=bass?43:26
 pillow(0,9.6,0,11,7,size,ebony,0x181422,d)
 pillow(0,6.3,0,10.7,1.6,size-1,wool,ruby,d)
 for(let j of [-1,1])pillow(0,3.1,j*size*.26,9.2,5.6,size*.38,wool,linen,d)
 rod([5,7,0],[6,-61,0],.89,metal,chrome,d)
 for(let j of [-1,1]){cyl(0,13.2,j*size*.32,2.3,.6,gold,gilt,d);lamp(0,14,j*size*.32,.84,0xff7d27,d)}
 }
 // Capstan, wippen, repetition lever, jack, spring and check.
 let j=q.j=node(0,-83,89,0,a)
 rod([0,-102,157],[0,-81,135],4.9,gold,gilt,a)
 pillow(0,0,16,9,7,89,timber,0xe69f58,j,0,0)
 rod([0,0,0],[0,21,11],4.7,timber,0xf9c985,j)
 rod([0,15,0],[0,20,53],4.8,timber,0xe8b673,j)
 rod([-2,5,0],[-2,15,30],.68,metal,chrome,j)
 pillow(0,-78,-12,11,14,6,wool,ruby,a,0,.24)
 rod([0,-100,-5],[0,-76,-12],2,metal,chrome,a)
 cyl(0,-96,286,10,3,wool,ruby,a)
 cyl(0,-95,286,4,16,metal,chrome,a)
 for(let [yy,zz] of [[-84,94],[-71,148]])rod([-5,yy,zz],[5,yy,zz],4,wool,ruby,a)
 // The front of each key rotates about the balance rail.
 if(q.black){pillow(0,24,148,12.8,23,98,ebony,0x110f17,k);box(0,7,144,13,20,136,timber,0x4f2f1f,k)}
 else {pillow(0,8,218,22.9,20,59,paint,0xfcead1,k);box(0,8,148,12.5,20,91,paint,0xffefd8,k)}
 rod([0,0,115],[x-q.nx,-5,-264],10.5,timber,0xc07a3d,k)
}
bake()
for(let q of Q){
 if(abs(q.i-main.i)>2)continue
 for(let i=0;i<530;i++){let z=rr(-6,6),x=rr(-4.88,4.88)
 let y=-.33+.5-.055*z*z
 rod([x,y-.23,z],[x+rr(-.055,.055),y+rr(0,.15),z+.05],rr(.012,.031),wool,pick([linen,0xe7caaa,0xfffbe6]),q.hammer)}
 for(let s of q.str)for(let i=0;i<23;i++)ball(s.dx+rr(-.25,.25),.432,rr(-.47,.47),.122,.048,.16,wool,0xb89a72,q.hammer,0,0,0,miniG)
}
bake(85,V(hx,26,0))
function mechanism(t,live){
 let sustain=live?live.sustain:ped(t),shift=3.2*(live?live.soft:soft(t))
 for(let q of Q){
 let events=live?live.notes[q.i]:q.ev
 if(!live&&t>end-.2&&q===main)events=[{...first,start:end,off:end+2,free:end+2}]
 q.active=events.filter(e=>t>=e.start-.001&&t<e.free+.35&&t-e.start<6)
 let {k,h,d,jack}=action(q,t,events)
 q.lift=max(sustain,d)
 q.damper.y=q.y+.5*q.D+q.lift*9.3
 q.base.x=q.x+shift;q.key.x=q.nx+shift;q.key.rx=.042*k
 q.j.y=-83+k*14;q.j.rx=jack*.19
 let ang=Math.asin(48*(1-h)/146)
 q.hammer.x=q.x+shift;q.hammer.rx=-ang
 q.hammer.z=146*(1-cos(ang))+34*sin(-ang)
 q.hammer.y=q.y-q.D/2-48*(1-h)-34*(1-cos(ang))+h*wave(q.str[q.N-1],q.H/q.L,t,q.active)
 }
 wireMotion(t,sustain)
}
