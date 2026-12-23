import sys, json, glob, numpy as np
from concurrent.futures import ThreadPoolExecutor
from scipy.spatial import cKDTree
D="{{FOLDER}}/seat03/tests/b2/"; n=sys.argv[1]; o="old"
a,b=np.load(D+o+"_pose.npz"),np.load(D+n+"_pose.npz"); ka,kb=set(a.files),set(b.files)
print("POSE bones same list:",(a["bones"]==b["bones"]).all(),"| curves",sum(k[0]=="K" for k in ka),"missing",sorted(ka-kb)[:4],"extra",sorted(kb-ka)[:6])
sh=[k for k in ka&kb if a[k].shape!=b[k].shape]; K=max((float(np.abs(a[k]-b[k]).max()),k) for k in ka&kb if k[0]=="K" and k not in sh); P=max((float(np.abs(a[k]-b[k]).max()),k) for k in ka&kb if k[0]=="P")
print("     other length",sh[:4],"| largest key difference %.7f"%K[0],K[1],"| largest bone matrix difference (m) %.7f"%P[0],P[1],"over",sum(k[:4]=="P|A|" for k in ka),"half frames")
x,y=json.load(open(D+o+"_touch.json")),json.load(open(D+n+"_touch.json"))
print("BILL to tuft mm  [A,B]  old -> new:"," ".join("f%s %s->%s"%(k[5:],x[k],y[k]) for k in x if k[:4]=="bill"))
print("FEET to nest mm [L,R..] old -> new:"," ".join("f%s %s->%s"%(k[5:],x[k],y[k]) for k in x if k[:4]=="feet"))
x,y=json.load(open(D+o+"_blink.json")),json.load(open(D+n+"_blink.json"))
for w in "AB":
    print("BLINK",w,"(L % eye seen, mm in front, R ..) old",{k:v for k,v in x[w].items() if k[:4] in("shut","open")}); print("       new",{k:v for k,v in y[w].items() if k[:4] in("shut","open")}); print("       size mm old",{k[5:]:v for k,v in x[w].items() if k[:4]=="size"},"new",{k[5:]:v for k,v in y[w].items() if k[:4]=="size"})
def one(fn):
    A,B=np.load(fn),np.load(fn.replace("old_","%s_"%n)); out=[]
    for k in [k for k in B.files if k[0]=="H"]:
        _,w,f=k.split("|"); ol=np.concatenate([A[q] for q in A.files if q.startswith("V|%s|"%w) and q.endswith("|"+f)]); T=cKDTree(ol); names=[q.split("|")[2] for q in B.files if q.startswith("V|%s|"%w) and q.endswith("|"+f)]
        S=cKDTree(np.concatenate([B["V|%s|%s|%s"%(w,m,f)] for m in ("body","contours")]))
        for m in names:
            v=B["V|%s|%s|%s"%(w,m,f)]; d=T.query(v[::max(1,len(v)//20000)])[0]*1000; r=[w,m,int(f),round(float(np.percentile(d,99.9)),2),round(float(d.max()),2)]
            if m in("fuzz","crest"):
                q=S.query(v[::max(1,len(v)//20000)])[0]*1000; r+=[round(float(np.percentile(q,1)),2),round(float(q.max()),2)]
            out.append(r)
        # head: fuzz and crest in head space against the first frame of this file
    return out
with ThreadPoolExecutor(3) as ex: R=sum(ex.map(one,sorted(glob.glob(D+"old_skin_*.npz"))),[])
print("OUTSIDE THE OLD BIRD, mm, worst frame per mesh (99.9 %, max):"); W={}
for r in R:
    if (r[0],r[1]) not in W or r[4]>W[r[0],r[1]][4]: W[r[0],r[1]]=r
print("  "," ".join("%s.%s f%d %.1f/%.1f"%(r[0],r[1],r[2],r[3],r[4]) for r in sorted(W.values(),key=lambda r:-r[4])))
for w in "AB":
    for m in("fuzz","crest"):
        q=[r for r in R if r[0]==w and r[1]==m]
        if q: print("FOLLOW",w,m,"farthest point from the plumage per frame, mm: min %.1f max %.1f at f%d"%(min(r[6] for r in q),max(r[6] for r in q),max(q,key=lambda r:r[6])[2]), "| at 8-frame steps",[r[6] for r in q][::3])
