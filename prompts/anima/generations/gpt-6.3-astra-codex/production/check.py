import sys, numpy as np, cv2, os,json
cv2.setNumThreads(2)
name=sys.argv[1];data=[];prev=None
for j in range(400):
 path='review/'+name+'_'+('%g'%(j/10))+'.jpg'
 if not os.path.isfile(path):break
 img=cv2.imread(path)
 if img is None:break
 hsv=cv2.cvtColor(img,cv2.COLOR_BGR2HSV)
 sel=hsv[(hsv[:,:,1]>=90)&(hsv[:,:,2]>=64),0]
 bins=np.bincount(sel//15,minlength=12)/max(1,len(sel))
 v=float(np.mean(hsv[:,:,2]))/255
 small=cv2.resize(img,(108,135),interpolation=cv2.INTER_AREA)
 distance=float(cv2.mean(cv2.absdiff(small,prev))[1]) if prev is not None else 0
 prev=small
 data.append([j/10,round(v,3),int(sum(bins>=.03)),[round(float(x),3) for x in bins],round(distance,2)])
print(len(data),'fails',[(t,k,v) for t,v,k,b,m in data if k<(4 if t<5 else 3) or v<(.3 if t<5 else .25)])
print('motion',[(t,m) for t,v,k,b,m in sorted(data,key=lambda x:-x[-1])[:14]])
json.dump(data,open('review/'+name+'.json','w'))
