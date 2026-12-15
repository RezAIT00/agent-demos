import numpy as np,cv2,sys,glob,os
cv2.setNumThreads(1)
def metrics(a):
 h,s,v=cv2.split(cv2.cvtColor(a.astype(np.float32)*(1/255.),cv2.COLOR_BGR2HSV));valid=(s>=.35)&(v>=.25)
 b=np.bincount(np.minimum((h[valid]/30).astype(np.int32),11),minlength=12)/max(valid.sum(),1)
 return sum(b>=.03),v.mean(dtype=np.float64),b
if __name__=='__main__':
 for name in sorted(glob.glob('work/'+sys.argv[1]+'/*.png'),key=lambda a:float(os.path.basename(a)[:-4])):
  n,v,b=metrics(cv2.imread(name));print('%5s %d %.2f'%(os.path.basename(name)[:-4],n,v),''.join('%3d'%round(f*100) for f in b))
