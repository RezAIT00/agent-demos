const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url'),{chromium}=require('playwright-core');
(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--use-angle=d3d11','--ignore-gpu-blocklist','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']});
 try{
 const url=pathToFileURL(path.resolve('anima.html')).href;
 const p=await b.newPage({viewport:{width:1080,height:1350}}),errors=[],network=[];
 p.on("pageerror",e=>errors.push(e.message));p.on('requestfailed',r=>errors.push([r.url(),r.failure()?.errorText]));p.on('response',r=>{if(r.url().startsWith('https://'))network.push([r.url(),r.status()])});
 const start=Date.now();await p.goto(url);
 await p.waitForFunction(()=>window.gpu,null,{timeout:20000});
 await p.evaluate(()=>window.ready);let ready=Date.now()-start;
 const initial=await p.evaluate(()=>({gpu,words:document.body.innerText.trim(),ring:!document.querySelector('#wait').hidden,icon:!document.querySelector('#play').hidden,resolution:['width','height'].map(v=>document.querySelector('canvas')[v]),page:state().mode}));
 if(!initial.gpu.includes('4070 Ti')||initial.words||initial.ring||!initial.icon||ready>=20000)throw Error('bad opening '+JSON.stringify(initial));
 await p.click('button');await p.waitForTimeout(2600);
 const live=await p.evaluate(()=>({...state(),fps:liveStats.fps}));
 await p.goto(url+"?render=1");await p.evaluate(()=>window.ready);
 const offline=await p.evaluate(async()=>{
 let c=document.querySelector('canvas'),gl=c.getContext('webgl2'),pix=new Uint8Array(c.width*c.height*4);
 const hash=async src=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',src))).map(n=>n.toString(16).padStart(2,'0')).join('');
 let result={size:[c.width,c.height],icon:!document.querySelector('#play').hidden,ring:!document.querySelector('#wait').hidden,frames:[]};
 for(let t of [0,7.42,19.2,33,38.2,4.45,38.2,7.42,2399/60,40]){
 renderAt(t);gl.readPixels(0,0,c.width,c.height,gl.RGBA,gl.UNSIGNED_BYTE,pix);result.frames.push([t,await hash(pix)])}
 result.sound=await hash(await renderAudio());return result
 });
 const known=JSON.parse(fs.readFileSync('reproducibility.json','utf8')),master=require("crypto").createHash('sha256').update(fs.readFileSync('music.wav')).digest('hex');
 let match=known.every(([t,h])=>offline.frames.some(([a,b])=>a===t&&b===h))&&offline.frames[4][1]===offline.frames[6][1]&&master===offline.sound;
 const out={ready,initial,live,offline,network,errors,match};fs.writeFileSync('standalone.json',JSON.stringify(out,null,2));
 console.log({ready,initial,live,network,errors,match});
 if(!match||offline.icon||offline.ring||errors.length||live.fps<40)throw Error('standalone verification failed');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
