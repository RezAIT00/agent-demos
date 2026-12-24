import requests,io,time
from PIL import Image
H={"User-Agent":"asset-fetch/1.0"}; ims=[]
for q,n in [("sanmon temple gate kyoto",4),("japanese temple gate night lantern",3),("japanese stone lantern moss",4),("wet flagstones rain",3),("japanese temple roof eaves bracket",2)]:
    r=requests.get("https://api.openverse.org/v1/images/",params=dict(q=q,page_size=n),headers=H,timeout=30).json()
    for p in r.get("results",[]):
        try: ims.append(Image.open(io.BytesIO(requests.get(p["thumbnail"],headers=H,timeout=30).content)).convert("RGB").resize((480,340))); print(q,"|",p["title"])
        except Exception as e: print("skip",e)
W=Image.new("RGB",(480*4,340*((len(ims)+3)//4)))
for k,m in enumerate(ims): W.paste(m,(k%4*480,k//4*340))
W.save("assets/court_ref/sheet.jpg")
