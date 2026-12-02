// ---------------------------------------------------------------------------
// Procedural textures, generated on the GPU at start-up (nothing is loaded).
// ---------------------------------------------------------------------------
const GLSL_TILE_NOISE = `
float tvn(vec2 p, vec2 per, float seed){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*f*(f*(f*6.0-15.0)+10.0);
  float a=hash12(mod(i,per)+seed), b=hash12(mod(i+vec2(1,0),per)+seed), c=hash12(mod(i+vec2(0,1),per)+seed), d=hash12(mod(i+vec2(1,1),per)+seed);
  return mix(mix(a,b,u.x), mix(c,d,u.x), u.y); }
float tfbm(vec2 uv, vec2 per, float seed, int oct){ float s=0.0, a=0.5, n=0.0; vec2 p=per;
  for(int o=0;o<oct;o++){ s+=a*tvn(uv*p, p, seed+float(o)*17.31); n+=a; a*=0.55; p*=2.0; } return s/n; }
// tileable worley (F1, F2)
vec2 tworley(vec2 uv, float cells, float seed){ vec2 p=uv*cells, i=floor(p), f=fract(p); float d1=9.0,d2=9.0;
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y); vec2 c=mod(i+g,cells); vec2 o=hash22(c+seed); float d=length(g+o-f);
    if(d<d1){d2=d1;d1=d;} else if(d<d2) d2=d; } return vec2(d1,d2); }
float tworley3(vec3 uv, float cells, float seed){ vec3 p=uv*cells, i=floor(p), f=fract(p); float d1=9.0;
  for(int z=-1;z<=1;z++)for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec3 g=vec3(x,y,z); vec3 c=mod(i+g,cells); vec3 o=hash33(c+seed); vec3 r=g+o-f; d1=min(d1,dot(r,r)); }
  return sqrt(d1); }
float tpn3(vec3 uv, float per, float seed){ vec3 p=uv*per, i=floor(p), f=fract(p); vec3 u=f*f*f*(f*(f*6.0-15.0)+10.0);
  float r[8];
  for(int k=0;k<8;k++){ vec3 o=vec3(float(k&1),float((k>>1)&1),float((k>>2)&1)); vec3 g=normalize(hash33(mod(i+o,per)+seed)*2.0-1.0); r[k]=dot(g,f-o); }
  return mix(mix(mix(r[0],r[1],u.x),mix(r[2],r[3],u.x),u.y), mix(mix(r[4],r[5],u.x),mix(r[6],r[7],u.x),u.y), u.z); }
`;

const TEX = {};

function bake2D(size, frag, o = {}) {
  const rt = makeRT(size, size, { type: o.type || THREE.UnsignedByteType, mip: true, wrap: THREE.RepeatWrapping, aniso: 8 });
  const m = fsMat(GLSL_COMMON + GLSL_TILE_NOISE + `out vec4 o;\n` + frag);
  runPass(m, rt);
  m.dispose();
  return rt.texture;
}

function bake3D(size, frag) {
  const rt = new THREE.WebGL3DRenderTarget(size, size, size, { depthBuffer: false });
  rt.texture.type = THREE.UnsignedByteType;
  rt.texture.format = THREE.RGBAFormat;
  rt.texture.wrapS = rt.texture.wrapT = rt.texture.wrapR = THREE.RepeatWrapping;
  rt.texture.minFilter = THREE.LinearFilter; rt.texture.magFilter = THREE.LinearFilter;
  rt.texture.generateMipmaps = false;
  const uni = { uSlice: { value: 0 } };
  const m = fsMat(GLSL_COMMON + GLSL_TILE_NOISE + `out vec4 o; uniform float uSlice;\n` + frag, uni);
  for (let z = 0; z < size; z++) { uni.uSlice.value = (z + 0.5) / size; runPass(m, rt, z); }
  m.dispose();
  return rt.texture;
}

function bakeTextures() {
  // general purpose tileable noise: four independent fbm fields
  TEX.noise = bake2D(512, `void main(){ vec2 u=vUv; o=vec4(tfbm(u,vec2(4.0),1.0,6), tfbm(u,vec2(8.0),11.0,6), tfbm(u,vec2(16.0),23.0,5), tfbm(u,vec2(32.0),37.0,4)); }`);

  // wood: r = tone variation, g = pore/grain lines, b = weather checks, a = low-frequency plank tint
  TEX.wood = bake2D(1024, `void main(){ vec2 u=vUv;
    float warp = tfbm(u, vec2(3.0, 24.0), 5.0, 4);
    float ring = tfbm(vec2(u.x, u.y + warp*0.035), vec2(2.0, 64.0), 9.0, 4);
    float fine = tfbm(vec2(u.x, u.y + warp*0.02), vec2(12.0, 256.0), 31.0, 3);
    float grain = smoothstep(0.35,0.75, ring)*0.65 + fine*0.5;
    float pores = smoothstep(0.66,0.82, tvn(u*vec2(90.0,480.0), vec2(90.0,480.0), 3.0));
    float checks = smoothstep(0.78,0.86, tfbm(vec2(u.x,u.y+warp*0.01), vec2(10.0,150.0), 71.0, 3)) * smoothstep(0.45,0.65,tfbm(u,vec2(6.0,18.0),55.0,3));
    float tint = tfbm(u, vec2(4.0,6.0), 13.0, 5);
    o = vec4(grain, pores, checks, tint); }`);

  // weathering: r = paint chips mask, g = grime/streak, b = fine speckle, a = rust bloom
  TEX.grime = bake2D(1024, `void main(){ vec2 u=vUv;
    float a = tfbm(u, vec2(6.0), 2.0, 6), b = tfbm(u, vec2(24.0), 4.0, 5);
    float chips = smoothstep(0.60,0.66, a*0.55 + b*0.45);
    float streak = tfbm(u, vec2(48.0, 3.0), 8.0, 5)*0.65 + tfbm(u, vec2(11.0,2.0), 18.0, 4)*0.35;
    float speck = smoothstep(0.55,0.85, tfbm(u, vec2(160.0), 21.0, 3));
    float rust = smoothstep(0.48,0.72, tfbm(u, vec2(9.0), 33.0, 6) ) ;
    o = vec4(chips, streak, speck, rust); }`);

  // sailcloth weave (rg = slope), b = mottling, a = stains
  TEX.canvas = bake2D(512, `void main(){ vec2 u=vUv;
    vec2 p = u*128.0;
    float jx = tvn(u*vec2(128.0,16.0), vec2(128.0,16.0), 2.0)-0.5, jy = tvn(u*vec2(16.0,128.0), vec2(16.0,128.0), 7.0)-0.5;
    float warpT = sin((p.x + jx*0.7)*TAU), weftT = sin((p.y + jy*0.7)*TAU);
    float mott = tfbm(u, vec2(6.0), 5.0, 6);
    float stain = tfbm(u, vec2(3.0), 41.0, 6)*0.6 + tfbm(u, vec2(24.0,6.0), 43.0, 4)*0.4;
    o = vec4(0.5+0.5*warpT*(0.6+0.4*weftT), 0.5+0.5*weftT*(0.6-0.4*warpT), mott, stain); }`);

  // foam lace: r = bubble lattice, g = fine bubbles, b = streak structure, a = soft breakup
  TEX.foam = bake2D(1024, `void main(){ vec2 u=vUv;
    vec2 w = vec2(tfbm(u,vec2(8.0),3.0,4), tfbm(u,vec2(8.0),19.0,4))-0.5;
    vec2 a = tworley(u + w*0.06, 11.0, 1.0), b = tworley(u + w*0.04, 27.0, 5.0), c = tworley(u+w*0.02, 71.0, 9.0), d = tworley(u + w*0.015, 160.0, 15.0);
    float lace = 1.0 - smoothstep(0.02,0.34, a.y-a.x); lace = max(lace, (1.0 - smoothstep(0.03,0.30, b.y-b.x))*0.8);
    float soft = tfbm(u + w*0.1, vec2(6.0), 27.0, 6);
    float r = clamp(lace*0.65 + soft*0.55 - 0.15, 0.0, 1.0);
    float g = clamp((1.0-smoothstep(0.04,0.36,c.y-c.x))*0.62 + (1.0-smoothstep(0.1,0.5,d.x))*0.38, 0.0, 1.0);
    float st = tfbm(vec2(u.x + w.x*0.03, u.y + w.y*0.05), vec2(3.0, 28.0), 61.0, 5);
    o = vec4(r, g, st, soft); }`);

  // capillary ripple slopes (rg = slope, derived from a periodic sum of waves)
  TEX.ripple = bake2D(512, `
  float H(vec2 u){ float h=0.0, a=1.0; vec2 per=vec2(8.0);
    for(int i=0;i<5;i++){ vec2 q=u + 0.025*vec2(tfbm(u,vec2(5.0),float(i)*3.0+1.0,3)-0.5, tfbm(u,vec2(5.0),float(i)*5.0+2.0,3)-0.5);
      float n=tvn(q*per, per, float(i)*13.7); h += a*(1.0-abs(2.0*n-1.0)); a*=0.52; per*=2.0; } return h; }
  void main(){ float e=1.0/512.0; float hx=H(vUv+vec2(e,0))-H(vUv-vec2(e,0)); float hy=H(vUv+vec2(0,e))-H(vUv-vec2(0,e));
    o=vec4(hx,hy,hx*hx,hy*hy); }`, { type: THREE.HalfFloatType });

  // cloud volumes
  TEX.cloudShape = bake3D(128, `void main(){ vec3 u=vec3(vUv, uSlice);
    float pfb = 0.0, a=0.5, f=4.0, n=0.0; for(int i=0;i<4;i++){ pfb+=a*tpn3(u,f,float(i)*7.0+1.0); n+=a; a*=0.5; f*=2.0; }
    pfb = clamp(pfb/n*1.35+0.5, 0.0, 1.0);
    float w1 = 1.0 - tworley3(u, 4.0, 2.0), w2 = 1.0 - tworley3(u, 8.0, 3.0), w3 = 1.0 - tworley3(u, 16.0, 4.0), w4 = 1.0 - tworley3(u, 32.0, 5.0);
    float wf0 = w1*0.625 + w2*0.25 + w3*0.125;
    float pw = clamp((pfb - (1.0-wf0)*0.85) / (1.0 - (1.0-wf0)*0.85), 0.0, 1.0);
    o = vec4(pw, w2*0.625+w3*0.25+w4*0.125, w3*0.75+w4*0.25, wf0); }`);
  TEX.cloudDetail = bake3D(48, `void main(){ vec3 u=vec3(vUv, uSlice);
    float w1 = 1.0 - tworley3(u, 3.0, 12.0), w2 = 1.0 - tworley3(u, 6.0, 13.0), w3 = 1.0 - tworley3(u, 12.0, 14.0), w4 = 1.0-tworley3(u,24.0,15.0);
    o = vec4(w1*0.625+w2*0.25+w3*0.125, w2*0.625+w3*0.25+w4*0.125, w3*0.75+w4*0.25, 1.0); }`);
  // weather map: r = coverage field, g = type variation, b = big cell mask, a = fine breakup
  TEX.weather = bake2D(512, `void main(){ vec2 u=vUv;
    float cov = tfbm(u, vec2(5.0), 3.0, 5);
    vec2 w = tworley(u + 0.04*vec2(tfbm(u,vec2(6.0),8.0,4)-0.5, tfbm(u,vec2(6.0),9.0,4)-0.5), 7.0, 4.0);
    float cells = 1.0 - w.x;
    float c = clamp((cov-0.5)*1.7 + 0.5 + (cells-0.5)*0.55, 0.0, 1.0);
    float ty = tfbm(u, vec2(3.0), 21.0, 4);
    float big = smoothstep(0.35,0.8, 1.0 - tworley(u + 0.06*(tfbm(u,vec2(4.0),31.0,4)-0.5), 3.0, 7.0).x);
    o = vec4(c, ty, big, tfbm(u, vec2(20.0), 51.0, 4)); }`);
}
