import soundfile as sf,numpy as np
from pathlib import Path
from scipy.signal import find_peaks,welch
for p in sorted(Path('assets/SOUND').glob('*.mp3')):
 y,r=sf.read(p,always_2d=True)
 x=y.mean(1)
 n=round(r*.005)
 e=np.sqrt(np.mean(x[:len(x)//n*n].reshape(-1,n)**2,axis=1))
 db=20*np.log10(e/e.max()+1e-6)
 peaks=find_peaks(db,distance=40,height=-15,prominence=8)[0]
 f,w=welch(x,r,nperseg=min(16384,len(x)))
 bins=find_peaks(w)[0]
 bands=f[sorted(bins,key=lambda k:-w[k])[:5]].astype(int)
 a=np.argmax(db>-24)
 print(p.stem,len(x)/r,y.shape[1],'onset',round(a*.005,3),'peak',round(np.argmax(abs(x))/r,3),'hz',bands,'peaks:',np.round(peaks[:10]*.005,3))
 d=max(1,round(len(db)/110))
 print(''.join(' .-+x#@'[max(0,min(6,int(6.8+db[i:i+d].max()/6)))] for i in range(0,len(db),d)))
