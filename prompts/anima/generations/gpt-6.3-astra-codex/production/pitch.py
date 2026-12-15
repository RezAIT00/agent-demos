"""Inspect vibrato and the measured spectral support of every scheduled pitch."""
import json, subprocess
import numpy as np
from scipy.signal import resample_poly
notes=json.load(open('score.json',encoding='utf8'))['notes']
pcm=subprocess.check_output(['ffmpeg','-v','error','-threads','4','-i','anima.mp4','-vn','-ac','1','-ar','48000','-threads','4','-f','f32le','-'])
sr=12000
x=resample_poly(np.frombuffer(pcm,np.float32),1,4).astype(np.float64)
results=[]
spectra={}
for note in notes:
 k=note['frame']
 t=note['time'];d=note['duration']
 if k not in spectra:
  y=x[round(sr*(t+.09)):round(sr*(t+d-.054))]
  w=np.hanning(len(y));nfft=131072
  spectra[k]=np.abs(np.fft.rfft(y*w,nfft))*2/w.sum()
 z=spectra[k]
 f=note['frequency'];harmonics=[]
 # Do not count partials that coincide with a partner's harmonics.
 other=[m['frequency'] for m in notes if m['frame']==k and m!=note]
 for h in range(1,10):
  if any(abs(h*f-p*round(h*f/p))<max(9,.025*h*f) for p in other):continue
  target=f*h*nfft/sr
  bins=np.arange(int(target*.948),int(target*1.055)+1)
  weight=z[bins]**2
  hz=np.average(bins*sr/nfft,weights=weight)
  harmonics.append(dict(partial=h,centroid_Hz=round(hz,3),implied_Hz=round(hz/h,3),peak_dBFS=round(20*np.log10(max(z[bins])),2)))
 strongest=sorted(harmonics,key=lambda j:j['peak_dBFS'],reverse=True)[:5]
 estimate=float(np.median([h['implied_Hz'] for h in strongest]))
 results.append(dict(time=t,pitch=note['pitch'],target_Hz=round(f,4),measured_Hz=estimate,cents=round(1200*np.log2(estimate/f),2),partials=strongest))
abs_errors=[abs(q['cents']) for q in results]
report={'source':'anima.mp4','method':'Score-guided partial-band energy centroids in central portions of each attack. Excludes near-coincidences with the other voice of a double stop. Median of up to five strongest partial estimates. This is a local spectral check, not blind note recognition.','notes':len(notes),'median_abs_cents':float(np.median(abs_errors)),'max_abs_cents':max(abs_errors),'results':results}
print(report['notes'],report['median_abs_cents'],report['max_abs_cents'],[(q['pitch'],q['time'],q['cents']) for q in results if abs(q['cents'])>8])
json.dump(report,open('audio_report/pitch.json','w'),indent=2)
