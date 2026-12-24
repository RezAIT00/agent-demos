import soundfile as sf,numpy as np
from scipy import signal
clips=[]
for s in ['breath2 0 4','hide 4.5 5.8','cloth 1 2','blade 0 .5','blade2 0 1','draw 0 .38','iron 0 2.5','ring 0 2','snap .2 .8','wood 12 12.6','step 0 1.3','step 5.5 6.8','step 15 16.2','rock 0 .8','pond 0 .85','drip 0 .25','bead 0 .49','spray .6 1.25','heart 4 6.5','storm 6 8','rain 3 5']:
 k,a,b=s.split()
 with sf.SoundFile('assets/SOUND/'+k+'.mp3') as f:
  fs=f.samplerate
  f.seek(int(float(a)*fs))
  x=f.read(int((float(b)-float(a))*fs),always_2d=True).mean(1)
 x=signal.sosfilt(signal.butter(3,32,'high',fs=fs,output='sos'),x)
 print(s,'first/peak',float(a)+round(np.argmax(abs(x)>.14*max(abs(x)))/fs,4),float(a)+round(np.argmax(abs(x))/fs,4))
 clips.extend([signal.resample_poly(x*0.96/max(abs(x)),16000,fs),np.zeros(3200)])
sf.write('work/SOUND/ref.wav',np.concatenate(clips),16000)
