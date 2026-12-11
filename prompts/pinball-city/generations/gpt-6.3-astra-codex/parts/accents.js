let glowTex=document.createElement('canvas');glowTex.width=glowTex.height=128;
let brush=glowTex.getContext('2d',{willReadFrequently:true}),wash=brush.createRadialGradient(64,64,0,64,64,64);
for(let [k,v] of [[0,.89],[.07,.65],[.16,.35],[.33,.134],[.68,.038],[1,0]])wash.addColorStop(k,'rgba(255,255,255,'+v+')');
brush.fillStyle=wash;brush.fillRect(0,0,128,128);
let haloTex=new T.CanvasTexture(glowTex),flares=[];
function flare(x,y,z,r,c,intensity){
 let light=new T.Sprite(new T.SpriteMaterial({map:haloTex,color:c,depthWrite:false,opacity:intensity,transparent:true,blending:T.AdditiveBlending}));light.position.set(x,y,z);light.scale.set(r,r,1);scene.add(light);return light
}
for(let [j,[x,z]] of pops.entries()){
 let c=[pink,ice,peach][j];flares.push(flare(x,46,z,120,c,1));flare(x,56,z,29,gold,.7);
 for(let i=0;i<6;i++)flare(x+cos(i*PI/3)*25,31,z+sin(i*PI/3)*25,28,c,.72)}
for(let [x,z] of drops)flare(x,3,z,57,peach,.48);
for(let [x,z]of [[-173,512],[-26,617],[27,161]])flare(x,x===27?68:8,z,92,lime,.7);
let arcadeLights=[[295,-54,1001,401,pink],[280,-142,325,575,pink],[280,-115,779,584,peach],[279,7,299,478,ice],[0,310,1620,555,pink],[-745,154,882,760,ice],[-827,30,290,665,pink],[240,-559,489,870,ice],[344,-38,772,578,0xff4265],[211,185,1309,300,peach]].map(([x,y,z,r,c])=>flare(x,y,z,r,c,.39));
arcadeLights.forEach(f=>{room.add(f)});
let streaks=[ice,gold,pink].map(c=>{
 let geo=new T.BufferGeometry(),p=new Float32Array(120*3);geo.setAttribute('position',new T.BufferAttribute(p,3));
 let mat=new T.ShaderMaterial({uniforms:{tint:{value:new T.Color(c)},amount:{value:0}},
 vertexShader:`varying float alpha;void main(){float x=float(gl_VertexID)/120.;alpha=(1.-x)*(1.-x);vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=max(1.,(25.+31.*alpha)*1200./max(1.,-p.z));}`,
 fragmentShader:`varying float alpha;uniform vec3 tint;uniform float amount;
 void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(tint+.05,(.063*pow(max(0.,1.-d),3.)+.047*exp(-54.*d*d))*alpha*amount);}`,
 transparent:true,depthWrite:false,blending:T.AdditiveBlending});
 let m=new T.Points(geo,mat);m.frustumCulled=false;scene.add(m);return m});
function aura(a,t,g){
 let mult=smooth(26.4,27.2,t)*(1-smooth(35,36,t));
 flares.forEach((f,i)=>f.material.opacity=.49+U.power.value.getComponent(i)*.75+mult*.75);
 streaks.forEach((m,j)=>{let b=a.balls[j];m.visible=!!b?.alive&&g<5.28&&g>.17&&a.film!==false;
 if(!m.visible)return;let attr=m.geometry.attributes.position;
 for(let i=0;i<120;i++){let h=trace[cl(floor(g/dt)-i*2,0,trace.length-1)].balls[j]||b;
 attr.setXYZ(i,h.x+sin(i*34)*1.5,h.y+cos(i*65)*1.8,h.z+sin(i*43)*1.8)}
 attr.needsUpdate=true;m.material.uniforms.amount.value=(.41+mult*1.41)*smooth(100,510,focus)*smooth(.17,.20,g)*(1.-smooth(5.18,5.28,g))})
}

