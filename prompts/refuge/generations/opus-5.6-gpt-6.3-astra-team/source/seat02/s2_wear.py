"""adds rust near torn rims, runs below bolts and streaks on the back wall into the 'wear' layer (R exposed, G crevice)"""
import numpy as np
from mathutils import noise, Vector
def extra(o):
    n=o.name
    if not n.startswith(("S2_backwall","S2_nearlip","S2_burst","S2_flank")) or "wires" in n: return
    me=o.data; nl=len(me.loops); a=me.attributes["wear"]; c=np.empty(nl*4,np.float32); a.data.foreach_get("color",c); c=c.reshape(-1,4)
    vi=np.empty(nl,int); me.loops.foreach_get("vertex_index",vi); p=np.empty(len(me.vertices)*3,np.float32); me.vertices.foreach_get("co",p); p=p.reshape(-1,3)
    if n.startswith("S2_burst"):
        k=np.array([.25+.75*max(0,noise.noise(Vector(q*22))) for q in p]); c[:,0]=np.maximum(c[:,0],(k*.6)[vi]); 
    else:
        # local rim height = max z in angular bins, streaks run down from it
        ang=np.arctan2((p[:,1]-.05)/.23,p[:,0]/.30); b=np.clip(((ang+np.pi)/(2*np.pi)*260).astype(int),0,259); top=np.full(260,-9.); np.maximum.at(top,b,p[:,2]); top=np.maximum(top,np.maximum(np.roll(top,1),np.roll(top,-1))); d=top[b]-p[:,2]
        w=np.array([noise.noise(Vector((t*9,0,3)))*.6+noise.noise(Vector((t*31,z*1.2,7)))*.7 for t,z in zip(ang,p[:,2])])
        L=np.clip(.05+.30*np.clip(w+.15,0,1),.02,.4); st=np.exp(-(d/L)**2)*np.clip(.45+w*1.1,0,1)
        blot=np.array([max(0,noise.noise(Vector(q*11))+.35*noise.noise(Vector(q*37))-.18)*1.6 for q in p]); rim=np.exp(-(d/.012)**2)*.9
        c[:,0]=np.maximum(c[:,0],np.clip(np.maximum(np.maximum(st*.85,rim),blot*.6),0,1)[vi]); g=np.clip((.56-p[:,2])/.12,0,.8)*(1 if "back" in n else 0); c[:,1]=np.maximum(c[:,1],g[vi])
    a.data.foreach_set("color",c.ravel())
