/* ============================== SCENE / RENDERER ============================== */
const params = new URLSearchParams(location.search);
const W = parseInt(params.get('w')||'0')||window.innerWidth;
const H = parseInt(params.get('h')||'0')||window.innerHeight;

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xa8ccec, 430, 1600);

const camera = new THREE.PerspectiveCamera(38, 1, 1, 2000);

const renderer = new THREE.WebGLRenderer({antialias:true, powerPreference:'high-performance', preserveDrawingBuffer:true});
renderer.setSize(W,H,false);
renderer.setPixelRatio(1);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.06;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);

/* lights: warm late-morning sun, long soft shadows */
const sun = new THREE.DirectionalLight(0xfff0d2, 3.5);
sun.position.set(205, 132, 34);
sun.castShadow = true;
sun.shadow.mapSize.set(2048,2048);
const sc = sun.shadow.camera;
sc.left=-125; sc.right=125; sc.top=125; sc.bottom=-125; sc.near=1; sc.far=520;
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.9; sun.shadow.radius = 2.4;
scene.add(sun, sun.target);
const hemi = new THREE.HemisphereLight(0xcfe6ff, 0xa8b487, 1.15); scene.add(hemi);
const amb = new THREE.AmbientLight(0xffffff, 0.24); scene.add(amb);
// cool rim from the sky below (island floats)
const bounce = new THREE.DirectionalLight(0xa8ccff, 1.15); bounce.position.set(-70,-100,-60); scene.add(bounce);
const bounce2 = new THREE.DirectionalLight(0xcfe6ff, 0.75); bounce2.position.set(90,-80,80); scene.add(bounce2);

/* sky dome */
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite:false,
  uniforms:{ uSun:{value:new THREE.Vector3(205,132,34).normalize()} },
  vertexShader:`varying vec3 vW; void main(){ vW = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
  fragmentShader:`
    varying vec3 vW; uniform vec3 uSun;
    void main(){
      float h = clamp(vW.y*0.5+0.5, 0.0, 1.0);
      vec3 top = vec3(0.018,0.095,0.400);
      vec3 mid = vec3(0.115,0.375,0.840);
      vec3 hor = vec3(0.480,0.740,0.960);
      vec3 c = mix(hor, mid, smoothstep(0.42,0.62,h));
      c = mix(c, top, smoothstep(0.58,1.0,h));
      float d = max(0.0, dot(vW, normalize(uSun)));
      c += vec3(1.0,0.86,0.62)*pow(d, 220.0)*1.6;      // sun disc glow
      c += vec3(1.0,0.78,0.5)*pow(d, 7.0)*0.20;        // haze around sun
      gl_FragColor = vec4(c,1.0);
    }`
});
const sky = new THREE.Mesh(new THREE.SphereGeometry(1200,32,24), skyMat);
scene.add(sky);

/* ============================== POST ============================== */
const rt = new THREE.WebGLRenderTarget(W,H,{samples:4, type:THREE.HalfFloatType});
const composer = new EffectComposer(renderer, rt);
composer.addPass(new RenderPass(scene,camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(W,H), 0.30, 0.72, 0.86);
composer.addPass(bloom);
composer.addPass(new OutputPass());

function resize(){
  const w=window.innerWidth, h=window.innerHeight;
  renderer.setSize(w,h,false); composer.setSize(w,h);
  camera.aspect=w/h; camera.updateProjectionMatrix();
}
window.addEventListener('resize',resize);

/* ============================== ANIM REGISTRY ============================== */
const updaters = [];
const onTick = fn => { updaters.push(fn); return fn; };
let T = 0;
function pose(t){
  T = t;
  for(let i=0;i<updaters.length;i++) updaters[i](T);
  // camera: 50-degree ping-pong orbit (seamless) + very light zoom-in mid loop
  let ph = T*TAU12;
  if(Math.abs(ph-TAU)<1e-9 || Math.abs(ph)<1e-9) ph=0;
  const az = (params.has('az')?parseFloat(params.get('az')):Math.PI*0.18) + THREE.MathUtils.degToRad(25)*Math.sin(ph);
  const zoom = 1 - 0.055*(0.5-0.5*Math.cos(ph));
  const dist = (params.has('cd')?parseFloat(params.get('cd')):216)*zoom;
  const camY = (params.has('cy')?parseFloat(params.get('cy')):62) - 5*Math.cos(ph);
  const tx=params.has('tx')?parseFloat(params.get('tx')):0;
  const ty=params.has('ty')?parseFloat(params.get('ty')):9;
  const tz=params.has('tz')?parseFloat(params.get('tz')):0;
  camera.position.set(Math.sin(az)*dist+tx, camY, Math.cos(az)*dist+tz);
  camera.lookAt(tx, ty, tz);
}
function render(){ composer.render(); }

/* ============================== WATER ============================== */
function makeWater(w, h, segX, segZ){
  const g = new THREE.PlaneGeometry(w,h,segX,segZ);
  g.rotateX(-Math.PI/2);
  const mat = new THREE.MeshStandardMaterial({color:0x2fb9c9, roughness:0.12, metalness:0.25,
    transparent:true, opacity:0.94});
  mat.onBeforeCompile = (sh)=>{
    sh.uniforms.uT = {value:0};
    sh.vertexShader = 'uniform float uT;\n' + sh.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      float wx = position.x, wz = position.z;
      transformed.y += sin(wx*0.42 + uT*3.0)*0.10 + sin(wz*0.55 - uT*2.0)*0.09
                      + sin((wx+wz)*0.23 + uT*5.0)*0.06;
    `).replace('#include <beginnormal_vertex>', `
      #include <beginnormal_vertex>
      float nx = -cos(position.x*0.42 + uT*3.0)*0.042 - cos((position.x+position.z)*0.23 + uT*5.0)*0.014;
      float nz = -cos(position.z*0.55 - uT*2.0)*0.050 - cos((position.x+position.z)*0.23 + uT*5.0)*0.014;
      objectNormal = normalize(vec3(nx, 1.0, nz));
    `);
    mat.userData.shader = sh;
  };
  const mesh = new THREE.Mesh(g,mat);
  mesh.receiveShadow = true;
  mesh.userData.setT = (t)=>{ if(mat.userData.shader) mat.userData.shader.uniforms.uT.value = t*TAU12; };
  return mesh;
}
const waters = [];
function addWater(w){ waters.push(w); scene.add(w); return w; }
onTick(t=>{ for(const w of waters) w.userData.setT(t); });
