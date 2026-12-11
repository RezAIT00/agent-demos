const {chromium}=require("playwright-core"),fs=require("fs"),{pathToFileURL}=require('url'),path=require('path');
module.exports=async function(url,fn){
 const browser=await chromium.launch({channel:'msedge',headless:true,args:[...(process.env.UNCAP?['--disable-frame-rate-limit','--disable-gpu-vsync']:[]),'--enable-gpu','--ignore-gpu-blocklist','--use-angle=d3d11','--disable-gpu-watchdog','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows','--allow-file-access-from-files']});
 try{let page=await browser.newPage({viewport:{width:1080,height:1350}}),start=Date.now();page.on("console",m=>console.log(m.text().slice(0,1500)));page.on("pageerror",e=>console.error(e.stack));
 page.on("requestfailed",m=>console.log(m.url(),m.failure()));await page.goto(pathToFileURL(path.resolve(process.env.CITY_PAGE||"pinball-city.html")).href+url);
 console.log(await page.evaluate(()=>[document.scripts.length,document.body.innerHTML.length,!!window.renderAt]));await page.evaluate(()=>Promise.race([window.ready,new Promise((r,j)=>setTimeout(()=>j(Error("Page timeout")),25000))]));
 let gpu=await page.evaluate(()=>{let gl=document.querySelector('canvas').getContext('webgl2');return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)});
 let readyMs=Date.now()-start;console.log(gpu,readyMs);if(!/nvidia|radeon/i.test(gpu))throw Error(gpu);await fn(page,{gpu,readyMs})}finally{await browser.close()}
}
