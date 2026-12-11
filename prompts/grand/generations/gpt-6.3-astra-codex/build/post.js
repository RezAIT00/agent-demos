let W,H,rt,acc,livePass=0,shadowEye=V(),shadowWorld=M()
const quad=new T.PlaneGeometry(2,2),quadCam=new T.OrthographicCamera(-1,1,1,-1,0,1)
function pass(uniforms,src){
 let m=new T.ShaderMaterial({uniforms,depthTest:false,depthWrite:false,
 vertexShader:'varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}',
 fragmentShader:'varying vec2 st;'+src})
 let ob=new T.Mesh(quad,m);ob.frustumCulled=false;return ob
}
const U=value=>({value}),u={tex:U(null),dep:U(null),px:U(new T.Vector2()),focus:U(10),frame:U(0),weight:U(1),cross:U(0),ap:U(1),lens:U(.023)}
const post=pass(u,`
uniform sampler2D tex,dep;
uniform vec2 px;
uniform float focus,frame,weight,ap,lens,cross;
float depth(vec2 s){return exp2(texture2D(dep,s).r*14.13579)-1.;}
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){
 vec2 v=st-.5;
 float rng=hash(floor(gl_FragCoord.xy)+frame);
 float z=max(.01,depth(st));
 float blur=min(6.,ap*abs(z-focus)/z);
 vec3 col=texture2D(tex,st).rgb;
 float wt=1.,ao=0.;
 vec2 dir=vec2(cos(6.283*rng),sin(6.283*rng));
 for(int j=1;j<=12;j++){
 float t=float(j)/12.;
 dir=mat2(-.737,.676,-.676,-.737)*dir;
 vec2 point=st+dir*px*(1.+t*t*23.);
 float delta=(z-depth(point))/z;
 ao+=smoothstep(.001,.014,delta)*(1.-smoothstep(.021,.105,delta));
 if(blur>.53){
 vec2 at=st+dir*sqrt(t)*blur*px;
 float w=smoothstep(-.03,.0,(depth(at)-z)/z);
 col+=texture2D(tex,at).rgb*w;wt+=w;
 }}
 col=col/wt*(1.-ao*.063);
 vec3 bloom=vec3(0.);
 for(int j=2;j<=6;j++){vec3 a=textureLod(tex,st,float(j)).rgb;bloom+=max(vec3(0.),a-.57)*.095+a*.018;}
 col+=bloom;
 vec2 shift=px*v*dot(v,v)*3.3;
 col.rb+=.28*(vec2(texture2D(tex,st+shift).r,texture2D(tex,st-shift).b)-texture2D(tex,st).rb);
 col+=cross*vec3(.001,.018,.097)*(1.-smoothstep(.022,.27,dot(col,vec3(.2126,.7152,.0722))));
 col*=.76*(1.-dot(v,v)*.54);
 float y=dot(col,vec3(.2126,.7152,.0722));
 col=aces(max(vec3(0.),col));
 col=mix(vec3(dot(col,vec3(.2126,.7152,.0722))),col,1.09);
 col=pow(max(vec3(0.),col),vec3(.50));
 col+=.018*(rng-.5);
 gl_FragColor=vec4(col*weight,1.);
}`)
post.material.transparent=true;post.material.blending=T.AdditiveBlending
const output=pass({im:U(null),px:U(new T.Vector2())},`
uniform sampler2D im;uniform vec2 px;
void main(){vec2 d=px*.36;vec3 c=(texture2D(im,st+d).rgb+texture2D(im,st-d).rgb+texture2D(im,st+vec2(d.x,-d.y)).rgb+texture2D(im,st+vec2(-d.x,d.y)).rgb)*.25;
gl_FragColor=vec4(c,1.);}`)
const params=new URLSearchParams(location.search)
function resize(w){
 W=w;H=round(w*1.25);renderer.setSize(W,H,false)
 let a=offline&&!params.has('test')?1.5:1
 rt?.dispose();acc?.dispose()
 rt=new T.WebGLRenderTarget(round(W*a),round(H*a),{type:T.HalfFloatType,depthTexture:new T.DepthTexture(round(W*a),round(H*a),T.UnsignedIntType),generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
 acc=new T.WebGLRenderTarget(rt.width,rt.height,{type:T.HalfFloatType,depthBuffer:false})
 u.tex.value=rt.texture;u.dep.value=rt.depthTexture;u.px.value.set(1/rt.width,1/rt.height)
 output.material.uniforms.im.value=acc.texture;output.material.uniforms.px.value.copy(u.px.value)
}
pose(0);reflect();resize(Number(params.get('w'))||1080)
function draw(t,explore=null){
 let samples=offline&&!params.has('test')?3:1
 if(t===0||t>=49.93)samples=1
 for(let i=0;i<samples;i++){
 let a=cl((t+(i-(samples-1)*.5)*.0043)/50)*50
 let state=pose(a,explore,mix(a,t,.86*span(5,5.64,24.48,24.998,t)))
 livePhone(state,a);renderer.shadowMap.needsUpdate=i===0&&(!realTime||livePass++%3===0)
 if(realTime&&!renderer.shadowMap.needsUpdate){
 let delta=state.eye.clone().sub(shadowEye)
 sun.shadow.matrix.copy(shadowWorld).multiply(M().makeTranslation(delta.x,delta.y,delta.z))
 }
 renderer.setRenderTarget(rt);renderer.autoClear=true;renderer.render(S,cam)
 if(realTime&&(livePass-1)%3===0){shadowEye.copy(state.eye);shadowWorld.copy(sun.shadow.matrix)}
 u.cross.value=span(35.06,35.33,36.28,37.39,t);u.focus.value=state.focus;let lens=.036/(2*Math.tan(cam.fov*PI/360))
 u.ap.value=min(1.74,.27+rt.height*lens*lens/(.036*1.65*max(.1,state.focus-lens))*1.09)
 u.frame.value=t>=49.93?0:round(t*60);u.weight.value=1/samples
 renderer.setRenderTarget(acc);renderer.autoClear=i===0;renderer.render(post,quadCam)
 }
 renderer.setRenderTarget(null);renderer.autoClear=true;renderer.render(output,quadCam)
}
window.renderAt=t=>draw(t)
window.sceneInfo=()=>({mesh:groups.length,items:groups.reduce((a,b)=>a+b.o.count,0),gpu:renderer.getContext().getParameter(renderer.getContext().getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL)})

