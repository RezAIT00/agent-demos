if(capture)document.body.classList.add('cinema')
flush()
// Upload distant terrain and compile the overview programs during live startup.
if(!capture){
 renderer.setRenderTarget(shadow);renderer.clear();renderer.setRenderTarget(null)
 state(0);route(9.65);draw();gl.finish()
 liveTick=0
}
window.renderAt(0).then(()=>{gl.finish();window.startup=performance.now()-start;if(!capture)interaction();readyResolve()})
