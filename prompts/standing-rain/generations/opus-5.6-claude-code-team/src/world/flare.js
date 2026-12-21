import * as THREE from 'three';
// The gas flare: a raymarched, wind-torn flame. Storm time drives it, so it hangs still when the storm does.
export function makeFlare(ctx, T) {
  const U = ctx.uniforms, tip = new THREE.Vector3(...ctx.L.flare.tip), size = new THREE.Vector3(34, 30, 26), c = tip.clone().add(new THREE.Vector3(-10, 13.2, 5));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.BackSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uTime: U.uTime, uFlare: U.uFlare, tN: { value: T.n3 }, uTip: { value: tip }, uC: { value: c }, uS: { value: size } },
    vertexShader: 'varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: `precision highp float; precision highp sampler3D; uniform sampler3D tN; uniform float uTime,uFlare; uniform vec3 uTip,uC,uS; varying vec3 vW;
    void main(){ vec3 ro=cameraPosition,rd=normalize(vW-ro); vec3 a=(uC-uS*.5-ro)/rd,b=(uC+uS*.5-ro)/rd; float t0=max(0.,max(max(min(a.x,b.x),min(a.y,b.y)),min(a.z,b.z))),t1=min(min(max(a.x,b.x),max(a.y,b.y)),max(a.z,b.z)); if(t1<=t0) discard;
      float n=44.,dt=(t1-t0)/n,t=t0+dt*fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5); vec3 col=vec3(0.); float tr=1.;
      for(int i=0;i<44;i++){ vec3 p=ro+rd*t-uTip; t+=dt; float h=(p.y+.2)/26.; if(h<0.||h>1.) continue;
        vec3 cc=vec3(-.72,0.,.4)*(p.y*.35+p.y*p.y*.035); vec3 q=p-cc; vec3 s=p*vec3(.052,.036,.052)-vec3(-uTime*.12,uTime*.42,uTime*.07);
        vec2 w=texture(tN,s).rg-.5,w2=texture(tN,s*2.7+vec3(.3,-uTime*.25,.1)).rg-.5; q.xz+=(w*9.+w2*4.)*smoothstep(0.,.35,h)*(.35+h);
        float R=mix(.6,4.7,smoothstep(0.,.34,h))*(1.-.55*smoothstep(.45,1.,h)); float n3=texture(tN,s*5.3).r-.45; float d=1.-length(q.xz*vec2(1.,1.1))/R; d+=(w2.x*1.7+n3*1.1)*smoothstep(.02,.4,h)-smoothstep(.35,1.,h)*.95;
        float f=clamp(d*1.5,0.,1.); if(f>.003){ float hot=clamp(f*1.25-h*.55,0.,1.); vec3 e=mix(vec3(1.,.13,.012),vec3(1.,.42,.07),smoothstep(.05,.4,hot)); e=mix(e,vec3(1.,.78,.36),smoothstep(.4,.95,hot)); e=mix(e,vec3(.25,.4,1.),smoothstep(.05,.0,h)*.6); float ab=f*dt*.62; col+=tr*e*f*dt*(.8+5.5*hot*hot*hot)*(.45+1.1*n3+.35)*uFlare; tr*=exp(-ab); }
        float sm=clamp(d*.8+.75*smoothstep(.45,.95,h)-.25,0.,1.)*smoothstep(.5,.8,h)*.09; if(sm>0.){ col+=tr*sm*dt*vec3(.5,.17,.05)*(1.-h)*1.5; tr*=exp(-sm*dt); } if(tr<.02) break; }
      gl_FragColor=vec4(col,1.-tr);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
  const o = new THREE.Mesh(new THREE.BoxGeometry(size.x, size.y, size.z), m); o.position.copy(c); o.renderOrder = 5; ctx.scene.add(o);
  // embers torn off by the wind
  const N = 260, g = new THREE.BufferGeometry(), s = new Float32Array(N * 3); for (let i = 0; i < N * 3; i++) s[i] = ctx.rand(); g.setAttribute('position', new THREE.BufferAttribute(s, 3)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
  const e = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: U.uTime, uTip: { value: tip } }, vertexShader: 'uniform float uTime; uniform vec3 uTip; varying float vL; void main(){ vec3 r=position; float l=fract(uTime*(.16+r.x*.12)+r.y); vec3 p=uTip+vec3(-1.,6.,0.)+vec3(-26.-20.*r.z,12.*r.x+4.,14.+8.*(r.y-.5))*l*(1.+l*.6); p.y-=l*l*14.; p+=vec3(sin(l*19.+r.x*40.),cos(l*15.+r.y*50.),sin(l*17.+r.z*60.))*(.4+l*1.6); vL=(1.-l)*smoothstep(0.,.06,l)*(.5+.5*sin(uTime*30.*r.x+r.y*60.)); vec4 v=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*v; gl_PointSize=clamp(95./-v.z,1.2,4.); }', fragmentShader: 'varying float vL; void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4(vec3(1.,.42,.1)*18.*vL*smoothstep(.5,.1,d),1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
  const pt = new THREE.Points(g, e); pt.frustumCulled = false; pt.renderOrder = 6; ctx.scene.add(pt);
  return { update() {} };
}
