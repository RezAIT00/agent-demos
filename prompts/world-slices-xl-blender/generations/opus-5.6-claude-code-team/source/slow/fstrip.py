# python fstrip.py film.mp4 out.jpg cols width from to [from to..]   (picture numbers, 0-based, both included) from the finished file
import sys,json,subprocess,cv2,numpy as np
from concurrent.futures import ThreadPoolExecutor
f,out,c,w=sys.argv[1],sys.argv[2],int(sys.argv[3]),int(sys.argv[4]); R=[int(x) for x in sys.argv[5:]]; h=w*9//16; pos=json.load(open("timing.json"))["pos"]
def seg(ab):
    a,b=ab; n=b-a+1; r=subprocess.run(["ffmpeg","-loglevel","error","-ss",f"{(a-.5)/60:.5f}" if a else "0","-i",f,"-an","-frames:v",str(n),"-vf",f"scale={w}:{h}:flags=area","-f","rawvideo","-pix_fmt","bgr24","-"],capture_output=True).stdout
    T=np.frombuffer(r,np.uint8).reshape(-1,h,w,3); o=[]
    for k,im in enumerate(T):
        im=im.copy(); t=f"{a+k} ({pos[a+k]:.2f})"; cv2.putText(im,t,(5,18),0,.5,(0,0,0),4); cv2.putText(im,t,(5,18),0,.5,(255,255,255),1); o.append(im)
    return o
with ThreadPoolExecutor(6) as ex: T=sum(ex.map(seg,zip(R[::2],R[1::2])),[])
while len(T)%c: T.append(np.zeros_like(T[0]))
cv2.imwrite(out,np.vstack([np.hstack(T[i:i+c]) for i in range(0,len(T),c)]),[1,88])
