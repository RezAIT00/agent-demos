import json, urllib.request, os, sys
D=os.path.join(os.path.dirname(os.path.abspath(__file__)),"..","downloads","land"); UA={"User-Agent":"texture-fetch/1.0"}
def get(u): return urllib.request.urlopen(urllib.request.Request(u,headers=UA),timeout=60).read()
if sys.argv[1]=="list":
    a=json.loads(get("https://api.polyhaven.com/assets?type=textures"))
    for k,v in a.items():
        s=" ".join(v.get("tags",[])+v.get("categories",[]))+k
        if any(w in s for w in ("aerial","cliff","lava","volcan","basalt")) : print(k, v.get("dimensions"), ",".join(v["categories"]))
else:
    res=sys.argv[1]
    for n in sys.argv[2:]:
        f=json.loads(get("https://api.polyhaven.com/files/"+n))
        for m in ("Diffuse","nor_gl","Displacement","Rough"):
            if m in f and res in f[m]:
                e="jpg"; u=f[m][res][e]["url"]; p=os.path.join(D,f"{n}_{m}.jpg")
                if not os.path.exists(p): open(p,"wb").write(get(u))
                print(p, os.path.getsize(p)//1024,"KB")
