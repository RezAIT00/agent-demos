"""Moves finished things without rigs (agent 4). Everything is a function of the scene frame, smooth at fractional frames.
  import a4move as MV
  m=MV.mover('raft',coll,pose,820,range(690,931,4))     empty keyed with pose(frame) -> 4x4 Matrix
  MV.attach(m,[objects],pose(820))                      objects that were built in place for frame 820 now travel with it
  MV.swing(ob,lambda co: co2,'sin(frame*.15)')          one shape key between co and co2, value from an expression in `frame` (-1..1)
  MV.legs(ob)                                           walking legs for a rigid four-legged animal: returns the co function for swing()
"""
import bpy,math,numpy as np
from mathutils import Matrix
def mover(name,coll,pose,ref,frames):
    e=bpy.data.objects.new(name,None);e.empty_display_size=.4;coll.objects.link(e);e.rotation_mode='QUATERNION';last=None
    for f in frames:
        l,q,_=pose(f).decompose()
        if last is not None and q.dot(last)<0: q.negate()
        last=q.copy();e.location=l;e.rotation_quaternion=q;e.keyframe_insert('location',frame=f);e.keyframe_insert('rotation_quaternion',frame=f)
    e.matrix_world=pose(ref);return e
def attach(e,objs,M):
    I=M.inverted()
    for o in objs: o.parent=e;o.matrix_parent_inverse=I
def swing(o,fn,expr):
    me=o.data;co=np.empty(len(me.vertices)*3,'f');me.vertices.foreach_get('co',co);o.shape_key_add(name='Basis',from_mix=False);k=o.shape_key_add(name='swing',from_mix=False);k.data.foreach_set('co',np.asarray(fn(co.reshape(-1,3).astype(float)),'f').ravel());k.slider_min=-1.;k.slider_max=1.
    d=k.driver_add('value').driver;d.type='SCRIPTED';d.expression=expr;return o
def legs(o,reach=.22,hip=.50):
    def fn(c):
        z=c[:,2]-c[:,2].min();H=np.ptp(c[:,2]);w=np.clip(1-z/(hip*H),0,1);ym=(c[:,1].max()+c[:,1].min())/2;q=c.copy();q[:,1]+=reach*w*np.sign(c[:,1]-ym)*np.sign(c[:,0]+1e-9);return q
    return fn
def ends(o,amp=.10):
    """head and tail sway to opposite sides"""
    def fn(c): ym=(c[:,1].max()+c[:,1].min())/2;L=np.ptp(c[:,1])/2;u=(c[:,1]-ym)/L;q=c.copy();q[:,0]+=amp*np.sign(u)*np.clip((abs(u)-.45)/.55,0,1)**1.5;return q
    return fn
def local(o,name): q=o.copy();q.data=o.data.copy();q.name=name;return q
