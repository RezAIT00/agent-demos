"""Reads audio_report/soundtrack.wav and writes spectrogram.png, loudness.png and measurements.txt."""
import os
os.environ.setdefault('OMP_NUM_THREADS','4')
import numpy as np, matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from scipy import signal
H=os.path.dirname(os.path.abspath(__file__)); from scipy.io import wavfile; raw=wavfile.read(os.path.join(H,'soundtrack.wav'))[1]; X=raw.astype(np.float64)/(2147483648. if raw.dtype.kind=='i' else 1.); SR=48000; N=len(X); A=[0,5.66,11.64,17.05,22.76,28.26,33.96,40]; NM=['city','reef','dunes','avenue','falls','ice','home']; out=[]
def P(*a):
    s=' '.join(str(x) for x in a); print(s); out.append(s)
M=X.mean(1); S=(X[:,0]-X[:,1])/2
P('samples',N,'=',N/SR,'s','| max |x| %.4f'%abs(X).max(),'| DC L %.2e R %.2e'%tuple(X.mean(0)),'| samples at full scale',int((abs(X)>=.9999).sum()))
# K weighting, short-term (3 s) loudness on the circular signal
b1,a1=[1.53512485958697,-2.69169618940638,1.19839281085285],[1,-1.69065929318241,.73248077421585]; b2,a2=[1,-2,1],[1,-1.99004745483398,.99007225036621]
Y=np.concatenate([X[-SR*4:],X,X[:SR*4]]); K=signal.lfilter(b2,a2,signal.lfilter(b1,a1,Y,axis=0),axis=0); c=np.concatenate([[0],np.cumsum((K**2).sum(1))]); lu=lambda i,j:-.691+10*np.log10((c[j]-c[i])/(j-i)+1e-12)
t=np.arange(0,40,.1); st=np.array([lu(int((x+4-1.5)*SR),int((x+4+1.5)*SR)) for x in t]); mo=np.array([lu(int((x+4-.2)*SR),int((x+4+.2)*SR)) for x in t])
d1=np.abs(st-np.roll(st,10)).max(); P('short-term loudness: min %.1f max %.1f LUFS, largest change within 1 s %.1f LU (circular, so the loop point is included)'%(st.min(),st.max(),d1)); dm=np.abs(mo-np.roll(mo,4)); P('momentary loudness: min %.1f max %.1f, largest change within 0.4 s %.1f LU at t=%.1f'%(mo.min(),mo.max(),dm.max(),t[dm.argmax()]))
P('stereo correlation %.2f'%np.corrcoef(X[:,0],X[:,1])[0,1],'| loss when summed to mono %.2f dB'%(10*np.log10((M**2).mean()/((X**2).mean()))))
j=np.abs(np.diff(np.concatenate([X[-2000:],X[:2000]]),axis=0)); P('largest sample step across the seam %.4f, elsewhere near it %.4f'%(np.abs(X[0]-X[-1]).max(),np.delete(j,1999,axis=0).max()))
# band balance per section
bands=[(20,60),(60,120),(120,250),(250,500),(500,1000),(1000,2000),(2000,5000),(5000,10000),(10000,20000)]; P('band levels relative to the section total, dB'); P(' '*8+''.join('%10s'%('%d-%d'%b) for b in bands))
for i in range(7):
    s=M[int(A[i]*SR):int(A[i+1]*SR)]; f,p=signal.welch(s,SR,nperseg=8192); P('%-8s'%NM[i]+''.join('%10.1f'%(10*np.log10(p[(f>=a)&(f<b)].sum()/p.sum()+1e-12)) for a,b in bands))
# steady tones above 2 kHz and resonances between 2 and 5 kHz
f,tt,Z=signal.stft(np.concatenate([M,M[:SR]]),SR,nperseg=4096,noverlap=3072); D=20*np.log10(abs(Z)+1e-9); ref=20*np.log10(np.sqrt((abs(Z)**2).sum(0))+1e-9); bg=signal.medfilt2d(D,(31,1)); pk=(D-bg>14)&(D-ref>-34); hi=(f>2000)&(f<12000); dt=tt[1]-tt[0]; run=np.zeros(len(f)); best=[]
for k in range(pk.shape[1]):
    nb=pk[:,k]; run=np.where(nb,run+1,0)
    for q in np.where(hi&(run*dt>.5))[0]: best.append((f[q],tt[k],run[q]*dt))
P('tones above 2 kHz that last longer than 0.5 s (14 dB above their surroundings, within 34 dB of the total):',len(best),sorted({(round(a/50)*50,round(b)) for a,b,_ in best})[:12])
f2,p2=signal.welch(M,SR,nperseg=16384); L=10*np.log10(p2+1e-16); sm=signal.savgol_filter(L,401,2); z=(f2>2000)&(f2<5000); P('long-term spectrum 2-5 kHz: highest point %.1f dB above its smoothed curve at %d Hz'%((L-sm)[z].max(),f2[z][(L-sm)[z].argmax()]))
fig,ax=plt.subplots(3,1,figsize=(22,15),gridspec_kw={'height_ratios':[3,1,1]}); F,TT,Q=signal.spectrogram(M,SR,nperseg=4096,noverlap=3072,window='hann'); im=ax[0].pcolormesh(TT,F[1:],10*np.log10(Q[1:]+1e-14),vmin=-110,vmax=-35,cmap='magma',shading='auto'); ax[0].set_yscale('log'); ax[0].set_ylim(30,20000); ax[0].set_ylabel('Hz'); ax[0].set_title('The Zipper, soundtrack (mono sum)')
ax[1].plot(t,st,label='short-term (3 s)'); ax[1].plot(t,mo,lw=.8,alpha=.7,label='momentary (0.4 s)'); ax[1].axhline(-14,color='k',lw=.6); ax[1].set_ylim(-30,-6); ax[1].set_ylabel('LUFS'); ax[1].legend(); ax[1].grid(alpha=.3); ax[2].plot(np.arange(0,N,48)/SR,X[::48,0],lw=.3); ax[2].set_ylim(-1,1)
for a in ax:
    a.set_xlim(0,40)
    for q in A[1:-1]: a.axvline(q,color='c',lw=.9)
ax[2].set_xlabel('s'); plt.tight_layout(); plt.savefig(os.path.join(H,'spectrogram.png'),dpi=80); fig=plt.figure(figsize=(14,4)); plt.plot(t,st); plt.plot(t,mo,lw=.7,alpha=.6); plt.grid(alpha=.3); plt.ylim(-30,-6); plt.ylabel('LUFS'); plt.xlabel('s'); plt.legend(['short-term 3 s','momentary 0.4 s']); [plt.axvline(q,color='c',lw=.9) for q in A[1:-1]]; plt.tight_layout(); plt.savefig(os.path.join(H,'loudness.png'),dpi=90)
open(os.path.join(H,'measurements.txt'),'w').write('\n'.join(out)+'\n')
