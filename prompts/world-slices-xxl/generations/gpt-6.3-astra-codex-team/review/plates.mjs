// Validate every local source, image size and paired PNG link in the review page.
import {chromium} from 'playwright-core'
import {pathToFileURL,fileURLToPath} from 'node:url'
import path from 'node:path'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const browser=await chromium.launch({headless:true,channel:'msedge',args:['--disable-gpu','--allow-file-access-from-files']})
try{
 const page=await browser.newPage({viewport:{width:1440,height:930}}),errors=[]
 page.on('pageerror',e=>errors.push(String(e)))
 page.on('request',req=>{if(!req.url().startsWith('file:'))errors.push(req.url())})
 await page.goto(pathToFileURL(path.resolve('review/index.html')).href)
 await page.screenshot({path:'qa/plates-desktop.jpg',quality:92})
 let tested=0
 for(let set of ['match','section','street','inside']){
  await page.click('[data-set="'+set+'"]')
  for(let j=0;j<(set==='section'?4:8);j++){
   await page.selectOption('#country',String(j))
   let {urls,natural}=await page.evaluate(async()=>{
    await Promise.all([...document.images].map(im=>im.decode()))
    return {urls:[...document.links].map(a=>a.href),natural:[...document.images].map(im=>[im.naturalWidth,im.naturalHeight])}
   })
   for(let u of urls)assert.ok(fs.existsSync(fileURLToPath(u)),u)
   assert.deepEqual(natural,[[1920,1080],[1920,1080]])
   tested++
  }
 }
 await page.click('[data-layout="split"]')
 await page.click('#scale')
 assert.equal(await page.locator('#picture').evaluate(e=>e.offsetWidth),3840)
 await page.click('#scale')
 await page.click('[data-layout="wipe"]')
 await page.setViewportSize({width:375,height:810})
 await page.screenshot({path:'qa/plates-mobile.jpg',quality:90})
 assert.ok(await page.evaluate(()=>document.body.scrollWidth<=innerWidth))
 assert.deepEqual(errors,[])
 console.log(tested+' comparisons verified offline')
}finally{await browser.close()}
