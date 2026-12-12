import {chromium} from 'playwright-core'
import fs from 'node:fs'
import path from 'node:path'
import {pathToFileURL} from 'node:url'
export async function open(w,h,live=false,file="world-slices-xxl.html"){
 let browser=await chromium.launch({channel:'msedge',headless:true,args:['--enable-gpu','--ignore-gpu-blocklist','--use-angle=d3d11','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows','--disable-features=CalculateNativeWinOcclusion','--no-first-run','--allow-file-access-from-files']})
 let page=await browser.newPage({viewport:{width:w,height:h}})
 page.on('console',msg=>{if(msg.type()!=='warning'||!msg.text().includes('stall'))console.log(msg.type(),msg.text().slice(0,3700))})
 page.on('pageerror',e=>console.error(e))
 let failure;page.on('pageerror',e=>failure=e)
 page.setDefaultTimeout(90000)
 try{await page.goto(pathToFileURL(path.resolve(file)).href+(live?'':'?render=1'))
 if(failure)throw failure
 await page.waitForFunction(()=>!!window.startup,null,{timeout:90000})
 console.log(await page.evaluate(()=>[window.gpu,window.startup]))
 }catch(e){await browser.close();throw failure||e}
 return {browser,page}
}
export async function save(page,file,quality=.94){
 let str=await page.evaluate(q=>document.querySelector('canvas').toDataURL(q?'image/jpeg':'image/png',q).split(',')[1],quality)
 fs.writeFileSync(file,Buffer.from(str,'base64'))
}
if(process.argv[1].endsWith('scout.mjs')){
 let v=process.argv.includes('-v'),w=+(process.env.W||768),h=w*9/16
 let {page,browser}=await open(v?h:w,v?w:h)
 for(let t of process.argv.slice(2).filter(a=>a!=='-v')){
 await page.evaluate(([t,m])=>window.renderAt(t,m),[+t,v?'vertical':'wide'])
 await save(page,'qa/'+(v?'v':'s')+t+'.jpg')}
 console.log('ms/frame',await page.evaluate(async()=>{let t=performance.now();for(let i=0;i<60;i++)await renderAt(16+i/60);document.querySelector('canvas').getContext('webgl2').finish();return (performance.now()-t)/60}))
 await browser.close()
}
