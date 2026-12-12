function resize(w,h){W=w;H=h;renderer.setSize(w,h,false);rt.setSize(w,h);res.set(w,h);cam.aspect=w/h;cam.updateProjectionMatrix()}
window.size=resize
resize(innerWidth,innerHeight)
