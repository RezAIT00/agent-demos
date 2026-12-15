"""Native-raster crops. Output pixel spacing is identical to that of the full 1080 × 1350 frame."""
import cv2,json
from pathlib import Path
cv2.setNumThreads(2)
items=[
 ('fruit_stall',353,76,364,792,648),
 ('sweeper',411,142,412,814,754),
 ('delivery',573,336,398,722,624),
 ('cart',617,82,470,824,752),
 ('watchers',947,92,408,752,790),
 ('lantern_keeper',1011,32,401,701,772),
 ('upper_walk',1454,0,498,695,701)]
for name,n,x,y,w,h in items:
 p='stills/detail_'+name+'.png'
 full=cv2.imread('review/person_'+str(n)+'.png')
 assert full.shape==(1350,1080,3)
 part=full[y:y+h,x:x+w];assert part.shape==(h,w,3)
 assert cv2.imwrite(p,part,[cv2.IMWRITE_PNG_COMPRESSION,5])
 assert (cv2.imread(p)==part).all()
json.dump([{'file':'detail_'+k+'.png','frame':n,'t':n/60,'left':x,'top':y,'width':w,'height':h} for k,n,x,y,w,h in items],open('stills/crops.json','w'),indent=2)
