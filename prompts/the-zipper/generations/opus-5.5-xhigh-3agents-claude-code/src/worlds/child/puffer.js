import * as THREE from 'three';
/* Down-jacket fabric, solved rather than drawn: a periodic panel of nylon is sewn down along horizontal seams and inflated.
 * The cloth between two seams is longer than the gap (it bulges) and wider than the thread line (it gathers), so puckers,
 * dimples and the lumpy loft of real baffles come out of the solver. Result: a tangent-space vector displacement map. */
export const PUFF = { w: .80, h: .36, n: 6 }; // metres around, metres up, baffles
export function bakePuffer(E, o = {}) {
  const W = o.W || 1024, H = o.H || 512, it = o.it || 1500, F = THREE.FloatType, N = THREE.NearestFilter; const dx = PUFF.w / W, dy = PUFF.h / H;
  const mk = () => E.rt(W, H, { type: F, count: 2, min: N, mag: N, wrap: THREE.RepeatWrapping }); let A = mk(), B = mk(); const v = x => ({ value: x });
  const U = { tP: v(null), tV: v(null), uN3: v(E.noise3), uK: v(0) };
  const head = `uniform sampler2D tP,tV; uniform float uK; const ivec2 S=ivec2(${W},${H}); const vec2 D=vec2(${dx.toExponential(6)},${dy.toExponential(6)}); const int NB=${H / PUFF.n | 0}; ivec2 wr(ivec2 c){ return ivec2((c.x+S.x)%S.x,(c.y+S.y)%S.y); } float tnz(vec2 uv,float f,float s){ return tn(vec3(uv.x*8.*f,uv.y*8.*f*.5+.0,s)).r*2.-1.; }\n`;
  const init = E.makePass(head + `layout(location=0) out vec4 a; layout(location=1) out vec4 b; void main(){ ivec2 c=ivec2(gl_FragCoord.xy); a=vec4((h33(vec3(c,1.))-.5)*vec3(D,1e-4)*.25,0.); a.z=abs(a.z)+1e-4; b=vec4(0.); }`, U, { name: 'pufInit' });
  const step = E.makePass(head + /* glsl */`layout(location=0) out vec4 oP; layout(location=1) out vec4 oV;
void main(){ ivec2 c=ivec2(gl_FragCoord.xy); vec2 uv=(vec2(c)+.5)/vec2(S); vec3 x=texelFetch(tP,c,0).xyz,w=texelFetch(tV,c,0).xyz; int r=c.y%NB; bool seam=r==0; float h=float(r)/float(NB);
  float eu=.125+.07*tnz(uv,1.,1.3)+.06*tnz(uv,3.,4.1), ev=.15+.06*tnz(uv,1.,7.7); vec3 a=vec3(0.),d=vec3(0.);
  for(int i=0;i<12;i++){ ivec2 q=i==0?ivec2(1,0):i==1?ivec2(-1,0):i==2?ivec2(0,1):i==3?ivec2(0,-1):i==4?ivec2(1,1):i==5?ivec2(-1,1):i==6?ivec2(1,-1):i==7?ivec2(-1,-1):i==8?ivec2(3,0):i==9?ivec2(-3,0):i==10?ivec2(0,3):ivec2(0,-3); ivec2 n=wr(c+q); vec3 p=texelFetch(tP,n,0).xyz; vec2 b=vec2(q)*D; vec3 e=vec3(b,0.)+p-x; float st=seam&&q.y==0?0.:1.; float L0=length(b*vec2(1.+eu*st,1.+ev)); float l=length(e); float k=i<4?.14:(i<8?.045:.011); a+=k*(l-L0)/l*e; if(i<8) d+=texelFetch(tV,n,0).xyz-w; }
  vec3 tx=vec3(2.*D.x,0.,0.)+texelFetch(tP,wr(c+ivec2(1,0)),0).xyz-texelFetch(tP,wr(c-ivec2(1,0)),0).xyz, ty=vec3(0.,2.*D.y,0.)+texelFetch(tP,wr(c+ivec2(0,1)),0).xyz-texelFetch(tP,wr(c-ivec2(0,1)),0).xyz; vec3 n=normalize(cross(tx,ty));
  float fill=(1.+.55*tnz(uv,1.,12.)+.35*tnz(uv,2.,3.))*mix(1.25,.75,h); a+=n*.95e-6*fill+vec3(0.,-1.2e-7,0.)+d*.02; w=(w+a)*mix(.985,.96,uK); x+=w; if(x.z<0.){ x.z=0.; w.z=max(w.z,0.); } if(seam){ x.y*=.0; x.z=0.; w.yz=vec2(0.); } x.xy=clamp(x.xy,-vec2(.006),vec2(.006)); oP=vec4(x,0.); oV=vec4(w,0.); }`, U, { name: 'pufStep' });
  E.pass(init, A); for (let i = 0; i < it; i++) { U.tP.value = A.textures[0]; U.tV.value = A.textures[1]; U.uK.value = i / it; E.pass(step, B); [A, B] = [B, A]; if (i % 250 === 249) E.gl.flush(); }
  U.tP.value = A.textures[0];
  const disp = E.bake2D({ w: W, h: H, type: F, uniforms: U, glsl: head + `void main(){ ivec2 c=ivec2(gl_FragCoord.xy); vec4 s=vec4(0.); float W=0.; for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){ float k=float((2-abs(i))*(2-abs(j))); s+=k*texelFetch(tP,wr(c+ivec2(i,j)),0); W+=k; } o=vec4(s.xyz/W,1.); }` });
  U.tP.value = disp; const nrm = E.bake2D({ w: W, h: H, uniforms: U, glsl: head + `vec3 P(ivec2 q){ return texelFetch(tP,wr(q),0).xyz; } void main(){ ivec2 c=ivec2(gl_FragCoord.xy); vec3 tx=vec3(2.*D.x,0.,0.)+P(c+ivec2(1,0))-P(c-ivec2(1,0)), ty=vec3(0.,2.*D.y,0.)+P(c+ivec2(0,1))-P(c-ivec2(0,1)); vec3 n=normalize(cross(tx,ty)); float z=P(c).z,s=0.; for(int i=0;i<12;i++){ float a=float(i)*2.399,r=3.+float(i)*1.6; ivec2 q=ivec2(vec2(cos(a),sin(a))*r); s+=max(P(c+q).z-z,0.)/(r*D.x); } o=vec4(n.xy,n.z,sat(1.-s/12.*1.6)); }` });
  A.dispose(); B.dispose(); init.dispose(); step.dispose(); return { disp, nrm };
}
