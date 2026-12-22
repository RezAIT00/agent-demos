"""Check placed one-shots against their planned second, inside their own stem: finds the steepest rise of level within +-60 ms. python -I align.py v1"""
import sys,json,numpy as np,soundfile as sf
from scipy import signal as S
V=sys.argv[1]; A='../../audio'; L=json.load(open(A+'/placed.json'))['placed']; C={}
K=('hand takes','lever starts','latch clears','lever on its','door comes','seal lets go','lever springs','rubber stop','latch rattles','fingers close','twig springs','something bangs','dog two','seat lets','clock','wings')
for e in L:
    if not e['what'].startswith(K) or (e['what']=='clock' and e['t'] not in(1,2,3,7,8,9,52,55)): continue
    s=e['stem']
    if s not in C: x,sr=sf.read(f'{A}/stems_{V}/{s}.wav'); x=S.sosfiltfilt(S.butter(2,[300,12000],'bp',fs=sr,output='sos'),x,axis=0); C[s]=np.sqrt(S.oaconvolve((x**2).sum(1),np.hanning(97)/48,'same').clip(1e-16))
    v=C[s]; i=int(e['t']*48000); a=max(0,i-2880); w=20*np.log10(v[a:i+2880]); r=w[240:]-w[:-240]; j=int(np.argmax(r)); print(f"{e['t']:7.3f} {e['what'][:34]:34s} rise {r[j]:5.1f} dB at {((a+j+120-i)/48):6.1f} ms   peak {20*np.log10(v[a:i+4800].max()):.0f}")
