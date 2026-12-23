import numpy as np,json,glob,os
pos=np.array(json.load(open("timing.json"))["pos"]); d=np.load("out/jerk.npz"); g,mag,err=d["g"],d["mag"],d["err"]; n=len(pos)
real=np.array([float(i) for i in range(1,2223)]+[float(os.path.basename(f)[5:12]) for f in glob.glob("real/film_*.png")])
isn=np.array([np.abs(real-p).min()<.004 for p in pos])
done=set(range(n)); st={int(x["id"][4:]) for x in json.load(open("colab/stretch.json"))}
cuts=json.load(open("cuts.json"))
for r,p in [(.25,2.5),(.2,2),(.17,1.75),(.15,1.5),(.12,1.25),(.1,1)]:
    bad=np.where((np.abs(g-1)>r)&(err>p))[0]; ks=set()
    for i in bad:
        for k in (i,i+1):
            if not isn[k] and k not in st: ks.add(int(k))
    seg=[("open",1,146),("jp",146,325),("eg",325,488),("is",488,658),("br",658,826),("us",826,1001),("in",1001,1174),("au",1174,1327),("ke",1327,1488),("fold",1488,1775),("end",1775,2223)]
    print(r,p,"steps",len(bad),"pictures",len(ks),{s:sum(a<=pos[k]<b for k in ks) for s,a,b in seg})
print("stretch",len(st),"ids",min(st),max(st),"pos",pos[min(st)],pos[max(st)],"interpolated total",int((~isn).sum()))
