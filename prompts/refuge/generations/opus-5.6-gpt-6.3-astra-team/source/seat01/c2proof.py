"""every frame f539-720: what differs between master_C and master_C2"""
import subprocess,json,re,collections,sys,time
R="{{FOLDER}}"; T=R+"/seat01/tests/c2/"; BL=r"{{BLENDER}}"; t0=time.time()
F=list(range(539,721)); n=4; ch=[F[i*len(F)//n:(i+1)*len(F)//n] for i in range(n)]; P=[]
for m in ("master_C","master_C2"):
    for i,c in enumerate(ch): P.append(subprocess.Popen([BL,"-b","--factory-startup","-noaudio","--enable-autoexec","-t","2",R+"/master/"+m+".blend","--python",R+"/seat01/tests/objdiff_full.py","--",T+"%s_%d.json"%(m,i),",".join(map(str,c))],stdout=open(T+"%s_%d.log"%(m,i),"w"),stderr=subprocess.STDOUT,creationflags=0x4000))
[p.wait() for p in P]
A,B={},{}
for i in range(n): A.update(json.load(open(T+"master_C_%d.json"%i))); B.update(json.load(open(T+"master_C2_%d.json"%i)))
print("frames compared",len(A),len(B),"| values per frame",len(B["700"]),"| %.0f s"%(time.time()-t0)); assert sorted(A)==sorted(B)==sorted(map(str,F))
g=collections.defaultdict(list); nf={}
for f in F:
    a,b=A[str(f)],B[str(f)]
    for k in set(a)|set(b):
        if a.get(k,"-")!=b.get(k,"-"): g[k].append((f,a.get(k,"-"),b.get(k,"-"))); nf[f]=nf.get(f,0)+1
e=[f for f in nf if f<694]; print("differences f539-693:",len(e),e[:10]); l=[f for f in nf if f>693]; print("frames that differ from f694 on:",len(l),"first",min(l or [0]))
for k,v in sorted(g.items()): print("  ",k,"| f%d-%d (%d) |"%(v[0][0],v[-1][0],len(v)),"f%d"%v[0][0],str(v[0][1])[:50],"->",str(v[0][2])[:50],"| f%d"%v[-1][0],str(v[-1][1])[:50],"->",str(v[-1][2])[:50])
