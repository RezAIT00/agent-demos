const browser=require('./browser.cjs'),fs=require('fs');require('./make.cjs');
browser('?render=1'+(process.env.FULL?'':'&draft=1&w='+(process.env.W||640)),async page=>{
 let start=Date.now();for(let t of process.argv.slice(2)){
 let result=await page.evaluate(t=>{renderAt(+t);return document.querySelector('canvas').toDataURL("image/jpeg",.96).split(',')[1]},t);fs.writeFileSync('work/v'+t+'.jpg',Buffer.from(result,'base64'));console.log(t,Date.now()-start)}
})
