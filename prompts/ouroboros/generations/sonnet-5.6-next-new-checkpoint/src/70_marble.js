// ---------------------------------------------------------------------------
// World 0: the glass marble. Radius 1. Inside it floats the galaxy itself:
// a portal render of world 1, plus ribbons of pigment drawn from the very same
// map of arms and dust, seen through a refracting ball of glass.
//
// As the camera arrives the glass relaxes to index 1.0, the reflection fades and
// the interior becomes exactly the galaxy render, so passing the surface has no
// seam at all.
// ---------------------------------------------------------------------------
const MARBLE = {};
const MARBLE_GAL_D = 0.95 / NEST[0];          // galaxy-camera distance at the hand-over

function buildMarble() {
  MARBLE.rt = makeRT(RW, RH, { depth: true });
  // bubbles trapped in the glass, kept out of the way of the dive
  const R = mulberry32(8812);
  const path = V3(0.03, 0.26, 0.96).normalize();
  const bubbles = [];
  while (bubbles.length < 18) {
    const p = V3(gauss(R), gauss(R), gauss(R)).normalize().multiplyScalar(0.42 + 0.45 * Math.pow(R(), 0.7));
    if (p.clone().normalize().dot(path) > 0.90) continue;
    const big = bubbles.length < 4;
    bubbles.push(new THREE.Vector4(p.x, p.y, p.z, big ? 0.030 + 0.028 * R() : 0.006 + 0.014 * R() * R()));
  }
  MARBLE.mat = new THREE.ShaderMaterial({
    uniforms: {
      ...RAY_UNIFORMS(),
      uVP: { value: new THREE.Matrix4() }, uFwd: { value: V3() }, uDist: { value: 5 },
      uPortal: { value: MARBLE.rt.texture }, uEnv: { value: null }, uMap: { value: GAL.map }, uNoise: { value: ASSETS.noise3 },
      uDisk: { value: new THREE.Matrix3() }, uDiskN: { value: V3(0, 1, 0) },
      uLampDir: { value: V3() }, uBub: { value: bubbles },
      uIor: { value: 0.5 }, uRefl: { value: 1 }, uEnvW: { value: 1 }, uPig: { value: 1 }, uGalW: { value: 1 },
      uNear: { value: 0.1 }, uFar: { value: 100 }, uBubK: { value: 1 }, uSeed: { value: 0 },
      uInside: { value: 0 },
    },
    vertexShader: FS_VERT,
    fragmentShader: `precision highp sampler3D;
#define SC ${NEST[0].toFixed(6)}
` + GLSL_NOISE + GLSL_RAY + /* glsl */`
      uniform sampler3D uNoise;
      uniform float uSeed;
      uniform mat4 uVP; uniform vec3 uFwd, uDiskN, uLampDir; uniform mat3 uDisk;
      uniform sampler2D uPortal, uMap; uniform samplerCube uEnv;
      uniform vec4 uBub[18];
      uniform float uDist, uIor, uRefl, uEnvW, uPig, uGalW, uNear, uFar, uBubK, uInside;
      varying vec2 vUv;

      vec2 screenOf(vec3 p){ vec4 c=uVP*vec4(p,1.0); return c.xy/c.w*0.5+0.5; }

      // light from the bubbles along a ray segment: returns additive light, sets shade
      vec3 bubbles(vec3 o, vec3 r, float len, float k, out float shade){
        vec3 add=vec3(0.0); shade=1.0;
        for(int i=0;i<18;i++){
          vec3 c=uBub[i].xyz; float rb=uBub[i].w;
          float s=dot(c-o,r);
          if(s<=0.0||s>=len) continue;
          vec3 q=o+r*s-c;
          float l=length(q)/rb;
          if(l>1.25) continue;
          vec3 n=normalize(q/rb+(-r)*sqrt(max(1.0-l*l,0.0)));
          float inside=smoothstep(1.04,0.94,l);
          float near=smoothstep(0.02,0.16,s);                   // bubbles brushing past the lens fade
          float rim=smoothstep(0.45,0.98,l)*inside;
          vec3 env=textureCubeLodEXT(uEnv,reflect(r,n),1.0).rgb;
          float glint=exp(-dot(n-normalize(uLampDir-r),n-normalize(uLampDir-r))*220.0);
          add+=(env*(0.04+0.34*rim*rim)+vec3(1.0,0.70,0.40)*(glint*1.7+rim*rim*0.10))*inside*near*k;
          shade*=1.0-0.35*smoothstep(0.55,0.85,l)*smoothstep(1.02,0.9,l)*near*k;
        }
        return add;
      }

      // the cat's eye: a twisted ribbon of coloured glass laid out as the arms of
      // the galaxy, marched through as a thin soft volume
      vec4 pigment(vec3 o, vec3 r, float len){
        float dn=dot(r,uDiskN);
        float oh=dot(o,uDiskN);
        const float HALF=0.062;
        float ta=0.0, tb=len;
        if(abs(dn)>1e-4){ float x0=(-HALF-oh)/dn, x1=(HALF-oh)/dn; ta=max(0.0,min(x0,x1)); tb=min(len,max(x0,x1)); }
        else if(abs(oh)>HALF) return vec4(0.0);
        if(tb<=ta) return vec4(0.0);
        const int N=30;
        float dt=(tb-ta)/float(N);
        float jit=hash12(gl_FragCoord.xy+vec2(uSeed));
        vec3 col=vec3(0.0); float T=1.0;
        for(int i=0;i<N;i++){
          vec3 q=o+r*(ta+(float(i)+jit)*dt);
          vec3 g=uDisk*q/SC;
          float rr=length(g.xz);
          if(rr>94.0||T<0.03) continue;
          float th=atan(g.z,g.x);
          float lr=log(max(rr,6.0)/18.0);
          float phase=th-lr*3.078-(-0.90);
          float wob=sin(phase*2.0+lr*2.2)*0.024*smoothstep(8.0,40.0,rr);
          float y=(g.y*SC-wob)/(0.009+0.006*smoothstep(10.0,50.0,rr));
          float slab=exp(-y*y);
          if(slab<0.02) continue;
          vec4 m=textureLod(uMap,g.xz/200.0+0.5,1.0);
          // fine glass threads running along the arms
          float u=phase*0.63662;
          float thread=texture(uNoise,vec3(u*1.0,lr*1.9,0.31+y*0.03)).r;
          float thread2=texture(uNoise,vec3(u*2.0,lr*3.7,0.77+y*0.05)).r;
          float core=exp(-rr*rr/150.0);
          float arm=smoothstep(0.05,0.70,m.r*(0.45+1.1*thread));
          vec3 c=mix(vec3(0.012,0.075,0.80),vec3(0.05,0.66,1.05),smoothstep(0.40,0.62,thread2));
          c=mix(c,vec3(0.82,0.96,1.15),smoothstep(0.30,0.85,m.b)*smoothstep(0.45,0.7,thread));
          c=mix(c,vec3(1.30,0.05,0.34),smoothstep(0.06,0.45,m.a)*smoothstep(0.35,0.60,thread2));
          c=mix(c,vec3(1.25,0.40,0.012),smoothstep(0.20,0.62,m.g)*0.95);
          c=mix(c,vec3(1.9,1.05,0.18),smoothstep(0.02,0.6,core));
          float dens=arm*1.2+m.a*0.8+m.g*0.7*smoothstep(0.02,0.2,m.r)+core*1.5;
          dens*=1.0-smoothstep(60.0,92.0,rr);
          float a=1.0-exp(-dens*slab*dt*95.0);
          col+=T*a*c*(0.50+1.05*thread);
          T*=1.0-a;
        }
        return vec4(col,1.0-T);
      }

      void main(){
        vec3 ro=uCamPos, rd=viewRay(vUv);
        float b=dot(ro,rd), c=dot(ro,ro)-1.0;
        float shade;
        if(uInside>0.5){
          vec3 bb=bubbles(ro,rd,3.0,uBubK,shade);
          gl_FragColor=vec4(bb,1.0);
          gl_FragDepth=0.9999999;
          return;
        }
        float h=b*b-c;
        if(h<0.0||(-b-sqrt(h))<0.0&&c>0.0) discard;
        float t0=max(-b-sqrt(h),0.0);
        vec3 P0=ro+rd*t0;
        vec3 N=normalize(P0);
        float ct=clamp(dot(-rd,N),0.0,1.0);

        vec3 interior=vec3(0.0), bg=vec3(0.0);
        vec3 rMid=rd; float lenMid=2.0;
        for(int ch=0;ch<3;ch++){
          float ior=1.0+uIor*(1.0+(float(ch)-1.0)*0.024);
          vec3 r=uIor>0.0005?refract(rd,N,1.0/ior):rd;
          float len=max(-2.0*dot(P0,r),0.0);
          // where does this ray meet the little galaxy?
          float dn=dot(r,uDiskN);
          float td=abs(dn)>1e-4?-dot(P0,uDiskN)/dn:-1.0;
          float tb=-dot(P0,uFwd)/max(dot(r,uFwd),1e-4);
          vec3 Pb=P0+r*clamp(tb,0.0,len);
          vec3 Pd=P0+r*td;
          float w=(td>0.0&&td<len)?1.0-smoothstep(0.50,0.80,length(Pd)):0.0;
          vec3 Ps=mix(Pb,Pd,w);
          vec2 uv=uIor>0.0005?screenOf(Ps):vUv;
          interior[ch]=texture2D(uPortal,uv)[ch];
          // second surface: the room seen upside down through the ball
          vec3 P1=P0+r*len;
          vec3 out_=refract(r,-normalize(P1),ior);
          if(dot(out_,out_)<0.5) out_=reflect(r,-normalize(P1));
          vec3 e=textureCubeLodEXT(uEnv,out_,1.4).rgb;
          float palm=smoothstep(-0.10,-0.50,out_.y);
          vec3 skin=vec3(0.30,0.11,0.055)*(0.65+0.55*texture(uNoise,out_*0.9).r)*(0.75+0.5*smoothstep(-0.9,-0.35,out_.y));
          e=mix(e,skin,palm);
          bg[ch]=e[ch]*exp(-len*(ch==0?0.16:(ch==1?0.09:0.12)));
          if(ch==1){ rMid=r; lenMid=len; }
        }
        vec4 pig=pigment(P0,rMid,lenMid);
        vec3 col=bg*uEnvW*0.66*(1.0-pig.a*0.92*uPig);
        col+=interior*uGalW*(1.0-pig.a*0.55*uPig);
        col+=pig.rgb*uPig*1.18;
        // light gathered by the ball pools on the side away from the lamp
        vec3 P1=P0+rMid*lenMid;
        float gather=pow(max(dot(normalize(P1),-uLampDir),0.0),7.0);
        col+=vec3(1.0,0.52,0.18)*gather*0.75*uEnvW;
        vec3 bb=bubbles(P0,rMid,lenMid,uBubK,shade);
        col=col*mix(1.0,shade,uRefl)+bb;

        // the polished surface, with the wear of a pocketed toy
        vec3 R=reflect(rd,N);
        float F=0.045+0.955*pow(1.0-ct,5.0);
        float sc1=smoothstep(0.50,0.80,snoise(N*vec3(46.0,3.0,46.0)+snoise(N*5.0)*2.0));
        float sc2=smoothstep(0.55,0.85,snoise(N.zxy*vec3(70.0,4.0,60.0)+11.0));
        float scratch=(sc1+sc2*0.7)*smoothstep(0.1,0.45,snoise(N*3.3+4.0));
        vec3 refl=textureCubeLodEXT(uEnv,R,0.3+scratch*1.5).rgb;
        float s=max(dot(R,uLampDir),0.0);
        vec3 spec=vec3(1.0,0.78,0.52)*(pow(s,700.0)*10.0+pow(s,90.0)*0.35);
        // the dusk window behind us, mirrored as one soft bowed glint
        vec3 wd=normalize(vec3(0.56,0.50,0.66));
        vec3 wx_=normalize(cross(vec3(0.0,1.0,0.0),wd)), wy_=cross(wd,wx_);
        float fz=dot(R,wd);
        if(fz>0.7){
          vec2 q=vec2(dot(R,wx_),dot(R,wy_))/fz;
          q.x+=q.y*q.y*1.1+q.y*0.35;
          vec2 d=max(abs(q)-vec2(0.022,0.125),0.0);
          float pane=1.0-smoothstep(0.004,0.056,length(d));
          // it dies away as we press up to the glass, where a hard shape would read as an object
          spec+=vec3(0.50,0.66,1.0)*pane*(0.17+0.17*smoothstep(-0.12,0.12,q.y))*smoothstep(1.2,2.2,uDist);
        }
        float s3=max(dot(R,normalize(vec3(-0.52,0.66,0.55))),0.0);
        spec+=vec3(1.0,0.72,0.42)*(pow(s3,520.0)*3.2+pow(s3,45.0)*0.16);
        vec3 surf=refl*F*1.7+spec;
        surf+=vec3(1.0,0.60,0.30)*scratch*(pow(s,6.0)*0.14+0.004);
        surf+=vec3(1.0,0.55,0.22)*pow(1.0-ct,2.6)*0.16*(0.35+0.65*max(dot(N,uLampDir)+0.4,0.0));
        float dust=smoothstep(0.80,0.92,snoise(N*38.0+2.0))*smoothstep(0.3,0.6,snoise(N*9.0));
        surf+=vec3(0.9,0.65,0.45)*dust*0.06;
        col=col*mix(1.0,1.0-F,uRefl)+surf*uRefl*uRefl;
        // contact shading where it sits in the palm
        col*=1.0-0.30*smoothstep(-0.80,-1.0,N.y)*uRefl;

        gl_FragColor=vec4(col,1.0);
        // the whole ball is held in focus
        float z=max((c>0.0?min(t0,max(uDist-0.90,0.02)):0.05)*dot(rd,uFwd),uNear*1.01);
        gl_FragDepth=clamp((1.0/uNear-1.0/z)/(1.0/uNear-1.0/uFar),0.0,0.999998);
      }`,
    extensions: {},
    depthTest: true, depthWrite: true,
  });
}

const marbleBlackColor = new THREE.Color(0, 0, 0);

// the galaxy as the camera would see it from inside the glass
function drawPortal(cam, t, dM) {
  const g = inWorld(cam, 1);
  const dist = g.pos.length();
  const camera = setCam(WORLD_CAMS[1], g.pos, cam.quat, cam.fov, Math.max(0.002, dist - 400), dist + 1200);
  const rt = MARBLE.rt;
  // only the patch of screen the marble covers
  if (dM > 1.35) {
    const centre = inWorld(cam, 0).pos.clone().negate().applyQuaternion(cam.quat.clone().invert());
    const f = (RH / 2) / Math.tan(cam.fov * Math.PI / 360);
    const cx = RW / 2 + centre.x / -centre.z * f, cy = RH / 2 + centre.y / -centre.z * f;
    const rad = Math.tan(Math.asin(Math.min(0.999, 1 / dM))) * f * 1.25 + 12;
    const x0 = clamp(Math.floor(cx - rad), 0, RW - 1), y0 = clamp(Math.floor(cy - rad), 0, RH - 1);
    rt.scissor.set(x0, y0, clamp(Math.ceil(cx + rad) - x0, 1, RW - x0), clamp(Math.ceil(cy + rad) - y0, 1, RH - y0));
    rt.scissorTest = true;
  } else rt.scissorTest = false;
  renderer.setRenderTarget(rt);
  renderer.setClearColor(marbleBlackColor, 1);
  renderer.clear(true, true, false);
  const near = 1 - smooth(1.05, 2.4, dM);
  drawGalaxy(rt, camera, t, marbleGalaxyOpts(dist, dM, near));
}
function marbleGalaxyOpts(dist, dM, near) {
  return {
    noSky: near <= 0.001, skyGain: near,
    starGain: Math.min(1, Math.pow(MARBLE_GAL_D / dist, 2)),
    gain: lerp(1, 0.85, smooth(1.2, 3.6, dM)),
  };
}

function marbleUniforms(camera, cam, t, dM) {
  const u = MARBLE.mat.uniforms;
  setRayUniforms(u, camera);
  u.uVP.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  u.uFwd.value.set(0, 0, -1).applyQuaternion(cam.quat);
  u.uDist.value = dM;
  u.uNear.value = camera.near; u.uFar.value = camera.far;
  u.uEnv.value = ROOM.env;
  u.uSeed.value = Math.round(mod(t, 30) * 600) % 977;
  const q = galQuat(t);
  u.uDisk.value.setFromMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(q.clone().invert()));
  u.uDiskN.value.set(0, 1, 0).applyQuaternion(q);
  // the lamp, with the faintest movement as the child breathes
  const breath = Math.sin(TAU * t / 3.75);
  u.uLampDir.value.copy(LAMP).sub(P6).add(V3(0.004 * breath, 0.007 * breath, 0)).normalize();
  return u;
}

function drawMarble(target, cam, t, anim, nearA, farA) {
  const w = inWorld(cam, 0);
  const dM = w.pos.length();
  // too small to see from across the room
  const camera = setCam(WORLD_CAMS[0], w.pos, cam.quat, cam.fov, nearA / w.scale, farA / w.scale);
  if (dM <= 1.0) {
    // inside the glass: simply the galaxy, and the bubbles drifting by
    const g = inWorld(cam, 1);
    const dist = g.pos.length();
    renderer.setRenderTarget(target);
    renderer.setClearColor(marbleBlackColor, 1);
    renderer.clear(true, true, false);
    drawGalaxy(target, setCam(WORLD_CAMS[1], g.pos, cam.quat, cam.fov, 0.002, 2000), t, marbleGalaxyOpts(dist, dM, 1));
    drawMarbleBubbles(target, cam, t);
    return;
  }
  const galW = 1 - smooth(18, 42, dM);
  if (galW > 0.001) drawPortal(cam, t, dM);
  const u = marbleUniforms(camera, cam, t, dM);
  u.uInside.value = 0;
  u.uIor.value = 0.5 * smooth(1.02, 2.1, dM);
  u.uRefl.value = smooth(1.04, 2.0, dM);
  u.uEnvW.value = smooth(1.05, 2.4, dM);
  u.uPig.value = smooth(1.25, 3.9, dM);
  u.uGalW.value = galW;
  u.uBubK.value = 1;
  MARBLE.mat.blending = THREE.NoBlending;
  MARBLE.mat.depthTest = dM > 1.12; MARBLE.mat.depthWrite = true;
  fsMesh.material = MARBLE.mat;
  renderer.setRenderTarget(target);
  renderer.render(fsScene, FS_CAM);
}

// the bubbles alone, for the view from within
function drawMarbleBubbles(target, cam, t) {
  const w = inWorld(cam, 0);
  const camera = setCam(WORLD_CAMS[0], w.pos, cam.quat, cam.fov, 0.01, 100);
  const u = marbleUniforms(camera, cam, t, w.pos.length());
  u.uInside.value = 1;
  u.uBubK.value = 1 - smooth(1.65, 2.35, mod(t + 15, 30) - 15);
  MARBLE.mat.blending = THREE.AdditiveBlending;
  MARBLE.mat.transparent = true;
  MARBLE.mat.depthTest = false; MARBLE.mat.depthWrite = false;
  fsMesh.material = MARBLE.mat;
  renderer.setRenderTarget(target);
  renderer.render(fsScene, FS_CAM);
  MARBLE.mat.transparent = false;
}

W.marble = {
  build: () => buildMarble(),
  draw: drawMarble,
  drawShellOnly: (target, cam, t) => drawMarbleBubbles(target, cam, t),
};
