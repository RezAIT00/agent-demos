import sys,os,time;ROOT=os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))));sys.path[:0]=[ROOT+'/lib',ROOT+'/shared',ROOT+'/countries/in/scripts']
import bpy,numpy as np,math,wscommon as ws,a2lib as A,mughal as K
sc=(ws.fresh(),bpy.context.scene)[1];exec(open(ROOT+'/countries/in/scripts/in_mats.py').read());t=time.time()
for n,f,m,loc,rz in(('taj',K.taj,MAR,(0,0,0),0),('gate',K.gateway,SAN,(0,235,0),0),('mosque',K.mosque,SAN,(130,0,0),math.pi/2)):
    o=f().out(n,m,sc.collection);o.location=loc;o.rotation_euler[2]=rz;print(n,'%.1fs'%(time.time()-t),A.tris(),flush=True)
g=A.mat('gr');gr=g.out(g.bsdf((.25,.2,.12),.9));A.mesh('g',[(-900,-900,-.05),(900,-900,-.05),(900,900,-.05),(-900,900,-.05)],quads=[(0,1,2,3)],mats=[gr],coll=sc.collection)
bpy.ops.wm.save_as_mainfile(filepath=ROOT+'/countries/in/cache/taj_test.blend')
