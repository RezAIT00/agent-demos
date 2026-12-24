import bpy,sys,numpy as np
a=sys.argv[sys.argv.index("--")+1:]
for i,o,w in zip(a[::3],a[1::3],a[2::3]):
    im=bpy.data.images.load(i); W,H=im.size; k=max(1,W//int(w)); p=np.empty(W*H*4,np.float32); im.pixels.foreach_get(p); p=p.reshape(H,W,4)[:H//k*k,:W//k*k].reshape(H//k,k,W//k,k,4).mean((1,3)); print(i,p[...,:3].mean((0,1)),p.max())
    p[...,:3]=np.clip(p[...,:3]*1.6,0,1)**(1/2.2); p[...,3]=1; q=bpy.data.images.new("o",W//k,H//k); q.pixels.foreach_set(p.astype(np.float32).ravel()); q.filepath_raw=o; q.file_format='PNG'; q.save()
