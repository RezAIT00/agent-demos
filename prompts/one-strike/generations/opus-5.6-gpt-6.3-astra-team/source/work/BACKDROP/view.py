import sys; sys.path.insert(0,'core'); from common import *
import time; a=args(); reset(); append_collection("publish/BACKDROP.blend","BACKDROP"); s=setup_render(None,960,540,24)
import look; look.apply(s,"S09",f0:=1) if 0 else None; w=bpy.data.worlds.new("W"); s.world=w
append_collection("publish/COURT.blend","COURT"); bpy.data.node_groups["BD_LEVEL"].nodes["Level"].outputs[0].default_value=2.6
s.view_settings.exposure=float(a[1]) if len(a)>1 else 0; fs=float(a[2]) if len(a)>2 else 22
V=dict(pag=((1.33,-2.74,.85),(1.33-4.38,-2.74+8.98,1.55),35),pag2=((1.4,-1.6,1.25),(1.4-6.6,-1.6+7.5,1.3),40),front=((0,-7,1.4),(0,10,4.2),32),left=((4,-2,1.4),(-20,4,4),32),right=((-4,-2,1.4),(20,3,4),32),back=((0,5,1.5),(0,-20,4),32),wide=((0,-30,8),(0,30,16),20),of1=((-3.0,-1.5,.9),(3.4,1.6,1.8),35),of2=((3.0,-1.5,1.3),(-3.4,2.4,2.0),33),mid=((1.7,-2.9,.7),(-1.7,2.9,1.3),33),mid2=((-1.7,-2.9,.7),(1.7,2.9,1.3),33))
import look
if len(a)>3: # CPUOPT
    s.cycles.device='CPU'; s.render.threads_mode='FIXED'; s.render.threads=6; s.cycles.samples=12; s.cycles.denoiser='OPENIMAGEDENOISE'; s.render.resolution_percentage=60
c=camera((0,-3,1),(0,0,1),33); look.apply(s,"S09"); s.cycles.film_exposure*=2**(float(a[1]) if len(a)>1 else 0); s.view_settings.exposure=0
for v in a[0].split(","):
    l,t,f=V[v]; c=camera(l,t,f,fs,7 if fs>8 else 3); t0=time.time(); render(f"stills/BACKDROP/bd_{v}.png"); print("T",v,round(time.time()-t0,1))
