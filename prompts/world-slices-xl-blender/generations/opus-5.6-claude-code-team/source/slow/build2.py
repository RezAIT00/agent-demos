"""python build.py from to out.mp4 [crf] [--draft]: pictures from..to (0-based, end not included) of slow/timing.json"""
import sys,os,json,math,subprocess,glob,numpy as np,torch,cv2
from concurrent.futures import ThreadPoolExecutor
from rife import Rife,sharpness
LO,HI=map(float,os.environ.get("ARC","0.012,0.035").split(","))   # RIFE lags after a real picture and runs ahead before the next; t is bent by LO/HI*sin(2 pi t) before/after the middle (measured with truth6.py)
R="{{FOLDER}}/"; N=2221; a,b,out=int(sys.argv[1]),int(sys.argv[2]),sys.argv[3]; crf=sys.argv[4] if len(sys.argv)>4 else "16"; draft="--draft" in sys.argv
pos=json.load(open(R+"slow/timing.json"))["pos"]
nodes={float(i):R+"renders/frames_png/film_%04d.png"%((i-1)%N+1) for i in range(1,N+3)}
if "--noreal" not in sys.argv:
    for f in glob.glob(R+"slow/real/film_*.png"): nodes[float(os.path.basename(f)[5:12])]=f
if "--noexact" not in sys.argv:
    for f in glob.glob(R+"slow/exact/pic_*.png"): nodes[float(pos[int(os.path.basename(f)[4:9])])]=f
K=np.array(sorted(nodes)); cuts=json.load(open(R+"slow/cuts.json")) if os.path.exists(R+"slow/cuts.json") else []   # [from,to]: no in-between pictures here, the nearer one is shown
def plan(p):
    i=int(np.searchsorted(K,p+1e-6)-1); x,y=float(K[i]),float(K[i+1]); t=(p-x)/(y-x)
    if t*(y-x)<.02: return x,x,0.
    if (1-t)*(y-x)<.02: return y,y,0.
    if any(c0<=x and y<=c1 for c0,c1 in cuts): return (x,x,0.) if t<.5 else (y,y,0.)
    return x,y,t
P=[plan(pos[k]) for k in range(a,b)]; need=[]; 
for x,y,_ in P:
    for q in (x,y):
        if q not in need[-6:]: need.append(q)
rd=lambda q: cv2.imread(nodes[q])[:,:,::-1].copy()
enc=["-c:v","h264_nvenc","-preset","p5","-cq","20"] if draft else ["-c:v","libx264","-profile:v","high","-preset","slow","-crf",crf]
ff=subprocess.Popen(["{{FFMPEG}}","-y","-loglevel","error","-f","rawvideo","-pix_fmt","rgb24","-s","1920x1080","-r","60","-i","-","-vf","scale=out_color_matrix=bt709:out_range=tv,format=yuv420p",*enc,"-bf","2","-colorspace","bt709","-color_primaries","bt709","-color_trc","bt709","-color_range","tv","-video_track_timescale","15360",out],stdin=subprocess.PIPE)
r=Rife("4.25"); F={}; fut={}; sharp=[]
lap=torch.tensor([[0,1,0],[1,-4,1],[0,1,0]],dtype=torch.float32,device="cuda").view(1,1,3,3)
with ThreadPoolExecutor(6) as ex:
    h=0
    for k,(x,y,t) in enumerate(P):
        while h<len(need) and len(fut)<10: 
            if need[h] not in fut: fut[need[h]]=ex.submit(rd,need[h])
            h+=1
        for q in (x,y):
            if q not in F:
                f=fut.pop(q,None); im=f.result() if f else rd(q); g=torch.from_numpy(im).cuda().permute(2,0,1)[None].float()/255; F[q]=(g,r.feat(g),sharpness(g))
        for q in [q for q in F if q<min(x,y)-1.01]: del F[q]
        o=F[x][0] if t==0 else r.best(F[x][1],F[y][1],t+(LO if t<.5 else HI)*math.sin(2*math.pi*t),F[x][2],F[y][2])
        o=o.clamp(0,1); l=o.mean(1,keepdim=True); sharp.append([a+k,pos[a+k],t,torch.nn.functional.conv2d(l,lap).abs().mean().item(),l.mean().item()])
        ff.stdin.write((o[0]*255).round().byte().permute(1,2,0).contiguous().cpu().numpy().tobytes())
ff.stdin.close(); ff.wait(); json.dump(sharp,open(out+".json","w")); print(out,len(P),ff.returncode)
