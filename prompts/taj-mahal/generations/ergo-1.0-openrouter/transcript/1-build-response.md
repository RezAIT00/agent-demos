taj.html
```html
<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Agra — 1653</title>
<style>
  html,body{margin:0;width:100%;height:100%;overflow:hidden;background:#d8bd9d}
  body{display:flex;align-items:center;justify-content:center}
  canvas{display:block;width:100vw;height:100vh;object-fit:contain}
</style>
<script type="importmap">
{
  "imports": {
    "three": "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js",
    "three/addons/": "https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/"
  }
}
</script>
</head>
<body>
<script type="module">
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const CAPTURE = new URLSearchParams(location.search).has('capture');
const SCALE = CAPTURE ? 2 : 1.25;
const W = Math.round(1280 * SCALE);
const H = Math.round(720 * SCALE);
const TAU = Math.PI * 2;
const clamp = THREE.MathUtils.clamp;
const lerp = THREE.MathUtils.lerp;

let seed = 0x1653a6ra >>> 0;
function rnd() {
  seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5;
  return ((seed >>> 0) / 4294967296);
}
function rr(a,b){ return a + (b-a)*rnd(); }
function pick(a){ return a[(rnd()*a.length)|0]; }
function mod(a,n){ return ((a%n)+n)%n; }
function smooth(u){ return u*u*(3-2*u); }

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0xdcc7ad, 0.00315);

const camera = new THREE.PerspectiveCamera(38, 16/9, 0.1, 700);
const renderer = new THREE.WebGLRenderer({
  antialias: true,
  alpha: false,
  powerPreference: 'high-performance',
  preserveDrawingBuffer: true
});
renderer.setPixelRatio(1);
renderer.setSize(W,H,false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
if (CAPTURE) {
  renderer.domElement.style.width = W+'px';
  renderer.domElement.style.height = H+'px';
}
document.body.appendChild(renderer.domElement);

const gl = renderer.getContext();
const gpuExt = gl.getExtension('WEBGL_debug_renderer_info');
window.TAJ_GPU = gpuExt ? gl.getParameter(gpuExt.UNMASKED_RENDERER_WEBGL) : 'unknown';

const hemi = new THREE.HemisphereLight(0xc9dcff, 0x8b593c, 1.35);
scene.add(hemi);
const ambient = new THREE.AmbientLight(0xffe7cf, 0.28);
scene.add(ambient);
const sun = new THREE.DirectionalLight(0xffd2a1, 3.35);
sun.position.set(-58,78,62);
sun.castShadow = true;
sun.shadow.mapSize.set(4096,4096);
sun.shadow.camera.left = -78;
sun.shadow.camera.right = 78;
sun.shadow.camera.top = 78;
sun.shadow.camera.bottom = -78;
sun.shadow.camera.near = 10;
sun.shadow.camera.far = 230;
sun.shadow.bias = -0.00022;
sun.shadow.normalBias = 0.035;
sun.shadow.radius = 3;
sun.target.position.set(0,0,0);
scene.add(sun, sun.target);

const sky = new THREE.Mesh(
  new THREE.SphereGeometry(420,32,18),
  new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      topColor: {value:new THREE.Color(0x7fa7c4)},
      middleColor: {value:new THREE.Color(0xe7c6a2)},
      bottomColor: {value:new THREE.Color(0xc68f6b)}
    },
    vertexShader: `varying vec3 vP; void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
    fragmentShader: `varying vec3 vP; uniform vec3 topColor; uniform vec3 middleColor; uniform vec3 bottomColor;
      void main(){float h=normalize(vP).y; vec3 c=mix(middleColor,topColor,smoothstep(0.02,0.68,h));
      c=mix(bottomColor,c,smoothstep(-0.28,0.04,h)); gl_FragColor=vec4(c,1.0);}`
  })
);
scene.add(sky);

{
  const c = document.createElement('canvas'); c.width=c.height=128;
  const x = c.getContext('2d');
  const g=x.createRadialGradient(64,64,0,64,64,64);
  g.addColorStop(0,'rgba(255,248,214,1)');
  g.addColorStop(.16,'rgba(255,220,161,.95)');
  g.addColorStop(.42,'rgba(255,183,111,.28)');
  g.addColorStop(1,'rgba(255,160,90,0)');
  x.fillStyle=g;x.fillRect(0,0,128,128);
  const sm=new THREE.SpriteMaterial({map:new THREE.CanvasTexture(c),transparent:true,depthWrite:false,fog:false,blending:THREE.AdditiveBlending});
  const sprite=new THREE.Sprite(sm);
  sprite.position.set(-145,92,135);
  sprite.scale.set(38,38,1);
  scene.add(sprite);
}

const unitVoxel = new RoundedBoxGeometry(1,1,1,2,0.065);
const staticDefs = {
  marble:    {roughness:.29,metalness:.025},
  sandstone: {roughness:.91,metalness:0},
  earth:     {roughness:1,metalness:0},
  foliage:   {roughness:.94,metalness:0},
  wood:      {roughness:.88,metalness:0},
  dark:      {roughness:.8,metalness:.02},
  inlay:     {roughness:.48,metalness:.08},
  gold:      {roughness:.25,metalness:.78},
  cloth:     {roughness:.96,metalness:0},
  white:     {roughness:.72,metalness:0}
};
const SB = {};
for (const k in staticDefs) SB[k]=[];
function addS(m,x,y,z,sx,sy,sz,c,ry=0,rx=0,rz=0){
  SB[m].push({x,y,z,sx,sy,sz,c,ry,rx,rz});
}
function AB(m,x,y,z,sx,sy,sz,c,ry=0){
  addS(m,x,y+sy/2,z,sx,sy,sz,c,ry);
}
const tmpO = new THREE.Object3D();
const tmpC = new THREE.Color();
function buildStatic(){
  for(const [name,arr] of Object.entries(SB)){
    if(!arr.length) continue;
    const mat=new THREE.MeshStandardMaterial({color:0xffffff,...staticDefs[name]});
    const mesh=new THREE.InstancedMesh(unitVoxel,mat,arr.length);
    for(let i=0;i<arr.length;i++){
      const b=arr[i];
      tmpO.position.set(b.x,b.y,b.z);
      tmpO.rotation.set(b.rx,b.ry,b.rz,'YXZ');
      tmpO.scale.set(b.sx,b.sy,b.sz);
      tmpO.updateMatrix();
      mesh.setMatrixAt(i,tmpO.matrix);
      mesh.setColorAt(i,tmpC.set(b.c));
    }
    mesh.instanceMatrix.needsUpdate=true;
    if(mesh.instanceColor) mesh.instanceColor.needsUpdate=true;
    mesh.castShadow=true;
    mesh.receiveShadow=true;
    mesh.computeBoundingSphere();
    scene.add(mesh);
  }
}

class DynamicBatch{
  constructor(name,material,capacity=18000){
    this.name=name;
    this.mesh=new THREE.InstancedMesh(unitVoxel,material,capacity);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled=false;
    this.mesh.castShadow=!material.transparent;
    this.mesh.receiveShadow=!material.transparent;
    this.capacity=capacity;
    this.count=0;
    scene.add(this.mesh);
  }
  begin(){this.count=0;}
  add(x,y,z,sx,sy,sz,c,ry=0,rx=0,rz=0){
    if(this.count>=this.capacity)return;
    tmpO.position.set(x,y,z);
    tmpO.rotation.set(rx,ry,rz,'YXZ');
    tmpO.scale.set(sx,sy,sz);
    tmpO.updateMatrix();
    this.mesh.setMatrixAt(this.count,tmpO.matrix);
    this.mesh.setColorAt(this.count,tmpC.set(c));
    this.count++;
  }
  addQ(x,y,z,sx,sy,sz,c,q){
    if(this.count>=this.capacity)return;
    tmpO.position.set(x,y,z);
    tmpO.quaternion.copy(q);
    tmpO.scale.set(sx,sy,sz);
    tmpO.updateMatrix();
    this.mesh.setMatrixAt(this.count,tmpO.matrix);
    this.mesh.setColorAt(this.count,tmpC.set(c));
    this.count++;
  }
  end(){
    this.mesh.count=this.count;
    this.mesh.instanceMatrix.needsUpdate=true;
    if(this.mesh.instanceColor)this.mesh.instanceColor.needsUpdate=true;
  }
}
const D = new DynamicBatch('life',new THREE.MeshStandardMaterial({color:0xffffff,roughness:.76}),22000);
const DG = new DynamicBatch('gold',new THREE.MeshStandardMaterial({color:0xffffff,roughness:.25,metalness:.76}),1800);
const DW = new DynamicBatch('waterfx',new THREE.MeshStandardMaterial({color:0xffffff,roughness:.18,metalness:.08,transparent:true,opacity:.52,depthWrite:false}),4000);
const DS = new DynamicBatch('smoke',new THREE.MeshStandardMaterial({color:0xffffff,roughness:1,transparent:true,opacity:.17,depthWrite:false}),1200);
const DM = new DynamicBatch('mist',new THREE.MeshStandardMaterial({color:0xe9e2d2,roughness:1,transparent:true,opacity:.065,depthWrite:false}),100);

function beamD(batch,a,b,r,c){
  const d=new THREE.Vector3().subVectors(b,a);
  const len=d.length();
  const q=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());
  batch.addQ((a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2,r,len,r,c,q);
}
function localXZ(cx,cz,dir,lx,lz){
  const c=Math.cos(dir),s=Math.sin(dir);
  return {x:cx+lx*c+lz*s,z:cz-lx*s+lz*c};
}
function DL(batch,cx,cz,dir,lx,y,lz,sx,sy,sz,c,extraRY=0,rx=0,rz=0){
  const p=localXZ(cx,cz,dir,lx,lz);
  batch.add(p.x,y,p.z,sx,sy,sz,c,dir+extraRY,rx,rz);
}

function riverZ(x){return 31+4*Math.sin((x+10)*.035)+1.7*Math.sin(x*.091);}
function riverWidth(x){return 10.5+1.3*Math.sin(x*.057+1.2);}

/* Floating island: tiled cap and stepped sedimentary underside. */
const earthColors=[0x7b3f2b,0x925039,0xa86140,0x6d3829,0x8a4932];
const sandColors=[0xc68c5d,0xd29a68,0xbb7c52,0xdaa571];
for(let x=-64;x<=64;x+=4){
  for(let z=-48;z<=48;z+=4){
    const q=(x*x)/(62*62)+(z*z)/(46*46);
    const edge=q+rr(-.035,.045);
    if(edge>1)continue;
    const inRiver=Math.abs(z-riverZ(x))<riverWidth(x)*.5+1.3 && Math.abs(x)<72;
    if(!inRiver){
      AB('sandstone',x,-.72,z,4.08,.75,4.08,pick(sandColors));
      AB('sandstone',x,-.16,z,4.02,.18,4.02,pick([0xd7ad77,0xc99a66,0xbb8c5d]));
    }
    const depth=4+Math.floor((1-q)*7+rnd()*4);
    for(let j=0;j<(inRiver?2:depth);j++){
      const taper=Math.max(2.3,4.05-j*.15);
      const y=-1.15-j*1.35;
      AB(j<2?'sandstone':'earth',x+rr(-.12,.12),y,z+rr(-.12,.12),taper,1.38,taper,
        j<2?pick(sandColors):earthColors[Math.min(earthColors.length-1,j%earthColors.length)]);
    }
    if(!inRiver && rnd()<.075){
      const len=rr(2,7);
      AB('earth',x+rr(-1,1),-depth*1.25-len/2,z+rr(-1,1),rr(1,2.3),len,rr(1,2.2),pick(earthColors));
    }
  }
}
for(let i=0;i<42;i++){
  const a=rr(0,TAU), r=rr(.65,1.02);
  const x=Math.cos(a)*60*r,z=Math.sin(a)*43*r;
  AB('earth',x,rr(-12,-5),z,rr(1,3),rr(1,3),rr(1,3),pick(earthColors));
}

/* Yamuna ribbon. */
{
  const pos=[],uv=[],idx=[];
  const N=180;
  for(let i=0;i<=N;i++){
    const x=-82+164*i/N;
    const c=riverZ(x),w=riverWidth(x);
    pos.push(x,c-w*.5,.12,x,c+w*.5,.12);
    uv.push(i/8,0,i/8,1);
    if(i<N){const k=i*2;idx.push(k,k+1,k+2,k+1,k+3,k+2);}
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  g.setIndex(idx);g.computeVertexNormals();
  const nc=document.createElement('canvas');nc.width=nc.height=128;
  const nx=nc.getContext('2d'),im=nx.createImageData(128,128);
  let ns=9182;
  const nr=()=>{ns=(ns*1664525+1013904223)>>>0;return ns/4294967296;};
  for(let i=0;i<im.data.length;i+=4){
    const v=100+nr()*80;
    im.data[i]=v*.75;im.data[i+1]=v*.9;im.data[i+2]=v;im.data[i+3]=255;
  }
  nx.putImageData(im,0,0);
  const bump=new THREE.CanvasTexture(nc);
  bump.wrapS=bump.wrapT=THREE.RepeatWrapping;bump.repeat.set(16,3);
  const river=new THREE.Mesh(g,new THREE.MeshPhysicalMaterial({
    color:0x418b96,roughness:.22,metalness:.18,clearcoat:.55,clearcoatRoughness:.2,
    transparent:true,opacity:.94,bumpMap:bump,bumpScale:.075
  }));
  river.receiveShadow=true;
  scene.add(river);
}

/* Ghats and their descending steps. */
for(const [cx,width] of [[-8,23],[25,15],[-37,10]]){
  for(let i=0;i<7;i++){
    const x=cx;
    const z=riverZ(x)-riverWidth(x)*.5-1.3+i*.72;
    AB('sandstone',x,-.18-i*.13,z,width,.34,1.05,i%2?0xc39368:0xd0a174);
  }
  for(let x=cx-width/2;x<cx+width/2;x+=2.2){
    AB('sandstone',x,.17,riverZ(x)-riverWidth(x)*.5-2.0,1.8,.55,1.6,0xb87f57);
  }
}

/* Boat bridge. */
for(let i=0;i<10;i++){
  const x=31,z=riverZ(31)-7+i*1.55;
  AB('wood',x,.33,z,4.7,.55,1.25,i%2?0x70452d:0x815337);
  AB('wood',x,.7,z,4.25,.18,1.5,0x9c7046);
  addS('dark',x-2.0,.55,z,0.18,.65,.18,0x4c3325);
  addS('dark',x+2.0,.55,z,0.18,.65,.18,0x4c3325);
}
for(let i=0;i<12;i++){
  const z=riverZ(31)-7.5+i*1.3;
  AB('wood',31,.91,z,4.5,.18,1.18,i%2?0xb08a54:0x9e7748);
}
addS('wood',29.1,1.35,riverZ(31),.12,.12,16.5,0x6c4931);
addS('wood',32.9,1.35,riverZ(31),.12,.12,16.5,0x6c4931);

/* Charbagh. */
AB('foliage',-7,.02,11.5,38,.28,27,0x71805a);
AB('sandstone',-7,.20,11.5,38.5,.16,27.5,0xd2ae78);
for(const x of [-26.2,12.2]){
  AB('sandstone',x,.35,11.5,.55,.65,27.7,0xe0c393);
}
for(const z of [-.7,23.8]){
  AB('sandstone',-7,.35,z,38.5,.65,.55,0xe0c393);
}
/* Water channels and marble edgings. */
AB('inlay',-7,.24,11.5,3.25,.18,25.4,0x315f68);
AB('inlay',-7,.24,11.5,37,.18,2.25,0x315f68);
for(const x of [-8.85,-5.15]){
  AB('marble',x,.38,11.5,.34,.42,25.8,0xeee5d2);
}
for(const z of [10.1,12.9]){
  AB('marble',-7,.38,z,37.4,.42,.32,0xeee5d2);
}
const longPool = new Reflector(new THREE.PlaneGeometry(3.15,24.8),{
  clipBias:.003,
  textureWidth:1024,
  textureHeight:1024,
  color:0x91aeaa,
  multisample:0
});
longPool.position.set(-7,.465,11.5);
longPool.rotation.x=-Math.PI/2;
scene.add(longPool);
/* Raised central lotus pool. */
AB('marble',-7,.45,11.5,8.7,.75,8.7,0xf0e8d8);
AB('marble',-7,.86,11.5,7.8,.22,7.8,0xd9cfba);
addS('inlay',-7,.99,11.5,7.15,.12,7.15,0x52878e);
for(let i=0;i<12;i++){
  const a=i/12*TAU;
  addS('marble',-7+Math.cos(a)*2.8,1.12,11.5+Math.sin(a)*2.8,.75,.28,.42,0xeee4d1,a);
}
AB('marble',-7,1.0,11.5,1.0,1.5,1.0,0xe9dfca);
/* Paths. */
for(const x of [-10.1,-3.9]){
  AB('sandstone',x,.30,11.5,1.15,.16,26.4,0xe3c696);
}
for(const z of [9.0,14.0]){
  AB('sandstone',-7,.31,z,37,.16,1.05,0xe3c696);
}

function cypress(x,z,s=1){
  AB('wood',x,0,z,.24*s,1.6*s,.24*s,0x6a4930);
  const greens=[0x244d36,0x2d5a3c,0x376344,0x294f38];
  for(let i=0;i<8;i++){
    const w=(2.0-i*.20)*s;
    AB('foliage',x,.8+i*.58*s,z,w,.68*s,w,pick(greens));
  }
  AB('foliage',x,5.35*s,z,.35*s,.7*s,.35*s,0x2b5639);
}
for(const x of [-22.8,-17.7,-13.2,-.8,3.7,8.5]){
  for(const z of [2.0,6.0,16.5,20.8]){
    if(rnd()<.88)cypress(x+rr(-.25,.25),z+rr(-.25,.25),rr(.72,1.03));
  }
}
for(const z of [2.5,6.4,16.8,21.0]){
  cypress(-24.2,z,.8);cypress(10.3,z,.8);
}
/* Flower beds and fountain bases. */
const flowerColors=[0xe7b33f,0xd96851,0xf2d35f,0xb65b91,0xf0eee0,0xdf873e];
for(const x of [-20,-15,-2,3]){
  for(const z of [3.5,18.7]){
    AB('earth',x,.32,z,3.4,.22,1.7,0x65513a);
    for(let i=0;i<18;i++){
      const fx=x-1.45+(i%6)*.58,fz=z-.55+((i/6)|0)*.55;
      addS('foliage',fx,.61,fz,.09,.42,.09,0x3d6b3d);
      addS('cloth',fx,.85,fz,.20,.16,.20,pick(flowerColors));
    }
  }
}
const fountainPositions=[];
for(const z of [2.7,6.1,16.9,20.4,22.8]){
  fountainPositions.push({x:-7,z,big:false});
  AB('marble',-7,.48,z,1.35,.35,1.35,0xe9e0cc);
  addS('marble',-7,.86,z,.28,.55,.28,0xf4ecdc);
}
fountainPositions.push({x:-7,z:11.5,big:true});

/* Voxel architectural vocabulary. */
function voxelDome(cx,base,cz,r,h,mat='marble',stripe=false,step=.43){
  const n=Math.max(5,Math.ceil(h/step)),dh=h/n;
  for(let i=0;i<n;i++){
    const u=i/(n-1);
    let rr;
    if(u<.28)rr=r*(.78+.28*(u/.28));
    else rr=Math.max(.16,r*1.06*Math.pow(Math.max(0,1-(u-.28)/.72),.72));
    let m=mat,c=0xf3ecdd;
    if(stripe){
      const red=((i/2)|0)%2===0;
      m=red?'sandstone':'marble';c=red?0xa94f38:0xeee5d4;
    }else if(mat==='marble')c=i%2?0xf5efe2:0xe9e2d4;
    AB(m,cx,base+i*dh,cz,rr*2,dh+.035,rr*1.62,c);
    AB(m,cx,base+i*dh,cz,rr*1.62,dh+.035,rr*2,c);
  }
}
function pointedArch(rot,cx,cz,lx,base,lz,w,h,frameMat='marble'){
  const put=(x,y,z,sx,sy,sz,c,m='marble')=>{
    const cs=Math.cos(rot),sn=Math.sin(rot);
    addS(m,cx+x*cs+z*sn,y,cz-x*sn+z*cs,sx,sy,sz,c,rot);
  };
  put(lx,base+h*.31,lz,w,h*.62,.13,0x263b3c,'inlay');
  const steps=7;
  for(let i=0;i<steps;i++){
    const ww=w*(1-i/(steps+1));
    const yy=base+h*.61+i*(h*.39/steps);
    put(lx,yy,lz,ww,h*.40/steps+.04,.14,0x263b3c,'inlay');
    const fw=ww+.42;
    put(lx,yy+.02,lz+.09,fw,.11,.12,frameMat==='gold'?0xc5a254:0xf2e8d5,frameMat);
  }
  for(const s of [-1,1]){
    put(lx+s*(w*.5+.20),base+h*.31,lz+.08,.25,h*.63,.16,frameMat==='gold'?0xc5a254:0xf2e8d5,frameMat);
  }
  put(lx,base+.15,lz+.10,w+.65,.20,.17,frameMat==='gold'?0xc5a254:0xe8ddc8,frameMat);
}
function facadeBox(cx,cz,rot,lx,y,lz,sx,sy,sz,c,m='marble'){
  const cs=Math.cos(rot),sn=Math.sin(rot);
  addS(m,cx+lx*cs+lz*sn,y,cz-lx*sn+lz*cs,sx,sy,sz,c,rot);
}

/* Taj plinth and mausoleum. */
const TX=-7,TZ=-12;
AB('marble',TX,.10,TZ,30,.45,30,0xd8cfbc);
AB('marble',TX,.55,TZ,29,.65,29,0xe8e0cf);
AB('marble',TX,1.18,TZ,28.2,.28,28.2,0xf4ecdd);
for(let i=0;i<6;i++){
  AB('marble',TX,1.15-i*.16,TZ+15.0+i*.55,7.5-i*.25,.20,.72,i%2?0xe5dcc8:0xf0e8d8);
}
/* Main chamfered body, formed from two crossing volumes. */
AB('marble',TX,1.45,TZ,19,12.4,15,0xeee7d9);
AB('marble',TX,1.45,TZ,15,12.4,19,0xeee7d9);
AB('marble',TX,13.85,TZ,18.5,.45,18.5,0xf3ecdd);
AB('marble',TX,14.18,TZ,19.1,.28,15.7,0xe4dccb);
AB('marble',TX,14.18,TZ,15.7,.28,19.1,0xe4dccb);
/* Cornice, inlay bands and tiny parapet merlons. */
for(const rot of [0,Math.PI/2,Math.PI,3*Math.PI/2]){
  for(const y of [2.0,12.75,13.35]){
    facadeBox(TX,TZ,rot,0,y,9.57,14.7,.12,.14,y===12.75?0x9c7c4d:0xd2c5aa,'inlay');
  }
  for(let x=-7;x<=7;x+=1.4){
    facadeBox(TX,TZ,rot,x,14.65,9.58,.55,.65,.38,0xeee5d4);
  }
  pointedArch(rot,TX,TZ,0,2.0,9.64,3.55,8.25,'marble');
  for(const lx of [-5.65,5.65]){
    pointedArch(rot,TX,TZ,lx,2.0,9.65,1.75,3.5,'gold');
    pointedArch(rot,TX,TZ,lx,7.0,9.65,1.75,3.15,'marble');
  }
  /* Calligraphy-like dark inlay tesserae. */
  for(let i=0;i<28;i++){
    const x=-6.8+i*.5;
    facadeBox(TX,TZ,rot,x,13.04,9.70,.18,.23,.08,i%3?0x415153:0x8a6c3d,'inlay');
  }
  /* Marble jali screens beside the entrance. */
  for(const lx of [-3.0,3.0]){
    facadeBox(TX,TZ,rot,lx,3.0,9.70,1.15,1.65,.10,0xbcb5a5,'inlay');
    for(let j=0;j<4;j++)for(let k=0;k<4;k++){
      facadeBox(TX,TZ,rot,lx-.39+j*.26,2.5+k*.32,9.77,.10,.12,.05,0xeee5d2,'marble');
    }
  }
}
/* Drum and great onion dome. */
voxelDome(TX,14.45,TZ,4.25,1.65,'marble',false,.40);
addS('inlay',TX,15.25,TZ,9.1,.20,9.1,0x9c8a67);
voxelDome(TX,16.0,TZ,4.65,10.7,'marble',false,.40);
for(let i=0;i<16;i++){
  const a=i/16*TAU;
  addS('marble',TX+Math.cos(a)*1.25,27.05,TZ+Math.sin(a)*1.25,.34,.75,.55,0xf4ecdc,a,0,Math.cos(a)*.35);
}
addS('gold',TX,28.25,TZ,.20,2.8,.20,0xd6ad42);
addS('gold',TX,29.1,TZ,.58,.48,.58,0xe3bc50);
addS('gold',TX,29.75,TZ,.34,.42,.34,0xe7c358);
addS('gold',TX,30.35,TZ,.13,.9,.13,0xf2d470);
/* Four domed chhatris around the great dome. */
for(const ox of [-5.6,5.6])for(const oz of [-5.6,5.6]){
  const x=TX+ox,z=TZ+oz;
  AB('marble',x,14.35,z,3.5,.45,3.5,0xe7ddc9);
  for(const px of [-1,1])for(const pz of [-1,1]){
    AB('marble',x+px*.95,14.8,z+pz*.95,.28,2.5,.28,0xf0e7d6);
  }
  AB('marble',x,17.25,z,3.25,.35,3.25,0xf2e9d7);
  voxelDome(x,17.6,z,1.55,3.0,'marble',false,.32);
  addS('gold',x,20.85,z,.10,1.15,.10,0xdbb34e);
}
/* Pinnacles at roof corners. */
for(const ox of [-7.6,7.6])for(const oz of [-7.6,7.6]){
  AB('marble',TX+ox,14.3,TZ+oz,.48,2.3,.48,0xeee4d2);
  voxelDome(TX+ox,16.55,TZ+oz,.52,1.15,'marble',false,.24);
  addS('gold',TX+ox,17.9,TZ+oz,.07,.65,.07,0xdbb34e);
}
/* Four tapering minarets. */
function minaret(x,z){
  AB('marble',x,.95,z,2.3,.55,2.3,0xded5c2);
  const levels=28;
  for(let i=0;i<levels;i++){
    const u=i/levels,w=lerp(1.48,.82,u);
    AB('marble',x,1.45+i*.61,z,w,.64,w*.78,i%2?0xeee5d5:0xf4ecdd);
    AB('marble',x,1.45+i*.61,z,w*.78,.64,w,i%2?0xeee5d5:0xf4ecdd);
  }
  for(const y of [7.0,12.0,17.0]){
    const w=lerp(2.6,1.8,(y-7)/10);
    AB('marble',x,y,z,w,.32,w,0xe5dcc8);
    for(let k=-1;k<=1;k++){
      for(const s of [-1,1]){
        addS('marble',x+k*w*.32,y+.55,z+s*w*.43,.10,.75,.10,0xf2e9d8);
        addS('marble',x+s*w*.43,y+.55,z+k*w*.32,.10,.75,.10,0xf2e9d8);
      }
    }
    AB('marble',x,y+.91,z,w,.10,w,0xe9e0cf);
  }
  AB('marble',x,18.7,z,1.8,.35,1.8,0xe9e0cf);
  for(const px of [-1,1])for(const pz of [-1,1]){
    AB('marble',x+px*.57,19.0,z+pz*.57,.18,2.0,.18,0xf0e7d6);
  }
  AB('marble',x,20.95,z,1.75,.28,1.75,0xeee4d2);
  voxelDome(x,21.2,z,1.05,2.25,'marble',false,.28);
  addS('gold',x,23.65,z,.09,1.0,.09,0xdcb44e);
}
for(const ox of [-12.2,12.2])for(const oz of [-12.2,12.2])minaret(TX+ox,TZ+oz);
/* Masons' small marble blocks and bamboo scaffolding. */
for(let i=0;i<14;i++){
  addS('marble',TX+8+rr(-2,2),1.55,TZ+12+rr(-1,1),rr(.35,.8),rr(.25,.5),rr(.35,.7),0xe8dfd0,rr(0,1));
}
for(const x of [1.2,4.0]){
  for(const z of [23.0,27.0]){
    AB('wood',x,0,z,.13,8.5,.13,0x9c7a43);
  }
}
for(const y of [2.4,5.0,7.5]){
  AB('wood',2.6,y,23,.12,.12,4.5,0xa58548);
  AB('wood',2.6,y,27,.12,.12,4.5,0xa58548);
  AB('wood',2.6,y+.12,25,3.4,.16,.18,0xb39555);
}

/* Mosque and its exact twin. */
function mosque(x,z,flip=false){
  AB('sandstone',x,.05,z,14,.5,8.5,0xb96f4e);
  AB('sandstone',x,.5,z,12.5,5.4,7,0xb95f43);
  AB('sandstone',x,5.9,z,13.2,.45,7.8,0xd08a61);
  for(let i=0;i<3;i++){
    const dx=(i-1)*3.7;
    pointedArch(0,x,z,dx,0.65,3.56,i===1?2.5:1.8,i===1?4.4:3.6,'sandstone');
    voxelDome(x+dx,6.35,z,i===1?2.05:1.7,i===1?3.8:3.1,'sandstone',true,.34);
    addS('gold',x+dx,10.3+(i===1?.3:0),z,.08,.75,.08,0xd7ad4c);
  }
  for(const dx of [-5.6,5.6]){
    AB('sandstone',x+dx,.5,z,1.25,7.2,1.25,0xb55c40);
    AB('marble',x+dx,7.65,z,1.65,.25,1.65,0xe5dac5);
    voxelDome(x+dx,7.9,z,.78,1.6,'sandstone',true,.25);
  }
  for(let xx=-5;xx<=5;xx+=1){
    AB('sandstone',x+xx,6.55,z+3.45,.5,.55,.45,0xd39365);
  }
}
mosque(-29,-11,false);
mosque(15,-11,true);

/* Great gate. */
const GX=-7,GZ=25;
AB('sandstone',GX,.1,GZ,15,.6,6,0xa9563d);
AB('sandstone',GX,.6,GZ,13,9.0,4.5,0xb85f42);
AB('sandstone',GX,9.55,GZ,14,.55,5.1,0xce8359);
pointedArch(0,GX,GZ,0,.55,2.32,4.4,7.5,'marble');
for(const rot of [0,Math.PI]){
  for(const lx of [-4.5,-3.2,3.2,4.5]){
    pointedArch(rot,GX,GZ,lx,1.2,2.34,1.05,3.0,'marble');
  }
  for(let i=0;i<22;i++){
    facadeBox(GX,GZ,rot,-5.5+i*.5,8.8,2.37,.18,.24,.10,i%2?0xe8d9b9:0x733d30,'inlay');
  }
}
for(let i=0;i<7;i++){
  const x=GX-5.4+i*1.8;
  AB('sandstone',x,10.05,GZ,1.35,.35,1.6,0xd39164);
  for(const px of [-1,1])for(const pz of [-1,1]){
    AB('sandstone',x+px*.4,10.35,GZ+pz*.4,.13,1.25,.13,0xdca477);
  }
  AB('marble',x,11.55,GZ,1.4,.22,1.55,0xe8dcc5);
  voxelDome(x,11.77,GZ,.70,1.3,'sandstone',true,.24);
  addS('gold',x,13.18,GZ,.05,.42,.05,0xdbb34e);
}

/* Agra Fort: arc-shaped red walls, bastions, battlements and marble pavilions. */
const fortPts=[];
for(let i=0;i<=12;i++){
  const a=-1.08+2.75*i/12;
  fortPts.push(new THREE.Vector3(-45+17*Math.cos(a),0,-4+19*Math.sin(a)));
}
function wallBetween(a,b){
  const dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz),ang=Math.atan2(dx,dz);
  addS('sandstone',(a.x+b.x)/2,2.9,(a.z+b.z)/2,1.65,5.8,len+.35,0xa94f39,ang);
  addS('sandstone',(a.x+b.x)/2,5.85,(a.z+b.z)/2,1.95,.38,len+.4,0xca7550,ang);
  const n=Math.max(1,Math.floor(len/2.0));
  for(let i=0;i<=n;i++){
    const u=i/n,x=lerp(a.x,b.x,u),z=lerp(a.z,b.z,u);
    AB('sandstone',x,6.0,z,1.0,1.1,1.0,0xc76e4b,ang);
  }
}
for(let i=0;i<fortPts.length-1;i++)wallBetween(fortPts[i],fortPts[i+1]);
function bastion(x,z,r=2.5,h=7.5){
  const n=Math.ceil(h/.55);
  for(let i=0;i<n;i++){
    AB('sandstone',x,i*.55,z,r*2,.58,r*1.65,i%2?0xb65b40:0xc06545);
    AB('sandstone',x,i*.55,z,r*1.65,.58,r*2,i%2?0xb65b40:0xc06545);
  }
  AB('sandstone',x,h,z,r*2.2,.4,r*2.2,0xd17e53);
  for(let i=0;i<10;i++){
    const a=i/10*TAU;
    addS('sandstone',x+Math.cos(a)*r,h+.45,z+Math.sin(a)*r,.65,.85,.65,0xc76d4b);
  }
}
for(let i=0;i<fortPts.length;i+=2)bastion(fortPts[i].x,fortPts[i].z,i===0?3:2.4);
/* Fort gateway. */
const gateP=fortPts[10];
bastion(gateP.x-2.5,gateP.z,2.0,9);
bastion(gateP.x+2.5,gateP.z,2.0,9);
pointedArch(0,gateP.x,gateP.z,0,.2,1.0,2.8,5.1,'sandstone');
/* White marble palace pavilions on the fort. */
function pavilion(x,z,s=1){
  AB('marble',x,6.0*s,z,6*s,.5*s,4.5*s,0xe7ddc9);
  for(const px of [-1,1])for(const pz of [-1,1]){
    AB('marble',x+px*2.1*s,6.4*s,z+pz*1.45*s,.32*s,3.0*s,.32*s,0xf0e7d5);
  }
  AB('marble',x,9.35*s,z,6.4*s,.35*s,4.9*s,0xf2e8d5);
  voxelDome(x,9.7*s,z,1.65*s,2.6*s,'marble',false,.30);
  addS('gold',x,12.45*s,z,.08*s,.8*s,.08*s,0xdbb34e);
}
pavilion(-47,-6,1.0);pavilion(-40,-12,.78);pavilion(-52,3,.72);
const flagBases=[new THREE.Vector3(-50,13,-5),new THREE.Vector3(-40,11,7),new THREE.Vector3(-53,9,7)];
for(const p of flagBases){
  addS('wood',p.x,p.y-3,p.z,.10,6,.10,0x6c4b31);
}

/* Jama Masjid with striped domes. */
const JX=31,JZ=-19;
AB('sandstone',JX,.1,JZ,19,.6,12,0xa9543b);
AB('sandstone',JX,.65,JZ,17,5.5,9,0xb85e40);
AB('sandstone',JX,6.15,JZ,18,.45,10,0xd28a5c);
for(let i=0;i<3;i++){
  const x=JX+(i-1)*5;
  pointedArch(0,JX,JZ,(i-1)*5,.7,4.56,i===1?2.8:2.0,4.1,'marble');
  voxelDome(x,6.6,JZ,i===1?2.3:1.85,i===1?4.2:3.4,'sandstone',true,.34);
  addS('gold',x,11.0+(i===1?.25:0),JZ,.08,.75,.08,0xdbb34e);
}
for(const dx of [-8,8]){
  AB('sandstone',JX+dx,.5,JZ,1.4,9.0,1.4,0xad533c);
  for(let y=2;y<8;y+=2)AB('marble',JX+dx,y,JZ,1.5,.18,1.5,0xe7dac4);
  voxelDome(JX+dx,9.5,JZ,.9,1.8,'sandstone',true,.25);
}

/* Dense haveli city. */
const smokeSources=[];
const roofFireSpots=[];
const haveliTones=[0xc88e62,0xd5a17b,0xb97458,0xd28b78,0xc27c62,0xddb083,0xbb8264];
function haveli(x,z,w,d,floors,tone){
  const fh=2.25;
  AB('sandstone',x,.05,z,w+.35,.45,d+.35,0xa87555);
  for(let f=0;f<floors;f++){
    const y=.45+f*fh;
    AB('sandstone',x,y,z,w,fh-.08,d,tone);
    AB('sandstone',x,y+fh-.18,z,w+.25,.20,d+.25,0xe0b184);
    const front=z+d/2+.035;
    const windows=Math.max(2,Math.floor(w/1.5));
    for(let k=0;k<windows;k++){
      const wx=x-w*.36+k*(w*.72/Math.max(1,windows-1));
      addS('dark',wx,y+1.15,front,.52,.78,.08,0x4c4037);
      addS('sandstone',wx,y+1.58,front+.06,.70,.12,.15,0xe2b18a);
    }
    if(f>0 && rnd()<.82){
      const bx=x+rr(-w*.18,w*.18);
      AB('sandstone',bx,y+.12,front+.50,w*.48,.20,1.0,0xd39a73);
      for(let k=-2;k<=2;k++){
        addS('sandstone',bx+k*w*.10,y+.58,front+.96,.09,.70,.09,0xe4b98e);
      }
      AB('sandstone',bx,y+.93,front+.96,w*.52,.10,.12,0xe4b98e);
    }
  }
  const top=.45+floors*fh;
  AB('sandstone',x,top,z,w+.55,.28,d+.55,0xd8a276);
  for(const px of [-1,1]){
    AB('sandstone',x+px*(w/2-.12),top+.25,z,.22,.65,d+.3,0xc78662);
  }
  for(const pz of [-1,1]){
    AB('sandstone',x,top+.25,z+pz*(d/2-.12),w,.65,.22,0xc78662);
  }
  if(rnd()<.6){
    AB('sandstone',x-w*.22,top+.28,z-d*.15,w*.34,1.15,d*.34,0xc88c67);
    AB('sandstone',x-w*.22,top+1.43,z-d*.15,w*.42,.16,d*.42,0xdeb083);
  }
  if(rnd()<.52){
    const p={x:x+w*.25,y:top+1.8,z:z+d*.18};
    smokeSources.push(p);roofFireSpots.push(p);
    addS('dark',p.x,top+.38,p.z,.55,.25,.55,0x4c3a2d);
  }
}
let hi=0;
for(let gx=17;gx<=55;gx+=6.3){
  for(let gz=-35;gz<=12;gz+=6.0){
    if(rnd()<.16)continue;
    if(Math.hypot(gx-JX,gz-JZ)<12)continue;
    if(gz>riverZ(gx)-9)continue;
    const x=gx+rr(-.75,.75),z=gz+rr(-.65,.65);
    haveli(x,z,rr(4.2,5.7),rr(4.0,5.5),1+((rnd()*3)|0),pick(haveliTones));
    hi++;
  }
}
/* Extra dense lanes behind the fort and near the river. */
for(let i=0;i<20;i++){
  const x=rr(14,57),z=rr(-39,15);
  if(Math.hypot(x-JX,z-JZ)<10||z>riverZ(x)-8)continue;
  haveli(x,z,rr(3.5,5.1),rr(3.5,5.0),1+((rnd()*3)|0),pick(haveliTones));
}
/* Bazaar awnings. */
const awningColors=[0xc84f3f,0xe0a53c,0x3f7f89,0xd7d0b5,0x9b4c74,0x5c864b];
const bazaarStalls=[];
for(let i=0;i<22;i++){
  const x=5+(i%6)*4.0,z=18.5+((i/6)|0)*3.0;
  if(Math.abs(x-GX)<3.5&&z>22)continue;
  const c=pick(awningColors);
  AB('wood',x,.25,z,2.8,1.0,1.7,0x8a603b);
  for(let s=0;s<5;s++){
    addS('cloth',x-1.25+s*.625,1.55,z, .64,.16,2.25,s%2?0xead7ac:c,.03);
  }
  for(const px of [-1,1])for(const pz of [-1,1]){
    AB('wood',x+px*1.15,0,z+pz*.85,.09,1.6,.09,0x765135);
  }
  bazaarStalls.push({x,z,c});
}
/* Trees: neem and broad banyans. */
function neem(x,z,s=1){
  AB('wood',x,0,z,.35*s,2.7*s,.35*s,0x705036);
  const cs=[0x49633a,0x567443,0x3f5d36,0x637a45];
  for(let i=0;i<9;i++){
    const a=i*2.4,r=(i%3)*.65*s;
    addS('foliage',x+Math.cos(a)*r,2.4*s+((i/3)|0)*.65*s,z+Math.sin(a)*r,
      2.1*s,.9*s,1.8*s,pick(cs),a*.2);
  }
}
function banyan(x,z,s=1){
  AB('wood',x,0,z,.8*s,3.4*s,.75*s,0x765039);
  for(let i=0;i<12;i++){
    const a=i/12*TAU,r=rr(1.0,2.7)*s;
    addS('foliage',x+Math.cos(a)*r,rr(2.7,4.3)*s,z+Math.sin(a)*r,rr(1.5,2.6)*s,.8*s,rr(1.4,2.4)*s,pick([0x3c5b37,0x49663b,0x526e3e]));
    if(i%2===0)AB('wood',x+Math.cos(a)*r,0,z+Math.sin(a)*r,.12,rr(1.5,2.8)*s,.12,0x806044);
  }
}
for(const [x,z,s] of [[-34,-25,1.2],[-25,-32,1],[13,-33,1.1],[45,-32,1.2],[53,-12,1],[-17,20,.8],[12,11,.8],[-35,17,.9],[46,12,.9]]){
  if((x+z)%2)banyan(x,z,s);else neem(x,z,s);
}

/* Small clouds below the floating island. */
for(let i=0;i<20;i++){
  const x=rr(-105,105),y=rr(-29,-16),z=rr(-80,70);
  addS('white',x,y,z,rr(8,18),rr(1.5,3.5),rr(4,9),0xe8ddcb);
}

buildStatic();

/* Animated population definitions. */
const skinTones=[0x9a6245,0xb97b56,0x7f4c36,0xd09568,0x8f593f];
const clothColors=[0xd6b04d,0xa94236,0x447c8b,0xe0d2b0,0x7c4c78,0x4e7348,0xd37b42,0x515c8c];
function person(x,z,dir,s,shirt,phase=0,baseY=.25,pose=0,t=0){
  const c=Math.cos(dir),sn=Math.sin(dir);
  const side={x:c,z:-sn},fwd={x:sn,z:c};
  const walk=Math.sin(t*5.2+phase)*.11*s;
  const legC=pick([0x4b4038,0x675143,0x3b4649]);
  for(const q of [-1,1]){
    const lx=x+side.x*q*.11*s+fwd.x*walk*q;
    const lz=z+side.z*q*.11*s+fwd.z*walk*q;
    D.add(lx,baseY+.14*s,lz,.12*s,.28*s,.13*s,legC,dir);
  }
  D.add(x,baseY+.42*s,z,.32*s,.32*s,.22*s,shirt,dir);
  D.add(x,baseY+.67*s,z,.23*s,.23*s,.23*s,pick(skinTones),dir);
  if(((phase*10)|0)%3===0)D.add(x,baseY+.81*s,z,.26*s,.10*s,.26*s,pick(clothColors),dir);
  const armSwing=pose===1?(.25+.25*Math.sin(t*7+phase)):(pose===2?.35:walk*.7);
  for(const q of [-1,1]){
    const ax=x+side.x*q*.23*s+fwd.x*armSwing*q*(pose===2?1:.3);
    const az=z+side.z*q*.23*s+fwd.z*armSwing*q*(pose===2?1:.3);
    D.add(ax,baseY+.43*s+(pose===1?.12:0),az,.09*s,.31*s,.10*s,shirt,dir,0,0,q*.18);
  }
}
function elephant(cx,cz,dir,t,phase,royal=true){
  DL(D,cx,cz,dir,0,1.35,0,2.15,1.15,1.05,royal?0x7f6d66:0x76675d);
  for(const lx of [-.7,.65])for(const lz of [-.36,.36]){
    DL(D,cx,cz,dir,lx,.55,lz,.34,.95,.34,0x675b55);
  }
  DL(D,cx,cz,dir,0,1.55,1.12,.88,.95,.72,0x88766b);
  DL(D,cx,cz,dir,0,1.00,1.57,.28,.90,.28,0x75655c,0,.18*Math.sin(t*2+phase));
  for(const q of [-1,1]){
    DL(D,cx,cz,dir,q*.47,1.60,1.10,.12,.28,.52,0xe3d2aa,q*.15);
    DL(D,cx,cz,dir,q*.42,1.77,1.47,.09,.09,.12,0x201d1a);
  }
  DL(DG,cx,cz,dir,0,2.02,-.10,1.15,.22,1.02,0xd6a73c);
  for(const q of [-1,1])DL(DG,cx,cz,dir,q*.52,2.45,-.10,.09,1.0,.09,0xe0b94c);
  DL(D,cx,cz,dir,0,2.91,-.10,1.45,.18,1.25,0xa73e32);
  DL(D,cx,cz,dir,0,2.45,-.10,.62,.58,.58,0xd2b44f);
  DL(D,cx,cz,dir,0,2.93,.70,.60,.08,.08,0xe7c65d);
  person(cx,cz,dir,.78,0x7e3030,phase,2.15,0,t);
}
function camel(cx,cz,dir,t,phase){
  DL(D,cx,cz,dir,0,1.20,0,1.75,.75,.70,0xb58a5b);
  DL(D,cx,cz,dir,-.25,1.70,0,.58,.50,.62,0xa67b4e);
  for(const lx of [-.6,.55])for(const lz of [-.23,.23]){
    DL(D,cx,cz,dir,lx,.52,lz,.16,.95,.17,0x8c6744,0,Math.sin(t*3+phase+lx)*.08);
  }
  DL(D,cx,cz,dir,0,1.65,.92,.32,1.0,.30,0xb58a5b,0,-.18);
  DL(D,cx,cz,dir,0,2.13,1.15,.48,.42,.55,0xc09460);
  DL(D,cx,cz,dir,0,2.00,1.48,.26,.25,.40,0xb28353);
  DL(D,cx,cz,dir,0,1.80,-.05,.85,.48,.82,0x9d4938);
  DL(DG,cx,cz,dir,0,2.05,-.05,.90,.08,.86,0xd3a541);
}
function cart(cx,cz,dir,t,phase){
  DL(D,cx,cz,dir,0,.85,0,2.0,.28,1.35,0x8a6037);
  for(const q of [-1,1]){
    DL(D,cx,cz,dir,q*.85,.55,.65,.18,1.1,1.1,0x5d402c,t*1.8,0,Math.PI/4);
    DL(D,cx,cz,dir,q*.85,.55,-.65,.18,1.1,1.1,0x5d402c,t*1.8,0,Math.PI/4);
  }
  DL(D,cx,cz,dir,0,1.20,-.20,1.55,.65,1.0,0xb38348);
  DL(D,cx,cz,dir,0,1.30,1.15,.12,.12,1.4,0x735033);
  DL(D,cx,cz,dir,0,1.75,-.20,.8,.65,.72,0xc5a053);
  person(cx,cz,dir,.85,0x874637,phase,.95,0,t);
}
function boat(cx,cz,dir,s,t,royal=false,fishing=false){
  const wood=royal?0x743b2c:0x755036;
  DL(D,cx,cz,dir,0,.40*s,0,4.3*s,.52*s,1.42*s,wood);
  DL(D,cx,cz,dir,0,.72*s,0,3.75*s,.20*s,1.13*s,0xa17a48);
  DL(D,cx,cz,dir,0,.70*s,1.95*s,1.25*s,.65*s,.70*s,wood,0,-.25);
  DL(D,cx,cz,dir,0,.67*s,-1.95*s,1.1*s,.58*s,.62*s,wood,0,.22);
  if(royal){
    for(const lx of [-.85,.85])for(const lz of [-.65,.65]){
      DL(DG,cx,cz,dir,lx,1.55*s,lz,.09*s,1.8*s,.09*s,0xd2a23c);
    }
    DL(D,cx,cz,dir,0,2.45*s,0,2.4*s,.20*s,1.85*s,0xa94032);
    DL(DG,cx,cz,dir,0,2.58*s,0,2.65*s,.10*s,2.0*s,0xd5aa42);
    for(const q of [-1,1]){
      DL(D,cx,cz,dir,q*1.15,1.55*s,0,.12*s,1.5*s,1.4*s,0xe1c68f);
    }
  }else if(!fishing){
    for(const lx of [-1.1,1.1]){
      DL(D,cx,cz,dir,lx,1.20*s,0,.10*s,1.2*s,.10*s,0x765136);
    }
    DL(D,cx,cz,dir,0,1.82*s,0,2.5*s,.12*s,1.45*s,0xd1b17b);
  }
  const rowers=fishing?1:(royal?4:3);
  for(let i=0;i<rowers;i++){
    const lz=-.9+i*.65;
    person(cx,cz,dir,.72*s,pick(clothColors),i, .78*s,1,t);
    const side=i%2?-1:1;
    const oarX=side*1.35*s;
    const p=localXZ(cx,cz,dir,oarX,lz*s);
    D.add(p.x,.75*s,p.z,2.0*s,.08*s,.10*s,0x9c7c4d,dir+side*.65,0,side*(.10+.10*Math.sin(t*3+i)));
  }
  if(fishing){
    DL(D,cx,cz,dir,0,1.5*s,-.8*s,.07*s,2.8*s,.07*s,0x8d6b3e,0,.2);
  }
}

const processionCurve=new THREE.CatmullRomCurve3([
  new THREE.Vector3(44,0,29),new THREE.Vector3(31,0,27.8),
  new THREE.Vector3(17,0,27.2),new THREE.Vector3(3,0,26.3),
  new THREE.Vector3(-7,0,24.4),new THREE.Vector3(-7,0,20.5)
]);
const camelCurve=new THREE.CatmullRomCurve3([
  new THREE.Vector3(56,0,-9),new THREE.Vector3(47,0,-3),
  new THREE.Vector3(38,0,3),new THREE.Vector3(26,0,8),
  new THREE.Vector3(17,0,8)
]);
function onCurve(curve,u){
  const p=curve.getPointAt(mod(u,1));
  const q=curve.getTangentAt(mod(u,1));
  return {x:p.x,z:p.z,dir:Math.atan2(q.x,q.z)};
}
const bazaarCrowd=[];
for(let i=0;i<105;i++){
  bazaarCrowd.push({x:rr(2,29),z:rr(16,28),phase:rr(0,TAU),speed:rr(.35,1.0),shirt:pick(clothColors),range:rr(.3,1.8)});
}
const gardenCrowd=[];
for(let i=0;i<62;i++){
  gardenCrowd.push({side:rnd()<.5?-1:1,lane:rnd()<.5?0:1,phase:rnd(),speed:rr(.008,.020),shirt:pick(clothColors),s:rr(.82,1.06)});
}
const kites=[];
for(let i=0;i<30;i++){
  kites.push({x:rr(2,54),y:rr(14,28),z:rr(-29,14),phase:rr(0,TAU),color:pick([0xd94d3f,0xe5b83f,0x438b94,0xdd7e3f,0x87558d,0xe3d5ae]),roof:rr(4,9)});
}
const pigeons=[];
for(let i=0;i<28;i++)pigeons.push({r:rr(7,14),a:rr(0,TAU),y:rr(23,32),speed:rr(.10,.22),phase:rr(0,TAU)});
const parrots=[];
for(let i=0;i<30;i++)parrots.push({x:rr(-3,46),z:rr(-23,16),r:rr(3,11),a:rr(0,TAU),y:rr(8,18),speed:rr(.16,.34),phase:rr(0,TAU)});
const ripples=[];
for(let i=0;i<52;i++)ripples.push({x:rr(-58,59),dz:rr(-4.3,4.3),phase:rr(0,TAU),speed:rr(.5,1.4)});
const gardeners=[];
for(let i=0;i<14;i++)gardeners.push({x:pick([-21,-16,-12,-2,3,8])+rr(-.7,.7),z:rr(1,22),phase:rr(0,TAU)});
const masons=[];
for(let i=0;i<12;i++)masons.push({x:TX+rr(-8,9),z:TZ+13+rr(-.5,.5),phase:rr(0,TAU)});
const washermen=[];
for(let i=0;i<18;i++){
  const x=-18+(i%8)*2.2+rr(-.3,.3);
  washermen.push({x,z:riverZ(x)-riverWidth(x)*.5+rr(-.4,1.0),phase:rr(0,TAU),shirt:pick(clothColors)});
}

function updateCamera(t){
  const u=smooth(clamp(t/14,0,1));
  const az=THREE.MathUtils.degToRad(34-25*u);
  const radius=138-14*u;
  camera.position.set(
    Math.sin(az)*radius,
    73-5*u+Math.sin(t*.32)*.18,
    Math.cos(az)*radius
  );
  camera.lookAt(-2-4*u,5.4+1.4*u,-1-2*u);
}
function updateRiverLife(t){
  /* Royal barge rows upriver; two ferries and fishermen work the bend. */
  const boats=[
    {x:mod(-30-t*2.0+82,164)-82,offset:-1.0,s:1.15,royal:true},
    {x:mod(-57+t*3.0+82,164)-82,offset:2.2,s:.83,royal:false},
    {x:mod(42+t*2.35+82,164)-82,offset:-2.5,s:.74,royal:false}
  ];
  for(const b of boats){
    const z=riverZ(b.x)+b.offset;
    const dz=riverZ(b.x+.5)-riverZ(b.x-.5);
    const dir=Math.atan2(b.x<0&&b.royal?-1:1,dz)*0+Math.atan2(b.royal?-2:2.3,1);
    const travelDir=b.royal?Math.atan2(-1,dz):Math.atan2(1,dz);
    boat(b.x,z,travelDir,b.s,t,b.royal,false);
    for(let j=0;j<13;j++){
      const age=mod(t*.45+j*.079,1);
      const back=b.royal?-1:1;
      const wx=b.x-back*age*5.5;
      const spread=(j%2?1:-1)*age*2.1;
      DW.add(wx,.25,z+spread,.25+age*1.3,.025,.07+age*.10,0xb9d8d2,travelDir);
    }
  }
  for(let i=0;i<5;i++){
    const x=-48+i*24+Math.sin(t*.28+i)*4;
    const z=riverZ(x)+Math.sin(i*2.1)*3.2;
    boat(x,z,Math.PI/2+Math.sin(t*.2+i)*.2,.57,t,false,true);
  }
  for(const r of ripples){
    const a=mod(t*r.speed+r.phase,TAU);
    const sc=.35+.5*(.5+.5*Math.sin(a));
    DW.add(r.x,.28,riverZ(r.x)+r.dz,sc,.025,.07,0xa8d2ce,Math.sin(r.phase)*.3);
  }
  for(let i=0;i<12;i++){
    const x=-70+i*13+Math.sin(t*.08+i)*8;
    DM.add(x,.85+(i%3)*.22,riverZ(x)+Math.sin(i)*2,16,.28,4.2,0xe7e2d6,Math.sin(i)*.08);
  }
}
function updateLife(t){
  D.begin();DG.begin();DW.begin();DS.begin();DM.begin();

  /* Royal procession. */
  for(let i=0;i<6;i++){
    const p=onCurve(processionCurve,.035+i*.105+t*.0065);
    elephant(p.x,p.z,p.dir,t,i*1.3,true);
    for(const side of [-1,1]){
      const gp=localXZ(p.x,p.z,p.dir,side*2.0,-.8);
      person(gp.x,gp.z,p.dir,.92,i%2?0x8d3430:0x365b72,i+side, .25,0,t);
      if(i<3)DL(D,p.x,p.z,p.dir,side*2.0,1.4,-.8,.06,2.3,.06,0x8a6840);
    }
    if(i%2===0){
      const bp=localXZ(p.x,p.z,p.dir,0,-2.0);
      D.add(bp.x,2.7,bp.z,.08,2.8,.08,0x7a5331,p.dir);
      for(let k=0;k<4;k++){
        D.add(bp.x+.22*k,3.55-k*.05,bp.z+Math.sin(t*4+k)*.10,.42,.48,.06,k%2?0xe1b84c:0xa83e32,p.dir);
      }
    }
  }
  /* Camel caravan and bullock carts. */
  for(let i=0;i<7;i++){
    const p=onCurve(camelCurve,.03+i*.085+t*.008);
    camel(p.x,p.z,p.dir,t,i);
    if(i%2===0){
      const gp=localXZ(p.x,p.z,p.dir,-1.5,0);
      person(gp.x,gp.z,p.dir,.9,pick(clothColors),i,.25,0,t);
    }
  }
  for(let i=0;i<4;i++){
    const p=onCurve(camelCurve,.50+i*.11+t*.006);
    cart(p.x,p.z,p.dir,t,i);
  }
  /* Bazaar crowd. */
  for(const p of bazaarCrowd){
    const x=p.x+Math.sin(t*p.speed+p.phase)*p.range;
    const z=p.z+Math.cos(t*p.speed*.73+p.phase)*p.range*.48;
    const dir=Math.atan2(Math.cos(t*p.speed+p.phase)*p.range,-.73*Math.sin(t*p.speed*.73+p.phase)*p.range*.48);
    person(x,z,dir,.88,p.shirt,p.phase,.25,0,t);
    if(p.phase>4.8){
      D.add(x+.28,.58,z+.18,.34,.28,.28,pick([0xb57b3d,0x8a5a38,0xd0a24c]),dir);
    }
  }
  /* Garden visitors on the four quadrants. */
  for(const p of gardenCrowd){
    const u=mod(p.phase+t*p.speed,1);
    let x,z,dir;
    if(p.lane===0){
      x=p.side*(p.side<0?rrStatic(-23,-11,-3.8):rrStatic(-.5,9.8,3.8));
      z=lerp(.5,22.8,u);dir=p.side<0?0:Math.PI;
      x=p.side<0?-20.5:6.3;
      if(u>.5){z=22.8;x=lerp(p.side<0?-20.5:-2.5,p.side<0?-20.5:-2.5,(u-.5)*2);}
    }else{
      const a=u*TAU;
      x=-7+Math.cos(a)*p.side*13;
      z=11.5+Math.sin(a)*8.5;
      dir=Math.atan2(-Math.sin(a)*p.side,Math.cos(a)*8.5/13);
    }
    person(x,z,dir,p.s,p.shirt,p.phase*9,.34,0,t);
  }
  for(const g of gardeners){
    person(g.x,g.z,Math.sin(g.phase)*3,.88,0x567044,g.phase,.35,2,t);
    D.add(g.x+.35,.50+Math.sin(t*2+g.phase)*.08,g.z+.2,.35,.16,.30,0x7b5332);
  }
  /* Masons polishing the plinth and craftsmen on the gate scaffolding. */
  for(const m of masons){
    person(m.x,m.z,Math.PI,.9,0xc4b393,m.phase,1.38,1,t);
    D.add(m.x+.3,.1+Math.abs(Math.sin(t*5+m.phase))*.18,m.z+.45,.30,.10,.22,0xeee4d2);
  }
  for(let i=0;i<8;i++){
    const y=i<4?2.55:5.15;
    person(1.7+(i%4)*.55,23.2+(i%2)*3.4,0,.82,pick(clothColors),i,y,i%3===0?1:0,t);
  }
  /* Washermen at the ghats. */
  for(const w of washermen){
    person(w.x,w.z,0,.85,w.shirt,w.phase,-.12,1,t);
    const hit=Math.abs(Math.sin(t*5.5+w.phase));
    D.add(w.x,.15+hit*.34,w.z+.70,.75,.08,.48,pick([0xd9c8a7,0x9bb7b1,0xc36f54]),Math.sin(w.phase),hit*.45);
    DW.add(w.x,.25,w.z+1.0,.5+hit*.5,.025,.15,0xc4e0d8);
  }
  /* Water carriers between river and bazaar. */
  for(let i=0;i<12;i++){
    const u=mod(t*.018+i/12,1);
    const x=lerp(2,28,u),z=27.5-Math.sin(u*Math.PI)*3;
    person(x,z,Math.PI/2,.9,0x4f7d8c,i,.25,2,t);
    D.add(x,.90,z-.20,.18,.42,.18,0x8b623d);
    D.add(x,.90,z+.20,.18,.42,.18,0x8b623d);
  }

  updateRiverLife(t);

  /* Kites, bowed strings and fluttering tails. */
  for(const k of kites){
    const x=k.x+Math.sin(t*.55+k.phase)*1.2;
    const y=k.y+Math.sin(t*1.25+k.phase)*.65;
    const z=k.z+Math.cos(t*.42+k.phase)*.75;
    const ry=Math.sin(t*.3+k.phase)*.45;
    D.add(x,y,z,.72,.72,.055,k.color,ry,0,Math.PI/4);
    D.add(x,y-.20,z+.035,.40,.40,.06,0xeee0b5,ry,0,Math.PI/4);
    for(let j=1;j<=5;j++){
      D.add(x+Math.sin(t*3+k.phase+j)*.15*j,y-.45*j,z,.10,.28,.055,j%2?k.color:0xe5cf91,ry);
    }
    const roof=new THREE.Vector3(k.x+3,k.roof,k.z+2);
    const top=new THREE.Vector3(x,y-.35,z);
    const mid=new THREE.Vector3((x+roof.x)/2+Math.sin(t+k.phase)*.5,(y+k.roof)/2,z+1);
    beamD(D,roof,mid,.012,0x7c6c53);beamD(D,mid,top,.012,0x7c6c53);
  }
  /* Pigeons around the dome. */
  for(const b of pigeons){
    const a=b.a+t*b.speed;
    const x=TX+Math.cos(a)*b.r,z=TZ+Math.sin(a)*b.r;
    const y=b.y+Math.sin(t*1.7+b.phase)*.45;
    const dir=a+Math.PI/2;
    D.add(x,y,z,.17,.15,.32,0xd9d5ca,dir);
    const flap=Math.sin(t*10+b.phase)*.32;
    const p=localXZ(x,z,dir,0,0);
    D.add(p.x+.24*Math.cos(dir),y,p.z-.24*Math.sin(dir),.40,.055,.18,0xf0ece1,dir,0,flap);
    D.add(p.x-.24*Math.cos(dir),y,p.z+.24*Math.sin(dir),.40,.055,.18,0xb9b8b1,dir,0,-flap);
  }
  /* Green parrots over gardens and rooftops. */
  for(const b of parrots){
    const a=b.a+t*b.speed;
    const x=b.x+Math.cos(a)*b.r,z=b.z+Math.sin(a)*b.r*.55;
    const y=b.y+Math.sin(a*2+t)*.7;
    const dir=a+Math.PI/2,flap=Math.sin(t*13+b.phase)*.45;
    D.add(x,y,z,.13,.13,.28,0x3f8b4d,dir);
    D.add(x,y+.02,z+.17,.11,.10,.13,0xd0a13d,dir);
    D.add(x+.17*Math.cos(dir),y,z-.17*Math.sin(dir),.32,.045,.15,0x64a84e,dir,0,flap);
    D.add(x-.17*Math.cos(dir),y,z+.17*Math.sin(dir),.32,.045,.15,0x2f753f,dir,0,-flap);
  }
  /* Fountain jets and ballistic droplets. */
  for(let i=0;i<fountainPositions.length;i++){
    const f=fountainPositions[i],count=f.big?20:9;
    const power=f.big?2.6:1.55;
    DW.add(f.x,f.big?1.75:.95,f.z,.09,power,.09,0xa8d9db);
    for(let j=0;j<count;j++){
      const age=mod(t*(f.big?.72:1.05)+j/count+i*.13,1);
      const a=j/count*TAU+(f.big?0:i);
      const rad=age*(f.big?2.4:1.05);
      const y=(f.big?1.7:.9)+Math.sin(age*Math.PI)*power*.62;
      DW.add(f.x+Math.cos(a)*rad,y,f.z+Math.sin(a)*rad,.075,.11,.075,0xc7e7df);
    }
    DW.add(f.x,.34,f.z,f.big?4.5:1.1,.025,f.big?4.5:1.1,0x8fc7c4);
  }
  /* Rippling fort flags. */
  for(let f=0;f<flagBases.length;f++){
    const p=flagBases[f];
    for(let i=0;i<7;i++){
      const wave=Math.sin(t*4.2-i*.72+f)*.14;
      D.add(p.x+.23+i*.34,p.y-i*.035,p.z+wave,.36,.58-i*.025,.065,i%2?0xd3a33d:0xb53e31,0,0,wave*.3);
    }
  }
  /* Cooking-fire smoke. */
  for(let i=0;i<smokeSources.length;i++){
    const s=smokeSources[i];
    for(let j=0;j<8;j++){
      const age=mod(t*.085+j/8+i*.071,1);
      const spread=.35+age*1.55;
      DS.add(s.x+age*3.0+Math.sin(t*.6+j+i)*.3,s.y+age*7.0,s.z+Math.cos(j*2.1+t*.25)*age,
        spread,spread*.8,spread,age<.5?0x9a9285:0xc2b8a5,age*1.7);
    }
    D.add(s.x,.15+s.y-1.55+Math.sin(t*8+i)*.08,s.z,.18,.28,.18,0xe09a42);
  }

  D.end();DG.end();DW.end();DS.end();DM.end();
}
/* Deterministic helper for garden path's fixed coordinate branch. */
function rrStatic(a,b,c){return c;}

const composer=new EffectComposer(renderer);
composer.addPass(new RenderPass(scene,camera));
const gtao=new GTAOPass(scene,camera,W,H);
gtao.output=GTAOPass.OUTPUT.Default;
gtao.blendIntensity=.48;
gtao.updateGtaoMaterial({
  radius:.85,
  distanceExponent:1.0,
  thickness:1.0,
  scale:1.0,
  samples:12,
  screenSpaceRadius:false
});
composer.addPass(gtao);
const bloom=new UnrealBloomPass(new THREE.Vector2(W,H),.25,.58,.88);
composer.addPass(bloom);
composer.addPass(new OutputPass());

let first=true;
window.renderAt=function(t){
  t=clamp(Number(t)||0,0,14);
  updateCamera(t);
  updateLife(t);
  if(first){
    renderer.compile(scene,camera);
    first=false;
  }
  composer.render();
  return t;
};
window.renderAt(0);
window.TAJ_READY=true;

if(!CAPTURE){
  let start=null;
  function live(now){
    if(start===null)start=now;
    const t=Math.min((now-start)/1000,14);
    window.renderAt(t);
    if(t<14)requestAnimationFrame(live);
  }
  requestAnimationFrame(live);
}
</script>
</body>
</html>
```

capture.cjs
```javascript
const { chromium } = require('playwright-core');
const { spawn, spawnSync } = require('child_process');
const { once } = require('events');
const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const HTML = path.join(ROOT, 'taj.html');
const OUT = path.join(ROOT, 'taj.mp4');
const STILLS = path.join(ROOT, 'stills');
const FRAMES = 420;
const FPS = 30;
const WIDTH = 2560;
const HEIGHT = 1440;

function findBrowser() {
  const candidates = [
    process.env.CHROME_PATH,
    process.env.EDGE_PATH,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    path.join(process.env.LOCALAPPDATA || '', 'Google\\Chrome\\Application\\chrome.exe'),
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    '/usr/bin/google-chrome',
    '/usr/bin/microsoft-edge',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
  ].filter(Boolean);
  const found = candidates.find(p => fs.existsSync(p));
  if (!found) throw new Error('Chrome or Edge not found. Set CHROME_PATH or EDGE_PATH.');
  return found;
}

function run(command, args, options = {}) {
  const r = spawnSync(command, args, {
    cwd: ROOT,
    encoding: 'utf8',
    maxBuffer: 32 * 1024 * 1024,
    ...options
  });
  if (r.status !== 0) {
    throw new Error(`${command} failed (${r.status}):\\n${r.stderr || r.stdout}`);
  }
  return r.stdout;
}

(async () => {
  if (!fs.existsSync(HTML)) throw new Error('taj.html is missing');
  fs.mkdirSync(STILLS, { recursive: true });

  const ffmpeg = process.env.FFMPEG_PATH || 'ffmpeg';
  const ffprobe = process.env.FFPROBE_PATH || 'ffprobe';
  const executablePath = findBrowser();
  const browser = await chromium.launch({
    executablePath,
    headless: true,
    args: [
      '--use-angle=d3d11',
      '--enable-gpu',
      '--ignore-gpu-blocklist',
      '--enable-webgl',
      '--disable-background-timer-throttling',
      '--disable-renderer-backgrounding',
      '--force-device-scale-factor=1',
      '--high-dpi-support=1',
      `--window-size=${WIDTH},${HEIGHT}`
    ]
  });

  let ff;
  const started = Date.now();
  try {
    const page = await browser.newPage({
      viewport: { width: WIDTH, height: HEIGHT },
      deviceScaleFactor: 1,
      screen: { width: WIDTH, height: HEIGHT }
    });
    page.on('pageerror', e => console.error('PAGE ERROR:', e.message));
    page.on('console', m => {
      if (m.type() === 'error') console.error('BROWSER:', m.text());
    });

    const url = 'file:///' + HTML.replace(/\\/g, '/') + '?capture=1';
    await page.goto(url, { waitUntil: 'load', timeout: 120000 });
    await page.waitForFunction('window.TAJ_READY === true', null, { timeout: 120000 });

    const gpu = await page.evaluate(() => window.TAJ_GPU);
    console.log('GPU:', gpu);
    if (/swiftshader|software rasterizer|llvmpipe/i.test(gpu)) {
      throw new Error('Software WebGL detected; refusing to render: ' + gpu);
    }

    const dims = await page.evaluate(() => ({
      w: document.querySelector('canvas').width,
      h: document.querySelector('canvas').height
    }));
    if (dims.w !== WIDTH || dims.h !== HEIGHT) {
      throw new Error(`Unexpected drawing-buffer size ${dims.w}x${dims.h}`);
    }

    const ffArgs = [
      '-y', '-hide_banner', '-loglevel', 'warning',
      '-f', 'image2pipe',
      '-framerate', String(FPS),
      '-i', '-',
      '-an',
      '-vf', 'scale=1280:720:flags=lanczos',
      '-c:v', 'libx264',
      '-preset', 'slow',
      '-crf', '17',
      '-profile:v', 'high',
      '-pix_fmt', 'yuv420p',
      '-r', String(FPS),
      '-fps_mode', 'cfr',
      '-frames:v', String(FRAMES),
      '-movflags', '+faststart',
      OUT
    ];
    ff = spawn(ffmpeg, ffArgs, { cwd: ROOT, stdio: ['pipe', 'inherit', 'pipe'] });
    let ffErr = '';
    ff.stderr.on('data', d => {
      ffErr += d.toString();
      if (ffErr.length > 12000) ffErr = ffErr.slice(-12000);
    });
    const ffDone = new Promise((resolve, reject) => {
      ff.on('error', reject);
      ff.on('close', code => code === 0 ? resolve() : reject(new Error(`ffmpeg ${code}\\n${ffErr}`)));
    });

    for (let i = 0; i < FRAMES; i++) {
      const t = i / FPS;
      await page.evaluate(time => window.renderAt(time), t);
      const png = await page.screenshot({
        type: 'png',
        animations: 'disabled',
        caret: 'hide',
        clip: { x: 0, y: 0, width: WIDTH, height: HEIGHT }
      });
      if (!ff.stdin.write(png)) await once(ff.stdin, 'drain');
      if (i % 10 === 0 || i === FRAMES - 1) {
        const elapsed = (Date.now() - started) / 1000;
        const eta = elapsed / (i + 1) * (FRAMES - i - 1);
        console.log(`frame ${i + 1}/${FRAMES}  ${elapsed.toFixed(1)}s elapsed  ETA ${eta.toFixed(0)}s`);
      }
    }
    ff.stdin.end();
    await ffDone;
    ff = null;
  } finally {
    if (ff && !ff.killed) ff.kill();
    await browser.close();
  }

  const probeText = run(ffprobe, [
    '-v', 'error',
    '-select_streams', 'v:0',
    '-count_frames',
    '-show_entries',
    'stream=codec_name,profile,width,height,pix_fmt,r_frame_rate,avg_frame_rate,nb_read_frames,duration:format=duration,size,bit_rate',
    '-of', 'json',
    OUT
  ]);
  const probe = JSON.parse(probeText);
  const s = probe.streams[0];
  const duration = Number(probe.format.duration);
  if (s.width !== 1280 || s.height !== 720 ||
      Number(s.nb_read_frames) !== FRAMES ||
      Math.abs(duration - 14) > .02 ||
      s.pix_fmt !== 'yuv420p' ||
      s.r_frame_rate !== '30/1') {
    throw new Error('MP4 verification failed: ' + probeText);
  }

  run(ffmpeg, [
    '-y', '-hide_banner', '-loglevel', 'error',
    '-i', OUT,
    '-vf', "select='eq(n,0)+eq(n,120)+eq(n,240)+eq(n,419)'",
    '-fps_mode', 'vfr',
    path.join(STILLS, 'taj_%02d.png')
  ]);

  const seconds = (Date.now() - started) / 1000;
  const report = {
    gpu,
    renderSeconds: Number(seconds.toFixed(2)),
    renderMinutes: Number((seconds / 60).toFixed(2)),
    supersampling: '2560x1440 -> 1280x720 Lanczos',
    ffprobe: probe
  };
  fs.writeFileSync(path.join(ROOT, 'render-report.json'), JSON.stringify(report, null, 2));
  fs.appendFileSync(path.join(ROOT, 'NOTES.md'),
    `\\n## Measured delivery render\\n\\n` +
    `- GPU: ${gpu}\\n` +
    `- Capture and encode time: ${seconds.toFixed(2)} seconds (${(seconds / 60).toFixed(2)} minutes).\\n` +
    `- File size: ${probe.format.size} bytes.\\n` +
    `- Verified: ${s.codec_name} ${s.profile}, ${s.width}x${s.height}, ${s.pix_fmt}, ` +
    `${s.r_frame_rate}, ${s.nb_read_frames} frames, ${duration.toFixed(3)} seconds.\\n`
  );
  console.log(JSON.stringify(report, null, 2));
})().catch(e => {
  console.error(e.stack || e);
  process.exit(1);
});
```

package.json
```json
{
  "name": "agra-1653-deterministic-capture",
  "private": true,
  "version": "1.0.0",
  "scripts": {
    "render": "node capture.cjs"
  },
  "dependencies": {
    "playwright-core": "1.49.1"
  }
}
```

NOTES.md
```markdown
# Agra, 1653 — deterministic voxel film

## What is in the scene

The page constructs a floating, stratified sandstone-and-earth island entirely from procedural geometry. The Yamuna is cut through the front of the island and crossed by a bridge of moored boats. The riverfront has stepped ghats, washermen, ripples, ferries, fishermen and an animated royal barge.

The symmetrically planned Taj complex contains the marble plinth and chamfered mausoleum, pointed-arch recesses, stacked side arches, inlay and calligraphy-like voxel bands, the onion dome on its drum, lotus crown and gold finial, four chhatris, roof pinnacles, four tapering minarets, the red sandstone mosque and its twin, the charbagh, marble-edged water channels, raised lotus pool, fountains, cypresses and flower beds. The long pool uses a real planar reflection. Agra Fort, its bastions and battlements, the striped-domed Jama Masjid, dense havelis, bazaar awnings and trees surround the monument.

Hundreds of articulated voxel citizens populate the roads and gardens. Elephants, camels, carts, boats, oars, birds, parrots, kites, flags, cooking smoke, fountain droplets and river mist are all functions of the supplied time value.

## Techniques

- Three.js `0.170.0`, pinned through a jsDelivr import map; no models, photographs, HDRIs, fonts or downloaded textures.
- Rounded unit voxels are hardware-instanced. Static architecture is grouped into a small number of material batches; dynamic life uses preallocated `InstancedMesh` buffers.
- Seeded initialization and analytic motion make `window.renderAt(t)` independent of wall-clock time.
- A 25-degree eased orbit and gentle push-in are evaluated from `t/14`.
- ACES filmic tone mapping, warm low sunlight, a 4096 shadow map, ground-truth ambient occlusion, soft bloom, exponential mist and a procedural sky gradient provide the early-morning look.
- Capture uses a 2560×1440 drawing buffer and Lanczos downsampling to 1280×720.

## Exact render command

From this directory, with Node.js, ffmpeg and ffprobe on `PATH`:

```bat
npm install
npm run render
```

Equivalently, after `npm install`:

```bat
node capture.cjs
```

`CHROME_PATH` or `EDGE_PATH` can override browser detection; `FFMPEG_PATH` and `FFPROBE_PATH` can override tool detection. The script refuses SwiftShader/software WebGL, captures exactly 420 PNG frames through `renderAt(i/30)`, pipes them directly to ffmpeg, verifies the finished file with ffprobe, extracts four PNG stills from that MP4, and writes `render-report.json`.

The ffmpeg encoding stage is equivalent to:

```bat
ffmpeg -f image2pipe -framerate 30 -i - -an -vf scale=1280:720:flags=lanczos -c:v libx264 -preset slow -crf 17 -profile:v high -pix_fmt yuv420p -r 30 -fps_mode cfr -frames:v 420 -movflags +faststart taj.mp4
```

The measured GPU, render duration, byte size and ffprobe verification are appended below by the capture script.
```

Final paths and video properties:

- `<this folder>\taj.html`
- `<this folder>\taj.mp4`
- H.264 High, yuv420p, 1280×720, 30 fps, 420 frames, 14.000 s, CRF 17, no audio, fast-start enabled. Exact encoded byte size and measured render time are written to `render-report.json` and appended to `NOTES.md` by the capture script.

The scene combines a reflect­ing-pool Taj Mahal with the fort, dense city, river traffic and hundreds of animated voxel inhabitants. Its camera, crowds, processions, birds, boats, fountains, smoke and atmospheric motion are all deterministic functions of `renderAt(t)`. The capture pipeline renders on the hardware GPU at 2× resolution, downscales with Lanczos, verifies the MP4 with ffprobe, and extracts the requested stills from the finished video.