import sys; sys.path.insert(0,'core'); from common import *; import armour_kit as K, numpy as np
reset(); setup_render(w=1280,h=720,spp=48); c=coll('T')
for suit,x0 in (('A',-.085),('B',.085)):
    M=K.mats(suit); mb=K.MB(); L=[]; np.random.seed(1)
    for i in range(4):
        a=np.linspace(-1,1,12); W=.075+.003*i
        C=np.stack([np.stack([x0+a*W,-.02-.006*i+ .035*a**2+0*a+dy,np.full(12,.12-.032*i-z)],1) for z,dy in ((0,-.0045),(.022,-.001),(.045,.002))],1)
        l=K.Lame(C,pitch=.009 if suit=='B' else None,top='kozane' if suit=='B' else None,seed=i+10*(suit=='B'),flip=False); l.add(mb,M['lacquer']); L.append(l)
    print('normal y',L[0].N[:,3,1].mean(),L[0].L,L[0].H)
    for i in range(3):
        if suit=='A': K.lace_sugake(mb,M['lace'],L[i],L[i+1],[.08,.5,.92],seed=i,broken=.1)
        else: K.lace_kebiki(mb,M['lace'],L[i],L[i+1],seed=i)
    K.stitches(mb,M['lace'],L[3],t=.034,seed=2)
    K.cord(mb,M['cord'],[[x0-.07,-.05,-.055],[x0,-.055,-.06],[x0+.07,-.05,-.05]],.003)
    K.tassel(mb,M['cord'],(x0+.07,-.05,-.05),.05,.007); K.tube(mb,M['gold'],[[x0-.075,-.04,-.03],[x0+.04,-.055,-.032]],.0018); print(suit,mb.faces()); mb.object('T_'+suit,c)
for o in c.objects: o.data.attributes['rco'].data.foreach_set('vector',(np.array([v.co for v in o.data.vertices])+[0,0,1.2]).astype('f').ravel())
night_studio((0,0,.03),.25); camera((.03,-.62,.10),(0,0,.02),58); render('stills/CUIRASS/kit_night.png')
for o in list(bpy.data.objects):
    if o.type=='LIGHT': bpy.data.objects.remove(o)
night_studio((0,0,.03),.25,neutral=True); render('stills/CUIRASS/kit_neutral.png')
