const {chromium}=require('playwright-core'),http=require('http'),fs=require('fs'),{spawn}=require('child_process'),{once}=require('events')
let ff,port=41000+Math.floor(Math.random()*8100),origin='http://127.0.0.1:'+port, start=Date.now()
const server=http.createServer(async(req,res)=>{
 if(req.method==='POST'){
 let data=[];for await(let part of req)data.push(part)
 let buf=Buffer.concat(data)
 if(req.url==='/frame'){if(!ff.stdin.write(buf))await once(ff.stdin,'drain')}
 else if(req.url==='/sound')fs.writeFileSync('build/master.wav',buf)
 res.end('ok');return
 }
 res.setHeader('Content-Type','text/html');res.end(fs.readFileSync('grand.html'))
})
let wss=new (require('ws').WebSocketServer)({server})
wss.on('connection',socket=>socket.on('message',data=>{ff.stdin.write(data,()=>socket.send('go'))}))
async function main(){
 server.listen(port,'127.0.0.1');await once(server,'listening')
 let [mode,...args]=process.argv.slice(2)
 let browser=await chromium.launch({channel:'msedge',headless:true,args:['--enable-gpu','--ignore-gpu-blocklist','--use-angle=d3d11','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows','--disable-gpu-vsync','--disable-frame-rate-limit']})
 try{
 let page=await browser.newPage({viewport:{width:1080,height:1350}})
 page.on('console',m=>{if(!m.text().includes('ReadPixels'))console.log(m.text().slice(0,1700))})
 page.on('pageerror',e=>console.error(e.stack))
 await page.route('https://cdn.jsdelivr.net/npm/three@0.180.0/**',route=>route.fulfill({path:'node_modules/three/'+route.request().url().split('@0.180.0/')[1],contentType:'text/javascript',headers:{'Access-Control-Allow-Origin':'*'}}))
 await page.goto(origin+'/grand.html'+(mode==='live'?'':'?render=1')+(mode==='test'?'&test&w=540':'')+(mode==='speed'?'&test':''),{waitUntil:'load'})
 await page.waitForFunction(()=>!!window.sceneInfo,null,{timeout:20000})
 await page.unrouteAll();let data=await page.evaluate(async()=>{await ready;return sceneInfo()})
 console.log(data,Date.now()-start)
 if(/swiftshader/i.test(data.gpu))throw Error('Software GL')
 if(mode==='live'){
 let report={readyMs:Date.now()-start,data}
 await page.click('#p');await page.waitForTimeout(180)
 await page.keyboard.press('e');await page.mouse.move(521,637);await page.mouse.wheel(0,-2450)
 await page.keyboard.down('Shift');await page.keyboard.down('Space');await page.keyboard.down('z');await page.waitForTimeout(380)
 await page.keyboard.up('z');await page.keyboard.up('Space');await page.keyboard.up('Shift')
 report.activeDial=await page.isVisible('#dial')
 await page.keyboard.press('t');await page.waitForTimeout(150);report.replay=!(await page.isVisible('#dial'))
 console.log(report);fs.writeFileSync('build/live.json',JSON.stringify(report))
 }else if(mode==='audio'){
 await page.evaluate(async()=>fetch('/sound',{method:'POST',body:await window.renderAudio()}).then(r=>r.text()))
 }else if(mode==='render'){
 let frames=150
 for(let j=Number(args[0]||0);j<Number(args[1]||20);j++){
 if(fs.existsSync("build/stop"))break
 let name='chunks/c'+String(j).padStart(2,'0')+'.mp4'
 if(fs.existsSync(name))continue
 ff=spawn('ffmpeg',['-v','error','-y','-f','rawvideo','-pixel_format','rgba','-video_size','1080x1350','-framerate','60','-i','-','-vf','vflip,scale=out_color_matrix=bt709:out_range=tv,format=yuv420p','-c:v','libx264','-preset','veryfast','-crf','15','-profile:v','high','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-bf','2','-g','150',name+'.tmp.mp4'],{windowsHide:true,stdio:['pipe','inherit','inherit']})
 let done=once(ff,'close')
 await page.evaluate(async([start,n])=>{
 let can=document.querySelector('canvas'),gl=can.getContext('webgl2'),arr=new Uint8Array(1080*1350*4)
 let ws=new WebSocket(location.origin.replace('http','ws')),sent=0,received=0,wake
 await new Promise(y=>ws.onopen=y);ws.onmessage=()=>{received++;if(wake){wake();wake=null}}
 for(let k=start;k<start+n;k++){
 renderAt(k/60);gl.readPixels(0,0,1080,1350,gl.RGBA,gl.UNSIGNED_BYTE,arr)
 ws.send(arr);sent++;if(sent-received>2)await new Promise(y=>wake=y)
 if(k%30===0)console.log(k,performance.now().toFixed())
 }while(received<sent)await new Promise(y=>wake=y);ws.close()},[j*frames,frames])
 ff.stdin.end();if((await done)[0])throw Error('encoder')
 fs.renameSync(name+'.tmp.mp4',name)
 console.log(name,Date.now()-start)
 }
 }else if(mode==='speed'){
 console.log(await page.evaluate(async()=>{let gl=document.querySelector('canvas').getContext('webgl2')
 let result=[]
 for(let t of [0,6,12,28,40]){
 renderAt(t);gl.finish();let t0=performance.now();for(let i=0;i<90;i++)renderAt(t+i/60)
 gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));result.push(90000/(performance.now()-t0))}
 return result}).then(result=>{fs.writeFileSync("build/fps.json",JSON.stringify(result));return result}))
 }else{
 for(let t of args){
 let p=await page.evaluate(t=>{renderAt(+t);return document.querySelector('canvas').toDataURL()},t)
 fs.writeFileSync('build/f'+t+'.png',Buffer.from(p.split(',')[1],'base64'));console.log('frame',t,Date.now()-start)
 }}
 }finally{await browser.close();server.close()}
}
main().catch(e=>{console.error(e);process.exit(1)})
