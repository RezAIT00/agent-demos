import subprocess,sys,numpy as np
from PIL import Image
src,t0,n,out=sys.argv[1],float(sys.argv[2]),int(sys.argv[3]),sys.argv[4]
raw=subprocess.run(['ffmpeg','-loglevel','error','-ss',str(t0),'-i',src,'-frames:v',str(n),'-f','rawvideo','-pix_fmt','gray','-'],capture_output=True).stdout
a=np.frombuffer(raw,np.uint8).reshape(-1,1350,1080).astype(np.float32)
d=np.abs(a[:-2]-2*a[1:-1]+a[2:]).mean(0); print('mean 2nd diff',d.mean())
Image.fromarray(np.clip(d*5,0,255).astype(np.uint8)).save(out)
