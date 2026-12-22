// MAIN — owned by the lead. Boot, playback, UI, capture hooks.
(() => {
const cv=document.getElementById('c'),cap=/[?&]cap\b/.test(location.search);let kit;
const q=(n,d)=>{const m=location.search.match(new RegExp('[?&]'+n+'=([^&]+)'));return m?m[1]:d};
RUN.makeCtx=(t,p={})=>{const ctx={kit,gl:kit.gl,t,w:p.w,h:p.h,aspect:p.w/p.h,jitter:p.jitter||null,live:!!p.live,out:{tonemap:1,bloom:1,grain:1},phase:RUN.clock.phase(t),rate:RUN.clock.rate(t),dist:RUN.clock.dist(t),lt:0,u:0,
  enter(s){this.lt=t-s.t0;this.u=(t-s.t0)/(s.t1-s.t0);return this}};
  let ps,pv;Object.defineProperty(ctx,'pose',{get(){return ps||(ps=RUN.Horse.pose(ctx.phase,{leap:RUN.leap(((t%90)+90)%90),t}))}});Object.defineProperty(ctx,'prevPose',{get(){return pv||(pv=RUN.Horse.pose(RUN.clock.phase(t-1/60),{leap:RUN.leap((((t-1/60)%90)+90)%90),t:t-1/60}))}});return ctx};
const HAL=(i,b)=>{let f=1,r=0;while(i){f/=b;r+=f*(i%b);i=Math.floor(i/b)}return r};
// one finished frame. sub = temporal samples (motion blur + AA), ss = supersample, style = show one 2D style alone
RUN.frame=(t,o={})=>{const w=o.w,h=o.h,sub=o.sub||1,ss=o.ss||1,sh=(o.shutter??.5)/60,gl=kit.gl;if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h}
  const L=kit.target('main.ldr',w*ss,h*ss,{}),A=kit.target('main.acc',w,h,{});kit.bind(A,[0,0,0,0]);
  const P=kit.program('main.add',null,'in vec2 vUV;out vec4 o;uniform sampler2D uT;uniform float uK;void main(){o=vec4(texture(uT,vUV).rgb*uK,1.);}');
  for(let i=0;i<sub;i++){let tt=t+(sub>1?((i+.5)/sub-.5)*sh:0);if(!o.style&&tt>=90)tt-=90;if(tt<0)tt+=90;const ctx=RUN.makeCtx(tt,{w:w*ss,h:h*ss,jitter:[HAL(i+1,2)-.5,HAL(i+1,3)-.5],live:o.live});
    try{o.style?RUN.styles[o.style].render(ctx,L,o.styleOpts||{}):RUN.director.render(ctx,L)}catch(e){RUN.err('frame',e);kit.bind(L,[1,0,1,1])}
    kit.state(false,'add');kit.quad(P,{uT:L.tex[0],uK:1/sub},A);kit.state()}
  kit.quad(kit.program('main.out',null,'#include <color>\n#include <noise>\nin vec2 vUV;out vec4 o;uniform sampler2D uT;uniform float uS;void main(){vec3 c=toSRGB(texture(uT,vUV).rgb);o=vec4(c+(hash21(gl_FragCoord.xy+uS)-.5)/255.,1.);}'),{uT:A.tex[0],uS:(t*60%64)|0},null)};
const boot=()=>{kit=RUN.kit=RUN.makeKit(cv);kit.white=kit.dataTex(1,1,new Uint8Array([255,255,255,255]));RUN.Horse.init(kit);
  for(const k in RUN.styles)try{RUN.styles[k].init?.(kit)}catch(e){RUN.err('init style '+k,e)}try{RUN.desk.init?.(kit)}catch(e){RUN.err('init desk',e)}
  for(const k in RUN.scenes)try{RUN.scenes[k].init?.(kit)}catch(e){RUN.err('init scene '+k,e)}try{RUN.director.init?.(kit)}catch(e){RUN.err('init director',e)}};
// ---- capture hooks (tools/) ----
window.__sheet=({ts,w,h,cols=1,style,styleOpts,sub=1,ss=1,label=true,type='image/png'})=>{const rows=Math.ceil(ts.length/cols),s=document.createElement('canvas');s.width=w*cols;s.height=h*rows;const g=s.getContext('2d'),ms=[];const px=new Uint8Array(4);
  ts.forEach((t,i)=>{RUN.frame(t,{w,h,style,styleOpts,sub,ss});kit.gl.readPixels(0,0,1,1,kit.gl.RGBA,kit.gl.UNSIGNED_BYTE,px);const a=performance.now();for(let k=0;k<2;k++)RUN.frame(t,{w,h,style,styleOpts,sub,ss});kit.gl.readPixels(0,0,1,1,kit.gl.RGBA,kit.gl.UNSIGNED_BYTE,px);ms.push(+((performance.now()-a)/2).toFixed(1));
    const x=(i%cols)*w,y=Math.floor(i/cols)*h;g.drawImage(cv,x,y);if(label){g.font='600 '+Math.max(11,h/28|0)+'px monospace';g.fillStyle='#000a';g.fillRect(x+6,y+6,Math.max(70,h/6),Math.max(17,h/19));g.fillStyle='#fff';g.fillText('t='+(+t.toFixed(3)),x+10,y+6+Math.max(13,h/25))}});
  const glerr=kit.gl.getError();return{url:s.toDataURL(type,.92),ms,errors:RUN.errors,glerr,compileMs:Math.round(kit.compileMs)}};
window.__raw=(t,o)=>{RUN.frame(t,o);const b=new Uint8Array(o.w*o.h*4);kit.gl.readPixels(0,0,o.w,o.h,kit.gl.RGBA,kit.gl.UNSIGNED_BYTE,b);return b};
try{const a=performance.now();boot();RUN.bootMs=Math.round(performance.now()-a);window.__ready=true}catch(e){RUN.err('boot',e);window.__ready=true;const d=document.getElementById('msg');if(d){d.textContent=kit?'Something failed while starting. '+e.message:'This film needs WebGL2, which this browser or graphics card does not offer.';d.hidden=false}return}
if(cap)return;
RUN.startPlayer?.(cv,q)||(()=>{ // minimal fallback player; src/95-player.js replaces it
  const t0=performance.now();const loop=()=>{const t=((performance.now()-t0)/1000+(+q('t',0)))%90;RUN.frame(t,{w:Math.round(innerWidth*devicePixelRatio),h:Math.round(innerHeight*devicePixelRatio),live:true});requestAnimationFrame(loop)};loop()})();
})();
