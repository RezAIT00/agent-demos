import bpy,numpy as np,sys
for n in ('0072','0096'):
    im=bpy.data.images.load(f'{{FOLDER}}/stills/LEGS/S10_v4_{n}.exr'); w,h=im.size; a=np.empty(w*h*im.channels,'f'); im.pixels.foreach_get(a); a=a.reshape(h,w,-1)[::-1,:,:3]; np.save(f'work/LEGS/_e{n}.npy',a[130:540,560:960]); print('SIZE',w,h,im.channels)
