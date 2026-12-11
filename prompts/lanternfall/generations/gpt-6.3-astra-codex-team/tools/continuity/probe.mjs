// CPU instrumentation only. Run Film unchanged, capture its actual near-pass poses,
// including syncTime and shutter offsets. No browser or GPU context is created.
import * as T from 'three';
import * as stubs from '../../src/stubs/index.js';
import {createFilm} from '../../src/film/index.js';
import {createFighters} from '../../src/fighters/index.js';

export async function probe(){
  const options={seed:73193,quality:'final',width:1620,height:2025};
  const modules={};
  for(const k of ['Fighters','Warden','Hollow','Atmosphere','Sky','VFX','Planets']){
    modules[k.toLowerCase()]=await stubs['create'+k](options);
  }
  const {makeWarden}=await createFighters(options);
  modules.fighters.makeWarden=makeWarden;
  const scenes={near:new T.Scene(),far:new T.Scene()};
  const cameras={near:new T.PerspectiveCamera(55,.8,.058,2e7),far:new T.PerspectiveCamera(55,.8,100,1e10)};
  let passes=[],stamp,film;
  modules.vfx.update=t=>{stamp=t};
  const renderer={
    shadowMap:{},setRenderTarget(){},getRenderTarget(){return null},clear(){},clearDepth(){},
    getClearColor(c){return c.set(0)},getClearAlpha(){return 1},setClearColor(){},
    render(scene,camera){
      if(film&&scene===scenes.near){
        const h=film.hero;
        const payload=[stamp,...camera.position.toArray(),...camera.quaternion.toArray(),camera.fov,
          ...h.position.toArray(),...h.quaternion.toArray(),h.visible,h.userData.filmPower,...camera.projectionMatrix.toArray()];
        passes.push(payload);
      }
    }
  };
  film=await createFilm({...options,modules,renderer,scenes,cameras,cfg:{}});
  return {film,hero:film.hero,camera:cameras.near,run(t){
    passes=[];film.render(t);
    if(!passes.length)throw Error('No near draw recorded at '+t);
    return passes;
  }};
}

// Reduce each mesh to the real vertices at the edges of small occupied voxels.
// This gives a lower bound on the outline and keeps the test quick to rerun.
// Local samples inherit the live wing, thrust, landing gear and bay transforms.
export function measureOutline(hero) {
  const samples=new Map(), tmp=new T.Vector3(), inst=new T.Matrix4();
  let vertices=0,retained=0;
  hero.traverse(mesh=>{
    if(!mesh.isMesh)return;
    const positions=mesh.geometry.attributes.position;
    const voxel=new Map(), axes=['x','y','z'];
    for(let k=0;k<(mesh.isInstancedMesh?mesh.count:1);k++){
      if(mesh.isInstancedMesh)mesh.getMatrixAt(k,inst);
      for(let i=0;i<positions.count;i++){
        vertices++;
        tmp.fromBufferAttribute(positions,i);
        if(mesh.isInstancedMesh)tmp.applyMatrix4(inst);
        const key=Math.floor(tmp.x*3)+2048*(Math.floor(tmp.y*3)+2048*Math.floor(tmp.z*3));
        const ext=voxel.get(key);
        if(!ext){voxel.set(key,Array(6).fill(tmp.clone()));continue;}
        for(let a=0;a<3;a++) {
          const axis=axes[a];
          if(tmp[axis]<ext[2*a][axis])ext[2*a]=tmp.clone();
          if(tmp[axis]>ext[2*a+1][axis])ext[2*a+1]=tmp.clone();
        }
      }
    }
    const points=new Set([...voxel.values()].flat());
    samples.set(mesh,[...points]);retained+=points.size;
  });
  const transform=new T.Matrix4(),pv=new T.Matrix4(),pt=new T.Vector4();
  return {vertices,retained,bounds(camera){
    hero.updateMatrixWorld(true);pv.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity,behind=false;
    hero.traverseVisible(mesh=>{
      const list=samples.get(mesh);if(!list)return;
      transform.multiplyMatrices(pv,mesh.matrixWorld);
      for(const v of list){
        pt.set(v.x,v.y,v.z,1).applyMatrix4(transform);
        if(pt.w<camera.near){behind=true;continue;}
        const u=.5+.5*pt.x/pt.w,vv=.5-.5*pt.y/pt.w;
        left=Math.min(left,u);top=Math.min(top,vv);right=Math.max(right,u);bottom=Math.max(bottom,vv);
      }
    });
    return {left,top,right,bottom,behind};
  }};
}
