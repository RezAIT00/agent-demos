import {build} from 'esbuild'
import fs from 'node:fs'
import path from 'node:path'
import {pathToFileURL} from 'node:url'
export async function bundle(out='world-slices-xxl.html',id=null){
 let files=['engine','light','resize','world','life','train','trainmotion','core','ground']
 let preview=id!=null, ownTest=preview&&fs.existsSync('review/'+id+'/test.js')
 let idx=+id, sect=/^s[0-7]$/.test(id),target=sect?+id.slice(1):idx
 let all=!preview||id==='all'||id==='director'||id==='geology'||id==='light'&&!ownTest
 for(let i=0;i<16;i++)if(all||!ownTest&&(i===idx||(id==='train'||id==='railcheck')&&i%8===0))files.push('countries/'+i)
 for(let i=0;i<8;i++)if(all||sect&&target===i||(id==='train'||id==='railcheck')&&i===0)files.push('sections/'+i)
 if(ownTest)files.push('../review/'+id+'/test')
 if(!preview||all)files.push('director')
 files.push('assembly')
 for(let s of ['geology','atlasdata']){
   if(!fs.existsSync('src/'+s+'.js')||(!all&&s==='geology'))continue
   if(preview&&s==='atlasdata')continue
   if(preview&&id!==s){try{new Function(fs.readFileSync('src/'+s+'.js','utf8'))}catch{continue}}
   files.push(s)
 }
 files.push('visibility','camera','bookmarks','picking','sound','control','pipe','shutter',...(preview?[]:['survey']),'start')
 let code=files.map(x=>{let file='src/'+x+'.js';if(!fs.existsSync(file)){if(!x.includes('/'))throw Error('Missing '+x);return ''}let src=fs.readFileSync(file,'utf8')
 if(preview&&x.includes('/')&&!ownTest&&x!=='countries/'+id&&x!=='sections/'+id.slice(1)){
  try{new Function(src)}catch{console.log('Draft',x);return ''}
 }
 return '\n;\n// '+x+'\n'+src}).join('\n')
 if(preview&&all)code=code.replace("c?.build(p)","try{c?.build(p)}catch(e){console.warn('INCOMPLETE',i,e.message)}").replace("junctions[i]?.build(sections[i])","try{junctions[i]?.build(sections[i])}catch(e){console.warn('INCOMPLETE section',i,e.message)}")
 if(process.env.MEASURE==='1'){
  code=code.replace('function state(t,phi=turnShape(t)){','function state(t,phi=turnShape(t)){let mark=performance.now();')
    .replace(' for(let {g,fn} of actors)', ' if(window.metrics)metrics[0]+=performance.now()-mark;mark=performance.now();for(let {g,fn} of actors)')
    .replace('scene.updateMatrixWorld();scene.matrixWorldAutoUpdate=false','if(window.metrics)metrics[1]+=performance.now()-mark;mark=performance.now();scene.updateMatrixWorld();scene.matrixWorldAutoUpdate=false;if(window.metrics)metrics[2]+=performance.now()-mark')
    .replace('visibility.select()', 'let tic=performance.now();visibility.select();if(window.metrics)metrics[3]+=performance.now()-tic')
  code+=fs.readFileSync('review/director/profile.js','utf8')
 }
 if(process.env.AUDIT_HANDOFF==='1')code+=fs.readFileSync('review/director/audit-handoff.js','utf8')
 if(process.env.FOAM_CHECK==='1')code=code.replace('function shaderGeometry(d,source){',fs.readFileSync('review/director/check-foam.js','utf8'))
 if(process.env.EYE_CHECK==='1')code+=fs.readFileSync('review/director/heights.js','utf8')
 let {outputFiles}=await build({stdin:{contents:code,resolveDir:process.cwd(),loader:'js'},bundle:true,format:'iife',minify:!preview,write:false,legalComments:'inline'})
 let page=fs.readFileSync("src/template.html","utf8").replace('/*APP*/',()=>outputFiles[0].text.replaceAll('</script>','<\\/script>'))
 fs.writeFileSync(out,page)
 console.log('Built',out,page.length)
}
if(import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href)await bundle()
