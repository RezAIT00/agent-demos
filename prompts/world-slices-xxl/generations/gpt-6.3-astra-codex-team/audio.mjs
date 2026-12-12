// node audio.mjs — exercise the bundled WebAudio API twice, in opposite order.

// The second page has fresh workers and an empty musicCache.

import fs from 'node:fs'

import path from 'node:path'

import {fileURLToPath} from 'node:url'

import {once} from 'node:events'

import {WebSocketServer} from 'ws'

import {createHash} from 'node:crypto'

import {spawnSync} from 'node:child_process'



export async function captureAudio(page,savePCM){

  const port=40000+Math.floor(Math.random()*9800)

  const server=new WebSocketServer({host:'127.0.0.1',port,maxPayload:262144*8})

  const samples={}

  let expected,frames

  try{

    await once(server,'listening')

    server.on('connection',ws=>{

      const mode=expected,bytes=frames*8,previous=samples[mode]

      const hash=createHash('sha256')

      // On the second pass only the running hash is needed.

      const pcm=previous?null:Buffer.allocUnsafe(bytes)

      let used=0

      ws.on('error',()=>ws.terminate())

      ws.on('message',(m,bin)=>{

        try{

          if(bin){

            if(m.length%8||used+m.length>bytes)throw Error('Unexpected PCM chunk size')

            hash.update(m)

            if(pcm)m.copy(pcm,used)

            used+=m.length

            ws.send('a')

            return

          }

          if(m.toString()!==mode||used!==bytes)throw Error('Audio mode or duration mismatch')

          const sha=hash.digest('hex')

          if(previous&&previous.sha!==sha)throw Error(mode+' audio mismatch after reload')

          if(pcm)savePCM(mode,pcm)

          samples[mode]={sha,count:used/8,tests:(previous?.tests||0)+1}

          ws.send('done')

        }catch(error){ws.send(error.message)}

      })

    })

    for(const mode of ['wide','vertical','vertical','wide']){

      const started=Date.now()

      expected=mode

      frames=48000*(mode==='wide'?192:24)

      await page.evaluate(async([mode,port,frames])=>{

        const buffer=await window.renderAudio(mode)

        if(buffer.length!==frames||buffer.numberOfChannels!==2||buffer.sampleRate!==48000){

          throw Error(mode+' must be stereo at 48 kHz with '+frames+' sample frames')

        }

        const l=buffer.getChannelData(0),r=buffer.getChannelData(1)

        const socket=new WebSocket('ws://127.0.0.1:'+port)

        const exchange=(data,ack)=>new Promise((resolve,reject)=>{

          socket.onerror=socket.onclose=()=>reject(Error('Audio transfer interrupted'))

          socket.onmessage=e=>e.data===ack?resolve():reject(Error(String(e.data)))

          if(data===null)socket.onopen=resolve

          else socket.send(data)

        })

        try{

          await exchange(null)

          for(let j=0;j<frames;j+=262144){

            const n=Math.min(262144,frames-j),inter=new Float32Array(n*2)

            for(let i=0;i<n;i++){

              const a=l[j+i],b=r[j+i]

              if(!(Math.abs(a)<1&&Math.abs(b)<1))throw Error(mode+' invalid or clipped PCM at '+(j+i))

              inter[2*i]=a;inter[2*i+1]=b

            }

            await exchange(inter,'a')

          }

          await exchange(mode,'done')

        }finally{socket.close()}

      },[mode,port,frames])

      console.log(mode,Date.now()-started,samples[mode])

      if(mode==='vertical'&&samples[mode].tests===1){

        await page.reload()

        await page.evaluate(()=>window.ready)

      }

    }

    return samples

  }finally{

    for(const ws of server.clients)ws.terminate()

    server.close()

  }

}



async function main(){

  const {open}=await import('./scout.mjs')

  fs.mkdirSync('qa',{recursive:true})

  const {page,browser}=await open(640,360,false,process.env.SOURCE)

  try{

    const samples=await captureAudio(page,(mode,pcm)=>fs.writeFileSync('qa/'+mode+'.f32',pcm))

    fs.writeFileSync('qa/audio-hashes.json',JSON.stringify(samples,null,2))

  }finally{await browser.close()}

  for(const mode of ['wide','vertical']){

    const r=spawnSync('ffmpeg',['-y','-loglevel','error','-f','f32le','-ac','2','-ar','48000',

      '-i','qa/'+mode+'.f32','-c:a','pcm_s24le','qa/'+mode+'.wav'],{windowsHide:true})

    if(r.error||r.status!==0)throw r.error||Error(r.stderr.toString())

  }

}

if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))await main()
