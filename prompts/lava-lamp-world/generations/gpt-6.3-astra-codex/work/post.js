const target=(w,h,d=false)=>{let rt=new G.WebGLRenderTarget(Math.round(w),Math.round(h),{type:G.HalfFloatType,depthBuffer:d});if(d)rt.depthTexture=new G.DepthTexture(rt.width,rt.height,G.UnsignedIntType);return rt};
let main=target(w,H,true),outer=target(w,H,true),beauty=target(w,H),glows=[4,8,16,32].map(k=>target(w/k,H/k)),frames=[target(w,H),target(w,H)];
interiorUniforms.image.value=main.texture;
const quad=new G.Mesh(new G.PlaneGeometry(2,2)),screenCam=new G.Camera();quad.frustumCulled=false;
const pass=(fragmentShader,props={})=>new G.ShaderMaterial({vertexShader:`varying vec2 q;void main(){q=uv;gl_Position=vec4(position.xy,0.,1.);}`,fragmentShader:`varying vec2 q;uniform sampler2D src;uniform vec2 pixel;uniform float focus,outside;\n`+fragmentShader,uniforms:{...uni,src:U(null),...props},depthTest:false,depthWrite:false});
function run(m,dst,src){
 if(src)m.uniforms.src.value=src.texture;quad.material=m;gpu.setRenderTarget(dst);gpu.render(quad,screenCam)
}
const optic=pass(`
 uniform sampler2D zbuf;
 uniform float nearZ,fl;
 float z(vec2 uv){return nearZ/(1.-texture2D(zbuf,uv).x*(1.-nearZ/3500.));}
 void main(){
 float dep=z(q),coc=clamp(abs(1.-focus/dep)*fl,0.,9.);
 vec3 col=texture2D(src,q).rgb;
 float count=1.,a=0.,occ=0.;
 vec2 d=vec2(.0,1.);
 for(int i=0;i<16;i++){
   d=mat2(-.73737,-.67549,.67549,-.73737)*d;
   float f=sqrt((float(i)+.5)/16.);
   vec2 u=q+d*pixel*f*max(.56,coc);
   vec3 b=texture2D(src,u).rgb;
   float m=step(dep*.77,z(u));
   col+=b*m;count+=m;
   float dz=dep-z(q+d*pixel*f*16.);
   a+=smoothstep(.001,.007,dz/dep)*(1.-smoothstep(.02,.15,dz/dep));
   float oc=dep-z(q+d*pixel*f*45.);
   occ+=smoothstep(.001,.014,oc/dep)*(1.-smoothstep(.06,.18,oc/dep));
 }
 float ao=clamp(a*.063+occ*.032,0.,.64);
 gl_FragColor=vec4(col/count*(1.-ao*vec3(1.,1.,.82)),1.);
 }`,{zbuf:U(main.depthTexture),nearZ:U(1),fl:U(5)});
// At the meniscus one refracted colour sample has two focal distances.
// Weight the two lens responses continuously as the entrance pupil crosses the wall.
const insideLens=target(w,H),outsideLens=target(w,H);
const wallOptics=pass(`uniform sampler2D nearGlass;
void main(){gl_FragColor=mix(texture2D(src,q),texture2D(nearGlass,q),smoothstep(.0,.42,outside));}`,{nearGlass:U(outsideLens.texture)});
const bloom=pass(`uniform vec2 stride;uniform float threshold;
void main(){
 vec3 b=vec3(0.);
 for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
  vec3 s=texture2D(src,q+vec2(i,j)*stride).rgb;
  b+=max(s-.38*threshold,0.);
 }
 gl_FragColor=vec4(b/9.,1.);
}`,{stride:U(new G.Vector2()),threshold:U(1)});
const processFilm=pass(`
uniform sampler2D b0,b1,b2,b3;
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){
 vec3 c=texture2D(src,q).rgb;
 vec3 glow=texture2D(b0,q).rgb*.13+texture2D(b1,q).rgb*.12+texture2D(b2,q).rgb*.11+texture2D(b3,q).rgb*.146;
 float vig=1.-.78*dot(q-.5,q-.5);
 c=(c+glow)*vig;
 c=pow(aces(c*.67),vec3(.45455));
 c=mix(vec3(dot(c,vec3(.21,.71,.08))),c,1.085);
 gl_FragColor=vec4(c,1.);
}`,Object.fromEntries(glows.map((rt,i)=>['b'+i,U(rt.texture)])));
const finish=pass(`uniform sampler2D second;uniform float time;void main(){
 vec3 a=texture2D(src,q).rgb,b=texture2D(second,q).rgb;
 float grain=fract(52.982*fract(dot(gl_FragCoord.xy+time*12.,vec2(.06711056,.00583715))));
 gl_FragColor=vec4(.5*(a+b)+(grain-.5)*.013,1.);}`,{second:U(null),time:U(0)});
function shoot(t,i,explore,sim){
 pose(t,explore,sim);gpu.setRenderTarget(main);gpu.render(sea,camera);
 let out=uni.outside.value;
 if(out>0){gpu.setRenderTarget(outer);gpu.setClearColor(0x050312);let pos=camera.position.clone();if(!explore){let r=Math.hypot(pos.x,pos.z),f=mix((wall(pos.y)+1.8)/r,1.,out);camera.position.x*=f;camera.position.z*=f;camera.updateMatrixWorld()}gpu.render(room,camera);camera.position.copy(pos);camera.updateMatrixWorld()}
 let src=out>0?outer:main;
 optic.uniforms.zbuf.value=src.depthTexture;optic.uniforms.nearZ.value=camera.near;
 let focus=uni.focus.value,focal=focus/(1+2*focus*Math.tan(camera.fov*PI/360)/4.8);
 optic.uniforms.fl.value=clamp(H*focal*focal/(4.8*2*max(.02,focus-focal)*42),1.36,3.17)*(1.-out*.84);
 if(out>0&&out<.42){
  run(optic,outsideLens,src);
  optic.uniforms.zbuf.value=main.depthTexture;
  run(optic,insideLens,src);
  run(wallOptics,beauty,insideLens)
 }else run(optic,beauty,src);
 let prev=beauty;
 for(let j=0;j<4;j++){
  bloom.uniforms.stride.value.set(.84/glows[j].width,.84/glows[j].height);
  bloom.uniforms.threshold.value=+(j===0);run(bloom,glows[j],prev);prev=glows[j]
 }
 run(processFilm,frames[i],beauty)
}
const last=2399/60;
function renderAt(t,explore=false,sim=0){
 let u=t>=last?0:t,aa=renderMode&&!opt.has('draft');
 shoot(u,0,explore,sim);
 if(aa)shoot((u+1/480)%40,1,false,0);
 finish.uniforms.second.value=frames[+aa].texture;finish.uniforms.time.value=u;
 run(finish,null,frames[0])
}
window.renderAt=renderAt;
window.data={timed,cycle,events:big.events,worlds:islands.map(({name,style,buildings,people,ships})=>({name,style,buildings,people,ships}))};

