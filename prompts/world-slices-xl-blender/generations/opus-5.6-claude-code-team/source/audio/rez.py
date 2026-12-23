"""Search the rezsfx indexes: python -I rez.py word[+word] ...   (each arg = one query, + means AND, | means OR inside a term)"""
import json,sys,os
D=os.path.join(os.path.dirname(os.path.abspath(__file__)),"downloads","rezsfx")
L=[]
for n in("field","game","motion","cuts","orbit"):
    d=json.load(open(os.path.join(D,n+".json"),encoding="utf-8")); P={p["id"]:p for p in d["packs"]}
    for s in d["sounds"]: s["_n"]=n; s["_p"]=P.get(s.get("pack"),{}); L.append(s)
if __name__=="__main__":
    for q in sys.argv[1:]:
        t=[x.split("|") for x in q.split("+")]; r=[]
        for s in L:
            h=(s["title"]+" "+" ".join(s.get("tags",[]))+" "+s.get("category","")).lower()
            if all(any(w in h for w in x) for x in t): r.append(s)
        r.sort(key=lambda s:-(s.get("durationMs") or 0))
        print(f"## {q}: {len(r)}")
        for s in r[:12]: print("  ",s["_n"],s["id"][:70],"|",round((s.get("durationMs") or 0)/1000,1),"s |",(s.get("creator") or s["_p"].get("creator","?"))[:22])
