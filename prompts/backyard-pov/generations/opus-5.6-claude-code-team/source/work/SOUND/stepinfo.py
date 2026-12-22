# per file: length, rate, count of steps, level over background, centroid; usage: stepinfo.py files...
import sys,glob,numpy as np,soundfile as sf
from scipy.signal import resample_poly,butter,sosfiltfilt,find_peaks
for pat in sys.argv[1:]:
  for f in sorted(glob.glob(pat)):
    x,sr=sf.read(f,always_2d=True); ch=x.shape[1]; pk=abs(x).max(); clip=(abs(x)>.997*pk).sum(); x=x.mean(1)
    if sr!=48000:
        from math import gcd; g=gcd(48000,sr); x=resample_poly(x,48000//g,sr//g)
    y=sosfiltfilt(butter(4,[150,12000],'band',fs=48000,output='sos'),x) if len(x)>400 else x
    e=np.sqrt(np.convolve(y*y,np.hanning(961)/480,'same')); d=20*np.log10(e+1e-9)
    p,_=find_peaks(d,height=d.max()-16,distance=int(.22*48000),prominence=8)
    bg=np.percentile(d,8); S=np.abs(np.fft.rfft(y*(e>e.max()*.1)))**2; fr=np.fft.rfftfreq(len(y),1/48000); c=(S*fr).sum()/S.sum()
    print(f'{f[-60:]:60s} {sr} {ch}ch {len(x)/48000:6.1f}s peak {pk:.2f} clip {clip:4d} steps {len(p):3d} snr {np.median(d[p])-bg if len(p) else 0:5.1f} cent {c:5.0f}', np.round(p[:9]/48000,2))
