"""Where are the beats and the big hits in the chosen music, near the window that maps onto the film?"""
import numpy as np, json, os
from measure import load, H
x=load(os.path.join(H,"downloads","music","LastAndFirstLight.mp3"),24000,900).mean(1); n=240; k=len(x)//n; e=20*np.log10(np.sqrt((x[:k*n].reshape(k,n)**2).mean(1))+1e-6)
from scipy import signal
s=signal.convolve(e,np.ones(10)/10,"same"); rise=np.r_[np.zeros(15),s[15:]-s[:-15]]
for a,b in((318,345),(345,372),(372,396)):
    r=rise[a*100:b*100]; pk,_=signal.find_peaks(r,height=5,distance=30); print(a,b,[(round(a+p/100,2),round(float(r[p]),1),round(float(s[a*100+p]),1)) for p in pk][:24])
print("level per s 325-392", [int(round(float(s[t*100:t*100+100].mean()))) for t in range(325,392)])
