const {open}=require('./test.cjs'),fs=require('fs'),{execFileSync}=require('child_process')
;(async()=>{
execFileSync('node',['work/build.cjs'])
let {page,browser}=await open(process.argv[2]=='bench'?'render=1&draft&w=1080':'render=1&draft&w=336')
if(process.argv[2]=='bench'){
 let r=await page.evaluate(()=>{
 let g=document.querySelector('canvas').getContext('webgl2'),a=[]
 for(let t of [0,4,7,11,16,19,22,24,28,34]){
 let p=new Uint8Array(4);renderAt(t);g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,p);let start=performance.now()
 for(let i=0;i<30;i++)renderAt(t+i/60)
 g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,p);a.push([t,30000/(performance.now()-start)])}
 return a})
 console.log(r);fs.writeFileSync('work/bench.json',JSON.stringify(r));await browser.close();return
}
let report=await page.evaluate(()=>{
 let g=document.querySelector('canvas').getContext('webgl2'),w=g.canvas.width,h=g.canvas.height,p=new Uint8Array(w*h*4),a=[]
 for(let i=0;i<400;i++){
 renderAt(i/10);g.readPixels(0,0,w,h,g.RGBA,g.UNSIGNED_BYTE,p)
 let bins=new Array(12).fill(0),val=0,n=0
 for(let j=0;j<p.length;j+=4){
 let r=p[j],g=p[j+1],b=p[j+2],v=Math.max(r,g,b),d=v-Math.min(r,g,b)
 val+=v;if(v<64||d<v*.35)continue
 let k=v===r?(g-b)/d:(v===g?2+(b-r)/d:4+(r-g)/d)
 bins[Math.floor(((k+6)%6)*2)]++;n++
 }
 a.push([i/10,val/(w*h*255),bins.filter(x=>x>=n*.03).length,bins.filter(x=>x>=w*h*.03).length,...bins.map(x=>+(x*100/(w*h)).toFixed(1))])
 }
 return a})
fs.writeFileSync('work/pilot.json',JSON.stringify(report))
console.log('min',Math.min(...report.map(x=>x[1])),Math.min(...report.slice(0,50).map(x=>x[1])))
for(let a of report)if(a[3]<(a[0]<5?4:3)||a[1]<(a[0]<5?.3:.13))console.log(a.join(' '))
await browser.close()
})().catch(e=>{console.error(e);process.exit(1)})
