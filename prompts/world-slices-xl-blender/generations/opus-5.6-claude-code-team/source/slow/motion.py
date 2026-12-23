"""Uneven motion in the finished file: how much each picture differs from the one before, on small grey pictures. Finds jumps, stutters and sharpness pulsing."""
import sys,json,subprocess,numpy as np
f=sys.argv[1]; pos=np.array(json.load(open("timing.json"))["pos"]); W,H=480,270
p=subprocess.Popen(["ffmpeg","-loglevel","error","-i",f,"-vf",f"scale={W}:{H}:flags=area,format=gray","-f","rawvideo","-"],stdout=subprocess.PIPE)
prev=None;d=[];first=None
while True:
    b=p.stdout.read(W*H)
    if len(b)<W*H: break
    x=np.frombuffer(b,np.uint8).reshape(H,W).astype(np.float32)
    if first is None: first=x
    if prev is not None: d.append(np.abs(x-prev).mean())
    prev=x
d.append(np.abs(first-prev).mean()); d=np.array(d); n=len(d)
from scipy.ndimage import median_filter
m=median_filter(d,15,mode="wrap"); q=d/(m+.3)
S=[(i,round(float(pos[i]),2),round(float(d[i]),1),round(float(q[i]),2)) for i in np.argsort(-q)[:40]]
print(n,"pictures; loop step",round(d[-1],2),"neighbours",d[-3:-1].round(2),d[:2].round(2)); print("unevenness (median |q-1|)",np.median(np.abs(q-1)).round(3)); print("biggest jumps",sorted(S))
print("standing still",[(i,round(float(pos[i]),2)) for i in np.where((q<.35))[0]][:60])
