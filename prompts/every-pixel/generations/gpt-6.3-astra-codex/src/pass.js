const lensImage=target(K,N,false,true);
lensImage.texture.generateMipmaps=true;lensImage.texture.minFilter=T.LinearMipmapLinearFilter;
function resolve(src,out){
 bright.uniforms.img.value=src.texture;show(bright,scatter);
 let f=fx.uniforms;f.sceneId.value=U.world.value;f.nearPlane.value=cam.near;f.scaleY.value=.5*cam.projectionMatrix.elements[5];f.img.value=src.texture;f.zbuf.value=src.depthTexture;f.size.value.set(src.width,src.height);show(fx,out)
}
let shadowOwner,lastShadow=-1e5,farOwner,reflectOwner,childOwner=-1,lastChild=-1e6,lastReflect=-1e6;
function lit(w,out,noShadow=false,macro=false){
 const i=U.world.value;
 function scene(view,cam0=cam){
 U.resolution.value.set(view.width,view.height);renderer.setRenderTarget(view);renderer.render(w.sc,cam0)}
 if(macro){
  for(let obj of w.sc.children)obj.visible=obj===w.panel;
  U.little.value=1;scene(out);U.little.value=0;
  for(let obj of w.sc.children)obj.visible=true;return;
 }
 if(w.water){w.water.visible=false;for(let a of w.sc.children)if(a.userData.foam)a.visible=false}
 if(!noShadow){
 if(offline||farOwner!==w||w.farStamp==null||Math.abs(w.farStamp-U.time.value)>2.5){
 let r=i===0?63:i===4||i===5?65:34,a=V(0,i===0?-8:0,i===0?-39:i===5?-43:-14);
 lightCam.left=lightCam.bottom=-r;lightCam.right=lightCam.top=r;lightCam.updateProjectionMatrix();
 lightCam.position.copy(U.sun.value).multiplyScalar(122).add(a);lightCam.lookAt(a);lightCam.updateMatrixWorld();
 U.largeView.value.multiplyMatrices(lightCam.projectionMatrix,lightCam.matrixWorldInverse);
 renderer.setRenderTarget(farShadow);w.sc.overrideMaterial=depth;w.dome.visible=false;renderer.render(w.sc,lightCam);w.dome.visible=true;w.sc.overrideMaterial=null;
 farOwner=w;w.farStamp=U.time.value;
 }
 if(offline||shadowOwner!==w||performance.now()-lastShadow>(i===3?43:19)){
 shadowOwner=w;lastShadow=performance.now();
 let r=[7,10,13,14,25,12][i],a=[0,1,-1.24];
 if(i===4)a=[-1,1,-4];
 lightCam.left=lightCam.bottom=-r;lightCam.right=lightCam.top=r;lightCam.updateProjectionMatrix();
 lightCam.position.copy(U.sun.value).multiplyScalar(112).add(V(...a));lightCam.lookAt(...a);lightCam.updateMatrixWorld();
 U.shadowView.value.multiplyMatrices(lightCam.projectionMatrix,lightCam.matrixWorldInverse);
 renderer.setRenderTarget(shadow);w.sc.overrideMaterial=depth;w.dome.visible=false;renderer.render(w.sc,lightCam);w.sc.overrideMaterial=null;w.dome.visible=true}}
 U.reflectMap.value=U.below.value=U.seaZ.value=null;
 if(w.water){
 const sea=U.sea.value;
 const refresh=offline||reflectOwner!==w||performance.now()-lastReflect>(i===3?43:23);
 if(refresh){
 lastReflect=performance.now();reflectOwner=w;
 mirror.copy(cam);mirror.position.y=2*sea-cam.position.y;
 let d=cam.getWorldDirection(V());mirror.up.set(0,-1,0);mirror.lookAt(mirror.position.clone().add(d.setY(-d.y)));mirror.updateMatrixWorld();
 U.reflectMat.value.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse);
 U.clipSea.value=1;scene(glint,mirror);U.clipSea.value=0;scene(sub);
 }
 U.reflectMap.value=glint.texture;U.below.value=sub.texture;U.seaZ.value=sub.depthTexture;w.water.visible=true;for(let a of w.sc.children)if(a.userData.foam)a.visible=true;
 }
 scene(out)
}
function paint(i,t,out,source=null,unfold=0){
 cam.aspect=.8;let w=pose(i,t),q=t-durations[i];
 U.little.value=0;U.nextWorld.value=source?.texture||null;U.tiles.value=source?atlas.texture:null;U.innerTiles.value=source?nearAtlas.texture:null;U.unfold.value=unfold;U.gatePixels.value=coverage(i,durations[i+1]-t)*N;
 lit(w,out,false,q>zoomStart[i]+1.06);
}
function draw(t,out,force=-1){
 let i=force<0?durations.findIndex(x=>x>t)-1:force;if(i<0)i=0;
 let j=(i+1)%6,dt=durations[i+1]-t,q=t-durations[i];
 let saved=lensShift;
 lensShift*=S(.16,.72,dt)*S(.03,.81,q);
 let r=coverage(i,dt);
 let unfold=r*1350>1.37?1:0;
 if(unfold>0){
 if(r<1.001)mosaic(i,t);
 let tmp=lensShift;lensShift=0;
 if(offline||childOwner!==j||performance.now()-lastChild>(r<.14?98:r<.53?61:33)){
 lastChild=performance.now();childOwner=j;
 paint(j,durations[j]-.008*sin(zoomTime(i,dt)*4.19),child);resolve(child,lensImage);
 }
 lensShift=tmp;
 paint(i,t,rt,lensImage,unfold);
 }else paint(i,t,rt);
 resolve(rt,out);lensShift=saved
}
let atlasStamp=-1e6;
function finish(t,samples=1){
 output.uniforms.b.value=layers[samples-1].texture;
 output.uniforms.offset.value=floor(t*60+.0001)%40;
 show(output,null)
}
window.renderAt=function(t){
 t=(t<0?40+t:t)%40;let samples=full&&opt.get('mb')!=='0'?2:1;
 if(t>39.982)t=0;
 let a=samples>1?.00168:0;
 if(durations.some(v=>abs(v-t)<.002||v>=t&&v-t<1.81))a=0;
 lensShift=a?-.632:0;draw((t-a+40)%40,layers[0]);if(a){lensShift=.632;draw((t+a)%40,layers[1])}
 lensShift=0;finish(t,a?2:1)
};
async function init(){
 for(let i=0;i<6;i++)setup(i);window.stats=stats;window.pixelCoords=pixels;
 renderAt(0);if(!offline)startLive();done();
}
