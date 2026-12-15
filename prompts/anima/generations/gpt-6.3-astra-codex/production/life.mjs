// Geometric screen coverage of people. Does not infer occlusion or judge animation quality.
import * as T from './three.module.js';import fs from 'fs';
const read=f=>fs.readFileSync(f+'.js','utf8').replace(/^\uFEFF/,'');
const location={search:''},window={};
const base=read('base').replace(/const renderer=[\s\S]*?const scene=/,'const scene=');
const town=read('town').replace('residents.push({x,y,z,ph,pose})','residents.push({x,y,z,ph,pose,h,a,role})');
const film=read('film').split('let ext=')[0];
eval([read('music'),base,read('cello'),town,read('tailor'),read('stage'),read('perch'),film,'}'].join('\n')+`
let frames=[],peaks=[],p0=V(),p1=V(),p2=V(),view=new T.Matrix4(),trans=new T.Matrix4();
for(let j=0;j<2400;j++){
 let sec=j/60;pose(sec);cam.updateMatrixWorld();view.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);
 trans.multiplyMatrices(view,new T.Matrix4().makeRotationX(lean));
 let largest=0,near=0,face=0,who,camL=local(cam.position);
 for(let person of residents){
 let {x,y,z,ph,pose:walk,h}=person;
 if(y!==-54&&y!==149&&y!==15.45)continue;
 x+=walk*sin(sec*.314159+ph);
 if((x-cam.position.x)**2+(y*cs-z*sn-cam.position.y)**2+(y*sn+z*cs-cam.position.z)**2>36**2)continue;
 p0.set(x,y,z).applyMatrix4(trans);p1.set(x,y+1.74*h,z).applyMatrix4(trans);p2.set(x,y+1.47*h,z).applyMatrix4(trans);
 if(abs(p1.x)>1||p1.y< -1||p1.y>1||abs(p1.z)>1||p0.y>1)continue;
 let height=.5*Math.hypot((p1.x-p0.x)*.8,p1.y-p0.y),span=.5*Math.hypot((p1.x-p2.x)*.8,p1.y-p2.y);
 let {a,role}=person;
 let xf=x+sin(a)*(.109+(role==1?.163:0))*h,zf=z+cos(a)*(.109+(role==1?.163:0))*h;
 let dx=camL.x-xf,dz=camL.z-zf;
 let sight=(dx*sin(a)+dz*cos(a))/Math.hypot(dx,dz);
 p1.set(xf,y+1.657*h,zf).applyMatrix4(trans);p2.set(xf,y+1.486*h,zf).applyMatrix4(trans);
 span=sight<-.04||abs(p1.x)>1?0:.5*Math.hypot((p1.x-p2.x)*.8,clamp(p1.y,-1,1)-clamp(p2.y,-1,1));
 if(height>largest){largest=height;who=y}
 if(height>.08)near++;
 face=max(face,span)
 }
 frames.push([j,+largest.toFixed(5),near,+face.toFixed(5),who]);
}
let ranges=[],start=-1;
for(let [j,h] of frames.concat([[2400,0]])){if(h>.08&&start==-1)start=j;else if(h<=.08&&start>=0){ranges.push([start,j-1]);start=-1}}
console.log(count);
console.log('near',ranges,'seconds with at least one resident of each minimum projected body height');
let summary={};for(let k of [.05,.06,.07,.08,.09,.1,.12])summary[k]=frames.filter(([j,h])=>h>=k).length/60;console.log(summary);
console.log('max projected face height',frames.sort((a,b)=>b[3]-a[3]).slice(0,6));
console.log('above 5%',frames.filter(r=>r[3]>.05).length);
frames.sort((a,b)=>a[0]-b[0]);
fs.writeFileSync('coverage.json',JSON.stringify({definition:'Unoccluded projection test for the market and two gallery populations. Excludes heads outside the frame. Face estimate from chin to hairline, facing within 92 degrees of the camera. Includes partly cropped bodies. Cannot infer obstructions, action or legibility.',columns:['frame','largestProjectedBody','nOver8pct','largestProjectedFace','deckY'],summary,ranges,frames}))
`);
