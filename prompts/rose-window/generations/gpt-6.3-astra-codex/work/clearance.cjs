const {open}=require('./test.cjs'),fs=require('fs')
;(async()=>{
 const {page,browser}=await open('render=1&draft&w=144')
 const town=fs.readFileSync('work/town.js','utf8'),film=fs.readFileSync('work/film.js','utf8')
 let result=await page.evaluate(async({town,film})=>{
 const T=await import('three')
 const batches=Function('T',film.slice(film.indexOf('const {sin'),film.indexOf('function spline'))+
 film.slice(film.indexOf('const filters'),film.indexOf('const uniforms'))+'const mat=new T.MeshBasicMaterial(),scene=new T.Scene(),uniforms={punts:{value:Array.from({length:12},()=>V())}};'+town+';return batches;')(T)
 // Rounded distances to fully raised object bounds. Follow the main translations.
 const candidates=[]
 for(let b of batches){
  let a=b.geometry.attributes.loc.data.array
  for(let i=0;i<a.length;i+=20){
    let row=a.slice(i,i+20)
    if(Math.abs(row[0])>.23+row[8]||row[2]<-1.24-row[10]||row[2]>1.33+row[10]||row[1]>.35+row[9])continue
    let [x,y,z,k,u,v,w,q,l,h,d,limit,ax,ay,az,move,r,g,bb,phase]=row
    if(k<0)continue
    let inv=new T.Quaternion(u,v,w,q).invert()
    candidates.push({x,y,z,k,l,h,d,inv,move,phase,bound:.5*Math.hypot(l,h,d)})
  }
 }
 let closest=1,nearby=null,samples=0,inside=0,p=new T.Vector3()
 for(let i=0;i<=1932;i++){
  let t=16.08+i/240,s=t*Math.PI*2,{pos}=pose(t)
  samples++
  for(let a of candidates){
    let dz=pos.z-a.z,dx=pos.x-a.x,dy=pos.y-a.y
    if(Math.abs(dz)>a.bound+.165||Math.abs(dx)>a.bound+.18)continue
    if(a.move===8)dz-=.023*Math.sin(s*.05+a.phase)
    if(a.move===2)dz-=.042*Math.sin(s*.025+a.phase)
    if(a.move===13)dz-=.079*Math.sin(s*.05+a.phase*.24+2.27)
    if(a.move===7){dz-=.12*Math.sin(s*.075+a.phase);dx-=.13*Math.cos(s*.075+a.phase);dy-=.012*Math.sin(s*.45+a.phase)}
    if(dx*dx+dy*dy+dz*dz>(a.bound+closest)**2)continue
    p.set(dx,dy,dz).applyQuaternion(a.inv)
    let sep=Math.hypot(Math.max(0,Math.abs(p.x)-a.l*.5),Math.max(0,Math.abs(p.y)-a.h*.5),Math.max(0,Math.abs(p.z)-a.d*.5))
    if(sep===0)inside++
    if(sep<closest){closest=sep;nearby={t,pos,a}}
  }
 }
 return {total:batches.reduce((n,b)=>n+b.geometry.instanceCount,0),samples,candidates:candidates.length,inside,closest,nearby}
 },{film,town})
 console.log(result);fs.writeFileSync('work/clearance.json',JSON.stringify(result,null,2))
 await browser.close()
})().catch(e=>{console.error(e);process.exit(1)})
