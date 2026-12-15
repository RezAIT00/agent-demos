// Stage coordinates measured vertically from bridge height
const velvet=0x131422,skin=0xbb7052;
egg(rig,0,0,0,8100,8100,8100,0x120e26,29,null,fine);
box(rig,0,-589,0,12000,24,9700,0x171013,13);
for(let j=0;j<47;j++)box(rig,0,-575,-2110+j*91,5800,3,89,j%3?0x211615:0x251918,13);
for(let j=-31;j<=31;j++){
 let x=70*j;box(rig,x,0,-1920,75,3700,55,0x100c1e,15,[0,.25*sin(j),0]);
 for(let k=0;k<2;k++)egg(rig,x,rr(-210,852),rr(-1906,-1630),rr(2,10),9,7,pick([0xff633a,0xe38d2f,0x7458de]),18)
}
for(let j=0;j<14;j++){
 let r=1900+220*j;
 for(let i=-15;i<=15;i++){
 let a=i*.099;egg(rig,sin(a)*r,-332+j*124,cos(a)*r,99,167,51,0x551424,15,[0,a,0]);
 }
}
for(let i=-8;i<=8;i++){
 let x=i*272,y=rr(470,1300),z=rr(1030,1700);
 cylinder(rig,x,y,z,65,157,0x10111d,15,[PI/2,0,0]);egg(rig,x,y,z-78,56,56,5,pick([0xff3464,0xffaf42,0x8acaff]),19)
}
for(let s of [-1,1])for(let i=0;i<5;i++){
 let x=s*(613+107*i),y=410+71*i,z=-810;
 egg(rig,x,y,z,41,41,34,s>0?0xff355b:0x70cdff,19);
}
egg(player,12,160,-331,235,350,149,velvet,15,null,fine);
add(player,grid(82,51,(u,v)=>{let a=u*TAU,w=177+52*v**2+15*cos(TAU*v),fold=10*sin(16*a+v*8)+4*sin(a*31-v*14);return [cos(a)*(w+fold),-143+520*v,-303+sin(a)*(124+fold)]}),velvet,15);
for(let s of [-1,1]){
 tube(player,[[s*139,375,-232],[s*126,338,-193],[s*70,262,-176],[s*33,173,-165],[s*15,48,-174]],14,0x2e1b2b,15,42,16);
 for(let j=0;j<3;j++)egg(player,s*39,39+j*71,-165,9,9,4,0x483124,17);
}
egg(player,11,543,-271,105,141,113,skin,14,null,fine);
egg(player,23,595,-289,118,119,120,0x25120e,15,null,fine);
for(let s of [-1,1]){
 let k=[s*302,-128,19],hip=[s*164,-135,-311],boot=[s*350,-529,-57];
 dress(player,hip,k,116,2,velvet);
 dress(player,k,boot,97,2,velvet);
 egg(player,...k,99,103,86,velvet,15,null,fine);egg(player,boot[0],-546,boot[2]+19,74,48,131,0x1e1419,12);
}
const fingertip=group(outside),grip=group(outside);
function hand(p,s){
 egg(p,s*46,0,-31,53,61,32,skin,14,[0,s*.8,0],fine);
 for(let i=0;i<4;i++){
 let y=(i-1.5)*21,offset=i==1?0:14+5*abs(i-1);
 tube(p,[[s*66,y,-21],[s*59,y,15],[s*29,y,29],[s*offset,y,9]],10.4,skin,14,23,15);
 egg(p,s*offset,y,9,10.3,10.1,12,skin,14);egg(p,s*(offset+4),y,18,7,7,3,0xd99c86,14)
 }
}
hand(fingertip,1);bowHand(grip);
let arms=[];
for(let i=0;i<4;i++)arms.push(tailoredArm(i));
function limb(i,a,b){let l=b.clone().sub(a),r=i%2?53:68;arms[i].position.copy(a).lerp(b,.5);arms[i].scale.set(r,l.length(),r);arms[i].quaternion.setFromUnitVectors(Y,l.normalize())}
function performance(t){
 let o=strokeAt(t),ct=contact(o,t),d=o.betaDist;
 let index=o.index,next=strokes[(index+1)%strokes.length],prev=strokes[(index+strokes.length-1)%strokes.length];
 function cross(f){let a=f(prev),b=f(o),c=f(next),u=t-o.time;return mix(mix(a,b,smooth(-.11,.11,u)),c,smooth(o.duration-.11,o.duration+.11,u))}
 let lineK=cross(o=>o.voices.reduce((sum,v)=>sum+v.k,0)/o.voices.length),ang=Math.atan(.0182*sx(lineK)*(1-d/690)/(1-.39*d/690));
 bow.rotation.y=ang;bow.position.copy(stringP(lineK,cross(q=>q.betaDist)));bow.position.z+=cross(q=>q.voices.length>1?.048:strings[q.voices[0].k].diameter*.49);bow.position.x+=ct.x*cos(ang);bow.position.z-=ct.x*sin(ang);
 grip.position.copy(V(-283,0,14).applyQuaternion(bow.quaternion)).add(bow.position);grip.rotation.copy(bow.rotation);
 let stop=cross(o=>max(...o.voices.map(n=>n.stop),14));
 let active=o.voices.find(n=>n.stop>.001);
 if(active){let len=active.length*2**(-cents(active,ct.u,t-o.time)/1200);fingertip.position.copy(stringP(active.k,len))}else fingertip.position.copy(stringP(lineK,690-stop));fingertip.position.y+=11;fingertip.position.z+=active?2:8;
 let a=H(-171,339,-243),b=H(-427+ct.x*.32,167+ct.x*.17,30),c=H(174,321,-254),e=H(319,277,9);
 limb(0,a,b);limb(1,b,grip.position.clone().add(V(-72,72,-35).applyQuaternion(grip.quaternion)));limb(2,c,e);limb(3,e,fingertip.position);
 for(let i=0;i<4;i++){
 let r=ribbons[i],note=o.voices.find(n=>n.k==i);r.visible=!!note;
 if(note){r.material.uniforms.part.value=note.length/690;r.material.uniforms.width.value=ct.speed*note.length/(d*note.frequency)}
 }
 let pump=o.voices.reduce((s,n)=>s+1/sqrt(1+((n.frequency-102)/11)**2),0)*(.35+.65*sin(PI*ct.u));
 uniforms.pump.value=pump;bridge.rotation.z=pump*.00024;post.scale.z=1+pump*.00025;
 for(let j=0;j<4;j++){
 let voice=o.voices.find(n=>n.k===j);secondStops[j].visible=!!voice&&voice!==active&&voice.stop>.001;
 if(secondStops[j].visible){let tip=stringP(j,voice.length),end=fingertip.position.clone().add(V(47,4,-10));let l=end.clone().sub(tip);secondStops[j].position.copy(tip).lerp(end,.5);secondStops[j].scale.set(1,l.length(),1);secondStops[j].quaternion.setFromUnitVectors(Y,l.normalize())}
 }
}
const secondStops=Array.from({length:4},()=>{let p=group(outside);cylinder(p,0,0,0,9,1,skin,14);egg(p,0,-.475,0,10,.098,10,skin,14);return p});
const dustGeo=new T.InstancedBufferGeometry();
dustGeo.setAttribute('position',new T.Float32BufferAttribute([-.5,-.5,0,.5,-.5,0,0,.5,0,0,0,1],3));
dustGeo.setIndex([0,1,2,0,3,1,2,1,3,0,2,3]);let motes=[];
for(let j=0;j<32500;j++){let side=rng()<.5?-1:1,z=rr(-59,79),y=rr(-57,53),w=76-z;
 motes.push(side*(center(y)+(.24+.08*side)*w+rr(-18,18)),y-w*.32,z,rr(.012,.088))}
dustGeo.setAttribute('seed',new T.InstancedBufferAttribute(new Float32Array(motes),4));dustGeo.instanceCount=motes.length/4;
const dust=new T.Mesh(dustGeo,new T.ShaderMaterial({uniforms,side:T.DoubleSide,vertexShader:common+`
 attribute vec4 seed;
 void main(){vec3 p=seed.xyz;float h=hash(p.xy);
 p+=vec3(sin(tm*.471+p.x),cos(tm*.314+p.z),sin(tm*.628+p.y))*(.38+h);
 p+=position*seed.w*vec3(.8,.65,1.+pump*5.);P=p;
 colorTag=vec4(vec3(1.,.56+.22*h,.21+.3*h)*(.6+6.*pow(h,5.)),1.);
 gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);if(distance(seed.xyz,cameraPosition)<4.)gl_Position=vec4(2.,2.,2.,1.);}`,fragmentShader:common+`void main(){gl_FragColor=colorTag;}`}));
dust.frustumCulled=false;breath.add(dust)
