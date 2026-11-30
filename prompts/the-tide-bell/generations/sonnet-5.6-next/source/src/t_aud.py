import numpy as np, soundfile as sf, cv2, os
from scipy.signal import spectrogram
a, sr = sf.read('../work/score.wav')
m = a.mean(1)
rms = [20*np.log10(np.sqrt(np.mean(m[int(i*sr):int((i+1)*sr)]**2))+1e-9) for i in range(60)]
print(' '.join(f'{i}:{r:.0f}' for i,r in enumerate(rms)))
f, t, S = spectrogram(m, sr, nperseg=2048, noverlap=1536)
S = 10*np.log10(S+1e-12)
S = np.clip((S+110)/70, 0, 1)
fi = f < 10000
img = (S[fi][::-1]*255).astype(np.uint8)
img = cv2.resize(img, (2400, 600), interpolation=cv2.INTER_AREA)
img = cv2.applyColorMap(img, cv2.COLORMAP_INFERNO)
for s in range(0, 60, 5):
    x = int(s/60*2400)
    cv2.line(img, (x,0),(x,600),(255,255,255),1)
    cv2.putText(img, str(s), (x+3,14), cv2.FONT_HERSHEY_SIMPLEX, 0.45, (255,255,255), 1)
cv2.imwrite('../work/score_spec.png', img)
# stereo corr / clipping
print('peak', np.max(np.abs(a)), 'clip frac', np.mean(np.abs(a)>0.999))
