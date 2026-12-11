const fs=require('fs'),{open}=require('./test.cjs'),{execFileSync}=require('child_process')
;(async()=>{
 execFileSync('node',['work/build.cjs'])
 let {browser,page}=await open('render=1&draft&w=288')
 await page.evaluate(async()=>{window.ab=await renderAudio()})
 let list=[]
 for(let j=0;j<40;j+=4){
  let chunk=await page.evaluate(j=>{let a=new Float32Array(384000);for(let k=0;k<2;k++){let b=ab.getChannelData(k);for(let i=0;i<192000;i++)a[i*2+k]=b[j*48000+i]}return new Uint8Array(a.buffer).toBase64()},j)
  list.push(Buffer.from(chunk,'base64'))
 }
 fs.writeFileSync('work/score.f32',Buffer.concat(list));await browser.close()
})().catch(e=>{console.error(e);process.exit(1)})
