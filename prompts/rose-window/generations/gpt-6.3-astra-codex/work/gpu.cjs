const {open}=require('./test.cjs'),fs=require('fs')
;(async()=>{
 let {page,browser}=await open('')
 let result=await page.evaluate(()=>{
 let g=document.querySelector('canvas').getContext('webgl2'),buf=new Uint8Array(4),speeds=[]
 let sync=()=>g.readPixels(539,673,1,1,g.RGBA,g.UNSIGNED_BYTE,buf)
 for(let sec=0;sec<40;sec++){
  renderAt(sec);sync();let t=performance.now()
  for(let i=0;i<12;i++){renderAt(sec+i/12);sync()}
  speeds.push(12000/(performance.now()-t))
 }
 return {speeds,average:40/speeds.reduce((a,b)=>a+1/b,0),min:Math.min(...speeds)}
 })
 console.log(result);fs.writeFileSync('work/gpu.json',JSON.stringify(result));await browser.close()
})().catch(e=>{console.error(e);process.exit(1)})
