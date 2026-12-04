/* ============================== GROUNDING + BOOT ============================== */
ISLE.traverse(o=>{
  if(o.userData && o.userData.grounded!==undefined && o.parent===ISLE){
    o.position.y = groundH(o.position.x, o.position.z) + o.userData.grounded;
  }
});

/* ---- final frame / loop ---- */
function frame(t){ pose(t); render(); }
if(RENDER){
  pose(0); render();
  window.renderAt = (t)=>{ frame(t); };
  window.__ready = true;
  window.__info = {tris: renderer.info.render.triangles, calls: renderer.info.render.calls};
}else{
  let start=performance.now();
  (function loop(){
    const t=((performance.now()-start)/1000)%LOOP;
    frame(t);
    requestAnimationFrame(loop);
  })();
}
</script>
</body>
</html>
