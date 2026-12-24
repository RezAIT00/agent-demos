import requests,sys,io
from PIL import Image,ImageDraw
from concurrent.futures import ThreadPoolExecutor
ids=sys.argv[2:]
def g(i):
    try: return Image.open(io.BytesIO(requests.get(f"https://cdn.polyhaven.com/asset_img/thumbs/{i}.png?width=230&height=230",headers={"User-Agent":"asset-fetch/1.0"},timeout=30).content)).convert("RGBA").resize((230,230))
    except Exception as e: return Image.new("RGBA",(230,230))
ims=list(ThreadPoolExecutor(12).map(g,ids)); n=8; W=Image.new("RGB",(230*n,250*((len(ids)+n-1)//n)),"white"); d=ImageDraw.Draw(W)
for k,(i,m) in enumerate(zip(ids,ims)): W.paste(m,(k%n*230,k//n*250),m); d.text((k%n*230+4,k//n*250+232),i,fill="black")
W.save(sys.argv[1])
