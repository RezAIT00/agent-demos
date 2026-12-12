// Master runner for both films or one mode. All generated paths stay within the project.
import {spawnSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {fileURLToPath} from 'node:url'
import fs from 'node:fs'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const modes=process.argv.slice(2)
if(!modes.length)modes.push('vertical','wide')
if(modes.some(k=>!['vertical','wide'].includes(k)))throw Error('Use vertical or wide.')
if(['SOURCE','CHUNK','CHUNKDIR','MUXDIR','TRY'].some(k=>process.env[k]))throw Error('Remove test overrides before master capture.')
const signature=()=>createHash('sha256').update(fs.readFileSync('world-slices-xxl.html')).digest('hex')
const id=signature()
fs.mkdirSync('chunks',{recursive:true})
fs.mkdirSync('qa',{recursive:true})
const label='chunks/build.txt'
if(fs.existsSync(label)){
 if(fs.readFileSync(label,'utf8').trim()!==id)throw Error('Archive old chunks before rendering a different version.')
}else{
 if(fs.readdirSync('chunks').some(k=>k.endsWith('.mp4')))throw Error('Found unlabelled chunks.')
 fs.writeFileSync(label,id+'\n')
}
function execute(args,log){
 const dest=fs.openSync('qa/'+log+'.log','a')
 try{
  const {status,error}=spawnSync(args[0],args.slice(1),{windowsHide:true,stdio:['ignore',dest,dest]})
  if(status!==0)throw error||Error('See qa/'+log+'.log')
 }finally{fs.closeSync(dest)}
}
function record(msg){let line=new Date().toISOString()+' '+msg+' '+id;console.log(line);fs.appendFileSync('qa/production.log',line+'\n')}
for(let k of modes){
 if(signature()!==id)throw Error('Build changed')
 record('start '+k)
 const capture=k==='wide'&&process.env.PAIRED==='1'?'capture-pair.mjs':'capture.mjs'
 execute([process.execPath,'qa-task.mjs',capture,k],k+'-encode')
 execute(['python','mux.py',k],k+'-mux')
 record('muxed '+k)
}
