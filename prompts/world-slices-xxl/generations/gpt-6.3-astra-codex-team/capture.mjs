import {open} from './scout.mjs'
import fs from 'node:fs'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {WebSocketServer} from 'ws'
const mode=process.argv[2]||'wide',vert=mode==='vertical',short=['proof','bus'].includes(mode),count=vert?1440:short?360:11520,chunk=+process.env.CHUNK||480
const dir=process.env.CHUNKDIR||'chunks'
fs.mkdirSync(dir,{recursive:true})
const file=process.env.SOURCE||'world-slices-xxl.html'
let {browser,page}=await open(1024,576,false,file)
if(!(await page.evaluate(()=>gpu.includes('NVIDIA')))) throw Error('Check hardware')
let port=40000+Math.floor(Math.random()*9900)
let server=new WebSocketServer({host:'127.0.0.1',port,perMessageDeflate:false})
let begin=+(process.argv[3]||0),finish=+(process.argv[4]||count)
try{
 for(let a=begin;a<finish;a+=chunk){
 let b=Math.min(a+chunk,finish),file=(process.env.CHUNKDIR||'chunks')+'/'+mode+'-'+String(a).padStart(5,'0'),tmp=file+'.part.mp4'
 if(fs.existsSync(file+'.mp4'))continue
 let {bavail,bsize}=fs.statfsSync('.');
 if(bavail*bsize<3e9)throw Error('Insufficient reserve')
 let start=Date.now()
 let proc=spawn('ffmpeg',['-nostdin','-loglevel','error','-y','-f','rawvideo','-pixel_format','yuv420p','-s',vert?'1080x1920':short?'1920x1080':'2560x1440','-r','60','-i','pipe:0','-an','-c:v','libx264','-profile:v','high','-preset','veryfast','-threads','16','-crf','16','-g','120','-pix_fmt','yuv420p','-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709','-color_range','tv','-movflags','+faststart',tmp],{stdio:['pipe','ignore','inherit'],windowsHide:true})
 let done=once(proc,'exit'),received=0
 server.once('connection',ws=>{ws.on('message',buf=>{
 if(buf.length!==(vert?1080*1920:short?1920*1080:2560*1440)*1.5)throw Error('bad frame')
 received++;proc.stdin.write(buf,()=>ws.send('1'))
 })})
 try{await page.evaluate(([p,a,b,m])=>window.pipeFrames(p,a,b,m),[port,a,b,mode])}finally{proc.stdin.end()}
 if((await done)[0]||received!==b-a)throw Error('bad count')
 fs.renameSync(tmp,file+'.mp4')
 let msg=[file,received,((Date.now()-start)/1000).toFixed(2)+'s',((b-a)*1000/(Date.now()-start)).toFixed(2)+' fps',(bavail*bsize/2**30).toFixed(2)+' GiB free',new Date().toISOString()].join(' ')
 console.log(msg);fs.appendFileSync('qa/capture.log',msg+'\n')
 }
}finally{server.close();await browser.close()}
