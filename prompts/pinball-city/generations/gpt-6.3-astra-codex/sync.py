import json,subprocess,hashlib
import numpy as np
from scipy import signal
from pathlib import Path
def read(path):
 return np.frombuffer(subprocess.check_output(['ffmpeg','-v','error','-i',path,'-map','0:a:0','-t','40','-ac','1','-ar','48000','-f','f32le','-']),dtype='float32')
a,b=read("work/song.wav"),read("pinball-city.mp4")
hits=json.load(open("pinball/hits.json"))
sync=[]
for h in hits:
 i=h['sample'];assert i==800*h['frame']
 p=a[i:i+4800];q=b[i-800:i+5600]
 corr=signal.correlate(q,p,mode='valid',method='fft')
 j=int(np.argmax(corr));similar=float(np.corrcoef(q[j:j+len(p)],p)[0,1])
 sync.append({'part':h['element'],'frame':h['frame'],'voiceStart':i,'lagSamplesAAC':j-800,'similarity':similar,'timingErrorMs':h['offsetMs']})
out={'notes':len(sync),'withinOneFrame':sum(abs(x['timingErrorMs'])<=1000/60 for x in sync),'largestAbsErrorMs':max(abs(x['timingErrorMs']) for x in sync),'maxAACshiftSamples':max(abs(x['lagSamplesAAC']) for x in sync),'minimumCorrelation':min(x['similarity'] for x in sync)}
print(out)
Path('audio_report/sync.json').write_text(json.dumps({'results':out,'method':'The synthesizer starts each voice at frame × 800. For each event compare 100 ms of the summed master with the AAC decode over ±800 samples. Coincident voices share a mixed window.','events':sync},indent=2))

