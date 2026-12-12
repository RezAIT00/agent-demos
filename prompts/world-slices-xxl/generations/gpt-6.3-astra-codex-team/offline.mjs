import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {pathToFileURL} from 'node:url'
import path from 'node:path'
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--enable-gpu','--ignore-gpu-blocklist','--use-angle=d3d11','--disable-features=CalculateNativeWinOcclusion','--disable-background-timer-throttling','--disable-renderer-backgrounding']})
const report={requested:[],errors:[],rooms:[],viewport:[412,880]}
try{
 const context=await browser.newContext({viewport:{width:412,height:880},hasTouch:true,isMobile:true,deviceScaleFactor:1,offline:true})
 const page=await context.newPage()
 page.setDefaultTimeout(90000)
 page.on('request',r=>{if(!/^file:|^blob:|^data:/.test(r.url()))report.requested.push(r.url())})
 page.on('pageerror',e=>report.errors.push(String(e)))
 await page.goto(pathToFileURL(path.resolve(process.env.SOURCE||'world-slices-xxl.html')).href)
 await page.evaluate(()=>window.ready)
 await page.waitForFunction(()=>window.live&&window.startup)
 report.renderer=await page.evaluate(()=>gpu)
 report.accessible=await page.evaluate(()=>Array.from(document.querySelectorAll('button,select,input,[role=slider]')).every(n=>n.getAttribute('aria-label')||n.textContent.trim()||n.title))
 assert.equal(report.accessible,true)
 await page.screenshot({path:'qa/touch-opening.jpg',quality:96})
 await page.tap('#open')
 await page.selectOption('#country','1')
 await page.screenshot({path:'qa/touch-menu.jpg',quality:96})
 await page.tap('[data-act="action"]')
 await page.tap('#open')
 await page.tap('[data-act="inside"]')
 await page.waitForTimeout(330)
 await page.touchscreen.tap(208,370)
 report.tapped=await page.evaluate(()=>live.details().switches[1])
 await page.waitForTimeout(1080)
 await page.screenshot({path:'qa/touch-oven.jpg',quality:96})
 await page.tap('#open')
 await page.tap('[data-act="0"]')
 await page.waitForTimeout(1510)
 let arc=await page.locator('#turner').boundingBox()
 await page.touchscreen.tap(arc.x+.5*arc.width,arc.y+14)
 await page.waitForTimeout(260)
 report.arc=await page.evaluate(()=>live.details().phase)
 assert.ok(Math.abs(report.arc-.5)<.02)
 await page.screenshot({path:'qa/touch-hold.jpg',quality:94})
 report.rooms=await page.evaluate(async()=>{
  let rooms=[],next=()=>new Promise(ok=>requestAnimationFrame(ok))
  for(let i=0;i<16;i++){
   live.choose(i);live.arrive('action')
   await next()
   live.arrive('inside');await next()
   let before=live.details(),label=document.querySelector('[data-act=use]').textContent
   live.perform('use');await next()
   let changed=live.details().switches[i]!==before.switches[i]
   live.perform('use');await next()
   rooms.push({frame:before.frame,label,changed,restored:live.details().switches[i]===before.switches[i]})
  }
  return rooms
 })
 await page.tap('#open')
 await page.tap('[data-act="v"]')
 await page.waitForFunction(()=>live.details().status==='film'&&live.details().t>.2&&!live.details().paused)
 await page.screenshot({path:'qa/touch-film.jpg',quality:95})
 await page.touchscreen.tap(220,350);await page.waitForTimeout(250)
 report.steer=await page.evaluate(()=>live.details().status)
 assert.equal(report.steer,'orbit')
 assert.equal(report.rooms.length,16)
 assert.ok(report.rooms.every(v=>v.changed&&v.restored&&v.label))
 assert.ok(report.tapped)
 assert.ok(!report.requested.length&&!report.errors.length)
 console.log('Disconnected test passed',report.rooms.length,'room toggles',report.arc,report.renderer)
}finally{
 fs.writeFileSync('qa/offline.json',JSON.stringify(report,null,2))
 await browser.close()
}
