import {open} from './scout.mjs'
import fs from 'node:fs'
import {WebSocketServer} from 'ws'
import {createHash} from 'node:crypto'
import {spawnSync} from 'node:child_process'
let port=40000+Math.floor(Math.random()*9800),server=new WebSocketServer({host:'127.0.0.1',port})
let {page,browser}=await open(640,360)
let samples={}
server.on('connection',ws=>{let data=[];ws.on('message',(m,bin)=>{
 if(bin){data.push(m);ws.send('a');return}
 let mode=m.toString(),buffer=Buffer.concat(data),sha=createHash('sha256').update(buffer).digest('hex')
 if(samples[mode]&&samples[mode].sha!==sha)throw Error('audio mismatch')
 samples[mode]={sha,count:buffer.length/8,tests:(samples[mode]?.tests||0)+1}
 if(samples[mode].tests===1)fs.writeFileSync('qa/'+mode+'.f32',buffer)
 ws.send('done')
 })})
for(let k of ['wide','vertical','vertical','wide']){
 let t=Date.now()
 await page.evaluate(async([mode,port])=>{
 let sock=new WebSocket('ws://127.0.0.1:'+port)
 await new Promise(r=>sock.onopen=r)
 let buf=await window.renderAudio(mode),a=buf.getChannelData(0),b=buf.getChannelData(1)
 for(let j=0;j<a.length;j+=262144){
 let inter=new Float32Array(2*Math.min(262144,a.length-j))
 for(let i=0;i<inter.length/2;i++){inter[i*2]=a[i+j];inter[i*2+1]=b[i+j]}
 await new Promise(r=>{sock.onmessage=r;sock.send(inter)})
 }
 await new Promise(r=>{sock.onmessage=r;sock.send(mode)})
 sock.close()
 },[k,port])
 console.log(k,Date.now()-t,samples[k])
 if(k==='vertical'&&samples[k].tests===1){await page.reload();await page.evaluate(()=>window.ready)}
}
fs.writeFileSync('qa/audio-hashes.json',JSON.stringify(samples,null,2))
server.close();await browser.close()
for(let m of ['wide','vertical']){
 let r=spawnSync('ffmpeg',['-y','-loglevel','error','-f','f32le','-ac','2','-ar','48000','-i','qa/'+m+'.f32','-c:a','pcm_s24le','qa/'+m+'.wav'],{windowsHide:true})
 if(r.status)throw Error(r.stderr.toString())
}
