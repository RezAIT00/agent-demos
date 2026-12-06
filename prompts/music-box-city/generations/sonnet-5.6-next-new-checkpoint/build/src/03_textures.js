// ---------------------------------------------------------------------------
// Procedural material textures, generated on the GPU into two texture arrays:
//   albedo (rgb sRGB + coverage) and normal.xy / roughness / cavity.
// ---------------------------------------------------------------------------
const TEXN = 512;
const TEX_LAYERS = 16;

const TEX_COMMON = /* glsl */`
precision highp float;
varying vec2 vUv;
float h21(vec2 p){ vec3 p3 = fract(vec3(p.xyx)*.1031); p3 += dot(p3, p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
vec2 h22(vec2 p){ return vec2(h21(p), h21(p+19.19)); }
float vn(vec2 uv, vec2 per){ vec2 p=uv*per; vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  float a=h21(mod(i,per)), b=h21(mod(i+vec2(1,0),per)), c=h21(mod(i+vec2(0,1),per)), d=h21(mod(i+vec2(1,1),per));
  return mix(mix(a,b,f.x), mix(c,d,f.x), f.y); }
float fbm(vec2 uv, vec2 per, int oct){ float s=0., a=.5, n=0.; for(int i=0;i<8;i++){ if(i>=oct) break; s+=a*vn(uv,per); n+=a; per*=2.; a*=.55; } return s/n; }
vec3 voro(vec2 uv, vec2 per){ vec2 p=uv*per; vec2 i=floor(p), f=fract(p); float d1=8., d2=8., id=0.;
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y); vec2 c=mod(i+g,per); vec2 r=g+h22(c)*.8+.1-f; float d=length(r);
    if(d<d1){ d2=d1; d1=d; id=h21(c+3.7);} else if(d<d2) d2=d; }
  return vec3(d1,d2,id); }
// staggered masonry: returns (distance to joint in metres, id)
vec2 masonry(vec2 uv, float tile, vec2 count, float jitter){
  float row=floor(uv.y*count.y); float off=h21(vec2(mod(row,count.y),7.3))*jitter + mod(row,2.)*.5;
  float x=uv.x*count.x+off; float c=floor(x);
  vec2 f=vec2(fract(x), fract(uv.y*count.y));
  vec2 size=vec2(tile)/count;
  vec2 d=min(f,1.-f)*size;
  return vec2(min(d.x,d.y), h21(vec2(mod(c,count.x), mod(row,count.y))+.5));
}
`;

const TEX_GEN = TEX_COMMON + /* glsl */`
uniform int uLayer;
void main(){
  vec2 uv=vUv; vec3 a=vec3(.5); float h=.5; float cov=1.;
  float n1=fbm(uv, vec2(8.), 5), n2=fbm(uv+.37, vec2(32.), 4), n3=vn(uv, vec2(180.));
  if(uLayer==0){ // cobble setts (3 m)
    vec2 w = uv + (vec2(fbm(uv,vec2(12.),3), fbm(uv+.5,vec2(12.),3))-.5)*.018;
    vec2 m = masonry(w, 3., vec2(14.,19.), 1.0);
    float dome = smoothstep(0.004, 0.045, m.x);
    a = mix(vec3(.40,.35,.30), vec3(.56,.50,.43), m.y); a = mix(a, vec3(.46,.38,.33), step(.82,fract(m.y*7.)));
    a *= .86 + .28*n2; a = mix(vec3(.20,.16,.12), a, smoothstep(0.004,0.014,m.x));
    h = dome*.8 + n2*.12 + n3*.05;
  } else if(uLayer==1){ // ashlar limestone (4 m)
    vec2 m = masonry(uv, 4., vec2(4.,10.), .6);
    a = mix(vec3(.66,.58,.45), vec3(.80,.72,.58), m.y); a = mix(a, vec3(.62,.55,.46), step(.75,fract(m.y*13.)));
    a *= .85 + .25*n1 + .08*n2;
    float joint = smoothstep(0.004,0.012,m.x);
    a = mix(vec3(.40,.34,.26), a, joint);
    h = joint*.45 + smoothstep(0.,.06,m.x)*.25 + n1*.2 + n2*.12;
  } else if(uLayer==2){ // brick (3 m)
    vec2 m = masonry(uv, 3., vec2(12.,36.), .15);
    a = mix(vec3(.52,.24,.15), vec3(.66,.36,.22), m.y); a = mix(a, vec3(.38,.20,.17), step(.8,fract(m.y*11.)));
    a *= .82 + .34*n2;
    float joint = smoothstep(0.003,0.008,m.x);
    a = mix(vec3(.62,.55,.45), a, joint);
    h = joint*.6 + n2*.2 + n3*.1;
  } else if(uLayer==3){ // plaster / limewash (6 m)
    float big=fbm(uv, vec2(5.), 6);
    a = vec3(.84,.81,.76) * (.80 + .36*big) ;
    a *= .94 + .12*n2;
    vec3 v = voro(uv + (vec2(n2,n1)-.5)*.06, vec2(7.));
    float crack = (1.-smoothstep(.0,.025,v.y-v.x)) * smoothstep(.55,.7,n1);
    a *= 1. - crack*.35;
    h = big*.35 + n2*.25 + n3*.12 - crack*.4;
  } else if(uLayer==4){ // slate (3 m)
    float rows=13., cols=10.;
    float row=floor(uv.y*rows); float x=uv.x*cols + h21(vec2(mod(row,rows),3.))*.3 + mod(row,2.)*.5;
    float id=h21(vec2(mod(floor(x),cols), mod(row,rows))+.5);
    float fy=fract(uv.y*rows), fx=fract(x);
    float gap = smoothstep(.0,.035,min(fx,1.-fx));
    a = mix(vec3(.22,.25,.30), vec3(.34,.35,.38), id); a = mix(a, vec3(.30,.24,.30), step(.78,fract(id*9.)));
    a *= .82+.3*n2; a *= mix(.45,1.,gap); a *= mix(.55,1.,smoothstep(.0,.16,fy));
    h = (1.-fy)*.7*gap + n2*.15;
  } else if(uLayer==5){ // terracotta barrel tile (3 m)
    float cols=12., rows=9.;
    float x=uv.x*cols; float id=h21(vec2(floor(x), floor(uv.y*rows))+.5);
    float prof=sin(fract(x)*3.14159); float fy=fract(uv.y*rows);
    a = mix(vec3(.58,.27,.13), vec3(.76,.42,.20), id); a = mix(a, vec3(.46,.26,.18), step(.8,fract(id*5.)));
    a *= .8 + .35*n2; a *= .45 + .6*prof; a *= mix(.6,1.,smoothstep(0.,.14,fy));
    h = prof*.7 + (1.-fy)*.3 + n2*.1;
  } else if(uLayer==6){ // timber boards (4 m), boards run along u
    float rows=22.; float row=floor(uv.y*rows);
    float id=h21(vec2(row,5.));
    float g = fbm(vec2(uv.x + id*7., uv.y), vec2(4.,160.), 4);
    float seg = step(.985, fract(uv.x*2. + id*3.));
    float fy=fract(uv.y*rows); float gap=smoothstep(0.,.07,min(fy,1.-fy));
    a = mix(vec3(.43,.31,.21), vec3(.58,.45,.31), h21(vec2(row,9.)));
    a *= .76 + .48*g; a *= mix(.35,1.,gap) * (1.-seg*.5);
    h = gap*.5 + g*.35 - seg*.3;
  } else if(uLayer==7){ // turned brass: lathe lines vary along u
    float line = vn(vec2(uv.x, uv.y*.02), vec2(256.,1.))*.6 + vn(vec2(uv.x, .3), vec2(97.,1.))*.4;
    float blot = fbm(uv, vec2(6.), 6);
    float fine = fbm(uv+.2, vec2(40.), 3);
    a = vec3(.95,.74,.40);
    a *= .90 + .18*line;
    a = mix(a, vec3(.55,.36,.18), smoothstep(.52,.72,blot)*.6);
    a = mix(a, vec3(.36,.30,.16), smoothstep(.66,.8,fbm(uv+.7, vec2(14.),5))*.35);
    a *= .93 + .14*fine;
    h = line*.45 + fine*.1;
  } else if(uLayer==8){ // ground steel: grinding streaks run along v
    float s1 = vn(uv, vec2(230.,6.)), s2 = vn(uv+.31, vec2(97.,3.)), s3 = vn(uv+.57, vec2(384.,12.));
    float sc = 0.;
    for(int i=0;i<26;i++){ vec2 c=h22(vec2(float(i),2.7)); float ang=(h21(vec2(float(i),8.))-.5)*2.4;
      vec2 d=uv-c; d-=floor(d+.5); vec2 r=vec2(cos(ang)*d.x+sin(ang)*d.y, -sin(ang)*d.x+cos(ang)*d.y);
      sc=max(sc, (1.-smoothstep(.0006,.0022,abs(r.x)))*(1.-smoothstep(.05,.16,abs(r.y)))); }
    float v = .5*s1+.3*s2+.2*s3;
    a = vec3(.80,.81,.84)*(.86+.28*v) + sc*.14;
    a *= .93 + .14*fbm(uv, vec2(5.),4);
    h = v*.55 - sc*.35;
  } else if(uLayer==9){ // walnut: long strata along u
    float warp = fbm(uv, vec2(3.,6.), 5);
    float warp2 = fbm(uv+.4, vec2(8.,16.), 4);
    float t = uv.y*15. + warp*4.5 + warp2*1.1;
    float ring = abs(fract(t)-.5)*2.;
    float band = fbm(vec2(.5, fract(t/15.)), vec2(1.,24.), 3);
    float pore = vn(uv, vec2(60.,420.));
    a = mix(vec3(.20,.095,.045), vec3(.52,.29,.14), smoothstep(.1,.95,ring)*.75 + band*.35);
    a = mix(a, vec3(.12,.055,.03), smoothstep(.62,.85,warp2)*.6);
    a *= .86 + .26*pore;
    h = ring*.3 + pore*.15;
  } else if(uLayer==10){ // flagstone (6 m)
    vec3 v = voro(uv + (vec2(fbm(uv,vec2(10.),3), fbm(uv+.5,vec2(10.),3))-.5)*.03, vec2(6.));
    float joint = smoothstep(.015,.05,v.y-v.x);
    a = mix(vec3(.54,.47,.38), vec3(.70,.63,.52), v.z); a = mix(a, vec3(.50,.45,.42), step(.7,fract(v.z*7.)));
    a *= .82+.28*n2+.08*n1; a = mix(vec3(.28,.23,.17), a, joint);
    h = joint*.55 + n2*.2 + n1*.15;
  } else if(uLayer==11){ // grass and ground cover (5 m)
    float c = fbm(uv, vec2(9.), 5), f = vn(uv, vec2(150.)), g=vn(uv+.3, vec2(260.));
    a = mix(vec3(.16,.27,.08), vec3(.40,.50,.17), smoothstep(.3,.75,c));
    a = mix(a, vec3(.55,.52,.22), smoothstep(.62,.8,fbm(uv+.6,vec2(22.),3))*.55);
    a *= .6 + .8*(f*.5+g*.5);
    float fl = step(.985, h21(floor(uv*190.))); a = mix(a, vec3(.9,.8,.55), fl*.7);
    h = f*.5+g*.3+c*.2;
  } else if(uLayer==12){ // woven cloth
    float wx = .5+.5*sin(uv.x*6.28318*90.), wy=.5+.5*sin(uv.y*6.28318*90.);
    float chk = mod(floor(uv.x*90.)+floor(uv.y*90.),2.);
    float w = mix(wx, wy, chk);
    a = vec3(.86)*(.82+.22*w) * (.92+.16*n1);
    h = w*.5;
  } else if(uLayer==13){ // leaf clusters with coverage
    cov=0.; a=vec3(.16,.28,.07); h=0.;
    for(int k=0;k<2;k++){
      float per = k==0 ? 6. : 8.;
      vec2 p=uv*per + float(k)*.47; vec2 i=floor(p);
      for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){
        vec2 g=i+vec2(x,y); vec2 c=g+h22(mod(g,per)+float(k)*11.);
        float ang=h21(mod(g,per)+4.2)*6.28318; vec2 d=p-c; vec2 r=vec2(cos(ang)*d.x+sin(ang)*d.y, -sin(ang)*d.x+cos(ang)*d.y);
        float leaf = length(r*vec2(1.25,2.5)) - .78 + max(0.,r.x)*.35;
        if(leaf<0.){ float id=h21(mod(g,per)+float(k)*3.1);
          a = mix(vec3(.13,.24,.06), vec3(.44,.52,.14), id) * (.75+.35*smoothstep(-.4,0.,-abs(r.y)*3.+.2));
          a = mix(a, vec3(.62,.42,.10), step(.9,id)*.8);
          cov=1.; h=.4+id*.4; }
      }
    }
  } else if(uLayer==14){ // engraved ornament: rosettes, scrolls and beading
    vec2 p = fract(uv*2.)-.5; float r=length(p), th=atan(p.y,p.x);
    float lines = 0.;
    float ros = abs(r - (.30 + .045*cos(th*12.)));
    lines = max(lines, 1.-smoothstep(.004,.010,ros));
    lines = max(lines, 1.-smoothstep(.004,.009,abs(r-.40)));
    lines = max(lines, 1.-smoothstep(.003,.008,abs(r-.43)));
    lines = max(lines, 1.-smoothstep(.003,.007,abs(r-.15+.03*sin(th*6.))));
    float petal = abs(r - .22*abs(cos(th*4.)));  if(r<.14) lines=max(lines, 1.-smoothstep(.004,.01,petal*.8));
    vec2 q = fract(uv*2.+.5)-.5; float rq=length(q), tq=atan(q.y,q.x);
    float spiral = abs(fract(rq*17. - tq*.318)-.5);
    if(rq<.26) lines=max(lines, 1.-smoothstep(.06,.16,spiral));
    float bead = length(vec2(fract(th*40./6.28318)-.5, (r-.465)*36.)); if(abs(r-.465)<.02) lines=max(lines, 1.-smoothstep(.2,.4,bead));
    float hatch = step(.5, fract((uv.x+uv.y)*90.)) * step(.44,r) * step(.27,rq) * .35;
    a = vec3(.93,.72,.38) * (1. - lines*.55 - hatch*.25) * (.9+.18*n1);
    h = .7 - lines*.55 - hatch*.15;
  } else { // soft painted paper with tiny stars
    vec2 c = uv*10.; vec2 i=floor(c); vec2 f=fract(c)-.5 - (h22(mod(i,10.))-.5)*.5;
    float ang=atan(f.y,f.x); float star = length(f) - .09*(.65+.35*cos(ang*5.));
    a = vec3(.80)*(.93+.12*n1);
    a = mix(a, vec3(1.0,.93,.72), (1.-smoothstep(-.01,.012,star))*.8);
    h = n2*.2 + n3*.1;
  }
  gl_FragColor = vec4(clamp(a,0.,1.), uLayer==13 ? cov : clamp(h,0.,1.));
}`;

const TEX_NRM = TEX_COMMON + /* glsl */`
uniform int uLayer; uniform sampler2D uSrc;
float H(vec2 uv){ vec4 s=texture2D(uSrc, uv); return uLayer==13 ? dot(s.rgb,vec3(.33))*s.a : s.a; }
void main(){
  float e = 1./${TEXN}.;
  float hl=H(vUv-vec2(e,0)), hr=H(vUv+vec2(e,0)), hd=H(vUv-vec2(0,e)), hu=H(vUv+vec2(0,e)), hc=H(vUv);
  float st = 3.0;
  float rough = .8;
  if(uLayer==0){st=5.; rough=.72;} else if(uLayer==1){st=3.2; rough=.84;} else if(uLayer==2){st=3.; rough=.88;}
  else if(uLayer==3){st=1.8; rough=.9;} else if(uLayer==4){st=4.; rough=.56;} else if(uLayer==5){st=4.5; rough=.7;}
  else if(uLayer==6){st=2.5; rough=.66;} else if(uLayer==7){st=1.4; rough=.30;} else if(uLayer==8){st=1.2; rough=.27;}
  else if(uLayer==9){st=.8; rough=.30;} else if(uLayer==10){st=4.; rough=.76;} else if(uLayer==11){st=2.5; rough=.95;}
  else if(uLayer==12){st=1.5; rough=.9;} else if(uLayer==13){st=2.; rough=.75;} else if(uLayer==14){st=4.; rough=.3;}
  vec3 n = normalize(vec3((hl-hr)*st, (hd-hu)*st, 1.));
  vec4 src = texture2D(uSrc, vUv);
  float lum = dot(src.rgb, vec3(.3,.6,.1));
  if(uLayer==7) rough += (1.-smoothstep(.35,.7,lum))*.34;
  if(uLayer==8) rough += (hc-.3)*.14;
  if(uLayer==9) rough += (vn(vUv,vec2(30.))-.5)*.12;
  float ao = clamp(.72 + (hc - (hl+hr+hd+hu)*.25)*1.5 + hc*.35, 0., 1.);
  gl_FragColor = vec4(n.xy*.5+.5, clamp(rough,0.,1.), ao);
}`;

function generateTextures(renderer) {
  const scene = new THREE.Scene();
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const vs = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
  const gen = new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: TEX_GEN, uniforms: { uLayer: { value: 0 } }, depthTest: false });
  const nrm = new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: TEX_NRM, uniforms: { uLayer: { value: 0 }, uSrc: { value: null } }, depthTest: false });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), gen);
  quad.frustumCulled = false;
  scene.add(quad);
  const opts = { depthBuffer: false, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping };
  const rtA = new THREE.WebGLRenderTarget(TEXN, TEXN, opts);
  const rtB = new THREE.WebGLRenderTarget(TEXN, TEXN, opts);
  const albData = new Uint8Array(TEXN * TEXN * 4 * TEX_LAYERS);
  const nrmData = new Uint8Array(TEXN * TEXN * 4 * TEX_LAYERS);
  const buf = new Uint8Array(TEXN * TEXN * 4);
  for (let i = 0; i < TEX_LAYERS; i++) {
    gen.uniforms.uLayer.value = i;
    quad.material = gen;
    renderer.setRenderTarget(rtA);
    renderer.render(scene, cam);
    renderer.readRenderTargetPixels(rtA, 0, 0, TEXN, TEXN, buf);
    if (i !== 13) for (let p = 3; p < buf.length; p += 4) buf[p] = 255;
    albData.set(buf, i * buf.length);
    nrm.uniforms.uLayer.value = i;
    nrm.uniforms.uSrc.value = rtA.texture;
    quad.material = nrm;
    renderer.setRenderTarget(rtB);
    renderer.render(scene, cam);
    renderer.readRenderTargetPixels(rtB, 0, 0, TEXN, TEXN, buf);
    nrmData.set(buf, i * buf.length);
  }
  renderer.setRenderTarget(null);
  rtA.dispose(); rtB.dispose(); gen.dispose(); nrm.dispose();
  const mk = data => {
    const t = new THREE.DataArrayTexture(data, TEXN, TEXN, TEX_LAYERS);
    t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = 8;
    t.needsUpdate = true;
    return t;
  };
  return { alb: mk(albData), nrm: mk(nrmData) };
}

// Street signs: the only lettering in the world besides the opening caption.
function makeSignAtlas() {
  const cv = document.createElement('canvas');
  cv.width = 1024; cv.height = 1024;
  const g = cv.getContext('2d');
  g.fillStyle = '#0d1c2e'; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < N_TEETH; i++) {
    const cx = (i % 4) * 256, cy = Math.floor(i / 4) * 78;
    g.fillStyle = '#12283f'; g.fillRect(cx, cy, 256, 78);
    g.strokeStyle = '#d7b46a'; g.lineWidth = 5; g.strokeRect(cx + 5, cy + 5, 246, 68);
    g.lineWidth = 1.5; g.strokeRect(cx + 12, cy + 12, 232, 54);
    g.fillStyle = '#f4e6c4';
    g.font = '600 38px Georgia, "Times New Roman", serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(TEETH[i].name + ' Ring', cx + 128, cy + 41);
  }
  const t = new THREE.CanvasTexture(cv);
  t.anisotropy = 8;
  t.colorSpace = THREE.NoColorSpace;
  t.flipY = false;
  return t;
}
