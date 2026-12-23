import json,subprocess,sys,cv2,numpy as np,os,concurrent.futures as cf
d=json.load(open("downloads/ph/hdris.json")); n=sorted(k for k in d if "puresky" in k)
os.makedirs("downloads/ph/t",exist_ok=True)
def g(k):
    p=f"downloads/ph/t/{k}.png"
    if not os.path.exists(p): subprocess.run(["curl","-s","-A","asset-fetch/1.0",f"https://cdn.polyhaven.com/asset_img/primary/{k}.png?width=640","-o",p])
    return k,cv2.imread(p)
with cf.ThreadPoolExecutor(8) as e: r=list(e.map(g,n))
W=[]
for k,i in r:
    if i is None: print("none",k); continue
    i=cv2.resize(i,(480,240)); cv2.putText(i,k,(6,16),0,.45,(0,0,255),1); W.append(i)
while len(W)%4: W.append(np.zeros_like(W[0]))
cv2.imwrite("tests/pure.jpg",np.vstack([np.hstack(W[j:j+4]) for j in range(0,len(W),4)]))
