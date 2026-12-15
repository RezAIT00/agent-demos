import numpy as np,sys,cv2,os,json
name=sys.argv[1];w=int(sys.argv[2]);h=int(1.25*w)
os.makedirs('review',exist_ok=True)
def load(i):
 img=cv2.imread('review/'+name+'_'+str(i)+'.jpg');small=cv2.resize(img,(432,540),interpolation=cv2.INTER_AREA)
 for res,a in enumerate([img,small]):
  hsv=cv2.cvtColor(a,cv2.COLOR_BGR2HSV)
  sel=hsv[(hsv[:,:,1]>=90)&(hsv[:,:,2]>=64),0]
  bins=np.bincount(sel//15,minlength=12)/max(1,len(sel))
  data.append([i,res,round(float(np.mean(hsv[:,:,2]))/255,3),int(sum(bins>=.03)),np.round(bins,3).tolist(),round(cv2.Laplacian(cv2.cvtColor(a,cv2.COLOR_BGR2GRAY),cv2.CV_32F).var().item(),1)])
 return cv2.resize(img,(w,h),interpolation=cv2.INTER_AREA)
data=[]
frames=[load(i) for i in range(40)]
sheet=np.vstack([np.hstack(frames[i:i+8]) for i in range(0,40,8)])
cv2.imwrite('review/'+name+'.jpg',sheet,[cv2.IMWRITE_JPEG_QUALITY,95]);json.dump(data,open('review/'+name+'.json','w'))
print('fails',[(i,v,k) for i,r,v,k,*_ in data if not r and (k<(4 if i<5 else 3) or v<(.30 if i<5 else .25))])
