import requests,os,sys
from PIL import Image
H={"User-Agent":"asset-fetch/1.0"}
for i in sys.argv[1:]:
    try:
        d=requests.get(f"https://collectionapi.metmuseum.org/public/collection/v1/objects/{i}",headers=H,timeout=20).json()
        us=[d.get("primaryImage")]+d.get("additionalImages",[])[:3]
        print(i,d.get("title"),d.get("isPublicDomain"),len(us))
        for k,u in enumerate(us):
            if not u: continue
            p=f"work/MASK/ref/{i}_{k}.jpg"; open(p,"wb").write(requests.get(u.replace("/original/","/web-large/"),headers=H,timeout=30).content); im=Image.open(p); print(p,im.size)
    except Exception as e: print(i,repr(e)[:200])
