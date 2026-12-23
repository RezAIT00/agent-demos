"""Uneven stepping per part (run in parallel): python uneven.py k -> out/u{k}.npy, all pictures small and grey; then without k: list."""
import sys,json,subprocess,numpy as np
W,H=480,270
if len(sys.argv)>1:
    k=int(sys.argv[1]); p=subprocess.run(["ffmpeg","-loglevel","error","-i",f"out/f{k}.mp4","-vf",f"scale={W}:{H}:flags=area,format=gray","-f","rawvideo","-"],capture_output=True).stdout
    x=np.frombuffer(p,np.uint8).reshape(-1,H,W); d=[np.abs(x[i+1].astype(np.int16)-x[i]).mean() for i in range(len(x)-1)]; np.savez(f"out/u{k}.npz",d=d,first=x[0],last=x[-1])
else:
    Z=[np.load(f"out/u{k}.npz") for k in range(1,7)]; d=[]
    for i,z in enumerate(Z): d+=list(z["d"]); d.append(np.abs(Z[(i+1)%6]["first"].astype(np.int16)-z["last"]).mean())
    d=np.array(d); np.save("out/d.npy",d); pos=np.array(json.load(open("timing.json"))["pos"]); n=len(d)
    q=d/((np.roll(d,1)+np.roll(d,-1))/2+.3); al=np.abs(np.log(q)); s=(al+np.roll(al,-1)+np.roll(al,1))/3; hit=np.where(s>.13)[0]; g=[]
    for i in hit:
        if g and i-g[-1][1]<=4: g[-1][1]=i
        else: g.append([i,i])
    print(n,"seams",[round(float(d[k*1126-1]/(d[k*1126-2]+d[k*1126])*2),2) for k in range(1,6)])
    for a,b in g: print(f"{a/60:6.2f} s  pictures {a}-{b}  film {pos[a]:.2f}-{pos[b]:.2f}  worst {s[a:b+1].max():.2f}  step {d[a:b+1].max():.1f}")
