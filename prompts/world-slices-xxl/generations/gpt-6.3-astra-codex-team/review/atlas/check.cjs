// Isolated CPU harness, no DOM, canvas, graphics context or renderer.
// The terrain sampler is real. All objects and visibility settings are mock inputs.
const fs=require('fs'),T=require('three'),assert=require('node:assert/strict')
const read=name=>fs.readFileSync('src/'+name+'.js','utf8')
const mock=String.raw`
const scene=new T.Scene,window={},actors=[],mats={asphalt:{},town:{},leaf:{},terrain:{}}
const group=(p,...a)=>{const g=new T.Group;p.add(g);if(a.length)g.position.set(...a);return g}
const names=['Japan','Egypt','Iceland','Brazil','United States','India','Australia','Kenya','Italy','Norway','Indonesia','China','Peru','Mexico','France','Canada']
const faces=names.map(()=>group(scene)),A=PI/8,blades=faces.slice(0,8)
const water='water',lit='lit',glass='glass',lava='lava',stone='stone',cloth='cloth',mist='mist',town='town',iron='iron',terrain='terrain',windowPane='window'
const white=0xf9fbf7,ink=0x192435,bark=0x734936,red=0xd63f26,cream=0xffedc8,gold=0xffb43a,green=0x426c40,sea=0x167e91,steel=0x637383,geos={},climates=[],uniforms={}
function add(){} function rod(){} function person(){} function box(){} function egg(){} function rock(){} function cyl(){} function cone(){} function citizen(){} function mesh(){} function path(){} function grid(){}
`
const test=String.raw`
for(let f of faces){
 const g=group(f,25,6,3000);g.rotation.y=Math.PI/2
 for(const [material,size] of [['town',[12,30,20]],['asphalt',[100,.3,8]],['leaf',[4,4,4]]]){
  const m=new T.InstancedMesh(new T.BoxGeometry(),mats[material],1)
  m.userData.kind=material==='leaf'?'clump':'b'
  m.setMatrixAt(0,new T.Matrix4().makeScale(...size))
  g.add(m)
 }
}
const island=new T.InstancedMesh(new T.BoxGeometry(),mats.terrain,1)
island.userData.kind='b'
island.setMatrixAt(0,new T.Matrix4().makeScale(29,1.4,65).setPosition(-51,.02,0))
group(faces[13],0,0,3190).add(island)
const s=seed,a=window.getAtlas()
assert.deepEqual(a.plans[13].islands,[[-51,3190,29,65]])
assert.equal(a.sections.length,8)
assert.equal(a.plans.length,16)
assert.equal(seed,s)
for(let f of faces){
 f.rotation.z=1.2;f.position.x+=4000; f.visible=false
 f.traverse(o=>{if(o.isMesh)o.count=0})
}
const b=window.getAtlas()
assert.equal(seed,s)
assert.deepEqual(a,b)
for(const p of a.plans){
 assert.deepEqual(p.footprints,[[15,3006,15,2994,35,2994,35,3006,-9,21,'town']])
 assert.equal(p.roads.length,1)
 assert.deepEqual(p.trees,[[25,3000,4]])
 assert.equal(Buffer.from(p.h,'base64').length,p.rows*p.cols*2)
}
return a
`
const entry=read('engine').split('const start=')[0].replace("import * as T from 'three'",'')
const modules=[entry,mock,read('ground'),read('train').split('function service')[0],
 ...Array.from({length:16},(_,i)=>read('countries/'+i)),
 ...Array.from({length:8},(_,i)=>read('sections/'+i)),
 read('atlasdata'),test]
const survey=Function('T','assert',modules.join('\n;\n'))(T,assert)
const out=JSON.stringify(survey)
console.log('Two identical exports with changed world transforms and culling.',out.length,'bytes')
if(process.argv.includes('--write'))fs.writeFileSync('review/atlas/mock.json',out)
