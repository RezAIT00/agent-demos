import * as T from 'three'
const {sin,cos,abs,sqrt,atan2,pow,min,max,floor,exp,PI}=Math,TAU=2*PI,rad=PI/180,
V=(...p)=>new T.Vector3(...p),Y=V(0,1,0),Z=V(0,0,1),X=V(1,0,0),
cl=x=>min(1,max(0,x)),ss=(a,b,t)=>{let x=cl((t-a)/(b-a));return x*x*x*(10+x*(6*x-15))},mix=(a,b,f)=>a+(b-a)*f,mod=(x,n)=>((x%n)+n)%n
let seed=776381,rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296),r=(a,b)=>mix(a,b,rand()),pick=a=>a[floor(rand()*a.length)],sign=()=>rand()<.5?-1:1
const hash=(i,j=0)=>{let n=Math.imul(i,1597334677)^Math.imul(j,3812015801);n=Math.imul(n^n>>>16,2246822519);return ((n^n>>>13)>>>0)/4294967296}
function noise(x,y){let i=floor(x),j=floor(y),a=ss(0,1,x-i),b=ss(0,1,y-j);return mix(mix(hash(i,j),hash(i+1,j),a),mix(hash(i,j+1),hash(i+1,j+1),a),b)}
const start=performance.now(),params=new URLSearchParams(location.search),capture=params.has('render'),scene=new T.Scene,cam=new T.PerspectiveCamera(52,16/9,.05,46000),renderer=new T.WebGLRenderer({powerPreference:'high-performance',preserveDrawingBuffer:capture,antialias:false})
document.body.prepend(renderer.domElement)
const canvas=renderer.domElement,gl=renderer.getContext(),info=gl.getExtension('WEBGL_debug_renderer_info')
window.gpu=gl.getParameter(info.UNMASKED_RENDERER_WEBGL)
let W,H,clock=0,phase=0,portrait=false,readyResolve
window.ready=new Promise(resolve=>readyResolve=resolve)
const group=(p,x=0,y=0,z=0)=>{let g=new T.Group;p.add(g);g.position.set(x,y,z);return g}
const water='water',lit='lit',glass='glass',lava='lava',stone='stone',cloth='cloth',mist='mist',town='town',iron='iron',terrain='terrain',windowPane='window',sun=V(-.56,.51,-.66).normalize()
let sz=capture?4096:2048,shadow=new T.WebGLRenderTarget(sz,sz,{depthTexture:new T.DepthTexture(sz,sz)}),lightCam=new T.OrthographicCamera(-1,1,1,-1,1,4200),depth=new T.MeshDepthMaterial({side:T.DoubleSide}),rt=new T.WebGLRenderTarget(2,2,{depthTexture:new T.DepthTexture(2,2,T.UnsignedIntType)}),sm=new T.Matrix4(),res=new T.Vector2()
const uniforms={tm:{value:0},sun:{value:sun},mapS:{value:shadow.depthTexture},sm:{value:sm},fog:{value:1},detail:{value:1},side:{value:1},seedTex:{value:null},pix:{value:res},sceneMap:{value:rt.texture},zMap:{value:rt.depthTexture},clip:{value:new T.Vector2()},glow:{value:0},drawMap:{value:null},reflection:{value:null},mirrorMatrix:{value:new T.Matrix4()}}
let texBytes=new Uint8Array(512*512*4);for(let k=0;k<texBytes.length;k++)texBytes[k]=rand()*256
let noiseTex=new T.DataTexture(texBytes,512,512);noiseTex.wrapS=noiseTex.wrapT=T.RepeatWrapping;noiseTex.generateMipmaps=true;noiseTex.minFilter=T.LinearMipMapLinearFilter;noiseTex.magFilter=T.LinearFilter;noiseTex.needsUpdate=true;uniforms.seedTex.value=noiseTex
