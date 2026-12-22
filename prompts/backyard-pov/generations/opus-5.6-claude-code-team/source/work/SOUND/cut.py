"""Cut single footsteps out of long recordings. run: python -I cut.py -> audio/clips/<surface>/*.wav (48k mono float, onset at 40 ms) + clips.json (measurements, source file)"""
import sys,os,glob,json; HERE=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,HERE)
import numpy as np, soundfile as sf
from scipy import signal as S
ROOT=os.path.abspath(HERE+'/../..'); RAW=ROOT+'/audio/raw/'; OUT=ROOT+'/audio/clips/'; SR=48000; PRE=int(.040*SR)
def load(p,a=0,b=None,ch=None):
    x,sr=sf.read(p,dtype='float32',always_2d=True,start=0); x=x[int(a*sr):int(b*sr) if b else None]
    if ch is None: ch=int(np.argmax((x**2).sum(0)))
    x=x[:,ch].astype('f8')
    if sr!=SR:
        g=np.gcd(sr,SR); x=S.resample_poly(x,SR//g,sr//g)
    return x
def hp(x,f,o=2): return S.sosfiltfilt(S.butter(o,f,'hp',fs=SR,output='sos'),x)
def env(x,ms=4):
    n=int(ms*SR/1000)|1; return np.sqrt(S.fftconvolve(x*x,np.hanning(n)/np.hanning(n).sum(),'same').clip(0)+1e-14)
def one(p): return glob.glob(RAW+p)[0]
# surface: (file, start, end, highpass, rel. threshold dB under the loudest, min gap s, max length s)
T={
'floor':[('fsd50k/388504/388504.wav',0,None,45,16,.42,.42),('fsd50k/405114/405114.wav',0,None,45,14,.42,.42),('fsd50k/265110/265110.wav',1.6,6.7,45,14,.42,.42),('fsd50k/412785/412785.wav',0,None,45,14,.42,.42)],
'thud':[('sonniss/2619/*.flac',0,None,30,14,.4,.35)],
'mat':[('sonniss/855/*.flac',0,40,45,12,.35,.42)],
'patio':[('fsd50k/273113/273113.wav',1.35,27.7,60,15,.33,.42),('fsd50k/348752/348752.wav',0,None,60,14,.4,.42)],   # low sneakers on paving slabs, sneakers on a paved path
'grass':[('sonniss/2095/*.flac',0,None,45,14,.3,.42)],
}
if __name__=='__main__':
    meta=[]
    for surf,L in T.items():
        d=OUT+surf; os.makedirs(d,exist_ok=True); [os.remove(f) for f in glob.glob(d+'/*.wav')]; n=0
        for pat,a,b,f,thr,gap,mx in L:
            p=one(pat); x=hp(load(p,a,b),f); e=env(x,6); eh=env(hp(x,300),4)
            pk,_=S.find_peaks(e,height=e.max()*10**(-thr/20),distance=int(gap*SR)); floor=np.percentile(eh,8)
            for k,i in enumerate(pk):
                # onset: walk back from the peak to the last point where the step is under 12 % of its peak, inside 160 ms
                j0=max(0,i-int(.16*SR)); seg=e[j0:i+1]; under=np.where(seg<.12*e[i])[0]; on=j0+(under[-1] if len(under) else int(np.argmin(seg)))
                end=on+int(mx*SR); nx=pk[k+1] if k+1<len(pk) else len(x)
                end=min(end,nx-int(.06*SR),len(x)); 
                if on-PRE<0 or end-on<int(.14*SR): continue
                c=x[on-PRE:end].copy(); fi=int(.025*SR); fo=min(int(.12*SR),len(c)//3); c[:fi]*=np.hanning(2*fi)[:fi]; c[-fo:]*=np.hanning(2*fo)[fo:]
                F=np.abs(np.fft.rfft(c*1,65536))**2; fr=np.fft.rfftfreq(65536,1/SR); lo=F[fr<250].sum()/F.sum(); cen=np.exp((np.log(fr[1:].clip(20))*F[1:]).sum()/F[1:].sum())
                pre=np.sqrt((x[max(0,on-int(.05*SR)):on]**2).mean()); rms=np.sqrt((c[PRE:PRE+int(.2*SR)]**2).mean())
                q=dict(surface=surf,file=f'{surf}/{n:02d}.wav',src=os.path.relpath(p,RAW).replace('\\','/'),at=round(a+on/SR,3),dur=round((end-on)/SR,3),peak=round(float(abs(c).max()),4),rms=round(float(rms),5),snr=round(float(20*np.log10(rms/(floor+1e-9))),1),lowpart=round(float(lo),2),cent=round(float(cen)),crest=round(float(20*np.log10(abs(c).max()/rms)),1))
                c/=rms; sf.write(OUT+q['file'],(c*.1).astype('f4'),SR,subtype='FLOAT'); meta.append(q); n+=1
        print(surf,n)
    json.dump(meta,open(OUT+'clips.json','w'),indent=0)
    for q in meta: print(q['file'],q['src'][-28:],q['at'],q['dur'],'snr',q['snr'],'low',q['lowpart'],'cen',q['cent'],'crest',q['crest'])
