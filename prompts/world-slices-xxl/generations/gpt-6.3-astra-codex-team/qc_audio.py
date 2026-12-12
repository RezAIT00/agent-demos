from pathlib import Path
import subprocess as sp, json, numpy as np, sys
for mode in sys.argv[1:] or ['wide','vertical']:
 master=Path('world-slices-xxl'+('-vertical' if mode=='vertical' else '')+'.mp4')
 def decode(f):
  return np.frombuffer(sp.check_output(['ffmpeg','-v','error','-i',str(f),'-vn','-f','f32le','-ac','2','-ar','48000','pipe:1']),dtype=np.float32).reshape(-1,2)
 a=decode('qa/'+mode+'.wav')
 b=decode(master)
 assert len(b)>=len(a) and len(b)<len(a)+1024
 tail=len(b)-len(a)
 b=b[:len(a)]
 assert np.isfinite(b).all()
 def rms(x): return float(np.sqrt(np.mean(x*x)))
 energy=np.sqrt(np.mean(b.reshape((-1,4800,2))**2,axis=(1,2)))
 residual=20*np.log10(rms(a)/rms(a-b))
 delta=np.abs(np.diff(b,axis=0))
 loc=np.unravel_index(np.argmax(delta),delta.shape)
 cuts=list(range(8,int(len(a)/48000),8))
 if mode=='vertical':cuts+= [6,12,18]
 score={'audioSamples':len(a),'decoderPaddingSamples':tail,'relativeSignalToCodingErrorDb':round(float(residual),2),'quietest100msDbFS':round(float(20*np.log10(max(energy.min(),1e-10))),3),'silent100ms':int((energy<1.e-6).sum()),'largestStep':float(delta[loc]),'stepTime':float(loc[0]/48000),'maxStepAcrossChunkAndShotBoundaries':max(float(delta[t*48000-1].max()) for t in cuts),'rmsLeftRight':[rms(x) for x in b.T]}
 print(mode,score)
 Path('qa/'+mode+'-signal.json').write_text(json.dumps(score,indent=1))
