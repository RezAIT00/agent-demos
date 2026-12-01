import soundfile as sf, numpy as np, json, torch
from transformers import pipeline
from scipy.signal import resample_poly
a,sr=sf.read('audio/original.wav'); m=a.mean(axis=1)
m16=resample_poly(m,160,441).astype(np.float32)
import os
os.environ['HF_HUB_OFFLINE']='1'
pipe=pipeline('automatic-speech-recognition',model='openai/whisper-small.en',device=0 if torch.cuda.is_available() else -1)
r=pipe({'raw':m16.copy(),'sampling_rate':16000},return_timestamps='word',chunk_length_s=30)
print(r['text'])
for c in r['chunks']: print(c['timestamp'], c['text'])
json.dump(r,open('audio/transcript_small.json','w'),indent=1,default=str)
