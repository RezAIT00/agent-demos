import * as THREE from 'three';
// Storm sky: raymarched cloud slab, lit from above by hidden moonlight, from below by the flare, from inside by lightning.
const SKY = /* glsl */`
precision highp sampler3D; uniform sampler3D tN; uniform float uTime,uLightning,uFlare; uniform vec3 uLightningPos;
const float B=.55,TP=4.6;
float den(vec3 p,float lod){ vec3 w=vec3(-uTime*.011,uTime*.0012,uTime*.006); vec3 q=p+w; float cell=texture(tN,q*vec3(.043,.03,.043)).r; float a=texture(tN,q*vec3(.13,.11,.13)+.31).r; float b=texture(tN,q*.47+vec3(0.,uTime*.0006,0.)).r;
  float h=(p.y-B)/(TP-B); float tow=smoothstep(.38,.72,cell); float top=mix(.24,1.,tow); float bs=.16*(1.-b)+.10*(1.-a); float s=smoothstep(bs-.03,bs+.10,h)*smoothstep(top,top*.62,h);
  float d=a*.47+b*.33; if(lod<.5){ d+=texture(tN,q*1.43+vec3(0.,-uTime*.002,0.)).r*.15+texture(tN,q*4.1).g*.06; } else d+=.105; return clamp((d-.455-.05*(1.-tow))*5.5,0.,1.)*s; }
vec3 horizon(vec3 rd){ float az=rd.z; vec3 c=mix(vec3(.030,.082,.094),vec3(.062,.165,.182),smoothstep(.3,-1.,az)); c+=vec3(.10,.04,.012)*pow(max(0.,rd.x*.96+rd.z*.02),5.)*uFlare; return c; }
vec3 skyColor(vec3 rd,float jit,int steps){
  vec3 hz=horizon(normalize(vec3(rd.x,0.,rd.z))); float y=max(rd.y,.004); vec3 back=mix(hz,vec3(.045,.115,.13),smoothstep(0.,.5,rd.y));
  float t0=B/y,t1=min(TP/y,27.); vec3 L=vec3(uLightningPos.x*.004,2.0,uLightningPos.z*.004); vec3 col=vec3(0.); float T=1.; float far=t0;
  if(rd.y>.004&&t0<30.){ float n=float(steps); float pt=t0; for(int i=0;i<80;i++){ if(i>=steps) break; float u=(float(i)+jit)/n; float t=t0+(t1-t0)*(u*.35+u*u*.65); float dt=t-pt; pt=t; if(dt<=0.) continue; vec3 p=rd*t; float d=den(p,step(9.,t)); if(d>.004){ float h=(p.y-B)/(TP-B);
      float up=den(p+vec3(-.12,.34,-.22),1.),up2=den(p+vec3(-.25,.85,-.5),1.); float lit=exp(-(up*1.7+up2*1.9)); 
      vec3 amb=mix(vec3(.012,.034,.042),vec3(.22,.45,.49),h*h*.6+h*.4)*(.18+1.3*lit); amb+=vec3(.06,.155,.172)*lit*1.05*(1.-h)*(1.-d*.6);
      vec3 F=vec3(.42,.1,-.05)-p; float fdn=den(p+normalize(F)*.13,1.); vec3 fl=vec3(1.,.33,.075)*uFlare*exp(-length(F.xz)*1.12)*exp(-h*5.)*(.05+.95*exp(-fdn*3.))*1.15; 
      float dl=length((p-L)*vec3(1.,.75,1.)); vec3 lg=vec3(.62,.78,1.)*uLightning*(6.5*exp(-dl*1.5)+.42*exp(-dl*.42))*(.3+.9*lit);
      float a=1.-exp(-d*dt*5.2); vec3 c=amb+fl+lg; float fog=1.-exp(-pow(t*.036,1.7)); c=mix(c,hz*(1.+uLightning*2.),fog*.86); col+=T*a*c; T*=1.-a; if(T<.015) break; } } }
  col+=T*back; float rs=texture(tN,vec3(rd.x*.9+rd.y*.55+uTime*.002,.3,rd.z*.9)).r*.65+texture(tN,vec3(rd.x*2.3+rd.y*1.5,.7,rd.z*2.3+uTime*.003)).r*.35; float band=smoothstep(.17,.03,rd.y); col=mix(col,col*mix(1.3,.38,smoothstep(.40,.62,rs)),band*.8);
  col+=vec3(.5,.7,1.)*uLightning*.35*exp(-max(0.,acos(clamp(dot(normalize(vec3(rd.x,0.,rd.z)),normalize(vec3(uLightningPos.x,0.,uLightningPos.z))),-1.,1.)))*2.6)*exp(-rd.y*3.);
  return col; }`;
export function makeSky(ctx, T) {
  const U = ctx.uniforms, { scene, renderer } = ctx, uni = { tN: { value: T.n3 }, uTime: U.uTime, uLightning: U.uLightning, uFlare: U.uFlare, uLightningPos: U.uLightningPos };
  const mk = steps => new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: true, uniforms: uni, vertexShader: 'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position=p.xyww; }', fragmentShader: 'precision highp float; varying vec3 vD;' + SKY + `void main(){ vec3 rd=normalize(vD); float j=fract(sin(dot(gl_FragCoord.xy+fract(uTime*7.13)*61.,vec2(12.9898,78.233)))*43758.5453); vec3 c=skyColor(rd,j,${steps}); gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 20), mk(76)); dome.frustumCulled = false; dome.renderOrder = -10; scene.add(dome); scene.background = null; dome.name = 'sky';
  // low-res cube of the same sky for the sea's reflections
  const rt = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), cs = new THREE.Scene(), cd = new THREE.Mesh(dome.geometry, mk(20)); cd.frustumCulled = false; cs.add(cd); const cc = new THREE.CubeCamera(.1, 100, rt); let tick = 0;
  const cube = () => { const tm = renderer.toneMapping, ac = renderer.autoClear; renderer.toneMapping = THREE.NoToneMapping; renderer.autoClear = true; cc.update(renderer, cs); renderer.toneMapping = tm; renderer.autoClear = ac; }; 
  // ---- lightning channel: camera-facing ribbons, branching, rebuilt on each strike
  const MAX = 1500, P = new Float32Array(MAX * 12), Q = new Float32Array(MAX * 12), W = new Float32Array(MAX * 8), idx = []; for (let i = 0; i < MAX; i++) idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('aOther', new THREE.BufferAttribute(Q, 3)); g.setAttribute('aW', new THREE.BufferAttribute(W, 2)); g.setIndex(idx); g.setDrawRange(0, 0);
  const bm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uL: U.uLightning }, vertexShader: 'attribute vec3 aOther; attribute vec2 aW; varying float vS; varying float vB; void main(){ vec4 a=modelViewMatrix*vec4(position,1.),b=modelViewMatrix*vec4(aOther,1.); vec2 d=normalize(b.xy/-b.z-a.xy/-a.z+1e-6); a.xy+=vec2(-d.y,d.x)*aW.x*max(1.,-a.z*.0022); vS=sign(aW.x); vB=aW.y; gl_Position=projectionMatrix*a; }', fragmentShader: 'uniform float uL; varying float vS; varying float vB; void main(){ float d=abs(vS); float core=smoothstep(.34,.12,d); float glow=pow(1.-d,3.)*.16; gl_FragColor=vec4((vec3(1.,.97,1.)*core*46.+vec3(.42,.6,1.)*glow*34.)*vB*min(1.,uL*1.6),1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
  const bolt = new THREE.Mesh(g, bm); bolt.frustumCulled = false; bolt.renderOrder = -5; scene.add(bolt); let n = 0; const R = ctx.rand;
  const seg = (a, b, w, br) => { if (n >= MAX) return; const o = n * 12, k = n * 8; const pa = [a.x, a.y, a.z], pb = [b.x, b.y, b.z]; for (let i = 0; i < 3; i++) { P[o + i] = P[o + 3 + i] = pa[i]; Q[o + i] = Q[o + 3 + i] = pb[i]; P[o + 6 + i] = P[o + 9 + i] = pb[i]; Q[o + 6 + i] = Q[o + 9 + i] = 2 * pb[i] - pa[i]; } W[k] = w; W[k + 2] = -w; W[k + 4] = w; W[k + 6] = -w; W[k + 1] = W[k + 3] = W[k + 5] = W[k + 7] = br; n++; };
  const run = (a, b, depth, w, br, rough) => { let pts = [a, b], amp = a.distanceTo(b) * rough; for (let k = 0; k < depth; k++) { const q = [pts[0]]; for (let i = 0; i < pts.length - 1; i++) { const m = pts[i].clone().add(pts[i + 1]).multiplyScalar(.5); m.x += (R() - .5) * amp; m.y += (R() - .5) * amp * .5; m.z += (R() - .5) * amp; q.push(m, pts[i + 1]); } pts = q; amp *= .53; } for (let i = 0; i < pts.length - 1; i++) seg(pts[i], pts[i + 1], w * (1 - .35 * i / pts.length), br); return pts; };
  function strike(p, power) { n = 0; const top = p.clone().setY(560), bot = new THREE.Vector3(p.x + (R() - .5) * 160, ctx.L.oceanY, p.z + (R() - .5) * 160), w = 3.2 * (.7 + power * .5); const m = run(top, bot, 7, w, 1, .32); for (let k = 0; k < 11; k++) { const i = 8 + Math.floor(R() * 92), a = m[i], l = 60 + R() * 210, d = new THREE.Vector3((R() - .5) * 1.6, -.55 - R() * .5, (R() - .5) * 1.6).normalize(); const c = run(a, a.clone().addScaledVector(d, l), 5, w * .5, .42, .3); if (R() < .7) { const e = c[10 + Math.floor(R() * 14)]; run(e, e.clone().add(new THREE.Vector3((R() - .5) * 120, -40 - R() * 60, (R() - .5) * 120)), 4, w * .32, .22, .3); } } for (let k = 0; k < 3; k++) run(top, top.clone().add(new THREE.Vector3((R() - .5) * 700, 20 + R() * 60, (R() - .5) * 700)), 5, w * .5, .3, .25); for (const a of ['position', 'aOther', 'aW']) g.attributes[a].needsUpdate = true; g.setDrawRange(0, n * 6); }
  return { dome, cube: rt.texture, strike, bakeEnvironment(flamePos) {
      const s = new THREE.Scene(), d = new THREE.Mesh(dome.geometry, mk(40)); d.frustumCulled = false; s.add(d); const f = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(1, .4, .1).multiplyScalar(26) })); f.position.copy(flamePos).normalize().multiplyScalar(8); f.scale.setScalar(.75); s.add(f); const sea = new THREE.Mesh(new THREE.CircleGeometry(60, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x08181b })); sea.position.y = -1.2; s.add(sea);
      const tm = renderer.toneMapping; renderer.toneMapping = THREE.NoToneMapping; const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(s, .02, .1, 100).texture; pm.dispose(); renderer.toneMapping = tm; cube(); },
    update() { if (tick++ % 6 === 0 || U.uLightning.value > .02 && tick % 2) cube(); } };
}
