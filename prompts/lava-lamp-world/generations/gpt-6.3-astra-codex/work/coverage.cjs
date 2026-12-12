// Diagnostic only. Use a per-inhabitant ID and z-buffer instead of the beauty pass.
const {chromium}=require('playwright-core'),fs=require('fs'),path=require('path'),{pathToFileURL}=require('url');
(async()=>{
 let b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--use-angle=d3d11','--ignore-gpu-blocklist']});
 try{
  let page=await b.newPage({viewport:{width:1080,height:1350}});page.on('pageerror',e=>console.error(e));page.on('console',s=>{if(s.type()==='error')console.error(s.text())});
  let html=fs.readFileSync('lava-lamp-world.html','utf8')
   .replace('const shapes=', 'let serial=0;const shapes=')
   .replace('const s=R(),pick=', 'const s=R();serial++;const pick=')
   .replace("ar.l.push(h,i,j,l)","ar.l.push(h,i,j,l);(ar.ids??=[]).push(k>=20&&k<29?serial:0)")
   .replace("g.setAttribute('ink',", "g.setAttribute('inhabitant',new G.InstancedBufferAttribute(new Float32Array(a.ids),1));g.setAttribute('ink',")
   .replace('attribute vec4 ink;', 'attribute float inhabitant;attribute vec4 ink;')
   .replace('varying vec4 detail;','varying vec4 detail; flat varying vec2 personId;')
   .replace('c=ink.rgb;st=uv;', 'float tag = inhabitant;personId=vec2(floor(tag/256.),mod(tag,256.));c=ink.rgb;st=uv;')
   .replace('gl_FragColor=vec4(liquid(max(col,.0)*pwr,wp),1.);','gl_FragColor=(k>=20.&&k<29.)?vec4(personId/255.,(info.x+1.)/255.,1.):vec4(0.,0.,0.,1.);')
   .replace('float steam=', 'discard;float steam=')
   .replace('else if(k==29.){gl_FragColor=', 'else if(k==29.){discard;gl_FragColor=')
   .replace('renderAt(0);','sky.visible=false;window.tagCount=serial;window.drawIDs=t=>{pose(t);gpu.setRenderTarget(null);gpu.render(sea,camera)};');
  const url=pathToFileURL(path.resolve('lava-lamp-world.html')).href;
  await page.route('**/lava-lamp-world.html*',route=>route.fulfill({contentType:'text/html',body:html}));
  await page.goto(url+'?render=1&draft&w=1080');await page.evaluate(()=>ready);
  const samples=await page.evaluate(async()=>{
    let results=[],g=document.querySelector('canvas').getContext('webgl2'),rgba=new Uint8Array(1080*1350*4);
    for(let j=0;j<400;j++){
     let t=j/10;
     if(t>=30&&t<38.7){results.push([t,0,0,0,0,0,0]);continue}
     drawIDs(t);g.readPixels(0,0,1080,1350,g.RGBA,g.UNSIGNED_BYTE,rgba);
     let people=new Map();
     for(let i=0;i<rgba.length;i+=4){
       let id=rgba[i]*65536+rgba[i+1]*256+rgba[i+2];if(!id)continue;
       let y=(i/4320)|0;if(y<162)continue;
       let p=people.get(id);if(p){p[1]=y;p[2]++}else people.set(id,[y,y,1]);
     }
     let sizes=[...people.values()].filter(([lo,hi,n])=>n>=14).map(([lo,hi])=>hi-lo+1);
     results.push([t,...[8,12,16,20,24,32].map(h=>sizes.filter(n=>n>=h).length)])
    }return results
  });
  let tags=await page.evaluate(()=>[tagCount,data.worlds.reduce((n,w)=>n+w.people,0)]);
  if(tags[0]!==tags[1])throw Error('ID tag collision '+tags);
  let counts={};
  for(let [k,height] of [8,12,16,20,24,32].entries()){
   counts[height]={};for(let n of [1,3,5,10])counts[height][n]=samples.filter(x=>x[k+1]>=n).length/10
  }
  console.log(counts);fs.writeFileSync('work/coverage.json',JSON.stringify({uniqueTags:tags[0],definition:'Visible bboxes from a character ID and depth diagnostic at 1080x1350, 10 Hz. Discard bottom 12%, require >=14 visible pixels per character. Rows are seconds, counts at heights 8/12/16/20/24/32. External bedroom assigned zero.',counts,samples},null,2))
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
