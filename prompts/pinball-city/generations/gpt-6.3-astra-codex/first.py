from pathlib import Path
import cv2, numpy as np,subprocess
for k in range(4):
 start=[0,1,120,240][k]
 filename=f'work/delivery/city{k:02}.mp4'
 j=(-start)%6
 cmd=['ffmpeg','-nostdin','-loglevel','error','-i',filename,'-an','-vf',f"select='eq(mod(n,6),{j})',scale=in_color_matrix=bt709:in_range=tv:out_range=pc:flags=accurate_rnd+full_chroma_int",'-fps_mode','passthrough','-pix_fmt','bgr24','-f','rawvideo','-']
 with subprocess.Popen(cmd,stdout=subprocess.PIPE,bufsize=1080*1350*6) as cap:
  i=start+j
  while True:
   raw=cap.stdout.read(1080*1350*3)
   if not raw:break
   a=np.frombuffer(raw,dtype=np.uint8).reshape((1350,1080,3))
   h,s,b=cv2.split(cv2.cvtColor(a.astype(np.float32)/255,cv2.COLOR_BGR2HSV))
   m=(s>=.35)&(b>=.25)
   hist=np.bincount((h[m]/30).astype(np.int32),minlength=12)/m.size
   if (hist>=.03).sum()<=4 or b.mean()<.35:print(i,(hist>=.03).sum(),(hist>=.03*m.mean()).sum(),hist.round(3),b.mean())
   i+=6

