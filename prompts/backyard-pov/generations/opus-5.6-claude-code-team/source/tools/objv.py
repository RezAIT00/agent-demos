"""Objaverse finder (Sketchfab CC models, no login, 46k items in assets/objaverse_index.json). Made by PROPS.
  python tools/objv.py sheet OUT.jpg category[,category] [word]     contact sheet of CC-BY / CC0 items, numbered, ids printed
  python tools/objv.py get UID                                       -> assets/other/objaverse/UID.glb and a line in assets/CREDITS.md
Categories are LVIS names: jacket umbrella shoe baseball_cap remote_control tote_bag mug lamp ... (python tools/objv.py cats)"""
import sys,os,json,io,urllib.request,concurrent.futures as cf
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));UA={"User-Agent":"asset-fetch/1.0"};sys.stdout.reconfigure(encoding="utf-8")
I=json.load(open(os.path.join(ROOT,"assets","objaverse_index.json")));c=sys.argv[1]
def get(u,t=60): return urllib.request.urlopen(urllib.request.Request(u,headers=UA),timeout=t).read()
if c=="cats":
    n={}
    for x in I.values():
        for k in x["c"]: n[k]=n.get(k,0)+1
    print(" ".join(f"{k}:{v}" for k,v in sorted(n.items())))
elif c=="sheet":
    from PIL import Image,ImageDraw
    cats=sys.argv[3].split(",");w=sys.argv[4].lower() if len(sys.argv)>4 else ""
    L=[(u,x) for u,x in I.items() if set(cats)&set(x["c"]) and x["lic"] in ("by","cc0") and x["th"] and (x["tex"] or 0)>0 and (x["sz"] or 0)<6e7 and w in (x["n"]+" ".join(x["tags"])).lower()]
    L.sort(key=lambda a:-(a[1]["likes"] or 0));L=L[:72]
    def th(a):
        try: return Image.open(io.BytesIO(get(a[1]["th"],25))).convert("RGB")
        except Exception: return None
    with cf.ThreadPoolExecutor(24) as ex: T=list(ex.map(th,L))
    W,H,C=200,130,9;S=Image.new("RGB",(C*W,max(1,(len(L)+C-1)//C)*H),"white");D=ImageDraw.Draw(S)
    for i,im in enumerate(T):
        if im: im.thumbnail((W-2,H-12));S.paste(im,(i%C*W,i//C*H))
        D.text((i%C*W+2,i//C*H+H-12),f"{i} {L[i][1]['n'][:26]}",fill="red")
    S.save(sys.argv[2],quality=85)
    for i,(u,x) in enumerate(L): print(i,u,x["lic"],x["faces"],x["tex"],f"{(x['sz'] or 0)/1e6:.1f}MB",x["n"][:40])
elif c=="get":
    u=sys.argv[2];x=I[u];d=os.path.join(ROOT,"assets","other","objaverse");os.makedirs(d,exist_ok=True);p=os.path.join(d,u+".glb")
    if not os.path.exists(p):
        open(p+".part","wb").write(get("https://huggingface.co/datasets/allenai/objaverse/resolve/main/"+x["p"],200));os.replace(p+".part",p)
        open(os.path.join(ROOT,"assets","CREDITS.md"),"a",encoding="utf-8").write(f"- {x['n']} by {x['by']} ({'CC-BY 4.0' if x['lic']=='by' else 'CC0'}) {x['url']} [objaverse/{u}.glb]\n")
    print("ok",p,x["n"],x["faces"])
