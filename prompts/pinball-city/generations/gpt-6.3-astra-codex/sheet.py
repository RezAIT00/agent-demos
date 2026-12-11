import cv2,numpy as np,sys
if len(sys.argv)>1:
 cap=cv2.VideoCapture('pinball-city.mp4')
 def grab(i):
  cap.set(1,int(i*60));return cap.read()[1]
else:
 def grab(i):return cv2.imread('work/v'+str(i)+'.jpg')
def sheet(times,n=5,w=220,path="work/sheet.jpg"):
 imgs=[]
 for i in times:
  a=grab(i)
  a=cv2.resize(a,(w,w*5//4),interpolation=cv2.INTER_AREA)
  imgs.append(a)
 cv2.imwrite(path,np.vstack([np.hstack(imgs[i:i+n]) for i in range(0,len(imgs),n)]),[1,96])
sheet(range(40))

