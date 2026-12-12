import {build} from 'esbuild'
import fs from 'node:fs'
let app=['world','places','detail','camera','sound','control','pipe','survey','start'].map(x=>fs.existsSync('src/'+x+'.js')?fs.readFileSync('src/'+x+'.js','utf8'):'').join('\n')
let {outputFiles}=await build({stdin:{contents:app,resolveDir:process.cwd(),loader:'js'},bundle:true,format:'iife',minify:true,write:false,legalComments:'inline'})
let page=fs.readFileSync("src/template.html","utf8").replace('/*APP*/',()=>outputFiles[0].text.replaceAll('</script>','<\\/script>'))
fs.writeFileSync('world-slices-xxl.html',page)
console.log('Built',page.length)
