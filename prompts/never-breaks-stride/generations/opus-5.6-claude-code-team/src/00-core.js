// CORE — owned by the lead. GL helpers, math, clock, shared GLSL. Do not edit; ask on the board.
(() => {
'use strict';
const RUN = window.RUN = { scenes:{}, styles:{}, errors:[], DUR:90 };
RUN.err = (where, e) => { const m = where+': '+(e&&e.stack||e); if(!RUN.errors.includes(m)){ RUN.errors.push(m); console.error(m); } };

// ---------- math (column-major mat4, right-handed, y up) ----------
const V = RUN.V = {
  add:(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]], sub:(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],
  mul:(a,s)=>[a[0]*s,a[1]*s,a[2]*s], dot:(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],
  cross:(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],
  len:a=>Math.hypot(a[0],a[1],a[2]), norm:a=>{const l=Math.hypot(a[0],a[1],a[2])||1;return[a[0]/l,a[1]/l,a[2]/l]},
  mix:(a,b,k)=>a.map((x,i)=>x+(b[i]-x)*k),
};
const M = RUN.M = {
  id:()=>new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]),
  mul(a,b){const o=new Float32Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++){let s=0;for(let k=0;k<4;k++)s+=a[k*4+r]*b[c*4+k];o[c*4+r]=s}return o},
  chain(...m){return m.reduce((a,b)=>M.mul(a,b))},
  trans:(x,y,z)=>new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,x,y,z,1]),
  scale:(x,y=x,z=x)=>new Float32Array([x,0,0,0,0,y,0,0,0,0,z,0,0,0,0,1]),
  rotX(a){const c=Math.cos(a),s=Math.sin(a);return new Float32Array([1,0,0,0,0,c,s,0,0,-s,c,0,0,0,0,1])},
  rotY(a){const c=Math.cos(a),s=Math.sin(a);return new Float32Array([c,0,-s,0,0,1,0,0,s,0,c,0,0,0,0,1])},
  rotZ(a){const c=Math.cos(a),s=Math.sin(a);return new Float32Array([c,s,0,0,-s,c,0,0,0,0,1,0,0,0,0,1])},
  persp(fovy,asp,n,f,jx=0,jy=0){const t=1/Math.tan(fovy/2);return new Float32Array([t/asp,0,0,0,0,t,0,0,jx,jy,(f+n)/(n-f),-1,0,0,2*f*n/(n-f),0])},
  ortho(l,r,b,t,n,f){return new Float32Array([2/(r-l),0,0,0,0,2/(t-b),0,0,0,0,-2/(f-n),0,-(r+l)/(r-l),-(t+b)/(t-b),-(f+n)/(f-n),1])},
  look(e,c,u){const z=V.norm(V.sub(e,c)),x=V.norm(V.cross(u,z)),y=V.cross(z,x);return new Float32Array([x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-V.dot(x,e),-V.dot(y,e),-V.dot(z,e),1])},
  pt:(m,p)=>[m[0]*p[0]+m[4]*p[1]+m[8]*p[2]+m[12],m[1]*p[0]+m[5]*p[1]+m[9]*p[2]+m[13],m[2]*p[0]+m[6]*p[1]+m[10]*p[2]+m[14]],
  dir:(m,p)=>[m[0]*p[0]+m[4]*p[1]+m[8]*p[2],m[1]*p[0]+m[5]*p[1]+m[9]*p[2],m[2]*p[0]+m[6]*p[1]+m[10]*p[2]],
  proj(m,p){const w=m[3]*p[0]+m[7]*p[1]+m[11]*p[2]+m[15];const q=M.pt(m,p);return[q[0]/w,q[1]/w,q[2]/w,w]},
  inv(a){const o=new Float32Array(16),b=[];const[a0,a1,a2,a3,a4,a5,a6,a7,a8,a9,aa,ab,ac,ad,ae,af]=a;
    b[0]=a0*a5-a1*a4;b[1]=a0*a6-a2*a4;b[2]=a0*a7-a3*a4;b[3]=a1*a6-a2*a5;b[4]=a1*a7-a3*a5;b[5]=a2*a7-a3*a6;
    b[6]=a8*ad-a9*ac;b[7]=a8*ae-aa*ac;b[8]=a8*af-ab*ac;b[9]=a9*ae-aa*ad;b[10]=a9*af-ab*ad;b[11]=aa*af-ab*ae;
    let d=b[0]*b[11]-b[1]*b[10]+b[2]*b[9]+b[3]*b[8]-b[4]*b[7]+b[5]*b[6];d=1/d;
    o[0]=(a5*b[11]-a6*b[10]+a7*b[9])*d;o[1]=(a2*b[10]-a1*b[11]-a3*b[9])*d;o[2]=(ad*b[5]-ae*b[4]+af*b[3])*d;o[3]=(aa*b[4]-a9*b[5]-ab*b[3])*d;
    o[4]=(a6*b[8]-a4*b[11]-a7*b[7])*d;o[5]=(a0*b[11]-a2*b[8]+a3*b[7])*d;o[6]=(ae*b[2]-ac*b[5]-af*b[1])*d;o[7]=(a8*b[5]-aa*b[2]+ab*b[1])*d;
    o[8]=(a4*b[10]-a5*b[8]+a7*b[6])*d;o[9]=(a1*b[8]-a0*b[10]-a3*b[6])*d;o[10]=(ac*b[4]-ad*b[2]+af*b[0])*d;o[11]=(a9*b[2]-a8*b[4]-ab*b[0])*d;
    o[12]=(a5*b[7]-a4*b[9]-a6*b[6])*d;o[13]=(a0*b[9]-a1*b[7]+a2*b[6])*d;o[14]=(ad*b[1]-ac*b[3]-ae*b[0])*d;o[15]=(a8*b[3]-a9*b[1]+aa*b[0])*d;return o},
};
const clamp=RUN.clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
RUN.lerp=(a,b,k)=>a+(b-a)*k;
RUN.ss=(a,b,x)=>{x=clamp((x-a)/(b-a));return x*x*(3-2*x)};            // smoothstep
RUN.lin=(a,b,x)=>clamp((x-a)/(b-a));
RUN.hash=(n)=>{const s=Math.sin(n*127.1+311.7)*43758.5453;return s-Math.floor(s)};
RUN.noise1=(x)=>{const i=Math.floor(x),f=x-i,u=f*f*(3-2*f);return RUN.lerp(RUN.hash(i),RUN.hash(i+1),u)*2-1};
RUN.rng=(seed)=>{let a=seed>>>0;return()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}};
// keyframes: [[t,value|array],...] smooth interpolation (Catmull-Rom, monotone time)
RUN.keys=(K,t)=>{const n=K.length;if(t<=K[0][0])return K[0][1];if(t>=K[n-1][0])return K[n-1][1];let i=0;while(t>K[i+1][0])i++;
  const k=(t-K[i][0])/(K[i+1][0]-K[i][0]),a=K[Math.max(0,i-1)],b=K[i],c=K[i+1],d=K[Math.min(n-1,i+2)];
  const f=(pa,pb,pc,pd)=>{const m0=(a===b?0:(pc-pa)*(c[0]-b[0])/(c[0]-a[0])),m1=(c===d?0:(pd-pb)*(c[0]-b[0])/(d[0]-b[0])),k2=k*k,k3=k2*k;return(2*k3-3*k2+1)*pb+(k3-2*k2+k)*m0+(-2*k3+3*k2)*pc+(k3-k2)*m1};
  return Array.isArray(b[1])?b[1].map((_,j)=>f(a[1][j],b[1][j],c[1][j],d[1][j])):f(a[1],b[1],c[1],d[1])};

// ---------- gait clock: one uninterrupted gallop for the entire film ----------
const STRIDE_HZ=2.1, STRIDE_M=5.6;
const RATE=[[0,.3],[6,.3],[8,.85],[14,.85],[15.5,.25],[17.5,.25],[19.5,.8],[40,.9],[42,.28],[44.3,.28],[46,.75],[62,.85],[63.2,.45],[65,.9],[79,1],[80.5,.2],[84,.2],[90,.3]];
const N=90*240, tab=new Float64Array(N+1);
const rateLin=t=>{t=((t%90)+90)%90;let i=0;while(i<RATE.length-2&&t>RATE[i+1][0])i++;return RUN.lerp(RATE[i][1],RATE[i+1][1],RUN.ss(RATE[i][0],RATE[i+1][0],t))};
for(let i=0;i<N;i++)tab[i+1]=tab[i]+rateLin((i+.5)/240)*STRIDE_HZ/240;
const TOT=Math.round(tab[N]),SC=TOT/tab[N];
const Clock=RUN.clock={STRIDE_M,strides:TOT,
  rate:t=>rateLin(t)*SC,                                             // playback speed, 1 = real-time gallop
  phase(t){const w=Math.floor(t/90);const x=(t-w*90)*240,i=Math.min(N-1,Math.floor(x));return w*TOT+(tab[i]+(tab[i+1]-tab[i])*(x-i))*SC}, // strides, unbounded; fract() = position in stride
  dist:t=>Clock.phase(t)*STRIDE_M,                                   // metres travelled
  timeOfPhase(p){let a=0,b=90;for(let i=0;i<40;i++){const m=(a+b)/2;Clock.phase(m)<p?a=m:b=m}return(a+b)/2},
};

// ---------- WebGL kit ----------
const chunks = RUN.chunks = {};
const LOC={aPos:0,aNor:1,aBI:2,aBW:3,aReg:4,aUV:5,aI0:6,aI1:7,aI2:8,aI3:9};
const FMT=gl=>({rgba16f:[gl.RGBA16F,gl.RGBA,gl.HALF_FLOAT],rgba32f:[gl.RGBA32F,gl.RGBA,gl.FLOAT],rgba8:[gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE],rg16f:[gl.RG16F,gl.RG,gl.HALF_FLOAT],r16f:[gl.R16F,gl.RED,gl.HALF_FLOAT],r8:[gl.R8,gl.RED,gl.UNSIGNED_BYTE]});
RUN.makeKit = (canvas) => {
  const gl=canvas.getContext('webgl2',{antialias:false,alpha:false,depth:false,preserveDrawingBuffer:true,powerPreference:'high-performance'});
  if(!gl) throw new Error('WebGL2 is not available');
  gl.getExtension('EXT_color_buffer_float');gl.getExtension('OES_texture_float_linear');gl.getExtension('EXT_float_blend');
  const aniso=gl.getExtension('EXT_texture_filter_anisotropic');
  const fmt=FMT(gl), progs={}, targets={};
  const kit={gl,canvas,chunks,compileMs:0};
  const expand=(s,seen={})=>s.replace(/^[ \t]*#include <([\w-]+)>.*$/gm,(_,n)=>{if(seen[n])return'';seen[n]=1;if(!(n in chunks))throw new Error('no GLSL chunk '+n);return expand(chunks[n],seen)});
  // program(name, vs, fs, defines?) — cached by name+defines. Name MUST be prefixed with your module name.
  kit.program=(name,vs,fs,def={})=>{
    const key=name+JSON.stringify(def); if(progs[key])return progs[key];
    const t0=performance.now();
    const head='#version 300 es\nprecision highp float;precision highp int;precision highp sampler2D;precision highp sampler3D;\n'+Object.entries(def).map(([k,v])=>`#define ${k} ${v}\n`).join('');
    const mk=(type,src)=>{src=head+expand(src);const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);return[s,src]};
    const[v,vsrc]=mk(gl.VERTEX_SHADER,vs||kit.QUAD_VS),[f,fsrc]=mk(gl.FRAGMENT_SHADER,fs);
    const p=gl.createProgram();gl.attachShader(p,v);gl.attachShader(p,f);for(const a in LOC)gl.bindAttribLocation(p,LOC[a],a);gl.linkProgram(p);
    if(!gl.getProgramParameter(p,gl.LINK_STATUS)){
      let msg='';for(const[s,src]of[[v,vsrc],[f,fsrc]]){const l=gl.getShaderInfoLog(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){const L=src.split('\n');msg+=l+'\n';for(const m of l.matchAll(/0:(\d+)/g)){const n=+m[1];msg+=L.slice(Math.max(0,n-2),n+1).map((x,i)=>`${Math.max(1,n-1)+i}| ${x}`).join('\n')+'\n'}}}
      throw new Error('shader '+name+'\n'+(msg||gl.getProgramInfoLog(p)))}
    const P={p,name,u:{}};const n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);
    for(let i=0;i<n;i++){const a=gl.getActiveUniform(p,i),nm=a.name.replace(/\[0\]$/,'');P.u[nm]={loc:gl.getUniformLocation(p,a.name),type:a.type,size:a.size}}
    kit.compileMs+=performance.now()-t0; return progs[key]=P};
  // set(prog, {uName:value}) — type comes from the shader. Textures: pass a WebGLTexture. Unknown names are ignored.
  kit.set=(P,u)=>{gl.useProgram(P.p);if(P.unit===undefined)P.unit=0;
    for(const k in u){const i=P.u[k];if(!i)continue;const v=u[k],l=i.loc;switch(i.type){
      case gl.FLOAT:i.size>1?gl.uniform1fv(l,v):gl.uniform1f(l,v);break;case gl.INT:case gl.BOOL:i.size>1?gl.uniform1iv(l,v):gl.uniform1i(l,v);break;
      case gl.FLOAT_VEC2:gl.uniform2fv(l,v);break;case gl.FLOAT_VEC3:gl.uniform3fv(l,v);break;case gl.FLOAT_VEC4:gl.uniform4fv(l,v);break;
      case gl.INT_VEC2:gl.uniform2iv(l,v);break;case gl.FLOAT_MAT3:gl.uniformMatrix3fv(l,false,v);break;case gl.FLOAT_MAT4:gl.uniformMatrix4fv(l,false,v);break;
      default:{if(i.unit===undefined)i.unit=P.unit++;gl.activeTexture(gl.TEXTURE0+i.unit);gl.bindTexture(i.type===gl.SAMPLER_3D?gl.TEXTURE_3D:gl.TEXTURE_2D,v);gl.uniform1i(l,i.unit)}}}
    return P};
  // target(name,w,h,{color:['rgba16f'],depth:true,samples:0,filter:'linear'|'nearest',wrap:'clamp'|'repeat',mips:false}) — cached; reallocated on change
  kit.target=(name,w,h,o={})=>{w=Math.max(1,w|0);h=Math.max(1,h|0);const c=o.color||['rgba16f'],key=[w,h,c,!!o.depth,o.samples|0,o.filter,o.wrap,!!o.mips].join();
    let T=targets[name];if(T&&T.key===key)return T;if(T){T.tex.forEach(x=>gl.deleteTexture(x));T.rb.forEach(x=>gl.deleteRenderbuffer(x));if(T.depth)gl.deleteTexture(T.depth);gl.deleteFramebuffer(T.fbo)}
    T=targets[name]={name,key,w,h,tex:[],rb:[],depth:null,fbo:gl.createFramebuffer(),samples:o.samples|0,mips:!!o.mips};
    gl.bindFramebuffer(gl.FRAMEBUFFER,T.fbo);
    const f=o.filter==='nearest'?gl.NEAREST:gl.LINEAR,wr=o.wrap==='repeat'?gl.REPEAT:gl.CLAMP_TO_EDGE;
    c.forEach((k,i)=>{const F=fmt[k];if(T.samples){const r=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,r);gl.renderbufferStorageMultisample(gl.RENDERBUFFER,T.samples,F[0],w,h);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0+i,gl.RENDERBUFFER,r);T.rb.push(r)}
      else{const x=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,x);const lv=o.mips?Math.floor(Math.log2(Math.max(w,h)))+1:1;gl.texStorage2D(gl.TEXTURE_2D,lv,F[0],w,h);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,o.mips?gl.LINEAR_MIPMAP_LINEAR:f);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,f);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,wr);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,wr);
        if(o.mips&&aniso)gl.texParameterf(gl.TEXTURE_2D,aniso.TEXTURE_MAX_ANISOTROPY_EXT,8);
        gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0+i,gl.TEXTURE_2D,x,0);T.tex.push(x)}});
    if(c.length>1)gl.drawBuffers(c.map((_,i)=>gl.COLOR_ATTACHMENT0+i));
    if(o.depth){if(T.samples){const r=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,r);gl.renderbufferStorageMultisample(gl.RENDERBUFFER,T.samples,gl.DEPTH_COMPONENT32F,w,h);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,r);T.rb.push(r)}
      else{const x=T.depth=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,x);gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT32F,w,h);for(const p of[gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,p,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,x,0)}}
    const st=gl.checkFramebufferStatus(gl.FRAMEBUFFER);if(st!==gl.FRAMEBUFFER_COMPLETE)throw new Error('fbo '+name+' incomplete '+st);return T};
  // bind(target|null, clearRGBA?) — sets viewport; clears colour+depth when clearRGBA is given
  kit.bind=(T,clear)=>{gl.bindFramebuffer(gl.FRAMEBUFFER,T?T.fbo:null);gl.viewport(0,0,T?T.w:canvas.width,T?T.h:canvas.height);if(clear){gl.depthMask(true);gl.colorMask(true,true,true,true);gl.clearColor(...clear);gl.clearDepth(1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)}return T};
  // resolve(msaaTarget, dstTarget, depth?) — sizes must match
  kit.resolve=(A,B,depth)=>{gl.bindFramebuffer(gl.READ_FRAMEBUFFER,A.fbo);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,B.fbo);gl.blitFramebuffer(0,0,A.w,A.h,0,0,B.w,B.h,gl.COLOR_BUFFER_BIT|(depth?gl.DEPTH_BUFFER_BIT:0),gl.NEAREST);gl.bindFramebuffer(gl.FRAMEBUFFER,B.fbo)};
  kit.genMips=(T,i=0)=>{gl.bindTexture(gl.TEXTURE_2D,T.tex[i]);gl.generateMipmap(gl.TEXTURE_2D)};
  // state(depthTest, blend: false|'alpha'|'premul'|'add', cull)
  kit.state=(depth=false,blend=false,cull=false)=>{gl.colorMask(true,true,true,true);gl.depthMask(true);depth?gl.enable(gl.DEPTH_TEST):gl.disable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);cull?gl.enable(gl.CULL_FACE):gl.disable(gl.CULL_FACE);gl.cullFace(gl.BACK);
    if(blend){gl.enable(gl.BLEND);gl.blendEquation(gl.FUNC_ADD);blend==='add'?gl.blendFunc(gl.ONE,gl.ONE):blend==='premul'?gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA):gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA)}else gl.disable(gl.BLEND)};
  kit.QUAD_VS='out vec2 vUV;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);vUV=p;gl_Position=vec4(p*2.-1.,0.,1.);}';
  const empty=gl.createVertexArray();
  // quad(prog, uniforms, target?) — fullscreen pass; fragment gets `in vec2 vUV` (0,0 = bottom-left). Leaves depth/blend as they are.
  kit.quad=(P,u={},T)=>{if(T!==undefined)kit.bind(T);kit.set(P,u);gl.bindVertexArray(empty);gl.drawArrays(gl.TRIANGLES,0,3)};
  // mesh({attribs:{aPos:[Float32Array,3],...,aI0:[Float32Array,4,1 /*divisor*/]}, index, dynamic}) → {draw(mode?,count?,offset?,instances?), update(name,data)}
  kit.mesh=(o)=>{const vao=gl.createVertexArray();gl.bindVertexArray(vao);const bufs={};let n=0;
    for(const k in o.attribs){const[d,s,div]=o.attribs[k];const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,d,o.dynamic?gl.DYNAMIC_DRAW:gl.STATIC_DRAW);const l=LOC[k];if(l===undefined)throw new Error('attribute '+k);gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,s,gl.FLOAT,false,0,0);if(div)gl.vertexAttribDivisor(l,div);else n=d.length/s;bufs[k]=b}
    let ic=0;if(o.index){const b=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,b);const I=o.index instanceof Uint32Array?o.index:new Uint32Array(o.index);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,I,gl.STATIC_DRAW);ic=I.length}
    gl.bindVertexArray(null);
    return{vao,bufs,count:ic||n,indexed:!!ic,draw(mode=gl.TRIANGLES,count=ic||n,off=0,inst=0){gl.bindVertexArray(vao);if(ic)inst?gl.drawElementsInstanced(mode,count,gl.UNSIGNED_INT,off*4,inst):gl.drawElements(mode,count,gl.UNSIGNED_INT,off*4);else inst?gl.drawArraysInstanced(mode,off,count,inst):gl.drawArrays(mode,off,count)},
      update(k,d){gl.bindBuffer(gl.ARRAY_BUFFER,bufs[k]);gl.bufferData(gl.ARRAY_BUFFER,d,gl.DYNAMIC_DRAW)}}};
  // dataTex(w,h,typedArray,fmt,{filter,wrap,mips})
  kit.dataTex=(w,h,d,f='rgba8',o={})=>{const F=fmt[f],x=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,x);gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);const t=F[2]===gl.HALF_FLOAT?gl.FLOAT:F[2];gl.texImage2D(gl.TEXTURE_2D,0,F[0],w,h,0,F[1],t,d);const l=o.filter==='nearest'?gl.NEAREST:gl.LINEAR,wr=o.wrap==='repeat'?gl.REPEAT:gl.CLAMP_TO_EDGE;gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,l);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,o.mips?gl.LINEAR_MIPMAP_LINEAR:l);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,wr);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,wr);if(o.mips)gl.generateMipmap(gl.TEXTURE_2D);return x};
  // cam(ctx,{eye,target,up,fov(deg, vertical),near,far,roll(rad),aspect,noJitter}) → matrices + basis
  kit.cam=(ctx,s)=>{const asp=s.aspect||ctx.aspect,f=s.fov*Math.PI/180,n=s.near||.05,fr=s.far||400;let up=s.up||[0,1,0];const fw=V.norm(V.sub(s.target,s.eye));
    if(s.roll){const r=V.norm(V.cross(fw,up)),u=V.cross(r,fw);up=V.add(V.mul(u,Math.cos(s.roll)),V.mul(r,Math.sin(s.roll)))}
    const j=s.noJitter||!ctx.jitter?[0,0]:ctx.jitter;const view=M.look(s.eye,s.target,up),proj=M.persp(f,asp,n,fr,j[0]*2/ctx.w,j[1]*2/ctx.h),vp=M.mul(proj,view);const right=V.norm(V.cross(fw,up));
    return{...s,aspect:asp,near:n,far:fr,view,proj,vp,ivp:M.inv(vp),fwd:fw,right,upv:V.cross(right,fw),tanY:Math.tan(f/2),tanX:Math.tan(f/2)*asp}};
  kit.camMix=(a,b,k)=>({eye:V.mix(a.eye,b.eye,k),target:V.mix(a.target,b.target,k),up:V.mix(a.up||[0,1,0],b.up||[0,1,0],k),fov:RUN.lerp(a.fov,b.fov,k),near:Math.min(a.near||.05,b.near||.05),far:Math.max(a.far||400,b.far||400),roll:RUN.lerp(a.roll||0,b.roll||0,k)});
  // THE shared side view. Horizontal span is always exactly 9 m, centred on x=0,y=1.15.
  RUN.SIDE={dist:13,cx:0,cy:1.15,spanX:9};
  kit.sideSpec=(aspect,shift=0)=>({eye:[RUN.SIDE.cx+shift,RUN.SIDE.cy,13],target:[RUN.SIDE.cx+shift,RUN.SIDE.cy,0],fov:2*Math.atan(4.5/aspect/13)*180/Math.PI,near:1,far:200});
  kit.sideCam=(ctx,aspect=ctx.aspect,shift=0)=>kit.cam(ctx,{...kit.sideSpec(aspect,shift),aspect});
  // gbuffer(name,cam,{w,h,pose,prev,model}) → target; tex[0]=world normal.xyz + linear view depth (0 = background)
  //   tex[1]=bind-pose position.xyz (sticks to the skin: use for hatching/strokes) + region id; tex[2]=screen velocity.xy (uv units per frame of 1/60 s, needs prev), ao, coverage 1
  kit.gbuffer=(name,cam,o)=>{const T=kit.target(name,o.w,o.h,{color:['rgba16f','rgba16f','rgba16f'],depth:true,filter:o.filter||'linear'});
    kit.bind(T,[0,0,0,0]);kit.state(true);const P=kit.program('core.gbuf','#include <horse>\nuniform mat4 uVP,uModel,uPrevM;uniform mat4 uPrevB[80];uniform float uHasPrev;out vec3 vN,vB,vW;out vec4 vC,vR;flat out float vId;out vec4 vPrev;\nvoid main(){vec3 P,N;horseSkin(P,N);vec4 w=uModel*vec4(P,1.);vW=w.xyz;vN=mat3(uModel)*N;vB=aPos;vR=aReg;vId=aReg.x;gl_Position=uVP*w;vC=gl_Position;vPrev=vC;if(uHasPrev>.5){mat4 m=aBW.x*uPrevB[int(aBI.x)]+aBW.y*uPrevB[int(aBI.y)]+aBW.z*uPrevB[int(aBI.z)]+aBW.w*uPrevB[int(aBI.w)];vPrev=uVP*uPrevM*m*vec4(aPos,1.);}}',
      'in vec3 vN,vB,vW;in vec4 vC,vR;flat in float vId;in vec4 vPrev;layout(location=0)out vec4 o0;layout(location=1)out vec4 o1;layout(location=2)out vec4 o2;uniform vec3 uEye;\nvoid main(){vec3 n=normalize(vN);if(dot(n,uEye-vW)<0.)n=-n;o0=vec4(n,vC.w);o1=vec4(vB,vId);o2=vec4((vC.xy/vC.w-vPrev.xy/vPrev.w)*.5,vR.w,1.);}');
    kit.set(P,{uVP:cam.vp,uEye:cam.eye,uModel:o.model||M.id(),uPrevM:o.prevModel||o.model||M.id(),uHasPrev:o.prev?1:0,uPrevB:(o.prev||o.pose).bones});RUN.Horse.draw(kit,P,o.pose);return T};
  // shadow(name,size,{dir (towards light),center,radius},draw(vp)) → {tex,vp,texel}. Sample with chunk <shadow>: shadowPCF(tex, vp*worldPos, bias, texel)
  kit.shadow=(name,size,o,draw)=>{const T=kit.target(name,size,size,{color:['r8'],depth:true});kit.bind(T,[1,1,1,1]);const e=V.add(o.center,V.mul(V.norm(o.dir),o.radius*3)),r=o.radius;const vp=M.mul(M.ortho(-r,r,-r,r,.01,o.radius*6),M.look(e,o.center,Math.abs(V.norm(o.dir)[1])>.95?[1,0,0]:[0,1,0]));kit.state(true);gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(2,4);draw(vp);gl.disable(gl.POLYGON_OFFSET_FILL);return{tex:T.depth,vp,texel:1/size}};
  kit.horseDepth=(vp,pose,model)=>{const P=kit.program('core.hdepth','#include <horse>\nuniform mat4 uVP,uModel;void main(){vec3 P,N;horseSkin(P,N);gl_Position=uVP*uModel*vec4(P,1.);}','out vec4 o;void main(){o=vec4(1.);}');kit.set(P,{uVP:vp,uModel:model||M.id()});RUN.Horse.draw(kit,P,pose)};
  // copy(srcTex, dstTarget)
  kit.copy=(tex,T)=>{kit.state();kit.quad(kit.program('core.copy',null,'in vec2 vUV;out vec4 o;uniform sampler2D uT;void main(){o=texture(uT,vUV);}'),{uT:tex},T)};
  return kit;
};

// ---------- shared GLSL chunks: #include <noise> etc. ----------
chunks.noise=`
float hash11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float hash21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 hash22(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float hash31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
vec3 hash33(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
float vnoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(hash21(i),hash21(i+vec2(1,0)),f.x),mix(hash21(i+vec2(0,1)),hash21(i+vec2(1,1)),f.x),f.y);}
float vnoise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(hash31(i),hash31(i+vec3(1,0,0)),f.x),mix(hash31(i+vec3(0,1,0)),hash31(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash31(i+vec3(0,0,1)),hash31(i+vec3(1,0,1)),f.x),mix(hash31(i+vec3(0,1,1)),hash31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec2 p,int o){float a=.5,s=0.;mat2 m=mat2(1.6,1.2,-1.2,1.6);for(int i=0;i<o;i++){s+=a*vnoise(p);p=m*p+17.3;a*=.5;}return s;}
float fbm(vec3 p,int o){float a=.5,s=0.;for(int i=0;i<o;i++){s+=a*vnoise(p);p=p*2.03+17.3;a*=.5;}return s;}
`;
chunks.color=`
vec3 toSRGB(vec3 c){c=max(c,0.);return mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));}
vec3 toLinear(vec3 c){return mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(.04045,c));}
float luma(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
vec3 aces(vec3 v){v=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*v;vec3 a=v*(v+.0245786)-.000090537,b=v*(.983729*v+.4329510)+.238081;return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*(a/b),0.,1.);}
`;
chunks.pbr=`
float D_GGX(float nh,float a){float a2=a*a,d=nh*nh*(a2-1.)+1.;return a2/(3.14159265*d*d+1e-7);}
float V_Smith(float nv,float nl,float a){float a2=a*a;return .5/(nl*sqrt(nv*nv*(1.-a2)+a2)+nv*sqrt(nl*nl*(1.-a2)+a2)+1e-5);}
vec3 F_Schlick(vec3 f0,float vh){return f0+(1.-f0)*pow(clamp(1.-vh,0.,1.),5.);}
vec3 brdf(vec3 n,vec3 v,vec3 l,vec3 alb,vec3 f0,float rough){vec3 h=normalize(v+l);float nl=max(dot(n,l),0.),nv=max(dot(n,v),1e-3),nh=max(dot(n,h),0.),vh=max(dot(v,h),0.);float a=rough*rough;vec3 F=F_Schlick(f0,vh);return (alb*(1.-F)/3.14159265+D_GGX(nh,a)*V_Smith(nv,nl,a)*F)*nl;}
`;
chunks.shadow=`
float shadowPCF(sampler2D s,vec4 lp,float bias,float texel){vec3 p=lp.xyz/lp.w*.5+.5;if(p.z>1.||any(lessThan(p.xy,vec2(0.)))||any(greaterThan(p.xy,vec2(1.))))return 1.;float r=0.;for(int i=0;i<16;i++){float a=float(i)*2.39996,q=sqrt((float(i)+.5)/16.)*2.5;r+=step(p.z-bias,texture(s,p.xy+vec2(cos(a),sin(a))*q*texel).r);}return r/16.;}
`;
// studio light shared by every desk shot
chunks.desklight=`
const vec3 DESK_KEY_DIR=vec3(-.4575,.8133,.3558);const vec3 DESK_KEY=vec3(3.6,2.9,2.1);const vec3 DESK_SKY=vec3(.20,.25,.34);const vec3 DESK_BOUNCE=vec3(.16,.10,.06);
vec3 deskAmbient(vec3 n){return mix(DESK_BOUNCE,DESK_SKY,n.y*.5+.5);}
`;
RUN.DESK_KEY_DIR=[-.4575,.8133,.3558];
})();
