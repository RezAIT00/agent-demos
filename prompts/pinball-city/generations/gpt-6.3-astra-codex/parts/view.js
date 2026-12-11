const point=(x,y,z)=>v3(x,y,z);
const cams=[
[0,19,12,55,-6,3,-5,48],[.45,24,11,58,-7,3,-5,48],
[1,-15,6,71,-3,2,-2,46],[1.97,-68,10,38,4,4,1,49],
[2.4,-60,11,68,0,2,0,50],[2.73,-4,18,84,0,2,0,51],[3.22,84,116,103,0,0,0,51],[3.8,44,169,155,0,0,0,52],
[4.87,-28,986,917,0,-7,565,55,1],[5.34,5,822,754,0,0,477,52,1],
[6.25,48,84,94,6,7,0,54],[7.24,-25,54,69,4,4,1,50],[8.28,-70,74,39,0,6,0,48],
[9.5,-37,72,-51,0,6,12,55],[10.5,-28,76,-69,0,4,4,50],[11.25,-28,84,-61,0,8,17,52],
[12.85,-12,92,-69,2,6,16,49],[14.35,-27,91,-77,0,3,0,50],
[15.1,-87,129,-33,0,3,-10,53],[16.36,72,210,631,185,20,487,54,1],[16.8,86,214,675,178,16,536,52,1],
[17.52,-53,116,89,0,0,28,53],[18.4,-45,72,71,0,1,5,49],
[19.67,-72,34,-14,1,0,1,47],[20.52,-68,39,2,-1,0,1,48],[21.55,-16,80,65,-5,0,-8,51],[22.18,-19,178,98,0,0,-23,53],
[23,-51,52,112,0,0,-12,49],[23.38,-16,34,90,0,0,-9,49],[24,46,59,122,0,0,-12,51],[25.46,76,93,71,0,0,-5,54],
[26.42,154,215,311,0,0,97,59],[27.04,45,967,1108,0,2,532,63,1],
[28.24,-51,414,709,-10,0,456,53,1],[28.65,46,382,699,-56,11,480,53,1],[29.12,145,434,565,-75,11,460,54,1],
[29.65,112,662,687,-98,11,512,57,1],[30.8,-122,725,875,0,12,560,55,1],
[31.53,-206,730,881,0,0,602,57,1],[32.75,-135,572,939,-47,0,718,59,1],
[33.85,-30,205,1012,26,10,883,54,1],[34.68,39,154,1018,23,8,924,54,1],
[34.95,22,128,1011,23,8,935,52,1],[35.45,209,438,1021,0,18,859,56,1],[36.34,957,670,704,0,76,782,56,1],
[37.24,1310,874,355,0,98,690,59,1],[38.12,704,437,527,0,104,1055,55,1],
[38.54,586,389,752,0,109,1089,55,1],[39.08,110,395,918,-25,0,630,55,1],
[39.54,46,98,139,0,0,-18,53],[39.94,19,12,55,-6,3,-5,48],[end,19,12,55,-6,3,-5,48]];
let focus=70;
function camera(t,state){
 let hero=state.balls.find(b=>b.alive)||state.balls[0],i=1;
 while(i<cams.length-1&&cams[i][0]<t)i++;
 function p(j,k){
 let q=cams[cl(j,0,cams.length-1)],num=q[k];
 if(k>6||q[8])return num;
 return num+[hero.x,hero.y,hero.z][(k-1)%3]}
 function at(k){let a=p(i-1,k),b=p(i,k),x=cl((t-cams[i-1][0])/(cams[i][0]-cams[i-1][0])),s=q=>{let m=p(q,k)-p(q-1,k),n=p(q+1,k)-p(q,k);return m*n>0?2*m*n/(m+n):0};
 return mix(a,b,S(x))+x*(1-x)*((1-x)*s(i-1)-x*s(i))}
 cam.position.set(at(1),at(2),at(3));let target=v3(at(4),at(5),at(6));focus=cam.position.distanceTo(target);cam.fov=at(7);cam.lookAt(target);cam.near=cl(focus*.003,.32,4);cam.far=5500;cam.updateProjectionMatrix()
}
const cube=new T.WebGLCubeRenderTarget(offline&&!fast?256:128,{type:T.HalfFloatType,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter}),eye=new T.CubeCamera(.8,3900,cube);
let metalShader=new T.ShaderMaterial({uniforms:{city:{value:cube.texture},centers:U.ballP},vertexShader:`varying vec3 n,p,lp;void main(){lp=position;p=(modelMatrix*vec4(position,1.)).xyz;n=mat3(modelMatrix)*normal;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
 fragmentShader:`varying vec3 n,p,lp;uniform samplerCube city;uniform vec3 centers[3];`+noise+`
 void main(){
 vec3 v=normalize(cameraPosition-p),N=normalize(n);
 float scratch=step(.986,hash(floor(lp.xy*vec2(2.2,130.))))+.5*step(.978,hash(floor(lp.zx*vec2(150.,1.8))));
 N=normalize(N+.004*(hash(floor(lp.xy*51.))-.5)+.012*scratch);
 vec3 r=reflect(-v,N);float f=pow(1.-max(0.,dot(v,N)),3.);
 for(int j=0;j<3;j++){vec3 h=centers[j]-p;float l=dot(h,r);float de=182.08-dot(h,h)+l*l;if(de>.0&&l>0.&&dot(h,h)>182.23)r=reflect(r,normalize((l-sqrt(de))*r-h));}vec3 c=textureCube(city,r).rgb*vec3(.74,.84,1.01);
 c+=env(r,p)*(.029+.12*smoothstep(.03,.7,r.y));
 c+=vec3(.36,.65,.93)*f+vec3(.1)*scratch;
 c+=vec3(2.,2.,2.5)*pow(max(0.,dot(r,normalize(vec3(-.45,.6,.44)))),65.);
 c+=vec3(.7,.82,1.)*(1.-smoothstep(.002,.057,abs(r.x*.6-r.z*.7+.18)))*smoothstep(.45,.62,r.y);
 gl_FragColor=vec4(c,1.);
 }`});
let balls=Array.from({length:3},()=>{let o=new T.Mesh(new T.SphereGeometry(R,112,72),metalShader);scene.add(o);return o});
let extraEyes=balls.map(()=>new T.CubeCamera(.8,3900,new T.WebGLCubeRenderTarget(128,{type:T.HalfFloatType,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter}))),extraMats=extraEyes.map(o=>new T.ShaderMaterial({vertexShader:metalShader.vertexShader,fragmentShader:metalShader.fragmentShader,uniforms:{city:{value:o.renderTarget.texture},centers:U.ballP}}));
let rt=new T.WebGLRenderTarget(width,height,{type:T.HalfFloatType,minFilter:T.LinearMipmapLinearFilter,generateMipmaps:true});rt.depthTexture=new T.DepthTexture(width,height,T.UnsignedIntType);
let lensPassScene=new T.Scene(),ortho=new T.OrthographicCamera(-1,1,1,-1,0,2);
let blend=new T.WebGLRenderTarget(width,height,{type:T.HalfFloatType,depthBuffer:false});
let lensPass=new T.ShaderMaterial({uniforms:{pic:{value:rt.texture},depth:{value:rt.depthTexture},lens:{value:new T.Vector4()},prev:{value:null},weight:{value:0},t:{value:0}},
 vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
 fragmentShader:`varying vec2 v;uniform sampler2D pic,depth,prev;uniform float weight,t;uniform vec4 lens;
 `+noise+`
 vec3 film(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
 void main(){
 vec2 q=v-.5;float dist=dot(q,q);vec2 ab=q*.00145;
 float z=texture2D(depth,v).x;float d=lens.x*lens.y/(lens.y+z*(lens.x-lens.y));
 float coc=clamp(lens.w*abs(d-lens.z)/(d*max(1.,lens.z-lens.w)),0.,.010);
 float lod=clamp(log2(1.+coc*238.),0.,3.9);
 vec3 c=textureLod(pic,v,lod).rgb;
 c.r=textureLod(pic,v-ab,lod).r;c.b=textureLod(pic,v+ab,lod).b;
 if(coc>.002){
 vec3 b=vec3(0.);for(int j=0;j<9;j++){float a=2.39996*float(j);b+=textureLod(pic,v+vec2(cos(a),sin(a))*coc*.29, max(0.,lod-1.)).rgb;}
 c=mix(c,b/9.,smoothstep(.002,.007,coc)*.74);}
 vec3 bloom=vec3(0.);
 for(int i=2;i<=7;i++){vec3 e=textureLod(pic,v,float(i)).rgb;bloom+=max(vec3(0.),e-.34)*.045;}
 c+=bloom;c*=1.-dist*.72;
 c=film(max(vec3(0.),c-.013)*.67);c=mix(vec3(dot(c,vec3(.24,.68,.08))),c,1.19);
 c=pow(max(c,vec3(.0005)),vec3(.467));
 if(weight>.0)c=mix(c,texture2D(prev,v).rgb,weight);
 c+=(hash(gl_FragCoord.xy+floor(t*60.))-.5)*.019;
 gl_FragColor=vec4(c,1.);}`});
lensPassScene.add(new T.Mesh(new T.PlaneGeometry(2,2),lensPass));
let chordCols=[ice,pink,lime,gold];
function draw(t,a,custom=null,second=false,two=false){
 headPivot.rotation.x=-.26-.09*smooth(36,38.5,t);headPivot.rotation.y=-.09+.115*sin(t*2);fingers.forEach((q,j)=>q.position.x=25+(2*j-1)*(322-6*a.q[j]));
 let g=a.t,loop=t>39.982||t<.00001?0:t;
 U.tm.value=loop;U.gt.value=g;
 let ch=chord(a.film===false?g%hi:g);U.keyC.value.set(...new T.Color(chordCols[[50,52].includes(ch[1])?0:(ch[1]%3+1)]).toArray()).multiplyScalar(a.film===false?(.32+min(.65,table.strike*.025)+(table.balls.length>1?.85:0)):.64);
 let hero=a.balls.find(b=>b.alive)||a.balls[0];
 let energy=[0,0,0];for(let h of a.film===false?[]:hits){if(!h.id.startsWith('crown'))continue;let d=abs(t-h.film);d=min(d,end-d);energy[+h.id.slice(-1)]+=exp(-d*d*5)}
 for(let j=0;j<3;j++){let [x,z]=pops[j];energy[j]+=1-smooth(32,66,hypot(x-hero.x,z-hero.z));collars[j].position.y=22-5*energy[j]}
 U.power.value.set(...energy);
 for(let j=0;j<2;j++)bats[j].rotation.y=(2*j-1)*(.49-1.06*a.q[j]);
 for(let i=0;i<5;i++){let h=a.bank[i];let progress=h?smooth(0,.022,g-h):0;
 towers[i].position.z=drops[i][1]+(h?cl((g-h)*715,0,12)*(1-smooth(.022,.038,g-h)):0);
 if(!h&&g>1.83&&g<1.941&&a.film!==false)progress=1-smooth(1.8345,1.94,g);
 towers[i].position.y=-progress*[58,68,82,70,61][i]}
 spinner.rotation.x=42*(1-exp(-max(0,g-(a.film===false?table.spinStart:1.201))*4));
 trains.forEach((q,j)=>{let f=tau*loop/end-j*.098+.4;q.position.set(...railsky(f));q.rotation.y=atan2(-114*sin(f),260*cos(f))});
 let blast=a.film===false?6:loop>38?loop-end:loop;
 dust.scale.setScalar((.92+1.2*cl(blast))*smooth(-.37,-.08,blast)*(1-smooth(.92,1.3,blast)));dust.visible=blast<1.3&&blast>-.37;dust.position.y=14+max(0,blast)*13;
 birds.forEach((q,j)=>{let f=tau*j/19,u=max(0,blast-.3);q.position.set(-100+(20+u*18)*cos(f),39+u*(12+j),377+(20+u*22)*sin(f));q.rotation.set(0,-f,.5*sin(28*u+j));q.visible=u<4});
 if(custom)custom();else camera(t,a);
 sky.visible=cam.position.y>115;room.visible=kid.visible=t>35.1&&t<39.27||custom!=null;
 let shown=b=>b&&(b.alive||(b.z>1050&&b.y>-R)),lead=0;for(let i=0;i<3;i++){let b=a.balls[i];balls[i].visible=false;if(shown(b)){
 balls[i].position.set(b.x,b.y,b.z);balls[i].rotation.set(b.ax,0,b.az);U.ballP.value[i].copy(balls[i].position);if(b===hero)lead=i
 }else U.ballP.value[i].set(5000,0,0)}
 aura(a,t,g);streaks.forEach(m=>m.layers.set(1));cam.layers.enable(1);eye.position.copy(balls[lead].position);eye.update(rr,scene);
 if(offline&&!fast)for(let j=0;j<3;j++)if(j!==lead&&shown(a.balls[j])){let probe=extraEyes[j];probe.position.copy(balls[j].position);probe.update(rr,scene)}
 balls.forEach((m,j)=>{m.material=offline&&!fast&&j!==lead?extraMats[j]:metalShader});
 balls.forEach((m,i)=>m.visible=!!shown(a.balls[i]));
 rr.setRenderTarget(rt);rr.render(scene,cam);
 let f=12/Math.tan(cam.fov*PI/360);lensPass.uniforms.lens.value.set(cam.near,cam.far,focus,f*f/(24*(focus<160?25:10)));lensPass.uniforms.t.value=loop;
 lensPass.uniforms.prev.value=second?blend.texture:null;lensPass.uniforms.weight.value=second?.5:0;
 rr.setRenderTarget(two&&!second?blend:null);rr.render(lensPassScene,ortho);rr.setRenderTarget(null)
}
function renderAt(t){
 t=cl(t,0,end);if(t===end)t=0;
 if(offline&&!fast){let d=t>0?.00115:0;draw(t-d,pose(t-d),null,false,true);draw(t+d,pose(t+d),null,true,true)}
 else draw(t,pose(t))
}
window.renderAt=renderAt;

