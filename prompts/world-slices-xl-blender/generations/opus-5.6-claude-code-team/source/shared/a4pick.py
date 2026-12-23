"""What is at this pixel? blender -b X.blend --python shared/a4pick.py -- <cam.json> <res> f927:740,600;800,650 name=x,y,z:x,y,z:lens:px,py;...   prints object, material, distance, place"""
import sys,os,json,math
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));sys.path.insert(0,R+'/lib')
import bpy,wscommon as ws
from mathutils import Vector
a=sys.argv[sys.argv.index('--')+1:];C=json.load(open(a[0]));C=C['camera'] if isinstance(C,dict) else C;W,H=(int(v) for v in a[1].split('x'));sc=bpy.context.scene
for vl in sc.view_layers: pass
for it in a[2:]:
    if '=' in it: n,v=it.split('=');p=v.split(':');pos,look=[Vector([float(x) for x in s.split(',')]) for s in p[:2]];lens=float(p[2]);px=p[3];roll=0.
    else: n,px=it.split(':');f=float(n[1:]);C.sort(key=lambda c:c['f']);k=max([c for c in C if c['f']<=f] or C[:1],key=lambda c:c['f']);k2=min([c for c in C if c['f']>f] or C[-1:],key=lambda c:c['f']);w_=(f-k['f'])/max(k2['f']-k['f'],1e-6) if k2 is not k else 0.;pos,look=Vector(k['pos']).lerp(Vector(k2['pos']),w_),Vector(k['look']).lerp(Vector(k2['look']),w_);lens=k['lens']+(k2['lens']-k['lens'])*w_;roll=math.radians((k.get('roll') or 0)*(1-w_)+(k2.get('roll') or 0)*w_);sc.frame_set(int(f))
    dg=bpy.context.evaluated_depsgraph_get();q=(look-pos).normalized().to_track_quat('-Z','Y')
    for s in px.split(';'):
        x,y=(float(v) for v in s.split(','));u_,v_=(x/W-.5)*36/lens,(.5-y/H)*H/W*36/lens;c_,s_=math.cos(-roll),math.sin(-roll);d=q@Vector((u_*c_-v_*s_,u_*s_+v_*c_,-1.)).normalized();o=pos
        for _ in range(4):
            ok,loc,nor,idx,ob,M=sc.ray_cast(dg,o,d)
            if not ok: print('PICK',n,s,'nothing');break
            me=ob.data;mt=me.materials[me.polygons[idx].material_index].name if ob.type=='MESH' and len(me.materials) and idx<len(me.polygons) else '-';print('PICK',n,s,ob.name,'|',me.name if me else '',"|",mt,'| %.1f m'%((loc-pos).length),[round(v,1) for v in loc],flush=True);o=loc+d*.05
            if _>=1: break
