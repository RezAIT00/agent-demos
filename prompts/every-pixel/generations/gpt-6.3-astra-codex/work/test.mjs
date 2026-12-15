import * as T from './cache/three.module.js';
import fs from 'node:fs'
const a=fs.readFileSync('every-pixel.html','utf8')
let gen=a.slice(a.indexOf('const {sin'),a.indexOf('const renderer='))+'\nconst offline=true,mat=new T.MeshBasicMaterial,cam=new T.PerspectiveCamera(51,.8,.009,850);\n'+a.slice(a.indexOf('const worlds='),a.indexOf('const tileSide='))
eval(gen+`;console.log('gates',cells,pixels,slips);for(let j=0;j<6;j++){
 let start=Date.now();setup(j);let faces=0,draws=0,v=0;worlds[j].sc.traverse(o=>{if(o.geometry){draws++;let g=o.geometry;let count=o.count??1;v+=g.attributes.position.count;faces+=count*(g.index?.count||g.attributes.position.count)/3;for(let a in g.attributes)if(g.attributes[a].array.some(k=>!Number.isFinite(k)))throw Error('bad '+a+' id: '+g.attributes.tag.array[0])}});
 console.log(j,stats[j],draws,faces,v,Date.now()-start)
}`);
