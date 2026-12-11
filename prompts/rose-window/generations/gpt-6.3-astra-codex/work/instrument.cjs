const {open}=require('./test.cjs'),fs=require('fs'),crypto=require('crypto')
;(async()=>{
 let {browser,page}=await open('render=1&draft&w=324')
 // Evaluate the same glass painter against fresh canvases without changing the production file.
 const code=fs.readFileSync('work/film.js','utf8')
 let data=await page.evaluate(async code=>{
  let T=await import('three'),fn=code.slice(code.indexOf('const {sin'),code.indexOf('function spline'))+code.slice(code.indexOf('const filters'),code.indexOf('const makeNoise'))+';return [rose,panes]'
  let [rose,panes]=Function('T',fn)(T),maps=[rose,panes].map(t=>t.image.getContext('2d',{willReadFrequently:true}).getImageData(0,0,2048,2048).data)
  let lowest=[Infinity],highest=[0],east=[0],west=[0],south=[0],north=[0],N=0
  function glass(u,v,side){
   let map=0,a=v-(side?7.36:10.61)
   if(side&&Math.abs(u)>6){u=(u+42)%4-2+3.78;v-=3.6;map=1}
   else if(u*u+a*a<5.96**2)v=a+8
   else if(!side&&v>.22&&v<5.09&&Math.abs(u)<5.72)map=1
   else return false
   if(map)v-=.22
   let x=Math.floor(1024+128*u),y=Math.floor(2048-v*128)
   return x>=0&&x<2048&&y>=0&&y<2048&&maps[map][4*(y*2048+x)+3]>=128
  }
  function test(x,y,z,d,i){
   let X=d.x>0?8:-8,Z=d.z>0?22:-14,s=(X-x)/d.x,r=(Z-z)/d.z,side=s<r,t=side?s:r
   if(t<.0001||!glass(side?z+t*d.z:x+t*d.x,y+t*d.y,side))return
   for(let xx of [-4.64,4.64]){
    let k=(xx-x)/d.x,zz=4*Math.floor((z+k*d.z)*.25+.5)
    if(k<=0||zz===0||zz< -12||zz>20)continue
    let h=((xx-x)*d.x+(zz-z)*d.z)/(d.x*d.x+d.z*d.z)
    if(h>.53&&y+h*d.y<14.4&&Math.hypot(xx-x-h*d.x,zz-z-h*d.z)<.54)return
   }
   ++N;let record=side?(X>0?south:north):(Z>0?west:east)
   if(t>record[0])record.splice(0,record.length,t,i,x,y,z)
   if(t<lowest[0])lowest=[t,i,x,y,z]
   if(t>highest[0])highest=[t,i,x,y,z]
  }
  // Every 6th frame, grid on the two floor levels and opposing end walls
  for(let i=0;i<2400;i+=6){
   let {dir:d}=skyAt(i/60)
   if(d.y<.001)continue
   for(let xx=-79;xx<=79;xx++)for(let zz=-139;zz<=219;zz++)test(xx/10,zz>=-8?.065:0,zz/10,d,i)
   for(let xx=-79;xx<=79;xx++)for(let yy=1;yy<175;yy+=2)test(xx/10,yy/10,d.z<0?21.99:-13.99,d,i)
  }
  return {lowest,highest,east,west,south,north,N}
 },code)
 console.log(data);fs.writeFileSync('work/throw.json',JSON.stringify(data));await browser.close()
})().catch(e=>{console.error(e);process.exit(1)})
