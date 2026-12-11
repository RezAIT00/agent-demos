const fs=require('fs'),browser=require('./browser.cjs');
function visibleContacts(){
 const backdrop=new T.MeshBasicMaterial({color:0x000000,side:T.FrontSide}),colors=[0xff0000,0x00ff00,0x0000ff].map(color=>new T.MeshBasicMaterial({color}));
 let out=[],frame=new T.WebGLRenderTarget(width,height,{depthBuffer:true}),pixels=new Uint8Array(width*height*4);
 let restore=[];
 for(let e of hits){
  let at=e.frame/60;
  draw(at,pose(at));
  let center=balls[e.i].position.clone().project(cam),p=balls[e.i].position.clone().applyMatrix4(cam.matrixWorldInverse);
  let pixRadius=height*.5*R/(-p.z*Math.tan(cam.fov*PI/360));
  let bg=scene.background;scene.background=new T.Color(0x000000);
  scene.traverseVisible(m=>{if(!m.material)return;restore.push([m,m.material,m.visible]);if(m.material.transparent)m.visible=false;else m.material=balls.includes(m)?colors[balls.indexOf(m)]:backdrop});
  rr.setRenderTarget(frame);rr.render(scene,cam);rr.readRenderTargetPixels(frame,0,0,width,height,pixels);rr.setRenderTarget(null);
  scene.background=bg;
  let count=0;for(let i=e.i;i<pixels.length;i+=4)if(pixels[i]>245)count++;
  while(restore.length){let [m,material,v]=restore.pop();m.material=material;m.visible=v}
  out.push({element:e.id,ball:e.i,frame:e.frame,pixels:count,centreX:Math.round(width*(.5+.5*center.x)),centreY:Math.round(height*(.5-.5*center.y)),projectedRadius:Math.round(pixRadius),active:balls[e.i].visible})
 }
 return out
}
process.env.CITY_PAGE='work/camera.html';
fs.writeFileSync(process.env.CITY_PAGE,fs.readFileSync('pinball-city.html','utf8').replace('window.done();','window.visibilityCheck='+visibleContacts.toString()+';window.done();'));
browser('?render=1&draft=1&w=1080',async page=>{
 let events=await page.evaluate(()=>visibilityCheck());
 let stats={total:events.length,hasPixels:events.filter(q=>q.pixels>0).length,over100:events.filter(q=>q.pixels>100).length};
 console.log(stats,events.filter(q=>q.pixels<100));
 fs.writeFileSync('pinball/visibility.json',JSON.stringify({method:'At the exact scored frame, use the same camera and state at 1080 x 1350. Render ID colors for all three balls, opaque geometry as occluders, no transparent objects or post effects. Count the pixels for the ball that triggered the voice. This tests visibility of the ball, not the recognizability of the trigger. A drain can already have removed the ball.',stats,events},null,2))
})
