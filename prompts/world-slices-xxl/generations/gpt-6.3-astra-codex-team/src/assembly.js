flush()
let composition=[]
for(let i=0;i<16;i++){
 seed=268467+75419*i
 let p=faces[i],c=countries[i],t0=performance.now()
 land(i);flush();p.userData.surfaceCount=p.children.length
 seed=683201+35273*i
 c?.build(p)
 let street=c?.views?.street||[[0,2,3200],[0,2,3100],50]
 streetPos[i]=group(p,...street[0]);cabins[i]=group(p,...(c?.views?.inside||street)[0])
 flush()
 let objects=0,instances=0,tris=0
 p.traverse(g=>{if(g.isMesh){objects++;instances+=g.count||1;tris+=(g.count||1)*(g.geometry.index?.count||g.geometry.attributes.position.count)/3}})
 if(c)composition.push([names[i],Math.round(performance.now()-t0),objects,instances,Math.round(tris/1000)])
}
for(let i=0;i<8;i++){
 seed=561002+90863*i;gallery(i)
 sections[i]=group(blades[i]);junctions[i]?.build(sections[i]);flush()
}
window.composition=composition
window.bookList=()=>[countries.map(c=>c?.views),junctions.map(c=>c?.views)]
