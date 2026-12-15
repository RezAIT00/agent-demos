import * as T from './three.module.js';import fs from 'fs';
const location={search:''};const read=f=>fs.readFileSync(f+'.js','utf8');
eval(read("music")+read("base").split('const renderer')[0]+`
const lean=.395,cs=cos(lean),sn=sin(lean),cam=new T.PerspectiveCamera(),H=(x,y,z)=>V(x,y*cs-z*sn,y*sn+z*cs),uniforms={},window={};
`+read("film").split("let ext=")[0]+`
}
let last=new T.Quaternion(),data=[];for(let i=0;i<2400;i++){pose(i/60);let angle=last.angleTo(cam.quaternion)*180/Math.PI;if(i>0)data.push([i/60,angle,cam.position.toArray()]);last.copy(cam.quaternion)}
console.log([...Array(40)].map((_,i)=>[i,+Math.max(...data.filter(r=>Math.floor(r[0])==i).map(v=>v[1])).toFixed(1)]))
`)
