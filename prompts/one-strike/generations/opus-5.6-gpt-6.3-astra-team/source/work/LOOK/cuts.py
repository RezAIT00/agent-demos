"""neighbours at every cut + black level, median, highlight and shadow colour of the newest graded still per shot"""
import cv2,numpy as np,json,glob,os
B={'S01':'stills/LOOK/m1_S01_b_0100.png','S02':'stills/WET/S02_w5_0036.png','S03':'stills/HAIR/S03_s4_0016.png','S04':'stills/HANDS/S04_0047.png','S05':'stills/SPLASH/S05_b_0034.png','S06':'stills/ASM/S06_0040.png','S07':'stills/LOOK/_S07t3.png','S08':'stills/WET/S08_w5_0034.png','S09':'stills/BACKDROP/S09_d_0084.png','S10':'stills/CUIRASS/S10_r_0030.png'}
if os.path.exists('work/LOOK/cuts.json'): B.update(json.load(open('work/LOOK/cuts.json')))
I={}
for s,p in B.items():
    i=cv2.resize(cv2.imread(p),(960,540),interpolation=cv2.INTER_AREA); I[s]=i; L=cv2.cvtColor(i,cv2.COLOR_BGR2GRAY).astype(float); d=L<np.percentile(L,20); m=i[d].mean(0)[::-1]
    print(s,'p1 %3.0f p5 %3.0f med %3.0f p99 %3.0f'%tuple(np.percentile(L,(1,5,50,99))),'clip%% %.2f'%((i.min(2)>248).mean()*100),'shadow rgb',m.round().astype(int),os.path.basename(p))
k=sorted(I); lab=lambda i,t:cv2.putText(i.copy(),t,(12,28),0,.8,(255,255,255),1,cv2.LINE_AA)
rows=[np.hstack([cv2.resize(lab(I[a],a),(480,270),interpolation=cv2.INTER_AREA),cv2.resize(lab(I[b],b),(480,270),interpolation=cv2.INTER_AREA)]) for a,b in zip(k,k[1:])]
rows.append(rows[-1]*0); cv2.imwrite('stills/LOOK/cuts.png',np.hstack([np.vstack(rows[:5]),np.zeros((1350,20,3),np.uint8),np.vstack(rows[5:])]))
cv2.imwrite('stills/LOOK/phone.png',np.vstack([np.hstack([cv2.resize(I[a],(300,169),interpolation=cv2.INTER_AREA) for a in k[j:j+5]]) for j in (0,5)]))
