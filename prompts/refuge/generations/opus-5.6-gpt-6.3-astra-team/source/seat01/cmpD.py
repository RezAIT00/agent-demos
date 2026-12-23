"""master_D against master_C2 (only birds and NEST_fine may differ) and the bird parts against their handoff file"""
import json,sys,re,collections
T="{{FOLDER}}/seat01/tests/d/"; L=lambda n:json.load(open(T+n)); a,b,ga,gb,pd,ps=[L(n+".json") for n in ("od_C2","od_D","g_C2","g_D","p_D","p_src")]
man=json.load(open("{{FOLDER}}/master/master_D_manifest.json")); bad=0
def B(n): return n.startswith("BIRD_") or "fine" in n.lower()
for k,v in man["seats"].items():
    if v.get("used")!="real" and "materials" not in k: bad+=1; print("NOT REAL:",k,v.get("used"))
print("inputs:", " ".join("%s %s"%(v["file"].split("/")[-1],v.get("mtime")) for k,v in man["seats"].items() if "file" in v), "extra", man.get("extra"))
own={m for n,v in pd.items() if B(n) for m in v["mats"] if m}; others={m for n,v in pd.items() if not B(n) for m in v["mats"] if m}; un=collections.defaultdict(list); ok=collections.Counter(); newlinks=set()
for f in b:
    for k in set(a[f])|set(b[f]):
        x,y=a[f].get(k,"-"),b[f].get(k,"-")
        if x==y: continue
        t,n=k.split(" ",1) if " " in k else (k,""); nm=re.sub(r"\.(visible_\w+)$","",n)
        if t in("POS","MESH","HIDE","VIS","INST") and B(nm): ok[t+" birds/fine"]+=1; continue
        if t in("MAT","MATLINK") and (n.split("/")[0] in own-others or (n.split("/")[0].startswith("S9_") and n.split("/")[0] not in others)): ok["bird materials"]+=1; continue
        if t=="LINK" and isinstance(x,list) and isinstance(y,list) and all(B(q) for q in set(x)^set(y)): newlinks|={(n,q) for q in set(x)^set(y)}; continue
        un[k].append((int(f),str(x)[:60],str(y)[:60]))
print("frames",len(b),"values",len(b["600"]),"| allowed differences:",dict(ok))
g=[k for k in sorted(set(ga)|set(gb)) if ga.get(k)!=gb.get(k)]; gu=[k for k in g if not(k[4:] in own-others or (k.startswith("MAT S9_") and k[4:] not in others))]
print("shader graphs",len(gb),"| changed bird materials:",[k[4:] for k in g if k not in gu]); print("light lists changed:",len(newlinks),sorted({q for _,q in newlinks}),"on",sorted({n for n,_ in newlinks}))
for k,v in list(sorted(un.items()))[:25]: print("  UNEXPECTED",k,"f",[q[0] for q in v][:6],v[0][1],"->",v[0][2])
if gu: print("  UNEXPECTED graphs",gu)
bad+=len(un)+len(gu)
for n,v in sorted(ps.items()):
    w=pd.get(n)
    if not w: bad+=1; print("  LOST object",n); continue
    for k in v:
        if v[k]!=w.get(k): bad+=1; print("  PART",n,k,"file:",str(v[k])[:200],"| master:",str(w.get(k))[:200])
for n,v in pd.items():
    if v["type"] in("MESH","CURVES","CURVE") and (not v["mats"] or None in v["mats"]): bad+=1; print("  NO MATERIAL",n,v["mats"])
new=[n for n in pd if n not in set(ps)]+[n for n in ps if "fuzz" in n]; print("bird, nest and tuft objects: file",len(ps),"master",len(pd),"| fuzz / extra:",[(n,pd[n]["type"],[m[0] for m in pd[n]["mods"]],len(pd[n]["drv"]),pd[n]["mats"],pd[n]["f600"][:2] if n in pd else "") for n in new if n in pd])
if man.get("missing_images"): bad+=1; print("  MISSING IMAGES",man["missing_images"])
print("CMP-D RESULT","OK" if not bad else "PROBLEM (%d)"%bad)
