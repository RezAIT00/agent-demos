const {chromium}=require('playwright-core'),fs=require('fs'),path=require('path'),url=require('url')
;(async()=>{
 let b=await chromium.launch({channel:'msedge',headless:true,args:['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist']})
 try{
 let p=await b.newPage({viewport:{width:1000,height:1000}}),t=Date.now()
 p.on('console',m=>console.log(m.text().slice(0,220)))
 p.on('pageerror',e=>console.error(e.message))
 p.on('requestfailed',e=>console.error(e.url(),e.failure()))
 await p.goto(url.pathToFileURL(path.resolve('grand.html')).href,{timeout:25000})
 await p.waitForFunction(()=>document.getElementById('p').className===''&&!!window.sceneInfo,null,{timeout:26000})
 let time=Date.now()-t
 console.log('File load',time)
 await p.click('#p');await p.waitForTimeout(350);await p.keyboard.press('e')
 await p.mouse.move(500,506);await p.mouse.wheel(0,-4110);await p.waitForTimeout(360)
 await p.keyboard.down('Shift');await p.keyboard.down('Space');await p.keyboard.down('u');await p.waitForTimeout(310);await p.keyboard.up('u')
 await p.keyboard.up('Space');await p.keyboard.up('Shift')
 await p.screenshot({path:'build/explore.png'})
 let dial=await p.isVisible('#dial');await p.keyboard.press('t');await p.waitForTimeout(156)
 let replay=!(await p.isVisible('#dial'))
 let d={time,dial,replay,scene:await p.evaluate(()=>sceneInfo())};console.log(d);fs.writeFileSync('build/file.json',JSON.stringify(d))
 }finally{await b.close()}
})()
