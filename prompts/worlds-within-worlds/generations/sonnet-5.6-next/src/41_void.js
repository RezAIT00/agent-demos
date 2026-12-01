/* =====================================================================
   World 0 — the starry void around the outermost globe.
   ===================================================================== */
function buildVoid(i) {
  const w = new World(i, 'void', 11);
  makeSky(w, /* glsl */`
    vec3 dd=d;
    col=vec3(.0016,.0024,.0065);
    /* two soft nebula clouds and a galactic band */
    float band=exp(-pow(dot(dd,normalize(vec3(.35,.82,.45)))*3.4,2.));
    float n=fbm3(dd*3.1+4.), n2=fbm3(dd*6.7+n*2.2);
    col+=vec3(.020,.026,.060)*band*(.35+1.7*n2*n2);
    col+=vec3(.055,.014,.062)*pow(max(fbm3(dd*2.1+11.)-.42,0.)*2.6,2.)*1.1;
    col+=vec3(.006,.040,.058)*pow(max(fbm3(dd*2.6-7.)-.44,0.)*2.8,2.)*1.1;
    col*=1.-.7*smoothstep(.45,.75,n2)*band;
    for(int L=0;L<3;L++){
      float sc= L==0?95.: (L==1?210.:420.);
      vec3 q=dd*sc; vec3 c=floor(q); float h=h31(c+float(L)*17.);
      float th= L==2 ? .955-band*.05 : .965;
      if(h>th){ vec3 o=vec3(h31(c+1.3),h31(c+2.7),h31(c+4.1))*.6+.2; float dist=length(fract(q)-o);
        float tw=.78+.22*sin(uTime*(1.2+h*3.)+h*90.);
        float br= pow((h-th)/(1.-th),3.)*(L==0?5.5:(L==1?2.0:.8))+.05;
        vec3 tint=mix(vec3(1.,.78,.55),vec3(.6,.76,1.),h31(c+9.));
        col+=tint*br*tw*smoothstep(.26,.02,dist); }
    }
  `, {}, [0, 0, 0]);
  w.sky.geometry = new THREE.SphereGeometry(330, 64, 48);
  /* drifting dust catching the globe's light */
  particles(w, w.rng, 900, (n, r) => {
    const a = r.r() * TAU, e = Math.asin(r.range(-1, 1)), R = r.range(13, 55);
    return [[Math.sin(a) * Math.cos(e) * R, Math.sin(e) * R * 0.6, Math.cos(a) * Math.cos(e) * R, r.r()], [r.range(0.012, 0.05), r.range(0.1, 0.5), r.r() * TAU, 0], [r.range(0.3, 1), r.range(0.5, 1), 1, 0]];
  }, `
    pos=a0.xyz+vec3(sin(uTime*a1.y*.5+a1.z),cos(uTime*a1.y*.35+a1.z*2.),sin(uTime*a1.y*.4+a1.z*3.))*.8;
    size=a1.x; float tw=.5+.5*sin(uTime*(.6+a0.w*1.7)+a0.w*40.);
    col=vec4(vec3(.28,.52,1.)*a2.y*.55+vec3(.45,.2,.4)*(1.-a2.x), .55*tw);
  `);
  w.child = { pos: V3(0, 0, 0), r: 10, az: 0, el: 13, glow: [0.30, 0.62, 1.0], halo: 0.75, reflGain: 1.5, gloss: 3.4 };
  const start = dirFromAzEl(-21 * DEG, 6 * DEG).multiplyScalar(37);
  w.path = [
    { t: 0, p: [start.x, start.y, start.z], look: [0, -0.4, 0], fov: 50, ap: 0 },
    { t: 1.9, p: dirFromAzEl(-9 * DEG, 11 * DEG).multiplyScalar(27.5).toArray(), look: [0, -0.2, 0], fov: 53, ap: 0 },
    { t: 3.05, p: dirFromAzEl(-1.8 * DEG, 12.8 * DEG).multiplyScalar(16.4).toArray(), look: 'child', fov: 58, ap: 0 }
  ];
  w.startVel = start.clone().multiplyScalar(-0.1).add(V3(1.6, 0.35, 0.5)).toArray();
  w.focusPoint = [0, 0, 0];
  w.farOverride = 420;
  w.look = { ...w.look, exposure: 1.05, hazeDensity: 0, ao: 0, bloom: 1.0, bloomThresh: 0.9, vignette: 0.34, envInt: 0.6, glintCol: [0.75, 0.86, 1.0] };
  return w;
}
