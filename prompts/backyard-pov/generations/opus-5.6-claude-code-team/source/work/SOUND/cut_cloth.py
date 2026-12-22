"""Cut single cloth movements (sleeve, jeans). Aligned on the loudest moment. -> audio/clips/{jeans,cotton}/ + cloth.json"""
import sys,os,glob,json; HERE=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,HERE)
from cut import *
A='adobe/foley/'
T={'jeans':[A+'Foley Clothes Jeans Taking Off 04.wav',A+'Foley Hand Rubbing Pants 02.wav',A+'Foley Hand Rubbing Pants Slow 01.wav',A+'Foley Hand Rubbing Pants Fast 01.wav'],
   'cotton':['sonniss/2978/*.flac','sonniss/2979/*.flac','sonniss/693/*.flac','sonniss/5165/*.flac',A+'Foley Hand Rubbing Shirt 02.wav',A+'Foley Hand Rubbing Shirt One Time 01.wav',A+'Foley Clothes Sleeve Pull Up Sleeve 01.wav',A+'Foley T-Shirt Remove T-Shirt 01.wav']}
meta=[]
for s,L in T.items():
    d=OUT+s; os.makedirs(d,exist_ok=True); [os.remove(f) for f in glob.glob(d+'/*.wav')]; n=0
    for pat in L:
        p=one(pat); x=hp(load(p),120); e=env(x,60); pk,_=S.find_peaks(e,height=e.max()*.2,distance=int(.28*SR),prominence=e.max()*.08); c0=0
        for i in pk:
            a=i-int(.32*SR); b=i+int(.38*SR); lo=e[max(0,a):i]; hi=e[i:b]
            u=np.where(lo<.3*e[i])[0]; v=np.where(hi<.25*e[i])[0]; a=max(0,a)+(u[-1] if len(u) else 0); b=i+(v[0] if len(v) else len(hi))
            if b-a<.12*SR: continue
            c=x[a:b].copy(); w=np.hanning(2*min(i-a,int(.12*SR))+1); k=len(w)//2; c[:k]*=w[:k]; w=np.hanning(2*min(b-i,int(.16*SR))+1); k=len(w)//2; c[-k:]*=w[-k:]
            rms=np.sqrt((x[max(0,i-2400):i+2400]**2).mean()); crest=abs(c).max()/rms; c=c/rms*.1
            Fq=np.abs(np.fft.rfft(c,65536))**2; fr=np.fft.rfftfreq(65536,1/SR); cen=float(np.exp((np.log(fr[1:].clip(20))*Fq[1:]).sum()/Fq[1:].sum()))
            sf.write(f'{d}/{n:02d}.wav',c.astype('f4'),SR,subtype='FLOAT'); meta.append(dict(surface=s,file=f'{s}/{n:02d}.wav',src=os.path.relpath(p,RAW).replace('\\','/'),at=round(i/SR,2),dur=round(len(c)/SR,2),pk=(i-a)/SR,cent=round(cen),crest=round(20*np.log10(crest),1))); n+=1
    print(s,n,[ (q['src'].split('/')[-1][:18],q['at'],q['dur'],q['cent'],q['crest']) for q in meta if q['surface']==s][:60])
json.dump(meta,open(OUT+'cloth.json','w'),indent=0)
