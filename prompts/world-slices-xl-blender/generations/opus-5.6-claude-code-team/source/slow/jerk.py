"""Deep motion check, processor only. python jerk.py a b out.npz: for every pair of pictures a..b the motion field (12x7 cells) of the finished film."""
import sys,subprocess,numpy as np,cv2
cv2.setNumThreads(1); a,b,out=int(sys.argv[1]),int(sys.argv[2]),sys.argv[3]; f=sys.argv[4] if len(sys.argv)>4 else "../renders/film_slow.mp4"; W,H=640,360
p=subprocess.Popen(["ffmpeg","-loglevel","error","-threads","2","-ss",f"{max(0,(a-.5)/60):.5f}","-i",f,"-an","-frames:v",str(b-a+1),"-vf",f"scale={W}:{H}:flags=area,format=gray","-f","rawvideo","-"],stdout=subprocess.PIPE)
D=cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_FAST); prev=None; R=[]
while True:
    x=p.stdout.read(W*H)
    if len(x)<W*H: break
    x=np.frombuffer(x,np.uint8).reshape(H,W)
    if prev is not None:
        fl=D.calc(prev,x,None); w=cv2.remap(x,(np.arange(W,dtype=np.float32)[None]+fl[...,0]),(np.arange(H,dtype=np.float32)[:,None]+fl[...,1]),cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)
        c=[[np.median(fl[i*51:(i+1)*51,j*53:(j+1)*53].reshape(-1,2),0) for j in range(12)] for i in range(7)]; R.append(np.concatenate([np.array(c).ravel(),[np.abs(w.astype(float)-prev).mean()]]))
    prev=x
np.savez(out,a=a,r=np.array(R)); print(a,len(R))
