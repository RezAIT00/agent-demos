const {chromium}=require('playwright-core'),fs=require('fs'),{pathToFileURL}=require('url'),{execFileSync}=require('child_process')
const args=[...(process.env.UNCAPPED?['--disable-frame-rate-limit','--disable-gpu-vsync']:[]),'--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist','--force-high-performance-gpu','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']
async function open(params){
 let browser=await chromium.launch({headless:true,channel:'msedge',args})
 let page=await browser.newPage()
 page.on('console',m=>{if(!m.text().includes('GPU stall'))console.log(m.type(),m.text().slice(-2000))});page.on('pageerror',e=>console.error(e))
 let start=Date.now()
 await page.goto(pathToFileURL(process.cwd()+'/rose-window.html').href+'?'+params)
 await page.waitForFunction(()=>typeof renderAt==='function',undefined,{timeout:22000})
 await page.evaluate(()=>ready)
 console.log(await page.evaluate(()=>{let g=document.querySelector('canvas').getContext('webgl2');return g.getParameter(g.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)}),'ready',Date.now()-start)
 return {browser,page}
}
module.exports={open}
if(require.main===module)(async()=>{
 execFileSync('node',['work/build.cjs'])
 let {browser,page}=await open('render=1&w='+(process.env.W||640)+(process.env.FULL?'':'&draft'))
 for(let t of process.argv.slice(2)){
 let start=Date.now()
 let img=await page.evaluate(t=>{renderAt(+t);return document.querySelector('canvas').toDataURL('image/png').split(',')[1]},t)
 fs.writeFileSync('work/t'+t+'.png',Buffer.from(img,'base64'));console.log(t,Date.now()-start)
 }
 await browser.close()
})().catch(e=>{console.error(e);process.exit(1)})
