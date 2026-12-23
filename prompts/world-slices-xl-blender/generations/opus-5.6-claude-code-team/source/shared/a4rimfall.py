"""Preview only: hangs the US rim fall where world/around_build.py will put it once cache/rimwater.json is renewed (same settings as there). Use before the still script: --python shared/a4rimfall.py"""
import sys,os,math
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));sys.path[:0]=[R+'/shared',R+'/lib']
import bpy,numpy as np,water as W
o=bpy.data.objects.get('us_river')
if o:
    c=np.empty(len(o.data.vertices)*3,'f');o.data.vertices.foreach_get('co',c);c=c.reshape(-1,3);r=np.hypot(c[:,0],c[:,1]);e=c[np.abs(r-1199.6)<.6];a=1200*np.arctan2(e[:,0],e[:,1]);a0,a1,z=a.min(),a.max(),float(np.median(e[:,2]));h=(a0+a1)/2400;wi=a1-a0;C=bpy.data.collections.new('PREVIEW_RIMFALL');bpy.context.scene.collection.children.link(C)
    W.fall('WS_RF_prev',C,(1200.4*math.sin(h),1200.4*math.cos(h),z+.25),math.degrees(h),wi,430.,v0=4.8,layers=4,clumps=0,mist=0,to_mist=260,density=.8,seed=3,spread=.10,strands=.9);print('RIMFALL preview',round(a0),round(a1),round(z,1))
