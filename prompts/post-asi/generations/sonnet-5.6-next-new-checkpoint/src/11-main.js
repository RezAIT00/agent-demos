// ───────────────────────── soft shadows: Vogel-disk PCF ─────────────────────────
{
  const chunk = THREE.ShaderChunk.shadowmap_pars_fragment;
  const soft = `
    float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
      shadowCoord.xyz /= shadowCoord.w;
      shadowCoord.z += shadowBias;
      if ( !(shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0 && shadowCoord.z <= 1.0) ) return 1.0;
      vec2 texel = vec2(1.0) / shadowMapSize;
      float rot = fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2831853;
      float s = 0.0;
      for (int i = 0; i < 20; i++) {
        float r = sqrt((float(i) + 0.5) / 20.0);
        float a = float(i) * 2.3999632 + rot;
        s += texture2DCompare(shadowMap, shadowCoord.xy + vec2(cos(a), sin(a)) * r * shadowRadius * texel, shadowCoord.z);
      }
      return mix(1.0, s / 20.0, shadowIntensity);
    }
  `;
  THREE.ShaderChunk.shadowmap_pars_fragment = chunk
    .replace('float getShadow( sampler2D shadowMap', 'float getShadowStock( sampler2D shadowMap')
    .replace('vec2 cubeToUV(', soft + '\n\tvec2 cubeToUV(');
}

// ───────────────────────── camera: slow 40° swing with a light push-in ─────────────────────────
const CAMCFG = { fov: 30, el: 25.5, dist: 560, swing: 20, target: [0, 21, 0] };
const camera = new THREE.PerspectiveCamera(CAMCFG.fov, 16 / 9, 20, 7000);
const CAM = { az: 0, pos: v3(), target: v3() };
function camPose(t) {
  const a = (t / LOOP) * TAU;
  const dbg = window.__debugCam;
  const push = 0.5 - 0.5 * Math.cos(a);
  const az = dbg ? (dbg.az ?? 0) * DEG : CAMCFG.swing * DEG * Math.sin(a);
  const el = dbg ? (dbg.el ?? CAMCFG.el) * DEG : (CAMCFG.el + 0.9 * Math.cos(a)) * DEG;
  const dist = dbg ? dbg.dist ?? CAMCFG.dist : CAMCFG.dist * (1 - 0.032 * push);
  const T = dbg?.target ? v3(...dbg.target) : v3(...CAMCFG.target).lerp(v3(L.steward.x, L.steward.y, L.steward.z), 0.045 * push);
  CAM.az = az;
  CAM.target.copy(T);
  CAM.pos.set(T.x + Math.sin(az) * Math.cos(el) * dist, T.y + Math.sin(el) * dist, T.z + Math.cos(az) * Math.cos(el) * dist);
  camera.position.copy(CAM.pos);
  camera.lookAt(T);
  camera.updateMatrixWorld();
}

// ───────────────────────── lights ─────────────────────────
function buildLights() {
  const sun = new THREE.DirectionalLight(0xffb868, 4.25);
  const centre = v3(0, 5, 0);
  sun.position.copy(centre).addScaledVector(U.sunDir.value, 520);
  sun.target.position.copy(centre);
  sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096);
  // fit the orthographic shadow frustum to the island volume in light space
  const lm = new THREE.Matrix4().lookAt(sun.position, centre, v3(0, 1, 0)).setPosition(sun.position).invert();
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (const x of [-225, 225]) for (const y of [-70, 90]) for (const z of [-120, 125]) {
    const q = v3(x, y, z).applyMatrix4(lm);
    x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); z0 = Math.min(z0, -q.z); z1 = Math.max(z1, -q.z);
  }
  const c = sun.shadow.camera;
  c.left = x0; c.right = x1; c.bottom = y0; c.top = y1; c.near = Math.max(1, z0 - 120); c.far = z1 + 60;
  c.updateProjectionMatrix();
  sun.shadow.bias = -0.00022;
  sun.shadow.normalBias = 0.42;
  sun.shadow.radius = 5.2;
  SCENE.add(sun, sun.target);
  SCENE.add(new THREE.HemisphereLight(0x9fbcff, 0xdc9a86, 0.66));
  const fill = new THREE.DirectionalLight(0x8fa8ff, 0.34); fill.position.set(0.7, 0.45, -0.4); SCENE.add(fill);
  const rim = new THREE.DirectionalLight(0xff9ac0, 0.42); rim.position.set(0.85, 0.12, 0.5); SCENE.add(rim);
  const bounce = new THREE.DirectionalLight(0xffb996, 0.36); bounce.position.set(-0.1, -1, 0.55); SCENE.add(bounce);
}

// ───────────────────────── HDR pipeline: MSAA + bloom + haze + ACES + supersample resolve ─────────────
function createPipeline(renderer) {
  const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const tri = new THREE.BufferGeometry();
  tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const quad = new THREE.Mesh(tri);
  quad.frustumCulled = false;
  const vs = `varying vec2 vUv; void main(){ vUv = position.xy*0.5+0.5; gl_Position = vec4(position.xy,0.0,1.0); }`;
  const mk = (fs, uniforms, extra = {}) => new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: fs, uniforms, depthTest: false, depthWrite: false, ...extra });
  const pass = (mat, target) => { quad.material = mat; renderer.setRenderTarget(target); renderer.render(quad, quadCam); };

  const down = mk(`uniform sampler2D src; uniform vec2 texel; uniform float first; varying vec2 vUv;
    vec3 s(float x,float y){ return min(texture2D(src, vUv + vec2(x,y)*texel).rgb, vec3(40.0)); }
    float kw(vec3 c){ return 1.0/(1.0 + max(c.r,max(c.g,c.b))*0.35); }
    vec3 pre(vec3 c){ float br=max(c.r,max(c.g,c.b)); float soft=clamp(br-1.28+0.35,0.0,0.7); soft=soft*soft/1.4; return c*max(soft,br-1.28)/max(br,1e-4); }
    void main(){
      vec3 a=s(-2.,2.),b=s(0.,2.),c=s(2.,2.),d=s(-2.,0.),e=s(0.,0.),f=s(2.,0.),g=s(-2.,-2.),h=s(0.,-2.),i=s(2.,-2.),j=s(-1.,1.),k=s(1.,1.),l=s(-1.,-1.),m=s(1.,-1.);
      if (first > 0.5) {
        vec3 g0=(j+k+l+m)*0.25, g1=(a+b+d+e)*0.25, g2=(b+c+e+f)*0.25, g3=(d+e+g+h)*0.25, g4=(e+f+h+i)*0.25;
        g0=pre(g0); g1=pre(g1); g2=pre(g2); g3=pre(g3); g4=pre(g4);
        float w0=kw(g0)*0.5, w1=kw(g1)*0.125, w2=kw(g2)*0.125, w3=kw(g3)*0.125, w4=kw(g4)*0.125;
        gl_FragColor = vec4((g0*w0+g1*w1+g2*w2+g3*w3+g4*w4)/(w0+w1+w2+w3+w4), 1.0);
      } else {
        gl_FragColor = vec4(e*0.125 + (a+c+g+i)*0.03125 + (b+d+f+h)*0.0625 + (j+k+l+m)*0.125, 1.0);
      }
    }`, { src: { value: null }, texel: { value: new THREE.Vector2() }, first: { value: 0 } });
  const up = mk(`uniform sampler2D src; uniform vec2 texel; uniform float k; varying vec2 vUv;
    vec3 s(float x,float y){ return texture2D(src, vUv + vec2(x,y)*texel).rgb; }
    void main(){
      vec3 c = s(0.,0.)*4.0 + (s(-1.,0.)+s(1.,0.)+s(0.,-1.)+s(0.,1.))*2.0 + s(-1.,-1.)+s(1.,-1.)+s(-1.,1.)+s(1.,1.);
      gl_FragColor = vec4(c/16.0*k, 1.0);
    }`, { src: { value: null }, texel: { value: new THREE.Vector2() }, k: { value: 0.82 } }, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor });

  const hazeA = invTone('#d9a6a6'), hazeB = invTone('#6f86cc');
  const comp = mk(`uniform sampler2D tScene, tBloom, tDepth; uniform vec2 texel; uniform int SS; uniform float near, far, camDist, bloomK, exposure;
    uniform mat4 invProj, camWorld; uniform vec3 hazeA, hazeB; varying vec2 vUv;
    const mat3 ACESIn = mat3(vec3(0.59719,0.07600,0.02840), vec3(0.35458,0.90834,0.13383), vec3(0.04823,0.01566,0.83777));
    const mat3 ACESOut = mat3(vec3(1.60475,-0.10208,-0.00327), vec3(-0.53108,1.10813,-0.07276), vec3(-0.07367,-0.00605,1.07602));
    vec3 aces(vec3 c){ c *= exposure/0.6; c = ACESIn*c; vec3 a = c*(c+0.0245786)-0.000090537; vec3 b = c*(0.983729*c+0.4329510)+0.238081; return clamp(ACESOut*(a/b), 0.0, 1.0); }
    vec3 shade(vec2 uv, vec3 bloom){
      vec3 c = texture2D(tScene, uv).rgb;
      float d = texture2D(tDepth, uv).x;
      if (d < 0.99999) {
        vec4 vp = invProj*vec4(uv*2.0-1.0, d*2.0-1.0, 1.0); vp /= vp.w;
        float dist = length(vp.xyz);
        if (dist < 1500.0) {
          vec3 wp = (camWorld*vp).xyz;
          float f = smoothstep(camDist-60.0, camDist+360.0, dist)*0.17;
          float low = smoothstep(-34.0, -110.0, wp.y)*0.18;
          vec3 hz = mix(hazeA, hazeB, smoothstep(-10.0,-90.0,wp.y));
          c = mix(c, hz, clamp(f + low, 0.0, 0.5));
        }
      }
      return aces(c + bloom);
    }
    void main(){
      vec3 bloom = texture2D(tBloom, vUv).rgb*bloomK;
      vec3 c = vec3(0.0);
      if (SS == 3) {
        for (int y=0;y<3;y++) for (int x=0;x<3;x++) c += shade(vUv + (vec2(float(x),float(y))-1.0)*texel, bloom);
        c /= 9.0;
      } else if (SS == 2) {
        for (int y=0;y<2;y++) for (int x=0;x<2;x++) c += shade(vUv + (vec2(float(x),float(y))-0.5)*texel, bloom);
        c *= 0.25;
      } else c = shade(vUv, bloom);
      // grade: lift saturation, gentle contrast, soft vignette
      float l = dot(c, vec3(0.2126,0.7152,0.0722));
      c = max(mix(vec3(l), c, 1.2), 0.0);
      vec3 s = c*c*(3.0-2.0*c);
      c = mix(c, s, 0.16);
      vec2 q = vUv - 0.5;
      c *= 1.0 - dot(q,q)*0.13;
      c = clamp(c, 0.0, 1.0);
      c = mix(c*12.92, 1.055*pow(c, vec3(1.0/2.4))-0.055, step(0.0031308, c));
      float n = fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(0.06711056,0.00583715))));
      gl_FragColor = vec4(c + (n-0.5)/255.0, 1.0);
    }`, {
    tScene: { value: null }, tBloom: { value: null }, tDepth: { value: null }, texel: { value: new THREE.Vector2() }, SS: { value: 1 },
    near: { value: camera.near }, far: { value: camera.far }, camDist: { value: 500 }, bloomK: { value: 0.17 }, exposure: { value: EXPOSURE },
    invProj: { value: new THREE.Matrix4() }, camWorld: { value: new THREE.Matrix4() }, hazeA: { value: hazeA }, hazeB: { value: hazeB },
  });

  let rt = null, mips = [], W_ = 0, H_ = 0, SS = 1;
  const resize = (w, h, ss) => {
    W_ = w; H_ = h; SS = ss;
    renderer.setSize(w, h, false);
    rt?.dispose(); mips.forEach((m) => m.dispose()); mips = [];
    const depth = new THREE.DepthTexture(w * ss, h * ss, THREE.UnsignedIntType);
    rt = new THREE.WebGLRenderTarget(w * ss, h * ss, { type: THREE.HalfFloatType, samples: ss > 1 ? 0 : 4, depthTexture: depth });
    // the bloom chain starts at a fixed fraction of the OUTPUT size, whatever the supersampling
    let mw = ss > 1 ? w : Math.floor(w / 2), mh = ss > 1 ? h : Math.floor(h / 2);
    for (let i = 0; i < 7 && mw > 4 && mh > 4; i++) {
      mips.push(new THREE.WebGLRenderTarget(mw, mh, { type: THREE.HalfFloatType, depthBuffer: false }));
      mw = Math.floor(mw / 2); mh = Math.floor(mh / 2);
    }
  };
  const render = () => {
    renderer.setRenderTarget(rt);
    renderer.clear();
    renderer.render(SCENE, camera);
    let src = rt.texture, sw = rt.width, sh = rt.height;
    mips.forEach((m, i) => {
      down.uniforms.src.value = src;
      down.uniforms.texel.value.set(1 / sw, 1 / sh);
      down.uniforms.first.value = i === 0 ? 1 : 0;
      pass(down, m);
      src = m.texture; sw = m.width; sh = m.height;
    });
    renderer.autoClear = false;
    for (let i = mips.length - 2; i >= 0; i--) {
      up.uniforms.src.value = mips[i + 1].texture;
      up.uniforms.texel.value.set(1 / mips[i + 1].width, 1 / mips[i + 1].height);
      pass(up, mips[i]);
    }
    renderer.autoClear = true;
    const u = comp.uniforms;
    u.tScene.value = rt.texture; u.tBloom.value = mips[0].texture; u.tDepth.value = rt.depthTexture;
    u.texel.value.set(1 / rt.width, 1 / rt.height); u.SS.value = SS;
    u.camDist.value = CAM.pos.distanceTo(CAM.target);
    u.invProj.value.copy(camera.projectionMatrixInverse);
    u.camWorld.value.copy(camera.matrixWorld);
    pass(comp, null);
  };
  return { resize, render };
}

// ───────────────────────── framing report (debug aid) ─────────────────────────
function frameReport() {
  const pts = [];
  const add = (name, x, y, z) => pts.push({ name, p: v3(x, y, z) });
  for (let k = 0; k < 120; k++) { const c = COAST.at(k / 120); add('coast', c.x, Math.max(0, groundY(c.x + c.nx * 3, c.z + c.nz * 3)), c.z); }
  for (const s of SPIKES) add('spike', s.x, BOT[Math.max(0, ci(s.x, s.z))] ?? -50, s.z);
  const S = L.steward, R = S.R + S.r + 5;
  for (let k = 0; k < 48; k++) add('steward', S.x + Math.cos((k / 48) * TAU) * R, S.y + 0.8 + Math.sin((k / 48) * TAU) * R, S.z);
  add('elevatorBase', L.elevator.x + 16, 0, L.elevator.z + 10);
  ISLETS.forEach((i, k) => { for (const dx of [-i.R, i.R]) { add('islet' + (k + 1), i.pos[0] + dx, i.pos[1] - 17, i.pos[2]); add('islet' + (k + 1), i.pos[0] + dx, i.pos[1] + 19, i.pos[2]); } });
  const worst = {};
  const q = v3();
  for (let t = 0; t < 16; t += 0.5) {
    camPose(t);
    for (const { name, p } of pts) {
      q.copy(p).project(camera);
      const w = (worst[name] ??= { x0: 9, x1: -9, y0: 9, y1: -9 });
      w.x0 = Math.min(w.x0, q.x); w.x1 = Math.max(w.x1, q.x); w.y0 = Math.min(w.y0, q.y); w.y1 = Math.max(w.y1, q.y);
    }
  }
  for (const k in worst) for (const j in worst[k]) worst[k][j] = +worst[k][j].toFixed(3);
  return worst;
}

// ───────────────────────── build and run ─────────────────────────
async function main() {
  const t0 = performance.now();
  const marks = [];
  const mark = (s) => marks.push(`${s}:${Math.round(performance.now() - t0)}`);
  const canvas = document.getElementById('view');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.setPixelRatio(1);

  initTreeColors();
  buildColumns(); mark('columns');
  fillTerrain(); mark('terrain');
  buildStewardGarden(); buildElevator(); buildArcology(); buildFusion(); buildConstruction(); buildMuseum();
  buildAmphi(); buildChess(); buildLibrary(); buildFarms(); buildMassDriver(); buildSolar();
  mark('landmarks');
  buildFossils(); buildVeins();
  buildValley();
  const falls = buildWaterfalls();
  buildForests(); buildMeadows(); buildVines();
  mark('nature');
  voxMesh(meshVox(G, { skyAO: true }));
  mark('mesh');
  buildWaterSurface(); buildFalls(falls); buildUpFall();
  buildCrystals();
  buildDebris();
  buildSteward(); buildBeams();
  buildAnimals(); buildBirds();
  buildMaglev(); buildDroneStreams(); buildBoats(); buildAircraft(); buildSwarm(); buildCloudGardens(); buildClouds();
  buildIslets();
  const people = buildPeople();
  buildSky();
  buildLights();
  buildEnvironment(renderer);
  mark('dynamic');

  const pipe = createPipeline(renderer);
  const fit = () => {
    if (RENDER_MODE) {
      canvas.style.width = '1920px'; canvas.style.height = '1080px';
      pipe.resize(1920, 1080, 3);
      return;
    }
    const w = Math.min(window.innerWidth, (window.innerHeight * 16) / 9);
    const h = (w * 9) / 16;
    canvas.style.width = w + 'px'; canvas.style.height = h + 'px';
    const pr = Math.min(window.devicePixelRatio || 1, 1.5);
    pipe.resize(Math.round(w * pr), Math.round(h * pr), 1);
  };
  fit();

  function renderAt(t) {
    const tt = mod(t, LOOP);
    U.phase.value = tt / LOOP;
    camPose(tt);
    for (const fn of ANIMATORS) fn(tt, tt / LOOP);
    SKYMESH.position.copy(camera.position);
    SKYOBJ.position.copy(camera.position);
    SKYOBJ.rotation.y = CAM.az * 0.82;
    pipe.render();
  }
  const gl = renderer.getContext();
  renderAt(0);
  mark('firstFrame');

  const dbg = gl.getExtension('WEBGL_debug_renderer_info');
  window.__info = {
    gpu: dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : 'unknown',
    marks, people: people.count, swimmers: people.swimmers, picnics: people.picnics, animators: ANIMATORS.length,
  };
  window.__frameReport = frameReport;
  window.renderAt = renderAt;
  window.__ready = true;

  if (!RENDER_MODE) {
    window.addEventListener('resize', fit);
    let start = null;
    const loop = (now) => {
      if (start === null) start = now;
      renderAt(((now - start) / 1000) % LOOP);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }
}
main().catch((e) => { window.__error = String(e && e.stack || e); console.error(e); });
