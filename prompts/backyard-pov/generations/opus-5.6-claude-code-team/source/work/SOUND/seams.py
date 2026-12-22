"""python -I seams.py v2: level jumps in the continuous layers, and the garden against the door angle"""
import sys,json,numpy as np,soundfile as sf
from scipy import signal as S
V=sys.argv[1]; A='../../audio/stems_'+V+'/'; sr=48000; rd=lambda n: sf.read(A+n+'.wav')[0]
def rms(x,w): n=int(w*sr); k=len(x)//n; return 10*np.log10((x[:k*n]**2).sum(1).reshape(k,n).mean(1)+1e-14)
for n in ('trees','bed','insects','distant','garden_in_room','room'):
    x=S.sosfilt(S.butter(2,300,'hp',fs=sr,output='sos'),rd(n),axis=0); r=rms(x,.1); d=np.diff(r); q=[i for i in np.argsort(-abs(d)) if r[i:i+2].max()>-65][:5]; print(n,'biggest 100 ms jumps:',[(round((i+1)*.1,1),round(float(d[i]),1)) for i in q])
g=sum(rd(n) for n in ('garden_in_room','trees','bed','birds','insects','distant')); sos=S.butter(4,2000,'hp',fs=sr,output='sos'); h=S.sosfilt(sos,g,axis=0); a=rms(g,.2); b=rms(h,.2); D=json.load(open('../../core/door.json'))['data']; C=json.load(open('../../core/camera.json'))['data']
w=int(.2*sr); s=lambda i:(lambda y: round(float(10*np.log10(((y[:,0]-y[:,1])**2).mean()/((y[:,0]+y[:,1])**2).mean()+1e-9)),1))(g[i*w:(i+1)*w])
for t0,t1,st in ((10.6,15.4,.4),(48.6,57,.8)):
    print('   t  leaf   eye y  level  treble  side/mid')
    for t in np.arange(t0,t1,st): i=int(round(t/.2)); f=int(t*30+3); print(f'{t:5.1f} {D[f][0]:5.0f} {C[f][1]:7.2f} {a[i]:6.1f} {b[i]:6.1f} {s(i):6.1f}')
