import bpy,sys,numpy as np
a=sys.argv[sys.argv.index('--')+1:]; i=bpy.data.images.load(bpy.path.abspath(a[0]) if False else __import__('os').path.abspath(a[0])); w,h=i.size; p=np.empty(w*h*4,'f4'); i.pixels.foreach_get(p); p=p.reshape(h,w,4)[...,:3]; print('EXR',w,h,p.mean(),p.max())
o=np.ones((h,w,4),'f4'); o[...,:3]=np.clip(p/float(a[2]),0,1)**.45; j=bpy.data.images.new('o',w,h); j.colorspace_settings.name='Non-Color'; j.pixels.foreach_set(o.ravel()); j.filepath_raw=__import__('os').path.abspath(a[1]); j.file_format='PNG'; j.save()
