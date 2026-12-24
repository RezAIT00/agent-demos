"""python verify.py film.mp4 tag : independent check of a finished cut."""
import sys,subprocess,json,re,cv2,numpy as np
f,tag=sys.argv[1:3]
j=json.loads(subprocess.run(["ffprobe","-v","error","-count_frames","-show_streams","-show_format","-of","json",f],capture_output=True,text=True).stdout)
for s in j["streams"]:
    print({k:s.get(k) for k in("codec_name","profile","width","height","pix_fmt","r_frame_rate","nb_read_frames","sample_rate","channels","bit_rate","duration","color_space","color_range","start_time")})
print("size MB",round(int(j["format"]["size"])/1e6,1),"dur",j["format"]["duration"])
e=subprocess.run(["ffmpeg","-nostats","-i",f,"-af","ebur128=peak=true","-f","null","-"],capture_output=True,text=True).stderr
print("LUFS",re.findall(r"I:\s+(-?[\d.]+) LUFS",e)[-1:], "peak",re.findall(r"Peak:\s+(-?[\d.]+) dBFS",e)[-1:])
N=[108,72,66,56,54,108,74,64,156,96]; cuts=np.cumsum(N); names=["S01","S02","S03","S04","S05","S06","S07","S08","S09","S10"]
c=cv2.VideoCapture(f); small=[];full={}
want=set()
for x in cuts: want|={x-1,x}
i=0
while True:
    ok,im=c.read()
    if not ok: break
    if i in want: full[i]=cv2.resize(im,(960,540),interpolation=cv2.INTER_AREA)
    small.append(cv2.resize(im,(96,54),interpolation=cv2.INTER_AREA).astype(np.float32)); i+=1
s=np.array(small); print("frames",len(s),"tail max",[round(float(x.max()),1) for x in s[854:858]],"last",round(float(s[-1].max()),1))
d=np.abs(np.diff(s,axis=0)).mean((1,2,3)); m=s.mean((1,2,3))
found=[k+1 for k in range(len(d)) if d[k]>6 and d[k]>3*np.median(d[max(0,k-6):k+7])]
print("expected cuts",list(cuts)); print("jumps found (frame idx)",found)
for k in range(1,len(s)-1):
    a=np.abs(s[k]-s[k-1]).mean(); b=np.abs(s[k+1]-s[k]).mean(); o=np.abs(s[k+1]-s[k-1]).mean()
    if min(a,b)>2.2*max(o,0.4):
        q=int(np.searchsorted(cuts,k,side="right")); print(f"single-frame flash? film f{k} = {names[q] if q<10 else 'black'} local {k-(cuts[q-1] if q else 0)+1}  {a:.1f}/{b:.1f} vs {o:.1f}")
dup=[k for k in range(1,len(s)) if d[k-1]<0.02 and k<854]; print("identical neighbours before the end:",dup)
rows=[]
for x in cuts:
    a=full.get(x-1);b=full.get(x)
    if a is None or b is None: continue
    r=np.hstack([a,b]); cv2.putText(r,f"film f{x-1} | f{x}",(10,530),0,.7,(0,255,255),2); rows.append(r)
for n,k in enumerate(range(0,len(rows),5)): cv2.imwrite(f"stills/DIRECTOR/cuts_{tag}_{n}.jpg",np.vstack(rows[k:k+5]),[1,88])
