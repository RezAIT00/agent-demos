"""steps.py VERSION: every foot contact in placed.json against the steepest rise within 20 ms in the steps stem"""
import sys,json,numpy as np,soundfile as sf
from scipy import signal as S
V=sys.argv[1]; A='../../audio/'; x,sr=sf.read(A+f'stems_{V}/steps.wav',dtype='float32'); x=x.mean(1); y=S.sosfiltfilt(S.butter(3,[150,9000],'band',fs=sr,output='sos'),x); e=np.sqrt(np.convolve(y*y,np.hanning(145)/72,'same'))+1e-9
P=json.load(open(A+'placed.json')); F=json.load(open('../../core/body_events.json')); want=[f for f in F['foley'] if f['type']=='foot_contact']; print('contacts in body_events',len(want),'steps placed',len(P['steps']), 'version',P['version'],F['version'])
D=[]; last=None
for s in P['steps']:
    i=int(s['t']*sr); w=e[i-960-96:i+960+96]; d=w[192:]-w[:-192]; o=(int(np.argmax(d))-960)/48; D.append(o); rep=' SAME CLIP TWICE' if s['clip']==last else ''; last=s['clip']
    if abs(o)>8 or rep or s['surface'] in('patio','doormat'): print(f"{s['t']:6.2f} {s['surface']:8s} {s['clip']} {o:+.1f} ms{rep}")
D=np.array(D); print('n',len(D),'within 15 ms',(abs(D)<15).sum(),'median',np.median(D).round(2),'min',D.min().round(1),'max',D.max().round(1)); pc=[s['clip'] for s in P['steps'] if s['surface'] in('patio','doormat')]; print('patio/doormat steps',len(pc),'different clips',len(set(pc)))
