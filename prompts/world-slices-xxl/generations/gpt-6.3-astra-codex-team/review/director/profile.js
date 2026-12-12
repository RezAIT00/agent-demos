
window.metrics=[0,0,0,0]
window.profileAt=async (t,n=12,blank=false)=>{
 let c=renderer.render,tgt=renderer.setRenderTarget
 await renderAt(t)
 gl.finish()
 if(blank) renderer.render=renderer.setRenderTarget=()=>{}
 window.metrics.fill(0)
 let a=performance.now()
 for(let j=0;j<n;j++)await renderAt(t+.009*j)
 let b=performance.now()
 gl.finish()
 let count=0
 scene.traverse(o=>count++)
 let log=[...metrics,(b-a),(performance.now()-a)].map(v=>Math.round(v*10/n)/10)
 renderer.render=c;renderer.setRenderTarget=tgt
 return [...log,window.stats.calls,Math.ceil(window.stats.tri/1000),count,actors.length,lods.length]
}
window.toBenchmark=()=>{window.still=true}

window.profileActors=()=>{
 let cost=actors.map((o,i)=>({i,cost:0,who:0,name:(''+o.fn).slice(0,90)}))
 for(let n=0;n<60;n++){
 let t=n*.05+11
 for(let i=0;i<actors.length;i++){
 let a=performance.now();actors[i].fn(t);cost[i].cost+=performance.now()-a
 }
 }
 for(let o of cost){let g=actors[o.i].g;while(g&&g!==scene&&g!==core&&!faces.includes(g)&&!blades.includes(g))g=g.parent;o.who=g===core?'core':faces.includes(g)?'F'+faces.indexOf(g):blades.includes(g)?'S'+blades.indexOf(g):'other'}
 let facesCost={}
 for(let o of cost)facesCost[o.who]=(facesCost[o.who]||0)+o.cost/60
 return [facesCost,...cost.sort((a,b)=>b.cost-a.cost).slice(0,20).map(o=>[o.i,Math.round(o.cost*100/60)/100,o.who,o.name])]
}
window.refAudit=async function(){
 const hash=async a=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',a)),x=>x.toString(16).padStart(2,'0')).join('').slice(0,14)
 const pixels=new Uint8Array(4*refl.width*refl.height),src=new Uint8Array(4*W*H)
 renderer.readRenderTargetPixels(refl,0,0,refl.width,refl.height,pixels)
 gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,src)
 return [await hash(src),await hash(pixels),await hash(dctx.getImageData(0,0,drCanvas.width,drCanvas.height).data),gl.getError(),window.stats?.tri]
}
