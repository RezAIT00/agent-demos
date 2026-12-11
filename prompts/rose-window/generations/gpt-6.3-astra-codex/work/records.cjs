const fs=require('fs'),{open}=require('./test.cjs'),{execFileSync}=require('child_process')
;(async()=>{
 execFileSync('node',['work/build.cjs'])
 let {browser,page}=await open('render=1&draft&w=336')
 let res=await page.evaluate(()=>{
 let out=[],max=0,speed=[],sl=[],distance=0,light=[]
 let prev=pose(0)
 for(let i=0;i<=24000;i++){
 let t=i/600,p=pose(t),{raw:s,l,hour,night,EV,dir}=skyAt(t)
 function angles(v){return [(Math.atan2(v.x,-v.z)*180/Math.PI+450)%360,Math.asin(v.y)*180/Math.PI]}
 if(i%600===0)out.push([t,hour,...angles(s),...angles(l),EV,p.ev])
 if(i>0){
 let r=Math.hypot((p.yaw-prev.yaw)*Math.cos(p.pitch),p.pitch-prev.pitch)*600*180/Math.PI
 if(r>(speed[Math.floor(t)]||0))speed[Math.floor(t)]=r
 if(t>16.08&&t<=24.13)distance+=Math.hypot(p.pos.x-prev.pos.x,p.pos.z-prev.pos.z)
 let factor=(hour-skyAt(t-1/600).hour)*3600*600;if(factor>max){max=factor;sl=[t,hour]}
 }
 prev=p
 }
 let exposures=[]
 for(let i=0;i<=40;i++){let p=pose(i),s=skyAt(i);exposures.push([i,s.hour,...anglesLocal(s.raw),...anglesLocal(s.l),s.EV,p.ev])}
 function anglesLocal(v){return [(Math.atan2(v.x,-v.z)*180/Math.PI+450)%360,Math.asin(v.y)*180/Math.PI]}
 return {out,max,sl,speed,distance}
 })
 console.log(res.max,res.sl,res.speed,res.distance);fs.writeFileSync('work/records.json',JSON.stringify(res));await browser.close()
})().catch(e=>{console.error(e);process.exit(1)})
