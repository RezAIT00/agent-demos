"""slow/flight_slow.json: one entry per 1/30 s of the slow film (every second picture), same keys as renders/frames/flight.json."""
import json,math,numpy as np
d=json.load(open("renders/frames/flight.json")); t=json.load(open("slow/timing.json")); N=len(d); out=[]
def mix(a,b,k):
    if isinstance(a,(list,tuple)): return [mix(x,y,k) for x,y in zip(a,b)]
    return a*(1-k)+b*k
def quat(a,b,k):
    a,b=np.array(a),np.array(b); b=-b if a@b<0 else b; q=a*(1-k)+b*k; return (q/np.linalg.norm(q)).tolist()
for n,p in enumerate(t["pos"][::2]):
    i=int(math.floor(p)); k=p-i; a=d[(i-1)%N]; b=d[i%N]
    if i==N or i==2043 or abs(b["scene_frame"]-a["scene_frame"])>3 or a["cut"]!=b["cut"]:
        e=dict(a if k<.5 else b)
        if i==N: e=dict(a); e["scene_frame"]=a["scene_frame"]+k*a["rate"]
    else:
        e={x:mix(a[x],b[x],k) for x in a if x not in("f",)}
        e["cam"][3:7]=quat(a["cam"][3:7],b["cam"][3:7],k)
        for j in range(8): e["wedges"][j][3:]=quat(a["wedges"][j][3:],b["wedges"][j][3:],k)
    e["f"]=n+1; e["fast_f"]=p; out.append(e)
json.dump(out,open("slow/flight_slow.json","w")); s=np.array([e["scene_frame"] for e in out]); print(len(out),len(out)/30,"s; scene",s[0],s[-1],"backwards steps",(np.diff(s)<=0).sum())
f=lambda x:float(np.interp(x,s,np.arange(len(s))/30))
print({k:round(f(k),2) for k in (31,151,301,451,601,751,901,1051,1201,1351,1480,1523.7,1604,1622,1623,1752)})
