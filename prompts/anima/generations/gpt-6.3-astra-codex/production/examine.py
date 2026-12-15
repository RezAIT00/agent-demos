import sys,cv2,numpy as np,subprocess
cv2.setNumThreads(2)
a=int(sys.argv[1]);file='chunk'+str(a)+'.mp4'
cmd=['ffmpeg','-loglevel','error','-threads','4','-i',file,'-vf','select=not(mod(n\\,60)),scale=in_color_matrix=bt709:out_range=full','-fps_mode','passthrough','-pix_fmt','bgr24','-threads','4','-f','rawvideo','-']
img=np.frombuffer(subprocess.check_output(cmd),np.uint8).reshape((-1,1350,1080,3))
assert len(img)==5
clip=[];phone=[]
for j,f in enumerate(img):
 gray=cv2.cvtColor(f,cv2.COLOR_BGR2GRAY);edg=cv2.Canny(gray,58,163)
 # Select detailed native crops at upper, middle and lower scene level.
 crops=[]
 for y in (110,460,790):
  x=max(range(0,649,27),key=lambda x:edg[y:y+205,x:x+432].mean())
  crops.append(f[y:y+205,x:x+432])
 clip.append(np.vstack(crops))
 phone.append(cv2.resize(f,(432,540),interpolation=cv2.INTER_AREA))
cv2.imwrite("review/play"+str(a)+".jpg",np.vstack([np.hstack(phone),np.hstack(clip)]),[cv2.IMWRITE_JPEG_QUALITY,95])
