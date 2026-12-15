"""Additional spectral, seam and stereo checks. Run after analyze.py."""
import numpy as np,scipy.signal as ss,subprocess,sys,json,re
from scipy.ndimage import minimum_filter1d
from scipy.io import wavfile
src=sys.argv[1] if len(sys.argv)>1 else 'anima.mp4'
sr=48000
d=subprocess.check_output(['ffmpeg','-loglevel','error','-threads','4','-i',src,'-vn','-map','0:a:0','-f','f32le','-'])
pcm=np.frombuffer(d,dtype=np.float32).reshape(-1,2).astype(np.float64)[:1920000]
master_rate,master=wavfile.read('music.wav')
assert master_rate==sr and master.shape==pcm.shape
mono=pcm.mean(1)
def crossing(x):
 step=abs(x[0]-x[-1])
 diff=np.abs(np.diff(x,axis=0))
 return {'edge_step_FS':step.tolist(),'adjacent_sample_percentiles':(100*np.mean(diff<=step,axis=0)).tolist(),'max_step_FS':diff.max(0).tolist(),'dc':x.mean(0).tolist()}
# 4096-pt Hann with a 10 ms hop. Level of the strongest frequency bin continuously present for half a second.
f,t,q=ss.stft(mono.astype(np.float32),fs=sr,nperseg=4096,noverlap=4096-480,boundary=None,padded=False)
keep=f>2000
a=20*np.log10(np.maximum(1e-9,2*abs(q[keep])))
m=minimum_filter1d(a,51,axis=1,mode='constant',cval=-200)
i,j=np.unravel_index(np.argmax(m),m.shape)
high={'bin_Hz':float(f[keep][i]),'center_s':float(t[j]),'level_dBFS':float(m[i,j])}
# Inspect all 0.1 s short-term updates after the first complete 3 second window.
text=open('audio_report/ebur128.txt',encoding='utf8').read()
a=np.array([list(map(float,m)) for m in re.findall(r't:\s*([.0-9]+).*?M:\s*(-?[.0-9]+)\s+S:\s*(-?[.0-9]+)',text)])
s=a[(a[:,0]>2.98)&(a[:,2]>-70),2]
loud={'minimum':min(s),'maximum':max(s),'largest_step_per_100ms':max(abs(np.diff(s))),'largest_change_3s':max(abs(s[30:]-s[:-30]))}
r={'decoded_source':src,'stereo_pairs':len(pcm),'master':crossing(master.astype(float)),'decoded':crossing(pcm),'stereo_correlation':float(np.corrcoef(pcm.T)[0,1]),'mono_average_loss_dB':float(10*np.log10(np.mean(mono**2)/np.mean(pcm**2))),'upper_sustained_bin':high,'short_term_LUFS':loud}
print(json.dumps(r,indent=2))
json.dump(r,open('audio_report/stereo_and_loop.json','w'),indent=2)
