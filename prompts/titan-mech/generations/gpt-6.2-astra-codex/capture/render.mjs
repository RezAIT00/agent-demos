import {chromium} from 'playwright-core';
import {spawn} from 'node:child_process';
import path from 'node:path';
import fs from 'node:fs';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {once} from 'node:events';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const preview=process.argv.includes('--preview'),test=process.argv.includes('--test'),interactive=process.argv.includes('--interactive');
const W=preview?960:1920,H=W*9/16,folder=path.join(root,'capture');
const execPath=process.env.TITAN_BROWSER||'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const profile=path.join(folder,'edge-profile');
const browser=await chromium.launchPersistentContext(profile,{executablePath:execPath,headless:true,viewport:{width:W,height:H},deviceScaleFactor:1,args:['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-gpu-watchdog','--disable-component-update','--no-first-run','--disable-features=msEdgeSidebarV2,msEdgeFirstRunExperience']});
let encoder;
try{
 const page=browser.pages()[0];await page.route('http**/*',r=>r.abort());
 let errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
 const url=pathToFileURL(path.join(root,'titan-mech.html'));
 if(!interactive)url.search='?render=1&w='+W+(preview?'&preview=1':'');
 await page.goto(url.href,{waitUntil:'load',timeout:120000});
 if(errors.length)throw Error(errors.join('\n'));
 const renderer=await page.evaluate(()=>window.rendererInfo);console.log('Adapter:',renderer);if(!renderer?.includes('NVIDIA')||renderer.includes('SwiftShader'))throw Error('NVIDIA hardware adapter required');
 if(interactive){
  await page.keyboard.press('KeyH');await page.keyboard.press('KeyF');await page.keyboard.press('KeyC');await page.keyboard.down('KeyW');await page.waitForTimeout(6400);await page.keyboard.up('KeyW');console.log(await page.evaluate(()=>gaitState()));await page.keyboard.press('KeyR');
 }else if(preview||test){
  const frames=test?[0,420,690,870]:[0,24,66,108,150,180,222,270,299,303,330,366,397,426,447,478,480,540,612,659,660,720,780,840,899];
  for(const frame of frames){let data=await page.evaluate(f=>{window.renderFrame(f/60);return document.querySelector('canvas').toDataURL('image/png').split(',')[1]},frame);fs.writeFileSync(path.join(folder,(test?'quality':'test')+'-'+String(frame).padStart(3,'0')+'.png'),Buffer.from(data,'base64'))}
  console.log(JSON.stringify(await page.evaluate(()=>window.gaitState())));
 }else{
  const args=['-hide_banner','-loglevel','warning','-y','-f','image2pipe','-framerate','60','-vcodec','png','-i','pipe:0','-an','-vf','scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p','-c:v','libx264','-preset','medium','-threads','8','-profile:v','high','-level:v','4.2','-crf','17','-pix_fmt','yuv420p','-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709','-color_range','tv','-movflags','+faststart',path.join(folder,'picture.mp4')];
  encoder=spawn('ffmpeg',args,{stdio:['pipe','ignore','inherit'],windowsHide:true});const done=once(encoder,'exit');
  const begin=Date.now();
  for(let f=0;f<900;f++){
   const bytes=await page.evaluate(t=>{window.renderFrame(t);return document.querySelector('canvas').toDataURL('image/png').split(',')[1]},f/60);
   if(!encoder.stdin.write(Buffer.from(bytes,'base64')))await once(encoder.stdin,'drain');
   if(f%30===0)console.log('Frame',f,'/ 900, elapsed',Math.round((Date.now()-begin)/1000),'s');
  }
  encoder.stdin.end();const [code]=await done;if(code!==0)throw Error('Encoder status '+code);
  console.log(JSON.stringify(await page.evaluate(()=>gaitState())));
 }
 if(errors.length)throw Error(errors.join('\n'));
}finally{if(encoder&&encoder.exitCode===null)encoder.stdin.end();await browser.close()}

