// Deterministic 4:2:0 packing on the GPU. Each RGBA read carries four consecutive plane samples.
let masterTarget=null
window.pipeFrames=async function(port,a,b,mode){
 let vert=mode==='vertical',short=mode==='proof'||mode==='bus',width=vert?1080:short?1920:2560,height=vert?1920:short?1080:1440
 resize(vert?1080:short?2880:3840,vert?1920:short?1620:2160)
 masterTarget=new T.WebGLRenderTarget(W,H,{depthBuffer:false})
 let packed=new T.WebGLRenderTarget(width/4,height*1.5,{depthBuffer:false}),pack=new T.Scene
 pack.add(new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({uniforms:{src:{value:masterTarget.texture},wh:{value:new T.Vector2(width,height)}},vertexShader:`void main(){gl_Position=vec4(position.xy,0.,1.);}`,fragmentShader:`
 uniform sampler2D src;uniform vec2 wh;
 vec3 tap(vec2 p,float w){
 vec2 uv=p/wh;uv.y=1.-uv.y;
 if(w==0.)return texture(src,uv).rgb;
 vec2 o=vec2(w,-w)/wh;
 return .25*(texture(src,uv+o).rgb+texture(src,uv-o).rgb+texture(src,uv+vec2(o.x,-o.y)).rgb+texture(src,uv-vec2(o.x,-o.y)).rgb);}
 void main(){
 float x=floor(gl_FragCoord.x)*4.,y=floor(gl_FragCoord.y);vec4 c;
 if(y<wh.y){for(int i=0;i<4;i++)c[i]=(16.+219.*dot(tap(vec2(x+float(i)+.5,y+.5),`+(vert?'0.':'.256')+`),vec3(.2126,.7152,.0722)))/255.;}
 else{
 bool u=y<wh.y*1.25;float yy=mod(y-wh.y,wh.y*.25);
 for(int i=0;i<4;i++){
 float xx=x+float(i);float row=yy*2.+floor(xx*2./wh.x);
 vec3 v=tap(vec2(mod(xx,wh.x*.5)*2.+1.,row*2.+1.),.51);
 c[i]=(128.+224.*dot(v,u?vec3(-.114572,-.385428,.5):vec3(.5,-.454153,-.045847)))/255.;}}
 gl_FragColor=c;
 }`})))
 let ws=new WebSocket('ws://127.0.0.1:'+port),acked=0
 await new Promise((ok,bad)=>{ws.onopen=ok;ws.onerror=bad})
 ws.onmessage=()=>acked++
 let bytes=new Uint8Array(width*height*1.5)
 for(let j=a;j<b;j++){
 while(j-a-acked>=6){if(ws.readyState!==1)throw Error('encoder disconnected');await new Promise(r=>setTimeout(r,2))}
 if(short)window.book(3,mode,j/60);else await window.renderAt(j/60,mode)
 renderer.setRenderTarget(packed);renderer.render(pack,pcam);renderer.readRenderTargetPixels(packed,0,0,width/4,height*1.5,bytes)
 ws.send(bytes)
 }
 while(acked<b-a){if(ws.readyState!==1)throw Error('encoder stopped');await new Promise(r=>setTimeout(r,3))}
 ws.close();masterTarget.dispose();masterTarget=null;packed.dispose();pack.children[0].material.dispose();pack.children[0].geometry.dispose();renderer.setRenderTarget(null)
}
