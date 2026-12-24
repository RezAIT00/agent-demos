import sys,os
os.environ['OPENBLAS_NUM_THREADS']='1'
sys.path.insert(0,'sound')
from timing import *
import numpy as np,soundfile as sf
from scipy import signal
for i,k,stem,hz in [(2,'breath','hits',0),(7,'mask_in_steel','tone',0),(8,'bloom_peak','hits',6000),(10,'mask_falls','hits',0),(10,'mask_bounce','hits',0)]:
 t=n(ev(i,k));x,r=sf.read('work/SOUND/one_strike_'+stem+'.wav',start=t-4800,frames=9600)
 if hz:x=signal.sosfilt(signal.butter(4,hz,'high',fs=R,output='sos'),x,axis=0)
 v=20*np.log10(np.max(abs(x.reshape(200,48,2)),axis=(1,2))+1e-7)
 print(k,'-32..-1',v[68:100].round().astype(int),'\n0..31',v[100:132].round().astype(int))

