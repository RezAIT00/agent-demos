"""Measure the mix. python -I check.py v1 -> prints loudness, true peak, stem balance, step timing, seams, clicks; writes sheets/mix_*.png"""
import sys,os,json; HERE=os.path.dirname(os.path.abspath(__file__)); A=os.path.abspath(HERE+'/../../audio')
import numpy as np,soundfile as sf,cv2,pyloudnorm
from scipy import signal as S
V=sys.argv[1]; SR=48000; m,sr=sf.read(f'{A}/mix_{V}.wav'); M=pyloudnorm.Meter(SR); L=json.load(open(A+'/placed.json')); print('len',len(m)/sr,sr,m.shape,'I',round(M.integrated_loudness(m),2),'TP',round(20*np.log10(abs(S.resample_poly(m,8,1,axis=0)).max()),2),'DC',m.mean(0),'gain',L['gain_db'],'lim',L['limiter_max_db'],L['limited_ms'])
k=[(np.array([1.53512485958697,-2.69169618940638,1.19839281085285]),np.array([1.,-1.69065929318241,.73248077421585])),(np.array([1.,-2.,1.]),np.array([1.,-1.99004745483398,.99007225036621]))]
def kw(x):
    for b,a in k: x=S.lfilter(b,a,x,axis=0)
    return x
def st(x,win=1.0): c=np.cumsum(np.r_[0,(kw(x)**2).sum(1)]); n=int(win*SR); i=np.arange(0,60)*SR; j=np.minimum(i+n,len(x)); return -.691+10*np.log10((c[j]-c[i])/n+1e-12)
S1=st(m); print('LRA',round(M.loudness_range(m),1) if hasattr(M,'loudness_range') else '')
names=['breath','cloth','chair','steps','door','leaf','room','trees','bed','birds','insects','distant','own_reverb','garden_in_room']; Z={n:sf.read(f'{A}/stems_{V}/{n}.wav')[0] for n in names}
print('sum of stems - mix residual dB',round(20*np.log10(abs(sum(Z.values())-m).max()+1e-12),1)); T=np.array([st(Z[n]) for n in names])
print('sec     mix '+' '.join(f'{n[:6]:>6}' for n in names)); 
for s in range(0,60,int(os.environ.get('STEP',2))): print(f'{s:3d} {S1[s:s+2].mean():7.1f} '+' '.join(f'{T[i,s:s+2].max():6.0f}' for i in range(len(names))))
c=S.correlate if 0 else None; lr=np.corrcoef(m[:,0],m[:,1])[0,1]; mono=20*np.log10(np.std(m.mean(1))/np.sqrt((m**2).mean())); print('L/R corr',round(lr,2),'mono fold dB',round(mono,1),'L-R balance dB',round(20*np.log10(np.std(m[:,0])/np.std(m[:,1])),2))
# step timing
x=S.sosfiltfilt(S.butter(2,[150,9000],'bp',fs=SR,output='sos'),Z['steps'],axis=0); e=np.sqrt(S.oaconvolve((x**2).sum(1),np.hanning(145)/72,'same').clip(0)); D=[]
for q in L['steps']:
    i=int(q['t']*SR); a=max(0,i-int(.05*SR)); seg=e[a:i+int(.12*SR)]; pk=seg.max(); on=a+int(np.argmax(seg>.15*pk)); D.append((on-i)/48)
D=np.array(D); print('steps',len(D),'onset error ms: median',round(np.median(D),1),'min',round(D.min(),1),'max',round(D.max(),1),'over 15:',[(q['t'],round(d,1)) for q,d in zip(L['steps'],D) if abs(d)>15])
r=[a['clip']==b['clip'] for a,b in zip(L['steps'],L['steps'][1:])]; print('same clip twice in a row',sum(r),'distinct clips per surface',{s:(len({q['clip'] for q in L['steps'] if q['surface']==s}),sum(q['surface']==s for q in L['steps'])) for s in('rug','floor','mat','patio','lawn')})
# clicks: single-sample jumps far above their surroundings
d=abs(np.diff(m,2,axis=0)).max(1); med=S.medfilt(d[::1],0+1) if 0 else np.sqrt(S.oaconvolve(d**2,np.ones(961)/961,'same').clip(1e-16)); q=np.where(d>14*med)[0]; q=q[np.r_[True,np.diff(q)>480]] if len(q) else q; print('click suspects',[round(i/SR,3) for i in q[:20]])
def sheet(x,out,W=1800,H=330):
    f,t,P=S.stft(x,SR,nperseg=4096,noverlap=4096-1024); P=20*np.log10(abs(P)+1e-9); fb=np.geomspace(35,20000,H); P=P[np.searchsorted(f,fb).clip(0,len(f)-1)][::-1]; im=np.clip((P+115)/75,0,1); im=cv2.resize((im*255).astype('u1'),(W,H),interpolation=cv2.INTER_AREA); im=cv2.applyColorMap(im,cv2.COLORMAP_INFERNO)
    for s in range(0,60,5): cv2.putText(im,str(s),(int(W*s/60)+2,H-4),0,.4,(0,255,255),1); cv2.line(im,(int(W*s/60),H-14),(int(W*s/60),H),(0,255,255),1)
    for q in (100,1000,10000): cv2.line(im,(0,int(np.interp(-q,-fb[::-1],np.arange(H)))),(8,int(np.interp(-q,-fb[::-1],np.arange(H)))),(255,255,255),1)
    return im
def lab(im,s): cv2.putText(im,s,(12,14),0,.45,(255,255,255),1,cv2.LINE_AA); return im
cv2.imwrite(HERE+f'/sheets/mix_{V}.png',np.vstack([lab(sheet(m[:,0],''),'MIX L'),lab(sheet(m[:,1],''),'MIX R')]))
cv2.imwrite(HERE+f'/sheets/stems_{V}.png',np.vstack([lab(sheet(Z[n].mean(1),'',1800,112),n) for n in names]))
