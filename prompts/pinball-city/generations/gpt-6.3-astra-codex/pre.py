import cv2 as c,numpy as np
m=[];frames=[];v=[]
def stat(a):
 h,s,b=c.split(c.cvtColor(a,c.COLOR_BGR2HSV))
 hist=np.bincount(h[(s>=90)&(b>=64)]//15,minlength=12)
 return (hist>=a.size*.01).sum(),b.mean()/255,hist
for i,data in enumerate(open('work/pre.bin','rb').read().split(b'\xff\xd9')[:-1]):
 a=c.imdecode(np.frombuffer(data+b'\xff\xd9',np.uint8),1);frames.append(a)
 n,b,hist=stat(a);m.append(n);v.append(b)
 if n<(4 if i<50 else 3) or b<(.3 if i<50 else .2):print(i,n,b.round(2),hist)
print(min(m[:50]),min(v[:50]),min(m),min(v),np.argsort(np.abs(np.diff(v)))[-12:])
for j in range(4):
 c.imwrite(f'work/t{j}.jpg',np.vstack([np.hstack(frames[i:i+10]) for i in range(j*100,j*100+100,10)]))

