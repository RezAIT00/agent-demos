import numpy as np,json,glob,os
pos=np.array(json.load(open("timing.json"))["pos"]); d=np.load("out/jerk.npz"); g,err=d["g"],d["err"]
real=np.array([float(i) for i in range(1,2223)]+[float(os.path.basename(f)[5:12]) for f in glob.glob("real/film_*.png")])
isn=np.array([np.abs(real-p).min()<.004 for p in pos]); st={int(x["id"][4:]) for x in json.load(open("colab/stretch.json"))}
out=[];seen=set()
for tier,(r,p) in enumerate([(.25,2.5),(.2,2),(.17,1.75)],1):
    ks={int(k) for i in np.where((np.abs(g-1)>r)&(err>p))[0] for k in (i,i+1) if not isn[k] and k not in st}-seen
    seen|=ks; out+=[dict(id=f"pic_{k:05d}",pos=round(float(pos[k]),4),seed=k,fix=0,tier=tier) for k in sorted(ks)]
    print(tier,len(ks))
json.dump(out,open("exact_list.json","w"),indent=0); print(len(out),out[0],min(x["pos"] for x in out),max(x["pos"] for x in out))
