"""Integrated loudness (ffmpeg ebur128) and true peak (8x oversampled) of the delivered audio.
python tools/loudness.py out/first_light.mp4"""
import subprocess, sys, re
import numpy as np
from scipy import signal

f = sys.argv[1]
raw = subprocess.check_output(['ffmpeg', '-v', 'error', '-i', f, '-vn', '-f', 'f32le', '-ac', '2', '-ar', '48000', '-'])
x = np.frombuffer(raw, np.float32).reshape(-1, 2).astype(np.float64)
tp = 20 * np.log10(np.abs(signal.resample_poly(x, 8, 1, axis=0)).max())
log = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', f, '-vn', '-af', 'ebur128=peak=true', '-f', 'null', '-'],
                     capture_output=True, text=True).stderr
summ = log[log.rindex('Summary:'):]
i = float(re.search(r'I:\s+(-?[\d.]+) LUFS', summ).group(1))
lra = float(re.search(r'LRA:\s+(-?[\d.]+) LU', summ).group(1))
print(f'integrated {i:.1f} LUFS, LRA {lra:.1f} LU, true peak {tp:.2f} dBTP, sample peak {20 * np.log10(np.abs(x).max()):.2f} dBFS')
