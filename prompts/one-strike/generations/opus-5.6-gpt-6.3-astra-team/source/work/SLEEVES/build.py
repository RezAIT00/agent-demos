import sys; sys.path[:0]=['core','work/SLEEVES']
from kote import *; from sode import *
import time; t0=time.time(); reset()
with bpy.data.libraries.load(P('publish/BODY.blend')) as (a,b): b.objects=['BODY_mesh']
bo=b.objects[0]; bo.modifiers.clear(); bm=BVHTree.FromPolygons([bo.matrix_world@v.co for v in bo.data.vertices],[p.vertices[:] for p in bo.data.polygons]); bpy.data.objects.remove(bo)
want=[a for a in args() if a in 'AB']; parts=coll('SLEEVES_instances'); parts.hide_render=True; parts.hide_viewport=False
def variants(suit,mail):
    q=np.arange(28)/28*2*np.pi; rg=inst_obj('SLEEVES_ring_'+suit,np.stack([.0028*np.cos(q),.0028*np.sin(q)*.97,.00012*np.sin(3*q)],1),.00052*(1+.10*np.exp(-((q-3.1)/.25)**2)),8,mail)
    sx=.0012; lk=inst_obj('SLEEVES_link_'+suit,np.stack([.0022*np.sign(np.cos(q))*np.abs(np.cos(q))**.85,.0017*np.sign(np.sin(q))*np.abs(np.sin(q))**.85,0*q],1),.00047,8,mail)
    b=MB(); x=np.linspace(-.0017,.0017,11); b.tube(np.stack([x,0*x,.0007-.0013*(np.abs(x)/.0017)**2.2],1),.00048*(1-.35*(np.abs(x)/.0017)**4),7); st=b.build('SLEEVES_stitch_'+suit,[M['thread']])
    for o in (rg,lk,st): parts.objects.link(o)
    return dict(ring=rg,link=lk,stitch=st)
for suit in want:
    M=K.mats(suit); A_=suit=='A'
    M['kcloth']=cloth_mat('SLEEVES_hemp_'+suit,*((hx(.0075,.0095,.019),hx(.019,.022,.036)) if A_ else (hx(.022,.012,.007),hx(.048,.029,.017))),1 if A_ else 11)
    M['lining2']=cloth_mat('SLEEVES_lining_'+suit,*((hx(.010,.011,.016),hx(.02,.021,.028)) if A_ else (hx(.03,.017,.010),hx(.05,.032,.02))),21 if A_ else 31)
    M['mail']=iron_mat('SLEEVES_mail_'+suit,hx(.055,.050,.047) if A_ else hx(.075,.060,.050),hx(.060,.024,.010) if A_ else hx(.085,.032,.012),3 if A_ else 13,.45 if A_ else .8)
    M['thread']=cord_mat('SLEEVES_thread_'+suit,*((hx(.030,.036,.055),hx(.05,.055,.07)) if A_ else (hx(.20,.17,.12),hx(.11,.09,.06))),5,braid=.0009)
    O=variants(suit,M['mail']); C=coll('SLEEVES_'+suit)
    for side,tag in ((1,'.L'),(-1,'.R')):
        sd=(101 if A_ else 211)+(0 if side>0 else 37); obs,arm=build_kote(suit,side,sd,M,bm,O,tag); obs+=build_sode(suit,side,sd,M,tag)
        for o in obs:
            C.objects.link(o); k=o.name.split('_')[2].split('.')[0]; o['wet']=dict(splints='lacquer',upperplates='lacquer',elbow='lacquer',sode='lacquer',cloth='cloth',seam='cloth',lacing='lace',sodecords='lace',mail='iron',links='iron',stitch='lace')[k]
        print(suit,tag,sum(len(o.data.polygons) for o in obs),'faces',f'{time.time()-t0:.1f}s')
# keep ring originals inside each published collection (hidden from render as originals would show): parented far below
t=bpy.data.collections.get('_tmp'); 
if t: bpy.data.collections.remove(t)
for s in want:
    for o in parts.objects: pass
bpy.ops.wm.save_as_mainfile(filepath=P(f'work/SLEEVES/build_{"".join(want)}.blend'),compress=False); print('built',f'{time.time()-t0:.1f}s')
