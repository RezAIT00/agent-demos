// ---------------------------------------------------------------------------
// Post: motion-blur accumulation, depth of field, bloom, ACES, grain.
// ---------------------------------------------------------------------------
const POST = {};

function buildPost() {
  POST.scene = makeRT(RW, RH, { depthTexture: true, samples: 0 });
  POST.accum = makeRT(RW, RH, { type: THREE.HalfFloatType });
  POST.dofOut = makeRT(RW, RH);
  const hw = RW >> 1, hh = RH >> 1;
  POST.dofHalf = makeRT(hw, hh);
  POST.dofBlur = makeRT(hw, hh);
  POST.dofBlur2 = makeRT(hw, hh);
  POST.bloom = [];
  let w = RW >> 1, h = RH >> 1;
  for (let i = 0; i < 7; i++) { POST.bloom.push({ down: makeRT(w, h), up: makeRT(w, h) }); w = Math.max(2, w >> 1); h = Math.max(2, h >> 1); }
  POST.ldr = makeRT(RW, RH, { type: THREE.UnsignedByteType });
  POST.fxaa = null;

  POST.copy = fsMaterial(`uniform sampler2D tex; uniform float uW; varying vec2 vUv; void main(){ gl_FragColor=vec4(texture2D(tex,vUv).rgb*uW,1.0); }`,
    { tex: { value: null }, uW: { value: 1 } });
  POST.add = fsMaterial(`uniform sampler2D tex; uniform float uW; varying vec2 vUv; void main(){ vec3 c=texture2D(tex,vUv).rgb; c=clamp(c,vec3(0.0),vec3(600.0)); gl_FragColor=vec4(c*uW,1.0); }`,
    { tex: { value: null }, uW: { value: 1 } }, { blending: THREE.AdditiveBlending, transparent: true });

  const cocFn = /* glsl */`
    uniform sampler2D tDepth; uniform float uNear, uFar, uFocus, uAperture, uMaxR, uSky;
    float viewZ(vec2 uv){ float d=texture2D(tDepth,uv).x; if(d>=0.999999) return uSky; float n=uNear,f=uFar; return (2.0*n*f)/(f+n-(d*2.0-1.0)*(f-n)); }
    // signed circle of confusion in half-resolution pixels
    float coc(vec2 uv){ float z=viewZ(uv); float c=uAperture*(1.0-uFocus/max(z,1e-6)); return clamp(c,-uMaxR,uMaxR); }
  `;
  POST.cocPass = fsMaterial(cocFn + /* glsl */`
    uniform sampler2D tex; uniform vec2 uTexel; varying vec2 vUv;
    void main(){
      vec3 c=vec3(0.0); float best=1e9, bc=0.0;
      for(int i=0;i<4;i++){ vec2 o=vec2(float(i&1),float(i>>1))-0.5; vec2 uv=vUv+o*uTexel;
        c+=texture2D(tex,uv).rgb; float k=coc(uv); if(k<best){best=k;} bc+=k; }
      float k=bc*0.25; if(best<-1.0) k=best;
      gl_FragColor=vec4(c*0.25,k);
    }`, {
    tex: { value: null }, uTexel: { value: new THREE.Vector2() }, tDepth: { value: null },
    uNear: { value: 0.1 }, uFar: { value: 100 }, uFocus: { value: 1 }, uAperture: { value: 0 }, uMaxR: { value: 20 }, uSky: { value: 1e9 },
  });
  const TAPS = RENDER_MODE ? 120 : 40;
  POST.blurPass = fsMaterial(/* glsl */`
    uniform sampler2D tex; uniform vec2 uTexel; uniform float uMaxR; varying vec2 vUv;
    void main(){
      vec4 c0=texture2D(tex,vUv);
      vec3 acc=c0.rgb; float wsum=1.0; float fg=0.0;
      float r0=abs(c0.a);
      for(int i=1;i<${TAPS};i++){
        float fi=float(i);
        float rr=sqrt(fi/float(${TAPS}))*uMaxR; float a=fi*2.39996323;
        vec2 uv=vUv+vec2(cos(a),sin(a))*rr*uTexel;
        vec4 s=texture2D(tex,uv);
        float sr=abs(s.a);
        if(s.a>c0.a) sr=min(sr,r0*1.6+0.5);          // background may not spill over sharper foreground
        float w=smoothstep(rr-1.2,rr+0.6,sr);
        float lw=w;
        acc+=s.rgb*lw; wsum+=lw;
        if(s.a<-1.0) fg+=w;
      }
      float cover=clamp(fg*2.4/float(${TAPS}),0.0,1.0);
      gl_FragColor=vec4(acc/wsum, max(smoothstep(0.35,1.6,abs(c0.a)),cover));
    }`, { tex: { value: null }, uTexel: { value: new THREE.Vector2() }, uMaxR: { value: 20 } });
  POST.tentPass = fsMaterial(/* glsl */`
    uniform sampler2D tex; uniform vec2 uTexel; varying vec2 vUv;
    void main(){ vec4 s=vec4(0.0); float w=0.0;
      for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ float k=(x==0?2.0:1.0)*(y==0?2.0:1.0); s+=texture2D(tex,vUv+vec2(float(x),float(y))*uTexel*1.25)*k; w+=k; }
      gl_FragColor=s/w; }`, { tex: { value: null }, uTexel: { value: new THREE.Vector2() } });
  POST.dofComp = fsMaterial(cocFn + /* glsl */`
    uniform sampler2D tex, tBlur; varying vec2 vUv;
    void main(){ vec3 sharp=texture2D(tex,vUv).rgb; vec4 b=texture2D(tBlur,vUv);
      float k=abs(coc(vUv));
      float m=max(smoothstep(0.4,1.5,k), b.a);
      gl_FragColor=vec4(mix(sharp,b.rgb,m),1.0); }`, {
    tex: { value: null }, tBlur: { value: null }, tDepth: { value: null },
    uNear: { value: 0.1 }, uFar: { value: 100 }, uFocus: { value: 1 }, uAperture: { value: 0 }, uMaxR: { value: 20 }, uSky: { value: 1e9 },
  });

  POST.down = fsMaterial(/* glsl */`
    uniform sampler2D tex; uniform vec2 uTexel; uniform float uFirst; varying vec2 vUv;
    vec3 s(vec2 o){ return texture2D(tex,vUv+o*uTexel).rgb; }
    float kw(vec3 c){ return 1.0/(1.0+dot(c,vec3(0.2126,0.7152,0.0722))*0.5); }
    void main(){
      vec3 a=s(vec2(-2,2)),b=s(vec2(0,2)),c=s(vec2(2,2)),d=s(vec2(-2,0)),e=s(vec2(0,0)),f=s(vec2(2,0)),g=s(vec2(-2,-2)),h=s(vec2(0,-2)),i=s(vec2(2,-2));
      vec3 j=s(vec2(-1,1)),k=s(vec2(1,1)),l=s(vec2(-1,-1)),m=s(vec2(1,-1));
      vec3 o;
      if(uFirst>0.5){
        vec3 g0=(j+k+l+m)*0.25,g1=(a+b+d+e)*0.25,g2=(b+c+e+f)*0.25,g3=(d+e+g+h)*0.25,g4=(e+f+h+i)*0.25;
        float w0=kw(g0)*0.5,w1=kw(g1)*0.125,w2=kw(g2)*0.125,w3=kw(g3)*0.125,w4=kw(g4)*0.125;
        o=(g0*w0+g1*w1+g2*w2+g3*w3+g4*w4)/(w0+w1+w2+w3+w4);
      } else {
        o=e*0.125+(a+c+g+i)*0.03125+(b+d+f+h)*0.0625+(j+k+l+m)*0.125;
      }
      gl_FragColor=vec4(max(o,vec3(0.0)),1.0);
    }`, { tex: { value: null }, uTexel: { value: new THREE.Vector2() }, uFirst: { value: 0 } });
  POST.up = fsMaterial(/* glsl */`
    uniform sampler2D tex, tBase; uniform vec2 uTexel; uniform float uK; varying vec2 vUv;
    vec3 s(float x,float y){ return texture2D(tex,vUv+vec2(x,y)*uTexel).rgb; }
    void main(){
      vec3 u=(s(0.,0.)*4.0+(s(-1.,0.)+s(1.,0.)+s(0.,-1.)+s(0.,1.))*2.0+s(-1.,-1.)+s(1.,-1.)+s(-1.,1.)+s(1.,1.))/16.0;
      gl_FragColor=vec4(texture2D(tBase,vUv).rgb + u*uK,1.0);
    }`, { tex: { value: null }, tBase: { value: null }, uTexel: { value: new THREE.Vector2() }, uK: { value: 1 } });

  POST.tone = fsMaterial(/* glsl */`
    uniform sampler2D tex, tBloom; uniform float uExposure, uBloom, uVig, uSat; uniform vec3 uTint; varying vec2 vUv;
    const mat3 AI=mat3(0.59719,0.07600,0.02840, 0.35458,0.90834,0.13383, 0.04823,0.01566,0.83777);
    const mat3 AO=mat3(1.60475,-0.10208,-0.00327, -0.53108,1.10813,-0.07276, -0.07367,-0.00605,1.07602);
    vec3 fit(vec3 v){ vec3 a=v*(v+0.0245786)-0.000090537; vec3 b=v*(0.983729*v+0.4329510)+0.238081; return a/b; }
    vec3 srgb(vec3 c){ return mix(c*12.92, 1.055*pow(c,vec3(1.0/2.4))-0.055, step(0.0031308,c)); }
    void main(){
      vec3 c=texture2D(tex,vUv).rgb;
      vec3 b=texture2D(tBloom,vUv).rgb/3.75;
      c=mix(c,b,uBloom);
      vec2 q=vUv-0.5; q.x*=1.7778;
      float v=1.0-uVig*smoothstep(0.28,1.08,length(q));
      c*=uExposure*v*uTint;
      c=clamp(AO*fit(AI*(c/0.6)),0.0,1.0);
      float l=dot(c,vec3(0.2126,0.7152,0.0722));
      c=clamp(mix(vec3(l),c,uSat),0.0,1.0);
      gl_FragColor=vec4(srgb(c),1.0);
    }`, {
    tex: { value: null }, tBloom: { value: null }, uExposure: { value: 1 }, uBloom: { value: 0.06 },
    uVig: { value: 0.28 }, uSat: { value: 1.04 }, uTint: { value: new THREE.Vector3(1, 1, 1) },
  });

  // downsample to the output size with a smooth filter, then grain and dither
  POST.final = fsMaterial(/* glsl */`
    uniform sampler2D tex; uniform vec2 uSrc, uDst; uniform float uFrame, uGrain; varying vec2 vUv;
    uvec3 pcg3(uvec3 v){ v=v*1664525u+1013904223u; v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y; v^=v>>16u; v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y; return v; }
    float w(float x){ x=abs(x); const float B=0.2, C=0.4;
      if(x<1.0) return ((12.0-9.0*B-6.0*C)*x*x*x+(-18.0+12.0*B+6.0*C)*x*x+(6.0-2.0*B))/6.0;
      if(x<2.0) return ((-B-6.0*C)*x*x*x+(6.0*B+30.0*C)*x*x+(-12.0*B-48.0*C)*x+(8.0*B+24.0*C))/6.0;
      return 0.0; }
    void main(){
      vec2 scale=uSrc/uDst;
      vec3 c;
      if(scale.x<1.05){ c=texture2D(tex,vUv).rgb; }
      else {
        vec2 p=vUv*uSrc-0.5; vec2 base=floor(p);
        vec3 s=vec3(0.0); float ws=0.0;
        for(int j=-2;j<=3;j++)for(int i=-2;i<=3;i++){
          vec2 q=base+vec2(float(i),float(j));
          vec2 d=(q-p)/scale;
          float k=w(d.x)*w(d.y); if(k==0.0) continue;
          s+=texelFetch(tex,ivec2(clamp(q,vec2(0.0),uSrc-1.0)),0).rgb*k; ws+=k;
        }
        c=s/ws;
      }
      uvec2 px=uvec2(vUv*uDst);
      uvec3 h=pcg3(uvec3(px,uint(uFrame)));
      uvec3 h2=pcg3(uvec3(px/2u,uint(uFrame)+4099u));
      float n=(float(h.x>>8u)+float(h.y>>8u))/16777216.0-1.0;
      float n2=float(h2.x>>8u)/16777216.0-0.5;
      float l=dot(c,vec3(0.2126,0.7152,0.0722));
      float amt=uGrain*(0.35+0.65*smoothstep(0.0,0.22,l))*(1.0-0.65*smoothstep(0.55,1.0,l));
      c+=(n*0.75+n2*0.6)*amt;
      c+=(float(h.z>>8u)/16777216.0-0.5)/255.0;
      gl_FragColor=vec4(clamp(c,0.0,1.0),1.0);
    }`, { tex: { value: null }, uSrc: { value: new THREE.Vector2(RW, RH) }, uDst: { value: new THREE.Vector2(OUT_W, OUT_H) }, uFrame: { value: 0 }, uGrain: { value: 0.022 } });
}

// look = { exposure, bloom, vig, sat, tint, dof: {focus, near, far, aperture (px at 1080p), sky} | null }
function runPost(look, frame) {
  let src = POST.accum.texture;
  const d = look.dof;
  if (d && d.aperture > 0.35) {
    const hw = POST.dofHalf.width, hh = POST.dofHalf.height;
    const pxScale = hh / 1080;
    const maxR = Math.min(34, Math.max(2, d.aperture * 1.15)) * pxScale;
    for (const m of [POST.cocPass, POST.dofComp]) {
      const u = m.uniforms;
      u.tDepth.value = POST.scene.depthTexture; u.uNear.value = d.near; u.uFar.value = d.far;
      u.uFocus.value = d.focus; u.uAperture.value = d.aperture * pxScale; u.uMaxR.value = maxR; u.uSky.value = d.sky || 1e9;
    }
    POST.cocPass.uniforms.tex.value = src; POST.cocPass.uniforms.uTexel.value.set(1 / RW, 1 / RH);
    fsPass(POST.cocPass, POST.dofHalf);
    POST.blurPass.uniforms.tex.value = POST.dofHalf.texture;
    POST.blurPass.uniforms.uTexel.value.set(1 / hw, 1 / hh);
    POST.blurPass.uniforms.uMaxR.value = maxR;
    fsPass(POST.blurPass, POST.dofBlur);
    POST.tentPass.uniforms.tex.value = POST.dofBlur.texture; POST.tentPass.uniforms.uTexel.value.set(1 / hw, 1 / hh);
    fsPass(POST.tentPass, POST.dofBlur2);
    POST.dofComp.uniforms.tex.value = src; POST.dofComp.uniforms.tBlur.value = POST.dofBlur2.texture;
    fsPass(POST.dofComp, POST.dofOut);
    src = POST.dofOut.texture;
  }
  // bloom
  let prev = src, pw = RW, ph = RH;
  for (let i = 0; i < POST.bloom.length; i++) {
    const t = POST.bloom[i].down;
    POST.down.uniforms.tex.value = prev; POST.down.uniforms.uTexel.value.set(1 / pw, 1 / ph); POST.down.uniforms.uFirst.value = i === 0 ? 1 : 0;
    fsPass(POST.down, t);
    prev = t.texture; pw = t.width; ph = t.height;
  }
  let acc = POST.bloom[POST.bloom.length - 1].down.texture;
  let aw = POST.bloom[POST.bloom.length - 1].down.width, ah = POST.bloom[POST.bloom.length - 1].down.height;
  for (let i = POST.bloom.length - 2; i >= 0; i--) {
    const u = POST.up.uniforms;
    u.tex.value = acc; u.tBase.value = POST.bloom[i].down.texture; u.uTexel.value.set(1 / aw, 1 / ah); u.uK.value = 0.78;
    fsPass(POST.up, POST.bloom[i].up);
    acc = POST.bloom[i].up.texture; aw = POST.bloom[i].up.width; ah = POST.bloom[i].up.height;
  }
  const T = POST.tone.uniforms;
  T.tex.value = src; T.tBloom.value = acc;
  T.uExposure.value = look.exposure;
  T.uBloom.value = look.bloom;
  T.uVig.value = look.vig;
  T.uSat.value = look.sat;
  T.uTint.value.copy(look.tint);
  fsPass(POST.tone, POST.ldr);
  POST.final.uniforms.tex.value = POST.ldr.texture;
  POST.final.uniforms.uFrame.value = frame;
  fsPass(POST.final, null);
}
