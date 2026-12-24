import bpy,sys,os,numpy as np
for a in sys.argv[sys.argv.index('--')+1:]:
    i=bpy.data.images.load(os.path.abspath(a)); w,h=i.size; p=np.empty(w*h*4,'f4'); i.pixels.foreach_get(p); p=p.reshape(h,w,4)[::-1,:,:3]; L=p.max(-1)
    q=L[int(h*.35):,:int(w*.30)]; print('CLIP',os.path.basename(a),w,h,'left-mane pct50/75/90/99',np.percentile(q,[50,75,90,99]).round(2),'>1: %.1f%%'%((q>1).mean()*100),'frame >1: %.2f%%'%((L>1).mean()*100),'median all',np.median(L).round(3))
