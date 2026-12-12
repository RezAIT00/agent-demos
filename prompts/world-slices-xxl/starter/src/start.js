if(capture)document.body.classList.add('cinema')
flush()
window.renderAt(0).then(()=>{gl.finish();window.startup=performance.now()-start;if(!capture)interaction();readyResolve()})
